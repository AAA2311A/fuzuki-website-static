import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { test } from 'node:test';
import { URLSearchParams } from 'node:url';
import {
  documentFormat, documentGroup, hasCutoutConflict, hasModelConflict, reviewCatalog,
} from '../src/lib/product-review.ts';

// Use the public input, as CI tests run before index generation.
const db = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { findRows } = await import('../src/lib/local-request.ts');
hooks.deregister();
const held = ['MSDD90325-CAT6', 'MSDD90325-CAT6A', 'MSDD90325L-CAT6A', 'MSDD90325L-USB3.0AA'];
const documents = p => p.resources.filter(f => !['image', 'image-variant'].includes(f.relationKind));

for (const locale of ['zh-CN', 'en']) {
  const rows = db.products.filter(p => p.isPublic).map(p => ({ specs: p.specs, product: p.locales[locale] }));
  const catalog = reviewCatalog({ locale, rows, orders: {} });
  const get = model => catalog.rows.find(r => r.product.model === model).product;

  test(locale + ' – pending dimensions are never published as a cutout or as a filter hit', () => {
    assert.equal(hasCutoutConflict(' msdd90325l-cat6a '), true);
    assert.equal(hasCutoutConflict('MSDD90325-CAT6-PCB'), false);
    for (const model of held) {
      const p = get(model);
      const original = rows.find(r => r.product.legacyPid === p.legacyPid);
      assert.notEqual(original.product.specifications.cutout.value, null);
      assert.equal(p.specifications.cutout.verification, 'conflict');
      assert.equal(p.specifications.cutout.value, null);
      assert.equal(p.purchaseUrl, undefined);
      assert.doesNotMatch(JSON.stringify(p), /25\s*mm/i);
      assert.equal(p.documentBundle, undefined);
      assert.ok(documents(p).every(f => documentGroup(f) === 'CERTIFICATE'));
      const cutout = original.specs.cutout;
      const query = new URLSearchParams({ cutout });
      const cached = { ...catalog, orders: { ['||' + cutout.toLowerCase()]: [p.legacyPid] } };
      for (const c of [catalog, cached]) assert.ok(!findRows(c, query).some(row => row.product === p));
      assert.ok(findRows(catalog, new URLSearchParams({ q: model })).some(row => row.product === p));
    }
    const unchanged = rows.find(r => r.product.model === 'MSDD08-CAT5E').product;
    assert.deepEqual(get('MSDD08-CAT5E').specifications, unchanged.specifications);
    assert.equal(get('MSDD08-CAT5E').purchaseUrl, unchanged.purchaseUrl);
  });

  test(locale + ' – confirm the model before quoting, purchasing or downloading files', () => {
    const p = get('P-11100-809');
    assert.ok(hasModelConflict(p.legacyPid));
    assert.match(p.displayName, locale === 'en' ? /Confirm model/ : /确认型号/);
    assert.equal(p.purchaseUrl, undefined);
    assert.equal(p.publicPrice, undefined);
    assert.equal(p.documentBundle, undefined);
    assert.deepEqual(documents(p), []);
    assert.ok(p.thumbnail);
  });

  test(locale + ' – omit unrelated files and links, preserve the matching drawings', () => {
    for (const [model, name] of [
      ['MSDD227-USB3.0AA', /MSDD228/],
      ['MSDD90341F-3.0AA', /MSDD90341F-3\.0AA/i],
      ['MSDD90401M-CAT6A', /CAT5E/i],
      ['MSDD90401S-CAT5E', /CAT6A/i],
      ['KX5RJ45-CAT6', /X5RJ45-CAT6A/i],
    ]) {
      const before = rows.find(r => r.product.model === model).product;
      const p = get(model);
      const wrong = documents(before).filter(f => name.test(f.displayName));
      assert.ok(wrong.length);
      assert.equal(p.documentBundle, undefined);
      assert.ok(!documents(p).some(f => name.test(f.displayName)));
      for (const file of wrong) assert.ok(!JSON.stringify(p).includes(file.url));
      if (before.documentBundle) assert.ok(!JSON.stringify(p).includes(before.documentBundle.url));
    }
    assert.deepEqual(documents(get('MSDD227-USB3.0AA')), []);
    assert.ok(documents(get('X5RJ45-CAT6A')).some(f => documentFormat(f) === 'DWG'));
    for (const code of ['MSDD228-CAT6', 'MSDD90401S-CAT5E', 'MSDD90401M-CAT5E']) {
      assert.ok(documents(get(code)).some(f => f.associationState === 'confirmed' && documentGroup(f) === 'PDF'));
    }
    assert.ok(documents(get('MSDD90401S-CAT5E')).some(f => f.relationKind === 'series-cad'));
  });
}

test('identify certificate PDFs without disabling their preview or treating CES drawings as certificates', () => {
  for (const displayName of ['CE RoHS.pdf', 'EU ROSH.pdf', '产品证书.pdf', '外观专利.pdf']) {
    const f = { displayName, mimeType: 'application/pdf', relationKind: 'technical-document' };
    assert.equal(documentFormat(f), 'PDF');
    assert.equal(documentGroup(f), 'CERTIFICATE');
  }
  assert.equal(documentGroup({ displayName: 'CES-BES 16-模型.pdf', mimeType: 'application/pdf' }), 'PDF');
  assert.equal(documentGroup({ displayName: '说明书.pdf', mimeType: 'application/pdf' }), 'OTHER');
  assert.equal(documentGroup({ displayName: 'model', mimeType: 'model/step' }), 'STEP');
});

test('hide same-name versions only within one product, never altering the source', () => {
  const doc = { displayName: 'part.pdf', visibility: 'public', mimeType: 'application/pdf', digest: 'one' };
  const product = { model: 'AB-1', displayName: 'AB-1', resources: [doc], documentBundle: { url: 'files.zip' } };
  const copy = { ...product, resources: [doc, { ...doc, digest: 'two' }] };
  const { rows } = reviewCatalog({ rows: [{ product }, { product: copy }] });
  assert.equal(rows[0].product.documentBundle.url, 'files.zip');
  assert.equal(rows[0].product.resources.length, 1);
  assert.equal(rows[1].product.documentBundle, undefined);
  assert.equal(rows[1].product.resources.length, 0);
  assert.equal(copy.resources.length, 2);
});
