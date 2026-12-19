import type { components } from '@fuzuki/api-client/public';
import { inquiryBody } from './inquiry-body';
import { selectLocal } from './rules';
import { reviewCatalog } from './product-review';
type Locale = components['schemas']['Locale'];
type Product = components['schemas']['ProductDetail'];
export type Row = {
  specs: { cutout: string; materials?: string; material: string; mounting: string; interfaces: string[] };
  product: Product;
};
export type Catalog = { locale: Locale; rows: Row[]; orders: Record<string,string[]>; releaseId: string; filters: Record<string, unknown> };
const indexes = new Map<string,Promise<Catalog>>();
async function loadIndex(locale: Locale): Promise<Catalog> {
  if (import.meta.env.SSR) {
    const { readFileSync } = await import('node:fs');
    return JSON.parse(readFileSync('public/indexes/' + locale + '.json','utf8'));
  }
  const response = await fetch('/indexes/' + locale + '.json');
  if (!response.ok) throw new Error('Catalog not available');
  return response.json();
}
export function getIndex(locale: Locale) {
  let value = indexes.get(locale);
  if (!value) {
    value = loadIndex(locale).then(reviewCatalog).catch(error => { indexes.delete(locale); throw error; });
    indexes.set(locale,value);
  }
  return value;
}
const normalize = (s:string) => s.normalize('NFKC').toLowerCase().replace(/[\s_.‐‑–—-]/g,'');
export function findRows(catalog:Catalog,query:URLSearchParams) {
  const category = query.get('categoryId') || query.get('type');
  const terms = (query.get('q') || query.get('search') || '').trim().split(/\s+/).map(normalize).filter(Boolean);
  const key=[query.get('q')||query.get('search')||'',category||'',query.get('cutout')||''].join('|').toLowerCase();
  const order=catalog.orders[key];
  if(order && !['material','mounting','interface'].some(k=>query.get(k))){
    const byId=new Map(catalog.rows.map(r=>[r.product.legacyPid,r]));
    const cutout = query.get('cutout');
    return order.map(id=>byId.get(id)).filter((row):row is Row=>
      row !== undefined && (!cutout || cutout === 'all' || row.specs.cutout === cutout),
    );
  }
  const rows = catalog.rows.filter(({product:p,specs}) => {
    if (category && category !== 'all' && category!==p.categoryId) return false;
    for (const name of ['cutout','material','mounting'] as const) {
      const val=query.get(name);
      if(val && val!=='all' && val!==specs[name]) return false;
    }
    const port = query.get('interface');
    if (port && port!=='all' && !specs.interfaces.includes(port)) return false;
    if (!terms.length) return true;
    const haystack = normalize([p.model,p.displayName,p.summary,p.categoryId,p.sourceDescription,specs.cutout,specs.material,...specs.interfaces].join(' '));
    return terms.every(term=>haystack.includes(term));
  });
  if(terms[0]) {
    const term=terms[0];
    const rank = (r:Row) => normalize(r.product.model)===term ? 0 : normalize(r.product.model).startsWith(term) ? 1 : 2;
    rows.sort((a,b)=>rank(a)-rank(b));
  }
  return rows;
}
export function listItem({model,summary,legacyPid,productId,thumbnail,categoryId,displayName,configurationState}:Product) {
  return {model,summary,legacyPid,productId,thumbnail,categoryId,displayName,configurationState};
}

// ──────────────────── 浏览器本地查询 ────────────────────
export async function localRequest(input:Request|string|URL, init?:RequestInit):Promise<Response> {
  const req=input instanceof Request?input:new Request(new URL(input,'https://fuzuki.cn'),init);
  const url=new URL(req.url);
  const path=url.pathname.replace(/^\/api\/v1\/public\//,'');
  const params=url.searchParams;
  if(path==='selection/inquiry' && req.method==='POST') {
    return fetch('/api/v1/public/selection/inquiry',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(inquiryBody(await req.json())),signal:req.signal,redirect:'error'});
  }
  if(path==='selection/status') return Response.json({mode:'rules',model:null});

  if(path==='selection/chat' && req.method==='POST') {
    const body = await req.json();
    return Response.json(await selectLocal(await getIndex(body.locale==='en'?'en':'zh-CN'),body));
  }
  const catalog=await getIndex(params.get('locale')==='en'?'en':'zh-CN');
  const {releaseId,rows,filters}=catalog;
  if(path==='publication') return Response.json({releaseId});
  const lookup = (id:string) => rows.find(({product:p})=>p.productId===id || p.legacyPid===id)?.product;
  if(path==='product-filters')return Response.json({...filters,releaseId});
  if(path==='products') {
    const selected=findRows(catalog,params);
    const page=Number(params.get('page'))||1;
    const pageSize=Number(params.get('pageSize'))||12;
    return Response.json({releaseId,page,pageSize,total:selected.length,recoverySuggestions:[],items:selected.slice((page-1)*pageSize,page*pageSize).map(x=>listItem(x.product))});
  }
  if(path==='products/by-ids'){
    const items=(params.get('ids')??'').split(',').map(lookup).filter(Boolean);
    return Response.json({releaseId,items});
  }
  const product=path.startsWith('products/') && lookup(path.slice(9));
  if(product) return Response.json({releaseId,product});
  return Response.json({code:'NOT_FOUND',message:'Product not found',requestId:releaseId},{status:404});
}
