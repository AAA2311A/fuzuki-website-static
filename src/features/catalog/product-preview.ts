let active: HTMLDialogElement | undefined;
let controller: AbortController | undefined;
const publishedArticles = new Map<string, Element>();

async function productArticle(
  url: URL,
  request: AbortController,
  english: boolean,
): Promise<Element> {
  const key = url.searchParams.has('releaseId') ? url.href : undefined;
  const cached = key ? publishedArticles.get(key) : undefined;
  if (cached) return cached;
  const response = await fetch(url, { signal: request.signal, credentials: 'same-origin' });
  if (!response.ok) throw Error(english ? 'Product could not be loaded.' : '暂时无法读取产品。');
  const source = new window.DOMParser().parseFromString(await response.text(), 'text/html');
  const article = source.querySelector('article');
  if (!article) throw Error(english ? 'Product details are unavailable.' : '产品详情暂不可用。');
  article.querySelectorAll('script').forEach((script) => script.remove());
  // Published product HTML is immutable within its explicit release. Clone it for each dialog.
  if (key && !request.signal.aborted) {
    publishedArticles.set(key, article);
    if (publishedArticles.size > 8)
      for (const oldest of publishedArticles.keys()) {
        publishedArticles.delete(oldest);
        break;
      }
  }
  return article;
}

export async function openProductPreview(href: string, trigger?: HTMLElement): Promise<void> {
  active?.close();
  controller?.abort();
  const request = new AbortController();
  controller = request;
  const english = document.documentElement.lang === 'en';
  const dialog = document.createElement('dialog');
  dialog.className = 'product-preview product-flow-preview';
  dialog.setAttribute('aria-label', english ? 'Product details' : '产品详情');
  document.body.style.overflow = 'hidden';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'preview-close';
  close.textContent = '×';
  close.setAttribute('aria-label', english ? 'Close product details' : '关闭产品详情');
  const heading = document.createElement('strong');
  heading.textContent = english ? 'Product details' : '产品详情';
  const header = document.createElement('header');
  header.className = 'product-preview-header mobile-panel-header';
  header.append(heading, close);
  const detailLink = document.createElement('a');
  detailLink.href = href;
  detailLink.textContent = english ? 'Full product page ↗' : '完整产品页 ↗';
  const footer = document.createElement('footer');
  footer.className = 'product-preview-footer mobile-panel-footer';
  footer.append(detailLink);
  const content = document.createElement('div');
  content.className = 'mobile-panel-body';
  content.setAttribute('aria-live', 'polite');
  content.textContent = english ? 'Loading product specifications…' : '正在读取产品规格…';
  const panel = document.createElement('div');
  panel.className = 'mobile-panel';
  panel.append(header, content, footer);
  dialog.append(panel);
  document.body.append(dialog);
  active = dialog;
  const pageUrl = new URL(window.location.href);
  const productUrl = new URL(href, window.location.href);
  const directPreview = pageUrl.searchParams.get('preview') === productUrl.searchParams.get('pid');
  pageUrl.searchParams.set('preview', productUrl.searchParams.get('pid') ?? '');
  window.history[directPreview ? 'replaceState' : 'pushState'](
    { ...window.history.state, fuzukiProductPreview: true },
    '',
    pageUrl.pathname + pageUrl.search + pageUrl.hash,
  );
  close.addEventListener('click', () => dialog.close());
  const onBack = () => {
    if (!new URLSearchParams(window.location.search).has('preview')) dialog.close();
  };
  window.addEventListener('popstate', onBack);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      )
        dialog.close();
    }
  });
  dialog.addEventListener(
    'close',
    () => {
      request.abort();
      window.removeEventListener('popstate', onBack);
      dialog.remove();
      document.body.style.overflow = '';
      if (active === dialog) {
        active = undefined;
        const current = new URL(window.location.href);
        if (!directPreview && current.searchParams.has('preview')) window.history.back();
        current.searchParams.delete('preview');
        window.history.replaceState(
          window.history.state,
          '',
          current.pathname + current.search + current.hash,
        );
      }
      trigger?.focus();
      document.dispatchEvent(new window.Event('fuzuki:product-content'));
    },
    { once: true },
  );
  dialog.showModal();
  close.focus();
  try {
    const article = await productArticle(productUrl, request, english);
    if (request.signal.aborted) return;
    const compact = document.importNode(article, true);
    compact.classList.add('product-detail-compact');
    compact.querySelector('.product-detail-sections')?.remove();
    const from = productUrl.searchParams.get('from');
    if (from?.startsWith('/products-list?')) {
      for (const link of compact.querySelectorAll<HTMLAnchorElement>('[data-series-choices] a')) {
        const target = new URL(link.href);
        target.searchParams.set('from', from);
        link.href = target.pathname + target.search;
      }
    }
    content.replaceChildren(compact);
    const status = document.createElement('p');
    status.dataset.journeyStatus = '';
    status.setAttribute('role', 'status');
    content.append(status);
    document.dispatchEvent(new window.Event('fuzuki:product-content'));
  } catch (error) {
    if (!request.signal.aborted)
      content.textContent = error instanceof Error ? error.message : String(error);
  }
}
