"""Install approved static releases. The SSH forced command selects production."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
import time
from urllib.request import build_opener, ProxyHandler

spec = importlib.util.spec_from_file_location('bundle', str(Path(__file__).with_name('staging.py')))
bundle = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bundle)
ROOT = bundle.ROOT = Path('/srv/fuzuki/website/prod')
ORIGIN = 'http://127.0.0.1:18719'
bundle.ROBOTS = b'User-agent: *\nAllow: /\nDisallow: /staff/\nSitemap: https://fuzuki.cn/sitemap.xml\n'


# ──────────────────── 生产目录与包校验 ────────────────────

def release_dir(rid):
    if not bundle.RID.fullmatch(rid):
        raise ValueError('Invalid release id')
    dest = ROOT/'releases'/rid
    if dest.is_symlink() or not dest.is_dir():
        raise ValueError('Release not installed')
    return dest


def pinned(name):
    rid = Path(os.readlink(str(ROOT/name))).name
    folder = release_dir(rid)
    if (ROOT/name).resolve() != folder or not (ROOT/'verified'/rid).is_file():
        raise ValueError('Unverified pointer')
    return rid


def ready(rid):
    folder = release_dir(rid)
    if (folder/'robots.txt').read_bytes() != bundle.ROBOTS or not (folder/'views').is_dir():
        raise ValueError('Refusing drill or preview release')
    marker = ('name="fuzuki-build" content="%s"' % rid).encode()
    for lang in ['zh-CN','en']:
        home = (folder/'views'/lang/'home.html').read_bytes()
        if marker not in home or b'noindex' in home.lower() or b'index,follow' not in home:
            raise ValueError('Invalid public homepage')
        intake = next((folder/'views'/lang/'inquiry').glob('*.html')).read_bytes()
        if b'data-catalog-intake' not in intake or b'data-preview="true"' in intake:
            raise ValueError('Preview-only submission')


def target(cmd):
    if len(cmd)==2 and cmd[0]=='rollback':
        rid = pinned('previous') if cmd[1]=='previous' else cmd[1]
        ready(rid)
        if not (ROOT/'verified'/rid).is_file():
            raise ValueError('Rollback must use a verified static release')
        return rid
    if len(cmd)!=3 or cmd[0]!='deploy' or not bundle.RID.fullmatch(cmd[1]):
        raise ValueError('Unknown production command')
    _,rid,digest = cmd
    data = sys.stdin.buffer.read(bundle.LIMIT+1)
    if len(data)>bundle.LIMIT or hashlib.sha256(data).hexdigest()!=digest:
        raise ValueError('Invalid compressed size or digest')
    bundle.install(rid,data,digest)
    ready(rid)
    return rid


# ──────────────────── 本机验证与失败恢复 ────────────────────

def probe(rid):
    folder = release_dir(rid)
    http = build_opener(ProxyHandler({}),bundle.NoRedirect())
    real = (folder/'views').is_dir()
    pages = [('/robots.txt','robots.txt')]
    if real:
        pages.extend([('/','views/zh-CN/home.html'),('/?locale=en','views/en/home.html'),
                      ('/downloads','views/zh-CN/downloads.html'),('/selection','views/zh-CN/selection.html'),
                      ('/products-list','views/zh-CN/products-list.html'),('/sitemap.xml','sitemap.xml'),
                      ('/drawings/','drawings/index.html'),('/crossref/','crossref/index.html'),
                      ('/export/','export/index.html')])
    else:
        pages.append(('/','index.html'))
    for url,filename in pages:
        with http.open(ORIGIN+url,timeout=5) as res:
            if (res.status!=200 or res.headers.get('WWW-Authenticate') or res.headers.get('X-Robots-Tag')
                    or res.read(4194304)!=(folder/filename).read_bytes()):
                raise ValueError('Wrong production response for '+url)
    if real:
        with http.open(ORIGIN+'/catalogs/zh-hant.pdf',timeout=5) as res:
            if res.status!=200 or res.read(5)!=b'%PDF-':
                raise ValueError('Catalog mount unavailable')


def activate(old,rid):
    if old!=rid:
        bundle.point('current',rid)
    try:
        probe(rid)
        (ROOT/'verified'/rid).touch()
        if old!=rid:
            bundle.point('previous',old)
    except Exception:
        if old!=rid:
            bundle.point('current',old)
        probe(old)
        print(json.dumps({'event':'restored','current':old,'failed':rid}),flush=True)
        raise


def receive():
    import fcntl
    os.umask(0o022)
    cmd = os.environ.get('SSH_ORIGINAL_COMMAND','').split()
    with (ROOT/'.deploy.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        old = pinned('current')
        start = time.monotonic()
        rid = target(cmd)
        activate(old,rid)
        print(json.dumps({'status':'ok','environment':'prod','current':rid,
                          'previous':pinned('previous'),'seconds':round(time.monotonic()-start,3)}),flush=True)


if __name__=='__main__':
    try:
        receive()
    except Exception as error:
        print('Production failed:',error,file=sys.stderr)
        sys.exit(1)
