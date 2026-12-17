'use strict';
// Share only confirmed models, quantities and request type.
const exportLinks = (() => {
  const base = new URL('/export/',location.href).href;
  const known = new Map(products.map(p => [p.model.toLowerCase(), p]));
  const product = value => known.get(value?.toLowerCase());
  function modelLink(p) {
    const url = new URL(base);
    url.searchParams.set('model',p.model);
    return url.href;
  }
  function listLink(type, items) {
    // Keep quantities in the fragment so normal HTTP requests never include them.
    const params = new URLSearchParams({request:type});
    if (!Object.hasOwn(requestTypes,type) || items.length > 20) return;
    const seen = new Set();
    for (const {model,quantity} of items) {
      if (!byModel.has(model) || seen.has(model) || !validQuantity(quantity) || quantity > 100000) return;
      seen.add(model);
      params.append('model',model);
      params.append('qty',quantity);
    }
    return base + '#' + params;
  }
  function readList(hash) {
    if (hash.length > 2048) return;
    const params = new URLSearchParams(hash.slice(1));
    const type = params.get('request');
    const models = params.getAll('model');
    const counts = params.getAll('qty');
    if (params.getAll('request').length !== 1 || !Object.hasOwn(requestTypes,type) ||
        [...params.keys()].some(key => !['request','model','qty'].includes(key)) ||
        models.length !== counts.length || counts.some(n => !/^[1-9]\d{0,5}$/.test(n))) return;
    const items = models.map((value,i) => {
      const model = product(value)?.model;
      return {model, original:model, quantity:Number(counts[i])};
    });
    if (listLink(type,items)) return {type,items};
  }
  return {product,modelLink,listLink,readList};
})();

(() => {
  const copyList = $('#copy-list');
  const copyModel = $('#copy-model');
  const review = $('#shared-review');
  const accept = $('#accept-shared');
  const cancel = $('#cancel-shared');

  const search = $('#query');
  let pendingSearch;
  let lastModel;
  function trackSearch() {
    clearTimeout(pendingSearch);
    const p = exportLinks.product(search.value.trim());
    if (!p || lastModel === p.model) return;
    lastModel = p.model;
    window.FZTrack('export_search',p.model);
  }
  search.addEventListener('input',event => {
    clearTimeout(pendingSearch);
    lastModel = undefined;
    if (!event.isComposing) pendingSearch = setTimeout(trackSearch,650);
  });
  search.addEventListener('keydown',event => {
    if (event.key === 'Enter' && !event.isComposing) trackSearch();
  });

  function setCopy(button, href) {
    const status = button.nextElementSibling;
    const manual = status.nextElementSibling;
    manual.hidden = true;
    manual.value = '';
    status.textContent = '';
    button.hidden = !href;
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(href);
        status.textContent = 'Shareable link copied.';
      } catch {
        manual.hidden = false;
        manual.value = href;
        manual.select();
        status.textContent = 'Select and copy this link.';
      }
    };
  }
  function setModel(value) {
    const url = new URL(location.href);
    if (value) url.searchParams.set('model',value);
    else url.searchParams.delete('model');
    try { history.replaceState(history.state,'',url); } catch { /* Keep the current view if history is unavailable. */ }
  }
  sheet.addEventListener('modelchange', () => {
    const p = lookup.get(selected);
    // The candidate card needs the buyer's original search to stay meaningful.
    const shareable = !candidateFor(p);
    setCopy(copyModel,shareable && exportLinks.modelLink(p));
    setModel(shareable ? p.model : '');
  });
  sheet.addEventListener('close', () => { if (!sheet.open) setModel(''); });

  inquiry.addEventListener('draftchange', () => {
    const {items} = current();
    const url = exportLinks.listLink(kind,items);
    const hint = $('#share-hint');
    $('#share-list').hidden = !items.length;
    setCopy(copyList,items.length && url);
    if (url) {
      hint.textContent = 'This link includes only the request type, models and quantities. Contact details and notes stay private.';
    } else {
      hint.textContent = 'To share, select a confirmed FUZUKI model for each line. Use up to 20 distinct models and 1–100,000 pieces each. Or email your full draft below.';
    }
  });

  function receive() {
    if (!location.hash.startsWith('#request=')) return;
    const data = exportLinks.readList(location.hash);
    const url = new URL(location.href);
    url.hash = '';
    url.searchParams.delete('model');
    try { history.replaceState(history.state,'',url); } catch { /* Keep the current view if history is unavailable. */ }
    if (sheet.open) sheet.close();
    const list = $('#shared-items');
    list.replaceChildren();
    cancel.onclick = () => review.close();
    accept.hidden = !data;
    if (!data) {
      $('#shared-title').textContent = 'Check the shared link';
      $('#shared-help').textContent = 'A model or quantity is missing, outdated or invalid. Ask for a new link. No items were imported.';
      cancel.textContent = 'Close';
      review.showModal();
      return;
    }
    const {type,items} = data;
    if (!items.length) {
      selectKind(type);
      openList();
      return;
    }
    const target = drafts[type];
    const existing = target.items;
    const additions = items.filter(row => !existing.some(item => item.model === row.model));
    const tooMany = existing.length + additions.length > 20;
    $('#shared-title').textContent = 'Review ' + requestTypes[type].subject;
    $('#shared-help').textContent = tooMany ?
      'This list and your saved draft exceed 20 models. Keep your draft and open this link in a new private window.' :
      existing.length ? 'New models will be added to your saved draft. Review any quantity changes below. Nothing has been sent.' :
      'Check the models and quantities before adding them to your draft. Nothing has been sent.';
    const changes = [];
    for (const row of items) {
      const saved = existing.filter(item => item.model === row.model);
      const entry = document.createElement('li');
      entry.textContent = row.model + ' × ' + row.quantity;
      if (saved.length === 1 && saved[0].quantity !== row.quantity && !tooMany) {
        const choice = document.createElement('label');
        const check = document.createElement('input');
        check.type = 'checkbox';
        choice.append(check,' Change saved quantity from ' + (saved[0].quantity ?? 'blank') + ' to ' + row.quantity);
        entry.append(choice);
        changes.push(() => { if (check.checked) saved[0].quantity = row.quantity; });
      } else if (saved.length) {
        entry.append(saved.length > 1 ? ' · Multiple saved lines, review manually' : ' · Already in draft');
      }
      list.append(entry);
    }
    accept.hidden = tooMany;
    accept.textContent = existing.length ? 'Continue with saved draft' : 'Use this list';
    cancel.textContent = 'Cancel';
    accept.onclick = () => {
      review.close();
      selectKind(type);
      existing.push(...additions);
      changes.forEach(apply => apply());
      record();
      openList();
    };
    review.showModal();
  }

  const params = new URLSearchParams(location.search);
  if (location.hash.startsWith('#request=')) receive();
  else if (params.has('model') && !location.hash) {
    const p = params.getAll('model').length === 1 && exportLinks.product(params.get('model'));
    if (p) showDetails(p.id);
    else {
      setModel('');
      toast('Model unavailable. Check the full part number.');
    }
  }
  window.addEventListener('hashchange',receive);
})();
