export type PanelDraft = {
  frame: string;
  fixed: string;
  width: string;
  height: string;
  thickness: string;
  network: string;
  usb: string;
  power: string;
  networkType: string;
  usbType: string;
  voltage: string;
  protection: string;
  quantity: string;
  layout: string;
  notes: string;
};
export const PANEL_SPECS = {
  K: { width: 52.5, height: 90.5, source: '/selection-references/fuzuki-2026/page-10.webp' },
  P: { width: 55, height: 90.5, source: '/selection-references/fuzuki-2026/page-07.webp' },
} as const;

export const emptyPanelDraft: PanelDraft = {
  frame: 'undecided',
  fixed: 'unknown',
  width: '',
  height: '',
  thickness: '',
  network: '1',
  usb: '0',
  power: '0',
  networkType: 'unknown',
  usbType: 'unknown',
  voltage: '',
  protection: '',
  quantity: '1',
  layout: 'network-usb-power',
  notes: '',
};
export function panelErrors(draft: PanelDraft): string[] {
  const errors: string[] = [];
  if (
    ['network', 'usb', 'power'].some(
      (key) =>
        !/^\d+$/.test(draft[key as keyof PanelDraft]) ||
        Number(draft[key as keyof PanelDraft]) > 20,
    )
  )
    errors.push('counts');
  else if (Number(draft.network) + Number(draft.usb) + Number(draft.power) === 0)
    errors.push('empty');
  if (!/^[1-9]\d{0,5}$/.test(draft.quantity) || Number(draft.quantity) > 100000)
    errors.push('quantity');
  if (
    ['width', 'height', 'thickness'].some((key) => {
      const value = draft[key as keyof PanelDraft];
      return (
        value !== '' &&
        (!/^\d+(?:\.\d+)?$/.test(value) || Number(value) <= 0 || Number(value) > 10000)
      );
    })
  )
    errors.push('dimensions');
  return errors;
}
export function panelSummary(draft: PanelDraft, english = false): string {
  const unknown = english ? 'To confirm' : '待确认';
  const frame =
    draft.frame === 'undecided'
      ? unknown
      : draft.frame === 'custom'
        ? english
          ? 'Custom / to confirm'
          : '定制／待确认'
        : draft.frame;
  const fixed =
    {
      unknown,
      fixed: english ? 'Cannot change the hole' : '已有开孔不能修改',
      changeable: english ? 'Hole may be changed' : '开孔可以调整',
    }[draft.fixed] || unknown;
  const lines = english
    ? [
        'FUZUKI combination panel requirements (for technical review)',
        `Series: ${frame}`,
        `Existing cutout W × H: ${draft.width || unknown} × ${draft.height || unknown} mm`,
        `Panel thickness: ${draft.thickness || unknown} mm; ${fixed}`,
        `Ethernet: ${draft.network}; category: ${draft.networkType === 'unknown' ? unknown : draft.networkType}`,
        `USB: ${draft.usb}; type: ${draft.usbType === 'unknown' ? unknown : draft.usbType}`,
        `Power: ${draft.power}; voltage / socket standard: ${draft.voltage || unknown}`,
        `Protection requirement: ${draft.protection || unknown}`,
        `Panel quantity: ${draft.quantity}`,
        `Preferred order: ${draft.layout === 'power-network-usb' ? 'Power / Ethernet / USB' : 'Ethernet / USB / Power'}`,
        `Notes: ${draft.notes || 'None'}`,
        'Layout and counts are requirements only, not a confirmed manufacturable configuration. Confirm cutout, depth, spacing, exact connectors and final drawing before ordering.',
        'https://fuzuki.cn/configure',
      ]
    : [
        '富崎组合面板需求（交技术核对）',
        `系列：${frame}`,
        `现有开孔 宽×高：${draft.width || unknown} × ${draft.height || unknown} mm`,
        `安装板厚：${draft.thickness || unknown} mm；${fixed}`,
        `网口：${draft.network}个；类别：${draft.networkType === 'unknown' ? unknown : draft.networkType}`,
        `USB：${draft.usb}个；类型：${draft.usbType === 'unknown' ? unknown : draft.usbType}`,
        `电源：${draft.power}个；电压／插座制式：${draft.voltage || unknown}`,
        `防护要求：${draft.protection || unknown}`,
        `面板数量：${draft.quantity}`,
        `排列意向：${draft.layout === 'power-network-usb' ? '电源／网口／USB' : '网口／USB／电源'}`,
        `备注：${draft.notes || '无'}`,
        '以上为需求，不代表已经确认可制造。订货前需核对开孔、后方深度、接口间距、完整接口型号及最终图纸。',
        'https://fuzuki.cn/configure',
      ];
  return lines.join('\n');
}
const xml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      (
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }) as Record<
          string,
          string
        >
      )[character] as string,
  );
export function panelSketch(draft: PanelDraft, english = false): string {
  const ordered: Array<'network' | 'usb' | 'power'> =
    draft.layout === 'power-network-usb'
      ? ['power', 'network', 'usb']
      : ['network', 'usb', 'power'];
  const names = { network: 'RJ45', usb: 'USB', power: english ? 'Power' : '电源' };
  const counts = ordered.map((key) =>
    Math.max(0, Math.min(20, parseInt(draft[key as keyof PanelDraft]) || 0)),
  );
  const labels = ordered
    .flatMap((key) =>
      Array.from(
        { length: Math.max(0, Math.min(20, parseInt(draft[key]) || 0)) },
        () => names[key],
      ),
    )
    .slice(0, 12);
  const total = counts.reduce((sum, value) => sum + value, 0);
  const cells = labels
    .map((label, index) => {
      const x = 40 + (index % 4) * 116,
        y = 76 + Math.floor(index / 4) * 76;
      return `<g><rect x="${x}" y="${y}" width="94" height="56" rx="8" fill="#edf5ef" stroke="#629b74"/><text x="${x + 47}" y="${y + 34}" text-anchor="middle" font-size="14" fill="#244c32">${xml(label)}</text></g>`;
    })
    .join('');
  const title = english ? 'Requirement sketch · not to scale' : '需求布局示意 · 非比例加工图';
  const subtitle = english
    ? `${total} requested connectors; exact layout to confirm`
    : `共需求 ${total} 个接口；实际布局待技术确认`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 355" role="img" aria-label="${xml(title)}"><rect x="16" y="50" width="488" height="265" rx="16" fill="#fff" stroke="#7c9e87" stroke-width="2"/><text x="260" y="28" text-anchor="middle" font-size="17" fill="#244c32">${xml(title)}</text>${cells}<text x="260" y="338" text-anchor="middle" font-size="13" fill="#466751">${xml(subtitle)}${total > 12 ? (english ? ' (first 12 shown)' : '（仅画出前12个）') : ''}</text></svg>`;
}
