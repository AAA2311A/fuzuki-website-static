import { approvedOptionCode } from './product-faq';
import { hasCutoutConflict, hasModelConflict } from '../../lib/product-review';

type Product = Parameters<typeof approvedOptionCode>[0] & { productId: string };
const key = (value: string) => value.trim().normalize('NFKC').toUpperCase();

// Count across the full release, not just the customer's current basket.
export function sharedModels(rows: { product: Product }[]) {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const { product } of rows) {
    const model = key(approvedOptionCode(product) || product.model);
    if (seen.has(model)) shared.add(model);
    seen.add(model);
  }
  return shared;
}

export function inquiryLine(product: Product, shared: Set<string>, english: boolean) {
  const pid = product.legacyPid || product.productId;
  const model = product.model.trim();
  const title = product.displayName.trim();
  const label = key(title).includes(key(model)) ? title : [model, title].filter(Boolean).join(' · ');
  const option = approvedOptionCode(product);
  const code = option || model;
  const variant = !option && key(title).startsWith(key(model)) &&
    /^(?:[\d-]|[AB]{2}|\(MSDD)/.test(key(title).slice(key(model).length));
  const check = !code || shared.has(key(code)) || variant ||
    hasModelConflict(pid) || hasCutoutConflict(code) || /[\p{Cc}<>]|^[=+@]/u.test(code) ||
    code.length > 100;
  if (!check) return { label, name: code, check, hint: '' };

  // Keep compatibility with the public purchase API (name + quantity, 100 characters).
  // The marker always means review, never a confirmed SKU or an authorized reference.
  const marker = english ? 'CHECK' : '待核';
  const prefix = '[' + marker + '#' + pid + '] ';
  const safe = label.replace(/[\p{Cc}<>]/gu, ' ').replace(/\s+/g, ' ').trim() || model || marker;
  const name = prefix + safe.slice(0, 100 - prefix.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
  const hint = english ? 'We’ll verify this item separately. You can submit the full list.'
    : '此款单独核对，可与其他商品一起提交。';
  return { label: label || pid, name, check, hint };
}
