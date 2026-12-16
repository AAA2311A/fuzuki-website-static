import type { components } from '@fuzuki/api-client/public';
import references from '../../data/site-references.json';
import { readBuildSnapshot } from '../../lib/build-snapshot';
import { productLink } from './product-navigation';

type Product = components['schemas']['ProductDetail'];
type Option = { family: string; listing: string; sku: string; label: string; url: string };
const options = new Map<string, Option>();
const byModel = new Map<string, Option | null>();

// A shared store link alone can mix accessory kits, e.g. KMSDD and KMSDD08.
// Require a reviewed option on that listing AND the same complete family token.
for (const [pid, target] of Object.entries(references.purchaseTargets)) {
  if (target.kind !== 'option' || !target.optionLabel || !target.source) continue;
  const label = target.optionLabel.zh.replace(/^\d+\s*[:：]\s*/, '').trim();
  const family = /^(MSDD\d+[A-Z]*|KMSDD(?:08)?|A828|A810|K-00020|P-11100)(?=-|\s|$)/i
    .exec(label)?.[1]
    ?.toUpperCase();
  if (!family) continue;
  if (!URL.canParse(target.url) || !URL.canParse(target.source.url)) continue;
  const url = new URL(target.url);
  const listing = url.searchParams.get('id');
  const sku = url.searchParams.get('skuId');
  if (
    !listing ||
    !sku ||
    !/^\d+$/.test(sku) ||
    new URL(target.source.url).searchParams.get('id') !== listing
  )
    continue;
  const option = { family, listing, sku, label, url: target.url };
  options.set(pid, option);
  // Newly imported rows may not have a legacy PID. Only an unambiguous complete
  // network model is sufficient without a backing store option ID.
  const key = /^((?:MSDD\d+[A-Z]*)-CAT(?:5E|6A|6)(?:-P|-ZCW|-PCB)?)(?=$|超|六|母|标准|速度|\s+8芯)/i
    .exec(label)?.[1]
    ?.toUpperCase();
  if (key) byModel.set(key, byModel.has(key) ? null : option);
}

function verified(product: Product) {
  if (product.brandKey.toLowerCase() !== 'fuzuki') return;
  const option = product.legacyPid
    ? options.get(product.legacyPid)
    : byModel.get(product.model.trim().toUpperCase());
  if (!option || ((product.legacyPid || product.purchaseUrl) && option.url !== product.purchaseUrl))
    return;
  return option;
}

let snapshot: ReturnType<typeof readBuildSnapshot> | undefined;
async function sameRelease(
  _product: Product,
  _choice: Option,
  locale: components['schemas']['Locale'],
  releaseId: string,
) {
    const batch = await (snapshot ??= readBuildSnapshot());
    return batch?.releaseId === releaseId
      ? batch.products.filter((row) => row.locale === locale).map((row) => row.product)
      : [];
}

export async function seriesChoices(
  product: Product,
  locale: components['schemas']['Locale'],
  releaseId: string,
) {
  const current = verified(product);
  if (!current) return [];
  const products = await sameRelease(product, current, locale, releaseId);
  const found = new Map<
    string,
    { label: string; href: string; current: boolean; title: string; similarity: number }
  >();
  const rank = (o: Option) => {
    const suffix = o.label.slice(o.family.length).replace(/^-/, '').trim().toUpperCase();
    if (/^CAT(?:5E|6A|6)(?![A-Z0-9-])/.test(suffix)) return 'rj45';
    return /^(CAT[56][EA]?-(?:P|ZCW|PCB)|CAT3|USB|HDMI|TYPE\s*C|LC)/.exec(suffix)?.[1];
  };
  const activeRank = rank(current);
  const ambiguous = new Set<string>();
  for (const item of products) {
    if (item.categoryId !== product.categoryId) continue;
    const option = verified(item);
    if (!option || option.family !== current.family || option.listing !== current.listing) continue;
    if (found.has(option.sku)) ambiguous.add(option.sku);
    const suffix = option.label.slice(current.family.length).replace(/^-/, '').trim();
    const englishModel = item.model.toUpperCase();
    const label =
      locale === 'en'
        ? englishModel.startsWith(current.family + '-')
          ? item.model.slice(current.family.length + 1)
          : item.displayName
        : suffix || option.label;
    found.set(option.sku, {
      label,
      title: item.displayName,
      similarity:
        activeRank && rank(option) === activeRank
          ? 2
          : activeRank && activeRank === 'rj45' && /^CAT[56]/i.test(suffix)
            ? 1
            : 0,
      current: item.productId === product.productId,
      href: productLink(item.legacyPid ?? item.productId, locale, releaseId),
    });
  }
  for (const sku of ambiguous) found.delete(sku);
  if (!found.get(current.sku)?.current || found.size < 2) return [];
  const choices = Array.from(found.values());
  const labels = new Set<string>();
  const repeated = new Set<string>();
  for (const choice of choices) {
    if (labels.has(choice.label)) repeated.add(choice.label);
    labels.add(choice.label);
  }
  for (const choice of choices) if (repeated.has(choice.label)) choice.label = choice.title;
  return choices.sort(
    (a, b) =>
      Number(b.current) - Number(a.current) ||
      b.similarity - a.similarity ||
      a.label.localeCompare(b.label, locale, { numeric: true }),
  );
}
