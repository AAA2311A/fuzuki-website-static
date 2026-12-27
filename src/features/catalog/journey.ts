import './saved-products';
import {
  cleanIds,
  estimatedTotal,
  COMPARE_KEY,
  INQUIRY_KEY,
  readComparison,
  readInquiry,
  validQuantity,
} from './journey-state';
import { filterComparison } from './comparison';
import { M0111_PID } from './product-navigation';

const locale = document.documentElement.lang === 'en' ? 'en' : 'zh-CN';
const english = locale === 'en';
const releaseId =
  document.querySelector<HTMLMetaElement>('meta[name="fuzuki-release"]')?.content ?? '';
let comparison: string[] = [];
let inquiry: ReturnType<typeof readInquiry> = [];
let storageAvailable = true;
try {
  comparison = readComparison(sessionStorage);
  inquiry = readInquiry(localStorage);
} catch {
  storageAvailable = false;
}
const tell = (message: string) => {
  document.querySelectorAll<HTMLElement>('[data-journey-status]').forEach((status) => {
    status.textContent = message;
  });
};
const urlFor = (path: string, ids: string[]) =>
  `${path}?${new URLSearchParams({ locale, releaseId, ids: ids.join(','), ...(path === '/inquiry' ? { quantities: ids.map((id) => inquiry.find((item) => item.pid === id)?.quantity ?? 1).join(',') } : {}) })}`;

// ──────────────────── 产品清单与显式导航 ────────────────────

function pricePreview(field: HTMLInputElement) {
  field.closest('.product-summary')?.querySelectorAll<HTMLElement>('[data-estimate-unit]').forEach(el => {
    const total = estimatedTotal(el.dataset.estimateUnit ?? '', field.value);
    el.hidden = !total || field.value === '1';
    el.textContent = el.hidden ? '' : (english ? 'Est. total ' : '预估合计 ') + '¥' + total;
  });
}

function paint(): void {
  document
    .querySelectorAll('[data-compare-count]')
    .forEach(
      (element) =>
        (element.textContent = english
          ? `${comparison.length} / 3 selected`
          : `已选 ${comparison.length} / 3 款`),
    );
  document.querySelectorAll<HTMLAnchorElement>('[data-compare-link]').forEach((link) => {
    link.href = urlFor('/compare', comparison);
    link.textContent = link.hasAttribute('data-compare-tray-link')
      ? `${english ? 'Compare products' : '查看对比'} →`
      : `${english ? 'Compare' : '产品对比'} (${comparison.length}/3)`;
  });
  document.querySelectorAll<HTMLAnchorElement>('[data-inquiry-link]').forEach((link) => {
    link.href = urlFor(
      '/inquiry',
      inquiry.map((item) => item.pid),
    );
    link.textContent = link.hasAttribute('data-inquiry-access-link')
      ? `${english ? 'Enquiry list' : '询价清单'}${inquiry.length ? ` (${inquiry.length})` : ''} →`
      : `${english ? 'Enquiry list' : '询价清单'} (${inquiry.length}/20)`;
  });
  document.querySelectorAll<HTMLButtonElement>('[data-add-compare]').forEach((button) => {
    const selected = comparison.includes(button.dataset.addCompare ?? '');
    const full = !selected && comparison.length >= 3;
    button.textContent = selected
      ? english
        ? '✓ Selected for comparison'
        : '✓ 已加入对比'
      : full
        ? english
          ? 'Comparison full (3)'
          : '对比已满（3款）'
        : english
          ? '+ Compare'
          : '+ 加入对比';
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = !selected && comparison.length >= 3;
    button.title = button.disabled
      ? english
        ? 'Compare up to 3 products. Remove one first.'
        : '最多对比3款，请先移出一款。'
      : '';
  });
  document.querySelectorAll<HTMLButtonElement>('[data-add-inquiry]').forEach((button) => {
    const item = inquiry.find((item) => item.pid === button.dataset.addInquiry);
    const selected = !!item;
    const field = button.closest('.product-summary')?.querySelector<HTMLInputElement>('[data-order-quantity]');
    if (field) {
      if (item) field.value = String(item.quantity);
      pricePreview(field);
      field.readOnly = selected;
      if (selected) field.setCustomValidity('');
      field.title = selected ? (english ? 'Edit in the enquiry list' : '在询价清单中修改数量') : '';
    }
    const full = !selected && inquiry.length >= 20;
    button.textContent = selected
      ? english
        ? '✓ Added · View enquiry'
        : '✓ 已加入询价 · 查看清单'
      : full
        ? english
          ? 'Enquiry full (20 models)'
          : '询价清单已满（20款）'
        : english
          ? '+ Add to enquiry'
          : '+ 加入询价清单';
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = !selected && inquiry.length >= 20;
    button.title = button.disabled
      ? english
        ? 'Enquiry limit: 20 products.'
        : '询价清单最多20款。'
      : '';
  });
  document
    .querySelectorAll<HTMLElement>('[data-compare-tray], .product-compare-tray')
    .forEach((tray) => {
      tray.hidden = comparison.length === 0;
    });
}
function persist(): void {
  try {
    sessionStorage.setItem(COMPARE_KEY, JSON.stringify(comparison));
  } catch {
    storageAvailable = false;
    tell(
      english
        ? 'Browser storage is unavailable. Use the list link before leaving.'
        : '浏览器存储不可用，离开前请通过清单链接继续。',
    );
  }
  paint();
}
function changeInquiry(
  change: (items: ReturnType<typeof readInquiry>) => ReturnType<typeof readInquiry>,
): void {
  let current = inquiry;
  try {
    current = readInquiry(localStorage);
  } catch {
    storageAvailable = false;
  }
  inquiry = change(current);
  try {
    const encoded = JSON.stringify(inquiry);
    if (encoded !== localStorage.getItem(INQUIRY_KEY)) localStorage.setItem(INQUIRY_KEY, encoded);
  } catch {
    storageAvailable = false;
    tell(
      english
        ? 'Browser storage is unavailable; use the current list link.'
        : '浏览器存储不可用，请通过当前清单链接继续。',
    );
  }
  paint();
}
function inquiryPageURL(): string {
  return urlFor(
    '/inquiry',
    inquiry.map((item) => item.pid),
  );
}
function syncInquiryPage(): void {
  if (document.querySelector('[data-journey-page="inquiry"]')) {
    const current = new URL(window.location.href);
    const ids = cleanIds((current.searchParams.get('ids') ?? '').split(','), 20);
    if (ids.join(',') !== inquiry.map((item) => item.pid).join(',')) {
      window.location.replace(inquiryPageURL());
      return;
    }
    document.querySelectorAll<HTMLInputElement>('[data-inquiry-quantity]').forEach((input) => {
      const item = inquiry.find((item) => item.pid === input.dataset.inquiryQuantity);
      if (item && input.getAttribute('aria-invalid') !== 'true')
        input.value = String(item.quantity);
    });
    window.history.replaceState(window.history.state, '', inquiryPageURL());
    updateInquirySummary();
  }
}
window.addEventListener('storage', (event) => {
  if (
    event.storageArea !== localStorage ||
    (event.key !== INQUIRY_KEY && event.key !== 'fuzuki.inquiry.v1' && event.key !== null)
  )
    return;
  try {
    inquiry = readInquiry(localStorage);
  } catch {
    return;
  }
  paint();
  syncInquiryPage();
});

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-add-compare]');
  if (button) {
    const id = button.dataset.addCompare ?? '';
    if (comparison.includes(id)) comparison = comparison.filter((value) => value !== id);
    else if (comparison.length >= 3) {
      tell(english ? 'Compare up to 3 products. Remove one first.' : '最多对比3款，请先移出一款。');
      return;
    } else comparison = cleanIds([...comparison, id], 3);
    persist();
    tell(english ? 'Comparison updated.' : '对比清单已更新。');
  }
});
document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-add-inquiry]');
  if (button) {
    const id = button.dataset.addInquiry ?? '';
    const field = button.closest('.product-summary')?.querySelector<HTMLInputElement>('[data-order-quantity]');
    const quantity = field ? validQuantity(field.value) : 1;
    if (!quantity) {
      field?.setCustomValidity(english ? 'Enter a whole number from 1 to 100000.' : '请输入 1 到 100000 的整数。');
      field?.reportValidity();
      return;
    }
    let alreadyAdded = false,
      full = false;
    changeInquiry((items) => {
      alreadyAdded = items.some((item) => item.pid === id);
      full = items.length >= 20;
      return alreadyAdded || full ? items : [...items, { pid: id, quantity }];
    });
    if (alreadyAdded) {
      window.location.assign(inquiryPageURL());
      return;
    }
    if (full) {
      tell(english ? 'Enquiry limit: 20 products.' : '询价清单最多20款。');
      return;
    }
    tell(english ? 'Enquiry updated.' : '询价清单已更新。');
  }
});
document.addEventListener('click', (event) => {
  if (!(event.target as Element).closest('[data-clear-comparison]')) return;
  comparison = [];
  persist();
});
document.addEventListener('input', event => {
  const field = event.target;
  if (field instanceof HTMLInputElement && field.hasAttribute('data-order-quantity')) {
    field.setCustomValidity('');
    pricePreview(field);
  }
});
window.addEventListener('pageshow', event => {
  if (!event.persisted || !document.querySelector('[data-order-quantity]')) return;
  try { inquiry = readInquiry(localStorage); } catch { return; }
  paint();
});
document.addEventListener('fuzuki:product-content', paint);
function documentContext(): void {
  const product =
    document.querySelector<HTMLElement>('dialog.product-preview [data-product-model]') ??
    document.querySelector<HTMLElement>('[data-product-model]');
  const query =
    product?.dataset.productModel ??
    new URLSearchParams(window.location.search).get('q') ??
    new URLSearchParams(window.location.search).get('search') ??
    '';
  const params = new URLSearchParams({
    locale,
    ...(releaseId ? { releaseId } : {}),
    ...(query ? { model: query.slice(0, 200) } : {}),
    ...(product?.dataset.productPid ? { productId: product.dataset.productPid } : {}),
  });
  document.querySelectorAll<HTMLAnchorElement>('[data-document-context]').forEach((link) => {
    link.href = '/downloads?' + params;
  });
}
document.addEventListener('fuzuki:product-content', documentContext);
documentContext();

// ──────────────────── 查询位置与详情返回 ────────────────────

if (window.location.pathname.replace(/\/$/, '') === '/products-list') {
  const savePosition = () => {
    try {
      sessionStorage.setItem(
        'fuzuki.catalog.return',
        JSON.stringify({
          path: window.location.pathname + window.location.search,
          scrollY: window.scrollY,
        }),
      );
    } catch {
      /* Native browser history remains available. */
    }
  };
  document
    .querySelectorAll<HTMLAnchorElement>('.card a[href^="/products-item?"]')
    .forEach((link) => {
      const target = new URL(link.href);
      // For the canonical pilot link, return via the same-origin referrer
      // instead of exposing search terms in the product URL.
      if (target.searchParams.get('pid') !== M0111_PID) {
        target.searchParams.set('from', window.location.pathname + window.location.search);
        link.href = target.pathname + target.search + target.hash;
      }
      link.addEventListener('click', savePosition);
    });
  if (new URLSearchParams(window.location.search).has('restore')) {
    try {
      const saved = JSON.parse(sessionStorage.getItem('fuzuki.catalog.return') ?? 'null') as {
        path: string;
        scrollY: number;
      } | null;
      const current = new URL(window.location.href);
      current.searchParams.delete('restore');
      if (saved?.path === current.pathname + current.search)
        requestAnimationFrame(() => window.scrollTo(0, saved.scrollY));
      window.history.replaceState(
        window.history.state,
        '',
        current.pathname + current.search + current.hash,
      );
    } catch {
      /* A blocked storage API does not prevent the list from rendering. */
    }
  }
} else if (window.location.pathname.replace(/\/$/, '') === '/products-item') {
  const query = new URLSearchParams(window.location.search);
  let from = query.get('from');
  if (!from && query.get('pid') === M0111_PID && document.referrer) {
    const referrer = new URL(document.referrer);
    from = referrer.href;
    if (referrer.origin === window.location.origin && referrer.pathname === '/') {
      try {
        const key = 'fuzuki.home.return.' + M0111_PID;
        from = sessionStorage.getItem(key);
        sessionStorage.removeItem(key);
      } catch { /* The default catalogue link is still usable. */ }
    }
  }
  if (from) {
    const target = new URL(from, window.location.origin);
    if (
      target.origin === window.location.origin &&
      target.pathname.replace(/\/$/, '') === '/products-list'
    ) {
      target.searchParams.set('restore', '1');
      const link = document.querySelector<HTMLAnchorElement>('main a[href^="/products-list?"]');
      if (link) link.href = target.pathname + target.search;
    }
  }
}

const page = document.querySelector<HTMLElement>('[data-journey-page]');
if (page) {
  const url = new URL(window.location.href);
  const ids = url.searchParams.get('ids');
  const comparePage = page.dataset.journeyPage === 'compare';
  const removeLinks = page.querySelectorAll<HTMLAnchorElement>('[data-remove-product]');
  const clear = document.querySelector<HTMLButtonElement>('[data-clear-journey]');
  const confirmClear = document.querySelector<HTMLButtonElement>('[data-confirm-clear-journey]');
  clear?.addEventListener('click', () => {
    if (confirmClear) confirmClear.hidden = false;
    if (clear) clear.hidden = true;
    const cancel = document.querySelector<HTMLButtonElement>('[data-cancel-clear-journey]');
    if (cancel) cancel.hidden = false;
  });
  confirmClear?.addEventListener('click', () => {
    if (comparePage) comparison = [];
    else changeInquiry(() => []);
    persist();
    window.location.assign(urlFor(comparePage ? '/compare' : '/inquiry', []));
  });
  if (ids === null) {
    const saved = comparePage ? comparison : inquiry.map((item) => item.pid);
    if (saved.length) window.location.replace(urlFor(comparePage ? '/compare' : '/inquiry', saved));
  } else if (comparePage) {
    comparison = removeLinks.length
      ? Array.from(removeLinks, link => link.dataset.removeProduct!)
      : cleanIds(ids.split(','), 3);
    persist();
  } else {
    const quantities = (url.searchParams.get('quantities') ?? '').split(',');
    changeInquiry((items) =>
      cleanIds(ids.split(','), 20).map((pid, index) => ({
        pid,
        quantity:
          validQuantity(quantities[index] ?? '') ??
          items.find((item) => item.pid === pid)?.quantity ??
          1,
      })),
    );
  }
  // Compare links already contain the remaining columns. Only the destination tab updates its list.
  if (!comparePage) {
    removeLinks.forEach((link) =>
      link.addEventListener('click', () => {
        changeInquiry((items) => items.filter((item) => item.pid !== link.dataset.removeProduct));
        link.href = inquiryPageURL();
        persist();
      }),
    );
  }
  const difference = page.querySelector<HTMLInputElement>('[data-only-differences]');
  difference?.addEventListener('change', () => {
    const rows = page.querySelectorAll<HTMLTableRowElement>('[data-comparison-field]');
    const visible = filterComparison(rows, difference.checked);
    const count = page.querySelector<HTMLElement>('[data-difference-count]')!;
    count.hidden = !difference.checked;
    count.textContent = english
      ? `Showing ${visible} / ${rows.length} specification rows. Sources and enquiry actions remain visible.`
      : `显示 ${visible} / ${rows.length} 项参数，资料出处与咨询入口保留。`;
  });
  document.querySelectorAll<HTMLInputElement>('[data-inquiry-quantity]').forEach((input) => {
    const id = input.dataset.inquiryQuantity ?? '';
    if (!url.searchParams.has('quantities'))
      input.value = String(inquiry.find((item) => item.pid === id)?.quantity ?? 1);
    const updateQuantity = () => {
      const quantity = validQuantity(input.value);
      input.setCustomValidity(
        quantity === null
          ? english
            ? 'Enter an integer from 1 to 100000'
            : '请输入1至100000的整数'
          : '',
      );
      input.setAttribute('aria-invalid', String(quantity === null));
      if (quantity !== null) {
        changeInquiry((items) =>
          items.map((item) => (item.pid === id ? { ...item, quantity } : item)),
        );
        const currentUrl = new URL(window.location.href);
        const selectedIds = cleanIds((currentUrl.searchParams.get('ids') ?? '').split(','), 20);
        currentUrl.searchParams.set(
          'quantities',
          selectedIds
            .map((pid) => inquiry.find((item) => item.pid === pid)?.quantity ?? 1)
            .join(','),
        );
        window.history.replaceState(
          window.history.state,
          '',
          currentUrl.pathname + currentUrl.search + currentUrl.hash,
        );
        persist();
      }
    };
    input.addEventListener('input', updateQuantity);
  });
}

function updateInquirySummary(): boolean {
  const fields = [...document.querySelectorAll<HTMLInputElement>('[data-inquiry-quantity]')];
  const summary = document.querySelector<HTMLTextAreaElement>('[data-summary]');
  const invalid = fields.some((input) => validQuantity(input.value) === null);
  document.querySelectorAll<HTMLButtonElement>('[data-copy-summary]').forEach((button) => {
    button.disabled = invalid;
  });
  if (!summary) return !invalid;
  summary.hidden = invalid;
  if (invalid) {
    summary.value = '';
    return false;
  }
  if (fields.length)
    summary.value = [
      english ? 'FUZUKI product enquiry' : '富崎 FUZUKI · 产品询价清单',
      ...fields.map(
        (input, index) =>
          `${index + 1}. ${input.dataset.productName}\n${english ? 'Quantity' : '数量'}: ${input.value}\n${new URL(input.dataset.productUrl ?? '/', window.location.origin).href}`,
      ),
      english
        ? 'Please confirm complete models, units, prices, tax, lead time and freight. This enquiry is not an order or a confirmation of compatibility.'
        : '请核对完整型号、数量单位、价格、税口径、交期与运费。此清单用于咨询，不代表订单或已确认适配。',
    ].join('\n\n');
  return true;
}
document.querySelectorAll<HTMLInputElement>('[data-inquiry-quantity]').forEach((input) =>
  input.addEventListener('input', () => {
    let error = input.parentElement?.querySelector<HTMLElement>('[data-quantity-error]');
    if (!error) {
      error = document.createElement('p');
      error.dataset.quantityError = '';
      error.setAttribute('role', 'alert');
      input.insertAdjacentElement('afterend', error);
    }
    error.textContent = input.validationMessage;
    error.hidden = !input.validationMessage;
    updateInquirySummary();
  }),
);
updateInquirySummary();
document
  .querySelector<HTMLButtonElement>('[data-cancel-clear-journey]')
  ?.addEventListener('click', () => {
    const confirm = document.querySelector<HTMLButtonElement>('[data-confirm-clear-journey]');
    if (confirm) confirm.hidden = true;
    const clear = document.querySelector<HTMLButtonElement>('[data-clear-journey]');
    if (clear) clear.hidden = false;
    const cancel = document.querySelector<HTMLButtonElement>('[data-cancel-clear-journey]');
    if (cancel) cancel.hidden = true;
  });
// ──────────────────── 人工复制与咨询交接 ────────────────────

const copyComparison = document.querySelector<HTMLButtonElement>('[data-copy-comparison]');
copyComparison?.addEventListener('click', async () => {
  const href = new URL(copyComparison.dataset.copyComparison!, window.location.origin).href;
  const field = document.querySelector<HTMLTextAreaElement>('[data-comparison-link]')!;
  try {
    await navigator.clipboard.writeText(href);
    field.hidden = true;
    tell(english ? 'Comparison link copied.' : '对比链接已复制。');
  } catch {
    field.value = href;
    field.hidden = false;
    field.focus();
    field.select();
    tell(english ? 'Copy the selected comparison link manually.' : '请手动复制已选中的对比链接。');
  }
});

document.addEventListener('click', async (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-copy-public-link]');
  if (!button?.dataset.copyPublicLink) return;
  const url = new URL(button.dataset.copyPublicLink, window.location.origin);
  const text = `${button.dataset.copyPublicName ?? ''}\n${url.href}\n${english ? 'Series and catalogue references retain their stated scope; verify the exact suffix and installation conditions.' : '系列参考与目录页保留原适用范围，请核对完整后缀及安装条件。'}`;
  try {
    await navigator.clipboard.writeText(text);
    tell(
      english
        ? 'Bundle link copied. Paste it explicitly to share.'
        : '资料包链接已复制，请自行粘贴发送。',
    );
  } catch {
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.value = text;
    field.setAttribute(
      'aria-label',
      english ? 'Bundle link for manual copying' : '资料包链接，供手动复制',
    );
    button.insertAdjacentElement('afterend', field);
    field.focus();
    field.select();
    tell(english ? 'Select and copy the link manually.' : '请全选并手动复制链接。');
  }
});

document.querySelectorAll<HTMLButtonElement>('[data-copy-summary]').forEach((button) =>
  button.addEventListener('click', async () => {
    const fields = [...document.querySelectorAll<HTMLInputElement>('[data-inquiry-quantity]')];
    if (!updateInquirySummary()) return;
    if (fields.some((input) => !input.reportValidity())) return;
    const summary = document.querySelector<HTMLTextAreaElement>('[data-summary]');
    if (!summary) return;
    if (fields.length) {
      const lines = fields.map(
        (input, index) =>
          `${index + 1}. ${input.dataset.productName}\n${english ? 'Quantity' : '数量'}: ${input.value}\n${new URL(input.dataset.productUrl ?? '/', window.location.origin).href}`,
      );
      summary.value = [
        english ? 'FUZUKI product enquiry' : '富崎 FUZUKI · 产品询价清单',
        ...lines,
        english
          ? 'Please confirm complete models, units, prices, tax, lead time and freight. This enquiry is not an order or a confirmation of compatibility.'
          : '请核对完整型号、数量单位、价格、税口径、交期与运费。此清单用于咨询，不代表订单或已确认适配。',
      ].join('\n\n');
    }
    try {
      await navigator.clipboard.writeText(summary.value);
      tell(
        english
          ? 'Copied. Open WeCom and paste explicitly to send.'
          : '已复制，请打开企业微信后自行粘贴发送。',
      );
    } catch {
      summary.focus();
      summary.select();
      tell(english ? 'Select and copy the summary manually.' : '请手动复制已选中的咨询摘要。');
    }
  }),
);
paint();
if (!storageAvailable)
  tell(
    english
      ? 'Browser storage is unavailable; use the current list links.'
      : '浏览器存储不可用，请使用当前清单链接继续。',
  );

// ──────────────────── 产品图片切换 ────────────────────
document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-gallery-image]');
  if (!button) return;
  const gallery = button.closest('.product-visual-guide');
  const link = gallery?.querySelector<HTMLElement>('[data-gallery-main]');
  const image = link?.querySelector('img');
  if (!link || !image) return;
  image.removeAttribute('srcset');
  image.src = button.dataset.galleryImage as string;
  if (link instanceof HTMLAnchorElement) link.href = image.src;
  image.alt = button.dataset.galleryAlt ?? '';
  gallery?.querySelectorAll<HTMLElement>('[data-gallery-caption]').forEach((caption) => {
    caption.hidden = caption.dataset.galleryCaption !== button.dataset.galleryIndex;
  });
  gallery?.querySelectorAll<HTMLButtonElement>('[data-gallery-image]').forEach((item) => {
    item.setAttribute('aria-pressed', String(item === button));
    item.classList.toggle('is-selected', item === button);
  });
  const count = gallery?.querySelector('[data-gallery-count]');
  if (count) count.textContent = `${button.dataset.galleryIndex} / ${button.dataset.galleryTotal}`;
});
