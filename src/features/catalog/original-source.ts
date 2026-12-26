import { readFileSync } from 'node:fs';
import { specialistSites } from './legacy-home/specialist-sites';

// 仅在静态构建时读取专题，浏览器只需要标准品牌和订货号。
const site = specialistSites.find(({ id }) => id === 'crossref');
if (!site) throw new Error('Missing cross-reference site');
const source = readFileSync('public/crossref/catalogue.js', 'utf8');
const { original }: { original: { brand: string; code: string }[] } = JSON.parse(
  source.replace(/^\s*window\.catalogue\s*=\s*/, '').replace(/;\s*$/, ''),
);
const codes: Record<string, string[]> = {};
for (const { brand, code } of original) (codes[brand] ??= []).push(code);

export const originalSource = { href: site.href, codes };
