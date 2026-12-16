import { setTimeout as delay } from 'node:timers/promises';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function verifyPage(html, version, build) {
  if (!/<title>\s*[^<\s]/i.test(html)) throw new Error('Empty title');
  for (const [name, value] of Object.entries({ 'fuzuki-release': version, 'fuzuki-build': build })) {
    if (!html.includes(`name="${name}" content="${value}"`)) throw new Error('Unexpected ' + name);
  }
  if (!html.includes('noindex, nofollow') || !html.includes('>' + version + '</h1>')) {
    throw new Error('Invalid drill page or missing crawler policy');
  }
}

async function staging(url, version, build) {
  if (!/^https:\/\/staging\.[a-z0-9-]+\.[a-z]{2,}\/$/.test(url)) throw new Error('Only the staging origin is allowed');
  const { STAGING_AUTH_USER: user, STAGING_AUTH_PASSWORD: password } = process.env;
  if (!user || !password) throw new Error('Staging access credentials missing');
  const opts = { redirect: 'error' };
  // The first HTTPS check can race certificate issuance on a new site.
  const until = Date.now() + 180000;
  for (;;) {
    const response = await fetch(url, { ...opts, signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (response) {
      if (response.status !== 401 || response.headers.get('x-robots-tag') !== 'noindex, nofollow') {
        throw new Error('Expected protected staging with crawler exclusion');
      }
      break;
    }
    if (Date.now() > until) throw new Error('Staging TLS did not become available');
    await delay(3000);
  }
  const headers = { Authorization: 'Basic ' + Buffer.from(user + ':' + password).toString('base64') };
  for (const path of ['', 'robots.txt']) {
    const response = await fetch(url + path, { ...opts, headers, signal: AbortSignal.timeout(15000) });
    if (response.status !== 200 || !/^noindex, nofollow$/i.test(response.headers.get('x-robots-tag') ?? '')) {
      throw new Error('Unexpected staging status or crawler header at /' + path);
    }
    console.log('Authenticated HTTP', response.status, '/' + path, response.headers.get('x-robots-tag'));
    const body = await response.text();
    if (!path) verifyPage(body, version, build);
    else if (body.trim() !== 'User-agent: *\nDisallow: /') throw new Error('Staging robots policy mismatch');
  }
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pkg = JSON.parse(readFileSync('package.json'));
  const version = 'v' + pkg.version;
  const build = process.env.FUZUKI_RELEASE_ID ?? 'local';
  if (process.argv[2] === '--staging') await staging(process.env.STAGING_URL, version, build);
  else {
    verifyPage(readFileSync('dist/index.html', 'utf8'), version, build);
    if (readFileSync('dist/robots.txt', 'utf8').trim() !== 'User-agent: *\nDisallow: /') {
      throw new Error('Missing robots exclusion');
    }
  }
  console.log('Verified', version, build);
}
