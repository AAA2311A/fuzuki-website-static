"""Forced command for environment-bound, snapshot-aware static deployments (Python 3.6+)."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import stat
import sys
import time
import uuid

BASE = Path('/srv/fuzuki/website')
PUBLIC = Path('/srv/fuzuki/shared/public-bundle/catalogs')
MAX = 12 * 1024 * 1024
IDENTITY = re.compile(r'[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}')
HASH = re.compile('[a-f0-9]{64}')
BUILD = re.compile(r'\d{8}-\d{6}-[a-f0-9]{12}')
CODE = re.compile('[a-f0-9]{40}')
SEED = '31a946b1a4c7229c34e32ba0e06b4c17d742daa39b7afa79fa4a5f9c57cea4c5'


# ──────────────────── 版本与文件校验 ────────────────────
def require(valid, reason):
    if not valid:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path, limit=MAX):
    with os.fdopen(os.open(str(path), os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), 'rb') as f:
        info = os.fstat(f.fileno())
        require(stat.S_ISREG(info.st_mode) and 0 < info.st_size <= limit, 'Unexpected file')
        data = f.read(limit+1)
        require(len(data) == info.st_size, 'File changed')
        return data


def atomic(dst, raw, mode=0o600):
    pending = dst.parent/('.pending-'+uuid.uuid4().hex)
    with pending.open('xb') as f:
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    pending.chmod(mode)
    pending.replace(dst)


def keep(dst, raw, mode=0o600):
    if dst.exists():
        require(read(dst, len(raw)) == raw, 'Immutable version conflict')
    else:
        atomic(dst, raw, mode)


def version(root):
    current = (root/'current').resolve()
    require(current.parent == root/'releases' and BUILD.fullmatch(current.name)
            and (root/'verified'/current.name).is_file(), 'Unverified active release')
    return current.name


def snapshot(root, target, selection, expected=None):
    head = version(root)
    require(not expected or expected == head, 'Head changed while building')
    store = root/'.catalog'
    if selection == 'active':
        meta = json.loads(read(store/'revisions'/(head+'.json'), 4096))
        key = meta['version']
        require(meta['target'] == target and IDENTITY.fullmatch(key), 'Missing release binding')
        raw = read(store/'approved'/(key+'.json'))
        require(meta['digest'] == digest(raw), 'Snapshot digest mismatch')
    else:
        require(target == 'prod' and IDENTITY.fullmatch(selection), 'Invalid approval request')
        key = selection
        marker = store/'jobs'/(key+'.ready')
        require(not (store/'receipts'/(key+'.json')).exists(), 'Request already closed')
        require(0 <= time.time()-marker.stat().st_mtime < 86400, 'Approval expired')
        raw = read(store/'jobs'/(key+'.json'))
        require(read(marker,64).decode() == digest(raw), 'Candidate changed')
    require(json.loads(raw)['releaseId'] == key, 'Catalog identity mismatch')
    return head, key, raw


def pdf_check(store, record):
    baseline = read(store/'seed.json')
    require(digest(baseline) == SEED, 'Unknown baseline')
    original = json.loads(baseline)['catalogs']
    require(len(record['catalogs']) == len(original) == 35, 'Document count')
    promote = []
    for doc, prior in zip(record['catalogs'], original):
        require(doc['id'] == prior['id'], 'Document identity')
        name = doc['filename']
        if doc['sha256'] == prior['sha256']:
            require(name == prior['filename'], 'Document path')
            path = PUBLIC/name
        else:
            require(HASH.fullmatch(doc['sha256']) and name == doc['sha256']+'.pdf', 'Document filename')
            path = PUBLIC/'editions'/name
            if not path.exists():
                path = store/'uploads'/name
                promote.append((path, doc['sha256']))
        buf = read(path, 64*1024*1024)
        require(len(buf)==doc['sizeBytes'] and buf.startswith(b'%PDF-') and digest(buf)==doc['sha256'], 'Document hash')
    return promote


# ──────────────────── 按环境接收与原子切换 ────────────────────
def load(target):
    script = 'staging.py' if target == 'staging' else 'production.py'
    spec = importlib.util.spec_from_file_location('installer', str(Path(__file__).with_name(script)))
    installer = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(installer)
    return installer


def receipt(store, key, checksum, status, **extra):
    value = dict(version=key, digest=checksum, status=status, **extra)
    atomic(store/'receipts'/(key+'.json'), json.dumps(value).encode())


def check_render(dest, data):
    for lang in ['zh-CN','en']:
        index = json.loads(read(dest/'indexes'/(lang+'.json')))
        require(index['releaseId']==data['releaseId'] and index['locale']==lang, 'Wrong catalog version')
        rows = [{'specs':p['specs'],'product':p['locales'][lang]} for p in data['products']]
        require(len(rows)==414 and index['rows']==rows, 'Rendered index differs from snapshot')
        downloads = read(dest/'views'/lang/'downloads.html').decode()
        for doc in data['catalogs']:
            require('/catalogs/'+doc['filename'] in downloads or
                    '/catalogs/editions/'+doc['filename'] in downloads, 'Missing document link')


def deploy(root, target, args):
    require(len(args)==7, 'Expected pinned deployment')
    rid, checksum, commit, before, selection, bound, template = args
    require(CODE.fullmatch(commit) and BUILD.fullmatch(rid) and rid.endswith('-'+commit[:12])
            and BUILD.fullmatch(before) and HASH.fullmatch(checksum) and HASH.fullmatch(bound), 'Invalid pins')
    head, key, raw = snapshot(root, target, selection, before)
    require(digest(raw)==bound, 'Superseded snapshot')
    store = root/'.catalog'
    if target=='staging':
        require(HASH.fullmatch(template) and (store/'templates'/template).is_file(), 'Missing staged source')
    else:
        require(template=='-', 'Unexpected production source')
    api = load(target)
    stage = api if target=='staging' else api.bundle
    require(stage.ROOT==root and rid!=head, 'Wrong target or replay')
    data = sys.stdin.buffer.read(stage.LIMIT+1)
    require(len(data)<=stage.LIMIT and digest(data)==checksum, 'Archive digest')
    record = json.loads(raw)
    start=time.monotonic()
    try:
        stage.install(rid, data, checksum)
        check_render(root/'releases'/rid,record)
        if target=='prod':
            api.ready(rid)
            for source, value in pdf_check(store,record):
                buf=read(source,64*1024*1024)
                require(digest(buf)==value, 'Upload changed')
                keep(PUBLIC/'editions'/source.name, buf, 0o644)
        keep(store/'approved'/(key+'.json'),raw)
        meta=dict(target=target, version=key, digest=bound, commit=commit, template=template)
        keep(store/'revisions'/(rid+'.json'), json.dumps(meta,sort_keys=True).encode())
        if target=='prod':
            api.activate(head,rid)
        else:
            stage.point('current',rid)
            try:
                stage.probe(rid)
                (root/'verified'/rid).touch()
                stage.point('previous',head)
            except Exception:
                stage.point('current',head)
                stage.probe(head)
                raise
    except Exception:
        if selection!='active':
            receipt(store,key,bound,'failed',reason='生产发布校验失败，请检查工作流')
        raise
    if selection!='active':
        receipt(store,key,bound,'success',release=rid,previous=head)
    print(json.dumps(dict(status='ok',environment=target,current=rid,previous=head,
                          commit=commit,catalog=key,sha256=bound,seconds=round(time.monotonic()-start,3))))


def main(target,cmd):
    import fcntl
    require(target in ('staging','prod') and cmd, 'Missing target')
    root = BASE/target
    if cmd[0]=='template' and target=='staging':
        require(len(cmd)==2 and HASH.fullmatch(cmd[1]),'Invalid template pin')
        raw=sys.stdin.buffer.read(160*1024*1024+1)
        require(0<len(raw)<=160*1024*1024 and digest(raw)==cmd[1], 'Template hash')
        keep(root/'.catalog'/'templates'/cmd[1],raw)
        return
    if cmd[0]=='rollback' and target=='prod':
        require(len(cmd)==2, 'Missing rollback version')
        load('prod').receive()
        return
    with (root/'.deploy.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        if cmd[0]=='snapshot' and len(cmd)==2:
            head,key,raw = snapshot(root,target,cmd[1])
            sys.stdout.buffer.write((' '.join([head,key,digest(raw)])+'\n').encode()+raw)
            return
        require(cmd[0]=='deploy-v2','Unbound deployments disabled')
        deploy(root,target,cmd[1:])


if __name__=='__main__':
    try:
        os.umask(0o022)
        main(sys.argv[1],os.environ.get('SSH_ORIGINAL_COMMAND','').split())
    except Exception as exc:
        print('Deployment stopped:',exc.__class__.__name__,file=sys.stderr)
        sys.exit(1)
