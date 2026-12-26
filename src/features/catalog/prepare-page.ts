import { cleanIds, validQuantity } from './journey-state';
import { catalogQuery } from './product-navigation';
import { originalLink } from './original-reference';
import { emptySearchTitleLink } from './title-reference';
import { getIndex,findRows } from '../../lib/local-request';
import { catalogSearch } from '../../lib/catalog-search';
import { comparisonLinks, comparisonRows, comparisonSummary } from './comparison';
const url = new URL(location.href);
const english=document.documentElement.lang==='en';
const locale=english?'en':'zh-CN';
const tr=(cn:string,en:string)=>english?en:cn;
async function fragment(path:string) {
  const result=await fetch(path);
  if(!result.ok)throw new Error('Static fragment unavailable');
  return new DOMParser().parseFromString(await result.text(),'text/html');
}

// ──────────────────── 目录查询与翻页 ────────────────────
async function listing() {
  const params=url.searchParams;
  const input=catalogQuery(url);
  if(!input.q && !input.categoryId && !input.cutout && !input.interface && !input.mounting && !input.material && input.page===1)return;
  const grid=document.querySelector('.product-flow-grid');
  const form=document.querySelector<HTMLFormElement>('[data-catalog-search]');
  if(!grid || !form)return;
  for(const field of form.querySelectorAll<HTMLInputElement|HTMLSelectElement>('input,select')) {
    if (field.name in input)field.value=String(input[field.name as keyof typeof input]);
  }
  const count=document.querySelector('.product-flow-results-toolbar [role=status]');
  const hint=document.querySelector('.product-flow-results-toolbar small');
  const assistant=document.querySelector<HTMLAnchorElement>('.catalog-assistant');
  if (assistant && input.q) {
    const target = new URL(assistant.href);
    target.searchParams.set('question',input.q);
    assistant.href=target.href;
  }
  grid.replaceChildren();
  document.querySelector('.catalog-pagination')?.replaceChildren();
  if(count)count.textContent='';
  if(hint)hint.textContent='';
  const [db,doc]=await Promise.all([getIndex(locale),fragment('/cards/'+locale+'.html')]);
  const matched=findRows(db,params);
  const pages=Math.ceil(matched.length/input.pageSize);
  const page=Math.min(input.page,Math.max(1,pages));
  const templates=new Map([...doc.querySelectorAll<HTMLTemplateElement>('template[data-id]')].map(el=>[el.dataset.id,el]));
  for(const {product} of matched.slice((page-1)*input.pageSize,page*input.pageSize)) {
    const card=templates.get(product.legacyPid ?? '');
    if(card)grid.append(card.content.cloneNode(true));
  }
  if(hint) {
    const {cutouts, ports} = catalogSearch(input.q);
    const labels = [...cutouts].map(size=>tr('开孔 ', 'Cutout ')+size.replace('x',' × ').replace('mm',' mm'));
    for (const port of ports) labels.push(port==='ethernet'?tr('RJ45 / 网口','RJ45 / Ethernet'):'USB');
    hint.textContent=labels.join(' · ') || (input.q ? tr('匹配程度优先','Best match first') : tr('常用型号优先','Frequently used models first'));
  }
  if(count)count.textContent=english?`${matched.length} products found`:`找到 ${matched.length} 个产品`;
  const original=originalLink(input.q,matched.length,english);
  if(original)document.querySelector('.product-flow-results-toolbar')?.after(original.link);
  if(!matched.length) {
    const byTitle=emptySearchTitleLink(db,input);
    if(byTitle)document.querySelector('.product-flow-results-toolbar')?.after(byTitle);
    document.querySelector('.product-flow-result-hint')?.remove();
    if(hint)hint.textContent='';
    const text=document.createElement('p');
    text.textContent=tr('暂无匹配的富崎产品，请尝试其他型号或放宽筛选条件。','No matching FUZUKI products. Try another model or relax the filters.');
    grid.append(text);
    if(assistant && input.q) {
      const link=document.createElement('a');
      link.href=assistant.href;
      link.textContent=tr('带着这条需求去选型 →','Check these requirements with the assistant →');
      link.className='underline';
      text.append(document.createElement('br'),link);
    }
  }
  const nav=document.querySelector('.catalog-pagination')??document.createElement('nav');
  nav.className='pagination catalog-pagination';
  grid.after(nav);nav.replaceChildren();
  for(let i=1;i<=pages;i++) {
    if(i!==1 && i!==pages && Math.abs(i-page)>2)continue;
    const target=new URL(url);target.searchParams.set('page',String(i));
    const link=document.createElement('a');link.href=target.href;link.textContent=String(i);
    if(i===page)link.setAttribute('aria-current','page');
    nav.append(link);
  }
  for(const link of document.querySelectorAll<HTMLAnchorElement>('.product-flow-types a')) {
    const target=new URL(link.href);
    for(const [k,v] of params)if(!['categoryId','type','page'].includes(k))target.searchParams.set(k,v);
    link.href=target.href;
  }
}

// ──────────────────── 本地对比与询价清单 ────────────────────
async function journey(kind:'inquiry'|'compare') {
  const ids=cleanIds((url.searchParams.get('ids')??'').split(','),kind==='compare'?3:20);
  if(!ids.length)return;
  const catalog=await getIndex(locale);
  const resolved=ids.map(id=>{
    const product=catalog.rows.find(r=>r.product.legacyPid===id || r.product.productId===id)?.product;
    if(!product)throw new Error('Invalid catalog reference');
    return product;
  });
  // A shared comparison may reference the same product by either ID.
  const products=kind==='compare'?[...new Set(resolved)]:resolved;
  const pages=await Promise.all(products.map(p=>fragment(`/views/${locale}/${kind}/${p.legacyPid}.html`)));
  const root=pages[0]?.querySelector<HTMLElement>('[data-journey-page]');
  if(!root)return;
  root.querySelectorAll('script').forEach(node=>node.remove());
  if(kind==='inquiry') {
    const list=root.querySelector('.product-inquiry-list');
    const quantities=(url.searchParams.get('quantities')||'').split(',');
    for(const [i,doc] of pages.entries()) {
      const row=doc.querySelector<HTMLElement>('.product-inquiry-row');
      if(!row)throw new Error('Missing product row');
      const field=row.querySelector<HTMLInputElement>('[data-inquiry-quantity]');
      if(field)field.value=String(validQuantity(quantities[i]??'1')??1);
      if(i)list?.append(row);
    }
    document.querySelector('[data-journey-page]')?.replaceWith(root);
    const {setupInquiry}=await import('./inquiry-submit');
    root.querySelectorAll<HTMLElement>('[data-catalog-intake]').forEach(setupInquiry);
  } else {
    const rows=[...root.querySelectorAll('table tr')];
    for(const doc of pages.slice(1)) {
      const other=doc.querySelectorAll('table tr');
      for(const [i,row] of rows.entries()) {
        const cell=other[i]?.lastElementChild;
        if(cell)row.append(cell);
      }
    }
    const releaseId=document.querySelector<HTMLMetaElement>('meta[name="fuzuki-release"]')!.content;
    const links=comparisonLinks(products,locale,releaseId);
    root.querySelectorAll<HTMLAnchorElement>('[data-remove-product]').forEach((link,i)=>{
      link.href=links.remove[i]!;
    });
    root.querySelector<HTMLButtonElement>('[data-copy-comparison]')!.dataset.copyComparison=links.share;
    root.querySelector<HTMLInputElement>('[data-only-differences]')!.disabled=products.length<2;
    const specs=comparisonRows(products,locale);
    for(const {field,state,badge} of specs) {
      const row=root.querySelector<HTMLTableRowElement>(`[data-comparison-field="${field}"]`)!;
      row.dataset.comparisonState=state;
      row.classList.toggle('journey-spec-different',state==='different');
      const label=row.querySelector<HTMLElement>('[data-comparison-badge]')!;
      label.className=state==='different'?'journey-spec-label':'journey-muted block';
      label.textContent=badge;
    }
    root.querySelector<HTMLTextAreaElement>('[data-summary]')!.value=
      comparisonSummary(products,specs,locale,releaseId,url.origin);
    document.querySelector('[data-journey-page]')?.replaceWith(root);
  }
}

export async function preparePage() {
  if(document.querySelector('meta[name="fuzuki-view"][content="indexed"]'))return;
  const path=url.pathname.slice(1);
  if(path==='products-list')return listing().finally(()=>document.documentElement.classList.remove('catalog-pending'));
  if(path==='compare'||path==='inquiry')return journey(path);
  if(['global','support','buy'].includes(path) && url.searchParams.get('q')) {
    const form=document.querySelector<HTMLFormElement>('main form[method=get],main form[action]');
    const field=document.querySelector<HTMLInputElement>('main input[name=q]');
    if(field)field.value=url.searchParams.get('q')||'';
    const list=document.createElement('section');list.className='journey-summary';
    const matches=findRows(await getIndex(locale),url.searchParams);
    const heading=document.createElement('h2');heading.textContent=tr('搜索结果','Results')+' · '+matches.length;
    list.append(heading);
    for(const {product:p} of matches) {
      const a=document.createElement('a');a.href=`/${path}?pid=${p.legacyPid}&locale=${locale}`;
      a.className='block min-h-[44px] underline';a.textContent=p.displayName;list.append(a);
    }
    if(form)form.after(list);else document.querySelector('main')?.prepend(list);
  }
}
