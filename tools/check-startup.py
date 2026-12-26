"""Exercise the actual Electron setup, settings and demo using a clean, temporary profile."""
import hashlib
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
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
with TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    folder = Path(tmp)
    name = 'electron-v45.8.2-' + ('linux' if linux else 'win32') + '-x64.zip'
    archive = folder / name
    with urlopen('https://github.com/electron/electron/releases/download/v45.8.2/' + name, timeout=90) as response, archive.open('wb') as output:
        shutil.copyfileobj(response, output)
    with archive.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != DIGESTS[platform]:
            raise SystemExit('Unexpected Electron checksum')
    exe = folder / ('electron' if linux else 'electron.exe')
    if linux:
        subprocess.run(['unzip', '-q', archive, '-d', folder], check=True)
        # Hosted Ubuntu can restrict unprivileged user namespaces. A ZIP
        # cannot supply a configured SUID helper. Reuse an existing system
        # helper in the temporary test copy without modifying the host.
        for candidate in ('/opt/google/chrome/chrome-sandbox', '/usr/lib/chromium/chrome-sandbox'):
            helper = Path(candidate)
            if not helper.is_file() or helper.is_symlink():
                continue
            info = helper.stat()
            if info.st_uid == 0 and stat.S_IMODE(info.st_mode) == 0o4755:
                bundled = folder/'chrome-sandbox'
                bundled.unlink(missing_ok=True)
                bundled.symlink_to(helper)
                print('Using installed Chromium sandbox helper', flush=True)
                break
    else:
        with ZipFile(archive) as z:
            z.extractall(folder)
    command = ['xvfb-run', '-a'] if linux else []
    command += [str(exe), str(root/'tools/check-startup.cjs')]
    env = dict(os.environ, MERIDIAN_STARTUP_TEMP=tmp)
    subprocess.run(command, cwd=root, env=env, timeout=75, check=True)
    if 'MERIDIAN startup OK ' + platform + ' 45.8.2' != (folder/'startup.ok').read_text():
        raise SystemExit('Startup check did not finish')
    print((folder/'startup.ok').read_text())
