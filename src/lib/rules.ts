import type { components } from '@fuzuki/api-client/public';
import type { Catalog } from './local-request';
import { listItem } from './local-request';

type Input=components['schemas']['SelectionChatInput'];
type Result=components['schemas']['SelectionChatResponse'];

export async function selectLocal(c:Catalog,body:Input):Promise<Result> {
  const en=c.locale==='en';
  const text=body.message.normalize('NFKC').toLowerCase().replace(/×/g,'x');
  const tokens = text.match(/[a-z0-9]+(?:[-_.][a-z0-9]+)*/g) ?? [];
  const modelHits=c.rows.filter(x=>tokens.some(token=>x.product.model.toLowerCase()===token));
  const brand=body.brand?.toLowerCase();
  if(brand==='murr'||brand==='patlite'||(!modelHits.length && /murr|patlite|穆尔|派特莱/i.test(text))) {
    const {default:references}=await import('../data/selection-references.json');
    const wanted=brand==='murr'||brand==='patlite'?brand:(/murr|穆尔/i.test(text)?'murr':'patlite');
    const reference=references.find(r=>r.brand===wanted && [...r.models,...r.lookupAliases].some(name=>tokens.some(token=>name.toLowerCase()===token)));
    const answer=reference ? [reference.title,reference.verification==='reviewed'&&!en?reference.text.slice(0,360):'',
      en?'Reference only. Check current documentation and mounting requirements with the manufacturer.':'资料仅供定位，具体配置与安装要求请复核厂商现行文档。'].filter(Boolean).join('\\n') :
      (en?'Please enter an exact part number for this brand.':'请补充该品牌完整型号，以便核对公开资料。');
    return {releaseId:c.releaseId,mode:'rules',answer,summary:answer,needsHuman:true,
      context:{intent:'modelLookup',brand:wanted,requestedModels:reference?.models??[],requestedFields:[],requirements:[]},
      decision:{candidates:[],evidence:[],unmetRequirements:[],followupQuestions:[],confirmationReasons:['sourcePolicy'],engineeringResults:[]}};
  }
  const counts=new Map<string,number>();
  for (const [name,regex] of [
    ['ethernet',/(\d+)?\s*(?:个|路|x)?\s*(?:网口|以太网|rj45|ethernet)/i],
    ['usb',/(\d+)?\s*(?:个|路|x)?\s*usb/i],
    ['hdmi',/(\d+)?\s*(?:个|路|x)?\s*hdmi/i]
  ] as const) {
    const match=regex.exec(text);
    if(match)counts.set(name,Number(match[1]||1));
  }
  const cutout=text.match(/\d+(?:\.\d+)?\s*x\s*\d+(?:\.\d+)?/)?.[0].replace(/\s/g,'');
  const material=/塑料|plastic|\babs\b/.test(text)?'plastic':/金属|metal/.test(text)?'metal':'';
  const code=tokens.find(x=>x.length>=4 && /[a-z]/.test(x) && /\d/.test(x) && !/^rj45/.test(x));
  const matched=(modelHits.length?modelHits:c.rows).filter(({product,specs})=>{
    if(!modelHits.length && !(code||counts.size||cutout||material))return false;
    if(!modelHits.length && code && !product.model.toLowerCase().includes(code))return false;
    if(material && specs.material!==material)return false;
    if(cutout && !specs.cutout.toLowerCase().startsWith(cutout))return false;
    return !counts.size || product.configurations.some(conf=>Array.from(counts).every(([port,n])=>{
      const available = conf.interfaceConfiguration?.counts as Record<string,number>|undefined;
      return (available?.[port]??0)===n;
    }));
  }).slice(0,5);
  const candidates:Result['decision']['candidates']=matched.map(({product:p})=>({
    product:listItem(p),configurationId:null,match:modelHits.length?'exact':'candidate',
    evidenceRefs:(p.evidence ?? []).map(x=>x.evidenceId)
  }));
  const names=matched.map(x=>x.product.model).join(', ');
  const answer=names ? (en?'Published matches: ':'公开资料匹配到：')+names+(en?'. Verify cutout, port configuration and installation before ordering.':'。下单前请核对开孔、接口配置和安装条件。') :
    (en?'No verified match. Provide the exact model, port count and panel cutout.':'暂未找到符合条件的公开型号。请补充完整型号、接口数量和面板开孔尺寸。');
  return {releaseId:c.releaseId,answer,summary:answer,mode:'rules',needsHuman:true,
    context:{brand:body.brand||'fuzuki',intent:modelHits.length?'modelLookup':'requirementsSearch',requestedModels:modelHits.map(x=>x.product.model),requestedFields:[],requirements:[]},
    decision:{candidates,evidence:matched.flatMap(x=>x.product.evidence ?? []),unmetRequirements:[],followupQuestions:[],
      confirmationReasons:candidates.length?['unreviewedEvidence']:['noCandidate'],engineeringResults:[],ruleId:'local-catalog'}};
}
