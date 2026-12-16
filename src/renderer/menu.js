'use strict';
(() => {
  const api = window.patiMenu;
  const tiles = [...document.querySelectorAll('#grid > .tile')];
  let sent = false;

  // Numara rozetleri (1-9, 0 = 10. karo)
  tiles.forEach((t, i) => {
    if (i > 9) return;
    const b = document.createElement('span');
    b.className = 'num';
    b.textContent = String((i + 1) % 10);
    t.appendChild(b);
  });

  function fire(id, n) {
    if (sent) return;
    sent = true;
    document.body.classList.add('busy');
    api.run(id, n);
  }

  function armOrFire(el) {
    if (el.dataset.confirm && !el.classList.contains('armed')) {
      el.classList.add('armed');
      const s = el.querySelector('.s');
      const old = s.textContent;
      s.textContent = 'Emin misin? Tekrar bas';
      setTimeout(() => { el.classList.remove('armed'); s.textContent = old; }, 3000);
      return;
    }
    fire(el.dataset.id, el.dataset.n ? Number(el.dataset.n) : undefined);
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('button[data-id]');
    if (!el) return;
    armOrFire(el);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { api.close(); return; }
    if (/^[0-9]$/.test(e.key)) {
      const i = e.key === '0' ? 9 : Number(e.key) - 1;
      const t = tiles[i];
      if (!t) return;
      armOrFire(t.matches('button') ? t : t.querySelector('button.main'));
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const focusables = [...document.querySelectorAll('#grid button, footer button')];
      let i = focusables.indexOf(document.activeElement);
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[e.key];
      i = i < 0 ? 0 : Math.min(Math.max(i + step, 0), focusables.length - 1);
      focusables[i].focus();
    }
  });

  api.onReset(() => {
    sent = false;
    document.body.classList.remove('busy');
    document.querySelectorAll('.armed').forEach(el => el.classList.remove('armed'));
    const first = document.querySelector('#grid button');
    if (first) first.focus();
  });
})();
