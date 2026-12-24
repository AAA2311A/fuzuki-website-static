import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { photos, panelPhotoUrl } from '../src/features/catalog/panel-photos.ts';
import { layoutPresets, layoutNames, seriesPair, similarPanelPorts } from '../src/features/catalog/panel-layouts.ts';
import { models, byFamily, primarySeries, series, exactSeries, familyCount, idOf, shapes, label, choices, findReference, modules, validSlots,inventory } from '../src/features/catalog/panel-layouts.ts';
const hooks=registerHooks({resolve(specifier,context,resolve) {
 return resolve(specifier.startsWith('.')&&!extname(specifier)?specifier+'.ts':specifier,context);
}});
const {plate}=await import('../src/features/catalog/panel-art.ts');
const {trialPlate}=await import('../src/features/catalog/panel-match.ts');
hooks.deregister();
const named=code=>models.find(m=>m.code===code);
test('Metal families compare in both directions without substituting a model or a cutout',()=>{
 for(const [frame,target] of [['K','KJ'],['A','AJ'],['P','AJ'],['M','MJ']]){
  assert.deepEqual(seriesPair(frame),{isMetal:false,targets:[target]});
  assert.ok(seriesPair(target).targets.includes(frame));
  assert.ok(seriesPair(target).isMetal);
  assert.equal(exactSeries(frame+'系列金属款'),target);
 }
 assert.deepEqual(seriesPair('AJ').targets,['A','P']);
 for(const f of ['W','AP','AR','DK','custom'])assert.equal(seriesPair(f),undefined);
 for(const [left,right] of [['K4500004','KJ118-4500004'],['A828','AJ828'],['P-11110-808','AJ828'],['M0111','MJ0111']]){
  const a=named(left),b=named(right);
  assert.ok(similarPanelPorts(a,a.slots,b));
  assert.ok(similarPanelPorts(b,b.slots,a));
  assert.equal(findReference(a.slots,a),a);
  assert.equal(findReference(b.slots,b),b);
 }
 const k=named('K4500004');
 assert.ok(!similarPanelPorts(k,['de','r','u'],named('KJ118-4500004')));
 assert.ok(!similarPanelPorts(k,k.slots,named('K4510004')));
 assert.ok(!similarPanelPorts(k,k.slots,{...named('KJ118-4500004'),review:true}));
});
test('Layout cards cover the supported positions and only use examples from their own family',()=>{
 for(const [f,n] of [['K',9],['KJ',7],['W',5],['MJ',2],['M',3]]){
  const cards=layoutPresets(f);
  assert.equal(cards.length,n);
  const available=byFamily(f).filter(m=>!m.review&&!m.accessory&&!m.history&&m.slots.length);
  assert.deepEqual(new Set(cards.map(m=>m.shape)),new Set(available.map(m=>m.shape)));
  for(const m of cards){
   assert.ok(layoutNames[m.shape].every(Boolean));
   assert.ok(available.includes(m));
   assert.equal(shapes[m.shape].length,m.slots.length);
  }
 }
 assert.deepEqual(layoutPresets('K').slice(0,3).map(m=>m.code),['K-02200-0970000','K4500004','MSDD20555']);
 assert.equal(layoutPresets('KJ')[1].code,'KJ118-4500004');
});
test('Model photos work on the public site without the offline preview data',()=>{
 assert.equal(panelPhotoUrl(''),'');
 assert.equal(panelPhotoUrl(photos.K4500004),'/selection-references/panels/160.jpg');
 assert.notEqual(photos.K4500004,photos['KJ118-4500004']);
 for(const code of ['A828','P-11110-808','K-01010-5030000','MSDD30606','AJ828','KJ118-540','MJ0111','MJ1000']){
  assert.ok(photos[code],code);
 }
 for(const key of new Set(Object.values(photos))){
  const path=panelPhotoUrl(key);
  assert.match(path,/^\/selection-references\/panels\/[a-zA-Z0-9]+\.jpg$/);
  const bytes=readFileSync('public'+path);
  assert.equal(bytes.readUInt16BE(),0xffd8,path);
 }
});
test('Panel shortcuts keep AJ, KJ and MJ alongside the four other main series',()=>{
 assert.deepEqual(primarySeries,['A','P','K','W','AJ','KJ','MJ']);
 assert.deepEqual(new Set(series),new Set(models.map(m=>m.family)));
 assert.equal(series.length,new Set(series).size);
 for(const [f,n] of [['AJ',8],['KJ',18],['MJ',2]]){
  assert.equal(familyCount(f),n);
  assert.equal(exactSeries(f.toLowerCase()+' 系列'),f);
  assert.equal(exactSeries('Series '+f),f);
  assert.equal(exactSeries(f[0]),f[0]);
 }
 assert.equal(exactSeries('MSDD2xxxx'),'K');
 assert.equal(exactSeries('MSDD3'),'W');
 for(const value of ['AJ828','KJ118-540','MJ0111','1网口 1DB9',''])assert.equal(exactSeries(value),undefined);
});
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
 assert.ok(choices(named('KJ118-540'),0).includes('u'));
 assert.ok(!choices(named('KJ118-540'),0).includes('g'));
 assert.ok(named('KJ118-001').accessory);
 assert.deepEqual(named('AJ828').slots,['a','r','u','d']);
 assert.equal(byFamily('AJ').filter(m=>!m.history).length,8);
});
test('K, W, KJ and MJ edit a single position and only identify unique, known layouts',()=>{
 for(const [code,i,part,expected] of [
  ['K-02200-0970000',3,'u3','K02200-02021303'],
  ['MSDD30606',2,'d','MSDD30596'],
  ['KJ118-540',1,'r',undefined],
  ['MJ0111',2,'u',undefined],
  ['MJ1000',0,'de',undefined],
  ['MSDD20200',0,'c6',undefined],
 ]){
  const m=named(code),values=m.slots.slice();
  assert.ok(choices(m,i).includes(part),code);
  values[i]=part;
  assert.ok(validSlots(m,values));
  assert.equal(findReference(values,m)?.code,expected,code);
  const drawing=plate(m,values,-1,false,true,!expected);
  if(!expected){assert.match(drawing,/型号待核/);assert.ok(!drawing.includes(code))}
 }
 assert.equal(findReference(['r','r','p'],named('KJ118-540')).code,'KJ118-555');
 assert.equal(findReference(['r','r','r','r'],named('K-02200-0970000')).code,'K-04000-1220000');
 assert.equal(findReference(['r','r','r','r'],named('KJ118-097')).code,'KJ118-122');
 assert.equal(findReference(['d','r','u'],named('MSDD20720')),undefined);
 assert.ok(!validSlots(named('MJ0111'),['d','u','g']));
 for(const f of ['K','W','KJ','MJ']){
  for(const m of byFamily(f)){
   if(m.review||m.history||m.accessory)assert.deepEqual(choices(m,0),[],m.code);
   else m.slots.forEach((_,i)=>assert.ok(choices(m,i).length>1,m.code));
  }
 }
});
test('An exact two-port request on A can be tried without inventing a code',()=>{
 const a=trialPlate('1网口 1db9','');
 assert.deepEqual(a.slots,['-','r','-','d']);
 assert.equal(findReference(a.slots,a.model),undefined);
 assert.equal(trialPlate('只要1网口1db9','P').model.family,'P');
 for (const q of ['1网口1db9 DB25','A828','1网口 1db9 防水','1网口1db9 1电源','1网口1db9 CAT6A','双网口'])assert.equal(trialPlate(q,''),undefined);
});
