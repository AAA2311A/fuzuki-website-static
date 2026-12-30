type Answer = { question: string; answer: string };
type ProductFaq = { zh: Answer; en: Answer; panelLimitMm?: number; standardRJ45?: boolean; fitGuide?: 'MSDD228' | 'MSDD90401S' };
type Identity = { brandKey?: string; model: string; displayName: string; legacyPid?: string | null };

const ethernet: ProductFaq = {
  standardRJ45: true,
  zh: {
    question: '两端怎么接？随货有哪些配件？',
    answer: '标准款前后都是 RJ45 母座（母对母）。随货附安装螺丝，不含网线，两侧网线请自备。',
  },
  en: {
    question: 'What are the ports, and what comes in the box?',
    answer:
      'The standard version has a female RJ45 socket on each side. Mounting screws are included. Ethernet cables are not included.',
  },
};

function usbTail(length: string): ProductFaq {
  return {
    zh: {
      question: '面板前后是什么接口？尾线多长？',
      answer: `面板正面是 USB 3.0 A 型母座，背面引出一根 ${length} m 直尾线，末端是 A 型公头。`,
    },
    en: {
      question: 'What is on each side, and how long is the cable?',
      answer: `The panel front has a USB 3.0 Type-A socket. A straight ${length} m cable exits the rear and ends in a Type-A plug.`,
    },
  };
}

// Product support reviewed the complete order codes. Each entry applies to that SKU alone.
const byCode = new Map<string, ProductFaq>([
  ['MSDD08-CAT5E', ethernet],
  ['MSDD08-CAT6', ethernet],
  ['MSDD08-CAT6A', ethernet],
  [
    'MSDD228-CAT5E',
    {
      fitGuide: 'MSDD228',
      zh: {
        question: '拆下 22 按钮，原孔能直接装 RJ45 网口吗？',
        answer: '先量净孔。若为 Ø22.5 mm 圆孔，可对照 MSDD228-CAT5E。若有止转平边，另量两平边间距，本款图示为 17 mm。仅凭 M22 标记不能判断能否直装。还要核对板厚、后螺母余量和关门后的插头空间。',
      },
      en: {
        question: 'Can I reuse a pushbutton hole for an RJ45 port?',
        answer: 'For a measured Ø22.5 mm round cutout, check MSDD228-CAT5E. For an anti-rotation opening, also measure across the flats. This drawing shows 17 mm. An M22 marking alone cannot establish fit. Check door thickness, nut engagement and plug clearance with the door closed.',
      },
    },
  ],
  [
    'MSDD90401S-CAT5E',
    {
      fitGuide: 'MSDD90401S',
      panelLimitMm: 6,
      zh: {
        question: '柜门有 30 mm 圆孔，门板厚 6 mm，能装哪款 RJ45 网口？',
        answer: '实测净孔 Ø30 mm、喷涂后板厚含公差不超过 6 mm，且超五类满足需求时，可核对现款 MSDD90401S-CAT5E。MSDD90401S-CAT6A 的板厚上限为 5 mm。旧件上的 M30×1.5 是螺纹规格，不能代替孔径实测。CAT5E 旧图标注 5 mm，加工前请核对本批次工程签核图。',
      },
      en: {
        question: 'Which RJ45 feedthrough fits a 30 mm cutout and a 6 mm cabinet door?',
        answer: 'For a measured Ø30 mm opening and a finished thickness up to 6 mm including coating and tolerance, check the current MSDD90401S-CAT5E if Cat 5e meets your needs. MSDD90401S-CAT6A has a 5 mm limit. An M30×1.5 thread marking alone cannot establish fit. Older CAT5E drawings show 5 mm. Verify the approved drawing for the supplied version before machining.',
      },
    },
  ],
  [
    'MSDD90401S-CAT6A',
    {
      panelLimitMm: 5,
      zh: { question: '面板最厚可以用多少？', answer: '这款的安装板厚上限为 5 mm。' },
      en: {
        question: 'What is the maximum panel thickness?',
        answer: 'The maximum mounting panel thickness for this model is 5 mm.',
      },
    },
  ],
  ...['0.5', '1', '1.5', '2'].map((length): [string, ProductFaq] => [
    `MSDD90331-3.0-${length}M`,
    usbTail(length),
  ]),
  [
    'MSDD227-USB3.0AA',
    {
      zh: {
        question: '面板前后要配什么线？',
        answer:
          '前后都是 USB 3.0 A 型母座。连接两端设备需要两根线，每根线接面板的一端都要用 A 型公头。',
      },
      en: {
        question: 'Which cables do I need?',
        answer:
          'Both sides have USB 3.0 Type-A sockets. Use two cables, each with a Type-A plug at the panel end.',
      },
    },
  ],
  [
    'CES-BES16',
    {
      zh: {
        question: '安装孔距按哪张图加工？',
        answer:
          '样本与 STEP 模型分别出现 103 mm 和 104 mm 两个孔距。钻孔前请按本次供货图确认孔距。',
      },
      en: {
        question: 'Which hole spacing should I use for drilling?',
        answer:
          'The catalogue and STEP model show different spacings, 103 mm and 104 mm. Confirm the dimension against the drawing for your shipment before drilling.',
      },
    },
  ],
]);

// Some legacy catalogue rows store the family in model. For these rows the PID,
// stored family and complete leading order code in the title must all agree.
const legacyOptions = new Map<string, [string, string]>([
  ['7da8a5511bcb7a11eb282dff5ac7543a', ['MSDD90331', 'MSDD90331-3.0-0.5M']],
  ['726d426c59bd8e59817801b3f08326c0', ['MSDD90331', 'MSDD90331-3.0-1M']],
  ['691f04dd2d1386673eab4d593828c6b1', ['MSDD90331', 'MSDD90331-3.0-1.5M']],
  ['d4da46f2a1d2376d016fe7533d0e364c', ['MSDD90331', 'MSDD90331-3.0-2M']],
  ['ff22800eee2303e4e30c00776128c0ea', ['MSDD227-USB3.0', 'MSDD227-USB3.0AA']],
  ['5857afaabd2bb9cf9fa993a669096e41', ['CES-BES', 'CES-BES16']],
]);

function leadingCode(product: Identity) {
  const title = product.displayName.trim().normalize('NFKC').toUpperCase();
  return title.match(/^[A-Z0-9][A-Z0-9.+_/\-‐‑–—]*/u)?.[0];
}

export function approvedOptionCode(product: Identity): string | undefined {
  if (product.brandKey !== undefined && product.brandKey.toLowerCase() !== 'fuzuki') return;
  const option = legacyOptions.get(product.legacyPid ?? '');
  if (option && product.model.trim().toUpperCase() === option[0] && leadingCode(product) === option[1])
    return option[1];
}

export function productFaq(product: Identity) {
  if (product.brandKey?.toLowerCase() !== 'fuzuki') return;
  const model = product.model.trim().toUpperCase();
  if (byCode.has(model)) {
    const firstCode = leadingCode(product);
    if (firstCode && /^(?:K?MSDD|CES-BES)/.test(firstCode) && firstCode !== model) return;
    return byCode.get(model);
  }
  const code = approvedOptionCode(product);
  if (code) return byCode.get(code);
}
