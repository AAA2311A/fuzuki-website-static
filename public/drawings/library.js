const byId=id=>document.getElementById(id);
const [q,filters,list,detail,viewport,sheet,surface,hint,save,wide]=
  'q filters list detail viewport sheet surface hint save wide'.split(' ').map(byId);
const model3D=d=>d.format==='STEP'||d.format==='STP';
const size=d=>d.bytes<1e6?Math.round(d.bytes/1000)+' KB':(d.bytes/1e6).toFixed(1)+' MB';

// ──────────────────── 图纸分类与搜索 ────────────────────
function kind(d) {
 if (legacy08(d)) return '系列开孔图';
 if (d.packed) return '装配参考 · ZIP';
 if (d.localPdf) return '装配参考图';
 if (drawingReview.onHold(d)) return (model3D(d)?'三维参考':'原图参考')+' · 开孔待核';
 if (d.series) return '系列外形参考';
 if (d.format==='DWG') return 'CAD 图纸';
 if (model3D(d)) return '三维机械参考';
 return d.cutout?'尺寸及开孔图':'二维尺寸图';
}
const clean=s=>s.normalize('NFKC').toUpperCase().replace(/[\s._‐‑‒–—−()°-]|度/g,'');
const modes={all:d=>true,pdf:isDrawing,hole:d=>hasCutout(d)&&!drawingReview.onHold(d),dwg:d=>d.format==='DWG','3d':model3D};
function matches(d,term) {
 const part=partBrowser.exact(term);
 // Never offer a neighboring SKU or a whole series when this catalog entry is known.
 return part?part.files.includes(d):drawingSearch.matches(d,term);
}
const params=new URLSearchParams(location.search);
let mode=Object.hasOwn(modes,params.get('format'))?params.get('format'):'all';
q.value=(params.get('q')||'').slice(0,100);
const feature='msdd90401s-series';
const order=[...catalog].sort((a,b)=>Number(b.id===feature)-Number(a.id===feature));
let current=null, mesh=null, zoom=1,yaw=-.68,pitch=.55,x=0,y=0,drag=null,frame=0,abort;
let notice;
function toast(t){
 byId('toast').textContent=t;byId('toast').hidden=false;
 clearTimeout(notice);notice=setTimeout(()=>byId('toast').hidden=true,2800);
}

// ──────────────────── 预览与手势 ────────────────────
function draw(){
 frame=0;
 byId('reset').textContent=Math.round(zoom*100)+'%';
 byId('minus').disabled=zoom<=.45;byId('plus').disabled=zoom>=8;
 viewport.classList.toggle('enlarged',zoom>1.01);
 if(!sheet.hidden) sheet.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+zoom+')';
 if(!mesh||surface.hidden||!viewport.clientHeight) return;
 const ratio=Math.min(drag?1:devicePixelRatio||1,1.8,(drag?700:1750)/Math.max(viewport.clientWidth,viewport.clientHeight));
 const w=Math.max(1,Math.round(viewport.clientWidth*ratio)),h=Math.max(1,Math.round(viewport.clientHeight*ratio));
 const rgba=renderMesh(mesh,w,h,yaw,pitch,zoom,x*ratio,y*ratio);
 surface.width=w;surface.height=h;
 surface.getContext('2d').putImageData(new ImageData(rgba,w,h),0,0);
}
function queue(){if(!frame)frame=requestAnimationFrame(draw)}
function reset(){x=y=0;zoom=1;yaw=-.68;pitch=.55;queue()}
function setZoom(target,dx=0,dy=0){
 const next=Math.max(.45,Math.min(8,target));
 x=dx+(x-dx)*next/zoom;y=dy+(y-dy)*next/zoom;zoom=next;queue();
}
function changeFull(full){
 viewport.classList.toggle('full',full);
 clearDrag();
 wide.title=full?'退出全屏':'全屏查看';wide.setAttribute('aria-label',wide.title);
 wide.innerHTML=full?'×':'<svg><use href="#expand"/></svg>';
 if(full)viewport.focus({preventScroll:true});else wide.focus({preventScroll:true});
 queue();
}
wide.onclick=()=>changeFull(!viewport.classList.contains('full'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&viewport.classList.contains('full'))changeFull(false)});
byId('plus').onclick=()=>setZoom(zoom*1.25);
byId('minus').onclick=()=>setZoom(zoom/1.25);
byId('reset').onclick=reset;
byId('flip').onclick=()=>{if(mesh){yaw=(yaw+Math.PI)%(Math.PI*2);queue()}};
byId('turnBack').onclick=reset;
viewport.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.target.closest('.tools,#viewTools'))return;
 e.preventDefault();
 const r=viewport.getBoundingClientRect();setZoom(zoom*Math.exp(-Math.sign(e.deltaY)*.13),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
},{passive:false});
const fingers=new Map();
const pinchDistance=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
function clearDrag(){drag=null;fingers.clear();queue()}
viewport.onpointerdown=e=>{
 if(e.target.closest('.tools,#viewTools')||e.button!==0||fingers.size>=2)return;
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 viewport.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,pan:e.shiftKey||!mesh};
};
viewport.onpointermove=e=>{
 const pt=fingers.get(e.pointerId);
 if(!pt||!drag)return;
 const dx=e.clientX-pt.x,dy=e.clientY-pt.y;
 const dist=fingers.size===2?pinchDistance():0;
 pt.x=e.clientX;pt.y=e.clientY;
 if(fingers.size===2){
  if(dist<1)return;
  const [a,b]=fingers.values(),r=viewport.getBoundingClientRect();
  x+=dx/2;y+=dy/2;
  setZoom(zoom*pinchDistance()/dist,(a.x+b.x)/2-r.left-r.width/2,(a.y+b.y)/2-r.top-r.height/2);
  return;
 }
 if(drag.pan){x+=dx;y+=dy}else{yaw-=dx*.012;pitch+=dy*.012}
 queue();
};
viewport.onlostpointercapture=viewport.onpointercancel=viewport.onpointerup=e=>{
 fingers.delete(e.pointerId);if(!fingers.size)drag=null;queue();
};
viewport.ondblclick=e=>{
 if(e.target.closest('.tools,#viewTools'))return;
 if(zoom>1.01){reset();return}
 const r=viewport.getBoundingClientRect();
 setZoom(2.3,e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
};
viewport.onkeydown=e=>{
 if(e.target!==viewport)return;
 const step={ArrowLeft:[32,0],ArrowRight:[-32,0],ArrowUp:[0,32],ArrowDown:[0,-32]}[e.key];
 if(step){x+=step[0];y+=step[1];queue()}
 else if(e.key==='+'||e.key==='=') setZoom(zoom*1.25);
 else if(e.key==='-')setZoom(zoom/1.25);
 else if(e.key==='0')reset();
 else return;
 e.preventDefault();
};
new ResizeObserver(queue).observe(viewport);

// ──────────────────── 预览地址与产品照片 ────────────────────
function updateURL(){
 const url=new URL(location.href);url.search='';
 if(q.value.trim())url.searchParams.set('q',q.value.trim());
 if(mode!=='all')url.searchParams.set('format',mode);
 if(current)url.searchParams.set('file',current.id);
 try { history.replaceState(null,'',url); } catch { /* Keep the current view if history is unavailable. */ }
}
function updatePhoto(d,product){
 const trigger=byId('productPhoto'),img=trigger.querySelector('img');
 trigger.hidden=true;trigger.onclick=null;
 if(!product)return;
 const src=partBrowser.thumbnail(d),title=product.model;
 trigger.setAttribute('aria-label','放大官网产品图 '+title);
 trigger.title='查看官网产品图 · '+title;
 img.onload=()=>{if(current===d)trigger.hidden=false};
 img.onerror=()=>{trigger.hidden=true};
 img.src=src;
 if(img.complete&&img.naturalWidth)trigger.hidden=false;
 trigger.onclick=()=>{
   byId('photoTitle').textContent=title;
   const full=byId('photoLarge');full.src=src;full.alt=title+' 官网产品图';
   byId('photoSource').href=partBrowser.official(product);
   byId('photoViewer').showModal();
 };
}
const loadMesh=document.createElement('button');
loadMesh.type='button';
loadMesh.id='loadMesh';
loadMesh.style.minHeight='44px';
byId('viewTools').prepend(loadMesh);
function meshTools(state){
 const ready=state==='ready';
 byId('viewTools').hidden=state==='off';
 byId('flip').hidden=byId('turnBack').hidden=!ready;
 loadMesh.hidden=ready;
 loadMesh.disabled=state==='loading';
 loadMesh.textContent=state==='retry'?'重试 3D':state==='loading'?'加载中…':'查看 3D';
}
// Search metrics are only issued for deliberate selections of known part numbers.
// Neither keystrokes, file switches, deep links nor unresolved text become searches.
let lastPartSearch='';

// ──────────────────── 图纸选择与索取 ────────────────────
function trackPart(p){
 if(!p || p.model===lastPartSearch)return;
 lastPartSearch=p.model;
 try{window.FZTrack?.('search',p.model)}catch{}
}
function previewAsset(p,asset){
 if(asset.panel){openPanel08();return}
 if(!asset.file)return;
 if(asset.file!==current || q.value!==p.model){
   q.value=p.model;mode='all';refresh(asset.file.id);
 }
 if(current!==asset.file)return;
 if(asset.id==='hole'){focusSheet(current);return}
 if(asset.id==='step' && surface.hidden && !loadMesh.disabled)loadMesh.click();
 else if(asset.id==='size')reset();
 viewport.scrollIntoView({block:'center'});viewport.focus({preventScroll:true});
}
function requestAssets(p,assets){
 const note='请提供 '+assets.map(a=>a.label+(a.review?'（需核对版次）':'')).join('、')+'，并注明适用型号、供货批次和版次。';
 try{window.FZTrack?.('missing_drawing',p.model)}catch{}
 if(window.FZRequest){
   window.FZRequest({kind:'drawing',items:[{model:p.model,quantity:1}],needs:assets.map(a=>a.id),note});
 }else window.prompt('请复制申请，发送至 hongdian@126.com',p.model+' '+note);
}
function renderAssets(box,p,chosen){
 const group=partBrowser.assets(p);
 box.classList.add('assetOptions');
 for(const a of Object.values(group)){
   const active=Boolean(chosen&&(a.id==='hole'?legacy08(chosen):chosen===a.file));
   const button=document.createElement(a.ready && a.id!=='hole' && !(active&&a.id==='size')?'button':'a');
   button.className='assetOption';
   button.dataset.asset=a.id;button.dataset.state=a.state;
   const caption=document.createElement('strong'),status=document.createElement('span');
   caption.textContent=a.label;
   if(a.ready){
     const format=a.panel?'通用图':a.file.format+(a.reference?' 参考':'');
     const action=a.id==='hole'&&!a.panel?'定位':active&&a.id==='size'?'整页':active?'当前':'查看';
     status.textContent=action+' '+format;
     if(button.tagName==='A'){
       button.href=a.panel?'./cad/MSDD08-panel-cutout.pdf':'./cad/'+a.file.fileName;
       if(a.panel)button.setAttribute('aria-haspopup','dialog');
     }else {
       button.type='button';
       button.disabled=active && !(a.id==='step'&&(innerWidth<=820||navigator.connection?.saveData));
     }
     if(active)button.setAttribute('aria-current','true');
     button.onclick=e=>{
       if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
       e.preventDefault();previewAsset(p,a);
     };
   }else{
     status.textContent=a.state+' · 索取';
     button.href='mailto:hongdian@126.com?subject='+encodeURIComponent('申请富崎图纸 '+p.model+' '+a.label);
     button.setAttribute('aria-haspopup','dialog');
     button.onclick=e=>{e.preventDefault();requestAssets(p,[a])};
   }
   button.append(caption,status);box.append(button);
 }
}
function choose(d){
 current=d;updateURL();abort?.abort();abort=new AbortController();
 detail.hidden=false;byId('empty').hidden=true;
 byId('clear').hidden=!q.value&&mode==='all';
 for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.key===d.id));
 const product=partBrowser.productFor(d);
 updatePhoto(d,product);
 byId('model').textContent=d.model;
 const usePanel=legacy08(d);
 byId('category').textContent=usePanel?'MSDD08 全系列 · 开孔图 PDF':[kind(d),d.format,size(d)].join('  ·  ');
 if(product&&clean(product.model)!==clean(d.model)) byId('category').textContent+=' · '+product.model;
 const zip=stepZips[d.id];
 if(d.remote && zip && zip.sha256===d.sha256){
  const link=document.createElement('a');
  link.className='compactDownload';link.href='./packs/'+d.id+'.zip';link.download=d.id+'.zip';
  link.textContent='下载 ZIP · '+size(zip);
  link.title='解压后得到相同的 '+d.format+' 原文件';
  byId('category').append(link);
 }
 drawingReview.show(d);
 byId('note').textContent=usePanel?'通用图仅标注面板开孔。产品外形请查阅历史原图。':d.note;showMeasures(d);
 const related=byId('related');related.replaceChildren();
 const variants=byId('variants');variants.replaceChildren();
 const identified=product?.files?product:partBrowser.identify(d.model);
 const sku=!d.series && identified?.files.includes(d) ? identified : null;
 const peers=sku?sku.files:catalog.filter(r=>(r.model===d.model||(product&&product.pid===partBrowser.productFor(r)?.pid))&&Boolean(r.series)===Boolean(d.series)).sort((a,b)=>Number(model3D(a))-Number(model3D(b)));
 variants.classList.remove('assetOptions');
 variants.hidden=!sku && peers.length<=1;
 detail.classList.toggle('photoPair',!sku && !!product && peers.length===2 && !peers.some(p=>p.packed||p.localPdf));
 const listed=new Set();
 if(sku){
   renderAssets(variants,sku,d);
   for(const a of Object.values(partBrowser.assets(sku)))if(a.file)listed.add(a.file);
 }
 for(const other of peers){
  if(listed.has(other)||sku&&(legacy08(other)||drawingReview.onHold(other)))continue;
  const b=document.createElement('button');
  b.textContent=other===d?'当前 '+partBrowser.format(d):'查看 '+partBrowser.format(other);
  b.setAttribute('aria-pressed',String(other===d));b.disabled=other===d;
  b.onclick=()=>{
    if(!modes[mode](other))mode='all';
    if(!matches(other,q.value))q.value=d.model;
    refresh(other.id);
  };
  variants.append(b);
 }
 const info=byId('priorityNote');
 const urgent=usePanel||drawingReview.onHold(d)||catalogBores[d.model]||
   ['MSDD90401S-CAT5E','MSDD90322-SC','MSDD90325-CAT6-PCB','AJ828','A828','MSDD90325-2USB3.0AA-0.5M'].includes(d.model);
 info.hidden=!urgent && d.model!=='HD0043' && !d.packed&&!d.localPdf;
 info.classList.toggle('warning',!!urgent&&!usePanel);
 info.textContent=d.model==='HD0043'?'USB 转接器本体图 · 不适用于 HD0043-1M 线缆':byId('revisionNote').textContent;
 byId('revisionNote').hidden=!info.hidden && d.model!=='HD0043';
 if(d.model==='HD0043'){
  const b=document.createElement('button');b.textContent='查看 '+partBrowser.lookup('HD0043').length+' 种规格 →';b.onclick=()=>partBrowser.open('HD0043');info.append(b);
 }
 byId('note').hidden=d.model==='HD0043';
 byId('fullName').textContent=usePanel?'MSDD08 · 通用开孔图':d.model+' · '+d.format;
 if(usePanel){
  const a=document.createElement('a');a.id='legacyOriginal';
  a.textContent='历史原图 PDF · 仅供核对外形';a.href='./cad/'+d.fileName;
  a.download='历史原图-仅供核对外形-'+d.fileName;related.append(a);
 }else if(d.source&&!d.remote){
  const a=document.createElement('a');a.textContent='富崎官网原文件 ↗';a.href=d.source;a.rel='noopener noreferrer';a.target='_blank';related.append(a)
 }
 if(product){
  const a=document.createElement('a');a.textContent='官网产品详情 ↗';a.href=partBrowser.official(product);a.target='_blank';a.rel='noopener noreferrer';related.append(a)
 }
 const consult=document.createElement('a');
 consult.textContent='邮件咨询工程师 ↗';
 const subject='富崎图纸核对 · '+d.model;
 const reference=new URL('./',location.href).href+'?file='+encodeURIComponent(d.id);
 const body=[subject+' · '+d.format,reference,byId('revisionNote').textContent,'请确认适用范围、开孔与当前供货图号。'].join('\n');
 consult.href='mailto:hongdian@126.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 related.append(consult);
 const faq=byId('drawing-faq');faq.replaceChildren();
 const faqModel=d.id==='fz-ces-bes-16-pdf' && d.model==='CES-BES 16' ? 'CES-BES16' : d.model;
 if(!d.series) fzProductFaq.append(faq, faqModel);
 related.hidden=!related.childElementCount;
 save.href=d.remote && zip && zip.sha256===d.sha256 ? './packs/'+d.id+'.zip' : d.remote?d.source:'./cad/'+d.fileName;
 if(d.remote && zip && zip.sha256===d.sha256){save.removeAttribute('target');save.download=d.id+'.zip'}
 else if(d.remote){save.removeAttribute('download');save.target='_blank';save.rel='noopener noreferrer'}
 else{save.removeAttribute('target');save.download=d.fileName}
 save.lastChild.textContent=(d.remote && zip && zip.sha256===d.sha256?'下载 ZIP · ':d.remote?'官网下载 ':'下载 ')+d.format;
 if (drawingReview.onHold(d)) save.lastChild.textContent='下载参考 '+d.format;
 if(d.packed)save.lastChild.textContent='下载 STEP 压缩包';
 if(d.localPdf)save.lastChild.textContent='下载参考 PDF';
 if(drawingReview.oldCat5e(d)){
  save.lastChild.textContent='下载旧图 · 第 1 版';
  save.download='MSDD90401S-CAT5E-旧图-第1版-仅供参考.pdf';
 }
 if(usePanel){
  save.href='./cad/MSDD08-panel-cutout.pdf';save.download='MSDD08-panel-cutout.pdf';
  save.lastChild.textContent='下载开孔图';
 }
 meshTools('off');
 loadMesh.onclick=null;
 mesh=null;clearDrag();surface.hidden=true;sheet.hidden=false;
 sheet.alt=d.model+' '+kind(d);
 sheet.classList.toggle('fallback',model3D(d));
 sheet.classList.toggle('dwg',d.format==='DWG');
 sheet.src=usePanel?'./previews/MSDD08-panel-cutout.png':'./previews/'+d.id+(model3D(d)?'.webp':'.png');
 reset();
 if(!model3D(d)){hint.textContent=d.format==='DWG'?'DWG 内嵌缩略图':(innerWidth<=820?'双击或双指放大':'拖动平移 · 双击放大');return}
 const {signal}=abort;
 loadMesh.onclick=()=>fetchMesh(d,signal);
 if(innerWidth<=820||navigator.connection?.saveData){
   hint.textContent='静态预览 · 双指缩放';
   meshTools('preview');
   return;
 }
 return fetchMesh(d,signal);
}

// ──────────────────── 三维加载与列表刷新 ────────────────────
async function fetchMesh(d,signal){
 if(signal.aborted||current!==d)return;
 meshTools('loading');
 hint.textContent='正在加载三维模型';
 try {
   const res=await fetch('./previews/'+d.id+'.bin',{signal});
   if(!res.ok)throw Error('文件不可用');
   const data=await res.arrayBuffer();
   if(signal.aborted)return;
   mesh=unpack(data);surface.hidden=false;sheet.hidden=true;
   meshTools('ready');
   surface.setAttribute('aria-label',d.model+' 可旋转三维模型');
   hint.textContent=innerWidth<=820?'拖动旋转 · 双指缩放':'拖动旋转 · 滚轮缩放';queue();
 }catch(e){if(!signal.aborted){meshTools('retry');hint.textContent='静态预览 · 可下载原件'}}
}
function refresh(prefer){
 const requested=prefer?catalog.find(d=>d.id===prefer):null;
 const missing=Boolean(prefer&&!requested);
 if(requested&&(!modes[mode](requested)||!matches(requested,q.value))){mode='all';q.value=''}
 const term=q.value.trim();
 const items=order.filter(d=>modes[mode](d)&&matches(d,term))
   .sort((a,b)=>(drawingSearch.rank(a,term)-drawingSearch.rank(b,term))||Number(!!a.packed)-Number(!!b.packed));
 partBrowser.searchHint(term);
 for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 byId('count').textContent=items.length+' 份文件';
 for(const b of byId('quick').children)b.setAttribute('aria-pressed',String(q.value===b.value));
 byId('clear').hidden=!missing&&!q.value&&mode==='all';
 list.replaceChildren();list.scrollTop=0;
 const showEmpty=missing||!items.length;
 const empty=byId('empty');
 empty.hidden=!showEmpty;detail.hidden=showEmpty;
 if(showEmpty){
   abort?.abort();mesh=null;current=null;
   if(!missing)updateURL();
   empty.querySelector('h2').textContent=missing?'此链接对应的文件暂不可用':'暂未收录对应文件';
   const match=missing?null:partBrowser.exact(term);
   drawingReview.missing(match?.model||term,mode,missing?prefer:'',match&&match.model.toUpperCase()!==term.toUpperCase()?term:'');
   partBrowser.missing(missing?'':term,mode);
   const panel=byId('emptyOpening');
   panel.hidden=true;panel.replaceChildren();
   if(!missing&&is08(match?.model||term)){
    byId('count').textContent='1 份通用开孔图 · 暂无独立文件';
    empty.querySelector('h2').textContent='MSDD08 系列通用开孔图';
    panelSummary08(panel);
    if(match?.model!=='MSDD08-Cat3')byId('missingNote').textContent='暂缺该规格的独立图纸。外形、接口或装配尺寸可另行索取。';
   }
   if(match && match.model.toUpperCase()!==term.toUpperCase())byId('missingNote').append(' 原始搜索词为 '+term+'。');
 }
 for(const d of items){
   const b=document.createElement('button');b.dataset.key=d.id;
   b.innerHTML='<span class="fileicon '+(model3D(d)?'':d.format==='DWG'?'dwgicon':'pdf')+'"><svg><use href="'+(model3D(d)?'#cube':'#file')+'"/></svg></span>'+
   '<span><strong>'+d.model+'</strong><small>'+d.format+' · '+kind(d)+'</small></span><i>'+(legacy08(d)?'通用':size(d))+'</i>';
   const thumbnail=partBrowser.thumbnail(d);
   if(thumbnail){
    const icon=b.firstElementChild,img=document.createElement('img');
    img.alt='';img.loading='lazy';img.decoding='async';img.className='partThumb';
    img.onerror=()=>img.replaceWith(icon);icon.replaceWith(img);img.src=thumbnail;
   }
   b.onclick=()=>{choose(d);if(!d.series)trackPart(partBrowser.productFor(d)||partBrowser.identify(d.model));if(matchMedia('(max-width:820px)').matches)detail.scrollIntoView({block:'start'})};
   list.append(b);
 }
 if(showEmpty)return;
 const selected=requested||items[0];choose(selected);
 if(prefer&&innerWidth>820){const b=list.querySelector('[aria-pressed=true]');list.scrollTop=b.getBoundingClientRect().top-list.getBoundingClientRect().top}
}
filters.onclick=e=>{const b=e.target.closest('button');if(!b)return;mode=b.dataset.mode;refresh()};
q.oninput=()=>{if(!q.value.trim())lastPartSearch='';refresh()};
byId('search').onsubmit=e=>{
 e.preventDefault();
 const request=q.value.trim().match(/^(.+?)\s+(STEP|STP|3D|开孔图?|尺寸图|PDF)$/i);
 const p=partBrowser.identify(request?.[1]||q.value.trim());
 if(request&&p){
   const requested=request[2].toUpperCase();
   const asset=partBrowser.assets(p)[requested.startsWith('开孔')?'hole':/^(尺寸图|PDF)$/.test(requested)?'size':'step'];
   q.value=p.model;
   mode=asset.ready?'all':{step:'3d',size:'pdf',hole:'hole'}[asset.id];
   refresh(asset.file?.id);
   trackPart(p);
   if(asset.ready){previewAsset(p,asset);return}
 }else{refresh();trackPart(p)}
 if(innerWidth<=820)(current?detail:byId('empty')).scrollIntoView({block:'start'});
};
byId('clear').onclick=()=>{q.value='';mode='all';lastPartSearch='';refresh()};
byId('guide').onclick=()=>byId('info').showModal();
byId('copy').onclick=async()=>{
 const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('file',current.id);
 try{await navigator.clipboard.writeText(url.href);toast('已复制图纸链接。')}catch{window.prompt('复制图纸链接',url.href)}
};
const labeled=new Set(catalog.filter(d=>!d.series).map(d=>d.model));
byId('stats').textContent=labeled.size+' 个型号或部件 · '+catalog.filter(isDrawing).length+' PDF · '+catalog.filter(modes.dwg).length+' DWG · '+catalog.filter(model3D).length+' 三维';
byId('searchExample').onclick=()=>{q.value='MSDD90325 Ø24 PDF';mode='all';refresh()};
 for(const v of ['MSDD08','MSDD90325','MSDD90341','MSDD90401','X5RJ45','KJ118','CES-BES']){
  const b=document.createElement('button');b.value=v;b.textContent=v;
  b.onclick=()=>{q.value=q.value===v?'':v;mode='all';refresh()};byId('quick').append(b)
 }
 initDimensions();
const initialFile=params.get('file');
const retired=/^fuzuki-2026-p\d+$/.test(initialFile);
refresh(retired?null:initialFile);partBrowser.init(params);
if(retired)toast('此页已下线，请按型号查找工程图纸。');
