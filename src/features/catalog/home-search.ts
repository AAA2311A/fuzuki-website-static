import { localRequest } from '../../lib/local-request';
import type { components } from '@fuzuki/api-client/public';
const input = document.querySelector<HTMLInputElement>('#home-product-search');
const form = input?.form;
const en = document.documentElement.lang === 'en';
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
let publication: Promise<{ releaseId: string }> | undefined;
function compactPrice(product: components['schemas']['ProductDetail']) {
  const wrap = node('div', undefined, 'mt-3 border-t border-[var(--site-border)] pt-3');
  const price = product.publicPrice;
  if (price?.ordinaryAmount && price.specialAmount) {
    const dl = node('dl', undefined, 'space-y-1.5 text-xs leading-5');
    for (const [label, amount] of [
      [en ? 'Ordinary invoice' : '普票单价', price.ordinaryAmount],
      [en ? 'Special VAT invoice' : '专票单价', price.specialAmount],
    ]) {
      const row = node(
        'div',
        undefined,
        'flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1',
      );
      row.append(
        node('dt', label, 'min-w-0 flex-1 text-[var(--site-muted)]'),
        node(
          'dd',
          '¥' + amount,
          'shrink-0 whitespace-nowrap font-semibold tabular-nums text-[var(--site-accent)]',
        ),
      );
      dl.append(row);
    }
    wrap.append(
      dl,
      node('p', en ? 'CNY' : '人民币', 'mt-1 text-xs leading-5 text-[var(--site-muted)]'),
    );
  } else
    wrap.append(
      node(
        'p',
        en ? 'Contact us for pricing' : '价格请咨询',
        'text-xs font-medium leading-5 text-[var(--site-muted)]',
      ),
    );
  return wrap;
}
async function search() {
  if (!input) return;
  request?.abort();
  const active = new AbortController();
  request = active;
  document.querySelector('#home-search-results')?.remove();
  const query = input.value.trim();
  if (!query) return;
  const results = node('section', undefined, 'home-search-results');
  results.id = 'home-search-results';
  results.setAttribute('aria-label', t('results'));
  const heading = node('div', undefined, 'home-search-results-heading');
  const status = node('p', t('loading'));
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const close = node('button', t('collapse'));
  close.type = 'button';
  close.onclick = () => (results.hidden = true);
  heading.append(status, close);
  results.append(heading);
  form?.after(results);
  try {
    publication ??= localRequest('/api/v1/public/publication').then((response) => {
      if (!response.ok) throw Error('publication');
      return response.json();
    });
    const { releaseId } = await publication;
    const params = new URLSearchParams({
      releaseId,
      locale: en ? 'en' : 'zh-CN',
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
            new URLSearchParams({ releaseId, locale: en ? 'en' : 'zh-CN', ids }),
          { signal: active.signal },
        )
      : undefined;
    if (detailResponse && !detailResponse.ok) throw Error('details');
    const details: { items: components['schemas']['ProductDetail'][] } = detailResponse
      ? await detailResponse.json()
      : { items: [] };
    if (active.signal.aborted) return;
    status.textContent = t('count', data.total);
    const list = node('ul');
    const from =
      '/products-list?' + new URLSearchParams({ search: query, locale: en ? 'en' : 'zh-CN' });
    for (const item of data.items) {
      const product = details.items.find((detail) => detail.productId === item.productId);
      const li = node('li');
      const link = node('a', undefined, 'home-search-product');
      link.href =
        '/products-item?' +
        new URLSearchParams({
          pid: item.legacyPid ?? item.productId,
          locale: en ? 'en' : 'zh-CN',
          releaseId,
          from,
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
      const cutout = product?.specifications.cutout?.value;
      text.append(
        node(
          'small',
          (en ? 'Cutout: ' : '开孔：') +
            (cutout ? String(cutout).replace(/x/g, ' × ') : en ? 'Not stated' : '未标注'),
        ),
      );
      if (product) text.append(compactPrice(product));
      link.append(image, text, node('span', '›'));
      li.append(link);
      list.append(li);
    }
    results.append(list);
    if (!data.total) {
      const empty = node('div', undefined, 'p-3 text-sm');
      const assistant = node('a', t('askAssistant') + ' →', 'home-search-all');
      assistant.href =
        '/selection?' + new URLSearchParams({ question: query, locale: en ? 'en' : 'zh-CN' });
      empty.append(node('p', t('empty')), assistant);
      results.append(empty);
    }
    const all = node(
      'a',
      (data.total ? t('all', data.total) : t('browse')) + ' →',
      'home-search-all',
    );
    all.href = from;
    results.append(all);
  } catch {
    if (!active.signal.aborted) {
      publication = undefined;
      status.textContent = t('loadFailed');
    }
  }
}
// Use the same local suggestions for examples and typed queries.
form?.querySelectorAll<HTMLButtonElement>('[data-home-example]').forEach(button => {
  button.addEventListener('click', event => {
    if (!input) return;
    event.preventDefault();
    input.value = button.dataset.homeExample ?? '';
    input.focus();
    clearTimeout(timer);
    void search();
  });
});

const showcase = document.querySelector('.hero-showcase');
const controls = showcase?.querySelector<HTMLElement>('.hero-switch');
if (showcase && controls) {
  const links = showcase.querySelectorAll<HTMLAnchorElement>('.hero-product');
  const buttons = controls.querySelectorAll('button');
  controls.hidden = false;
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    buttons.forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
    links.forEach((item, i) => { item.hidden = i !== index; });
  }));
}

input?.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(() => void search(), 180);
});
input?.addEventListener('focus', () => {
  const results = document.querySelector<HTMLElement>('#home-search-results');
  if (results) results.hidden = false;
});
input?.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const results = document.querySelector<HTMLElement>('#home-search-results');
    if (results) results.hidden = true;
  }
});
