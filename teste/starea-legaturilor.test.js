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
    // loginul Claude Code: ceasul bate aici, deci rândul apare; sub `node --test`, fără fișier, „nu știu” (gri)
    assert.deepStrictEqual(s.programul.map((x) => [x.id, x.bine]), [['claude-code', true], ['ceas', true], ['salvarea', true]]);
    assert.strictEqual(s.programul[0].stare, 'nu_stiu');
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
  assert.strictEqual(L.stare(personal, { env, config, acum }).programul.find((x) => x.fel === 'ceas').bine, false);
  bataie(personal, '2026-12-07T07:30:00.000Z', { mod: 'default' });
  const c = L.stare(personal, { env, config, acum }).programul.find((x) => x.fel === 'ceas');
  assert.deepStrictEqual([c.bine, c.mod, c.aici, c.ultima], [false, 'default', true, '2026-12-07T07:30:00.000Z']);
  // bătaia următoare, în „Auto”: ceasul merge din nou
  bataie(personal, '2026-12-07T07:35:00.000Z');
  assert.strictEqual(L.stare(personal, { env, config, acum }).programul.find((x) => x.fel === 'ceas').bine, true);
  // pe alt calculator: e treaba aceluia
  const alt = L.stare(personal, { env: { ...env, FOUNDEROS_CALCULATOR: 'laptop' }, config, acum: acum + 10 * 3600000 }).programul.find((x) => x.fel === 'ceas');
  assert.deepStrictEqual([alt.bine, alt.aici, alt.ales], [true, false, 'desktop']);
  // salvarea oprită, cu motivul și ultima reușită
  const sv = L.stare(personal, { env, config, acum, sincronizare: { rezultat: 'oprit', motiv: 'o unire neterminată', la: '2026-12-07T07:39:00.000Z', reusita: '2026-12-06T18:00:00.000Z' } }).programul.find((x) => x.fel === 'salvarea');
  assert.deepStrictEqual([sv.bine, sv.motiv, sv.reusita], [false, 'o unire neterminată', '2026-12-06T18:00:00.000Z']);
});

// S147 (7 dec.): WhatsApp 1.2.7 își declară reconectarea; butonul „Asociază” o pornește pe calculator, una singură odată.
test('S147: WhatsApp cu `reconectare` → rândul are butonul; asocierea în curs, căzută sau neprinsă, din `asociere.json`', () => {
  const { personal, env } = loc();
  const w = path.join(personal, 'conectori', 'whatsapp');
  const scrie = (o) => { fs.mkdirSync(path.join(env.FOUNDEROS_WHATSAPP_DIR, 'cont'), { recursive: true }); fs.writeFileSync(path.join(env.FOUNDEROS_WHATSAPP_DIR, 'cont', 'asociere.json'), JSON.stringify(o)); };
  const rand = (a = acum) => L.stare(personal, { env, config, acum: a }).canale.find((x) => x.id === 'whatsapp');
  // 1.2.6, fără câmp: comanda de copiat, ca înainte
  assert.deepStrictEqual([rand().reconectare, rand().asociere], [false, null]);
  fs.appendFileSync(path.join(w, 'pachet.yaml'), 'reconectare: server/whatsapp.js asociaza\n');
  assert.strictEqual(rand().reconectare, true);
  // în curs: procesul trăiește (aici, chiar testul) și a pornit de cel mult 20 de minute
  scrie({ stare: 'in_curs', pid: process.pid, inceput: '2026-12-07T07:35:00.000Z' });
  assert.deepStrictEqual(rand().asociere, { stare: 'in_curs', inceput: '2026-12-07T07:35:00.000Z', sfarsit: null, mesaj: null });
  assert.strictEqual(rand(acum + 21 * 60000).asociere.stare, 'cazuta', 'mai veche de 20 de minute: căzută');
  scrie({ stare: 'in_curs', pid: 2147483646, inceput: '2026-12-07T07:35:00.000Z' });
  assert.strictEqual(rand().asociere.stare, 'cazuta', 'procesul mort: căzută');
  scrie({ stare: 'eroare', pid: 1, inceput: '2026-12-07T07:35:00.000Z', sfarsit: '2026-12-07T07:35:02.000Z', mesaj: 'nu găsesc Chrome pe acest calculator' });
  assert.deepStrictEqual(rand().asociere, { stare: 'eroare', inceput: '2026-12-07T07:35:00.000Z', sfarsit: '2026-12-07T07:35:02.000Z', mesaj: 'nu găsesc Chrome pe acest calculator' });
});

test('S147: reconectarea pornită din Legături: comanda din pachet sau `conecteaza`, detașată, fără consolă; al doilea clic → „deja”', () => {
  const { r, personal, env } = loc();
  const C = require('../nucleu/conectori');
  const w = path.join(personal, 'conectori', 'whatsapp');
  fs.appendFileSync(path.join(w, 'pachet.yaml'), 'reconectare: server/whatsapp.js asociaza\n');
  const p = C.instalatiLa(personal).find((x) => x.id === 'whatsapp');
  assert.deepStrictEqual(p.reconectare, { fisier: 'server/whatsapp.js', comanda: 'asociaza' });
  assert.deepStrictEqual(L.comandaReconectarii(p, { env }), { fisier: path.join(w, 'server/whatsapp.js'), args: ['asociaza'] });
  // un conector cu autorizare, fără câmp: `conecteaza`, cu contul legat
  const g = path.join(r, 'gmail');
  fs.mkdirSync(path.join(g, 'server'), { recursive: true });
  fs.writeFileSync(path.join(g, 'server', 'autorizare.js'), "module.exports = { stare: () => ({ cont: 'ilinca@gmail.test' }), conecteaza() {} };\n");
  assert.deepStrictEqual(L.comandaReconectarii({ id: 'g', dir: g, autorizare: 'server/autorizare.js', reconectare: null }, { env }).args, ['conecteaza', '--cont', 'ilinca@gmail.test']);
  assert.strictEqual(L.comandaReconectarii({ id: 'x', dir: g, autorizare: null, reconectare: null }, { env }), null);
  // pornirea: un proces simulat; al doilea clic, cât trăiește, nu pornește altul
  const { EventEmitter } = require('events');
  const pornite = [];
  const spawn = (exe, args, opt) => { const c = new EventEmitter(); c.unref = () => {}; pornite.push({ exe, args, opt, c }); return c; };
  const a = L.reconecteaza(p, { env, spawn, acum });
  assert.deepStrictEqual(a, { pornit: true, deja: false, la: '2026-12-07T07:40:00.000Z' });
  assert.deepStrictEqual([pornite[0].exe, pornite[0].args, pornite[0].opt.detached, pornite[0].opt.windowsHide], [process.execPath, [path.join(w, 'server/whatsapp.js'), 'asociaza'], true, true]);
  assert.ok(fs.existsSync(path.join(env.FOUNDEROS_WHATSAPP_DIR, 'reconectare.log')), 'ieșirea comenzii, în datele conectorului');
  assert.deepStrictEqual(L.reconecteaza(p, { env, spawn, acum: acum + 5000 }), { pornit: false, deja: true, la: '2026-12-07T07:40:00.000Z' });
  assert.strictEqual(pornite.length, 1);
  pornite[0].c.emit('exit', 0);
  assert.strictEqual(L.reconecteaza(p, { env, spawn, acum: acum + 60000 }).pornit, true, 'după ieșire, se poate porni din nou');
  pornite[1].c.emit('exit', 0);
});

test('S149: conectorii din contul Claude: legat (cu ora verificării), de reconectat (portocaliu), „nu se poate verifica” fără sursă; cel care nu e în cont nu apare', () => {
  const { personal, env } = loc();
  const cont = (s) => s.canale.filter((x) => x.fel === 'cont').map((x) => [x.id, x.stare, x.bine, x.verificat || null]);
  const la = '2026-12-08T07:20:00.000Z';
  const s = L.stare(personal, { env, acum, config: { mcpServers: {}, claudeAiMcpEverConnected: ['claude.ai Google Drive'], conectoriCont: { la, conectori: { 'claude.ai Gmail': 'legat', 'claude.ai Google Calendar': 'de_reconectat' } } } });
  assert.deepStrictEqual(cont(s), [['calendar', 'de_reconectat', false, la], ['gmail', 'legat', true, la]], 'fișierul programului are întâietate: Drive-ul din câmpul vechi nu apare');
  assert.ok(s.rele >= 1);
  const v = L.stare(personal, { env, acum, config: { mcpServers: {}, claudeAiMcpEverConnected: ['claude.ai Gmail'] } });
  assert.deepStrictEqual(cont(v), [['gmail', 'legat', true, null]], 'fără fișier, câmpul vechi');
  const n = L.stare(personal, { env, acum, config: { mcpServers: {} } });
  assert.deepStrictEqual(cont(n).map((x) => x.slice(0, 3)), [['calendar', 'nu_stiu', true], ['drive', 'nu_stiu', true], ['gmail', 'nu_stiu', true]], 'fără nicio sursă: nu știu, nu rău');
});

// S198 (11 dec.; §13, „Loginul Claude Code”; §19, 139): în locul lui Liviu, loginul liniei de comandă expirase, rularea
// de la 18:26 a căzut, iar Legăturile spuneau „Legăturile merg”.
test('S198: loginul Claude Code: conectat, expiră curând (pragul de 3 zile), căzut, „nu știu”; primul în „Programul”', () => {
  const { personal, env } = loc();
  const acum = Date.parse('2026-12-11T18:50:00.000Z');
  const rand = (login) => L.stare(personal, { env, config, acum, login }).programul[0];
  assert.strictEqual(L.EXPIRA_CURAND_MS, 3 * 24 * 3600000);
  const bun = { la: '2026-12-11T18:50:00.000Z', conectat: true, expira: '2027-01-10T10:15:20.131Z', metoda: 'claude.ai' };
  assert.deepStrictEqual(rand(bun), { id: 'claude-code', fel: 'login', bine: true, stare: 'conectat', expira: '2027-01-10T10:15:20.131Z', verificat: '2026-12-11T18:50:00.000Z', comanda: 'claude auth login', pentru: { ceas: true, usi: ['Slack de probă'] } });
  const peste = (ms) => ({ ...bun, expira: new Date(acum + ms).toISOString() });
  assert.deepStrictEqual([rand(peste(L.EXPIRA_CURAND_MS)).stare, rand(peste(L.EXPIRA_CURAND_MS - 60000)).stare], ['conectat', 'expira_curand']);
  const curand = L.stare(personal, { env, config, acum, login: peste(2 * 24 * 3600000) });
  assert.deepStrictEqual([curand.programul[0].bine, curand.programul.map((x) => x.id)], [false, ['claude-code', 'ceas', 'salvarea']]);
  const cazut = L.stare(personal, { env, config, acum, login: { ...bun, conectat: false, expira: null, metoda: 'none' } });
  assert.deepStrictEqual([cazut.programul[0].stare, cazut.programul[0].bine, cazut.programul[0].expira], ['cazut', false, null]);
  assert.strictEqual(cazut.rele - L.stare(personal, { env, config, acum, login: bun }).rele, 1, 'căzut intră în rele');
  assert.deepStrictEqual([rand(null).stare, rand(null).bine, rand(null).verificat], ['nu_stiu', true, null]);
  // din fișierul programului, fără opțiune: ce a scris ultima citire
  const f = path.join(temp('fos-leg-login-'), 'login-claude.json');
  fs.writeFileSync(f, JSON.stringify({ ...bun, conectat: false, expira: null, incercat_la: bun.la }));
  const e = { ...env, FOUNDEROS_LOGIN_CLAUDE: f, FOUNDEROS_CLAUDE_AUTH: '' };
  assert.strictEqual(L.stare(personal, { env: e, config, acum }).programul[0].stare, 'cazut');
});

test('S198: rândul apare doar unde pornește rolul fără om: ceasul bate aici și are de lucru pe calculator, sau e instalată o ușă', () => {
  const { personal, env } = loc();
  const ids = (e = env) => L.stare(personal, { env: e, config, acum, login: null }).programul.map((x) => x.id);
  const laptop = { ...env, FOUNDEROS_CALCULATOR: 'laptop' };
  const pentru = (e = env) => L.stare(personal, { env: e, config, acum, login: null }).programul[0].pentru;
  // ușa Slack instalată: apare, și cu ceasul pe alt calculator, doar pentru ușă
  assert.deepStrictEqual(ids(laptop), ['claude-code', 'ceas', 'salvarea']);
  assert.deepStrictEqual(pentru(laptop), { ceas: false, usi: ['Slack de probă'] });
  fs.rmSync(path.join(personal, 'conectori', 'proba-usa'), { recursive: true, force: true });
  // fără ușă: doar cu ceasul aici
  assert.deepStrictEqual(ids(), ['claude-code', 'ceas', 'salvarea']);
  assert.deepStrictEqual(pentru(), { ceas: true, usi: [] });
  assert.deepStrictEqual(ids(laptop), ['ceas', 'salvarea'], 'ceasul pe alt calculator, fără ușă: nu apare');
  // ceasul în cloud, fără nimic care cere calculator: nu apare, deși calculatorul ales e acesta
  fs.appendFileSync(path.join(personal, 'loc.yaml'), 'ceas_in_cloud: da\n');
  const c = L.stare(personal, { env, config, acum, login: null }).programul;
  assert.deepStrictEqual([c.map((x) => x.id), c[0].aici, c[0].calcCerut], [['ceas', 'salvarea'], true, false]);
  // unde nu apare, nu se pornește nicio verificare
  const f = path.join(temp('fos-leg-login-'), 'login-claude.json');
  L.stare(personal, { env: { ...env, FOUNDEROS_LOGIN_CLAUDE: f, FOUNDEROS_CLAUDE_AUTH: path.join(__dirname, 'claude-auth-fals.js') }, config, acum });
  assert.ok(!fs.existsSync(f), 'nicio încercare notată');
});

test('coada fișierului de bătăi: ultimul rând bun, peste un rând tăiat', () => {
  const r = temp('fos-leg-c-');
  const f = path.join(r, 'b.ndjson');
  fs.writeFileSync(f, `${'{"x":1}\n'.repeat(20000)}{"origine":"frana","ts":"a"}\n{"origine":"frana","ts":"b"}\n{"origine":"fr`);
  assert.strictEqual(L.ultimulRand(f, (o) => o.origine === 'frana').ts, 'b');
  assert.strictEqual(L.ultimulRand(path.join(r, 'lipsa'), () => true), null);
});
