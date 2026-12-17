'use strict';
(() => {
  const tools = [...document.querySelectorAll('.project-nav a')];

  // ──────────────────── 工具导航 ────────────────────
  function activate(id, scroll=true) {
    for (const anchor of tools) {
      const target = $(anchor.getAttribute('aria-controls'));
      target.hidden = target.id !== id;
      anchor.setAttribute('aria-expanded', String(!target.hidden));
    }
    if (id === 'comparisons') $('comparisons').open=true;
    if (scroll && id) $(id).scrollIntoView({block:'start'});
  }
  function open(id) {
    const url=new URL(location.href);
    url.hash=id;
    url.searchParams.delete('model');
    url.searchParams.delete('condition');
    url.searchParams.delete('brand');
    try { history.replaceState(null,'',url); } catch { /* Keep the current view if history is unavailable. */ }
    activate(id);
  }
  function loadHash() {
    const id=location.hash.slice(1);
    if (['batch','legacy','nameplate','comparisons'].includes(id)) activate(id);
  }
  for(const anchor of tools) anchor.addEventListener('click',e=>{
    e.preventDefault();
    const id=anchor.getAttribute('aria-controls');
    open($(id).hidden?id:'');
  });
  for(const btn of document.querySelectorAll('.project-close')) btn.onclick=()=>{
    const id=btn.closest('section').id;
    open('');
    tools.find(a=>a.getAttribute('aria-controls')===id).focus();
  };
  window.addEventListener('hashchange',loadHash);
  window.addEventListener('DOMContentLoaded',loadHash);


  // ──────────────────── 批量核对与导出 ────────────────────
  function ask(payload) {
    if (window.FZRequest) return window.FZRequest(payload);
    openMail(payload.items[0]?.model || '');
    $('conditions').value=[payload.note, ...payload.items.map(i=>i.model+' × '+i.quantity)].join('\n');
    $('conditions').maxLength=Math.max(500,$('conditions').value.length + 100);
  }

  const fieldChecks=$('fieldChecks'), txt=$('batchInput'), report=$('batchReport');
  for (const [key,label] of Object.entries(FZReview.constraints)) {
    const input=elem('input',''), item=elem('label','');
    input.type='checkbox'; input.value=key;
    item.append(input,label);
    fieldChecks.append(item);
  }
  function stale() {
    report.hidden=true;
    $('batchError').textContent='';
    $('batchRows').replaceChildren();
  }
  $('batchForm').oninput=stale;
  $('batchForm').onreset=stale;
  window.addCrossrefRow=(row,condition)=>{
    open('batch');
    const probe=txt.value.trim();
    if(condition){
      const box=[...fieldChecks.querySelectorAll('input')].find(el=>el.value===condition);
      if(probe&&!box.checked){
        $('batchError').textContent='未加入。该件要求“'+FZReview.constraints[condition]+'”，请单独核对，或勾选相同的共同条件后再加入。';
        box.focus();
        return;
      }
      box.checked=true;
    }
    const next=probe?probe+'\n'+row.brand+' '+row.code:row.brand+' '+row.code;
    if (next.split(/\r?\n/).filter(s=>s.trim()).length>20 || next.length>txt.maxLength) {
      $('batchError').textContent='清单已满，当前型号未加入。请先处理本批。';
      return;
    }
    stale();
    txt.value=next;
    txt.focus();
    txt.setSelectionRange(next.length,next.length);
  };
  $('batchExample').onclick=()=>{
    if (txt.value.trim()&&!confirm('用示例替换当前输入的清单吗？')) return;
    stale();
    txt.value='浩亭 09 45 545 1560, 3\n穆尔 4000-68000-9040012, 5\n施耐德 XB5PRJ45SP1\n4000-68000-4500004\n4000-68000-4540001\n7000-08101-2210060';
    txt.focus();
  };
  function details(entry) {
    if(!entry.row) return;
    const {row,part,state}=entry;
    const review=reviewFor(row,state==='verified'?null:entry.row.excluded?null:part,state==='verified'?part:null,entry);
    const section=elem('div','','review-body');
    section.append(elem('p',row.text));
    if (review.criteria) {
      const panel=comparisonSummary(review);
      if(state==='excluded')panel.classList.add('incompatible');
      section.append(panel);
    }
    if (review.scope) section.append(elem('p',review.scope));
    section.append(elem('p','下一步　'+review.checks));
    for(const source of review.sources) section.append(link(source.label,source.url));
    return {review,section};
  }
  function downloadCsv(rows,flags) {
    const header=['资料快照','品牌及原厂料号','数量','结论','富崎对照型号（含已排除）','关键差异','现场要求','原件资料','适用范围','待核内容','依据链接','参数对照依据','差值（富崎减原件）','补充资料'];
    const data=rows.map(item=>{
      const {row,quantity,part,label,model,reason,review}=item;
      return [FZReview.revision,model,quantity,label,part?.name,reason,flags.map(k=>FZReview.constraints[k]).join('、'),
        row?.text,review?.scope,review?.checks,review?.sources.map(s=>new URL(s.url,location.origin).href).join(' '),
        item.fit?.basis, FZReview.metricNote(item.fit), Object.values(review?.criteria||{}).map(c=>c.ask).join(' ')];
    });
    const quote=v=>{
      const text=String(v??'').replaceAll('"','""');
      return '"'+(/^\s*[=+@-]/.test(text)?"'":"")+text+'"';
    };
    const file=new Blob(['\uFEFF',[header,...data].map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const a=elem('a','');
    a.href=URL.createObjectURL(file);
    a.download='FUZUKI-替代核对-'+FZReview.revision+'.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  $('batchForm').onsubmit=e=>{
    e.preventDefault();
    stale();
    const flags=[...fieldChecks.querySelectorAll(':checked')].map(b=>b.value);
    let rows;
    try { rows=FZReview.batch(all,txt.value,flags); }
    catch(err) { $('batchError').textContent=err.message; txt.focus(); return; }
    const counts=new Map();
    for (const entry of rows) {
      counts.set(entry.label,(counts.get(entry.label)||0)+1);
      const body=details(entry);
      const container=elem(body?'details':'div','','review-entry');
      const summary=elem(body?'summary':'div','','review-heading');
      const original=elem('span','');
      original.append(elem('b',entry.model),elem('small',' × '+entry.quantity));
      const paired=entry.part?.name;
      summary.append(original,elem('span',entry.label,'review-label review-'+entry.state),
        elem('strong',paired ? (entry.state==='excluded'?'排除 ':'')+paired : '—'),elem('span',entry.reason));
      if (body) summary.append(elem('i','','review-arrow'));
      container.append(summary);
      if (body) {container.append(body.section);entry.review=body.review;}
      $('batchRows').append(container);
    }
    const criteria=flags.map(k=>FZReview.constraints[k]).join('、');
    $('reportMeta').textContent='资料快照 '+FZReview.revision+'　·　'+rows.length+' 行　'+
      Array.from(counts,([k,n])=>k+' '+n).join(' / ')+'。'+(criteria?'现场要求为'+criteria+'。':'')+
      '展开查看依据。待核和改造方案须由工程师确认。';
    $('batchCsv').onclick=()=>downloadCsv(rows,flags);
    $('batchRequest').onclick=()=>ask(FZReview.request(rows,flags));
    report.hidden=false;
    report.focus({preventScroll:true});
    report.scrollIntoView({block:'start'});
    for(const entry of new Map(rows.map(item=>[item.model,item])).values()) FZReview.track(entry);
  };
  let closed=[];
  $('batchPrint').onclick=()=>{
    closed=[...report.querySelectorAll('details:not([open])')];
    closed.forEach(el=>el.open=true);
    document.body.classList.add('print-review');
    window.print();
  };
  window.addEventListener('afterprint',()=>{
    closed.forEach(el=>el.open=false);
    closed=[];
    document.body.classList.remove('print-review');
  });

  const legacy=$('legacyForm'), model=legacy.elements.model;
  function showLegacy() {
    $('legacyHint').replaceChildren();
    const flags=legacy.elements.mode.value==='需沿用原开孔与原框'?['frame']:[];
    const entry=FZReview.evaluate(all,model.value,flags);
    if(!entry.row)return;
    const source=link('原厂资料',entry.row.url);
    $('legacyHint').append(elem('p',entry.model+'　'+entry.label+' · '+entry.reason),source);
  }
  legacy.oninput=showLegacy;
  window.legacyCrossref=code=>{open('legacy');model.value=code;showLegacy()};
  $('legacyExample').onclick=()=>{
    if(model.value.trim()&&!confirm('将当前料号换成示例料号吗？')) return;
    window.legacyCrossref('穆尔 7000-08101-2210060');
  };
  legacy.onsubmit=e=>{
    e.preventDefault();
    const old=model.value.trim();
    if(!old){model.focus();return;}
    ask({kind:'crossref',items:[{model:old,quantity:1}],
      note:['老件换型核对，原厂停产状态及供货情况需再确认。',legacy.elements.mode.value,legacy.elements.note.value.trim()].join('\n')});
  };

  // Load the OCR worker, WebAssembly and language data from this site only after a file is chosen.
  const file=$('plateFile'), image=$('platePreview'), status=$('plateStatus'), code=$('plateCode');

  // ──────────────────── 铭牌识别 ────────────────────
  const base=new URL('./ocr/',document.baseURI);
  let engine, task=0, worker;
  function loadOcr() {
    if (!engine) engine=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('tesseract.min.js',base).href;
      script.onload=()=>resolve(window.Tesseract);
      script.onerror=()=>{engine=null;reject(Error('OCR load failed'))};
      document.head.append(script);
    });
    return engine;
  }
  function clearPlate() {
    task++;
    worker?.terminate();
    worker=null;
    if(image.src) URL.revokeObjectURL(image.src);
    image.removeAttribute('src');
    image.hidden=true;
    file.value=code.value=status.textContent='';
    $('clearPlate').hidden=true;
    $('platePicks').replaceChildren();
  }
  $('clearPlate').onclick=clearPlate;
  $('choosePlate').onclick=()=>file.click();
  $('plateForm').onsubmit=e=>{
    e.preventDefault();
    if(!code.value.trim()){code.focus();return;}
    input.value=code.value.trim(); brand.value='';
    lookup();
  };
  file.onchange=async()=>{
    const chosen=file.files[0];
    if(!chosen)return;
    clearPlate();
    const token=task;
    if(!['image/jpeg','image/png','image/webp'].includes(chosen.type)||chosen.size>12*1024*1024){
      status.textContent='请选择 12 MB 以内的 JPG、PNG 或 WebP，也可手动输入型号。';return;
    }
    image.src=URL.createObjectURL(chosen);
    image.hidden=false;
    $('clearPlate').hidden=false;
    status.textContent='正在加载本地识别工具…';
    const timeout=setTimeout(()=>{
      if(task===token) {
        task++;
        worker?.terminate();worker=null;
        status.textContent='读取超时，请重新拍摄或手动输入型号。';
      }
    },45000);
    let local;
    try {
      await image.decode();
      if(task!==token)return;
      if (!window.Worker || !window.WebAssembly || image.naturalWidth*image.naturalHeight>36000000)throw Error('Image or browser not supported');
      const canvas=document.createElement('canvas');
      const scale=Math.min(2,1800/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.filter='grayscale(100%) contrast(135%)';
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const ocr=await loadOcr();
      if(task!==token)return;
      local=await ocr.createWorker('eng',1,{
        workerPath:new URL('worker.min.js',base).href,workerBlobURL:false,
        corePath:new URL('tesseract-core-lstm.js',base).href,
        langPath:base.href.slice(0,-1),cacheMethod:'none',
        errorHandler:()=>{if(task===token)status.textContent='本机识别暂不可用，请手动输入。'}
      });
      if(task!==token)return;
      worker=local;
      status.textContent='正在读取铭牌…';
      await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
      const {data}=await worker.recognize(canvas);
      if(task!==token)return;
      const options=FZReview.readCodes(all,data.text);
      status.textContent=options.length?'点击识别结果填入，核对后再查询。':'未读到完整型号，请裁剪后重试，或手动输入。';
      for(const option of options) {
        const b=elem('button',option,'outline');
        b.onclick=()=>{code.value=option;code.focus()};
        $('platePicks').append(b);
      }
      if(options.length===1&&!code.value)code.value=options[0];
    } catch {
      if(token===task)status.textContent='照片或浏览器暂不支持识别，请换一张清晰照片或手动输入。';
    } finally {
      clearTimeout(timeout);
      if(local&&worker===local)worker=null;
      local?.terminate();
    }
  };
})();
