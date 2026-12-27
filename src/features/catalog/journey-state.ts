export type InquiryItem = { pid: string; quantity: number };
export const COMPARE_KEY = 'fuzuki.compare.v1';
export const INQUIRY_KEY = 'fuzuki.inquiry.v2';
const NOTE_KEY = 'fuzuki.selection-note.v1';

// Tab-local, single-use handoff to exactly the list being opened. No conversation or contact data.
export function saveSelectionNote(storage: Storage, url: string, note: string) {
  storage.removeItem(NOTE_KEY);
  if (note && note.length <= 500) {
    storage.setItem(NOTE_KEY, JSON.stringify({ url, note, until: Date.now() + 60000 }));
  }
}

export function takeSelectionNote(storage: Storage, url: string): string {
  const raw = storage.getItem(NOTE_KEY);
  if (!raw) return '';
  storage.removeItem(NOTE_KEY);
  try {
    const entry = JSON.parse(raw);
    if (entry.url === url && entry.until > Date.now() && typeof entry.note === 'string' &&
      entry.note.length <= 500) return entry.note;
  } catch { /* An invalid draft must not prevent checkout. */ }
  return '';
}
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

/** Reference total for published CNY prices, computed in fen. */
export function estimatedTotal(unit: string, count: string) {
  const quantity = validQuantity(count);
  if (!quantity || !/^\d{1,9}(?:\.\d{1,2})?$/.test(unit)) return null;
  const [whole, fraction = ''] = unit.split('.');
  const fen = (Number(whole) * 100 + Number(fraction.padEnd(2, '0'))) * quantity;
  if (!Number.isSafeInteger(fen)) return null;
  return Math.floor(fen / 100) + '.' + String(fen % 100).padStart(2, '0');
}
