import type { ComponentProps } from 'react';

export function Link({
  to,
  locale,
  ...props
}: Omit<ComponentProps<'a'>, 'href'> & { to: string; locale: string }) {
  const target = new URL(to, 'https://fuzuki.cn');
  if (!target.searchParams.has('locale')) target.searchParams.set('locale', locale);
  return <a {...props} href={target.pathname + target.search + target.hash} />;
}
