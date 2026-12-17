'use strict';
// 1.2.9 (raportul 170, 17 dec.): citirile dau ora calculatorului, cu decalajul ei, nu UTC fără să o spună; ora citită
// înapoi (`dupa`, `inainte_de`) e același moment, cu tot minutul ei, cu decalaj, fără el (ora calculatorului) sau cu „Z”.
const test = require('node:test');
const assert = require('node:assert');
const { zi, momentDin } = require('../server/arhiva.js');

const doi = (n) => String(n).padStart(2, '0');

test('ora unui mesaj e a calculatorului, cu decalajul față de UTC', () => {
  const ts = Math.floor(Date.UTC(2026, 11, 17, 8, 31, 20) / 1000);
  const d = new Date(ts * 1000);
  const o = -d.getTimezoneOffset();
  const dec = `${o < 0 ? '-' : '+'}${doi(Math.floor(Math.abs(o) / 60))}:${doi(Math.abs(o) % 60)}`;
  assert.strictEqual(zi(ts), `2026-12-${doi(d.getDate())} ${doi(d.getHours())}:31 ${dec}`);
  assert.strictEqual(zi(null), '–');
});

test('ora citită înapoi e același minut: cu decalaj, fără el și în UTC', () => {
  const ts = Math.floor(Date.UTC(2026, 11, 17, 8, 31, 20) / 1000);
  const minut = Math.floor(Date.UTC(2026, 11, 17, 8, 31) / 1000);
  // ce dau citirile se întoarce în același minut, oricare ar fi fusul calculatorului
  assert.strictEqual(momentDin(zi(ts)), minut - 1);
  assert.strictEqual(momentDin(zi(ts), { pana: true }), minut + 60);
  assert.strictEqual(momentDin('2026-12-17 10:31 +02:00'), minut - 1);
  assert.strictEqual(momentDin('2026-12-17 10:31+0200'), minut - 1);
  assert.strictEqual(momentDin('2026-12-17 08:31 Z'), minut - 1);
  // fără decalaj: ora calculatorului
  assert.strictEqual(momentDin('2026-12-17 10:31'), Math.floor(new Date(2026, 11, 17, 10, 31).getTime() / 1000) - 1);
  assert.strictEqual(momentDin(String(ts)), ts);
  assert.strictEqual(momentDin('2026-12-17T08:31:20Z'), ts);
  assert.strictEqual(momentDin(null), null);
  assert.throws(() => momentDin('ieri'), /nu e o dată: dă ora cum o arată citirile/);
});
