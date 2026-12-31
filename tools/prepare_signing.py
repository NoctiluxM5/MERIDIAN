"""Offline signing rehearsal. Never submit, sign, publish or change the input ZIPs."""
import argparse
import json
from pathlib import Path
from xml.etree import ElementTree as ET

from editions import DEFAULT, PERFORMANCE
from package import BRIDGE_SOURCE, PIN, REVISION, SENSOR_LIB, VERSION, digest
from verify import verify

POLICY = Path(__file__).parent / 'signing/artifact-configuration.xml'
TARGETS = ('meridian/MERIDIAN.exe', 'performance/MERIDIAN.exe', 'shared/SensorBridge.exe')
NS = '{http://signpath.io/artifact-configuration/v1}'


def check_policy(policy):
    """Enforce the local allowlist. Provider-side validation is still required."""
    root = ET.fromstring(policy)
    if (root.tag != NS+'artifact-configuration' or
            [c.tag for c in root] != [NS+'parameters', NS+'zip-file'] or
            len(root[0]) != 1 or len(root[0][0]) or root[0][0].tag != NS+'parameter' or
            root[0][0].attrib != {'name':'version','required':'true'} or
            any(x.attrib for x in (root,root[0],root[1])) or len(root[1]) != len(TARGETS)):
        raise ValueError('Unexpected signing policy or target count')
    for name,entry in zip(TARGETS,root[1],strict=True):
        if (entry.tag != NS+'pe-file' or len(entry)!=1 or entry[0].tag != NS+'authenticode-sign' or
                len(entry[0]) or entry[0].attrib or entry.attrib != {
                    'path':name, 'product-name':'MERIDIAN', 'product-version':'${version}',
                    'original-filename':Path(name).name}):
            raise ValueError('Signing must be limited to the two launchers and shared helper')


def prepare(full, performance, dest):
    policy = POLICY.read_bytes()
    check_policy(policy)
    launcher, bridge = verify(full, DEFAULT, rebuild=True)
    local, other = verify(performance, PERFORMANCE, rebuild=True)
    if bridge!=other or launcher==local:
        raise ValueError('Expected two distinct launchers and byte-identical helpers')
    targets = dict(zip(TARGETS, (launcher,local,bridge), strict=True))
    manifest = {
        'mode':'unsigned-rehearsal', 'product':'MERIDIAN', 'version':VERSION, 'revision':REVISION,
        'policySha256':digest(policy), 'librarySha256':PIN[SENSOR_LIB],
        'sourceSha256':digest(BRIDGE_SOURCE.read_bytes().replace(b'\r\n',b'\n')),
        'files':{name:digest(data) for name,data in targets.items()}
    }
    # Only inputs/ would ever be submitted. Keep the receipt beside that directory.
    dest.mkdir(parents=True,exist_ok=False)
    for name,data in targets.items():
        path=dest/'inputs'/name
        path.parent.mkdir(parents=True)
        with path.open('xb') as f:
            f.write(data)
        if digest(path.read_bytes()) != manifest['files'][name]:
            raise ValueError('Staging readback failed')
    (dest/'receipt.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
    print('Unsigned rehearsal OK. Three source-built inputs. No upload, keys or signing request.')


if __name__ == '__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('full',type=Path)
    cli.add_argument('performance',type=Path)
    cli.add_argument('--out',type=Path,required=True)
    args=cli.parse_args()
    prepare(args.full,args.performance,args.out)
