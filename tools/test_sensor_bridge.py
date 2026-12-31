"""Probe a fresh helper in isolation. Never launch an executable supplied by the caller."""
import argparse
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from sensor_bridge import SOURCE, build_sensor_bridge, verify_sensor_bridge
from windows_version import build_revision, checked_version


def run_tests(library):
    version = checked_version()
    data = build_sensor_bridge(SOURCE, library, version)

    class BridgeTests(unittest.TestCase):
        def test_reproducible_after_another_checkout(self):
            with TemporaryDirectory() as directory:
                source = Path(directory) / 'another checkout.cs'
                source.write_bytes(SOURCE.read_bytes().replace(b'\r\n', b'\n').replace(b'\n', b'\r\n'))
                self.assertEqual(data, build_sensor_bridge(source, library, version))
                source.write_bytes(source.read_bytes() + b'\n// source changed')
                with self.assertRaisesRegex(ValueError, 'digest'):
                    verify_sensor_bridge(data, version, source)

        def test_wrong_dependency(self):
            with self.assertRaisesRegex(ValueError, 'LibreHardwareMonitorLib'):
                build_sensor_bridge(SOURCE, library + b'!', version)

        def test_wrong_architecture_subsystem_or_manifest(self):
            pe = int.from_bytes(data[60:64], 'little')
            for offset in (pe+4, pe+92, data.index(b'asInvoker')):
                altered = bytearray(data)
                altered[offset] ^= 1
                with self.subTest(offset=offset), self.assertRaises(ValueError):
                    verify_sensor_bridge(bytes(altered), version)

        def test_no_hardware_probe(self):
            # No LHM assembly or driver in this folder. The probe must not need either.
            with TemporaryDirectory(prefix='MERIDIAN test ') as tmp:
                exe = Path(tmp) / 'SensorBridge.exe'
                exe.write_bytes(data)
                prefix = [] if sys.platform == 'win32' else ['mono']
                receipt = f'MERIDIAN SensorBridge {version} {build_revision()}'.rstrip() + ' OK'
                for args, code, output in [(['--self-test'], 0, receipt),
                                           (['--once', '--self-test'], 2, '')]:
                    result = subprocess.run([*prefix, str(exe), *args], cwd=tmp, timeout=15,
                                            stdin=subprocess.DEVNULL, capture_output=True, text=True)
                    self.assertEqual(result.returncode, code, result.stderr)
                    self.assertEqual(result.stdout.strip(), output)
                    self.assertEqual(list(Path(tmp).iterdir()), [exe])

    suite = unittest.defaultTestLoader.loadTestsFromTestCase(BridgeTests)
    if not unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful():
        raise SystemExit(1)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('library', type=Path, help='Path to pinned LibreHardwareMonitorLib.dll')
    run_tests(parser.parse_args().library.read_bytes())
