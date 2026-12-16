import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { validateData } from '../scripts/validate-data.mjs';
import { verifyPage } from '../scripts/smoke-check.mjs';

const fixture = JSON.parse(readFileSync('data/public-catalog.json'));
function mustReject(run) {
  try { run(); } catch { return; }
  throw new Error('A prohibited input was accepted');
}

test('allows only the empty drill fixture', () => {
  validateData(fixture);
  for (const key of ['customerName', 'costPrice', 'contractNo']) {
    mustReject(() => validateData({ ...fixture, [key]: 'unpublished' }));
  }
  mustReject(() => validateData({ ...fixture, publishedAt: 'invalid' }));
  mustReject(() => validateData({ ...fixture, categories: [{ id: 'x', slug: 'x', name: 'x' }] }));
});

test('HTTP content must identify the actual version and build', () => {
  const page = '<title>Drill</title><meta name="fuzuki-release" content="v1"><meta name="fuzuki-build" content="a"><meta name="robots" content="noindex, nofollow"><h1>v1</h1>';
  verifyPage(page, 'v1', 'a');
  mustReject(() => verifyPage(page, 'v2', 'a'));
  mustReject(() => verifyPage(page, 'v1', 'b'));
  mustReject(() => verifyPage(page.replace('Drill', ''), 'v1', 'a'));
});
