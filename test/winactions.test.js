'use strict';
const test = require('node:test');
const assert = require('node:assert');
const w = require('../src/winactions');

test('bilinmeyen eylem reddedilir', () => {
  assert.throws(() => w.buildScript('rm -rf', 1));
  assert.throws(() => w.buildScript('__proto__', 1));
  assert.throws(() => w.buildScript('toString', 1));
});

test('sekme sayısı doğrulanır ve sınırlanır', () => {
  assert.strictEqual(w.clampCount(undefined), 1);
  assert.strictEqual(w.clampCount(3), 3);
  assert.strictEqual(w.clampCount(0), 1);
  assert.strictEqual(w.clampCount(99), 10);
  assert.throws(() => w.clampCount('3; Remove-Item'));
  assert.throws(() => w.clampCount(2.5));
  assert.match(w.buildScript('closeTabs', 5), /\$i -lt 5;/);
});

test('tüm eylemler betik üretir; tuşlar yalnız tarayıcı öndeyken gönderilir', () => {
  for (const a of w.ACTIONS) assert.ok(w.buildScript(a, 1).length > 20, a);
  const s = w.buildScript('closeTabs', 3);
  assert.ok(s.indexOf("'NOFOCUS'") < s.indexOf('Combo([byte[]]@(0x11), 0x57)'));
  assert.match(s, /GetForegroundWindow\(\) -ne \$w/);
});

test('kodlama UTF-16LE base64', () => {
  const enc = w.encode("'Merhaba ğüş'");
  assert.strictEqual(Buffer.from(enc, 'base64').toString('utf16le'), "'Merhaba ğüş'");
});

test('çıktı yorumlama', () => {
  assert.match(w.describe('closeTabs', 'OK:chrome', 1), /Chrome içindeki son sekmeyi/);
  assert.match(w.describe('closeTabs', 'OK:msedge', 3), /Edge içinde 3 sekmeyi/);
  assert.match(w.describe('closeTabs', 'NOBROWSER'), /tarayıcı bulamadım/);
  assert.match(w.describe('closeTabs', 'NOFOCUS'), /öne getiremedim/);
  assert.match(w.describe('tile', 'OK:4'), /4 pencereyi/);
  assert.match(w.describe('emptyRecycle', 'OK:0'), /zaten boş/);
  assert.match(w.describe('emptyRecycle', 'OK:12'), /12 öğeyi/);
  assert.match(w.describe('lock', 'ERR'), /yapamadım/);
  assert.match(w.describe('tile', 'uyarı\r\nOK:2'), /2 pencereyi/);
});

test('run powershell.exe ile gizli ve zaman aşımlı çalışır', async () => {
  let seen;
  const fake = (file, args, opts, cb) => { seen = { file, args, opts }; cb(null, 'OK:chrome\r\n'); };
  const out = await w.run('reopenTab', 1, fake);
  assert.strictEqual(out.trim(), 'OK:chrome');
  assert.match(seen.file, /System32\\WindowsPowerShell\\v1\.0\\powershell\.exe$/);
  assert.ok(seen.args.includes('-EncodedCommand'));
  assert.ok(seen.opts.windowsHide);
  assert.ok(seen.opts.timeout > 0);
});

test('powershell tam yol', () => {
  assert.strictEqual(w.powershellPath({ SystemRoot: 'C:\\Windows' }), 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
  assert.strictEqual(w.powershellPath({}), 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
});
