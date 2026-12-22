// Each entry belongs only to its exact PDF. Coordinates are fractions of the whole sheet.
const dimensions={
 'MSDD90401S-CAT5E':[30,'','未单列','M30 × 1.5，螺纹段长 13。旧图板厚 ≤5，现款 ≤6，加工以工程签核图为准。',[.23,.66,.27]],
 'MSDD90401S-CAT6A':[30,'','未单列','M30 × 1.5，螺纹段长 13',[.33,.68,.26]],
 'MSDD90401S-CAT6A-PN':[30,'','未单列','后端 Ø27.7，外缘 Ø39.5，限 PN 款',[.23,.67,.27]],
 'MSDD90401M-CAT5E':[28,'+0.1 / 0','单平面，高 26.6','M28 × 1.5，板厚 ≤4.5',[.30,.74,.34]],
 'MSDD228-CAT6':[22.5,'+0.5 / 0','两平面间距 17.5','M22.5 × 1',[.35,.63,.42]],
 'MSDD90325L-CAT6A':[24,'','四平面，宽高 23.1 × 23.1','M23.7 × 1.5，螺纹段长 16',[.37,.64,.46]],
 'MSDD90325L-USB3.0AA':[24,'','四平面，宽高 23.1 × 23.1','M23.7 × 1.5，螺纹段长 16',[.32,.61,.46]],
 'MSDD90600-1':[20.8,'','单平面，宽高 19.2 × 20.8','线缆外径 ≤7.0，仅限 -1 款',[.29,.64,.43]],
 'HD0043':[null,'','未标开孔','本体 37.5 × 40 × 13.5，安装孔中心距 30',[.39,.28,.50]]
};
// Panel only. FUZUKI 20250506 rev.2, cross-checked against the official
// MSDD08 product specifications and Chinese catalogue p.15. No geometry inheritance.
const opening08=Object.freeze(['18.3 × 22.9','','2 × Ø4，中心距 29','网口、USB、HDMI、光纤等共用']);
const names08=new Set(['08-8 HDMI','08-7 TYPE C','08-12 TV','08-20 USB3.0 90°']);
function is08(value){
 const name=String(value?.model??value??'').normalize('NFKC').trim().toUpperCase().replace(/[‐‑‒–—−]/g,'-');
 return /^MSDD08(?:$|[-_\s]|CAT|USB|HDMI|TYPE|LC|SC|ST|TV)/.test(name)||names08.has(name);
}
const oldSheets08=new Set(['fz-msdd08-cat6-pdf','fz-msdd08-cat6a-pdf','fz-08-8-hdmi-pdf']);
const legacy08=d=>oldSheets08.has(d.id);
const hasCutout=d=>is08(d)||!!d.cutout;
function openPanel08(){byId('panel08').showModal()}
function panelSummary08(box){
 box.hidden=false;
 box.innerHTML='<div><strong>通用开孔 '+opening08[0]+' mm</strong><span>安装孔 '+opening08[2]+' mm</span></div><button type="button" class="dimLink">查看开孔图</button>';
 box.querySelector('button').onclick=openPanel08;
}
// Measurements belong to these PDF revisions only. Never inherit them via a similar SKU.
const referenceBores={
 'ref-msdd90322-hdmi':[22,'','未单列','HDMI · 19 针，板厚 ≤8，螺纹长 13',[.22,.728,.36]],
 'ref-msdd90322-sc':[22,'','未单列','穿线孔，板厚 ≤8，螺纹长 12',[.22,.728,.36]]
};
const catalogBores={'MSDD90325L-CAT6A':'25','MSDD90325L-USB3.0AA':'25','MSDD90600-1':'21 (+1)'};
function versionNote(d){
 const val=catalogBores[d.model];
 return val?'<small class="dimWarning">目录开孔 '+val+' mm，与图纸有差异。加工前请按供货版本核实。</small>':'';
}
const rect=(w,h,t,pattern,note,pos)=>[w+' × '+h,t,pattern,note,pos];
const data25=pos=>[24,'','四平面，宽高 23.1 × 23.1','圆孔与止转孔两种方案',pos];
const dataMini=pos=>rect(42.5,59,'','两边公差 +1 / 0','圆角上限请核对图纸',pos);
const dataPanel=pos=>rect(55,90.5,'','两边公差 +0.5 / 0','圆角最大 R2',pos);
const brush=(w,p,pos)=>rect(w,36,'','4 × Ø5.8，孔距 '+p+' × 32','矩形窗口另配四个固定孔',pos);
Object.assign(dimensions,{
 'MSDD90325-CAT6A':data25([.29,.665,.47]),'MSDD90325-USB2.0AA-PCB':data25([.30,.66,.48]),'MSDD90325-TYPEC':data25([.29,.66,.49]),
 'MSDD90341-2.0':[22,'','未单列','带电缆系列，另有图片标注不同高度，请核对版本',[.27,.79,.24]],
 'MSDD90341-3.0':[22,'','未单列','带电缆系列，按表核对线长',[.26,.78,.24]],
 'MSDD228-CAT5E':[22.5,'','两平面间距 17','限 CAT5E 后缀',[.32,.65,.42]],
 'CES-BES 16':brush(86,103,[.30,.712,.37]),
 'P-11110-808':dataPanel([.38,.71,.28]),'A828':dataPanel([.335,.57,.25]),
 'M0111':dataMini([.40,.795,.22]),'M1000':dataMini([.39,.797,.22]),
 'X5RJ45-CAT6A':[22.2,'','双平面间距 20.65','图示为止转开孔，Ø29 为外形尺寸',[.17,.83,.26]],
 'MSDD30581':rect(69.3,98.5,'','两边公差 +0.5 / 0','圆角最大 R2',[.38,.80,.24]),
 'KJ118 全金属框架':rect(52,91,'','详见图面','仅限框架图所示版本',[.46,.77,.245]),
 'MSDD90341F-3.0AA':[22,'±0.2','未单列','限 3.0AA 后缀',[.30,.64,.29]],
 'CES-BES 24':brush(112,130,[.29,.71,.4]),'CES-BES 10':brush(65,83,[.27,.715,.31])
});
function isDrawing(d){return d.format==='PDF'}
function getSize(d){return is08(d)?opening08:isDrawing(d)?(d.localPdf?referenceBores[d.id]:dimensions[d.model]):undefined}
const rectangular=r=>String(r?.[0]).includes('×');
function filterKey(r){return rectangular(r)?'rect':String(r[0])}
function bore(r){return rectangular(r)?r[0]:r[0]?'Ø'+r[0]+(r[1]?' '+r[1]:''):'仅外形'}
async function focusSheet(d){
 if(is08(d))return openPanel08();
 try{await sheet.decode()}catch{if(current===d)toast('预览暂不可用，请下载 PDF 原件');return}
 if(current!==d||!sheet.offsetWidth||!sheet.offsetHeight)return;
 const [cx,cy,width]=d.focus||getSize(d)[4];
 zoom=Math.min(8,viewport.clientWidth*.86/(sheet.offsetWidth*width),viewport.clientHeight*.8/(sheet.offsetHeight*(d.cutout ? .30 : .45)));
 x=(.5-cx)*sheet.offsetWidth*zoom;y=(.5-cy)*sheet.offsetHeight*zoom;queue();
 viewport.scrollIntoView({block:'center'});viewport.focus({preventScroll:true});
}
function showMeasures(d){
 const box=byId('measures'),r=getSize(d);
 box.hidden=!r;box.replaceChildren();if(box.hidden)return;
 if(is08(d))return panelSummary08(box);
 const label=r[0]?'放大开孔图':'放大尺寸图';
 const desc='<strong>'+(r[0]?'图纸开孔 '+bore(r)+' mm':'本体尺寸 · mm')+'</strong>'+(r[2]!=='未单列'&&r[0]?'<span>'+(rectangular(r)?'安装标注':'止转孔')+' · '+r[2]+' mm</span>':'')+'<span>'+r[3]+' <small>（尺寸单位 mm）</small></span>'+versionNote(d);
 box.innerHTML='<div>'+desc+'</div><button class="dimLink">'+label+'</button>';
 box.querySelector('button').onclick=()=>focusSheet(d);
}
function initDimensions(){
 const docs=[{model:'MSDD08 全系列'},...catalog.filter(d=>!is08(d)&&getSize(d))].sort((a,b)=>(parseFloat(getSize(a)[0])||999)-(parseFloat(getSize(b)[0])||999));
 const chips=byId('sizeFilters'),rows=byId('sizeList');
 function filterSize(value){
  for(const b of chips.children)b.setAttribute('aria-pressed',String(b.value===value));
  rows.replaceChildren();
  for(const d of docs){
   const r=getSize(d);
   if(value&&value!==filterKey(r))continue;
   const row=document.createElement('div');row.className='dimGrid dimRow';
   row.innerHTML='<strong>'+d.model+(d.localPdf?' · 参考':'')+'</strong><b>'+bore(r)+'</b><span>'+r[2]+'</span><span>'+r[3]+versionNote(d)+'</span><button class="dimLink" aria-label="定位图面 '+d.model+'">定位图面</button>';
   if(is08(d)){
    const button=row.querySelector('button');
    button.textContent='通用开孔图';button.setAttribute('aria-label','查看 MSDD08 全系列通用开孔图');
    button.onclick=openPanel08;
   }else row.querySelector('button').onclick=()=>{q.value='';mode='pdf';try { history.replaceState(null,'',location.pathname); } catch { /* Keep the current view if history is unavailable. */ }refresh(d.id);focusSheet(d)};
   rows.append(row);
  }
 }
 for(const v of ['','rect',...new Set(docs.map(d=>getSize(d)[0]).filter(Number.isFinite)),'null']){
  const b=document.createElement('button');b.value=v;b.textContent=v==='null'?'仅外形':v==='rect'?'矩形开孔':v?'Ø'+v:'全部';
  b.onclick=()=>filterSize(b.value);chips.append(b);
 }
 filterSize('');
}
