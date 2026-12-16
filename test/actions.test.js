'use strict';
const test = require('node:test');
const assert = require('node:assert');
const a = require('../src/actions');
const w = require('../src/winactions');

test('izin listesi', () => {
  assert.deepStrictEqual(a.validate('tidyDesktop'), { id: 'tidyDesktop', n: undefined });
  assert.strictEqual(a.validate('formatC'), null);
  assert.strictEqual(a.validate('constructor'), null);
  assert.strictEqual(a.validate(42), null);
});

test('sekme sayısı yalnız 1/3/5', () => {
  assert.deepStrictEqual(a.validate('closeTabs'), { id: 'closeTabs', n: 1 });
  assert.deepStrictEqual(a.validate('closeTabs', 3), { id: 'closeTabs', n: 3 });
  assert.strictEqual(a.validate('closeTabs', 4), null);
  assert.strictEqual(a.validate('closeTabs', '5'), null);
  assert.strictEqual(a.validate('closeTabs', NaN), null);
});

test('Windows eylemlerinin hepsinin betiği var', () => {
  for (const id of a.WIN_ACTIONS) assert.ok(w.ACTIONS.includes(id), id);
});

test('ekran görüntüsü adı', () => {
  const d = new Date(2026, 10, 25, 16, 5, 9);
  assert.strictEqual(a.shotName(d), 'Ekran 2026-11-25 16-05-09.png');
  assert.strictEqual(a.shotName(d, 1), 'Ekran 2026-11-25 16-05-09 (2).png');
});

test('menüdeki her düğme izin listesinde', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '../src/renderer/menu.html'), 'utf8');
  const ids = [...html.matchAll(/data-id="([^"]+)"/g)].map(m => m[1]);
  assert.ok(ids.length >= 12);
  for (const id of ids) assert.ok(a.validate(id, id === 'closeTabs' ? 1 : undefined), id);
});
