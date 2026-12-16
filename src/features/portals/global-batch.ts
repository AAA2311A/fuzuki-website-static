import type { components } from '@fuzuki/api-client/public';
import { cleanIds, validQuantity, type InquiryItem } from '../catalog/journey-state';

type Model = Pick<components['schemas']['ProductListItem'], 'productId' | 'legacyPid' | 'model'>;
const key = (value: string) => value.trim().toUpperCase();

export function batchChecker(products: Model[], en: boolean) {
  const models = new Map<string, Model | null>();
  const aliases = new Map<string, string>();
  for (const item of products) {
    const name = key(item.model);
    if (name) models.set(name, models.has(name) ? null : item);
    aliases.set(item.productId, item.legacyPid ?? item.productId);
  }
  return (input: string, saved: InquiryItem[]) => {
    const selected = new Map(
      saved.map((item) => [aliases.get(item.pid) ?? item.pid, item.quantity]),
    );
    const additions = new Map<string, number>();
    const rows: { line: number; name: string; result: string; error: boolean }[] = [];
    const lines = input.split(/\r\n?|\n/);
    for (const [index, raw] of lines.entries()) {
      const line = raw.trim();
      if (!line) continue;
      const cells = /^(.+?)(?:\s*[，,\t×*]\s*|\s+[xX]\s+|\s+)(\S+)$/.exec(line);
      if (
        !rows.length &&
        /^(?:model|sku|型号|产品型号)$/i.test(cells?.[1] ?? '') &&
        /^(?:quantity|qty|数量)$/i.test(cells?.[2] ?? '')
      )
        continue;
      const name = cells?.[1]?.trim() ?? line;
      const matched = models.get(key(name));
      const quantity = validQuantity(cells?.[2] ?? '');
      const reject = (result: string) => rows.push({ line: index + 1, name, result, error: true });
      if (!quantity || !cells || models.has(key(line))) {
        reject(en ? 'Use a quantity of 1–100000' : '数量需为 1–100000 的整数');
      } else if (matched === undefined) {
        reject(en ? 'Check the full model and suffix' : '请核对完整型号和后缀');
      } else if (!matched) {
        reject(en ? 'Multiple matches. Select from the catalogue.' : '匹配多款，请在目录中选定');
      } else {
        const pid = matched.legacyPid ?? matched.productId;
        if (!cleanIds([pid], 1).length) {
          reject(en ? 'Product ID unavailable' : '产品编号不可用');
          continue;
        }
        const previous = selected.get(pid) ?? 0;
        const total = previous + quantity;
        if (total > 100000) {
          reject(en ? 'Combined quantity exceeds 100000' : '合并后数量超过 100000');
          continue;
        }
        if (!previous && selected.size >= 20) {
          reject(en ? 'List limit reached (20 models)' : '清单最多容纳 20 款型号');
          continue;
        }
        selected.set(pid, total);
        additions.set(pid, (additions.get(pid) ?? 0) + quantity);
        rows.push({
          line: index + 1,
          name: matched.model,
          result: previous ? [previous, '+', quantity, '=', total].join(' ') : String(quantity),
          error: false,
        });
      }
    }
    const errors = rows.filter((row) => row.error).length;
    return {
      rows,
      errors,
      additions: additions.size,
      items:
        rows.length && !errors
          ? Array.from(selected, ([pid, quantity]) => ({ pid, quantity }))
          : [],
    };
  };
}
