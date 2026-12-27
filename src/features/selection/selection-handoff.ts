import { adviceKey, choices, topics } from '../../lib/selection-advice';
import { hasCutoutConflict, hasModelConflict } from '../../lib/product-review';
import type { SelectionResponse } from './conversation-state';
import type { InquiryItem } from '../catalog/journey-state';
import { validQuantity } from '../catalog/journey-state';

type Requirement = SelectionResponse['context']['requirements'][number];
type Candidate = SelectionResponse['decision']['candidates'][number];

const labels: Partial<Record<Requirement['name'], [string, string]>> = {
  cutout: ['开孔', 'Cutout'],
  panelThickness: ['板厚', 'Panel thickness'],
  interface: ['接口', 'Ports'],
  interfaceCount: ['接口数量', 'Port count'],
  interfaceOption: ['接口规格', 'Port type'],
  connection: ['连接方式', 'Connection'],
  orientation: ['方向', 'Orientation'],
  cable: ['线缆', 'Cable'],
  ipRating: ['防护等级', 'IP rating'],
  voltage: ['电压', 'Voltage'],
  quantity: ['数量', 'Quantity'],
  material: ['材质', 'Material'],
  mounting: ['安装方式', 'Mounting'],
  control: ['控制方式', 'Control'],
  colors: ['颜色', 'Colours'],
  application: ['应用', 'Application'],
  environment: ['环境', 'Environment'],
  performance: ['性能', 'Performance'],
  fixedCutout: ['开孔可否更改', 'Fixed cutout'],
  tiers: ['层数', 'Tiers'],
  buzzer: ['蜂鸣器', 'Buzzer'],
  protocol: ['协议', 'Protocol'],
  coding: ['编码', 'Coding'],
  pins: ['针数', 'Pins'],
  assembly: ['组件', 'Assembly'],
  cableUse: ['线缆用途', 'Cable use'],
  ioRole: ['I/O 角色', 'I/O role'],
  ioPorts: ['I/O 接口', 'I/O ports'],
};

function description(item: Requirement, english: boolean) {
  const label = labels[item.name]?.[english ? 1 : 0];
  const value = item.value;
  if (!label || !value || item.confirmation !== 'confirmed' || /https?:\/\/|www\./i.test(value))
    return '';
  let text = value;
  if (item.name === 'fixedCutout')
    text = english ? (value === 'true' ? 'Yes' : 'No') : value === 'true' ? '不可改孔' : '可改孔';
  if (item.name === 'connection' && english)
    text = value === '母对母' ? 'Female to female' : value === '公对母' ? 'Male to female'
      : value === '公对公' ? 'Male to male' : value;
  if (item.name.startsWith('interface')) {
    const [kind, count] = value.split(':');
    const port = kind === 'ethernet' ? (english ? 'Ethernet' : '网口') : kind?.toUpperCase();
    text =
      count && count !== 'present' && count !== 'excluded' ? port + ' × ' + count : (port ?? '');
    if (kind === 'ethernetCategory' && count) text = count;
  }
  if (value === 'excluded' || value.endsWith(':excluded'))
    text = (english ? 'Exclude ' : '排除') + (value === 'excluded' ? label : text);
  if (item.unit && !text.toLowerCase().endsWith(item.unit.toLowerCase())) text += ' ' + item.unit;
  return label + ' ' + text;
}

export function selectionName(product: Candidate['product']) {
  // The name may contain a variant suffix missing from the series-level model.
  const { model, displayName } = product;
  const variant = displayName.toLowerCase().startsWith(model.toLowerCase()) &&
    /^(?:\d|-|[AB]{2}|\(MSDD)/i.test(displayName.slice(model.length));
  return !model || variant ? displayName : model;
}

export function eligibleCandidates(response: SelectionResponse) {
  return response.decision.candidates.filter(
    ({ product, match }) =>
      match !== 'unmet' &&
      !hasModelConflict(product.legacyPid ?? '') && !hasCutoutConflict(product.model) &&
      !response.decision.engineeringResults.some(
        (check) =>
          (check.modelRef.toUpperCase() === product.model.toUpperCase() || check.modelRef === product.productId) &&
          (check.comparison === 'unmet' || check.comparison === 'conflict'),
      ),
  );
}

// A quotation may ask for clarification. Direct purchase needs a usable model
// and no unresolved check for the selected configuration.
export function canOfferPurchase(response: SelectionResponse, productId: string) {
  const item = eligibleCandidates(response).find(c => c.product.productId === productId);
  if (!item?.product.model.trim() || item.match !== 'exact' ||
      response.decision.candidates.length !== 1 || response.decision.followupQuestions.length)
    return false;
  return !response.decision.engineeringResults.some(check =>
    (check.modelRef === productId || check.modelRef.toUpperCase() === item.product.model.toUpperCase()) &&
    check.comparison !== 'satisfied',
  );
}

// Only carry active structured values. Past messages may contain rejected models or stale dimensions.
export function enquiryNote(
  response: SelectionResponse,
  selected: Candidate | undefined,
  english: boolean,
  forList = false,
) {
  const topic = adviceKey(response.decision.ruleId);
  const model = selected?.product.model;
  const scoped = response.context.requirements.filter(
    (item) =>
      !item.modelRef ||
      item.modelRef.toUpperCase() === model?.toUpperCase() ||
      (!model &&
        response.context.requestedModels.length === 1 &&
        ['cutout', 'panelThickness'].includes(item.name)),
  );
  const current = new Map<string, Requirement>();
  for (const item of scoped) {
    const key = [
      'interface',
      'interfaceCount',
      'interfaceOption',
      'environment',
      'performance',
    ].includes(item.name)
      ? item.name + '/' + item.value?.split(':')[0]
      : item.name;
    const prior = current.get(key);
    if (!prior || item.sourceTurn >= prior.sourceTurn) current.set(key, item);
  }
  const fields = [...current.values()].filter(item => {
    if (forList && !['interface','interfaceCount','interfaceOption','ipRating','connection',
      'cable','material','cutout','panelThickness','orientation','environment'].includes(item.name)) return false;
    return item.name !== 'interface' || !current.has('interfaceCount/' + item.value);
  });
  const missing = fields
    .filter((item) => item.confirmation === 'unknown')
    .map((item) => labels[item.name]?.[english ? 1 : 0])
    .filter(Boolean);
  const reviewLabels: Record<string, string> = {
    netWeight: english ? 'Net weight' : '净重',
    temperature: english ? 'Operating temperature' : '工作温度',
    includedItems: english ? 'Included items' : '随附配件',
    connection: english ? 'Connector pairing' : '接口公母',
    panelThickness: english ? 'Panel thickness' : '板厚',
    cutout: english ? 'Cutout' : '开孔',
    ipRating: english ? 'IP rating' : '防护等级',
    orientation: english ? 'Cable exit direction' : '出线方向',
  };
  for (const check of response.decision.engineeringResults) {
    if (selected && check.modelRef !== selected.product.productId &&
        check.modelRef.toUpperCase() !== model?.toUpperCase()) continue;
    const label = reviewLabels[check.ruleId];
    if (label && ['unknown','conflict'].includes(check.comparison) && !missing.includes(label))
      missing.push(label);
  }
  if (forList && !fields.length && !missing.length) return '';
  const conditions = fields.map((item) => description(item, english)).filter(Boolean);
  const reference = !selected && !forList && response.context.requestedModels.length === 1 &&
    response.decision.candidates.length === 1 &&
    response.decision.engineeringResults.some(c => c.comparison === 'unmet' || c.comparison === 'conflict');
  return [
    !forList && topic && (english ? '[Selection review] ' + topic : '【选型待核】' + topics[topic]),
    !forList && !topic && !response.decision.candidates.length && (english ? '[Selection review] No match' : '【选型待核】未匹配'),
    topic && response.context.requestedModels.join(' / '),
    selected && (english ? 'Model to verify · ' : '意向型号（待核对） · ') + selectionName(selected.product),
    reference && (english ? 'Reference only, please reselect · ' : '原型号仅供参考，请重新选型 · ') +
      response.context.requestedModels[0],
    conditions.join(english ? ', ' : '，'),
    missing.length
      ? (english ? 'Please check · ' : '待核对 · ') + missing.join(english ? ', ' : '、')
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function guidanceOptions(response: SelectionResponse | undefined, english: boolean) {
  const prompt = response?.decision.followupQuestions[0] ?? '';
  if (Object.hasOwn(choices, prompt)) return choices[prompt]!;
  const requirements = response?.context.requirements ?? [];
  const known = (name: Requirement['name']) =>
    requirements.some(
      (item) => item.name === name && item.confirmation === 'confirmed' && item.value,
    );
  if (!response)
    return english
      ? ['1 Ethernet port', '2 Ethernet ports and 1 USB port', '1 HDMI port']
      : ['1 个网口', '2 个网口和 1 个 USB 接口', '1 个 HDMI 接口'];
  if (/母对母|公对母|female to female|male to female/i.test(prompt))
    return known('connection')
      ? []
      : english
        ? ['Female to female', 'Male to female']
        : ['母对母', '公对母'];
  if (/超五类|CAT5E/i.test(prompt))
    return requirements.some(
      (item) =>
        item.name === 'interfaceOption' &&
        /cat[56]/i.test(item.value ?? '') &&
        item.confirmation === 'confirmed',
    )
      ? []
      : /CAT5E.*CAT6A/i.test(prompt) ? ['CAT5E', 'CAT6A'] : ['CAT5E', 'CAT6', 'CAT6A'];
  if (/开孔尺寸|孔径|cutout size/i.test(prompt))
    return known('cutout')
      ? []
      : english
        ? ['Cutout 22 mm', 'Cutout 22.5 mm', 'Cutout 30 mm', 'Cutout unknown']
        : ['开孔 22 mm', '开孔 22.5 mm', '开孔 30 mm', '开孔待确认'];
  if (/实际板厚|panel thickness/i.test(prompt))
    return known('panelThickness')
      ? []
      : english
        ? ['Panel thickness 2 mm', 'Panel thickness 3 mm', 'Panel thickness unknown']
        : ['板厚 2 mm', '板厚 3 mm', '板厚待确认'];
  if (/哪种接口及数量|interface types and port counts/i.test(prompt) && !known('interface'))
    return guidanceOptions(undefined, english);
  return [];
}

export function listURL(
  items: InquiryItem[],
  selected: Candidate,
  locale: string,
  releaseId: string,
  quantity?: string | null,
) {
  const id = selected.product.legacyPid ?? selected.product.productId;
  const ids = items.map((item) => item.pid);
  if (!ids.includes(id)) {
    if (ids.length >= 20) return null;
    ids.push(id);
  }
  const params = new URLSearchParams({ ids: ids.join(','), locale, releaseId });
  const requested = validQuantity(quantity ?? '');
  if (requested) params.set('quantities', ids.map(pid =>
    pid === id ? requested : items.find(item => item.pid === pid)?.quantity ?? 1).join(','));
  return '/inquiry?' + params;
}
