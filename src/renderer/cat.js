'use strict';
(() => {
  const body = document.body;
  const bubble = document.getElementById('bubble');
  const bubbleText = document.getElementById('bubbleText');
  const hit = document.getElementById('catHit');

  let hideTimer = null;
  let interactive = false;

  const MOODS = ['sleep', 'awake', 'working'];
  function setMood(m) {
    if (!MOODS.includes(m)) return;
    body.classList.remove(...MOODS);
    body.classList.add(m);
    if (m === 'sleep') bubble.classList.add('hidden');
  }

  function showBubble(text, hold) {
    bubbleText.textContent = text;
    bubble.classList.remove('hidden');
    setMood('awake');
    clearTimeout(hideTimer);
    if (!hold) hideTimer = setTimeout(() => setMood('sleep'), 6500);
  }

  // --- Saydam alanlar tıklamayı alttaki masaüstüne geçirsin ---
  function updateInteractive(x, y) {
    const el = document.elementFromPoint(x, y);
    const over = !!el && (el === hit || bubble.contains(el));
    if (over !== interactive) {
      interactive = over;
      window.pati.setInteractive(over);
    }
  }
  document.addEventListener('mousemove', e => { if (!dragging) updateInteractive(e.clientX, e.clientY); });
  document.addEventListener('mouseleave', () => {
    if (!dragging && interactive) { interactive = false; window.pati.setInteractive(false); }
  });

  // --- Tıklama ve yatay sürükleme ---
  let dragging = false;
  let downX = 0;
  let lastX = 0;
  let moved = false;

  hit.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    hit.setPointerCapture(e.pointerId);
    dragging = true;
    moved = false;
    downX = lastX = e.screenX;
  });
  hit.addEventListener('pointermove', e => {
    if (!dragging) return;
    if (!moved && Math.abs(e.screenX - downX) > 5) { moved = true; body.classList.add('dragging'); }
    if (moved) {
      window.pati.drag(e.screenX - lastX);
      lastX = e.screenX;
    }
  });
  hit.addEventListener('pointerup', e => {
    if (!dragging) return;
    dragging = false;
    hit.releasePointerCapture(e.pointerId);
    body.classList.remove('dragging');
    if (moved) window.pati.dragEnd();
    else window.pati.click();
  });
  hit.addEventListener('contextmenu', e => { e.preventDefault(); window.pati.menu(); });
  bubble.addEventListener('click', () => {
    window.pati.bubbleClick();
    clearTimeout(hideTimer);
    setMood('sleep');
  });
  bubble.addEventListener('contextmenu', e => { e.preventDefault(); window.pati.menu(); });

  window.pati.onMood(m => {
    clearTimeout(hideTimer);
    if (m !== 'awake') bubble.classList.add('hidden');
    setMood(m);
  });
  window.pati.onSay(({ text, hold }) => showBubble(text, hold));
})();
