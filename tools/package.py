"""Assemble MERIDIAN from a known Windows runtime ZIP and the local working tree.
No installer, network, signing key, game installation or local profile is used.
"""
import argparse
from editions import (DEFAULT, PERFORMANCE, PRODUCTS, PERF_DOCS, PERF_ENTRIES, PERF_PATTERNS,
                      PERF_TOOLS, performance_file)
import hashlib
import json
import re
import tempfile
from windows_version import build_revision, checked_version, compile_launcher
from sensor_bridge import build_sensor_bridge
from pathlib import Path, PurePosixPath
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'app'
VERSION = checked_version()
REVISION = build_revision()
DISPLAY_VERSION = (VERSION + ' ' + REVISION).strip()
LABEL = 'MERIDIAN-' + DISPLAY_VERSION.replace(' ', '-') + ('-PREVIEW-win-x64' if VERSION.endswith('-dev') else '-LIVE-win-x64')
APP_DIR = 'runtime/resources/app/'
SENSOR_DIR = APP_DIR + 'tools/sensors/runtime/'
BRIDGE = SENSOR_DIR + 'SensorBridge.exe'
SENSOR_LIB = SENSOR_DIR + 'LibreHardwareMonitorLib.dll'
BRIDGE_SOURCE = APP / 'tools/sensors/SensorBridge.cs'
PIN = json.loads((ROOT/'tools/base-runtime.json').read_text(encoding='utf8'))
if BRIDGE in PIN or SENSOR_LIB not in PIN:
    raise ValueError('Pin the sensor library only. SensorBridge.exe must be compiled from source.')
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
DOCS = {'third_party/starcitizen-sdk/LICENSE':'licenses/starcitizen-sdk/LICENSE',
        'third_party/starcitizen-sdk/NOTICE':'licenses/starcitizen-sdk/NOTICE',
        'docs/START-HERE.en.md':'START-HERE.en.md','docs/INSTRUMENTS.en.md':'FEATURE-GUIDE.en.md',
        'docs/START-HERE.html':'START-HERE.html','docs/START-HERE.md':'START-HERE.md', 'docs/INSTRUMENTS.md':'FEATURE-GUIDE.md',
        'CHANGELOG.md':'CHANGELOG.md','SECURITY.md':'SECURITY.md', 'THIRD_PARTY.md':'THIRD_PARTY.md',
        'LICENSE':'LICENSE', 'NOTICE':'NOTICE', 'TRADEMARK.md':'TRADEMARK.md'}
SENSOR_NOTICES = ROOT / 'third_party' / 'sensor-runtime'
SENSOR_LICENSE_DIR = 'licenses/sensor-runtime/'
PATTERNS = ('package.json','package-lock.json','assets/icon.png','assets/icon.ico','assets/mark.svg','licenses/*-OFL.txt',
            'data/sky/bodies.csv','data/sky/locations.csv','data/sky/nyx-i.json','data/sky/site-aliases.json','data/sky/LICENSE','data/sky/README.md',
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

def portable_guide(data):
    """Keep the illustrated guides, with paths relative to the extracted ZIP."""
    text = data.decode('utf8').replace('MERIDIAN-1.5.0-LIVE-win-x64', LABEL)
    text = text.replace('1.5.0 LIVE', DISPLAY_VERSION + (' PREVIEW' if VERSION.endswith('-dev') else ' LIVE'))
    text = re.sub(r'(?<!/)(?:Start-|Check-|Configure-)[A-Za-z0-9.-]+\.cmd',
                  lambda m: 'Tools/' + m.group(), text)
    zh = ('双击根目录的 MERIDIAN.exe 打开设置，首次启动时选择显示方式。保留同级的 runtime 和 Tools 文件夹。'
          '再次双击可唤出设置，关闭设置不会停止正在运行的仪表。开机自启动会静默恢复输出。'
          '手机需要重新配对时，请打开设置，启用手机并保存。')
    en = ('Double-click MERIDIAN.exe in the top folder to open settings and choose your displays. Keep runtime and Tools beside it. '
          'Double-click again to reopen settings. Closing settings keeps active displays running. '
          'Windows sign-in restores outputs silently. To pair again, enable the phone in settings and save.')
    text = text.replace('便携版已经包含运行环境和依赖。', '便携版已经包含运行环境和依赖。' + zh)
    return text.replace('Run the launchers on your gaming PC.', en).encode('utf8')

def label(edition):
    return LABEL.replace('MERIDIAN-', PRODUCTS[edition].replace(' ', '-')+'-', 1)

def runtime(edition):
    if edition == PERFORMANCE:
        # The pinned Electron and sensor files are common. All base Node modules serve gRPC.
        return {k:v for k,v in PIN.items() if not k.startswith(APP_DIR+'node_modules/')}
    return PIN

def launchers(edition):
    return PERF_TOOLS if edition == PERFORMANCE else LAUNCHERS

def file_list(edition=DEFAULT):
    perf = edition == PERFORMANCE
    if perf:
        for target,src in PERF_ENTRIES.items():
            yield APP_DIR+'src/renderer/v5/'+target,APP/'performance'/src
    yield from (('Tools/'+f,ROOT/'launch'/f) for f in launchers(edition))
    yield from ((target,ROOT/src) for src,target in (PERF_DOCS if perf else DOCS).items())
    for name,h in sorted(EXTRAS.items()):
        item=APP/name
        prefix='/'.join(PurePosixPath(name).parts[:2])
        if (prefix not in ADDED or '..' in PurePosixPath(name).parts or item.is_symlink() or
                not item.resolve().is_relative_to((APP/prefix).resolve()) or
                not item.is_file() or digest(item.read_bytes())!=h):
            raise ValueError('Missing or modified mobile dependency, run npm ci in app: '+name)
        yield APP_DIR+name,item
    for pat in PERF_PATTERNS if perf else PATTERNS:
        matches = sorted(APP.glob(pat), key=Path.as_posix)
        if not matches:
            raise ValueError(f'Empty pattern {pat}')
        for src in matches:
            if not src.is_file() or src.is_symlink() or not src.resolve().is_relative_to(APP):
                raise ValueError(f'Not a local file {src}')
            yield APP_DIR + src.relative_to(APP).as_posix(),src
    for src in sorted(SENSOR_NOTICES.iterdir(), key=Path.as_posix):
        if not src.is_file() or src.is_symlink() or not src.resolve().is_relative_to(ROOT):
            raise ValueError(f'Not a local sensor notice file {src}')
        yield SENSOR_LICENSE_DIR + src.name, src

def shipped_bytes(name,path,edition=DEFAULT):
    data=path.read_bytes()
    if name == APP_DIR + 'package.json':
        data = portable_package(data)
    elif name.endswith('.cmd'):
        data=data.replace(b'\r\n',b'\n').replace(b'\n',b'\r\n')
    elif not name.startswith(APP_DIR+'node_modules/') and path.suffix in ('.css','.md','.js','.cjs','.html','.json','.proto','.txt','.ps1','.cs'):
        data=data.replace(b'\r\n',b'\n')
    if edition == PERFORMANCE:
        data=performance_file(name.removeprefix(APP_DIR),data,DISPLAY_VERSION if name == 'START-HERE.md' else VERSION)
    elif name.startswith(('START-HERE', 'FEATURE-GUIDE')):
        data=portable_guide(data)
    return data

def build_launcher(edition=DEFAULT):
    """Compile only the tracked Win64 bootstrap, never an existing local executable."""
    with tempfile.TemporaryDirectory() as tmp:
        return compile_launcher(Path(tmp), VERSION, PRODUCTS[edition])

def assemble(base, dest, preview=False, edition=DEFAULT):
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
        # Never read the helper from the base ZIP or local runtime. Only the
        # pinned library is used as a compiler reference. Both products use it.
        library=original.read(prefix+SENSOR_LIB)
        if digest(library)!=PIN[SENSOR_LIB]:
            raise ValueError('Base sensor library mismatch before compilation')
        bridge=build_sensor_bridge(BRIDGE_SOURCE,library,VERSION)
        bootstrap=build_launcher(edition)
        with ZipFile(dest,'x',compression=ZIP_DEFLATED,compresslevel=6) as z:
            def add(name,data):
                if name.lower() in checks or '\\' in name or ':' in name or name.startswith('/') or '..' in PurePosixPath(name).parts:
                    raise ValueError(f'Invalid or repeated entry {name}')
                entry=ZipInfo(label(edition)+'/'+name,(2026,12,23,0,0,0))
                entry.create_system=3
                entry.external_attr=0o100644<<16
                z.writestr(entry,data,compress_type=ZIP_DEFLATED,compresslevel=6)
                checks[name.lower()]=f'{digest(data)}  {name}\n'
            add('MERIDIAN.exe',bootstrap)
            add(BRIDGE,bridge)
            for name,expected in sorted(runtime(edition).items()):
                if not name.startswith('runtime/'):
                    raise ValueError('Invalid runtime pin')
                data=original.read(prefix+(launcher if name==key else name))
                if digest(data)!=expected:
                    raise ValueError(f'Base runtime mismatch for {name}')
                add(name,data)
            for name,path in file_list(edition):
                add(name,shipped_bytes(name,path,edition))
            add('INTEGRITY-SHA256.txt',''.join(checks[k] for k in sorted(checks)).encode())
    print(f'{dest}  {len(checks)} entries')
    print('SHA256',digest(dest.read_bytes()))

if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('base',type=Path,help='Compatible MERIDIAN LIVE Windows x64 ZIP')
    p.add_argument('--edition',choices=PRODUCTS,default=DEFAULT)
    p.add_argument('--out',type=Path)
    p.add_argument('--preview',action='store_true',help='Local test archive for a development checkout only')
    args=p.parse_args()
    try:
        assemble(args.base,args.out or ROOT/'dist'/(label(args.edition)+'.zip'),args.preview,args.edition)
    except FileExistsError:
        raise SystemExit('Output already exists. Choose a new --out filename.')
