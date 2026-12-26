"""Exercise the actual Electron setup, settings and demo using a clean, temporary profile."""
import hashlib
import os
from pathlib import Path
import shutil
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
