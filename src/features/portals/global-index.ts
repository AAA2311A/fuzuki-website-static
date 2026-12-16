import { publicApi } from '../../lib/api';
import { readBuildSnapshot } from '../../lib/build-snapshot';
import type { components } from '@fuzuki/api-client/public';

type Locale = components['schemas']['Locale'];
type Item = Pick<components['schemas']['ProductListItem'], 'productId' | 'legacyPid' | 'model'>;
const cache = new Map<string, { until: number; value: Promise<Item[]> }>();

async function readIndex(releaseId: string, locale: Locale) {
  const snapshot = await readBuildSnapshot();
  if (snapshot) {
    if (snapshot.releaseId !== releaseId) throw new Error('Catalogue release mismatch');
    return snapshot.products.filter((row) => row.locale === locale).map((row) => trim(row.product));
  }
  const signal = AbortSignal.timeout(5000);
  async function load(page: number) {
    const { data } = await publicApi.GET('/public/products', {
      params: { query: { releaseId, locale, page, pageSize: 48 } },
      signal,
    });
    if (!data || data.releaseId !== releaseId || data.page !== page || !data.pageSize)
      throw new Error('Catalogue page unavailable');
    return data;
  }
  const first = await load(1);
  const items = first.items.map(trim);
  const pages = Math.ceil(first.total / first.pageSize);
  for (let start = 2; start <= pages; start += 3) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(3, pages - start + 1) }, (_, i) => load(start + i)),
    );
    for (const page of batch) items.push(...page.items.map(trim));
  }
  // A partial catalogue could incorrectly make a duplicate model look unique.
  if (
    items.length !== first.total ||
    new Set(items.map((item) => item.productId)).size !== first.total
  )
    throw new Error('Incomplete product index');
  return items;
}

function trim({ productId, legacyPid, model }: Item): Item {
  return { productId, legacyPid, model: model.trim() };
}

export async function modelIndex(releaseId: string, locale: Locale) {
  const key = releaseId + '/' + locale;
  const existing = cache.get(key);
  if (existing && existing.until > Date.now()) return existing.value;
  const value = readIndex(releaseId, locale);
  cache.set(key, { until: Date.now() + 300_000, value });
  if (cache.size > 4) cache.delete(Array.from(cache.keys())[0] ?? '');
  try {
    return await value;
  } catch (error) {
    if (cache.get(key)?.value === value) cache.delete(key);
    throw error;
  }
}
