'use strict';
// Project packs are assembled locally. Only a deliberate request opens the contact form.
const drawingProjects = (() => {
  const series08 = Object.freeze({
    model:'MSDD08', fileName:'MSDD08-panel-cutout.pdf', format:'PDF', bytes:59320,
    sha256:'8862cef7e078a5c66a40eaaf1a6a568f498c577553bac6c4925bc7cf6d520b68',
    revision:'开孔依据 20250506 第二版', note:'仅适用 MSDD08 面板，不含 KMSDD08，不代表产品外形或后端空间。'
  });
  const key = s => s.normalize('NFKC').trim().toUpperCase().replace(/[‐‑‒–—−]/g,'-').replace(/\s+/g,' ');
  const panelParts = partBrowser.lookup('').filter(p => /^MSDD08-/.test(p.model));
  const panelSet = new Set(panelParts.map(p=>p.model));
  const allLabels = new Map();
  for(const d of catalog) {
    if(d.series)continue;
    const id=key(d.model);
    if(!allLabels.has(id))allLabels.set(id,[]);
    allLabels.get(id).push(d);
  }

  // ──────────────────── 型号与数量 ────────────────────
  function resolve(value) {
    const k=key(value);
    let p=partBrowser.exact(value);
    if(!p && k.startsWith('MSDD08-')) {
      const candidates=panelParts.filter(v=>key(v.model).replaceAll(' ','')===k.replaceAll(' ',''));
      if(candidates.length===1)p=candidates[0];
    }
    // Catalog assignments take priority over labels. Never broaden a known SKU to a family.
    const docs=p?p.files:allLabels.get(k)||[];
    const model=p?.model||docs[0]?.model||value;
    const panel=(p || docs.length || k==='MSDD08') && is08(model);
    const files=docs.filter(d=>!legacy08(d)&&!drawingReview.onHold(d));
    const issues=[];
    if(docs.some(legacy08)) issues.push('旧图开孔有差异，已排除旧图');
    if(docs.some(drawingReview.onHold)) issues.push('待核图纸已排除');
    if(!p && !docs.length && !panel) issues.push('完整型号待核');
    if(k!=='MSDD08') {
      if(!files.some(d=>d.format==='PDF'||d.format==='DWG')) issues.push('缺二维图');
      if(!files.some(model3D)) issues.push('缺三维图');
      if(files.some(d=>d.localPdf||d.packed)) issues.push('含装配参考，供货版待核');
    }
    if(panel)files.unshift(series08);
    return {model,files,issues,known:Boolean(p||docs.length||panel)};
  }
  function parse(text) {
    const lines=text.split(/\r?\n/), result=new Map();
    for(const [i,line] of lines.entries()) {
      const clean=line.normalize('NFKC').trim();
      if(!clean)continue;
      // A plain trailing number can be part of a drawing name (e.g. CES-BES 16).
      const m=clean.match(/^(.*?)(?:\t+|,|×|\*|\s+[xX]\s*)\s*(\d+)$/);
      const model=(m?m[1]:clean).trim(), quantity=m?Number(m[2]):1;
      if(!/^[\p{L}\p{N}][\p{L}\p{N} ._()\/+°·‐‑‒–—−-]{0,79}$/u.test(model) || !/\d/.test(model))
        throw Error('第 '+(i+1)+' 行请填写完整型号，数量用逗号或制表符分开。');
      const item=resolve(model), k=key(item.model);
      const total=quantity+(result.get(k)?.quantity||0);
      if(quantity<1 || total>99999)throw Error('第 '+(i+1)+' 行请核对数量，每款合计 1 至 99999。');
      result.set(k,{...item,quantity:total});
      if(result.size>50)throw Error('每次最多整理 50 款，超出请分批。');
    }
    return [...result.values()];
  }

  // ──────────────────── 文件校验与清单 ────────────────────
  function fileInfo(d) {
    const fileName=d.remote?d.id+'.zip':d.fileName;
    const meta=d.remote?stepZips[d.id]:null;
    if(d.remote && (!meta || meta.sha256!==d.sha256 || !archiveHashes[d.id]))throw Error('请核对 '+d.model+' 的压缩包版本。');
    return {name:(d.remote?'packs/':'cad/')+fileName, bytes:d.remote?meta.bytes:d.bytes,
      sha256:d.remote?archiveHashes[d.id]:d.sha256};
  }
  function filesFor(items) {
    const files=new Map();
    for(const {files:docs} of items)for(const d of docs){
      const info=fileInfo(d);
      files.set(info.name,info);
    }
    return [...files.values()];
  }
  async function loadFile(info,signal) {
    if(!globalThis.crypto?.subtle)throw Error('请使用 HTTPS 浏览器校验图纸。');
    const res=await fetch('./'+info.name,{signal,redirect:'error',credentials:'same-origin'});
    if(!res.ok)throw Error('文件读取失败 · '+info.name);
    const data=new Uint8Array(await res.arrayBuffer());
    const digest=await crypto.subtle.digest('SHA-256',data);
    const hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
    if(data.length!==info.bytes || hex!==info.sha256)throw Error('文件版本校验失败 · '+info.name);
    return data;
  }
  const csv=rows=>'\ufeff'+rows.map(row=>row.map(value=>'"'+String(value).replace(/^\s*[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
  function manifest(items) {
    const rows=[['完整型号','清单总数量（同款不累加）','对应图面','格式','文件路径','入库更新日期','版次或依据','适用范围与变更','缺少或待核','文件 SHA-256','包内原件 SHA-256']];
    for(const item of items) {
      for(const d of item.files.length?item.files:[null]) {
        const info=d?fileInfo(d):null;
        rows.push([item.model,item.quantity,d?.model||'',d?.format||'',info?.name||'',drawingFileDates[d?.sha256]||'',
          !d?'':d===series08?d.revision:drawingReview.revisionFor(d),
          !d?'':d===series08?d.note:drawingReview.versionNoteFor(d),
          item.issues.join('、'),info?.sha256||'',d?.remote?d.sha256:'']);
      }
    }
    return csv(rows);
  }

  // ──────────────────── 排孔与参考图 ────────────────────
  // All dimensions in millimetres. User-entered pitches are a layout choice, not
  // mechanical minimums. The test covers through-cuts, not housings or tolerances.
  const round=n=>Math.round(n*1000)/1000;
  const aperture=Object.freeze({width:18.3,height:22.9,diameter:4,span:29});
  function layout({width,height,columns,dx,dy,models}) {
    if(!models.length||models.length>24||!models.every(s=>panelSet.has(s)))throw Error('请选 1 至 24 个 MSDD08 目录规格。');
    if(!Number.isInteger(columns)||columns<1||columns>24)throw Error('每行可放 1 至 24 个接口。');
    const cols=Math.min(columns,models.length), rows=Math.ceil(models.length/cols);
    const nums=[width,height,...(cols>1?[dx]:[]),...(rows>1?[dy]:[])];
    if(!nums.every(n=>Number.isFinite(n)&&n>0&&n<=3000&&Math.abs(n*10-Math.round(n*10))<1e-7))
      throw Error('尺寸请填 0.1 至 3000 mm，保留一位小数。');
    const {width:w,height:h,span,diameter}=aperture;
    if(cols>1&&dx<=w)throw Error('相邻窗口相接或重叠，横向中心距须大于 '+w+' mm。');
    if(rows>1&&dy<=span+diameter)throw Error('相邻安装孔可能相接或重叠，纵向中心距须大于 '+(span+diameter)+' mm。');
    const spanX=cols>1?round((cols-1)*dx):0,spanY=rows>1?round((rows-1)*dy):0;
    const minW=round(w+spanX),minH=round(span+diameter+spanY);
    if(width<=minW||height<=minH)throw Error('开孔触及或超出边缘。面板宽须大于 '+minW+' mm，高须大于 '+minH+' mm。');
    const points=models.map((model,i)=>{
      const x=round((width-spanX)/2+(cols>1?dx*(i%cols):0));
      const y=round((height+spanY)/2-(rows>1?dy*Math.floor(i/cols):0));
      return {id:i+1,model,x,y,left:round(x-w/2),bottom:round(y-h/2),
        holes:[round(y-span/2),round(y+span/2)]};
    });
    return {width,height,cols,rows,points,dx:cols>1?dx:0,dy:rows>1?dy:0,
      edgeX:round((width-minW)/2),edgeY:round((height-minH)/2)};
  }
  function coordinates(plan) {
    return csv([['孔位','完整型号','窗口中心 X (mm)','窗口中心 Y (mm)','下孔中心 Y (mm)','上孔中心 Y (mm)','原点'],
      ...plan.points.map(p=>[p.id,p.model,p.x,p.y,...p.holes,'正视图左下角，右为 +X，上为 +Y，安装孔与窗口同 X'])]);
  }
  function dxf(plan) {
    const out=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$MEASUREMENT',70,1,9,'$INSUNITS',70,4,0,'ENDSEC',
      0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,4];
    for(const [layer,color] of [['0',7],['CUTOUT',5],['PANEL_REF',8],['NOTES',3]])
      out.push(0,'LAYER',2,layer,70,0,62,color,6,'CONTINUOUS');
    out.push(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
    function box(layer,x,y,w,h) {
      out.push(0,'POLYLINE',8,layer,66,1,70,1,10,0,20,0,30,0);
      for(const [a,b] of [[x,y],[x+w,y],[x+w,y+h],[x,y+h]])out.push(0,'VERTEX',8,layer,10,round(a),20,round(b),30,0);
      out.push(0,'SEQEND',8,layer);
    }
    function note(x,y,text) {out.push(0,'TEXT',8,'NOTES',10,x,20,y,30,0,40,2.5,1,text)}
    box('PANEL_REF',0,0,plan.width,plan.height);
    note(0,round(plan.height+4),'MSDD08 / mm / LAYOUT ONLY - CHECK FIT & TOLERANCES');
    for(const p of plan.points) {
      box('CUTOUT',p.left,p.bottom,aperture.width,aperture.height);
      for(const y of p.holes)out.push(0,'CIRCLE',8,'CUTOUT',10,p.x,20,y,30,0,40,aperture.diameter/2);
      note(round(p.x-1),p.y,String(p.id));
    }
    return [...out,0,'ENDSEC',0,'EOF',''].join('\r\n');
  }

  // ──────────────────── 压缩包写入 ────────────────────
  // ZIP32 stored entries, local and central headers. Source PDFs/ZIPs are already compressed.
  const table=Uint32Array.from({length:256},(_,v)=>{
    for(let i=0;i<8;i++)v=v&1?(v>>>1)^0xedb88320:v>>>1;
    return v;
  });
  function zip(files) {
    const enc=new TextEncoder(), parts=[], central=[];
    let offset=0,total=0;
    const now=new Date();
    const time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
    const date=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
    for(const [name,raw] of files) {
      const filename=enc.encode(name), data=/\.(csv|txt|dxf)$/i.test(name)?enc.encode(raw):raw;
      let crc=0xffffffff;
      for(let i=0;i<data.length;i++)crc=(crc>>>8)^table[(crc^data[i])&255];
      const local=new DataView(new ArrayBuffer(30)), record=new DataView(new ArrayBuffer(46));
      local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(6,0x800,true);
      local.setUint16(10,time,true);local.setUint16(12,date,true);local.setUint32(14,~crc,true);
      local.setUint32(18,data.length,true);local.setUint32(22,data.length,true);local.setUint16(26,filename.length,true);
      record.setUint32(0,0x02014b50,true);record.setUint16(4,20,true);
      new Uint8Array(record.buffer,6,26).set(new Uint8Array(local.buffer,4,26));record.setUint32(42,offset,true);
      parts.push(local.buffer,filename,data);central.push(record.buffer,filename);
      offset+=30+filename.length+data.length;total+=46+filename.length;
    }
    const end=new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true);end.setUint16(8,files.size,true);end.setUint16(10,files.size,true);
    end.setUint32(12,total,true);end.setUint32(16,offset,true);
    return new Blob([...parts,...central,end.buffer],{type:'application/zip'});
  }
  return {series08,panelParts,resolve,parse,filesFor,manifest,loadFile,layout,aperture,coordinates,dxf,csv,zip};
})();
