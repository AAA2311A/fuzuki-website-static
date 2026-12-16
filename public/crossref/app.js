'use strict';
const $=key=>document.getElementById(key);
const all=window.catalogue;
const list=all.original;
const nameOf={穆尔:'穆尔 Murr',浩亭:'浩亭 HARTING',施耐德:'施耐德 Schneider Electric',其他:'其他品牌'};
const input=$('input'),brand=$('brand'),result=$('result');
const elem=(tag,text,cl='')=>{const item=document.createElement(tag);item.textContent=text;item.className=cl;return item};
function link(label,url){const a=elem('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
let active='', page=0, selectedPart='';
let shownReview=null, mailReview=null;
const perPage=8;
const clean=x=>x.normalize('NFKC').toLowerCase().replace(/[\s.‐‑–—−-]/g,'');
function originalHits(q,filter){
 const terms=q.trim().split(/\s+/).map(clean).filter(Boolean);
 return ordered.filter(r=>(!filter||r.brand===filter)&&terms.every(t=>index.get(r).includes(t)));
}
const picks=['4000-68000-9040012','09330102601','4000-68000-1430000','09330162701','7000-88061-2300250','4000-68512-0000001','7000-21101-0000000','4000-68213-0010000'];
const ordered=picks.map(code=>list.find(x=>x.code===code)).filter(Boolean).concat(list.filter(x=>!picks.includes(x.code)));
const compared = new Map(all.leads.map(item => [item.code, item]));
const index=new Map(ordered.map(r=>[r,[nameOf[r.brand],r.code,r.title,r.text.split('。')[0],compared.get(r.code)?.name||r.excluded?.name||''].map(clean).join('|')]));
function checkpoints(r){
 if(r.brand==='浩亭'&&/插芯|insert/i.test(r.title))return '先分清公插芯和母插芯，再核对触点数、接线方式、配套外壳尺寸和锁紧位置。请同时提供对接侧的完整料号。';
 if(/框架|frame/i.test(r.title))return '请分别记录框架和内部插芯的编号。测量面板开孔、固定孔距和板厚，再核对盖子的开启空间与锁头样式。';
 if(/电源|插座|socket|VDE|NEMA|混合面板/i.test(r.title))return '确认现场插头制式、铭牌额定值、接地与端子规格。预留安装孔需要和已经装好的接口分开计数。';
 if(/线缆|电缆|cable|M12 |M8 /i.test(r.title))return '从接头两端确认公母、编码、针数和出线方向。按实际走线量长度，并核对护套材料与现场环境。';
 if(/RJ45|USB|SUB-D|数据|DATA INSERT/i.test(r.title))return '分别记录正反面接口、公母、传输等级及端口数。安装还要核对开孔、板厚和插头接好后的柜内空间。';
 return '请核对完整订货号、安装尺寸和配套件编号。若要沿用现有开孔，请提供正反面照片和带尺寸的安装图。';
}
function draw(){
 const rows=originalHits($('originFilter').value,active);
 $('rows').replaceChildren();
 for(const row of rows.slice(page*perPage,(page+1)*perPage)){
   const b=elem('button','','line');b.dataset.code=row.code;
   b.append(elem('span',row.brand),elem('b',row.code),elem('span',row.title),elem('small','查看对照'));$('rows').append(b);
 }
 $('counts').textContent='共 '+list.length+' 个原厂型号，当前显示 '+rows.length+' 个。只有经核实的替代关系会标为推荐。';
 if(!rows.length)$('rows').append(elem('p','没有匹配的原厂记录，请试试更短的型号或切换品牌。'));
 $('amount').textContent=rows.length?'第 '+(page+1)+' / '+Math.ceil(rows.length/perPage)+' 页':'无结果';
 $('prev').disabled=page===0;$('next').disabled=(page+1)*perPage>=rows.length;
 document.querySelectorAll('[data-brand]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.brand===active));
}
draw();
$('originFilter').oninput=()=>{page=0;draw()};
$('prev').onclick=()=>{page--;draw();$('library').scrollIntoView()};
$('next').onclick=()=>{page++;draw();$('library').scrollIntoView()};
function resultUrl(row){
 const url=new URL(location.pathname,location.href);
 url.searchParams.set('brand',row.brand);
 url.searchParams.set('model',row.code);
 return url.href;
}
for(const row of list){
 const record=compared.get(row.code)||row.excluded;
 if(!record)continue;
 const entry=elem('li',''),a=elem('a','');
 a.href=resultUrl(row);
 a.append(elem('strong',row.brand+' '+row.code),elem('span',record.name+' · '+record.status));
 entry.append(a);$('comparison-list').append(entry);
}
function clearResultUrl(){
 const url=new URL(location.href);
 if(url.searchParams.has('model')||url.searchParams.has('brand')){
   url.searchParams.delete('brand');
   url.searchParams.delete('model');
   history.replaceState(null,'',url);
 }
}
function resetLookup(){
 result.hidden=true;
 selectedPart='';
 shownReview=null;
 input.value='';
 brand.value='';
 clearResultUrl();
 input.focus();
}
function reviewFor(row,lead,verified){
 const candidate=verified||lead;
 const record=candidate||row.excluded;
 const status=verified?'已核实，适用范围见核对依据':record?.status||'暂无已核实的替代型号';
 const checks=record?.checks||checkpoints(row);
 const sources=[{label:row.label?'原厂资料 · '+row.label:'原厂资料',url:row.url}];
 if(verified&&verified.url)sources.push({label:'富崎产品资料',url:verified.url});
 else if(lead&&(!verified||lead.name===verified.name))sources.push({label:lead.sourceLabel||'富崎产品资料',url:lead.url});
 if(verified)sources.push({label:'核对依据 · '+verified.revision,url:verified.evidence});
 if(!candidate && row.excluded)sources.push({label:'排除依据 · 富崎产品资料',url:row.excluded.url});
 if(record?.sources)sources.push(...record.sources);
 return {row,candidate:candidate?.name,excluded:candidate?null:row.excluded?.name,status,
   originalFacts:record?row.text:null,scope:record?.scope,checks,sources};
}
function resultActions(part,review){
 const box=elem('div','','result-actions');
 const contact=elem('button','请工程师核对','primary');
 contact.type='button';
 contact.onclick=()=>openMail(part,review);
 box.append(contact);
 if(!review)return box;
 const share=elem('button','复制选型结果','outline');
 share.type='button';
 const status=elem('p','','share-status');
 status.setAttribute('role','status');
 const manual=elem('textarea','','share-manual');
 manual.readOnly=true;
 manual.rows=2;
 manual.hidden=true;
 manual.setAttribute('aria-label','可手动复制的选型结果链接');
 share.onclick=async()=>{
   const url=resultUrl(review.row);
   try{
     await navigator.clipboard.writeText(url);
     manual.hidden=true;
     status.textContent='结果链接已复制，可发给同事查看。';
   }catch{
     manual.value=url;
     manual.hidden=false;
     manual.focus();
     manual.select();
     status.textContent='已选中结果链接，请按 Ctrl+C 或长按复制。';
   }
 };
 box.append(share,status,manual);
 return box;
}
function lookup(){
 const query=input.value.trim();if(!query){input.focus();return}
 const {row,lead,verified,brand:b,mismatch}=match(all,query,brand.value);
 shownReview=row?reviewFor(row,lead,verified):null;
 if(row)history.replaceState(null,'',resultUrl(row));
 else clearResultUrl();
 if(!row&&!mismatch&&clean(query).length>=2){
   const candidates=originalHits(query,b);
   const refs=b?[]:findParts(query);
   if(candidates.length||refs.length){
     selectedPart='';
     const head=elem('div','','top');head.append(elem('h2','“'+query+'” 的检索结果'));
     const reset=elem('button','重新查询');reset.onclick=resetLookup;head.append(reset);
     result.replaceChildren(head,elem('p','请选择完整型号查看资料，关键词匹配不代表可互换。'));
     if(candidates.length){active=b;page=0;$('originFilter').value=query;draw();let a=elem('a','原厂资料 · '+candidates.length+' 个型号','outline');a.href='#library';result.append(a)}
     if(refs.length){filterParts(query);let a=elem('a','富崎实物 · '+refs.length+' 个规格','outline');a.href='#guide';result.append(a)}
     for(const r of candidates.slice(0,4)){const pick=elem('button',r.brand+'  '+r.code+'　'+r.title,'suggest');pick.dataset.code=r.code;result.append(pick)}
     result.hidden=false;result.focus({preventScroll:true});result.scrollIntoView();return;
   }
 }
 selectedPart=row?row.brand+' '+row.code:((b&&!mismatch?b+' ':'')+query);
 const head=elem('div','','top'),clear=elem('button','重新查询');
 clear.onclick=resetLookup;
 head.append(elem('h2','对照结果'),clear);
 const pair=elem('div','','compare'),left=elem('article',''),right=elem('article','');
 left.append(elem('div',row?nameOf[row.brand]+' · 原件资料':'原件资料','kicker'),elem('h3',selectedPart,'number'));
 if(row){left.append(elem('strong',row.title),elem('p',row.text),link(row.label,row.url))}
 else {left.append(elem('p',mismatch?'品牌选项与输入的品牌不一致，请检查后重新查询。':'暂未收录这个完整订货号。请检查铭牌上的品牌、前导零和后缀，或附上照片请工程师核对。'))}
 if(verified){
   right.append(elem('div','富崎 · 已核实的替代选型','kicker'),elem('h3',verified.name),elem('p',verified.scope),link('核对依据 · '+verified.revision,verified.evidence));
 }else if(lead || row?.excluded){
   const record=lead||row.excluded;
   if(record.image){
     const img=elem('img','','part');img.src=record.image;img.alt='富崎 '+record.name;right.append(img);
   }
   right.append(elem('div',record.status,'kicker warn'),elem('h3',record.name),elem('strong',record.description),elem('p',record.scope),link(record.sourceLabel||'富崎产品资料',record.url));
   for(const source of record.sources||[])right.append(elem('br',''),link(source.label,source.url));
 }else{
   right.append(elem('div','富崎 · 替代记录','kicker'),elem('h3','暂无已核实的替代型号'),elem('p','请提供原件铭牌、接口近照和安装图，便于核对尺寸、电气参数及防护要求。'));
 }
 if(verified || lead) fzProductFaq.append(right, (verified || lead).name);
 if(row){right.append(elem('h3','替换前怎么核对'),elem('p',shownReview.checks))}
 pair.append(left,right);result.replaceChildren(head,pair,resultActions(selectedPart,shownReview));result.hidden=false;result.focus({preventScroll:true});result.scrollIntoView();
}
document.addEventListener('click',event=>{
 const code=event.target.closest('[data-code]')?.dataset.code;
 if(code){brand.value='';input.value=code;lookup()}
 const tab=event.target.closest('[data-brand]');if(tab){active=tab.dataset.brand;page=0;draw()}
});
$('finder').onsubmit=e=>{e.preventDefault();lookup()};
function openMail(part,review=null){
 mailReview=review;
 $('part').value=part;
 $('part').readOnly=!!review;
 $('conditions').value='';
 $('manual').hidden=true;
 const summary=$('review-summary');
 summary.replaceChildren();
 summary.hidden=!review;
 if(review){
   if(review.candidate)summary.append(elem('strong','富崎候选型号　'+review.candidate));
   if(review.excluded)summary.append(elem('strong','已排除型号　'+review.excluded));
   summary.append(elem('p',review.status));
   if(review.originalFacts)summary.append(elem('p','原厂规格　'+review.originalFacts));
   if(review.scope)summary.append(elem('p','适用范围　'+review.scope));
   summary.append(elem('p','待核事项　'+review.checks));
   for(const source of review.sources)summary.append(link(source.label,source.url));
 }
 $('note').textContent='由您在邮箱中确认发送。';
 $('request').showModal();
}
document.querySelectorAll('.engineer').forEach(b=>b.onclick=()=>{
 const row=match(all,input.value.trim(),brand.value).row;
 if(row&&row===shownReview?.row&&!result.hidden)openMail(selectedPart,shownReview);
 else openMail(input.value.trim());
});
$('close').onclick=()=>$('request').close();
function draft(){
 const part=$('part').value.trim()||'待根据铭牌照片确认';
 const lines=['您好，请帮忙核对富崎替代型号及适用条件。','原件品牌及订货号　'+part];
 if(mailReview){
   if(mailReview.candidate)lines.push('富崎候选型号　'+mailReview.candidate);
   if(mailReview.excluded)lines.push('已排除型号　'+mailReview.excluded);
   lines.push('核对状态　'+mailReview.status);
   if(mailReview.originalFacts)lines.push('原厂规格　'+mailReview.originalFacts);
   if(mailReview.scope)lines.push('适用范围　'+mailReview.scope);
   for(const source of mailReview.sources)lines.push(source.label+'　'+source.url);
   lines.push('待核事项　'+mailReview.checks);
 }
 lines.push('现场补充　'+($('conditions').value.trim()||'待补充'),'请确认接口、安装尺寸及电气要求，并提供选型依据。');
 return {subject:'替代选型核对 · '+part,body:lines.join('\n')};
}
$('mail').onsubmit=e=>{e.preventDefault();const d=draft();location.href='mailto:hongdian@126.com?subject='+encodeURIComponent(d.subject)+'&body='+encodeURIComponent(d.body);$('note').textContent='若邮件程序未打开，请复制内容后在邮箱中发送。'};
$('copy').onclick=async()=>{const d=draft(),text='hongdian@126.com\n'+d.subject+'\n\n'+d.body;try{await navigator.clipboard.writeText(text);$('note').textContent='邮件内容已复制，请在邮箱粘贴并附上原件照片。'}catch{$('manual').value=text;$('manual').hidden=false;$('manual').select();$('note').textContent='请选择下方文字，手动复制。'}};
document.addEventListener('DOMContentLoaded',()=>{
 const params=new URLSearchParams(location.search);
 const model=params.get('model');
 const sourceBrand=params.get('brand')||'';
 if(!model||model.length>input.maxLength||(sourceBrand&&!Object.hasOwn(nameOf,sourceBrand)))return;
 const row=match(all,model,sourceBrand).row;
 if(!row)return;
 input.value=row.code;
 brand.value=row.brand;
 lookup();
});
