// Testele din v1 (`tests/lang-check-ro.test.js`), cu căile v2. Verificarea limbii române: regulile, zonele sărite, ticurile, linia de comandă,
// iar pachetul însuși trece propria verificare (L01) și skill-ul respectă standardul Agent Skills.
'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { verificaText, incarcaTicuri, incarcaForme } = require('../limba.js');

const FW = path.resolve(__dirname, '..');
const PACHET = path.join(FW, 'limba', 'ro');
const UNEALTA = path.join(FW, 'limba.js');
const TICURI = incarcaTicuri();
const FORME = incarcaForme();

const coduri = (text, opt) => verificaText(text, opt).map((g) => g.cod);
const primul = (text, cod) => verificaText(text).find((g) => g.cod === cod);

test('RO01: ş și ţ cu sedilă sunt erori, cu rândul și coloana corecte', () => {
  const g = verificaText('Rând curat, cu ș și ț.\nAici e o greşeală şi o ţeapă.');
  assert.deepEqual(g.map((x) => [x.cod, x.nivel, x.rand, x.col]), [['RO01', 'eroare', 2, 13], ['RO01', 'eroare', 2, 19], ['RO01', 'eroare', 2, 24]]);
  assert.match(g[0].mesaj, /ș/);
  assert.deepEqual(coduri('Șase țări și încă o țintă.'), []);
});

test('RO02–RO04: ghilimele drepte sau englezești și trei puncte', () => {
  assert.deepEqual(coduri('A spus "da" și a plecat.'), ['RO02', 'RO02']);
  assert.deepEqual(coduri('A spus “da” și a plecat.'), ['RO03']);
  assert.deepEqual(coduri('A spus „da” și a plecat, «apoi» nimic.'), []);
  assert.deepEqual(coduri('Și apoi... nimic.'), ['RO04']);
  assert.deepEqual(coduri('Și apoi… nimic.'), []);
});

test('RO05–RO08: spațiile și linia de pauză', () => {
  assert.equal(primul('Am citit , apoi am scris.', 'RO05').col, 9);
  assert.deepEqual(coduri('A spus „ da” și „nu ”.'), ['RO05', 'RO05']);
  assert.deepEqual(coduri('Am citit,apoi am scris.'), ['RO06']);
  assert.deepEqual(coduri('Am terminat.Apoi am plecat.'), ['RO06']);
  assert.deepEqual(coduri('Costă 3,5 lei, adică 1.200 de bani; firma S.R.L. plătește.'), []);
  assert.deepEqual(coduri('Două  spații aici.'), ['RO07']);
  assert.deepEqual(coduri('Rând cu pauză la final.  \n| a  | b |'), [], 'spațiile de la sfârșit și din tabele sunt permise');
  assert.deepEqual(coduri('Rezultatul - spre surprindere - a fost bun.'), ['RO08', 'RO08']);
  assert.deepEqual(coduri('- element de listă\n> - citat cu listă\nRezultatul – bun.'), []);
});

test('RO09 și RO11: diacriticele lipsă, fără alarme pe engleză și pe căi', () => {
  assert.deepEqual(verificaText('Merge si asa, dar fara grija.').map((g) => g.mesaj.match(/„(\w+)”/)[1]), ['si', 'asa', 'fara']);
  assert.deepEqual(coduri('This is in the file and works.'), [], 'un rând englezesc');
  assert.deepEqual(coduri('Planul: [rapoarte/revalidare-si-plan.md](rapoarte/revalidare-si-plan.md) și os.yaml.'), []);
  const fara = Array(45).fill('cuvant').join(' ');
  assert.deepEqual(coduri(fara), ['RO11']);
  assert.deepEqual(coduri(`${fara} și`), []);
});

test('zonele sărite: frontmatter, cod, adrese, legături, HTML, comentarii, off/on', () => {
  const text = [
    '---', 'title: "text cu ghilimele drepte..."', '---',
    'Text curat cu `cod "drept" si ...` inline.',
    '```', 'const s = "şi ... si";', '```',
    '~~~js', 'x = "y"', '~~~',
    'Vezi https://exemplu.ro/a...b și [legătura](cale/"ciudata".md).',
    '<span title="atribut">Text</span> curat.',
    '<!-- comentariu "drept" ... -->',
    '<!-- lang-check-ro: off -->', 'Aici "orice" ... si merge.', '<!-- lang-check-ro: on -->',
    'Dar aici "nu".',
  ].join('\n');
  const g = verificaText(text);
  assert.deepEqual(g.map((x) => [x.cod, x.rand]), [['RO02', 17], ['RO02', 17]]);
});

test('un fișier marcat lang: en sau scris majoritar în engleză', () => {
  assert.deepEqual(coduri('---\nlang: en\n---\nSome "quoted" text... in English.'), []);
  const en = 'This is an English note. The file is written for the team and it is used when we test the tool with "quotes"... It is fine.\n'.repeat(2);
  assert.deepEqual(coduri(en), []);
  assert.deepEqual(coduri(`${en}Cu greşeală.`), ['RO01'], 'sedilele se semnalează oricum');
});

test('catalogul de ticuri se încarcă, fără dubluri, și ticurile se găsesc (RO10)', () => {
  assert.ok(TICURI.length >= 30, `prea puține tipare: ${TICURI.length}`);
  for (const t of TICURI) assert.match(t.id, /^T\d{2}$/, t.expresie);
  const expresii = TICURI.map((t) => t.cautat);
  assert.equal(new Set(expresii).size, expresii.length, 'expresii duplicate');
  const g = verificaText('Este important de mentionat că merge. Acest lucru contează.', { ticuri: TICURI });
  assert.deepEqual(g.filter((x) => x.cod === 'RO10').map((x) => x.mesaj.match(/T\d\d/)[0]), ['T10', 'T20']);
  assert.deepEqual(coduri('Acest lucrul nu e o expresie.', { ticuri: TICURI }), [], 'doar cuvinte întregi');
  assert.deepEqual(coduri('Merge—dar nu.', { ticuri: TICURI }), ['RO10'], 'semnele se găsesc și lipite de cuvinte');
  assert.deepEqual(coduri('Este important de menționat.'), [], 'fără catalog, fără RO10');
});

test('T29: „—” se semnalează doar lipit de cuvinte, nu în titluri (cazul ciornei ADN)', () => {
  const t29 = (text) => verificaText(text, { ticuri: TICURI }).filter((g) => g.cod === 'RO10').map((g) => g.col);
  // Ciorna ADN a trebuit să pună titlurile sursei între backticks; fără ele, rândul trebuie să treacă.
  assert.deepEqual(t29('Sursa: research/discutie.md, Proprietarul — 12:16, pct. 1, și Proprietarul — 12:35, pct. 5–6.'), []);
  assert.deepEqual(t29('## Proprietarul — 12:16\n# Capitolul 2 — Memoria'), [], 'titluri cu linia între spații');
  assert.deepEqual(t29('Merge—dar nu.'), [6]);
  assert.deepEqual(t29('Merge— dar nu, sau 12 —16.'), [6, 23], 'lipit pe o singură parte');
  assert.deepEqual(t29('Doar — singur, apoi —.'), []);
});

test('formele greșite frecvente din ghid se încarcă și se găsesc (RO12)', () => {
  assert.ok(FORME.length >= 20, `prea puține forme: ${FORME.length}`);
  const cautate = FORME.map((f) => f.cautat);
  assert.equal(new Set(cautate).size, cautate.length, 'forme duplicate');
  for (const f of FORME) assert.notEqual(f.cautat, f.corect.toLowerCase(), `${f.gresit}: forma corectă e aceeași`);
  const g = verificaText('El crează un plan. Nu se merită, deasemenea.\nMerge la maxim.', { forme: FORME });
  assert.deepEqual(g.map((x) => [x.cod, x.rand, x.col]), [['RO12', 1, 4], ['RO12', 1, 20], ['RO12', 1, 34], ['RO12', 2, 7]]);
  assert.match(g[0].mesaj, /creează/);
  assert.deepEqual(coduri('El creează un plan la maximum, în continuare.', { forme: FORME }), [], 'formele corecte trec');
  assert.deepEqual(coduri('Nu se merită.'), [], 'fără listă, fără RO12');
});

test('linia de comandă: coduri de ieșire, directoare, JSON', () => {
  const dir = temp('lang-check-ro-');
  try {
    fs.writeFileSync(path.join(dir, 'curat.md'), '# Titlu\n\nUn text curat, cu diacritice.\n');
    fs.mkdirSync(path.join(dir, 'sub'));
    fs.writeFileSync(path.join(dir, 'sub', 'gresit.md'), 'O greşeală... aici. El crează.\n');
    fs.writeFileSync(path.join(dir, 'sub', 'ignorat.txt'), 'greşeală');
    const ruleaza = (...a) => spawnSync(process.execPath, [UNEALTA, ...a], { encoding: 'utf8' });
    const curat = ruleaza(path.join(dir, 'curat.md'));
    assert.equal(curat.status, 0);
    // pe un text curat spune asta, ca agentul să știe că verificarea a rulat (proba S33, 12 nov.)
    assert.match(curat.stdout, /^Nicio semnalare în 1 fișier\.\n$/);
    const r = ruleaza(dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /gresit\.md:1:6 {2}RO01 eroare/);
    assert.doesNotMatch(r.stdout, /ignorat/);
    const j = JSON.parse(ruleaza(dir, '--json').stdout);
    assert.deepEqual(j.map((x) => x.cod), ['RO01', 'RO04', 'RO12']);
    assert.equal(ruleaza('--necunoscut').status, 2);
    assert.equal(ruleaza().status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('pachetul de limbă: ghidul, catalogul și procedura de umanizare există și trec propria verificare (L01)', () => {
  for (const f of ['ghid-scriere.md', 'ticuri-ai-ro.md', 'umanizare.md']) {
    const cale = path.join(PACHET, f);
    assert.ok(fs.existsSync(cale), `lipsește ${f}`);
    assert.deepEqual(verificaText(fs.readFileSync(cale, 'utf8'), { ticuri: TICURI, forme: FORME }).map((g) => `${f}:${g.rand}:${g.col} ${g.cod} ${g.mesaj}`), []);
  }
});
