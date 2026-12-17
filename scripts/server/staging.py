"""Receive an authenticated, immutable static site for staging only (Python 3.6+)."""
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
from urllib.request import build_opener, HTTPRedirectHandler, ProxyHandler

ROOT = Path('/srv/fuzuki/website/staging')
ORIGIN = 'http://127.0.0.1:18717'
LIMIT = 160 * 1024 * 1024
RID = re.compile(r'[0-9]{8}-[0-9]{6}-[a-f0-9]{12}')
ALLOWED = set('.bin .css .html .ico .jpg .js .json .png .txt .webp .woff2 .xml'.split())
OCR = {'crossref/ocr/tesseract-core-lstm.wasm', 'crossref/ocr/eng.traineddata.gz'}
ROBOTS = b'User-agent: *\nDisallow: /\n'


# ──────────────────── 受限静态包 ────────────────────

def stage(data, folder, rid):
    seen = set()
    total = 0
    with tarfile.open(fileobj=io.BytesIO(data), mode='r|gz') as archive:
        for member in archive:
            name = member.name
            dest = folder / name
            if (not member.isfile() or (dest.suffix not in ALLOWED and name not in OCR) or name in seen
                    or not re.fullmatch(r'[a-zA-Z0-9_()\-][a-zA-Z0-9_.()/\-]{0,239}', name)
                    or any(not part or part.startswith('.') for part in name.split('/'))
                    or not 0 < member.size <= 12 * 1024 * 1024):
                raise ValueError('Unexpected static entry')
            total += member.size
            if total > 640 * 1024 * 1024 or len(seen) >= 15000:
                raise ValueError('Static site exceeds limit')
            seen.add(name)
            dest.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(member) as src, dest.open('xb') as dst:
                shutil.copyfileobj(src, dst, 131072)
    for name in ['index.html','views/zh-CN/home.html','views/en/home.html','sitemap.xml',
                 'indexes/zh-CN.json','indexes/en.json','crossref/index.html',
                 'export/index.html','drawings/index.html','robots.txt']:
        if name not in seen:
            raise ValueError('Required static content missing')
    if (sum(x.endswith('.bin') for x in seen) != 38
            or sum('/products-item/' in x and x.endswith('.html') for x in seen) != 828):
        raise ValueError('Incomplete bilingual catalog or drawings')
    if (folder/'robots.txt').read_bytes() != ROBOTS:
        raise ValueError('Missing crawler exclusion')
    for lang in ['en','zh-CN']:
        if len(json.loads((folder/'indexes'/(lang+'.json')).read_text(encoding='utf8'))['rows']) != 414:
            raise ValueError('Incomplete catalog index')
    if ('name="fuzuki-build" content="%s"' % rid).encode() not in (folder/'index.html').read_bytes():
        raise ValueError('Unexpected build')


def install(rid, data, digest):
    dest = ROOT/'releases'/rid
    if dest.is_symlink():
        raise ValueError('Invalid release directory')
    if dest.exists():
        if (dest/'.digest').read_text() != digest:
            raise ValueError('Cannot replace an existing release')
        return
    folder = Path(tempfile.mkdtemp(dir=str(ROOT/'releases'),prefix='.staging-'))
    try:
        folder.chmod(0o755)
        stage(data, folder, rid)
        (folder/'.digest').write_text(digest)
        (folder/'.digest').chmod(0o600)
        folder.rename(dest)
    finally:
        if folder.exists():
            shutil.rmtree(str(folder))


# ──────────────────── 回环检查与原子切换 ────────────────────

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def probe(rid):
    folder = ROOT/'releases'/rid
    checks = [('/', 'index.html'),('/robots.txt', 'robots.txt')]
    if (folder/'views').is_dir():
        checks[0] = ('/', 'views/zh-CN/home.html')
        checks.extend([('/?locale=en','views/en/home.html'),('/downloads','views/zh-CN/downloads.html'),
                       ('/drawings/','drawings/index.html'),('/export/','export/index.html'),
                       ('/crossref/','crossref/index.html')])
    http = build_opener(ProxyHandler({}),NoRedirect())
    for url, path in checks:
        with http.open(ORIGIN+url, timeout=6) as res:
            if (res.status != 200 or res.headers.get('X-Robots-Tag') != 'noindex, nofollow'
                    or res.read(4*1024*1024) != (folder/path).read_bytes()):
                raise ValueError('Staging response does not match release')
    if len(checks)>2:
        with http.open(ORIGIN+'/catalogs/zh-hant.pdf',timeout=6) as res:
            if res.status != 200 or res.read(5)!=b'%PDF-':
                raise ValueError('Catalog mount not available')


def point(name, rid):
    path = ROOT/name
    pending = ROOT/('.'+name+'-'+os.urandom(6).hex())
    pending.symlink_to(Path('releases')/rid,target_is_directory=True)
    os.replace(str(pending),str(path))


def receive():
    import fcntl
    cmd = os.environ.get('SSH_ORIGINAL_COMMAND','').split()
    if len(cmd)!=3 or cmd[0]!='deploy' or not RID.fullmatch(cmd[1]):
        raise ValueError('Expected a staging deploy')
    _,rid,digest = cmd
    data = sys.stdin.buffer.read(LIMIT+1)
    if len(data)>LIMIT or hashlib.sha256(data).hexdigest()!=digest:
        raise ValueError('Invalid compressed size or digest')
    os.umask(0o022)
    with (ROOT/'.deploy.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        old = (ROOT/'current').resolve().name
        if not RID.fullmatch(old) or not (ROOT/'verified'/old).is_file():
            raise ValueError('No verified previous release')
        start = time.monotonic()
        install(rid, data, digest)
        if rid!=old:
            point('current',rid)
        try:
            probe(rid)
            (ROOT/'verified'/rid).touch()
            if rid!=old:
                point('previous',old)
        except Exception:
            point('current',old)
            probe(old)
            print(json.dumps({'event':'restored','current':old,'failed':rid}),flush=True)
            raise
        print(json.dumps({'status':'ok','environment':'staging','current':rid,
                          'previous':(ROOT/'previous').resolve().name,
                          'seconds':round(time.monotonic()-start,3)}),flush=True)


if __name__=='__main__':
    try:
        receive()
    except Exception as error:
        print('Staging failed:',error,file=sys.stderr)
        sys.exit(1)
