export const filterNames = ['categoryId', 'cutout', 'interface', 'material', 'mounting'] as const;

export function localeOf(url: URL): 'zh-CN' | 'en' {
  const locale = url.searchParams.get('locale');
  return locale === 'en' || locale === 'en-US' ? 'en' : 'zh-CN';
}

export function catalogQuery(url: URL) {
  const params = url.searchParams;
  const page = Number(params.get('page') ?? 1);
  const filterValue = (name: string) => {
    const value = params.get(name) ?? '';
    return value === 'all' ? '' : value;
  };
  return {
    locale: localeOf(url),
    q: params.get('q') ?? params.get('search') ?? '',
    categoryId: filterValue('categoryId') || filterValue('type'),
    cutout: filterValue('cutout'),
    interface: filterValue('interface'),
    material: filterValue('material'),
    mounting: filterValue('mounting'),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: 12,
  };
}

export function catalogLink(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(name, String(value));
  }
  return `/products-list?${query}`;
}

export const M0111_PID = 'a1a87872f345bd93bf3f9c63e721a2b7';

export function canonicalProductPath(id: string, locale: string): string {
  const params = new URLSearchParams({ pid: id });
  if (locale === 'en' || locale === 'en-US') params.set('locale', 'en');
  return '/products-item?' + params;
}

// The English page also contains the original Chinese source description.
// Keep the catalogue link in the reader's language without rewriting documents.
export function productReferenceLink(url: string, locale: string): string {
  return url === 'https://fuzuki.cn/products-item?pid=' + M0111_PID
    ? 'https://fuzuki.cn' + canonicalProductPath(M0111_PID, locale)
    : url;
}

export function productLink(id: string, locale: string, releaseId: string, from?: string): string {
  // Keep the M0111 pilot on the same public URL as its sitemap and alternate links.
  if (id === M0111_PID) return canonicalProductPath(id, locale);
  return '/products-item?' + new URLSearchParams({ pid: id, locale, releaseId, ...(from ? { from } : {}) });
}
