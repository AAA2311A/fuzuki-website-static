// Catalogue snapshots use stable public product IDs. Keep variants separate even where the catalogue repeats a SKU.
export const series = ['A','P','W','KJ','AJ','AP','AR'] as const;
export type Series = typeof series[number];
export const seriesInfo = {
  A: ['电源下置','Lower power','55 × 90.5','04'],
  P: ['电源上置','Upper power','55 × 90.5','07'],
  W: ['宽型分体','Wide modular','','13'],
  KJ: ['金属嵌入','Metal insert','52 × 91','09'],
  AJ: ['金属夹紧','Metal clamp','56 × 91','03'],
  AP: ['双信号＋电源','2 signals + AC','55 × 90.5','05'],
  AR: ['三信号','3 signals','55 × 90.5','06'],
} as const;
export const parts:Record<string,string[]> = {
  '-':['留空','Empty'], '?':['待核图','To verify'], r:['RJ45 网口','RJ45'], u:['USB-A','USB-A'], u3:['USB 3.0','USB 3.0'], b:['USB-B 方口','USB-B'],
  ua:['USB-A 母转母','USB-A F/F'], uf:['USB-A 母公 1 m','USB-A F/M 1 m'], uu:['USB-A 母母 1 m','USB-A F/F 1 m'],
  tc:['Type-C','Type-C'], h:['HDMI','HDMI'], d:['DB9 串口','DB9'], l:['DB25 并口','DB25'], v:['DB15','DB15'], vg:['VGA','VGA'],
  g:['国标三孔','CN 3-pin'], f:['国标五孔','CN 5-pin'], a:['万用插座','Universal'], de:['德标','DE'], uk:['英标','UK'], us:['美标','US'],
  p:['电源插座','Power'], iec:['品字插座','IEC'], sw:['船形开关','Rocker switch'], lamp:['带灯开关','Lit switch'], reset:['复位按钮','Reset'],
  audio:['3.5 mm 音频','3.5 mm audio'], tel:['电话口 6 芯','6-pin phone'], tv:['有线电视','TV'], dp:['DP','DP'], dvi:['DVI','DVI'],
  dual:['双 USB-A','2 × USB-A'], c5:['CAT5E 屏蔽','CAT5E shielded'], c6:['CAT6A 屏蔽','CAT6A shielded'],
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
  return ({cnp:'g',usp:'us',g45:'g',de45:'de',us45:'us'} as Record<string,string>)[id]||id;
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
  A:a,P:p,AP:a,AR:a,AJ:a,W:w, PW:p, W3:[w[0]!,w[1]!,center], W2:[s('上中','Top middle',280,115,0,111),center],
  W6:[...top,lowerLeft,s('下中','Lower middle',280,234,1,186,.88),s('右下','Lower right',340,234,1,271,.88)],
  W4:[...top,lowerLeft,s('右下双位','Power bay',310,233,1,235,.94)],
  KJ:[kj[0]!,kj[1]!,s('下中','Lower middle',280,222,1,237,.88)],
  KJ2:[s('左中','Left',250,175,0,160),s('右中','Right',310,175,1,160)],
  KJ3:[s('左侧长位','Left long slot',250,175,0,175),kj[1]!,kj[3]!],
  KJ4:kj,KJD:[s('上中','Top middle',280,125,0,96,1.02),kj[2]!,kj[3]!],KJU:[0,1,2,3].map(i=>s('第 '+(i+1)+' 行','Row '+(i+1),280,102+i*48,(i%2) as 0|1,92+i*54,.85)),
  KJ1:[s('中央','Middle',280,177,1,163,1.16)],frame:[],unknown:[],
};
export interface Model {
  family:Series; code:string; shape:string; slots:string[]; pid:string; sku:string; variant:string; review:boolean; accessory:boolean; template:boolean;
}
function item(family:Series,code:string,shape:string,slots:string,pid='',sku='',variant='',review=false):Model{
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
];
// In these listings only the name or interface list was documented. No inferred bay order.
export const unplaced:Record<string,string[]>={
  'A31120':['接口待核','Check ports'],'A828-RJ45':['双网口、USB、串口','Dual RJ45, USB, serial'],
  'A833-HDMI':['电源、网口、双 USB、HDMI','Power, RJ45, dual USB, HDMI'],
  'P808-LC':['LC 光纤','LC fibre'],'P808-SC':['SC 光纤','SC fibre'],'P808-ST':['ST 光纤','ST fibre'],
  'KJ118-3040001':['万用插座、网口','Universal + RJ45'],'KJ118-3040004':['万用插座、双网口','Universal + dual RJ45'],
  'KJ118-4500001':['德标、网口','DE + RJ45'],'KJ118-4580001':['国标、网口','CN + RJ45'],
  'KJ118-4580004':['国标、双网口','CN + dual RJ45'],'KJ118-4580113':['国标、CAT5E、USB 3.0','CN, CAT5E, USB 3.0'],
  'W05010-0101010101':['5 个 CAT5E，其他待核','5 × CAT5E, check rest'],
  'W13010-010101':['3 个 CAT5E，其他待核','3 × CAT5E, check rest'],
  'W14000-01010101':['4 个 CAT5E，其他待核','4 × CAT5E, check rest'],
};
for (const code of Object.keys(unplaced)) models.push(item(code.startsWith('KJ')?'KJ':code[0] as Series,code,'unknown','','','','',true));

// These are request positions, not interchangeable parts. A standard-plate choice never
// authorizes a different cutout. Special combinations are selected as whole examples.
export function choices(model:Model,i:number) {
  const {family:f,shape}=model;
  const serial=(keys:string[]) => keys.flatMap(k=>[k,...terms.slice(0,f==='AJ'?5:6).map((_,j)=>k+(j+1))]);
  if(shape==='W6'||shape==='W4') {
    if(shape==='W4' && i===4) return ['cnp','usp'];
    return ['-',...signals,...serial(['d','v','l'])];
  }
  if(f==='KJ'||f==='W'||model.accessory) return [];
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
export function listedSlots(m:Model,en=false) {
  if(m.shape==='unknown')return unplaced[m.code]![en?1:0]!;
  if(m.code==='P-00000')return en?'Blank panel':'带孔堵空面板';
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
    const k=['a','p','g','f','us','de','uk','iec'].includes(type)||type.startsWith('pin')?'power':
      ['u3','dual','b'].includes(type)?'u':type;
    out[k]=(out[k]||0)+(type==='dual'?2:1);
  }
  return out;
}
export function sameSlots(a:string[],b:string[]) {
  return a.length===b.length && a.every((k,i)=>k===b[i]);
}
export function slotAlternatives(m:Model,i:number,slots:string[]) {
  const pos=shapes[m.shape]?.[i];
  if(!pos)return [];
  const locked=m.family==='KJ'||m.shape==='W'||m.shape==='W2'||m.shape==='W3';
  const related=byFamily(m.family).filter(other=>{
    if(other.review||other.template||other.accessory||idOf(m)===idOf(other))return false;
    const otherPos=shapes[other.shape]!.findIndex(p=>p.cn===pos.cn);
    if(otherPos<0||other.slots[otherPos]===slots[i]) return false;
    return locked ? (m.family==='KJ'||['W','W2','W3'].includes(other.shape)) : m.shape===other.shape;
  });
  const distance=(r:Model)=>Number(r.shape!==m.shape)*6+r.slots.filter((k,j)=>slots[j]!==k).length;
  return related.sort((a,b)=>distance(a)-distance(b));
}
export function findReference(slots:string[],m:Model) {
  if(sameSlots(slots,m.slots))return m;
  return byFamily(m.family).find(candidate=>candidate.shape===m.shape&&!candidate.review&&!candidate.template&&sameSlots(slots,candidate.slots));
}
export function validSlots(m:Model,values:unknown):values is string[] {
  return Array.isArray(values)&&values.length===m.slots.length&&values.every((v,i)=>typeof v==='string'&&(v===m.slots[i]||choices(m,i).includes(v)));
}
export function positionNote(m:Model,i:number,en:boolean){
  const f=m.family;
  const t=(cn:string,english:string)=>en?english:cn;
  if(m.accessory)return t('此项为配件，不含接口。','Accessory only. No connectors included.');
  if(f==='KJ')return t('按整块内芯选型。下方列出该位置有不同接口的内芯，换款后同步更新整板。','Select a complete insert. Changing the insert replaces the whole layout.');
  if(f==='W'){
    if(m.shape==='W4'||m.shape==='W6')return t('六位版带电源时，下中和右下合并为一个电源位。D-Sub 的安装方向和占位需核图。','Power takes both lower middle and right slots. Check D-Sub fit and clearance.');
    return t('按实物整板切换。需要自由组合时，选择上方的六位版或四信号＋电源。','These are complete assemblies. For individual modules choose the 6-slot or 4 + power layout.');
  }
  if(i===3)return t('长位共用，DB9 与 DB25 二选一。特殊款需要整板切换。','DB9 and DB25 share this bay. Special models use a different plate.');
  if(f==='AR'||(f==='AP'&&i>0))return t('按样本编号选信号模块。相邻接头与背部出线空间需另核。','Select a numbered module. Check plug clearance and rear cable routing.');
  if(i===0)return t('同一位置选一种插座制式。请在补充要求中注明电压。','Select one socket style. Add voltage in the notes.');
  if(i===1)return t('常规款为网口位。特殊接口需选择对应面板，不能直接互换。','Ethernet position. Other ports require a matching plate.');
  return t('标准 USB 位可选直通或带线。多信号组合可选 AP、AR。','Choose a coupler or cable. For more signal options see AP and AR.');
}
