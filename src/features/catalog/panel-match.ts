import { base, inventory, metalSeriesQuery, models, modules, series, shapes, terms, type Model } from './panel-layouts';
import { parsePanelQuery } from './panel-query';

type Hit = { model: Model; extra: string[] };
type Result = {
  hits: Hit[]; options: string[]; unknown: string;
  demand: Record<string,number>; exclude: string[]; strict: boolean;
};
const compact = (s:string) => s.normalize('NFKC').toUpperCase().replace(/[\s‐‑–—-]/g,'');
const searchable = models.filter(m=>!m.template);
const primary = new Set(searchable.map(m=>compact(m.code)));
const catalogue = searchable.map(model => {
  const code = compact(model.code), sku = compact(model.sku);
  const aliases = [code];
  if (model.variant) aliases.push(code+compact(model.variant));
  // Some rows use a different product's SKU. A genuine code always owns
  // its lookup. Unclaimed legacy SKUs are searchable only in full.
  const legacy = primary.has(sku) ? '' : sku;
  for (const id of [code,legacy]) {
    const pair = id.match(/^([A-Z][\dA-Z]+)\(([A-Z][\dA-Z]+)\)$/);
    if (pair) aliases.push(pair[1]!,pair[2]!);
  }
  return {model,code,aliases,legacy};
});

// A code search includes flagged rows so an old label can be looked up. Never
// let an interface term such as USB or DB9 accidentally match a product suffix.
function codeHits(raw:string): Hit[] {
  const input = compact(raw);
  // A family before a numbered code scopes the lookup. Bare MSDD2 / MSDD3
  // refer to the entire family, including products sold under K / W labels.
  const scoped = input.match(/^([A-Z]{1,2})(?:型(?:系列|号)?|系列|款|SERIES)?(MSDD\d{2,}.*)$/);
  const query = scoped?.[2] ?? input;
  if (query.length<2 || series.some(f=>f===query) || /^MSDD[23](?:X{4})?$/.test(query)) return [];
  const numeric = /^\d+$/.test(query);
  return catalogue.flatMap(({model,code,aliases,legacy})=>{
    if (scoped && model.family!==scoped[1]) return [];
    const rank = code===query ? 0 : aliases.includes(query) || legacy===query ? 1 :
      aliases.some(id=>id.startsWith(query)) ? 2 : numeric && aliases.some(id=>id.includes(query)) ? 3 : -1;
    return rank<0 || (rank>1 && model.accessory) ? [] : [{model,rank}];
  }).sort((a,b)=>a.rank-b.rank || Number(!!a.model.history)-Number(!!b.model.history)).map(({model})=>({model,extra:[]}));
}

const sockets: Record<string,string[]> = {
  '国标三孔':['g'], '三孔':['g'], '三角插':['g'], '国标三角插':['g'],
  '国标五孔':['f'], '五孔':['f'], '国标':['g','f'], '万用':['a'],
  '美标':['us'], '英标':['uk'], '德标':['de'], '品字':['iec'], '法标':['fr'],
};
const categories: Record<string,string> = {
  超五类:'CAT5E', 五类:'CAT5', 六类:'CAT6', 超六类:'CAT6A', 七类:'CAT7',
};
function grade(slot:string) {
  if (slot==='c5') return 'CAT5E';
  if (slot==='c6') return 'CAT6A';
  return modules[slot.slice(1)]?.match(/^CAT[567][AE]?/)?.[0];
}

// Positive evidence ranks ahead of an unspecified grade. A missing fact stays
// visible in options, while a confirmed contradiction rules out that model.
function checkOption(model:Model, option:string, demand:Record<string,number>): boolean | undefined {
  const key = option.replace('3孔','三孔').replace('5孔','五孔').replace('6类','六类').replace('5类','五类');
  const style = sockets[key];
  const pins = key.match(/^(\d+)芯$/);
  if (style || pins) {
    const power = model.slots.find(id=>inventory([id]).power);
    if (!power || power==='p') return undefined;
    if (pins) return power==='pin'+pins[1];
    if (['cnp','g45'].includes(power) && style!.some(id=>id==='g'||id==='f') && key!=='国标') return undefined;
    return style!.includes(base(power));
  }
  const cat = categories[key] ?? key;
  if (/^CAT[567][AE]?$/.test(cat)) {
    const network = model.slots.filter(id=>base(id)==='r');
    const grades = network.map(grade);
    if (grades.includes(cat) && (demand.r===-1 || grades.every(g=>g===cat))) return true;
    return grades.includes(undefined) ? undefined : false;
  }
  const serial = ['d','v','l'].filter(k=>demand[k]);
  const end = terms.findIndex(([cn])=>cn===key.replace(/孔|接|转|对|[/\-]/g,''));
  if (serial.length===1 && end>=0 && /焊/.test(key)) {
    const ports = model.slots.filter(slot=>base(slot)===serial[0]);
    if (ports.includes(serial[0]!)) return undefined;
    return ports.every(slot=>slot===serial[0]+String(end+1));
  }
  if (/^USB[23](?:\.0)?$/.test(key)) {
    const usb = model.slots.filter(id=>inventory([id]).u);
    const version = usb.map(slot=>slot==='u3'?'3':slot.startsWith('m')?modules[slot.slice(1)]?.match(/^USB ([23])/)?.[1]:undefined);
    if (version.every(v=>v===key[3])) return true;
    if (version.every(v=>v && v!==key[3])) return false;
  }
  if (key==='USB-B') return model.slots.some(slot=>base(slot)==='b');
  if (key==='USB-A') return model.slots.some(slot=>['dual','u','u3'].includes(base(slot)));
  return undefined;
}

export function searchPanels(raw:string): Result {
  const direct = codeHits(raw);
  if (direct.length) return {hits:direct,options:[],unknown:'',demand:{},exclude:[],strict:false};
  // In a pasted title the description must agree with the specified model.
  const text = metalSeriesQuery(raw)??raw.normalize('NFKC').trim();
  const title = text.match(/^[a-z][a-z0-9.-]*\d(?:-?(?:LC|SC|ST))?(?=[\s,:+、\u4e00-\u9fff])/i)?.[0] ?? '';
  const code = primary.has(compact(title)) ? compact(title) : '';
  const description = code ? text.slice(title.length) : text;
  const topSocket = /上(?:方|面)?\s*(德标(?:电源)?(?:插座)?)\s*[,、]?\s*下(?:方|面)?\s*(?=(?:双|两|2|二)\s*(?:个|路)?\s*(?:网口|RJ[\s-]*45))/i;
  const ordered = topSocket.test(description);
  const {counts:demand, options, unknown, family, prefix, exclude, strict} = parsePanelQuery(description.replace(topSocket,'$1 '));
  const result:Result = {hits:[], options, unknown, demand, exclude, strict};
  const required = Object.entries(demand);
  // A bare fibre lookup lists alternatives without assuming which coupler
  // the customer needs. Do not drop an unspecified fibre constraint in a mix.
  if(!required.length&&!exclude.length&&!strict&&!options.length&&/^(光纤(?:接口|面板)?|fibre|fiber)$/i.test(unknown)){
    result.unknown='';
    result.hits=catalogue.filter(({model,code:entry})=>!model.review&&(!code||entry===code)&&(!family||model.family===family)&&
      model.slots.some(id=>['lc','sc','st'].includes(base(id)))).map(({model})=>({model,extra:[]}));
    return result;
  }
  if (unknown || (family && !series.some(f=>f===family))) return {...result,unknown:unknown||family};
  const prefixRank = (model:Model) => prefix && !model.code.startsWith(prefix) ? 1 : 0;
  if (!required.length && !exclude.length) {
    if (family && !options.length) result.hits = catalogue
      .filter(({model})=>model.family===family && !model.accessory)
      .sort((a,b)=>Number(!!a.model.history)-Number(!!b.model.history) || prefixRank(a.model)-prefixRank(b.model))
      .map(({model})=>({model,extra:[]}));
    return result;
  }
  const matches = catalogue.flatMap(({model,code:entry})=>{
    if (code && code!==entry) return [];
    if ((family && model.family!==family) || model.accessory || model.review || model.history || model.slots.includes('?')) return [];
    if (ordered) {
      const positions=shapes[model.shape];
      const power=positions?.[model.slots.findIndex(id=>base(id)==='de')];
      if (!power || !model.slots.every((id,i)=>base(id)!=='r'||(positions?.[i]?.y??0)>power.y)) return [];
    }
    const have = inventory(model.slots);
    if (!Object.keys(have).length || exclude.some(key=>have[key])) return [];
    if (!required.every(([key,n])=>n===-1 ? !!have[key] : have[key]===n)) return [];
    const extra = model.slots.filter(slot=>Object.keys(inventory([slot])).some(key=>!(key in demand)));
    if (strict && extra.length) return [];
    const pending:string[] = [];
    for (const option of options) {
      const check = checkOption(model,option,demand);
      if (check===false) return [];
      if (check===undefined) pending.push(option);
    }
    return [{model,extra,pending}];
  });
  // Show the standard socket before the angled or coloured variants.
  const variantRank=(m:Model)=>Number(options.includes('德标')&&!m.slots.includes('de'));
  matches.sort((a,b)=>prefixRank(a.model)-prefixRank(b.model) || a.extra.length-b.extra.length || a.pending.length-b.pending.length || variantRank(a.model)-variantRank(b.model));
  if (matches.length) result.options = options.filter(option=>matches.some(m=>m.pending.includes(option)));
  result.hits = matches.map(({model,extra})=>({model,extra}));
  return result;
}

// For a simple single-plate request, offer an editable drawing even when all
// stock examples have extra ports. Never produce a model code from the counts.
export function trialPlate(raw:string,scope:string) {
  const {counts,options,family,unknown}=parsePanelQuery(raw);
  const keys=Object.keys(counts);
  if(!keys.length||options.length||unknown||family&&scope&&scope!==family||
      keys.some(k=>!['r','u','d','l'].includes(k)||counts[k]!==1) || counts.d&&counts.l)return;
  const group=scope||family||'A';
  if(group!=='A'&&group!=='P')return;
  const model=models.find(m=>m.code===(group==='P'?'P-11110-808':'A828'))!;
  return {model,slots:['-',counts.r?'r':'-',counts.u?'u':'-',counts.d?'d':counts.l?'l':'-']};
}
