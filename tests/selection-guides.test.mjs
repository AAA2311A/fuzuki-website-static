import { estimatedTotal } from '../src/features/catalog/journey-state.ts';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productGuides, guideUrl, guides, byCutout } from '../src/features/catalog/selection-guides.ts';
import { reviewCatalog } from '../src/lib/product-review.ts';

const { products } = JSON.parse(readFileSync('data/public-catalog.json', 'utf8'));
const source = locale => products.filter(p => p.isPublic).map(p => ({ product: p.locales[locale], specs: p.specs }));

test('Only the reviewed Chinese product pages and exact cutouts get selection guides', () => {
  const rows = source('zh-CN');
  const linked = rows.filter(r => productGuides(r.product.legacyPid, 'zh-CN').length);
  assert.equal(linked.length, 12);
  for (const {product} of linked) {
    const id = product.legacyPid;
    assert.deepEqual(productGuides(id, 'en'), []);
    const [key] = productGuides(id, 'zh-CN');
    assert.match(product.displayName, {
      termination: /^MSDD08-CAT5E/i, mounting: /^MSDD08-CAT6母/i,
      clearance: /^MSDD08-CAT6A/i, usb: /^MSDD08-USB/i,
      flats: /^MSDD228-CAT/, thickness: /^MSDD90401S-CAT/, plc: /^M0111/,
    }[key]);
  }
  assert.deepEqual(productGuides('MSDD08', 'zh-CN'), []);
  assert.deepEqual(byCutout.MSDD90401S, ['thickness']);
  for (const key of Object.keys(guides)) {
    const bytes = readFileSync('public'+guideUrl(key));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.ok(bytes.length < 160000);
  }
});

for (const locale of ['zh-CN', 'en']) test(locale + ' – hold disputed photos and measurements without swapping offers', () => {
  const rows = source(locale);
  const checked = reviewCatalog({ locale, rows, orders: {} });
  const find = prefix => checked.rows.find(r => r.product.legacyPid.startsWith(prefix));
  const ff = find('007f8b16').product;
  const fm = find('5b0bdc17').product;
  assert.equal(ff.thumbnail, null);
  assert.match(fm.thumbnail.url, /P11100FM\.webp$/);
  for (const p of [ff, fm]) {
    assert.ok(!p.resources.some(r => r.relationKind.startsWith('image')));
    assert.equal(p.purchaseUrl, rows.find(r=>r.product.legacyPid===p.legacyPid).product.purchaseUrl);
  }
  assert.notEqual(ff.purchaseUrl,fm.purchaseUrl);
  for (const id of ['32138de2','6b5886c4']) {
    const {product:p,specs} = find(id);
    assert.equal(specs.cutout, '');
    assert.equal(p.specifications.cutout.verification, 'conflict');
    assert.equal(p.specifications.outsideDimensions.value, null);
    assert.equal(p.documentBundle, undefined);
    assert.ok(!p.resources.some(r => r.relationKind==='technical-document'));
    assert.doesNotMatch(JSON.stringify(p), /69\s*[x×]\s*98/);
  }
});

test('Reference estimates keep fen precision and never price invalid quantities', () => {
  assert.equal(estimatedTotal('44.97', '12'), '539.64');
  assert.equal(estimatedTotal('39.8', '12'), '477.60');
  assert.equal(estimatedTotal('0.01', '100000'), '1000.00');
  for (const value of ['', '-1', '0', '3.5', '100001', '1e3']) assert.equal(estimatedTotal('18', value), null);
  for (const value of ['', '1.001', 'TBD', '-15', '9e2']) assert.equal(estimatedTotal(value, '12'), null);
});
