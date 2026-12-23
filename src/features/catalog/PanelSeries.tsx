import { useState } from 'react';
import {series,seriesInfo,byFamily,familyCount,catalogueModels,type Series,type Model} from './panel-layouts';
import {plate,svgURL} from './panel-art';
import type {PanelProducts} from './panel-requirements';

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
// Normalized viewports on original catalogue pages or square photos. Only the
// connector face is shown so a tall open cover doesn't shrink the usable area.
type Face={view:string;page?:string;shop?:string};
const faces: Record<Series,Face>={
 A:{view:'94 114 52 93'}, P:{page:'07',view:'356 34 69 130'},
 W:{view:'86 113 78 115'}, KJ:{view:'81 111 78 125'},
 AJ:{page:'03',view:'297 112 79 130'}, AP:{page:'05',view:'284 92 69 116'},
 AR:{page:'06',view:'350 91 61 97'}, K:{view:'62 35 116 171'},
 M:{view:'87 106 86 110'}, DK:{view:'44 80 157 133'}, MJ:{shop:'278',view:'88 245 144 169'},
};
const thumbs = new Map<Model,string>();
export function thumbnail(m:Model){
  if(!thumbs.has(m)){
    const view=m.family==='DK'?'140 48 280 260':m.family==='M'||m.family==='MJ'?'165 38 230 286':'155 0 250 360';
    thumbs.set(m,svgURL(plate(m,m.slots,-2).replace('0 0 560 360',view)));
  }
  return thumbs.get(m)!;
}
export function FacePhoto({family,products}:{family:Series;products:PanelProducts}) {
  const [failed,setFailed]=useState('');
  const model=first(family),face=faces[family];
  const path=face.page?'/selection-references/fuzuki-2026/page-'+face.page+'.webp':products['pid:'+model.pid]?.image;
  const url=face.shop?shopImage(face.shop):path&&localAsset(path);
  if(!url||failed===url)return <img className="pf-photo" src={thumbnail(model)} alt={model.code}/>;
  const width=face.page?510:face.shop?334:240;
  return <svg className="pf-photo" viewBox={face.view} aria-label={model.code} role="img" overflow="hidden">
    <svg viewBox={face.view} x={face.view.split(' ')[0]} y={face.view.split(' ')[1]} width={face.view.split(' ')[2]} height={face.view.split(' ')[3]} overflow="hidden">
      <image href={url} width={width} height={face.page?680:face.shop?445:240} preserveAspectRatio="none" onError={()=>setFailed(url)}/>
    </svg>
  </svg>;
}
export default function PanelSeries({products,active,en,choose,browse}:{
  products:PanelProducts;active:string;en:boolean;choose:(f:Series)=>void;browse:()=>void
}){
  return <nav id="pf-series" className="pf-gallery" aria-label={en?'Panel series':'面板系列'}>
   {series.map(f=><button key={f} type="button" data-series={f} aria-pressed={active===f} onClick={()=>choose(f)}>
     <FacePhoto family={f} products={products}/>
     <span className="pf-details">
       <b>{f}<i>{f==='K'?'MSDD2xxxx':f==='W'?'MSDD3xxxx':''}</i></b>
       <span>{seriesInfo[f][en?1:0]}</span>
       <strong>{familyCount(f)} {en?'options':'款'}</strong>
     </span>
   </button>)}
   <button className="pf-all" type="button" data-all-models onClick={browse}>
     <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
       {[2,13].flatMap(y=>[2,13].map(x=><rect key={x+'-'+y} x={x} y={y} width="8" height="8" rx="1.5"/>))}
     </svg>
     <span className="pf-details"><b>{en?'All':'全部规格'}</b><strong>{catalogueModels.length} {en?'options':'款'} ↗</strong></span>
   </button>
  </nav>;
}
