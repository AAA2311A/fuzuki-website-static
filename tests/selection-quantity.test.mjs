import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { test } from 'node:test';

const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !extname(specifier) ? specifier + '.ts' : specifier, context);
  },
});
const { selectLocal } = await import('../src/lib/rules.ts');
const { reviewCatalog } = await import('../src/lib/product-review.ts');
const { eligibleCandidates, listURL } = await import('../src/features/selection/selection-handoff.ts');
hooks.deregister();

const data = JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url)));
const catalog = reviewCatalog({ locale: 'zh-CN', releaseId: data.releaseId, rows: data.products.filter(p => p.isPublic)
  .map(p => ({ specs: p.specs, product: p.locales['zh-CN'] })) });
const ask = (message, ...previous) => selectLocal(catalog, {
  message, history: previous.map(content => ({ role: 'user', content })),
});
const quantity = r => r.context.requirements.find(x => x.name === 'quantity')?.value;

test('part number and count reach the same enquiry line, including corrections', async () => {
  for (const [message, expected, ...previous] of [
    ['MSDD08-CAT6A 20个', '20'], ['MSDD08-CAT6A×20', '20'], ['MSDD08-CAT6A x 20 pcs', '20'],
    ['MSDD08-CAT6A＊２０', '20'], ['我要20个', '20', 'MSDD08-CAT6A'],
    ['改为50个', '50', 'MSDD08-CAT6A', '我要20个'], ['数量改成 50 件', '50', 'MSDD08-CAT6A×20'],
    ['MSDD08-CAT6A 18.3×22.9 mm 20个', '20'],
    ['MSDD08-CAT6A 采购20个', '20'], ['MSDD08-CAT6A 20 pcs', '20'],
    ['MSDD08-CAT6A qty 20', '20'], ['MSDD08-CAT6A 100000件', '100000'],
  ]) {
    const result = await ask(message, ...previous);
    const [item] = eligibleCandidates(result);
    assert.equal(item?.product.model.toUpperCase(), 'MSDD08-CAT6A', message);
    assert.equal(quantity(result), expected, message);
    const link = listURL([], item, 'zh-CN', data.releaseId, quantity(result));
    assert.equal(new URL(link, 'https://example.invalid').searchParams.get('quantities'), expected, message);
  }
});

test('skip quantities for specifications, packaging, ranges, and mixed orders', async () => {
  for (const message of [
    '2个网口1个USB', '需要 2 个 RJ45 1 个 HDMI', 'MSDD08-CAT6A 采购2个网口',
    'MSDD08-CAT6A 18.3×22.9 mm', 'MSDD08-CAT6A 板厚2mm', 'MSDD90331-3.0-1m',
    'MSDD08-CAT6A 线长20米', 'MSDD08-CAT6A 10个装', 'MSDD08-CAT6A 10或20个', '2个30mm孔',
    'MSDD08-CAT6A 1,000个', 'MSDD08-CAT6A 0.5个', 'MSDD08-CAT6A 0个', 'MSDD08-CAT6A 10-20个',
    'MSDD08-CAT6A 10个 20个', 'MSDD08-CAT6A×10 MSDD08-CAT6×20', 'MSDD08-CAT6A×100001',
  ]) assert.equal(quantity(await ask(message)), undefined, message);
  const ports = (await ask('2个网口1个USB')).context.requirements.filter(r => r.name === 'interfaceCount');
  assert.deepEqual(ports.map(r => r.value).sort(), ['ethernet:2', 'usb:1']);
  assert.equal(quantity(await ask('改为0个', 'MSDD08-CAT6A 20个')), undefined);
  assert.equal(quantity(await ask('10个或者20个', 'MSDD08-CAT6A 30个')), undefined);
  assert.equal(quantity(await ask('MSDD08-CAT6', 'MSDD08-CAT6A 20个')), undefined);
});
