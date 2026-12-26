"""Audit tracked paths. Does not inspect the user's profile."""
from pathlib import PurePosixPath
import json
import re
import subprocess
from package import ROOT, APP, file_list, PIN, EXTRAS, LAUNCHERS, VERSION
files=set(subprocess.check_output(['git','ls-files','-z'],cwd=ROOT).decode().rstrip('\0').split('\0'))
if not files or '' in files:
    raise SystemExit('Run in a checkout with tracked source files')
for f in files:
    p=PurePosixPath(f.lower())
    if (set(p.parts)&{'runtime','node_modules','telemetry-samples','evidence','personal-info','logs'} or
        p.name.startswith(('.env','sensor-live','telemetry-auth')) or p.name in ('attributes.xml','display.json') or
        p.suffix in ('.log','.bin','.zip','.exe','.dll','.pdb','.mp4','.dmp','.bak','.pem','.key')):
        raise SystemExit('Private or generated file in index: '+f)
if set(LAUNCHERS) != {p.name for p in (ROOT/'launch').glob('*.cmd')}:
    raise SystemExit('Windows launcher list differs from launch/*.cmd')
for cmd in LAUNCHERS:
    data=(ROOT/'launch'/cmd).read_bytes()
    if any(v != VERSION.encode() for v in re.findall(rb'MERIDIAN ([0-9]+\.[0-9]+\.[0-9]+(?:-dev)?)\b', data)):
        raise SystemExit('Launcher version mismatch in '+cmd)
    if b'\r\n' not in data or b'\n' in data.replace(b'\r\n',b''):
        raise SystemExit('Expected CRLF in '+cmd)
for _,p in file_list():
    if p.is_relative_to(APP) and p.relative_to(APP).as_posix() in EXTRAS:
        continue
    if p.relative_to(ROOT).as_posix() not in files:
        raise SystemExit('Missing source '+str(p))
package=json.loads((APP/'package.json').read_text(encoding='utf8'))
lock=json.loads((APP/'package-lock.json').read_text(encoding='utf8'))
if lock['version']!=package['version'] or lock['packages']['']['dependencies']!=package['dependencies']:
    raise SystemExit('Version/dependency mismatch')
print(len(files),'tracked files and',len(PIN)+len(EXTRAS),'pinned runtime entries')
