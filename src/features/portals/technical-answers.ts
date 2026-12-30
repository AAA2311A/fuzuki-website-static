// Bilingual, public, reviewed-by-scope copy. Keep distinct suffixes separate.
export const groups = {
  mounting: ['安装开孔', 'Mounting'],
  selection: ['产品选型', 'Selection'],
  use: ['应用方案', 'Applications'],
  checks: ['技术疑难', 'Troubleshooting'],
  retrofit: ['替代选型', 'Retrofits'],
} as const;

export const models = {
  'MSDD226-3m': 'cb27e8fb4538577c07a58a97002da719',
  'MSDD226-5m': '7948984f14a5e131279204f617747168',
  'MSDD228-CAT5E': '46dafa093a4b42091edcfa2a474189ae',
  'MSDD228-CAT6': '29fd01c795130e9a70e0cef1ea52a199',
  'MSDD228M-CAT6': '0d57a0a3e91a42a321f890515ecf85c6',
  'MSDD90401S-CAT5E': 'fc0ea3f0dca0222b71c4397e231f450d',
  'MSDD08-CAT5E': '3af0d3b29b2ea3edf34742e0eb491844',
  'MSDD08-CAT6A': 'f01bdce78a55039cc3ff9f4d66745449',
  'MSDD08-CAT6A-90': '7306b8437ce1669015dd0ae982cb5199',
  M0111: 'a1a87872f345bd93bf3f9c63e721a2b7',
  M0101: '6cee7f5ef7b0fdb67a82211d1f189b94',
} as const;

type Copy = [question: string, answer: string, check: string];
type Entry = {
  id: string;
  group: keyof typeof groups;
  subject: string;
  keywords: string;
  products: (keyof typeof models)[];
  drawing?: boolean;
  zh: Copy;
  en: Copy;
};

export const answers: Entry[] = [
  {
    id: 'button-hole', group: 'retrofit', subject: 'MSDD228', keywords: '22孔 22mm 按钮孔 22.5毫米 改造 以太网 switch',
    products: ['MSDD228-CAT5E', 'MSDD228-CAT6'],
    zh: [
      '柜门原来装按钮的「22 孔」，能直接换网口吗？',
      '先量实际孔径。若是 Ø22.5 mm 圆孔，可先对照富崎 MSDD228-CAT5E 的 RJ45 网口安装图。仅凭「22 孔」或 M22 螺纹标记不能确定能否直接替换。',
      '有止转平边时，量两平边的间距。MSDD228-CAT5E 图示为 17 mm，MSDD228-CAT6 的两份图纸标注不一致，需按供货版本确认平边间距与公差后再加工。再核对板厚和关门后的插头空间。',
    ],
    en: [
      'Can I replace a 22 mm pushbutton with an RJ45 port?',
      'Measure the opening first. For a round Ø22.5 mm cutout, check the FUZUKI MSDD228-CAT5E RJ45 mounting drawing. Neither a nominal 22 mm designation nor an M22 thread marking establishes fit.',
      'For an anti-rotation opening, measure across the flats. The MSDD228-CAT5E drawing shows 17 mm but MSDD228-CAT6 drawings disagree. Confirm the supplied revision and tolerance before machining. Check panel thickness and plug clearance with the door closed.',
    ],
  },
  {
    id: 'panel-6mm', group: 'mounting', subject: 'MSDD90401S', keywords: '6毫米 厚度 30毫米 穿板 30孔 30mm网口 网线 RJ45',
    products: ['MSDD90401S-CAT5E'],
    zh: [
      '电柜门板厚 6 mm，哪种网口能装？',
      '若实测净孔为 Ø30 mm，且超五类满足需求，可核对富崎现款 MSDD90401S-CAT5E。它的安装板厚上限是 6 mm。MSDD90401S-CAT6A 上限为 5 mm，不能用于 6 mm 门板。',
      '量好喷涂后的实际厚度，含公差不能超限。CAT5E 旧版图上标的是 5 mm，加工前请按本批供货的工程签核图确认。',
    ],
    en: [
      'Which RJ45 port fits a 6 mm cabinet door?',
      'For a measured Ø30 mm cutout and a Cat 5e connection, check the current FUZUKI MSDD90401S-CAT5E. It accepts panels up to 6 mm thick. MSDD90401S-CAT6A has a 5 mm limit and cannot fit a 6 mm door.',
      'Include the coating and tolerance in the finished thickness. Older CAT5E drawings show 5 mm. Verify the approved drawing for your batch before machining.',
    ],
  },
  {
    id: 'rear-clearance', group: 'use', subject: 'RJ45 · 90°', keywords: '柜门背后 预留 安装深度 后部空间 直通 弯头 直头 90度 侧出线 线槽 depth right angle',
    products: ['MSDD08-CAT6A', 'MSDD08-CAT6A-90'],
    zh: [
      '柜门背后空间很小，怎么选择网口？',
      '关门时网线容易顶到线槽，先量门板内侧到最近障碍物的净距。直通款要放得下座体、插入后的水晶头和尾套，还要留出网线弯曲的空间。',
      '如果深度不足，可比较 90° 侧出线款。量出侧面到线槽的距离，核对出线方向、网线允许的弯曲半径和门的开合行程。选型时保持网络类别一致。',
    ],
    en: [
      'How much rear clearance do I need for an RJ45 port near a wiring duct?',
      'Measure from the inner face of the closed door to the nearest obstruction. Allow room for the connector body, the fitted plug and boot, and the cable bend.',
      'If depth is tight, compare a 90° side exit of the required Ethernet category. Check the side clearance, exit direction, minimum cable bend radius and full door travel.',
    ],
  },
  {
    id: 'rectangle', group: 'mounting', subject: 'MSDD08', keywords: '长方形 方孔 安装孔距 固定 螺丝孔 18.3x22.9 29mm rectangular mounting holes',
    products: ['MSDD08-CAT5E'], drawing: true,
    zh: [
      '矩形窗口已经开好，为什么 MSDD08 网口还固定不了？',
      '矩形孔宽 18.3 mm、高 22.9 mm 时，可对照富崎 MSDD08 系列。固定网口还需要上下各一个 Ø4 mm 安装孔。两个安装孔的中心距是 29 mm。',
      '按图核对两孔中心，另查实际型号的板厚和后端尺寸。MSDD08 系列共用面板开孔图，KMSDD08 另查。',
    ],
    en: [
      'Why won’t my MSDD08 fit an existing rectangular cutout?',
      'The FUZUKI MSDD08 requires an opening 18.3 mm wide by 22.9 mm high plus two Ø4 mm mounting holes, one above and one below. Their centres are 29 mm apart.',
      'Check the hole centres on the drawing. Verify panel thickness and body depth for your variant. This common cutout applies to MSDD08 only. Check KMSDD08 separately.',
    ],
  },
  {
    id: 'plc', group: 'use', subject: 'M0111', keywords: '不打开电柜 前置接口面板 维护 调试口 串口 通信 电脑 service panel commissioning',
    products: ['M0111'],
    zh: [
      '不打开电柜，怎么连接 PLC 调试？',
      '可把 PLC 的调试接口引到柜门。富崎 M0111 前置接口面板提供 RJ45 网口、USB 和串口，便于在柜外连接调试电脑。',
      '先确认 PLC 使用哪种调试接口和协议，再核对柜内连接线、串口针脚及驱动。需要协议转换时，面板本身不能替代转换器。',
    ],
    en: [
      'How can I connect a laptop to a PLC without opening the cabinet?',
      'Bring the PLC service connection to the door. The FUZUKI M0111 service panel provides RJ45 Ethernet, USB and serial access for an external service laptop.',
      'Check the PLC interface and protocol, internal cable, serial pinout and driver. If the devices need protocol conversion, use a suitable converter.',
    ],
  },
  {
    id: 'two-plugs', group: 'selection', subject: 'MSDD08', keywords: '母母 母转母 两端接口 背面接线 双母头 网线 plugs preterminated',
    products: ['MSDD08-CAT5E'],
    zh: [
      '网线已经压好水晶头，两边能直接插吗？',
      '可以选标准 RJ45 母对母款 MSDD08-CAT5E、MSDD08-CAT6 或 MSDD08-CAT6A。两面都是母座，两根带水晶头的网线分别插入即可。',
      '标准款附安装螺丝，不含网线。若背面是针刺接线或自带尾线，请先核对完整后缀和背面照片。',
    ],
    en: [
      'Can I plug pre-terminated Ethernet cables into both sides of the door?',
      'Yes. The standard female-to-female MSDD08-CAT5E, MSDD08-CAT6 and MSDD08-CAT6A have an RJ45 socket on each side for two cables with fitted plugs.',
      'These versions include mounting screws. Supply your own cables. Check the suffix and rear view for punch-down or captive-lead variants.',
    ],
  },
  {
    id: 'round-retrofit', group: 'retrofit', subject: 'MSDD226 / 227 / 228', keywords: '22孔 22.5孔 止转 互换 替换 改装 兼容 reuse',
    products: ['MSDD228-CAT5E'],
    zh: [
      '22 mm 和 22.5 mm 的开孔能通用吗？',
      '不能直接按通用孔处理。换装 MSDD226、MSDD227 或 MSDD228 时，应分别对照新旧件的完整型号、实际孔径、开孔公差和止转形状。',
      'MSDD226 有不同开孔记录。先量原孔和门板厚度，再用对应供货版本的安装图核对。不要凭线长决定是否扩孔。',
    ],
    en: [
      'Can a 22 mm and a 22.5 mm panel cutout be used interchangeably?',
      'Do not assume a drop-in fit. For MSDD226, MSDD227 or MSDD228, compare both complete part numbers, measured diameter, cutout tolerance and anti-rotation profile.',
      'MSDD226 cutout references vary. Measure the original opening and door thickness and check the drawing for the supplied revision before enlarging the hole.',
    ],
  },
  {
    id: 'usb-length', group: 'checks', subject: 'MSDD226', keywords: '带线 尾线 3米 5米 3m 5m 线长 传输速度 延长线 bandwidth',
    products: ['MSDD226-3m', 'MSDD226-5m'],
    zh: [
      'USB 延长 3 米和 5 米，传输速度有区别吗？',
      '仅凭长度无法保证速度相同。MSDD226 带线款先按实际走线路径选长度，再核对完整型号、设备和电脑端支持的 USB 版本。',
      '用同一台电脑和外设分别试两种长度，比较持续传输速度、供电和连接稳定性。使用集线器时也把它接入测试。',
    ],
    en: [
      'Will a 5 m USB extension run at the same speed as a 3 m one?',
      'Length alone cannot guarantee the same throughput. For an MSDD226 lead, measure the route and check the exact part number and USB versions supported by the host and device.',
      'Test both lengths with the same computer and peripheral. Compare sustained throughput, power delivery and connection stability. Include any hub used in the installation.',
    ],
  },
  {
    id: 'mated-protection', group: 'checks', subject: 'KINSUN22M', keywords: 'IP等级 防护等级 防水 插线 带盖 密封 waterproof rating cover',
    products: [],
    zh: [
      '网口插上线以后还能防水吗？',
      '要看插线状态下整套连接的防护说明。例如 KINSUN22M-CAT5E，应分别确认盖好防护盖、插普通网线和插配套密封插头时的适用条件。',
      '请提供插座和插头型号、密封件配置及使用环境。只有盖合测试或单个插头的等级时，不能据此承诺插线后的整套防护等级。',
    ],
    en: [
      'Is an Ethernet port still waterproof with a cable plugged in?',
      'Check the rating of the complete mated assembly. For KINSUN22M-CAT5E, distinguish a closed cap, a standard patch cord and a matching sealed plug.',
      'Identify the socket, plug, seals and exposure. A capped test or a rating for the plug alone does not establish the rating of the connected assembly.',
    ],
  },
  {
    id: 'metal-plastic', group: 'selection', subject: 'MSDD228M / MSDD228', keywords: '区别 屏蔽 聚碳酸酯 metal plastic shield',
    products: ['MSDD228M-CAT6', 'MSDD228-CAT6'],
    zh: [
      '金属网口和塑料网口有什么区别？',
      '以六类款为例，MSDD228M-CAT6 是金属外壳，MSDD228-CAT6 是塑料外壳。先根据设备对外壳材质和屏蔽连接的要求选，再核对安装图。',
      '比较同一网络类别和接口方向。金属外壳本身不能说明整条链路的屏蔽效果，也不能证明两款可以原孔互换。',
    ],
    en: [
      'How do the metal and plastic Ethernet ports differ?',
      'For Cat 6, MSDD228M-CAT6 has a metal housing and MSDD228-CAT6 has a plastic housing. Check enclosure material and shield connection requirements, then compare mounting drawings.',
      'Compare the same network category and port orientation. The housing material alone does not establish shield continuity or drop-in compatibility.',
    ],
  },
  {
    id: 'two-cables', group: 'use', subject: 'CES-RVT / M20', keywords: '电缆穿板 穿线 两根线 双孔 密封件 穿墙 cable entry gland seal',
    products: [],
    zh: [
      '两根电缆穿一个孔，怎么实现密封？',
      '分别量两根电缆带外皮的外径，再核对穿线外壳、双孔密封模块和固定附件。只知道 CES-RVT/M20 的外壳规格，还不能确定能否密封两根线。',
      '记录两个外径、安装孔、板厚和防护要求。逐孔核对允许线径及装配条件，不要把两个直径相加后按单孔模块选。',
    ],
    en: [
      'How can I seal two cables through one panel opening?',
      'Measure each cable over its jacket. Match the frame, two-hole seal and mounting hardware. A CES-RVT/M20 housing designation alone does not confirm a seal for both cables.',
      'Record both diameters, the opening, panel thickness and required protection. Check each bore separately. Do not add the diameters to select a single-hole seal.',
    ],
  },
  {
    id: 'panel-limit', group: 'mounting', subject: 'MSDD227-USB3.0AA', keywords: '板厚 厚度 夹持范围 9mm 10mm panel limit',
    products: [],
    zh: [
      'MSDD227-USB3.0AA 图上的 10 mm 是最大板厚吗？',
      '如果 10 mm 的尺寸线指向后端外形，就不能用它来确定最大安装板厚。应查看该供货版本的安装板厚或夹持范围说明。',
      '请提供完整型号、图纸版次和门板实测厚度。若图上只有外形尺寸，请在加工前取得对应版本的板厚确认。',
    ],
    en: [
      'Does the 10 mm dimension on the MSDD227-USB3.0AA drawing specify maximum panel thickness?',
      'The 10 mm callout on the rear body describes its geometry. It does not establish the panel limit. Check the mounting thickness or clamping range for the supplied revision.',
      'Provide the full part number, drawing revision and measured door thickness. Obtain the applicable panel limit before machining.',
    ],
  },
  {
    id: 'panel-7mm', group: 'mounting', subject: 'MSDD228-CAT6', keywords: '7毫米 临界板厚 公差 7mm',
    products: ['MSDD228-CAT6'],
    zh: [
      '门板厚度正好 7 mm，能装 MSDD228-CAT6 吗？',
      '7 mm 是需要单独确认的边界。请先确认安装说明是否包含等于 7 mm 的情况，不能把“小于”和“不超过”当成同一个条件。',
      '提供涂层后的最大厚度和公差，按这款的供货版本确认。不要套用 MSDD228M-CAT6 的安装参数。',
    ],
    en: [
      'Will MSDD228-CAT6 fit a panel exactly 7 mm thick?',
      'Confirm whether the supplied revision allows exactly 7 mm. A limit below 7 mm excludes that thickness, while an inclusive limit would allow it.',
      'Provide the maximum finished thickness including coating and tolerance. Use the MSDD228-CAT6 specification, even if a similar MSDD228M-CAT6 drawing is available.',
    ],
  },
  {
    id: 'usb-version', group: 'retrofit', subject: 'MSDD90301S', keywords: 'USB3.0AA USB2.0AA 接口协议 确认版本 型号 旧件 replacement',
    products: [],
    zh: [
      '替换 MSDD90301S 时，USB 2.0 和 3.0 怎么核实？',
      'MSDD90301S-USB2.0AA 和 MSDD90301S-USB3.0AA 各有对应规格书。若标题同时出现 2.0 和 3.0，请核对实物标签、完整订货编码与该批次规格书。',
      '拍下正反接口与标签，说明设备所需的 USB 版本。不要只凭插口颜色或旧商品标题判断兼容性。',
    ],
    en: [
      'How do I verify USB 2.0 or 3.0 on an MSDD90301S replacement?',
      'MSDD90301S-USB2.0AA and MSDD90301S-USB3.0AA have separate specifications. If a listing mentions both versions, check the label and full order code against the specification for that batch.',
      'Provide photos of both connectors and the label along with the required USB version. Connector colour or a legacy listing alone cannot confirm compatibility.',
    ],
  },
  {
    id: 'housing', group: 'checks', subject: 'MSDD08-CAT6A', keywords: '防护 IP 外壳 金属 塑料 不锈钢 防尘盖 material',
    products: [], drawing: true,
    zh: [
      'MSDD08-CAT6A 的外壳材质和防护等级该看哪里？',
      '先确认要核对的是面板、接口外壳还是防护盖。分别看对应部件的材料说明，再按插线或盖合状态核对整套防护条件。',
      '请提供型号后缀和装配照片。系列开孔图只用于确认安装孔位，不能据此判断外壳材料或防护等级。',
    ],
    en: [
      'Where can I verify the housing material and ingress protection of MSDD08-CAT6A?',
      'Identify the faceplate, connector housing or cap you are checking. Verify the material for that part and the protection conditions for the full assembly, mated or capped.',
      'Provide the complete suffix and an assembly photo. The shared cutout drawing establishes only the mounting geometry.',
    ],
  },
  {
    id: 'thread-or-cutout', group: 'retrofit', subject: 'MSDD90401S', keywords: 'M30×1.5 M30x1.5 螺距 30mm 柜门 RJ45 穿板 怎么选',
    products: ['MSDD90401S-CAT5E'],
    zh: [
      '旧接头标有 M30×1.5，换网口还需要量孔吗？',
      '需要。M30×1.5 表示螺纹规格，不能据此认定柜门净孔是 Ø30 mm。拆下旧件后量净孔和止转平边，记录喷涂后板厚与背部净空。',
      '若实测为 Ø30 mm 圆孔，可再按网络类别和板厚对照富崎 MSDD90401S。实测 Ø30.5 mm 时，请按供货图核对公差，不要取整。'
    ],
    en: [
      'Does an M30×1.5 thread guarantee a 30 mm RJ45 cutout?',
      'No. M30×1.5 identifies the thread. Measure the clear opening and any flats with the old fitting removed. Record finished door thickness and rear clearance.',
      'For a measured Ø30 mm round cutout, compare FUZUKI MSDD90401S variants by Ethernet category and thickness limit. If you measure Ø30.5 mm, check the drawing tolerance without rounding.'
    ],
  },
  {
    id: 'rj45-db9', group: 'selection', subject: 'RJ45 + DB9', keywords: '1网口 1DB9 一个网口 一个串口 组合面板 无电源 Ethernet serial',
    products: ['M0101', 'M0111'],
    zh: [
      '只要一个 RJ45 网口和一个 DB9 串口，选哪种面板？',
      '只要这两个接口，可先对照富崎 M0101 和 K-01010-5030000。M0111 多一个 USB，A828 另带 USB 和电源插座。',
      '先对照柜门开孔、接口位置和背部空间，再确认 DB9 公母、针脚定义和接线方式。接口数量相同仍需核对设备协议。'
    ],
    en: [
      'Which panel has just one RJ45 port and one DB9 connector?',
      'Compare FUZUKI M0101 and K-01010-5030000 for these two ports alone. M0111 adds USB. A828 adds both USB and a power socket.',
      'Check the cutout, port layout and rear clearance, then confirm DB9 gender, pinout, wiring and device protocol.'
    ],
  },
];
