"""Render the Win64 resources in the build directory. Never edit the checkout."""
from pathlib import Path
import json
import re
import shutil
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'launch' / 'LauncherSource'


def version_parts(version):
    core = version.removesuffix('-dev')
    if not re.fullmatch(r'(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}', core):
        raise ValueError('Version must be X.Y.Z or X.Y.Z-dev')
    parts = tuple(map(int, core.split('.'))) + (0,)
    if max(parts) > 65535:
        raise ValueError('PE version components cannot exceed 65535')
    return parts


def checked_version():
    app = ROOT / 'app'
    manifest = json.loads((app/'package.json').read_text(encoding='utf8'))
    lock = json.loads((app/'package-lock.json').read_text(encoding='utf8'))
    version = manifest['version']
    version_parts(version)
    if not version == lock['version'] == lock['packages']['']['version']:
        raise ValueError('Manifest and lockfile versions disagree')
    return version


def build_revision():
    """Revision identifies a preview without changing npm or PE ProductVersion."""
    meta = json.loads((ROOT/'app/package.json').read_text(encoding='utf8'))
    rev = meta.get('buildRevision', '')
    if rev and (not meta['version'].endswith('-dev') or not re.fullmatch(r'R[1-9][0-9]{0,2}', rev)):
        raise ValueError('Only development builds accept a preview revision (R1 to R999)')
    return rev


def render(version, product='MERIDIAN'):
    parts = version_parts(version)
    numeric = '.'.join(map(str, parts))
    rc = (SOURCE/'meridian.rc').read_text(encoding='utf8')
    rc = (rc.replace('@NAME@', product).replace('@TUPLE@', ','.join(map(str, parts)))
          .replace('@NUMERIC@', numeric).replace('@PRODUCT@', version)
          .replace('@FLAGS@', '2' if version.endswith('-dev') else '0'))
    manifest = (SOURCE/'meridian.manifest').read_text(encoding='utf8')
    manifest = manifest.replace('@EDITION@', 'FlightInstruments' if product == 'MERIDIAN' else 'Performance')
    manifest = manifest.replace('@NAME@', product)
    return rc, manifest.replace('@NUMERIC@', numeric)


def verify_launcher(data, version, product='MERIDIAN'):
    """Check the PE header, GUI subsystem, fixed version info, strings and manifest."""
    major, minor, patch, revision = version_parts(version)
    pe = int.from_bytes(data[60:64], 'little')
    if (not data.startswith(b'MZ') or data[pe:pe+6] != b'PE\0\0\x64\x86' or
            data[pe+24:pe+26] != b'\x0b\x02' or data[pe+92:pe+94] != b'\x02\x00'):
        raise ValueError('Expected a Win64 GUI executable')
    high, low = (major << 16) | minor, (patch << 16) | revision
    fixed = struct.pack('<6I', 0xFEEF04BD, 0x10000, high, low, high, low)
    pos = data.find(fixed)
    if pos < 0 or (data[pos+28] & 2) != (2 if version.endswith('-dev') else 0):
        raise ValueError('File/product version or prerelease flag mismatch')
    numeric = f'{major}.{minor}.{patch}.{revision}'
    for token in ('--meridian-launcher', 'MERIDIAN', product+' '+version, numeric, version):
        if (token+'\0').encode('utf-16le') not in data:
            raise ValueError('Missing launcher metadata: '+token)
    if f'<description>{product}</description>'.encode() not in data:
        raise ValueError('Incorrect product in manifest')
    if f'assemblyIdentity version="{numeric}"'.encode() not in data or b'level="asInvoker"' not in data:
        raise ValueError('Missing or incorrect application manifest')


def compile_launcher(folder, version, product='MERIDIAN'):
    prefix = '' if sys.platform == 'win32' else 'x86_64-w64-mingw32-'
    cc, windres = (shutil.which(prefix+name) for name in ('gcc','windres'))
    if not cc or not windres:
        raise RuntimeError('Install MinGW-w64 x64 with gcc and windres on PATH')
    target = subprocess.check_output([cc,'-dumpmachine'], text=True).strip()
    if not target.startswith('x86_64-w64-mingw32'):
        raise RuntimeError('Expected x64 MinGW-w64, got '+target)
    rc, manifest = render(version, product)
    (folder/'meridian.rc').write_text(rc, encoding='utf8', newline='\n')
    (folder/'meridian.manifest').write_text(manifest, encoding='utf8', newline='\n')
    shutil.copyfile(ROOT/'app/assets/icon.ico', folder/'icon.ico')
    shutil.copyfile(SOURCE/'meridian.c', folder/'meridian.c')
    subprocess.run([windres,'meridian.rc','-O','coff','-o','metadata.o'], cwd=folder, check=True)
    subprocess.run([cc, '-Os', '-std=c11', '-ffreestanding', '-fno-builtin',
                    '-fno-stack-protector', '-nostdlib', '-mwindows', '-Wl,--no-insert-timestamp',
                    '-Wl,--entry,MeridianStart', '-o','MERIDIAN.exe','meridian.c','metadata.o',
                    '-lkernel32','-luser32'], cwd=folder, check=True)
    data = (folder/'MERIDIAN.exe').read_bytes()
    verify_launcher(data, version, product)
    return data
