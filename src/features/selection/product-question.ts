import type { Row } from '../../lib/local-request';
import { partNumbers } from '../../lib/selection-query';
import { approvedOptionCode } from '../catalog/product-faq';

// Reuse the selector's leading variant code. The remaining title often contains
// marketing text, speeds and dimensions that are not customer requirements.
export function productQuestion(product: Row['product'], english: boolean) {
  const { alias, alternative } = partNumbers({ product });
  const name = approvedOptionCode(product) || (alternative || alias).toUpperCase() ||
    product.model.trim() || product.displayName.trim();
  if (!name) return '';
  return english
    ? `Please check the interface, cutout and panel thickness for FUZUKI ${name}.`
    : `请帮我核对 FUZUKI ${name} 的接口、开孔和安装板厚。`;
}
