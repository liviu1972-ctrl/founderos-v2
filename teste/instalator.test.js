'use strict';
// Programul de instalare pentru Windows 11 (`instalare/`, §19, 71): se poate verifica aici doar forma lui, nu rularea
// (ar instala programe pe calculator). Ce păzim: diacriticele citite de Windows PowerShell 5.1, comenzile care nu
// există acolo, adresa programului și aceeași comandă de instalare ca în ghid.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '..', 'instalare');
const ps1 = fs.readFileSync(path.join(DIR, 'instaleaza-founderos.ps1'));
const text = ps1.toString('utf8');
const cmd = fs.readFileSync(path.join(DIR, 'instaleaza-founderos.cmd'), 'utf8');
const ghid = fs.readFileSync(path.join(__dirname, '..', 'docs', 'niveluri', 'nivelul-1.md'), 'utf8');

// Vocea asistentului la instalare (§19, 72): dată cu `--voce`, ajunge în fișă; nedată, rămâne cea a programului, pe
// care îndrumarea de onboarding o recunoaște și întreabă o dată.
test('vocea asistentului: cea cerută ajunge în fișă, curățată; fără ea, rămâne cea a programului', () => {
  const os = require('node:os');
  const { locNou, VOCE_IMPLICITA } = require('../loc-nou');
  const baza = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-voce-'));
  const fisa = (loc) => fs.readFileSync(path.join(loc, 'roluri', 'personal-asistent', 'fisa.md'), 'utf8');
  try {
    const a = locNou({ cale: path.join(baza, 'a', 'personal'), nume: 'Ilinca Marin', fel: 'personal', om: 'ilinca', numeOm: 'Ilinca Marin', asistent: 'Ada', voce: 'ca un "ofițer" de punte,\ncu umor \\ scurt' });
    assert.match(fisa(a), /^voce: "ca un ofițer de punte, cu umor scurt"$/m);
    const b = locNou({ cale: path.join(baza, 'b', 'personal'), nume: 'Ilinca Marin', fel: 'personal', om: 'ilinca', numeOm: 'Ilinca Marin', asistent: 'Ada' });
    assert.ok(fisa(b).includes(`voce: "${VOCE_IMPLICITA}"`));
    assert.doesNotMatch(fisa(b), /\{\{/);
    const indrumare = fs.readFileSync(path.join(__dirname, '..', 'sabloane', 'om', 'loc', 'roluri', 'personal-asistent', 'indrumari', 'onboarding.md'), 'utf8');
    assert.ok(indrumare.includes(VOCE_IMPLICITA), 'îndrumarea recunoaște vocea programului după același text');
    assert.match(text, /--voce \$voce/);
  } finally { fs.rmSync(baza, { recursive: true, force: true }); }
});

test('instalatorul: scriptul e UTF-8 cu BOM, ca Windows PowerShell 5.1 să citească diacriticele', () => {
  assert.deepStrictEqual([...ps1.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.match(text, /aplicația Claude/);
});

test('instalatorul: fără operatorii care lipsesc din Windows PowerShell 5.1', () => {
  const cod = text.split(/\r?\n/).filter((r) => !r.trim().startsWith('#')).join('\n');
  assert.doesNotMatch(cod, /&&|\|\||\?\?|\?\./);
});

test('instalatorul: lansatorul pornește scriptul de alături, ocolind oprirea scripturilor doar pentru el', () => {
  assert.match(cmd, /-ExecutionPolicy Bypass -File "%~dp0instaleaza-founderos\.ps1"/);
  assert.doesNotMatch(cmd, /[^\x00-\x7f]/, 'lansatorul rămâne ASCII: cmd.exe nu citește UTF-8');
});

test('instalatorul: aceeași adresă a programului și aceeași comandă de instalare ca în ghid', () => {
  const adresa = 'https://github.com/liviu1972-ctrl/founderos-v2.git';
  assert.ok(text.includes(adresa) && ghid.includes(adresa));
  assert.match(text, /instaleaza\.js'\) --nume \$nume\.Trim\(\) --email \$email\.Trim\(\) --asistent \$asistent\.Trim\(\)/);
  for (const id of ['Git.Git', 'OpenJS.NodeJS.LTS', 'Anthropic.Claude']) assert.ok(text.includes(id), id);
  assert.ok(ghid.includes('instaleaza-founderos.cmd'), 'ghidul spune de programul de instalare');
});
