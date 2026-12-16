import type { components } from '@fuzuki/api-client/public';

export function productStructuredData(
  product: components['schemas']['ProductDetail'],
  origin: URL,
  canonicalPath: string,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.displayName,
    ...(product.model ? { model: product.model } : {}),
    description: product.summary,
    url: new URL(canonicalPath, origin).href,
    ...(product.thumbnail ? { image: new URL(product.thumbnail.url, origin).href } : {}),
  };
}
const xml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character] ??
      character,
  );
export function sitemapXml(urls: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...new Set(urls)].map((url) => `<url><loc>${xml(url)}</loc></url>`).join('')}</urlset>`;
}
export function sitemapUrls(
  origin: URL,
  products: Array<{
    locale: components['schemas']['Locale'];
    product: Pick<components['schemas']['ProductListItem'], 'legacyPid' | 'productId'>;
  }>,
  categories: string[],
): string[] {
  const urls: string[] = [];
  for (const locale of ['zh-CN', 'en'] as const) {
    for (const path of [
      '/',
      '/products-list',
      '/products-show',
      '/downloads',
      '/configure',
      '/compare',
      '/inquiry',
      '/selection',
    ]) {
      const url = new URL(path, origin);
      if (locale === 'en') url.searchParams.set('locale', locale);
      urls.push(url.href);
    }
    for (const categoryId of categories) {
      const url = new URL('/products-list', origin);
      url.searchParams.set('categoryId', categoryId);
      if (locale === 'en') url.searchParams.set('locale', locale);
      urls.push(url.href);
    }
  }
  for (const { locale, product } of products) {
    const url = new URL('/products-item', origin);
    url.searchParams.set('pid', product.legacyPid ?? product.productId);
    if (locale === 'en') url.searchParams.set('locale', locale);
    urls.push(url.href);
  }
  return urls;
}
