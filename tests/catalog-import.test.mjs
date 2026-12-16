import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {acceptPreview} from '../scripts/import-staging.mjs';

const seed=JSON.parse(readFileSync('data/public-catalog.json','utf8'));
const refs=JSON.parse(readFileSync('src/data/site-references.json','utf8'));
function preview(){
  return {...JSON.parse(JSON.stringify(seed)),releaseId:crypto.randomUUID(),publishedAt:new Date().toISOString()};
}
function reject(change){
  const data=preview();change(data);
  try{acceptPreview(data,seed,refs);}catch{return;}
  throw Error('Unexpected staging input accepted');
}

test('ingress allows only public fields from the approved edition',()=>{
  acceptPreview(preview(),seed,refs);
  reject(d=>d.products[0].specs.floorPrice=3);
  reject(d=>d.products[0].locales.en.publicPrice.costPrice=4);
  reject(d=>d.products[0].locales.en.summary='contractNo: private');
  reject(d=>d.products[0].isPublic=false);
  reject(d=>d.catalogs[0].filename='../private.pdf');
  reject(d=>d.catalogs[0].sha256='0'.repeat(64));
  reject(d=>d.publicOrder.extra=[]);
});
