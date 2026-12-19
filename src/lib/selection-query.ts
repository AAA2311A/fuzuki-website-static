import { cableLength, ethernetGrades, panelThickness } from './catalog-dimensions';
import { extractOrderQuantity, splitOrderMultiplier } from './order-quantity';
import type { Row } from './local-request';

const normalize = (s: string) => s.normalize('NFKC').toLowerCase()
  .replace(/[‐‑–—]/g, '-').replace(/×/g, 'x')
  // Keep the minus sign in "MSDD… -40°C" separate from the order code.
  .replace(/\s+-\s*(?=\d+(?:\.\d+)?\s*(?:°|度|[cf]\b|to\b|[~至-]))/g, ' −')
  .replace(/\s*-\s*/g, '-')
  .replace(/(-usb(?:[23]\.0)?)\s+([ab]{2})\b/g, '$1$2').replace(/-type\s+c\b/g, '-typec');
const token = /[a-z0-9]+(?:[-_.][a-z0-9]+)*(?:\([a-z]+\d+\))?/g;

// Only use the leading part number in a title. A spec, accessory or replacement
// mentioned later in the description is not another name for this product.
export function partNumbers({ product }: Pick<Row, 'product'>) {
  const model = normalize(product.model.trim());
  const heading = normalize(product.displayName.trim());
  const first = heading.match(token)?.[0] ?? '';
  const title = heading.startsWith(first) && heading[first.length] !== '-' ? first : '';
  const alias = /[a-z]/.test(title) && /\d/.test(title) &&
    (!model || (title.startsWith(model) && /^(?:\d+|[ab]{2}|-.*)$/.test(title.slice(model.length))))
    ? title : '';
  // Some titles begin with a legacy code and its complete variant in parentheses.
  const alternative = heading.match(/^msdd\d+\((msdd\d+(?:-[a-z0-9.]+)+)(?=[\s)]|$)/)?.[1] ?? '';
  return { model, alias, alternative };
}

const countWords: Record<string, number> = {
  单: 1, 一: 1, 两: 2, 二: 2, 双: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
};
const portPattern = /(?:(?<![a-z0-9.])(\d+|[单一二两双三四五六七八九十])\s*(?:个|路|口|x)?\s*)?(网口|以太网|网络接口|rj45|ethernet|usb|hdmi)/g;
function cableExit(text: string) {
  // Strip temperature expressions first. Do not interpret an excluded angle as a request.
  const rest = text.replace(/(?:零下|负|[−-])\s*\d+\s*[°度]|\d+\s*(?:°\s*[cf]\b|摄氏度|degrees?\s+[cf]\b)/g, '')
    .replace(/(?:温度|高温|低温|耐温|temperature)\s*\d+\s*[度°]|\d+\s*[度°]\s*(?:高温|低温|温度)/g, '');
  const side = /(?:侧面?出线?|弯头|直角|right[- ]angle|side[- ](?:cable )?exit)|\b90\s*(?:°|度|deg(?:rees?)?\b)/.test(rest);
  const straight = /直出线?|直头|straight[- ](?:through|exit)|\b180\s*(?:°|度|deg(?:rees?)?\b)/.test(rest);
  const uncertain = (side && straight) || ((side || straight) &&
    /(?:不要|不需要|不是|不用|无需|不能|不带|without|no\b|not\b)\s*(?:90|180|侧|弯|直|right|side|straight)/.test(rest));
  const orientation = uncertain ? undefined : side ? '90°' : straight ? '180°' : undefined;
  return { orientation, uncertainDirection: uncertain, asksOrientation: side || straight || /出线方向|出线角度|exit angle|cable direction/.test(text) };
}

function supportQuestions(text: string) {
  const asksWeight = /净重|重量|单重|多重|多少[千公]?克|几[千公]?克|几斤|克重/.test(text) ||
    /\b(?:weights?|weighs?|how heavy|mass|net wt)\b|\d\s*(?:[千公]?克|k?g\b|grams?\b)/.test(text);
  const asksTemperature = /温度|低温|高温|耐温|耐寒|零下|[负−-]\s*\d+\s*[度°]/.test(text) ||
    /\b(?:temp(?:erature)?s?|minus\s+\d+)\b|\d\s*(?:°\s*[cf]|[cf]\b|degrees?\s+[cf]\b|摄氏度)/.test(text);

  // Keep questions about box contents separate from actual requirements.
  const explicit = /需要|我要|必须|要求|想要|请配|\b(?:need|require|want|must|required)\b/.test(text);
  const asking = !explicit && /吗|有没有|是否|还是|带不带|送不送|\b(?:does|is|are|what|which)\b/.test(text);
  const positive = text
    .replace(/(?:不要|不需要|不是|不用|无需)\s*[公母][对转接到-]?[公母]/g, '')
    .replace(/\b(?:not|no|without)\s+(?:a )?(?:fe)?male[\s-]+to[\s-]+(?:fe)?male\b/g, '');
  const mixed = /公[对转接到-]母|母[对转接到-]公|一公一母|一母一公|公头|公插头|(?:要|需|要求)公母/.test(positive) ||
    /\b(?:male[\s-]+to[\s-]+female|female[\s-]+to[\s-]+male|male (?:plug|end|connector))\b/.test(positive);
  const male = /公[对转接到-]?公|\bmale[\s-]+to[\s-]+male\b/.test(positive);
  const female = /母[对转接到-]?母|两端.{0,8}母座|\bfemale[\s-]+to[\s-]+female\b/.test(positive);
  const connection = asking ? undefined : male ? '公对公' : mixed ? '公对母' : female ? '母对母' : undefined;
  const asksConnection = male || mixed || female || positive !== text ||
    /公母|母口|母头|母座|连接方式|接口类型|(?:两端|两头|两边|后面|背面|前后).{0,5}(?:接口|接什么|怎么接|rj45)/.test(text) ||
    /\b(?:gender|socket|male|female)s?\b/.test(text);

  const noCable = /(?:不|不要|不需要|无需|不用)(?:自带|带|含|配|送|附)?(?:网线|线缆|线|尾线)/.test(text) ||
    /\b(?:no|without)\s+(?:an? )?(?:attached |ethernet )?cable/.test(text);
  const withCable = /带(?:[一1][根条])?(?:\s*[\d.一二两三四五]+\s*(?:米|m))?\s*(?:线缆?|[网尾电跳]线|电缆)|尾线/.test(text) ||
    /\b(?:attached|integrated|built-in|fixed|captive)\s+(?:ethernet )?(?:lead|cable)|\bpigtail\b/.test(text) ||
    /\bwith\s+(?:an? )?(?:[\d.]+\s*m )?(?:ethernet )?(?:cable|lead)/.test(text);
  const needsCable = !noCable && !asking &&
    (withCable || /(?:要|须|需|请)(?:随货)?(?:含|附送?|送|配)?网线/.test(text) || (explicit && /\bcables?\b/.test(text)));
  const asksAccessories = withCable || noCable || /随货|随附|随机附|配件|附件|螺丝|螺钉|网线|线缆|线长|线多长|跳线|送线|(?:送|包含|附带)(?:什么|哪些)/.test(text) ||
    /\b(?:accessor(?:y|ies)|screws?|cables?|included|in the box|comes? with)\b/.test(text);
  return { asksWeight, asksTemperature, connection, asksConnection, needsCable, asksAccessories };
}

export function parseQuery(message: string, rows: Row[]) {
  const parts = rows.map(row => ({ row, ...partNumbers(row) }));
  const text = splitOrderMultiplier(normalize(message), code =>
    parts.some(p => code === p.model || code === p.alias || code === p.alternative));
  const tokens: string[] = text.match(token) ?? [];
  const full = parts.filter(p => (p.model && tokens.includes(p.model)) || (p.alias && tokens.includes(p.alias)) || (p.alternative && tokens.includes(p.alternative)));
  // Exclude whole part numbers before parsing ports. Otherwise e.g. the 5 in
  // X5RJ45 is read as a five-port requirement.
  const requirements = text.replace(token, s => full.some(p => s === p.model || s === p.alias || s === p.alternative) ? ' ' : s)
    .replace(/(\dmm)(?=rj[\s-]*45|ethernet|usb|cat\s*[567])/g, '$1 ')
    .replace(/\brj[\s-]+45\b/g, 'rj45').replace(/\bcat\s+(?=[567])/g, 'cat');
  // Remove ratings before parsing counts. For example, "IP 54 Ethernet" is
  // a protection rating, not a request for 54 ports.
  const ratings = new Set<string>();
  const { quantity, hasQuantity, rest: withoutQuantity } = extractOrderQuantity(requirements);
  const residual = withoutQuantity.replace(/\bip[\s-]*([0-9x]{2}k?)\b/g, (_, value: string) => {
    ratings.add('IP' + value.toUpperCase());
    return ' ';
  });
  const ipRating = ratings.size === 1 ? [...ratings][0] : undefined;
  const exposure = /防水|防尘|淋雨|户外|室外|浸水|\b(?:waterproof|dustproof|outdoors?|water[- ]resistant)\b/.test(residual);
  const asksRating = !!ratings.size || exposure || /防护等级|\bip\b/.test(requirements);
  const code = residual.match(token)?.find(s => /[a-z]/.test(s) && /\d/.test(s) &&
    !/^(?:usb[23](?:\.0)?|cat\d[a-z]?|rj45|ip\d+|\d+(?:\.\d+)?(?:mm|cm|m|k?g|[cf]|x|x\d+(?:\.\d+)?(?:mm)?|x?(?:usb|rj45|hdmi|ethernet))|x\d+(?:\.\d+)?(?:mm)?)$/.test(s));
  // Only a bare series identifier can expand to variants. Never expand CAT6
  // to CAT6A or an unknown suffix to a different part.
  // Customers often omit the MSDD prefix (e.g. 90401S). Only expand a
  // complete family token; a suffix must match a stored model in full.
  const short = code && /^\d{5}[a-z](?:-[a-z0-9.]+)*$/.test(code) ? 'msdd' + code : '';
  const family = short
    ? parts.filter(p => p.model === short || (!short.includes('-') && p.model.startsWith(short + '-')))
    : code && /^[a-z]+\d+[a-z]*$/.test(code)
      ? parts.filter(p => [p.model, p.alias, p.alternative].some(n => n.startsWith(code + '-'))) : [];
  const hits = full.length ? full : family;
  const { panel, rest: withoutPanel } = panelThickness(residual);
  const { rest, cableMm } = cableLength(withoutPanel);
  const rectangle = rest.match(/(\d+(?:\.\d+)?)\s*(?:mm|毫米)?\s*x\s*(\d+(?:\.\d+)?)/);
  const circle = rest.match(/(?:开孔|孔径|圆孔|cutout|diameter|[φø⌀])\s*[:=为是]?\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:mm\b|毫米|(?:的)?(?:圆孔|孔)|round hole)/);
  const cutout = rectangle ? Number(rectangle[1]) + 'x' + Number(rectangle[2])
    : circle ? String(Number(circle[1] ?? circle[2])) : undefined;
  const ports = new Map<string, number | null>();
  for (const [, count, label] of rest.replace((rectangle ?? circle)?.[0] ?? '', ' ').matchAll(portPattern)) {
    const name = label === 'usb' ? 'usb' : label === 'hdmi' ? 'video' : 'ethernet';
    if (count || !ports.has(name)) ports.set(name, count ? countWords[count] ?? Number(count) : null);
  }
  const material = /塑料|plastic|\babs\b/.test(rest) ? 'plastic' : /金属|metal/.test(rest) ? 'metal' : '';
  const grade = rest.match(/\b(?:cat(?:5e?|6a?|7)|usb[23](?:\.0)?)\b/)?.[0] ??
    ethernetGrades[rest.match(/超?[五六56]类|[七7]类/)?.[0] ?? ''];
  const exclusion = /(?:不要|不含|不带|无需|不用|without|exclude|no)\s*(?:网口|以太网|网络接口|rj45|ethernet(?!\s+cables?\b)|usb|hdmi)/.test(rest);
  const asksCutout = !!cutout || /开孔|孔径|cutout|diameter/.test(residual);
  const asksPanel = !!panel || /板厚|门厚|厚度|厚的?板|thickness/.test(residual);
  return { text, tokens, hits, full, code, ports, material, grade, cutout, panel, cableMm, asksCutout, asksPanel, exclusion,
    quantity, hasQuantity,
    ...supportQuestions(residual), ...cableExit(residual), exposure,
    ipRating, asksRating, multipleRatings: ratings.size > 1 };
}

export type Query = ReturnType<typeof parseQuery>;

function supplemental(q: Query) {
  // A quantity-only correction changes the order, not the selected part.
  if (q.hasQuantity && /^(?:数量\s*)?(?:改为|改成|更正为)\s*\d+\s*(?:个|件|只|套|pcs?)?[。.!\s]*$/.test(q.text.trim())) return true;
  if (q.hits.length || q.code || q.material || q.grade || q.exclusion ||
      /更正|重新选|换款|换一个|换型号|改成|改为|另一个型号|重新开始|revised requirements|start over|change (?:the )?model|different model|correction/.test(q.text)) return false;
  if (q.ports.size && !(q.ports.size === 1 && q.ports.get('ethernet') === null &&
      (q.asksConnection || q.asksAccessories))) return false;
  return q.asksPanel || q.asksCutout || q.asksRating || q.asksOrientation || q.asksWeight || q.asksTemperature ||
    q.asksAccessories || q.asksConnection || q.cableMm !== undefined || q.hasQuantity;
}

// Walk back through consecutive follow-ups only. A fresh search or correction
// may supply the new anchor, but must never revive any earlier model or options.
export function withHistory(current: Query, rows: Row[], history: { role: string; content: string }[] = []) {
  const last = history.at(-1);
  // A bare measurement answers the specific thickness prompt only. Else it is a cutout.
  if (last?.role === 'assistant' && /^(?:实际板厚是多少毫米？|What is the panel thickness in mm\?)$/.test(last.content) &&
      /^\s*\d+(?:\.\d+)?\s*(?:mm|毫米)?\s*$/.test(current.text)) {
    current = parseQuery('板厚 ' + current.text, rows);
  }
  let q = current;
  let anchor = current;
  for (let i = history.length - 1; i >= 0; i--) {
    const turn = history[i];
    if (turn?.role !== 'user') continue;
    // "CAT6A" narrows an Ethernet search, but must not silently change an explicit SKU.
    const refineGrade = anchor.grade && /^(?:cat\s*[567][ae]?|超?[五六56]类|[七7]类)[。.!\s]*$/.test(anchor.text.trim());
    if (!refineGrade && !supplemental(anchor)) break;
    const prior = parseQuery(turn.content, rows);
    if (/murr|patlite|穆尔|派特莱/.test(prior.text)) break;
    if (refineGrade && (prior.full.length || !(prior.ports.has('ethernet') ||
        prior.hits.some(p => p.model.includes('-cat'))))) break;
    anchor = prior;
    q = {
      ...prior,
      grade: q.grade ?? prior.grade,
      orientation: q.asksOrientation ? q.orientation : prior.orientation,
      uncertainDirection: q.asksOrientation ? q.uncertainDirection : prior.uncertainDirection,
      asksOrientation: q.asksOrientation || prior.asksOrientation,
      exposure: q.exposure || prior.exposure,
      ports: prior.ports.size ? prior.ports : q.ports,
      panel: q.panel ?? prior.panel, cutout: q.cutout ?? prior.cutout, cableMm: q.cableMm ?? prior.cableMm,
      quantity: q.hasQuantity ? q.quantity : prior.quantity, hasQuantity: q.hasQuantity || prior.hasQuantity,
      asksPanel: q.asksPanel || !!prior.panel, asksCutout: q.asksCutout || !!prior.cutout,
      ipRating: q.multipleRatings ? undefined : q.ipRating ?? prior.ipRating,
      multipleRatings: q.asksRating ? q.multipleRatings : prior.multipleRatings,
      asksRating: q.asksRating || prior.asksRating,
      connection: q.connection ?? prior.connection, asksConnection: q.asksConnection || prior.asksConnection,
      needsCable: q.needsCable || prior.needsCable, asksAccessories: q.asksAccessories || prior.asksAccessories,
      asksWeight: q.asksWeight || prior.asksWeight, asksTemperature: q.asksTemperature || prior.asksTemperature,
    };
  }
  return q;
}

export function checkPorts(row: Row, query: Query) {
  const { ports, grade } = query;
  const { product, specs } = row;
  const name = normalize(product.model + ' ' + product.displayName);
  if (grade && !new RegExp(grade.replace('.', '\\.') + (grade.startsWith('cat') ? '(?![a-z0-9])' : '(?![0-9])')).test(name)) return 'unmet';
  if (ports.has('video') && !name.includes('hdmi')) return 'unmet';
  if (!ports.size) return 'satisfied';
  const configurations = product.configurations.flatMap(c => c.interfaceConfiguration?.counts ?? []);
  if (configurations.length) {
    return configurations.some(counts => [...ports].every(([port, n]) => {
      const available = (counts as Record<string, number>)[port] ?? 0;
      return n === null ? available > 0 : available === n;
    })) ? 'satisfied' : 'unmet';
  }
  if ([...ports.keys()].some(port => !specs.interfaces.includes(port))) return 'unmet';
  return [...ports.values()].some(n => n !== null) ? 'unknown' : 'satisfied';
}
