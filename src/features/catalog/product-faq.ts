type Answer = { question: string; answer: string };
type ProductFaq = { zh: Answer; en: Answer; panelLimitMm?: number; standardRJ45?: boolean };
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
    'MSDD90401S-CAT5E',
    {
      panelLimitMm: 6,
      zh: {
        question: '面板最厚可以用多少？',
        answer: '现款适用安装板厚上限为 6 mm。旧版图纸标注 5 mm，使用旧款时请核对随货图纸。',
      },
      en: {
        question: 'What is the maximum panel thickness?',
        answer:
          'The current version accepts panels up to 6 mm thick. Older drawings specify 5 mm. For an older unit, check the drawing supplied with it.',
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
