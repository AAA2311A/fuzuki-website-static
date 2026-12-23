import { useState } from 'react';
import {seriesInfo,byFamily,familyCount,catalogueModels,type Series,type Model} from './panel-layouts';
import {plate,svgURL} from './panel-art';

const starts: Record<Series,string>={
  A:'A828',P:'P-11110-808',W:'MSDD30606',KJ:'KJ118-540',AJ:'AJ828',K:'K-02200-0970000',
  M:'M0101',AP:'AP1010110',AR:'AR03010110',DK:'MSDD51001',MJ:'MJ0111',
};
export const first=(f:Series)=>byFamily(f).find(m=>m.code===starts[f])!;
export const familyTitle=(f:Series)=>f==='K'?'K · MSDD2xxxx':f==='W'?'W · MSDD3xxxx':f;
export function localAsset(url:string){
  if(typeof window==='undefined')return url;
  const assets=(window as Window & {panelAssets?:Record<string,string>}).panelAssets;
  return assets?.[url]||url;
}
export function shopImage(key:string){
  return typeof window==='undefined'?undefined:(window as Window & {panelPhoto?:Record<string,string>}).panelPhoto?.[key];
}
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
const families:{cn:string;en:string;keys:Series[]}[]=[
  {cn:'一体与分体',en:'Standard',keys:['A','P','K','W']},
  {cn:'金属面板',en:'Metal',keys:['KJ','AJ','MJ']},
  {cn:'迷你与扩展',en:'Mini & more',keys:['M','AP','AR','DK']},
];
export default function PanelSeries({active,en,choose,browse}:{
  active:string;en:boolean;choose:(f:Series)=>void;browse:()=>void
}){
  const [group,setGroup]=useState(()=>Math.max(0,families.findIndex(g=>g.keys.some(k=>k===active))));
  return <section className="pf-picker" id="pf-series" aria-label={en?'Panel series':'面板系列'}>
    <div className="pf-categories">
      {families.map((g,i)=><button type="button" key={g.en} data-group={i} aria-pressed={group===i} onClick={()=>setGroup(i)}>
        {en?g.en:g.cn}<small>{g.keys.join(' · ')}</small>
      </button>)}
      <button type="button" data-all-models onClick={browse}>{en?'All models':'全部规格'} · {catalogueModels.length} ↗</button>
    </div>
    <nav className="pf-gallery" aria-label={en?'Example layouts':'系列示意图'}>
      {families.map((g,i)=>g.keys.map(f=><button key={f} type="button" data-series={f} hidden={group!==i} aria-pressed={active===f} onClick={()=>choose(f)}>
        <img className="pf-photo" src={thumbnail(first(f))} alt="" loading="lazy"/>
        <span className="pf-details">
          <b>{f}{(f==='K'||f==='W')&&<i>{f==='K'?'MSDD2xxxx':'MSDD3xxxx'}</i>}</b>
          <span>{seriesInfo[f][en?1:0]}</span>
          <strong>{familyCount(f)} {en?'options':'款'}</strong>
        </span>
      </button>))}
    </nav>
    <p>{en?'Example front views. Select a series, then check the exact model.':'图示为各系列的参考款，选择后可查看具体型号。'}</p>
  </section>;
}
