import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { URLSearchParams } from 'node:url';
import { runInNewContext } from 'node:vm';
import { originalReference } from '../src/features/catalog/original-reference.ts';
import { catalogQuery, M0111_PID } from '../src/features/catalog/product-navigation.ts';
import { specialistSites } from '../src/features/catalog/legacy-home/specialist-sites.ts';

const check = (ok, message) => { if (!ok) throw Error(message); };
const read = path => readFileSync(path, 'utf8');
const { catalogue, match } = runInNewContext(
  read('public/crossref/catalogue.js') + '\n' + read('public/crossref/search.js') +
  '\n;({catalogue:window.catalogue, match})', { window: {} },
);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
  load(url, context, next) {
    const result = next(url, context);
    // Run the actual local-request browser path without invoking a Vite build.
    if (url.endsWith('/src/lib/local-request.ts')) {
      result.source = 'import.meta.env = { SSR: false };\n' + result.source;
    }
    return result;
  },
});
const { originalSource } = await import('../src/features/catalog/original-source.ts');
const { emptySearchTitleLink } = await import('../src/features/catalog/title-reference.ts');
const { getIndex } = await import('../src/lib/local-request.ts');
const base = specialistSites.find(site => site.id === 'crossref').href;
const origin = 'https://fuzuki.cn';

test('all published original numbers agree with the specialist matcher and keep only canonical fields', () => {
  check(Object.values(originalSource.codes).flat().length === catalogue.original.length, 'Original count');
  for (const { brand, code } of catalogue.original) {
    for (const q of [code, brand + ' ' + code, code.replaceAll('-', '')]) {
      const { row } = match(catalogue, q);
      check(row?.brand === brand && row.code === code, 'Specialist lookup ' + q);
      for (const en of [false, true]) {
        const item = originalReference(originalSource, q, 0, en);
        check(item.href === base + '?' + new URLSearchParams({ brand, model: code }), q);
        check(item.title.includes(code) && (!en || item.action.endsWith('(Chinese)')), 'Label ' + q);
      }
    }
  }
});

test('query aliases, brand names, punctuation and leading zeros survive the handoff', () => {
  for (const text of ['MURR 4000680004580001', 'Murrelektronik: 4000–68000–4580001',
    'HARTING 09 45 545 1560', '浩亭：０９４５５４５１５６０', 'Schneider Electric XB5PRJ45SP1']) {
    const { row } = match(catalogue, text);
    for (const name of ['q', 'search']) {
      const url = new URL('/products-list', origin);
      url.searchParams.set(name, text);
      const item = originalReference(originalSource, catalogQuery(url).q, 2, false);
      check(item.href === base + '?' + new URLSearchParams({ brand: row.brand, model: row.code }), text);
    }
  }
});

test('partial, mixed, ambiguous and private text never leave in the cross-reference link', () => {
  for (const q of ['0945545156', '穆尔 09455451560', '09455451560 58627', '联系我 09455451560',
    '09455451560&condition=frame', 'info@example.org', '电话 13900000000', 'M0111', 'MSDD90401S-CAT5E']) {
    check(originalReference(originalSource, q, 0, false).href === base, 'Plain link ' + q);
    check(!originalReference(originalSource, q, 1, false), 'Normal product results ' + q);
  }
  const duplicate = { href: base, codes: { 穆尔: ['58627'], 浩亭: ['58627'] } };
  check(originalReference(duplicate, '58627', 0, false).href === base, 'Ambiguous number');
  check(!originalReference(originalSource, '  ', 0, false), 'Filter-only search');
});

// Test the actual home input listener and index cache against the public catalogue.
const db = JSON.parse(read('data/public-catalog.json'));
for (const lang of ['en', 'zh-CN']) {
  test(lang + ' home search retries an interrupted load and reuses its own index across queries', async t => {
    const paths = [];
    const pending = Promise.withResolvers();
    t.mock.method(globalThis, 'fetch', async path => {
      paths.push(path);
      if (paths.length === 1) return pending.promise;
      const locale = path === '/indexes/en.json' ? 'en' : 'zh-CN';
      const rows = db.products.map(p => ({ specs: p.specs, product: p.locales[locale] }));
      return globalThis.Response.json({ rows, locale, orders: {}, releaseId: db.releaseId });
    });
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let results;
    const input = new globalThis.EventTarget();
    input.form = { after(node) { results = node; } };
    globalThis.document = {
      documentElement: { lang },
      querySelector: selector => selector === '#home-product-search' ? input : results,
      getElementById: id => ({ textContent: JSON.stringify(id === 'original-source' ? originalSource : {}) }),
      createElement: tag => ({
        tag, children: [], append(...items) { this.children.push(...items); },
        setAttribute() {}, addEventListener() {}, remove() { results = undefined; },
      }),
    };
    t.after(() => { delete globalThis.document; });
    await import('../src/features/catalog/home-search.ts?' + lang);
    const enter = (value, isComposing = false) => {
      input.value = value;
      input.dispatchEvent(Object.assign(new globalThis.Event('input'), { isComposing }));
      check(!results, 'Stale result while typing ' + value);
    };
    const search = async value => {
      enter(value);
      t.mock.timers.tick(180);
      await setImmediate();
      const list = results.children.find(item => item.tag === 'ul');
      const link = results.children.find(item => item.className === 'catalog-original');
      const byTitle = results.children.find(item => item.className?.includes('catalog-title-link'));
      check(list, 'Search failed for ' + value);
      return { products: list.children.map(item => item.children[0]), link, byTitle };
    };
    enter('09455451560');
    t.mock.timers.tick(180);
    enter('');
    pending.reject(new Error('Interrupted index load'));
    await setImmediate();
    check(!results, 'Cancelled search should stay closed');
    enter('wangkou', true);
    t.mock.timers.tick(300);
    check(!results && paths.length === 1, 'Search fired before IME confirmation');
    enter('网口', true);
    input.dispatchEvent(new globalThis.Event('compositionend'));
    t.mock.timers.tick(180);
    await setImmediate();
    check(results.children.some(item => item.tag === 'ul' && item.children.length), 'No committed IME results');
    let scrolledTo;
    input.focus = () => input.dispatchEvent(new globalThis.Event('focus'));
    input.scrollIntoView = options => { scrolledTo = options.block; };
    const key = (key, isComposing = false) => input.dispatchEvent(
      Object.assign(new globalThis.Event('keydown', { cancelable: true }), { key, isComposing }),
    );
    check(key('Escape', true) && !results.hidden, 'IME should handle its own Escape');
    check(key('Enter'), 'Enter should submit the search form');
    check(!key('Escape') && results.hidden && input.value === '网口', 'Collapse without clearing');
    check(scrolledTo === 'nearest', 'The search field should be in view after Escape');
    check(key('Escape'), 'Native Escape after collapse');
    input.focus();
    check(!results.hidden, 'Reopen suggestions on focus');
    const first = await search('MURR 4000680004580001');
    check(!first.products.length && first.link.href.endsWith('model=4000-68000-4580001'), 'Exact match');
    check(first.link.referrerPolicy === 'no-referrer', 'Original query in referrer');
    for (const value of ['4000-68000-9040012', '58627', '3858627']) {
      const { products, link } = await search(value);
      check(products.length && link.href.endsWith('model=' + value), 'Product and original: ' + value);
    }
    const normal = await search('M0111');
    check(!normal.link && !normal.byTitle && normal.products.some(p => p.href.includes(M0111_PID)), 'M0111 product');
    await t.test('a full name can point to a single record without establishing a match', async () => {
      const catalog = await getIndex(lang);
      const row = catalog.rows.find(r => r.product.legacyPid === '7948984f14a5e131279204f617747168');
      const q = row.product.displayName;
      const { products, byTitle } = await search(q);
      check(!products.length && !!byTitle, 'Expected only a title reference');
      const url = new URL(byTitle.href, origin);
      check(url.origin === origin && url.pathname === '/products-item' &&
        url.searchParams.get('pid') === row.product.legacyPid && url.searchParams.get('locale') === lang,
      'Wrong title reference');
      check(new URL(url.searchParams.get('from'), origin).searchParams.get('q') === q, 'Return to the same query');
      check(!emptySearchTitleLink({ ...catalog, rows: [...catalog.rows, row] }, { q }), 'Ambiguous title');
      check(!emptySearchTitleLink(catalog, { q: q + 'X' }), 'Partial title');
      for (const key of ['categoryId', 'cutout', 'interface', 'material', 'mounting']) {
        check(!emptySearchTitleLink(catalog, { q, [key]: 'selected' }), 'Ignored ' + key);
      }
    });
    check((await search('USB')).products.length === 8, 'Eight suggestions');
    enter('');
    const index = '/indexes/' + lang + '.json';
    check(paths.length === 2 && paths.every(path => path === index), 'Unexpected requests ' + paths);
  });
}
test.after(() => hooks.deregister());
