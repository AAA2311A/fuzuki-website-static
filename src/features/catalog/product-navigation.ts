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

export function productLink(id: string, locale: string, releaseId: string): string {
  return `/products-item?${new URLSearchParams({ pid: id, locale, releaseId })}`;
}
