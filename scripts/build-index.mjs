import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const db=JSON.parse(readFileSync('data/public-catalog.json','utf8'));
mkdirSync('public/indexes',{recursive:true});
for (const locale of ['zh-CN','en']) {
  const rows=db.products.map(p=>({specs:p.specs,product:p.locales[locale]}));
  writeFileSync('public/indexes/'+locale+'.json',JSON.stringify({rows,locale,releaseId:db.releaseId,filters:db.filters}));
}
