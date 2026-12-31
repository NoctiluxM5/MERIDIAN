"""Exercise the actual Electron setup, settings and demo using a clean, temporary profile.
Pass a finished Linux package to check its own runtime and app instead of the checkout."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory
from urllib.request import urlopen
from zipfile import ZipFile

# Official electron@45.8.2 checksums.json. Keep in sync with the Windows runtime.
DIGESTS = {
    'linux': 'fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3',
    'win32': '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3',
}
platform = sys.platform
linux = platform == 'linux'
root = Path(__file__).resolve().parents[1]
package = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
if package and not linux:
    raise SystemExit('Linux packages can only be started on Linux')
with TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    folder = Path(tmp)
    if package:
        with tarfile.open(package) as tar:
            tar.extractall(folder, filter='data')
        root = next(folder.iterdir())
        (root/'tools').mkdir()
        shutil.copy(Path(__file__).with_name('check-startup.cjs'), root/'tools')
        folder = root/'runtime'
    else:
        name = 'electron-v45.8.2-' + ('linux' if linux else 'win32') + '-x64.zip'
        archive = folder / name
        with urlopen('https://github.com/electron/electron/releases/download/v45.8.2/' + name, timeout=90) as response, archive.open('wb') as output:
            shutil.copyfileobj(response, output)
        with archive.open('rb') as f:
            if hashlib.file_digest(f, 'sha256').hexdigest() != DIGESTS[platform]:
                raise SystemExit('Unexpected Electron checksum')
    exe = folder / ('electron' if linux else 'electron.exe')
    if linux:
        if not package:
            subprocess.run(['unzip', '-q', archive, '-d', folder], check=True)
        # The disposable GitHub VM restricts unprivileged user namespaces.
        # Configure ONLY Electron's checksum-pinned sandbox in this private
        # temporary directory. Never elevate Electron or change host policy.
        if os.environ.get('GITHUB_ACTIONS') == 'true' and os.environ.get('MERIDIAN_RUNNER') == 'github-hosted':
            bundled = folder/'chrome-sandbox'
            data = bundled.read_bytes()
            if hashlib.sha256(data).hexdigest() != 'f16e2562837856845cfc8ebf4aa7f78b57fdadc6b69130509b1db87ce5d2f869':
                raise SystemExit('Unexpected sandbox helper checksum')
            original = bundled.rename(folder/'sandbox-from-archive')
            subprocess.run(['sudo', '-n', '/usr/bin/install', '-o', 'root', '-g', 'root',
                            '-m', '4755', original, bundled], check=True)
    else:
        with ZipFile(archive) as z:
            z.extractall(folder)
    command = ['xvfb-run', '-a'] if linux else []
    command += [str(exe), str(root/'tools/check-startup.cjs')]
    env = dict(os.environ, MERIDIAN_STARTUP_TEMP=tmp)
    subprocess.run(command, cwd=root, env=env, timeout=75, check=True)
    if 'MERIDIAN startup OK ' + platform + ' 45.8.2' != (Path(tmp)/'startup.ok').read_text():
        raise SystemExit('Startup check did not finish')
    print((Path(tmp)/'startup.ok').read_text())
