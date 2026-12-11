'use strict';
// Loginul Claude Code (11 dec.; nucleu/login-claude.js; §13, „Loginul Claude Code”; §19, 139; S198): sursa e
// `claude auth status --json`, ținută într-un fișier al programului și reîmprospătată în fundal, la 10 minute cât
// loginul merge și la un minut cât a căzut. Claude Code e o comandă falsă (`claude-auth-fals.js`, după
// `tests/fixtures/claude-fals.js` din v1): niciun test nu-l cheamă de adevărat.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const K = require('../nucleu/login-claude');

const FALS = path.join(__dirname, 'claude-auth-fals.js');
const MINUT = 60 * 1000;
const mediu = (extra = {}) => {
  const d = temp('fos-login-');
  return { ...process.env, FOUNDEROS_LOGIN_CLAUDE: path.join(d, 'stare', 'login-claude.json'), FOUNDEROS_CLAUDE_AUTH: FALS, FALS_AUTH_JURNAL: path.join(d, 'apeluri.jsonl'), ...extra };
};
const apeluri = (env) => (fs.existsSync(env.FALS_AUTH_JURNAL) ? fs.readFileSync(env.FALS_AUTH_JURNAL, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : []);
const citesteFisier = (env) => JSON.parse(fs.readFileSync(env.FOUNDEROS_LOGIN_CLAUDE, 'utf8'));

test('ieșirea comenzii: conectat cu `loginExpiresAt`, fără el (versiuni vechi), căzut; altceva decât JSON-ul comenzii → null', () => {
  // ieșirea reală, Claude Code 2.1.323 (11 dec.), cu emailul schimbat
  const real = '{\n  "loggedIn": true,\n  "authMethod": "claude.ai",\n  "apiProvider": "firstParty",\n  "loginExpiresAt": "2027-01-10T10:15:20.131Z",\n  "email": "cineva@exemplu.test",\n  "subscriptionType": "team"\n}\n';
  assert.deepStrictEqual(K.parseaza(real), { conectat: true, expira: '2027-01-10T10:15:20.131Z', metoda: 'claude.ai' });
  assert.deepStrictEqual(K.parseaza('{"loggedIn":true,"authMethod":"claude.ai"}'), { conectat: true, expira: null, metoda: 'claude.ai' });
  assert.deepStrictEqual(K.parseaza('{"loggedIn":true,"loginExpiresAt":"nu e o dată"}'), { conectat: true, expira: null, metoda: null });
  assert.deepStrictEqual(K.parseaza('{"loggedIn":false,"authMethod":"none"}'), { conectat: false, expira: null, metoda: 'none' });
  for (const x of ['', 'Error: something went wrong', '[]', '{"type":"result"}', '{"loggedIn":"da"}', null]) assert.strictEqual(K.parseaza(x), null, String(x));
});

test('starea, din ultima citire: conectat, expiră curând (sub 3 zile), căzut, „nu știu”', () => {
  const acum = Date.parse('2026-12-11T18:50:00.000Z');
  const cu = (expira) => K.stare({ conectat: true, expira }, acum);
  assert.strictEqual(K.EXPIRA_CURAND_MS, 3 * 24 * 60 * MINUT);
  assert.strictEqual(cu('2027-01-10T10:15:20.131Z'), 'conectat');
  assert.strictEqual(cu(null), 'conectat', 'fără `loginExpiresAt` nu se poate anunța din timp');
  assert.strictEqual(cu(new Date(acum + K.EXPIRA_CURAND_MS).toISOString()), 'conectat', 'pragul: la fix trei zile, încă nu');
  assert.strictEqual(cu(new Date(acum + K.EXPIRA_CURAND_MS - 1).toISOString()), 'expira_curand');
  assert.strictEqual(cu(new Date(acum - 1).toISOString()), 'expira_curand', 'ora a trecut după citire: tot de refăcut');
  assert.strictEqual(K.stare({ conectat: false, expira: null }, acum), 'cazut');
  assert.strictEqual(K.stare(null, acum), 'nu_stiu');
});

test('comanda rulată: codul 1 cu JSON e o citire bună; fișierul ține doar starea, fără email; una care nu răspunde lasă fișierul cum era', { timeout: 60000 }, () => {
  const env = mediu();
  const acum = Date.parse('2026-12-11T18:50:00.000Z');
  assert.deepStrictEqual(K.reimprospateaza({ env: { ...env, FALS_AUTH_EXPIRA: '2027-01-10T10:15:20.131Z' }, acum }), { conectat: true, expira: '2027-01-10T10:15:20.131Z', metoda: 'claude.ai' });
  assert.deepStrictEqual(apeluri(env), [['auth', 'status', '--json']]);
  assert.deepStrictEqual(citesteFisier(env), { la: '2026-12-11T18:50:00.000Z', incercat_la: null, conectat: true, expira: '2027-01-10T10:15:20.131Z', metoda: 'claude.ai' });
  assert.ok(!/exemplu\.test|team|org/.test(fs.readFileSync(env.FOUNDEROS_LOGIN_CLAUDE, 'utf8')), 'nimic altceva din ieșire');
  // loginul căzut: Claude Code iese cu 1 și tot scrie JSON
  assert.deepStrictEqual(K.reimprospateaza({ env: { ...env, FALS_AUTH: 'cazut' }, acum: acum + MINUT }), { conectat: false, expira: null, metoda: 'none' });
  const cazut = citesteFisier(env);
  assert.deepStrictEqual([cazut.conectat, cazut.la], [false, '2026-12-11T18:51:00.000Z']);
  // altceva decât JSON și o comandă care nu răspunde (oprită după 20 de secunde): fișierul rămâne
  assert.strictEqual(K.reimprospateaza({ env: { ...env, FALS_AUTH: 'nu-json' } }), null);
  const t0 = Date.now();
  assert.strictEqual(K.TIMP_COMANDA, 20000);
  assert.strictEqual(K.reimprospateaza({ env: { ...env, FALS_AUTH: 'tace' }, timp: 1500 }), null);
  assert.ok(Date.now() - t0 < 10000, 'oprită la timp');
  assert.deepStrictEqual(citesteFisier(env), cazut, 'neschimbat');
  assert.strictEqual(K.reimprospateaza({ env: { ...env, FOUNDEROS_CLAUDE_AUTH: path.join(__dirname, 'nu-exista.exe') } }), null);
  assert.deepStrictEqual(citesteFisier(env), cazut);
  // versiunile vechi, fără `loginExpiresAt`
  assert.deepStrictEqual(K.reimprospateaza({ env: { ...env, FALS_AUTH: 'vechi' } }).expira, null);
});

test('ritmul: la 10 minute cât loginul merge, la un minut cât a căzut sau n-a fost citit; încercarea notată întâi', () => {
  const acum = Date.parse('2026-12-11T18:50:00.000Z');
  const env = mediu();
  const pornite = [];
  const porneste = (e) => pornite.push(e.FOUNDEROS_LOGIN_CLAUDE);
  // fără fișier: pornită, cu încercarea notată
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum, porneste }), true);
  assert.strictEqual(citesteFisier(env).incercat_la, new Date(acum).toISOString());
  assert.strictEqual(K.citeste(env), null, 'doar încercarea nu e o citire');
  // necitit încă: din minut în minut
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum: acum + 30000, porneste }), false);
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum: acum + MINUT, porneste }), true);
  // conectat, citit acum: nu înainte de 10 minute
  K.scrie({ conectat: true, expira: '2027-01-10T10:15:20.131Z', metoda: 'claude.ai' }, { env, acum: acum + MINUT });
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum: acum + 10 * MINUT, porneste }), false);
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum: acum + 11 * MINUT, porneste }), true);
  // căzut: din minut în minut, ca rândul să se refacă imediat după `claude auth login`
  K.scrie({ conectat: false, expira: null, metoda: 'none' }, { env, acum: acum + 20 * MINUT });
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum: acum + 20 * MINUT + 59000, porneste }), false);
  assert.strictEqual(K.reimprospateazaInFundal({ env, acum: acum + 21 * MINUT, porneste }), true);
  assert.strictEqual(pornite.length, 4);
  assert.deepStrictEqual(K.citeste(env), { la: new Date(acum + 20 * MINUT).toISOString(), incercat_la: new Date(acum + 21 * MINUT).toISOString(), conectat: false, expira: null, metoda: 'none' });
});

test('așezarea fișierului: mutat, lângă configurația Claude, în folderul de stare; sub `node --test`, fără ele, nici fișier, nici Claude Code', () => {
  assert.strictEqual(K.fisier({ FOUNDEROS_LOGIN_CLAUDE: 'x/l.json', FOUNDEROS_STARE: 'y' }), path.resolve('x/l.json'));
  assert.strictEqual(K.fisier({ FOUNDEROS_CLAUDE_CONFIG: 'c/claude.json', FOUNDEROS_STARE: 'y' }), path.resolve('c/login-claude.json'));
  assert.strictEqual(K.fisier({ FOUNDEROS_STARE: 'y', NODE_TEST_CONTEXT: 'child' }), path.resolve('y/login-claude.json'));
  assert.strictEqual(K.fisier({ NODE_TEST_CONTEXT: 'child' }), null);
  const fara = { NODE_TEST_CONTEXT: 'child' };
  assert.strictEqual(K.comanda(fara), null);
  assert.strictEqual(K.reimprospateazaInFundal({ env: fara, porneste: () => assert.fail('nu se pornește') }), false);
  assert.strictEqual(K.reimprospateazaInFundal({ env: { ...mediu(), FOUNDEROS_CLAUDE_AUTH: '', NODE_TEST_CONTEXT: 'child' }, porneste: () => assert.fail('nu se pornește') }), false);
  assert.deepStrictEqual(K.comanda({ FOUNDEROS_CLAUDE_AUTH: FALS }), [process.execPath, FALS]);
});

test('în fundal, pe bune: procesul detașat rulează comanda și scrie fișierul, iar cel care a pornit-o nu așteaptă', { timeout: 90000 }, async () => {
  const env = mediu({ FALS_AUTH: 'cazut' });
  const t0 = Date.now();
  assert.strictEqual(K.reimprospateazaInFundal({ env }), true);
  assert.ok(Date.now() - t0 < 2000, 'pornirea nu așteaptă comanda');
  // până la 80 de secunde: în suita întreagă, pornirea detașată a trecut de un minut (comanda falsă are 60 de secunde)
  for (let i = 0; i < 400 && !(K.citeste(env)); i++) await new Promise((r) => setTimeout(r, 200));
  assert.deepStrictEqual([K.citeste(env).conectat, K.stare(K.citeste(env))], [false, 'cazut']);
});
