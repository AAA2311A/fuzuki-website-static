"""Phase 1 static releases. Invoked by a fixed SSH command on Linux."""
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tarfile
import tempfile
import time
from urllib.request import build_opener, ProxyHandler, HTTPRedirectHandler

ROOT = Path('/srv/fuzuki/website')
HEALTH = {'staging': 'http://127.0.0.1:18717/', 'prod': 'http://127.0.0.1:18718/'}
LIMIT = 2 * 1024 * 1024
RID = re.compile(r'[0-9]{8}-[0-9]{6}-[0-9a-f]{12}')
VERSION = re.compile(rb'name="fuzuki-release" content="(v0\.[12]\.0-drill)"')
ROBOTS = b'User-agent: *\nDisallow: /\n'


# ──────────────────── 发布包校验 ────────────────────

def release_id(value):
    if not RID.fullmatch(value):
        raise ValueError('Invalid release ID')
    return value


def check_page(page, rid):
    match = VERSION.search(page)
    if not match or ('name="fuzuki-build" content="%s"' % rid).encode() not in page:
        raise ValueError('Release metadata mismatch')
    if not re.search(rb'<title>\s*[^<\s]', page) or b'noindex, nofollow' not in page:
        raise ValueError('Invalid title or robots metadata')
    version = match.group(1)
    if b'>' + version + b'</h1>' not in page:
        raise ValueError('Visible version mismatch')
    return version.decode()


def unpack(data, rid):
    if not data or len(data) > LIMIT:
        raise ValueError('Unexpected archive size')
    contents = {}
    with tarfile.open(fileobj=io.BytesIO(data), mode='r:gz') as archive:
        for member in archive:
            if (member.name not in ('index.html', 'robots.txt') or member.name in contents
                    or not member.isfile() or not 0 < member.size <= LIMIT):
                raise ValueError('Unexpected archive member')
            contents[member.name] = archive.extractfile(member).read()
    if set(contents) != {'index.html', 'robots.txt'}:
        raise ValueError('Missing drill files')
    check_page(contents['index.html'], rid)
    if contents['robots.txt'].replace(b'\r\n', b'\n') != ROBOTS:
        raise ValueError('Missing crawler exclusion')
    contents['robots.txt'] = ROBOTS
    return contents


def install(base, rid, data):
    contents = unpack(data, rid)
    dest = base / 'releases' / rid
    if dest.is_symlink():
        raise ValueError('Unexpected symlink')
    if dest.exists():
        if set(p.name for p in dest.iterdir()) != set(contents) or any(
                (dest / name).read_bytes() != body for name, body in contents.items()):
            raise ValueError('Release is immutable')
        return
    tmp = Path(tempfile.mkdtemp(dir=str(base / 'releases'), prefix='.upload-'))
    try:
        tmp.chmod(0o755)
        for name, body in contents.items():
            (tmp / name).write_bytes(body)
            (tmp / name).chmod(0o644)
        tmp.rename(dest)
    finally:
        if tmp.exists():
            shutil.rmtree(str(tmp))


# ──────────────────── 指针与健康检查 ────────────────────

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def current(base, name):
    pointer = base / name
    if not pointer.is_symlink():
        if pointer.exists():
            raise ValueError('Refusing to replace a non-symlink')
        return None
    rid = release_id(Path(os.readlink(str(pointer))).name)
    if pointer.resolve() != (base / 'releases' / rid).resolve():
        raise ValueError('Pointer outside release root')
    return rid


def point(base, name, rid):
    pointer = base / name
    if rid is None:
        if pointer.is_symlink():
            pointer.unlink()
        return
    pending = base / ('.' + name + '-' + os.urandom(6).hex())
    pending.symlink_to(Path('releases') / release_id(rid), target_is_directory=True)
    os.replace(str(pending), str(pointer))


def probe(url, rid, expected):
    opener = build_opener(ProxyHandler({}), NoRedirect())
    with opener.open(url, timeout=4) as res:
        if res.status != 200 or 'noindex' not in res.headers.get('X-Robots-Tag', '').lower():
            raise RuntimeError('Unexpected HTTP status or crawler header')
        body = res.read(LIMIT + 1)
    version = check_page(body, rid)
    if body != expected:
        raise RuntimeError('Served bytes do not match release')
    with opener.open(url + 'robots.txt', timeout=4) as res:
        if res.status != 200 or res.read(128) != ROBOTS:
            raise RuntimeError('Invalid live robots.txt')
    return version


def trim(base, limit):
    keep = {current(base, 'current'), current(base, 'previous')} - {None}
    releases = sorted((p for p in (base / 'releases').iterdir()
                       if RID.fullmatch(p.name) and p.is_dir() and not p.is_symlink()), reverse=True)
    for path in releases:
        if len(keep) < limit:
            keep.add(path.name)
        if path.name not in keep:
            marker = base / 'verified' / path.name
            if marker.exists():
                marker.unlink()
            shutil.rmtree(str(path))


# ──────────────────── 切换与回退 ────────────────────

def change(base, env, operation, target, data, url):
    start = time.monotonic()
    old = current(base, 'current')
    previous = current(base, 'previous')
    if operation == 'rollback':
        if not old or (target == 'previous' and not previous):
            raise ValueError('No rollback target')
        rid = previous if target == 'previous' else release_id(target)
        if not (base / 'verified' / rid).is_file():
            raise ValueError('Target has no successful health check')
    elif operation in ('deploy', 'drill-fail'):
        rid = release_id(target)
        if operation == 'drill-fail' and (env != 'prod' or not old or old == rid):
            raise ValueError('Failure drill needs an existing isolated production release')
        install(base, rid, data)
    else:
        raise ValueError('Unknown operation')
    dest = base / 'releases' / rid
    if dest.is_symlink() or not dest.is_dir():
        raise ValueError('Unknown release')
    expected = (dest / 'index.html').read_bytes()
    check_page(expected, rid)
    if rid != old:
        point(base, 'current', rid)
    try:
        # A missing resource exercises the real HTTP rollback path in the isolated drill.
        path = url + '__failed_health_check__' if operation == 'drill-fail' else url
        version = probe(path, rid, expected)
        if operation == 'drill-fail':
            raise RuntimeError('Fault injection unexpectedly returned a valid page')
        (base / 'verified' / rid).touch()
        if old and rid != old:
            point(base, 'previous', old)
    except Exception:
        if rid != old:
            point(base, 'current', old)
            if old:
                probe(url, old, (base / 'releases' / old / 'index.html').read_bytes())
            print(json.dumps({'event': 'restored', 'current': old, 'failed': rid}), flush=True)
        raise
    trim(base, 5 if env == 'staging' else 10)
    return {'status': 'ok', 'environment': env, 'current': rid, 'version': version,
            'previous': current(base, 'previous'), 'seconds': round(time.monotonic() - start, 3)}


def run(args):
    import fcntl
    mode, env = args[:2]
    url = HEALTH[env]
    base = ROOT / env
    if mode == 'receive':
        parts = os.environ.get('SSH_ORIGINAL_COMMAND', '').split()
        if len(parts) == 2 and parts[0] == 'rollback' and env == 'prod':
            operation, target = parts
            data = None
        elif len(parts) == 3 and parts[0] in ('deploy', 'drill-fail'):
            operation, target, digest = parts
            data = sys.stdin.buffer.read(LIMIT + 1)
            if hashlib.sha256(data).hexdigest() != digest:
                raise ValueError('Invalid transfer digest')
        else:
            raise ValueError('Invalid SSH command')
    elif mode == 'deploy' and len(args) == 5 and args[4] == url:
        operation, target = 'deploy', args[2]
        with open(args[3], 'rb') as archive:
            data = archive.read(LIMIT + 1)
    else:
        raise ValueError('Expected a fixed local health endpoint')
    with (base / '.deploy.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        print(json.dumps(change(base, env, operation, target, data, url)), flush=True)


if __name__ == '__main__':
    try:
        run(sys.argv[1:])
    except Exception as error:
        print('Deployment failed:', error, file=sys.stderr)
        sys.exit(1)
