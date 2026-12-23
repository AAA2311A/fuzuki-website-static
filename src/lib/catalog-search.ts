import { cableLength, ethernetGrades, panelThickness } from './catalog-dimensions';
import type { Row } from './local-request';

const compact = (text: string) => text.normalize('NFKC').toLowerCase()
  .replace(/(\d)\s*(?:degrees?\b|°)/g, '$1度')
  .replace(/[\s_.‐‑–—-]/g, '').replace(/×/g, 'x');

// Search by the same dimensions and interfaces as the catalogue filters.
// Do not infer a bore from a dimension in the description or a digit in a SKU.
export function catalogSearch(text: string) {
  const cutouts = new Set<string>();
  const ports = new Set<string>();
  const grades = new Set<string>();
  let female = false;
  const normalized = text.normalize('NFKC').toLowerCase()
    .replace(/[‐‑–—]/g, '-').replace(/[，,、;；]/g, ' ')
    .replace(/(?<![\w-])usb(?=\d+(?:\.\d+)?\s*(?:米|m\b))/g, 'usb ')
    .replace(/毫米/g, 'mm').replace(/[×✕]/g, 'x').replace(/(\d)\s*degrees?\b/g, '$1度');
  const { panel, rest: withoutPanel } = panelThickness(normalized);
  const { cableMm, rest: withoutCable } = cableLength(withoutPanel);
  const rest = withoutCable
    .replace(/(?<![\w.-])(\d+(?:\.\d+)?)\s*(?:mm)?\s*x\s*(\d+(?:\.\d+)?)\s*(?:mm)?(?![\d.])/g,
      (_, width: string, height: string) => {
        cutouts.add(Number(width) + 'x' + Number(height) + 'mm');
        return ' ';
      })
    .replace(/(?:开孔(?:尺寸)?|孔径|圆孔|直径|cutout|diameter|[φø⌀])\s*[:=]?\s*[φø⌀]?\s*(\d+(?:\.\d+)?)(?![\d.])\s*(?:mm)?|(?<![\w.-])(\d+(?:\.\d+)?)\s*(?:mm|圆孔|开孔)/g,
      (_, marked: string, mm: string) => {
        cutouts.add(Number(marked || mm) + 'mm');
        return ' ';
      })
    .replace(/母[对转接-]?母|\bfemale[ -]to[ -]female\b/g, () => {
      female = true;
      return ' ';
    })
    .replace(/以太网(?:接口|口)?|网络接口|网口(?:转接器|转接头)?|网线接口|(?<![a-z0-9-])(?:rj[\s-]?45|ethernet)(?![a-z0-9])|(?<![a-z0-9-])usb(?![a-z0-9])/g,
      word => {
        ports.add(word === 'usb' ? 'usb' : 'ethernet');
        return ' ';
      })
    .replace(/超?[五六56]类|[七7]类|(?<![a-z0-9])cat[\s-]?(?:5e?|6a?|7)(?![a-z0-9])/g,
      (word, offset: number, input: string) => {
        grades.add(ethernetGrades[word] ?? compact(word));
        // In a part number, keep the full code as a search term as well.
        return input[offset - 1] === '-' ? word : ' ';
      });
  const terms = rest.trim().split(/\s+/).map(compact).filter(term =>
    term && !(cableMm !== undefined && /^(?:的?(?:电缆|线缆|线)|cable|lead)$/.test(term)) &&
    !(cutouts.size && /^(?:的|开孔尺寸|开孔|圆孔|孔径|孔|直径|cutout|diameter)$/.test(term)));
  const matches = ({ product, specs }: Row) => {
    const facts = product.specifications;
    if (cutouts.size && (cutouts.size !== 1 || !cutouts.has(specs.cutout) ||
        facts.cutout?.verification === 'conflict')) return false;
    for (const port of ports) if (!specs.interfaces.includes(port)) return false;
    if (female && (facts.connection?.verification === 'conflict' ||
        !/^(?:母对母|femaletofemale)$/.test(compact(facts.connection?.value ?? '')))) return false;
    if (panel !== undefined) {
      const limit = facts.maxPanelThicknessMm;
      if (limit?.value == null || limit.verification === 'conflict' || limit.value < Number(panel)) return false;
    }
    if (cableMm !== undefined) {
      const cable = facts.cable;
      const metres = cable?.value?.match(/^(\d+(?:\.\d+)?)\s*m$/i)?.[1];
      if (!metres || cable?.verification === 'conflict' || Number(metres) * 1000 !== cableMm) return false;
    }
    if (grades.size) {
      const code = (product.model || product.displayName).toLowerCase();
      const grade = code.match(/cat(?:5e?|6a?|7)(?![a-z0-9])/)?.[0];
      if (!grade || grades.size !== 1 || !grades.has(grade)) return false;
    }
    if (!terms.length) return true;
    const haystack = compact([product.model, product.displayName, product.summary,
      product.categoryId, product.sourceDescription, specs.cutout, specs.material, ...specs.interfaces].join(' '));
    return terms.every(term => haystack.includes(term));
  };
  const rank = ({ product }: Row) => {
    const model = compact(product.model);
    return model === terms[0] ? 0 : terms[0] && model.startsWith(terms[0]) ? 1 : 2;
  };
  return { matches, rank, cutouts, ports };
}
