const terms: Record<string, [string, string]> = {
  aluminum: ['铝', 'Aluminium'],
  aluminium: ['铝', 'Aluminium'],
  plastic: ['塑料', 'Plastic'],
  steel: ['钢', 'Steel'],
  panel: ['面板安装', 'Panel mounting'],
  screw: ['螺钉安装', 'Screw mounting'],
  'din-rail': ['导轨安装', 'DIN rail mounting'],
  ethernet: ['以太网', 'Ethernet'],
  usb: ['USB', 'USB'],
  single: ['单件', 'Single unit'],
  'pack-10': ['十件包装', 'Pack of ten'],
  'panel-connectors': ['面板连接器', 'Panel connectors'],
  adapter: ['接口转接器', 'Interface adapters'],
  wire: ['连接线缆', 'Cables'],
  other: ['其他配件', 'Other accessories'],
  metal: ['金属', 'Metal'],
  rail: ['导轨安装', 'Rail mounting'],
  plug: ['直插连接', 'Plug connection'],
  cable: ['线缆安装', 'Cable mounting'],
  power: ['电源', 'Power'],
  video: ['视频', 'Video'],
  serial: ['串行接口', 'Serial'],
  optical: ['光纤', 'Optical'],
  audio: ['音频', 'Audio'],
  unmarked: ['未标注', 'Not stated'],
};

export function displayTerm(value: string, locale: string): string {
  return terms[value.toLowerCase()]?.[locale === 'en' ? 1 : 0] ?? value;
}

export function categoryLabel(value: string, locale: string): string {
  if (value === 'panel') return locale === 'en' ? 'Combination panels' : '前置组合面板';
  return displayTerm(value, locale);
}

export function fileDescription(mimeType: string, byteSize: number, locale: string): string {
  const formats: Record<string, string> = {
    'application/pdf': 'PDF',
    'image/svg+xml': 'SVG',
    'image/png': 'PNG',
    'image/jpeg': 'JPEG',
    'application/zip': 'ZIP',
    'application/dxf': 'DXF',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel',
  };
  const size =
    byteSize < 1024
      ? `${byteSize} B`
      : byteSize < 1024 * 1024
        ? `${(byteSize / 1024).toFixed(1)} KB`
        : `${(byteSize / 1024 / 1024).toFixed(1)} MB`;
  return `${formats[mimeType] ?? (locale === 'zh-CN' ? '文件' : 'File')} · ${size}`;
}
