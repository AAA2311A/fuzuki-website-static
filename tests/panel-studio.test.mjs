import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { models, byFamily, idOf, shapes, label, choices, findReference, modules, validSlots,inventory } from '../src/features/catalog/panel-layouts.ts';
const hooks=registerHooks({resolve(specifier,context,resolve) {
 return resolve(specifier.startsWith('.')&&!extname(specifier)?specifier+'.ts':specifier,context);
}});
const {plate}=await import('../src/features/catalog/panel-art.ts');
const {trialPlate}=await import('../src/features/catalog/panel-match.ts');
hooks.deregister();
const named=code=>models.find(m=>m.code===code);
test('Each family preset links to a distinct record, and every catalog row in scope has an explicit disposition',()=>{
 const rows=JSON.parse(readFileSync('data/public-catalog.json','utf8')).products.filter(p=>p.categoryId==='panel');
 assert.equal(new Set(models.map(idOf)).size,models.length);
 assert.deepEqual(new Set(rows.map(r=>r.id)),new Set(models.map(m=>m.pid).filter(Boolean)));
 for(const m of models){
  if(m.pid) assert.equal(rows.find(r=>r.id===m.pid)?.sku,m.sku);
  assert.equal(shapes[m.shape].length,m.slots.length);
  if(m.history)assert.ok(m.review && !m.slots.length);
  if(/^MSDD2\d{4}/i.test(m.code))assert.equal(m.family,'K');
  if(/^MSDD3\d{4}/i.test(m.code))assert.equal(m.family,'W');
  assert.ok(validSlots(m,m.slots));
  assert.ok(!validSlots(m,['<script>']));
  for(const [i,v] of m.slots.entries()){
   for(const opt of [v,...choices(m,i)])assert.notEqual(label(opt),'待核',m.code+' '+opt);
  }
  if(m.slots.length)assert.match(plate(m,m.slots,-1,false,true),/非加工图/);
 }
});
test('A & P invert fixed power and serial locations. AP and AR are separate signal layouts',()=>{
 const a=named('A828'),p=named('P-11110-808');
 assert.equal(shapes[a.shape][0].cn,'右下');assert.equal(shapes[p.shape][0].cn,'左上');
 assert.equal(shapes[a.shape][3].cn,'左侧长位');assert.equal(shapes[p.shape][3].cn,'右侧长位');
 assert.ok(choices(a,3).includes('d')&&choices(a,3).includes('l'));
 assert.ok(!choices(a,1).includes('l'));
 assert.equal(findReference(['a','r','-','d'],a).code,'A826');
 assert.equal(findReference(['a','r','u','l'],a).code,'A823');
 assert.equal(Object.keys(modules).length,37);
 assert.ok(!choices(named('AP1010110'),2).includes('m16'));
 assert.ok(choices(named('AR03010110'),0).includes('m11'));
 assert.ok(!choices(named('AP1010110'),0).includes('m11'));
});
test('W power reserves the two lower slots. KJ assembly, frame and AJ are different',()=>{
 const m=named('@W4');
 assert.deepEqual(choices(m,4),['cnp','usp']);
 assert.equal(m.slots.length,5);
 assert.equal(named('@W6').slots.length,6);
 assert.ok(!validSlots(m,[...m.slots,'d']));
 assert.equal(inventory(named('MSDD30988').slots).d,6);
 assert.deepEqual(named('KJ118-540').slots,['r','u','g']);
 assert.deepEqual(choices(named('KJ118-540'),0),[]);
 assert.ok(named('KJ118-001').accessory);
 assert.deepEqual(named('AJ828').slots,['a','r','u','d']);
 assert.equal(byFamily('AJ').filter(m=>!m.history).length,8);
});
test('An exact two-port request on A can be tried without inventing a code',()=>{
 const a=trialPlate('1网口 1db9','');
 assert.deepEqual(a.slots,['-','r','-','d']);
 assert.equal(findReference(a.slots,a.model),undefined);
 assert.equal(trialPlate('只要1网口1db9','P').model.family,'P');
 for (const q of ['1网口1db9 DB25','A828','1网口 1db9 防水','1网口1db9 1电源','1网口1db9 CAT6A','双网口'])assert.equal(trialPlate(q,''),undefined);
});
