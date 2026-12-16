import {writeFileSync} from 'node:fs';

if (process.env.PUBLIC_PREVIEW === '0') {
  writeFileSync('dist/robots.txt','User-agent: *\nAllow: /\nDisallow: /staff/\nSitemap: https://fuzuki.cn/sitemap.xml\n');
}
