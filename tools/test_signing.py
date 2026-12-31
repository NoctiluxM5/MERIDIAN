"""Offline policy tests. Do not require provider credentials or Windows."""
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from prepare_signing import POLICY, TARGETS, check_policy, prepare

class SigningPolicyTests(unittest.TestCase):
    def test_only_project_executables(self):
        check_policy(POLICY.read_bytes())

    def test_fresh_staging_area(self):
        with TemporaryDirectory() as directory:
            out = Path(directory)/'unused'
            files = [(b'app', b'helper'), (b'perf', b'helper')]
            with patch('prepare_signing.verify', side_effect=files*2):
                prepare('full.zip', 'perf.zip', out)
                with self.assertRaises(FileExistsError):
                    prepare('full.zip', 'perf.zip', out)
            inputs = out/'inputs'
            self.assertEqual({x.relative_to(inputs).as_posix() for x in inputs.rglob('*') if x.is_file()}, set(TARGETS))
            self.assertEqual([(inputs/x).read_bytes() for x in TARGETS], [b'app', b'perf', b'helper'])
            self.assertTrue((out/'receipt.json').is_file())

    def test_mismatched_builds_cannot_be_staged(self):
        for second in [(b'app', b'helper'), (b'perf', b'other')]:
            with TemporaryDirectory() as directory, patch('prepare_signing.verify', side_effect=[(b'app', b'helper'), second]):
                out = Path(directory)/'unused'
                with self.assertRaises(ValueError):
                    prepare('full.zip', 'perf.zip', out)
                self.assertFalse(out.exists())

    def test_reject_policy_drift(self):
        xml = POLICY.read_bytes()
        for before, after in [
                (b'meridian/MERIDIAN.exe', b'**/*.exe'),
                (b'performance/MERIDIAN.exe', b'meridian/MERIDIAN.exe'),
                (b'shared/SensorBridge.exe', b'shared/LibreHardwareMonitorLib.dll'),
                (b'product-name="MERIDIAN"', b'product-name="*"'),
                (b'product-version="${version}"', b'product-version="*"'),
                (b'required="true"', b'required="false"'),
                (b'<authenticode-sign />', b'<authenticode-sign /><authenticode-sign />'),
                (b'</zip-file>', b'<pe-file path="extra.exe" /></zip-file>')]:
            with self.subTest(pattern=after):
                self.assertIn(before, xml)
                with self.assertRaises(ValueError):
                    check_policy(xml.replace(before, after, 1))

if __name__ == '__main__':
    unittest.main()
