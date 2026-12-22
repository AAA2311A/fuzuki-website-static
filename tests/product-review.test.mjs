import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { test } from 'node:test';
import { URLSearchParams } from 'node:url';
import {
  documentFormat, documentGroup, drawingRevisionNote, hasCutoutConflict, hasModelConflict, isReviewedUsbLead, reviewCatalog,
} from '../src/lib/product-review.ts';

// Use the public input, as CI tests run before index generation.
const db = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
const { purchaseTargets } = JSON.parse(readFileSync(new URL('../src/data/site-references.json', import.meta.url)));
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { findRows } = await import('../src/lib/local-request.ts');
const { inquiryLine, sharedModels } = await import('../src/features/catalog/inquiry-line.ts');
hooks.deregister();
const held = ['MSDD90325-CAT6', 'MSDD90325-CAT6A', 'MSDD90325L-CAT6A', 'MSDD90325L-USB3.0AA'];
const documents = p => p.resources.filter(f => !['image', 'image-variant'].includes(f.relationKind));

for (const locale of ['zh-CN', 'en']) {
  const rows = db.products.filter(p => p.isPublic).map(p => ({ specs: p.specs, product: p.locales[locale] }));
  const catalog = reviewCatalog({ locale, rows, orders: {} });
  const get = model => catalog.rows.find(r => r.product.model === model).product;
  const search = params => findRows(catalog, new URLSearchParams(params));

  test(locale + ' – single USB leads keep their lengths through search, inquiry and checkout', () => {
    const shared = sharedModels(catalog.rows);
    for (const [length, pid, sku] of [
      [3, 'ca100062d55fc5e20c63f6c57257f553', '6003644626850'],
      [5, '898ff2a386dd7793d3fe0990034f123d', '6003644626851'],
    ]) {
      const code = 'MSDD90325-USB3.0-' + length + 'm';
      const p = get(code);
      assert.equal(p.legacyPid, pid);
      assert.match(p.displayName, new RegExp(length + (locale === 'en' ? ' m cable' : '米电缆')));
      assert.equal(p.purchaseUrl, 'https://item.taobao.com/item.htm?id=940038806043&skuId=' + sku);
      assert.equal(isReviewedUsbLead(p), true);
      assert.equal(purchaseTargets[pid].kind, 'option');
      assert.equal(purchaseTargets[pid].url, p.purchaseUrl);
      assert.ok(purchaseTargets[pid].optionLabel[locale === 'en' ? 'en' : 'zh'].startsWith(code));
      const original = rows.find(r => r.product.legacyPid === pid);
      const changed = { ...original, product: { ...original.product, purchaseUrl: undefined } };
      const withheld = reviewCatalog({ locale, rows: [changed], orders: {} }).rows[0].product;
      assert.equal(withheld.purchaseUrl, undefined);
      assert.equal(isReviewedUsbLead(withheld), false);
      assert.equal(inquiryLine(p, shared, locale === 'en').name, code);
      assert.equal(p.specifications.cutout.verification, 'conflict');
      assert.equal(p.documentBundle, undefined);
      assert.doesNotMatch(JSON.stringify(p), /22mm|0\.5M.*STEP|3mUSB.*(?:5米|5 m)/);
      assert.equal(rows.find(r => r.product.legacyPid === pid).product.model, '');
      for (const q of [length + ' 米', 'USB' + length + '米', 'USB' + length + 'm', 'USB 3.0 ' + length + 'm cable', length + '米电缆', code]) {
        const found = search({ q });
        assert.ok(found.some(r => r.product.legacyPid === pid), q);
        assert.ok(found.every(r => r.product.specifications.cable?.value === length + ' m'), q);
      }
    }
  });

  test(locale + ' – the revision warning applies only to the inspected CAT5E PDF', () => {
    const file = get('MSDD90401S-CAT5E').resources.find(r => r.digest.startsWith('763af27d'));
    const note = drawingRevisionNote(file.digest, locale === 'en');
    assert.match(note, /2022-11-02.*≤5 mm.*6 mm/);
    assert.equal(drawingRevisionNote(file.digest.slice(0,-1)+'0', locale === 'en'), '');
    for (const f of get('MSDD90401S-CAT6A').resources) assert.equal(drawingRevisionNote(f.digest, true), '');
  });

  test(locale + ' – a 30 mm Ethernet search combines the cutout and port filters on both entry points', () => {
    const models = ['MSDD90401S-CAT5E', 'MSDD90401S-CAT6A'];
    for (const text of ['30mm网口', '网口30mm', '30 mm RJ45', '30mmRJ45', 'φ30 网口', '30毫米网口',
      '开孔 30mm 的网口', '３０ＭＭ网口', '30 mm Ethernet', '网口 30mm 母转母', '30mm网口90401S', '90401S']) {
      for (const param of ['search', 'q']) {
        assert.deepEqual(search({ [param]: text }).map(r => r.product.model).sort(), models, text);
      }
    }
    assert.deepEqual(search({ cutout: '30mm', interface: 'ethernet' }).map(r => r.product.model).sort(), models);
    assert.equal(search({ q: '30mm' }).length, 4);
    assert.equal(search({ q: '30mm USB' }).length, 2);
    assert.equal(search({ q: '30mm网口', interface: 'usb' }).length, 0);
    assert.equal(search({ search: '30mm网口', categoryId: 'panel' }).length, 0);
    assert.equal(search({ q: '30mm网口', cutout: '22mm' }).length, 0);
    assert.equal(search({ q: '30mm网口', material: 'metal' }).length, 0);
    assert.equal(search({ q: '30mm网口', mounting: 'plug' }).length, 0);
    for (const q of ['30mm网口 CAT6A', '30mm网口 超六类']) {
      assert.deepEqual(search({ q }).map(r => r.product.model), [models[1]]);
    }
    for (const q of ['30mm网口 CAT5E', '30mm网口 板厚6mm', '30mm网口 6毫米板']) {
      assert.deepEqual(search({ q }).map(r => r.product.model), [models[0]]);
    }
    for (const q of ['30mm网口 CAT6', 'MSDD90401S-CAT6', '板厚30mm 网口', '30mm网口 板厚7mm']) {
      assert.deepEqual(search({ q }), [], q);
    }
  });

  test(locale + ' – size and angle equivalents preserve variant identity and cable lengths', () => {
    const ids = q => search({ q }).map(r => r.product.legacyPid);
    assert.ok(ids('18.3x22.9').length > 0);
    assert.deepEqual(ids('18.3 × 22.9 mm'), ids('18.3x22.9'));
    assert.equal(ids('MSDD08-CAT6A-90°').length, 1);
    assert.deepEqual(ids('MSDD08-CAT6A-90°'), ids('MSDD08-CAT6A-90度'));
    const cable = search({ q: 'USB3.0 1m' });
    assert.ok(cable.length);
    assert.ok(cable.every(r => r.product.specifications.cable.value === '1 m'));
    assert.deepEqual(ids('USB3.0 1米'), ids('USB3.0 1m'));
    assert.ok(ids('USB母对母').length > 0);
    assert.ok(search({ q: 'USB母对母' }).every(r => r.specs.interfaces.includes('usb')));
    for (const row of catalog.rows) {
      const model = row.product.model;
      if (model) assert.ok(ids(model).includes(row.product.legacyPid), model);
    }
  });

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
