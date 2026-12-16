'use strict';
function match(catalogue, text, selected='') {
  let value=text.normalize('NFKC').trim().toUpperCase().replace(/[‐‑–—−]/g,'-');
  const prefix=value.match(/^(MURRELEKTRONIK|MURR|穆尔|HARTING|浩亭|SCHNEIDER(?: ELECTRIC)?|施耐德)[\s:：]*(?=\d|XB5)/);
  const aliases={MURRELEKTRONIK:'穆尔',MURR:'穆尔',HARTING:'浩亭',SCHNEIDER:'施耐德','SCHNEIDER ELECTRIC':'施耐德'};
  const inferred=prefix ? (aliases[prefix[1]]||prefix[1]) : '';
  if(prefix) value=value.slice(prefix[0].length);
  let brand=selected||inferred;
  const key=value.replace(/\s+/g,'');
  const mismatch=!!(selected && inferred && selected!==inferred);
  const row=mismatch?null:catalogue.original.find(item=>{
    if(brand && item.brand!==brand)return false;
    return item.code===key || (/^\d{16}$/.test(key) && item.brand==='穆尔' && item.code.replaceAll('-','')===key);
  });
  const fits=item=>row && item.brand===row.brand && item.code===row.code;
  const lead=catalogue.leads.find(fits);
  const verified=catalogue.approved.find(item=>fits(item) && item.review==='verified' && item.name && item.scope && item.revision && /^https:\/\//.test(item.evidence||''));
  return {row,lead,verified,brand,mismatch};
}
if(typeof module!=='undefined')module.exports=match;
