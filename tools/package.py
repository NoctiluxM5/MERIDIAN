"""Assemble MERIDIAN from a known Windows runtime ZIP and the local working tree.
No installer, network, signing key, game installation or local profile is used.
"""
import argparse
import hashlib
import json
import subprocess
import tempfile
import sys
from pathlib import Path, PurePosixPath
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'app'
VERSION = json.loads((APP/'package.json').read_text(encoding='utf8'))['version']
LABEL = 'MERIDIAN-' + VERSION + ('-PREVIEW-win-x64' if VERSION.endswith('-dev') else '-LIVE-win-x64')
APP_DIR = 'runtime/resources/app/'
PIN = json.loads((ROOT/'tools/base-runtime.json').read_text(encoding='utf8'))
EXTRAS = json.loads((ROOT/'tools/mobile-runtime.json').read_text(encoding='utf8'))
ADDED = {'node_modules/ws':'8.23.4', 'node_modules/qrcode-terminal':'0.12.0'}
LAUNCHERS = (
    'Check-Startup.cmd',
    'Configure-Telemetry.cmd',
    'Start-1.1-Demo.cmd',
    'Start-Demo-Screen.cmd',
    'Start-Demo.cmd',
    'Start-Desktop.cmd',
    'Start-Fleet-Demo.cmd',
    'Start-Horizon-Demo.cmd',
    'Start-Horizon-Screen.cmd',
    'Start-FPS.cmd',
    'Start-Full-Demo.cmd',
    'Start-Full.cmd',
    'Start-SC.cmd',
    'Start-System-Demo.cmd',
    'Start-System.cmd',
    'Start-Live.cmd',
    'Start-Mobile-Demo.cmd',
    'Start-Mobile-Fleet-Demo.cmd',
    'Start-Mobile-Horizon-Demo.cmd',
    'Start-Mobile-Random-Boarding.cmd',
    'Start-Mobile.cmd',
    'Start-Preview.cmd',
    'Start-Random-Boarding-Screen.cmd',
    'Start-Random-Boarding.cmd',
    'Start-SensorBridge.cmd',
)
DOCS = {'docs/START-HERE.en.md':'START-HERE.en.md','docs/INSTRUMENTS.en.md':'FEATURE-GUIDE.en.md',
        'docs/START-HERE.html':'START-HERE.html','docs/START-HERE.md':'START-HERE.md', 'docs/INSTRUMENTS.md':'FEATURE-GUIDE.md',
        'CHANGELOG.md':'CHANGELOG.md','SECURITY.md':'SECURITY.md', 'THIRD_PARTY.md':'THIRD_PARTY.md',
        'LICENSE':'LICENSE', 'NOTICE':'NOTICE', 'TRADEMARK.md':'TRADEMARK.md'}
SENSOR_NOTICES = ROOT / 'third_party' / 'sensor-runtime'
SENSOR_LICENSE_DIR = 'licenses/sensor-runtime/'
PATTERNS = ('package.json','package-lock.json','assets/icon.png','assets/icon.ico','assets/mark.svg','licenses/*-OFL.txt',
            'data/sky/bodies.csv','data/sky/locations.csv','data/sky/LICENSE','data/sky/README.md',
            'src/*.cjs','src/telemetry/*.cjs','src/telemetry/proto/sc/game/telemetry/v1/*.proto',
            'src/renderer/*.html','src/renderer/*.js','src/renderer/*.css','src/renderer/fonts/*.ttf',
            'src/renderer/v5/*.js','tools/frames/FrameReader.cs','tools/frames/Meter.ps1','tools/sensors/SensorBridge.cs','tools/sensors/ensure-sensor-helper.ps1')

def digest(data):
    return hashlib.sha256(data).hexdigest()

def portable_package(data):
    """The extracted runtime has neither a source test tree nor the Electron CLI."""
    package = json.loads(data)
    package.pop('scripts', None)
    return (json.dumps(package, ensure_ascii=False, indent=2) + '\n').encode('utf-8')

def file_list():
    yield from (('Tools/'+f,ROOT/'launch'/f) for f in LAUNCHERS)
    yield from ((target,ROOT/src) for src,target in DOCS.items())
    for name,h in sorted(EXTRAS.items()):
        item=APP/name
        prefix='/'.join(PurePosixPath(name).parts[:2])
        if (prefix not in ADDED or '..' in PurePosixPath(name).parts or item.is_symlink() or
                not item.resolve().is_relative_to((APP/prefix).resolve()) or
                not item.is_file() or digest(item.read_bytes())!=h):
            raise ValueError('Missing or modified mobile dependency, run npm ci in app: '+name)
        yield APP_DIR+name,item
    for pat in PATTERNS:
        matches = sorted(APP.glob(pat))
        if not matches:
            raise ValueError(f'Empty pattern {pat}')
        for src in matches:
            if not src.is_file() or src.is_symlink() or not src.resolve().is_relative_to(APP):
                raise ValueError(f'Not a local file {src}')
            yield APP_DIR + src.relative_to(APP).as_posix(),src
    for src in sorted(SENSOR_NOTICES.iterdir()):
        if not src.is_file() or src.is_symlink() or not src.resolve().is_relative_to(ROOT):
            raise ValueError(f'Not a local sensor notice file {src}')
        yield SENSOR_LICENSE_DIR + src.name, src

def build_launcher():
    """Compile only the tracked Win64 bootstrap, never an existing local executable."""
    folder = ROOT/'launch/LauncherSource'
    prefix = '' if sys.platform == 'win32' else 'x86_64-w64-mingw32-'
    with tempfile.TemporaryDirectory() as tmp:
        obj, exe = Path(tmp)/'metadata.o', Path(tmp)/'MERIDIAN.exe'
        subprocess.run([prefix+'windres', 'meridian.rc', '-O', 'coff', '-o', obj], cwd=folder, check=True)
        subprocess.run([prefix+'gcc', '-Os', '-std=c11', '-ffreestanding', '-fno-builtin',
                        '-fno-stack-protector', '-nostdlib', '-mwindows', '-Wl,--no-insert-timestamp',
                        '-Wl,--entry,MeridianStart', '-o', exe, 'meridian.c', obj, '-lkernel32', '-luser32'],
                       cwd=folder, check=True)
        return exe.read_bytes()

def assemble(base, dest, preview=False):
    if VERSION.endswith('-dev') != preview:
        raise ValueError('Development builds require --preview. Release builds must omit it.')
    if not base.is_file() or base.resolve()==dest.resolve():
        raise ValueError('Use a base ZIP and a distinct destination')
    dest.parent.mkdir(parents=True,exist_ok=True)
    key='runtime/MERIDIAN.exe'
    compatible=(key,'runtime/StarDeckMonitor.exe')
    checks={}
    with ZipFile(base) as original:
        candidates=[(n[:-len(k)],k) for n in original.namelist() for k in compatible if n.endswith(k)]
        if len(candidates)!=1:
            raise ValueError('Expected exactly one compatible Windows runtime in the base archive')
        prefix,launcher=candidates[0]
        if original.read(prefix+'runtime/version').strip()!=b'45.8.2':
            raise ValueError('This release uses the supplied 45.8.2 runtime')
        old=json.loads(original.read(prefix+APP_DIR+'package-lock.json'))
        new=json.loads((APP/'package-lock.json').read_text(encoding='utf8'))
        for name,version in ADDED.items():
            if new['packages'].get(name,{}).get('version')!=version or name+'/package.json' not in EXTRAS:
                raise ValueError('Mobile dependencies changed, refresh the pinned manifest: '+name)
        for name,record in new['packages'].items():
            if name in ADDED:
                continue
            if name and old['packages'].get(name,{}).get('version')!=record.get('version'):
                raise ValueError(f'Runtime dependencies changed, refresh the runtime first: {name}')
        bootstrap=build_launcher()
        with ZipFile(dest,'x',compression=ZIP_DEFLATED,compresslevel=6) as z:
            def add(name,data):
                if name.lower() in checks or '\\' in name or ':' in name or name.startswith('/') or '..' in PurePosixPath(name).parts:
                    raise ValueError(f'Invalid or repeated entry {name}')
                entry=ZipInfo(LABEL+'/'+name,(2026,12,23,0,0,0))
                entry.create_system=3
                entry.external_attr=0o100644<<16
                z.writestr(entry,data,compress_type=ZIP_DEFLATED,compresslevel=6)
                checks[name.lower()]=f'{digest(data)}  {name}\n'
            add('MERIDIAN.exe',bootstrap)
            for name,expected in sorted(PIN.items()):
                if not name.startswith('runtime/'):
                    raise ValueError('Invalid runtime pin')
                data=original.read(prefix+(launcher if name==key else name))
                if digest(data)!=expected:
                    raise ValueError(f'Base runtime mismatch for {name}')
                add(name,data)
            for name,path in file_list():
                data=path.read_bytes()
                if name == APP_DIR + 'package.json':
                    data = portable_package(data)
                elif name.endswith('.cmd'):
                    data=data.replace(b'\r\n',b'\n').replace(b'\n',b'\r\n')
                elif not name.startswith(APP_DIR+'node_modules/') and path.suffix in ('.css','.md','.js','.cjs','.html','.json','.proto','.txt','.ps1','.cs'):
                    data=data.replace(b'\r\n',b'\n')
                add(name,data)
            add('INTEGRITY-SHA256.txt',''.join(checks[k] for k in sorted(checks)).encode())
    print(f'{dest}  {len(checks)} entries')
    print('SHA256',digest(dest.read_bytes()))

if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('base',type=Path,help='Compatible MERIDIAN LIVE Windows x64 ZIP')
    p.add_argument('--out',type=Path,default=ROOT/'dist'/(LABEL+'.zip'))
    p.add_argument('--preview',action='store_true',help='Local test archive for a development checkout only')
    args=p.parse_args()
    try:
        assemble(args.base,args.out,args.preview)
    except FileExistsError:
        raise SystemExit('Output already exists. Choose a new --out filename.')
