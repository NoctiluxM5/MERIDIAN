"""Build the Win64 helper from source with local Roslyn and .NET Framework references."""
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

from windows_version import build_revision, version_parts

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'app/tools/sensors/SensorBridge.cs'
LIBRARY = 'LibreHardwareMonitorLib.dll'
LIBRARY_SHA = json.loads((ROOT / 'tools/base-runtime.json').read_text(encoding='utf8'))[
    'runtime/resources/app/tools/sensors/runtime/' + LIBRARY
]


def _description(version):
    return f'MERIDIAN SensorBridge {version} {build_revision()}'.rstrip()


def _roslyn():
    dotnet = shutil.which('dotnet')
    if not dotnet:
        raise RuntimeError('Install the .NET SDK for the SensorBridge source build')
    sdks = subprocess.check_output([dotnet, '--list-sdks'], text=True)
    candidates = []
    for line in sdks.splitlines():
        match = re.fullmatch(r'(\d+\.\d+\.\d+) \[(.+)\]', line)
        if match:
            sdk, root = match.groups()
            csc = Path(root) / sdk / 'Roslyn/bincore/csc.dll'
            if csc.is_file():
                candidates.append((tuple(map(int, sdk.split('.'))), csc))
    if not candidates:
        raise RuntimeError('A stable .NET SDK with Roslyn is required')
    return dotnet, max(candidates)[1]


def _references():
    if 'MERIDIAN_NETFX_REFS' in os.environ:
        refs = Path(os.environ['MERIDIAN_NETFX_REFS']).resolve()
    elif sys.platform == 'win32':
        refs = (Path(os.environ['ProgramFiles(x86)']) /
                'Reference Assemblies/Microsoft/Framework/.NETFramework/v4.7.2')
    else:
        refs = Path('/usr/lib/mono/4.7.2-api')
    paths = [refs / name for name in ('mscorlib.dll', 'System.dll')]
    if not all(p.is_file() for p in paths):
        raise RuntimeError('Install the .NET Framework 4.7.2 targeting pack or set MERIDIAN_NETFX_REFS')
    return paths


def _manifest(numeric):
    return f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly manifestVersion="1.0" xmlns="urn:schemas-microsoft-com:asm.v1">
  <assemblyIdentity version="{numeric}" name="MERIDIAN.SensorBridge" processorArchitecture="amd64" type="win32"/>
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3">
    <security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security>
  </trustInfo>
</assembly>
'''.encode('ascii')


def _normalized(source):
    return source.read_bytes().replace(b'\r\n', b'\n')


def verify_sensor_bridge(data: bytes, version: str, source: Path = SOURCE) -> None:
    """Check the helper's shape and metadata. Authentication is a separate step."""
    major, minor, patch, rev = version_parts(version)
    numeric = f'{major}.{minor}.{patch}.{rev}'
    pe = int.from_bytes(data[60:64], 'little')
    # PE32+ optional header, GUI subsystem, nonempty CLR runtime directory.
    if (not data.startswith(b'MZ') or data[pe:pe+6] != b'PE\0\0\x64\x86' or
            data[pe+24:pe+26] != b'\x0b\x02' or data[pe+92:pe+94] != b'\x02\0' or
            not int.from_bytes(data[pe+248:pe+252], 'little') or b'BSJB' not in data):
        raise ValueError('Expected a managed Win64 GUI SensorBridge')
    high, low = (major << 16) | minor, (patch << 16) | rev
    if (struct.pack('<6I', 0xFEEF04BD, 0x10000, high, low, high, low) not in data or
            _manifest(numeric) not in data):
        raise ValueError('Unexpected SensorBridge version or execution level')
    for token in ('MERIDIAN', 'SensorBridge.exe', _description(version), numeric, version, '--self-test'):
        if token.encode('utf-16le') not in data:
            raise ValueError('Missing SensorBridge metadata: ' + token)
    if sha256(_normalized(source)).hexdigest().encode('ascii') not in data or LIBRARY_SHA.encode('ascii') not in data:
        raise ValueError('Unexpected SensorBridge source or library digest')


def build_sensor_bridge(source: Path, library: bytes, version: str) -> bytes:
    """Use only the pinned LHM reference and fixed input names. No restore or downloads."""
    if sha256(library).hexdigest() != LIBRARY_SHA:
        raise ValueError('Unrecognized LibreHardwareMonitorLib.dll')
    numeric = '.'.join(map(str, version_parts(version)))
    code = _normalized(source)
    metadata = f'''using System.Reflection;
[assembly: AssemblyTitle("{_description(version)}")]
[assembly: AssemblyProduct("MERIDIAN")]
[assembly: AssemblyVersion("{numeric}")]
[assembly: AssemblyFileVersion("{numeric}")]
[assembly: AssemblyInformationalVersion("{version}")]
[assembly: AssemblyMetadata("SourceSHA256", "{sha256(code).hexdigest()}")]
[assembly: AssemblyMetadata("LibrarySHA256", "{LIBRARY_SHA}")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.7.2")]
'''
    dotnet, csc = _roslyn()
    refs = _references()
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        (folder / LIBRARY).write_bytes(library)
        (folder / 'SensorBridge.cs').write_bytes(code)
        (folder / 'SensorBridge.manifest').write_bytes(_manifest(numeric))
        (folder / 'BuildInfo.cs').write_bytes(metadata.encode('ascii'))
        subprocess.run([
            dotnet, str(csc), '-noconfig', '-nologo', '-nostdlib+', '-deterministic+',
            '-optimize+', '-debug-', '-platform:x64', '-target:winexe', '-codepage:65001',
            *['-r:' + str(p) for p in refs], '-r:' + LIBRARY,
            '-win32manifest:SensorBridge.manifest', '-out:SensorBridge.exe',
            'SensorBridge.cs', 'BuildInfo.cs',
        ], cwd=folder, check=True)
        data = (folder / 'SensorBridge.exe').read_bytes()
    verify_sensor_bridge(data, version, source)
    return data
