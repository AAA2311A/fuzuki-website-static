'use strict';
const partBrowser = (() => {
  const el = id => document.getElementById(id);
  const key = text => text.normalize('NFKC').toUpperCase().trim().replace(/[‐‑‒–—−]/g, '-');
  // Ignoring separators is for finding catalog rows only. File binding uses the approved product ID.
  const loose = text => key(text).replace(/(\d)\s*米/g, '$1M').replace(/[\s·_-]/g, '');
  const aliases = new Map([
    ['MSDD90325-2USB3.0-0.5M','MSDD90325-2USB3.0AA-0.5M'],
    ['MSDD90325-2USB3.0-1M','MSDD90325-2USB3.0AA-1M']
  ]);
  // The public product resources identify these exact files. Do not normalize AB to BA
  // or reuse a PDF with a different digest under this product ID.
  const verified = new Map([
    ['fz-08-8-hdmi-pdf',['d94da2c4f00f9b0f9fb4372c2cdc4ef71b507792077e1ef21d3b5a1c00c63d55','8ed8fc3496273c613b385549afaaf34b']],
    ['fz-08-8-hdmi-stp',['6d6d8a5c70d449667162fdca197bc6d14fed168952c900ab09e6b443f1314eaf','8ed8fc3496273c613b385549afaaf34b']],
    ['fz-08-7-type-c-pdf',['d325f94b5acd4f7e11ecf95d3d834e810d41d8ed044047d976c7a56b56bcdfd1','88a46e75577f8fcddc94a568fbe087ef']],
    ['fz-08-7-type-c-stp',['20b9e46d2dd96313de8ee9ebc10dd4c99d0794a8f55e5a3f3e4e4b17e5db0cf7','88a46e75577f8fcddc94a568fbe087ef']],
    ['fz-bes16-step',['f212e41e85c0d3361558be2366201945eb6de87c11f7ba03190e1ca98fb7bc97','5857afaabd2bb9cf9fa993a669096e41']],
    ['fz-bes10-stp',['fa7c5f2aeeb7ae6faed55730bbfeb11fe83723be33f53b07a05f986382a88fa5','376210cb2ff4a4c20a484ef5593785e2']],
    ['fz-msdd08-cat6a-90-pdf',['8438af1ed3097fe07b993d07cfc9acf32aa1cbced4925b69a2a90926beaf897a','7306b8437ce1669015dd0ae982cb5199']],
    ['fz-msdd08-cat6a-90-stp',['faddf141138033d251082d368e8d130d2b729480b9f56df5cbd1a2ae721a80f0','7306b8437ce1669015dd0ae982cb5199']],
    ['msdd90600-90-reference',['d1c245a300a5ed2600daac3b9b76b05f05ebb3f071a3b2b8a70db53a249d7bb3','987dd0dfb65bc5560442233289cd6e02']],
    ['fz-msdd08-90-usb3-0-pdf',['45a33620680d8f1f550f990007000e532c390f07dd77a192237bfe24a0454b66','fd79f7f0864149510b120abbb04ad50c']],
    ['fz-08-20-usb3-0-90-stp',['3fac0a105bb413437747dabc9c1c1a79bf0876aced55eb068722e0ad30cfd43d','fd79f7f0864149510b120abbb04ad50c']],
    ['fz-08-12-tv-pdf',['9ce7f71c6b358df8fd680d20b521cfd2adb53a42298ee1bd8a982b1adf21aab0','1bf6ccdf2b3ea320074f108ecc09c855']],
    ['fz-08-12-tv-stp',['8e56dd0101dcf2e52a771899982a34510c59c64d39374f4b4e52222262b28e11','1bf6ccdf2b3ea320074f108ecc09c855']],
    ['fz-msdd08-usb-ab-pdf',['82326ef38e9d9656867d4304e961e0f83344913f966ed03bfbe5b1ead46ef222','43ec8d6dd33acb0e124bc47b085e9ff3']],
    ['fz-msdd08-usb-ab-stp',['9b181daa937372c45c6e8a5f7c08915f7536b249558f97272b960647ce58fab1','43ec8d6dd33acb0e124bc47b085e9ff3']],
    ['fz-msdd90325-typec-stp',['b297b8809eeb8f67ffb5f61cabdf0057cbb3abfe0658f7ffbe471b66260a761c','d3653add6ef5755d6a8b85fe472a2126']]
  ]);

  // ──────────────────── 型号与文件绑定 ────────────────────
  function binding(d) {
    const match=verified.get(d.id);
    return match && match[0]===d.sha256 ? match[1] : fzModelLinks.products[key(d.model)];
  }
  function sorted(a,b){
    if(Boolean(a.files.length)!==Boolean(b.files.length))return b.files.length?1:-1;
    const re=/^(.*-)(\d+(?:\.\d+)?)M$/i, left=a.model.match(re),right=b.model.match(re);
    if(left && right && left[1]===right[1])return Number(left[2])-Number(right[2]);
    return a.model.localeCompare(b.model,'en',{numeric:true});
  }
  const rows = partNumbers.map(([model,pid,type,photo]) => ({
    model,pid,type,photo,
    files:catalog.filter(d=>!d.series &&
      (d.packed || d.localPdf ? key(d.model)===key(model) : binding(d)===pid))
   })).sort(sorted);
  // Public products without a structured part number can supply a verified photo,
  // but must not invent an order code or count towards product coverage.
  const photoOnly = new Map([
    ['7306b8437ce1669015dd0ae982cb5199',{pid:'7306b8437ce1669015dd0ae982cb5199',model:'MSDD08-CAT6A-90度',photo:'official-18.webp'}],
    ['987dd0dfb65bc5560442233289cd6e02',{pid:'987dd0dfb65bc5560442233289cd6e02',model:'MSDD90600-90度向下',photo:'official-21.webp'}],
    ['fd79f7f0864149510b120abbb04ad50c',{pid:'fd79f7f0864149510b120abbb04ad50c',model:'MSDD08-USB3.0AA-90度',photo:'official-42.webp'}],
    ['1bf6ccdf2b3ea320074f108ecc09c855',{pid:'1bf6ccdf2b3ea320074f108ecc09c855',model:'MSDD08-有线电视TV',photo:'official-227.webp'}],
  ]);
  const products = new Map();
  for(const p of rows)for(const d of p.files)products.set(d.id,p);
  function productFor(d) { return products.get(d.id) || photoOnly.get(binding(d)); }
  function thumbnail(d) {
    const p=productFor(d);
    return p?'./parts/'+p.photo:(model3D(d)?'./previews/'+d.id+'.webp':null);
  }
  const byLabel=new Map();
  for(const d of catalog) {
    if(d.series)continue;
    if(!byLabel.has(d.model))byLabel.set(d.model,[]);
    byLabel.get(d.model).push(d);
  }
  const documents=Array.from(byLabel,([model,files])=>{
    const product=files.map(productFor).find(Boolean);
    return {model,files,type:product?.type||'图纸',pid:product?.pid,photo:product?.photo};
  }).sort(sorted);
  const index = new Map(rows.map(p=>[key(p.model),p]));
  const exact = text => index.get(aliases.get(key(text)) || key(text));
  const drawings = new Map(documents.map(p=>[key(p.model),p]));
  // Some verified product resources use different printed labels on the PDF
  // and the STEP. Keep their pair together, outside the SKU statistics.
  for(const photo of photoOnly.values()){
    const files=catalog.filter(d=>!d.series&&productFor(d)===photo);
    if(!files.length)continue;
    const ref={...photo,files};
    for(const name of [photo.model,...files.map(d=>d.model)])drawings.set(key(name),ref);
  }
  // Only the SKU's own files qualify. A drawing label without a catalog SKU can
  // be opened by that label, but does not contribute to product coverage.
  const identify = text => exact(text) || drawings.get(key(text));
  const assetNames = {step:'STEP / STP',hole:'开孔图',size:'尺寸图'};
  const availability = new WeakMap();
  function assets(p) {
    if(availability.has(p))return availability.get(p);
    const ref=d=>Boolean(d.packed || d.localPdf);
    const usable=p.files.filter(d=>!legacy08(d)&&!drawingReview.onHold(d))
      .sort((a,b)=>Number(ref(a))-Number(ref(b)));
    const pdf=usable.filter(isDrawing);
    const panel=is08(p.model);
    const conflict=p.files.some(d=>drawingReview.onHold(d)||catalogBores[d.model]);
    const result={
      step:{file:usable.find(model3D)},
      hole:{panel,file:!panel && !conflict ? pdf.find(d=>d.cutout && getSize(d)?.[0]) : null,review:!panel&&conflict},
      size:{file:pdf[0],review:p.files.some(d=>legacy08(d)||drawingReview.onHold(d))}
    };
    for(const [id,a] of Object.entries(result)){
      a.id=id;a.label=assetNames[id];a.ready=Boolean(a.file||a.panel);
      a.reference=Boolean(a.file&&ref(a.file));
      a.state=a.panel?'通用':a.ready?(a.reference?'参考':'可预览'):a.review?'待核':'暂无';
    }
    availability.set(p,result);
    return result;
  }
  function coverage(parts) {
    const totals={};
    for(const id of Object.keys(assetNames)){
      const eligible=parts.map(p=>assets(p)[id]).filter(a=>a.ready);
      totals[id]={available:eligible.length,missing:parts.length-eligible.length,
        reference:eligible.filter(a=>a.reference).length,shared:eligible.filter(a=>a.panel).length};
    }
    return totals;
  }
  function accepts(p,filter){
    if(!filter)return true;
    if(filter==='file'||filter==='request')return Boolean(p.files.length)===(filter==='file');
    const exclude=filter.startsWith('no-'),id=filter.replace(/^no-/,'');
    return Object.hasOwn(assetNames,id)&&assets(p)[id].ready!==exclude;
  }

  // ──────────────────── 型号查找与链接 ────────────────────
  const lookup = (text,source=rows) => {
    const value = loose(text);
    if (!value) return source;
    const first = exact(text);
    if(value==='MSDD08')return source.filter(p=>is08(p.model));
    return source.filter(p=>p===first || loose(p.model)===loose(first?.model||'') || loose(p.model).includes(value) || loose(p.type)===value)
      .sort((a,b)=>Number(b===first)-Number(a===first));
  };
  const official = p => '/products-item?pid='+encodeURIComponent(p.pid)+'&locale=zh-CN';
  const make = (tag,txt,cls) => {
    const node=document.createElement(tag);
    if(txt) node.textContent=txt;
    if(cls) node.className=cls;
    return node;
  };
  function link(txt,href,cls) {
    const a=make('a',txt,cls);a.href=href;
    if(href.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer'}
    return a;
  }
  function image(p) {
    const img=make('img');img.loading='lazy';img.alt='';
    img.src=p.photo?'./parts/'+p.photo:'./previews/'+p.files[0].id+(model3D(p.files[0])?'.webp':'.png');
    img.onerror=()=>{img.hidden=true};return img;
  }
  const format = d => d.packed || d.localPdf ? d.format+' 参考' : d.format;
  const urlFor = (p,doc,focus) => {
    const params=new URLSearchParams({q:p.model});
    if(doc)params.set('file',doc.id);
    if(focus)params.set('format',focus);
    return '/drawings/?'+params;
  };
  function assetLinks(p,actions){
    const group=assets(p);
    const missing=Object.values(group).filter(a=>!a.ready);
    for(const a of Object.values(group)){
      if(!a.ready)continue;
      if(a.panel){
        const btn=make('button','开孔 '+opening08[0]+' mm','docLink');
        btn.type='button';btn.onclick=()=>{trackPart(p);openPanel08()};actions.append(btn);
        continue;
      }
      const text=(a.id==='step'?a.file.format:a.label)+(a.reference?' · 参考':'');
      const linkEl=link(text,urlFor(p,a.file,a.id==='hole'?'hole':''),'docLink');
      linkEl.dataset.preview=a.id;
      linkEl.onclick=e=>{
        if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
        e.preventDefault();trackPart(p);dialog.close();previewAsset(p,a);
      };
      actions.append(linkEl);
    }
    for(const d of p.files){
      if(d.format==='DWG')actions.append(link('DWG',urlFor(p,d),'docLink'));
    }
    if(missing.length){
      const request=link(!p.files.length?(is08(p.model)?'索取外形图':'按此型号索图'):'索取缺图',urlFor(p),'docLink');
      request.onclick=e=>{
        if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
        e.preventDefault();trackPart(p);dialog.close();
        if(p.files.length){requestAssets(p,missing);return}
        q.value=p.model;mode='all';refresh();el('empty').scrollIntoView({block:'start'});
      };
      actions.append(request);
    }
    return missing.map(a=>a.label+' '+a.state).join(' · ');
  }
  const dialog=el('partBrowser'), input=el('partQuery'),category=el('partCategory'),status=el('partStatus');
  let filtered=[],limit=0,showDocs=false;
  function more(){
    const list=el('partList');
    list.querySelector('.nextParts')?.remove();
    for(const p of filtered.slice(limit,limit+24)){
      const row=make('article',null,'partRow');
      const info=make('div',null,'partInfo'),actions=make('div',null,'partLinks');
      info.append(make('strong',p.model),make('small',p.type+' · '+(
        p.model==='MSDD90322-SC'?'仅光纤穿线，无法对接':
        p.model==='AJ828'?'整板外形，开孔另核':
        p.model==='HD0043'?'本体尺寸，未标开孔':
        p.files.some(drawingReview.onHold)?'开孔待核':
        p.files.some(d=>!d.packed&&!d.localPdf)?'已有文件':p.files.length?'装配参考':'本款可索图')));
      if(!showDocs){
        const missing=assetLinks(p,actions);
        if(missing)info.append(make('small',missing,'assetShortage'));
      }else {
        for(const d of [...p.files].sort((a,b)=>Number(model3D(a))-Number(model3D(b)))) actions.append(link(format(d),urlFor(p,d),'docLink'));
      }
      if(p.pid)actions.append(link('官网详情 ↗',official(p),'officialLink'));
      row.append(image(p),info,actions);list.append(row);
    }
    limit+=24;
    if(limit<filtered.length){
      const btn=make('button','再看 '+Math.min(24,filtered.length-limit)+' 款','nextParts');
      btn.onclick=()=>{const n=list.childElementCount-1; more();list.children[n]?.querySelector('a')?.focus({preventScroll:true})};
      list.append(btn);
    }
  }
  function render(){
    const list=el('partList');
    el('showProductParts').setAttribute('aria-pressed',String(!showDocs));
    el('showDrawingParts').setAttribute('aria-pressed',String(showDocs));
    status.hidden=showDocs;
    category.hidden=showDocs;
    input.placeholder=showDocs?'搜图纸上的型号或部件名':'搜完整型号或系列，如 HD0043';
    filtered=lookup(input.value,showDocs?documents:rows).filter(p=>(!category.value||category.value===p.type)&&accepts(p,status.value));
    const withFiles=filtered.filter(p=>p.files.length).length;
    if(showDocs)el('coverage').textContent='按图面标注查找原文件。部分图面名称与官网订货型号不同。';
    else {
      const {step,hole,size}=coverage(filtered);
      el('coverage').textContent='当前可预览 · STEP / STP '+step.available+' 款（含参考 '+step.reference+'） · 开孔图 '+hole.available+' 款（含通用 '+hole.shared+'、参考 '+hole.reference+'） · 尺寸图 '+size.available+' 款（含参考 '+size.reference+'）';
    }
    el('partResults').textContent=showDocs?filtered.length+' 个型号或部件 · '+filtered.reduce((sum,p)=>sum+p.files.length,0)+' 份文件':filtered.length+' 款规格 · '+withFiles+' 款有文件 · '+(filtered.length-withFiles)+' 款可索图';
    list.replaceChildren();list.scrollTop=0;limit=0;
    if(filtered.length) more();
    else {
      const msg=make('p','未找到符合条件的规格。请检查后缀或清除筛选。','noParts');
      if(input.value.trim())msg.append(link('用原型号查图或索图',urlFor({model:input.value.trim()}),'docLink'));
      list.append(msg);
    }
    if(dialog.open){
      const url=new URL(location.href);url.searchParams.set('models',input.value.trim());
      for(const [k,v] of [['category',category.value],['availability',status.value],['group',showDocs?'files':'']]){
        if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);
      }
      try { history.replaceState(null,'',url); } catch { /* Keep the current view if history is unavailable. */ }
    }
  }
  function open(term='',source){
    showDocs=source?.get('group')==='files';
    input.value=term.slice(0,100);
    category.value=showDocs?'':source?.get('category')||'';status.value=showDocs?'':source?.get('availability')||'';
    dialog.showModal();render();
    if(innerWidth>700)input.focus({preventScroll:true});
  }

  // ──────────────────── 浏览与筛选 ────────────────────
  function init(params){
    el('showProductParts').textContent='产品规格 '+rows.length;
    el('showDrawingParts').textContent='图纸型号 '+documents.length;
    function switchView(value){showDocs=value;category.value=status.value='';render()}
    el('showProductParts').onclick=()=>switchView(false);
    el('showDrawingParts').onclick=()=>switchView(true);
    el('partCount').textContent=rows.length;
    for(const t of new Set(rows.map(p=>p.type)))category.add(new Option(t,t));
    el('allModels').onclick=()=>open();
    el('closeParts').onclick=()=>dialog.close();
    dialog.addEventListener('keydown',event=>{
      if(event.key==='Escape' && !event.isComposing){event.preventDefault();dialog.close()}
    });
    dialog.onclose=()=>{
      const url=new URL(location.href);
      for(const k of ['models','category','availability','group'])url.searchParams.delete(k);
      try { history.replaceState(null,'',url); } catch { /* Keep the current view if history is unavailable. */ }
    };
    input.oninput=category.onchange=status.onchange=render;
    el('resetParts').onclick=()=>{input.value=category.value=status.value='';render()};
    if(params.has('models'))open(params.get('models'),params);
  }
  function searchHint(term){
    const b=el('matchedParts'),matches=term?lookup(term):[];
    b.hidden=!matches.length;
    b.textContent='查看相关产品规格（'+matches.length+'） →';
    b.onclick=()=>open(term);
  }
  function missing(term,mode){
    const item=identify(term),box=el('missingPart');box.replaceChildren();box.hidden=!item;
    if(!item)return;
    el('empty').querySelector('h2').textContent=item.files.length?'本款暂无所选格式':'已找到产品，暂缺本款图纸';
    const links=make('div',null,'partLinks');
    for(const d of item.files)if(d.format==='DWG')links.append(link('查看 '+format(d),urlFor(item,d),'docLink'));
    if(item.pid)links.append(link('官网详情 ↗',official(item),'officialLink'));
    const formats=make('nav',null,'assetOptions');
    formats.setAttribute('aria-label','本款资料和索图');
    renderAssets(formats,item,null);
    box.append(image(item),make('strong',item.model),formats,links);
    if(key(item.model)!=='AJ828'){
      el('missingNote').textContent=item.model==='MSDD90341F-2.0AA'?
        '现有两份图纸外形不同，请提供供货批次确认。不要使用 3.0AA 的图纸。':
        item.model==='MSDD08-Cat3'?'旧图中的接口标注存在差异。请核对完整型号、实物接口与供货批次。':
        item.model.startsWith('HD0043-')?
        'HD0043 本体图不能代替此规格的安装图。索图时请确认线长、两端接法和批次。':
        '索图文字已带上完整型号和所需资料。请核对接口、后缀和供货批次。';
    }
  }
  return {init,open,searchHint,missing,exact,identify,assets,coverage,official,format,lookup,binding,productFor,thumbnail};
})();
