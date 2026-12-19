import '@vitejs/plugin-react/preamble';
import { createRoot } from 'react-dom/client';
import type { components } from '@fuzuki/api-client/public';
import SelectionPanel from './SelectionPanel';

export function openSelection(
  releaseId: string,
  locale: components['schemas']['Locale'],
  trigger: HTMLElement,
): void {
  const current = document.querySelector<HTMLTextAreaElement>(
    '.selection-studio #selection-question',
  );
  if (current) {
    current.focus({ preventScroll: true });
    current.scrollIntoView({ block: 'center' });
    return;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'legacy-mobile-tool mobile-tools-panel-selection';
  dialog.setAttribute('aria-label', locale === 'en' ? 'Selection assistant' : '选型助手');
  const panel = document.createElement('div');
  panel.className = 'mobile-panel';
  const header = document.createElement('header');
  header.className = 'mobile-panel-header';
  const title = document.createElement('h2');
  title.textContent = locale === 'en' ? 'Selection assistant' : '选型助手';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.textContent = '×';
  closeButton.setAttribute('aria-label', locale === 'en' ? 'Close' : '关闭');
  header.append(title, closeButton);
  const host = document.createElement('div');
  host.className = 'mobile-panel-body';
  panel.append(header, host);
  const dock = document
    .querySelector<HTMLElement>('.mobile-dock:not(.mobile-dock-inside)')
    ?.cloneNode(true) as HTMLElement | undefined;
  if (dock) {
    const footer = document.createElement('div');
    footer.className = 'mobile-panel-footer';
    dock.classList.add('mobile-dock-inside');
    dock.querySelectorAll<HTMLButtonElement>('[data-dock-kind]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.dockKind === 'selection');
      button.setAttribute('aria-pressed', String(button.dataset.dockKind === 'selection'));
      button.onclick = () => {
        dialog.close();
        if (button.dataset.dockKind !== 'selection')
          requestAnimationFrame(() =>
            document
              .querySelector<HTMLButtonElement>(
                `.mobile-dock:not(.mobile-dock-inside) [data-dock-kind="${button.dataset.dockKind}"]`,
              )
              ?.click(),
          );
      };
    });
    footer.append(dock);
    panel.append(footer);
  }
  dialog.append(panel);
  document.body.append(dialog);
  const root = createRoot(host);
  const close = () => dialog.close();
  closeButton.onclick = close;
  const overflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  dialog.addEventListener(
    'close',
    () => {
      root.unmount();
      dialog.remove();
      document.body.style.overflow = overflow;
      trigger.focus({ preventScroll: true });
    },
    { once: true },
  );
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  // Only a standalone product page has this wrapper. Previews and other
  // pages must not reuse a previous product or a query from browser storage.
  const question = document.querySelector<HTMLElement>(
    '.products-detail-page[data-product-question]',
  )?.dataset.productQuestion;
  root.render(
    <SelectionPanel
      releaseId={releaseId}
      locale={locale}
      onClose={close}
      initialQuestion={question}
      initialBrand={question ? 'fuzuki' : 'all'}
    />,
  );
  dialog.showModal();
}
