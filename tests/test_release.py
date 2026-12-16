import contextlib
import io
from pathlib import Path
import sys
import tarfile
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/server'))
import release

if sys.platform == 'win32':
    # Windows cannot atomically replace a directory symlink. Only adapt this test fixture.
    # The Ubuntu job and Linux server always execute the production rename unchanged.
    replace_point = release.point

    def windows_test_point(base, name, rid):
        pointer = base / name
        if rid and pointer.is_symlink():
            pointer.unlink()
        replace_point(base, name, rid)

    release.point = windows_test_point


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def bundle(rid, version, extra=None):
    raw = io.BytesIO()
    content = ('<title>Release drill</title><meta name="robots" content="noindex, nofollow">'
               '<meta name="fuzuki-release" content="%s"><meta name="fuzuki-build" content="%s">'
               '<h1>%s</h1>') % (version, rid, version)
    members = [('index.html', content.encode()), ('robots.txt', release.ROBOTS)]
    if extra:
        members.append((extra, b'not allowed'))
    with tarfile.open(mode='w:gz', fileobj=raw) as archive:
        for name, body in members:
            entry = tarfile.TarInfo(name)
            entry.size = len(body)
            archive.addfile(entry, io.BytesIO(body))
    return raw.getvalue()


@contextlib.contextmanager
def isolated():
    with tempfile.TemporaryDirectory() as path:
        base = Path(path)
        (base / 'releases').mkdir()
        (base / 'verified').mkdir()

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path not in ('/', '/robots.txt'):
                    self.send_error(404)
                    return
                body = (base / 'current' / (self.path[1:] or 'index.html')).read_bytes()
                self.send_response(200)
                self.send_header('X-Robots-Tag', 'noindex, nofollow')
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *_):
                pass

        with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                yield base, 'http://127.0.0.1:%s/' % server.server_port
            finally:
                server.shutdown()
                worker.join()


def attempt(fn):
    try:
        fn()
    except (RuntimeError, ValueError, OSError):
        return
    raise RuntimeError('Expected failure')


class DeploymentTests(unittest.TestCase):
    def test_http_release_and_recovery(self):
        with isolated() as (base, url):
            def deploy(operation, rid, version=None):
                package = bundle(rid, version) if version else None
                receipt = release.change(base, 'prod', operation, rid, package, url)
                print(receipt)
                return receipt

            first = '20261216-110000-000000000001'
            second = '20261216-110001-000000000002'
            bad = '20261216-110002-000000000003'
            deploy('deploy', first, 'v0.1.0-drill')
            deploy('deploy', second, 'v0.2.0-drill')
            retry = deploy('deploy', second, 'v0.2.0-drill')
            require(retry['previous'] == first, 'Retry lost the rollback pointer')
            attempt(lambda: deploy('deploy', second, 'v0.1.0-drill'))
            restored = deploy('rollback', 'previous')
            require(restored['current'] == first and restored['seconds'] < 60, 'Rollback failed')
            attempt(lambda: deploy('drill-fail', bad, 'v0.2.0-drill'))
            require(release.current(base, 'current') == first, 'Unhealthy build remained live')
            require(release.current(base, 'previous') == second, 'Previous pointer was lost')
            attempt(lambda: deploy('rollback', bad))
            require(deploy('rollback', second)['current'] == second, 'Named rollback failed')
            attempt(lambda: deploy('rollback', '../outside'))

    def test_archive_boundaries(self):
        rid = '20261216-110000-123456789abc'
        attempt(lambda: release.unpack(bundle(rid, 'v0.1.0-drill', '../outside'), rid))
        attempt(lambda: release.unpack(bundle(rid, 'v0.1.0-drill'), rid[:-1] + '2'))
        attempt(lambda: release.unpack(bundle(rid, 'v2'), rid))
        attempt(lambda: release.unpack(b'x' * (release.LIMIT + 1), rid))

    def test_retention(self):
        with isolated() as (base, url):
            ids = ['20261216-1300%02d-%012d' % (i, i) for i in range(12)]
            for rid in ids:
                release.change(base, 'staging', 'deploy', rid, bundle(rid, 'v0.1.0-drill'), url)
            paths = {p.name for p in (base / 'releases').iterdir()}
            require(paths == set(ids[-5:]), 'Wrong staging retention')
            require(release.current(base, 'previous') == ids[-2], 'Previous release not protected')


if __name__ == '__main__':
    unittest.main()
