import { answers } from '../features/portals/technical-answers';
import type { Query } from './selection-query';

export const topics = {
  'button-hole': '旧孔改装', 'round-retrofit': '孔径比较', 'panel-7mm': '板厚边界',
  'panel-limit': '夹持范围', 'flat-check': '止转孔与版次', 'rear-clearance': '柜内净距',
  'two-plugs': '网口接法', rectangle: '矩形开孔', plc: '柜外调试', 'usb-length': '线长比较',
  'mated-protection': '插线防护', 'two-cables': '多线密封', housing: '外壳与防护',
  'usb-version': 'USB 版本', 'metal-plastic': '外壳比较', fault: '连接排障', usb: '柜门 USB',
  dimension: '安装尺寸', tail: '尾线公母', panel: '组合面板', 'm0111-hole': 'M0111 安装',
  'door-port': '门板选型', 'panel-6mm': '厚门板选型',
};
type Topic = keyof typeof topics;
export function adviceKey(rule?: string) {
  const key = rule?.startsWith('guide:') ? rule.slice(6) : '';
  return Object.hasOwn(topics, key) ? key as Topic : undefined;
}

const directQuestion = '同一根线绕过转接座直连设备，能正常识别吗？';
const serialQuestion = 'DB9 需要公头还是母头？';
const faultQuestion = '插头碰边、插不到底，还是已插到底但设备不识别？';
const plcQuestion = 'PLC 调试用的是 RJ45、USB 还是 DB9 串口？';
const usbQuestion = '柜门 USB 用来临时调试、长期接线，还是导出数据？';
export const choices: Record<string,string[]> = {
  [directQuestion]: ['直连正常','直连也不识别'],
  [serialQuestion]: ['公头','母头'],
  [faultQuestion]: ['插头碰边','插不到底','已插到底但不识别'],
  [plcQuestion]: ['RJ45','USB','DB9 串口'],
  [usbQuestion]: ['临时调试','长期接线','导出数据'],
};

export async function selectionAdvice(raw: string, q: Query, previous: string, en: boolean, previousUser = '') {
  const text = raw.normalize('NFKC').trim().toLowerCase();
  const answer = (id:Topic, ask:string, summary?:string) => ({
    id, ask, summary: summary ?? answers.find(a=>a.id===id)![en?'en':'zh'][1],
    panelPorts: '', gender: '',
  });
  const has = (code:string) => q.tokens.includes(code);
  const cat6 = has('msdd228-cat6');
  if (cat6 && Number(q.panel)>7)
    return answer('panel-7mm',en?'Can the panel be thinner?':'门板厚度可调整吗？',
      en?'The specified thickness exceeds 7 mm. Do not select MSDD228-CAT6 for this panel.':'所填板厚已超过 7 mm，即使按较宽松的上限也不满足。请勿按 MSDD228-CAT6 直接下单。');
  if (cat6 && (Number(q.panel)===7 || /(?:刚好|正好|exactly)\s*7\s*(?:mm|毫米)/.test(text) && !q.cutout))
    return answer('panel-7mm', en?'What is the maximum finished thickness including coating?':'含涂层和公差后，门板最大厚度是多少？');
  if (cat6 && /平边|止转|对边|频率|互换|通用|开孔|flats|frequency|cutout/.test(text))
    return answer('flat-check', en?'Is the hole round or flat-sided?':'现有孔是纯圆孔，还是带两条止转平边？',
      en?'MSDD228-CAT6 drawings disagree on flat spacing and frequency. Verify the supplied revision before machining.':
      'MSDD228-CAT6 的两份图纸在止转平边间距和频率上有差异。圆孔与止转孔要分开核对，不能直接套用 CAT5E 的尺寸。加工前请按供货版次确认签核图。');
  if (has('msdd227-usb3.0aa') && (q.asksPanel || /夹|多厚/.test(text)))
    return answer('panel-limit',en?'Which drawing revision are you using?':'能提供本次供货的标签或图纸版次吗？');
  if(en) return;

  if (previous===directQuestion && /^(?:直连)?(?:正常|可以|能|不行|不能|也?不识别)$/.test(text)) {
    if (/不/.test(text)) return answer('fault','更换一根已知正常的线后，设备能识别吗？','直连也不识别，先检查线缆、设备接口和通信设置，再判断转接座。');
    return answer('fault','转接座两侧分别用的是什么接口和线长？','直连正常，请检查转接座两端是否插到底，再逐根更换连接线测试，核对总线长和接口版本。');
  }
  if (/不好插|插不进|碰边|插不到底|不识别|无法识别|连不上|不通网|无法联网|没反应/.test(text)) {
    if (/不识别|无法识别|连不上|不通网|无法联网|没反应/.test(text))
      return answer('fault',directQuestion,
        '先区分线缆、转接座和设备端的问题。网口看链路灯，USB 看设备是否被系统识别，暂时不用换型号。');
    if (/碰边|插不到底|插不进/.test(text))
      return answer('fault','是外框挡住插头，还是插头已经进入接口却无法到位？',
        '请勿强插。先核对接口形状、插头方向、护套宽度和周边干涉，最好提供侧面照片。');
    return answer('fault',faultQuestion,'先分清安装干涉和通信故障，再判断是否需要换件。');
  }
  if (previous===usbQuestion && choices[usbQuestion]!.includes(raw))
    return answer('usb','柜内设备接的是 USB-A 扁口还是 USB-B 方口？',
      '柜门 USB 用于'+raw+'。先核对两端接口，再确认是否需要带线和设备支持的 USB 版本。');
  if(previous===plcQuestion && /^(?:rj45|usb|db9(?: 串口)?)$/.test(text))
    return answer('plc','需要单独这个接口，还是还要其他接口？',
      '已选 '+text.toUpperCase()+'。'+(text.startsWith('db9')?'还要核对串口公母、针脚和协议。':'请确认设备协议和柜内连接线。')+' 多接口可参考 M0111，面板本身不转换协议。');

  // Only pass a fully parsed port combination to the configurator. Never echo free text in a link.
  const gender = previous===serialQuestion && /^(?:公头|母头)$/.test(text) ? text : '';
  const combo = gender ? previousUser.normalize('NFKC').trim().toLowerCase() : text;
  if (/db[\s-]*9/i.test(combo) && /网口|rj45|usb|以太网/.test(combo)) {
    const {searchPanels} = await import('../features/catalog/panel-match');
    const ports = combo.replace(/^(?:请问)?\s*(?:我想要|我需要|需要|想要|要)?\s*/,'')
      .replace(/\s*(?:怎么配|怎么选|选哪款|有吗|可以吗)?[?。!]*$/,'').replace(/[和加及]/g,' ')
      .replace(/db[\s-]*9/g,'DB9').replace(/rj45/gi,'RJ45').replace(/usb/gi,'USB');
    const match=searchPanels(ports);
    const exact=match.hits.filter(h=>!h.extra.length&&!h.model.review&&!h.model.history);
    if (!match.unknown && !match.options.length && !match.exclude.length && !match.strict &&
        Object.keys(match.demand).every(k=>['d','r','u'].includes(k)) &&
        match.demand.d && (match.demand.r || match.demand.u) &&
        /^\s*(?:[\d一二两三四五六个路\s+、,]|网口|RJ45|以太网|USB|DB9|串口)+$/.test(ports)) {
      const panelPorts = ['r','u','d'].filter(k=>match.demand[k]).map(k=>
        (match.demand[k]!>0 ? String(match.demand[k]) : '')+({r:'网口',u:'USB',d:'DB9'}[k])).join(' ');
      const codes=[...new Set(exact.map(hit=>hit.model.code))].slice(0,4);
      if (gender) return {...answer('panel','柜门上已有开孔吗？',panelPorts+'，DB9 需要'+gender+'。接口数量已记录，公母和线序还需按实物核对。'),panelPorts,gender};
      return {...answer('panel',serialQuestion, panelPorts+'。'+(codes.length?
        '接口组合吻合：'+codes.join('、')+'。还需核对开孔、串口公母和线序。':'没有完全吻合的现成组合，请在面板页核对可选方案。')),panelPorts};
    }
  }
  if (has('msdd08-cat6a') && /材质|材料|外壳|塑料|金属/.test(text))
    return answer('housing','需要确认面板、连接器外壳，还是防护盖？');
  if (has('msdd90301s-usb3.0aa') && /版本|协议|2\.0|速率/.test(text))
    return answer('usb-version','设备端要求 USB 2.0 还是 3.0？');
  if (has('m0111') && q.asksCutout && !q.cutout)
    return answer('m0111-hole','是已有孔改装，还是准备新开孔？','M0111 请分清外形和安装开孔。加工前按对应版次的安装图核对方向、公差和固定方式，不能只凭搜索摘要下料。');
  if (/^p-?11100(?![\d-])/.test(text) && /公头|母头|线尾|公母/.test(text))
    return answer('tail','柜内设备端是 USB 母座还是公头？','P11100 的 1 米线有 F/F 和 F/M 两种，柜内线尾分别为母头和公头。仅凭线长不能确定，请核对完整后缀。');
  if (/^msdd08(?:系列)?\s*(?:的)?(?:开孔|安装孔|螺孔)/.test(text) && !q.cutout)
    return answer('rectangle','需要核对哪个接口或完整型号？');
  if (q.exposure && /插[上线着入好]|插头|接上线|带线使用/.test(text) && !q.ipRating)
    return answer('mated-protection','使用的是普通插头还是配套密封插头？','仅凭盖合时的防护等级不能判断插线后是否防水。请按插座、插头和密封件组合核对插线状态的防护报告。');
  if(q.full.length || q.exclusion || q.uncertainDirection) return;
  if(/两根|2根/.test(text) && /密封|穿孔|穿一个孔/.test(text))
    return answer('two-cables','两根线含外皮的外径分别是多少毫米？');
  if(/usb/.test(text) && /3\s*(米|m)/.test(text) && /5\s*(米|m)/.test(text) && /速度|传输|区别/.test(text))
    return answer('usb-length','两端设备支持哪个 USB 版本？');
  if(/plc/.test(text) && /调试|不开|柜外/.test(text) && !q.code)
    return answer('plc',plcQuestion);
  if(q.code) return;
  if ((/22\s*(?:mm|毫米|孔)/.test(text) && /22\.5/.test(text)) || (q.cutout==='22' && /换|按钮|改装|通用/.test(text)))
    return answer(text.includes('22.5')?'round-retrofit':'button-hole','实测孔径是多少，孔边有止转平面吗？');
  if (/空间.*(?:小|不够)|线槽|顶到|净距|放不下/.test(text) && /网口|网线|rj45/.test(text))
    return answer('rear-clearance','门板内侧到最近障碍物的净距是多少毫米？');
  if (/水晶头/.test(text) && /两端|两边|两侧|压好/.test(text) && !q.cutout && !q.grade && !q.needsCable)
    return answer('two-plugs','柜门上已有的开孔尺寸和形状是什么？','两侧都插压好的水晶头，请看 RJ45 双母口，背面针刺接线款不适用。矩形孔可参考 MSDD08 标准网口款。');
  if (/^(?:想要|要|需要|我想要)?(?:一个|个)?(?:柜门|电柜|面板)\s*usb(?:口|接口|座)?[。？?]?$/.test(text))
    return answer('usb',usbQuestion,'同样是柜门 USB，接线方向和线长取决于设备用途。');
  if (/^尺寸准吗/.test(text))
    return answer('dimension','现场孔已经开好了吗？','请先分清安装开孔、产品外形和柜内净距。加工尺寸需要对应型号的安装图。');
  if (!q.cutout && !q.hits.length && q.panel==='6' && q.ports.has('ethernet') && !q.grade)
    return answer('panel-6mm','已开孔的话，开孔尺寸和形状是什么？');
}
