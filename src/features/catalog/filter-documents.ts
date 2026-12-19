const normalize=(value:string)=>value.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase().replace(/[^\p{Number}\p{Letter}]/gu,'');
export function filterDocuments(root:ParentNode,url:URL) {
  const params=url.searchParams;
  const english=document.documentElement.lang==='en';
  const format=params.get('format')||'all';
  for(const lang of [false,true]) {
    const section=root.querySelector<HTMLElement>(lang?'[data-catalogs-section]':'[data-cad-section]');
    if(!section)continue;
    const query=lang?params.get('language')||'':params.get('model')||params.get('q')||'';
    const field=section.querySelector<HTMLInputElement>(lang?'input[name=language]':'input[name=model]');
    if(field)field.value=query;
    const select=section.querySelector<HTMLSelectElement>('[data-cad-format]');
    if(select)select.value=format;
    const terms=query.split(/\s+/).map(normalize);
    const items=[...section.querySelectorAll<HTMLElement>(lang?'[data-language]':'[data-format]')];
    let count=0;
    const limit=Math.max(12,Number(params.get('limit')||12));
    for(const item of items) {
      const text=normalize(item.dataset.terms||item.dataset.language||'');
      const file=item.dataset.format||'';
      const matches=lang || format==='all' || format===file || (format==='3D' && ['STEP','STP'].includes(file)) || (format==='CAD' && ['DWG','DXF'].includes(file));
      const visible=matches && terms.every(term=>text.includes(term));
      if(visible)count++;
      item.hidden=!visible || (!lang && count>limit);
    }
    const label=section.querySelector<HTMLElement>('p[aria-live]');
    if(label && items.length && (query || format!=='all'))label.textContent=english?`${count} of ${items.length} results`:`找到 ${count} 项，共 ${items.length} 项`;
    if(!lang) {
      const empty = section.querySelector<HTMLElement>('[data-cad-empty]');
      if (empty) empty.hidden = count > 0;
      section.querySelector('[data-cad-more]')?.remove();
      if(count>limit) {
        const next=new URL(url);next.searchParams.set('limit',String(limit+12));
        const more=document.createElement('a');more.dataset.cadMore='';more.href=next.href;more.className='btn btn-outline mt-4';more.textContent=english?'Show more':'加载更多';
        section.append(more);
      }
    }
  }
}
