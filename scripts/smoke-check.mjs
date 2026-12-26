import {readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specialistDomainsEnabled, specialistLinks} from '../src/features/catalog/legacy-home/specialist-sites.ts';
import {isDeepStrictEqual} from 'node:util';
const db=JSON.parse(readFileSync('data/public-catalog.json','utf8'));
const productionRobots='User-agent: *\nAllow: /\nDisallow: /staff/\nSitemap: https://fuzuki.cn/sitemap.xml';
const robots='User-agent: *\nDisallow: /';
function verifySpecialistOrigins(html,production) {
  if ((!production || !specialistDomainsEnabled) && /\bfuzuki\.(zone|space|shop)\b/i.test(html))
    throw new Error('Specialist domain exposed before activation');
}
export function verifyPage(html,version,build,production=false) {
  if (!/<title>\s*[^<\s]/i.test(html)) throw new Error('Empty title');
  for(const [name,value] of Object.entries({'fuzuki-release':version,'fuzuki-build':build})){
    if(!html.includes(`name="${name}" content="${value}"`))throw new Error('Unexpected '+name);
  }
  if (/hongdian\.net\/catalogs/i.test(html))throw new Error('Outdated public copy');
  verifySpecialistOrigins(html,production);
  if (!html.includes('苏ICP备19066061号-3'))throw new Error('Missing ICP');
}
function verifySpecialistLinks(html,production) {
  for (const {id,href} of specialistLinks(production)) {
    if (!html.includes(`href="${href}"`)) throw new Error('Missing specialist link: '+id);
  }
  verifySpecialistOrigins(html,production);
}
async function staging(build) {
  const {STAGING_URL:url,STAGING_AUTH_USER:user,STAGING_AUTH_PASSWORD:pass}=process.env;
  if(!/^https:\/\/staging\.[a-z0-9-]+\.[a-z]+\/$/.test(url)||!user||!pass)throw new Error('Missing staging configuration');
  const options={redirect:'error',signal:AbortSignal.timeout(60000)};
  const anon=await fetch(url,options);
  if(anon.status!==401 || anon.headers.get('x-robots-tag')!=='noindex, nofollow')throw new Error('Unprotected entry');
  const headers={Authorization:'Basic '+Buffer.from(user+':'+pass).toString('base64')};
  for(const path of ['', '?locale=en', 'robots.txt','products-list','products-item?pid='+db.products[0].id,'selection','downloads','crossref/','export/','drawings/','catalogs/zh-hant.pdf']) {
    const pdf=path.endsWith('.pdf');
    const res=await fetch(url+path,{...options,headers:pdf?{...headers,Range:'bytes=0-4'}:headers});
    if(res.status!==(pdf?206:200) || res.headers.get('x-robots-tag')!=='noindex, nofollow')throw new Error('Status or crawler header at /'+path);
    const text=await res.text();
    if(pdf){if(text!=='%PDF-')throw new Error('Missing PDF');}
    else if(path==='robots.txt'){if(text.trim()!==robots)throw new Error('Crawler policy');}
    else if(path.endsWith('/')){if(!/<title>[^<]+/.test(text))throw new Error('Missing specialist title');}
    else verifyPage(text,db.releaseId,build);
    if(!path || path.startsWith('?') || path.endsWith('/'))verifySpecialistLinks(text,false);
    console.log('Verified',res.status,'/'+path);
  }
}
async function production(build) {
  if(!/^\d{8}-\d{6}-[a-f0-9]{12}$/.test(build))throw new Error('Provide a production build ID');
  const origin='https://fuzuki.cn/';
  const options={redirect:'error',signal:AbortSignal.timeout(90000)};
  for(const path of ['','?locale=en','products-list','products-item?pid='+db.products[0].id,'selection','inquiry','downloads','buy','global?locale=en','support','configure','compare','products-show','crossref/','export/','drawings/','robots.txt','sitemap.xml','https://www.fuzuki.cn/']) {
    const res=await fetch(new URL(path,origin),options);
    const text=await res.text();
    if(res.status!==200||res.headers.has('www-authenticate')||/noindex/i.test(res.headers.get('x-robots-tag')||'')||/<meta[^>]*noindex/i.test(text))throw new Error('Public access '+path);
    if(path==='robots.txt'){if(text.trim()!==productionRobots)throw new Error('Public robots');}
    else if(path==='sitemap.xml'){if(!text.includes('<loc>'+origin+'</loc>'))throw new Error('Sitemap');}
    else if(['crossref/','export/','drawings/'].includes(path)){if(!text.includes('<title>'))throw new Error('Specialist');}
    else verifyPage(text,db.releaseId,build,true);
    if(!path || path.startsWith('?') || path.endsWith('/'))verifySpecialistLinks(text,true);
    if(path==='inquiry'){
      const fragment=await fetch(new URL('views/zh-CN/inquiry/'+db.products[0].id+'.html',origin),options);
      const intake=await fragment.text();
      if(!fragment.ok||!intake.includes('data-catalog-intake')||intake.includes('data-preview="true"'))throw new Error('Preview flag');
    }
    console.log('Verified',res.status,path||'/');
  }
  for(const row of db.catalogs){
    const res=await fetch(new URL('catalogs/'+(row.filename===row.sha256+'.pdf'?'editions/':'')+row.filename,origin),{...options,headers:{Range:'bytes=0-4'}});
    if(res.status!==206||!res.headers.get('content-range')?.endsWith('/'+row.sizeBytes)||await res.text()!=='%PDF-')throw new Error('Public PDF '+row.filename);
  }
  console.log('Public PDFs verified',db.catalogs.length);
}
if (resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const build=process.env.FUZUKI_RELEASE_ID||'local';
  if(process.argv[2]==='--production')await production(build);
  else if(process.argv[2]==='--staging')await staging(build);
  else {
    const prod=process.env.PUBLIC_PREVIEW==='0';
    for(const locale of ['zh-CN','en']) {
      // Mirror the publisher's snapshot check before transfer. Display corrections belong in getIndex.
      const index=JSON.parse(readFileSync('dist/indexes/'+locale+'.json','utf8'));
      const rows=db.products.map(p=>({specs:p.specs,product:p.locales[locale]}));
      if(index.releaseId!==db.releaseId||index.locale!==locale||!isDeepStrictEqual(index.rows,rows))
        throw new Error('Rendered index differs from snapshot for '+locale);
      const path='dist/views/'+locale;
      const home=readFileSync(path+'/home.html','utf8');
      const about=locale==='en'?'/about-en.html':'/about.html';
      const profile=readFileSync('dist'+about,'utf8');
      verifyPage(profile,db.releaseId,build);
      if(!home.includes('href="'+about+'"') || !profile.includes('<html lang="'+locale+'"') ||
         !profile.includes('id="business-contact"') || !profile.includes('href="tel:+8613961210199"') ||
         !profile.includes('href="https://fuzuki.cn'+about+'"'))
        throw new Error('Invalid company profile for '+locale);
      const cards=[...home.matchAll(/<a\b[^>]* data-industry="\d+"[^>]*>([\s\S]*?)<\/a>/g)];
      if(cards.length!==8)throw new Error('Incomplete industry guide for '+locale);
      for(const [link,content] of cards) {
        const image=content.match(/src="(\/assets\/industry\/[a-z-]+\.webp)"/)?.[1];
        if(!link.includes('href="/')||!image||!readFileSync('dist'+image).length)
          throw new Error('Invalid industry link or image for '+locale);
      }
      for(const p of ['home','products-list','downloads','inquiry','selection','buy','global','compare','configure','support','products-show',...db.products.map(p=>'products-item/'+p.id)]) {
        verifyPage(readFileSync(path+'/'+p+'.html','utf8'),db.releaseId,build,prod);
      }
    }
    if(readdirSync('dist/drawings',{recursive:true}).filter(x=>x.endsWith('.bin')).length!==38)throw new Error('Missing previews');
    for (const locale of ['zh-CN','en']) {
      verifySpecialistLinks(readFileSync('dist/views/'+locale+'/home.html','utf8'),prod);
    }
    for (const {id,href} of specialistLinks(prod)) {
      const html=readFileSync('dist/'+id+'/index.html','utf8');
      verifySpecialistLinks(html,prod);
      if(prod && specialistDomainsEnabled && (!html.includes(`rel="canonical" href="${href}"`) || !html.includes('href="https://fuzuki.cn/')))
        throw new Error('Missing canonical or home link: '+id);
    }
    if(readFileSync('dist/robots.txt','utf8').trim()!==(prod?productionRobots:robots))throw new Error('Crawler policy');
    const homepage=readFileSync('dist/index.html','utf8');
    verifySpecialistOrigins(homepage,prod);
    if(prod&&/noindex/i.test(homepage))throw new Error('Production indexing disabled');
    const intake=readFileSync('dist/views/zh-CN/inquiry/'+db.products[0].id+'.html','utf8');
    if(!intake.includes('data-catalog-intake')||intake.includes('data-preview="true"')===prod)throw new Error('Submission policy');
  }
  console.log('Verified release',db.releaseId,build);
}
