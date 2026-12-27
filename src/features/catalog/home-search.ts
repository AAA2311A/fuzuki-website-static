import { getIndex, localRequest } from '../../lib/local-request';
import { originalLink } from './original-reference';
import { emptySearchTitleLink } from './title-reference';
import { M0111_PID, productLink } from './product-navigation';
import type { components } from '@fuzuki/api-client/public';
const input = document.querySelector<HTMLInputElement>('#home-product-search');
const form = input?.form;
const en = document.documentElement.lang === 'en';
const locale = en ? 'en' : 'zh-CN';
const copy: Record<string, string> = JSON.parse(
  document.getElementById('home-search-copy')?.textContent ?? '{}',
);
const t = (key: string, count?: number) =>
  (copy['homeSearch.' + key] ?? key).replace('{count}', String(count ?? ''));
const node = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};
let timer: ReturnType<typeof setTimeout>;
let request: AbortController | undefined;

// ──────────────────── 联想结果与价格 ────────────────────

function compactPrice(product: components['schemas']['ProductDetail']) {
  const wrap = node('div', undefined, 'home-search-price');
  const price = product.publicPrice;
  if (price?.ordinaryAmount && price.specialAmount) {
    const dl = node('dl');
    for (const [label, amount] of [
      [en ? 'Ordinary invoice' : '普票单价', price.ordinaryAmount],
      [en ? 'Special VAT invoice' : '专票单价', price.specialAmount],
    ]) {
      const row = node('div');
      row.append(node('dt', label), node('dd', '¥' + amount));
      dl.append(row);
    }
    wrap.append(dl, node('p', en ? 'CNY' : '人民币'));
  } else {
    wrap.append(node('p', en ? 'Contact us for pricing' : '价格请咨询'));
  }
  return wrap;
}

async function search() {
  if (!input) return;
  const active = new AbortController();
  request = active;
  const query = input.value.trim();
  if (!query) return;
  const results = node('section', undefined, 'home-search-results');
  results.id = 'home-search-results';
  results.setAttribute('aria-label', t('results'));
  results.addEventListener('keydown', navigateResults);
  const heading = node('div', undefined, 'home-search-results-heading');
  const status = node('p', t('loading'));
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const shortcut = node('span', undefined, 'home-search-keys');
  const close = node('button', t('collapse'));
  close.type = 'button';
  close.append(node('kbd', 'Esc'));
  close.onclick = (event) => {
    if (!event.detail) focusSearchItem(input);
    results.hidden = true;
  };
  heading.append(status, shortcut, close);
  results.append(heading);
  form?.after(results);
  try {
    // getIndex already shares successful loads and evicts failed ones.
    const publication = await localRequest('/api/v1/public/publication?locale=' + locale);
    if (active.signal.aborted) return;
    if (!publication.ok) throw Error('publication');
    const { releaseId } = await publication.json();
    const params = new URLSearchParams({
      releaseId,
      locale,
      q: query,
      page: '1',
      pageSize: '8',
    });
    const response = await localRequest('/api/v1/public/products?' + params, { signal: active.signal });
    if (!response.ok) throw Error('products');
    const data: { total: number; items: components['schemas']['ProductListItem'][] } =
      await response.json();
    const ids = data.items.map((item) => item.legacyPid ?? item.productId).join(',');
    const detailResponse = ids
      ? await localRequest(
          '/api/v1/public/products/by-ids?' +
            new URLSearchParams({ releaseId, locale, ids }),
          { signal: active.signal },
        )
      : undefined;
    if (detailResponse && !detailResponse.ok) throw Error('details');
    const details: { items: components['schemas']['ProductDetail'][] } = detailResponse
      ? await detailResponse.json()
      : { items: [] };
    const byTitle = data.total ? undefined : emptySearchTitleLink(await getIndex(locale), { q: query });
    if (active.signal.aborted) return;
    status.textContent = t('count', data.total);
    shortcut.textContent = en ? '↑↓ Browse results' : '↑↓ 浏览结果';
    if (byTitle) results.append(byTitle);
    const original = originalLink(query, data.total, en);
    if (original) results.append(original.link);
    const list = node('ul');
    const from =
      '/products-list?' + new URLSearchParams({ search: query, locale });
    for (const item of data.items) {
      const product = details.items.find((detail) => detail.productId === item.productId);
      const li = node('li');
      const link = node('a', undefined, 'home-search-product');
      const pid = item.legacyPid ?? item.productId;
      link.href = productLink(pid, locale, releaseId, from);
      if (pid === M0111_PID) link.addEventListener('click', () => {
        // A home search has no results URL in its referrer. Pass it once, within this tab.
        try {
          sessionStorage.setItem('fuzuki.home.return.' + pid, from);
        } catch { /* Browser history remains available. */ }
      });
      const image = node('div', undefined, 'home-search-image');
      if (item.thumbnail) {
        const img = node('img');
        img.src = item.thumbnail.url;
        img.alt = '';
        image.append(img);
      }
      const text = node('div', undefined, 'min-w-0');
      text.append(node('strong', item.displayName), node('span', item.summary));
      const cutout = product?.specifications.cutout;
      text.append(
        node(
          'small',
          (en ? 'Cutout: ' : '开孔：') +
            (cutout?.verification === 'conflict'
              ? en ? 'To confirm' : '待确认'
              : cutout?.value ? cutout.value.replace(/x/g, ' × ') : en ? 'Not stated' : '未标注'),
        ),
      );
      if (product) text.append(compactPrice(product));
      link.append(image, text, node('span', '›'));
      li.append(link);
      list.append(li);
    }
    results.append(list);
    if (!data.total) {
      const assistant = node('a', t('askAssistant') + ' →', 'home-search-all');
      assistant.href =
        '/selection?' + new URLSearchParams({ question: query, locale });
      if (!original?.matched) results.append(node('p', t('empty'), 'p-3 text-sm'));
      results.append(assistant);
    }
    const all = node(
      'a',
      (data.total ? t('all', data.total) : t('browse')) + ' →',
      'home-search-all',
    );
    all.href = from;
    results.append(all);
  } catch {
    if (!active.signal.aborted) status.textContent = t('loadFailed');
  }
}

// ──────────────────── 输入与键盘导航 ────────────────────

function queueSearch(composing = false) {
  clearTimeout(timer);
  request?.abort();
  document.querySelector('#home-search-results')?.remove();
  if (!composing && input?.value.trim()) timer = setTimeout(() => void search(), 180);
}

// 联想列表和页面各自滚动，原生聚焦可能只露出几像素，或被固定导航遮住。
function focusSearchItem(target: HTMLElement) {
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}

function navigateResults(event: KeyboardEvent) {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const results = document.querySelector<HTMLElement>('#home-search-results');
  if (!input || !results) return;
  if (event.key === 'Escape' && !results.hidden) {
    event.preventDefault();
    focusSearchItem(input);
    results.hidden = true;
    return;
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const links = [...results.querySelectorAll('a')];
  const index = links.findIndex((link) => link === event.target);
  const target = event.key === 'ArrowDown' ? links[index + 1] : index === 0 ? input : links[index - 1];
  if (!target) return;
  event.preventDefault();
  results.hidden = false;
  focusSearchItem(target);
}

input?.addEventListener('input', (event) => queueSearch((event as InputEvent).isComposing));
input?.addEventListener('compositionend', () => queueSearch());
input?.addEventListener('keydown', navigateResults);
input?.addEventListener('focus', () => {
  const results = document.querySelector<HTMLElement>('#home-search-results');
  if (results) results.hidden = false;
});
