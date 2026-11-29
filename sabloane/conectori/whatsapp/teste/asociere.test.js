// WhatsApp personal: asocierea de mână (1.2.6). Pagina de autentificare a bibliotecii nu mai merge pe WhatsApp Web de
// după 27 nov., deci `whatsapp.js asociaza` deschide un Chrome simplu pe profilul sesiunii (convenția `LocalAuth`), omul
// scanează codul și închide fereastra, apoi componenta pornește fără fereastră. Aici: profilul și argumentele Chrome,
// semnul pornirii căzute din jurnal și cele două ramuri (asociat → sincronizare; neasociat → mesajul clar, componenta
// oprită), cu pașii simulați. Fără Chrome și fără bibliotecă.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const w = require('../server/client-wwebjs.js');
const wa = require('../server/whatsapp.js');

test('profilul asocierii: convenția LocalAuth (<sesiune>\\session-<cont>); argumentele Chrome-ului simplu', () => {
  const env = { FOUNDEROS_WHATSAPP_DIR: path.join(path.sep, 'wa') };
  assert.equal(w.dirProfil('cont', env), path.resolve(path.sep, 'wa', 'cont', 'sesiune', 'session-cont'));
  assert.throws(() => w.dirProfil('../altcineva', env), /id de cont nevalid/);
  assert.deepEqual(w.argumenteAsociere('C:\\p\\session-cont'), [
    '--user-data-dir=C:\\p\\session-cont', '--no-first-run', '--no-default-browser-check', '--new-window', 'https://web.whatsapp.com',
  ]);
});

test('jurnalul: doar o `eroare-pornire` de după pornire contează; verdictul stării', () => {
  const j = [
    JSON.stringify({ ts: '2026-11-29T10:00:00.000Z', eveniment: 'eroare-pornire', mesaj: 'vechi' }),
    'rând stricat',
    JSON.stringify({ ts: '2026-11-29T11:00:01.000Z', eveniment: 'stare', stare: 'porneste' }),
  ].join('\n');
  assert.equal(wa.pornireCazuta(j, '2026-11-29T11:00:00.000Z'), false);
  assert.equal(wa.pornireCazuta(`${j}\n${JSON.stringify({ ts: '2026-11-29T11:00:31.000Z', eveniment: 'eroare-pornire' })}`, '2026-11-29T11:00:00.000Z'), true);
  assert.equal(wa.pornireCazuta('', '2026-11-29T11:00:00.000Z'), false);
  assert.equal(wa.verdictPornire('conectat', true), 'conectat');
  assert.equal(wa.verdictPornire('asteapta_qr', false), 'neasociat');
  assert.equal(wa.verdictPornire('neasociat', false), 'neasociat');
  assert.equal(wa.verdictPornire('porneste', true), 'neasociat');
  assert.equal(wa.verdictPornire('porneste', false), null);
  assert.equal(wa.verdictPornire('se_incarca_50%', false), null);
});

function pasi(stari, { cazutaDupa = Infinity, inchisa = true } = {}) {
  const urma = [];
  let i = 0;
  return {
    urma,
    d: {
      deschideChrome: async () => { urma.push('chrome'); return inchisa; },
      porneste: async () => { urma.push('porneste'); return true; },
      stare: async () => { const s = stari[Math.min(i, stari.length - 1)]; i++; return s; },
      cazuta: () => i > cazutaDupa,
      opreste: async () => { urma.push('opreste'); },
      sincronizeaza: async () => { urma.push('sincronizeaza'); },
      asteapta: async () => {},
      log: (t) => urma.push(`log: ${t}`),
    },
  };
}

test('ramura „asociat”: Chrome, apoi componenta fără fereastră, „conectat”, apoi sincronizarea', async () => {
  const p = pasi(['porneste', 'autentificat', 'se_incarca_80%', 'conectat']);
  await wa.asociazaDeMana(p.d);
  const pasiFaraLog = p.urma.filter((x) => !x.startsWith('log:'));
  assert.deepEqual(pasiFaraLog, ['chrome', 'porneste', 'sincronizeaza']);
  assert.ok(p.urma.some((x) => /Dispozitive asociate.*închizi fereastra/.test(x)));
  assert.ok(p.urma.some((x) => /^log: Asociat/.test(x)));
});

test('ramura „neasociat”: pornirea bibliotecii cade (jurnalul) → mesajul clar, componenta oprită, fără sincronizare', async () => {
  const p = pasi(['porneste'], { cazutaDupa: 15 });
  await assert.rejects(wa.asociazaDeMana(p.d), (e) => e.message === wa.NEPRINSA && /o reiei cu `whatsapp\.js asociaza`/.test(e.message));
  assert.deepEqual(p.urma.filter((x) => !x.startsWith('log:')), ['chrome', 'porneste', 'opreste']);
});

test('ramura „neasociat”: clientul cere cod QR, sau nimic nu se întâmplă în 2 minute → același mesaj', async () => {
  let p = pasi(['porneste', 'asteapta_qr']);
  await assert.rejects(wa.asociazaDeMana(p.d), { message: wa.NEPRINSA });
  p = pasi(['porneste']);
  await assert.rejects(wa.asociazaDeMana(p.d), { message: wa.NEPRINSA });
  assert.ok(p.urma.includes('opreste'));
});

test('fereastra neînchisă în 10 minute: sesiunea se verifică oricum; asociată, merge mai departe', async () => {
  const p = pasi(['conectat'], { inchisa: false });
  await wa.asociazaDeMana(p.d);
  assert.ok(p.urma.some((x) => /Au trecut 10 minute/.test(x)));
  assert.ok(p.urma.includes('sincronizeaza'));
});

test('deschideChrome: se împlinește la ieșirea procesului; peste limită, procesul se închide (false)', async () => {
  assert.equal(await wa.deschideChrome(process.execPath, ['-e', '0']), true);
  assert.equal(await wa.deschideChrome(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], 300), false);
});
