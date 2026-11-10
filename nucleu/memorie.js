'use strict';
// Memoria unui loc (§9): regăsirea cu surse (S7) și ce îi trebuie consolidării (S8): ce s-a strâns de la
// ultima consolidare și verificarea că `stare.md` scurtat n-a pierdut firele active. Căutarea e cea obișnuită,
// în fișiere, fără index; doar nu ține cont de diacritice și de terminații, ca „preturi” să găsească „prețurile”.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { frontmatter } = require('./yaml');

const fara = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const NEUTRE = new Set('care cand cum unde ce cine cat despre pentru dintre intre prin peste spre fara sau dar mai mult foarte este sunt am ai au avem aveti fost fi nu da si cu la de pe din in un una unui unei niste acest aceasta acesta asta ale lui lor noi voi ei ele eu tu el ea anul luna ziua hotarat hotarit hotarare decis stim stiu spus'.split(' '));

// Cuvintele întrebării, reduse la rădăcină (primele 5 litere), ca „prețurile” și „preț” să se întâlnească.
function termeni(intrebare) {
  return [...new Set(fara(intrebare).split(/[^a-z0-9]+/).filter((c) => c.length >= 3 && !NEUTRE.has(c)).map((c) => c.slice(0, 5)))];
}

// Ordinea în care se caută: întâi regula de azi, apoi deciziile (istorie), ce au învățat rolurile, cunoașterea,
// starea și jurnalul, la urmă conversațiile.
const ZONE = [
  ['regula', (loc) => ['reguli.md']],
  ['decizie', (loc) => fisiere(loc, 'memorie/decizii')],
  ['caiet', (loc) => subRoluri(loc)],
  ['standard', (loc) => subProiecte(loc)],
  ['cunoastere', (loc) => fisiere(loc, 'cunoastere')],
  ['stare', () => ['memorie/stare.md']],
  ['jurnal', (loc) => fisiere(loc, 'memorie/jurnal')],
  ['conversatie', (loc) => fisiere(loc, 'memorie/conversatii')],
];

function fisiere(loc, rel) {
  const dir = path.join(loc, rel);
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = `${rel}/${d.name}`;
    if (d.isDirectory()) out.push(...fisiere(loc, r));
    else if (d.name.endsWith('.md') && d.name !== 'README.md') out.push(r);
  }
  return out;
}

function subRoluri(loc) {
  const dir = path.join(loc, 'roluri');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => [
    ...(fs.existsSync(path.join(dir, d.name, 'caiet.md')) ? [`roluri/${d.name}/caiet.md`] : []),
    ...fisiere(loc, `roluri/${d.name}/caiet`),
  ]);
}

function subProiecte(loc) {
  const dir = path.join(loc, 'proiecte');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'standard.md'))).map((d) => `proiecte/${d.name}/standard.md`);
}

// Data unei surse: din numele fișierului (`2026-11-10-…`, `dec-2026-10-16-…`) sau din `date`/`updated` din frontmatter.
function dataSursei(rel, text) {
  const m = /(\d{4}-\d{2}-\d{2})/.exec(path.basename(rel));
  if (m) return m[1];
  const { date } = frontmatter(text);
  const d = date.date || date.data || date.updated;
  return d ? String(d).slice(0, 10) : null;
}

// Rândurile care conțin cele mai multe cuvinte ale întrebării, grupate pe fișier, în ordinea zonelor;
// în aceeași zonă, cele mai noi întâi. Un rând intră dacă are cel puțin jumătate din cuvinte (minim unul).
function cauta(loc, intrebare, { max = 25 } = {}) {
  const t = termeni(intrebare);
  if (!t.length) return { termeni: t, rezultate: [] };
  const prag = Math.max(1, Math.ceil(t.length / 2));
  const rezultate = [];
  ZONE.forEach(([zona, lista], ordine) => {
    const dinZona = [];
    for (const rel of lista(loc)) {
      const p = path.join(loc, rel);
      if (!fs.existsSync(p)) continue;
      const text = fs.readFileSync(p, 'utf8');
      const randuri = [];
      text.split('\n').forEach((r, i) => {
        const f = fara(r);
        const potriviri = t.filter((x) => f.includes(x)).length;
        if (potriviri >= prag) randuri.push({ rand: i + 1, potriviri, text: r.trim().slice(0, 240) });
      });
      if (randuri.length) {
        randuri.sort((a, b) => b.potriviri - a.potriviri || a.rand - b.rand);
        dinZona.push({ zona, ordine, fisier: rel, data: dataSursei(rel, text), potriviri: randuri[0].potriviri, randuri: randuri.slice(0, 3) });
      }
    }
    dinZona.sort((a, b) => b.potriviri - a.potriviri || String(b.data).localeCompare(String(a.data)));
    rezultate.push(...dinZona);
  });
  return { termeni: t, rezultate: rezultate.slice(0, max) };
}

// Firele active din `stare.md`: punctele de sub titlul „Fire active”. Cheia unui fir e textul îngroșat de la
// început, dacă are, altfel primele șase cuvinte.
function fireActive(text) {
  const fire = [];
  let inFire = false;
  for (const r of String(text).split('\n')) {
    if (/^#{1,4}\s/.test(r)) { inFire = /^#{1,4}\s+fire(le)? active/i.test(fara(r)); continue; }
    const m = inFire && /^\s*[-*]\s+(.*)$/.exec(r);
    if (!m) continue;
    const gros = /^\*\*(.+?)\*\*/.exec(m[1]);
    const cheie = gros ? gros[1] : m[1].split(/\s+/).slice(0, 6).join(' ');
    fire.push(cheie.replace(/[*_`[\]]/g, '').replace(/[\s:.,;]+$/, '').trim());
  }
  return fire;
}

// Un fir activ e păstrat dacă apare în starea nouă sau în ce a scris consolidarea în jurnal (închis, mutat).
// Se compară fără diacritice și fără semne, pe cheia firului.
function verificaStare(vechi, nou, jurnal = '', limita = 3000) {
  const curat = (s) => fara(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const unde = curat(`${nou}\n${jurnal}`);
  const pierdute = fireActive(vechi).filter((f) => !unde.includes(curat(f)));
  const caractere = String(nou).length;
  return { fire: fireActive(vechi).length, pierdute, caractere, inLimita: caractere <= limita };
}

// Data ultimei consolidări, din frontmatter-ul lui `stare.md` (`consolidat: AAAA-LL-ZZ`); fără ea, data
// la care starea a fost scrisă ultima oară (`updated`, din v1).
function ultimaConsolidare(loc, { siScrisa = false } = {}) {
  const p = path.join(loc, 'memorie', 'stare.md');
  if (!fs.existsSync(p)) return null;
  const { date } = frontmatter(fs.readFileSync(p, 'utf8'));
  const v = date.consolidat || (siScrisa ? date.updated : null);
  return v ? String(v).slice(0, 10) : null;
}

// Ce s-a strâns de la ultima consolidare. Un fișier cu data în nume (conversații, jurnal, decizii, note)
// contează după acea dată; celelalte, după commiturile de după consolidare, fără commitul migrării din v1,
// care atinge tot. Se adaugă ce e încă necomis. Fără nicio dată, ultimele 30 de zile.
function deLaConsolidare(loc, azi = new Date()) {
  const de = ultimaConsolidare(loc, { siScrisa: true }) || new Date(azi.getTime() - 30 * 864e5).toISOString().slice(0, 10);
  const cai = ['memorie/conversatii', 'memorie/jurnal', 'memorie/decizii', 'roluri', 'cunoastere', 'proiecte', 'reguli.md'];
  const git = (...a) => execFileSync('git', a, { cwd: loc, stdio: 'pipe' }).toString();
  const dinGit = new Set();
  try {
    git('log', `--since=${de}T00:00:00`, '-E', '--invert-grep', '--grep=^(Repetiție: copia|Migrarea) din v1', '--name-only', '--format=', '--', ...cai)
      .split('\n').forEach((f) => f && dinGit.add(f));
    git('status', '--porcelain', '--untracked-files=all', '--', ...cai)
      .split('\n').forEach((l) => l && dinGit.add(l.slice(3).replace(/^"|"$/g, '')));
  } catch { /* loc fără Git */ }
  const toate = new Set([...dinGit, ...['memorie/conversatii', 'memorie/jurnal', 'memorie/decizii', 'cunoastere'].flatMap((z) => fisiere(loc, z))]);
  const ramase = [...toate].filter((f) => {
    if (!f.endsWith('.md') || !fs.existsSync(path.join(loc, f)) || /(^|\/)(fisa|harta|README)\.md$/.test(f)) return false;
    const d = /(\d{4}-\d{2}-\d{2})/.exec(path.basename(f));
    return d ? d[1] >= de : dinGit.has(f);
  });
  return { de, fisiere: ramase.sort() };
}

const PROCEDURA = path.join(__dirname, '..', 'sabloane', 'proceduri', 'consolidare.md');

// Rutina de consolidare a locului, săptămânal, pe rolul care ține cunoașterea (§9). Pornește cu ceasul (F4).
const rutina = (rol) => `---
id: consolidare
rol: ${rol}
declansator:
  fel: timp
  cand: "săptămânal, luni, 07:00"
procedura: roluri/${rol}/proceduri/consolidare.md
executa: firma
unelte_permise: [citire-fisiere, scriere-fisiere]
citeste_din_afara: false
la_ratare: ultima
---

Strânge ce s-a învățat în săptămâna trecută, îl pune unde privește și scurtează \`memorie/stare.md\`, fără să piardă firele active.
`;

function instaleazaConsolidarea(loc, rol) {
  if (!rol || !fs.existsSync(path.join(loc, 'roluri', rol, 'fisa.md'))) throw new Error(`Rolul „${rol}” nu are fișă în ${loc}.`);
  const dir = path.join(loc, 'roluri', rol, 'proceduri');
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(PROCEDURA, path.join(dir, 'consolidare.md'));
  fs.mkdirSync(path.join(loc, 'rutine'), { recursive: true });
  const executa = /^personal-/.test(rol) ? (fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8').match(/^admin_agenti:\s*(\S+)/m) || [])[1] || 'firma' : 'firma';
  fs.writeFileSync(path.join(loc, 'rutine', 'consolidare.md'), rutina(rol).replace('executa: firma', `executa: ${executa}`));
  return { procedura: `roluri/${rol}/proceduri/consolidare.md`, rutina: 'rutine/consolidare.md' };
}

// Rolul care ține cunoașterea: în firmă, cel cu id-ul `knowledge` sau `cunoastere`; în locul personal, asistentul.
function rolulCunoasterii(loc, fel) {
  const ids = fel === 'personal' ? ['personal-asistent'] : ['knowledge', 'cunoastere'];
  return ids.find((id) => fs.existsSync(path.join(loc, 'roluri', id, 'fisa.md'))) || null;
}

module.exports = { instaleazaConsolidarea, rolulCunoasterii, fara, termeni, cauta, fireActive, verificaStare, ultimaConsolidare, deLaConsolidare };
