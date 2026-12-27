const normalize=(value:string)=>value.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase().replace(/[^\p{Number}\p{Letter}]/gu,'');

// 只合并资料页使用的条件，保留另一组筛选。空值来自清除或返回链接。
export function documentAddress(current: URL, target: URL) {
  const address = new URL(current);
  const params = address.searchParams;
  const patch = target.searchParams;
  if (patch.has('model')) params.delete('q');
  if (target.hash === '#cad-documents') {
    params.delete('drawing');
    params.delete('limit');
  }
  if (patch.has('preview')) params.delete('drawing');
  for (const name of ['model', 'format', 'language', 'drawing', 'preview', 'limit']) {
    const value = patch.get(name);
    if (value === null) continue;
    if (value && !(name === 'format' && value === 'all')) params.set(name, value);
    else params.delete(name);
  }
  address.hash = target.hash;
  return address;
}

export function filterDocuments(root:ParentNode,url:URL) {
  const params=url.searchParams;
  const english=document.documentElement.lang==='en';
  const format=params.get('format')||'all';
  const model=params.get('model')??params.get('q')??'';
  const language=params.get('language')||'';
  // 预生成的预览和返回链接没有访客当前的条件，页面与手机资料面板在此同步。
  const links = root.querySelectorAll<HTMLAnchorElement>(
    '[data-cad-section] a[href^="/downloads?"][href*="drawing="], [data-catalogs-section] a[href^="/downloads?"][href*="preview="]',
  );
  for (const link of links) {
    const target = new URL(link.getAttribute('href')!, url);
    for (const [key, value] of Object.entries({ model, format: format === 'all' ? '' : format, language })) {
      if (value) target.searchParams.set(key, value);
      else target.searchParams.delete(key);
    }
    link.href = target.pathname + target.search + target.hash;
  }
  for(const lang of [false,true]) {
    const section=root.querySelector<HTMLElement>(lang?'[data-catalogs-section]':'[data-cad-section]');
    if(!section)continue;
    const query=lang?language:model;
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
    if (label && items.length) {
      const text = english
        ? `${count} of ${items.length} ${lang ? 'catalogs' : 'files'}`
        : `显示 ${count} / ${items.length} 份${lang ? '图册' : '文件'}`;
      if (label.textContent !== text) label.textContent = text;
    }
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
