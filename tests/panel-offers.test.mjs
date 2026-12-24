import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { catalogueModels } from '../src/features/catalog/panel-layouts.ts';
import { panelOffers, panelQuote } from '../src/features/catalog/panel-offers.ts';

const { products } = JSON.parse(readFileSync('data/public-catalog.json', 'utf8'));
const { purchaseTargets } = JSON.parse(readFileSync('src/data/site-references.json', 'utf8'));
const rows = locale => products.filter(p => p.isPublic).map(p => ({ specs: p.specs, product: p.locales[locale] }));
const zh = rows('zh-CN');
const offers = panelOffers(zh, catalogueModels, purchaseTargets);
const model = (code, variant = '') => catalogueModels.find(m => m.code === code && m.variant === variant);
const product = m => zh.find(r => r.product.legacyPid === m.pid).product;
const target = m => purchaseTargets[m.pid];
const get = m => offers[m.pid];
const k = model('K4500004');
const one = (m, p = product(m), t = target(m)) => panelOffers([{ product: p }], [m], { [m.pid]: t })[m.pid];

test('the same public shop options and invoice prices are used in both languages', () => {
  assert.deepEqual(panelOffers(rows('en'), catalogueModels, purchaseTargets), offers);
  assert.equal(get(k).url, 'https://item.taobao.com/item.htm?id=904989339076&skuId=5932982179556');
  assert.equal(get(k).date, product(k).publicPrice.sourceDate);
  assert.deepEqual(panelQuote(get(k), '2'), {
    ordinary: { unit: '160.00', total: '320.00' },
    special: { unit: '180.80', total: '361.60' },
  });
  for (const m of catalogueModels) {
    if (m.review || !m.pid || ['A858', 'A859', 'MSDD30581', 'K4620000', 'K4620001', 'K4620004'].includes(m.code))
      assert.equal(get(m), undefined, m.code);
  }
});

test('P-11100 options stay separate by exact variant on both product and store', () => {
  const cat = model('P-11100', 'CAT6A');
  const ff = model('P-11100', 'USB 1 m F/F');
  const fm = model('P-11100', 'USB 1 m F/M');
  assert.equal(new Set([cat, ff, fm].map(m => get(m).url)).size, 3);
  for (const m of [cat, ff, fm]) {
    assert.equal(get(m).variant, m.variant);
    assert.equal(get(m).url, target(m).url);
  }
  assert.equal(one(ff, product(ff), { ...target(ff), optionLabel: target(fm).optionLabel }), undefined);
  assert.equal(one(fm, { ...product(fm), displayName: product(cat).displayName }), undefined);
  assert.equal(one({ ...ff, variant: '' }), undefined);
});

test('a shared Taobao listing cannot silently inherit a preselected sibling or a price', () => {
  const basic = model('P-11110-808');
  const metal = model('P-11110-808-M');
  assert.equal(get(basic).kind, 'listing');
  assert.equal(get(basic).url, 'https://item.taobao.com/item.htm?id=611465463169');
  assert.equal(panelQuote(get(basic), '2'), undefined);
  assert.equal(get(metal).kind, 'option');
  const url = get(basic).url + '&skuId=123';
  assert.equal(one(basic, { ...product(basic), purchaseUrl: url }, { ...target(basic), url }), undefined);
});

test('ambiguous, stale or unreviewed product and shop data fail closed', () => {
  const p = product(k);
  const t = target(k);
  const row = { product: p };
  const refs = { [k.pid]: t };
  for (const flag of ['accessory', 'history', 'review', 'template'])
    assert.equal(one({ ...k, [flag]: true }), undefined);
  for (const change of [{ model: 'K450000' }, { categoryId: 'other' }, { purchaseUrl: undefined }])
    assert.equal(one(k, { ...p, ...change }), undefined);
  for (const change of [{ source: null }, { source: { url: t.source.url + '1' } },
    { optionLabel: { zh: 'K4500004-M' } }, { optionLabel: null }])
    assert.equal(one(k, p, { ...t, ...change }), undefined);
  for (const url of [t.url + '&skuId=42', t.url + '#shop', t.url.replace('taobao.com', 'invalid.test'),
    t.url.replace('https:', 'http:'), t.url.replace('skuId=', 'skuId=-')])
    assert.equal(one(k, { ...p, purchaseUrl: url }, { ...t, url }), undefined);
  assert.deepEqual(panelOffers([row, row], [k], refs), {});
  assert.deepEqual(panelOffers([row], [k, k], refs), {});
  assert.deepEqual(panelOffers([row], [k], { ...refs, other: t }), {});
});

test('missing or invalid quote data never becomes a calculated invoice price', () => {
  const p = product(k);
  for (const change of [{ currency: 'USD' }, { specialAmount: undefined }, { ordinaryAmount: '0.00' },
    { ordinaryAmount: '4.333' }, { specialAmount: '12e2' }, { ordinaryAmount: '-23' }]) {
    const offer = one(k, { ...p, publicPrice: { ...p.publicPrice, ...change } });
    assert.equal(offer.url, target(k).url);
    assert.equal(panelQuote(offer, '1'), undefined);
  }
  assert.equal(panelQuote(undefined, '5'), undefined);
  for (const n of ['', ' 1', '0', '-1', '0.5', '1e2', '100001', 'Infinity'])
    assert.equal(panelQuote(get(k), n), undefined);
  const tiny = { ...get(k), ordinary: 1, special: 27 };
  assert.equal(panelQuote(tiny, '3').special.total, '0.81');
  assert.equal(panelQuote(tiny, '100000').ordinary.total, '1000.00');
  assert.equal(panelQuote({ ...tiny, ordinary: Number.MAX_SAFE_INTEGER }, '2'), undefined);
});
