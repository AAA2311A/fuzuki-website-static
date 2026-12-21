import {test} from 'node:test';
import {URLSearchParams} from 'node:url';
import {specialistLinks} from '../src/features/catalog/legacy-home/specialist-sites.ts';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {TextEncoder} from 'node:util';
import {readFileSync,readdirSync} from 'node:fs';
import {Script,runInNewContext} from 'node:vm';
import {inquiryBody} from '../src/lib/inquiry-body.ts';

const sites = ['crossref','drawings','export'];
const read = path=>readFileSync(path,'utf8');
const source = path=>read('public/'+path+'.js');
const digest = path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const pins = JSON.parse(read('tests/specialist-files.json'));
const check = (ok,message)=>{ if(!ok)throw Error(message); };
function scripts(site,names,expression,context={}) {
  const code = names.split(' ').map(name=>source(site+'/'+name)).join('\n');
  return runInNewContext(code+'\n;('+expression+')',context);
}

// ──────────────────── 公开资源与同源链接 ────────────────────
test('no offline entries, simulated receipts, production redirects or large documents',()=>{
  const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0');
  for(const name of files) {
    check(!/(^|\/)(demo|drawings\/(cad|packs))\/|\.(pdf|zip|step|stp|dwg)$|(^|\/)(Start-Windows.cmd|guide.html|server.cjs|verify.cjs|test-label.png)$|^(public\/)?(index.html|manifest.json)$/i.test(name),name);
  }
  const forbidden=/FZDemo|FZReadMesh|buyer@example\.invalid|(?:^|\/)demo\/|Local link|Simulat(?:e|ed|ion)|DEMO-|Demo hub|三站演示|模拟提交|演示编号|仅测试数据|本地演示|\.\.\/(?:index|guide)\.html|Start-Windows|server\.cjs|\/selection\/metric|https?:\/\/(?:www\.)?fuzuki\.cn\//i;
  for(const site of sites) {
    const root='public/'+site+'/';
    for(const name of readdirSync(root,{recursive:true})) {
      if(!/\.(js|css|html)$/.test(name))continue;
      const code=read(root+name);
      check(!forbidden.test(code),name+' contains '+code.match(forbidden)?.[0]);
      if(name.endsWith('.js'))new Script(code,{filename:name});
    }
    const html=read(root+'index.html');
    for(const dest of sites)check(html.includes('href="/'+dest+'/"'),site+' → '+dest);
    check(html.includes('src="./specialist-intake.js"'),site+' intake');
  }
  for(const [file,hash] of Object.entries(pins.ocr))check(digest('public/crossref/ocr/'+file)===hash,file);
  check(Object.keys(pins.ocr).length===9,'OCR assets and notices');
});

test('professional services use dedicated origins only in an activated production build',()=>{
  const expected={crossref:'https://fuzuki.zone/',drawings:'https://fuzuki.space/',export:'https://fuzuki.shop/'};
  for (const [production,enabled] of [[false,false],[false,true],[true,false],[true,true]]) {
    const links=specialistLinks(production,enabled);
    check(links.length===3 && new Set(links.map(l=>l.id)).size===3,'Incomplete specialist menu');
    for (const {id,href} of links)check(href===(production&&enabled?expected[id]:'/'+id+'/'),id);
  }
});

test('model and sample links stay on the current root or legacy path and omit drafts',()=>{
  const code=source('export/handoff').split('\n(() => {')[0];
  const item={model:'MSDD30630',quantity:2};
  for(const base of ['https://fuzuki.shop/','https://fuzuki.cn/export/','https://staging.fuzuki.cn/export/']){
    const api=runInNewContext(code+'\nexportLinks',{
      location:{href:base+'?note=private#draft'},products:[item],byModel:new Map([[item.model,item]]),
      requestTypes:{sample:true},validQuantity:Number.isSafeInteger,URL,URLSearchParams
    });
    check(api.modelLink(item)===base+'?model=MSDD30630',base);
    const list=api.listLink('sample',[item]);
    check(list===base+'#request=sample&model=MSDD30630&qty=2',list);
    check(api.readList(new URL(list).hash).items[0].quantity===2,'Import');
  }
});

test('only the drawing page accepts a drawing handoff, including at its domain root',()=>{
  const model='MSDD90401S-CAT5E';
  for(const path of ['/', '/drawings/']){
    for(const site of sites){
      const location={pathname:path,search:'',hash:'#fz=drawing&model='+model+'&qty=2'};
      const document={documentElement:{dataset:{site:read('public/'+site+'/index.html').match(/data-site="([^"]+)"/)?.[1]}}};
      let ready,request;
      const window={location,addEventListener(name,fn){if(name==='DOMContentLoaded')ready=fn;}};
      scripts(site,'specialist-intake','window',{window,location,document,URLSearchParams,partNumbers:[[model]],history:{replaceState(){}}});
      window.FZRequest=data=>{request=data;};
      ready();
      if(site==='drawings')check(request?.items[0]?.model===model&&request.items[0].quantity===2,path);
      else check(!request,'Unexpected drawing import at '+site);
    }
  }
});

function drawings(){
  return scripts('drawings','catalog supplement assembly dimensions packs step-zips drawing-review part-numbers model-links part-browser package-hashes project-core',
    '{catalog,partNumbers,partBrowser,drawingProjects,drawingPacks,stepZips,archiveHashes,drawingFileDates,fzModelLinks}',
    {document:{getElementById:()=>null},model3D:d=>['STP','STEP'].includes(d.format)});
}

test('product links resolve to static catalog IDs and exact drawing IDs',()=>{
  const ids=new Set(JSON.parse(read('data/public-catalog.json')).products.map(p=>p.id));
  const {partNumbers,catalog,fzModelLinks,partBrowser}=drawings();
  const cross=scripts('crossref','model-links','fzModelLinks');
  const overseas=scripts('export','model-links products','{fzModelLinks,products}');
  const links=[...Object.values(cross.products),...Object.values(fzModelLinks.products),
    ...partNumbers.map(row=>row[1]),...overseas.products.map(p=>p.source),
    ...catalog.map(d=>partBrowser.productFor(d)?.pid).filter(Boolean)];
  for(const id of links)check(ids.has(id),'Unknown product '+id);
  for(const id of [...Object.values(cross.drawings),...Object.values(overseas.fzModelLinks.drawings)])
    check(catalog.some(d=>d.id===id),'Unknown drawing '+id);
});

test('82 pinned external files including STEP members and reference packs',()=>{
  const {catalog,drawingProjects,drawingPacks,stepZips,archiveHashes,drawingFileDates}=drawings();
  const found=new Set();
  function verify(name,sha256,bytes,members){
    const expected=pins.drawings[name];
    check(!found.has(name)&&expected?.sha256===sha256&&bytes===expected.bytes,name);
    if(members)check(members.sort().join()===expected.members.join(),name+' members');
    found.add(name);
  }
  for(const d of [...catalog,drawingProjects.series08]){
    const [file]=drawingProjects.filesFor([{files:[d]}]);
    check(drawingFileDates[d.sha256],'Missing file date '+d.model);
    verify(file.name,file.sha256,file.bytes,d.remote?[d.sha256]:null);
  }
  for(const p of Object.values(drawingPacks)) {
    verify('packs/'+p.file,p.sha256,p.bytes,Object.values(p.members));
    for(const [id,hash] of Object.entries(p.members))check(catalog.find(d=>d.id===id)?.sha256===hash,id);
  }
  check(found.size===82&&Object.keys(pins.drawings).length===82,'External inventory');
  check(Object.keys(stepZips).length===25&&Object.keys(archiveHashes).length===25,'STEP inventory');
  const items=drawingProjects.parse('MSDD08-USB AB,2\nMSDD08-USB AB,3');
  check(items.length===1&&items[0].quantity===5&&items[0].files.length>1,'Quantity per model');
  const files=drawingProjects.filesFor(items);
  check(new Set(files.map(f=>f.name)).size===files.length,'Repeated drawing');
});

test('field constraints reject a retrofit and OCR preserves leading zeroes',()=>{
  const {catalogue:db,FZReview:review}=scripts('crossref','catalogue search review','window',{window:{}});
  const model='4000-68000-4580001';
  check(review.evaluate(db,model).state==='retrofit'&&review.evaluate(db,model,['frame']).state==='excluded','Frame requirement');
  const rows=review.batch(db,'09455451560,2\n4000-68000-9040012,5');
  check(rows[0].row.code==='09455451560'&&rows[1].quantity===5,'Batch parsing');
  check(review.readCodes(db,'S/N 1234567\n'+model).join()===model,'OCR candidates');
});

// ──────────────────── 询价契约与重试 ────────────────────
function client(lang='zh-CN') {
  const calls=[],window={addEventListener(){}};
  const responses=[];
  const fetch=async(url,options)=>{
    calls.push({url,...options,data:JSON.parse(options.body)});
    const [status,payload]=responses.shift();
    return {status,json:async()=>payload};
  };
  scripts('crossref','specialist-intake','window',{window,document:{documentElement:{lang}},crypto,fetch,TextEncoder,AbortSignal});
  return {calls,responses,...window};
}
const request={kind:'crossref',consent:true,contact:' info@example.org ',note:' Check fit ',items:[{model:' MSDD08 ',quantity:1}]};
async function fails(fn,message){
  try{await fn();}catch(error){check(message.test(error.message),error.message);return;}
  throw Error('Expected rejection '+message);
}
test('identical clients, credential-free POST, in-page idempotency, purchase and selection receipts',async()=>{
  check(new Set(sites.map(s=>digest('public/'+s+'/specialist-intake.js'))).size===1,'Intake drift');
  const {FZTrack,FZSubmit,calls,responses}=client();
  await FZTrack('download','MSDD08');
  check(!calls.length,'Unexpected tracking');
  responses.push([503,{}],[201,{reference:'FZ-123'}],[200,{reference:'FZ-456'}]);
  await fails(()=>FZSubmit(request),/稍后重试/);
  const receipts=await Promise.all([FZSubmit(request),FZSubmit(request)]);
  check(calls.length===2&&calls[0].body===calls[1].body&&receipts.every(r=>r.reference==='FZ-123'),'Retry changed');
  const second=await FZSubmit({...request,contact:'+86 1234567890',items:[],name:'A',company:'B',country:'C'});
  check(second.reference==='FZ-456'&&calls[2].data.requestId!==calls[0].data.requestId,'New reference');
  for(const [index,call] of calls.entries()){
    const requestId=call.data.requestId;
    check(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId),'UUID v4');
    check(call.url==='/api/v1/public/selection/inquiry'&&call.method==='POST'&&call.credentials==='omit'
      &&JSON.stringify(call.headers)==='{"Content-Type":"application/json"}'&&Buffer.byteLength(call.body)<=16384,'Transport');
    const expected=inquiryBody({requestId,consent:true,contact:index===2?'+86 1234567890':'info@example.org',
      note:'[FZ:crossref]\n'+(index===2?'Name A\nCompany B\nDestination C\n':'')+'Check fit',
      items:index===2?undefined:[{name:'MSDD08',quantity:1}]});
    check(JSON.stringify(expected)===call.body,'Contract mismatch');
  }
});

test('invalid inputs never leave the page, preview and failed replies never issue a receipt',async()=>{
  const {calls,responses,FZSubmit}=client('en');
  for(const invalid of [{consent:false},{contact:'123'},{note:'a'.repeat(500)},{items:Array(21).fill(request.items[0])},
    ...[0,1.5,100001].map(quantity=>({items:[{model:'A',quantity}]}))])
    await fails(()=>FZSubmit({...request,...invalid}),/confirm|check|Shorten|20 models|quantities/);
  check(!calls.length,'Unexpected POST');
  for(const [status,pattern] of [[403,/Preview only/],[429,/Too many/],[400,/Check your/],[502,/unavailable/],[200,/No reference/]]) {
    responses.push([status,{code:'PREVIEW_ONLY'}]);
    await fails(()=>FZSubmit(request),pattern);
  }
});
