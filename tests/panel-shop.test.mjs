import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {catalogueModels as models} from '../src/features/catalog/panel-layouts.ts';
import {panelOffers, panelQuote} from '../src/features/catalog/panel-offers.ts';
import {shopOptions} from '../src/features/catalog/panel-shop.ts';
import {correctedPanelTarget,reviewCatalog} from '../src/lib/product-review.ts';

const read = f=>JSON.parse(readFileSync(f,'utf8'));
const db = read('data/public-catalog.json');
const {purchaseTargets} = read('src/data/site-references.json');
const revised = Object.fromEntries(Object.entries(purchaseTargets).map(([id,t])=>[id,correctedPanelTarget(id,t.url)??t]));
const shop = read('src/data/panel-shop-options.json');
const find = code=>models.find(m=>m.code===code);
const token = text=>text.replace(/[-_]/g,'').toUpperCase();

test('Taobao options belong to one full model including suffix and carry no price',()=>{
  const ids = new Set();
  for(const [code,record] of Object.entries(shop)){
    const matches=models.filter(m=>m.code===code&&m.variant===record.variant&&m.family===record.family);
    assert.equal(matches.length,1,code);
    const group=shopOptions(matches[0]);
    assert.ok(group.options.length);
    for(const {label,item,sku,url} of group.options){
      assert.match(url,/^https:\/\/item\.taobao\.com\/item\.htm\?id=[1-9]\d*&skuId=[1-9]\d*$/);
      assert.equal(url,'https://item.taobao.com/item.htm?id='+item+'&skuId='+sku);
      assert.ok(!ids.has(sku),sku);
      ids.add(sku);
      const normalized=token(label);
      assert.ok(normalized.startsWith(token(code)),label);
      assert.doesNotMatch(normalized.slice(token(code).length),/^[A-Z0-9.]/);
      assert.doesNotMatch(label,/面板加安装盒|使用HD00/);
    }
    assert.equal(panelQuote(group,'2'),undefined);
  }
});

test('unpublished model with a shop SKU is selectable without borrowing another configuration',()=>{
  const w=find('W06000');
  assert.equal(w.pid,'');
  assert.equal(shopOptions(w).options[0].sku,'5054197172911');
  for(const fields of [{template:true},{history:true},{accessory:true},{family:'K'},{code:'W06000-6'},{variant:'other'}])
    assert.equal(shopOptions({...w,...fields}),undefined);
  assert.equal(shopOptions(w,{kind:'option'}),undefined);
  assert.equal(shopOptions(undefined),undefined);
  assert.equal(shopOptions(find('P11010')),undefined);
  for(const name of ['LC','SC','ST']){
    const entry=shopOptions(find('P808-'+name));
    assert.equal(entry.options.length,2);
    assert.ok(entry.options.every(o=>o.label.startsWith('P808-'+name)));
  }
});

test('reviewed product links, configurator and SKU-only options agree in both languages',()=>{
  for (const locale of ['zh-CN','en']) {
    const rows=db.products.filter(r=>r.isPublic).map(r=>({specs:r.specs,product:r.locales[locale]}));
    const catalog=reviewCatalog({locale,rows});
    const offers=panelOffers(catalog.rows,models,revised);
    for(const [code,suffix] of [['P-11110-808','544466180335&skuId=4156075920636'],['P309-BB1m-FM','563742896693&skuId=5327006034234'],['P-11105-803','556117183471']]){
      const id=find(code).pid;
      assert.equal(offers[id]?.url,'https://item.taobao.com/item.htm?id='+suffix);
      assert.equal(panelQuote(offers[id],'1'),undefined);
      assert.equal(correctedPanelTarget(id,'https://item.taobao.com/item.htm?id=99'),undefined);
    }
    for(const m of models){
      const sku=shopOptions(m,offers[m.pid]);
      if(sku)assert.ok(!offers[m.pid]||offers[m.pid].kind==='listing');
    }
  }
});
