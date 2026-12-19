import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { test } from 'node:test';

// Node's native TS loader requires extensions for the app's relative imports.
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { selectLocal } = await import('../src/lib/rules.ts');
const { reviewCatalog } = await import('../src/lib/product-review.ts');
const { eligibleCandidates, enquiryNote, canOfferPurchase } = await import('../src/features/selection/selection-handoff.ts');
hooks.deregister();

// CI runs tests before building the search indexes. Use only published rows.
const db = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
function catalog(locale) {
  return reviewCatalog({ locale, releaseId: db.releaseId, rows: db.products.filter(p => p.isPublic)
    .map(p => ({ specs: p.specs, product: p.locales[locale] })) });
}
const cn = catalog('zh-CN');
const en = catalog('en');
const ask = (message, c = cn, previous) => selectLocal(c, {
  message, releaseId: c.releaseId, history: previous ? [{ role: 'user', content: previous }] : [],
});
const candidates = async (q, c) => (await ask(q, c)).decision.candidates;

test('all non-empty public part numbers round-trip, including embedded USB, HDMI and RJ45', async () => {
  for (const c of [cn, en]) {
    const models = new Set(c.rows.map(r => r.product.model.trim().toLowerCase()).filter(Boolean));
    assert.ok(models.size);
    for (const model of models) {
      const response = await ask(model, c);
      assert.ok(response.decision.candidates.some(x => x.product.model.toLowerCase() === model), model);
      assert.deepEqual(response.context.requirements, [], model);
    }
  }
});

test('title-only and series variants are presented for confirmation, never silently substituted', async () => {
  for (const c of [cn, en]) {
    for (const code of ['MSDD01-M', 'CES-BES16', 'MSDD90341-3.0-2m']) {
      const list = await candidates(code, c);
      assert.ok(list.length, code);
      assert.ok(list.every(x => x.product.displayName.startsWith(code) && x.match === 'candidate'));
    }
    assert.deepEqual(await candidates('MSDD90401S-CAT6', c), []);
    assert.deepEqual(await candidates('MSDD08-USB2.0AA-INVALID', c), []);
    assert.ok((await candidates('MSDD08-CAT6', c)).every(x => x.product.model === 'MSDD08-CAT6'));
  }
});

test('diameter, rectangular dimensions, and Chinese port counts filter distinct configurations', async () => {
  for (const [q, size] of [['开孔 30 mm 需要 USB', '30mm'], ['22.5mm USB', '22.5mm'],
    ['30mm 网口', '30mm'], ['开孔18.3×22.9mm CAT6', '18.3x22.9mm']]) {
    const list = await candidates(q);
    assert.ok(list.length, q);
    assert.ok(list.every(x => cn.rows.find(r => r.product.productId === x.product.productId)
      .specs.cutout.replace('+0.5', '') === size), q);
  }
  const list = await candidates('一块面板上要两个网口一个USB');
  assert.deepEqual(list, await candidates('2个网口1个USB'));
  assert.ok(list.length && list.every(x => cn.rows.find(r => r.product.productId === x.product.productId)
    .product.configurations.some(c => c.interfaceConfiguration?.counts.ethernet === 2 &&
      c.interfaceConfiguration.counts.usb === 1)));
});

test('thickness uses only that specific model, handles follow-up and distinguishes missing values', async () => {
  const ok = await ask('MSDD90401S-CAT5E，板厚6mm');
  assert.equal(ok.decision.engineeringResults[0].comparison, 'satisfied');
  assert.ok(canOfferPurchase(ok, ok.decision.candidates[0].product.productId));
  const tooThick = await ask('Panel thickness 8 mm', en, 'MSDD90401S-CAT5E');
  assert.equal(tooThick.decision.engineeringResults[0].documentedValue, '6');
  assert.equal(canOfferPurchase(tooThick, tooThick.decision.candidates[0].product.productId), false);
  assert.equal(tooThick.decision.candidates[0].match, 'unmet');
  assert.equal((await candidates('MSDD90401S-CAT6A 板厚6mm'))[0].match, 'unmet');
  const unknown = await ask('MSDD08-CAT6 板厚2mm');
  assert.equal(unknown.decision.engineeringResults[0].comparison, 'unknown');
  assert.ok(unknown.decision.followupQuestions.length);
  assert.equal(canOfferPurchase(unknown, unknown.decision.candidates[0].product.productId), false);
  assert.ok((await ask('柜门上要引一个网口')).decision.followupQuestions.length);
});

test('no automatic recommendation for disputed cutouts or mismatched titles', async () => {
  for (const model of ['MSDD90325L-CAT6A', 'P-11100-809']) {
    const result = await ask(model + ' 开孔25mm');
    assert.ok(result.decision.confirmationReasons.includes('conflictingEvidence'), model);
    assert.equal(result.decision.candidates[0].match, 'candidate');
    assert.equal(result.decision.engineeringResults[0].comparison, 'conflict');
    assert.equal(result.decision.engineeringResults[0].documentedValue, null);
    assert.deepEqual(eligibleCandidates(result), []);
    assert.equal(canOfferPurchase(result, result.decision.candidates[0].product.productId), false);
  }
});

test('handoff keeps the full variant and drops excluded ports or superseded conditions', async () => {
  for (const code of ['MSDD01-M', 'CES-BES16', 'MSDD90341-2.0-0.5m']) {
    const response = await ask(code);
    const selected = eligibleCandidates(response)[0];
    assert.ok(selected, code);
    assert.ok(enquiryNote(response, selected, false).includes(code));
  }
  const revised = await ask('本次完整需求更正为：板厚2mm', cn, 'MSDD90401S-CAT5E');
  assert.deepEqual(revised.context.requestedModels, []);
  const excluded = await ask('要一个网口，不带 USB');
  assert.deepEqual(eligibleCandidates(excluded), []);
  assert.ok(!enquiryNote(excluded, undefined, false).includes('USB'));
});

test('a grade or dimension is not a port count, and a port count is not a part number', async () => {
  const cat6 = await ask('CAT6 网口');
  assert.ok(cat6.decision.candidates.length);
  assert.ok(!cat6.context.requirements.some(r => r.name === 'interfaceCount'));
  assert.ok(cat6.decision.candidates.every(x => !/cat6a/i.test(x.product.model)));
  const panel = await ask('I need a CAT6 port on a 2 mm cabinet panel.', en);
  assert.ok(panel.context.requirements.some(r => r.name === 'panelThickness' && r.value === '2'));
  assert.ok(!panel.context.requirements.some(r => r.name === 'cutout'));
  assert.deepEqual(await candidates('1x USB + 2x RJ45'), await candidates('双网口一个USB'));
});

test('direct purchase requires one exact code and resolved requirements, not just a title or family match', async () => {
  for (const input of ['CES-BES16', 'MSDD90341-2.0-1m', 'MSDD90331-3.0-1m', 'MSDD08', 'CES-BES',
    'MSDD08-CAT6 MSDD08-CAT6A', 'MSDD08-CAT6 板厚2mm']) {
    const response = await ask(input);
    assert.ok(eligibleCandidates(response).length, input);
    assert.ok(response.decision.followupQuestions.length, input);
    assert.ok(response.decision.candidates.every(c => !canOfferPurchase(response, c.product.productId)), input);
  }
  for (const input of ['MSDD08-CAT6', 'MSDD08-CAT6 开孔18.3×22.9mm', 'MSDD90401S-CAT5E 开孔30mm 板厚6mm']) {
    const response = await ask(input);
    assert.ok(canOfferPurchase(response, response.decision.candidates[0].product.productId), input);
  }
});

test('explicit IP ratings require the exact public label, never inferred protection or port counts', async () => {
  const ok = await ask('MSDD08-CAT6 IP 54');
  assert.equal(ok.decision.engineeringResults[0].comparison, 'satisfied');
  assert.equal(ok.decision.engineeringResults[0].unit, null);
  assert.ok(canOfferPurchase(ok, ok.decision.candidates[0].product.productId));
  assert.ok(enquiryNote(ok, eligibleCandidates(ok)[0], false).includes('IP54'));
  const mismatch = await ask('IP67', en, 'MSDD08-CAT6');
  assert.equal(mismatch.decision.engineeringResults[0].documentedValue, 'IP54');
  assert.equal(mismatch.decision.candidates[0].match, 'unmet');
  assert.deepEqual(eligibleCandidates(mismatch), []);
  const unknown = await ask('CES-BES16 IP65');
  assert.equal(unknown.decision.engineeringResults[0].comparison, 'unknown');
  assert.ok(unknown.decision.followupQuestions.some(q => q.includes('防护等级')));
  assert.equal(canOfferPurchase(unknown, unknown.decision.candidates[0].product.productId), false);
  const unclear = await ask('MSDD08-CAT6 IP54/IP67');
  assert.ok(unclear.decision.followupQuestions.length);
  assert.equal(canOfferPurchase(unclear, unclear.decision.candidates[0].product.productId), false);
  const broad = await ask('IP 54 Ethernet', en);
  assert.ok(!broad.context.requirements.some(r => r.name === 'interfaceCount'));
  assert.ok(broad.decision.candidates.length);
  assert.ok(broad.decision.engineeringResults.every(r => r.documentedValue === 'IP54'));
});
