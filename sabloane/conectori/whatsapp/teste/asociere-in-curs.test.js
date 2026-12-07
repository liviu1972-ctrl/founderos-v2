// WhatsApp personal: asocierea pornită din butonul „Asociază” al Legăturilor (1.2.7, 7 dec.). `whatsapp.js asociaza` ține
// în `asociere.json` procesul, începutul și rezultatul; o a doua asociere nu pornește cât merge prima, iar serverul MCP nu
// pornește componenta pe același profil Chrome cât fereastra omului e deschisă. Totul în foldere temporare, cu clientul
// simulat; nimic nu se conectează la WhatsApp.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const locuri = require('../server/locuri.js');
const server = require('../server/server.js');
const wa = require('../server/whatsapp.js');

const UNEALTA = path.join(__dirname, '..', 'server', 'whatsapp.js');
const FIXTURE = path.join(__dirname, 'fixtures', 'whatsapp-simulat.json');

const temporare = [];
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 500 }); });

function mediu({ biblioteca = false } = {}) {
  const baza = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-v2-wa-asoc-'));
  temporare.push(baza);
  const lib = path.join(baza, 'profil', '_lib');
  if (biblioteca) {
    fs.mkdirSync(path.join(lib, 'node_modules', 'whatsapp-web.js'), { recursive: true });
    fs.writeFileSync(path.join(lib, 'node_modules', 'whatsapp-web.js', 'package.json'), JSON.stringify({ version: '1.34.8' }));
  }
  const env = { ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(baza, 'profil'), FOUNDEROS_DEPENDENTE: lib, FOUNDEROS_WHATSAPP_SIMULAT: FIXTURE };
  const unealta = (...args) => {
    const r = spawnSync(process.execPath, [UNEALTA, ...args], { env, encoding: 'utf8', timeout: 120000 });
    return { cod: r.status, iesire: `${r.stdout}${r.stderr}` };
  };
  const fisier = locuri.aleOmului(locuri.CONT, env).asociere;
  const scrie = (o) => { fs.mkdirSync(path.dirname(fisier), { recursive: true }); fs.writeFileSync(fisier, JSON.stringify(o)); };
  return { env, unealta, fisier, scrie, citeste: () => JSON.parse(fs.readFileSync(fisier, 'utf8')) };
}

test('asocierea în curs: doar cu procesul viu, de cel mult 20 de minute; altfel nu mai ține nimic', () => {
  const m = mediu();
  const acum = Date.parse('2026-12-07T19:30:00.000Z');
  assert.equal(locuri.asociereInCurs(locuri.CONT, m.env, acum), null, 'fără fișier');
  m.scrie({ stare: 'in_curs', pid: process.pid, inceput: '2026-12-07T19:20:00.000Z' });
  assert.equal(locuri.asociereInCurs(locuri.CONT, m.env, acum).pid, process.pid);
  assert.equal(locuri.asociereInCurs(locuri.CONT, m.env, acum + 11 * 60000), null, 'mai veche de 20 de minute');
  m.scrie({ stare: 'in_curs', pid: 2147483646, inceput: '2026-12-07T19:20:00.000Z' });
  assert.equal(locuri.asociereInCurs(locuri.CONT, m.env, acum), null, 'procesul mort');
  m.scrie({ stare: 'neprinsa', pid: process.pid, inceput: '2026-12-07T19:20:00.000Z' });
  assert.equal(locuri.asociereInCurs(locuri.CONT, m.env, acum), null, 'încheiată');
});

test('S147: cât merge o asociere, a doua nu pornește, iar serverul MCP nu pornește componenta (eroare pe înțeles, pe loc)', async () => {
  const m = mediu({ biblioteca: true });
  const inceput = new Date(Date.now() - 60000).toISOString();
  m.scrie({ stare: 'in_curs', pid: process.pid, inceput });
  const r = m.unealta('asociaza');
  assert.notEqual(r.cod, 0);
  assert.match(r.iesire, new RegExp(`o asociere e deja în curs pe acest calculator, din ${locuri.ora(inceput)}: fereastra Chrome cu codul e deschisă`));
  assert.deepEqual(m.citeste(), { stare: 'in_curs', pid: process.pid, inceput }, 'fișierul primei asocieri rămâne');
  let pornita = false;
  await assert.rejects(server.apeleaza('list_chats', {}, { env: m.env, laCerere: async (om, env) => { pornita = true; return server.pornesteLaCerere(om, env); } }),
    (e) => e.cod === 'ASOCIERE' && /^WhatsApp se asociază acum pe acest calculator \(fereastra cu codul e deschisă din \d+:\d\d\)\. Reîncearcă după ce omul scanează codul și închide fereastra\.$/.test(e.message));
  assert.equal(pornita, true);
  assert.equal(fs.existsSync(locuri.aleOmului(locuri.CONT, m.env).conexiune), false, 'componenta n-a pornit');
});

test('S147: rezultatul se ține în `asociere.json`: fără bibliotecă → „eroare”, cu mesajul; pe clientul simulat → „asociat”', { timeout: 150000 }, () => {
  const fara = mediu();
  let r = fara.unealta('asociaza');
  assert.notEqual(r.cod, 0);
  let a = fara.citeste();
  assert.deepEqual([a.stare, typeof a.pid, !!a.sfarsit], ['eroare', 'number', true]);
  assert.match(a.mesaj, /^biblioteca nu e instalată/);
  assert.equal(locuri.asociereInCurs(locuri.CONT, fara.env), null);

  const cu = mediu({ biblioteca: true });
  r = cu.unealta('asociaza');
  try {
    assert.equal(r.cod, 0, r.iesire);
    a = cu.citeste();
    assert.deepEqual([a.stare, a.sfarsit >= a.inceput], ['asociat', true]);
  } finally { cu.unealta('opreste'); }
});

// 1.2.8 (proba din 7 dec.): cu componenta oprită, deconectarea șterge doar sesiunea de pe calculator și o spune
test('deconectarea cu componenta oprită: sesiunea locală e ștearsă, iar textul trimite la telefon, fără „Deconectat”', () => {
  const m = mediu();
  const sesiune = locuri.aleOmului(locuri.CONT, m.env).sesiune;
  fs.mkdirSync(sesiune, { recursive: true });
  const r = m.unealta('deconecteaza');
  assert.equal(r.cod, 0, r.iesire);
  assert.equal(fs.existsSync(sesiune), false);
  assert.match(r.iesire, /^Sesiunea de pe calculator e ștearsă, dar dispozitivul n-a fost scos din WhatsApp\. Îl scoți din telefon: WhatsApp → Dispozitive asociate → atingi dispozitivul → Deconectează\./m);
  assert.doesNotMatch(r.iesire, /^Deconectat/m);
});

test('asocierea de mână: `asociat()` vine după conectare, înaintea sincronizării; o asociere neprinsă nu-l cheamă', async () => {
  const urma = [];
  const d = (stari) => {
    let i = 0;
    return {
      deschideChrome: async () => true, porneste: async () => true, opreste: async () => urma.push('opreste'),
      stare: async () => stari[Math.min(i++, stari.length - 1)], cazuta: () => false, asteapta: async () => {}, log: () => {},
      asociat: () => urma.push('asociat'), sincronizeaza: async () => urma.push('sincronizeaza'),
    };
  };
  await wa.asociazaDeMana(d(['porneste', 'conectat']));
  assert.deepEqual(urma, ['asociat', 'sincronizeaza']);
  urma.length = 0;
  await assert.rejects(wa.asociazaDeMana(d(['asteapta_qr'])), { message: wa.NEPRINSA });
  assert.deepEqual(urma, ['opreste']);
});
