import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { canonicalProductPath, M0111_PID, productLink, productReferenceLink } from '../src/features/catalog/product-navigation.ts';
import { productStructuredData } from '../src/features/catalog/seo.ts';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './product-navigation' ? specifier + '.ts' : specifier, context);
  },
});
const { m0111Content } = await import('../src/features/catalog/m0111.ts');
hooks.deregister();

const catalog = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
const source = catalog.products.find(row => row.id === M0111_PID && row.isPublic);
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
const origin = new URL('https://fuzuki.cn');
for (const locale of ['zh-CN', 'en']) {
  const product = source.locales[locale];
  const en = locale === 'en';
  const path = '/products-item?pid=' + M0111_PID + (en ? '&locale=en' : '');
  test(locale + ' M0111 detail links match the single sitemap URL even from filtered results', () => {
    assert.equal(canonicalProductPath(M0111_PID, locale), path);
    assert.equal(productLink(M0111_PID, locale, catalog.releaseId, '/products-list?q=M0111'), path);
    const url = new URL(path, origin).href;
    assert.equal(productReferenceLink('https://fuzuki.cn/products-item?pid=' + M0111_PID, locale), url);
    assert.equal(productReferenceLink(product.purchaseUrl, locale), product.purchaseUrl);
    assert.equal(sitemap.split('<loc>' + url.replaceAll('&', '&amp;') + '</loc>').length, 2);
    const { detail, support, buy } = m0111Content(product, locale);
    const json = productStructuredData({ ...product, displayName: detail.title, summary: detail.description }, origin, path);
    assert.equal(json.url, url);
    assert.equal(json.model, 'M0111');
    assert.match(json.name, en ? /M0111 Control Cabinet Service Panel/ : /富崎 M0111 控制柜前置接口面板｜RJ45 网口、USB、串口/);
    assert.match(json.description, en ? /commissioning/ : /调试/);
    assert.match(support.description, en ? /before machining/ : /加工前/);
    assert.match(buy.description, en ? /Taobao/ : /店铺规格/);
  });
  test(locale + ' M0111 editorial content does not extend to variants or conflicting interface data', () => {
    assert.equal(m0111Content({ ...product, legacyPid: 'other' }, locale), undefined);
    assert.equal(m0111Content({ ...product, model: 'M0111-A' }, locale), undefined);
    for (const patch of [{ verification: 'conflict' }, { value: ['ethernet', 'usb'] }]) {
      const interfaces = { ...product.specifications.interfaces, ...patch };
      assert.equal(m0111Content({ ...product, specifications: { interfaces } }, locale), undefined);
    }
  });
}

test('Other detail links keep their release and original search context', () => {
  const link = new URL(productLink('other', 'en', 'rev1', '/products-list?q=usb'), origin);
  assert.equal(link.searchParams.get('releaseId'), 'rev1');
  assert.equal(link.searchParams.get('from'), '/products-list?q=usb');
});
