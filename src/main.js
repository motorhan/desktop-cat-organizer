'use strict';
const { app, BrowserWindow, ipcMain, screen, Menu, Tray, dialog, shell, nativeImage, session, desktopCapturer, clipboard, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const org = require('./organizer');
const lines = require('./lines');
const actions = require('./actions');
const winactions = require('./winactions');

const CAT_W = 260;
const CAT_H = 190;
const MENU_W = 430;
const MENU_H = 470;
const HOTKEY = 'Control+Alt+P';
const sleepMs = ms => new Promise(r => setTimeout(r, ms));

let catWin = null;
let settingsWin = null;
let menuWin = null;
let menuHiddenAt = 0;
let bubbleAction = null;
let lastShot = null;
let lastTidied = null;
let tray = null;
let settings = null;
let busy = false;

// ---------- Kalıcı veri ----------
const dataFile = name => path.join(app.getPath('userData'), name);

function readJson(name) {
  try { return JSON.parse(fs.readFileSync(dataFile(name), 'utf8')); } catch { return null; }
}
function writeJson(name, obj) {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  const tmp = dataFile(name) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tmp, dataFile(name));
}

function loadSettings() {
  const def = org.defaultSettings(app.getPath('desktop'));
  const saved = readJson('settings.json');
  if (!saved) return def;
  try {
    const s = org.validateSettings(saved, def);
    s.catX = Number.isFinite(saved.catX) ? saved.catX : null;
    s.alwaysOnTop = saved.alwaysOnTop !== false;
    return s;
  } catch {
    return def;
  }
}
function saveSettings() { writeJson('settings.json', settings); }

// ---------- Güvenlik ----------
const APP_ROOT = path.join(__dirname, 'renderer');
function isOwnPage(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'file:') return false;
    const p = path.normalize(decodeURIComponent(u.pathname.replace(/^\/([A-Za-z]:)/, '$1')));
    return p.toLowerCase().startsWith(APP_ROOT.toLowerCase());
  } catch { return false; }
}
function trusted(event) {
  return event.senderFrame && isOwnPage(event.senderFrame.url);
}
function hardenWindow(win) {
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

// ---------- Kedi penceresi ----------
function catBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const minX = wa.x;
  const maxX = wa.x + wa.width - CAT_W;
  let x = settings.catX;
  if (!Number.isFinite(x)) x = wa.x + wa.width - CAT_W - 240; // varsayılan: saatin biraz solu
  x = Math.min(Math.max(x, minX), maxX);
  // Pencerenin alt kenarı görev çubuğunun üst kenarına denk gelir; kedi çubuğun üstünde yatar.
  const y = wa.y + wa.height - CAT_H;
  return { x: Math.round(x), y: Math.round(y), width: CAT_W, height: CAT_H };
}

function createCat() {
  catWin = new BrowserWindow({
    ...catBounds(),
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: settings.alwaysOnTop !== false,
    show: false,
    title: 'Pati',
    webPreferences: {
      preload: path.join(__dirname, 'preload-cat.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  hardenWindow(catWin);
  catWin.setIgnoreMouseEvents(true, { forward: true });
  catWin.loadFile(path.join(APP_ROOT, 'cat.html'));
  catWin.once('ready-to-show', () => catWin.showInactive());
  catWin.on('closed', () => { catWin = null; });
}

function say(text, opts = {}) {
  bubbleAction = opts.action || null;
  if (catWin) catWin.webContents.send('cat:say', { text: String(text), hold: !!opts.hold });
}
function mood(m) {
  if (catWin) catWin.webContents.send('cat:mood', m);
}

// ---------- Düzenleme ----------
async function tidy(s) {
  say(lines.wakeLine(), { hold: true });
  await sleepMs(1200);
  mood('working');
  const started = Date.now();
  const plan = org.planMoves(s);
  const res = org.executePlan(plan);
  if (res.moved.length) writeJson('history.json', { at: Date.now(), moved: res.moved });
  lastTidied = s.sources[0] || null;
  const names = Object.fromEntries(s.categories.map(c => [c.id, c.name]));
  updateMenus();
  const left = 1500 - (Date.now() - started);
  if (left > 0) await sleepMs(left);
  say(lines.doneLine({ moved: res.moved.length, failed: res.failed.length, counts: org.summarize(res.moved), names }),
    res.moved.length ? { action: 'openTidied', } : {});
  return res;
}

function hasHistory() {
  const h = readJson('history.json');
  return !!(h && Array.isArray(h.moved) && h.moved.length);
}

function undoLast() {
  const h = readJson('history.json');
  if (!h || !Array.isArray(h.moved)) { say(lines.undoLine({ restored: 0, failed: 0 })); return; }
  const moved = h.moved.filter(m => m && typeof m.from === 'string' && typeof m.to === 'string');
  const r = org.undo(moved);
  writeJson('history.json', { at: Date.now(), moved: [] });
  updateMenus();
  say(lines.undoLine({ restored: r.restored.length, failed: r.failed.length }));
}

// ---------- Ekran görüntüsü ----------
async function screenshotFull() {
  const catWasVisible = catWin && catWin.isVisible();
  if (catWin) catWin.hide();
  await sleepMs(350);
  try {
    const displays = screen.getAllDisplays();
    const maxW = Math.max(...displays.map(d => Math.round(d.size.width * d.scaleFactor)));
    const maxH = Math.max(...displays.map(d => Math.round(d.size.height * d.scaleFactor)));
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: maxW, height: maxH } });
    if (!sources.length) throw new Error('kaynak yok');
    const dir = path.join(app.getPath('pictures'), 'Pati Ekran Görüntüleri');
    fs.mkdirSync(dir, { recursive: true });
    const now = new Date();
    const primaryId = String(screen.getPrimaryDisplay().id);
    const ordered = [...sources].sort((a, b) => (b.display_id === primaryId) - (a.display_id === primaryId));
    const files = [];
    ordered.forEach((src, i) => {
      const file = path.join(dir, actions.shotName(now, i));
      fs.writeFileSync(file, src.thumbnail.toPNG());
      files.push(file);
    });
    clipboard.write({ image: ordered[0].thumbnail });
    lastShot = files[0];
    return files.length > 1
      ? `${files.length} ekranın görüntüsünü aldım, ana ekranınki panoda. 📸 (Görmek için bana tıkla)`
      : 'Çektim! Resimler\\Pati Ekran Görüntüleri\'ne kaydettim ve panoya kopyaladım. 📸 (Görmek için bana tıkla)';
  } finally {
    if (catWin && catWasVisible) catWin.showInactive();
  }
}

// ---------- Menü penceresi ("Ne yapmak istiyorsun?") ----------
function menuBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const cb = catWin ? catWin.getBounds() : catBounds();
  let x = cb.x + cb.width - MENU_W + 8;
  let y = cb.y + 112 - MENU_H;
  x = Math.min(Math.max(x, wa.x), wa.x + wa.width - MENU_W);
  y = Math.max(y, wa.y);
  return { x: Math.round(x), y: Math.round(y), width: MENU_W, height: MENU_H };
}

function createMenuWin() {
  menuWin = new BrowserWindow({
    ...menuBounds(),
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    title: 'Pati — Ne yapmak istiyorsun?',
    webPreferences: {
      preload: path.join(__dirname, 'preload-menu.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  hardenWindow(menuWin);
  menuWin.loadFile(path.join(APP_ROOT, 'menu.html'));
  menuWin.on('blur', () => hideMenu(false));
  menuWin.on('closed', () => { menuWin = null; });
}

function openMenu() {
  if (busy) return;
  if (Date.now() - menuHiddenAt < 350) return; // kediye tıklayarak kapatma (aç/kapa)
  if (!menuWin) createMenuWin();
  if (catWin && !catWin.isVisible()) catWin.showInactive();
  menuWin.setBounds(menuBounds());
  const show = () => {
    menuWin.webContents.send('menu:reset');
    menuWin.show();
    menuWin.focus();
    mood('awake');
  };
  if (menuWin.webContents.isLoading()) menuWin.webContents.once('did-finish-load', show);
  else show();
}

function hideMenu(actionTaken) {
  if (!menuWin || !menuWin.isVisible()) return;
  menuHiddenAt = Date.now();
  menuWin.hide();
  if (!actionTaken && !busy) mood('sleep');
}

async function runMenuAction(id, n) {
  if (busy) return;
  busy = true;
  hideMenu(true);
  try {
    switch (id) {
      case 'tidyDesktop': await tidy(settings); break;
      case 'tidyDownloads': await tidy(org.settingsForFolder(settings, app.getPath('downloads'))); break;
      case 'undo': undoLast(); break;
      case 'shotFull': mood('awake'); say(await screenshotFull(), { action: 'openShot' }); break;
      case 'shotArea':
        await shell.openExternal('ms-screenclip:');
        say('Alanı seç; görüntü panoya kopyalanacak. ✂️');
        break;
      case 'settings': openSettings(); mood('sleep'); break;
      case 'sleep': mood('sleep'); break;
      default:
        if (!actions.isWinAction(id)) break;
        if (process.platform !== 'win32') { say('Bu özellik yalnız Windows\'ta çalışır.'); break; }
        if (id !== 'lock' && id !== 'toggleDesktop') mood('working');
        await sleepMs(150);
        say(winactions.describe(id, await winactions.run(id, n), n));
    }
  } catch (e) {
    console.error('Pati eylem hatası:', id, e);
    say('Mıy… bir şeyler ters gitti. 😿');
  } finally {
    busy = false;
  }
}

function bubbleClicked() {
  const a = bubbleAction;
  bubbleAction = null;
  if (a === 'openShot' && lastShot && fs.existsSync(lastShot)) shell.showItemInFolder(lastShot);
  if (a === 'openTidied' && lastTidied && fs.existsSync(lastTidied)) shell.openPath(lastTidied);
}

// ---------- Menüler ----------
function buildMenu() {
  return Menu.buildFromTemplate([
    { label: 'Ne yapmak istiyorsun?…', accelerator: HOTKEY, click: () => { menuHiddenAt = 0; openMenu(); } },
    { label: 'Masaüstünü şimdi topla', click: () => runMenuAction('tidyDesktop') },
    { label: 'Son düzenlemeyi geri al', enabled: hasHistory(), click: undoLast },
    { type: 'separator' },
    { label: 'Masaüstünü aç', click: () => shell.openPath(app.getPath('desktop')) },
    { label: 'Ayarlar…', click: openSettings },
    { type: 'separator' },
    { label: 'Kediyi göster', type: 'checkbox', checked: !!(catWin && catWin.isVisible()), click: toggleCat },
    { label: 'Her zaman üstte', type: 'checkbox', checked: settings.alwaysOnTop !== false, click: mi => {
      settings.alwaysOnTop = mi.checked; saveSettings();
      if (catWin) catWin.setAlwaysOnTop(mi.checked);
    } },
    { label: 'Windows açılınca başlat', type: 'checkbox', checked: !!settings.openAtLogin, click: mi => {
      settings.openAtLogin = mi.checked; saveSettings(); applyLogin();
    } },
    { type: 'separator' },
    { label: 'Çıkış', click: () => app.quit() },
  ]);
}

function updateMenus() {
  if (tray) tray.setContextMenu(buildMenu());
}

function toggleCat() {
  if (!catWin) { createCat(); return updateMenus(); }
  if (catWin.isVisible()) catWin.hide(); else catWin.showInactive();
  updateMenus();
}

function applyLogin() {
  if (process.platform === 'win32' && app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: !!settings.openAtLogin });
  }
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
  tray = new Tray(icon);
  tray.setToolTip('Pati — masaüstü kedisi');
  tray.on('click', toggleCat);
  updateMenus();
}

// ---------- Ayarlar penceresi ----------
function openSettings() {
  if (settingsWin) { settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 860,
    height: 680,
    minWidth: 700,
    minHeight: 500,
    title: 'Pati — Ayarlar',
    icon: path.join(__dirname, 'assets', 'pati.ico'),
    autoHideMenuBar: true,
    backgroundColor: '#1f2420',
    webPreferences: {
      preload: path.join(__dirname, 'preload-settings.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  settingsWin.setMenu(null);
  hardenWindow(settingsWin);
  settingsWin.loadFile(path.join(APP_ROOT, 'settings.html'));
  settingsWin.on('closed', () => { settingsWin = null; });
}

// ---------- IPC ----------
function registerIpc() {
  ipcMain.on('cat:click', e => {
    if (!trusted(e)) return;
    if (menuWin && menuWin.isVisible()) hideMenu(false); else openMenu();
  });
  ipcMain.on('cat:bubbleClick', e => {
    if (!trusted(e)) return;
    bubbleClicked();
  });
  ipcMain.on('menu:run', (e, id, n) => {
    if (!trusted(e)) return;
    const v = actions.validate(id, n);
    if (v) runMenuAction(v.id, v.n);
  });
  ipcMain.on('menu:close', e => {
    if (!trusted(e)) return;
    hideMenu(false);
  });
  ipcMain.on('cat:interactive', (e, on) => {
    if (!trusted(e) || !catWin) return;
    if (on === true) catWin.setIgnoreMouseEvents(false);
    else catWin.setIgnoreMouseEvents(true, { forward: true });
  });
  ipcMain.on('cat:drag', (e, dx) => {
    if (!trusted(e) || !catWin || typeof dx !== 'number' || !Number.isFinite(dx) || Math.abs(dx) > 5000) return;
    const b = catWin.getBounds();
    settings.catX = b.x + Math.round(dx);
    catWin.setBounds(catBounds());
  });
  ipcMain.on('cat:dragEnd', e => {
    if (!trusted(e)) return;
    saveSettings();
  });
  ipcMain.on('cat:menu', e => {
    if (!trusted(e) || !catWin) return;
    buildMenu().popup({ window: catWin });
  });

  ipcMain.handle('settings:get', e => {
    if (!trusted(e)) throw new Error('reddedildi');
    return { settings, defaults: org.defaultSettings(app.getPath('desktop')) };
  });
  ipcMain.handle('settings:save', (e, input) => {
    if (!trusted(e)) throw new Error('reddedildi');
    const next = org.validateSettings(input, settings);
    next.catX = settings.catX;
    next.alwaysOnTop = settings.alwaysOnTop;
    settings = next;
    saveSettings();
    applyLogin();
    updateMenus();
    return { ok: true };
  });
  ipcMain.handle('settings:pickFolder', async (e, current) => {
    if (!trusted(e) || !settingsWin) throw new Error('reddedildi');
    const opts = { properties: ['openDirectory', 'createDirectory'], title: 'Klasör seç' };
    if (typeof current === 'string' && path.isAbsolute(current) && fs.existsSync(current)) opts.defaultPath = current;
    const r = await dialog.showOpenDialog(settingsWin, opts);
    return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
  });
  ipcMain.handle('settings:preview', e => {
    if (!trusted(e)) throw new Error('reddedildi');
    const plan = org.planMoves(settings);
    return plan.slice(0, 500).map(p => ({ name: path.basename(p.from), category: p.categoryName, target: p.targetDir }));
  });
}

// ---------- Başlangıç ----------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (catWin && !catWin.isVisible()) catWin.showInactive();
  });

  app.whenReady().then(() => {
    // Uzak içerik ve izin istekleri tamamen kapalı
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
      cb({ cancel: !details.url.startsWith('file://') && !details.url.startsWith('devtools://') });
    });
    if (process.platform === 'win32') app.setAppUserModelId('com.orhan.pati');
    settings = loadSettings();
    registerIpc();
    createCat();
    createTray();
    applyLogin();
    createMenuWin();
    globalShortcut.register(HOTKEY, () => { menuHiddenAt = 0; openMenu(); });
    const reposition = () => { if (catWin) catWin.setBounds(catBounds()); };
    screen.on('display-metrics-changed', reposition);
    screen.on('display-added', reposition);
    screen.on('display-removed', reposition);
  });

  app.on('window-all-closed', () => { /* tepside çalışmaya devam */ });
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
