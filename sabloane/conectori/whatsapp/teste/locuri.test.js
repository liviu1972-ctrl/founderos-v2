// WhatsApp personal: unde stau datele (pachetul 18). Din v1 (`tests/whatsapp-arhiva.test.js`, partea pazei), adaptat:
// totul în profilul omului (`%USERPROFILE%\.founderos\v2\whatsapp`), în afara programului și a Git; biblioteca în `_lib`,
// sau unde spune lansatorul (`FOUNDEROS_DEPENDENTE`).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const locuri = require('../server/locuri.js');

test('locurile: profilul omului, contul, arhiva și biblioteca; modul „la cerere”, 15 minute', () => {
  const env = {};
  const rad = path.join(os.homedir(), '.founderos', 'v2', 'whatsapp');
  assert.equal(locuri.radacina(env), rad);
  assert.equal(locuri.dirLib(env), path.join(rad, '_lib'));
  assert.equal(locuri.dirLib({ FOUNDEROS_DEPENDENTE: path.join(path.sep, 'x', '_lib') }), path.resolve(path.sep, 'x', '_lib'));
  const c = locuri.aleOmului(undefined, env);
  assert.equal(c.dir, path.join(rad, 'cont'));
  assert.equal(c.arhiva, path.join(rad, 'cont', 'arhiva'));
  const cfg = locuri.config(undefined, { FOUNDEROS_WHATSAPP_DIR: path.join(os.tmpdir(), 'nu-exista-wa') });
  assert.equal(cfg.mod, 'la-cerere');
  assert.equal(cfg.inactivitate_minute, 15);
  assert.throws(() => locuri.aleOmului('../altcineva', env), /id de cont nevalid/);
});

test('paza: spațiul privat (v2 și v1) și arhivele WhatsApp nu se atașează; restul da', () => {
  const env = { FOUNDEROS_WHATSAPP_DIR: path.join(path.sep, 'tmp', 'privat-wa') };
  const da = [
    path.join(env.FOUNDEROS_WHATSAPP_DIR, 'cont', 'conexiune.json'),
    path.join(locuri.radacinaImplicita(env), 'cont', 'sesiune', 'x'),
    path.join(path.sep, 'u', '.founderos', 'whatsapp', 'liviu', 'sesiune'),
    path.join(path.sep, 'disc', 'personalos-2026-10-25-1200-whatsapp.db-wal'),
  ];
  const nu = [
    path.join(path.sep, 'comun', 'docs', 'whatsapp.md'),
    path.join(path.sep, 'founderos', 'organizatii', 'pachete', 'conectori', 'whatsapp', 'fisa.md'),
  ];
  for (const p of da) assert.equal(locuri.inZonaPrivata(p, env), true, p);
  for (const p of nu) assert.equal(locuri.inZonaPrivata(p, env), false, p);
  assert.equal(locuri.caleLocala('relativ.txt'), false);
});
