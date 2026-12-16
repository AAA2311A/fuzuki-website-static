import { mobileExperienceZh, mobileExperienceEn } from './locales/mobileExperience';

// ──────────────────── 移动工具面板 ────────────────────
export async function openMobileTool(kind: string, locale: string, trigger: HTMLElement) {
  const en = locale === 'en';
  const copy: Record<string, string> = en ? mobileExperienceEn : mobileExperienceZh;
  const t = (key: string) => copy['mobile.' + key];
  const dialog = document.createElement('dialog');
  dialog.className = 'legacy-mobile-tool mobile-tools-panel';
  const panel = document.createElement('div');
  panel.className = 'mobile-panel';
  const header = document.createElement('header');
  header.className = 'mobile-panel-header';
  const title = document.createElement('h2');
  title.textContent = t(kind + 'Title') as string;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', en ? 'Close' : '关闭');
  header.append(title, close);
  const body = document.createElement('div');
  body.className = 'mobile-panel-body';
  panel.append(header, body);
  const dock = document.querySelector('.mobile-dock')?.cloneNode(true) as HTMLElement | undefined;
  if (dock) {
    const footer = document.createElement('div');
    footer.className = 'mobile-panel-footer';
    dock.classList.add('mobile-dock-inside');
    dock.querySelectorAll<HTMLButtonElement>('[data-dock-kind]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.dockKind === kind);
      button.setAttribute('aria-pressed', String(button.dataset.dockKind === kind));
      button.onclick = () => {
        dialog.close();
        if (button.dataset.dockKind === kind) return;
        setTimeout(
          () =>
            document
              .querySelector<HTMLButtonElement>(
                '.mobile-dock:not(.mobile-dock-inside) [data-dock-kind=' +
                  button.dataset.dockKind +
                  ']',
              )
              ?.click(),
          0,
        );
      };
    });
    footer.append(dock);
    panel.append(footer);
  }
  dialog.append(panel);
  document.body.append(dialog);
  close.onclick = () => dialog.close();
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener(
    'close',
    () => {
      document.body.style.overflow = '';
      dialog.remove();
      trigger.focus({ preventScroll: true });
    },
    { once: true },
  );
  document.body.style.overflow = 'hidden';
  dialog.showModal();
  if (kind === 'contact') {
    body.innerHTML = `<section class="mobile-contact-content"><p class="mobile-contact-brand">FUZUKI 富崎</p><h3>${t('contactHeading')}</h3><p>${t('contactDescription')}</p><a class="mobile-contact-wechat" href="https://work.weixin.qq.com/ca/cawcde4d18610434ac" target="_blank" rel="noreferrer"><strong>${t('wechat')} ↗</strong><span>${t('wechatHint')}</span></a><a class="mt-3 flex min-h-[64px] flex-col justify-center gap-1 rounded-xl border border-gray-200 bg-gray-50 p-4 text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100" href="https://shop72851379.taobao.com/category.htm?topIds=531454322832" target="_blank" rel="noreferrer"><strong>${en ? 'Fuzuki Taobao store' : '富崎淘宝店'} ↗</strong><span class="text-sm">${en ? 'Visit the Fuzuki store' : '进入富崎淘宝店选购产品'}</span></a><h4>${t('phone')}</h4><div class="mobile-contact-phones"><a href="tel:13961210199">13961210199<span aria-hidden="true">↗</span></a></div><p class="mobile-place-hint">${t('keepPlace')}</p></section>`;
    return;
  }
  body.classList.add('catalog-downloads-embedded');
  let currentURL = new URL('/downloads?embedded=1&locale=' + locale, location.origin);
  let request: AbortController | undefined;
  dialog.addEventListener('close', () => request?.abort(), { once: true });

  // ──────────────────── 资料加载与原地导航 ────────────────────

  async function renderDownloads(url: URL, scrollToSection = false) {
    request?.abort();
    const activeRequest = new AbortController();
    request = activeRequest;
    if (!body.children.length) body.textContent = en ? 'Opening…' : '正在打开…';
    try {
      const response = await fetch(url, { signal: activeRequest.signal });
      if (!response.ok) {
        body.textContent = en ? 'Unable to open resources.' : '资料暂时无法打开，请重试。';
        return;
      }
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      await Promise.all(
        Array.from(doc.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).map(
          (link) => {
            if (
              Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).some(
                (existing) => existing.href === link.href,
              )
            )
              return;
            const stylesheet = document.createElement('link');
            stylesheet.rel = 'stylesheet';
            stylesheet.href = link.href;
            const ready = new Promise<void>((resolve) => {
              stylesheet.onload = () => resolve();
              stylesheet.onerror = () => resolve();
            });
            document.head.append(stylesheet);
            return ready;
          },
        ),
      );
      // Astro dev serves styles inline; production uses the stylesheet links above.
      doc.head.querySelectorAll<HTMLStyleElement>('style').forEach((style) => {
        const id = style.dataset.viteDevId;
        if (
          id &&
          Array.from(document.querySelectorAll<HTMLStyleElement>('style[data-vite-dev-id]')).some(
            (existing) => existing.dataset.viteDevId === id,
          )
        )
          return;
        const copy = document.createElement('style');
        copy.textContent = style.textContent;
        if (id) copy.dataset.viteDevId = id;
        document.head.append(copy);
      });
      if (activeRequest.signal.aborted || !dialog.open) return;
      const content = doc.querySelector('main');
      if (!content) return;
      content.querySelectorAll('script').forEach((script) => script.remove());
      const position = body.scrollTop;
      const focusedInput = body.contains(document.activeElement)
        ? (document.activeElement as HTMLInputElement)
        : undefined;
      const focusedName = focusedInput?.name;
      const selectionStart = focusedInput?.selectionStart;
      const selectionEnd = focusedInput?.selectionEnd;
      body.replaceChildren(...Array.from(content.children));
      const { filterDocuments } = await import('../filter-documents');
      filterDocuments(body, url);
      const downloads = body.querySelector<HTMLElement>('.public-downloads');
      downloads?.style.setProperty('padding-top', '20px');
      downloads?.querySelector('.public-page-eyebrow')?.remove();
      downloads?.querySelector('.container > p.muted')?.remove();

      currentURL = url;
      body.scrollTop = position;
      if (focusedName) {
        const input = body.querySelector<HTMLInputElement>('input[name="' + focusedName + '"]');
        input?.focus({ preventScroll: true });
        if (input && selectionStart != null && selectionEnd != null)
          input.setSelectionRange(selectionStart, selectionEnd);
      }
      if (scrollToSection && url.hash)
        body.querySelector(url.hash)?.scrollIntoView({ block: 'start' });
    } catch {
      if (!activeRequest.signal.aborted)
        body.textContent = en ? 'Unable to open resources.' : '资料暂时无法打开，请重试。';
    }
  }
  function destination(href: string) {
    const target = new URL(href, currentURL);
    if (target.origin !== location.origin || target.pathname !== '/downloads') return;
    const merged = new URL(currentURL);
    target.searchParams.forEach((value, key) => merged.searchParams.set(key, value));
    merged.hash = target.hash;
    return merged;
  }
  body.addEventListener('submit', (event) => {
    const form = event.target as HTMLFormElement;
    const target = destination(form.action);
    if (!target || form.method.toLowerCase() !== 'get') return;
    event.preventDefault();
    clearTimeout(searchTimer);
    new FormData(form).forEach((value, key) => target.searchParams.set(key, String(value)));
    target.searchParams.delete('limit');
    target.searchParams.delete('drawing');
    void renderDownloads(target);
  });
  let searchTimer: ReturnType<typeof setTimeout>;
  body.addEventListener('input', (event) => {
    const input = (event.target as Element).closest<HTMLInputElement>(
      'input[name="model"],input[name="language"]',
    );
    if (!input) return;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => input.form?.requestSubmit(), 180);
  });
  body.addEventListener('change', (event) => {
    const select = (event.target as Element).closest<HTMLSelectElement>('[data-cad-format]');
    select?.form?.requestSubmit();
  });
  body.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (
      !link ||
      link.target === '_blank' ||
      link.hasAttribute('download') ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const target = destination(link.href);
    if (!target) return;
    event.preventDefault();
    clearTimeout(searchTimer);
    if (target.search === currentURL.search && target.hash) {
      body.querySelector(target.hash)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    void renderDownloads(target, !link.hasAttribute('data-cad-more'));
  });
  await renderDownloads(currentURL);
}
