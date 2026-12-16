import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const read = path => JSON.parse(readFileSync(path,'utf8'));
const ajv = new Ajv({ strict: true });
addFormats(ajv);
const validate = ajv.compile(read('data/schema/public-catalog.schema.json'));
const manifest = read('data/catalog-sha256.json');
const refs = read('src/data/site-references.json');
const blocked = /"(?:cost(?:price)?|internal\w*|customer\w*|profit\w*|supplier\w*|employee\w*|staff\w*|contract\w*|margin\w*|password|token|secret|private\w*|purchasePrice|wholesale\w*)"\s*:|https?:\/\/(?:localhost|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)|\.internal(?:\/|:)|成本价|内部价格|员工价|供应商报价|内部采购价|私钥/i;
const allowed = new Set('productId legacyPid model displayName summary categoryId thumbnail configurationState resources publicPrice configurations specifications skus sourceDescription evidence brandKey purchaseUrl revision documentBundle'.split(' '));
const priceFields = new Set('amount unit currency taxBasis sourceDate sourceLabel specialAmount ordinaryAmount'.split(' '));

export function validateData(data, list=manifest, references=refs, target=process.env.PUBLIC_PREVIEW==='0'?'prod':'staging') {
  if (!validate(data)) throw new Error(ajv.errorsText(validate.errors));
  if (blocked.test(JSON.stringify(data)) || blocked.test(JSON.stringify(references))) throw new Error('Non-public content');
  const ids = new Set(data.products.map(p=>p.id));
  if (ids.size!==414 || ids.size!==data.products.length) throw new Error('Incorrect public product set');
  if (data.catalogs.length!==35 || JSON.stringify(data.catalogs)!==JSON.stringify(list)) throw new Error('Catalog manifest mismatch');
  const categories = new Set(data.categories.map(c=>c.id));
  for(const row of Object.values(data.publicOrder)) {
    if(row.some(id=>!ids.has(id)))throw new Error('Order references unpublished product');
  }
  for(const p of data.products) {
    if(!p.isPublic || !categories.has(p.categoryId)) throw new Error('Unpublished entry');
    for(const lang of ['zh-CN','en']) {
      const d=p.locales[lang];
      if(Object.keys(d).some(k=>!allowed.has(k)) || d.legacyPid!==p.id || d.model!==p.sku || d.categoryId!==p.categoryId)throw new Error('Localized metadata mismatch');
      const price=d.publicPrice;
      if(price && (Object.keys(price).some(k=>!priceFields.has(k)) || price.currency!=='CNY'))throw new Error('Non-public price field');
      if(p.publicPrice!==(price?Number(price.amount):null))throw new Error('Price differs from public edition');
      for(const f of d.resources) {
        if(f.visibility!=='public' || !/^\/media\/[a-f0-9-]{36}\.(jpg|webp|png|step|pdf|dwg)$/.test(f.url) || !/^[a-f0-9]{64}$/.test(f.digest))throw new Error('Unpublished asset');
      }
    }
  }
  for (const c of data.catalogs) {
    const ref=references.catalogs.find(x=>x.slug===c.id);
    const prefix=target==='prod'&&c.filename===c.sha256+'.pdf'?'editions/':'';
    if(ref?.url!=='/catalogs/'+prefix+c.filename || ref.sha256!==c.sha256 || ref.bytes!==c.sizeBytes) throw new Error('Stale PDF reference');
  }
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = read('data/public-catalog.json');
  validateData(data);
  console.log('Verified public catalog:',data.products.length,'products,',data.catalogs.length,'catalogs');
}
