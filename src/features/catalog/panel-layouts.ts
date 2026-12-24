// Catalogue snapshots use stable public product IDs. Keep variants separate even where the catalogue repeats a SKU.
export const primarySeries = ['A','P','K','W','AJ','KJ','MJ'] as const;
export const extraSeries = ['M','AP','AR','DK'] as const;
export const series = [...primarySeries, ...extraSeries] as const;
export type Series = typeof series[number];

// Family relationships only. Cutouts, slot order and part numbers remain
// specific to the selected model, including the two different AJ counterparts.
const metalGroups:ReadonlyArray<{metal:Series;standard:Series[]}>= [
  {metal:'KJ',standard:['K']},
  {metal:'AJ',standard:['A','P']},
  {metal:'MJ',standard:['M']},
];
export function seriesPair(frame:string){
  for(const {metal,standard} of metalGroups){
    if(frame===metal)return {isMetal:true,targets:standard};
    if(standard.some(f=>f===frame))return {isMetal:false,targets:[metal]};
  }
}

// Only interpret an explicit request for a metal panel. “金属网口” describes
// an interface, and “AP” is a series in its own right.
export function metalSeriesQuery(value:string):Series|undefined {
  const token=value.normalize('NFKC').toUpperCase().replace(/\s+/g,'');
  const key=token.match(/^([A-Z]{1,2}|A\/P|P\/A|MSDD2(?:XXXX)?)(?:系列|SERIES)?(?:的)?(?:金属(?:版|款|面板|外壳)?|METAL(?:PANEL|VERSION)?)$/)?.[1];
  if(!key)return;
  const family=key==='A/P'||key==='P/A'?'A':key.startsWith('MSDD2')?'K':key;
  return metalGroups.find(g=>g.metal===family||g.standard.some(s=>s===family))?.metal;
}

// Treat a complete series code as a filter. For example, "K" must not match KJ.
export function exactSeries(value:string):Series|undefined {
  const key=value.normalize('NFKC').trim().toUpperCase().replace(/^(?:SERIES\s+)/,'').replace(/\s*(?:系列|SERIES)$/,'');
  if (/^MSDD2(?:XXXX)?$/.test(key)) return 'K';
  if (/^MSDD3(?:XXXX)?$/.test(key)) return 'W';
  return series.find(f=>f===key)??metalSeriesQuery(value);
}
export const seriesInfo = {
  A: ['电源下置','Lower power','55 × 90.5','04'],
  P: ['电源上置','Upper power','55 × 90.5','07'],
  W: ['宽型分体','Wide modular','','13'],
  KJ: ['金属嵌入','Metal insert','52 × 91','09'],
  AJ: ['金属夹紧','Metal clamp','56 × 91','03'],
  K: ['标准分体','Split frame','52.5 × 90.5','10'],
  M: ['迷你面板','Mini panel','42.5 × 59','12'],
  MJ: ['金属检修','Metal mini','',''],
  DK: ['双框面板','Twin frame','117 × 91','11'],
  AP: ['双信号＋电源','2 signals + AC','55 × 90.5','05'],
  AR: ['三信号','3 signals','55 × 90.5','06'],
} as const;
export const parts:Record<string,string[]> = {
  '-':['留空','Empty'], '?':['待核图','To verify'], r:['RJ45 网口','RJ45'], u:['USB-A','USB-A'], u3:['USB 3.0','USB 3.0'], b:['USB-B 方口','USB-B'],
  ua:['USB-A 母转母','USB-A F/F'], uf:['USB-A 母公 1 m','USB-A F/M 1 m'], uu:['USB-A 母母 1 m','USB-A F/F 1 m'],
  tc:['Type-C','Type-C'], h:['HDMI','HDMI'], d:['DB9 串口','DB9'], l:['DB25 并口','DB25'], v:['DB15','DB15'], vg:['VGA','VGA'],
  g:['国标三孔','CN 3-pin'], f:['国标五孔','CN 5-pin'], a:['万用插座','Universal'], de:['德标','DE'], uk:['英标','UK'], us:['美标','US'],
  yellowde:['黄色德标','Yellow DE'], ch:['瑞士标准','Swiss'],
  fr:['法标','FR'], redde:['红色德标','Red DE'], chargeA:['USB-A 供电','USB-A power out'], chargeC:['Type-C 供电','USB-C power out'],
  p:['电源插座','Power'], iec:['品字插座','IEC'], sw:['船形开关','Rocker switch'], lamp:['带灯开关','Lit switch'], reset:['复位按钮','Reset'],
  audio:['3.5 mm 音频','3.5 mm audio'], tel:['电话口 6 芯','6-pin phone'], tv:['有线电视','TV'], dp:['DP','DP'], dvi:['DVI','DVI'],
  dual:['双 USB-A','2 × USB-A'], c5:['CAT5E 屏蔽','CAT5E shielded'], c6:['CAT6A 屏蔽','CAT6A shielded'],
  lc:['LC 光纤','LC fibre'], sc:['SC 光纤','SC fibre'], st:['ST 光纤','ST fibre'],
  cnp:['28 国标','28 CN'], usp:['28 美标','28 US'], g45:['45 国标','45 CN'], de45:['45 德标','45 DE'], us45:['45 美标','45 US'],
};
for (const n of [2,3,4,5,7,9,12]) parts['pin'+n]=[n+' 芯电源',n+'-pin power'];
// AP / AR / W multi-port tables, catalogue pages 5, 6 and 14. There is no #16.
export const modules:Record<string,string> = {
  '01':'CAT5E · F/F', '02':'CAT6A · F/F', '03':'USB 3.0 AA','04':'USB 2.0 AB','05':'USB 2.0 BA','06':'USB 2.0 BB',
  '07':'Type-C','08':'HDMI · F/F','09':'RJ11 · 4P','10':'3.5 mm','11':'LC','12':'TV','13':'USB 2.0 AA','14':'USB 2.0 AA 90°',
  '15':'CAT5E-P','17':'CAT6-P','18':'RJ12 · 6P','19':'USB 2.0 AA-S','20':'USB 3.0 AA 90°','21':'CAT6 · F/F',
  '22':'CAT5E-ZCW','23':'CAT6-ZCW','24':'RJ11-ZCW','25':'SC','26':'ST','27':'CAT6A 90°','28':'CAT6-JS','29':'CAT6A-JS',
  '30':'CAT7-JS','31':'CAT6A-M','32':'CAT7-M','33':'HDMI 90°','34':'USB 2.0 AA-KS','35':'3.5 mm KS','36':'USB 3.0 银色','90':'白色堵头','91':'黑色堵头',
};
for(const [key,value] of Object.entries(modules)) parts['m'+key]=[value,value.replace('银色','silver').replace('白色堵头','White cap').replace('黑色堵头','Black cap')];
export const signals = Object.keys(modules).sort().map(v=>'m'+v);
export const terms = [['母焊','F/solder'],['公焊','M/solder'],['母母','F/F'],['母公','F/M'],['公公','M/M'],['公母','M/F']];
for(const k of ['d','l','v']) terms.forEach(([cn,en],idx)=>{parts[k+(idx+1)]=[parts[k]![0]!.split(' ')[0]+' '+cn,parts[k]![1]+' '+en]});
export const label = (id:string,en=false)=>parts[id]?.[en?1:0]??(en?'Unknown':'待核');
export function base(id:string) {
  if(id.startsWith('m')) return ({
    '03':'u3','04':'u','05':'b','06':'b','07':'tc','08':'h','09':'tel','10':'audio','11':'lc','12':'tv','13':'u','14':'u','18':'tel','19':'u','20':'u3',
    '24':'tel','25':'sc','26':'st','33':'h','34':'u','35':'audio','36':'u3','90':'cap','91':'capB',
  } as Record<string,string>)[id.slice(1)]||'r';
  if(/^[dlv][1-6]$/.test(id)) return id[0]!;
  if(['c5','c6'].includes(id)) return 'r';
  if(['ua','uf','uu'].includes(id)) return 'u';
  return ({yellowde:'de',redde:'de',cnp:'g',usp:'us',g45:'g',de45:'de',us45:'us'} as Record<string,string>)[id]||id;
}
export type Position = {cn:string;en:string;x:number;y:number;side:0|1;line:number;scale?:number};
const s=(cn:string,en:string,x:number,y:number,side:0|1,line:number,scale=1):Position=>({cn,en,x,y,side,line,scale});
const a=[s('右下','Lower right',313,234,1,245),s('右上','Top right',331,122,1,99),s('上中','Top middle',273,118,0,93),s('左侧长位','Left long slot',228,200,0,220)];
const p=[s('左上','Top left',249,129,0,104),s('下中','Lower middle',289,239,1,276),s('左下','Lower left',230,240,0,250),s('右侧长位','Right long slot',336,178,1,145)];
const w=[s('左上','Top left',232,119,0,108),s('右上','Top right',328,119,1,108),s('左下','Lower left',232,235,0,245),s('右下','Lower right',328,235,1,245,.84)];
const center=s('下中','Lower middle',280,237,1,252);
const top=[s('左上','Top left',220,118,0,78,.88),s('上中','Top middle',280,118,0,150,.88),s('右上','Top right',340,118,1,96,.88)];
const lowerLeft=s('左下','Lower left',220,234,0,246,.88);
const kj=[s('左上','Top left',250,127,0,101,.84),s('右上','Top right',310,127,1,101,.84),s('左下','Lower left',250,222,0,244,.84),s('右下','Lower right',310,222,1,244,.84)];
export const shapes:Record<string,Position[]>={
  MJ3:[s('上中','Top middle',280,126,0,104,.9),s('左下','Lower left',238,213,0,233),s('右下','Lower right',319,213,1,223)],
  KU3:[0,1,2].map(i=>s('第 '+(i+1)+' 行','Row '+(i+1),280,109+i*67,(i%2) as 0|1,99+i*71,.9)),
  M3:[s('上中','Top middle',280,133,0,110),s('左下','Lower left',238,222,0,226,.92),s('右下','Lower right',319,218,1,218)],
  M1:[s('中央','Centre',280,181,1,174,1.26)], M2:[s('左中','Left',255,177,0,175),s('右中','Right',305,177,1,175)],
  X3:[s('左框','Left bay',217,176,0,175,.96),s('右框左侧','Right bay · left',314,176,1,108,.8),s('右框右侧','Right bay · right',367,176,1,245,.82)],
  A:a,A90:a,P:p,AP:a,AR:a,AJ:a,W:w, PW:p, W3:[w[0]!,w[1]!,center], W2:[s('上中','Top middle',280,115,0,111),center],
  W6:[...top,lowerLeft,s('下中','Lower middle',280,234,1,186,.88),s('右下','Lower right',340,234,1,271,.88)],
  W4:[...top,lowerLeft,s('右下双位','Power bay',310,233,1,235,.94)],
  KJ:[kj[0]!,kj[1]!,s('下中','Lower middle',280,222,1,237,.88)],
  KJ2:[s('左中','Left',250,175,0,160),s('右中','Right',310,175,1,160)],
  KJ3:[s('左侧长位','Left long slot',250,175,0,175),kj[1]!,kj[3]!],
  KJ4:kj,KJD:[s('上中','Top middle',280,125,0,96,1.02),kj[2]!,kj[3]!],KJU:[0,1,2,3].map(i=>s('第 '+(i+1)+' 行','Row '+(i+1),280,102+i*48,(i%2) as 0|1,92+i*54,.85)),
  KJ1:[s('中央','Middle',280,177,1,163,1.16)],frame:[],unknown:[],
};
export interface Model {
  family:Series; code:string; shape:string; slots:string[]; pid:string; sku:string; variant:string; review:boolean; history?:boolean; accessory:boolean; template:boolean;
}
function item(family:Series,code:string,shape:string,slots:string,pid='',sku='',variant='',review=false):Model{
 // Legacy model prefixes belong to the corresponding frame family, including suffixed shop codes.
 if(/^MSDD2\d{4}/i.test(code))family='K';
 if(/^MSDD3\d{4}/i.test(code))family='W';
 return {family,code,shape,slots:slots?slots.split(' '):[],pid,sku,variant,review,accessory:shape==='frame',template:code.startsWith('@')};
}
export const models:Model[]=[
  item('A', 'A828', 'A', 'a r u d', 'cbcc1de20b6815afda6130465d9d2d28', 'A828'),
  item('A', 'A810', 'A', 'a r u -', '53d28f69c0e1cb7d413d3ca473c50cf2', 'A810'),
  item('A', 'A829', 'A', 'a r - -', 'd2f88341541311f604f6a880485143c5', 'A829'),
  item('A', 'A826', 'A', 'a r - d', 'b3b5e9d0fc2b4cd8ef9d1c619cb5d0d8', 'A826'),
  item('A', 'A827', 'A', 'a - u -', 'edca55e22b373cad1cbd42834f688f88', 'A827'),
  item('A', 'A825', 'A', 'a - u d', 'dffa2dec0318d35cfdf36864c790fdbb', 'A825'),
  item('A', 'A824', 'A', 'a - - d', '2395b5e199a79d83a38e44766a43e852', 'A824'),
  item('A', 'A823', 'A', 'a r u l', '6d227c1dad739365fc1aac5ecba60e2f', 'A823'),
  item('A', 'A815', 'A', 'a r u v', 'e03b4858d5c107ce76503154ff17bf88', 'A815'),
  item('A', 'A833', 'A', 'a r u dual', 'bd583bd2b69912f4d5b6bc785e0cafdc', 'A833'),
  item('A', 'A31110', 'A', 'f r u d', 'f7c67b99d322146420ff93d9593bdd99', 'A31110'),
  item('A', 'A21110', 'A', 'g r u d', 'c1cc8278dd78c732028ba3be4b0d1022', 'A21110'),
  item('A', 'A61110', 'A', 'us r u d', 'd02c6939517023fa3d9e95a8c86c3d41', 'A61110'),
  item('A', 'A858', 'A', 'de r u d', '25e7eda32ceb5b5f318e0e6dbb623cf8', 'A858'),
  item('A', 'A859', 'A', 'de r - -', '5c40f41fdafa8c8b17e6ec3ca3fe7eb6', 'A859'),
  item('A', 'A10000', 'A', 'a - - -', '041090f1ba386764020617c7d44f5b08', 'A10000'),
  item('A', 'A30000', 'A', 'f - - -', '6c634542156376860f2a15650cb50db8', 'A30000'),
  item('A', 'A20000', 'A', 'g - - -', 'cd8d924292872bcafae157fc5047fa1c', 'A20000'),
  item('A', 'A810-TYPEC', 'A', 'a r u tc', 'ec6bf4b72f58e067b5455da6585a531e', 'A810'),
  item('A', 'A868-USB1m-FM', 'A', 'a r u uf', '6e8275f5c3193fc2d991db239a3022f7', 'A868'),
  item('A', 'A869-BB1m-FM', 'A', 'a r u b', '358f732c9289dce4cf64ba6199f504f3', 'A869', '', true),
  item('A', 'A870-HDMI1m-FM', 'A', 'a r u h', 'c2a01f0ea9d39579289bd82f3954b8e8', 'A870'),
  item('A', 'A828-AUDIO', 'A', 'a audio u d', '4146eee8d55cb1934a7ccbf5c4f721a7', 'A828-AUDIO'),
  item('A', 'A828-CAT3', 'A', 'a tel u d', '46155327b7ee2be303d4f47c8b523012', 'A828-CAT3'),
  item('A', 'A828-En', 'A', 'uk r u d', '271205311930e821f1aa52f52a41f28c', 'A828-En'),
  item('A', 'A828-HDMI', 'A', 'a h u d', '5315f252e92fa44d0f153c1082c7d62e', 'A828-HDMI'),
  item('A', 'A828-SW', 'A', '? r u d', 'fa031cd0bb40c1b9a972c5e2a41940d1', 'A828-SW', '', true),
  item('A', 'A828-TV', 'A', 'a tv u d', '174f79c5200642e606e564c5bd3f1730', 'A828-TV'),
  item('A', 'A828-TYPEC', 'A', 'a tc u d', 'ecbae341cd7109b3ca37e1a9e3971ba0', 'A828-TYPEC'),
  item('A', 'A828-USBA', 'A', 'a u u d', '14dcea8679474c1667fa159779ea1a34', 'A828-USBA'),
  item('A', 'A828-USBB', 'A', 'a b u d', 'cfd856a7665ec849fbea6a28c917709c', 'A828-USBB'),
  item('A', 'A21000', 'A', 'g r - -'),
  item('A', 'A21100', 'A', 'g r u -'),
  item('A', 'A31000', 'A', 'f r - -'),
  item('A', 'A31100', 'A', 'f r u -'),
  item('A', 'A868-USB', 'A', 'a r u u'),
  item('P', 'P-21000', 'P', 'g r - -'),
  item('P', 'P-30000', 'P', 'f - - -'),
  item('P', 'P868', 'P', 'a r u u', '', '', '', true),
  item('P', 'P869-BB1m-FM', 'P', 'f - u b', '', '', '', true),
  item('P', 'MSDD10688', 'P', 'f - u b'),
  item('P', 'P-00000', 'P', '- - - -'),
  item('P', 'P-11110-808', 'P', 'a r u d', '9ffd069c9f90a2a614f12b3eb47bf873', 'P-11110-808'),
  item('P', 'P-11010-806', 'P', 'a r - d', '4a6ff9b27b3f5f4de4458d9c133e7c25', 'P-11010-806'),
  item('P', 'P11100-830', 'P', 'a r u -', 'd041de1c078028963b5d114b0c52b99c', 'P11100-830'),
  item('P', 'P-11110-808-M', 'P', 'a r u d', 'f7e2e7b3fa838fce8b35269d4a8eaaec', 'P-11110-808-M'),
  item('P', 'P-11110-808-W', 'P', 'a r u d', '1a5667a54d6cd4699a18621e34bb9e0c', 'P-11110-808-W'),
  item('P', 'P-11110', 'P', 'a c6 u d', '97b099e0169762195d37b44d635d1c37', 'P-11110'),
  item('P', 'P-11000', 'P', 'a c6 - -', 'de48ccaf35afe8ca9200eaa56c770e03', 'P-11000'),
  item('P', 'P31100', 'P', 'f r u -', 'a0e13eafc5c1fd7dbfe93e5511e2a298', 'P31100'),
  item('P', 'P31000', 'P', 'f r - -', '30eac91f660694f506ad862a9ddd1762'),
  item('P', 'P31110', 'P', 'f r u d', '3739755589656600e98a286f9aa549e9', 'P31110'),
  item('P', 'P31010', 'P', 'f r - d', '2e2665cad8b3cf8ad065b7cc4e8eccb4', 'P31010'),
  item('P', 'P21100', 'P', 'g r u -', '97e8710d76558c8003638efb144ccd11', 'P21100'),
  item('P', 'P21110', 'P', 'g r u d', 'aa0ebeeb321b6ebeefd7312fe2456e0d', 'P21110'),
  item('P', 'P10100', 'P', 'a - u -', '81c439cb4f74e568504634e294a41433', 'P10100'),
  item('P', 'P10000', 'P', 'a - - -', '05c2602354122de2e726511c09811460', 'P10000'),
  item('P', 'P-11060', 'P', 'a r - d6', '3b70c76adc86b61945c32c8efffa19e4', 'P-11060'),
  item('P', 'P309-BB1m-FM', 'P', 'f - u b', '0095205775fa5da85822362b722c08bc', 'P309-BB1m-FM'),
  item('P', 'MSDD10660', 'P', 'f r u d', 'bbc4103f4c357575a8e530e58bb41372', 'MSDD10660'),
  item('P', 'MSDD10683', 'P', 'g r u d', 'e92eccab7d7b438608e5c3ac3253b62f', 'MSDD10683'),
  item('P', 'MSDD10672', 'P', 'a r h d', '14d4f05053aa90307af93c8b4350256a'),
  item('P', 'P-10150-805', 'P', 'a - u d', '6e30f7a2b9cde8535530ad41eb6f3840', 'P-10150-805', '', true),
  item('P', 'P-11105-803', 'P', 'a r u l', 'b1737fc166080ef406f651f9630208b6', 'P-11105-803'),
  item('P', 'P-11000-809-M', 'P', 'a r - -', '8b0b953333101b03fea7a75c8d1def9d', 'P-11000-809-M'),
  item('P', 'P-11100', 'P', 'a c6 u -', '3f0a1e72b7cc72cca5b7e9a4120c9318', 'P-11100', 'CAT6A'),
  item('P', 'P-11100', 'P', 'a r uu -', '007f8b169b8a2ca73e5f705c36ccdfed', 'P-11100', 'USB 1 m F/F'),
  item('P', 'P-11100', 'P', 'a r uf -', '5b0bdc1784b3127b2e5aa10cef08612f', 'P-11100', 'USB 1 m F/M'),
  item('P', 'P-11000-809', 'P', 'a r - -', '17512738d707f154587e9f326f6a591d', 'P-11100-809', '', true),
  item('P', 'P90-11000-809', 'PW', 'a r - -', '752d8dfc6829ebc4e63431af0e5ef8ab', 'P90-11100-809', '', true),
  item('P', 'P90-11010-806', 'PW', 'a r - d', 'e578664cc538321d74731f4b662060f0', 'P90-11100-806', '', true),
  item('P', 'P90-11100-830', 'PW', 'a r u -', '4861fa595ae80c948bf9b3d2a6cb9fa7', 'P90-11100-830', '', true),
  item('P', 'P90-11110-808', 'PW', 'a r u d', '84014830da7084c98b94e59b235684fd', 'P90-11100-808', '', true),
  // The three labelled P808 fronts use the lower middle bay for fibre instead of RJ45.
  item('P', 'P808-LC', 'P', 'a lc u d'),
  item('P', 'P808-SC', 'P', 'a sc u d'),
  item('P', 'P808-ST', 'P', 'a st u d'),
  item('A', 'MSDD10673', 'A', 'a r h -'),
  item('P', 'P11010', 'P', 'a r - d'),
  item('P', 'P11101', 'P', 'a r u l'),
  item('P', 'P01110', 'P', '- r u d'),
  item('W', 'MSDD30606', 'W', 'u u r cnp', '7a1647cd97437507bd4584ed90e9ed98', 'MSDD30606'),
  item('W', 'MSDD30662', 'W', 'r r u cnp', 'cfc1005c8190a61d358cfe7c5b05ff43', 'MSDD30662'),
  item('W', 'W06000', 'W6', 'r r r r r r'),
  item('W', 'W06000-131313130101', 'W6', 'm13 m13 m13 m13 m01 m01'),
  item('W', 'W06000-6CAT5E', 'W6', 'm01 m01 m01 m01 m01 m01'),
  item('W', 'W06000-6USB2.0', 'W6', 'm13 m13 m13 m13 m13 m13'),
  item('W', 'MSDD30988', 'W6', 'd d d d d d'),
  item('W', 'MSDD30910', 'W', 'v v ? d', '', '', '', true),
  item('W', '@W6', 'W6', 'r r r r r d'),
  item('W', '@W4', 'W4', 'r r r r cnp'),
  item('W', 'MSDD30581', 'W', 'u d r cnp', '6b5886c4125e79ff4a95605a0d6cf81c', 'MSDD30581'),
  item('W', 'MSDD30596', 'W', 'u u d cnp', '9fb79e42efd471e47f9b240d29383e76', 'MSDD30596'),
  item('W', 'MSDD30639', 'W', 'u u u r', '567fb5054c193dcd2353e698b2a4336e', 'MSDD30639'),
  item('W', 'MSDD30658', 'W', 'u u d r', '856222ada9e2da9a35e7fb77f7bd2886', 'MSDD30658'),
  item('W', 'MSDD30673', 'W', 'r r u d', '889a52c83c748bdb5a31260f29f0f20f', 'MSDD30673'),
  item('W', 'MSDD30691', 'W', 'd d r cnp', '1236846613663d3d17a1fa31380fc096', 'MSDD30691'),
  item('W', 'MSDD30702', 'W', 'u reset r lamp', 'e524c63361b87af682403f95d4449d02', 'MSDD30702'),
  item('W', 'MSDD30703', 'W', 'r u v cnp', '05455c48e015102d8b3b8f72ebda6cca', 'MSDD30703'),
  item('W', 'MSDD30718', 'W', 'u r u h', 'b557fe100ab1d2fa081dd43880b47393', 'MSDD30718'),
  item('W', 'MSDD30757', 'W', 'r r u u', '26840c7c1efdd7d9624112c7b8acd890', 'MSDD30757'),
  item('W', 'MSDD30855', 'W', 'd d u r', '122421216dade2541b86c506ceb25171', 'MSDD30855'),
  item('W', 'MSDD30920', 'W', 'r r d cnp', '8f2a0d1ce4cc52bceb75cf3a0392dc6d', 'MSDD30920'),
  item('W', 'MSDD30616', 'W3', 'u u dvi', 'f0c2e1f64dca9e798f5fb85cbdeaa726', 'MSDD30616'),
  item('W', 'MSDD30630', 'W3', 'u u r', 'ea3457d1f3e170effb01a247ecf40498', 'MSDD30630'),
  item('W', 'MSDD30890', 'W3', 'u u dp', 'e3b1ea447405866a728e3a3eeec23da5', 'MSDD30890'),
  item('W', 'MSDD30950', 'W3', 'r r iec', '6e14a92f851ef4d293fcc4a0bedb660f', 'MSDD30950'),
  item('W', 'MSDD30656', 'W', 'u u vg r', 'e9d630861abddb397c029dcb175493e7', 'MSDD30656'),
  item('W', 'MSDD30651', 'W', 'iec r sw d', 'a62d85bacdbf28a33e062531cf4dee38', 'MSDD30581', '', true),
  item('W', 'MSDD30400', 'W', 'r u3 h tc', '32138de2e5daa63cfa883b025324b1c3', 'MSDD30400', '', true),
  item('W', 'MSDD30686', 'frame', '', 'f278a6487f0cc55a969c4e06d364fc1a', 'MSDD30686'),
  item('KJ', 'KJ118-540', 'KJ', 'r u g', '7b2e59beeb85b5230898a3bfdea6d978', 'KJ118-540'),
  item('KJ', 'KJ118-01100', 'KJ2', 'u r'),
  item('KJ', 'KJ118-01110', 'KJ3', 'd r u'),
  item('KJ', 'KJ118-095', 'KJU', 'u u u u'),
  item('KJ', 'KJ118-097', 'KJ4', 'r r u u'),
  item('KJ', 'KJ118-122', 'KJ4', 'r r r r'),
  item('KJ', 'KJ118-10000', 'KJ1', 'a'),
  item('KJ', 'KJ118-80000', 'KJ1', 'g45'),
  item('KJ', 'KJ118-90000', 'KJ1', 'de45'),
  item('KJ', 'KJ118-B0000', 'KJ1', 'us45'),
  item('KJ', 'KJ118-555', 'KJ', 'r r p'),
  item('KJ', 'KJ118-4500004', 'KJD', 'de45 r r'),
  item('KJ', 'KJ118-001', 'frame', '', '6913349a9e90a3981f81df76cea2c25b', 'KJ118-001'),
  item('AJ', 'AJ828', 'AJ', 'a r u d', 'af5bf531658167789c70c94acabe48d9', 'AJ828'),
  item('AJ', 'AJ810', 'AJ', 'a r u3 -'),
  item('AJ', 'AJ829', 'AJ', 'a r - -'),
  item('AJ', 'AJ868', 'AJ', 'a r u u', '', '', '', true),
  item('AJ', 'AJ870-HDMI1m-FM', 'AJ', 'a r u h', '', '', '', true),
  item('AJ', 'AJ10000', 'AJ', 'a - - -'),
  item('AJ', 'AJ20000', 'AJ', 'g - - -'),
  item('AJ', 'AJ30000', 'AJ', 'f - - -'),
  item('AP', 'AP1010110', 'AP', 'a m01 m01 d1'),
  item('AP', 'AP1011310', 'AP', 'a m01 m13 d1'),
  item('AP', 'ARP', 'AP', 'a r r d', 'e82269dfa913484f0b57b17740449ae6', '', '', true),
  item('AR', 'AR03010110', 'AR', 'm03 m01 m01 d1'),
  item('AR', '@AR', 'AR', 'r r r d'),
  item('W', 'MSDD30850-102', 'W2', 'r pin2', '4d9e44ae8da6f2735ce46827952be008', 'MSDD30850'),
  item('W', 'MSDD30850-103', 'W2', 'r pin3', '6b28baef471329cbc6179bf30ff33cf6', 'MSDD30850'),
  item('W', 'MSDD30850-104', 'W2', 'r pin4', '1e4284d00cd43e84c8509d1327a86bfe', 'MSDD30850'),
  item('W', 'MSDD30850-105', 'W2', 'r pin5', '5ddf026f8495232de73f57acb1de79ed', 'MSDD30850'),
  item('W', 'MSDD30850-107', 'W2', 'r pin7', '9e9625eb953d14cc584aeeb121c4fe86', 'MSDD30850'),
  item('W', 'MSDD30850-109', 'W2', 'r pin9', '1561268cf5b449a1c37d5cc7d554d596', 'MSDD30850'),
  item('W', 'MSDD30850-112', 'W2', 'r pin12', '599b36d574d4ec87e5e4ebe1038e0977', 'MSDD30850'),
  item('A', 'A90-828', 'A90', 'a c6 ua d1'),
  item('K', 'K-00020-0210000', 'KJ2', 'd1 d1', 'c1e6a8d0e142e710c9c5a047cedab47e', 'K-00020-0210000'),
  item('K', 'K-00020-0270000', 'KJ2', 'd2 d2', '80ad20eaedf8d4beca882e4529cf9c40', 'K-00020-0270000'),
  item('K', 'K-00040-0210000', 'KJ4', 'd1 d1 d1 d1', 'd9a1852e335c3732a20f938b9ff1ad21', 'K-00040-0210000(MSDD20671)', 'MSDD20671'),
  item('K', 'K-01110', 'KJ3', 'd r u', '292e2ac1eb5d8b739fc5e807cde1529f', 'K-01110', 'USB'),
  item('K', 'K-01110-5110050', 'KJ3', 'd r u', '830beb8270b5217293321932cba818cc', 'K-01110-5110050', 'USB F/F 0.5 m'),
  item('K', 'K-02000-1200000', 'KJ2', 'r r', '4247fcb0561c4d2785185f0799948ea7', 'K-02000-1200000'),
  item('K', 'K-02200-0970000', 'KJ4', 'r r u u', '09c33f53a6402f2d60184aec2a5e2139', 'K-02200-0970000'),
  item('K', 'K-04000-1220000', 'KJ4', 'r r r r', '31b228b40329f5ef8261bc6001d44e5c', 'K-04000-1220000'),
  item('K', 'K3040001', 'KJD', 'a r -', '4101d5ac1d3898ec736aa0daf74c550f', 'K3040001'),
  item('K', 'K3040004', 'KJD', 'a r r', '3b4d7c56c4537318589374439638c476', 'K3040004'),
  item('K', 'K4500000', 'KJD', 'de - -', 'c12f699ddc1e2745bffdabc2c82e66b0', 'K4500000', '', true),
  item('K', 'K4500001', 'KJD', 'de r -', '1808018372606b3306bc2d176b6acd07', 'K4500001'),
  item('K', 'K4500004', 'KJD', 'de r r', '62eda4e6f9d519176921cc1ba7e7bdcd', 'K4500004'),
  item('K', 'K4500113', 'KJD', 'de r u', '7b2baab451e2bd5a46ccc31e8f2a16f9', 'K4500113'),
  item('K', 'K4501313', 'KJD', 'de u u', 'a06a2aa04571f0d4c621a2ddd02aeb18', 'K4501313'),
  item('K', 'K4510001', 'KJD', 'fr r -', 'a330b3464380c9df64d667b3176f067f', 'K4510001'),
  item('K', 'K4510004', 'KJD', 'fr r r', 'c029f08bc9d0cb524da109c641139711', 'K4510004'),
  item('K', 'K4520000', 'KJD', 'uk - -', '63474dba180bee06696d45231895e5b4', 'K4520000'),
  item('K', 'K4520001', 'KJD', 'uk r -', '0776dec10d2902b439b96f479e6c3e43', 'K4520001'),
  item('K', 'K4520004', 'KJD', 'uk r r', '4cc9df53f1b8f7f32ba5937d1d9861d8', 'K4520004'),
  item('K', 'K4540000', 'KJD', 'us - -', '1cb017703afe65f888342ead106228a4', 'K4540000', '', true),
  item('K', 'K4540001', 'KJD', 'us r -', 'd943f95826d32ab7c40d945cfd0b7bc8', 'K4540001'),
  item('K', 'K4540004', 'KJD', 'us r r', '9515be6e7ee80ea5dd9da510e1c62608', 'K4540004'),
  item('K', 'K4580000', 'KJD', 'g - -', 'e936fb852bdf44cfe1c251006c44ee03', 'K4580000'),
  item('K', 'K4580001', 'KJD', 'g r -', '9dab22173d441f7220a05e375e4589fc', 'K4580001'),
  item('K', 'K4580004', 'KJD', 'g r r', 'ec01feedfa1f87ec2d36b8521fd40017', 'K45800004', '', true),
  item('K', 'K4620000', 'KJD', 'redde - -', '95948990c887c948c0122044b9fed047', 'K4620000'),
  item('K', 'K4620001', 'KJD', 'redde r -', '18fc7375553c175d1ceac11db23d97b1', 'K4620001'),
  item('K', 'K4620004', 'KJD', 'redde r r', '981c9d72a7af968018348658149e69e3', 'K4620004'),
  item('K', 'MSDD20200', 'W2', 'u b', '16ef3840fb4abd1f11ab19babddef537', 'MSDD20200'),
  item('K', 'MSDD20895', 'W2', 'sw iec', '47acb477e2ab9668d088b4e8e5563cd7', 'MSDD20895'),
  item('K', 'MSDD20950', 'KJ4', 'r r r ?', 'bd1cf0985501145ce3cc99c0a14cdc0b', 'MSDD20950', '', true),
  item('M', 'M0001', 'M3', '- d1 -', '8c57840d14361b606bcec43de733eea7', 'K-01110-5110050', '', true),
  item('M', 'M0010', 'M3', 'ua - -', '2fbeb50a1bacf86bbbfe902dcc8b8fc9', 'M0010'),
  item('M', 'M0011', 'M3', 'u d -', '9765e8f973af1424fc3671d581bfa3ba', 'M0011'),
  item('M', 'M0100', 'M3', '- - r', '7f839ec431dfec7aa958ce6ac2ef2c5f', 'M0100'),
  item('M', 'M0101', 'M3', '- d r', '6cee7f5ef7b0fdb67a82211d1f189b94', 'M0101'),
  item('M', 'M0110', 'M3', 'u - r', '791a52437bfdba93a8949faa6e42c686', 'M0110'),
  item('M', 'M0111', 'M3', 'u d r', 'a1a87872f345bd93bf3f9c63e721a2b7', 'M0111'),
  item('M', 'M0117', 'M3', 'u tc r', '5bfd000eb2596ba14f8912378ae42604', 'M0117'),
  item('M', 'M0118', 'M3', 'u h r', '21d1a363db21e7718792e35f9a1c5e46', 'M0118'),
  item('M', 'M0119', 'M3', 'u dp r', '0b6b41092210e9eb8289c7f4f49e08fb', 'M0119'),
  item('M', 'M0120', 'M3', 'u u r', '6414b18d69c14e03b7fa5bd9409c31a4', 'M0120'),
  item('M', 'M1000', 'M1', 'a', 'a155c2e5b7b7f84175a73561f0b8a8ea', 'M1000'),
  item('M', 'M2000', 'M1', 'g', '489c5233e00946118ff34bacb1a606aa', 'M2000'),
  item('M', 'M3000', 'M1', 'f', '62c190527329cdc9cce88ede3f7a55b4', 'M3000'),
  item('M', 'M5000', 'M1', 'uk', '353508dd70c860f0462ab5d7e9ebc7ee', 'M5000'),
  item('M', 'M6000', 'M1', 'us', '779be1114d64f517c9c752feccaca701', 'M6000'),
  item('M', 'M9000', 'M1', 'iec', '05cef09bd2b600f0a140e5abcdf39da2', 'M9000', '', true),
  item('M', 'MUC00', 'M2', 'chargeA chargeC', '30b9affcc0c6453dc799dbf9cd9bb95e', 'MUC00', 'USB-A + Type-C'),
  item('DK', 'MSDD51001', 'X3', 'a u r', 'a49171cdcfed1c19ed8b08ca304f3b23', 'MSDD51001'),
  item('K', 'KM40-68000-3040000', 'KJD', 'a - -'),
  item('K', 'K40-68000-0120000', 'KJ1', 'ch'),
  item('K', 'MSDD20628', 'KJ3', 'l d r'),
  item('K', 'MSDD20678', 'KJ4', 'd2 d2 u u'),
  item('K', '40-68000-0820000', 'KJ3', 'dvi r u'),
  item('K', 'MSDD20720', 'KJ3', 'v r u'),
  item('K', 'MSDD20788-2VGA', 'KJ4', 'vg vg u r'),
  item('K', 'MSDD20710', 'KJ', 'd d g'),
  item('K', '40-68000-1280000', 'KU3', 'u u dp'),
  item('K', 'K40-68000-3250000', 'KJ1', 'g'),
  item('K', 'K4590002', 'KJD', 'yellowde r r'),
  item('K', 'MSDD20630', 'KJD', 'r u u'),
  item('K', 'MSDD20599', 'KJ', 'b r g'),
  item('K', 'MSDD20393-VGA', 'KJ', 'u vg g'),
  item('K', 'K-00400-0950050', 'KJU', 'u u u u'),
  item('K', 'MSDD20541', 'W2', 'sw iec'),
  item('K', 'MSDD20970', 'KJ', 'r u iec'),
  item('K', 'K02200-02021303', 'KJ4', 'r r u u3'),
  item('K', 'K-01010-5030000', 'KJ2', 'd r'),
  item('K', 'MSDD20880', 'KJ4', 'r r d u'),
  item('K', '40-68000-0940000', 'KJ4', 'r r - u'),
  item('K', 'K40-68000-3040000', 'KJ1', 'a'),
  item('K', 'MSDD20631', 'KJ2', 'u r'),
  item('K', 'MSDD20625', 'KJ', 'u b g'),
  item('K', 'MSDD20595', 'KJ4', 'd d r r'),
  item('K', 'MSDD20532', 'KJ', 'r - g'),
  item('K', 'MSDD20540', 'KJ', 'r u g'),
  item('K', 'MSDD20555', 'KJ', 'r r g'),
  item('K', 'MSDD20680', 'KJ1', 'f'),
  item('K', 'MSDD20400', 'KJ', 'u u g', '', '', 'USB'),
  item('K', 'MSDD20400-2USB2.0-1M', 'KJ', 'u u g', '', '', 'USB 1 m'),
  item('MJ', 'MJ0111', 'MJ3', 'd u r'),
  item('MJ', 'MJ1000', 'M1', 'a'),
];
// In these listings only the name or interface list was documented. No inferred bay order.
export const unplaced:Record<string,string[]>={
  'A31120':['接口待核','Check ports'],'A828-RJ45':['双网口、USB、串口','Dual RJ45, USB, serial'],
  'A833-HDMI':['电源、网口、双 USB、HDMI','Power, RJ45, dual USB, HDMI'],
  'KJ118-3040001':['万用插座、网口','Universal + RJ45'],'KJ118-3040004':['万用插座、双网口','Universal + dual RJ45'],
  'KJ118-4500001':['德标、网口','DE + RJ45'],'KJ118-4580001':['国标、网口','CN + RJ45'],
  'KJ118-4580004':['国标、双网口','CN + dual RJ45'],'KJ118-4580113':['国标、CAT5E、USB 3.0','CN, CAT5E, USB 3.0'],
  'W05010-0101010101':['5 个 CAT5E，其他待核','5 × CAT5E, check rest'],
  'W13010-010101':['3 个 CAT5E，其他待核','3 × CAT5E, check rest'],
  'W14000-01010101':['4 个 CAT5E，其他待核','4 × CAT5E, check rest'],
};
for (const code of Object.keys(unplaced)) models.push(item(code.startsWith('KJ')?'KJ':code[0] as Series,code,'unknown','','','','',true));

// Historic codes are searchable by label only. Their order, availability and installation are unverified.
const historyRows:[Series,string,string,string][]=[
  ['A', 'A90-829', '下置横向插座，接口待核', 'Lower horizontal socket, check ports'],
  ['A', 'A90-826', '下置横向插座，接口待核', 'Lower horizontal socket, check ports'],
  ['A', 'A90-810', '下置横向插座，接口待核', 'Lower horizontal socket, check ports'],
  ['A', 'A11100', '位置待核', 'Check layout'],
  ['A', 'A10210', '位置待核', 'Check layout'],
  ['A', 'A829E', '位置待核', 'Check layout'],
  ['A', 'A31340', '位置待核', 'Check layout'],
  ['A', 'A11360', '位置待核', 'Check layout'],
  ['A', 'A62000', '位置待核', 'Check layout'],
  ['A', 'A870-HDMI3M-FM', 'HDMI 母公 3 m，其他待核', 'HDMI F/M 3 m, check other ports'],
  ['A', 'A810-USB3.0', 'USB 3.0，其他待核', 'USB 3.0, check other ports'],
  ['A', 'A869-BB3M-FM', 'USB-B 母公 3 m，其他待核', 'USB-B F/M 3 m, check other ports'],
  ['A', 'A869-BB5M-FM', 'USB-B 母公 5 m，其他待核', 'USB-B F/M 5 m, check other ports'],
  ['P', 'P-10060', '位置待核', 'Check layout'],
  ['P', 'P-11150', '位置待核', 'Check layout'],
  ['P', 'P-11200', '位置待核', 'Check layout'],
  ['P', 'P-11110-1', '位置待核', 'Check layout'],
  ['P', 'P-11000-809-WK', '位置待核', 'Check layout'],
  ['P', 'P-10120', '位置待核', 'Check layout'],
  ['P', 'P-11030', '位置待核', 'Check layout'],
  ['P', 'P-11001', '位置待核', 'Check layout'],
  ['P', 'P-11201', '位置待核', 'Check layout'],
  ['P', 'P-32200', '位置待核', 'Check layout'],
  ['P', 'P-12200', '位置待核', 'Check layout'],
  ['P', 'P-12000', '位置待核', 'Check layout'],
  ['P', 'P-12100', '位置待核', 'Check layout'],
  ['P', 'P-01000', '位置待核', 'Check layout'],
  ['P', 'P-31200', '位置待核', 'Check layout'],
  ['P', 'P309-BB3m-FM', 'USB-B 母公 3 m，其他待核', 'USB-B F/M 3 m, check other ports'],
  ['P', 'P319-BB1m-FM', 'USB-B 母公 1 m，其他待核', 'USB-B F/M 1 m, check other ports'],
  ['P', 'P11110-USB2.0AF/AM1m', 'USB 2.0 A 母公 1 m，其他待核', 'USB 2.0 A F/M 1 m, check other ports'],
  ['P', 'MSDD10688-USB3.0AF/AM1m-USB2.0BF/BM1m', 'USB 3.0 A、USB 2.0 B，母公线各 1 m', 'USB 3.0 A and USB 2.0 B, 1 m F/M each'],
  ['P', 'MSDD10689-USB3.0AF/AM1m-USB2.0BF/BM1m', 'USB 3.0 A、USB 2.0 B，母公线各 1 m', 'USB 3.0 A and USB 2.0 B, 1 m F/M each'],
  ['W', 'MSDD30621', '网口、USB、插座、B 型 4.5 m', 'RJ45, USB, socket, Type B 4.5 m'],
  ['W', 'MSDD30753', '4 个 USB', '4 × USB'],
  ['W', 'MSDD30850-WP3', '三针航空插头、网口', '3-pin circular plug, RJ45'],
  ['W', 'MSDD30885', '双 HDMI、USB、网口', 'Dual HDMI, USB, RJ45'],
  ['W', 'MSDD30886', '双 HDMI、USB、网口', 'Dual HDMI, USB, RJ45'],
  ['W', 'MSDD30606-2USB3.0-1.0FM', '双 USB 3.0 母公线，其他待核', 'Dual USB 3.0 F/M cables, check other ports'],
  ['W', 'MSDD30981', '品字开关、网口、USB、HDMI', 'Switched IEC inlet, RJ45, USB, HDMI'],
  ['W', 'MSDD30983', '双 B 型、电源', 'Dual Type B, power'],
  ['W', 'MSDD30993', 'USB、VGA、网口、DVI-D', 'USB, VGA, RJ45, DVI-D'],
  ['W', 'MSDD30995', '双网口、USB、HDMI', 'Dual RJ45, USB, HDMI'],
  ['W', 'W06000-DB9', 'DB9，数量及位置待核', 'DB9, check quantity and layout'],
  ['W', 'W11200', '位置待核', 'Check layout'],
  ['W', 'MSDD30586', '位置待核', 'Check layout'],
  ['W', 'MSDD30991', '位置待核', 'Check layout'],
  ['W', 'MSDD30719', '位置待核', 'Check layout'],
  ['W', 'MSDD30980', '位置待核', 'Check layout'],
  ['KJ', 'KJ118-12000', '位置待核', 'Check layout'],
  ['KJ', 'KJ118-11000', '位置待核', 'Check layout'],
  ['AJ', 'AJ32000', '位置待核', 'Check layout'],
  ['DK', 'MSDD51002', '电源、网口', 'Power, RJ45'],
  ['DK', 'MSDD51003', '电源、双网口、USB', 'Power, dual RJ45, USB'],
  ['DK', 'HD51003', '双网口、USB、万用插座', 'Dual RJ45, USB, universal socket'],
  ['DK', 'DK1203251', '双网口、国标插座', 'Dual RJ45, CN socket'],
  ['K', 'K4580113', '国标插座、网口、USB', 'CN socket, RJ45, USB'],
  ['K', 'K-00200', '双 USB 母母，不带线', 'Dual USB F/F, no cable'],
  ['K', 'K-00100', '单 USB 母母，不带线', 'Single USB F/F, no cable'],
  ['K', 'K-00400', '4 路 USB 母母，不带线', '4 × USB F/F, no cable'],
  ['K', 'K-00200-5220050', '双 USB 母公线', 'Dual USB F/M cables'],
  ['K', 'K-00100-5230050', '单 USB 母公线', 'Single USB F/M cable'],
  ['K', 'K-00200-0930050', '双 USB 母母线', 'Dual USB F/F cables'],
  ['K', 'K-10000-5100000', '万用插座', 'Universal socket'],
  ['K', 'K40-68000-0040000', '美标插座', 'US socket'],
  ['K', 'K40-68000-3210000', '印度、南非三圆孔插座', 'Indian / South African three-round-pin socket'],
  ['K', 'K30000', '国标五孔插座', 'CN 5-hole socket'],
  ['K', 'K-02200-0980000', '位置待核', 'Check layout'],
  ['K', 'K-00110-5210020', '位置待核', 'Check layout'],
  ['K', 'K-00400-0960050', '位置待核', 'Check layout'],
  ['K', 'K-01110-1460050', '位置待核', 'Check layout'],
  ['K', 'K40-68000-0140000', '位置待核', 'Check layout'],
  ['K', 'K4580305', '位置待核', 'Check layout'],
  ['K', 'K4590001', '位置待核', 'Check layout'],
  ['K', 'K-01030807', '位置待核', 'Check layout'],
  ['K', 'MSDD20670', '网口、3 个 DB9 母焊', 'RJ45, 3 × DB9 female solder'],
  ['K', 'MSDD20665', '带框国标三孔插座', 'Framed CN 3-pin socket'],
  ['K', 'MSDD20394', '电源、网口、DB9', 'Power, RJ45, DB9'],
  ['K', 'MSDD20667', '国标五孔插座', 'CN 5-hole socket'],
  ['K', 'MSDD20780', 'B 型、电源', 'Type B, power'],
  ['K', 'MSDD20781', '双 DB25', 'Dual DB25'],
  ['K', 'MSDD20788-1VGA1DB9', 'VGA、DB9，其他待核', 'VGA, DB9, check other ports'],
  ['K', 'MSDD20788-2DB9', '双 DB9，其他待核', 'Dual DB9, check other ports'],
  ['K', 'MSDD20930', '电源、B 型、DB9', 'Power, Type B, DB9'],
  ['K', 'MSDD20673', '双网口、USB、DB9', 'Dual RJ45, USB, DB9'],
  ['K', 'MSDD20666', '美标三孔插座', 'US 3-pin socket'],
  ['K', 'MSDD20393-DB9', 'DB9，其他待核', 'DB9, check other ports'],
  ['K', 'MSDD20616', 'DVI、双 USB', 'DVI, dual USB'],
  ['K', 'MSDD20531', '小国标三孔插座', 'Small CN 3-pin socket'],
  ['K', 'MSDD20689', '国标插座', 'CN socket'],
  ['K', 'MSDD20534', '两孔插座', '2-pin socket'],
];
for(const [f,code,cn,en] of historyRows){
  unplaced[code]=[cn,en];
  models.push({...item(f,code,'unknown','','','','',true),history:true});
}
export const catalogueModels = models.filter(m=>!m.history&&!m.template&&!m.accessory);
export const familyCount=(f:Series)=>catalogueModels.filter(m=>m.family===f).length;
// A requested port is not a claim of mechanical compatibility. Keep socket,
// switch and signal positions separate, even on inserts with the same outline.
const insertFamilies = new Set<Series>(['K','W','KJ','MJ']);
const sockets = new Set(['a','p','g','f','us','de','uk','fr','ch','iec']);
function portGroup(part:string) {
  const type=base(part);
  if(sockets.has(type)||type.startsWith('pin'))return 'power';
  if(['lamp','reset','sw'].includes(type))return 'switch';
  return 'signal';
}
const insertPatterns = catalogueModels.filter(m=>insertFamilies.has(m.family)&&!m.review&&m.slots.length);
function insertChoices(m:Model,i:number) {
  const part=m.slots[i]!;
  if(m.review||part==='?')return [];
  const group=portGroup(part);
  const options=new Set(['-',part]);
  for(const other of insertPatterns){
    if(other.family!==m.family||other.shape!==m.shape)continue;
    const key=other.slots[i]!;
    if(key!=='?'&&portGroup(key)===group)options.add(key);
  }
  // Common signal requests on a small bay; longer connectors use their
  // own positions. Preserve the MJ top serial bay and the single socket.
  if(['r','u','u3','b','-'].includes(part)){
    for(const key of ['r','c5','c6','u','u3'])options.add(key);
  }
  if(['d','v','l'].includes(base(part))){
    const key=base(part);
    options.add(key);
    terms.forEach((_,j)=>options.add(key+(j+1)));
  }
  if(m.family==='MJ'&&m.shape==='M1'){
    for(const key of ['g','f','us','de','uk'])options.add(key);
  }
  return [...options];
}
const fibrePanel=(m:Model)=>m.family==='P'&&['lc','sc','st'].includes(m.slots[1]??'');
export function choices(model:Model,i:number) {
  const {family:f,shape}=model;
  if(!model.slots[i]||model.history||model.accessory)return [];
  const serial=(keys:string[]) => keys.flatMap(k=>[k,...terms.slice(0,f==='AJ'?5:6).map((_,j)=>k+(j+1))]);
  if(shape==='W6'||shape==='W4') {
    if(shape==='W4' && i===4) return ['cnp','usp'];
    return ['-',...signals,...serial(['d','v','l'])];
  }
  if(insertFamilies.has(f))return insertChoices(model,i);
  if(['M','DK'].includes(f)||shape==='A90'||fibrePanel(model)) return [];
  if(i===3) return ['-',...serial(['d','l'])];
  if(f==='AR'||(f==='AP'&&i!==0))return ['-',...signals];
  if(i===0) return ['-','a','g','f','de','uk','us'];
  if(i===1) return ['-',...(f==='AJ'?[]:['c5']),'c6'];
  return ['-','ua','uf','uu'];
}
export function codeLabel(model:Model,en=false) {
  if(!model.template) return model.code;
  if(model.shape==='W4')return en?'W · 4 signals + AC':'W · 四信号＋电源';
  if(model.shape==='W6')return en?'W · 6 signals':'W · 六信号';
  return en?'AR · 3 signals':'AR · 三信号';
}
export const idOf=(m:Model)=>m.pid||m.code;
export const posName=(s:Position,en:boolean)=>en?s.en:s.cn;
export const byFamily=(family:Series)=>models.filter(m=>m.family===family);
// A layout starts with a real example in the selected family or a W template.
// Never transfer a part number between frames even if their front views match.
const layoutExamples:Partial<Record<Series,string[]>>={
  K:['K-02200-0970000','K4500004','MSDD20555','K-02000-1200000','K-01110','MSDD20200','K40-68000-3040000','40-68000-1280000','K-00400-0950050'],
  KJ:['KJ118-540','KJ118-4500004','KJ118-097','KJ118-01100','KJ118-01110','KJ118-10000','KJ118-095'],
  W:['MSDD30606','@W6','@W4','MSDD30616','MSDD30850-102'],
  MJ:['MJ0111','MJ1000'],
  M:['M0111','M1000','MUC00'],
};
export const layoutNames:Record<string,[string,string]>={
  KJ4:['四格组合','2 × 2 grid'], KJD:['插座在上','AC on top'], KJ:['插座在下','AC below'],
  KJ2:['左右双位','Side by side'], KJ3:['左长右双','Tall left'], KJ1:['单插座','One socket'],
  KJU:['竖排四位','4 stacked'], KU3:['竖排三位','3 stacked'],
  W:['四格组合','2 × 2 grid'], W6:['六个信号位','6 signals'], W4:['四口＋电源','4 + AC'],
  W3:['上二下一','2 over 1'], W2:['上下双位','2 stacked'],
  MJ3:['上一下二','1 over 2'], M3:['上一下二','1 over 2'], M1:['单插座','One socket'], M2:['左右双位','Side by side'],
};
export function layoutPresets(family:Series):Model[]{
  return (layoutExamples[family]??[]).flatMap(code=>models.filter(m=>m.family===family&&m.code===code&&!m.history&&!m.review&&!m.accessory));
}
export function listedSlots(m:Model,en=false) {
  if(m.shape==='unknown')return unplaced[m.code]![en?1:0]!;
  if(m.code==='P-00000'&&m.slots.every(k=>k==='-'))return en?'Blank panel':'带孔堵空面板';
  if(m.accessory) return m.family==='KJ'?(en?'Frame only':'单独外框'):(en?'Back box only':'单独安装盒');
  if(!m.slots.length)return en?'Verify layout':'布局待核';
  const counts=new Map<string,number>();
  for(const k of m.slots.filter(k=>k!=='-')){
    const key=label(k,en); counts.set(key,(counts.get(key)||0)+1);
  }
  return [...counts].map(([text,count])=>(count>1?count+'× ':'')+text).join(' · ');
}
export const samplePage=(m:Model)=>m.family==='W'&&['W4','W6'].includes(m.shape)?'14':m.code==='KJ118-540'?'08':seriesInfo[m.family][3];
export function inventory(slots:string[]) {
  const out:Record<string,number>={};
  for(const slot of slots) {
    if(['-','?','m90','m91'].includes(slot))continue;
    const type=base(slot);
    const k=['a','p','g','f','us','de','uk','fr','ch','iec'].includes(type)||type.startsWith('pin')?'power':
      ['u3','dual','b'].includes(type)?'u':type;
    out[k]=(out[k]||0)+(type==='dual'?2:1);
  }
  return out;
}
export function sameSlots(a:string[],b:string[]) {
  return a.length===b.length && a.every((k,i)=>k===b[i]);
}
// Sort related models by interface mix, never infer a replacement SKU.
export function similarPanelPorts(source:Model,slots:string[],candidate:Model){
  if(!seriesPair(source.family)?.targets.includes(candidate.family))return false;
  if([source,candidate].some(m=>m.review||m.accessory||m.history||m.template))return false;
  if(slots.includes('?')||candidate.slots.includes('?'))return false;
  const ports=(values:string[])=>values.filter(v=>v!=='-').map(base).sort();
  const required=ports(slots);
  return required.length>0&&sameSlots(required,ports(candidate.slots));
}
export function slotAlternatives(m:Model,i:number,slots:string[]) {
  const pos=shapes[m.shape]?.[i];
  if(!pos)return [];
  if(fibrePanel(m))return i===1?catalogueModels.filter(other=>fibrePanel(other)&&other.code!==m.code&&!other.review):[];
  const compareInserts=['KJ','K','M','MJ','DK'].includes(m.family);
  const standardW=m.family==='W'&&['W','W2','W3'].includes(m.shape);
  const related=byFamily(m.family).filter(other=>{
    if(other.review||other.template||other.accessory||idOf(m)===idOf(other))return false;
    const otherPos=shapes[other.shape]!.findIndex(p=>p.cn===pos.cn);
    if(otherPos<0||other.slots[otherPos]===slots[i]) return false;
    return compareInserts || (standardW?['W','W2','W3'].includes(other.shape):m.shape===other.shape);
  });
  const distance=(r:Model)=>Number(r.shape!==m.shape)*6+r.slots.filter((k,j)=>slots[j]!==k).length;
  return related.sort((a,b)=>distance(a)-distance(b));
}
export function findReference(slots:string[],m:Model) {
  if(sameSlots(slots,m.slots))return m;
  // Same front layout can mean different finishes or cable variants. Only an
  // explicit selection retains one of those models and its commercial data.
  if(fibrePanel(m)||!slots.length)return;
  const matches=catalogueModels.filter(candidate=>candidate.family===m.family&&candidate.shape===m.shape&&sameSlots(slots,candidate.slots));
  const only=matches.length===1?matches[0]:undefined;
  return only&&!only.review&&!fibrePanel(only)?only:undefined;
}
export function validSlots(m:Model,values:unknown):values is string[] {
  return Array.isArray(values)&&values.length===m.slots.length&&values.every((v,i)=>typeof v==='string'&&(v===m.slots[i]||choices(m,i).includes(v)));
}
export function positionNote(m:Model,i:number,en:boolean){
  const f=m.family;
  const t=(cn:string,english:string)=>en?english:cn;
  if(m.accessory)return t('此项为配件，不含接口。','Accessory only. No connectors included.');
  if(fibrePanel(m))return t('下中为光纤接口。点下中可切换 LC、SC、ST 三款整板。','Select the lower middle fibre port to switch between LC, SC and ST panels.');
  if(m.shape==='PW'&&i===0)return t('左上插座横向安装，订货前请核对整板型号。','Horizontal socket at top left. Check the panel code before ordering.');
  if(m.shape==='A90')return t('此款电源横向安装，修改布局需要另核整板。','Horizontal power socket. Verify any change to the assembly.');
  if(insertFamilies.has(f)&&m.review)return t('此款布局待核，请另选有明确位置的型号进行定制。','Layout unverified. Choose a model with confirmed positions to customize.');
  if(f==='MJ')return t('当前选择用于定制询价。金属检修款需另核方向和开孔尺寸。','For a custom quote. Verify orientation and cutout for the metal mini panel.');
  if(f==='M')return t('迷你款按整板选择。中央插座版、信号版和充电版分别选型。','Choose a complete mini assembly. Signal, socket and charging inserts are distinct.');
  if(f==='DK')return t('双框需分别注明左右两侧的接口和方向。此处按整套实物展示。','Confirm the contents of each bay. Shown as a complete assembly.');
  if(f==='K'||f==='KJ')return t('只改当前位，其余位置保留。定制内芯的开孔和接线需核图。','Edit one position at a time. Verify the insert cutout and wiring before ordering.');
  if(f==='W'){
    if(m.shape==='W4'||m.shape==='W6')return t('六位版带电源时，下中和右下合并为一个电源位。D-Sub 的安装方向和占位需核图。','Power takes both lower middle and right slots. Check D-Sub fit and clearance.');
    return t('只改当前位。要改变位置数，请在面板上方切换布局。','Edit this position or select a different layout above the panel.');
  }
  if(i===3)return t('长位共用，DB9 与 DB25 二选一。特殊款需要整板切换。','DB9 and DB25 share this bay. Special models use a different plate.');
  if(f==='AR'||(f==='AP'&&i>0))return t('按样本编号选信号模块。相邻接头与背部出线空间需另核。','Select a numbered module. Check plug clearance and rear cable routing.');
  if(i===0)return t('同一位置选一种插座制式。请在补充要求中注明电压。','Select one socket style. Add voltage in the notes.');
  if(i===1)return t('常规款为网口位。特殊接口需选择对应面板，不能直接互换。','Ethernet position. Other ports require a matching plate.');
  return t('标准 USB 位可选直通或带线。多信号组合可选 AP、AR。','Choose a coupler or cable. For more signal options see AP and AR.');
}
