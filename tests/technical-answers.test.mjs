import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { answers, groups, models } from '../src/features/portals/technical-answers.ts';
import { matchQuestion, normalizeQuestion } from '../src/features/portals/technical-search.ts';
import { canonicalProductPath } from '../src/features/catalog/product-navigation.ts';
import { productFaq } from '../src/features/catalog/product-faq.ts';

const catalog = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
const question = key => answers.find(a => a.id === key);

test('customer wording matches the relevant answer without rounding measurements', () => {
  const examples = [
    ['柜门原来装按钮的22孔，能直接换网口吗？', 'button-hole'],
    ['22mm和22.5mm开孔能通用吗？', 'round-retrofit'],
    ['电柜门板厚6mm，哪种网口能装？', 'panel-6mm'],
    ['旧接头标有 M30x1.5，换网口还需要量孔吗？', 'thread-or-cutout'],
    ['只要一个 RJ45 网口和一个 DB9 串口，选哪种面板？', 'rj45-db9'],
    ['柜门背后空间很小，怎么选择网口？', 'rear-clearance'],
    ['不打开电柜怎么连接PLC调试？', 'plc'],
    ['网线已经压好水晶头，两边能直接插吗？', 'two-plugs'],
    ['USB延长3米和5米，传输速度有区别吗？', 'usb-length'],
    ['网口插上线以后还能防水吗？', 'mated-protection'],
    ['金属网口和塑料网口有什么区别？', 'metal-plastic'],
    ['两根电缆穿一个孔，怎么实现密封？', 'two-cables'],
  ];
  for (const [query, key] of examples) {
    const result = answers.filter(item => matchQuestion(item.zh.map(normalizeQuestion).join('|'), query));
    assert.deepEqual(result.map(item => item.id), [key], query);
  }
  assert.equal(matchQuestion(normalizeQuestion('17 mm'), '7mm'), false);
  assert.equal(matchQuestion(normalizeQuestion('Ø22.5 mm'), '22 mm'), false);
  assert.equal(matchQuestion(normalizeQuestion('Ø22.5 mm'), '5mm'), false);
  assert.equal(matchQuestion(normalizeQuestion('Ø22.5 mm'), '22.5毫米'), true);
});

test('cutout guides stay on the documented suffix and separate threads from finished openings', () => {
  for (const locale of ['zh-CN', 'en']) {
    const lang = locale === 'en' ? 'en' : 'zh';
    const product = code => catalog.products.find(p => p.id === models[code]).locales[locale];
    const small = productFaq(product('MSDD228-CAT5E'));
    assert.equal(small.fitGuide, 'MSDD228');
    assert.match(small[lang].answer, /22\.5 mm.*17 mm.*M22/);
    assert.equal(productFaq(product('MSDD228-CAT6'))?.fitGuide, undefined);
    const large = productFaq(product('MSDD90401S-CAT5E'));
    assert.equal(large.fitGuide, 'MSDD90401S');
    assert.match(large[lang].answer, /Ø30 mm.*6 mm.*CAT5E.*CAT6A.*5 mm.*M30×1\.5/);
    assert.match(question('thread-or-cutout')[lang][2], /Ø30\.5 mm/);
    assert.equal(productFaq({...product('MSDD228-CAT5E'), displayName:'MSDD228-CAT6'}), undefined);
    assert.equal(productFaq({...product('MSDD228-CAT5E'), brandKey:'other'}), undefined);
  }
});

test('technical answers have stable anchors and distinct bilingual questions', () => {
  assert.equal(new Set(answers.map(a => a.id)).size, answers.length);
  assert.deepEqual(new Set(answers.map(a => a.group)), new Set(Object.keys(groups)));
  for (const key of ['zh', 'en']) {
    assert.equal(new Set(answers.map(a => a[key][0])).size, answers.length);
    for (const entry of answers) {
      assert.match(entry.id, /^[a-z][a-z0-9-]+$/);
      assert.equal(entry[key].length, 3);
      for (const part of entry[key]) {
        assert.ok(part.trim().length > 8);
        assert.doesNotMatch(part, /店小蜜|内部|[A-Z]:[\\/]|导入表|1[3-9]\d{9}/);
        if (key === 'en') assert.doesNotMatch(part, /[\u4e00-\u9fa5]/);
      }
    }
  }
});

test('every link identifies the stated public variant in both languages', () => {
  for (const model of new Set(answers.flatMap(a => a.products))) {
    const id = models[model];
    const source = catalog.products.find(p => p.id === id && p.isPublic);
    assert.ok(source, model);
    for (const locale of ['zh-CN', 'en']) {
      const article = source.locales[locale];
      assert.equal(article.legacyPid, id);
      const label = (article.model || article.displayName).toUpperCase();
      if (model === 'MSDD226-3m' || model === 'MSDD226-5m') {
        assert.equal(label, 'MSDD226');
        assert.equal(article.displayName.split(' ')[0], model);
      } else assert.ok(label === model || (model === 'MSDD08-CAT6A-90' && label.startsWith(model)), label);
      assert.equal(canonicalProductPath(id, locale), '/products-item?pid=' + id + (locale === 'en' ? '&locale=en' : ''));
    }
  }
});

test('mounting and protection claims stay within the verified model and assembly', () => {
  for (const key of ['en','zh']) {
    const cutout = question('rectangle')[key].join(' ');
    assert.match(cutout, /18\.3.*22\.9.*Ø4.*29 mm/);
    assert.equal(question('rectangle').drawing, true);
    assert.match(question('panel-6mm')[key][1], /MSDD90401S-CAT5E.*6 mm.*CAT6A.*5 mm/);
    assert.doesNotMatch(question('panel-limit')[key].join(' '), /9\s*mm/);
    assert.match(question('panel-7mm')[key][1], /7 mm/);
    for (const id of ['housing','mated-protection','two-cables','usb-length','usb-version','panel-limit']) {
      assert.deepEqual(question(id).products, id === 'usb-length' ? ['MSDD226-3m', 'MSDD226-5m'] : []);
      assert.doesNotMatch(question(id)[key].join(' '), /IP\d\d|\d\s*Gbps/i);
    }
  }
});
