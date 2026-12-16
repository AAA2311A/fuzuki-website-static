import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const schema = JSON.parse(readFileSync(new URL('../data/schema/public-catalog.schema.json', import.meta.url)));
const ajv = new Ajv({ strict: true });
addFormats(ajv);
const validate = ajv.compile(schema);

export function validateData(data) {
  if (!validate(data)) throw new Error(ajv.errorsText(validate.errors));
  for (const field of ['products', 'catalogs', 'categories']) {
    if (data[field].length) throw new Error('Phase 1 accepts empty drill data only');
  }
  if (data.publishedBy !== 'phase-1-drill') throw new Error('Only the drill fixture is permitted');
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  validateData(JSON.parse(readFileSync(new URL('../data/public-catalog.json', import.meta.url))));
  console.log('Drill schema and data passed.');
}
