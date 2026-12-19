import type { Row } from './local-request';

const normalize = (s: string) => s.normalize('NFKC').toLowerCase()
  .replace(/[‐‑–—]/g, '-').replace(/×/g, 'x').replace(/\s*-\s*/g, '-')
  .replace(/(-usb(?:[23]\.0)?)\s+([ab]{2})\b/g, '$1$2').replace(/-type\s+c\b/g, '-typec');
const token = /[a-z0-9]+(?:[-_.][a-z0-9]+)*(?:\([a-z]+\d+\))?/g;

// Only use the leading part number in a title. A spec, accessory or replacement
// mentioned later in the description is not another name for this product.
export function partNumbers({ product }: Row) {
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

export function parseQuery(message: string, rows: Row[]) {
  const text = normalize(message);
  const tokens: string[] = text.match(token) ?? [];
  const parts = rows.map(row => ({ row, ...partNumbers(row) }));
  const full = parts.filter(p => (p.model && tokens.includes(p.model)) || (p.alias && tokens.includes(p.alias)) || (p.alternative && tokens.includes(p.alternative)));
  // Exclude whole part numbers before parsing ports. Otherwise e.g. the 5 in
  // X5RJ45 is read as a five-port requirement.
  const requirements = text.replace(token, s => full.some(p => s === p.model || s === p.alias || s === p.alternative) ? ' ' : s);
  // Remove ratings before parsing counts. For example, "IP 54 Ethernet" is
  // a protection rating, not a request for 54 ports.
  const ratings = new Set<string>();
  const residual = requirements.replace(/\bip[\s-]*([0-9x]{2}k?)\b/g, (_, value: string) => {
    ratings.add('IP' + value.toUpperCase());
    return ' ';
  });
  const ipRating = ratings.size === 1 ? [...ratings][0] : undefined;
  const asksRating = !!ratings.size || /防护等级|\bip\b/.test(requirements);
  const code = residual.match(token)?.find(s => /[a-z]/.test(s) && /\d/.test(s) &&
    !/^(?:usb[23](?:\.0)?|cat\d[a-z]?|rj45|ip\d+|\d+(?:\.\d+)?(?:mm|cm|m|x|x\d+(?:\.\d+)?(?:mm)?|x?(?:usb|rj45|hdmi|ethernet))|x\d+(?:\.\d+)?(?:mm)?)$/.test(s));
  // Only a bare series identifier can expand to variants. Never expand CAT6
  // to CAT6A or an unknown suffix to a different part.
  const family = code && /^[a-z]+\d+[a-z]*$/.test(code)
    ? parts.filter(p => [p.model, p.alias, p.alternative].some(n => n.startsWith(code + '-'))) : [];
  const hits = full.length ? full : family;
  // Prefer a labelled thickness so "开孔30mm 板厚6mm" is not read as a 30 mm panel.
  const thickness = residual.match(/(?:板厚|门厚|厚度|厚|(?:panel\s+)?thickness)\s*[:=为是]?\s*(\d+(?:\.\d+)?)\s*(?:mm|毫米)?/) ??
    residual.match(/(?<![.\d])(\d+(?:\.\d+)?)\s*(?:mm|毫米)\s*(?:厚|板厚|门厚|thick|plate|(?:cabinet\s+)?panel)/);
  const panel = thickness?.[1];
  const rest = thickness ? residual.replace(thickness[0], ' ') : residual;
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
  const grade = rest.match(/\b(?:cat(?:5e?|6a?|7)|usb[23](?:\.0)?)\b/)?.[0];
  const exclusion = /(?:不要|不含|不带|无需|不用|without|exclude|no)\s*(?:网口|以太网|网络接口|rj45|ethernet|usb|hdmi)/.test(rest);
  return { text, tokens, hits, full, code, ports, material, grade, cutout, panel, residual, exclusion,
    ipRating, asksRating, multipleRatings: ratings.size > 1 };
}

export type Query = ReturnType<typeof parseQuery>;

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
