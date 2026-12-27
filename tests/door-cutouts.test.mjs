import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cutoutChecks, doorCutouts } from '../src/features/selection/door-cutouts.ts';

const { products } = JSON.parse(readFileSync('data/public-catalog.json', 'utf8'));

test('RJ45 cabinet cutouts resolve exact public catalogue variants in both languages', () => {
  assert.deepEqual(doorCutouts.map(({ series, cutout }) => [series, cutout]), [
    ['MSDD228', '22.5mm'],
    ['MSDD90401S', '30mm'],
    ['MSDD08', '18.3x22.9mm'],
  ]);
  for (const { series, grades, cutout } of doorCutouts) {
    for (const grade of grades) {
      const model = series + '-' + grade;
      const matching = products.filter(p => p.sku.toUpperCase() === model && p.isPublic);
      assert.equal(matching.length, 1, model);
      const product = matching[0];
      assert.equal(product.specs.cutout, cutout);
      assert.ok(product.specs.interfaces.includes('ethernet'));
      for (const locale of ['zh-CN', 'en']) {
        assert.equal(product.locales[locale].model.toUpperCase(), model);
        assert.equal(product.locales[locale].legacyPid, product.id);
      }
    }
  }
});

test('cutout previews use the reviewed sheet and give suffix-specific installation checks', () => {
  assert.deepEqual(doorCutouts.map(entry => entry.sheet), [
    'fz-msdd228-cat5e-pdf', 'msdd90401s-cat6a-drawing', 'MSDD08-panel-cutout',
  ]);
  for (const { sheet, imageSize, viewBox } of doorCutouts) {
    const png = readFileSync('public/drawings/previews/' + sheet + '.png');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], imageSize);
    const [x, y, width, height] = viewBox.split(' ').map(Number);
    assert.ok(x >= 0 && y >= 0 && width > 0 && height > 0);
    assert.ok(x + width <= imageSize[0] && y + height <= imageSize[1]);
  }
  for (const en of [false, true]) {
    assert.match(cutoutChecks('MSDD228', en)[0], /CAT5E.*17 mm.*CAT6.*(?:差异|differ)/);
    assert.doesNotMatch(cutoutChecks('MSDD228', en)[0], /17\.5 mm/);
    assert.match(cutoutChecks('MSDD90401S', en)[1], /CAT5E.*6 mm.*CAT6A.*5 mm/);
    assert.match(cutoutChecks('MSDD08', en)[0], /18\.3.*22\.9 mm.*Ø4 mm.*29 mm/);
  }
});
