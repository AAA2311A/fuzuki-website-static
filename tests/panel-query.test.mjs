import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { parsePanelQuery as parse } from '../src/features/catalog/panel-query.ts';

const empty = { counts:{}, exclude:[], strict:false, family:'', unknown:'', options:[] };
function expect(raw, fields) {
  assert.deepEqual(parse(raw), {...empty, ...fields}, raw);
}

test('whole interface names keep digits separate from the next count', () => {
  for (const query of ['1网口 1db9','1网口1DB9','单网口一个DB9','一个网口，一路串口DB9','１ＲＪ４５＋１ＤＢ９','1x RJ-45 and 1 × DB-9']) {
    expect(query, { counts:{ r:1, d:1 } });
  }
  expect('双网口1USB', { counts:{ r:2, u:1 } });
  expect('RJ45 DB9 DB15 DB25', { counts:{ r:-1, d:-1, v:-1, l:-1 } });
  expect('RJ45 1个 DB9', { counts:{ r:-1, d:1 } });
  expect('2 USB 3 RJ45', { counts:{ u:2, r:3 } });
  expect('网口×2，USB x1', { counts:{ r:2, u:1 } });
  expect('RJ45 1db9 2 USB', { counts:{ r:-1, d:1, u:2 } });
});

test('no quantity means presence, only constrains unmentioned ports, negations are separate', () => {
  expect('只要网口+DB9，不要电源', { counts:{ r:-1, d:-1 }, strict:true, exclude:['power'] });
  expect('仅一网口，不带 USB 和电源', { counts:{ r:1 }, strict:true, exclude:['u','power'] });
  expect('DB9 无电源，USB', { counts:{ d:-1, u:-1 }, exclude:['power'] });
  expect('W系列 2网口 0 USB', { counts:{ r:2 }, exclude:['u'], family:'W' });
  expect('only 1 ethernet and a DB9 port without power or USB', { counts:{ r:1,d:-1 }, strict:true, exclude:['power','u'] });
  expect('a panel with dual ethernet ports and one USB', {counts:{ r:2, u:1 }});
});

test('families, video and serial connector sizes remain distinct', () => {
  for (const family of ['A','P','W','KJ','AJ','AP','AR','K','M','DK']) {
    expect(family+'型 双RJ45', { counts:{r:2}, family });
    expect(family.toLowerCase()+' series 1 USB', { counts:{u:1}, family });
  }
  expect('1 DB15串口 1 DB25 1 HDMI 1 USB-C 1 VGA 1 DP 1 DVI', { counts:{ v:1,l:1,h:1,tc:1,vg:1,dp:1,dvi:1 } });
  expect('Type-C + USB', { counts:{ tc:-1,u:-1 } });
  expect('M1DP', { counts:{ dp:1 },family:'M' });
  expect('M series 2 DisplayPorts', { counts:{ dp:2 },family:'M' });
  expect('DK型号', { family:'DK' });
  for (const query of ['K系列 法标插座 双网口','K型 法式插座 2个RJ45','K series French socket 2 RJ45']) {
    expect(query,{family:'K',counts:{power:-1,r:2},options:['法标']});
  }
  assert.ok(parse('Type-C 充电口').unknown);
});

test('fine options and unknown constraints never silently disappear', () => {
  expect('1个CAT6A网口 1 DB9母焊 国标三孔插座', { counts:{r:1,d:1,power:-1}, options:['CAT6A','母焊','国标三孔'] });
  expect('双 USB3.0 CAT 5E', { counts:{u:2,r:-1}, options:['USB3.0','CAT5E'] });
  expect('1个USB-B 3芯电源', {counts:{u:1,power:-1},options:['USB-B','3芯']});
  expect('1网口 带光纤', {counts:{r:1},unknown:'光纤'});
  for (const query of ['1网口 不要网口','未知接口','A 型 P 型','1网口 2网口','A828','1网口 24VDC / M12']) {
    assert.ok(parse(query).unknown,query);
  }
  expect('  ', {});
});
