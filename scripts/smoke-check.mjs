import {readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const db=JSON.parse(readFileSync('data/public-catalog.json','utf8'));
const robots='User-agent: *\nDisallow: /';
export function verifyPage(html,version,build) {
  if (!/<title>\s*[^<\s]/i.test(html)) throw new Error('Empty title');
  for(const [name,value] of Object.entries({'fuzuki-release':version,'fuzuki-build':build})){
    if(!html.includes(`name="${name}" content="${value}"`))throw new Error('Unexpected '+name);
  }
  if (/hongdian\.net\/catalogs|fuzuki\.(zone|space|shop)\//i.test(html))throw new Error('Outdated public copy');
  if (!html.includes('苏ICP备19066061号-3'))throw new Error('Missing ICP');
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
    console.log('Verified',res.status,'/'+path);
  }
}
if (resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const build=process.env.FUZUKI_RELEASE_ID||'local';
  if(process.argv[2]==='--staging')await staging(build);
  else {
    for(const locale of ['zh-CN','en']) {
      const path='dist/views/'+locale;
      for(const p of ['home','products-list','downloads','inquiry','selection','buy','global','compare','configure','support','products-show',...db.products.map(p=>'products-item/'+p.id)]) {
        verifyPage(readFileSync(path+'/'+p+'.html','utf8'),db.releaseId,build);
      }
    }
    if(readdirSync('dist/drawings',{recursive:true}).filter(x=>x.endsWith('.bin')).length!==38)throw new Error('Missing previews');
    if(readFileSync('dist/robots.txt','utf8').trim()!==robots)throw new Error('Missing crawler exclusion');
  }
  console.log('Verified release',db.releaseId,build);
}
