import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { test } from 'node:test';
import { inventory, models } from '../src/features/catalog/panel-layouts.ts';

// Mirror the application's extensionless imports in Node's native TypeScript loader.
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { searchPanels: search } = await import('../src/features/catalog/panel-match.ts');
hooks.deregister();

const codes = raw=>search(raw).hits.map(hit=>hit.model.code);

test('one RJ45 and one DB9 reports real extra sockets and respects exclusions',()=>{
  const q=search('1网口 1db9');
  assert.deepEqual(q.demand,{r:1,d:1});
  assert.equal(q.unknown,'');
  assert.deepEqual(codes('1网口1DB9'),codes('1网口 1db9'));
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
  assert.deepEqual(codes('1网口1db9 不带USB和电源'),[]);
  assert.deepEqual(codes('9网口'),[]);
  assert.deepEqual(codes('KJ 1网口1db9'),['KJ118-01110']);
});

test('part lookup gives priority to complete models and retains distinct duplicate SKUs',()=>{
  assert.equal(codes('a828')[0],'A828');
  assert.ok(codes('a82').includes('A826'));
  assert.equal(codes('Ａ８２８－ｈｄｍｉ')[0],'A828-HDMI');
  assert.equal(codes('kj118540')[0],'KJ118-540');
  assert.equal(codes('30606')[0],'MSDD30606');
  assert.deepEqual(codes('P11110808M'),['P-11110-808-M']);
  const variants=search('p-11100').hits.filter(h=>h.model.code==='P-11100');
  assert.equal(new Set(variants.map(h=>h.model.pid)).size,3);
  assert.equal(codes('MSDD30850').filter(s=>s.startsWith('MSDD30850-')).length,7);
  assert.ok(codes('A810').includes('A810-TYPEC'));
  for(const model of models.filter(m=>!m.template)) {
    assert.ok(search(model.code).hits.some(h=>h.model===model),model.code);
  }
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
