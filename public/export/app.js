'use strict';
const $=selector=>document.querySelector(selector);
const inquiry=$('#drawer'), form=$('#rfq'), message=$('#message'), storageKey='fuzuki-inquiry-1';
let list=new Map(), type='All', timer;
try { list=restore(localStorage.getItem(storageKey)) }catch{}
const featured=[[0,'RJ45 panel coupler','images/hero.webp'],[15,'USB 2.0 cable assembly'],[75,'Dual USB and Ethernet service panel']];
document.querySelectorAll('.switches button').forEach((button,i,buttons)=>{
  button.onclick=()=>{
    const [id,caption,src]=featured[i],p=lookup.get(id);
    $('#featured').src=src||p.photo;
    $('#featured').alt=p.description;
    $('#feature-model').textContent=p.model;
    $('#feature-type').textContent=caption;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  };
});
function toast(text){
  clearTimeout(timer);
  $('#toast').textContent=text;
  timer=setTimeout(()=>$('#toast').textContent='',2500);
}
const facets=['cutout','mounting','cable','ipRating'];
const specLabels={cutout:'Panel cutout',interfaces:'Interface family',maxPanelThicknessMm:'Maximum panel thickness',orientation:'Cable exit / orientation',includedItems:'Included items',cable:'Cable length',mounting:'Mounting',ipRating:'Listed IP rating',connection:'Connection',material:'Material',cutoutTolerance:'Cutout tolerance',outsideDimensions:'Outer dimensions'};
const sheet=$('#part');
const batch=16;
let shown=batch, selected;
for(const key of facets){
  const select=$('#'+key);
  const options=[...new Set(products.map(p=>p.specs[key]).filter(Boolean))].sort((a,b)=>parseFloat(a)-parseFloat(b)||a.localeCompare(b));
  for(const value of options)select.add(new Option(value,value));
  select.onchange=()=>filter();
}
function showDetails(id){
  const p=lookup.get(id);selected=id;
  $('#part-title').textContent=p.model;
  const fields=Object.entries(p.specs).filter(([k])=>specLabels[k]).map(([key,value])=>'<dt>'+specLabels[key]+'</dt><dd>'+value+'</dd>').join('');
  const guidance=p.type==='Cables'?'Check both mating ends and measure the routed length, including bends and service slack.':
    p.type==='Service panels'?'Check the power socket standard, port layout and rear clearance. Allow space for the cover to open.':
    p.type==='Accessories'?'Specify the mating assembly and its dimensions so our team can check the fit.':
    'Check the mating connectors on both sides, rear clearance and available panel thickness.';
  const links=products.filter(v=>v.id!==id&&v.model.split(/[- ·]/)[0]===p.model.split(/[- ·]/)[0]).slice(0,6);
  $('#sheet').innerHTML='<img class="large" src="'+p.photo+'" alt="'+p.model+'"><h3>'+p.description+'</h3>'+
    (fields?'<dl>'+fields+'</dl>':'')+
    (p.pdf?'<a class="pdf" href="'+p.pdf+'" target="_blank" rel="noopener">Open model drawing (PDF)</a>':'')+
    '<div class="fit"><b>Before ordering</b><p>'+guidance+'</p>'+
    (p.conflict?'<p>Published cutout dimensions differ. Request a confirmed drawing before machining.</p>':p.specs.cutout?'<p>Confirm the current revision and tolerances before machining.</p>':'')+
    (p.specs.ipRating?'<p>Confirm the required cap position and sealing conditions for this rating.</p>':'')+'</div>'+
    (links.length?'<h3>Other configurations</h3><div class="related">'+links.map(v=>'<button data-part="'+v.id+'">'+v.model+'</button>').join('')+'</div>':'');
  const refs=document.createElement('div');refs.className='fz-doc-links';
  const doc=fzModelLinks.drawings[p.model.normalize('NFKC').trim().toUpperCase()];
  for(const [label,url] of [['Official product page','/products-item?pid='+encodeURIComponent(p.source)+'&locale=en'],...(doc?[['Engineering drawings','/drawings/?file='+encodeURIComponent(doc)]]:[])]){
   const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';refs.append(a)
  }
  fzProductFaq.append($('#sheet'), p.model, 'en');
  $('#sheet').append(refs);
  $('#select-part').textContent=list.has(id)?'Edit quantity':'Add to inquiry';
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
}
$('#exit').onclick=()=>sheet.close();
$('#sheet').onclick=e=>{const b=e.target.closest('[data-part]');if(b)showDetails(Number(b.dataset.part))};
$('#select-part').onclick=()=>{if(!list.has(selected)){list.set(selected,1);record()}sheet.close();openList()};
$('#review').onclick=()=>{sheet.close();openList()};
sheet.onclick=e=>{if(e.target===sheet&&e.clientX<sheet.getBoundingClientRect().left)sheet.close()};
function filter(append=false){
  if(append!==true)shown=batch;
  document.querySelectorAll('#types button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===type)));
  const rows=products.filter(p=>matches(p,type,$('#query').value)&&facets.every(k=>!$('#'+k).value||p.specs[k]===$('#'+k).value));
  $('#results').textContent=rows.length+(rows.length===1?' configuration':' configurations');
  $('#empty').hidden=rows.length>0;
  $('#morebar').hidden=shown>=rows.length;
  $('#more').textContent='Show '+Math.min(batch,Math.max(0,rows.length-shown))+' more · '+Math.min(shown,rows.length)+' of '+rows.length;
  if(!append||append!==true)$('#catalog').replaceChildren();
  $('#catalog').insertAdjacentHTML('beforeend',rows.slice(append===true?shown-batch:0,shown).map(p=>
    '<article><button class="product-image" data-part="'+p.id+'" aria-label="View '+p.model+'"><img loading="lazy" alt="'+p.model+'" src="'+p.photo+'" width="480" height="480"></button>'+
    '<div class="info"><h3>'+p.model+'</h3><p>'+p.description+'</p><small>'+[p.specs.cutout?'Cutout '+p.specs.cutout:p.specs.cable||p.specs.material,p.specs.ipRating].filter(Boolean).join(' · ')+'</small>'+
    '<button class="details" data-part="'+p.id+'">View specifications</button>'+
    '<button class="add" data-id="'+p.id+'"></button></div></article>'
  ).join(''));
  refresh();
}
function refresh(){
  $('#count').textContent=list.size;
  document.querySelectorAll('.add').forEach(b=>{
    const id=Number(b.dataset.id);
    const text=list.has(id)?'In inquiry ('+list.get(id)+')':'Add to inquiry';
    b.innerHTML=text+'<span aria-hidden="true">'+(list.has(id)?'✓':'+')+'</span>';
    b.setAttribute('aria-label',text+' '+lookup.get(id).model);
  });
}
function update(){
  message.textContent='';
  const {company,destination,notes}=form.elements;
  const mail=compose(list,company.value.trim(),destination.value.trim(),notes.value.trim());
  $('#draft').value='Subject: '+mail.subject+'\r\n\r\n'+mail.body;
  return mail;
}
function record(){
  try{localStorage.setItem(storageKey,JSON.stringify(Array.from(list)))}catch{}
  refresh();update();
}
function lines(){
  $('#items').innerHTML=Array.from(list,([id,q])=>{
    const p=lookup.get(id);
    return '<div class="line" data-id="'+id+'"><img alt="" src="'+p.photo+'"><div class="part"><b>'+p.model+'</b><small>'+p.description+'</small>'+
      '<button class="remove" aria-label="Remove '+p.model+'">Remove</button></div>'+
      '<div class="step"><button class="minus" aria-label="Decrease quantity for '+p.model+'">−</button>'+
      '<input type="number" min="1" max="999999" step="1" required inputmode="numeric" value="'+q+'" aria-label="Quantity for '+p.model+'">'+
      '<button class="plus" aria-label="Increase quantity for '+p.model+'">+</button></div></div>';
  }).join('')||'<p>Select products or describe the part you need below.</p>';
  $('#browse').textContent=list.size?'Choose more products':'Browse products';
  update();
}
function openList(){
  lines();
  inquiry.showModal();inquiry.scrollTop=0;
}
for(const group of ['All','RJ45','USB','HDMI','Cables','Service panels','Other interfaces','Accessories']){
  const b=document.createElement('button');b.textContent=group;
  b.onclick=()=>{ type=group;filter() };
  $('#types').append(b);
}
$('#query').oninput=filter;
$('#more').onclick=()=>{shown+=batch;filter(true)};
$('#clear').onclick=$('#reset').onclick=()=>{type='All';$('#query').value='';facets.forEach(k=>$('#'+k).value='');filter()};
$('#ask').onclick=()=>{
  const query=$('#query').value.trim().slice(0,120);
  if(query&&!form.elements.notes.value.trim())form.elements.notes.value='Please advise on '+query;
  openList();
};
$('#catalog').onclick=e=>{
  const part=e.target.closest('[data-part]');
  if(part){showDetails(Number(part.dataset.part));return}
  const button=e.target.closest('.add');
  if(!button)return;
  const id=Number(button.dataset.id);
  if(list.has(id)){openList();return}
  list.set(id,1);record();toast(lookup.get(id).model+' added to inquiry');
};
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=openList);
$('#browse').onclick=$('#close').onclick=()=>inquiry.close();
inquiry.onclick=e=>{if(e.target===inquiry&&e.clientX<inquiry.getBoundingClientRect().left)inquiry.close()};
$('#items').oninput=e=>{
  const input=e.target, id=Number(input.closest('.line').dataset.id);
  if(validQuantity(input.valueAsNumber)){list.set(id,input.valueAsNumber);record()}
  else message.textContent='Enter a whole quantity from 1 to 999,999.';
};
$('#items').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const row=b.closest('.line'),id=Number(row.dataset.id);
  if(b.matches('.remove')){list.delete(id);lines();record();return}
  const q=Math.max(1,Math.min(999999,list.get(id)+(b.matches('.plus')?1:-1)));
  list.set(id,q);row.querySelector('input').value=q;record();
};
form.oninput=update;
function prepare(){
  const invalid=$('#items input:invalid');
  if(invalid){ invalid.reportValidity();return }
  if(!list.size&&!form.elements.notes.value.trim()){
    message.textContent='Choose a product or enter your requirements.';
    form.elements.notes.focus();return;
  }
  return update();
}
form.onsubmit=e=>{
  e.preventDefault();const mail=prepare();if(!mail)return;
  if(mail.url.length>1900){
    $('#preview').open=true;
    message.textContent='This draft is long. Copy your inquiry into an email to hongdian@126.com to keep every line.';
    return;
  }
  message.textContent='If your email app does not open, use Copy inquiry and paste into an email to hongdian@126.com.';
  window.location.href=mail.url;
};
$('#copy').onclick=async()=>{
  if(!prepare())return;
  try{await navigator.clipboard.writeText($('#draft').value);message.textContent='Inquiry copied. Paste it into an email to hongdian@126.com.'}
  catch{$('#preview').open=true;$('#draft').focus();$('#draft').select();message.textContent='Your draft is selected. Use your device’s Copy command.'}
};
filter();
