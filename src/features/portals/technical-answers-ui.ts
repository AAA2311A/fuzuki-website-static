import { matchQuestion, normalizeQuestion } from './technical-search';

function setupAnswers(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('.tq-find input')!;
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-filter]');
  const reset = root.querySelector<HTMLButtonElement>('[data-reset]')!;
  const other = root.querySelector<HTMLAnchorElement>('.tq-lang')!;
  const status = root.querySelector<HTMLElement>('[data-count]')!;
  const empty = root.querySelector<HTMLElement>('.tq-none')!;
  const base = other.getAttribute('href')!.split('#')[0];
  const entries = Array.from(root.querySelectorAll<HTMLDetailsElement>('.tq-entry'));
  const data = entries.map(el => [el.dataset.terms ?? '', el.querySelector('.tq-meta')!.textContent,
    el.querySelector('.tq-title strong')!.textContent,
    ...Array.from(el.querySelectorAll('p'), p => p.textContent)].map(normalizeQuestion).join('|'));
  let group = 'all';
  function setLanguageLink() {
    const current = entries.find(el => el.open && !el.hidden);
    other.setAttribute('href', base + '#' + (current?.id ?? root.id));
  }
  function showResults() {
    const query = input.value.trim();
    const filtered = !!query || group !== 'all';
    let n = 0;
    entries.forEach((el, i) => {
      el.hidden = (group !== 'all' && el.dataset.group !== group) ||
        !matchQuestion(data[i] ?? '', query);
      if (!el.hidden) n++;
      el.open = !el.hidden && n === 1;
    });
    buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.filter === group)));
    status.textContent = n + (root.lang === 'en' ? (n === 1 ? ' question' : ' questions') : ' 个问题');
    empty.hidden = n !== 0;
    reset.hidden = !filtered;
    setLanguageLink();
  }
  function filter() {
    if (location.hash.startsWith('#qa-') || location.hash.startsWith('#guide-')) history.replaceState(history.state, '', '#' + root.id);
    showResults();
  }
  buttons.forEach(btn => btn.addEventListener('click', () => {
    group = btn.dataset.filter!;
    filter();
  }));
  input.addEventListener('input', filter);
  reset.addEventListener('click', () => {
    group = 'all';
    input.value = '';
    filter();
    input.focus();
  });
  for (const entry of entries) entry.addEventListener('toggle', () => {
    if (entry.open) entries.forEach(el => { if (el !== entry) el.open = false; });
    setLanguageLink();
  });
  function followLink() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const entry = entries.find(el => el === target || el.contains(target));
    if (!entry) return;
    group = 'all';
    input.value = '';
    showResults();
    entries.forEach(el => { el.open = el === entry; });
    setLanguageLink();
    requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
  }
  window.addEventListener('hashchange', followLink);
  root.querySelectorAll<HTMLElement>('[data-enhanced]').forEach(el => { el.hidden = false; });
  followLink();
}
const guide = document.getElementById('technical-answers');
if (guide) setupAnswers(guide);
export {};
