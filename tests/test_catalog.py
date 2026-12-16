import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
import os
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/server'))
import catalog

RID = '20261216-154704-d7a40d82cb28'
VER = '05976297-0340-4ad9-8b4b-2a12814b5031'


def reject(fn):
    try:
        fn()
    except ValueError:
        return
    raise RuntimeError('Unsafe snapshot accepted')


class CatalogTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        store=self.root/'.catalog'
        (self.root/'releases'/RID).mkdir(parents=True)
        (self.root/'verified').mkdir()
        (self.root/'verified'/RID).touch()
        for part in ['approved','revisions','jobs','receipts']:
            (store/part).mkdir(parents=True)
        if os.name=='nt':
            self.enterContext(patch.object(catalog,'read',lambda p,*args:p.read_bytes()))
            self.enterContext(patch.object(catalog,'version',lambda r:RID))
        else:
            (self.root/'current').symlink_to(self.root/'releases'/RID,target_is_directory=True)
        self.payload=json.dumps(dict(releaseId=VER)).encode()
        self.digest=hashlib.sha256(self.payload).hexdigest()
        (store/'approved'/(VER+'.json')).write_bytes(self.payload)
        meta=dict(version=VER,target='staging',digest=self.digest)
        (store/'revisions'/(RID+'.json')).write_text(json.dumps(meta))
        self.store=store

    def test_active_requires_exact_environment_and_current_pointer(self):
        result=catalog.snapshot(self.root,'staging','active',RID)
        if result!=(RID,VER,self.payload):
            raise RuntimeError('Missing active catalog')
        reject(lambda:catalog.snapshot(self.root,'prod','active'))
        reject(lambda:catalog.snapshot(self.root,'staging','active','20260101-010101-abcdef000001'))
        reject(lambda:catalog.snapshot(self.root,'staging',VER))
        reject(lambda:catalog.snapshot(self.root,'staging','../secret'))

    def test_modified_snapshot_never_falls_back_to_git(self):
        (self.store/'approved'/(VER+'.json')).write_bytes(b'{}')
        reject(lambda:catalog.snapshot(self.root,'staging','active'))

    def test_only_explicit_unconsumed_production_request(self):
        (self.store/'jobs'/(VER+'.json')).write_bytes(self.payload)
        (self.store/'jobs'/(VER+'.ready')).write_text(self.digest)
        if catalog.snapshot(self.root,'prod',VER)[1]!=VER:
            raise RuntimeError('Missing approved request')
        (self.store/'receipts'/(VER+'.json')).write_bytes(b'{}')
        reject(lambda:catalog.snapshot(self.root,'prod',VER))
