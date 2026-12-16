import { getIndex } from './local-request';
export async function readBuildSnapshot() {
  const [cn, en] = await Promise.all([getIndex('zh-CN'), getIndex('en')]);
  return { releaseId: cn.releaseId, products: [cn,en].flatMap(index =>
    index.rows.map(row => ({locale: index.locale, product: row.product}))) };
}
