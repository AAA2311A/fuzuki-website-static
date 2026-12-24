import type { Row } from '../../lib/local-request';
import type { Model } from './panel-layouts';

export type PanelOffer = {
  code: string;
  variant: string;
  kind: 'option' | 'listing';
  url: string;
  ordinary?: number; // Published CNY amounts in fen.
  special?: number;
  date?: string;
};

type Target = {
  kind: string;
  url: string;
  optionLabel: { zh: string } | null;
  source: { url: string } | null;
};

// Pending socket / interface checks, or an insert sold separately from the frame.
const pending = new Set(['A858', 'A859', 'MSDD30581', 'K4620000', 'K4620001', 'K4620004']);
const listing = /^https:\/\/item\.taobao\.com\/item\.htm\?id=[1-9]\d*$/;
const option = /^(https:\/\/item\.taobao\.com\/item\.htm\?id=[1-9]\d*)&skuId=([1-9]\d*)$/;
const token = (text: string) => text.toUpperCase().replaceAll('-', '');
const codeOf = (label: string) => token(label.match(/^[A-Za-z0-9.-]+/)?.[0] ?? '');

function matchesVariant(model: Model, label: string) {
  if (model.code !== 'P-11100') return true;
  const markers = ['CAT6A', 'USB1MFF', 'USB1MFM'].filter(s => label.toUpperCase().includes(s));
  return markers.length === 1 && markers[0] === model.variant.toUpperCase().replace(/[ /]/g, '');
}

function counts(keys: string[]) {
  const result = new Map<string, number>();
  for (const key of keys) result.set(key, (result.get(key) ?? 0) + 1);
  return result;
}

function fen(amount?: string) {
  if (typeof amount !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(amount)) return;
  const [yuan, fraction = ''] = amount.split('.');
  const value = Number(yuan + fraction.padEnd(2, '0'));
  return Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

// Build only from the reviewed public catalogue and this release's shop export.
// Multiple models may share a listing, never a preselected Taobao SKU.
export function panelOffers(
  rows: readonly Row[],
  models: readonly Model[],
  targets: Record<string, Target>,
): Record<string, PanelOffer> {
  const offers: Record<string, PanelOffer> = {};
  const rowIds = counts(rows.map(row => row.product.legacyPid ?? ''));
  const modelIds = counts(models.map(m => m.pid));
  const byId = new Map(rows.map(row => [row.product.legacyPid, row.product]));
  const skuIds = counts(Object.values(targets).map(t => option.exec(t.url)?.[2] ?? ''));
  const identity = (m: Model) => token(m.code) + ':' + m.variant;
  const identities = counts(models.map(identity));

  for (const m of models) {
    const { pid, code, variant } = m;
    if (m.history || m.template || m.accessory || m.review || pending.has(code)) continue;
    if (!/^[0-9a-f]{32}$/.test(pid) || rowIds.get(pid) !== 1 ||
        modelIds.get(pid) !== 1 || identities.get(identity(m)) !== 1) continue;
    const p = byId.get(pid);
    const t = targets[pid];
    if (!p || p.categoryId !== 'panel' || p.brandKey.toLowerCase() !== 'fuzuki' ||
        p.model !== m.sku || !t || p.purchaseUrl !== t.url) continue;
    // A shared base SKU (and two older rows with an empty SKU) needs the full variant.
    if ((m.sku !== code && codeOf(p.displayName) !== token(code)) || !matchesVariant(m, p.displayName)) continue;

    if (t.kind === 'listing') {
      if (listing.test(t.url) && !t.optionLabel && !t.source && code !== 'P-11100')
        offers[pid] = { code, variant, kind: 'listing', url: t.url };
      continue;
    }

    const match = option.exec(t.url);
    const label = t.optionLabel?.zh;
    if (t.kind !== 'option' || !match?.[2] || skuIds.get(match[2]) !== 1 ||
        t.source?.url !== match[1] || !label || codeOf(label) !== token(code) || !matchesVariant(m, label)) continue;
    const offer: PanelOffer = { code, variant, kind: 'option', url: t.url };
    const price = p.publicPrice;
    const ordinary = fen(price?.ordinaryAmount);
    const special = fen(price?.specialAmount);
    if (price?.currency === 'CNY' && ordinary && special) {
      offer.ordinary = ordinary;
      offer.special = special;
      if (price.sourceDate && /^\d{4}-\d{2}-\d{2}$/.test(price.sourceDate)) offer.date = price.sourceDate;
    }
    offers[pid] = offer;
  }
  return offers;
}

const money = (value: number) => Math.floor(value / 100) + '.' + String(value % 100).padStart(2, '0');

export function panelQuote(offer: PanelOffer | undefined, quantity: string) {
  if (!offer || offer.kind !== 'option' || !/^(?:[1-9]\d{0,4}|100000)$/.test(quantity)) return;
  const { ordinary, special } = offer;
  const count = Number(quantity);
  if (!ordinary || !special || ![ordinary, special].every(n =>
    Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(n * count))) return;
  const line = (unit: number) => ({ unit: money(unit), total: money(unit * count) });
  return { ordinary: line(ordinary), special: line(special) };
}
