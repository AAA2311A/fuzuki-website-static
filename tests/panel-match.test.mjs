import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { test } from 'node:test';
import { inventory, models, series } from '../src/features/catalog/panel-layouts.ts';
import { answers } from '../src/features/portals/technical-answers.ts';

// Mirror the application's extensionless imports in Node's native TypeScript loader.
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { searchPanels: search } = await import('../src/features/catalog/panel-match.ts');
hooks.deregister();

const codes = raw=>search(raw).hits.map(hit=>hit.model.code);
test('the bilingual panel guide distinguishes exact pairs from extra USB and power',()=>{
  const guide=answers.find(a=>a.id==='rj45-db9');
  for(const query of ['只有一个 RJ45 和一个 DB9，不要插座和 USB', 'only 1 RJ45 and 1 DB9 without power or USB']){
    assert.deepEqual(codes(query),['M0101','K-01010-5030000']);
  }
  const hits=search('1RJ45 1DB9').hits;
  assert.deepEqual(hits.find(h=>h.model.code==='M0111').extra,['u']);
  assert.deepEqual(hits.find(h=>h.model.code==='A828').extra,['a','u']);
  for(const lang of ['zh','en']) assert.match(guide[lang][1], /M0101.*K-01010-5030000.*M0111.*USB.*A828/);
});
test('P808 searches require the named fibre interface and never count it as RJ45 or DB9',()=>{
  const variants=['P808-LC','P808-SC','P808-ST'];
  for(const raw of ['P808','光纤','P系列 光纤','P series fibre'])assert.deepEqual(codes(raw),variants,raw);
  for(const port of ['LC','SC','ST']){
    const code='P808-'+port;
    for(const raw of [port.toLowerCase(),port+'光纤','光纤'+port,'P1'+port,code+'光纤'+port,
      'P series '+port+' fiber + USB + DB9', '1个'+port+'光纤 1个USB 1个串口 不要网口']){
      assert.deepEqual(codes(raw),[code],raw);
    }
    assert.deepEqual(search(port).demand,{[port.toLowerCase()]:-1});
    assert.deepEqual(search(port).hits[0].extra,['a','u','d']);
    for(const raw of ['2'+port,port+' 网口',port+' 2DB9',port+' 不带串口','A型 '+port,'只要'+port]){
      assert.deepEqual(codes(raw),[],raw);
    }
  }
  for(const raw of ['P808-LC 光纤SC','P808-ST 网口','SCADA','STP','PLC','LC + ST'])assert.deepEqual(codes(raw),[],raw);
});
test('Metal panel queries honor A and P separately, without changing shielding or model searches',()=>{
 for(const [text,target] of [['A金属款','AJ'],['P 系列的金属面板','AJ'],['A/P 金属款','AJ'],['K金属版','KJ'],['MSDD2xxxx 金属款','KJ'],['M metal panel','MJ']]){
  assert.deepEqual(codes(text),codes(target),text);
 }
 assert.deepEqual(codes('AP金属款'),[]);
 assert.deepEqual(codes('W金属款'),[]);
 assert.deepEqual(codes('K4500004'),['K4500004']);
 assert.ok(search('K 金属屏蔽 双网口').hits.every(h=>h.model.family==='K'));
 assert.ok(!codes('K金属网口').some(v=>v.startsWith('KJ')));
});

test('one RJ45 and one DB9 reports real extra sockets and respects exclusions',()=>{
  const q=search('1网口 1db9');
  assert.deepEqual(q.demand,{r:1,d:1});
  assert.equal(q.unknown,'');
  assert.deepEqual(codes('1网口1DB9'),codes('1网口 1db9'));
  assert.deepEqual(codes('1网口 1DB9').slice(0,4),['M0101','K-01010-5030000','A826','P-11010-806']);
  assert.deepEqual(q.hits.slice(0,2).map(h=>h.extra),[[],[]]);
  for (const code of ['A826','P-11010-806']) assert.deepEqual(q.hits.find(h=>h.model.code===code)?.extra,['a']);
  assert.deepEqual(q.hits.find(h=>h.model.code==='A828')?.extra,['a','u']);
  for (const [i,hit] of q.hits.entries()) {
    const have=inventory(hit.model.slots);
    assert.equal(have.r,1);
    assert.equal(have.d,1);
    if(i) assert.ok(hit.extra.length>=q.hits[i-1].extra.length);
  }
  const noPower=search('1网口1db9 不要电源');
  assert.deepEqual(noPower.exclude,['power']);
  assert.ok(noPower.hits.some(h=>h.model.code==='KJ118-01110'));
  assert.ok(noPower.hits.every(h=>!inventory(h.model.slots).power));
  assert.ok(search('only 1 ethernet + 1 db9').hits.every(h=>!h.extra.length));
  assert.equal(search('仅1网口1db9').strict,true);
});

test('inventory matches quantities and family, including multi-port modules',()=>{
  assert.ok(codes('双网口1USB').includes('MSDD30662'));
  assert.ok(!codes('双网口1USB').includes('MSDD30757'));
  assert.ok(codes('W 双网口 USB').includes('MSDD30757'));
  assert.ok(codes('A型 三USB 1网口').includes('A833'));
  assert.ok(codes('KJ系列 仅四网口').includes('KJ118-122'));
  assert.ok(codes('P型 DB25').includes('P-11105-803'));
  assert.ok(!codes('P型 DB9').includes('P-11105-803'));
  assert.ok(codes('1网口1db9 不带USB和电源').includes('M0101'));
  assert.deepEqual(codes('9网口'),[]);
  assert.deepEqual(codes('KJ 1网口1db9'),['KJ118-01110']);
});

test('part lookup gives priority to complete models and retains distinct duplicate SKUs',()=>{
  assert.equal(codes('a828')[0],'A828');
  assert.ok(codes('a82').includes('A826'));
  assert.equal(codes('Ａ８２８－ｈｄｍｉ')[0],'A828-HDMI');
  assert.equal(codes('kj118540')[0],'KJ118-540');
  assert.equal(codes('30606')[0],'MSDD30606');
  assert.deepEqual(codes('MSDD30581'),['MSDD30581']);
  assert.deepEqual(codes('MSDD30651'),['MSDD30651']);
  assert.deepEqual(codes('P11110808M'),['P-11110-808-M']);
  const variants=search('p-11100').hits.filter(h=>h.model.code==='P-11100');
  assert.equal(new Set(variants.map(h=>h.model.pid)).size,3);
  const circular=search('MSDD30850').hits;
  assert.equal(circular.filter(h=>!h.model.history).length,7);
  assert.equal(circular.at(-1).model.code,'MSDD30850-WP3');
  assert.ok(codes('A810').includes('A810-TYPEC'));
  for(const model of models.filter(m=>!m.template)) {
    assert.ok(search(model.code).hits.some(h=>h.model===model),model.code);
  }
  for(const family of series) {
    const expected=models.filter(m=>m.family===family&&!m.template&&!m.accessory);
    for(const query of [family.toLowerCase(),family+'系列']) {
      assert.deepEqual(search(query).hits.map(h=>h.model),expected,query);
    }
  }
});

test('K and M series lookups do not leak across conflicting SKUs or charge-only ports',()=>{
  assert.deepEqual(codes('k011105110050'),['K-01110-5110050']);
  assert.ok(codes('K-01110').includes('K-01110-5110050'));
  assert.ok(!codes('K-01110').includes('M0001'));
  assert.deepEqual(codes('m0001'),['M0001']);
  assert.equal(codes('m-0111')[0],'M0111');
  assert.equal(codes('K4500004')[0],'K4500004');
  assert.deepEqual(codes('K45800004'),['K4580004']);
  assert.ok(!codes('K 双网口').includes('K4580004'));
  assert.ok(!codes('M DB9').includes('M0001'));
  assert.ok(codes('K 德标 双网口').includes('K4620004'));
  assert.ok(codes('MSDD20').includes('MSDD20950'));
  assert.equal(search('MSDD20671').hits[0].model,search('K-00040-0210000').hits[0].model);
  assert.deepEqual(codes('MSDD51'),['MSDD51001','MSDD51002','MSDD51003']);
  assert.deepEqual(codes('DK系列'),['MSDD51001','MSDD51002','MSDD51003','HD51003','DK1203251']);
  assert.deepEqual(codes('MJ系列 网口'),['MJ0111']);
  assert.ok(!codes('M 系列').includes('MJ0111'));
  assert.deepEqual(codes('MUC'),['MUC00']);
  for(const query of ['Type-C','USB','M 型 USB','M 型 USB-C']) assert.ok(!codes(query).includes('MUC00'),query);
  assert.equal(search('Type-C 充电口').hits.length,0);
  assert.ok(codes('M 型 DP').includes('M0119'));
  assert.deepEqual(codes('M 系列 DisplayPort'),codes('M 型 DP'));
  const french=search('K系列 法标 双网口');
  assert.ok(french.hits.some(h=>h.model.code==='K4510004'));
  assert.ok(!french.hits.some(h=>h.model.code==='K4500004'));
  assert.deepEqual(codes('K series French socket 2 RJ45'),codes('K系列 法标 双网口'));
});

test('K4500004 is a German socket over two RJ45 ports, distinct from KJ and other power standards',()=>{
  for (const text of ['德标插座＋双网口','上德标下双网口','上方德标插座，下方两个网口','K series German socket + 2 RJ45','Schuko + dual RJ45']){
    const result=search(text);
    assert.equal(result.hits[0]?.model.code,'K4500004',text);
    assert.deepEqual(result.hits[0].model.slots,['de','r','r']);
    assert.equal(result.unknown,'',text);
  }
  for (const text of ['K4500004 双网口','K4500004德标插座，双网口','K4500004 German-standard socket Dual Ethernet ports']){
    assert.deepEqual(codes(text),['K4500004'],text);
  }
  assert.deepEqual(codes('K4500004 法标双网口'),[]);
  assert.deepEqual(codes('K4500004 1网口'),[]);
  assert.deepEqual(codes('K4500004 防水双网口'),[]);
  assert.ok(!codes('上双网口下德标').includes('K4500004'));
  assert.ok(!codes('KJ 德标双网口').includes('K4500004'));
  assert.ok(codes('KJ 德标双网口').includes('KJ118-4500004'));
});

test('MSDD2 and MSDD3 expand to K and W respectively and accept interface filters',()=>{
  for(const [prefix,family] of [['MSDD2','K'],['MSDD3','W']]) {
    const hits=search(prefix).hits.map(h=>h.model);
    assert.deepEqual(codes(prefix.toLowerCase()+'xxxx'),codes(prefix));
    assert.deepEqual(new Set(hits.map(m=>m.code)),new Set(codes(family)));
    assert.ok(hits.every(m=>m.family===family && !m.accessory));
    assert.ok(hits[0].code.startsWith(prefix));
    const rank=m=>Number(!!m.history)*2+Number(!m.code.startsWith(prefix));
    assert.ok(hits.every((m,i)=>!i || rank(hits[i-1])<=rank(m)));
    const filtered=search(prefix+' 双网口').hits;
    assert.deepEqual(codes(prefix+'xxxx双网口'),filtered.map(h=>h.model.code));
    assert.ok(filtered[0].model.code.startsWith(prefix));
    assert.ok(filtered.some(h=>!h.model.code.startsWith(prefix)));
    assert.ok(filtered.every(({model:m})=>!m.review && !m.history && inventory(m.slots).r===2 && m.family===family));
  }
  assert.deepEqual(codes('K MSDD20631'),['MSDD20631']);
  assert.deepEqual(codes('W MSDD20631'),[]);
  assert.deepEqual(codes('k系列 msdd20671'),['K-00040-0210000']);
  assert.deepEqual(codes('K MSDD3'),[]);
  assert.ok(search('W MSDD30686').hits[0].model.accessory);
  assert.ok(search('W MSDD30621').hits[0].model.history);
  assert.ok(search('K MSDD20950').hits[0].model.review);
});

test('lookup only returns accessories or disputed codes when requested directly',()=>{
  assert.ok(search('KJ118-001').hits[0].model.accessory);
  assert.ok(search('A828-SW').hits[0].model.review);
  for (const q of ['网口','USB','DB9','不带电源','A型 HDMI','W系列 1网口']) {
    assert.ok(search(q).hits.every(({model:m})=>!m.template&&!m.review&&!m.accessory&&Object.keys(inventory(m.slots)).length));
  }
  for (const q of ['网口 光纤','1网口 工业以太网专用协议','DB9不要DB9','A828-unknown']) {
    const result=search(q);
    assert.ok(result.unknown,q);
    assert.equal(result.hits.length,0,q);
  }
  assert.deepEqual(codes('  '),[]);
});

test('unsupported details remain pending while known contradictory options are removed',()=>{
  const cn=search('P系列 国标三孔 1DB9');
  assert.ok(cn.hits.some(h=>h.model.code==='P21110'));
  assert.ok(!cn.hits.some(h=>h.model.code==='P31110'));
  assert.deepEqual(cn.options,[]);
  assert.deepEqual(search('A 1网口1DB9 CAT6A').options,['CAT6A']);
  assert.ok(!codes('AP 双网口 CAT6A').includes('AP1010110'));
  assert.ok(codes('AP 双网口 CAT5E').includes('AP1010110'));
  assert.ok(!codes('DB9母焊').includes('P-11060'));
  assert.ok(search('DB9母焊').options.includes('母焊'));
  assert.ok(codes('3芯电源').includes('MSDD30850-103'));
  assert.ok(!codes('3芯电源').includes('MSDD30850-104'));
  assert.ok(!codes('USB3.0').includes('W06000-6USB2.0'));
});
