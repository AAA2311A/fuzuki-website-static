import type { components } from '@fuzuki/api-client/public';
import type { LegacySource } from './conversation-state';

export type SourceCard = {
  id: string;
  title: string;
  href?: string;
  excerpt: string;
  page?: string;
  status: string;
};
export function sourceHref(value: string | undefined): string | undefined {
  if (!value || [...value].some((character) => character.charCodeAt(0) <= 32 || character === '\\'))
    return;
  if (/^\/(?!\/)/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}
export function sourceCard(source: components['schemas']['CatalogEvidence']): SourceCard {
  return {
    id: source.evidenceId,
    title: source.title,
    href: sourceHref(source.url),
    excerpt: source.excerpt,
    page: source.page?.toString(),
    status: source.verification,
  };
}
export function legacySourceCard(source: LegacySource): SourceCard {
  return {
    id: source.id,
    title: source.title,
    href: sourceHref(source.url),
    excerpt: source.excerpt ?? '',
    page: source.page?.toString(),
    status: 'legacy',
  };
}
