'use strict';
// Menüdeki eylemlerin izin listesi ve doğrulaması.
const WIN_ACTIONS = ['closeTabs', 'reopenTab', 'tile', 'toggleDesktop', 'mute', 'lock', 'emptyRecycle'];
const APP_ACTIONS = ['tidyDesktop', 'tidyDownloads', 'undo', 'shotFull', 'shotArea', 'settings', 'sleep'];
const ALL = new Set([...WIN_ACTIONS, ...APP_ACTIONS]);
const TAB_COUNTS = new Set([1, 3, 5]);

/** IPC'den gelen (id, n) çiftini doğrular. Geçersizse null döner. */
function validate(id, n) {
  if (typeof id !== 'string' || !ALL.has(id)) return null;
  if (id === 'closeTabs') {
    const c = n === undefined || n === null ? 1 : n;
    if (!TAB_COUNTS.has(c)) return null;
    return { id, n: c };
  }
  return { id, n: undefined };
}

const isWinAction = id => WIN_ACTIONS.includes(id);

/** Ekran görüntüsü dosya adı: "Ekran 2026-11-25 16-20-05.png" */
function shotName(date, index = 0) {
  const p = v => String(v).padStart(2, '0');
  const base = `Ekran ${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}-${p(date.getMinutes())}-${p(date.getSeconds())}`;
  return index > 0 ? `${base} (${index + 1}).png` : `${base}.png`;
}

module.exports = { WIN_ACTIONS, APP_ACTIONS, validate, isWinAction, shotName };
