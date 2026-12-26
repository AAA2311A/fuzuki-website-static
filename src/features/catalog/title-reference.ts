import type { Catalog } from '../../lib/local-request';
import { catalogLink, filterNames, productLink } from './product-navigation';

type Search = { q: string } & Partial<Record<(typeof filterNames)[number], string>>;
const titleKey = (text: string) => text.normalize('NFKC').trim().toLowerCase();

// 仅在零结果时提供同名资料入口。商品标题不能证明规格匹配。
export function emptySearchTitleLink(catalog: Catalog, search: Search) {
  const title = titleKey(search.q);
  if (!title || filterNames.some((name) => search[name])) return;
  const rows = catalog.rows.filter(({ product }) => titleKey(product.displayName) === title);
  if (rows.length !== 1) return;

  const { product } = rows[0]!;
  const { locale, releaseId } = catalog;
  const english = locale === 'en';
  const from = catalogLink({ q: search.q, locale });
  const link = document.createElement('a');
  link.href = productLink(product.legacyPid ?? product.productId, locale, releaseId, from);
  link.className = 'catalog-title-link block break-words rounded-lg bg-[var(--site-soft)] p-3 text-sm text-[var(--site-ink)]';
  const name = document.createElement('strong');
  name.textContent = product.displayName;
  const note = document.createElement('span');
  note.className = 'block text-[var(--site-muted)]';
  note.textContent = english ? 'Only the name matches. Confirm the specifications.' : '仅商品名一致，规格仍需确认。';
  const action = document.createElement('span');
  action.className = 'font-semibold text-[var(--site-accent)] underline';
  action.textContent = english ? 'View product by name →' : '按商品名查看原商品 →';
  link.append(name, note, action);
  return link;
}
