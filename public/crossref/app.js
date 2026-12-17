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
let mailParts=[];
const perPage=8;
const clean=x=>x.normalize('NFKC').toLowerCase().replace(/[\s.‐‑–—−-]/g,'');

// ──────────────────── 原厂索引与筛选 ────────────────────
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
   const decision=FZReview.evaluate(all,row.code,[],row.brand);
   b.append(elem('span',row.brand),elem('b',row.code),elem('span',row.title),elem('small',decision.part?decision.label:'原件资料',decision.part?'review-label review-'+decision.state:''));$('rows').append(b);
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
function resultUrl(row,condition=''){
 const url=new URL('/crossref/',location.href);
 url.searchParams.set('brand',row.brand);
 url.searchParams.set('model',row.code);
 if(condition)url.searchParams.set('condition',condition);
 return url.href;
}
for(const row of list){
 const item=FZReview.evaluate(all,row.code,[],row.brand),record=item.part;
 if(!record)continue;
 const entry=elem('li',''),a=elem('a','');
 a.href=resultUrl(row);
 a.append(elem('small',item.label,'review-label review-'+item.state),elem('strong',item.model),elem('b',record.name),elem('span',item.reason));
 entry.dataset.state=item.state;
 entry.append(a);$('comparison-list').append(entry);
}
const caseEntries=[...$('comparison-list').children];
const caseFilters=elem('div','','case-filters');
caseFilters.setAttribute('role','group');
caseFilters.setAttribute('aria-label','筛选核对案例');
for(const [state,label] of [['','全部'],['pending','候选待核'],['retrofit','需整套改造'],['excluded','已排除'],['verified','已核实']]){
 const count=caseEntries.filter(li=>!state||li.dataset.state===state).length;
 if(!count)continue;
 const filter=elem('button',label+' '+count);
 filter.type='button';
 filter.setAttribute('aria-pressed',String(!state));
 filter.onclick=()=>{
   for (const b of caseFilters.children)b.setAttribute('aria-pressed',String(b===filter));
   for (const li of caseEntries)li.hidden=!!state&&li.dataset.state!==state;
 };
 caseFilters.append(filter);
}
$('comparison-list').before(caseFilters);
$('caseCount').textContent=caseEntries.length+' 组 · 已核实 '+caseEntries.filter(li=>li.dataset.state==='verified').length+' 组';
function clearResultUrl(){
 const url=new URL(location.href);
 if(url.searchParams.has('model')||url.searchParams.has('brand')){
   url.searchParams.delete('brand');
   url.searchParams.delete('model');
   url.searchParams.delete('condition');
   try { history.replaceState(null,'',url); } catch { /* Keep the current view if history is unavailable. */ }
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

// ──────────────────── 现场条件与规格对照 ────────────────────
function reviewFor(row,lead,verified,decision=FZReview.evaluate(all,row.code,[],row.brand)){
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
 const dataSheet=FZReview.extraEvidence[row.brand+' '+row.code];
 if(dataSheet)sources.push(dataSheet);
 const excluded=decision.state==='excluded';
 return {row,candidate:excluded?null:candidate?.name,excluded:excluded?record?.name:null,
   status:decision.blocked?'已排除 · '+decision.blocked:status,
   fit:decision.fit,condition:decision.blocked?decision.fit.reject:'',state:decision.state,
   originalFacts:record?row.text:null,scope:record?.scope,checks,sources,
   difference:decision.blocked?decision.reason:record?.difference,criteria:record?.criteria};
}
function criteriaTable(review){
 const table=elem('table','','criteria');
 const head=table.createTHead().insertRow();
 const labels=['核对项','原件 · '+review.row.brand+' '+review.row.code,
   (review.excluded?'富崎已排除 · ':'富崎 · ')+(review.candidate||review.excluded),'需补拍或说明'];
 for(const label of labels){
   const cell=elem('th',label);
   cell.scope='col';
   head.append(cell);
 }
 const body=table.createTBody();
 for(const [area,item] of Object.entries(review.criteria)){
   const row=body.insertRow();
   const title=elem('th',area);
   title.scope='row';
   row.append(title);
   for(const value of [item.original,item.fuzuki,item.ask]){
     row.insertCell().textContent=value;
   }
 }
 return table;
}
function dimensionPanel(fit){
 const box=elem('div','','fit-data');
 box.append(elem('strong',fit.basis));
 const metrics=FZReview.measures(fit);
 if(metrics.length){
   const table=elem('table','','fit-values');
   table.setAttribute('aria-label','原件与富崎数值对照，差值为富崎减原件');
   const header=table.createTHead().insertRow();
   const unit=metrics[0].unit;
   for (const name of [unit==='mm'?'尺寸 mm':'温度 °C','原件','富崎','差值']){
     const cell=elem('th',name);cell.scope='col';header.append(cell);
   }
   const body=table.createTBody();
   for(const m of metrics){
     const tr=body.insertRow(),th=elem('th',m.label);
     th.scope='row';tr.append(th);
     for(const side of ['original','fuzuki']){
       const cell=tr.insertCell();cell.textContent=m[side];
       if(m.unit==='mm'&&m.delta!==null){
         const bar=elem('i','');
         bar.style.width=(100*Number(m[side])/Math.max(Number(m.original),Number(m.fuzuki)))+'%';
         bar.setAttribute('aria-hidden','true');
         cell.append(bar);
       }
     }
     const delta=tr.insertCell();delta.textContent=m.difference;
     if(m.delta)delta.className='fit-delta';
   }
   box.append(table);
 }
 box.append(elem('p',(metrics.some(m=>m.delta!==null)?'差值按富崎减原件计算。':'')+fit.caution));
 return box;
}
function comparisonSummary(review,interactive=false){
 const panel=elem('div','','fit-summary');
 if(review.excluded)panel.classList.add('incompatible');
 const heading=elem('h3',review.difference);
 if(interactive){
   const pair=elem('div','','fit-pair');
   pair.append(elem('b',review.row.brand+' '+review.row.code),elem('span','与'),elem('b','富崎 '+(review.candidate||review.excluded)));
   panel.append(pair);
 }
 panel.append(heading);
 if(review.fit){
   const grid=elem('div','','fit-overview');
   grid.append(dimensionPanel(review.fit));
   const todo=elem('div','','fit-next');
   todo.append(elem('strong',review.excluded?'另选所需资料':'优先补充资料'));
   const asks=elem('ul','');
   for (const m of Object.values(review.criteria).slice(0,2))asks.append(elem('li',m.ask));
   todo.append(asks);
   if(interactive&&review.fit.reject){
     const condition=elem('label','','single-condition'),toggle=elem('input','');
     toggle.type='checkbox';
     toggle.checked=!!review.condition;
     toggle.onchange=()=>{
       showRow(review.row,toggle.checked?review.fit.reject:'',brand.value===review.row.brand?brand.value:'');
       result.querySelector('.single-condition input')?.focus({preventScroll:true});
     };
     condition.append(toggle,'现场'+FZReview.constraints[review.fit.reject]);
     todo.append(condition);
   }
   if(interactive){
     const references=elem('div','','fit-links');
     references.append(link('原厂资料 ↗',review.sources[0].url),link('富崎资料 ↗',review.sources[1].url));
     todo.append(references);
   }
   grid.append(todo);
   panel.append(grid);
 }
 if(interactive){
   const more=elem('details','','fit-breakdown');
   more.append(elem('summary','逐项对照与待补资料'),criteriaTable(review));
   panel.append(more);
 }else panel.append(criteriaTable(review));
 return panel;
}

// ──────────────────── 结果操作与查询 ────────────────────
function resultActions(part,review){
 const box=elem('div','','result-actions');
 const contact=elem('button','请工程师核对','primary');
 contact.type='button';
 contact.onclick=()=>openMail(part,review);
 if(review){
   const ask=elem('button','在线核对','outline');
   ask.onclick=()=>window.FZRequest({kind:'crossref', needs:[review.condition], items:[{model:part,quantity:1}], note:['替代选型核对',review.excluded?'请另选型号':review.candidate,review.status,review.difference,review.checks].filter(Boolean).join(' · ').slice(0,350)});
   box.append(ask);
 }
 box.append(contact);
 if(!review)return box;
 const sheet=elem('button','加入批量核对','outline');
 sheet.type='button';
 sheet.onclick=()=>window.addCrossrefRow(review.row,review.condition);
 box.append(sheet);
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
   const url=resultUrl(review.row,review.condition);
   try{
     await navigator.clipboard.writeText(url);
     manual.hidden=true;
     status.textContent='已复制选型结果链接。';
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
function showRow(row,condition,selected=row.brand){
 input.value=row.code;
 brand.value=selected;
 lookup(false,condition);
}
function lookup(interactive=true,condition=''){
 const query=input.value.trim();if(!query){input.focus();return}
 const {row,lead,verified,brand:b,mismatch}=match(all,query,brand.value);
 const decision=FZReview.evaluate(all,query,condition?[condition]:[],brand.value);
 if(interactive&&!mismatch)FZReview.track(decision);
 shownReview=row?reviewFor(row,lead,verified,decision):null;
 if(row)try { history.replaceState(null,'',resultUrl(row,shownReview.condition)); } catch { /* Keep the current view if history is unavailable. */ }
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
 head.append(elem('h2','对照结果'),elem('span',decision.label,'review-label review-'+decision.state),clear);
 const pair=elem('div','','compare'),left=elem('article',''),right=elem('article','');
 left.append(elem('div',row?nameOf[row.brand]+' · 原件资料':'原件资料','kicker'),elem('h3',selectedPart,'number'));
 if(row){left.append(elem('strong',decision.state==='legacy'?'原厂停产记录':row.title),elem('p',decision.state==='legacy'?decision.reason:row.text),link(row.label,row.url))}
 else {left.append(elem('p',mismatch?'品牌选项与输入的品牌不一致，请检查后重新查询。':'暂未收录这个完整订货号。请检查铭牌上的品牌、前导零和后缀，或附上照片请工程师核对。'))}
 if(verified&&!decision.blocked){
   right.append(elem('div','富崎 · 已核实的替代选型','kicker'),elem('h3',verified.name),elem('p',verified.scope),link('核对依据 · '+verified.revision,verified.evidence));
 }else if(verified || lead || row?.excluded){
   const record=decision.part;
   if(record.image){
     const img=elem('img','','part');img.src=record.image;img.alt='富崎 '+record.name;right.append(img);
   }
   right.append(elem('div',shownReview.status,'kicker warn'),elem('h3',record.name),elem('strong',record.description||''),elem('p',record.scope),link(record.sourceLabel||'富崎产品资料',record.url));
   for(const source of shownReview.sources.slice(2))right.append(elem('br',''),link(source.label,source.url));
 }else{
   right.append(elem('div','富崎 · 替代记录','kicker'),elem('h3','暂无已核实的替代型号'),elem('p','请提供原件铭牌、接口近照和安装图，便于核对尺寸、电气参数及防护要求。'));
 }
 if(decision.state==='legacy'){
   const old=elem('button','申请老件换型','outline');
   old.onclick=()=>window.legacyCrossref(decision.model);
   right.append(old);
 }
 if(!decision.blocked&&(verified || lead)) fzProductFaq.append(right, (verified || lead).name);
 if(row){right.append(elem('h3','替换前怎么核对'),elem('p',shownReview.checks))}
 pair.append(left,right);
 result.replaceChildren(head);
 const actions=resultActions(selectedPart,shownReview);
 if(shownReview?.criteria){
   result.append(comparisonSummary(shownReview,true),actions,pair);
 }else{
   result.append(pair,actions);
 }
 result.hidden=false;
 result.focus({preventScroll:true});
 result.scrollIntoView();
}
document.addEventListener('click',event=>{
 const code=event.target.closest('[data-code]')?.dataset.code;
 if(code){brand.value='';input.value=code;lookup()}
 const tab=event.target.closest('[data-brand]');if(tab){active=tab.dataset.brand;page=0;draw()}
});
$('finder').onsubmit=e=>{e.preventDefault();lookup()};

// ──────────────────── 工程核对邮件 ────────────────────
function openMail(part,review=null,parts=[]){
 mailReview=review;
 mailParts=parts;
 $('part').value=part;
 $('part').readOnly=!!review;
 $('conditions').value='';
 $('manual').hidden=true;
 $('manual').value='';
 const summary=$('review-summary');
 summary.replaceChildren();
 summary.hidden=!review&&!parts.length;
 if(review){
   if(review.criteria)summary.append(comparisonSummary(review));
   else if(review.candidate)summary.append(elem('strong','富崎候选型号　'+review.candidate));
   summary.append(elem('p',review.status));
   if(review.originalFacts)summary.append(elem('p','原厂规格　'+review.originalFacts));
   if(review.scope)summary.append(elem('p','适用范围　'+review.scope));
   summary.append(elem('p','待核事项　'+review.checks));
   for(const source of review.sources)summary.append(link(source.label,source.url));
 }
 if(parts.length)summary.append(elem('p','手选富崎规格（待核对）　'+parts.join('、')));
 $('note').textContent='由您在邮箱中确认发送。';
 $('request').showModal();
 $('request').scrollTop=0;
}
document.querySelectorAll('.engineer').forEach(b=>b.onclick=()=>{
 const row=match(all,input.value.trim(),brand.value).row;
 if(row&&row===shownReview?.row&&!result.hidden)openMail(selectedPart,shownReview);
 else openMail(input.value.trim());
});
$('close').onclick=()=>$('request').close();
function draft(){
 const part=$('part').value.trim()||'待根据铭牌照片确认';
 const lines=['您好，请帮忙核对富崎替代型号及适用条件。'];
 if(mailReview?.criteria){
   const other=mailReview.excluded?'已排除型号':'富崎候选型号';
   lines.push('原件品牌及订货号　｜　'+other,part+'　｜　'+(mailReview.candidate||mailReview.excluded),
     '关键差异　'+mailReview.difference,'','核对项　｜　原件　｜　富崎件');
   for(const [area,item] of Object.entries(mailReview.criteria)){
     lines.push([area,item.original,item.fuzuki].join('　｜　'));
   }
   if(mailReview.fit)lines.push(mailReview.fit.basis,FZReview.metricNote(mailReview.fit),mailReview.fit.caution);
   lines.push('','需补拍或说明');
   for(const [area,item] of Object.entries(mailReview.criteria)){
     lines.push(area+'　'+item.ask);
   }
   lines.push('');
 }else{
   if(mailParts.length)lines.push('原件品牌及订货号　｜　手选富崎规格（待核对）',part+'　｜　'+mailParts.join('、'));
   else lines.push('原件品牌及订货号　'+part);
   if(mailReview?.candidate)lines.push('富崎候选型号　'+mailReview.candidate);
 }
 if(mailReview?.criteria&&mailParts.length)lines.push('另选富崎规格（待核对）　'+mailParts.join('、'));
 if(mailReview){
   lines.push('核对状态　'+mailReview.status);
   if(mailReview.originalFacts)lines.push('原厂规格　'+mailReview.originalFacts);
   if(mailReview.scope)lines.push('适用范围　'+mailReview.scope);
   for(const source of mailReview.sources)lines.push(source.label+'　'+new URL(source.url,location.origin).href);
   lines.push('待核事项　'+mailReview.checks);
 }
 lines.push('现场补充　'+($('conditions').value.trim()||'待补充'),
   mailReview?.excluded?'请按原件条件另选型号，并提供选型依据。':'请确认接口、安装尺寸及电气要求，并提供选型依据。');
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
 showRow(row,params.get('condition'));
});
