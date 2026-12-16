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
    ['fz-08-8-hdmi-pdf',['d94da2c4f00f9b0f9fb4372c2cdc4ef71b507792077e1ef21d3b5a1c00c63d55','32458a75-1d71-81e5-85e6-9f6cd4393166']],
    ['fz-08-8-hdmi-stp',['3895ce76e76360b4cbe15bc12d7142f18d79ad91667533883cb296d66118be29','32458a75-1d71-81e5-85e6-9f6cd4393166']],
    ['fz-08-7-type-c-pdf',['d325f94b5acd4f7e11ecf95d3d834e810d41d8ed044047d976c7a56b56bcdfd1','d7829aa7-bb99-8cc4-96ab-5c8cd8b96642']],
    ['fz-08-7-type-c-stp',['5551560a157c7a7fffb475490fb14606d8cea3d815cf80617e7e799a5e2bd24a','d7829aa7-bb99-8cc4-96ab-5c8cd8b96642']],
    ['fz-bes16-step',['f212e41e85c0d3361558be2366201945eb6de87c11f7ba03190e1ca98fb7bc97','15845601-c6fa-862b-8bc2-52f14158961a']],
    ['fz-bes10-stp',['aa934b71866fdf6762e6488b19baafdd970c31b7454cc28ca0c6c608f68c2995','da3b60a4-c433-8cb8-ade3-00622f230dbf']],
    ['fz-msdd08-cat6a-90-pdf',['8438af1ed3097fe07b993d07cfc9acf32aa1cbced4925b69a2a90926beaf897a','a678e519-401d-8cce-a599-6b457f6b5ce4']],
    ['fz-msdd08-cat6a-90-stp',['64e0c83d8c5edd27582e450db9094987bfd33646b8a31a8294a76c9d11694446','a678e519-401d-8cce-a599-6b457f6b5ce4']],
    ['msdd90600-90-reference',['d1c245a300a5ed2600daac3b9b76b05f05ebb3f071a3b2b8a70db53a249d7bb3','6bb243c1-e3d4-86a0-9cc6-3654dca89968']],
    ['fz-msdd08-90-usb3-0-pdf',['45a33620680d8f1f550f990007000e532c390f07dd77a192237bfe24a0454b66','f5a02449-0c5c-8223-97c5-743e034936a7']],
    ['fz-08-20-usb3-0-90-stp',['6a6fa42e51ec7d8f329a0988cf2452825eff2909db1e9487122290a3204d5409','f5a02449-0c5c-8223-97c5-743e034936a7']],
    ['fz-08-12-tv-pdf',['9ce7f71c6b358df8fd680d20b521cfd2adb53a42298ee1bd8a982b1adf21aab0','b0951df3-8ce1-8130-98b7-a2e31e39c6b2']],
    ['fz-08-12-tv-stp',['44167656734f09f8b7763e5059899b5a402c2d1a73f1532b757890ac50608222','b0951df3-8ce1-8130-98b7-a2e31e39c6b2']],
    ['fz-msdd08-usb-ab-pdf',['82326ef38e9d9656867d4304e961e0f83344913f966ed03bfbe5b1ead46ef222','fec6e802-9273-881e-a0b4-dc63605e1ecf']],
    ['fz-msdd08-usb-ab-stp',['3b4be7761fa4f840cce549bb5aac2a2938ca298c5ac25b6077e8039d65c46f17','fec6e802-9273-881e-a0b4-dc63605e1ecf']],
    ['fz-msdd90325-typec-stp',['60b4fe66d5d763a34e1068a393831269cc663065840c05495c64a470b39fb568','0f94e67a-a158-8531-9425-38beb15bbfd9']]
  ]);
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
    ['a678e519-401d-8cce-a599-6b457f6b5ce4',{pid:'a678e519-401d-8cce-a599-6b457f6b5ce4',model:'MSDD08-CAT6A-90度',photo:'official-18.webp'}],
    ['6bb243c1-e3d4-86a0-9cc6-3654dca89968',{pid:'6bb243c1-e3d4-86a0-9cc6-3654dca89968',model:'MSDD90600-90度向下',photo:'official-21.webp'}],
    ['f5a02449-0c5c-8223-97c5-743e034936a7',{pid:'f5a02449-0c5c-8223-97c5-743e034936a7',model:'MSDD08-USB3.0AA-90度',photo:'official-42.webp'}],
    ['b0951df3-8ce1-8130-98b7-a2e31e39c6b2',{pid:'b0951df3-8ce1-8130-98b7-a2e31e39c6b2',model:'MSDD08-有线电视TV',photo:'official-227.webp'}],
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
  const urlFor = (p,doc) => './?'+new URLSearchParams(doc?{file:doc.id}:{q:p.model});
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
      if(is08(p.model)){
        const btn=make('button','开孔 '+opening08[0]+' mm','docLink');
        btn.type='button';btn.onclick=openPanel08;actions.append(btn);
      }
      if(p.files.length){
        for(const d of [...p.files].sort((a,b)=>Number(model3D(a))-Number(model3D(b)))) actions.append(link(format(d),urlFor(p,d),'docLink'));
      }else actions.append(link(is08(p.model)?'索取外形图':'按此型号索图',urlFor(p),'docLink'));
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
    filtered=lookup(input.value,showDocs?documents:rows).filter(p=>(!category.value||category.value===p.type)&&
      (!status.value||Boolean(p.files.length)===(status.value==='file')));
    const withFiles=filtered.filter(p=>p.files.length).length;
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
      history.replaceState(null,'',url);
    }
  }
  function open(term='',source){
    showDocs=source?.get('group')==='files';
    input.value=term.slice(0,100);
    category.value=showDocs?'':source?.get('category')||'';status.value=showDocs?'':source?.get('availability')||'';
    dialog.showModal();render();
    if(innerWidth>700)input.focus({preventScroll:true});
  }
  function init(params){
    const linked=rows.filter(p=>p.files.length).length;
    el('showProductParts').textContent='产品规格 '+rows.length;
    el('showDrawingParts').textContent='图纸型号 '+documents.length;
    function switchView(value){showDocs=value;category.value=status.value='';render()}
    el('showProductParts').onclick=()=>switchView(false);
    el('showDrawingParts').onclick=()=>switchView(true);
    el('partCount').textContent=rows.length;
    el('coverage').textContent='已有 '+linked+' 款产品规格能直接查看对应文件。其他图纸可按图面型号查找。';
    for(const t of new Set(rows.map(p=>p.type)))category.add(new Option(t,t));
    el('allModels').onclick=()=>open();
    el('closeParts').onclick=()=>dialog.close();
    dialog.addEventListener('keydown',event=>{
      if(event.key==='Escape' && !event.isComposing){event.preventDefault();dialog.close()}
    });
    dialog.onclose=()=>{
      const url=new URL(location.href);
      for(const k of ['models','category','availability','group'])url.searchParams.delete(k);
      history.replaceState(null,'',url);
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
    const item=exact(term),box=el('missingPart');box.replaceChildren();box.hidden=!item;
    if(!item)return;
    el('empty').querySelector('h2').textContent=item.files.length?'本款暂无所选格式':'已找到产品，暂缺本款图纸';
    const links=make('div',null,'partLinks');
    for(const d of item.files)links.append(link('查看 '+format(d),urlFor(item,d),'docLink'));
    links.append(link('官网详情 ↗',official(item),'officialLink'));
    box.append(image(item),make('strong',item.model),links);
    if(key(item.model)!=='AJ828'){
      el('missingNote').textContent=item.model==='MSDD90341F-2.0AA'?
        '现有两份图纸外形不同，请提供供货批次确认。不要使用 3.0AA 的图纸。':
        item.model==='MSDD08-Cat3'?'旧图中的接口标注存在差异。请核对完整型号、实物接口与供货批次。':
        item.model.startsWith('HD0043-')?
        'HD0043 本体图不能代替此规格的安装图。索图时请确认线长、两端接法和批次。':
        '索图文字已带上完整型号和所需资料。请核对接口、后缀和供货批次。';
    }
  }
  return {init,open,searchHint,missing,exact,official,format,lookup,binding,productFor,thumbnail};
})();
