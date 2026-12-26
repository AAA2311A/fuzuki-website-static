import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { test } from 'node:test';
import { reviewCatalog } from '../src/lib/product-review.ts';

const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { comparisonRows, comparisonLinks, comparisonSummary, filterComparison } =
  await import('../src/features/catalog/comparison.ts');
hooks.deregister();

const data = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
const fields = ['brand', 'interfaces', 'connection', 'orientation', 'cable', 'cutout',
  'maxPanelThicknessMm', 'mounting', 'material', 'ipRating'];
const origin = 'https://example.invalid';
function check(ok, message) {
  if (!ok) throw new Error(message);
}

for (const locale of ['zh-CN', 'en']) {
  const en = locale === 'en';
  const catalog = reviewCatalog({
    locale, releaseId: data.releaseId,
    rows: data.products.map(p => ({ specs: p.specs, product: p.locales[locale] })),
  });
  const products = catalog.rows.map(row => row.product);
  const byCode = code => products.find(p => p.displayName.startsWith(code + ' '));
  const a = byCode('MSDD90331-3.0-0.3m'), b = byCode('MSDD90331-3.0-0.5m'), c = byCode('M0111');
  const three = byCode('MSDD90325-USB3.0-3m'), five = byCode('MSDD90325-USB3.0-5m');
  const summary = group => comparisonSummary(group, comparisonRows(group, locale), locale, data.releaseId, origin);
  const different = en ? 'Different' : '有差异';
  const unconfirmed = en ? 'Unconfirmed' : '有待确认项';

  test(`${locale} — every pair of ${products.length} public products agrees with the named facts`, () => {
    const labels = { same: '', different, unconfirmed };
    for (const [i, left] of products.entries()) {
      for (const right of products.slice(i + 1)) {
        const rows = comparisonRows([left, right], locale);
        if (rows.map(r => r.field).join() !== fields.join()) throw new Error('Unexpected comparison fields');
        const elements = rows.map(row => ({ dataset: { comparisonState: row.state } }));
        const visible = filterComparison(elements, true);
        let expectedVisible = 0;
        for (const [position, row] of rows.entries()) {
          const first = left.specifications[row.field], second = right.specifications[row.field];
          const verified = first?.verification === 'reviewed' && second?.verification === 'reviewed'
            && first.value !== null && second.value !== null;
          const expected = !verified ? 'unconfirmed'
            : JSON.stringify(first.value) === JSON.stringify(second.value) ? 'same' : 'different';
          if (expected !== 'same') expectedVisible++;
          if (row.state !== expected || row.badge !== labels[expected] ||
              row.facts[0] !== first || row.facts[1] !== second || elements[position].hidden !== (expected === 'same')) {
            throw new Error(`${left.legacyPid} / ${right.legacyPid} · ${row.field} expected ${expected}`);
          }
        }
        check(visible === expectedVisible, 'Wrong visible count');
        check(filterComparison(elements, false) === fields.length && elements.every(el => !el.hidden), 'Restore rows');
      }
    }
  });

  test(`${locale} — reviewed differences and uncertain values keep distinct labels and summaries`, () => {
    const rows = comparisonRows([a, b], locale);
    const state = field => rows.find(row => row.field === field).state;
    check(state('maxPanelThicknessMm') === 'same' && state('ipRating') === 'unconfirmed', '4.5 mm / IP54');
    check(state('cable') === 'unconfirmed', 'Unreviewed lengths');
    const text = summary([a, b]);
    check(text.includes('[1] ' + a.displayName) && text.includes('[2] ' + b.displayName), 'Full suffixes');
    check(!text.includes('4.5 mm') && text.includes('[1] IP54 / [2] IP54'), 'Only relevant fields');
    check(text.includes(en ? 'Check with engineering' : '请联系技术确认'), 'Conflicting cutouts');
    for (const phrase of [en ? 'FUZUKI product comparison' : '富崎 FUZUKI · 产品对比',
      en ? 'Confirm actual cutout' : '实际开孔、板厚', unconfirmed]) {
      check(text.split(phrase).length === 2, 'Expected once: ' + phrase);
    }
    for (const pair of [[three, five], [five, three]]) {
      const cable = group => comparisonRows(group, locale).find(row => row.field === 'cable');
      check(cable(pair).badge === different, 'Reviewed lengths');
      const result = summary(pair);
      check(result.includes(different) && result.indexOf(different) < result.indexOf(unconfirmed), 'Group order');
      check(result.indexOf(unconfirmed) < result.indexOf('/products-item?'), 'Show key facts before detail links');
      check(cable([...pair, c]).badge === unconfirmed, 'Third product has no cable length');
    }
  });

  test(`${locale} — comparison navigation keeps public IDs in column order and M0111 uses canonical URL`, () => {
    const links = group => comparisonLinks(group, locale, data.releaseId);
    const checkTarget = (path, group) => {
      const url = new URL(path, origin);
      check(url.origin === origin && url.pathname === '/compare' && !url.hash, 'Same-site comparison URL');
      check([...url.searchParams.keys()].sort().join() === 'ids,locale,releaseId', 'Unexpected params');
      check(url.searchParams.get('locale') === locale && url.searchParams.get('releaseId') === data.releaseId,
        'Page locale and release');
      check(url.searchParams.get('ids') === group.map(p => p.legacyPid).join(','), 'Wrong remaining products');
    };
    const group = [a, b, c];
    checkTarget(links(group).share, group);
    for (const [index, link] of links(group).remove.entries()) {
      checkTarget(link, group.filter((_, i) => i !== index));
    }
    checkTarget(links([a, c]).remove[0], [c]);
    checkTarget(links([c]).remove[0], []);
    const single = summary([c]);
    const canonical = origin + '/products-item?pid=' + c.legacyPid + (en ? '&locale=en' : '');
    check(single.split('\n').includes(canonical), 'M0111 single product link');
    check(summary(group).split('\n').includes('[3] ' + canonical), 'M0111 third product link');
    for (const row of comparisonRows([c], locale)) check(single.includes(row.label), row.field);
  });
}
