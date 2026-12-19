import { validQuantity } from '../features/catalog/journey-state';

// Input is normalized (× → x). Split before model lookup, but only when the
// complete left operand is a catalog code. Leave dimensions and real SKUs intact.
export function splitOrderMultiplier(text: string, known: (code: string) => boolean) {
  return text.replace(/(?<![\w.-])([a-z0-9][\w.-]*(?:\([a-z]+\d+\))?)\s*[x*]\s*(\d+)(?![\d.-]|,\d)/g,
    (all, code: string, count: string, index: number) => {
      const tail = text.slice(index + all.length);
      if (!known(code) || known(all) || /^(?!pcs?\b|pieces?\b|units?\b)[a-z]/.test(tail)) return all;
      return code + ' 数量' + count;
    });
}

// Match the whole count before deciding whether it describes an interface,
// package, or measurement. A rejected unit must not backtrack to a bare number.
export function extractOrderQuantity(text: string) {
  const counts: string[] = [];
  let ambiguous = false;
  const rest = text.replace(
    /((?:数量|订购|采购|\bqty|\bquantity)\s*[:=为]?\s*|(?<![\w.\-]))(\d+)(?:\s*(件|只|套|个|pcs?\b|pieces?\b|units?\b))?/g,
    (all, label: string, count: string, unit: string | undefined, index: number) => {
      if (!label && !unit) return all;
      const before = text.slice(0, index).trimEnd();
      const tail = text.slice(index + all.length);
      const after = tail.trimStart();
      if (!/采购|订购/.test(label) && /(?:接口|网口|端口|孔位|螺丝|包装|每包|每套|每盒|ports?|usb|hdmi|rj45)$/.test(before))
        return all;
      if (/^(?:装|一包|一套|每包|\/包|接口|网口|端口|以太网|网络接口|孔|螺丝|rj45|usb|hdmi|ethernet|ports?\b)/.test(after) ||
          (unit === '个' && /^\d+(?:\.\d+)?\s*(?:mm|毫米|米|cm|m\b)/.test(after)) ||
          (!unit && (/^(?:[.,]\d|[a-z])/.test(tail) || /^(?:米|毫米|厘米|mm|cm|m\b|口|路|孔|芯|针|度|°|个)/.test(after)))) return all;
      if (/\d\s*(?:或|至|到|~|\/|x|\*)$|(?:^|[^\w])\d{1,3},$/.test(before)) ambiguous = true;
      counts.push(count);
      return ' ';
    });
  const quantity = counts.length === 1 && !ambiguous && validQuantity(counts[0] ?? '') ? counts[0] : undefined;
  return { rest, quantity, hasQuantity: counts.length > 0 };
}
