"""Assemble the ready-to-run Linux package. Works on Windows, macOS and Linux.
Run "npm --prefix app ci --ignore-scripts" first. The official Electron archive is
downloaded once into dist/ and checked. Packages are checked against the same pins
as the Windows build.
"""
import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import shutil
import tarfile
from urllib.request import urlopen
from zipfile import ZipFile
from package import ROOT, APP, APP_DIR, PIN, LABEL, VERSION, digest, file_list, shipped_bytes

ELECTRON = '45.8.2'
# Official electron@45.8.2 checksum, the same as in check-startup.py and launch/linux/download.sh.
ELECTRON_SHA256 = 'fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3'
ELECTRON_ZIP = f'electron-v{ELECTRON}-linux-x64.zip'
ELECTRON_URL = f'https://github.com/electron/electron/releases/download/v{ELECTRON}/{ELECTRON_ZIP}'
LINUX_LABEL = LABEL.replace('win-x64', 'linux-x64')
LOCALES = {'locales/'+name+'.pak' for name in ('en-US', 'zh-CN', 'zh-TW')}
SCRIPTS = ('linux_start.sh', 'launch/linux/meridian.sh')
PLAIN = ('launch/linux/electron.sh', 'docs/START-HERE.en.md', 'docs/START-HERE.md', 'CHANGELOG.md',
         'SECURITY.md', 'THIRD_PARTY.md', 'LICENSE', 'NOTICE', 'TRADEMARK.md')
MODULES = APP_DIR + 'node_modules/'
STAMP = 1797984000  # 2026-12-23 00:00 UTC, as in the Windows archive

def app_files():
    """The Windows app files without its sensor and frame helpers."""
    for name, path in file_list():
        if name.startswith(APP_DIR) and not name.startswith(APP_DIR+'tools/'):
            yield 'app/'+name.removeprefix(APP_DIR), shipped_bytes(name, path)
    for name, expected in PIN.items():
        # npm writes its own shims and index per platform. The app uses neither.
        if not name.startswith(MODULES) or name.startswith((MODULES+'.bin/', MODULES+'.package-lock.json')):
            continue
        path = APP/name.removeprefix(APP_DIR)
        if not path.is_file() or path.is_symlink() or digest(path.read_bytes()) != expected:
            raise ValueError('Missing or modified dependency, run npm ci in app: '+name.removeprefix(APP_DIR))
        yield 'app/'+name.removeprefix(APP_DIR), path.read_bytes()

def source_files():
    for name in SCRIPTS+PLAIN:
        data = (ROOT/name).read_bytes().replace(b'\r\n', b'\n')
        yield name, data, 0o755 if name in SCRIPTS else 0o644

def electron_files(archive):
    if digest(archive.read_bytes()) != ELECTRON_SHA256:
        raise ValueError('Unexpected Electron checksum: '+archive.name)
    with ZipFile(archive) as z:
        for info in z.infolist():
            if info.is_dir() or (info.filename.startswith('locales/') and info.filename not in LOCALES):
                continue
            # Keep only the executable bit. The archive never carries a setuid file.
            yield 'runtime/'+info.filename, z.read(info), 0o755 if info.external_attr >> 16 & 0o100 else 0o644

def download(folder):
    target = folder/ELECTRON_ZIP
    if not target.is_file():
        folder.mkdir(parents=True, exist_ok=True)
        part = target.with_suffix('.part')
        print('Downloading', ELECTRON_URL)
        with urlopen(ELECTRON_URL, timeout=90) as response, part.open('wb') as out:
            shutil.copyfileobj(response, out)
        if digest(part.read_bytes()) != ELECTRON_SHA256:
            part.unlink()
            raise ValueError('Unexpected Electron checksum')
        part.replace(target)
    return target

def assemble(electron, dest, preview=False):
    if VERSION.endswith('-dev') != preview:
        raise ValueError('Development builds require --preview. Release builds must omit it.')
    files = {}
    def add(name, data, mode=0o644):
        if name in files or '\\' in name or name.startswith('/') or '..' in PurePosixPath(name).parts:
            raise ValueError('Invalid or repeated entry '+name)
        files[name] = data, mode
    for entry in electron_files(electron):
        add(*entry)
    for entry in app_files():
        add(*entry)
    for entry in source_files():
        add(*entry)
    add('INTEGRITY-SHA256.txt', ''.join(f'{digest(files[n][0])}  {n}\n' for n in sorted(files)).encode())
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open('xb') as raw, gzip.GzipFile('', 'wb', 6, raw, mtime=0) as packed, \
            tarfile.open(fileobj=packed, mode='w', format=tarfile.PAX_FORMAT) as tar:
        for name in sorted(files):
            data, mode = files[name]
            info = tarfile.TarInfo(LINUX_LABEL+'/'+name)
            info.size, info.mode, info.mtime = len(data), mode, STAMP
            tar.addfile(info, io.BytesIO(data))
    print(f'{dest}  {len(files)} entries')
    print('SHA256', digest(dest.read_bytes()))

def verify(archive):
    """Check a finished package without executing any of its contents."""
    def require(condition, message):
        if not condition:
            raise ValueError(message)
    with tarfile.open(archive, 'r:gz') as tar:
        members = tar.getmembers()
        prefix = LINUX_LABEL+'/'
        require(all(m.isreg() and m.name.startswith(prefix) and '..' not in m.name.split('/') for m in members), 'Unexpected entry')
        names = [m.name.removeprefix(prefix) for m in members]
        require(len(names) == len(set(names)), 'Duplicate entries')
        read = lambda name: tar.extractfile(prefix+name).read()
        rows = dict(reversed(line.split('  ', 1)) for line in read('INTEGRITY-SHA256.txt').decode().splitlines())
        require(set(rows) == set(names)-{'INTEGRITY-SHA256.txt'}, 'Incomplete manifest')
        for name, expected in rows.items():
            require(hashlib.sha256(read(name)).hexdigest() == expected, 'Bad checksum '+name)
        for name, data in app_files():
            require(rows.get(name) == digest(data), 'Does not match source: '+name)
        for name, data, _ in source_files():
            require(rows.get(name) == digest(data), 'Does not match source: '+name)
        modes = dict(zip(names, (m.mode for m in members)))
        require(all(modes[n] == 0o755 for n in SCRIPTS+('runtime/electron', 'runtime/chrome_crashpad_handler')), 'Missing executable bit')
        require(all(m in (0o644, 0o755) for m in modes.values()), 'Unexpected permissions')
        require(read('runtime/version').decode().strip().lstrip('v') == ELECTRON and read('runtime/electron')[:4] == b'\x7fELF', 'Wrong Electron')
        app = json.loads(read('app/package.json'))
        require(app['version'] == VERSION and 'scripts' not in app, 'Unexpected release metadata')
        require('app/'+app['main'] in names, 'Missing app main')
    print(f'OK {len(names)} files, version {VERSION}')

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('electron', type=Path, nargs='?', help='Official '+ELECTRON_ZIP+'. Downloaded into dist/ when omitted')
    p.add_argument('--out', type=Path)
    p.add_argument('--preview', action='store_true', help='Local test archive for a development checkout only')
    args = p.parse_args()
    out = args.out or ROOT/'dist'/(LINUX_LABEL+'.tar.gz')
    if out.exists():
        raise SystemExit('Output already exists. Choose a new --out filename.')
    assemble(args.electron or download(ROOT/'dist'), out, args.preview)
    verify(out)
