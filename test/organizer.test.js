'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const o = require('../src/organizer');

function tmpDesk(files, dirs = []) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pati-'));
  const desk = path.join(root, 'Desktop');
  fs.mkdirSync(desk);
  for (const f of files) fs.writeFileSync(path.join(desk, f), 'x:' + f);
  for (const d of dirs) fs.mkdirSync(path.join(desk, d));
  return { root, desk };
}

test('uzantı ayıklama', () => {
  assert.strictEqual(o.extOf('a.JPG'), 'jpg');
  assert.strictEqual(o.extOf('.gitignore'), '');
  assert.strictEqual(o.extOf('noext'), '');
  assert.strictEqual(o.extOf('arsiv.tar.gz'), 'gz');
});

test('kategorilere ayırma', () => {
  const cats = o.DEFAULT_CATEGORIES;
  assert.strictEqual(o.categorize('foto.png', cats).id, 'resimler');
  assert.strictEqual(o.categorize('katalog1.psd', cats).id, 'resimler');
  assert.strictEqual(o.categorize('dolap.3dm', cats).id, 'modelleme');
  assert.strictEqual(o.categorize('parca.STL', cats).id, 'modelleme');
  assert.strictEqual(o.categorize('Notion.lnk', cats).id, 'kisayollar');
  assert.strictEqual(o.categorize('config.plist', cats), null, 'Diğer kapalıyken bilinmeyen dosyaya dokunulmaz');
  const withOther = cats.map(c => c.id === 'diger' ? { ...c, enabled: true } : c);
  assert.strictEqual(o.categorize('config.plist', withOther).id, 'diger');
  assert.strictEqual(o.categorize('a.png', withOther).id, 'resimler');
});

test('plan: klasörlere ve sistem dosyalarına dokunmaz', () => {
  const { desk } = tmpDesk(['a.png', 'b.stl', 'Chrome.lnk', 'desktop.ini', 'config.plist', 'Pati.lnk', '~$taslak.docx'], ['RHINO']);
  const s = o.defaultSettings(desk);
  const plan = o.planMoves(s);
  const names = plan.map(p => path.basename(p.from)).sort();
  assert.deepStrictEqual(names, ['Chrome.lnk', 'a.png', 'b.stl']);
});

test('uygulama + çakışmada yeni ad + geri alma', () => {
  const { desk } = tmpDesk(['a.png', 'b.stl', 'Chrome.lnk']);
  const s = o.defaultSettings(desk);
  fs.mkdirSync(s.targets.resimler);
  fs.writeFileSync(path.join(s.targets.resimler, 'a.png'), 'eski');
  const res = o.executePlan(o.planMoves(s));
  assert.strictEqual(res.failed.length, 0);
  assert.strictEqual(res.moved.length, 3);
  assert.ok(fs.existsSync(path.join(s.targets.resimler, 'a (2).png')));
  assert.strictEqual(fs.readFileSync(path.join(s.targets.resimler, 'a.png'), 'utf8'), 'eski');
  assert.ok(fs.existsSync(path.join(s.targets.modelleme, 'b.stl')));
  assert.ok(!fs.existsSync(path.join(desk, 'b.stl')));
  assert.deepStrictEqual(o.summarize(res.moved), { resimler: 1, modelleme: 1, kisayollar: 1 });

  // ikinci çalıştırma: yapılacak iş yok (hedef klasörler masaüstünde ama klasör oldukları için atlanır)
  assert.strictEqual(o.planMoves(s).length, 0);

  const u = o.undo(res.moved);
  assert.strictEqual(u.failed.length, 0);
  assert.strictEqual(fs.readFileSync(path.join(desk, 'a.png'), 'utf8'), 'x:a.png');
  assert.ok(fs.existsSync(path.join(desk, 'b.stl')));
  assert.ok(fs.existsSync(path.join(desk, 'Chrome.lnk')));
});

test('geri alma: kullanıcı dosyayı silmişse hata listesine yazar', () => {
  const { desk } = tmpDesk(['a.png']);
  const s = o.defaultSettings(desk);
  const res = o.executePlan(o.planMoves(s));
  fs.unlinkSync(res.moved[0].to);
  const u = o.undo(res.moved);
  assert.strictEqual(u.failed.length, 1);
});

test('birden fazla kaynak klasör ve özel hedef', () => {
  const { root, desk } = tmpDesk(['a.jpg']);
  const indir = path.join(root, 'Downloads');
  fs.mkdirSync(indir);
  fs.writeFileSync(path.join(indir, 'model.obj'), 'm');
  const s = o.defaultSettings(desk);
  s.sources.push(indir);
  s.targets.modelleme = path.join(root, 'Belgeler', '3D');
  const res = o.executePlan(o.planMoves(s));
  assert.strictEqual(res.moved.length, 2);
  assert.ok(fs.existsSync(path.join(root, 'Belgeler', '3D', 'model.obj')));
});

test('taşınamayan dosya diğerlerini durdurmaz', () => {
  const { desk } = tmpDesk(['a.png', 'b.png']);
  const plan = o.planMoves(o.defaultSettings(desk));
  plan.unshift({ from: path.join(desk, 'yok.png'), targetDir: plan[0].targetDir, category: 'resimler' });
  const res = o.executePlan(plan);
  assert.strictEqual(res.failed.length, 1);
  assert.strictEqual(res.moved.length, 2);
});

test('ayar doğrulama', () => {
  const base = o.defaultSettings(path.resolve('/home/u/Desktop'));
  const ok = o.validateSettings(JSON.parse(JSON.stringify(base)), base);
  assert.strictEqual(ok.categories.length, base.categories.length);

  const bad1 = JSON.parse(JSON.stringify(base)); bad1.sources = ['relative/path'];
  assert.throws(() => o.validateSettings(bad1, base));
  const bad2 = JSON.parse(JSON.stringify(base)); bad2.categories[0].name = '../kaçış';
  assert.throws(() => o.validateSettings(bad2, base));
  const bad3 = JSON.parse(JSON.stringify(base)); bad3.categories[0].exts = ['png;rm'];
  assert.throws(() => o.validateSettings(bad3, base));
  const bad4 = JSON.parse(JSON.stringify(base)); bad4.targets.resimler = 'göreli';
  assert.throws(() => o.validateSettings(bad4, base));
  assert.throws(() => o.validateSettings(null, base));

  const norm = JSON.parse(JSON.stringify(base)); norm.categories[0].exts = ['.PNG', ' jpg ', 'png'];
  assert.deepStrictEqual(o.validateSettings(norm, base).categories[0].exts, ['png', 'jpg']);
});

test('tek klasörü kendi içinde düzenleme (İndirilenler)', () => {
  const { root, desk } = tmpDesk(['x.png']);
  const dl = path.join(root, 'Downloads');
  fs.mkdirSync(dl);
  fs.writeFileSync(path.join(dl, 'kurulum.exe'), 'e');
  fs.writeFileSync(path.join(dl, 'parca.stl'), 's');
  const s = o.settingsForFolder(o.defaultSettings(desk), dl);
  const res = o.executePlan(o.planMoves(s));
  assert.strictEqual(res.moved.length, 2);
  assert.ok(fs.existsSync(path.join(dl, 'Kurulum Dosyaları', 'kurulum.exe')));
  assert.ok(fs.existsSync(path.join(dl, 'Modelleme Dosyaları', 'parca.stl')));
  assert.ok(fs.existsSync(path.join(desk, 'x.png')), 'masaüstüne dokunulmaz');
});
