import { test } from 'node:test';
import { documentAddress, filterDocuments } from '../src/features/catalog/filter-documents.ts';

const base = new URL('https://fuzuki.cn/downloads?locale=en&releaseId=current');
const navigate = (current, query) => documentAddress(current, new URL(query, base));
function check(ok, message) {
  if (!ok) throw new Error(message);
}

test('drawing and catalogue previews keep both sets of filters and return to the right section', () => {
  const filtered = navigate(base, '?model=MSDD90401S&format=PDF&language=Deutsch#cad-documents');
  for (const [key, id, hash] of [
    ['drawing', 'msdd90401s-cat5e-drawing', '#cad-documents'],
    ['preview', 'de', '#catalogs'],
  ]) {
    const preview = navigate(filtered, '?' + key + '=' + id + hash);
    check(preview.searchParams.get(key) === id, 'Preview target');
    const back = navigate(preview, '?' + key + '=' + hash);
    check(back.search === filtered.search && back.hash === hash, 'Lost filters on return');
    check(!back.searchParams.has(key), 'Stale preview');
  }
  check(base.searchParams.size === 2, 'Navigation mutated the input');
});

test('clearing one form preserves the other and removes stale CAD parameters', () => {
  const current = new URL('?locale=en&q=old&format=PDF&language=Deutsch&drawing=old&limit=24', base);
  const files = navigate(current, '?model=&format=all#cad-documents');
  check(files.search === '?locale=en&language=Deutsch', 'Stale CAD state');
  const languages = navigate(current, '?language=#catalogs');
  check(
    !languages.searchParams.has('language') && languages.searchParams.get('q') === 'old' &&
      languages.searchParams.get('format') === 'PDF' && languages.searchParams.get('drawing') === 'old',
    'Clearing language reset the open drawing',
  );
  const fresh = navigate(current, '?model=A%2BB%20%26%20C&format=3D#cad-documents');
  check(fresh.searchParams.get('model') === 'A+B & C' && !fresh.searchParams.has('q') &&
    fresh.searchParams.get('format') === '3D' && !fresh.searchParams.has('drawing'), 'Wrong new model');
});

test('only the three public filters are carried into the static preview links', t => {
  globalThis.document = { documentElement: { lang: 'en' } };
  t.after(() => { delete globalThis.document; });
  const links = [
    '/downloads?locale=en&drawing=hd0043-drawing&format=all&model=#cad-documents',
    '/downloads?locale=en&preview=de#catalogs',
    '/downloads?locale=en&preview=#catalogs',
  ].map(href => ({ href, getAttribute() { return this.href; } }));
  const root = { querySelectorAll: () => links, querySelector: () => null };
  const current = new URL('?q=HD0043&format=PDF&language=Deutsch&other=private', base);
  filterDocuments(root, current);
  for (const link of links) {
    const params = new URL(link.href, base).searchParams;
    check(params.get('model') === 'HD0043' && params.get('format') === 'PDF' &&
      params.get('language') === 'Deutsch', 'Missing preview context');
    check(!params.has('other') && !params.has('q'), 'Unrelated parameters carried over');
  }
  filterDocuments(root, base);
  check(links[0].href === '/downloads?locale=en&drawing=hd0043-drawing#cad-documents' &&
    links[2].href === '/downloads?locale=en&preview=#catalogs', 'Reset links');
});

test('reapplying both filters updates counts even when the other form was just cleared', t => {
  globalThis.document = { documentElement: { lang: 'en' } };
  t.after(() => { delete globalThis.document; });
  const files = [{ terms: 'MSDD90401S', format: 'PDF' }, { terms: 'HD0043', format: 'PDF' }];
  const languages = [{ language: 'Deutsch' }, { language: 'Italiano' }];
  function section(records) {
    const items = records.map(dataset => ({ dataset }));
    const count = {};
    return {
      items, count,
      querySelector: name => name === 'p[aria-live]' ? count : null,
      querySelectorAll: () => items,
    };
  }
  const cad = section(files);
  const books = section(languages);
  const root = {
    querySelectorAll: () => [],
    querySelector: name => name === '[data-cad-section]' ? cad : books,
  };
  for (const query of ['?model=HD0043&language=Deutsch', '?model=HD0043', '?language=Italiano', '?']) {
    filterDocuments(root, new URL(query, base));
    for (const { items, count } of [cad, books]) {
      const visible = items.filter(item => !item.hidden).length;
      check(count.textContent.startsWith(visible + ' of 2 '), 'Stale count after ' + query);
    }
  }
});
