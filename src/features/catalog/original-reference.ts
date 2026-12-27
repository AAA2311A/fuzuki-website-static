import type { originalSource } from './original-source';

type Source = typeof originalSource;
const brands: Record<string, string> = {
  MURRELEKTRONIK: '穆尔', MURR: '穆尔', HARTING: '浩亭',
  SCHNEIDER: '施耐德', 'SCHNEIDER ELECTRIC': '施耐德',
};
const englishNames: Record<string, string> = {
  穆尔: 'Murr', 浩亭: 'HARTING', 施耐德: 'Schneider Electric',
};

// 与专题 search.js 使用同一完整料号规则。只将唯一匹配的公开记录交给专题。
function originalPart(query: string, codes: Source['codes']) {
  const value = query.normalize('NFKC').trim().toUpperCase().replace(/[‐‑–—−]/g, '-');
  const prefix = value.match(/^(MURRELEKTRONIK|MURR|穆尔|HARTING|浩亭|SCHNEIDER(?: ELECTRIC)?|施耐德)[\s:：]*(?=\d|XB5)/);
  const name = prefix?.[1] ?? '';
  const selected = brands[name] ?? name;
  const key = value.slice(prefix?.[0].length ?? 0).replace(/\s+/g, '');
  const compactMurr = /^\d{16}$/.test(key);
  let found;
  for (const [brand, numbers] of Object.entries(codes)) {
    if (selected && brand !== selected) continue;
    for (const model of numbers) {
      if (model !== key && !(compactMurr && brand === '穆尔' && model.replaceAll('-', '') === key)) continue;
      if (found) return;
      found = { brand, model };
    }
  }
  return found;
}

export function originalReference(source: Source, query: string, total: number, english: boolean) {
  if (!query.trim()) return;
  const part = originalPart(query, source.codes);
  if (part) {
    const brand = english ? englishNames[part.brand] ?? part.brand : part.brand;
    return {
      href: source.href + '?' + new URLSearchParams(part),
      label: english ? 'Original part found' : '已找到原厂资料',
      title: brand + ' ' + part.model,
      action: english ? 'View original part and cross-reference (Chinese)' : '查看原厂资料与替代记录',
    };
  }
  if (total === 0) return {
    href: source.href,
    title: english ? 'Have an original part number?' : '有原厂订货号？',
    action: english ? 'Search cross-references (Chinese)' : '去替代选型查询',
  };
}

let source: Source | undefined;
export function originalLink(query: string, total: number, english: boolean) {
  if (!query.trim()) return;
  source ??= JSON.parse(document.getElementById('original-source')!.textContent!) as Source;
  const item = originalReference(source, query, total, english);
  if (!item) return;
  const link = document.createElement('a');
  link.className = 'catalog-original';
  link.href = item.href;
  link.referrerPolicy = 'no-referrer';
  const action = document.createElement('strong');
  action.textContent = item.action;
  const title = document.createElement('span');
  if (item.label) {
    const label = document.createElement('small');
    label.textContent = item.label;
    title.append(label);
  }
  title.append(item.title);
  link.append(title, action);
  return { link, matched: !!item.label };
}
