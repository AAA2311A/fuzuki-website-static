type PanelQuery = {
  counts: Record<string, number>;
  exclude: string[];
  strict: boolean;
  family: string;
  prefix?: string;
  unknown: string;
  options: string[];
};

const numbers: Record<string, number> = {
  零: 0, 单: 1, 一: 1, 二: 2, 两: 2, 双: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
  one: 1, single: 1, two: 2, dual: 2, double: 2, three: 3, triple: 3, four: 4, quad: 4, five: 5, six: 6,
};
const amount = /^(\d+|[零单一二两双三四五六七八九十]|one|single|two|dual|double|three|triple|four|quad|five|six)\s*(?:个|路|口|只|[x*]|-ports?-?)?\s*/i;
const negative = /^(?:不需要|不想要|不要|无需|不用|无须|不带|不含|不配|不加|不装|去掉|没有|无|without|exclude|no\b|not\b)\s*/i;
const strict = /^(?:仅需|仅要|仅带|仅含|仅有|仅|只需要|只要|只需|只带|只含|只有|只装|只配|only\b|just\b)/i;
const familyName = /^(?:series\s+)?(MSDD[23](?:x{4})?|DK|KJ|MJ|AJ|AP|AR|A|P|W|K|M)(?:\s*[- ]?(?:型(?:系列|号)?|系列|款|series\b)|(?=$|[^a-z0-9-]|[1-9](?:个|路|网口|usb|rj|db|dp|display|type|hdmi|电源|lc|sc|st|光纤)))/i;
// Match a complete connector name, including “光纤 LC” and “SC fibre”.
// A prefix of a longer word such as Schuko or STandard is not a fibre port.
const fibrePort = (name:string)=>new RegExp('^(?:(?:光纤|fib(?:re|er)\\b)\\s*)?'+name+'(?![a-z])(?:\\s*(?:光纤|fib(?:re|er)\\b))?', 'i');

// Consume each interface as a whole before looking for the NEXT count. Thus
// RJ451DB9 and 1网口1DB9 cannot turn 45 or 9 into an extra quantity.
const ports: [string, RegExp][] = [
  ['r', /^(?:rj[\s-]*45|以太网(?:接口|口)?|网络接口|网线口|网口|ethernet|lan\b)/i],
  ['lc', fibrePort('lc')], ['sc', fibrePort('sc')], ['st', fibrePort('st')],
  ['tc', /^(?:usb[\s-]*(?:type[\s-]*)?c|type[\s-]*c)/i],
  ['u', /^usb/i],
  ['d', /^(?:串口\s*)?(?:db|de|sub[\s-]*d|d[\s-]*sub)[\s-]*9(?:串口)?/i],
  ['l', /^(?:(?:串口|并口)\s*)?(?:db|sub[\s-]*d|d[\s-]*sub)[\s-]*25(?:串口|并口)?/i],
  ['v', /^(?:串口\s*)?(?:db|sub[\s-]*d|d[\s-]*sub)[\s-]*15(?:串口)?/i],
  ['power', /^(?:电源(?:插座|插口|口)?|插座|(?:ac\s*)?power(?:\s*(?:outlets?|sockets?))?|outlets?|sockets?)/i],
  ['h', /^hdmi/i], ['vg', /^vga/i], ['dp', /^(?:display[\s-]*ports?|dp)/i], ['dvi', /^dvi/i],
];
const grade = /^(?:cat[\s-]*[567][ae]?|超?[五六七567]类)/i;
const socket = /^(?:国标(?:[三五35]孔|三角插)?|[三五35]孔(?:国标)?|三角插|万用|美标|英标|德标|german(?:[- ]standard)?\b|schuko\b|法标|法式|french\b|欧标|品字|[0-9]+芯(?=电源))/i;
const detail = /^(?:[母公](?:孔|头|座)?\s*[/转对-]?\s*(?:焊接?|[母公])|[母公](?:孔|头|座|针)|焊接|金属(?:屏蔽)?|屏蔽|塑料|带(?:线|电缆)|\d+(?:\.\d+)?\s*(?:毫米|米|mm|m\b|v\b|a\b)|ip[\s-]*\d{2}|female\b|male\b|solder(?:ed)?\b|shielded\b)/i;
const filler = /^(?:[\s,+、/。.;:!?()&]+|请问|请给我|请帮我|我想要|想要|我要|我需要|需要|要求|有没有|推荐|哪些|什么|型号|哪款|帮我|找个|找|给我|含有|包括|带有|组合|前置|定制|面板|接口|以及|还有|加上|带|配|含|要|加|和|与|的|吗|口|(?:and|with|plus|please|want|need|i|the|a|an|for|show|me|models?|panels?|ports?|connectors?|interfaces?|including)\b)/i;

export function parsePanelQuery(raw: string): PanelQuery {
  const counts: Record<string, number> = {};
  const exclude = new Set<string>(), options = new Set<string>(), rest: string[] = [];
  let family = '', prefix = '', exact = false;
  let text = raw.normalize('NFKC').replace(/[‐‑–—]/g, '-').replace(/×/g, 'x').trim();
  while (text) {
    const only = text.match(strict);
    if (only) { exact = true; text = text.slice(only[0].length); continue; }
    const group = text.match(familyName);
    // The English article in "a panel with ..." is not a series request.
    if (group && !/^a\s+(?!series\b)[a-zA-Z]/.test(text)) {
      const requested = group[1]!.toUpperCase().replace(/XXXX$/, '');
      const selected = requested==='MSDD2' ? 'K' : requested==='MSDD3' ? 'W' : requested;
      if (requested!==selected) prefix=requested;
      if (family && family !== selected) rest.push(group[0]);
      else family = selected;
      text = text.slice(group[0].length);
      continue;
    }
    const skip = text.match(filler);
    if (skip) { text = text.slice(skip[0].length); continue; }
    const neg = text.match(negative);
    let part = text.slice(neg?.[0].length ?? 0);
    const qualifier = part.match(detail);
    if (qualifier) {
      options.add((neg?.[0] ?? '') + qualifier[0]);
      text = part.slice(qualifier[0].length);
      continue;
    }
    const quantity = part.match(socket) ? null : part.match(amount);
    if (quantity) part = part.slice(quantity[0].length);
    let key = '', option = '';
    const cat = part.match(grade), supply = part.match(socket);
    if (cat) {
      key = 'r';
      option = cat[0].toUpperCase().replace(/[\s-]/g, '');
      part = part.slice(cat[0].length).replace(/^\s*(?:网口|rj[\s-]*45|ethernet)/i, '');
    } else if (supply) {
      key = 'power';
      option = supply[0].replace(/^([三五35]孔)国标$/, '国标$1').replace(/^(?:法式|french)$/i,'法标')
        .replace(/^(?:german(?:[- ]standard)?|schuko)$/i,'德标');
      part = part.slice(supply[0].length).replace(/^\s*(?:(?:电源)?(?:插座|插口)|电源|(?:power\s+)?(?:outlets?|sockets?)\b)?/i, '');
    } else {
      for (const [name, pattern] of ports) {
        const match = part.match(pattern);
        if (!match) continue;
        key = name;
        part = part.slice(match[0].length);
        if (key === 'u') {
          const version = part.match(/^\s*([23]\.0|[23](?![\d.]|\s*(?:个|路|网口|电源|rj|db|hdmi|usb|ethernet|type|power|vga|dp|dvi|lc|sc|st|光纤))|(?:type[\s-]*|-?)[ab](?![a-z]))/i);
          if (version) {
            option = 'USB' + version[1]!.toUpperCase().replace(/^(?:TYPE[\s-]*|-?)([AB])$/, '-$1');
            part = part.slice(version[0].length);
          }
        }
        break;
      }
      if (!key && /^(?:串口|serial\b)/i.test(part)) {
        key = 'd'; option = '串口针数待确认';
        part = part.replace(/^(?:串口|serial\b)/i, '');
      }
    }
    if (!key) {
      // Keep unsupported constraints visible instead of returning broad matches.
      const word = text.match(/^[a-z0-9_.-]+|^[^\s,+、/。;:!?&a-z0-9]+/i)?.[0] ?? text[0]!;
      rest.push(word);
      text = text.slice(word.length);
      continue;
    }
    let count = quantity ? numbers[quantity[1]!.toLowerCase()] ?? Number(quantity[1]) : -1;
    const suffix = part.match(/^\s*(?:[x*]\s*(\d+)|(\d+)\s*(?:个|路)(?=\s*(?:$|[,+、;])))/i);
    if (suffix && !quantity) {
      count = Number(suffix[1] ?? suffix[2]);
      part = part.slice(suffix[0].length);
    }
    if (option) options.add((neg?.[0] ?? '') + option);
    if (neg || count === 0) {
      if (key in counts) rest.push(text.slice(0, text.length - part.length));
      exclude.add(key);
      // "不要电源和 USB" applies to both ports. A comma starts a new clause.
      if (neg) part = part.replace(/^\s*(?:和|与|以及|及|或|、|and\b|or\b)\s*(?!不要|不带|无|without|no\b)/i, '不要');
    } else if (exclude.has(key) || !Number.isSafeInteger(count) ||
      (count > 0 && (counts[key] ?? -1) > 0 && counts[key] !== count)) {
      rest.push(text.slice(0, text.length - part.length));
    } else {
      counts[key] = Math.max(counts[key] ?? -1, count);
    }
    text = part;
  }
  return {counts, exclude: [...exclude], strict: exact, family, ...(prefix && {prefix}), unknown: rest.join(' '), options: [...options]};
}
