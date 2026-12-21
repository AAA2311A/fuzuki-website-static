(() => {
  'use strict';
  const labels = {sample:'样品申请',export:'海外询价',oem:'定制需求',distributor:'经销合作',quality:'质量资料',crossref:'替代核对',drawing:'图纸申请',panel:'面板方案'};
  const attempts = new Map();
  const value = v => String(v ?? '').trim();
  const canonical = v => value(v).normalize('NFKC').toUpperCase().replace(/[‐‑‒–—−]/g,'-');
  const en = () => document.documentElement.lang.startsWith('en');
  const fail = (zh, english) => { throw new Error(en() ? english : zh); };

  // ──────────────────── 联系信息与明细校验 ────────────────────
  function prepare(p) {
    if (!p || !Object.hasOwn(labels,p.kind) || p.consent !== true)
      fail('请核对后同意提交。','Please review the request and confirm consent.');
    const contact = value(p.email || p.contact);
    if (contact.length > 120 || !/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[\d ()-]{7,30})$/.test(contact) ||
        (!contact.includes('@') && !/^\d{7,20}$/.test(contact.replace(/\D/g,''))))
      fail('请核对电话或邮箱。','Please check your contact details.');
    const fields = [['Name',p.name],['Company',p.company],['Destination',p.country]];
    const note = ['[FZ:'+p.kind+']', ...fields.filter(([,v])=>value(v)).map(([k,v])=>k+' '+value(v).replace(/[\r\n]+/g,' ')),value(p.note)].filter(Boolean).join('\n');
    if (note.length > 500 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(note))
      fail('说明过长或有特殊控制字符，请缩短后再试。','Shorten the notes or remove control characters.');
    if (p.items.length > 20)
      fail('每次最多提交 20 款，请分批提交。','Send up to 20 models per request.');
    const items = p.items.map(i => {
      const name = value(i.model), quantity = i.quantity;
      if (!name || name.length > 100 || /[\x00-\x1f<>\x7f]|^[=+@]/.test(name) ||
          !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000)
        fail('请核对每款型号及件数，数量需为 1 至 100000 的整数。','Check model names and quantities (1–100,000).');
      return {name,quantity};
    });
    if (!items.length && (!value(p.note) || ['sample','panel'].includes(p.kind)))
      fail('请补充型号或具体需求。','Please include the requested model or application.');
    return {consent:true,contact,note,kind:items.length ? 'purchase' : 'selection',items};
  }
  // ──────────────────── 询价提交与回执 ────────────────────
  async function post(payload,requestId) {
    const body = JSON.stringify({requestId,...payload});
    if (new TextEncoder().encode(body).length > 16384)
      fail('请求超过 16 KB，请缩短说明或分批提交。','Shorten the notes or split your request into smaller batches.');
    let response;
    try {
      response = await fetch('/api/v1/public/selection/inquiry', {
        method:'POST', headers:{'Content-Type':'application/json'}, credentials:'omit',
        redirect:'error', signal:AbortSignal.timeout(20000), body
      });
    } catch {
      fail('未收到服务器回复，请检查网络后重试。','No response. Check your connection and try again.');
    }
    const result = await response.json().catch(()=>null);
    if (response.status === 403 && result?.code === 'PREVIEW_ONLY')
      fail('测试预览环境禁止提交正式工单，本次未创建工单。','Preview only. No inquiry was submitted.');
    if (response.status === 429)
      fail('提交过于频繁，请稍后重试。','Too many requests. Please try again later.');
    if (response.status === 400)
      fail('请核对联系方式、型号、数量和说明后重试。','Check your contact details, models, quantities and notes.');
    if (response.status === 200 || response.status === 201) {
      const reference = result?.reference?.trim();
      if (reference) return {reference};
      fail('未收到受理编号，请保持内容不变并重试。','No reference received. Retry without changing the request.');
    }
    fail('暂时无法受理，请稍后重试或通过邮件联系。','Service unavailable. Try again later or contact us by email.');
  }

  window.FZSubmit = async function submit(p) {
    const payload = prepare(p);
    const snapshot = JSON.stringify(payload);
    let state = attempts.get(snapshot);
    if (!state) {
      state = {requestId:crypto.randomUUID()};
      attempts.set(snapshot,state);
    }
    // The server may have accepted a request even if its response was lost.
    state.pending ??= post(payload,state.requestId).catch(error=>{
      state.pending = null;
      throw error;
    });
    return state.pending;
  };
  window.FZTrack = () => {};

  // ──────────────────── 清单导入与询价表单 ────────────────────

  function node(tag, text) {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    return n;
  }
  // Only known catalog entries may be imported. Never propagate notes, contact info or OCR text.
  function publicList(kind,items){
    if(!Array.isArray(items)||!items.length||items.length>20)return;
    const names=new Map();
    const add=v=>names.set(canonical(v),v);
    if(kind==='crossref'&&window.catalogue?.original){
      for(const row of window.catalogue.original){add(row.code);add(row.brand+' '+row.code)}
    }else if(['drawing','panel'].includes(kind)&&document.documentElement.dataset.site==='drawings'){
      for(const [model] of partNumbers)if(kind==='drawing'||/^MSDD08-/i.test(model))add(model);
    }else return;
    const rows=[];
    for(const item of items){
      const model=names.get(canonical(item.model)),quantity=item.quantity;
      if(!model||!Number.isSafeInteger(quantity)||quantity<1||quantity>100000)return;
      rows.push({model,quantity});
    }
    return rows;
  }
  const optionsByKind={
    drawing:{step:'STEP / STP',hole:'开孔图',size:'尺寸图'},
    crossref:{cold:'低于 −20 °C 工作',ip67:'正面需达到 IP67',frame:'必须沿用原框'}
  };
  function requiredOptions(kind,keys){
    return Object.entries(optionsByKind[kind]||{}).filter(([k])=>keys.includes(k));
  }
  window.addEventListener('DOMContentLoaded',()=>{
    if(!location.hash.startsWith('#fz=')||location.hash.length>9000)return;
    const data=new URLSearchParams(location.hash.slice(1)),kind=data.get('fz');
    const models=data.getAll('model'),counts=data.getAll('qty');
    if(models.length!==counts.length||!counts.every(n=>/^[1-9]\d{0,5}$/.test(n)))return;
    const items=publicList(kind,models.map((model,i)=>({model,quantity:Number(counts[i])})));
    if(!items)return;
    try { history.replaceState(history.state,'',location.pathname+location.search); } catch { /* Keep the current view if history is unavailable. */ }
    const needs=requiredOptions(kind,data.getAll('need')).map(([,v])=>v);
    const note=needs.length?(kind==='drawing'?'请提供以下资料并核对供货版次。':'请按以下现场要求核对候选。')+needs.join('、'):'';
    window.FZRequest({kind,items,note});
  });
  window.FZRequest = function openRequest(request) {
    const {kind}=request;
    const items = request.items.map(i=>({model:value(i.model),quantity:i.quantity}));
    const lines = items.map(i=>i.model+' × '+i.quantity);
    const dialog = node('dialog');
    dialog.className='fz-intake';
    dialog.setAttribute('aria-labelledby','fz-intake-title');
    const title = node('h2',labels[kind]); title.id='fz-intake-title';
    const close = node('button','关闭'); close.type='button';close.onclick=()=>dialog.close();
    const header=node('header');header.append(title,close);
    const form = node('form');
    if (lines.length) form.append(node('pre',lines.join('\n')));
    const note=node('textarea');note.rows=4;note.value=value(request.note);
    const contact=node('input');contact.required=true;contact.maxLength=120;contact.autocomplete='email';contact.placeholder='电话或 name@company.com';
    const agree=node('input');agree.type='checkbox';agree.required=true;
    const notes=node('label','需求说明');notes.append(note);
    const address=node('label','回复电话或邮箱');address.append(contact);
    const permission=node('label');permission.className='fz-permission';
    permission.append(agree,'我同意富崎使用以上信息处理本次需求并联系我。');
    const copy=node('button','复制清单');copy.type='button';
    const send=node('button','提交需求');send.type='submit';send.className='fz-primary'; send.disabled=true;
    const state=node('p');state.setAttribute('role','status');state.setAttribute('aria-live','polite');
    const actions=node('div');actions.className='fz-actions';actions.append(copy,send);
    form.append(notes,address,permission,actions);
    dialog.append(header,form,state);
    const invalid=()=>{agree.checked=false;send.disabled=true;state.textContent=''};
    contact.oninput=note.oninput=invalid;
    agree.onchange=()=>{send.disabled=!agree.checked};
    copy.onclick=async()=>{
      const text = [labels[kind],...lines,note.value].join('\n');
      try {await navigator.clipboard.writeText(text);state.textContent='已复制清单，不含联系方式。'}
      catch {const manual=node('textarea');manual.value=text;manual.readOnly=true;state.replaceChildren(manual);manual.select()}
    };
    let pending = false;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(pending || !agree.checked) return;
      pending = true;
      for(const n of [send,contact,agree,note,close]) n.disabled=true;
      state.textContent='正在提交…';
      try {
        const {reference}=await window.FZSubmit({kind,items,contact:contact.value,note:note.value,consent:true});
        form.remove(); state.textContent='已受理，回执编号 '+reference;
        close.textContent='完成';close.disabled=false;close.focus();
      } catch(e) {
        state.textContent=e.message;
        for(const n of [send,contact,agree,note,close]) n.disabled=false;
      } finally {pending=false}
    };
    dialog.oncancel=e=>{if(pending)e.preventDefault()};
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  };
})();
