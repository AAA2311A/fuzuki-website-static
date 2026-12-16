import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {validateData} from '../scripts/validate-data.mjs';
import {verifyPage} from '../scripts/smoke-check.mjs';

const fixture=JSON.parse(readFileSync('data/public-catalog.json','utf8'));
function mustReject(run){
  try {run();} catch {return;}
  throw new Error('Prohibited input accepted');
}
test('only explicitly published catalog content is accepted',()=>{
  validateData(fixture);
  for (const field of ['costPrice','contractNo','customerName','internalAddress']) {
    const d=fixture.products[0].locales.en;
    d[field]='blocked';
    try {mustReject(()=>validateData(fixture));} finally {delete d[field];}
  }
  const p=fixture.products[0];
  p.isPublic=false;
  try {mustReject(()=>validateData(fixture));} finally {p.isPublic=true;}
  const r=p.locales.en.resources[0];
  r.visibility='private';
  try {mustReject(()=>validateData(fixture));} finally {r.visibility='public';}
  mustReject(()=>validateData({...fixture,catalogs:fixture.catalogs.slice(1)}));
});
test('release, build and ICP must match',()=>{
  const page='<title>FUZUKI</title><meta name="fuzuki-release" content="v1"><meta name="fuzuki-build" content="a">苏ICP备19066061号-3';
  verifyPage(page,'v1','a');
  mustReject(()=>verifyPage(page,'v2','a'));
  mustReject(()=>verifyPage(page,'v1','b'));
  mustReject(()=>verifyPage(page.slice(0,-2),'v1','a'));
});
