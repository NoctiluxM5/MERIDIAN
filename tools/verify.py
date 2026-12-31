"""Check a MERIDIAN distribution without executing any of its contents."""
from pathlib import Path, PurePosixPath
import argparse
import hashlib
import json
import re
from windows_version import verify_launcher
from sensor_bridge import build_sensor_bridge, verify_sensor_bridge
from zipfile import ZipFile
from editions import DEFAULT, PERFORMANCE, PRODUCTS
from package import (APP_DIR, SENSOR_LICENSE_DIR, file_list, VERSION, EXTRAS, label,
                     BRIDGE, BRIDGE_SOURCE, SENSOR_LIB, build_launcher,
                     launchers, runtime, shipped_bytes)

def require(condition, message):
    if not condition:
        raise ValueError(message)

def verify(archive, edition=DEFAULT, *, rebuild=False):
    pinned=runtime(edition)
    perf=edition == PERFORMANCE
    expected=set(pinned)|{name for name,_ in file_list(edition)}|{BRIDGE,'MERIDIAN.exe','INTEGRITY-SHA256.txt'}
    with ZipFile(archive) as z:
        paths=z.namelist()
        require(len(paths)==len(set(k.lower() for k in paths)), 'Duplicate entries')
        parts={n.split('/')[0] for n in paths}
        require(parts=={label(edition)},'Invalid root folder or release version')
        prefix=next(iter(parts))+'/'
        names={n[len(prefix):] for n in paths}
        require(names==expected, 'Unexpected or missing files '+repr(expected^names))
        def read(n):
            return z.read(prefix+n)
        checks=read('INTEGRITY-SHA256.txt').decode().splitlines()
        mapped={n:h for h,n in (line.split('  ',1) for line in checks)}
        require(len(mapped)==len(checks)==len(names)-1,'Manifest count mismatch')
        require(set(mapped)==names-{'INTEGRITY-SHA256.txt'},'Incomplete manifest')
        for n,h in mapped.items():
            require(hashlib.sha256(read(n)).hexdigest()==h==pinned.get(n,h),f'Bad checksum {n}')
        for path,h in EXTRAS.items():
            require(mapped.get(APP_DIR+path)==h,'Dependency mismatch '+path)
        for name,file in file_list(edition):
            b=shipped_bytes(name,file,edition)
            if name.startswith(('START-HERE', 'FEATURE-GUIDE')):
                require(VERSION.encode() in b, 'Wrong guide version')
                if name.startswith('START-HERE'):
                    require(b'MERIDIAN.exe' in b and b'Tools/Check-Startup.cmd' in b, 'Missing startup guidance')
                for cmd in re.findall(rb'Tools/[A-Za-z0-9.-]+\.cmd', b):
                    require(cmd.decode() in names, 'Unknown shortcut '+cmd.decode())
            require(read(name)==b,'Does not match source: '+name)
        require(read('runtime/MERIDIAN.exe')[:2]==b'MZ','Missing Windows runtime')
        verify_launcher(read('MERIDIAN.exe'), VERSION, PRODUCTS[edition])
        verify_sensor_bridge(read(BRIDGE),VERSION)
        if rebuild:
            require(read(BRIDGE)==build_sensor_bridge(BRIDGE_SOURCE,read(SENSOR_LIB),VERSION),
                    'SensorBridge differs from this source build')
            require(read('MERIDIAN.exe')==build_launcher(edition),
                    'Launcher differs from this source build')
        for name in launchers(edition):
            cmd=read('Tools/'+name)
            require(b'\r\n' in cmd and b'%~dp0..' in cmd, f'Bad Tools launcher {name}')
        app=json.loads(read(APP_DIR+'package.json'))
        require('scripts' not in app, 'Portable app must not advertise developer commands')
        source = json.loads((Path(__file__).resolve().parents[1]/'app/package.json').read_text(encoding='utf8'))
        if perf:
            require(app.get('edition')=='performance' and app['name']=='meridian-performance', 'Wrong edition')
            lock=json.loads(read(APP_DIR+'package-lock.json'))
            require(set(app['dependencies'])=={'ws','qrcode-terminal'} and
                    lock['packages']['']['dependencies']==app['dependencies'] and
                    set(lock['packages'])=={'','node_modules/ws','node_modules/qrcode-terminal'},'Unexpected dependencies')
            blocked=(b'@grpc/', b'telemetry-auth.bin', b'127.0.0.1:2942', b'Star Citizen', b'starcitizen',
                     b'LiveService', b'SC server FPS', b'onTelemetry', b'@flight', b'@endflight')
            for n in names:
                if n.startswith(APP_DIR+'node_modules/'):
                    require(n[len(APP_DIR):] in EXTRAS, 'Unexpected Node dependency: '+n)
                if n.startswith((APP_DIR+'src/',APP_DIR+'data/','Tools/')) or n.endswith('.cs'):
                    require(not any(s in n for s in ('/telemetry/','/sky/','/fleet','/boarding','/settings.')), 'Game module: '+n)
                    if n.endswith(('.js','.cjs','.cmd','.html','.cs')):
                        data=read(n)
                        require(not any(token in data for token in blocked), 'Unexpected game code in '+n)
        else:
            require(app == {k:v for k,v in source.items() if k != 'scripts'}, 'Portable metadata differs from source')
        require(APP_DIR+app['main'] in names,'Missing app main')
        require(app['version']==VERSION and app['productName']==PRODUCTS[edition],'Unexpected release metadata')
        require(app.get('license')=='Apache-2.0','Unexpected app license')
        for required in ('LICENSE','NOTICE','TRADEMARK.md',SENSOR_LICENSE_DIR+'README.md',SENSOR_LICENSE_DIR+'MPL-2.0.txt'):
            require(required in names,f'Missing legal notice {required}')
        for entry in ('index','demo','settings','mobile','pair','setup'):
            if perf and entry=='settings':
                continue
            base=APP_DIR+'src/renderer/'
            html=read(base+entry+'.html').decode()
            for script in re.findall(r'script[^>]* src="([^"]+)"',html):
                require(base+script in names,f'Missing script {script}')
            require(('v5/feed.js' in html)==(entry in ('demo','setup')),'Mixed entry points')
        print(f'OK {len(names)} files, {len(pinned)+len(EXTRAS)} pinned dependencies, version {app["version"]}')
        if rebuild:
            # Return verified bytes directly, without reopening either archive.
            return read('MERIDIAN.exe'),read(BRIDGE)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('zip',type=Path)
    p.add_argument('--edition',choices=PRODUCTS,help='Require this product instead of detecting it')
    p.add_argument('--rebuild',action='store_true',help='Recompile and byte-compare both first-party EXEs using the same toolchain')
    args=p.parse_args()
    with ZipFile(args.zip) as z:
        root=z.namelist()[0].split('/')[0] if z.namelist() else ''
    selected=args.edition or (PERFORMANCE if root==label(PERFORMANCE) else DEFAULT)
    verify(args.zip,selected,rebuild=args.rebuild)
