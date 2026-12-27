import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { URLSearchParams } from 'node:url';

test('both language switchers follow applied document filters without changing the return locale', async t => {
  const page = new URL('https://fuzuki.cn/downloads?locale=zh-CN&q=old&releaseId=current');
  const links = ['en', 'zh-CN', 'en', 'zh-CN'].map(lang => {
    const url = new URL(page);
    url.searchParams.set('locale', lang);
    url.searchParams.set('from', '/products-list?locale=' + lang);
    return {
      lang,
      get href() { return url.href; },
      set href(value) { url.href = new URL(value, page).href; },
    };
  });
  const section = {
    contains: () => false, querySelector: () => null, querySelectorAll: () => [], replaceWith() {},
  };
  const form = {
    action: new URL('#cad-documents', page.origin + '/downloads').href,
    matches: selector => selector.includes('[data-cad-search]'), closest: () => null,
    fields: { model: 'MSDD90401S', format: 'PDF' },
  };
  const events = {};
  globalThis.location = page;
  globalThis.history = { replaceState(_state, _title, url) { page.href = url.href; } };
  globalThis.document = {
    documentElement: { lang: 'zh-CN' },
    addEventListener(name, handler) { events[name] = handler; },
    querySelector: selector => selector === '[data-cad-section]' ? section : null,
    querySelectorAll: selector => selector === '.site-language-switcher a[lang]' ? links
      : selector.includes('main [data-cad-search]') ? [form, { fields: { language: 'Deutsch' } }] : [],
  };
  globalThis.DOMParser = class { parseFromString() { return globalThis.document; } };
  t.mock.method(globalThis, 'FormData', function (input) { return new URLSearchParams(input.fields); });
  t.mock.method(globalThis, 'fetch', async () => new globalThis.Response(''));
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      return next(specifier === './filter-documents' ? specifier + '.ts' : specifier, context);
    },
  });
  t.after(() => {
    hooks.deregister();
    for (const name of ['location', 'history', 'document', 'DOMParser']) delete globalThis[name];
  });
  await import('../src/features/catalog/download-interactions.ts');
  async function submit() {
    events.submit({ target: form, preventDefault() {} });
    await setImmediate();
    for (const link of links) {
      const expected = new URL(page);
      expected.searchParams.set('locale', link.lang);
      expected.searchParams.set('from', '/products-list?locale=' + link.lang);
      expected.searchParams.sort();
      const actual = new URL(link.href);
      actual.searchParams.sort();
      if (actual.href !== expected.href) throw new Error('Stale language link ' + actual.href);
    }
  }
  await submit();
  if (page.searchParams.get('model') !== 'MSDD90401S') throw new Error('Filter was not applied');
  form.fields = { model: '', format: 'all' };
  await submit();
  if (page.searchParams.has('model')) throw new Error('Filter was not cleared');
});
