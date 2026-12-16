import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateData} from './validate-data.mjs';

const load=path=>JSON.parse(readFileSync(path,'utf8'));
const stamp=value=>createHash('sha256').update(value).digest('hex');
function requireMatch(ok){
  if(!ok)throw Error('Unexpected catalog change');
}
function allowedLabel(s){
  return s.length>0&&s.length<=140&&!/[<>@\p{Cc}]|成本|底价|客户|合同|财务|报价|库存|内部|利润|cost|supplier|customer|contract|private|token|password|https?:/iu.test(s.normalize('NFKC'));
}

export function acceptPreview(record,seed,refs,target='staging'){
  const next=JSON.parse(JSON.stringify(refs));
  requireMatch(record.releaseId!==seed.releaseId&&record.catalogs.length===seed.catalogs.length);
  for(const [i,doc] of record.catalogs.entries()){
    const original=seed.catalogs[i];
    requireMatch(original.id===doc.id&&allowedLabel(doc.title));
    const ref=next.catalogs.find(x=>x.slug===doc.id);
    if(doc.sha256===original.sha256){
      requireMatch(doc.filename===original.filename&&doc.sizeBytes===original.sizeBytes);
    }else{
      requireMatch(doc.filename===doc.sha256+'.pdf'&&doc.sizeBytes<=67108864);
    }
    if(original.title!==doc.title)ref.nameZh=ref.nameEn=ref.nativeName=doc.title;
    const prefix=target==='prod'&&doc.filename===doc.sha256+'.pdf'?'editions/':'';
    ref.url='/catalogs/'+prefix+doc.filename;
    ref.downloadUrl=ref.url+'?download=1';
    ref.bytes=doc.sizeBytes;
    ref.sha256=doc.sha256;
  }
  validateData(record,record.catalogs,next,target);
  if(target==='prod')requireMatch(!/staging|测试站|预览专用/i.test(JSON.stringify([record.catalogs,...record.products.map(p=>p.name)])));
  const expected=JSON.parse(JSON.stringify(seed));
  expected.catalogs=record.catalogs;
  expected.releaseId=record.releaseId;
  expected.publishedAt=record.publishedAt;
  for(const [i,p] of record.products.entries()){
    const prev=expected.products[i];
    requireMatch(prev.id===p.id&&prev.sku===p.sku&&p.isPublic===true);
    if(prev.name!==p.name){
      requireMatch(allowedLabel(p.name));
      prev.name=p.name;
      prev.locales['zh-CN'].displayName=p.name;
    }
    prev.publicPrice=p.publicPrice;
    const zh=p.locales['zh-CN'].publicPrice;
    for(const lang of ['zh-CN','en']){
      const d=prev.locales[lang], price=p.locales[lang].publicPrice;
      if(isDeepStrictEqual(d.publicPrice,price))continue;
      if(!price){requireMatch(p.publicPrice===null);delete d.publicPrice;continue;}
      requireMatch(/^\d{1,8}\.\d{2}$/.test(price.specialAmount)&&/^\d{1,8}\.\d{2}$/.test(price.ordinaryAmount));
      requireMatch(price.specialAmount===zh.specialAmount&&price.ordinaryAmount===zh.ordinaryAmount);
      requireMatch(price.amount===price.ordinaryAmount&&Number(price.amount)===p.publicPrice);
      d.publicPrice={amount:price.amount,ordinaryAmount:price.amount,specialAmount:price.specialAmount,
        currency:'CNY',unit:p.priceUnit,taxBasis:d.publicPrice?.taxBasis??'unknown',sourceDate:record.publishedAt.slice(0,10),
        sourceLabel:target==='prod'?(lang==='en'?'Published price':'已审核公开价格'):(lang==='en'?'Staging catalog preview':'测试站公开价格预览')};
    }
  }
  requireMatch(isDeepStrictEqual(record,expected));
  return next;
}

if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  requireMatch(process.env.PUBLIC_PREVIEW==='1'&&process.env.CATALOG_TARGET==='staging');
  const [input,checksum,version]=process.argv.slice(2);
  const bytes=readFileSync(input);
  requireMatch(bytes.length<12*1024*1024&&stamp(bytes)===checksum);
  const record=JSON.parse(bytes.toString('utf8'));
  requireMatch(record.releaseId===version);
  const refs=acceptPreview(record,load('data/public-catalog.json'),load('src/data/site-references.json'));
  writeFileSync('data/public-catalog.json',bytes);
  writeFileSync('data/catalog-sha256.json',JSON.stringify(record.catalogs));
  writeFileSync('src/data/site-references.json',JSON.stringify(refs));
  console.log('Staging catalog validated',version,checksum);
}
