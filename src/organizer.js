'use strict';
// Pati'nin düzenleme motoru. Electron'a bağımlı değildir, testlerle sınanır.
const fs = require('fs');
const path = require('path');

const DEFAULT_CATEGORIES = [
  { id: 'resimler', name: 'Resimler', enabled: true,
    exts: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'heic', 'tif', 'tiff', 'svg', 'ico', 'psd', 'ai', 'raw', 'cr2', 'nef'] },
  { id: 'modelleme', name: 'Modelleme Dosyaları', enabled: true,
    exts: ['3dm', 'stl', 'obj', 'fbx', '3ds', 'max', 'blend', 'skp', 'dwg', 'dxf', 'step', 'stp', 'iges', 'igs', 'f3d', 'ipt', 'iam',
      'sldprt', 'sldasm', 'c4d', 'dae', 'gltf', 'glb', 'ply', '3mf', 'gcode', 'x_t', 'sat', 'ma', 'mb'] },
  { id: 'kisayollar', name: 'Program Kısayolları', enabled: true, exts: ['lnk', 'url', 'appref-ms'] },
  { id: 'belgeler', name: 'Belgeler', enabled: true,
    exts: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf', 'odt', 'ods', 'odp', 'csv', 'md'] },
  { id: 'videolar', name: 'Videolar', enabled: true, exts: ['mp4', 'mkv', 'avi', 'mov', 'wmv', 'webm', 'flv', 'm4v'] },
  { id: 'muzik', name: 'Müzik', enabled: true, exts: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma'] },
  { id: 'arsivler', name: 'Arşivler', enabled: true, exts: ['zip', 'rar', '7z', 'tar', 'gz', 'iso'] },
  { id: 'kurulumlar', name: 'Kurulum Dosyaları', enabled: true, exts: ['exe', 'msi', 'msix', 'appx'] },
  { id: 'diger', name: 'Diğer', enabled: false, exts: ['*'] },
];

// Masaüstünde asla dokunulmayacak dosyalar.
const ALWAYS_SKIP = new Set(['desktop.ini', 'thumbs.db', '.ds_store']);

function extOf(name) {
  const lower = name.toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot <= 0 || dot === lower.length - 1) return '';
  return lower.slice(dot + 1);
}

function categorize(fileName, categories) {
  const ext = extOf(fileName);
  let fallback = null;
  for (const c of categories) {
    if (!c.enabled) continue;
    if (c.exts.includes('*')) { fallback = fallback || c; continue; }
    if (ext && c.exts.includes(ext)) return c;
  }
  return fallback;
}

/**
 * Taşıma planı çıkarır. Dosya sisteminde değişiklik yapmaz.
 * settings: { sources: [dir], categories: [...], targets: {catId: dir}, excludeNames: [..] }
 */
function planMoves(settings, fsImpl = fs) {
  const plan = [];
  const exclude = new Set((settings.excludeNames || []).map(n => n.toLowerCase()));
  const targetDirs = new Set(Object.values(settings.targets || {}).map(p => path.resolve(p).toLowerCase()));
  for (const src of settings.sources || []) {
    let entries;
    try { entries = fsImpl.readdirSync(src, { withFileTypes: true }); } catch { continue; }
    for (const ent of entries) {
      if (!ent.isFile()) continue; // klasörlere dokunma
      const lower = ent.name.toLowerCase();
      if (ALWAYS_SKIP.has(lower) || exclude.has(lower) || lower.startsWith('~$')) continue;
      const cat = categorize(ent.name, settings.categories || []);
      if (!cat) continue;
      const target = settings.targets && settings.targets[cat.id];
      if (!target) continue;
      const from = path.join(src, ent.name);
      // Dosya zaten hedef klasördeyse atla
      if (path.resolve(src).toLowerCase() === path.resolve(target).toLowerCase()) continue;
      if (targetDirs.has(path.resolve(from).toLowerCase())) continue;
      plan.push({ from, targetDir: target, category: cat.id, categoryName: cat.name });
    }
  }
  return plan;
}

function uniqueDest(dir, name, fsImpl = fs) {
  let dest = path.join(dir, name);
  if (!fsImpl.existsSync(dest)) return dest;
  const ext = path.extname(name);
  const base = name.slice(0, name.length - ext.length);
  for (let i = 2; i < 10000; i++) {
    dest = path.join(dir, `${base} (${i})${ext}`);
    if (!fsImpl.existsSync(dest)) return dest;
  }
  throw new Error('Benzersiz ad bulunamadı: ' + name);
}

function moveFile(from, to, fsImpl = fs) {
  try {
    fsImpl.renameSync(from, to);
  } catch (e) {
    if (e.code !== 'EXDEV') throw e;
    fsImpl.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
    fsImpl.unlinkSync(from);
  }
}

/** Planı uygular. Dönüş: { moved: [{from,to,category}], failed: [{from,error}] } */
function executePlan(plan, fsImpl = fs) {
  const moved = [];
  const failed = [];
  for (const item of plan) {
    try {
      fsImpl.mkdirSync(item.targetDir, { recursive: true });
      const to = uniqueDest(item.targetDir, path.basename(item.from), fsImpl);
      moveFile(item.from, to, fsImpl);
      moved.push({ from: item.from, to, category: item.category });
    } catch (e) {
      failed.push({ from: item.from, error: e.code || e.message });
    }
  }
  return { moved, failed };
}

/** Son düzenlemeyi geri alır. Asıl yerinde aynı adda dosya varsa yeni ad verir. */
function undo(moved, fsImpl = fs) {
  const restored = [];
  const failed = [];
  for (const m of [...moved].reverse()) {
    try {
      if (!fsImpl.existsSync(m.to)) { failed.push({ from: m.to, error: 'ENOENT' }); continue; }
      const dir = path.dirname(m.from);
      fsImpl.mkdirSync(dir, { recursive: true });
      const back = uniqueDest(dir, path.basename(m.from), fsImpl);
      moveFile(m.to, back, fsImpl);
      restored.push({ from: m.to, to: back });
    } catch (e) {
      failed.push({ from: m.to, error: e.code || e.message });
    }
  }
  return { restored, failed };
}

function summarize(moved) {
  const counts = {};
  for (const m of moved) counts[m.category] = (counts[m.category] || 0) + 1;
  return counts;
}

function defaultSettings(desktopDir) {
  const targets = {};
  for (const c of DEFAULT_CATEGORIES) targets[c.id] = path.join(desktopDir, c.name);
  return {
    sources: [desktopDir],
    categories: DEFAULT_CATEGORIES.map(c => ({ ...c, exts: [...c.exts] })),
    targets,
    excludeNames: ['Pati.lnk'],
    catX: null,
    openAtLogin: false,
  };
}

/**
 * Ayarlardaki kategorilerle tek bir klasörü (ör. İndirilenler) kendi içinde düzenleyen ayar kopyası.
 * Hedefler o klasörün içindeki kategori klasörleridir.
 */
function settingsForFolder(settings, dir) {
  const targets = {};
  for (const c of settings.categories) targets[c.id] = path.join(dir, c.name);
  return { ...settings, sources: [dir], targets };
}

const EXT_RE =/^(\*|[a-z0-9_-]{1,12})$/;

/** Ayarlar penceresinden gelen veriyi doğrular ve temizler. Geçersizse hata fırlatır. */
function validateSettings(input, base) {
  if (!input || typeof input !== 'object') throw new Error('Geçersiz ayar');
  const out = { ...base };
  const absPath = p => typeof p === 'string' && p.length > 0 && p.length < 1024 && path.isAbsolute(p) && !p.includes('\0');

  if (!Array.isArray(input.sources) || input.sources.length > 20 || !input.sources.every(absPath)) {
    throw new Error('Kaynak klasörler geçersiz');
  }
  out.sources = [...new Set(input.sources.map(p => path.normalize(p)))];

  if (!Array.isArray(input.categories) || input.categories.length > 50) throw new Error('Kategoriler geçersiz');
  out.categories = input.categories.map(c => {
    if (!c || typeof c.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(c.id)) throw new Error('Kategori kimliği geçersiz');
    if (typeof c.name !== 'string' || !c.name.trim() || c.name.length > 60 || /[\\/:*?"<>|]/.test(c.name)) {
      throw new Error('Kategori adı geçersiz: ' + c.name);
    }
    if (!Array.isArray(c.exts) || c.exts.length > 200) throw new Error('Uzantılar geçersiz');
    const exts = [...new Set(c.exts.map(e => String(e).trim().toLowerCase().replace(/^\./, '')).filter(Boolean))];
    if (!exts.every(e => EXT_RE.test(e))) throw new Error('Uzantı geçersiz: ' + c.name);
    return { id: c.id, name: c.name.trim(), enabled: !!c.enabled, exts };
  });

  if (!input.targets || typeof input.targets !== 'object') throw new Error('Hedefler geçersiz');
  out.targets = {};
  for (const c of out.categories) {
    const t = input.targets[c.id];
    if (t === undefined || t === '') continue;
    if (!absPath(t)) throw new Error('Hedef klasör geçersiz: ' + c.name);
    out.targets[c.id] = path.normalize(t);
  }

  if (input.excludeNames !== undefined) {
    if (!Array.isArray(input.excludeNames) || input.excludeNames.length > 200) throw new Error('Hariç listesi geçersiz');
    out.excludeNames = input.excludeNames.map(String).map(s => s.trim()).filter(s => s && s.length < 260 && !/[\\/]/.test(s));
  }
  out.openAtLogin = !!input.openAtLogin;
  return out;
}

module.exports = {
  DEFAULT_CATEGORIES, extOf, categorize, planMoves, executePlan, undo, uniqueDest,
  summarize, defaultSettings, validateSettings, settingsForFolder,
};
