import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { URLSearchParams } from 'node:url';
import { catalogQuery } from '../src/features/catalog/product-navigation.ts';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(['./product-navigation', './presentation'].includes(specifier)
      ? specifier + '.ts' : specifier, context);
  },
});
const { catalogFilters, filterTerm } = await import('../src/features/catalog/catalog-filters.ts');
hooks.deregister();

const catalog = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
const base = new URL('https://fuzuki.cn/products-list');
function check(ok, context) {
  if (!ok) throw new Error(context);
}

for (const locale of ['zh-CN', 'en']) {
  test(locale + ' — removing any condition preserves all others and starts on page one', () => {
    const entries = Object.entries({
      q: 'MSDD90325', categoryId: 'wire', cutout: '22mm',
      interface: 'usb', material: 'plastic', mounting: 'panel',
    });
    for (let mask = 0; mask < 2 ** entries.length; mask++) {
      const selected = entries.filter((_, index) => mask & (1 << index));
      const params = new URLSearchParams({ locale, page: '3', ...Object.fromEntries(selected) });
      const query = catalogQuery(new URL('?' + params, base));
      const { chips, parameterCount, documents } = catalogFilters(query, catalog.releaseId);
      check(chips.length === selected.length, 'Unexpected conditions for ' + params);
      check(parameterCount === selected.filter(([name]) => name !== 'categoryId' && name !== 'q').length,
        'Wrong parameter count for ' + params);
      check(!!documents === !!query.q, 'Document link without a model query');
      for (const [index, chip] of chips.entries()) {
        const link = new URL(chip.href, base);
        const next = link.searchParams;
        const removed = selected[index][0];
        check(link.origin === base.origin && link.pathname === base.pathname, 'List route');
        check(next.get('locale') === locale && next.get('releaseId') === catalog.releaseId, 'Locale or release');
        check(next.get('page') === '1' && !next.has(removed), 'Failed to remove ' + removed);
        for (const [name, value] of selected) {
          if (name !== removed) check(next.get(name) === value, 'Lost ' + name + ' removing ' + removed);
        }
      }
    }
  });

  test(locale + ' — legacy aliases, punctuation and cutout tolerances survive navigation', () => {
    const search = 'A + B & C? #1 / 09455451560';
    const params = new URLSearchParams({ locale, type: 'wire', search, cutout: '22.5+0.5mm', restore: '1' });
    const query = catalogQuery(new URL('?' + params, base));
    const { chips, documents } = catalogFilters(query, catalog.releaseId);
    check(chips.length === 3 && chips[0].text === search, 'Wrong keyword');
    check(chips[1].text === (locale === 'en' ? 'Cables' : '线束'), 'Wrong legacy type');
    check(chips[2].text.includes('22.5+0.5 mm'), 'Lost cutout tolerance');
    const next = new URL(chips[1].href, base).searchParams;
    check(next.get('q') === search && next.get('cutout') === '22.5+0.5mm', 'Lost query data');
    check(!['type', 'search', 'categoryId', 'restore'].some(name => next.has(name)), 'Stale category or alias');
    const files = new URL(documents, base);
    check(files.pathname === '/downloads' && files.hash === '#cad-documents' && files.searchParams.get('locale') === locale &&
      files.searchParams.get('model') === search && files.searchParams.size === 2, 'Document query');
  });
}

test('English options use the published values and readable labels, including cutout dimensions', () => {
  for (const field of ['cutout', 'interface', 'material', 'mounting']) {
    for (const option of catalog.filters[field + 's']) {
      const label = filterTerm(field, option.value, 'en');
      check(!!label && !/\p{Script=Han}/u.test(label), 'Untranslated ' + option.value);
      if (field === 'cutout' && option.value.endsWith('mm')) check(label === option.label, 'Cutout label');
    }
  }
  check(filterTerm('interface', 'ethernet', 'en') === 'Ethernet', 'Ethernet');
  check(filterTerm('mounting', 'panel', 'en') === 'Panel mounting', 'Panel mounting');
});

test('a whitespace-only keyword creates no empty chip or drawing shortcut', () => {
  const query = catalogQuery(new URL('?search=++%E3%80%80&interface=usb', base));
  const { chips, documents } = catalogFilters(query, catalog.releaseId);
  check(!documents && chips.length === 1 && chips[0].text.includes('USB'), 'Blank keyword');
  check(!new URL(chips[0].href, base).searchParams.has('q'), 'Blank keyword survived removal');
});
