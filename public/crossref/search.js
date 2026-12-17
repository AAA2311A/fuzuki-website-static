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
  const lead=row?.excluded ? undefined : catalogue.leads.find(fits);
  const approvals=catalogue.approved.filter(fits);
  const verified=!row?.excluded&&approvals.length===1?approvals.find(item=>{
    if (item.review!=='verified'||![item.name,item.scope,item.revision].every(x=>x?.trim())) return false;
    try { return item.evidence && new URL(item.evidence,location.origin).protocol==='https:'; } catch { return false; }
  }):undefined;
  return {row,lead,verified,brand,mismatch};
}
