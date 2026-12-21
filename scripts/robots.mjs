import {readFileSync,writeFileSync} from 'node:fs';
import {specialistDomains} from '../src/features/catalog/legacy-home/specialist-sites.ts';

if (process.env.PUBLIC_PREVIEW === '0') {
  // Preview keeps all navigation on its protected origin, including the three static sites.
  for (const [id,canonical] of Object.entries(specialistDomains)) {
    const path = `dist/${id}/index.html`;
    const html = readFileSync(path,'utf8')
      .replace('</head>',`<link rel="canonical" href="${canonical}">\n</head>`)
      .replace(/href="\/(crossref|export|drawings)\/"/g,(_,site)=>`href="${specialistDomains[site]}"`)
      .replace(/href="\/(?!\/)/g,'href="https://fuzuki.cn/');
    writeFileSync(path,html);
  }

  writeFileSync('dist/robots.txt','User-agent: *\nAllow: /\nDisallow: /staff/\nSitemap: https://fuzuki.cn/sitemap.xml\n');
}
