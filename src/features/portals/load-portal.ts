import type { components } from '@fuzuki/api-client/public';
import { publicApi } from '../../lib/api';
import { localeOf } from '../catalog/product-navigation';
import { cleanIds } from '../catalog/journey-state';

export async function loadPortal(url: URL) {
  let status = 200;
  const locale = localeOf(url);
  const en = locale === 'en';
  const T = (zh: string, english: string) => (en ? english : zh);
  const params = url.searchParams;
  const q = (params.get('q') ?? '').trim().slice(0, 120);
  const pid = params.get('pid') ?? '';
  const [validPid] = cleanIds([pid], 1);
  const rawPage = Number(params.get('page'));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 10000 ? rawPage : 1;
  let product: components['schemas']['ProductDetail'] | undefined;
  let listing: components['schemas']['ProductListResponse'] | undefined;
  let releaseId: string | undefined;
  let failure = '';
  try {
    const current = await publicApi.GET('/public/publication', {
      signal: AbortSignal.timeout(8000),
    });
    releaseId = current.data?.releaseId;
    if (!releaseId) throw new Error('publication');
    if (pid) {
      const detail = validPid
        ? await publicApi.GET('/public/products/{id}', {
            params: { path: { id: validPid }, query: { locale, releaseId } },
            signal: AbortSignal.timeout(8000),
          })
        : undefined;
      if (
        detail &&
        !detail.data &&
        detail.response.status !== 404 &&
        detail.response.status !== 400
      )
        throw new Error('product');
      product = detail?.data?.product;
      if (!product) {
        status = 404;
        failure = T(
          '当前目录中没有这款产品，请重新搜索完整型号。',
          'This product is unavailable in the current catalogue. Search again by model.',
        );
      }
    } else if (q) {
      const result = await publicApi.GET('/public/products', {
        params: { query: { locale, releaseId, q, page, pageSize: 12 } },
        signal: AbortSignal.timeout(8000),
      });
      if (!result.data) throw new Error('search');
      listing = result.data;
    }
  } catch {
    status = 503;
    failure = T(
      '暂时无法读取产品目录，请稍后重试。',
      'The product catalogue is temporarily unavailable. Please try again.',
    );
  }
  return { status, locale, pid, q, page, product, listing, releaseId, failure };
}
