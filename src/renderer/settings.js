'use strict';
(async () => {
  const api = window.patiSettings;
  const $ = id => document.getElementById(id);
  let state = null;
  let defaults = null;

  function el(tag, props = {}, children = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n[k] = v;
    }
    for (const c of children) n.appendChild(c);
    return n;
  }

  function status(msg, kind = '') {
    const s = $('status');
    s.textContent = msg;
    s.className = kind;
  }

  function renderSources() {
    const ul = $('sources');
    ul.replaceChildren();
    state.sources.forEach((p, i) => {
      ul.appendChild(el('li', {}, [
        el('span', { class: 'path', text: p, title: p }),
        el('button', { class: 'icon danger', type: 'button', text: '✕', title: 'Kaldır',
          onclick: () => { state.sources.splice(i, 1); renderSources(); } }),
      ]));
    });
    if (!state.sources.length) ul.appendChild(el('li', {}, [el('span', { class: 'path', text: 'Hiç klasör yok — kedi bir şey toplamaz.' })]));
  }

  function renderCats() {
    const box = $('cats');
    box.replaceChildren();
    state.categories.forEach((c, i) => {
      const card = el('div', { class: 'cat-card' + (c.enabled ? '' : ' off') });
      const chk = el('input', { type: 'checkbox', checked: c.enabled, title: 'Etkin',
        onchange: e => { c.enabled = e.target.checked; card.classList.toggle('off', !c.enabled); } });
      const name = el('input', { type: 'text', value: c.name, maxLength: 60,
        oninput: e => { c.name = e.target.value; } });
      const exts = el('input', { type: 'text', value: c.exts.join(', '), spellcheck: false,
        oninput: e => { c.exts = e.target.value.split(',').map(s => s.trim()).filter(Boolean); } });
      const isDefault = defaults.categories.some(d => d.id === c.id);
      const del = el('button', { class: 'icon danger', type: 'button', text: '✕',
        title: isDefault ? 'Varsayılan kategori silinemez, kapatabilirsin' : 'Sil', disabled: isDefault,
        onclick: () => { state.categories.splice(i, 1); delete state.targets[c.id]; renderCats(); } });
      const target = el('input', { type: 'text', readOnly: true, value: state.targets[c.id] || '', placeholder: 'Hedef klasör seç' });
      const pick = el('button', { type: 'button', text: 'Seç…',
        onclick: async () => {
          const p = await api.pickFolder(state.targets[c.id] || '');
          if (p) { state.targets[c.id] = p; target.value = p; }
        } });
      card.append(chk, name, exts, del,
        el('div', { class: 'row2' }, [el('label', { text: 'Hedef:' }), target, pick]));
      box.appendChild(card);
    });
  }

  function render() {
    renderSources();
    renderCats();
    $('exclude').value = (state.excludeNames || []).join('\n');
    $('openAtLogin').checked = !!state.openAtLogin;
  }

  function collect() {
    return {
      sources: state.sources,
      categories: state.categories,
      targets: state.targets,
      excludeNames: $('exclude').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
      openAtLogin: $('openAtLogin').checked,
    };
  }

  $('addSource').addEventListener('click', async () => {
    const p = await api.pickFolder('');
    if (p && !state.sources.includes(p)) { state.sources.push(p); renderSources(); }
  });

  $('addCat').addEventListener('click', () => {
    let n = 1;
    while (state.categories.some(c => c.id === 'ozel-' + n)) n++;
    state.categories.push({ id: 'ozel-' + n, name: 'Yeni Kategori ' + n, enabled: true, exts: [] });
    renderCats();
  });

  $('save').addEventListener('click', async () => {
    const data = collect();
    const missing = data.categories.filter(c => c.enabled && !data.targets[c.id]);
    if (missing.length) { status('Hedef klasörü seçilmemiş: ' + missing.map(c => c.name).join(', '), 'err'); return; }
    try {
      await api.save(data);
      status('Kaydedildi. 😺', 'ok');
    } catch (e) {
      status('Kaydedilemedi: ' + String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'err');
    }
  });

  $('reset').addEventListener('click', () => {
    const keepLogin = $('openAtLogin').checked;
    state = JSON.parse(JSON.stringify(defaults));
    state.openAtLogin = keepLogin;
    render();
    status('Varsayılanlar yüklendi — kalıcı olması için Kaydet\'e bas.');
  });

  $('preview').addEventListener('click', async () => {
    const list = $('previewList');
    list.replaceChildren();
    const items = await api.preview();
    if (!items.length) { list.appendChild(el('li', { text: 'Taşınacak dosya yok, ortalık temiz.' })); return; }
    for (const it of items) {
      list.appendChild(el('li', {}, [
        el('span', { class: 'cat', text: it.category }),
        el('span', { class: 'path', text: it.name + '  →  ' + it.target, title: it.target }),
      ]));
    }
  });

  const r = await api.get();
  state = JSON.parse(JSON.stringify(r.settings));
  defaults = r.defaults;
  render();
})();
