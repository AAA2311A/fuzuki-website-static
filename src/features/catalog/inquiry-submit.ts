import { publicApi as api } from '../../lib/api';
import { INQUIRY_KEY, validQuantity, takeSelectionNote } from './journey-state';



export function setupInquiry(section: HTMLElement) {
  const t = (zh: string, en: string) => (section.dataset.locale === 'en' ? en : zh);
  const form = section.querySelector('form');
  if (!form) return;
  const contact = form.querySelector<HTMLInputElement>('[data-contact]');
  const note = form.querySelector<HTMLTextAreaElement>('[data-note]');
  const consent = form.querySelector<HTMLInputElement>('[data-consent]');
  const send = form.querySelector('button');
  const error = form.querySelector<HTMLElement>('[role="alert"]');
  const status = section.querySelector<HTMLElement>('[role="status"]');
  const restart = section.querySelector<HTMLButtonElement>('[data-restart]');
  if (!contact || !note || !consent || !send || !error || !status || !restart) return;
  const page = section.closest('[data-journey-page]') ?? document;
  for (const img of page.querySelectorAll<HTMLImageElement>('.product-inquiry-image img')) {
    const loaded = () => { if (img.naturalWidth) img.dataset.loaded = 'true'; };
    if (img.complete) loaded();
    else img.addEventListener('load', loaded, { once: true });
  }
  const quantities = [...page.querySelectorAll<HTMLInputElement>('[data-inquiry-quantity]')];
  const count = page.querySelector<HTMLElement>('[data-inquiry-count]');
  const review = quantities.filter(field => field.dataset.review === 'true').length;
  if (quantities.length && !note.value) {
    try { note.value = takeSelectionNote(sessionStorage, location.pathname + location.search); }
    catch { /* A browser may block tab storage. The list can still be submitted. */ }
  }
  if (count) count.textContent = t(
    '已选 ' + quantities.length + ' / 20 款' + (review ? '，其中 ' + review + ' 款待核' : '') + '。数量单位请与技术人员确认。',
    quantities.length + ' / 20 items' + (review ? ' · ' + review + ' to verify' : '') + '. Confirm quantity units with our team.',
  );
  const download = document.querySelector<HTMLButtonElement>('[data-export-summary]');
  const summary = document.querySelector<HTMLTextAreaElement>('[data-summary]');
  download?.addEventListener('click', () => {
    if (
      !summary?.value ||
      summary.hidden ||
      quantities.some((field) => !validQuantity(field.value))
    )
      return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob(['\uFEFF', summary.value], { type: 'text/plain;charset=utf-8' }),
    );
    link.download = 'FUZUKI-enquiry.txt';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  const getPayload = () => ({
    items: quantities.map((field) => ({
      name: field.dataset.inquiryModel?.trim() ?? '',
      quantity: validQuantity(field.value) ?? 0,
    })),
    contact: contact.value.trim(),
    note: note.value.trim(),
    consent: true,
  });
  // Bind approval to the exact snapshot. Never persist the contact or note in browser storage.
  let approved = '';
  let pending = false;
  const attempts = new Map<string, { id: string; receipt?: string }>();
  const update = () => {
    const payload = getPayload();
    if (download) download.disabled = payload.items.some((item) => !item.quantity);
    send.disabled =
      section.dataset.preview === 'true' ||
      pending ||
      form.hidden ||
      !consent.checked ||
      !payload.contact ||
      !payload.items.length ||
      payload.items.some((item) => !item.quantity || !item.name) ||
      JSON.stringify(payload) !== approved;
  };
  const invalidate = () => {
    consent.checked = false;
    approved = '';
    error.hidden = true;
    update();
  };
  for (const field of [...quantities, note, contact]) field.addEventListener('input', invalidate);
  window.addEventListener('storage', (event) => {
    if (event.key === INQUIRY_KEY || event.key === 'fuzuki.inquiry.v1' || event.key === null)
      invalidate();
  });
  consent.addEventListener('change', () => {
    approved = consent.checked ? JSON.stringify(getPayload()) : '';
    update();
  });
  restart.addEventListener('click', () => {
    form.hidden = false;
    status.hidden = restart.hidden = true;
    invalidate();
    contact.focus();
  });
  const received = (ref: string) => {
    status.textContent = t('已受理，询价编号 ', 'Enquiry received · ') + ref;
    form.hidden = true;
    status.hidden = restart.hidden = false;
    form.reset();
    invalidate();
  };
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    update();
    if (send.disabled) return;
    const body = getPayload();
    const key = JSON.stringify(body);
    const previous = attempts.get(key);
    if (previous?.receipt) return received(previous.receipt);
    pending = true;
    error.hidden = true;
    send.textContent = t('提交中…', 'Sending…');
    for (const field of [...quantities, note, contact, consent, send]) field.disabled = true;
    const fail = (message: string) => {
      error.textContent = message;
      error.hidden = false;
    };
    try {
      const attempt = previous ?? { id: crypto.randomUUID() };
      attempts.set(key, attempt);
      const { data, response } = await api.POST('/public/selection/inquiry', {
        body: { ...body, requestId: attempt.id },
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 201 && data && /^FZ-[A-F0-9]{16}$/.test(data.reference)) {
        attempts.set(key, { id: attempt.id, receipt: data.reference });
        received(data.reference);
      } else if (response.status === 400) {
        fail(
          t(
            '请核对电话或邮箱、型号和数量后重试。',
            'Check your phone or email, models and quantities, then retry.',
          ),
        );
      } else if (response.status === 429) {
        fail(t('提交过于频繁，请稍后重试。', 'Too many requests. Please retry later.'));
      } else throw new Error();
    } catch {
      fail(
        t(
          '暂未收到回执，请重试或复制清单联系企微。',
          'No receipt yet. Retry or copy the list for WeCom.',
        ),
      );
    } finally {
      pending = false;
      for (const field of [...quantities, note, contact, consent]) field.disabled = false;
      send.textContent = t('确认提交询价', 'Send enquiry');
      update();
    }
  });
  invalidate();
}
