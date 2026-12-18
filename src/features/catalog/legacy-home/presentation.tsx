import React, { createContext, useContext } from 'react';
import zh from './locales/zh-CN';
import en from './locales/en-US';
export const LocaleContext = createContext('zh-CN');
export function useIntl() {
  const locale = useContext(LocaleContext);
  const entries: Record<string, string> = locale === 'en' ? en : zh;
  return { locale, formatMessage: ({ id }: { id: string }) => entries[id] ?? id };
}
export function Link({
  to,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const locale = useContext(LocaleContext);
  const url = new URL(to, 'https://fuzuki.invalid');
  if (locale === 'en') url.searchParams.set('locale', 'en');
  else if (url.pathname === '/global') url.searchParams.set('locale', 'zh-CN');
  return (
    <a href={url.pathname + url.search + url.hash} {...props}>
      {children}
    </a>
  );
}
const motionKeys = [
  'initial',
  'whileInView',
  'transition',
  'viewport',
  'whileHover',
  'animate',
  'exit',
  'variants',
] as const;
type MotionProps = React.HTMLAttributes<HTMLDivElement> &
  Partial<Record<(typeof motionKeys)[number], unknown>>;
function MotionDiv(props: MotionProps) {
  const attributes = { ...props };
  for (const key of motionKeys) delete attributes[key];
  return <div {...attributes} />;
}
export const motion = { div: MotionDiv };
