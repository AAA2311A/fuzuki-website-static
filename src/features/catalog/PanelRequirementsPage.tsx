import { useEffect, useState } from 'react';
import { Link } from './JourneyLink';
import CopyableSummary from './JourneySummary';
import PanelBench from './PanelBench';
import PanelSeries,{localAsset} from './PanelSeries';
import {familyCount,series,type Series} from './panel-layouts';
import {
  emptyPanelDraft, restoreDraft, panelErrors, panelSummary, panelSketch, examples, families,
  familySpec, changeFamily, countsChanged, currentExample, reviewNotes, portLabels, ports,
  type PanelDraft, type PanelProducts, type Port,
} from './panel-requirements';
import './panel-studio.css';

const KEY = 'fuzuki.panel-draft.v1';
const options = {
  network: ['CAT5E', 'CAT6', 'CAT6A'],
  usb: ['USB2.0', 'USB3.0', 'Type-C'],
  db9: ['F/F', 'F/M', 'M/F', 'M/M', 'F/Solder', 'M/Solder'],
  db25: ['F/F', 'F/M', 'M/F', 'M/M', 'F/Solder', 'M/Solder'],
};
const serialLabels: Record<string, string> = {
  'F/F':'母转母', 'F/M':'母转公', 'M/F':'公转母', 'M/M':'公转公', 'F/Solder':'母转焊接', 'M/Solder':'公转焊接',
};
const sketchSrc = (draft: PanelDraft, en: boolean) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(panelSketch(draft, en));

function Photo({ src, label, fallback }: {src?: string; label: string; fallback: string}) {
  const [failed, setFailed] = useState('');
  if (!src || failed === src) return <img src={fallback} alt="" />;
  // Some listing thumbnails are rear views or generic family pictures. Show the
  // front from the corresponding catalogue page instead of implying an exact SKU.
  if (label==='P-11110-808'||label==='AJ828') {
    const aj=label==='AJ828';
    const page=aj?'03':'07';
    const [x,y,width,height]:[number,number,number,number]=aj?[300,107,83,143]:[362,33,70,136];
    return <svg className="pc-photo" viewBox={'0 0 '+width+' '+height} aria-hidden="true">
      <svg width={width} height={height} overflow="hidden">
        <image x={-x} y={-y} width="520" height="693.333" preserveAspectRatio="none"
          href={localAsset('/selection-references/fuzuki-2026/page-'+page+'.webp')} onError={()=>setFailed(src)} />
      </svg>
    </svg>;
  }
  return <img src={localAsset(src)} alt={label} onError={() => setFailed(src)} />;
}

export default function PanelRequirementsPage({ locale, products }: {locale: string; products: PanelProducts}) {
  const [manual,setManual]=useState<Series>();
  const [showAll,setAll]=useState(false);
  const [startSeries,setStartSeries]=useState<Series>();
  if (!manual) return <PanelBench products={products} locale={locale} manual={setManual} showAll={showAll} startSeries={startSeries}/>;
  return <CountRequest locale={locale} products={products} initial={manual} back={(all,frame)=>{setManual(undefined);setAll(all);setStartSeries(frame)}} />;
}

function CountRequest({ locale, products, back, initial }: {locale: string; products: PanelProducts;initial:Series;back:(all:boolean,frame?:Series)=>void}) {
  const en = locale === 'en';
  const lang = en ? 1 : 0;
  const t = (cn: string, english: string) => en ? english : cn;
  const [draft, setDraft] = useState<PanelDraft>({...emptyPanelDraft});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      const value=saved?restoreDraft(saved):{...emptyPanelDraft};
      setDraft(value.frame===initial?value:changeFamily(value,initial));
    } catch { /* Keep the editable draft available. */ }
    setLoaded(true);
  }, [initial]);
  useEffect(() => {
    if (!loaded) return;
    try { sessionStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* Memory-only draft. */ }
  }, [draft, loaded]);
  const patch = (key: keyof PanelDraft, value: string) => setDraft(prev => ({...prev, [key]:value}));
  const errors = panelErrors(draft);
  const summary = panelSummary(draft, en);
  const notes = reviewNotes(draft, en);
  const spec = familySpec(draft.frame);
  const currentSeries = series.find(f=>f===draft.frame);
  const model = currentExample(draft)?.model;
  const product = model ? products[model] : undefined;
  const available = examples.filter(item => item.frame === draft.frame && products[item.model]);
  const portList = (item: (typeof examples)[number]) => ports.filter(key => Number(item[key]) > 0).map(key =>
      (Number(item[key]) > 1 ? item[key]+'×' : '')+(key==='network'?'RJ45':portLabels[key][lang])
    ).join(' · ');
  const dirty = countsChanged(draft) || ['network','usb','db9','db25'].some(k =>
    Number(draft[k as Port]) > 0 && draft[(k+'Type') as keyof PanelDraft] !== 'unknown'
  ) || (Number(draft.power)>0 && !!draft.voltage.trim());
  const reference = spec?.page && '/selection-references/fuzuki-2026/page-'+spec.page+'.webp';
  const productLink = (id: string) => '/products-item?' + new URLSearchParams({pid:id,locale});
  const unknown = t('待确认','To confirm');
  const reset = () => {
    if (window.confirm(t('清除当前需求并恢复 A828 示例？','Clear your current request and restore the A828 example?'))) setDraft({...emptyPanelDraft});
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([panelSketch(draft,en)], {type:'image/svg+xml;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'FUZUKI-panel-requirement-sketch.svg';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const stepper = (key: Port | 'quantity', label: string) => {
    const min = key === 'quantity' ? 1 : 0, max = key === 'quantity' ? 100000 : 20;
    const n = Number(draft[key]);
    const adjust = (by: number) => patch(key, String(Math.max(min,Math.min(max,Math.floor(n || 0)+by))));
    return <div className="pc-counter">
      <button type="button" disabled={n <= min} onClick={() => adjust(-1)} aria-label={t('减少','Decrease ')+label}>−</button>
      <input name={key} type="number" min={min} max={max} step="1" inputMode="numeric" aria-label={label}
        value={draft[key]} onChange={e=>patch(key,e.target.value)} />
      <button type="button" disabled={n >= max} onClick={() => adjust(1)} aria-label={t('增加','Increase ')+label}>+</button>
    </div>;
  };
  const controls = (key: Port) => {
    const label = portLabels[key][lang];
    const disabled = !(Number(draft[key]) > 0);
    const typeKey = key === 'power' ? 'voltage' : (`${key}Type` as const);
    return <div key={key} className="pc-port">
      <strong>{label}</strong>
      {stepper(key, label+t('数量',' count'))}
      {key === 'power' ? (
        <input name="voltage" maxLength={80} disabled={disabled} placeholder={t('制式 / 电压','Standard / voltage')}
          aria-label={t('插座制式和电压','Socket standard and voltage')} value={draft.voltage} onChange={e=>patch('voltage',e.target.value)} />
      ) : (
        <select name={typeKey} disabled={disabled} aria-label={label+t('类型',' type')} value={draft[typeKey]} onChange={e=>patch(typeKey,e.target.value)}>
          <option value="unknown">{unknown}</option>
          {options[key].map(value=><option key={value} value={value}>{!en && serialLabels[value] || value}</option>)}
        </select>
      )}
    </div>;
  };
  return (
    <main className="pc-page" data-panel-ready={loaded}>
      <div className="container">
        <div className="pc-title">
          <div>
            <button type="button" className="pc-reset" onClick={()=>back(false,currentSeries)}>← {t('按位置试配','Back to layout editor')}</button>
            <h1>{t('只填接口数量','Request by port counts')}</h1>
          </div>
          <button type="button" className="pc-reset" onClick={reset}>{t('重新填写','Reset request')}</button>
        </div>
        <PanelSeries en={en} active={draft.frame} choose={frame=>{
          if(frame!==draft.frame)setDraft(changeFamily(draft,frame));
        }} compare={frame=>setDraft({...draft,frame,model:''})} browse={()=>back(true)}/>
        <div className="pc-work">
          <section className="pc-view">
            <div className="pc-view-title">
              <h2>{model && product ? (dirty || draft.frame==='AJ' ? t('参考 ','Ref. ') : '')+model : t('自定义组合','Custom combination')}</h2>
              {product && <a href={productLink(product.id)} target="_blank" rel="noopener noreferrer">{t('查看产品','Product page')} ↗</a>}
            </div>
            <div className="pc-stage">
              {product?.image && <figure>
                <Photo src={product.image} label={model || ''} fallback={sketchSrc({...emptyPanelDraft,...currentExample(draft)},en)} />
                <figcaption>{draft.frame}{t(' 系列外观参考',' series reference')}</figcaption>
              </figure>}
              <figure className="pc-diagram">
                <img data-panel-sketch src={sketchSrc(draft,en)} width="300" height="356" alt={t('按需求排列的接口示意，非加工图','Requested port layout, not for machining')} />
              </figure>
            </div>
            <div className="pc-models" role="group" aria-label={t('套用参考配置','Use an example')}>
              {currentSeries&&<button type="button" data-open-family={currentSeries} onClick={()=>back(true,currentSeries)}>
                {currentSeries} · {t('选型号','Models')} ({familyCount(currentSeries)})<small>{t('按位置试配','Edit by position')} →</small>
              </button>}
              {available.map(item=><button key={item.model} type="button" data-model={item.model}
                aria-pressed={!dirty && item.model===model} onClick={()=>setDraft({...draft,...item})}>
                {item.model}<small>{portList(item)}</small>
              </button>)}
              {draft.frame === 'KJ' && products['KJ118-001'] &&
                <a href={productLink(products['KJ118-001'].id)} target="_blank" rel="noopener noreferrer">
                  KJ118-001 · {t('仅外框','Frame only')} ↗
                </a>}
            </div>
            {!!available.length && <p className="pc-caption">{spec && <b>{spec.label[lang]}　</b>}{dirty
              ? t('已自定义，请按所选接口核价。参考型号不作为订货号。','Custom request. Quote by the selected ports, not by the reference code.')
              : t('先选参考款，再改每块面板的接口和排列，最后填写套数。','Choose a reference, set ports and layout, then enter the panel quantity.')}</p>}
            {spec && reference && <div className="pc-cutout">
              <span>{t('参考开孔','Reference cutout')}<strong>{draft.frame === 'W' ? t('按版本核图','Check revision') : spec.width+' × '+spec.height+' mm'}</strong></span>
              <a href={reference} target="_blank" rel="noopener noreferrer">{t('查看样本图','Drawing (CN)')} ↗</a>
            </div>}
            <div aria-live="polite">
              {notes.map(line=><p key={line} className="pc-check" data-panel-mismatch>{line}</p>)}
            </div>
            <div className="pc-links">
              <button type="button" data-download-sketch disabled={!!errors.length} onClick={download}>{t('下载需求示意图','Download sketch')} ↓</button>
              {!errors.length && <Link locale={locale} data-ask-panel to={'/selection?question='+encodeURIComponent(panelSummary({...draft,notes:'',protection:'',voltage:''},en).slice(0,1150))}>{t('带配置问选型助手','Ask about this layout')} ↗</Link>}
            </div>
          </section>
          <form className="pc-form" onSubmit={e=>e.preventDefault()}>
            <div className="pc-heading">
              <h2>{t('每块面板的接口','Ports per panel')}</h2>
              <select name="frame" aria-label={t('意向系列','Preferred series')} value={draft.frame}
                onChange={e=>setDraft(changeFamily(draft,e.target.value))}>
                {families.map(frame=><option key={frame} value={frame}>{frame} · {familySpec(frame)!.label[lang]}</option>)}
                <option value="undecided">{t('请技术推荐','Please recommend')}</option>
                <option value="custom">{t('其他定制','Other / custom')}</option>
              </select>
            </div>
            {ports.map(controls)}
            <div className="pc-order">
              <label>{t('排列意向','Port order')}
                <select name="layout" value={draft.layout} onChange={e=>patch('layout',e.target.value)}>
                  <option value="network-usb-power">{t('网口优先，电源在下','Ethernet first, power below')}</option>
                  <option value="power-network-usb">{t('电源在上，网口优先','Power above, Ethernet next')}</option>
                  <option value="usb-network-power">{t('USB 优先，电源在下','USB first, power below')}</option>
                </select>
              </label>
              <div>{t('面板数量','Panels')}{stepper('quantity',t('面板数量','Panel quantity'))}</div>
            </div>
            <details className="pc-measure">
              <summary>{t('已有开孔、板厚和其他要求','Cutout, thickness and other requirements')}
                <small>{t('选填','Optional')}</small>
              </summary>
              <div className="pc-dims">
                {(['width','height','thickness'] as const).map((key,i)=><label key={key}>
                  {t(['孔宽','孔高','板厚'][i]!,['Width','Height','Thickness'][i]!)} (mm)
                  <input type="number" step="any" min="0.01" max="10000" inputMode="decimal" name={key} value={draft[key]} onChange={e=>patch(key,e.target.value)} />
                </label>)}
              </div>
              <div className="pc-more">
                <label>{t('已有开孔','Existing cutout')}
                  <select name="fixed" value={draft.fixed} onChange={e=>patch('fixed',e.target.value)}>
                    <option value="unknown">{unknown}</option>
                    <option value="fixed">{t('不能修改','Fixed')}</option>
                    <option value="changeable">{t('可以调整','Changeable')}</option>
                  </select>
                </label>
                <label>{t('防护要求','Protection')}
                  <input type="text" name="protection" placeholder={t('使用环境、开合状态','Environment, cover position')} value={draft.protection} maxLength={80} onChange={e=>patch('protection',e.target.value)} />
                </label>
              </div>
              <label>{t('补充要求','Other requirements')}
                <textarea rows={2} maxLength={400} placeholder={t('线长、背部空间、其他接口或指定型号','Cable length, rear clearance, other ports or model')} name="notes" value={draft.notes} onChange={e=>patch('notes',e.target.value)} />
              </label>
            </details>
            {!!errors.length ? <p className="pc-check" role="alert">
              {errors.includes('dimensions') ? t('请展开安装条件，尺寸填大于 0 且不超过 10000 的毫米数，或留空。','Enter positive dimensions up to 10000 mm or leave blank.')
                : errors.includes('quantity') ? t('面板数量应为 1 至 100000 的整数。','Enter 1 to 100000 whole panels.')
                : t('每项可填 0 至 20 的整数，请至少选择 1 个接口。','Enter 0 to 20 per type and choose at least one port.')}
            </p> : <a className="pc-primary" href="#panel-request">{t('查看并复制定制需求','Review and copy request')} ↓</a>}
            <p className="pc-caption">{t('草稿保留在当前标签页。组合、间距和深度由技术人员核对。','Saved in this tab. Our team checks fit, spacing and mounting depth.')}</p>
          </form>
        </div>
        {!errors.length && <div id="panel-request"><CopyableSummary locale={locale} text={summary} /></div>}
      </div>
    </main>
  );
}
