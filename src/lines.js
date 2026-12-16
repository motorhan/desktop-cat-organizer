'use strict';
// Kedinin söyledikleri. Saf fonksiyonlar, test edilebilir.

const WAKE = [
  'Mıyaav… tamam tamam, ortalığı topluyorum!',
  'Uykumu böldün ama olsun, temizlik zamanı! 🧹',
  'Hıh… şu masaüstüne bak. Hemen hallediyorum!',
  'Patilerimi sıvadım, başlıyorum!',
  'Esneeek… peki peki, topluyorum ortalığı.',
];

const EMPTY = [
  'Ortalık zaten tertemiz. Ben uykuma dönüyorum… 😴',
  'Toplanacak bir şey yok. Mır mır… iyi geceler.',
  'Her şey yerli yerinde. Afferin sana! 😺',
];

function pick(list, rnd = Math.random) {
  return list[Math.floor(rnd() * list.length) % list.length];
}

function wakeLine(rnd) { return pick(WAKE, rnd); }

/**
 * @param {{moved:number, failed:number, counts:Object<string,number>, names:Object<string,string>}} r
 */
function doneLine(r, rnd) {
  if (!r.moved && !r.failed) return pick(EMPTY, rnd);
  const parts = Object.entries(r.counts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, n]) => `${(r.names && r.names[id]) || id}: ${n}`);
  let s = r.moved ? `Bitti! ${r.moved} dosyayı yerine koydum` : 'Hiçbir dosyayı taşıyamadım';
  if (parts.length) s += ` (${parts.join(', ')})`;
  s += '.';
  if (r.failed) s += ` ${r.failed} dosya açık ya da kilitli olduğu için yerinde kaldı.`;
  if (r.moved) s += ' 😺';
  return s;
}

function undoLine(r) {
  if (!r.restored && !r.failed) return 'Geri alınacak bir şey yok.';
  let s = `Tamam, ${r.restored} dosyayı eski yerine koydum.`;
  if (r.failed) s += ` ${r.failed} dosyayı bulamadım.`;
  return s;
}

module.exports = { WAKE, EMPTY, wakeLine, doneLine, undoLine };
