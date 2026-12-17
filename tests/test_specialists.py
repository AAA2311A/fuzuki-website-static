import io
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/server'))
import staging


class OcrResources(unittest.TestCase):
    def test_exact_paths_only(self):
        paths = ['crossref/ocr/tesseract-core-lstm.wasm', 'crossref/ocr/eng.traineddata.gz']
        for name in paths + ['crossref/ocr/extra.gz', 'crossref/ocr/sub/eng.traineddata.gz',
                             'drawings/tesseract-core-lstm.wasm', 'crossref/ocr/other.wasm',
                             'crossref/ocr/../eng.traineddata.gz', 'ocr/eng.traineddata.gz']:
            buf = io.BytesIO()
            with tarfile.open(fileobj=buf, mode='w:gz') as archive:
                member = tarfile.TarInfo(name)
                member.size = 1
                archive.addfile(member, io.BytesIO(b'x'))
            with self.subTest(name=name), tempfile.TemporaryDirectory() as folder:
                try:
                    staging.stage(buf.getvalue(), Path(folder), 'test')
                except ValueError as error:
                    # Allowed files reach the full-site completeness check.
                    expected = 'Required static content missing' if name in paths else 'Unexpected static entry'
                    if str(error) != expected:
                        raise
                    if (Path(folder) / name).exists() != (name in paths):
                        self.fail(name)
                else:
                    self.fail('Incomplete site accepted')
