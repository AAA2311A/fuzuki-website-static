'use strict';
const families=[
 ['RJ45 网口',0,'原来的网口开孔能沿用吗？','先量开孔和板厚，再核对传输等级。MSDD228-CAT5E 和 MSDD228-CAT6 标有 22.5 mm 开孔。MSDD90325L 的 L 表示加长螺纹，带 PCB 后缀的版本还要确认背面接线。','开孔尺寸、板厚、屏蔽要求、背面接线'],
 ['数据转接',24,'背面是插座，还是一段引线？','HD0030-00 和 HD0043-00 都是无引线的母转母，前者为 USB 3.0，后者为 USB 2.0。HDMI、LC 和 USB 分属不同接口，需看清正反两面。','两端接口、公母方向、传输版本、安装深度'],
 ['带线连接',80,'同一系列怎么选线长？','MSDD90600-20CM 是 0.2 米，100CM 是 1 米。MSDD90331-3.0-0.5m 中的 3.0 表示 USB 版本，最后的 0.5m 才是线长。量线时要沿实际走线路径。','线长、两端接口、出线方向、柜内余量'],
 ['组合面板',29,'把面板上每个接口都数清楚','MSDD30630 是双 USB 配网口，MSDD30757 是双网口配双 USB。需要串口时再看 A828 或 MSDD30673，核对电源、串口及防护盖的空间。','面板开孔、网口和 USB 数量、电源制式、串口类型'],
 ['小型面板',35,'外形相似，后缀差在哪里？','M0117、M0118、M0119 都列有网口和 USB，另一个接口分别为 Type-C、HDMI 和 DP。拍一张正面照，再补一张背面接线照，便于逐项核对。','开孔、第三接口、背面接线和插头净空'],
 ['电源插座',97,'出口设备先确认插头制式','K4500001 为德标单网口，K4500004 为德标双网口。英标要看 K452 系列，美标要看 K454 系列。请按设备铭牌核对额定参数和接地要求。','目的国、插头制式、额定电压与电流、接地和网口数量']
];
// Catalog 20250506 second edition, panel cutout only. Do not extend to KMSDD08.
const commonCutout=p=>/^MSDD08(?:-|$)/i.test(p.code);
const pool=window.parts.map(p=>commonCutout(p)
  ? {...p,specs:{...p.specs,'开孔参考':'18.3 × 22.9 mm','安装孔':'2 × Ø4 mm，上下中心距 29 mm'}}
  : p);
const selected=new Set();
let family=0,shown=4;
const photo=p=>{const im=elem('img','');im.src=p.pic;im.alt=p.code;im.loading='lazy';im.width=180;im.height=132;return im};
const pickPart=i=>pool.find(p=>p.i===i);
function findParts(q){
 const terms=q.trim().split(/\s+/).map(clean).filter(Boolean);
 return terms.length?pool.filter(p=>terms.every(t=>[p.code,p.desc,families[p.g][0],...Object.values(p.specs),p.code.startsWith('MSDD90600-')?'网口 RJ45':''].some(field=>clean(field).includes(t)))):[];
}
function filterParts(q){
 $('partsFilter').value=q;shown=4;renderParts();
}
$('intro').textContent='浏览 '+pool.length+' 款富崎实物，最多选 3 款对比。跨品牌互换请以工程核对结果为准。';
families.forEach(([label,id],i)=>{
 const b=elem('button','','family');
 const info=elem('span','');info.append(elem('b',label),elem('small',pool.filter(p=>p.g===i).length+' 款'));
 const img=photo(pickPart(id));img.alt='';b.append(img,info);b.onclick=()=>{family=i;filterParts('')};$('families').append(b);
});
function renderParts(){
 const q=$('partsFilter').value.trim(), subset=q?findParts(q):pool.filter(p=>p.g===family);
 const group=families[family];
 Array.from($('families').children).forEach((b,i)=>b.setAttribute('aria-pressed',!q&&i===family));
 $('topic').textContent=q?'全部类别中找到 '+subset.length+' 款':group[2];
 $('tip').textContent=q?'输入完整后缀可缩小范围。选择上方分类可恢复浏览。':group[3];
 const wrap=$('choices');wrap.replaceChildren();
 for(const p of subset.slice(0,shown)){
   const card=elem('article','','item'),b=elem('button','','addPart'),view=elem('button','查看规格','detail');
   b.dataset.part=p.i;b.onclick=()=>togglePart(p.i);
   view.onclick=()=>inspectParts([p]);
   const foot=elem('div','','foot');foot.append(view,b);
   card.append(photo(p),elem('h3',p.code),elem('p',p.desc));
   if(p.specs['开孔参考'])card.append(elem('span','开孔 · '+p.specs['开孔参考'],'dimension'));
   card.append(foot);wrap.append(card);
 }
 if(!subset.length){const reset=elem('button','清除条件','outline');reset.onclick=()=>filterParts('');wrap.append(reset)}
 $('variants').textContent='已显示 '+Math.min(shown,subset.length)+' / '+subset.length+' 款';
 $('more').hidden=shown>=subset.length;
 syncParts();
}
function togglePart(id){
 if(selected.has(id))selected.delete(id);else if(selected.size<3)selected.add(id);
 syncParts();
}
function syncParts(){
 const count=selected.size;
 $('tray').hidden=!count;$('compareOpen').disabled=!count;$('compareOpen').textContent='已选对比 · '+count;
 $('chosen').textContent=count===3?'已选 3 款，移除后可更换':'已选 '+count+' 款';
 for(const b of document.querySelectorAll('[data-part]')){
  const on=selected.has(+b.dataset.part);b.textContent=on?'移出对比':'加入对比';b.setAttribute('aria-pressed',on);b.disabled=count===3&&!on;
 }
}
function inspectParts(items){
 $('selection').replaceChildren();$('inspectTitle').textContent=items.length===1?'富崎产品规格':'富崎规格对比';
 for(const p of items){
  const f=families[p.g], box=elem('article','');
  box.append(photo(p),elem('small',f[0]),elem('h3',p.code),elem('p',p.desc));
  const specs=elem('dl','');
  for(const [label,value] of Object.entries(p.specs)){
    specs.append(elem('dt',label),elem('dd',p.i===0&&label==='适用板厚'?'现款最大 6 mm，旧图标 5 mm，请核对版本':value));
  }
  box.append(specs);
  if(commonCutout(p))box.append(link('MSDD08 通用开孔图 PDF','/drawings/cad/MSDD08-panel-cutout.pdf'));
  fzProductFaq.append(box, p.code);
  const aid=p.code.normalize('NFKC').trim().toUpperCase(),pid=fzModelLinks.products[aid],drawing=fzModelLinks.drawings[aid];
  const refs=elem('div','','fz-doc-links');
  if(pid)refs.append(link('官网产品详情','/products-item?pid='+encodeURIComponent(pid)+'&locale=zh-CN'));
  if(drawing)refs.append(link('图纸库查看','/drawings/?file='+encodeURIComponent(drawing)));
  if(p.pdf)refs.append(link('查看原图 PDF',p.pdf));if(refs.childElementCount)box.append(refs);
  box.append(elem('strong','安装前核对'),elem('p',f[4]));
  const b=elem('button',selected.has(p.i)?'移出对比':'加入对比','outline');
  b.disabled=!selected.has(p.i)&&selected.size===3;
  b.onclick=()=>{togglePart(p.i);$('inspect').close()};box.append(b);$('selection').append(box);
 }
 $('askSelection').onclick=()=>{
   const codes=items.map(p=>p.code);
   const row=match(all,input.value.trim(),brand.value).row;
   const activeReview=row&&row===shownReview?.row&&!result.hidden?shownReview:null;
   const paired=activeReview&&(activeReview.candidate||activeReview.excluded);
   const review=paired&&!codes.includes(paired)?null:activeReview;
   $('inspect').close();
   openMail(review?selectedPart:'',review,codes.filter(code=>code!==paired));
   const notes=new Set(items.map(p=>families[p.g][4]));
   if(items.some(commonCutout))notes.add('MSDD08 开孔通用，请按具体后缀核对产品外形及背部净空。');
   $('conditions').value=[...notes].join('\n')+'\n';
 };
 $('inspect').showModal();$('inspect').scrollTop=0;
}
$('partsFilter').oninput=()=>{shown=4;renderParts()};
$('more').onclick=()=>{shown+=8;renderParts()};
$('compareOpen').onclick=$('showCompare').onclick=()=>inspectParts([...selected].map(pickPart));
$('closeCompare').onclick=$('backSelection').onclick=()=>$('inspect').close();
$('removeAll').onclick=()=>{selected.clear();syncParts()};
renderParts();
const examples=[
 ['浩亭 Han E 10 芯 · 分清公母','09330102601','公插芯','09330102701','母插芯','两款均为 10 B 螺钉接线。先看要更换的是带插针的一侧，还是带插孔的一侧。'],
 ['穆尔单框 · 核对锁闭方式','4000-68512-0000001','双刀或旋钮','4000-68512-0000003','戴姆勒钥匙','两款都是透明盖单框。确认现场钥匙和锁头，并单独核对框内插芯。'],
 ['穆尔混合面板 · 预制孔和网口','4000-68000-4500000','两个预制孔','4000-68000-4500001','一个网口、一个预制孔','两款都有白色德标电源插座。只有后一款列有已装入的 RJ45 CAT6A 母转母接口。'],
 ['穆尔数据面板 · 核对串口方向','4000-68000-1800000','SUB-D9 公转母','4000-68000-1810000','SUB-D9 母转母','两款都有 BNC 和 RJ45。还要看串口的正反面，单凭面板上的接口数量无法区分。']
];
const cases=elem('section','','cases');
cases.id='pairs';
cases.append(elem('h2','易混型号对照'),elem('p','点击订货号查看原厂依据。每组列出选型时容易忽略的差别。'));
const casegrid=elem('div','','casegrid');
for(const [label,a,aa,b,bb,reason] of examples){
 const box=elem('article','');box.append(elem('h3',label));
 for(const [code,tag] of [[a,aa],[b,bb]]){
  const button=elem('button','');button.dataset.code=code;
  button.append(elem('b',code),elem('span',tag));box.append(button);
 }
 box.append(elem('p',reason));casegrid.append(box);
}
cases.append(casegrid);$('library').after(cases);
