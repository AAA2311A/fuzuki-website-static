'use strict';
// Use catalogue entries for every product number, picture and dimension.
(() => {
  const applications = {
    cabinet:{
      title:'Bring Ethernet to the door',
      advice:'Check the port category and existing opening first. A round cutout accepts a rear nut. The rectangular MSDD08 pattern uses two mounting screws. Check rear clearance for the plug and cable bend.',
      models:['MSDD90401S-CAT5E','MSDD08-Cat6A']
    },
    machine:{
      title:'Connect a service laptop',
      advice:'For a fixed machine enclosure, choose the cable length along the actual route. Allow slack at the door hinge. Check the USB version, connector at each end and space around the service port.',
      models:['MSDD90350','MSDD90351']
    },
    robot:{
      title:'Group ports on a fixed cabinet',
      advice:'Bring diagnostics to the stationary controller cabinet. Choose the required USB, Ethernet or serial ports. Check clearance for the cover and confirm sealing conditions. Moving axes need a separate cable review.',
      models:['MSDD30630','M0111']
    }
  };
  const group = $('#solution-choices');
  const models = $('#solution-models');
  function show(key) {
    const selection = applications[key];
    for (const choice of group.children) {
      choice.setAttribute('aria-pressed', String(choice.dataset.solution === key));
    }
    $('#solution-title').textContent = selection.title;
    $('#solution-advice').textContent = selection.advice;
    models.replaceChildren();
    for (const model of selection.models) {
      const p = byModel.get(model);
      if (!p) continue;
      const row = document.createElement('div');
      row.className = 'solution-model';
      const photo = document.createElement('img');
      photo.loading = 'lazy';
      photo.src = p.photo;
      photo.alt = '';
      const info = document.createElement('div');
      const label = document.createElement('strong');
      label.textContent = p.model;
      const desc = document.createElement('p');
      desc.textContent = p.description;
      const cutout = document.createElement('small');
      cutout.textContent = p.specs.cutout ? 'Cutout ' + p.specs.cutout : 'Confirm cutout with drawing';
      info.append(label,desc,cutout);
      const actions = document.createElement('div');
      const specs = document.createElement('button');
      specs.className = 'textlink';
      specs.textContent = 'Specifications';
      specs.setAttribute('aria-label','View specifications for ' + p.model);
      specs.onclick = () => showDetails(p.id);
      const sample = document.createElement('button');
      sample.className = 'outline';
      sample.textContent = 'Request sample';
      sample.setAttribute('aria-label','Request sample of ' + p.model);
      sample.onclick = () => {
        selectKind('sample');
        addProduct(p,true,false);
      };
      actions.append(specs,sample);
      row.append(photo,info,actions);
      models.append(row);
    }
  }
  group.addEventListener('click', e => {
    const button = e.target.closest('[data-solution]');
    if (button) show(button.dataset.solution);
  });
  show('cabinet');

  const links = new Map([['#sample','sample'],['#oem','oem'],['#distributor','distributor'],['#request-quality','quality']]);
  function follow() {
    const intent = links.get(location.hash);
    if (!intent || sheet.open) return;
    selectKind(intent);
    openList();
  }
  inquiry.addEventListener('close', () => {
    if (links.has(location.hash)) try { history.replaceState(history.state,'',location.pathname + location.search); } catch { /* Keep the current view if history is unavailable. */ }
    $('#consent').checked = false;
  });
  window.addEventListener('hashchange', follow);
  follow();
})();
