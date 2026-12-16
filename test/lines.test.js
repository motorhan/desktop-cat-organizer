'use strict';
const test = require('node:test');
const assert = require('node:assert');
const l = require('../src/lines');

test('uyanma cümlesi listeden gelir', () => {
  assert.ok(l.WAKE.includes(l.wakeLine(() => 0)));
  assert.ok(l.WAKE.includes(l.wakeLine(() => 0.9999)));
});

test('boş masaüstü', () => {
  assert.ok(l.EMPTY.includes(l.doneLine({ moved: 0, failed: 0, counts: {} }, () => 0)));
});

test('özet cümlesi', () => {
  const s = l.doneLine({ moved: 5, failed: 0, counts: { resimler: 3, kisayollar: 2 },
    names: { resimler: 'Resimler', kisayollar: 'Program Kısayolları' } });
  assert.match(s, /5 dosyayı/);
  assert.match(s, /Resimler: 3/);
  assert.match(s, /Program Kısayolları: 2/);
});

test('hatalı dosyalar bildirilir', () => {
  const s = l.doneLine({ moved: 1, failed: 2, counts: { resimler: 1 }, names: {} });
  assert.match(s, /2 dosya açık/);
});

test('geri alma cümlesi', () => {
  assert.match(l.undoLine({ restored: 4, failed: 0 }), /4 dosyayı eski/);
  assert.match(l.undoLine({ restored: 0, failed: 0 }), /Geri alınacak/);
});
