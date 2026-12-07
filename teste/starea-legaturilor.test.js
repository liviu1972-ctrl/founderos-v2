'use strict';
// Legăturile (7 dec.; nucleu/starea-legaturilor.js): ce arată aplicația sub om, din disc, fără model. Ușa căzută și repornită de
// ceas pe bune (proces detașat, ca în frână), WhatsApp neasociat, conectorii din cont, ceasul tăcut, salvarea oprită.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const L = require('../nucleu/starea-legaturilor');
const U = require('../nucleu/usa');

const USA = `'use strict';
async function porneste() { const ceas = setInterval(() => {}, 1000); return { opreste: async () => clearInterval(ceas) }; }
module.exports = { porneste };
`;

function loc() {
  const r = temp('fos-leg-');
  const personal = path.join(r, 'personal');
  fs.mkdirSync(path.join(personal, '.git'), { recursive: true });
  fs.writeFileSync(path.join(personal, 'loc.yaml'), 'id: personal\nnume: "Luciana"\nfel: personal\ncalculator_ceas: desktop\n');
  // ușa de probă, instalată
  const d = path.join(personal, 'conectori', 'proba-usa');
  fs.mkdirSync(path.join(d, 'server'), { recursive: true });
  fs.writeFileSync(path.join(d, 'pachet.yaml'), 'id: proba-usa\nfel: conector\nversiune: 0.1.0\nnume: "Slack de probă"\ndescriere: "O ușă."\nforma: propriu\nserver: proba-usa\nchei: []\ncapacitati: [mesagerie]\nal: om\nusa: server/usa.js\n');
  fs.writeFileSync(path.join(d, 'pachet.json'), JSON.stringify({ sursa: 'proba', versiune: '0.1.0' }));
  fs.writeFileSync(path.join(d, 'server', 'usa.js'), USA);
  // WhatsApp instalat
  const w = path.join(personal, 'conectori', 'whatsapp');
  fs.mkdirSync(path.join(w, 'server'), { recursive: true });
  fs.writeFileSync(path.join(w, 'pachet.yaml'), 'id: whatsapp\nfel: conector\nversiune: 1.2.6\nnume: "WhatsApp personal"\ndescriere: "x"\nforma: propriu\nserver: whatsapp\nchei: []\ncapacitati: [mesagerie]\nal: om\n');
  fs.writeFileSync(path.join(w, 'pachet.json'), JSON.stringify({ sursa: 'proba', versiune: '1.2.6' }));
  const env = { ...process.env, FOUNDEROS_PROBA_USA_DIR: path.join(r, 'profil', 'usa'), FOUNDEROS_WHATSAPP_DIR: path.join(r, 'profil', 'whatsapp'), FOUNDEROS_CALCULATOR: 'desktop' };
  return { r, personal, env, dirUsa: d };
}
const config = { claudeAiMcpEverConnected: ['claude.ai Gmail'], mcpServers: {} };
const acum = Date.parse('2026-12-07T07:40:00.000Z');
const bataie = (personal, ts, extra = {}) => fs.appendFileSync(path.join(personal, '.git', 'founderos-batai.ndjson'), `${JSON.stringify({ ts, comanda: 'scadente', origine: 'frana', mod: 'auto', rulari: 0, ...extra })}\n`);

test('totul merge: ușa vie, WhatsApp asociat, Gmail în cont, ceasul a bătut, salvarea la zi', async () => {
  const { personal, env, dirUsa } = loc();
  const r = await U.ruleaza(dirUsa, { env, modul: require(path.join(dirUsa, 'server', 'usa.js')), iesire: () => {} });
  try {
    fs.mkdirSync(path.join(env.FOUNDEROS_WHATSAPP_DIR, 'cont'), { recursive: true });
    fs.writeFileSync(path.join(env.FOUNDEROS_WHATSAPP_DIR, 'cont', 'stare.json'), JSON.stringify({ asociat: true, asociat_la: '2026-11-22T10:00:00.000Z', sincronizare: { stare: 'la_zi', sfarsit: '2026-12-07T07:20:00.000Z' } }));
    bataie(personal, new Date(Date.now() - 20 * 60000).toISOString());
    const s = L.stare(personal, { env, config, sincronizare: { rezultat: 'la-zi', la: new Date().toISOString(), reusita: new Date().toISOString() } });
    assert.deepStrictEqual(s.canale.map((x) => [x.id, x.fel, x.bine]), [['proba-usa', 'usa', true], ['whatsapp', 'whatsapp', true], ['gmail', 'cont', true]]);
    assert.deepStrictEqual(s.programul.map((x) => [x.id, x.bine]), [['ceas', true], ['salvarea', true]]);
    assert.strictEqual(s.rele, 0);
    assert.strictEqual(s.canale[1].sincronizare.la, '2026-12-07T07:20:00.000Z');
    assert.match(s.canale[1].comanda, /whatsapp\.js" asociaza$/);
    assert.ok(!s.canale.some((x) => x.id === 'calendar'), 'Calendarul nelegat în cont nu apare');
  } finally { await r.opreste('gata'); }
});

test('ușa Slack moartă la 0:29 (5 dec.): portocalie, de când; ceasul o repornește pe bune, iar rândul spune repornirea', { timeout: 30000 }, async () => {
  const { personal, env } = loc();
  const cai = U.caiUsa('proba-usa', env);
  fs.mkdirSync(cai.dir, { recursive: true });
  fs.writeFileSync(cai.stare, JSON.stringify({ pid: 999999, pornita: '2026-12-02T06:14:00.000Z', viu: '2026-12-04T22:29:00.000Z', oprita: null, motiv: null }));
  const s = L.stare(personal, { env, config, acum });
  const u = s.canale[0];
  assert.deepStrictEqual([u.bine, u.deCand, u.deOm, u.reporniri], [false, '2026-12-04T22:29:00.000Z', false, null]);
  assert.match(u.motiv, /fără să spună/);
  assert.match(u.comanda, /conector\.js" usa porneste proba-usa$/);
  // WhatsApp fără stare: neasociat încă; ceasul fără bătăi: tăcut; deci trei rele
  assert.deepStrictEqual([s.canale[1].bine, s.canale[1].niciodata], [false, true]);
  assert.strictEqual(s.rele, 3);
  // bătaia ceasului, cu porneste-ul adevărat (proces detașat, fără așteptare, ca în frână)
  assert.deepStrictEqual(U.reporneste(personal, { env }), [{ id: 'proba-usa', repornita: true }]);
  const t0 = Date.now();
  while (!U.stare({ id: 'proba-usa', nume: 'x' }, { env }).merge) { if (Date.now() - t0 > 15000) throw new Error('ușa n-a pornit'); await new Promise((x) => setTimeout(x, 150)); }
  try {
    const dupa = L.stare(personal, { env, config }).canale[0];
    assert.strictEqual(dupa.bine, true);
    assert.deepStrictEqual([dupa.reporniri.n, dupa.reporniri.cazutaLa, dupa.reporniri.max], [1, '2026-12-04T22:29:00.000Z', 3]);
  } finally { await U.opreste(path.join(personal, 'conectori', 'proba-usa'), { env }); }
  // oprită de om: nu e „rea” din vina programului, dar se spune; ceasul n-o repornește
  const o = L.stare(personal, { env, config }).canale[0];
  assert.deepStrictEqual([o.bine, o.deOm], [false, true]);
});

test('WhatsApp scos de telefon, ceasul tăcut sau pe alt mod, salvarea oprită; ceasul pe alt calculator nu e rău', () => {
  const { personal, env } = loc();
  fs.mkdirSync(path.join(env.FOUNDEROS_WHATSAPP_DIR, 'cont'), { recursive: true });
  fs.writeFileSync(path.join(env.FOUNDEROS_WHATSAPP_DIR, 'cont', 'stare.json'), JSON.stringify({ asociat: false, asociat_la: '2026-11-22T10:00:00.000Z', actualizat: '2026-12-07T04:10:00.000Z' }));
  const w = L.stare(personal, { env, config, acum }).canale.find((x) => x.id === 'whatsapp');
  assert.deepStrictEqual([w.bine, w.niciodata, w.deCand], [false, false, '2026-12-07T04:10:00.000Z']);
  // ceasul: ultima bătaie acum 4 ore → tăcut; una de acum 10 minute, dar în alt mod decât „Auto” → rău, cu modul
  bataie(personal, '2026-12-07T03:40:00.000Z');
  assert.strictEqual(L.stare(personal, { env, config, acum }).programul[0].bine, false);
  bataie(personal, '2026-12-07T07:30:00.000Z', { mod: 'default' });
  const c = L.stare(personal, { env, config, acum }).programul[0];
  assert.deepStrictEqual([c.bine, c.mod, c.aici, c.ultima], [false, 'default', true, '2026-12-07T07:30:00.000Z']);
  // bătaia următoare, în „Auto”: ceasul merge din nou
  bataie(personal, '2026-12-07T07:35:00.000Z');
  assert.strictEqual(L.stare(personal, { env, config, acum }).programul[0].bine, true);
  // pe alt calculator: e treaba aceluia
  const alt = L.stare(personal, { env: { ...env, FOUNDEROS_CALCULATOR: 'laptop' }, config, acum: acum + 10 * 3600000 }).programul[0];
  assert.deepStrictEqual([alt.bine, alt.aici, alt.ales], [true, false, 'desktop']);
  // salvarea oprită, cu motivul și ultima reușită
  const sv = L.stare(personal, { env, config, acum, sincronizare: { rezultat: 'oprit', motiv: 'o unire neterminată', la: '2026-12-07T07:39:00.000Z', reusita: '2026-12-06T18:00:00.000Z' } }).programul[1];
  assert.deepStrictEqual([sv.bine, sv.motiv, sv.reusita], [false, 'o unire neterminată', '2026-12-06T18:00:00.000Z']);
});

test('coada fișierului de bătăi: ultimul rând bun, peste un rând tăiat', () => {
  const r = temp('fos-leg-c-');
  const f = path.join(r, 'b.ndjson');
  fs.writeFileSync(f, `${'{"x":1}\n'.repeat(20000)}{"origine":"frana","ts":"a"}\n{"origine":"frana","ts":"b"}\n{"origine":"fr`);
  assert.strictEqual(L.ultimulRand(f, (o) => o.origine === 'frana').ts, 'b');
  assert.strictEqual(L.ultimulRand(path.join(r, 'lipsa'), () => true), null);
});
