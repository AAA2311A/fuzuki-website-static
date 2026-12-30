import {useEffect,useState,useRef} from 'react';
import {Link} from './JourneyLink';
import CopyableSummary from './JourneySummary';
import {plate,svgURL} from './panel-art';
import {searchPanels,trialPlate} from './panel-match';
import {
  series,extraSeries,exactSeries,seriesInfo,layoutPresets,layoutNames,inventory,idOf,models,codeLabel,label,posName,shapes,choices,
  validSlots,slotAlternatives,listedSlots,positionNote,samplePage,findReference,seriesPair,similarPanelPorts,
  type Series,type Model,
} from './panel-layouts';
import type {PanelProducts} from './panel-requirements';
import PanelSeries,{first,thumbnail,hasFront,modelPhoto} from './PanelSeries';
import {catalogueModels,familyCount} from './panel-layouts';
import { guides, guideUrl } from './selection-guides';
import PanelPricing,{quoteText} from './PanelPricing';
import './panel-bench.css';

const KEY='fuzuki.position-editor.v2';
const blank={width:'',height:'',thickness:'',quantity:'1',fixed:'',notes:'',protection:''};
const total=catalogueModels.length;
const historical=models.filter(m=>m.history);
function distinct(values:string[]){return [...new Set(values)];}
const brief=(m:Model,en:boolean)=>codeLabel(m,en)+(m.variant?' · '+m.variant:'');
const labelOf=(v:string,en:boolean)=>v.startsWith('m')?v.slice(1)+' · '+label(v,en):label(v,en);

export default function PanelBench({locale,products,manual,showAll=false,startSeries}:{locale:string;products:PanelProducts;manual:(f:Series)=>void;showAll?:boolean;startSeries?:Series}) {
 const en=locale==='en';
 const [folded,setFolded]=useState(true);
 const [more,setMore]=useState(false);
 const [reviewing,setReviewing]=useState(false);
 const focusBoard=()=>requestAnimationFrame(()=>{
   document.querySelector('.pb-head')?.scrollIntoView({block:'start'});
 });
 const [catalog,setCatalog]=useState(showAll);
 const [historyOnly,setHistoryOnly]=useState(false);
 const [catalogScope,setCatalogScope]=useState<Series|''>(showAll ? startSeries||'' : '');
 const [codeFilter,setCodeFilter]=useState('');
 const browse=(which:Series|''='',legacy=false)=>{
   setCatalogScope(which);setHistoryOnly(legacy);setCodeFilter('');setCatalog(true);setOpen(false);
   focusBoard();
 };
 const normalize=(value:string)=>value.normalize('NFKC').toUpperCase().replace(/[\s-]/g,'');
 const typedSeries=exactSeries(codeFilter);
 const textFilter=normalize(codeFilter);
 const filtered=textFilter&&catalog&&!historyOnly?searchPanels(codeFilter):undefined;
 const portMatches=filtered&&!filtered.unknown&&Object.keys(filtered.demand).length?new Set(filtered.hits.map(hit=>hit.model)):undefined;
 const matchesCatalogue=(m:Model)=>{
   if(catalogScope&&catalogScope!==m.family)return false;
   if(typedSeries)return typedSeries===m.family;
   if(portMatches)return portMatches.has(m);
   return !textFilter||normalize(m.code+' '+m.family+' '+m.variant+' '+listedSlots(m,en)).includes(textFilter);
 };
 const library=(historyOnly?historical:catalogueModels).filter(matchesCatalogue);
 const accessories=historyOnly?[]:models.filter(m=>m.accessory&&matchesCatalogue(m));
 const t=(cn:string,eng:string)=>en?eng:cn;
 const [source,setSource]=useState(first(startSeries||'A'));
 const [slots,setSlots]=useState(source.slots);
 const [at,setAt]=useState(source.family==='A'?1:0);
 const [form,setForm]=useState({...blank});
 const [loaded,setLoaded]=useState(false);
 const [query,setQuery]=useState('');
 const [open,setOpen]=useState(false);
 const [cursor,setCursor]=useState(0);
 const [scope,setScope]=useState<Series|''>('');
 const [shown,setShown]=useState('');
 const [filter,setFilter]=useState('');
 const [hint,setHint]=useState('');
 const [photoKey,setPhotoKey]=useState('');
 const [photoError,setPhotoError]=useState(false);
 const modal=useRef<HTMLDialogElement>(null);
 const input=useRef<HTMLInputElement>(null);
 const finder=useRef<HTMLDivElement>(null);
 const f=source.family;
 const meta=seriesInfo[f];
 const comparing=catalog&&!historyOnly&&catalogScope&&seriesPair(f)?.targets.includes(catalogScope)?catalogScope:undefined;
 const cutout=(family:Series)=>seriesInfo[family][2]?seriesInfo[family][2]+' mm':t('开孔待核','To confirm');
 const similar=comparing?new Set(library.filter(m=>similarPanelPorts(source,slots,m))):undefined;
 if(similar?.size)library.sort((a,b)=>Number(similar.has(b))-Number(similar.has(a)));
 const spots=shapes[source.shape]!;
 const pos=spots[at];
 const matched=findReference(slots,source);
 const ref=matched||source;
 const changed=!matched;
 const model=codeLabel(ref,en);
 const pid=!ref.review&&ref.pid&&products['pid:'+ref.pid]?.id;
 const hasSlots=spots.length>0;
 const slotLabel=(i:number)=>posName(spots[i]!,en);
 const page=samplePage(ref);
 const options=choices(source,at);
 const related=slotAlternatives(source,at,slots);
 const locked=options.length===0;
 const [allLayouts,setAllLayouts]=useState(false);
 const presets=layoutPresets(f);
 const activeLayout=presets.find(m=>m.shape===source.shape&&
   (!['KJD','KJ','KJ1','M1'].includes(m.shape)||!!inventory(slots).power));
 const visibleLayouts=allLayouts?presets:activeLayout&&!presets.slice(0,3).includes(activeLayout)
   ?[...presets.slice(0,2),activeLayout]:presets.slice(0,3);
 const legacyCount=historical.filter(m=>m.family===f).length;
 const choose=(m:Model,focus?:number)=>{
   setAllLayouts(false);
   setCatalog(false);setFolded(true);setReviewing(false);setMore(false);setSource(m);setSlots(m.slots);setAt(focus!==undefined&&shapes[m.shape]?.[focus]?focus:['A','AJ','P','AP','AR'].includes(m.family)?1:0);
   setFilter('');setOpen(false);setQuery('');setScope('');setHint('');setShown('');
 };
 useEffect(()=>{
  try{
   const previous=JSON.parse(sessionStorage.getItem(KEY)||'null');
   if(previous){
    const m=models.find(item=>idOf(item)===previous.id);
    if(m&&validSlots(m,previous.slots)){
      if(!startSeries||m.family===startSeries){
        setSource(m);setSlots(previous.slots);setAt(Number.isInteger(previous.at)&&shapes[m.shape]![previous.at]?previous.at:0);
      }
      const fields={...blank};
      for(const key of Object.keys(fields) as Array<keyof typeof fields>)if(typeof previous.form?.[key]==='string')fields[key]=previous.form[key].slice(0,key==='notes'?400:80);
      setForm(fields);
    }
   }
  }catch{/* A private tab may disallow storage. */}
  const params=new URLSearchParams(window.location.search);
  const ports=params.get('ports')?.trim().slice(0,90);
  const requested=params.get('model')?.trim().toUpperCase();
  const direct=requested?catalogueModels.filter(m=>m.code===requested):[];
  if(ports){setQuery(ports);setOpen(true)}
  else if(!startSeries&&!showAll&&direct.length===1&&hasFront(direct[0]!))choose(direct[0]!);
  setLoaded(true);
  const outside=(e:Event)=>{if(!finder.current?.contains(e.target as Node))setOpen(false)};
  document.addEventListener('pointerdown',outside);return ()=>document.removeEventListener('pointerdown',outside);
 },[]);
 useEffect(()=>{
  if(loaded)try{sessionStorage.setItem(KEY,JSON.stringify({id:idOf(source),at,slots,form}))}catch{/* memory-only */}
 },[loaded,at,slots,source,form]);
 useEffect(()=>{
  if(!loaded)return;
  // Once edited, a shared model link must not overwrite the draft on refresh.
  const url=new URL(window.location.href);
  const shared=url.searchParams.get('model');
  if(shared&&shared.toUpperCase()!==matched?.code){
    url.searchParams.delete('model');
    window.history.replaceState(window.history.state,'',url.href);
  }
 },[loaded,matched]);
 useEffect(()=>{
  if(!open)return;
  finder.current?.querySelector('[data-current="true"]')?.scrollIntoView({block:'nearest'});
 },[cursor,open]);
 const search=(value:string,family:Series|''='')=>{setQuery(value);setMore(false);setScope(family);setCursor(0);setOpen(true);input.current?.focus({preventScroll:true});if(finder.current&&finder.current.getBoundingClientRect().top<0)finder.current.scrollIntoView({block:'start'})};
 const result=searchPanels(query);
 const suggestions=en?['1 RJ45 1 DB9','2 RJ45 1 USB','6 RJ45','German socket + 2 RJ45']:['1网口 1DB9','双网口 1USB','6个网口','德标插座＋双网口'];
 const candidates=result.hits.filter(o=>!scope||scope===o.model.family);
 const demand=Object.keys(result.demand).length>0;
 const exact=demand?candidates.filter(x=>!x.extra.length):[];
 const canExpand=exact.length>0&&exact.length<candidates.length;
 const data=canExpand&&!more?exact:candidates;
 const trial=demand&&!data.some(x=>!x.extra.length)?trialPlate(query,scope):undefined;
 const applyTrial=()=>{
   if(!trial)return;
   choose(trial.model);
   setSlots(trial.slots);
   setAt(trial.slots.findIndex(k=>k!=='-'));
   input.current?.blur();focusBoard();
 };
 const seriesHint=/^MSDD2(?:X{4})?$/i.test(query.trim())?'K':/^MSDD3(?:X{4})?$/i.test(query.trim())?'W':undefined;
 const want=Object.entries(result.demand).map(([key,n])=>(key==='power'?t('电源','Power'):label(key,en))+(n>0?' × '+n:'')).join('  ·  ');
 const layoutHint=(m:Model)=>{
   if(result.demand.power)return listedSlots(m,en);
   const info=seriesInfo[m.family];
   return info[en?1:0]+' · '+(info[2]?t('参考开孔 ','Cutout ')+info[2]+' mm':t('开孔待核','Verify cutout'));
 };
 const extraText=(m:Model,extra:string[])=>{
   if(extra.length===1){
     const position=shapes[m.shape]?.[m.slots.indexOf(extra[0]!)];
     if(position)return posName(position,en)+' · '+label(extra[0]!,en);
   }
   return distinct(extra.map(k=>label(k,en))).join(' / ');
 };
 const issue:Record<string,string>={
   M0001:t('官网标题为 M0001，旧货号误填为 K 系列。请核对实物标签。','The title and legacy code disagree. Confirm the label.'),
   K4580004:t('旧货号多一位 0，订货前请核对型号。','The legacy SKU has an extra zero. Confirm the label.'),
   M9000:t('产品标题提到开关，照片只见品字插座，需另核。','The photo shows only the inlet. Verify the switch.'),
   K4500000:t('旧图与插座制式不一致，供货前请核实。','Old photo conflicts with the socket type.'),
   K4540000:t('旧图与插座制式不一致，供货前请核实。','Old photo conflicts with the socket type.'),
   MSDD20950:t('右下串口针数与类型待核。','Check the lower right serial port.'),
   MUC00:t('USB-A 和 Type-C 用于供电，不能作为数据转接。','Power outputs only. No data transfer.'),
   'AP1011310':t('位置按样本编码推算，订货前请核对正面图。','Position inferred from module codes. Confirm the front view.'),
   'AR03010110':t('位置按样本编码推算，订货前请核对正面图。','Position inferred from module codes. Confirm the front view.'),
   'K4620000':t('照片为内芯，需确认是否含外框。','Check frame inclusion.'),
   'K4620001':t('照片为内芯，需确认是否含外框。','Check frame inclusion.'),
   'K4620004':t('照片为内芯，需确认是否含外框。','Check frame inclusion.'),
   'MSDD30910':t('左下位置在实物图中为三孔插座，另有资料写网口，待核。','Lower left differs between photo and listing. Check before ordering.'),
   'MSDD30651':t('商品标识与标题不符，实物图和图纸的上下位置也有差异。','Product code and drawing disagree. Check the orientation.'),
   'MSDD30581':t('仅参考接口布局。旧图外形尺寸与其他资料不一致，加工前请索取签核图。','Use the layout only. Confirm dimensions on an approved drawing before machining.'),
   'MSDD30400':t('此型号有四网口记录，实物图另示四种接口。此处仅展示图中组合。','Conflicting layouts. Only the photo configuration is illustrated.'),
 };
 const packageNote=ref.review&&hasFront(ref)?t('正面图已核对，订货前请确认完整料号和供货版本。','Front verified. Confirm order code and version before purchase.'):ref.history?t('历史料号仅供查找。供货情况、接口位置和开孔均待核。','Legacy record. Confirm availability and dimensions.'):issue[ref.code]||(ref.review?t('资料存在差异或缺少正面图，按供货版本核对。','Confirm the exact version and face layout.'):ref.accessory?t('仅配件，不包含面板组件。','Accessory only.'):t('正面示意，请以确认图为准。','Front view. Verify against an approved drawing.'));
 const dimNote=ref.history?'':f==='MJ'?t('金属检修款的开孔尺寸待核，不能套用 M 系列。','Verify this cutout separately from M.'):f==='W'?t('开孔高度有 98 与 98.5 mm 两种标注，按供货版核图。','Cutout heights differ (98 / 98.5 mm). Verify the drawing.'):
   (form.width&&Number(form.width)!==Number(meta[2].split(' × ')[0])||form.height&&Number(form.height)!==Number(meta[2].split(' × ')[1]))?
     t('实测尺寸和样本不同，请先核图。','Measured cutout differs from reference. Verify fit.'):'';
 const errors=!/^[1-9]\d{0,5}$/.test(form.quantity)||Number(form.quantity)>100000?t('请填 1 至 100000 的整数套数','Enter 1 to 100000 whole units'):
   [form.width,form.height,form.thickness].some(v=>v!==''&&(!/^\d+(?:\.\d+)?$/.test(v)||Number(v)<=0||Number(v)>10000))?t('请核对开孔和板厚，尺寸应大于 0','Check positive dimensions'):
   hasSlots&&slots.every(v=>v==='-')&&source.code!=='P-00000'?t('请选择至少一个接口','Choose a port'):'';
 // A shop SKU can exist before the model has a product page. Never transfer
 // a reference model's purchasing links to a custom request.
 const standard=loaded&&!errors&&!form.notes.trim()&&!form.protection.trim()&&
   !form.width&&!form.height&&!form.thickness&&!form.fixed ? matched : undefined;
 const offer=standard&&pid ? products['pid:'+pid]?.offer : undefined;
 const pricing={offer,standard,quantity:form.quantity,en};
 const summary=(privateFields:boolean)=>[
    t('富崎组合面板需求','FUZUKI panel request')+' · '+f,
    (changed||ref.template?t('定制需求，待定型号','Custom request, code to confirm'):ref.review?t('需核对型号','Verify model'):t('参考型号','Reference model'))+' · '+(changed?f:brief(ref,en)),
    t('数量','Quantity')+' × '+form.quantity,
    privateFields?quoteText(pricing):'',
    ...(hasSlots?slots.map((v,i)=>slotLabel(i)+' · '+labelOf(v,en)):[listedSlots(ref,en)]),
    form.width||form.height?t('实测开孔','Actual opening')+' '+(form.width||'?')+' × '+(form.height||'?')+' mm':'',
    form.fixed?t('开孔','Opening')+' · '+(form.fixed==='fixed'?t('不能修改','Fixed'):t('可调整','Adjustable')):'',
    form.thickness?t('板厚','Thickness')+' '+form.thickness+' mm':'',
    privateFields?form.protection:'',privateFields?form.notes:'',
    dimNote,ref.review||issue[ref.code]?packageNote:'',t('请核对接口方向、安装深度与型号后报价。','Check orientation, depth and model before quoting.'),
 ].filter(Boolean).join('\n');
 const download=()=>{
    if(errors||!hasSlots)return;
   const svg=plate(ref,slots,-1,en,true,changed);
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
    a.download='FUZUKI-'+(changed||ref.template?f:ref.code)+'-layout.svg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
 };
 const openImage=(key:string,url:string)=>{setPhotoError(false);setPhotoKey(key);setShown(url);modal.current?.showModal()};
 const photo=matched?modelPhoto(matched,products):'';
 const sample='/selection-references/fuzuki-2026/page-'+page+'.webp';
 const chooseSlot=(i:number)=>{
   setAt(i);setFilter('');setHint('');
   if(!window.matchMedia('(max-width: 860px)').matches)return;
   requestAnimationFrame(()=>{
     const editor=document.querySelector('.pb .pf-edit-fields')?.getBoundingClientRect();
     if(!editor)return;
     const dock=document.querySelector('.mobile-dock')?.clientHeight||0;
     const bottom=window.innerHeight-dock-(document.querySelector('.pb-qty')?.clientHeight||0)-12;
     const delta=Math.min(editor.top-92,editor.top+Math.min(editor.height,300)-bottom);
     if(delta>0)window.scrollBy({top:delta,behavior:'instant'});
   });
 };
 const setSlot=(v:string)=>{const next=slots.slice();next[at]=v;setSlots(next);setFilter('');setHint('')};
 const broad=options.length>28;
 const groups=[['',t('全部','All')],['net',t('网络','LAN')],['usb','USB'],['av',t('视频 / 音频','AV')],['fiber',t('光纤','Fibre')],['db','D-Sub'],['other',t('其他','Other')]];
 const category=(v:string)=>/^m(01|02|15|17|21|22|23|27|28|29|30|31|32)$/.test(v)?'net':/^m(0[3-7]|13|14|19|20|34|36)$/.test(v)?'usb':/^m(08|10|12|33|35)$/.test(v)?'av':/^m(11|25|26)$/.test(v)?'fiber':/^[dlv]/.test(v)?'db':'other';
 const update=(field:keyof typeof form,value:string)=>setForm({...form,[field]:value});
 const pending=ref.shape==='unknown';
 const status=(m:Model)=>m.history?t('历史料号','Legacy'):m.accessory?t('配件','Accessory'):m.shape==='unknown'?t('位置待核','Check layout'):m.review?(hasFront(m)?t('订货号待核','Check code'):t('待核','Check')):m.code==='AR03010110'||m.code==='AP1011310'?t('位置待核','Check layout'):m.template?t('定制','Custom'):'';
 const searchOptions=(v:string)=>{setFilter('');setHint('');search(v);input.current?.blur()};
 useEffect(()=>{
   if(!open||!finder.current)return;
   const view=window.visualViewport;
   const fit=()=>{
     const node=finder.current;
     if(!node)return;
     const rect=node.getBoundingClientRect();
     const bottom=(view?.height||window.innerHeight)+(view?.offsetTop||0);
     node.style.setProperty('--result-height',Math.max(194,bottom-rect.bottom-10)+'px');
   };
   fit();view?.addEventListener('resize',fit);window.addEventListener('scroll',fit);
   return ()=>{view?.removeEventListener('resize',fit);window.removeEventListener('scroll',fit)};
 },[open]);
 const extraActive=extraSeries.some(k=>k===f);
 const toggleSeries=()=>{
   setOpen(false);setCatalog(false);setFolded(catalog?false:!folded);
   focusBoard();
 };
 return <main className="pb" data-panel-ready={loaded} data-folded={folded} data-catalog={catalog} data-find={open}>
  <div className="pb-inner">
  <header className="pb-head">
   <div className="pf-heading"><h1>{t('组合面板定制','Custom panels')}</h1><p>{t('输入接口组合找型号，也可以直接点图调整。','Search by ports or select a position in the drawing.')}</p>
     <button type="button" className="pf-switch" aria-controls="pf-series" aria-expanded={!folded&&!catalog} onClick={toggleSeries}>{folded||catalog?(extraActive?f+' · ':'')+t('全部系列','All series'):t('收起系列','Collapse')} {folded||catalog?'⌄':'⌃'}</button>
   </div>
   <div className="pb-lookup" ref={finder} onKeyDown={ev=>{if(ev.key==='Escape')setOpen(false)}}>
    <div className="pb-bar">
     <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
     <input ref={input} type="search" placeholder={t('试试 1网口 1DB9，或输入型号','Try 1 RJ45 1 DB9, or a model')} enterKeyHint="search" value={query}
       aria-label={t('按型号或接口组合搜索','Search by model or ports')} aria-expanded={open} aria-controls={open?'pb-results':undefined} autoComplete="off"
       onFocus={()=>{setOpen(true);if(window.innerWidth<=660)finder.current?.scrollIntoView({block:'start'})}} onClick={()=>setOpen(true)} onChange={e=>search(e.target.value)}
       onKeyDown={e=>{
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);setCursor(Math.max(0,Math.min(data.length-1,cursor+(e.key==='ArrowDown'?1:-1))))}
        if(e.key==='Enter'){e.preventDefault();if(open&&query.trim()&&data[cursor]){choose(data[cursor].model);input.current?.blur();focusBoard()}else setOpen(true)}
       }}/>
     <button type="button" onClick={()=>browse()}>{t('全部规格','Browse')} <b>{total}</b></button>
    </div>
    {open&&<div className="pb-results" id="pb-results">
     <div className="pb-result-top">
      <b>{!query.trim()?t('按需要的接口搜索','Try these combinations'):result.unknown?t('请核对输入','Check your request'):want||(seriesHint?seriesHint:t('选择型号','Choose a model'))}</b>
      {!!query.trim()&&<select value={scope} aria-label={t('筛选系列','Filter by series')} onChange={e=>search(query,e.target.value as Series|'')}>{(['',...series] as const).map(v=><option key={v} value={v}>{v||t('全部系列','All series')}</option>)}</select>}
      <button onClick={()=>setOpen(false)} aria-label={t('收起','Close')}>×</button>
     </div>
     {!query.trim()?<div className="pb-examples">{suggestions.map(v=><button key={v} onClick={()=>searchOptions(v)}>{v}</button>)}</div>:<>
     {!!result.options.length&&<p>{t('细分要求需核对','Confirm details')} · {result.options.join(' / ')}</p>}
     {exact.length>0&&<p>{t('接口数量吻合 '+exact.length+' 款。点选型号后更新下方布局，开孔和接线需另核。',exact.length+' matching port layouts. Select a model to update the diagram. Verify cutout and wiring separately.')}</p>}
     {demand&&data[0]?.extra.length!==undefined&&data[0]!.extra.length>0&&<p>{t('没有只含这些接口的已核款。下列型号另带标注的接口。','No exact set. Additional ports are shown below.')}</p>}
     {trial&&<button className="pb-trial" data-trial onClick={applyTrial}>{t('只保留所需接口，按 '+trial.model.family+' 型试配','Try only these ports on '+trial.model.family)} →</button>}
     <div className="pb-scroll">
      {!data.length&&!trial&&<div className="pb-none">{result.unknown?t('暂未识别「'+result.unknown+'」，试试数量加接口名。','Try counts and port names.'):t('没有符合全部条件的已核型号。可切换系列或填写定制需求。','No documented match. Try another family or request a custom layout.')}<button onClick={()=>manual(f)}>{t('自由填写需求','Free-form request')} →</button></div>}
      {data.map(({model:m,extra},i)=><button key={idOf(m)} data-hit={m.code} data-current={i===cursor} onClick={()=>{choose(m);input.current?.blur();focusBoard()}}>
       {hasFront(m)?<img src={thumbnail(m)} alt={t('正面示意','Front diagram')} loading="lazy"/>:<span>{m.family}</span>}
       <div><b>{brief(m,en)}</b><small>{demand&&!extra.length&&!result.options.length?layoutHint(m):listedSlots(m,en)}</small></div><em><small>{m.family}</small>{status(m)||(demand?(extra.length?t('另带 ','Plus ')+extraText(m,extra):result.options.length?t('需核规格','Check spec'):t('接口吻合','Exact set')):'↗')}</em>
      </button>)}
     </div>
     {canExpand&&<button className="pb-see-more" aria-expanded={more} onClick={()=>{setMore(!more);setCursor(0);finder.current?.querySelector('.pb-scroll')?.scrollTo(0,0)}}>{more?t('仅看接口吻合的 '+exact.length+' 款','Show '+exact.length+' exact matches'):t('另有 '+(candidates.length-exact.length)+' 款带其他接口，展开查看','Show '+(candidates.length-exact.length)+' more with extra ports')} {more?'⌃':'⌄'}</button>}
     </>}
    </div>}
   </div>
  </header>
  <PanelSeries compact={folded} active={f} en={en} choose={k=>{if(k!==f)choose(first(k));else setFolded(true);focusBoard()}} compare={k=>browse(k)} browse={()=>browse()}/>
  {!catalog && <nav className="panel-presets" aria-label={t('按常用组合开始','Start with a port combination')}>
    <span>{t('试选组合','Try a combination')}</span>
    {['1RJ45 1DB9','1RJ45 1USB','2RJ45','6RJ45'].map(value=>
     <button key={value} onClick={()=>search(value)} type="button">{value.replace('RJ45',en?' RJ45':' 网口').replace(' 1DB9',' + 1 DB9').replace(' 1USB',' + 1 USB')}</button>)}
    <a href={'/support?locale='+locale+'#qa-rj45-db9'}>{t('网口 + DB9，M0101 和 M0111 怎么选？','RJ45 + DB9: M0101 or M0111?')} →</a>
  </nav>}
  {!catalog&&!open&&query.trim()&&<div className="pb-unselected" role="status">
    <span>{t('尚未从搜索结果选型号，下方保留原布局。','No result selected. The layout below is unchanged.')}</span>
    <button type="button" onClick={()=>search(query,scope)}>{t('返回结果','Show results')} →</button>
  </div>}
  {catalog&&<section className="pf-library">
    <header><button aria-pressed={!historyOnly} onClick={()=>setHistoryOnly(false)}>{t('面板规格','Catalogue')} · {total}</button>
      <button aria-pressed={historyOnly} onClick={()=>setHistoryOnly(true)}>{t('历史料号','Legacy codes')} · {historical.length}</button>
      <button onClick={()=>{setCatalog(false);focusBoard()}}>{t('收起','Close')} ×</button></header>
    <div className="pb-filters">{(['',...series] as const).map(v=><button key={v} aria-pressed={catalogScope===v} onClick={()=>setCatalogScope(v)}>{v||t('全部','All')}</button>)}</div>
    <label><input type="search" value={codeFilter} placeholder={t('在列表中筛选型号或接口','Filter by code or port')} onChange={e=>setCodeFilter(e.target.value)}/><b>{library.length} {t('条','results')}{accessories.length>0&&' + '+accessories.length+t(' 件配件',' accessories')}</b></label>
    {comparing&&<div className="pb-compare" role="status">
      <b>{t('参考开孔','Cutouts')} · {f} {cutout(f)} → {comparing} {cutout(comparing)}</b>
      <span>{t('选定型号前请核对开孔、接口位置和接线。','Check cutouts, port positions and wiring before selecting a model.')}</span>
    </div>}
    {historyOnly&&<p>{t('历史料号仅供询证。位置和在售情况待核，不会按接口自动推荐。','Legacy codes for reference. Layout and availability unverified.')}</p>}
    {!historyOnly&&<p className="pb-photo-key">{t('缩略图为正面示意，点相机查看该规格的实物图。','Front diagrams shown. Use the camera to view the exact version.')}</p>}
    <div className="pb-models">{library.map(m=>{
     const src=modelPhoto(m,products);
     const name=brief(m,en);
     return <div className="pb-product-card" key={idOf(m)}>
     <button data-pick={m.code} aria-pressed={!!matched&&idOf(matched)===idOf(m)} onClick={()=>{choose(m);focusBoard()}}>
      {hasFront(m)?<img width="42" height="60" alt={t('正面示意','Front diagram')} loading="lazy" src={thumbnail(m)}/>:
        <span className="pb-await">{t('待核图','Pending')}</span>}
      <span><small>{m.family} {status(m)}{similar?.has(m)&&<strong className="pb-similar">{t('接口组合相近','Similar ports')}</strong>}</small><b>{brief(m,en)}</b><small>{listedSlots(m,en)}</small></span>
     </button>
     {src&&<button type="button" className="pb-inspect" data-photo={m.code} title={name+' · '+t('看实物','View photo')}
       aria-label={t('看实物 ','View photo ')+name} onClick={()=>openImage(name,src)}>
       <svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>
     </button>}
     </div>
    })}</div>
    {accessories.map(m=><button key={m.code} data-accessory={m.code} className="pb-browse" onClick={()=>{choose(m);focusBoard()}}>{t('配件','Accessory')} · {m.code} · {listedSlots(m,en)}</button>)}
    {!library.length&&!accessories.length&&<p>{t('没有相符的条目，请换关键词或系列。','No results. Change the filter or series.')}</p>}
  </section>}
  <div className="pb-grid">
   <section className="pb-board">
    <header><div><small>{f} · {changed||ref.template?t('定制布局','Custom layout'):status(ref)||t('参考型号','Reference model')}</small>
     <h2>{changed?f+' · '+t('定制','Custom'):brief(ref,en)}</h2></div>
     <div className="pf-actions">
      {photo&&!changed&&<button className="pf-open" type="button" onClick={()=>openImage(brief(ref,en),photo)}>{t('看实物','View photo')} <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M12.5 12.5 18 18 M5 8H11M8 5V11"/></svg></button>}
      <button className="pb-browse" data-family-models={f} onClick={()=>browse(f)}>{t('选型号','Models')} · {familyCount(f)} ▾</button>
     </div>
    </header>
    {presets.length>0&&<section className="pb-layouts" aria-label={t('面板布局','Panel layouts')}>
      <div><b>{t('先选布局','Choose layout')}</b><small>{t('点小图切换，点大图换接口','Tap a preset')}</small>
        {presets.length>3&&<button type="button" aria-controls="pb-layout-options" aria-expanded={allLayouts} onClick={()=>setAllLayouts(!allLayouts)}>
          {allLayouts?t('收起 ⌃','Less ⌃'):t('全部 '+presets.length+' 种 ⌄','All '+presets.length+' ⌄')}
        </button>}
      </div>
      <div id="pb-layout-options">{visibleLayouts.map(m=>
        <button key={m.code} type="button" data-preset={m.code} aria-pressed={activeLayout===m}
          title={m.template?listedSlots(m,en):m.code+' · '+listedSlots(m,en)} onClick={()=>choose(m)}>
          <img src={thumbnail(m)} width="30" height="40" alt=""/>
          <span>{layoutNames[m.shape]![en?1:0]}{m.shape==='KJD'&&<small>{t('下方双口','2 below')}</small>}{m.shape==='KJ'&&<small>{t('上方双口','2 above')}</small>}</span>
        </button>)}</div>
    </section>}
    {hasSlots?<div className="pb-stage">
      <div className="pb-face">
       <img alt={model+' '+t('开盖正面示意图','front view')} src={svgURL(plate(ref,slots,at,en))} data-panel-sketch/>
       {spots.map((s,i)=><div key={i}>
        <button type="button" data-pin={i} className="pb-pin" style={{left:s.x/5.6+'%',top:s.y/3.6+'%'}} aria-label={slotLabel(i)+' '+label(slots[i]!,en)} onClick={()=>chooseSlot(i)}/>
        <button type="button" data-position={i} aria-pressed={at===i} className="pb-call" style={{left:(s.side?76:1)+'%',top:s.line/3.6+'%'}} onClick={()=>chooseSlot(i)}>
          <small>{String(i+1).padStart(2,'0')} · {slotLabel(i)}</small><b>{label(slots[i]!,en)}</b>
        </button>
       </div>)}
      </div>
    </div>:<div className="pb-empty">{photo&&<img src={photo} alt={ref.code}/>}<b>{listedSlots(ref,en)}</b><p>{pending?t('目前仅有规格资料，位置以确认图为准。','Location drawing pending.'):t('单独配件，选择整套面板后查看接口。','Choose an assembly to see ports.')}</p></div>}
    <div className="pb-resources">
     <b>{f==='W'||f==='MJ'||ref.history?t('开孔待核','Verify cutout'):t('参考开孔 ','Cutout ')+meta[2]+' mm'}</b>
     {page&&!ref.history&&<a href={sample} target="_blank" rel="noreferrer">{t('样本','Guide')} P{page} ↗</a>}
     {pid&&!changed&&<Link locale={locale} to={'/products-item?pid='+pid} target="_blank" rel="noreferrer">{t('商品','Product')} ↗</Link>}
     {!en&&matched?.code==='W06000'&&<button type="button" data-guide="six-ports"
       onClick={()=>openImage(guides['six-ports'],guideUrl('six-ports'))}>正背面对照 ↗</button>}
     {hasSlots&&<button data-download-sketch disabled={!!errors} onClick={download}>{t('下载示意图','Save sketch')} ↓</button>}
    </div>
    {(dimNote||ref.review||issue[ref.code])&&<p className="pb-warn">{[dimNote,ref.review||issue[ref.code]?packageNote:''].filter(Boolean).join(' ')}</p>}
   </section>
   <section className="pb-editor">
    <div className="pf-edit-fields">
    {hasSlots&&pos?<><div className="pb-editor-title"><div><small>{presets.length&&!locked?t('再点位置换接口','Pick a position to edit'):t('当前选择','Selected position')} · 0{at+1}</small><h2>{slotLabel(at)} <span>/</span> {labelOf(slots[at]!,en)}</h2></div>
      <button className="pb-reset" onClick={()=>choose(source,at)}>{t('恢复参考款','Restore')}</button></div>
     <p className="pb-help">{positionNote(source,at,en)}</p>
     {!locked&&<>
      {broad&&<div className="pb-filters">{groups.filter(([key])=>!key||options.some(v=>category(v)===key)).map(([key,name])=><button key={key} aria-pressed={filter===key} onClick={()=>setFilter(key!)}>{name}</button>)}</div>}
      <div className={'pb-parts'+(options.length>10?' pb-long':'')} key={at+'-'+source.code+'-'+filter}>
       {distinct([slots[at]!,...options]).filter(k=>!filter||category(k)===filter).map(v=><button key={v} data-part={v} aria-pressed={slots[at]===v} onClick={()=>setSlot(v)}>
         <b>{labelOf(v,en)}</b>{v===slots[at]&&<span>✓</span>}</button>)}
      </div>
     </>}
     {related.length>0&&<details key={source.code+'-'+at} open={locked} className={'pb-other'+(locked?' pb-locked':'')}>
      <summary>{t('切换整板型号','Switch whole panel')} · {related.length}</summary>
      <div>{related.map(m=>{
       const index=shapes[m.shape]!.findIndex(s=>s.cn===pos.cn);
       return <button key={idOf(m)} data-related={m.code} onClick={()=>{choose(m,index);setHint(brief(m,en))}}>
        <b>{label(m.slots[index]!,en)}</b><span>{brief(m,en)}</span><small>{listedSlots(m,en)}</small>
       </button>})}</div></details>}
      {locked&&!related.length&&<button className="pb-browse" onClick={()=>browse(f)}>{t('查看其他布局','View other layouts')} →</button>}
      <div className="pb-note" aria-live="polite">{hint?t('已切换整板','Loaded')+' · '+hint+' · ':''}{changed||ref.template?t('定制需求 · 型号及安装可行性待核。','Custom request · confirm fit and model. '):''}{listedSlots(changed?{...source,slots}:ref,en)}</div>
    </>:<><h2>{model}</h2><p className="pb-help">{packageNote}</p><button className="pb-browse" onClick={()=>choose(first(f))}>{t('回到系列参考款','Use series default')}</button></>}
    </div>
    <PanelPricing {...pricing}/>
    <div className="pb-qty">
     <label htmlFor="pb-qty">{t('套数','Quantity')}</label>
     <div><button onClick={()=>update('quantity',String(Math.max(1,Math.floor(Number(form.quantity)||1)-1)))}>−</button>
       <input id="pb-qty" name="quantity" value={form.quantity} onChange={e=>update('quantity',e.target.value)} inputMode="numeric" maxLength={6}/>
       <button onClick={()=>update('quantity',String(Math.min(100000,Math.floor(Number(form.quantity)||0)+1)))}>+</button></div>
     <button type="button" className="pb-go" disabled={!!errors} aria-controls="panel-request" aria-expanded={reviewing&&!errors} onClick={()=>{setReviewing(true);requestAnimationFrame(()=>document.getElementById('panel-request')?.scrollIntoView({block:'start'}))}}>{t('生成询价需求','Request a quote')} ↓</button>
    </div>
    <details className="pb-measure"><summary>{t('已有开孔、板厚和补充要求','Existing cutout, thickness and notes')}</summary>
     <div>{(['width','height','thickness'] as const).map((key,i)=><label key={key}>{(en?['Width','Height','Thickness']:['孔宽','孔高','板厚'])[i]} (mm)<input name={key} inputMode="decimal" maxLength={8} value={form[key]} onChange={e=>update(key,e.target.value)}/></label>)}</div>
     <label>{t('开孔条件','Cutout')}<select name="fixed" value={form.fixed} onChange={e=>update('fixed',e.target.value)}><option value="">{t('待确认','Unknown')}</option><option value="fixed">{t('不能修改','Fixed')}</option><option value="changeable">{t('可以调整','Adjustable')}</option></select></label>
     <label>{t('防护要求','Protection')}<input name="protection" maxLength={80} value={form.protection} onChange={e=>update('protection',e.target.value)}/></label>
     <label>{t('补充说明','Notes')}<textarea rows={2} name="notes" maxLength={400} placeholder={t('电压、线长、接口方向、安装深度或特殊需求','Voltage, cable length, orientation and clearance')} value={form.notes} onChange={e=>update('notes',e.target.value)}/></label>
    </details>
    {errors&&<p className="pb-warn" role="alert">{errors}</p>}
   </section>
  </div>
  {!errors&&<div id="panel-request" hidden={!reviewing}>
    <CopyableSummary locale={locale} text={summary(true)}/>
    <button type="button" className="pf-back" onClick={()=>{setReviewing(false);focusBoard()}}>↑ {t('返回调整','Back to editor')}</button>
    {hasSlots&&<Link locale={locale} data-ask-panel to={'/selection?question='+encodeURIComponent(summary(false).slice(0,1150))}>{t('带配置问选型助手','Ask about this layout')} ↗</Link>}
  </div>}
  <section className="pb-catalogue">
    <header><div>{legacyCount>0&&<button onClick={()=>browse(f,true)}>{t('历史料号','Legacy')} · {legacyCount}</button>}<button onClick={()=>manual(f)}>{t('不确定位置？仅填接口数量','Request by count only')} ↗</button>
    <button onClick={()=>{if(window.confirm(t('重置全部定制要求？','Reset all requirements?'))){setForm({...blank});choose(first('A'));focusBoard()}}}>{t('全部重置','Reset all')}</button></div>
    <p>{t('正面示意图仅供选型，加工前请核对供货图纸。','Layouts are illustrative. Verify the drawing before cutting.')}</p></header>
  </section>

  <dialog ref={modal} className="pb-dialog" onClick={e=>{if(e.target===modal.current)modal.current?.close()}}>
    <button aria-label={t('关闭','Close')} onClick={()=>modal.current?.close()}>×</button>
    {shown&&<>{photoError?<p role="status">{t('原图暂时无法加载，请稍后再试。','Photo unavailable. Please try again.')}</p>:
       <img key={photoKey} src={shown} alt={photoKey} onError={()=>setPhotoError(true)}/>}<div>{photoKey}</div></>}
  </dialog>
 </div></main>
}
