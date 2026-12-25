// Use reviewed public product IDs. Some USB and 90° entries have no model field.
export const guides = {
  termination: '水晶头还是针刺接线？',
  clearance: '直出和 90° 侧出怎么选？',
  usb: '背面接 USB 扁口还是方口？',
  flats: '止转孔的两条平边怎么量？',
  thickness: '6 mm 厚的门板选哪款？',
  mounting: '矩形窗口和两个螺丝孔怎么量？',
  plc: 'M0111 三个接口分别在哪里？',
  'six-ports': 'W06000 六网口正背面对照',
} as const;
export type Guide = keyof typeof guides;

export const guideUrl = (key: Guide) => '/selection-references/guides/' + key + '.webp';

const byProduct: Record<string, readonly Guide[]> = {
  '3af0d3b29b2ea3edf34742e0eb491844': ['termination', 'mounting'],
  '1106b2b4bfff6854034f733512e194e5': ['termination', 'mounting'],
  '31896bf66ec695ff3bda18b96615a6f5': ['mounting'],
  'f01bdce78a55039cc3ff9f4d66745449': ['clearance', 'mounting'],
  '7306b8437ce1669015dd0ae982cb5199': ['clearance', 'mounting'],
  'feb1e99ac01dac2c2a2c0fb8b6b3139f': ['usb', 'mounting'],
  '43ec8d6dd33acb0e124bc47b085e9ff3': ['usb', 'mounting'],
  '46dafa093a4b42091edcfa2a474189ae': ['flats'],
  '29fd01c795130e9a70e0cef1ea52a199': ['flats'],
  'fc0ea3f0dca0222b71c4397e231f450d': ['thickness'],
  '3057c25bce86f108fe061de532ec8aab': ['thickness'],
  'a1a87872f345bd93bf3f9c63e721a2b7': ['plc'],
};
export function productGuides(id: string, locale: string): readonly Guide[] {
  return locale === 'zh-CN' && Object.hasOwn(byProduct, id) ? byProduct[id]! : [];
}

export const byCutout = {
  MSDD228: ['flats'], MSDD90401S: ['thickness'], MSDD08: ['mounting', 'clearance'],
} as const satisfies Record<string, readonly Guide[]>;
