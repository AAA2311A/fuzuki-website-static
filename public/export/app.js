'use strict';
const $=selector=>document.querySelector(selector);
const inquiry=$('#drawer'), form=$('#rfq'), message=$('#message');
let type='All', timer;
const draftKey = kind => 'fuzuki-inquiry-2-' + kind;
const drafts = {};
const contacts = new WeakMap();
const submissions = new WeakMap();
let kind = 'quote';

// ──────────────────── 需求类型与草稿 ────────────────────
function storageWarning() {
  $('#storage-message').textContent = 'Your browser could not save changes. Copy the draft before leaving this page.';
}
for (const name of Object.keys(requestTypes)) {
  try {
    const raw = sessionStorage.getItem(draftKey(name));
    const legacy = name === 'quote' && raw === null ? localStorage.getItem('fuzuki-inquiry-1') : null;
    drafts[name] = restoreDraft(raw, legacy, name);
    if (sessionStorage.getItem('fuzuki-inquiry-active') === name) kind = name;
  } catch {
    drafts[name] = restoreDraft(null, null, name);
    storageWarning();
  }
}
function current() { return drafts[kind]; }
function reuseFrom() {
  return ['quote','sample','drawing'].find(key => key !== kind && drafts[key].items.length);
}
function itemFor(product) {
  return current().items.find(item => item.model === product.model);
}
function candidateFor(product) {
  return possibleModel($('#query').value) === product.model;
}
function selectionLabel(product) {
  if (candidateFor(product)) return 'Ask about original number';
  const item = itemFor(product);
  if (item) return 'In ' + requestTypes[kind].label.toLowerCase() + ' (' + (item.quantity ?? '–') + ')';
  return ({quote:'Add to inquiry', drawing:'Request drawing', sample:'Add sample'})[kind] ||
    'Add to ' + requestTypes[kind].label;
}
function renderProjectFields() {
  const config = requestTypes[kind];
  const target = $('#project-fields');
  target.replaceChildren();
  if (config.fields) {
    const group = document.createElement('div');
    group.className = 'shipping';
    for (const [key,title,placeholder] of config.fields) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.name = key;
      input.placeholder = placeholder;
      input.maxLength = 120;
      input.value = current()[key];
      label.append(title,input);
      group.append(label);
    }
    target.append(group);
  }
  if (config.checks) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = 'Documents to check';
    group.append(legend);
    for (const option of config.checks) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = option;
      input.checked = current().checks.includes(option);
      label.append(input,option);
      group.append(label);
    }
    target.append(group);
  }
  $('#delivery').hidden = ['distributor','quality','drawing'].includes(kind);
  // Historical drawing drafts may contain shipping details. Never hide submitted fields.
  if (current().destination || current().requiredBy) $('#delivery').hidden = false;
  $('#country-label').textContent = kind === 'distributor' ? 'Sales territory' : 'Country / region';
  $('#help').textContent = config.prompt;
  form.elements.notes.placeholder = config.notes;
  $('#send-help').textContent = kind === 'distributor' ? 'Enter your name, email, sales territory and company.' :
    'Enter your name, email and country.';
}
function selectKind(name) {
  kind = name;
  try { sessionStorage.setItem('fuzuki-inquiry-active', name); } catch { storageWarning(); }
  for (const field of draftFields) form.elements[field].value = current()[field];
  const contact = contacts.get(current());
  form.elements.contact.value = contact?.name || '';
  form.elements.email.value = contact?.email || '';
  $('#consent').checked = false;
  document.querySelectorAll('[data-kind]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.kind === name));
  });
  renderProjectFields();
  refresh();
}

// ──────────────────── 产品浏览与筛选 ────────────────────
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
    (candidateFor(p)?'<p class="pending">Possible match. Check both ends and cable length with sales.</p>':'')+
    (fields?'<dl>'+fields+'</dl>':'')+
    (p.pdf?'<a class="pdf" href="'+p.pdf+'" target="_blank" rel="noopener">Open model drawing (PDF)</a>':'')+
    '<div class="fit"><b>Before ordering</b><p>'+guidance+'</p>'+
    (p.conflict?'<p>Published cutout dimensions differ. Request a confirmed drawing before machining.</p>':p.specs.cutout?'<p>Confirm the current revision and tolerances before machining.</p>':'')+
    (p.specs.ipRating?'<p>Confirm the required cap position and sealing conditions for this rating.</p>':'')+'</div>'+
    (links.length?'<h3>Other configurations</h3><div class="related">'+links.map(v=>'<button data-part="'+v.id+'">'+v.model+'</button>').join('')+'</div>':'');
  const refs=document.createElement('div');refs.className='fz-doc-links';
  const doc=fzModelLinks.drawings[p.model.normalize('NFKC').trim().toUpperCase()];
  const sharedCutout = /^MSDD08-/i.test(p.model);
  const sources = [['Official product page','/products-item?pid='+encodeURIComponent(p.source)+'&locale=en']];
  if (sharedCutout) {
    sources.push(['MSDD08 panel cutout (PDF)','/drawings/cad/MSDD08-panel-cutout.pdf']);
    const holes = document.createElement('p');
    holes.textContent = 'Two Ø4 mm fixing holes, 29 mm centre to centre. Check the housing and rear space for the exact suffix.';
    $('#sheet .fit').append(holes);
  }
  if (doc) sources.push([sharedCutout ? 'Model reference (body only)' : 'Engineering drawings','/drawings/?file='+encodeURIComponent(doc)]);
  for(const [label,url] of sources){
   const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';refs.append(a)
  }
  fzProductFaq.append($('#sheet'), p.model, 'en');
  $('#sheet').append(refs);
  $('#select-part').textContent=selectionLabel(p);
  $('#request-sample').hidden = kind === 'sample';
  $('#request-drawing').hidden = kind === 'drawing';
  $('#request-drawing').textContent = candidateFor(p) ? 'Request drawings using your original part number' :
    'Request a drawing for this model';
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
  sheet.dispatchEvent(new Event('modelchange'));
}
$('#exit').onclick=()=>sheet.close();
$('#sheet').onclick=e=>{const b=e.target.closest('[data-part]');if(b)showDetails(Number(b.dataset.part))};
$('#select-part').onclick=()=>{sheet.close();addProduct(lookup.get(selected), true)};
$('#request-sample').onclick=()=>{
  sheet.close();
  selectKind('sample');
  addProduct(lookup.get(selected), true);
};
$('#request-drawing').onclick=()=>{
  sheet.close();
  selectKind('drawing');
  addProduct(lookup.get(selected), true);
};
$('#review').onclick=()=>{sheet.close();openList()};
sheet.onclick=e=>{if(e.target===sheet&&e.clientX<sheet.getBoundingClientRect().left)sheet.close()};
function filter(append=false){
  if(append!==true)shown=batch;
  document.querySelectorAll('#types button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===type)));
  const query = $('#query').value;
  const rows=products.filter(p=>matches(p,type,query)&&facets.every(k=>!$('#'+k).value||p.specs[k]===$('#'+k).value));
  const exact = rows.findIndex(product => product.model.toLowerCase() === query.trim().toLowerCase());
  if (exact > 0) rows.unshift(...rows.splice(exact, 1));
  $('#results').textContent=rows.length+(rows.length===1?' configuration':' configurations');
  $('#empty').hidden=rows.length>0;
  $('#morebar').hidden=shown>=rows.length;
  $('#more').textContent='Show '+Math.min(batch,Math.max(0,rows.length-shown))+' more · '+Math.min(shown,rows.length)+' of '+rows.length;
  if(!append||append!==true)$('#catalog').replaceChildren();
  $('#catalog').insertAdjacentHTML('beforeend',rows.slice(append===true?shown-batch:0,shown).map(p=>
    '<article><button class="product-image" data-part="'+p.id+'" aria-label="View '+p.model+'"><img loading="lazy" alt="'+p.model+'" src="'+p.photo+'" width="480" height="480"></button>'+
    '<div class="info"><h3>'+p.model+'</h3><p>'+p.description+'</p><small>'+[p.specs.cutout?'Cutout '+p.specs.cutout:p.specs.cable||p.specs.material,p.specs.ipRating].filter(Boolean).join(' · ')+'</small>'+
    (candidateFor(p)?'<small class="pending">Possible match. Confirm both ends and length.</small>':'')+
    (p.conflict?'<small class="pending">Cutout pending drawing review.</small>':'')+
    '<button class="details" data-part="'+p.id+'">View specifications</button>'+
    '<button class="add" data-id="'+p.id+'"></button></div></article>'
  ).join(''));
  refresh();
}
function refresh() {
  $('#count').textContent = Object.values(drafts).reduce((n,draft) => n + draft.items.length, 0);
  document.querySelectorAll('[data-kind]').forEach(button => {
    button.querySelector('span').textContent = drafts[button.dataset.kind].items.length || '';
  });
  document.querySelectorAll('.add').forEach(button => {
    const product = lookup.get(Number(button.dataset.id));
    const text = selectionLabel(product);
    const mark = itemFor(product) && !candidateFor(product) ? '✓' : '+';
    button.innerHTML = text + '<span aria-hidden="true">' + mark + '</span>';
    button.setAttribute('aria-label', text + ' ' + product.model);
  });
}

// ──────────────────── 联系信息与回执 ────────────────────
function contactDetails() {
  return {
    name:form.elements.contact.value.trim(), email:form.elements.email.value.trim(),
    country:current().country.trim(), consent:$('#consent').checked
  };
}
function showSubmission() {
  const state = submissions.get(current());
  const received = Boolean(state?.reference);
  const pending = Boolean(state?.pending);
  const same = state && state.snapshot === $('#draft').value;
  $('#submit-request').disabled = pending || (received && same);
  $('#submit-request').textContent = pending ? 'Submitting…' : received && same ? 'Submitted' : 'Submit inquiry';
  $('#receipt').hidden = !received;
  $('#receipt').textContent = received ?
    (same ? 'Inquiry received. ' : 'Previous inquiry received. New edits have not been submitted. ') +
    'Your reference is ' + state.reference + '.' : '';
  if (state?.failure && same) message.textContent = state.failure;
}
function update() {
  inquiry.dispatchEvent(new Event('draftchange'));
  message.textContent = '';
  const draft = current();
  if (draft.items.some(row => !row.original.trim() || !validQuantity(row.quantity))) {
    $('#draft').value = '';
    showSubmission();
    message.textContent = 'Enter a part number and a whole quantity from 1 to 999,999 for each item.';
    return;
  }
  const mail = compose(draft.items, draft.company.trim(), draft.destination.trim(),
    projectDetails(kind,draft), kind, draft.requiredBy, contactDetails());
  $('#draft').value = 'Subject: ' + mail.subject + '\r\n\r\n' + mail.body;
  showSubmission();
  return mail;
}
function record() {
  try {
    sessionStorage.setItem(draftKey(kind), JSON.stringify(current()));
  } catch { storageWarning(); }
  refresh();
  update();
}

// ──────────────────── 清单编辑 ────────────────────
function addOriginal(original = '') {
  const items = current().items;
  const existing = items.findIndex(item => !item.model && item.original === original);
  if (existing === -1) {
    items.push({original, model:'', quantity:1});
    record();
  }
  openList();
  const index = existing === -1 ? items.length - 1 : existing;
  const row = $('#items').children[index];
  row.querySelector(original ? 'input' : '.original').focus();
}
function addProduct(product, review = false, fromCatalog = true) {
  const query = fromCatalog ? $('#query').value.trim() : '';
  if (fromCatalog && candidateFor(product)) return addOriginal(query);
  if (itemFor(product)) return openList();
  const fullNumber = searchKey(query) === searchKey(product.model) ||
    (product.description.toLowerCase().includes(query.toLowerCase()) && /^msdd[\d.-]+m$/i.test(query));
  current().items.push({ original: fullNumber ? query : product.model, model: product.model, quantity: 1 });
  record();
  window.FZTrack('export_interest', product.model);
  if (review) openList();
  else toast(product.model + ' added to ' + requestTypes[kind].label.toLowerCase());
}
const rowTemplate = $('#item-template').content;
const modelOptions = rowTemplate.querySelector('.model');
for (const model of Array.from(byModel.keys()).sort()) modelOptions.add(new Option(model, model));
function lines() {
  const container = $('#items');
  container.replaceChildren();
  current().items.forEach((item, index) => {
    const row = rowTemplate.firstElementChild.cloneNode(true);
    row.dataset.index = index;
    row.querySelector('.original').value = item.original;
    row.querySelector('.model').value = item.model;
    row.querySelector('.line-note').textContent = lineNotes(item);
    if (kind === 'sample') row.querySelector('.qty-label').textContent = 'Sample quantity';
    row.querySelector('input').value = item.quantity ?? '';
    const label = ' for item ' + (index + 1);
    row.querySelector('input').setAttribute('aria-label', 'Quantity' + label);
    row.querySelector('.plus').setAttribute('aria-label', 'Increase quantity' + label);
    row.querySelector('.minus').setAttribute('aria-label', 'Decrease quantity' + label);
    row.querySelector('.remove').setAttribute('aria-label', 'Remove item ' + (index + 1));
    container.append(row);
  });
  const source = reuseFrom();
  $('#reuse').hidden = !source || current().items.length > 0;
  $('#reuse').textContent = source ? 'Copy items from ' + requestTypes[source].label.toLowerCase() +
    (kind === 'sample' ? ' (1 sample each)' : '') : '';
  $('#browse').textContent = current().items.length ? 'Choose more products' : 'Browse products';
  update();
}
function openList() {
  lines();
  if (!inquiry.open) inquiry.showModal();
  inquiry.scrollTop = 0;
}
document.querySelectorAll('[data-kind]').forEach(button => {
  button.onclick = () => { selectKind(button.dataset.kind); openList(); };
});
$('#add-original').onclick = () => addOriginal();
$('#reuse').onclick = () => {
  const source = reuseFrom();
  if (!source || current().items.length) return;
  current().items = drafts[source].items.map(item => ({...item, quantity:kind === 'sample' ? 1 : item.quantity}));
  record();
  lines();
};
$('#discard').onclick = () => {
  if (!confirm('Clear all items and details from this draft?')) return;
  drafts[kind] = restoreDraft(null,null,kind);
  selectKind(kind);
  record();
  lines();
};
for(const group of ['All','RJ45','USB','HDMI','Cables','Service panels','Other interfaces','Accessories']){
  const b=document.createElement('button');b.textContent=group;
  b.onclick=()=>{ type=group;filter() };
  $('#types').append(b);
}
$('#query').oninput=filter;
$('#more').onclick=()=>{shown+=batch;filter(true)};
$('#clear').onclick=$('#reset').onclick=()=>{type='All';$('#query').value='';facets.forEach(k=>$('#'+k).value='');filter()};
$('#ask').onclick = () => addOriginal($('#query').value.trim());
$('#catalog').onclick=e=>{
  const part=e.target.closest('[data-part]');
  if(part){showDetails(Number(part.dataset.part));return}
  const button=e.target.closest('.add');
  if (button) addProduct(lookup.get(Number(button.dataset.id)));
};
document.querySelectorAll('[data-open]').forEach(button => {
  button.onclick = () => {
    if (button.dataset.open) selectKind(button.dataset.open);
    openList();
  };
});
$('#browse').onclick=$('#close').onclick=()=>inquiry.close();
inquiry.onclick=e=>{if(e.target===inquiry&&e.clientX<inquiry.getBoundingClientRect().left)inquiry.close()};
$('#items').oninput = event => {
  const control = event.target;
  const row = control.closest('.line');
  const item = current().items[row.dataset.index];
  if (control.matches('.original')) {
    item.original = control.value.replace(/[\r\n]+/g, ' ');
    control.value = item.original;
    control.setCustomValidity(item.original.trim() ? '' : 'Enter your original part number.');
  } else if (control.matches('.model')) {
    item.model = control.value;
  } else {
    item.quantity = validQuantity(control.valueAsNumber) ? control.valueAsNumber : null;
  }
  row.querySelector('.line-note').textContent = lineNotes(item);
  record();
};
$('#items').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  const row = button.closest('.line');
  const index = Number(row.dataset.index);
  if (button.matches('.remove')) {
    current().items.splice(index, 1);
    lines();
  } else {
    const item = current().items[index];
    item.quantity = Math.max(1, Math.min(999999, (item.quantity ?? 0) + (button.matches('.plus') ? 1 : -1)));
    row.querySelector('input').value = item.quantity;
  }
  record();
};
form.oninput = event => {
  if (event.target === $('#consent')) return;
  for (const field of draftFields) current()[field] = form.elements[field].value;
  for (const [key] of requestTypes[kind].fields || []) current()[key] = form.elements[key].value;
  current().checks = Array.from(document.querySelectorAll('#project-fields input:checked'), input => input.value);
  contacts.set(current(),{name:form.elements.contact.value,email:form.elements.email.value});
  record();
};

// ──────────────────── 提交与邮件 ────────────────────
function prepare() {
  const invalid = $('#items :invalid, #rfq :invalid');
  if (invalid) { invalid.reportValidity(); return; }
  if (!current().items.length && !projectDetails(kind,current()).trim()) {
    message.textContent = 'Choose a product, enter a part number or describe your requirements.';
    form.elements.notes.focus();
    return;
  }
  return update();
}
form.onsubmit=async e=>{
  e.preventDefault();
  if ($('#submit-request').disabled || !prepare()) return;
  if (kind === 'sample' && !current().items.length) {
    message.textContent = 'Add at least one product or enter your part number for a sample request.';
    $('#add-original').focus();
    return;
  }
  const required = ['contact','email','country'];
  if (kind === 'distributor') required.push('company');
  const missing = required.map(key => form.elements[key]).find(input => !input.value.trim());
  if (missing) {
    message.textContent = $('#send-help').textContent;
    missing.focus();
    return;
  }
  const contact = contactDetails();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
    message.textContent = 'Enter your full reply email address.';
    form.elements.email.focus();
    return;
  }
  if (!contact.consent) {
    message.textContent = 'Please confirm permission to share your request before submitting.';
    $('#consent').focus();
    return;
  }
  const draft = current();
  let data;
  try { data = onlineRequest(kind,draft,contact); }
  catch (error) { message.textContent = error.message; return; }
  const state = {pending:true,snapshot:$('#draft').value};
  submissions.set(draft,state);
  showSubmission();
  try {
    const {reference} = await window.FZSubmit(data);
    state.reference = reference;
  } catch (error) {
    state.failure = error.message;
  } finally {
    state.pending = false;
    if (current() === draft) {
      $('#consent').checked = false;
      showSubmission();
    }
  }
};
$('#open-email').onclick=()=>{
  const mail=prepare();if(!mail)return;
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
selectKind(kind);
filter();
