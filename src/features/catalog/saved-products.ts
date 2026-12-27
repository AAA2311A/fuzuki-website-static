import { cleanIds } from './journey-state';
import { canonicalProductPath } from './product-navigation';

const key = 'fuzuki.saved-models.v1';
const en = document.documentElement.lang === 'en';
const label = (zh: string, english: string) => en ? english : zh;

function read() {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids) ? cleanIds(ids.filter(id => typeof id === 'string'), 20) : [];
  } catch { return []; }
}

function notice(message: string) {
  document.querySelectorAll('[data-save-status]').forEach(el => el.textContent = message);
}

const unavailable = label('浏览器未允许保存收藏。', 'Browser storage unavailable.');
let generation = 0;
async function refresh() {
  const drawers = document.querySelectorAll<HTMLDetailsElement>('[data-saved-drawer]');
  if (!drawers.length) return;
  const version = ++generation;
  let ids: string[];
  try { ids = read(); } catch { notice(unavailable); return; }
  document.querySelectorAll<HTMLButtonElement>('[data-save-model]').forEach(btn => {
    const saved = ids.includes(btn.dataset.saveModel!);
    btn.disabled = false;
    btn.setAttribute('aria-pressed', String(saved));
    btn.textContent = saved ? label('★ 已收藏', '★ Saved') : label('☆ 收藏本款', '☆ Save model');
  });
  document.querySelectorAll('[data-saved-count]').forEach(el => el.textContent = String(ids.length));
  const open = [...drawers].filter(d => d.open).map(d => d.querySelector('ul')!);
  if (!open.length) return;
  open.forEach(list => list.replaceChildren());
  if (!ids.length) return;
  try {
    // Resolve against the current language and catalog only when opened. Store IDs only.
    const { getIndex } = await import('../../lib/local-request');
    const { rows } = await getIndex(en ? 'en' : 'zh-CN');
    if (generation !== version) return;
    for (const id of ids) {
      const found = rows.find(({product:p}) => (p.legacyPid ?? p.productId) === id);
      const li = document.createElement('li');
      const text = found?.product.displayName ?? label('型号已下架', 'No longer listed');
      if (found) {
        const link = document.createElement('a');
        link.href = canonicalProductPath(id, en ? 'en' : 'zh-CN');
        link.textContent = text;
        li.append(link);
      } else li.append(text);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.removeSaved = id;
      remove.textContent = label('移除', 'Remove');
      remove.setAttribute('aria-label', remove.textContent + ' ' + text);
      li.append(remove);
      open.forEach(list => list.append(li.cloneNode(true)));
    }
  } catch {
    if (version === generation) notice(label('产品目录加载失败，请刷新。','Reload the catalog to view saved models.'));
  }
}

document.addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLElement>('[data-save-model],[data-remove-saved]');
  const id = button?.dataset.saveModel ?? button?.dataset.removeSaved;
  if (!id) return;
  try {
    const ids = read();
    const remove = button?.hasAttribute('data-remove-saved') || ids.includes(id);
    if (!remove && ids.length >= 20) {
      notice(label('收藏已满，请先移除一款。', 'Remove one of the 20 saved models first.'));
      return;
    }
    localStorage.setItem(key, JSON.stringify(remove ? ids.filter(pid => pid !== id) : [id,...ids]));
    notice('');
    void refresh();
  } catch { notice(unavailable); }
});
document.addEventListener('toggle', e => {
  if ((e.target as Element).matches('[data-saved-drawer]')) void refresh();
}, true);
window.addEventListener('storage', e => { if (!e.key || e.key === key) void refresh(); });
window.addEventListener('pageshow', refresh);
document.addEventListener('fuzuki:product-content', refresh);
void refresh();