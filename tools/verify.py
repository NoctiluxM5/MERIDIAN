"""Check a MERIDIAN distribution without executing any of its contents."""
from pathlib import Path, PurePosixPath
import argparse
import hashlib
import json
import re
from windows_version import verify_launcher
from zipfile import ZipFile
from package import portable_package, portable_guide, APP_DIR, LAUNCHERS, PIN, SENSOR_LICENSE_DIR, file_list, VERSION, LABEL, EXTRAS

def require(condition, message):
    if not condition:
        raise ValueError(message)

def verify(archive):
    expected=set(PIN)|{name for name,_ in file_list()}|{'MERIDIAN.exe','INTEGRITY-SHA256.txt'}
    with ZipFile(archive) as z:
        paths=z.namelist()
        require(len(paths)==len(set(k.lower() for k in paths)), 'Duplicate entries')
        parts={n.split('/')[0] for n in paths}
        require(parts=={LABEL},'Invalid root folder or release version')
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
            require(hashlib.sha256(read(n)).hexdigest()==h==PIN.get(n,h),f'Bad checksum {n}')
        for path,h in EXTRAS.items():
            require(mapped.get(APP_DIR+path)==h,'Dependency mismatch '+path)
        for name,file in file_list():
            b=file.read_bytes()
            if name == APP_DIR + 'package.json':
                b = portable_package(b)
            elif name.endswith('.cmd'):
                b=b.replace(b'\r\n',b'\n').replace(b'\n',b'\r\n')
            elif not name.startswith(APP_DIR+'node_modules/') and file.suffix in ('.css','.md','.js','.cjs','.html','.json','.proto','.txt','.ps1','.cs'):
                b=b.replace(b'\r\n',b'\n')
            if name.startswith(('START-HERE', 'FEATURE-GUIDE')):
                b=portable_guide(b)
                require(VERSION.encode() in b, 'Wrong guide version')
                if name.startswith('START-HERE'):
                    require(b'MERIDIAN.exe' in b and b'Tools/Check-Startup.cmd' in b, 'Missing startup guidance')
                for cmd in re.findall(rb'Tools/[A-Za-z0-9.-]+\.cmd', b):
                    require(cmd.decode() in names, 'Unknown shortcut '+cmd.decode())
            require(read(name)==b,'Does not match source: '+name)
        require(read('runtime/MERIDIAN.exe')[:2]==b'MZ','Missing Windows runtime')
        verify_launcher(read('MERIDIAN.exe'), VERSION)
        for name in LAUNCHERS:
            cmd=read('Tools/'+name)
            require(b'\r\n' in cmd and b'%~dp0..' in cmd, f'Bad Tools launcher {name}')
        app=json.loads(read(APP_DIR+'package.json'))
        require('scripts' not in app, 'Portable app must not advertise developer commands')
        source = json.loads((Path(__file__).resolve().parents[1]/'app/package.json').read_text(encoding='utf8'))
        require(app == {k:v for k,v in source.items() if k != 'scripts'}, 'Portable metadata differs from source')
        require(APP_DIR+app['main'] in names,'Missing app main')
        require(app['version']==VERSION and app['productName']=='MERIDIAN','Unexpected release metadata')
        require(app.get('license')=='Apache-2.0','Unexpected app license')
        for required in ('LICENSE','NOTICE','TRADEMARK.md',SENSOR_LICENSE_DIR+'README.md',SENSOR_LICENSE_DIR+'MPL-2.0.txt'):
            require(required in names,f'Missing legal notice {required}')
        for entry in ('index','demo','settings','mobile','pair','setup'):
            base=APP_DIR+'src/renderer/'
            html=read(base+entry+'.html').decode()
            for script in re.findall(r'script[^>]* src="([^"]+)"',html):
                require(base+script in names,f'Missing script {script}')
            require(('v5/feed.js' in html)==(entry in ('demo','setup')),'Mixed entry points')
        print(f'OK {len(names)} files, {len(PIN)+len(EXTRAS)} pinned dependencies, version {app["version"]}')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('zip',type=Path)
    verify(p.parse_args().zip)
