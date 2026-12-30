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
test('vocea asistentului personal: cea cerută ajunge în fișă, curățată; fără ea, rămâne cea a programului', () => {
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
// Programul de instalare al Gmail-ului secundar (al doilea cont Gmail; cerut de Liviu pe 7 dec., pe modelul lui Slack).
const ps1Gmail = fs.readFileSync(path.join(DIR, 'instaleaza-gmail-secundar.ps1'));
const textGmail = ps1Gmail.toString('utf8');
const cmdGmail = fs.readFileSync(path.join(DIR, 'instaleaza-gmail-secundar.cmd'), 'utf8');
// Programul de instalare al coach-ului (14 dec., arhitectura coach-ului, punctul 16.9: îl instalează adminul, ca la Slack).
const ps1Coach = fs.readFileSync(path.join(DIR, 'instaleaza-coach.ps1'));
const textCoach = ps1Coach.toString('utf8');
const cmdCoach = fs.readFileSync(path.join(DIR, 'instaleaza-coach.cmd'), 'utf8');
const SCRIPTURI = [['instaleaza-founderos', ps1, text, cmd], ['instaleaza-slack', ps1Slack, textSlack, cmdSlack], ['instaleaza-organizatie', ps1Org, textOrg, cmdOrg], ['instaleaza-gmail-secundar', ps1Gmail, textGmail, cmdGmail], ['instaleaza-coach', ps1Coach, textCoach, cmdCoach]];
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

test('instalatorul nivelului 2: comenzile din ghid, pachetul asistentului de sistem, fără 2>$null pe comenzi', () => {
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

// S139 (7 dec.; §19, 99): nivelul 1 întreabă de al doilea cont, după adresa Google, și, la „da”, pornește la sfârșit
// programul Gmail-ului secundar, cu adresa dată; pașii stau doar în acela (nu se dublează)
test('S139: nivelul 1 întreabă de al doilea cont Gmail și, la „da”, pornește programul Gmail-ului secundar după locul personal', () => {
  const intrebare = text.indexOf("Read-Host 'Ai și un al doilea cont Gmail pe care să-l citească asistentul personal? (d/n)'");
  assert.ok(intrebare > text.indexOf("Read-Host 'Adresa lui Google"), 'după adresa Google');
  assert.match(text, /\[string\]\$GmailSecundar = ''/);
  assert.match(text, /& powershell\.exe -NoProfile -ExecutionPolicy Bypass -File \$programGmail -Radacina \$RADACINA -Adresa \$adresaSecundara/);
  assert.ok(text.includes("Join-Path $PROGRAM 'instalare\\instaleaza-gmail-secundar.ps1'"), 'din program, adus la pasul 5');
  const porneste = text.indexOf('Porneste-Gmail-Secundar $secundara.Trim()');
  assert.ok(porneste > text.lastIndexOf("& node (Join-Path $PROGRAM 'instaleaza.js') --nume"), 'după locul personal');
  assert.ok(porneste > text.indexOf("Titlu 'Ce a rămas de făcut cu mâna'"), 'la sfârșit');
  // pașii nu mai stau și în nivelul 1
  for (const t of ['-AsSecureString', 'console.cloud.google.com', 'autorizare.js', 'GMAIL_SECUNDAR_CLIENT']) assert.ok(!fara(text).includes(t), t);
  // pomenit la sfârșit, lângă Slack, și la -DoarVerifica
  const slack = text.lastIndexOf('instaleaza-slack.cmd');
  const gmail = text.lastIndexOf('instaleaza-gmail-secundar.cmd');
  assert.ok(gmail > slack && slack > 0, 'rândul Gmail-ului secundar, după cel despre Slack');
  assert.match(text, /Spune 'Gmail-ul secundar \(opțional\), al doilea cont Gmail, se pune oricând cu instaleaza-gmail-secundar\.cmd, din același folder\.'/);
});

test('S139: programul Gmail-ului secundar face pașii din instalare.md, câte unul, cu cheile neafișate și .env neatins în rest', () => {
  const t = textGmail;
  assert.match(t, /\[switch\]\$FaraFerestre/);
  assert.match(t, /\[string\]\$Adresa = ''/);
  // pașii, numerotați, în ordine, cu „Apeși Enter când ai făcut” între ei
  let i = -1;
  for (let n = 1; n <= 8; n++) { const j = t.indexOf(`'${n} din 8: `); assert.ok(j > i, `pasul ${n}`); i = j; }
  assert.match(t, /Read-Host 'Apeși Enter când ai făcut \(sau scrii „stop”\)'/);
  assert.ok((fara(t).match(/^\s*Dupa-Pas\s*$/gm) || []).length >= 4, 'între pașii din browser');
  // pagina Google deschisă cu adresa, nu cu -FaraFerestre
  assert.ok(t.includes("$PAGINA_GOOGLE = 'https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=desktop&isAgent=true'"));
  assert.match(t, /if \(\$FaraFerestre\) \{[^}]*\} else \{ Start-Process \$PAGINA_GOOGLE \}/);
  assert.match(t, /Ctrl\+Shift\+N/);
  assert.match(t, /Google Cloud access blocked/);
  assert.match(t, /La „Name” scrii founderOS, bifezi „I agree to the Google API Services: User Data Policy\.” și apeși „Continue”/);
  assert.match(t, /Nu o închide/);
  assert.ok(t.includes("$PAGINA_CLIENTI = 'https://console.cloud.google.com/auth/clients'") && t.includes('„Add secret”'));
  // Client ID verificat, secretul doar ascuns
  assert.match(t, /\$cid -notmatch '\^\\S\+\\\.apps\\\.googleusercontent\\\.com\$'/);
  assert.match(t, /Read-Host 'Client Secret \(nu apare pe ecran\)' -AsSecureString/);
  assert.match(t, /ZeroFreeBSTR/);
  assert.strictEqual((fara(t).match(/Read-Host/g) || []).length - (fara(t).match(/-AsSecureString/g) || []).length, 3, 'în afară de secret, doar adresa, Client ID și Enter, citite pe față');
  assert.doesNotMatch(fara(t), /Write-Host \$secret|Spune .*\$secret|Get-Content/, 'secretul și .env nu ajung pe ecran');
  // .env: UTF-8 fără BOM, doar cele două rânduri schimbate
  assert.match(t, /\[IO\.File\]::WriteAllText\(\$ENV_FISIER, \$text, \(New-Object System\.Text\.UTF8Encoding\(\$false\)\)\)/);
  assert.match(t, /if \(-not \$pus\) \{ \$noi \+= \$r \}/);
  // comenzile programului și ale conectorului
  assert.match(t, /@\(\$CONECTOR, 'instaleaza', 'gmail-secundar', '--loc', \$PERSONAL\)/);
  assert.match(t, /@\(\$AUTORIZARE, 'conecteaza', '--cont', \$adresaContului\)/);
  assert.match(t, /@\(\$AUTORIZARE, 'stare', '--json'\)/);
  // a doua oară sare peste ce e făcut
  for (const c of ['if ($areCheile)', 'if ($laZi)', 'e deja legat; nu-l leg din nou']) assert.ok(t.includes(c), c);
  // ce urmează în aplicație
  assert.match(t, /hai să verificăm Gmail-ul secundar/);
  assert.match(t, /„Always allow this tool” la citire/);
  // aceleași chei ca pachetul
  const pachet = fs.readFileSync(path.join(__dirname, '..', 'sabloane', 'conectori', 'gmail-secundar', 'pachet.yaml'), 'utf8');
  for (const k of ['GMAIL_SECUNDAR_CLIENT_ID', 'GMAIL_SECUNDAR_CLIENT_SECRET']) { assert.ok(pachet.includes(k), k); assert.ok(t.includes(`'${k}'`), k); }
  // PowerShell nu ține seama de litere mari în numele variabilelor (proba din 5 dec.)
  const date = [...t.matchAll(/^\s*\$([A-Za-z]+)\s*=/gm)].map((m) => m[1]);
  const fixe = new Set([...t.matchAll(/^\$([A-Z_]+) = /gm), ...t.matchAll(/\[(?:string|switch)\]\$(\w+)/g)].map((m) => m[1]));
  for (const v of date) {
    if (fixe.has(v)) continue;
    for (const f of fixe) assert.notEqual(v.toLowerCase(), f.toLowerCase(), `$${v} e aceeași variabilă cu $${f}`);
  }
  // instalare.md al conectorului trimite întâi la program
  const instalare = fs.readFileSync(path.join(__dirname, '..', 'sabloane', 'conectori', 'gmail-secundar', 'instalare.md'), 'utf8');
  assert.match(instalare, /^# Instalarea\n\nCel mai simplu: dublu clic pe `instaleaza-gmail-secundar\.cmd`/);
});

// Pe Windows, funcția care scrie cheile, luată din script și rulată: doar cele două rânduri se schimbă, restul fișierului
// rămâne întocmai (capetele de rând, comentariile, ordinea), UTF-8 fără BOM.
test('S139: programul Gmail-ului secundar scrie cheile în .env fără să atingă alte rânduri', { skip: process.platform !== 'win32' }, () => {
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-gmail-env-'));
  const scrie = (fisier) => {
    const comanda = [
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($env:FO_SCRIPT, [ref]$null, [ref]$null)',
      "$f = $ast.Find({ param($n) ($n -is [System.Management.Automation.Language.FunctionDefinitionAst]) -and ($n.Name -eq 'Scrie-Cheile') }, $true)",
      '. ([scriptblock]::Create($f.Extent.Text))',
      "$ENV_FISIER = $env:FO_ENV; $CHEIE_ID = 'GMAIL_SECUNDAR_CLIENT_ID'; $CHEIE_SECRET = 'GMAIL_SECUNDAR_CLIENT_SECRET'",
      "Scrie-Cheile 'id-1.apps.googleusercontent.com' 'secret-1'",
    ].join('; ');
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', comanda],
      { env: { ...process.env, FO_SCRIPT: path.join(DIR, 'instaleaza-gmail-secundar.ps1'), FO_ENV: fisier }, encoding: 'utf8', windowsHide: true, timeout: 60000 });
    assert.strictEqual(r.status, 0, r.stderr);
    return fs.readFileSync(fisier);
  };
  try {
    const a = path.join(dir, 'a.env');
    fs.writeFileSync(a, 'ALTA=x\r\nGMAIL_SECUNDAR_CLIENT_ID=\r\n# un comentariu\nB="y z"');
    assert.strictEqual(scrie(a).toString('utf8'), 'ALTA=x\r\nGMAIL_SECUNDAR_CLIENT_ID=id-1.apps.googleusercontent.com\r\n# un comentariu\nB="y z"\r\nGMAIL_SECUNDAR_CLIENT_SECRET=secret-1\r\n');
    const b = path.join(dir, 'b.env');
    const octeti = scrie(b);
    assert.notDeepStrictEqual([...octeti.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'fără BOM');
    assert.strictEqual(octeti.toString('utf8'), 'GMAIL_SECUNDAR_CLIENT_ID=id-1.apps.googleusercontent.com\r\nGMAIL_SECUNDAR_CLIENT_SECRET=secret-1\r\n');
    const c = path.join(dir, 'c.env');
    fs.writeFileSync(c, 'GMAIL_SECUNDAR_CLIENT_SECRET=vechi\nSLACK_ADA_BOT=xoxb-1\nGMAIL_SECUNDAR_CLIENT_ID=vechi\n');
    assert.strictEqual(scrie(c).toString('utf8'), 'GMAIL_SECUNDAR_CLIENT_SECRET=secret-1\nSLACK_ADA_BOT=xoxb-1\nGMAIL_SECUNDAR_CLIENT_ID=id-1.apps.googleusercontent.com\n');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Pe Windows, -DoarVerifica rulat de-adevăratelea pe o rădăcină de probă: pornește, spune ce ar face și nu scrie nimic.
test('S139: programul Gmail-ului secundar cu -DoarVerifica pornește și nu scrie nimic', { skip: process.platform !== 'win32' }, () => {
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-gmail-secundar-'));
  try {
    const program = path.join(radacina, 'program');
    const personal = path.join(radacina, 'personal');
    fs.mkdirSync(path.join(program, 'sabloane', 'conectori', 'gmail-secundar'), { recursive: true });
    fs.mkdirSync(personal, { recursive: true });
    fs.writeFileSync(path.join(program, 'conector.js'), "'use strict';\nprocess.exit(3);\n");
    fs.copyFileSync(path.join(__dirname, '..', 'sabloane', 'conectori', 'gmail-secundar', 'pachet.yaml'), path.join(program, 'sabloane', 'conectori', 'gmail-secundar', 'pachet.yaml'));
    fs.writeFileSync(path.join(personal, 'loc.yaml'), 'fel: personal\n');
    fs.writeFileSync(path.join(personal, '.env'), 'ALTA=x\r\nGMAIL_SECUNDAR_CLIENT_ID=\r\n');
    const instantaneu = () => {
      const r = {};
      const umbla = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) umbla(p); else r[path.relative(radacina, p)] = fs.readFileSync(p).toString('base64'); } };
      umbla(radacina);
      return r;
    };
    const inainte = instantaneu();
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(DIR, 'instaleaza-gmail-secundar.ps1'), '-DoarVerifica', '-FaraFerestre', '-Radacina', radacina, '-Adresa', 'ilinca.personal@gmail.test'],
      { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    assert.strictEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.match(r.stdout, /ilinca\.personal@gmail\.test/);
    assert.match(r.stdout, /conectorul gmail-secundar/);
    assert.match(r.stdout, /autorizare\.js conecteaza/);
    assert.deepStrictEqual(instantaneu(), inainte, 'nimic scris în rădăcina de probă');
  } finally { fs.rmSync(radacina, { recursive: true, force: true }); }
});

// WhatsApp în instalarea principală (7 dec., hotărârea lui Liviu: „să nu mai am separat. Să mă întrebe dacă vreau și
// WhatsApp instalat și dacă dăm da să îl instaleze”).
test('S148: nivelul 1 întreabă de WhatsApp și, la „da”, la sfârșit, instalează conectorul și deschide asocierea; fără program separat', () => {
  assert.ok(!fs.existsSync(path.join(DIR, 'instaleaza-whatsapp.ps1')) && !fs.existsSync(path.join(DIR, 'instaleaza-whatsapp.cmd')), 'fără program separat');
  assert.match(text, /\[string\]\$WhatsApp = ''/);
  assert.match(text, /Read-Host 'Vrei și WhatsApp-ul pe acest calculator, ca asistentul personal să-ți citească conversațiile\? \(d\/n\)'/);
  // întrebat după al doilea cont Gmail, cu celelalte date; și când locul personal există deja
  const intrebari = [...text.matchAll(/\$vreaWhatsapp = Vrea-WhatsApp/g)].map((m) => m.index);
  assert.strictEqual(intrebari.length, 2);
  assert.ok(intrebari.some((i) => i > text.indexOf("Read-Host 'Ai și un al doilea cont Gmail")), 'după întrebarea despre Gmail');
  assert.ok(intrebari.some((i) => i > text.indexOf("Spune 'Locul personal există deja") && i < text.indexOf('} elseif ($DoarVerifica) {', text.indexOf("Spune 'Locul personal există deja"))), 'și cu locul existent');
  // pașii: conectorul, cu înregistrarea sărită doar la probe, apoi asocierea, în aceeași fereastră
  assert.match(text, /\$argumente = @\(\(Join-Path \$PROGRAM 'conector\.js'\), 'instaleaza', 'whatsapp', '--loc', \$PERSONAL\)/);
  assert.match(text, /if \(\$FaraInregistrare\) \{ \$argumente \+= '--fara-inregistrare' \}/);
  assert.match(text, /& node \$WA_JS asociaza/);
  assert.match(text, /'stare', '--json', '--loc', \$PERSONAL/);
  // la sfârșit: după locul personal și după Gmail-ul secundar
  const pune = text.indexOf('    Pune-WhatsApp');
  assert.ok(pune > text.indexOf('Porneste-Gmail-Secundar $secundara.Trim()'), 'după Gmail-ul secundar');
  assert.ok(pune > text.indexOf("Titlu 'Ce a rămas de făcut cu mâna'"), 'la sfârșit');
  // un eșec nu oprește restul instalării: Pune-WhatsApp nu iese din program
  const corp = text.slice(text.indexOf('function Pune-WhatsApp'), text.indexOf('# 6. Locul personal'));
  assert.doesNotMatch(fara(corp), /Opreste |exit /);
});

test('S148: nivelul 1 cu -DoarVerifica spune ce ar face cu WhatsApp-ul și nu scrie nimic; cu WhatsApp-ul pus, nu mai întreabă', { skip: process.platform !== 'win32' }, () => {
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-whatsapp-'));
  try {
    const program = path.join(radacina, 'program');
    const personal = path.join(radacina, 'personal');
    const waProgram = path.join(program, 'sabloane', 'conectori', 'whatsapp');
    fs.mkdirSync(waProgram, { recursive: true });
    fs.mkdirSync(personal, { recursive: true });
    fs.copyFileSync(path.join(__dirname, '..', 'sabloane', 'conectori', 'whatsapp', 'pachet.yaml'), path.join(waProgram, 'pachet.yaml'));
    fs.writeFileSync(path.join(personal, 'loc.yaml'), 'fel: personal\n');
    const ruleaza = () => {
      const umbla = (d, r = {}) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) umbla(p, r); else r[path.relative(radacina, p)] = fs.readFileSync(p).toString('base64'); } return r; };
      const inainte = umbla(radacina);
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(DIR, 'instaleaza-founderos.ps1'), '-DoarVerifica', '-Radacina', radacina], { encoding: 'utf8', windowsHide: true, timeout: 120000 });
      assert.strictEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
      assert.deepStrictEqual(umbla(radacina), inainte, 'nimic scris în rădăcina de probă');
      return r.stdout;
    };
    // neinstalat: ar întreba, ar instala și ar deschide asocierea
    fs.writeFileSync(path.join(program, 'conector.js'), "'use strict';\nprocess.exit(3);\n");
    let t = ruleaza();
    assert.match(t, /conector\.js instaleaza whatsapp/);
    assert.match(t, /whatsapp\.js asociaza/);
    // instalat la zi și asociat (spus de `conector.js stare --json`): nu mai întreabă
    const waLa = path.join(personal, 'conectori', 'whatsapp');
    fs.mkdirSync(waLa, { recursive: true });
    fs.copyFileSync(path.join(waProgram, 'pachet.yaml'), path.join(waLa, 'pachet.yaml'));
    fs.writeFileSync(path.join(program, 'conector.js'), "'use strict';\nconsole.log(JSON.stringify({ conectori: [{ id: 'whatsapp', asociere: { asociat: true, asociat_la: '2026-12-07T20:00:00.000Z' } }], lipsa: [] }));\n");
    t = ruleaza();
    // (diacriticele ies stricate în ieșirea capturată a lui Windows PowerShell 5.1: se potrivește doar restul)
    assert.match(t, /WhatsApp-ul e deja pus: conectorul \d+\.\d+\.\d+, asociat\. Nu /);
    assert.doesNotMatch(t, /whatsapp\.js asociaza/);
    // S284: al doilea calculator, conectorul venit prin Git, fără bibliotecă: nu-l socotește instalat
    fs.writeFileSync(path.join(program, 'conector.js'), "'use strict';\nconsole.log(JSON.stringify({ conectori: [{ id: 'whatsapp', asociere: { asociat: false, asociat_la: null }, biblioteca: false }], lipsa: [] }));\n");
    t = ruleaza();
    assert.match(t, /instalez biblioteca conectorului pe acest calculator \(conector\.js instaleaza whatsapp\)/);
    assert.match(t, /whatsapp\.js asociaza/);
  } finally { fs.rmSync(radacina, { recursive: true, force: true }); }
});

test('instalatorul: aceeași adresă a programului și aceeași comandă de instalare ca în ghid', () => {
  const adresa = 'https://github.com/liviu1972-ctrl/founderos-v2.git';
  assert.ok(text.includes(adresa) && ghid.includes(adresa));
  assert.match(text, /instaleaza\.js'\) --nume \$nume\.Trim\(\) --email \$email\.Trim\(\) --asistent \$asistent\.Trim\(\)/);
  for (const id of ['Git.Git', 'OpenJS.NodeJS.LTS', 'Anthropic.Claude']) assert.ok(text.includes(id), id);
  assert.ok(ghid.includes('instaleaza-founderos.cmd'), 'ghidul spune de programul de instalare');
});

test('instalatorul coach-ului: locul pachetelor de pe GitHub, rolul pornit din pachet, asistentul generat, -Personaj', () => {
  assert.ok(textCoach.includes("[string]$DepozitPachete = 'https://github.com/liviu1972-ctrl/founderos-pachete.git'"));
  assert.match(textCoach, /git clone \$DepozitPachete \$PACHETE/);
  assert.match(textCoach, /git -C \$PACHETE pull --tags/);
  assert.match(textCoach, /\$argumente = @\(\$ROL_DIN_PACHET, \$PACHET, \$PERSONAL, '--pornit'\)/);
  assert.match(textCoach, /\$argumente \+= @\('--personaj', \$Personaj\.Trim\(\)\)/);
  assert.match(textCoach, /@\(\$GENEREAZA, \$PERSONAL\)/);
  // numele coach-ului vine din fișa instalată, nu e scris de mână
  assert.match(textCoach, /\$nume = Din-Fisa 'personaj'/);
  assert.doesNotMatch(fara(textCoach), /Deanna|Seneca/);
});

// Pe Windows, programul coach-ului rulat de-adevăratelea pe o rădăcină de probă, cu un loc al pachetelor local (un repo
// Git cu un pachet inventat) și agenții de utilizator într-un folder temporar: nimic din instalarea reală și nimic de pe
// GitHub. Pachetul lipsă și nepublicat se spun limpede; publicat, coach-ul se pune pornit, cu agentul; a doua rulare nu
// schimbă nimic; -DoarVerifica nu scrie nimic.
test('instalatorul coach-ului, pe o rădăcină de probă: lipsă, nepublicat, instalat, a doua oară neatins, -DoarVerifica', { skip: process.platform !== 'win32' }, () => {
  const os = require('node:os');
  const { spawnSync, execFileSync } = require('node:child_process');
  const PROGRAM = path.join(__dirname, '..');
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-coach-'));
  const acasa = path.join(radacina, 'claude-acasa');
  const program = path.join(radacina, 'program');
  const personal = path.join(radacina, 'personal');
  const pachete = path.join(radacina, 'organizatii', 'pachete');
  const vechi = process.env.FOUNDEROS_CLAUDE_HOME;
  const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-C', cwd, ...a], { stdio: 'pipe', windowsHide: true });
  const scrie = (baza, fisiere) => { for (const [rel, t] of Object.entries(fisiere)) { fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true }); fs.writeFileSync(path.join(baza, rel), t); } };
  const umbla = (d, r = {}) => { if (!fs.existsSync(d)) return r; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.name === '.git' || p === program) continue; if (e.isDirectory()) umbla(p, r); else r[path.relative(radacina, p)] = fs.readFileSync(p).toString('base64'); } return r; };
  const env = { ...process.env, FOUNDEROS_CLAUDE_HOME: acasa, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' };
  const ruleaza = (...a) => spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(DIR, 'instaleaza-coach.ps1'), '-Radacina', radacina, '-DepozitPachete', path.join(radacina, 'nu-exista'), ...a],
    { encoding: 'utf8', windowsHide: true, timeout: 120000, env });
  try {
    process.env.FOUNDEROS_CLAUDE_HOME = acasa;
    // programul: o legătură spre acest repo (scoasă la sfârșit înaintea ștergerii, ca să nu se șteargă repo-ul)
    fs.symlinkSync(PROGRAM, program, 'junction');
    require('../loc-nou').locNou({ cale: personal, nume: 'Ilinca Marin', fel: 'personal', om: 'ilinca', numeOm: 'Ilinca Marin', asistent: 'Ada' });

    // -DoarVerifica, fără locul pachetelor: spune ce ar face și nu scrie nimic
    let inainte = umbla(radacina);
    let r = ruleaza('-DoarVerifica');
    assert.strictEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.match(r.stdout, /aduc locul pachetelor de la/);
    assert.deepStrictEqual(umbla(radacina), inainte, 'nimic scris în rădăcina de probă');

    // locul pachetelor, fără pachetul coach-ului: se oprește și spune ce lipsește
    scrie(pachete, { 'loc.yaml': 'id: pachete\nnume: "Pachetele"\nfel: organizatie\nadmin_agenti: ilinca\n' });
    git(pachete, 'init', '-q', '-b', 'main'); git(pachete, 'add', '-A'); git(pachete, 'commit', '-q', '-m', 'început');
    r = ruleaza();
    assert.strictEqual(r.status, 1, r.stdout);
    assert.match(r.stdout, /pachete\\personal-coach\\pachet\.yaml/);

    // pachetul, făcut dar nepublicat (fără tag): se oprește și spune cum se publică
    scrie(path.join(pachete, 'pachete', 'personal-coach'), {
      'pachet.yaml': 'id: personal-coach\nversiune: 0.1.0\nnume: "Coach personal"\nformulare: [organizatia.md]\n',
      'rol/fisa.md': '---\nid: personal-coach\npersonaj: "Mentor"\nvoce: "calmă, cu întrebări scurte"\nfunctie: "Coach personal"\nse_ocupa_de: "ariile vieții și obiectivele omului"\nface_singur: [citeste]\nintreaba_omul: [scrie-in-profil]\nnu_face: [trimite-in-afara]\n---\n\n# Coach personal\n',
      'rol/organizatia.md': '# Onboardingul coach-ului\n',
      'rol/indrumari/onboarding.md': '# Onboardingul\n',
      'procese/personal-coach-verificarea-obiectivelor/proces.md': '---\nid: personal-coach-verificarea-obiectivelor\ntitlu: "Verificarea obiectivelor"\nstare: activ\nrezultat: "x"\ndeclansator: { fel: om }\nactivitati: [verifica]\n---\n',
      'procese/personal-coach-verificarea-obiectivelor/activitati/verifica.md': '---\nid: verifica\ntitlu: "Verifică"\nrol: personal-coach\nfel_de_lucru: asistat\n---\n\n## Pași\n\n1. Citește ariile.\n',
    });
    git(pachete, 'add', '-A'); git(pachete, 'commit', '-q', '-m', 'coach-ul');
    r = ruleaza();
    assert.strictEqual(r.status, 1, r.stdout);
    assert.match(r.stdout, /pachet\.js publica personal-coach/);
    assert.ok(!fs.existsSync(path.join(personal, 'roluri', 'personal-coach')), 'nimic pus în locul personal');

    // publicat: coach-ul pornit, cu personajul dat, agentul de utilizator scris, și ce urmează pentru om
    git(pachete, 'tag', 'personal-coach-0.1.0');
    r = ruleaza('-Personaj', 'Deanna');
    assert.strictEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
    const fisa = fs.readFileSync(path.join(personal, 'roluri', 'personal-coach', 'fisa.md'), 'utf8');
    assert.match(fisa, /^personaj: "Deanna"$/m);
    assert.match(fisa, /^pachet: "personal-coach@0\.1\.0"$/m);
    assert.doesNotMatch(fisa, /^stare: pregatit$/m, 'pornit');
    assert.ok(fs.existsSync(path.join(acasa, 'agents', 'personal-coach.md')), 'asistentul coach-ului');
    assert.ok(fs.existsSync(path.join(acasa, 'agents', 'personal-asistent.md')), 'și asistentul personal rămâne');
    // (diacriticele ies stricate în ieșirea capturată a lui Windows PowerShell 5.1: se potrivește doar restul)
    assert.match(r.stdout, /Deanna, hai s/);
    // fără acord de gen (proba 169: „Deanna e pus”)
    assert.match(r.stdout, /Deanna e /);
    assert.doesNotMatch(r.stdout, /e pus /);

    // a doua oară: nu atinge nimic
    inainte = umbla(radacina);
    r = ruleaza('-Personaj', 'Altcineva');
    assert.strictEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.match(r.stdout, /versiunea 0\.1\.0\); nu-l ating/);
    assert.deepStrictEqual(umbla(radacina), inainte, 'a doua rulare nu schimbă nimic');
    assert.match(r.stdout, /Deanna, hai s/);

    // o versiune nouă: adusă la zi, iar omul continuă de unde a rămas, nu „hai să începem” (proba 169)
    fs.writeFileSync(path.join(pachete, 'pachete', 'personal-coach', 'pachet.yaml'), 'id: personal-coach\nversiune: 0.1.1\nnume: "Coach personal"\nformulare: [organizatia.md]\n');
    git(pachete, 'add', '-A'); git(pachete, 'commit', '-q', '-m', '0.1.1'); git(pachete, 'tag', 'personal-coach-0.1.1');
    r = ruleaza();
    assert.strictEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.match(r.stdout, /Deanna, e adus la zi, la versiunea 0\.1\.1/);
    assert.match(r.stdout, /Deanna .{0,40}continu/);
    assert.doesNotMatch(r.stdout, /hai s/);
  } finally {
    if (vechi === undefined) delete process.env.FOUNDEROS_CLAUDE_HOME; else process.env.FOUNDEROS_CLAUDE_HOME = vechi;
    if (fs.existsSync(program)) fs.unlinkSync(program);
    assert.ok(fs.existsSync(path.join(PROGRAM, 'package.json')), 'repo-ul programului e neatins');
    fs.rmSync(radacina, { recursive: true, force: true });
  }
});
