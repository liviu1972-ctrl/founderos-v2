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

// Programul de instalare pentru Slack (pachetul opțional, în spațiul personal), alături de cel al nivelului 1.
const ps1Slack = fs.readFileSync(path.join(DIR, 'instaleaza-slack.ps1'));
const textSlack = ps1Slack.toString('utf8');
const cmdSlack = fs.readFileSync(path.join(DIR, 'instaleaza-slack.cmd'), 'utf8');
// Programul de instalare al nivelului 2 (organizația), cerut de Liviu pe 5 dec., după modelul celui de la nivelul 1.
const ps1Org = fs.readFileSync(path.join(DIR, 'instaleaza-organizatie.ps1'));
const textOrg = ps1Org.toString('utf8');
const cmdOrg = fs.readFileSync(path.join(DIR, 'instaleaza-organizatie.cmd'), 'utf8');
const SCRIPTURI = [['instaleaza-founderos', ps1, text, cmd], ['instaleaza-slack', ps1Slack, textSlack, cmdSlack], ['instaleaza-organizatie', ps1Org, textOrg, cmdOrg]];
const fara = (t) => t.split(/\r?\n/).filter((r) => !r.trim().startsWith('#')).join('\n');

test('instalatorul: scripturile sunt UTF-8 cu BOM, ca Windows PowerShell 5.1 să citească diacriticele', () => {
  for (const [nume, octeti] of SCRIPTURI) assert.deepStrictEqual([...octeti.subarray(0, 3)], [0xef, 0xbb, 0xbf], nume);
  assert.match(text, /aplicația Claude/);
});

test('instalatorul: fără operatorii care lipsesc din Windows PowerShell 5.1', () => {
  for (const [nume, , t] of SCRIPTURI) assert.doesNotMatch(fara(t), /&&|\|\||\?\?|\?\./, nume);
});

// PowerShell ia „ ” “ drept ghilimele drepte: într-un text între "…" ele închid textul și restul rândului se pierde (văzut
// la proba din 21 nov.: „2. În fila ” și atât). Textele cu ghilimele românești stau între '…', cu -f pentru valori.
test('instalatorul: ghilimelele românești nu stau în texte între ghilimele drepte', () => {
  for (const [nume, , t] of SCRIPTURI) {
    for (const rand of fara(t).split('\n')) assert.doesNotMatch(rand, /"[^"']*[„”“][^"']*"/, `${nume}: ${rand.trim()}`);
  }
});

test('instalatorul: lansatoarele pornesc scriptul de alături, ocolind oprirea scripturilor doar pentru el, cu argumentele date', () => {
  for (const [nume, , , c] of SCRIPTURI) {
    assert.match(c, new RegExp(`-ExecutionPolicy Bypass -File "%~dp0${nume}\\.ps1" %\\*`), nume);
    assert.doesNotMatch(c, /[^\x00-\x7f]/, `${nume}: lansatorul rămâne ASCII: cmd.exe nu citește UTF-8`);
  }
});

test('instalatorul: -DoarVerifica și -Radacina, în ambele scripturi', () => {
  for (const [nume, , t] of SCRIPTURI) {
    assert.match(t, /\[switch\]\$DoarVerifica/, nume);
    assert.match(t, /\[string\]\$Radacina = 'C:\\founderos'/, nume);
  }
});

// Comanda Claude Code poate fi instalată fără ca folderul ei să fie în calea Windows (21 nov.): scriptul o caută întâi
// ca fișier și nu descarcă instalatorul a doua oară.
test('instalatorul: caută .local\\bin\\claude.exe înainte de a descărca instalatorul comenzii Claude Code', () => {
  assert.match(text, /\$CLAUDE_DIR = Join-Path \$env:USERPROFILE '\.local\\bin'/);
  assert.match(text, /\$CLAUDE_EXE = Join-Path \$CLAUDE_DIR 'claude\.exe'/);
  const cauta = text.indexOf('if (Test-Path $CLAUDE_EXE)');
  const descarca = text.indexOf("Invoke-RestMethod 'https://claude.ai/install.ps1'");
  assert.ok(cauta > 0 && descarca > cauta, 'căutarea fișierului vine înaintea descărcării');
  assert.match(text, /function Pune-Claude-In-Cale/);
});

test('instalatorul Slack: locul pachetelor de pe GitHub, comenzile pachetului, cheile neafișate', () => {
  assert.ok(textSlack.includes("$REPO_PACHETE = 'https://github.com/liviu1972-ctrl/founderos-pachete.git'"));
  assert.match(textSlack, /git clone \$REPO_PACHETE \$PACHETE/);
  assert.match(textSlack, /git -C \$PACHETE pull --tags/);
  assert.match(textSlack, /'instaleaza', 'slack', '--loc', \$PERSONAL/);
  for (const c of ["'manifest'", "'leaga'", "'usa', 'porneste', 'slack'"]) assert.ok(textSlack.includes(c), c);
  // pornirea spune singură starea ușii; a doua chemare scria același rând de două ori (proba lui Liviu, 22 nov.)
  assert.ok(!textSlack.includes("'usa', 'stare', 'slack'"), 'starea ușii nu se mai cere după pornire');
  assert.doesNotMatch(fara(textSlack), /Get-Content|Write-Host \$r\b/, '.env nu se afișează');
  assert.ok(text.includes('instaleaza-slack.cmd'), 'programul nivelului 1 spune de Slack la sfârșit');
});

test('instalatorul nivelului 2: comenzile din ghid, pachetul agentului Yobi, fără 2>$null pe comenzi', () => {
  const ghid2 = fs.readFileSync(path.join(__dirname, '..', 'docs', 'niveluri', 'nivelul-2.md'), 'utf8');
  assert.match(textOrg, /& node \$INSTALEAZA organizatie --nume \$nume/);
  assert.match(textOrg, /& node \$INSTALEAZA organizatie copie \$depozit --loc \$id/);
  // colegii de la început, înainte de copie: ajung pe GitHub cu primul push (5 dec.)
  const membru = textOrg.indexOf('& node $INSTALEAZA organizatie membru --nume $coleg --nivel $nivel --loc $id');
  assert.ok(membru > 0 && membru < textOrg.indexOf('& node $INSTALEAZA organizatie copie'), 'colegii se pun înainte de copie');
  assert.match(textOrg, /& node \$INSTALEAZA intra \$depozit/);
  // PowerShell nu ține seama de litere mari în numele variabilelor: una de lucru cu numele unui argument sau al unei
  // căi îl șterge (proba din 5 dec.: $organizatii a șters $ORGANIZATII)
  const date = [...textOrg.matchAll(/^\s*\$([A-Za-z]+)\s*=/gm)].map((m) => m[1]);
  const fixe = new Set([...textOrg.matchAll(/^\$([A-Z_]+) = /gm), ...textOrg.matchAll(/\[(?:string|switch)\]\$(\w+)/g)].map((m) => m[1]));
  for (const v of date) {
    if (fixe.has(v)) continue;
    for (const f of fixe) assert.notEqual(v.toLowerCase(), f.toLowerCase(), `$${v} e aceeași variabilă cu $${f}`);
  }
  assert.match(textOrg, /& git -C \$PROGRAM pull/);
  // id-ul folderului îl scoate programul, nu o copie a regulii în PowerShell
  assert.match(textOrg, /require\(process\.argv\[1\]\)\.idOrganizatie\(process\.argv\[2\]\)/);
  assert.equal(require('../instaleaza').idOrganizatie('Yobi'), 'yobi');
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'sabloane', 'pachete', 'sistem-organizational', 'pachet.yaml')));
  assert.ok(textOrg.includes("'sabloane\\pachete\\sistem-organizational\\pachet.yaml'"));
  // cu $ErrorActionPreference = 'Stop', Windows PowerShell 5.1 oprește scriptul la stderr redirecționat al unei comenzi
  assert.doesNotMatch(fara(textOrg), /2>\$null|2>&1/);
  assert.ok(ghid2.includes('instaleaza-organizatie.cmd'), 'ghidul nivelului 2 spune de programul de instalare');
});

// S139 (7 dec.; §19, 99): Gmail-ul personal, după adresa Google; cheile în personal\.env, secretul neafișat
test('S139: instalatorul întreabă de Gmail-ul personal, scrie cheile în .env fără să arate secretul, instalează și leagă', () => {
  const intrebare = text.indexOf("Read-Host 'Ai și un Gmail personal pe care să-l vadă asistentul? (d/n)'");
  assert.ok(intrebare > text.indexOf("Read-Host 'Adresa lui Google"), 'după adresa Google');
  assert.ok(text.includes("$GMAIL_PERSONAL_PAGINA = 'https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=desktop&isAgent=true'"));
  assert.match(text, /Read-Host 'Client Secret \(nu apare pe ecran\)' -AsSecureString/);
  assert.match(text, /ZeroFreeBSTR/);
  assert.match(text, /\[IO\.File\]::WriteAllText\(\$envFisier, .*New-Object System\.Text\.UTF8Encoding\(\$false\)/);
  assert.match(text, /& node \(Join-Path \$PROGRAM 'conector\.js'\) instaleaza gmail-personal --loc \$PERSONAL/);
  assert.match(text, /& node \(Join-Path \$PERSONAL 'conectori\\gmail-personal\\server\\autorizare\.js'\) conecteaza --cont \$adresa/);
  // după locul personal: .env stă în el; un secret deja scris nu se mai cere
  assert.ok(text.indexOf('Gmail-Personal $personala.Trim()') > text.lastIndexOf("& node (Join-Path $PROGRAM 'instaleaza.js') --nume"));
  assert.match(text, /if \(-not \$areSecret\)/);
  assert.doesNotMatch(fara(text), /Write-Host \$secret|Spune .*\$secret/, 'secretul nu se scrie pe ecran');
  // aceleași chei ca pachetul
  const pachet = fs.readFileSync(path.join(__dirname, '..', 'sabloane', 'conectori', 'gmail-personal', 'pachet.yaml'), 'utf8');
  for (const k of ['GMAIL_PERSONAL_CLIENT_ID', 'GMAIL_PERSONAL_CLIENT_SECRET']) { assert.ok(pachet.includes(k), k); assert.ok(text.includes(`'${k}'`), k); }
});

test('instalatorul: aceeași adresă a programului și aceeași comandă de instalare ca în ghid', () => {
  const adresa = 'https://github.com/liviu1972-ctrl/founderos-v2.git';
  assert.ok(text.includes(adresa) && ghid.includes(adresa));
  assert.match(text, /instaleaza\.js'\) --nume \$nume\.Trim\(\) --email \$email\.Trim\(\) --asistent \$asistent\.Trim\(\)/);
  for (const id of ['Git.Git', 'OpenJS.NodeJS.LTS', 'Anthropic.Claude']) assert.ok(text.includes(id), id);
  assert.ok(ghid.includes('instaleaza-founderos.cmd'), 'ghidul spune de programul de instalare');
});
