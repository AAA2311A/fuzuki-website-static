import {primarySeries,extraSeries,seriesInfo,seriesPair,byFamily,familyCount,catalogueModels,type Series,type Model} from './panel-layouts';
import {plate,svgURL} from './panel-art';
import {panelPhoto} from './panel-photos';
import type {PanelProducts} from './panel-requirements';

const starts: Record<Series,string>={
  A:'A828',P:'P-11110-808',W:'MSDD30606',KJ:'KJ118-540',AJ:'AJ828',K:'K-02200-0970000',
  M:'M0101',AP:'AP1010110',AR:'AR03010110',DK:'MSDD51001',MJ:'MJ0111',
};
export const first=(f:Series)=>byFamily(f).find(m=>m.code===starts[f])!;
export function localAsset(url:string){
  if(typeof window==='undefined')return url;
  const assets=(window as Window & {panelAssets?:Record<string,string>}).panelAssets;
  return assets?.[url]||url;
}
export function modelPhoto(m:Model,products:PanelProducts){
  const url=panelPhoto(m.code,m.variant,products['pid:'+m.pid]?.image);
  if(!url)return '';
  const key=url.split('/').pop()!.split('.')[0]!;
  const embedded=typeof window==='undefined'?undefined:(window as Window & {panelPhoto?:Record<string,string>}).panelPhoto?.[key];
  return embedded || localAsset(url);
}
// A front can be verified while the order code or listing still needs review.
export const hasFront=(m:Model)=>m.slots.length>0&&(!m.review||!!panelPhoto(m.code,m.variant));
const thumbs = new Map<Model,string>();
export function thumbnail(m:Model){
  if(!thumbs.has(m)){
    const view=m.family==='DK'?'140 48 280 260':m.family==='M'||m.family==='MJ'?'165 38 230 286':'155 0 250 360';
    thumbs.set(m,svgURL(plate(m,m.slots,-2).replace('0 0 560 360',view)));
  }
  return thumbs.get(m)!;
}
// Each preview uses the same front drawing as the editor, without callouts.
// The reference photograph stays with the specific model, not its whole family.
export default function PanelSeries({active,en,choose,browse,compare,compact=false}:{
  active:string;en:boolean;choose:(f:Series)=>void;browse:()=>void;compare:(f:Series)=>void;compact?:boolean
}){
  const pair=seriesPair(active);
  const option=(f:Series)=>{
    const name=seriesInfo[f][en?1:0];
    const count=familyCount(f);
    return <button key={f} type="button" data-series={f} aria-pressed={active===f}
      aria-label={`${f} · ${name} · ${count} ${en?'options':'款'}`} onClick={()=>choose(f)}>
      <img className="pf-photo" src={thumbnail(first(f))} alt="" loading="lazy"/>
      <span className="pf-details">
        <b>{f}</b>
        <span>{name}</span>
        <strong>{count} {en?'options':'款'}</strong>
      </span>
    </button>;
  };
  return <section className="pf-picker" data-compact={compact} id="pf-series" aria-label={en?'Panel series':'面板系列'}>
    <nav className="pf-gallery pf-primary" aria-label={en?'Main series':'主要系列'}>
      {primarySeries.map(option)}
    </nav>
    {pair&&<div className="pf-pair">
      <span>{active}{pair.isMetal?(en?' · Standard':' 对应系列'):(en?' · Metal':' 对应金属款')}</span>
      {pair.targets.map(target=><button key={target} type="button" data-counterpart={target}
        onClick={()=>compare(target)}>
        <b>{target}</b> {seriesInfo[target][en?1:0]} <span aria-hidden="true">›</span>
      </button>)}
    </div>}
    {!compact&&<>
      <div className="pf-categories">
        <b>{en?'Mini & more':'迷你与扩展'}</b>
        <button type="button" data-all-models onClick={browse}>{en?'All models':'全部规格'} · {catalogueModels.length} ↗</button>
      </div>
      <nav className="pf-gallery" aria-label={en?'Mini & more':'迷你与扩展'}>{extraSeries.map(option)}</nav>
      <p>{en?'Example front views. Select a series, then check the exact model.':'图示为各系列的参考款，选择后可查看具体型号。'}</p>
    </>}
  </section>;
}
