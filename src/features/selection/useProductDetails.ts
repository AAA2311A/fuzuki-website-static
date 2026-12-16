import { useEffect, useState } from 'react';
import { publicApi as api } from '../../lib/api';
import type { components } from '@fuzuki/api-client/public';

type Product = components['schemas']['ProductDetail'];

const reads = new Map<string, Promise<Product[]>>();

// Published product details are immutable within a release; one read serves each answer's cards.
export function useProductDetails(
  releaseId: string | undefined,
  locale: components['schemas']['Locale'],
  ids: string,
) {
  const [result, setResult] = useState<{ key: string; products: Product[]; failed: boolean }>();
  const key = `${releaseId}:${locale}:${ids}`;
  useEffect(() => {
    if (!releaseId || !ids) return;
    let active = true;
    let read = reads.get(key);
    if (!read) {
      read = api
        .GET('/public/products/by-ids', { params: { query: { releaseId, locale, ids } } })
        .then(({ data, error }) => {
          if (!data) throw new Error(error.message);
          return data.items;
        });
      reads.set(key, read);
      if (reads.size > 32) {
        for (const oldest of reads.keys()) {
          reads.delete(oldest);
          break;
        }
      }
    }
    void read
      .then((products) => {
        if (active) setResult({ key, products, failed: false });
      })
      .catch(() => {
        reads.delete(key);
        if (active) setResult({ key, products: [], failed: true });
      });
    return () => {
      active = false;
    };
  }, [releaseId, locale, ids, key]);
  return result?.key === key ? result : { key, products: [], failed: false };
}
