export function openImagePreview(href: string, title: string, trigger: HTMLElement): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'image-preview';
  dialog.setAttribute('aria-label', title);
  const close = document.createElement('button');
  close.textContent = document.documentElement.lang === 'en' ? 'Close preview ×' : '关闭预览 ×';
  const image = document.createElement('img');
  image.src = href;
  image.alt = title;
  const original = document.createElement('a');
  original.href = href;
  original.textContent = document.documentElement.lang === 'en' ? 'Open original ↗' : '打开原图 ↗';
  original.target = '_blank';
  original.rel = 'noreferrer';
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener(
    'close',
    () => {
      dialog.remove();
      trigger.focus();
    },
    { once: true },
  );
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.append(close, image, original);
  document.body.append(dialog);
  dialog.showModal();
}
