import { publicPreviewUrl } from './public-file';

export function openDocumentPreview(trigger: HTMLElement) {
  const section = trigger.closest('[data-product-documents]') as HTMLElement;
  const item = trigger.closest('[data-document-url]') as HTMLElement;
  const panel = section.querySelector('[data-document-preview-panel]') as HTMLElement;
  const list = section.querySelector('[data-document-list]') as HTMLElement;
  const url = publicPreviewUrl(item.dataset.documentUrl as string);
  const name = item.dataset.documentTitle as string;
  const english = document.documentElement.lang === 'en';
  panel.replaceChildren();
  panel.className = 'rounded-xl border border-gray-200 dark:border-gray-700 p-3';
  const controls = document.createElement('div');
  controls.className = 'flex flex-wrap items-center justify-between gap-3 mb-3';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'min-h-[44px] text-sm font-bold underline';
  back.textContent = english ? '← Back to documents' : '← 返回资料列表';
  back.onclick = () => {
    panel.hidden = true;
    list.hidden = false;
    trigger.focus({ preventScroll: true });
  };
  const open = document.createElement('a');
  open.href = url;
  open.target = '_blank';
  open.rel = 'noreferrer';
  open.className = 'inline-flex min-h-[44px] items-center text-sm underline';
  open.textContent = english ? 'Open original ↗' : '打开原文件 ↗';
  controls.append(back, open);
  const title = document.createElement('p');
  title.className = 'text-sm font-semibold mb-3 break-words';
  title.textContent = name;
  panel.append(controls, title);
  const scope = item.querySelector('[data-document-scope-copy]');
  if (scope) panel.append(scope.cloneNode(true));
  if (item.dataset.documentFormat === 'PDF') {
    const frame = document.createElement('iframe');
    frame.src = url;
    frame.title = name;
    frame.className = 'w-full border-0 bg-gray-50';
    frame.style.cssText = 'height:65vh;min-height:360px';
    panel.append(frame);
  } else {
    const image = document.createElement('img');
    image.src = url;
    image.alt = name;
    image.className = 'w-full h-auto';
    panel.append(image);
  }
  list.hidden = true;
  panel.hidden = false;
}
