import type { components } from '@fuzuki/api-client/public';
import { productLink } from './product-navigation';
import { comparisonFields, comparisonState, specificationLabel, specificationValue } from './specification-view';

type Product = components['schemas']['ProductDetail'];
const fields = comparisonFields.filter(field =>
  !['cutoutWidthMm', 'cutoutHeightMm', 'cutoutDiameterMm'].includes(field),
);

export function comparisonRows(products: Product[], locale: string) {
  const en = locale === 'en';
  return fields.map(field => {
    const label = field === 'cutout' ? (en ? 'Cutout' : '开孔尺寸')
      : field === 'orientation' ? (en ? 'Orientation' : '接口方向')
      : field === 'cable' ? (en ? 'Cable length' : '线长')
      : specificationLabel(field, locale);
    const facts = products.map(product => product.specifications[field]);
    const state = comparisonState(facts);
    const badge = state === 'different' ? (en ? 'Different' : '有差异')
      : state === 'unconfirmed' ? (en ? 'Unconfirmed' : '有待确认项') : '';
    return { field, label, facts, state, badge };
  });
}

export function filterComparison(rows: NodeListOf<HTMLTableRowElement>, onlyDifferences: boolean) {
  let visible = 0;
  for (const row of rows) {
    row.hidden = onlyDifferences && row.dataset.comparisonState === 'same';
    if (!row.hidden) visible++;
  }
  return visible;
}

export function comparisonLinks(products: Product[], locale: string, releaseId: string) {
  const ids = products.map(product => product.legacyPid ?? product.productId);
  const path = (keep: string[]) =>
    '/compare?' + new URLSearchParams({ locale, releaseId, ids: keep.join(',') });
  return { share: path(ids), remove: ids.map(id => path(ids.filter(pid => pid !== id))) };
}

export function comparisonSummary(
  products: Product[], rows: ReturnType<typeof comparisonRows>, locale: string,
  releaseId: string, origin: string | URL,
) {
  const en = locale === 'en';
  const parts = [en ? 'FUZUKI product comparison' : '富崎 FUZUKI · 产品对比'];
  const numbered = products.length > 1;
  const marker = (index: number) => numbered ? `[${index + 1}] ` : '';
  const line = (row: typeof rows[number]) => row.label + (en ? ': ' : '：') +
    row.facts.map((fact, i) => marker(i) + specificationValue(fact, locale)).join(' / ');
  parts.push(products.map((product, i) => marker(i) + product.displayName).join('\n'));
  const links = products.map((product, i) => {
    const href = new URL(productLink(product.legacyPid ?? product.productId, locale, releaseId), origin);
    return marker(i) + href.href;
  });
  if (numbered) {
    for (const state of ['different', 'unconfirmed']) {
      const group = rows.filter(row => row.state === state);
      if (group.length) parts.push([group[0]?.badge, ...group.map(line)].join('\n'));
    }
    parts.push([en ? 'Product details' : '产品详情', ...links].join('\n'));
  } else {
    parts.push(...links, rows.map(line).join('\n'));
  }
  parts.push(en
    ? 'Confirm actual cutout, panel thickness, connector suffix, mounting space and protection conditions. Similar specifications do not establish interchangeability.'
    : '待确认：实际开孔、板厚、接口后缀、安装空间与防护成立条件。参数接近不代表可互换。');
  return parts.join('\n\n');
}
