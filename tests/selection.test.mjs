import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { after, test } from 'node:test';

// Node's native TS loader requires extensions for the app's relative imports.
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { selectLocal } = await import('../src/lib/rules.ts');
const { reviewCatalog } = await import('../src/lib/product-review.ts');
const { approvedOptionCode, productFaq } = await import('../src/features/catalog/product-faq.ts');
const { productQuestion } = await import('../src/features/selection/product-question.ts');
const { eligibleCandidates, enquiryNote, canOfferPurchase, guidanceOptions, listURL } = await import('../src/features/selection/selection-handoff.ts');
const { sharedModels, inquiryLine } = await import('../src/features/catalog/inquiry-line.ts');
const { saveSelectionNote, takeSelectionNote } = await import('../src/features/catalog/journey-state.ts');
after(() => hooks.deregister());

// CI runs tests before building the search indexes. Use only published rows.
const db = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
function catalog(locale) {
  return reviewCatalog({ locale, releaseId: db.releaseId, rows: db.products.filter(p => p.isPublic)
    .map(p => ({ specs: p.specs, product: p.locales[locale] })) });
}
const cn = catalog('zh-CN');
const en = catalog('en');

test('every public enquiry line is non-empty, distinguishable and fits the purchase API', () => {
  for (const c of [cn,en]) {
    const shared = sharedModels(c.rows);
    const wire = new Set();
    for (const {product} of c.rows) {
      const {name,check} = inquiryLine(product,shared,c===en);
      assert.ok(name.trim() && name.length <= 100 && !/[\p{Cc}<>]|^[=+@]/u.test(name),name);
      assert.ok(!wire.has(name),name);
      wire.add(name);
      if (!product.model.trim()) assert.ok(check && name.includes(product.legacyPid));
      if (check) assert.match(name,/^\[(?:待核|CHECK)#[a-f0-9]{32}\] .+/u);
      if (product.model === 'MSDD90331' && /^MSDD90331-3\.0-[12]m /i.test(product.displayName)) {
        assert.equal(name,product.displayName.split(' ')[0].toUpperCase());
        assert.equal(check,false);
      }
    }
    const side=c.rows.find(x=>/MSDD08-CAT6A-90/i.test(x.product.displayName)).product;
    assert.ok(inquiryLine(side,shared,c===en).check);
  }
});

test('selection handoff keeps structured conditions for one tab and exact list only', async () => {
  const storage = new Map();
  const tab = {getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  const result = await selectLocal(cn,{message:'板厚 6mm',history:[
    {role:'user',content:'MSDD90401S-CAT5E 数量20件 demo@example.invalid'},
    {role:'user',content:'开孔 30mm'},
  ]});
  const [item]=eligibleCandidates(result);
  const qty=result.context.requirements.find(r=>r.name==='quantity')?.value;
  assert.equal(qty,'20');
  const url=listURL([{pid:'existing',quantity:17}],item,'zh-CN','demo',qty);
  assert.equal(new URL(url,'https://example.invalid').searchParams.get('quantities'),'17,20');
  const note=enquiryNote(result,item,false,true);
  assert.match(note,/开孔 30 mm/);
  assert.match(note,/板厚 6 mm/);
  assert.doesNotMatch(note+url,/example|数量20/);
  saveSelectionNote(tab,url,note);
  assert.equal(takeSelectionNote(tab,url+'x'),'');
  saveSelectionNote(tab,url,note);
  assert.equal(takeSelectionNote(tab,url),note);
  assert.equal(takeSelectionNote(tab,url),'');
  const unknown=await selectLocal(cn,{message:'MSDD90600 净重多少？',history:[]});
  assert.match(enquiryNote(unknown,eligibleCandidates(unknown)[0],false,true),/待核对 · 净重/);
  const wrong=await selectLocal(cn,{message:'MSDD08-CAT6，要求公对母',history:[]});
  assert.equal(eligibleCandidates(wrong).length,0);
  assert.match(enquiryNote(wrong,undefined,false),/请重新选型 · MSDD08-CAT6/);
});

test('order quantity ignores cable length, panel size, ports, and ambiguous quantities', async () => {
  for (const [message,expected] of [
    ['MSDD08-CAT6，10件','10'],['MSDD08-CAT6 22 pcs','22'],
    ['MSDD90331-3.0-1m'],['MSDD08-CAT6 1个网口'],['MSDD08-CAT6 10件 20件'],
    ['MSDD90401S-CAT5E 板厚6mm'],['MSDD08-CAT6 100001件'],
  ]) {
    const r=await selectLocal(cn,{message,history:[]});
    assert.equal(r.context.requirements.find(x=>x.name==='quantity')?.value,expected,message);
  }
});
const ask = (message, c = cn, previous) => selectLocal(c, {
  message, releaseId: c.releaseId, history: previous ? [{ role: 'user', content: previous }] : [],
});
const candidates = async (q, c) => (await ask(q, c)).decision.candidates;

function followUp(c, message, ...questions) {
  const history = questions.flatMap(content => [
    { role: 'user', content },
    { role: 'assistant', content: 'MSDD08-CAT6A 板厚99mm' },
  ]);
  return selectLocal(c, { message, releaseId: c.releaseId, history });
}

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

test('30 mm Ethernet and the shortened series identify only the two 90401S feedthroughs', async () => {
  const cat5e = 'MSDD90401S-CAT5E', cat6a = 'MSDD90401S-CAT6A';
  for (const message of ['30mm网口', '30毫米网口', '30mm RJ45', '30mmRJ45', '30mm RJ-45', '90401S',
    '90401S 30mm网口', '30mm网口90401S', 'MSDD90401S', '30 mm Ethernet']) {
    const response = await ask(message, message.includes('Ethernet') ? en : cn);
    const list = response.decision.candidates;
    assert.deepEqual(list.map(c => c.product.model), [cat5e, cat6a], message);
    assert.match(response.answer, /MSDD90401S-CAT5E.*6 mm.*MSDD90401S-CAT6A.*5 mm/);
    assert.ok(list.every(c => !canOfferPurchase(response, c.product.productId)));
  }
  for (const [message, model] of [
    ['90401S-CAT5E', cat5e], ['30毫米超五类网口', cat5e], ['30mm网口 CAT5E', cat5e],
    ['30mm网口 板厚6mm', cat5e], ['30mm网口 6毫米板', cat5e], ['30mm网口 板厚不超过6mm', cat5e],
    ['30mm网口 超5类', cat5e], ['30mm RJ-45 CAT 6A', cat6a],
    ['30mm网口 超六类', cat6a], ['90401S 30mm网口 CAT6A', cat6a],
  ]) assert.deepEqual((await candidates(message)).map(c => c.product.model), [model], message);
  for (const message of ['30mm网口 CAT6', '90401S-CAT6', '30mm六类网口', '90401S-ZZ',
    '30mm网口 7毫米板', '30mm网口 6毫米板 CAT6A', '90401S USB', '30mm网口 2米尾线'])
    assert.deepEqual(await candidates(message), [], message);
  const follow = await followUp(cn, '6毫米板能装吗', '30mm网口');
  assert.deepEqual(follow.decision.candidates.map(c => c.product.model), [cat5e]);
  assert.deepEqual(follow.decision.engineeringResults.map(r => [r.ruleId, r.requestedValue]),
    [['cutout', '30'], ['panelThickness', '6']]);
});

test('guided Ethernet conversation narrows by grade and answers a bare thickness in context', async () => {
  const history = [];
  async function send(message) {
    const response = await selectLocal(cn, { message, history });
    history.push({ role: 'user', content: message },
      { role: 'assistant', content: response.decision.followupQuestions[0] ?? '' });
    return response;
  }
  const both = await send('30mm网口');
  assert.equal(both.decision.followupQuestions.length, 1);
  assert.deepEqual(guidanceOptions(both, false), ['CAT5E', 'CAT6A']);
  const six = await send('CAT6A');
  assert.deepEqual(six.decision.candidates.map(c => c.product.model), ['MSDD90401S-CAT6A']);
  const blocked = await send('6mm');
  assert.match(blocked.summary, /CAT6A.*6 mm.*超过.*5 mm/);
  assert.deepEqual(blocked.decision.candidates, []);
  assert.match(enquiryNote(blocked, undefined, false), /开孔 30 mm.*板厚 6 mm.*CAT6A/);
  assert.match((await ask('MSDD90401S-CAT5E 6毫米板能装吗')).summary, /6 mm 符合板厚要求/);
  assert.match((await ask('MSDD90401S-CAT6A 6毫米板能装吗')).summary, /超过.*5 mm/);
  assert.deepEqual((await followUp(cn, 'CAT6', '30mm网口')).decision.candidates, []);
});

test('a side exit must match the complete code, not the standard socket or the wrong grade', async () => {
  for (const [c, text] of [[cn, '90°侧出线'], [cn, '需要弯头'], [en, 'right angle'], [en, '90 degree side exit']]) {
    for (const r of [await ask('MSDD08-CAT6A ' + text, c), await followUp(c, text, 'MSDD08-CAT6A 20个')]) {
      assert.equal(r.decision.candidates.length, 1);
      const [item] = eligibleCandidates(r);
      assert.match(item.product.displayName, /^MSDD08-CAT6A-90/);
      assert.match(r.summary, /MSDD08-CAT6A-90/);
      assert.match(enquiryNote(r, item, c === en, true), /90°/);
      assert.ok(!canOfferPurchase(r, item.product.productId));
    }
  }
  const accessories = await followUp(cn, '送网线吗', 'MSDD08-CAT6A', '要90度侧出线');
  assert.doesNotMatch(accessories.summary, /安装螺丝|不含网线/);
  for (const text of ['MSDD08-CAT6 90°侧出线', 'MSDD08-CAT6A 不要弯头', 'MSDD08-CAT6A 90度或180度']) {
    const r = await ask(text);
    assert.ok(!r.decision.candidates.some(c => c.product.displayName.includes('CAT6A-90') || canOfferPurchase(r, c.product.productId)));
  }
  for (const text of ['90°C', '-90度', '90度高温']) {
    const r = await ask('MSDD08-CAT6A ' + text);
    assert.match(r.summary, /温度/);
    assert.ok(!r.context.requirements.some(q => q.name === 'orientation'));
  }
});

test('protection questions show the published rating without promising suitability', async () => {
  const r = await followUp(cn, '户外能防水吗', 'MSDD08-CAT6');
  assert.match(r.summary, /IP54/);
  assert.match(r.decision.followupQuestions[0], /使用环境/);
  assert.match(enquiryNote(r, eligibleCandidates(r)[0], false, true), /防护条件/);
  assert.ok(!canOfferPurchase(r, r.decision.candidates[0].product.productId));
  assert.match((await ask('MSDD08-CAT6 IP67')).summary, /IP54.*IP67/);
});

test('cable lengths are distinct from openings, counts and plate thickness', async () => {
  for (const message of ['USB3.0 2m', '2米 USB3.0 工业面板转接头', 'USB3.0 线长2000mm']) {
    const response = await ask(message);
    const list = response.decision.candidates;
    assert.ok(list.length, message);
    assert.ok(list.every(c => cn.rows.find(r => r.product.productId === c.product.productId)
      .product.specifications.cable?.value === '2 m'));
    assert.ok(!response.context.requirements.some(r => ['cutout','panelThickness','quantity','interfaceCount'].includes(r.name)));
    assert.match(enquiryNote(response, eligibleCandidates(response)[0], false, true), /2000\s*mm/);
  }
  const specified = await ask('MSDD90401S-CAT5E 6毫米板可以装吗');
  assert.deepEqual(specified.decision.engineeringResults.map(r => [r.ruleId, r.comparison]), [['panelThickness','satisfied']]);
  const wrongLength = await ask('MSDD90401S-CAT5E 要带2米尾线');
  assert.ok(!canOfferPurchase(wrongLength, wrongLength.decision.candidates[0].product.productId));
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

test('only the three reviewed MSDD08 order codes answer the accessory question', async () => {
  for (const model of ['MSDD08-CAT5E', 'MSDD08-CAT6', 'MSDD08-CAT6A']) {
    const result = await ask(model + ' 随货配件有哪些，送螺丝和网线吗？');
    assert.match(result.summary, /前后都是 RJ45 母座.*安装螺丝.*不含网线/);
    assert.equal(result.decision.candidates[0].match, 'exact');
    const english = await followUp(en, 'Does it come with an Ethernet cable?', model);
    assert.match(english.summary, /female RJ45 socket on each side.*screws are included.*cables are not included/i);
    assert.deepEqual(english.decision.unmetRequirements, []);
    assert.deepEqual((await ask(model + ' 自带线吗？')).decision.unmetRequirements, []);
  }
  for (const model of ['MSDD08', 'MSDD08-CAT6-P', 'MSDD08-CAT5E-ZCW', 'MSDD08-CAT6A-90',
    'KMSDD08-CAT6', 'MSDD08-CAT6 MSDD08-CAT6-P', 'MSDD08-HDMI']) {
    const result = await ask(model + ' 送网线吗？');
    assert.doesNotMatch(result.summary, /安装螺丝|不含网线|RJ45 母座/, model);
    assert.ok(result.decision.candidates.every(x => !canOfferPurchase(result, x.product.productId)), model);
    assert.match(result.summary, /核对/);
  }
  const original = cn.rows.find(r => r.product.model === 'MSDD08-CAT6').product;
  assert.equal(productFaq({ ...original, brandKey: 'other' }), undefined);
  assert.equal(productFaq({ ...original, displayName: 'MSDD08-CAT6-P 塑料网口' }), undefined);
});

test('an incompatible plug or cable requirement blocks both recommendation and purchase', async () => {
  for (const [c, question] of [
    [cn, '要求公对母'], [cn, '母转公'], [cn, '必须自带线'], [cn, '需要带一米网线'],
    [en, 'Male-to-female'], [en, 'I need a female to male lead'], [en, 'With an attached cable'],
    [en, 'The cable must be included'],
  ]) {
    const result = await followUp(c, question, 'MSDD08-CAT6', 'IP54');
    const [item] = result.decision.candidates;
    assert.equal(item.match, 'unmet', question);
    assert.deepEqual(eligibleCandidates(result), []);
    assert.equal(canOfferPurchase(result, item.product.productId), false);
    assert.ok(result.decision.engineeringResults.some(check =>
      ['connection', 'cable'].includes(check.ruleId) && check.comparison === 'unmet' && check.unit === null));
    assert.match(result.summary, /RJ45/);
  }
  const compatible = await ask('MSDD08-CAT6 需要母对母，不要公对母，不需要带线');
  assert.deepEqual(compatible.decision.unmetRequirements, []);
  assert.ok(compatible.context.requirements.some(r => r.name === 'connection' && r.value === '母对母'));
  const broad = await ask('CAT6 网口 需要自带尾线');
  assert.ok(!broad.decision.candidates.some(c => c.product.model === 'MSDD08-CAT6'));
});

test('unverified net weight and temperature require technical confirmation without reporting a value', async () => {
  for (const model of ['MSDD90600', 'MSDD228M-CAT5E', 'MSDD228M-CAT6', 'MSDD90401S-CAT6']) {
    for (const [c, question] of [[cn, '净重是多少克？'], [en, 'What is the net weight?']]) {
      const result = await followUp(c, question, model);
      assert.match(result.summary, c === en ? /Net weight.*technical support/ : /净重.*技术支持/);
      assert.doesNotMatch(result.summary, /\d\s*(?:克|g\b)/);
      assert.equal(result.decision.candidates.length, model === 'MSDD90401S-CAT6' ? 0 : 1);
      for (const item of result.decision.candidates) {
        assert.equal(item.product.model, model);
        assert.equal(item.match, 'candidate');
        assert.equal(canOfferPurchase(result, item.product.productId), false);
        const check = result.decision.engineeringResults.find(r => r.ruleId === 'netWeight');
        assert.equal(check.comparison, 'unknown');
        assert.equal(check.documentedValue, null);
      }
    }
  }
  for (const [c, question] of [[cn, '工作温度'], [cn, '零下40度能用吗'], [cn, '−40℃'], [en, '-40°C'],
    [en, 'Operating temperature'], [en, '–40 to 80 °C']]) {
    const result = await ask('MSDD90401M-CAT6A ' + question, c);
    const [item] = result.decision.candidates;
    assert.equal(item.match, 'candidate', question);
    assert.equal(canOfferPurchase(result, item.product.productId), false);
    assert.match(result.summary, c === en ? /temperature.*technical support/ : /温度.*技术支持/);
    assert.doesNotMatch(result.summary, /40/);
    const check = result.decision.engineeringResults.find(r => r.ruleId === 'temperature');
    assert.equal(check.comparison, 'unknown');
    assert.equal(check.documentedValue, null);
    assert.equal(check.requestedValue, null);
  }
});

test('consecutive follow-ups retain the model and active dimensions but respect resets and new searches', async () => {
  const model = 'MSDD90401S-CAT5E';
  const result = await followUp(cn, '板厚6mm装得下吗？', model, '开孔30mm');
  assert.deepEqual(result.context.requestedModels, [model]);
  assert.deepEqual(result.decision.engineeringResults.map(r => [r.ruleId, r.documentedValue, r.comparison]),
    [['cutout', '30', 'satisfied'], ['panelThickness', '6', 'satisfied']]);
  const unknown = await followUp(en, 'Maximum panel thickness?', 'MSDD08-CAT6', 'What is the cutout?');
  assert.deepEqual(unknown.context.requestedModels, ['MSDD08-CAT6']);
  assert.equal(unknown.decision.engineeringResults.find(r => r.ruleId === 'panelThickness').comparison, 'unknown');
  const mismatch = await followUp(en, 'Panel thickness 6 mm', model, 'Cutout 22 mm');
  assert.equal(mismatch.decision.candidates[0].match, 'unmet');
  const changed = await followUp(cn, '板厚6mm', model, '开孔20mm', '换成 MSDD90401S-CAT6A');
  assert.deepEqual(changed.context.requestedModels, ['MSDD90401S-CAT6A']);
  assert.deepEqual(changed.decision.engineeringResults.map(r => r.documentedValue), ['5']);
  assert.equal(changed.decision.candidates[0].match, 'unmet');
  for (const reset of ['本次完整需求更正为：开孔30mm', 'My complete revised requirements are: Cutout 30 mm',
    '换款', 'USB', 'CAT6', '需要金属', 'MSDD08-INVALID', '另一个问题']) {
    const latest = await followUp(cn, '板厚6mm', model, '开孔20mm', reset);
    assert.deepEqual(latest.context.requestedModels, [], reset);
    assert.ok(!latest.context.requirements.some(r => r.value === '20'));
    assert.ok(latest.decision.candidates.every(c => !canOfferPurchase(latest, c.product.productId)));
  }
});

test('legacy options require an approved PID, stored family and complete leading order code', () => {
  for (const c of [cn, en]) {
    for (const code of ['MSDD90331-3.0-0.5M', 'MSDD90331-3.0-1M', 'MSDD90331-3.0-1.5M',
      'MSDD90331-3.0-2M', 'MSDD227-USB3.0AA', 'CES-BES16']) {
      const { model, displayName, legacyPid } = c.rows.find(r => r.product.displayName.toUpperCase().startsWith(code)).product;
      const item = { model, displayName, legacyPid };
      assert.equal(approvedOptionCode(item), code);
      assert.equal(approvedOptionCode({ ...item, model: code }), undefined);
      assert.equal(approvedOptionCode({ ...item, legacyPid: 'unlisted' }), undefined);
      assert.equal(approvedOptionCode({ ...item, displayName: code + '-OTHER' }), undefined);
      assert.equal(approvedOptionCode({ ...item, brandKey: 'other' }), undefined);
    }
  }
  assert.equal(approvedOptionCode(cn.rows.find(r => r.product.model === 'MSDD08-CAT6').product), undefined);
});

test('product entry keeps the current variant without interpreting the title as user requirements', async () => {
  for (const c of [cn, en]) {
    for (const code of ['MSDD08-CAT6', 'MSDD90331-3.0-1.5M', 'CES-BES16', 'MSDD08-CAT6A-90']) {
      const { product } = c.rows.find(r => r.product.displayName.toUpperCase().startsWith(code));
      const question = productQuestion(product, c === en);
      assert.ok(question.toUpperCase().includes(code), question);
      const result = await ask(question, c);
      assert.deepEqual(result.context.requirements, [], question);
      assert.deepEqual(result.decision.candidates.map(item => item.product.productId), [product.productId], question);
    }
    assert.ok(productQuestion({ model: '', displayName: 'Panel adapter' }, c === en).includes('Panel adapter'));
  }
});

test('customer scenarios distinguish physical dimensions, options and installation risks', async()=>{
  const questions=[
    ['接口不好插', /安装干涉/],['要一个柜门USB',/用途/],['尺寸准吗',/外形/],
    ['原来22孔按钮，能直接换网口吗？',/先量实际孔径/],['22mm和22.5mm开孔能通用吗？',/不能直接/],
    ['电柜门板厚6mm，哪种网口能装？',/MSDD90401S-CAT5E/],
    ['30mm网口，板厚6mm，12只',/MSDD90401S-CAT5E/],
    ['MSDD90401S-CAT6A，板厚6mm能装吗？',/超过允许板厚/],
    ['MSDD228-CAT6，板厚刚好7mm能装吗？',/边界/],
    ['MSDD228-CAT6止转孔两平边间距是多少？',/供货版次/],
    ['MSDD227-USB3.0AA能夹多厚的板？',/后端外形/],
    ['MSDD227-USB3.0AA，板厚10mm能装吗？',/后端外形/],
    ['柜门背后空间很小，怎么选择网口？',/净距/],
    ['网线已经压好水晶头，两边能直接插吗？',/双母口/],
    ['MSDD08-CAT5E送网线吗？',/不含网线/],
    ['不打开电柜怎么连接PLC调试？',/M0111/],
    ['网口插上线以后还能防水吗？',/插线状态/],['MSDD90600-1插着线防水吗？',/插线状态/],
    ['两根电缆穿一个孔，怎么实现密封？',/外径/],
    ['1网口 1DB9',/M0101、K-01010-5030000/],
    ['MSDD08开孔多大？',/18\.3.*22\.9.*29/],
    ['MSDD228-CAT6和MSDD228-CAT5E开孔通用吗？',/不能直接套用/],
    ['P11100的一米USB线尾是公头还是母头？',/F\/F.*F\/M/],
    ['USB延长3米和5米，传输速度有区别吗？',/无法保证/],
    ['M0111开孔尺寸是多少？',/开孔/],['柜门网口已插到底但电脑不识别',/设备端/],
    ['MSDD08-CAT6A外壳是什么材质？',/防护盖/],
    ['柜内需要两个RJ45和一个USB，买10套',/筛选/],
  ];
  for(const [message,pattern] of questions){
    const r=await selectLocal(cn,{message,history:[]});
    assert.match(r.summary,pattern,message);
    if(r.decision.ruleId.startsWith('guide:')){
      assert.deepEqual(r.decision.candidates,[]);
      assert.equal(r.decision.followupQuestions.length,1);
      assert.match(enquiryNote(r,undefined,false),/^【选型待核】/);
    }
  }
});

test('quick replies stay with the immediately preceding question; no raw chat in handoff',async()=>{
  for(const [first,next,expected] of [
    ['要一个柜门USB','导出数据',/导出数据/],['不打开电柜怎么连接PLC调试？','DB9 串口',/针脚/],
    ['电脑不识别','直连正常',/逐根/],['电脑不识别','直连也不识别',/设备接口/],
    ['1网口 1DB9','母头',/1网口 1DB9.*母头/],
  ]){
    const a=await selectLocal(cn,{message:first,history:[]});
    const prompt=a.decision.followupQuestions[0];
    assert.ok(guidanceOptions(a,false).includes(next));
    const b=await selectLocal(cn,{message:next,history:[
      {role:'user',content:first},{role:'assistant',content:prompt}]});
    assert.match(b.summary,expected);
    const note=enquiryNote(b,undefined,false);
    assert.ok(!note.includes(prompt));
    if (next==='母头') assert.match(note,/DB9 母头/);
  }
});

test('natural panel examples work without passing arbitrary text or excluded ports to the configurator', async()=>{
  for (const message of ['1 个网口和 1 个 DB9 怎么配？','需要1路网口和1个DB9串口','一个网口一个DB9']) {
    const response=await selectLocal(cn,{message,history:[]});
    assert.match(response.summary,/M0101/);
    assert.match(enquiryNote(response,undefined,false),/1网口 1DB9/);
  }
  for (const message of ['网口不要DB9','1网口 1DB9 备注ZZZ','1网口 1DB9 1HDMI']) {
    assert.notEqual((await selectLocal(cn,{message,history:[]})).decision.ruleId,'guide:panel');
  }
  assert.match((await selectLocal(cn,{message:'MSDD228-CAT6，板厚7.5mm',history:[]})).summary,/超过 7 mm/);
});
