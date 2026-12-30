'use strict';
// Migrarea (§6, §16): căile, legăturile, cheile, manifestul și refacerea repetiției; domeniul v1 devenit proiect, cu
// livrabile și taskuri; alegerea proiectelor; ce se repeta în v1, devenit proces.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const PROGRAM = path.resolve(__dirname, '..');
const { mapeaza, listaProiecte, taskDinV1, livrabilDinV1, procesDinRutina } = require('../nucleu/migrare');
const { frontmatter } = require('../nucleu/yaml');
const model = require('../nucleu/model');
const taskuri = require('../nucleu/taskuri');

function scrie(radacina, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(radacina, rel)), { recursive: true });
    fs.writeFileSync(path.join(radacina, rel), text);
  }
}

// Fișierele unui domeniu v1, în contractele Punții: proiectul, o fișă din `lucrari/` și una din `sarcini/`.
const PROIECT_V1 = `---
contract: proiect-v2
id: airtable
tip: proiect
titlu: "Airtable"
ramura: comun
stare: activ
versiune: 6
echipa: { responsabil: airtable, provizoriu: false, colegi: [], chemati: [], stare: propus, mandat: "Specialist permanent al proiectului." }
oameni: { creator: liviu, participanti: [] }
istoric:
  - { la: "2026-11-02T11:34:06Z", tip: creata, ce: "Proiectul a fost creat în chat.", cine: sistem, client: claude }
amprenta: "6e83b839200d8eae"
---

# Airtable

## Ce e

Bazele.

## Obiectiv

Bazele Yobi merg corect. Vezi și [cunoașterea](../../knowledge/k.md).

## Unde stă

## Reguli

Fără diacritice în Airtable.

## Altceva

Rămâne în proiect.
`;
const FISA_V1 = `---
contract: lucrare-v1
id: salesone-modificari
tip: lucrare
titlu: "SalesOne: modificări"
proiect: airtable
proiecteLegate: [general]
mod: discutam
executie: { stare: "in_asteptare", pasUrmator: "Rezolvăm BT-ul care lipsește de pe comenzi", blocaj: null }
turaDeNoapte: false
versiune: 2
echipa: { responsabil: airtable, provizoriu: false, colegi: [], chemati: [], stare: propus }
oameni: { creator: madalina, participanti: [] }
istoric:
  - { la: "2026-11-02T11:48:46Z", tip: creata, ce: "Creată în chat.", cine: sistem, client: claude }
amprenta: "002af20b7dcef714"
---

# SalesOne: modificări

## Scop

BT-ul să se vadă pe comandă. Începe cu [taskul BT](../sarcini/s-20261102-x67zt8dr.md), adică s-20261102-x67zt8dr.

## Rezultat și verificare

O comandă nouă arată BT-ul;
verificat de Mădălina.

## Context și surse
`;
const TASK_V1 = `---
contract: sarcina-v3
id: s-20261102-x67zt8dr
tip: sarcina
titlu: "SalesOne: BT-ul nu se vede la emiterea comenzii"
proiect: airtable
lucrare: salesone-modificari
versiune: 9
responsabil: "om:liviu"
participanti: []
solicitant: "om:liviu"
continua: null
continuaMotiv: null
inceput: null
ziLucru: "2026-11-04"
termen: "2026-11-09"
durataMin: null
prioritate: normala
fel: "Revizie"
stare: "de_facut"
motiv: null
verificator: null
rezultat: null
explicatie: null
criteriu: null
cerinte: []
cerere: null
blocataDe: null
ordine: null
recurenta: null
etapa: "analiza"
liste:
  - { id: l1, titlu: "" }
pasi:
  - { id: pc8nnka, lista: l1, text: "Reprodus problema pe un exemplu: o oportunitate cu BT", executant: null, gata: true, bifatDe: "om:liviu", bifatLa: "2026-11-02T12:00:00Z", zi: null, promovat: null }
  - { id: pswz4b5, lista: l1, text: "Aflat unde se pierde BT-ul", executant: null, gata: false, bifatDe: null, bifatLa: null, zi: null, promovat: null }
legaturi: []
contributii: []
verificari: []
predare: null
actiuni: []
comentarii: []
cos: null
creataDe: "om:liviu"
creataLa: "2026-11-02T11:27:34Z"
creataPrin: { canal: chat, client: claude, sesiune: "3f51b7cf", rol: null }
creare: null
rutina: null
rulare: null
actualizata: "2026-11-02T12:01:36Z"
modificataDe: "om:liviu"
istoric:
  - { la: "2026-11-02T11:27:34Z", de: "om:liviu", tip: creare, ce: "A creat-o în chat.", client: claude, sesiune: "3f51b7cf" }
amprenta: "0ee1b5911221ea63"
---

## Descriere

La emiterea comenzii nu se vede BT-ul. Regulile, în [proiect](../proiect.md).
`;
const REGISTRU_V1 = `# Ce se repetă în OS (registrul v2 din v1).
version: 2
rutine:
  revizia-cunoasterii:
    titlu: "Revizia săptămânală a cunoașterii"
    responsabil: secretary
    cadenta: saptamanal
    fereastra: zi-lucratoare
    sarcina: "Revizia cunoașterii acestui OS: titlul, sursa și legăturile fiecărui document din lot."
    limite: "Doar acest OS. Nu ștergi și nu muți."
    raporteaza: "Pe fiecare document: titlul și corectura."
    cost: "Model: o sesiune pe săptămână."
    stare: activa   # pornită pe 25 oct.
    marja: 1
    unde: ceas
    idExtern: null
    proiect: general
  proba-ceas:
    titlu: "Proba ceasului (Mădălina)"
    responsabil: secretary
    executa: madalina
    cadenta: zilnic
    fereastra: oricand
    sarcina: "Răspunzi doar cu un rând."
    comanda: "node ../founderOS/tools/slack-post.js --raport proba"
    stare: pauza
    unde: ceas
  cereri-concediu:
    titlu: "Cererile de concediu"
    cand: "din oră în oră, între 8 și 20"
    responsabil: assistant
    sarcina: "Găsește emailurile cu cereri și le notează."
    stare: activa
    unde: claude
    idExtern: janice-cereri-concediu
`;

// C:\Claude projects\{founderOS, YobiOS} în mic, plus C:\founderos în mic.
function asezare() {
  const dir = temp('founderos-migrare-');
  const v1 = path.join(dir, 'claude-projects');
  scrie(path.join(v1, 'founderOS'), {
    'roles/secretary.md': '---\nid: secretary\ntitle: Secretar\nmandate: >\n  Evidențele și\n  termenele.\n---\n\n## Responsabilități\n- Termenele.\n',
    'packs/tools/airtable/roles/airtable.md': '---\nid: airtable\ntitle: Specialist Airtable\nmandate: >\n  Bazele Airtable.\n---\n\n## Responsabilități\n- Bazele.\n',
    'packs/roles/personal/health-energy.md': '---\nid: health-energy\ntitle: Sănătate & Energie\nmandate: >\n  Somnul și mișcarea.\n---\n\n# Sănătate & Energie\n\n- Nu e medic.\n',
    'skins/startrek.yaml': 'id: startrek\nroles:\n  health-energy:\n    name: Beverly Crusher\n    voice: practic\n  secretary:\n    name: Hoshi Sato\n    voice: limpede\n    tone: calm\n  airtable:\n    name: Miles O\'Brien\n',
    'docs/ghid.md': '# Ghid\n',
  });
  const sursa = path.join(v1, 'YobiOS');
  scrie(sursa, {
    'os.yaml': 'name: YobiOS\nskin: startrek\n',
    'org/chart.yaml': 'roles:\n  secretary: { reports_to: owner, status: active }\n  airtable: { reports_to: technology, status: active }\n  assistant: { reports_to: owner, status: active }\n  coach: { reports_to: owner, status: inactive }\n  health-energy: { reports_to: coach, status: active }\n',
    'org/roles/secretary.md': '---\nid: secretary\n---\nCe ține locul.\n',
    'org/rutine.yaml': REGISTRU_V1,
    'domains/README.md': '# Domeniile\n',
    'domains/general/lucrari/a.md': '# A\nVezi [cunoașterea](../../../knowledge/k.md#sus), [decizia](../../../memory/decisions/d.md), [ghidul](../../../../founderOS/docs/ghid.md), [Slack](../../../integrations/slack.md), [nimic](../../../lipsa.md), [cartea](../../carte/README.md), [Airtable](../../airtable) și [web](https://example.com).\n',
    'domains/general/sarcini/s-20261031-aaaaaaaa.md': '---\ncontract: sarcina-v2\nid: s-20261031-aaaaaaaa\ntip: sarcina\ntitlu: "De sunat la furnizor"\nproiect: general\nlucrare: null\nversiune: 1\nstare: incheiata\n---\n',
    'domains/general/proceduri/concedii.md': '# Aprobarea cererilor de concediu\n\nProcedura comună.\n',
    'domains/airtable/proiect.md': PROIECT_V1,
    'domains/airtable/lucrari/salesone-modificari.md': FISA_V1,
    'domains/airtable/lucrari/salesone-modificari/schita.txt': 'schița\n',
    'domains/airtable/sarcini/s-20261102-x67zt8dr.md': TASK_V1,
    'domains/carte/README.md': '# Cartea despre agentizare\n\nManuscrisul și sursele lui.\n',
    'domains/carte/capitolul-1.md': '# Capitolul 1\n',
    'knowledge/k.md': '# K\nÎnapoi la [A](../domains/general/lucrari/a.md) și la [task](../domains/airtable/sarcini/s-20261102-x67zt8dr.md).\n',
    'memory/decisions/d.md': '# D\n',
    'memory/journal/2026-10-05.md': '# Ce s-a făcut pe 5 octombrie\n',
    'memory/working.md': '# Starea din v1\n',
    'memory/lessons/les-2026-10-03-x.md': '# Lecția\n',
    'memory/arhiva/conversatii/2026-10/2026-10-05_abc.ndjson': [
      { tip: 'antet', client: 'claude', sesiune: 'abc', os: 'YobiOS', om: 'liviu', titlu: 'Blaturile', inceput: '2026-10-05T08:00:00.000Z', sfarsit: '2026-10-05T08:05:00.000Z', modele: ['m1'] },
      { t: '2026-10-05T08:00:00.000Z', rol: 'om', text: 'Ce facem cu blaturile?' },
      { t: '2026-10-05T08:01:00.000Z', rol: 'unealta', unealta: 'Bash', text: '{"command":"ls"}' },
      { t: '2026-10-05T08:01:01.000Z', rol: 'rezultat', unealta: 'Bash', text: 'IESIRE-BRUTA' },
      { t: '2026-10-05T08:02:00.000Z', rol: 'model', text: 'Le comandăm luni.' },
    ].map((x) => JSON.stringify(x)).join('\n'),
    'integrations/slack.md': '# Slack\n',
    'docs/raport.md': '# Raport\n',
    '.claude/agent-memory/secretary/MEMORY.md': '# Ce a învățat Hoshi\n',
    '.claude/agent-memory/assistant/MEMORY.md': '# Ce a învățat Janice\n',
    '.claude/agent-memory/health-energy/MEMORY.md': '# Ce a învățat Beverly\n',
    '.claude/agents/secretary.md': 'adaptor v1\n',
    '.mcp.json': '{}\n',
    '.env.example': 'X=\n',
    'knowledge/cheie.md': 'AIRTABLE_TOKEN=patabcdefghijklmn.0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef\n',
  });
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: sursa });
  fs.writeFileSync(path.join(sursa, '.env'), 'SECRET=nu-e-urmarit\n');
  execFileSync('git', ['add', '-A'], { cwd: sursa });
  execFileSync('git', ['commit', '-q', '-m', 'v1'], { cwd: sursa });
  const radacina = path.join(dir, 'founderos');
  return { sursa, radacina, v1 };
}

const migreaza = (sursa, loc, fel, nume, ...x) => execFileSync('node', [path.join(PROGRAM, 'migreaza.js'), sursa, loc, '--fel', fel, '--nume', nume, '--om', 'liviu', '--nume-om', 'Liviu', ...x],
  { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(path.dirname(loc), 'profil') } });
const citeste = (loc, rel) => fs.readFileSync(path.join(loc, rel), 'utf8');
const exista = (loc, rel) => fs.existsSync(path.join(loc, rel));

test('căile din §6', () => {
  // domeniul devine proiect în Sistemul de Creștere; fișierele lui rămân sub proiect
  assert.strictEqual(mapeaza('domains/carte/lucrari/x.md', 'organizatie'), 'crestere/proiecte/carte/livrabile/x.md');
  assert.strictEqual(mapeaza('domains/carte/lucrari/x/schita.png', 'organizatie'), 'crestere/proiecte/carte/livrabile/x/schita.png', 'materialele, într-un folder alături');
  assert.strictEqual(mapeaza('domains/carte/sarcini/s-20261031-aaaaaaaa.md', 'organizatie'), 'taskuri/2026/t-20261031-aaaaaaaa.md', 'toate taskurile într-un loc, pe ani, cu id-ul nou');
  assert.strictEqual(mapeaza('domains/carte/sarcini/s-20261031-aaaaaaaa.varianta-ana-2026-11-01.md', 'organizatie'), 'cunoastere/istoric/v1/domains/carte/sarcini/s-20261031-aaaaaaaa.varianta-ana-2026-11-01.md', 'varianta lăsată de sincronizare nu e un task');
  assert.strictEqual(mapeaza('domains/carte/proiect.md', 'organizatie'), 'crestere/proiecte/carte/proiect.md');
  assert.strictEqual(mapeaza('domains/carte/surse/s.md', 'organizatie'), 'crestere/proiecte/carte/surse/s.md');
  assert.strictEqual(mapeaza('domains/README.md', 'organizatie'), 'cunoastere/istoric/v1/domains/README.md');
  // doar domeniile alese vin
  assert.strictEqual(mapeaza('domains/carte/proiect.md', 'organizatie', null, new Set(['general'])), null);
  assert.strictEqual(mapeaza('domains/general/proiect.md', 'organizatie', null, new Set(['general'])), 'crestere/proiecte/general/proiect.md');
  assert.strictEqual(mapeaza('memory/working.md', 'organizatie'), 'memorie/stare.md');
  assert.strictEqual(mapeaza('memory/journal/z.md', 'organizatie'), 'memorie/sesiuni/z.md');
  assert.strictEqual(mapeaza('memory/decisions/d.md', 'organizatie'), 'memorie/decizii/d.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/assistant/a.md', 'personal'), 'roluri/personal-asistent/caiet/v1/a.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/assistant/a.md', 'organizatie'), 'cunoastere/istoric/v1/agent-memory/assistant/a.md');
  assert.strictEqual(mapeaza('dna/voce.md', 'personal'), 'cunoastere/profil/voce.md');
  // pachetul personal din v1 devine roluri personale; celelalte roluri active ale unui OS personal rămân ale locului
  assert.strictEqual(mapeaza('.claude/agent-memory/health-energy/a.md', 'personal'), 'roluri/personal-sanatate/caiet/v1/a.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/health-energy/a.md', 'organizatie'), 'cunoastere/istoric/v1/agent-memory/health-energy/a.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/technology/a.md', 'personal', new Set(['technology'])), 'roluri/technology/caiet/v1/a.md');
  assert.strictEqual(mapeaza('.claude/agent-memory/technology/a.md', 'personal', new Set()), 'cunoastere/istoric/v1/agent-memory/technology/a.md', 'rolul oprit rămâne istorie');
  assert.strictEqual(mapeaza('rapoarte/r.md', 'organizatie'), 'cunoastere/istoric/rapoarte/r.md');
  for (const x of ['.mcp.json', '.env', '.env.example', '.claude/agents/a.md', 'integrations/registry.yaml', 'data/x.json', 'k.pem']) assert.strictEqual(mapeaza(x, 'organizatie'), null, x);
});

test('repetiția unei organizații: legături rescrise și explicate, chei și secrete lăsate, roluri gata de chemat', () => {
  const { sursa, radacina, v1 } = asezare();
  const loc = path.join(radacina, 'organizatii', 'yobi');
  const iesire = migreaza(sursa, loc, 'organizatie', 'Yobi');
  assert.match(iesire, /legături rupte de migrare: 0/);
  assert.match(citeste(loc, 'loc.yaml'), /^fel: organizatie\b/m);
  const a = citeste(loc, 'crestere/proiecte/general/livrabile/a.md');
  assert.match(a, /\[cunoașterea\]\(\.\.\/\.\.\/\.\.\/\.\.\/cunoastere\/k\.md#sus\)/);
  assert.match(a, /\[decizia\]\(\.\.\/\.\.\/\.\.\/\.\.\/memorie\/decizii\/d\.md\)/);
  assert.ok(a.includes(`[ghidul](<${path.join(v1, 'founderOS', 'docs', 'ghid.md').split(path.sep).join('/')}>)`), 'spre programul v1: calea întreagă');
  assert.match(a, /\[web\]\(https:\/\/example\.com\)/);
  // legăturile dintre domenii duc la proiecte; cea spre un folder de domeniu, la folderul proiectului
  assert.match(a, /\[cartea\]\(\.\.\/\.\.\/carte\/README\.md\)/);
  assert.match(a, /\[Airtable\]\(\.\.\/\.\.\/airtable\)/);
  assert.match(iesire, /spre ce nu se copiază.*: 1/);
  assert.match(iesire, /ruptă și în v1: 1/);
  const k = citeste(loc, 'cunoastere/k.md');
  assert.match(k, /\[A\]\(\.\.\/crestere\/proiecte\/general\/livrabile\/a\.md\)/);
  assert.match(k, /\[task\]\(\.\.\/taskuri\/2026\/t-20261102-x67zt8dr\.md\)/, 'legătura spre un task duce la calea și la id-ul nou');
  assert.ok(exista(loc, 'taskuri/2026/t-20261031-aaaaaaaa.md'), 'identificatorii rămân, cu litera nouă');
  assert.ok(!exista(loc, 'proiecte') && !exista(loc, 'crestere/proiecte/general/sarcini') && !exista(loc, 'crestere/proiecte/general/lucrari'), 'folderele vechi nu apar');
  assert.strictEqual(citeste(loc, 'memorie/stare.md'), '# Starea din v1\n');
  assert.strictEqual(citeste(loc, 'memorie/sesiuni/2026-10-05.md'), '# Ce s-a făcut pe 5 octombrie\n', 'notele sesiunilor');
  assert.ok(!exista(loc, 'memorie/jurnal'));
  // restul fișierelor unui domeniu rămân sub proiect; ce nu ține de niciun domeniu rămâne istorie
  assert.ok(exista(loc, 'crestere/proiecte/general/proceduri/concedii.md') && exista(loc, 'crestere/proiecte/carte/capitolul-1.md'));
  assert.ok(exista(loc, 'cunoastere/istoric/v1/domains/README.md') && exista(loc, 'cunoastere/istoric/v1/org/rutine.yaml'));
  // conversația v1 intră ca text, fără rezultatele uneltelor, și e găsită de căutare, la fel și lecția
  const conv = citeste(loc, 'memorie/conversatii/v1/2026-10/2026-10-05_abc.md');
  assert.match(conv, /^---\nsesiune: abc\nloc: YobiOS\nom: liviu\n[\s\S]*atribuire: v1\nsursa: v1:memory\/arhiva\/conversatii\/2026-10\/2026-10-05_abc\.ndjson\n---\n\n# Blaturile\n/);
  assert.match(conv, /\*\*liviu\*\* \(\d\d:\d\d\):\nCe facem cu blaturile\?\n\n> Bash: \{"command":"ls"\}\n\n\*\*Claude\*\* \(\d\d:\d\d\):\nLe comandăm luni\.\n$/);
  assert.doesNotMatch(conv, /IESIRE-BRUTA/);
  assert.ok(!exista(loc, 'memorie/conversatii/v1/2026-10/2026-10-05_abc.ndjson'), 'brutul rămâne în v1');
  const { cauta } = require('../nucleu/memorie');
  assert.deepStrictEqual(cauta(loc, 'blaturile').rezultate.map((r) => [r.zona, r.fisier, r.data]), [['conversatie', 'memorie/conversatii/v1/2026-10/2026-10-05_abc.md', '2026-10-05']]);
  assert.deepStrictEqual(cauta(loc, 'lecția').rezultate.map((r) => r.zona), ['lectie']);
  assert.match(iesire, /par să conțină o cheie: 1\n\s+knowledge\/cheie\.md/);
  for (const x of ['.env', '.mcp.json', '.env.example', 'cunoastere/cheie.md']) assert.ok(!exista(loc, x), x);
  // rolurile: fișa pentru cel activ al organizației, nimic pentru cele personale
  const fisa = citeste(loc, 'roluri/secretary/fisa.md');
  assert.match(fisa, /^---\nid: secretary\npersonaj: "Hoshi Sato"\nvoce: "limpede; calm"\nfunctie: "Secretar"/);
  const obrien = citeste(loc, 'roluri/airtable/fisa.md');
  assert.match(obrien, /^---\nid: airtable\npersonaj: "Miles O'Brien"\nvoce: ""\nfunctie: "Specialist Airtable"/, 'specialistul din pachetul de unelte: funcția e id-ul, personajul e numele');
  assert.match(obrien, /Bazele Airtable\./);
  const standard = citeste(loc, 'crestere/proiecte/airtable/standard.md');
  assert.match(standard, /Fără diacritice în Airtable\.\n$/, 'standardul vine din „Reguli”');
  assert.doesNotMatch(standard, /Rămâne în proiect/);
  assert.ok(!exista(loc, 'crestere/proiecte/general/standard.md'), 'fără „Reguli”, fără standard');
  assert.match(fisa, /Evidențele și termenele\./);
  assert.match(fisa, /\nse_ocupa_de: "Evidențele și termenele\."\n/, 'mandatul v1, pe un rând');
  assert.match(citeste(loc, 'roluri/harta.md'), /- \*\*Hoshi Sato\*\*, Secretar \(`roluri\/secretary\/`\): Evidențele și termenele\.\n/);
  assert.ok(exista(loc, 'roluri/secretary/fisa-v1.md'));
  assert.ok(exista(loc, 'roluri/secretary/caiet/v1/MEMORY.md'));
  assert.ok(!exista(loc, 'roluri/assistant'));
  assert.ok(exista(loc, '.claude/agents/secretary.md'));
  assert.match(citeste(loc, 'loc.yaml'), /^repetitie: true$/m);
  assert.match(citeste(loc, 'CLAUDE.md'), /„Repetiție: ce lucrezi aici se pierde la refacerea copiei\.”/);
  assert.strictEqual(execFileSync('git', ['remote'], { cwd: loc, encoding: 'utf8' }).trim(), '', 'fără repo pe GitHub');
  // modelul citește ce a adus migrarea; ce semnalează ține doar de ce are de hotărât omul (rolul unui proces venit din v1)
  assert.deepStrictEqual(model.verifica(loc).filter((x) => !/^operational\/procese\//.test(x)), []);

  // refacerea: munca de probă dispare, istoricul Git rămâne
  fs.writeFileSync(path.join(loc, 'crestere/proiecte/general/proba.md'), 'lucru de probă');
  migreaza(sursa, loc, 'organizatie', 'Yobi');
  assert.ok(!exista(loc, 'crestere/proiecte/general/proba.md'));
  assert.ok(exista(loc, 'crestere/proiecte/general/livrabile/a.md'));
  assert.ok(Number(execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: loc, encoding: 'utf8' })) >= 3);
});

test('un domeniu din v1 devine proiect, cu livrabile și taskuri', () => {
  const { sursa, radacina } = asezare();
  const loc = path.join(radacina, 'organizatii', 'yobi');
  const iesire = migreaza(sursa, loc, 'organizatie', 'Yobi');
  assert.match(iesire, /proiecte: 3 \(airtable, carte, general\), cu 2 livrabile și 2 taskuri/);

  // proiectul: titlul și obiectivul din ce are domeniul, activ, al proprietarului, fără strategie
  const p = model.proiect(loc, 'airtable');
  assert.deepStrictEqual([p.titlu, p.stare, p.responsabil, p.strategie, p.inceput], ['Airtable', 'activ', 'om:liviu', null, '2026-11-02']);
  assert.match(p.obiectiv, /^Bazele Yobi merg corect\. Vezi și \[cunoașterea\]\(\.\.\/\.\.\/\.\.\/cunoastere\/k\.md\)\.$/);
  const textP = citeste(loc, 'crestere/proiecte/airtable/proiect.md');
  assert.match(textP, /^---\ntip: proiect\nid: airtable\ntitlu: "Airtable"\nresponsabil: "om:liviu"\nstare: activ\ninceput: "2026-11-02"\nconditii_finalizare: null\ninchis_la: null\ndecizie: null\n---\n\n## Obiectiv\n/);
  assert.doesNotMatch(textP, /strategie|contract:|amprenta|istoric/);
  assert.match(textP, /## Obiectiv\n\nBazele Yobi[^\n]*\n\n## Ce e\n\nBazele\.\n\n## Altceva\n\nRămâne în proiect\.\n\n## Din v1\n\n- Rolul care răspundea de conținut: `airtable`\. Mandatul lui: Specialist permanent al proiectului\.\n- Ramura: comun\.\n$/);
  assert.doesNotMatch(textP, /## Reguli|## Unde stă/, '„Reguli” a plecat în standard.md; secțiunile goale nu se păstrează');
  // un domeniu fără `proiect.md` în v1 primește unul, cu titlul și descrierea din README
  const carte = model.proiect(loc, 'carte');
  assert.deepStrictEqual([carte.titlu, carte.stare, carte.responsabil, carte.obiectiv], ['Cartea despre agentizare', 'activ', 'om:liviu', 'Manuscrisul și sursele lui.']);
  assert.strictEqual(model.proiect(loc, 'general').titlu, 'general');

  // livrabilul: antetul livrabilului, textul rămas corp, materialele alături
  const [l] = model.livrabile(loc, 'airtable');
  assert.deepStrictEqual([l.id, l.titlu, l.responsabil, l.stare, l.criterii, l.termen, l.etapa],
    ['salesone-modificari', 'SalesOne: modificări', 'om:madalina', 'in_lucru', 'O comandă nouă arată BT-ul; verificat de Mădălina.', null, null]);
  const textL = citeste(loc, 'crestere/proiecte/airtable/livrabile/salesone-modificari.md');
  assert.match(textL, /^---\ntip: livrabil\nid: salesone-modificari\ntitlu: "SalesOne: modificări"\netapa: null\nresponsabil: "om:madalina"\ntermen: null\nstare: "in_lucru"\ncriterii_acceptare: "[^"\n]+"\n---\n\n# SalesOne: modificări\n\n## Scop\n/);
  assert.match(textL, /Începe cu \[taskul BT\]\(\.\.\/\.\.\/\.\.\/\.\.\/taskuri\/2026\/t-20261102-x67zt8dr\.md\), adică t-20261102-x67zt8dr\./, 'id-ul taskului, și în legătură, și în text');
  assert.match(textL, /## Din v1\n\n- Starea în v1: in_asteptare\.\n- Pasul următor: Rezolvăm BT-ul care lipsește de pe comenzi\.\n- Rolul care răspundea de conținut: `airtable`\.\n- Proiecte legate: general\.\n$/);
  assert.doesNotMatch(textL, /contract:|executie:|amprenta/);
  assert.strictEqual(citeste(loc, 'crestere/proiecte/airtable/livrabile/salesone-modificari/schita.txt'), 'schița\n');
  // un fișier fără antet din `lucrari/` e tot un livrabil: titlul din text, de făcut, al proprietarului
  const [la] = model.livrabile(loc, 'general');
  assert.deepStrictEqual([la.id, la.titlu, la.stare, la.responsabil], ['a', 'A', 'de_facut', 'om:liviu']);

  // taskul: contractul task-v1, id-ul nou, livrabilul în locul fișei vechi; cheile dispărute, cu valoarea în descriere
  const t = taskuri.citeste(loc, 'taskuri/2026/t-20261102-x67zt8dr.md');
  assert.deepStrictEqual([t.contract, t.tip, t.id, t.proiect, t.livrabil, t.caz, t.activitate], ['task-v1', 'task', 't-20261102-x67zt8dr', 'airtable', 'salesone-modificari', null, null]);
  assert.deepStrictEqual([t.versiune, t.responsabil, t.stare, t.termen, t.ziLucru, t.fel, t.creataLa], [9, 'om:liviu', 'de_facut', '2026-11-09', '2026-11-04', 'Revizie', '2026-11-02T11:27:34Z']);
  assert.deepStrictEqual(t.pasi.map((x) => [x.id, x.gata]), [['pc8nnka', true], ['pswz4b5', false]], 'checklistul vine întreg');
  assert.strictEqual(t.istoric.length, 1);
  assert.strictEqual(t.editataInAfara, false, 'amprenta e a contractului nou');
  assert.strictEqual(t.descriere, 'La emiterea comenzii nu se vede BT-ul. Regulile, în [proiect](../../crestere/proiecte/airtable/proiect.md).\n\nDin v1, chei care nu mai sunt în antetul taskului: etapa: analiza.');
  const textT = citeste(loc, 'taskuri/2026/t-20261102-x67zt8dr.md');
  assert.doesNotMatch(textT, /^(lucrare|etapa|rutina|rulare):/m);
  assert.doesNotMatch(textT, /sarcina-v|s-20261102/);
  // taskul minimal din v1 se completează cu listele goale ale contractului și rămâne în proiectul lui, fără livrabil
  const t2 = taskuri.citeste(loc, 'taskuri/2026/t-20261031-aaaaaaaa.md');
  assert.deepStrictEqual([t2.proiect, t2.livrabil, t2.stare, t2.pasi, t2.prioritate, t2.descriere], ['general', null, 'incheiata', [], 'normala', '']);
  // toate taskurile se citesc, niciunul nu rămâne pe dinafară
  assert.deepStrictEqual(taskuri.toate(loc).map((x) => x.id).sort(), ['t-20261031-aaaaaaaa', 't-20261102-x67zt8dr']);
  assert.deepStrictEqual(taskuri.ilizibile(loc), []);
});

test('taskul și livrabilul din v1: trimiterea spre un livrabil care nu vine se mută în descriere; ce nu e task nu se aduce', () => {
  const text = taskDinV1(TASK_V1.replace('etapa: "analiza"', 'etapa: null').replace('rutina: null\nrulare: null', 'rutina: revizia\nrulare: "revizia-2026-11-02"'),
    { id: 't-20261102-x67zt8dr', proiect: 'airtable', areLivrabil: () => false });
  const { date: d, corp } = frontmatter(text);
  assert.deepStrictEqual([d.contract, d.tip, d.id, d.livrabil, d.proiect], ['task-v1', 'task', 't-20261102-x67zt8dr', null, 'airtable']);
  assert.ok(!('lucrare' in d) && !('etapa' in d) && !('rutina' in d) && !('rulare' in d));
  assert.match(corp, /Din v1, chei care nu mai sunt în antetul taskului: livrabil \(nu a venit cu proiectul\): salesone-modificari; rutina: revizia; rulare: revizia-2026-11-02\.\n$/);
  assert.throws(() => taskDinV1('---\ncontract: instruire-v2\ntip: instruire\n---\n', { id: 't-20261102-x67zt8dr', proiect: 'general' }), /nu are contractul unui task din v1/);
  // stările execuției din v1, pe stările livrabilului; un om numit răspunzător vine înaintea celui care a creat-o
  const stare = (s, extra = '') => frontmatter(livrabilDinV1(`---\ntip: lucrare\ntitlu: "X"\n${extra}executie: { stare: ${s}, pasUrmator: null, blocaj: null }\n---\n`, { id: 'x', titular: 'liviu' })).date;
  assert.deepStrictEqual(['neinceputa', 'in_lucru', 'in_asteptare', 'de_verificat', 'incheiata', 'anulata'].map((s) => stare(s).stare), ['de_facut', 'in_lucru', 'in_lucru', 'de_acceptat', 'acceptat', 'anulat']);
  assert.strictEqual(stare('in_lucru', 'responsabil: { actor: "om:ana", stare: confirmat }\noameni: { creator: liviu }\n').responsabil, 'om:ana');
  assert.strictEqual(stare('in_lucru', 'arhivata: true\n').stare, 'anulat');
  assert.strictEqual(stare('in_lucru').criterii_acceptare, null);
});

test('--proiecte aduce doar domeniile numite; --lista-proiecte le arată, fără să migreze', () => {
  const { sursa, radacina } = asezare();
  // lista: id, titlu, descriere pe un rând, câte livrabile și taskuri (deschise și închise), ultima schimbare
  const azi = execFileSync('git', ['log', '-1', '--format=%cs'], { cwd: sursa, encoding: 'utf8' }).trim();
  assert.deepStrictEqual(listaProiecte(sursa), [
    { id: 'airtable', titlu: 'Airtable', descriere: 'Bazele.', livrabile: { deschise: 1, inchise: 0 }, taskuri: { deschise: 1, inchise: 0 }, ultimaSchimbare: azi },
    { id: 'carte', titlu: 'Cartea despre agentizare', descriere: 'Manuscrisul și sursele lui.', livrabile: { deschise: 0, inchise: 0 }, taskuri: { deschise: 0, inchise: 0 }, ultimaSchimbare: azi },
    { id: 'general', titlu: 'general', descriere: '', livrabile: { deschise: 1, inchise: 0 }, taskuri: { deschise: 0, inchise: 1 }, ultimaSchimbare: azi },
  ]);
  const lista = execFileSync('node', [path.join(PROGRAM, 'migreaza.js'), sursa, '--lista-proiecte'], { encoding: 'utf8', stdio: 'pipe' });
  assert.match(lista, /\nairtable · Airtable\n {2}Bazele\.\n {2}livrabile: 1 deschise, 0 închise · taskuri: 1 deschise, 0 închise · ultima schimbare: \d{4}-\d\d-\d\d\n/);
  assert.match(lista, /\ncarte · Cartea despre agentizare\n {2}Manuscrisul și sursele lui\.\n/);
  assert.match(lista, /\ngeneral · general\n {2}livrabile: 1 deschise, 0 închise · taskuri: 0 deschise, 1 închise/);
  // cu locul dat pe linie, tot nu migrează nimic
  const loc = path.join(radacina, 'organizatii', 'yobi');
  execFileSync('node', [path.join(PROGRAM, 'migreaza.js'), sursa, loc, '--lista-proiecte'], { encoding: 'utf8', stdio: 'pipe' });
  assert.ok(!fs.existsSync(radacina), 'lista nu creează locul');
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: sursa, encoding: 'utf8' }), '', 'și nu atinge v1');

  // doar proiectele alese vin; restul domeniilor rămân în v1, iar legăturile spre ele au motivul lor
  const iesire = migreaza(sursa, loc, 'organizatie', 'Yobi', '--proiecte', 'general,carte');
  assert.deepStrictEqual(model.proiecte(loc).map((p) => p.id), ['carte', 'general']);
  assert.ok(!exista(loc, 'crestere/proiecte/airtable') && !exista(loc, 'taskuri/2026/t-20261102-x67zt8dr.md'));
  assert.deepStrictEqual(taskuri.toate(loc).map((x) => x.id), ['t-20261031-aaaaaaaa']);
  assert.match(iesire, /proiecte: 2 \(carte, general\), cu 1 livrabil și 1 task\n/);
  assert.match(iesire, /domenii din v1 lăsate acolo, nealese: airtable\n/);
  assert.match(iesire, /spre un domeniu din v1 care n-a fost ales ca proiect: 2\n/, 'din a.md și din k.md');
  assert.match(iesire, /legături rupte de migrare: 0/);
  // refacerea cu altă alegere: ce nu mai e ales pleacă, ce e ales acum vine
  migreaza(sursa, loc, 'organizatie', 'Yobi', '--proiecte', 'airtable');
  assert.deepStrictEqual(model.proiecte(loc).map((p) => p.id), ['airtable']);
  assert.deepStrictEqual(taskuri.toate(loc).map((x) => x.id), ['t-20261102-x67zt8dr']);
  // un proiect care nu e domeniu în v1 oprește migrarea, cu lista celor care există
  assert.throws(() => migreaza(sursa, loc, 'organizatie', 'Yobi', '--proiecte', 'airtable,inexistent'), /Proiectele cerute nu sunt domenii în v1: inexistent\. Cele care există: airtable, carte, general\./);
});

test('ce se repeta în v1 devine proces cu o activitate autonomă și nu pornește singur după migrare', () => {
  const { sursa, radacina } = asezare();
  const loc = path.join(radacina, 'organizatii', 'yobi');
  const iesire = migreaza(sursa, loc, 'organizatie', 'Yobi');
  // fără procesele despre founderOS: somnul și cele ale asistentului de sistem, pus în orice organizație nouă (raportul 119)
  const procese = Object.fromEntries(model.procese(loc).filter((p) => p.grup !== 'founderos').map((p) => [p.id, p]));
  assert.deepStrictEqual(Object.keys(procese), ['cereri-concediu', 'proba-ceas', 'revizia-cunoasterii']);
  // ce rula ceasul v1: declanșator pe timp, cu cadența și fereastra lui; activ în v1, aici în probă
  const r = procese['revizia-cunoasterii'];
  assert.deepStrictEqual([r.titlu, r.stare, r.declansator.fel, r.declansator.cadenta, r.declansator.fereastra, r.gazda, r.activitati, r.rezultat],
    ['Revizia săptămânală a cunoașterii', 'proba', 'timp', 'saptamanal', 'zi-lucratoare', 'organizatie', ['revizia-cunoasterii'], 'Pe fiecare document: titlul și corectura.']);
  const [act] = model.activitati(loc, 'revizia-cunoasterii');
  assert.deepStrictEqual([act.id, act.rol, act.felDeLucru, act.unelte, act.citesteDinAfara, act.pasi], ['revizia-cunoasterii', 'secretary', 'autonom', [], false, []]);
  assert.strictEqual(act.procedura, 'Revizia cunoașterii acestui OS: titlul, sursa și legăturile fiecărui document din lot.\n\nLimite: Doar acest OS. Nu ștergi și nu muți.\n\nRaportează: Pe fiecare document: titlul și corectura.');
  assert.match(citeste(loc, 'operational/procese/revizia-cunoasterii/proces.md'), /\n---\n\nAdus din `org\/rutine\.yaml` din v1, intrarea `revizia-cunoasterii`; stare: activa; unde: ceas; marja: 1; proiect: general; cost: Model: o sesiune pe săptămână\.\n\nVine în probă: /);
  // pe pauză rămâne pe pauză; gazda e omul pe al cărui cont rula; comanda v1 se păstrează în procedură, ca text
  const pr = procese['proba-ceas'];
  assert.deepStrictEqual([pr.stare, pr.declansator.cadenta, pr.declansator.fereastra, pr.gazda], ['pauza', 'zilnic', 'oricand', 'madalina']);
  assert.match(model.activitate(loc, 'proba-ceas', 'proba-ceas').procedura, /Răspunzi doar cu un rând\.\n\nÎn v1, ceasul rula el comanda `node \.\.\/founderOS\/tools\/slack-post\.js --raport proba`, fără asistent\./);
  // ce nu rula ceasul v1 nu are un calendar citibil: îl pornește omul, iar vorbele din v1 rămân în text
  const c = procese['cereri-concediu'];
  assert.deepStrictEqual([c.declansator.fel, c.gazda, c.stare], ['om', null, 'proba']);
  assert.match(citeste(loc, 'operational/procese/cereri-concediu/proces.md'), /unde: claude; când: din oră în oră, între 8 și 20; programarea din aplicație: janice-cereri-concediu\.\n\nÎn v1 nu-l rula ceasul/);
  // raportul spune ce are de hotărât omul; modelul semnalează doar rolul care nu e al organizației
  assert.match(iesire, /procese cu o activitate autonomă, din ce se repeta în v1: 3\. Niciunul nu pornește singur/);
  assert.match(iesire, /\n {4}revizia-cunoasterii \(proba\)\n {4}proba-ceas \(pauza\): gazda „madalina” nu e un om al locului\n {4}cereri-concediu \(proba\): rolul „assistant” nu are fișă în loc; fără calendar citibil: îl pornește omul\n/);
  assert.deepStrictEqual(model.verifica(loc).filter((x) => !/consolidare/.test(x)).sort(), [
    'operational/procese/cereri-concediu/activitati/cereri-concediu.md: rolul „assistant” nu are fișă în loc (roluri/assistant/fisa.md)',
    'operational/procese/proba-ceas/proces.md: gazda „madalina” nu e un om al locului (membri.yaml)']);

  // forma scrisă: antetul procesului și al activității, în ordinea formatelor; fără instrucțiuni în v1, procedura rămâne de scris
  const { proces, activitate, automat } = procesDinRutina('x', { titlu: 'X', cadenta: 'lunar', fereastra: 'noaptea', stare: 'proba' }, { rol: 'secretary' });
  assert.ok(automat && /^---\nid: x\ntitlu: "X"\nstare: proba\nrezultat: null\ndeclansator:\n {2}fel: timp\n {2}cadenta: lunar\n {2}fereastra: noaptea\ngazda: organizatie\nactivitati: \[x\]\n---\n/.test(proces));
  assert.match(activitate, /^---\nid: x\ntitlu: "X"\nrol: secretary\nfel_de_lucru: autonom\nrezultat: null\nunelte_permise: \[\]\nciteste_din_afara: false\n---\n\n## Procedura\n\n…\n$/);
});

test('repetiția în locul personal păstrează ce e născut în loc', () => {
  const { sursa, radacina } = asezare();
  const loc = path.join(radacina, 'personal');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'Liviu', '--fel', 'personal', '--om', 'liviu'], { stdio: 'pipe', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(radacina, 'profil') } });
  scrie(loc, {
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\npersonaj: "Janice Rand"\n---\nFișa de aici.\n',
    'roluri/personal-asistent/caiet.md': 'Caietul de aici.\n',
    'memorie/conversatii/2026/11/conv-noua.md': 'Conversația de aici.\n',
    // un proces făcut în loc, cu id-ul unuia care vine din v1, și un proiect început aici
    'operational/procese/proba-ceas/proces.md': '---\nid: proba-ceas\ntitlu: "Proba noastră"\ndeclansator:\n  fel: om\n---\n',
    'crestere/proiecte/carte/proiect.md': '---\ntip: proiect\nid: carte\ntitlu: "Cartea, începută aici"\nstare: activ\n---\n',
  });
  const iesire = migreaza(sursa, loc, 'personal', 'Liviu');
  assert.ok(exista(loc, 'roluri/personal-asistent/caiet/v1/MEMORY.md'), 'caietul v1 al lui Janice, lângă cel de aici');
  // ce e născut în loc rămâne: procesul și proiectul cu același id nu se acoperă
  assert.match(citeste(loc, 'operational/procese/proba-ceas/proces.md'), /Proba noastră/);
  assert.ok(!exista(loc, 'operational/procese/proba-ceas/activitati'));
  assert.match(citeste(loc, 'crestere/proiecte/carte/proiect.md'), /Cartea, începută aici/);
  assert.match(iesire, /păstrate din loc, neatinse: \d+\n[\s\S]*crestere\/proiecte\/carte\/proiect\.md\n[\s\S]*operational\/procese\/proba-ceas\/proces\.md\n/);
  // într-un loc personal, rolul personal din v1 al unui proces poartă numele lui de acum
  assert.strictEqual(model.activitate(loc, 'cereri-concediu', 'cereri-concediu').rol, 'personal-asistent');
  // rolurile unui OS personal: pachetul personal devine `personal-…` (merge cu omul), celelalte active rămân ale locului
  const crusher = citeste(loc, 'roluri/personal-sanatate/fisa.md');
  assert.match(crusher, /^---\nid: personal-sanatate\npersonaj: "Beverly Crusher"\nvoce: "practic"\nfunctie: "Sănătate & Energie"\nsemneaza: "Beverly Crusher \(Sănătate & Energie, pentru Liviu\)"\nse_ocupa_de: "Somnul și mișcarea\."\ntitular: liviu\n/);
  assert.match(crusher, /## Mandatul\n\nSomnul și mișcarea\.\n\n- Nu e medic\.\n/);
  assert.ok(exista(loc, 'roluri/personal-sanatate/caiet/v1/MEMORY.md'));
  assert.match(citeste(loc, 'roluri/secretary/fisa.md'), /^---\nid: secretary\npersonaj: "Hoshi Sato"/);
  assert.ok(exista(loc, 'roluri/secretary/caiet/v1/MEMORY.md'));
  assert.ok(!exista(loc, 'roluri/personal-coach'), 'rolul oprit în v1 nu primește fișă');
  assert.match(citeste(loc, 'roluri/harta.md'), /- \*\*Beverly Crusher\*\*[^\n]*\n\nRolurile de mai jos lucrează doar în locul personal[^\n]*:\n\n- \*\*Miles O'Brien\*\*[^\n]*\n- \*\*Hoshi Sato\*\*/);
  assert.ok(exista(radacina, 'profil/agents/personal-sanatate.md'), 'rolul personal nou ajunge agent la nivel de utilizator');
  assert.ok(exista(loc, '.claude/agents/secretary.md') && !exista(radacina, 'profil/agents/secretary.md'));
  fs.writeFileSync(path.join(loc, 'crestere/proiecte/general/livrabile/a.md'), 'schimbat în repetiție');
  migreaza(sursa, loc, 'personal', 'Liviu');
  assert.strictEqual(citeste(loc, 'roluri/personal-asistent/fisa.md'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\n---\nFișa de aici.\n');
  assert.strictEqual(citeste(loc, 'roluri/personal-asistent/caiet.md'), 'Caietul de aici.\n');
  assert.ok(exista(loc, 'memorie/conversatii/2026/11/conv-noua.md'));
  assert.match(citeste(loc, 'crestere/proiecte/general/livrabile/a.md'), /^---\ntip: livrabil\nid: a\ntitlu: "A"\n[\s\S]*\n# A\n/, 'fișierul venit din v1 se reface');
  assert.match(citeste(loc, 'CLAUDE.md'), /Rămân doar fișele și caietele rolurilor personale/);

  // omul alege ce roluri rămân pe lângă asistent; cele scoase rămân istorie
  const cuRoluri = (lista, ...x) => migreaza(sursa, loc, 'personal', 'Liviu', '--roluri', lista, ...x);
  cuRoluri('airtable');
  assert.ok(exista(loc, 'roluri/airtable/fisa.md') && exista(loc, 'roluri/personal-asistent/fisa.md'));
  assert.ok(!exista(loc, 'roluri/secretary'), 'rolul scos nu mai are fișă și nici caiet în loc');
  assert.ok(!exista(loc, 'roluri/personal-sanatate') && !exista(radacina, 'profil/agents/personal-sanatate.md'), 'și un rol personal nealese pleacă, cu asistentul lui');
  assert.ok(exista(loc, 'cunoastere/istoric/v1/agent-memory/health-energy/MEMORY.md'));

  // un rol pregătit: fișa făcută, dar fără agent și pe rândul celor nepornite din hartă (§7)
  cuRoluri('health-energy', '--pregatite', 'health-energy');
  assert.match(citeste(loc, 'roluri/personal-sanatate/fisa.md'), /^---\nid: personal-sanatate\nstare: pregatit\n/);
  assert.ok(!exista(radacina, 'profil/agents/personal-sanatate.md') && !exista(loc, 'roluri/airtable'));
  const hartaP = citeste(loc, 'roluri/harta.md');
  assert.match(hartaP, /\nPregătite, nepornite \([^)]*\): \*\*Beverly Crusher\*\* \(Sănătate & Energie\)\.\n/);
  assert.doesNotMatch(hartaP, /- \*\*Beverly Crusher\*\*/);
  assert.throws(() => cuRoluri('airtable', '--pregatite', 'health-energy'), /pregătite nu sunt printre cele păstrate: health-energy/);
  cuRoluri('airtable,health-energy');
  assert.doesNotMatch(citeste(loc, 'roluri/personal-sanatate/fisa.md'), /stare:/);
  assert.ok(exista(loc, 'cunoastere/istoric/v1/agent-memory/secretary/MEMORY.md'), 'caietul lui rămâne istorie');
  assert.ok(!exista(loc, '.claude/agents/secretary.md'));
  assert.throws(() => cuRoluri('airtable,inexistent'), /nu sunt pornite în v1: inexistent/);

  // trecerea scoate marca de repetiție; după ea, locul personal nu se mai reface din v1 peste ce s-a lucrat
  migreaza(sursa, loc, 'personal', 'Liviu', '--trecere');
  assert.doesNotMatch(citeste(loc, 'loc.yaml'), /repetitie/);
  fs.writeFileSync(path.join(loc, 'crestere/proiecte/general/livrabile/a.md'), 'lucrat după trecere');
  assert.throws(() => migreaza(sursa, loc, 'personal', 'Liviu'), /nu e o repetiție; nu se reface peste el/);
  assert.strictEqual(citeste(loc, 'crestere/proiecte/general/livrabile/a.md'), 'lucrat după trecere');
});

test('trecerea aduce istoricul Git al v1, într-un singur commit de restructurare', () => {
  const { sursa, radacina } = asezare();
  fs.writeFileSync(path.join(sursa, 'memory', 'working.md'), '# Starea din v1, a doua zi\n');
  execFileSync('git', ['commit', '-q', '-am', 'v1, a doua zi'], { cwd: sursa });
  const loc = path.join(radacina, 'organizatii', 'yobi');
  migreaza(sursa, loc, 'organizatie', 'Yobi'); // întâi repetiția, cu o probă lucrată în ea
  fs.writeFileSync(path.join(loc, 'proba.md'), 'muncă de probă\n');
  // cu ceva nesalvat în v1, trecerea nu pornește
  fs.writeFileSync(path.join(sursa, 'nesalvat.md'), 'încă necomis\n');
  assert.throws(() => migreaza(sursa, loc, 'organizatie', 'Yobi', '--trecere'), /modificări nesalvate/);
  fs.rmSync(path.join(sursa, 'nesalvat.md'));
  migreaza(sursa, loc, 'organizatie', 'Yobi', '--trecere');
  const git = (...x) => execFileSync('git', x, { cwd: loc, encoding: 'utf8' }).trim();
  const istoric = git('log', '--format=%s');
  assert.match(istoric, /^Migrarea din v1, YobiOS la /, 'ultimul commit e restructurarea');
  for (const m of ['v1, a doua zi', 'v1', 'Repetiție: copia din v1']) assert.ok(istoric.split('\n').includes(m) || istoric.includes(m), m);
  assert.strictEqual(git('rev-list', '--parents', '-n', '1', 'HEAD').split(' ').length, 3, 'doi părinți: locul și v1');
  assert.strictEqual(git('status', '--porcelain'), '', 'nimic rămas nesalvat');
  assert.match(citeste(loc, 'memorie/stare.md'), /a doua zi/);
  assert.ok(!exista(loc, 'proba.md'), 'munca din repetiție nu trece');
  assert.doesNotMatch(citeste(loc, 'loc.yaml'), /repetitie: true/, 'marca de repetiție dispare');
  assert.ok(!git('log', '-1', '--format=%s', 'HEAD^2').includes('Migrarea'));
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: sursa, encoding: 'utf8' }), '', 'v1 neatins');
});
