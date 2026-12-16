export type InquiryItem = { pid: string; quantity: number };
export const COMPARE_KEY = 'fuzuki.compare.v1';
export const INQUIRY_KEY = 'fuzuki.inquiry.v2';
export function cleanIds(ids: string[], limit: number): string[] {
  return [...new Set(ids.filter((id) => /^[a-zA-Z0-9_-]{1,100}$/.test(id)))].slice(0, limit);
}
export function validQuantity(value: string): number | null {
  if (!/^[1-9]\d{0,5}$/.test(value)) return null;
  const quantity = Number(value);
  return quantity <= 100000 ? quantity : null;
}
export function readComparison(storage: Pick<Storage, 'getItem'>): string[] {
  try {
    return cleanIds(JSON.parse(storage.getItem(COMPARE_KEY) ?? '[]') as string[], 3);
  } catch {
    return [];
  }
}
export function readInquiry(storage: Pick<Storage, 'getItem'>): InquiryItem[] {
  try {
    const items = JSON.parse(
      storage.getItem(INQUIRY_KEY) ?? storage.getItem('fuzuki.inquiry.v1') ?? '[]',
    ) as InquiryItem[];
    const ids = cleanIds(
      items.map((item) => item.pid),
      20,
    );
    return ids.map((pid) => ({
      pid,
      quantity: validQuantity(String(items.find((item) => item.pid === pid)?.quantity ?? 1)) ?? 1,
    }));
  } catch {
    return [];
  }
}
