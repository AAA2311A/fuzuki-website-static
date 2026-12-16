import io
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/server'))
import production as prod

OLD = '20261216-100231-000000000001'
NEW = '20261216-110000-000000000002'


def must_reject(operation, message):
    try:
        operation()
    except ValueError as error:
        if message in str(error):
            return
        raise
    raise RuntimeError('Unsafe operation accepted')


class Production(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root/'verified').mkdir()
        for rid in (OLD,NEW):
            (self.root/'releases'/rid).mkdir(parents=True)
        self.enterContext(patch.object(prod,'ROOT',self.root))

    def test_drill_rollback_is_blocked(self):
        (self.root/'verified'/OLD).touch()
        (self.root/'releases'/OLD/'robots.txt').write_bytes(b'User-agent: *\nDisallow: /\n')
        must_reject(lambda:prod.target(['rollback',OLD]),'Refusing drill')

    def test_bad_health_restores_original(self):
        changes=[]
        def check(rid):
            if rid==NEW:
                raise ValueError('Health failed')
        with patch.object(prod,'probe',check),patch.object(prod.bundle,'point',lambda name,rid:changes.append((name,rid))):
            must_reject(lambda:prod.activate(OLD,NEW),'Health failed')
        if changes!=[('current',NEW),('current',OLD)] or (self.root/'verified'/NEW).exists():
            raise RuntimeError('Failure was not rolled back')

    def test_disallow_unsafe_package_entries(self):
        for name in ('../bad.html','site.pdf','x/../bad.html','.env','x.py'):
            buf=io.BytesIO()
            with tarfile.open(mode='w:gz',fileobj=buf) as archive:
                entry=tarfile.TarInfo(name)
                entry.size=1
                archive.addfile(entry,io.BytesIO(b'x'))
            must_reject(lambda:prod.bundle.stage(buf.getvalue(),self.root,NEW),'Unexpected static entry')
