import { catalogLink, filterNames, type catalogQuery } from './product-navigation';
import { displayTerm } from './presentation';

type Query = ReturnType<typeof catalogQuery>;

export function catalogFilters(query: Query, releaseId?: string) {
  const english = query.locale === 'en';
  const categories = [
    { value: '', label: english ? 'All' : '全部' },
    { value: 'panel', label: english ? 'Panels' : '前置面板' },
    { value: 'adapter', label: english ? 'Adapters' : '转接器' },
    { value: 'wire', label: english ? 'Cables' : '线束' },
    { value: 'other', label: english ? 'Other' : '配件' },
  ];
  const labels = {
    categoryId: english ? 'Category' : '产品类别',
    cutout: english ? 'Cutout' : '开孔尺寸',
    interface: english ? 'Interface' : '接口',
    material: english ? 'Material' : '材质',
    mounting: english ? 'Mounting' : '安装方式',
  };
  const active = { ...query, q: query.q.trim() ? query.q : '' };
  const parameters = filterNames.filter((name) => name !== 'categoryId' && query[name]);
  const chips = (['q', ...filterNames] as const)
    .filter((name) => active[name])
    .map((name) => {
      const value = active[name];
      const term = name === 'categoryId'
        ? categories.find((item) => item.value === value)?.label ?? value
        : name === 'q' ? value : filterTerm(name, value, query.locale);
      const field = name === 'q' ? (english ? 'Keyword' : '关键词') : labels[name];
      const prefix = name === 'cutout' ? (english ? 'Cutout ' : '开孔 ')
        : name === 'interface' ? (english ? 'Port ' : '接口 ') : '';
      return {
        text: prefix + term,
        remove: (english ? 'Remove filter: ' : '移除条件：') + field + ' ' + term,
        href: catalogLink({ ...active, releaseId, [name]: '', page: 1 }),
      };
    });
  const documents = active.q
    ? '/downloads?' + new URLSearchParams({ model: active.q, locale: query.locale }) + '#cad-documents'
    : undefined;
  return { categories, labels, chips, documents, parameterCount: parameters.length };
}

export function filterTerm(name: (typeof filterNames)[number], value: string, locale: Query['locale']) {
  if (name === 'cutout' && value.endsWith('mm'))
    return value.replace(/x/g, ' × ').replace(/\s*mm$/, ' mm');
  return displayTerm(value, locale);
}
