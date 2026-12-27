import { documentAddress, filterDocuments } from './filter-documents';
filterDocuments(document, new URL(location.href));
let pending: AbortController | undefined;
let timer: ReturnType<typeof setTimeout>;

async function update(url: URL, selector: string, cleared?: HTMLFormElement | null) {
  pending?.abort();
  const request = new AbortController();
  pending = request;
  const section = document.querySelector<HTMLElement>(selector);
  if (!section) return;
  // 点击预览或切换表单时，输入可能仍在防抖。清除链接仅重置所在的表单。
  for (const form of document.querySelectorAll<HTMLFormElement>(
    'main [data-cad-search], main [data-catalog-language-search]',
  )) {
    if (form === cleared) continue;
    new FormData(form).forEach((value, key) => url.searchParams.set(key, String(value)));
  }
  try {
    const response = await fetch(url, { signal: request.signal });
    if (!response.ok) return;
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const next = doc.querySelector(selector);
    if (!next || request.signal.aborted) return;
    const input = document.activeElement as HTMLInputElement;
    const focused = section.contains(input) && (input.name === 'model' || input.name === 'language');
    const start = focused ? input.selectionStart : null;
    const end = focused ? input.selectionEnd : null;
    const address = documentAddress(new URL(location.href), url);
    next.querySelectorAll('script').forEach((script) => script.remove());
    section.replaceWith(next);
    filterDocuments(document, address);
    if (focused) {
      const field = next.querySelector<HTMLInputElement>('input[name=' + input.name + ']');
      field?.focus({ preventScroll: true });
      if (start !== null && end !== null) field?.setSelectionRange(start, end);
    }
    history.replaceState(history.state, '', address);
    // 页头不随资料区替换。沿用各语言链接的目标语种和回程地址，只同步资料状态。
    for (const link of document.querySelectorAll<HTMLAnchorElement>('.site-language-switcher a[lang]')) {
      const target = documentAddress(new URL(link.href), url);
      link.href = target.pathname + target.search + target.hash;
    }
    if (url.searchParams.has('preview') || url.searchParams.has('drawing')) {
      const destination = url.searchParams.get('drawing')
        ? document.querySelector('[data-cad-preview]')
        : document.getElementById(url.hash.slice(1));
      destination?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  } catch {
    /* Keep the last usable result when a request is interrupted. */
  }
}
document.addEventListener('submit', (event) => {
  const form = event.target as HTMLFormElement;
  if (
    !form.matches('[data-cad-search],[data-catalog-language-search]') ||
    form.closest('.legacy-mobile-tool')
  )
    return;
  event.preventDefault();
  clearTimeout(timer);
  void update(
    new URL(form.action),
    form.matches('[data-catalog-language-search]')
      ? '[data-catalogs-section]'
      : '[data-cad-section]',
  );
});
document.addEventListener('change', (event) => {
  const select = (event.target as Element).closest<HTMLSelectElement>('[data-cad-format]');
  if (select && !select.closest('.legacy-mobile-tool')) select.form?.requestSubmit();
});
document.addEventListener('input', (event) => {
  const input = (event.target as Element).closest<HTMLInputElement>(
    '[data-cad-search] input[name=model],[data-catalog-language-search] input[name=language]',
  );
  if (!input || input.closest('.legacy-mobile-tool')) return;
  pending?.abort();
  clearTimeout(timer);
  timer = setTimeout(() => input.form?.requestSubmit(), 180);
});
document.addEventListener('click', (event) => {
  const a = (event.target as Element).closest<HTMLAnchorElement>(
    '[data-cad-section] a[href],[data-catalogs-section] a[href]',
  );
  if (
    !a ||
    a.closest('.legacy-mobile-tool') ||
    a.matches('[href^="#"]') ||
    a.hasAttribute('download') ||
    a.target === '_blank' ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const url = new URL(a.href);
  if (url.origin !== location.origin || url.pathname !== '/downloads') return;
  event.preventDefault();
  clearTimeout(timer);
  void update(
    url,
    a.closest('[data-catalogs-section]')
      ? url.searchParams.get('preview') || document.querySelector('[data-catalogs-section] iframe')
        ? 'main'
        : '[data-catalogs-section]'
      : '[data-cad-section]',
    a.closest('form'),
  );
});
