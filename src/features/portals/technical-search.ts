// Keep decimals and distinguish 7 mm from 17 mm. Ignore punctuation around
// a nominal hole size, but never round a measurement to another size.
export const normalizeQuestion = (value: string) => value.normalize('NFKC').toLowerCase()
  .replace(/毫米/g, 'mm').replace(/(\d)\s*米/g, '$1m')
  .replace(/背后|后部/g, '背部').replace(/选择/g, '选').replace(/的/g, '')
  .replace(/[「」“”"'()，,、。?!？！\s°_·/‐‑–—-]+/g, '').replace(/×/g, 'x');

export function matchQuestion(index: string, query: string) {
  return query.trim().split(/\s+/).every(word => {
    const term = normalizeQuestion(word);
    if (!term) return true;
    if (!/^\d/.test(term)) return index.includes(term);
    for (let i = index.indexOf(term); i >= 0; i = index.indexOf(term, i + 1)) {
      if (i && /[\d.]/.test(index.charAt(i - 1))) continue;
      if (/\d$/.test(term) && /[\d.]/.test(index.charAt(i + term.length))) continue;
      return true;
    }
    return false;
  });
}
