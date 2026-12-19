import type { components } from '@fuzuki/api-client/public';
import { displayTerm } from './presentation';

export const comparisonFields = [
  'brand',
  'interfaces',
  'connection',
  'orientation',
  'cable',
  'cutout',
  'cutoutWidthMm',
  'cutoutHeightMm',
  'cutoutDiameterMm',
  'maxPanelThicknessMm',
  'mounting',
  'material',
  'ipRating',
] as const;
export function specificationLabel(name: string, locale: string): string {
  const labels: Record<string, [string, string]> = {
    brand: ['品牌', 'Brand'],
    interfaces: ['接口', 'Interfaces'],
    connection: ['接口组合', 'Connector pairing'],
    orientation: ['方向', 'Orientation'],
    cable: ['线缆', 'Cable'],
    cutout: ['标注开孔', 'Stated cutout'],
    cutoutWidthMm: ['开孔宽度', 'Cutout width'],
    cutoutHeightMm: ['开孔高度', 'Cutout height'],
    cutoutDiameterMm: ['开孔直径', 'Cutout diameter'],
    maxPanelThicknessMm: ['安装板厚上限', 'Maximum panel thickness'],
    mounting: ['安装方式', 'Mounting'],
    material: ['材质', 'Material'],
    ipRating: ['标注防护等级', 'Stated IP rating'],
  };
  return labels[name]?.[locale === 'en' ? 1 : 0] ?? name;
}
type SpecificationFact = NonNullable<
  components['schemas']['Specifications'][keyof components['schemas']['Specifications']]
>;
export function specificationValue(fact: SpecificationFact | undefined, locale: string): string {
  if (fact?.verification === 'conflict')
    return locale === 'en' ? 'Check with engineering' : '请联系技术确认';
  if (!fact || fact.value === null)
    return locale === 'en' ? 'Not stated · to confirm' : '未标注 · 待确认';
  if (fact.displayLabel) return fact.displayLabel;
  const value = [fact.value]
    .flat()
    .map((item) => displayTerm(String(item), locale))
    .join(' / ');
  return value + (fact.unit && !value.endsWith(fact.unit) ? ' ' + fact.unit : '');
}
export function comparisonState(
  facts: Array<SpecificationFact | undefined>,
): 'same' | 'different' | 'unconfirmed' {
  if (facts.some((fact) => !fact || fact.value === null || fact.verification !== 'reviewed'))
    return 'unconfirmed';
  return new Set(facts.map((fact) => JSON.stringify(fact?.value))).size > 1 ? 'different' : 'same';
}
