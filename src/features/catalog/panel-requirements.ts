import type {PanelOffer} from './panel-offers';

// Only published example products can be linked. An edited request is never decoded into an SKU.
export const families = ['A', 'P', 'W', 'KJ', 'AJ', 'K', 'M', 'AP', 'AR', 'DK', 'MJ'] as const;
export type Family = (typeof families)[number];
export const ports = ['network', 'usb', 'power', 'db9', 'db25'] as const;
export type Port = (typeof ports)[number];
export const portLabels = {
  network: ['网口', 'Ethernet'], usb: ['USB', 'USB'], power: ['电源', 'Power'],
  db9: ['DB9', 'DB9'], db25: ['DB25', 'DB25'],
} as const;
export const PANEL_SPECS = {
  A: { width: 55, height: 90.5, label: ['一体 · 电源在下', 'Power below'], page: '04' },
  P: { width: 55, height: 90.5, label: ['一体 · 电源在上', 'Power above'], page: '07' },
  // The catalogue row and the drawing disagree. Neither number is a machining instruction.
  W: { width: 69, height: 98, label: ['分体 · 宽面板', 'Wide split frame'], page: '13' },
  KJ: { width: 52, height: 91, label: ['金属 · 模块嵌入', 'Metal insert'], page: '08' },
  AJ: { width: 56, height: 91, label: ['金属 · 旋转夹紧', 'Metal clamp'], page: '03' },
  M: { width: 42.5, height: 59, label: ['迷你面板', 'Mini panel'], page: '12' },
  AP: { width: 55, height: 90.5, label: ['双信号＋电源', 'Dual signal + AC'], page: '05' },
  AR: { width: 55, height: 90.5, label: ['三信号', '3 signals'], page: '06' },
  DK: { width: 117, height: 91, label: ['双框面板', 'Twin frame'], page: '11' },
  MJ: { width: 0, height: 0, label: ['金属检修', 'Metal mini'], page: '' },
  K: { width: 52.5, height: 90.5, label: ['标准分体式', 'Split frame'], page: '10' },
} as const;
export function familySpec(frame: string) {
  return Object.hasOwn(PANEL_SPECS, frame) ? PANEL_SPECS[frame as Family] : undefined;
}
export type PanelDraft = Record<Port, string> & {
  frame: string; model: string; fixed: string; width: string; height: string;
  thickness: string; networkType: string; usbType: string; voltage: string;
  db9Type: string; db25Type: string; protection: string; quantity: string;
  layout: string; notes: string;
};
function example(frame: Family, model: string, network: number, usb: number, power: number, db9: number) {
  return {
    frame, model, network: String(network), usb: String(usb), power: String(power), db9: String(db9), db25: '0',
    layout: frame === 'P' ? 'power-network-usb' : 'network-usb-power',
  };
}
export const examples = [
  example('A', 'A828', 1, 1, 1, 1),
  example('A', 'A829', 1, 0, 1, 0),
  example('A', 'A826', 1, 0, 1, 1),
  example('A', 'A827', 0, 1, 1, 0),
  example('P', 'P-11110-808', 1, 1, 1, 1),
  example('P', 'P-11010-806', 1, 0, 1, 1),
  example('P', 'P31100', 1, 1, 1, 0),
  example('W', 'MSDD30606', 1, 2, 1, 0),
  example('W', 'MSDD30662', 2, 1, 1, 0),
  example('KJ', 'KJ118-540', 1, 1, 1, 0),
  // AJ828 front layout confirmed against the product photo. Termination varies.
  example('AJ', 'AJ828', 1, 1, 1, 1),
  example('M', 'M0101', 1, 0, 0, 1),
  example('M', 'M0111', 1, 1, 0, 1),
  example('DK', 'MSDD51001', 1, 1, 1, 0),
  example('K', 'K-01110', 1, 1, 0, 1),
  example('K', 'K3040004', 2, 0, 1, 0),
];
export const emptyPanelDraft: PanelDraft = {
  ...examples[0]!, fixed: 'unknown', width: '', height: '', thickness: '',
  networkType: 'unknown', usbType: 'unknown', db9Type: 'unknown', db25Type: 'unknown',
  voltage: '', protection: '', quantity: '1', notes: '',
};
export type PanelProducts = Record<string, { id: string; image: string; offer?: PanelOffer }>;
// Resolve products at build time against the same release as the catalogue. A missing,
// ambiguous or changed model must not link to a similar-looking replacement.
export function panelProducts(rows: Array<{specs: {cutout: string}; product: {
  model: string; categoryId: string; legacyPid?: string | null; thumbnail?: {url: string} | null;
}}>, offers:Record<string,PanelOffer>={}): PanelProducts {
  const products: PanelProducts = {};
  for(const {product} of rows) {
    const id=product.legacyPid;
    if(product.categoryId==='panel'&&id&&/^[0-9a-f]{32}$/.test(id))products['pid:'+id]={id,image:product.thumbnail?.url||'',offer:offers[id]};
  }
  for (const { model, frame } of [...examples, {model: 'KJ118-001', frame: 'KJ' as const}]) {
    const spec = PANEL_SPECS[frame];
    const matches = rows.filter(row => row.product.categoryId === 'panel' && row.product.model === model);
    const row = matches[0];
    if (matches.length !== 1 || !row?.product.legacyPid || row.specs.cutout !== (frame==='M' ? '59x42.5mm' : spec.width + 'x' + spec.height + 'mm')) continue;
    const linked = products['pid:'+row.product.legacyPid];
    if (linked) products[model] = linked;
  }
  return products;
}
export function restoreDraft(value: unknown): PanelDraft {
  const draft = {...emptyPanelDraft};
  if (!value || typeof value !== 'object') return draft;
  const saved = value as Record<string, unknown>;
  for (const key of Object.keys(draft) as (keyof PanelDraft)[]) {
    const v = saved[key];
    if (typeof v === 'string') draft[key] = v.slice(0, key === 'notes' ? 400 : 80);
  }
  if (!familySpec(draft.frame) && !['custom','undecided'].includes(draft.frame)) draft.frame = 'undecided';
  if (!examples.some(e => e.frame === draft.frame && e.model === saved.model)) draft.model = '';
  // Previous drafts only specified Ethernet, USB and power.
  if (!Object.hasOwn(saved, 'db9')) draft.db9 = '0';
  if (!['power-network-usb','network-usb-power','usb-network-power'].includes(draft.layout)) draft.layout = 'network-usb-power';
  return draft;
}
export function currentExample(draft: PanelDraft) {
  return examples.find(e => e.frame === draft.frame && e.model === draft.model);
}
export function countsChanged(draft: PanelDraft) {
  const selected = currentExample(draft);
  return !selected || ports.some(key => selected[key] !== draft[key]) || selected.layout !== draft.layout;
}
export function changeFamily(draft: PanelDraft, frame: string): PanelDraft {
  const first = examples.find(e => e.frame === frame);
  if (!first || countsChanged(draft)) return {...draft, frame, model: first?.model || ''};
  return {...draft, ...first};
}
export function panelErrors(draft: PanelDraft) {
  const errors: string[] = [];
  if (ports.some(key => !/^\d+$/.test(draft[key]) || Number(draft[key]) > 20)) errors.push('counts');
  else if (!ports.some(key => Number(draft[key]))) errors.push('empty');
  if (!/^[1-9]\d{0,5}$/.test(draft.quantity) || Number(draft.quantity) > 100000) errors.push('quantity');
  if ([draft.width, draft.height, draft.thickness].some(value =>
    value !== '' && (!/^\d+(?:\.\d+)?$/.test(value) || Number(value) <= 0 || Number(value) > 10000)
  )) errors.push('dimensions');
  return errors;
}
export function orderedPorts(draft: PanelDraft): Port[] {
  if (draft.layout === 'power-network-usb') return ['power','network','usb','db9','db25'];
  if (draft.layout === 'usb-network-power') return ['usb','network','db9','db25','power'];
  return ['network','usb','db9','db25','power'];
}
export function reviewNotes(draft: PanelDraft, english = false) {
  const spec = familySpec(draft.frame);
  const lines: string[] = [];
  if (Number(draft.power)>0 && (draft.frame==='P' ? draft.layout!=='power-network-usb' :
    ['A','AJ'].includes(draft.frame) && draft.layout==='power-network-usb')) lines.push(english
    ? 'The requested power position differs from the series example. Confirm the layout before ordering.'
    : '电源位置与本系列示例不同，请先核对布局。');
  if (draft.frame === 'W') lines.push(english
    ? 'W cutout height differs between the listing (98 mm) and the drawing (98.5 mm). Confirm the exact drawing before machining.'
    : 'W 型开孔高度在商品页为 98 mm，样本为 98.5 mm。请先按供货版本核图，再加工。');
  else if (draft.frame==='MJ')lines.push(english?'Confirm metal mini cutout.':'金属检修款开孔尺寸待核。');
  else if (spec && ((draft.width && Number(draft.width) !== spec.width) || (draft.height && Number(draft.height) !== spec.height))) {
    lines.push(english ? 'Your cutout differs from the reference. Verify fit and tolerance.' : '实测开孔与参考尺寸不同，请核对安装条件和公差。');
  }
  if (draft.frame === 'AJ') lines.push(english
    ? 'AJ828 reference layout includes a universal socket, RJ45, USB and DB9. Verify cable length and termination.'
    : 'AJ828 参考款带万用插座、RJ45、USB 和 DB9。请核对线长和端接方式。');
  if (['A','P'].includes(draft.frame) && (['network','power','usb'].some(k => Number(draft[k as Port]) > 1) ||
      Number(draft.db9) + Number(draft.db25) > 1)) {
    lines.push(english ? 'This request exceeds the standard one-piece example. Compare the wide W series or ask for a layout review.'
      : '接口数量超出常规一体式示例，可对照 W 宽面板或请技术核对布局。');
  }
  return lines;
}
export function panelSummary(draft: PanelDraft, english = false) {
  const t = (zh: string, en: string) => english ? en : zh;
  const unknown = t('待确认','To confirm');
  const selected = currentExample(draft);
  const fixed = draft.fixed === 'fixed' ? t('已有开孔不能修改','Existing opening is fixed')
    : draft.fixed === 'changeable' ? t('开孔可以调整','Opening can be changed') : unknown;
  const requested = orderedPorts(draft).filter(k => Number(draft[k]) > 0);
  const detail = { network: draft.networkType, usb: draft.usbType, power: draft.voltage, db9: draft.db9Type, db25: draft.db25Type };
  const label = (key:Port) => portLabels[key][english ? 1 : 0];
  return [
    t('富崎组合面板定制需求','FUZUKI custom panel request'),
    t('意向系列','Series')+' · '+(draft.frame === 'undecided' ? unknown : draft.frame === 'custom' ? t('其他定制','Custom') : draft.frame),
    ...(selected ? [t('外观参考型号','Reference model')+' · '+selected.model] : []),
    t('面板数量','Panels')+' × '+draft.quantity,
    t('每块面板的接口（按意向顺序）','Ports per panel, in preferred order'),
    ...requested.map(k => label(k)+' × '+draft[k]+'  '+(!detail[k] || detail[k] === 'unknown' ? unknown : detail[k])),
    t('现有开孔（宽 × 高）','Existing cutout (W × H)')+' · '+(draft.width || unknown)+' × '+(draft.height || unknown)+' mm  '+fixed,
    t('安装板厚','Panel thickness')+' · '+(draft.thickness ? draft.thickness+' mm' : unknown),
    t('防护要求','Protection')+' · '+(draft.protection || unknown),
    ...(draft.notes.trim() ? [t('补充要求','Notes')+' · '+draft.notes.trim()] : []),
    ...reviewNotes(draft,english),
    t('请核对完整型号、接口组合、间距、安装深度与加工图后报价。','Please check the model, port combination, spacing, depth and final drawing before quoting.'),
    'https://fuzuki.cn/configure'+(english ? '?locale=en' : ''),
  ].join('\n');
}
// Only fixed labels and bounded numeric values enter the downloadable SVG.
const icons: Record<Port,string> = {
  network: '<rect x="-24" y="-19" width="48" height="38" rx="3" fill="#b4bfc5"/><path fill="#192733" d="M-19 -14h38V9h-9v5h-20V9h-9z"/>'+Array.from({length:8},(_,i)=>'<rect x="'+(i*4-15)+'" y="-13" width="2" height="8" fill="#eec477"/>').join(''),
  usb: '<rect x="-26" y="-13" width="52" height="26" rx="3" fill="#b4bfc5"/><rect x="-22" y="-9" width="44" height="18" rx="2" fill="#101c24"/><path d="M-19 0h38v6h-38z" fill="#5384ab"/>',
  power: '<rect x="-22" y="-22" width="44" height="44" rx="4" fill="#f6f5ef"/><g fill="#28343c"><rect x="-3" y="-16" width="6" height="13"/><rect x="-12" y="3" width="6" height="13" transform="rotate(-30 -9 9)"/><rect x="6" y="3" width="6" height="13" transform="rotate(30 9 9)"/></g>',
  db9: '', db25: '',
};
function portArtwork(key: Port) {
  if (icons[key]) return icons[key];
  const n = key === 'db9' ? 5 : 13;
  return '<path d="M-33 -13H33L28 13H-28Z" fill="#24303b" stroke="#cdd6dc" stroke-width="4"/>' +
    [0,1].map(row => Array.from({length:n-row},(_,i) =>
      '<circle cx="'+((i+(row+1-n)/2)*51/(n-1))+'" cy="'+(row?4:-4)+'" r="'+(n===5?2.25:1.3)+'" fill="#e8bd75"/>'
    ).join('')).join('');
}
export function panelSketch(draft: PanelDraft, english = false): string {
  const keys = orderedPorts(draft).flatMap(key => Array.from({ length: Math.min(20, Math.max(0, parseInt(draft[key],10)||0)) }, () => key));
  const cols = keys.length < 2 ? 1 : keys.length <= 4 ? 2 : 3;
  const rows = Math.max(1,Math.ceil(Math.min(keys.length,12)/cols));
  const title = english ? 'Layout request · not to scale' : '需求示意 · 不按比例';
  const metal = draft.frame==='KJ'||draft.frame==='AJ'||draft.frame==='MJ';
  const width = cols===3?270:draft.frame==='W'?218:180;
  const edge = (300-width)/2;
  const scale = rows===4?0.72:rows===3?0.87:1;
  const part = keys.slice(0,12).map((key,i) => {
    const row = Math.floor(i/cols);
    const count = Math.min(cols,keys.length-row*cols);
    const x = 150 + (i%cols-(count-1)/2)*((width-18)/cols);
    const y = 159 + (row-(rows-1)/2)*Math.min(102,240/rows);
    const label=key==='network'?'RJ45':key==='power'?(english?'Power':'电源'):key==='usb'&&draft.usbType==='Type-C'?'USB-C':key.toUpperCase();
    const icon=key==='usb'&&draft.usbType==='Type-C'
      ? '<rect x="-19" y="-8" width="38" height="16" rx="8" fill="#17232a" stroke="#becbd1" stroke-width="3"/><path d="M-10 0H10" stroke="#95a6af" stroke-width="3"/>'
      : portArtwork(key);
    return `<g transform="translate(${x} ${y}) scale(${scale})">${icon}<text y="40" font-size="14" fill="${metal?'#243540':'#eff5fa'}">${label}</text></g>`;
  }).join('');
  const label = keys.length>12 ? (english ? 'First 12 of ' : '仅显示前 12 个，共 ')+keys.length : title;
  const bolts = [edge+13,300-edge-13].flatMap(x=>[28,300].map(y=>
    `<g transform="translate(${x} ${y})"><circle r="4.5" fill="#bbc5cb" stroke="#61717a"/><path d="M-2 0H2M0 -2V2" stroke="#4e626d"/></g>`)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 356" role="img" aria-label="${title}" text-anchor="middle" font-family="Arial, sans-serif">
    <defs><linearGradient id="frame" x2="0.4" y2="1"><stop stop-color="${metal?'#ebedf0':'#586975'}"/><stop offset="1" stop-color="${metal?'#b3c0c6':'#263640'}"/></linearGradient></defs>
    <rect x="${edge}" y="14" width="${width}" height="300" rx="11" fill="${metal?'#73838c':'#172a34'}"/>
    <rect x="${edge+6}" y="20" width="${width-12}" height="288" rx="6" fill="url(#frame)" stroke="#94a1aa"/>
    ${bolts}${part}<text x="150" y="342" font-size="15" fill="#4b6169">${label}</text></svg>`;
}
