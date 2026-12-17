'use strict';
(() => {
  const tool=drawingProjects, dialog=byId('drawingProject'), listInput=byId('projectList');
  const notice=text=>{ byId('projectNotice').textContent=text; };
  const node=(tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;return el};
  const track=(event,model)=>{try {window.FZTrack?.(event,model)}catch{}};

  // ──────────────────── 文件下载与询价 ────────────────────
  const saveFile=(name,contents)=>{
    const blob=name.endsWith('.zip')?contents:new Blob([contents],{type:name.endsWith('.csv')?'text/csv;charset=utf-8':'application/dxf'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  };
  let job=null, items=[], missing=[], plan;
  const SKUs=tool.panelParts;
  const models=['MSDD08-CAT5E','MSDD08-USB AB','MSDD08-HDMI'];
  const notify=(kind,rows,note)=>{
    const items=rows.map(({model,quantity})=>({model,quantity}));
    if(window.FZRequest){
      if(dialog.open)dialog.close();
      window.FZRequest({kind,items,note});
    } else {
      window.prompt('请复制申请，发送至 hongdian@126.com',note+'\n'+items.map(i=>i.model+' × '+i.quantity).join('\n'));
    }
  };

  // ──────────────────── 项目工具切换 ────────────────────
  function view(panel) {
    if(job)return;
    byId('planSection').hidden=!panel;
    byId('packSection').hidden=panel;
    byId('choosePanel').setAttribute('aria-pressed',String(panel));
    byId('choosePack').setAttribute('aria-pressed',String(!panel));
    notice('');
    if(panel) refreshPlan();else refreshPack();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    const url=new URL(location.href);
    url.hash=panel?'panel-layout':'drawing-pack';
    try { history.replaceState(null,'',url); } catch { /* Keep the current view if history is unavailable. */ }
  }
  byId('newPanel').onclick=byId('choosePanel').onclick=()=>view(true);
  byId('newPack').onclick=byId('choosePack').onclick=()=>view(false);
  byId('closeProject').onclick=()=>dialog.close();
  byId('commonFile').onclick=openPanel08;
  dialog.addEventListener('close',()=>{
    job?.abort();
    const url=new URL(location.href);
    if(['#panel-layout','#drawing-pack'].includes(url.hash)){
      url.hash='';try { history.replaceState(null,'',url); } catch { /* Keep the current view if history is unavailable. */ }
    }
  });


  // ──────────────────── 面板排孔与导出 ────────────────────
  function drawPanel(layout) {
    const {width:w,height:h,points}=layout, {width:rw,height:rh,diameter}=tool.aperture;
    // Only validated numeric coordinates enter the markup.
    const scale=Math.max(h,w/1.65), f=scale/22, pad=2.6*f;
    const windows=points.map(p=>
      '<g><rect x="'+p.left+'" y="'+(h-p.bottom-rh)+'" width="'+rw+'" height="'+rh+'"/>'+
      p.holes.map(y=>'<circle cx="'+p.x+'" cy="'+(h-y)+'" r="'+diameter/2+'"/>').join('')+
      '<text x="'+p.x+'" y="'+(h-p.y)+'" font-size="'+Math.min(6,f*1.4)+'">'+p.id+'</text></g>'
    ).join('');
    byId('planPreview').innerHTML='<svg viewBox="'+[-pad,-pad,w+2*pad,h+pad*1.5].join(' ')+'" aria-hidden="true">'+
      '<rect x="0" y="0" width="'+w+'" height="'+h+'" fill="#ebf0f4"/>'+windows+
      '<g font-size="'+f+'"><text x="'+w/2+'" y="'+(-f)+'">'+w+' mm</text>'+
      '<text transform="translate('+(-f)+' '+h/2+') rotate(-90)">'+h+' mm</text></g></svg>';
  }
  function refreshPlan() {
    const val=id=>byId(id).valueAsNumber;
    byId('py').disabled=val('pc')>=models.length;
    byId('px').disabled=val('pc')===1||models.length===1;
    const result=byId('planResult');
    plan=null;notice('');
    try {
      plan=tool.layout({width:val('pw'),height:val('ph'),columns:val('pc'),dx:val('px'),dy:val('py'),models});
      drawPanel(plan);
      result.textContent=plan.rows+' 行 · 开孔至板边最小距离　左右 '+plan.edgeX+' mm，上下 '+plan.edgeY+' mm';
    }catch(err){
      byId('planPreview').replaceChildren(node('strong','请调整面板尺寸或孔距'));
      result.textContent=err.message;
    }
    result.classList.toggle('projectInvalid',!plan);
    for(const id of ['cadPlan','planBill','sendPlan'])byId(id).disabled=!plan;
  }
  function renderPorts(focus) {
    const box=byId('ports');box.replaceChildren();
    byId('portInfo').textContent='接口顺序 · '+models.length+' 位';
    byId('addPort').disabled=models.length>=24;
    models.forEach((model,i)=>{
      const row=node('div',''), seq=node('b',i+1), img=document.createElement('img');
      const select=document.createElement('select');
      img.alt='';img.src='./parts/'+SKUs.find(p=>p.model===model).photo;
      select.setAttribute('aria-label','孔位 '+(i+1)+' 的规格');
      for(const p of SKUs)select.add(new Option(p.model,p.model,false,p.model===model));
      select.onchange=()=>{
        models[i]=select.value;
        img.src='./parts/'+SKUs.find(p=>p.model===select.value).photo;
        refreshPlan();
      };
      const up=node('button','↑'), del=node('button','×');
      up.title='孔位 '+(i+1)+' 前移';del.title='移除孔位 '+(i+1);
      up.setAttribute('aria-label',up.title);del.setAttribute('aria-label',del.title);
      up.disabled=i===0;del.disabled=models.length===1;
      up.onclick=()=>{[models[i-1],models[i]]=[models[i],models[i-1]];renderPorts(i-1)};
      del.onclick=()=>{models.splice(i,1);renderPorts(Math.min(i,models.length-1))};
      row.append(seq,img,select,up,del);box.append(row);
    });
    refreshPlan();
    if(focus!==undefined)box.children[focus]?.querySelector('select').focus();
  }
  byId('addPort').onclick=()=>{if(models.length<24){models.push(models.at(-1));renderPorts(models.length-1)}};
  for(const id of ['pw','ph','pc','px','py'])byId(id).oninput=refreshPlan;
  const bom=()=>tool.parse(models.join('\n'));
  const description=()=>{
    const rows=bom();
    const order=models.map(m=>rows.findIndex(r=>r.model===m)+1).join(',');
    return 'MSDD08 面板正视布局，单位 mm。宽 '+plan.width+'，高 '+plan.height+'，每行 '+plan.cols+
      ' 位，横距 '+plan.dx+'，纵距 '+plan.dy+'（0 表示单列或单行）。整体居中，末行靠左。按清单行号从左到右、从上到下排列 '+order+
      '。请核对具体型号、外形干涉、背部接线空间、板厚及公差后报价。';
  };
  byId('sendPlan').onclick=()=>{if(plan)notify('panel',bom(),description())};
  byId('cadPlan').onclick=()=>{
    if(!plan)return;
    saveFile('MSDD08-layout-reference-mm.dxf',tool.dxf(plan));
    track('download','MSDD08');
    notice('DXF 单位 mm。CUTOUT 为开孔，PANEL_REF 为参考板边，NOTES 为说明。');
  };
  byId('planBill').onclick=()=>{
    if(!plan)return;
    const pack=new Map([
      ['产品清单.csv',tool.csv([['完整型号','数量'],...bom().map(i=>[i.model,i.quantity])])],
      ['孔位坐标.csv',tool.coordinates(plan)],
      ['MSDD08-layout-reference-mm.dxf',tool.dxf(plan)],
      ['排版说明.txt','\ufeff'+description()+'\r\n通用开孔 18.3 × 22.9 mm，安装孔 2 × Ø4 mm，上下中心距 29 mm。\r\n仅供排版核对，未经确认请勿直接加工。']
    ]);
    saveFile('MSDD08-layout.zip',tool.zip(pack));track('download','MSDD08');
    notice('已生成孔位、产品数量、参考 DXF 和排版说明。');
  };
  function appendList(text) {
    const next=[listInput.value.trim(),text].filter(Boolean).join('\n');
    view(false);
    try {
      const rows=tool.parse(next);
      listInput.value=rows.map(i=>i.model+','+i.quantity).join('\n');
      refreshPack();
      notice('已加入清单。同款数量已合并。');
    }catch(err){notice(err.message+' 未追加，请核对清单。')}
  }
  byId('loadPack').onclick=()=>appendList(models.join('\n'));
  byId('addToPack').onclick=()=>{
    const model=current.series?byId('fullModel').value.trim():partBrowser.productFor(current)?.model||current.model;
    if(!model){byId('fullModel').focus();toast('请先填写完整型号');return}
    appendList(model);
  };
  byId('sendMissing').onclick=()=>{
    const value=q.value.trim();
    if(!value){toast('请先填写需要的型号');q.focus();return}
    const row=tool.resolve(value);
    const fmt={pdf:'PDF',dwg:'DWG','3d':'STEP / STP',hole:'开孔图',all:'安装与加工图'}[mode];
    if(row.known)track('missing_drawing',row.model);
    notify('drawing',[{model:value.slice(0,100),quantity:1}],'请提供 '+fmt+'，并注明适用型号、供货批次和版次。');
  };
  function renderItem(item) {
    const row=node('div',''), group=node('div','');
    const labels=item.files.map(d=>d===tool.series08?'通用开孔':partBrowser.format(d));
    group.append(node('b',item.model+' × '+item.quantity),node('small',labels.join(' · ')||'暂无对应文件'));
    row.append(group);
    const box=node('details','');
    box.append(node('summary',item.issues.join('，')||'核对版本与范围'));
    if(item.issues.length)box.className='projectPending';
    for(const d of item.files) {
      const info=node('p','');
      if(d===tool.series08)info.textContent=d.revision+' · '+d.note;
      else info.textContent=d.model+' · '+d.format+' · '+drawingReview.revisionFor(d)+'。'+drawingReview.versionNoteFor(d);
      if(drawingFileDates[d.sha256])info.append(' 入库更新 '+drawingFileDates[d.sha256]);
      box.append(info);
    }
    if(!item.files.length)box.append(node('p','核对完整后缀，或提交缺图申请。'));
    row.append(box);byId('packRows').append(row);
  }

  // ──────────────────── 项目清单与打包 ────────────────────
  function refreshPack() {
    const count=byId('packCount');
    notice('');items=[];count.className='';
    byId('packRows').replaceChildren();
    try {
      items=tool.parse(listInput.value);
      const files=tool.filesFor(items);
      count.textContent=items.length?items.length+' 款 · '+files.length+' 份文件 · '+(files.reduce((s,f)=>s+f.bytes,0)/1e6).toFixed(1)+' MB':'粘贴后自动核对';
      for(const item of items)renderItem(item);
      byId('buildPack').disabled=!files.length;
    }catch(err){
      items=[];count.className='projectInvalid';count.textContent=err.message;byId('buildPack').disabled=true;
    }
    missing=items.filter(i=>i.issues.length);
    const batch=byId('missingBatch');batch.replaceChildren();
    for(let i=0;i<missing.length;i+=20)batch.add(new Option('缺图第 '+(i+1)+'–'+Math.min(i+20,missing.length)+' 款',i));
    batch.hidden=missing.length<=20;
    byId('askForPack').disabled=!missing.length;
    byId('exportManifest').disabled=!items.length;
  }
  listInput.oninput=refreshPack;
  byId('packExample').onclick=()=>appendList('MSDD08-CAT5E,2\nMSDD08-HDMI\nX5RJ45-CAT6A');
  byId('clearPack').onclick=()=>{listInput.value='';refreshPack();listInput.focus()};
  byId('exportManifest').onclick=()=>saveFile('FUZUKI-revisions.csv',tool.manifest(items));
  byId('askForPack').onclick=()=>{
    const start=Number(byId('missingBatch').value);
    const batch=missing.slice(start,start+20);
    for(const i of batch)if(i.known)track('missing_drawing',i.model);
    notify('drawing',batch,'请补齐所列型号的二维、三维文件，核对开孔、供货批次、图号及版次。');
  };
  function busy(value) {
    for(const id of ['choosePanel','choosePack','packExample','clearPack','projectList','askForPack','exportManifest','missingBatch'])byId(id).disabled=value;
    byId('buildPack').textContent=value?'取消打包':'下载 ZIP';
    if(!value)refreshPack();
  }
  byId('buildPack').onclick=async()=>{
    if(job){job.abort();return}
    const controller=job=new AbortController(),files=tool.filesFor(items);
    const data=new Map([['版本与缺图清单.csv',tool.manifest(items)],['说明.txt',
      '\ufeff本包只收录匹配的图纸。清单中的数量为同款总量，请勿按文件行数累加。\r\n' +
      '三维 ZIP 内为原件，请再次解压。图框日期与版次分列说明，未注明版次的图纸请核对供货批次。\r\n'+
      'MSDD08 通用开孔只适用于面板。加工前请确认当前正式图纸、板厚和公差。']]);
    busy(true);
    let msg='';
    try {
      for(const [i,info] of files.entries()) {
        notice('正在校验 '+(i+1)+' / '+files.length+' · '+info.name);
        const timer=setTimeout(()=>controller.abort('timeout'),45000);
        try{data.set(info.name,await tool.loadFile(info,controller.signal))}
        finally{clearTimeout(timer)}
        if(controller.signal.aborted)throw Error('已取消');
      }
      saveFile('FUZUKI-drawings.zip',tool.zip(data));
      for(const item of items)if(item.files.length)track('download',item.model);
      msg='已校验并打包 '+files.length+' 份文件。请先核对包内版本与缺图清单。';
    }catch(err) {
      msg=controller.signal.reason==='timeout'?'文件读取超时，请重试。':controller.signal.aborted?'已取消打包。':err.message+'。未生成压缩包，请重试或索图。';
    }finally{job=null;busy(false);notice(msg)}
  };
  byId('save').addEventListener('click',()=>{if(current)track('download',legacy08(current)?'MSDD08':current.model)});
  byId('panel08').querySelector('a').addEventListener('click',()=>track('download','MSDD08'));
  for(const id of ['pack','category','related'])byId(id).addEventListener('click',e=>{
    if(current&&e.target.closest('a[download]'))track('download',current.model);
  });
  const openFromLink=()=>{
    if(location.hash==='#panel-layout'||location.hash==='#drawing-pack')view(location.hash==='#panel-layout');
  };
  renderPorts();openFromLink();window.addEventListener('hashchange',openFromLink);
})();
