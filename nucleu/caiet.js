'use strict';
// Caietul unui rol, pe părți (docs/memoria-agentilor.md §3), ca date: „pe de rost” (`caiet/pe-de-rost.md`), notele
// zilei (`caiet.md`), temele (`caiet/<tema>.md`), istoricul (`caiet/istoric/<an>.md`) și cuprinsul temelor
// (`caiet/cuprins.md`), făcut de program. Modulul citește și scrie note în forma din `note.js`; nu hotărăște nimic
// (ce urcă, ce coboară, ce se întărește e al somnului).
//
// Părțile se numesc: `pe-de-rost`, `zilei`, `istoric/<an>` sau numele unei teme (litere mici, cifre, cratimă).
// Scrierea e atomică (fișier temporar, apoi mutat peste) și atinge doar rândurile notei scrise sau scoase: celelalte
// rânduri (titluri, text, note scrise de agent) rămân întocmai. Mutarea scrie întâi în partea nouă și abia apoi scoate
// din cea veche: o oprire la jumătate lasă nota de două ori, nu niciodată.
//
//   citesteParte(loc, rol, parte)          { parte, cale, exista, note, randuri, caractere }
//   citesteCaiet(loc, rol)                 { peDeRost, zilei, teme: [parte] } (fără istoric: el nu se încarcă)
//   teme(loc, rol), aniIstoric(loc, rol)   numele temelor, anii istoricului
//   scrieNota(loc, rol, parte, nota)       adaugă nota sau o înlocuiește pe cea cu același nume; { cale, rand }
//   rescrieNota(loc, rol, parte, nume, nota)   pune pe rândul notei `nume` altă notă (o înlocuire pe loc)
//   scoateNote(loc, rol, parte, alege)     scoate notele alese (nume sau funcție); le întoarce
//   mutaNota(loc, rol, alege, din, inParte)   mută notele alese; le întoarce
//   faCuprins(loc, rol)                    scrie `caiet/cuprins.md` (un rând pe temă) și întoarce textul
//
// Aceleași funcții merg pe altă rădăcină (memoria organizației §7, cunoașterea locului): în locul id-ului rolului se dă
// un obiect `{ caleParte(parte), cap(parte), dirTeme, dirIstoric, eTema(nume) }` (`nucleu/cunoastere.js`).

const fs = require('fs');
const path = require('path');
const { ID, cale } = require('./structura');
const note = require('./note');

const REZERVATE = ['pe-de-rost', 'cuprins', 'istoric', 'zilei'];
const eTema = (n) => ID.test(String(n || '')) && !REZERVATE.includes(String(n));

// Rădăcina caietului unui rol: unde stă fiecare parte.
function alRolului(rol) {
  if (!ID.test(String(rol || ''))) throw Object.assign(new Error(`„${rol}” nu e id-ul unui rol.`), { cod: 'rol' });
  return {
    eTema,
    cap,
    dirTeme: cale.dirCaiet(rol),
    dirIstoric: cale.dirIstoricCaiet(rol),
    caleParte(parte) {
      if (parte === 'pe-de-rost') return cale.peDeRost(rol);
      if (parte === 'zilei') return cale.caiet(rol);
      const m = /^istoric\/(\d{4})$/.exec(String(parte || ''));
      if (m) return cale.istoricCaiet(rol, m[1]);
      if (eTema(parte)) return cale.tema(rol, parte);
      throw Object.assign(new Error(`„${parte}” nu e o parte a caietului (pe-de-rost, zilei, istoric/<an> sau numele unei teme: litere mici, cifre și cratimă).`), { cod: 'parte' });
    },
  };
}
const radacina = (rol) => (rol && typeof rol === 'object' ? rol : alRolului(rol));

// Calea relativă (la loc) a unei părți a caietului.
const caleParte = (rol, parte) => radacina(rol).caleParte(parte);

// Capul unui fișier nou al unei părți.
function cap(parte) {
  if (parte === 'pe-de-rost') return ['# Pe de rost', '', 'Puținele note care contează în aproape orice discuție, întâi îndreptările omului. Le ține somnul.'];
  if (parte === 'zilei') return ['# Caietul', '', 'Notele zilei, câte una pe rând. Somnul le așază pe teme.'];
  const m = /^istoric\/(\d{4})$/.exec(parte);
  if (m) return [`# Istoricul caietului, ${m[1]}`, '', 'Notele ieșite din caiet: înlocuite, coborâte, retrase. Nu se încarcă; se caută.'];
  return [`# Tema „${parte}”`];
}

// La notele zilei coada nu se ia în seamă: o scrie doar programul, la somn (D §4).
const optiuniCitire = (parte) => ({ coada: parte !== 'zilei' });

function citesteParte(loc, rol, parte) {
  const rel = caleParte(rol, parte);
  const abs = path.join(loc, rel);
  let text = null;
  try { text = fs.readFileSync(abs, 'utf8'); } catch { /* partea nu există încă */ }
  const t = text == null ? '' : text;
  const randuri = text == null ? [] : t.split(/\r?\n/);
  const note_ = [];
  randuri.forEach((r, i) => { const n = note.citesteRand(r, optiuniCitire(parte)); if (n) note_.push({ ...n, rand: i }); });
  return { parte, cale: rel, exista: text != null, eol: t.includes('\r\n') ? '\r\n' : '\n', randuri, note: note_, caractere: t.length };
}

function scrieAtomic(abs, text) {
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, abs);
}

function scrieParte(loc, doc, randuri) {
  const r = [...randuri];
  while (r.length && r[r.length - 1] === '') r.pop();
  scrieAtomic(path.join(loc, doc.cale), `${r.join(doc.eol)}${doc.eol}`);
}

// Adaugă nota în parte, la capăt; dacă partea are deja o notă cu același nume, rândul ei se rescrie pe loc.
// Nota trece prin `note.scrieRand`: una care nu se poate scrie (de pildă peste 240 de caractere) aruncă eroarea cu
// motivele, iar fișierul rămâne cum era.
function scrieNota(loc, rol, parte, nota) {
  const rand = note.scrieRand(nota);
  const doc = citesteParte(loc, rol, parte);
  const randuri = doc.exista ? [...doc.randuri] : [...radacina(rol).cap(parte), ''];
  const vechea = nota.nume ? doc.note.find((n) => n.nume === nota.nume) : null;
  if (vechea) randuri[vechea.rand] = rand;
  else {
    while (randuri.length && randuri[randuri.length - 1] === '') randuri.pop();
    const ultimul = randuri[randuri.length - 1];
    // după un text care nu e rând de listă (un titlu, un paragraf) vine un rând gol, ca lista să înceapă curat
    if (ultimul !== undefined && !/^\s*[-*]\s/.test(ultimul)) randuri.push('');
    randuri.push(rand);
  }
  scrieParte(loc, doc, randuri);
  return { cale: doc.cale, rand };
}

// Rescrie pe loc rândul notei `nume` cu o altă notă (cu alt nume: o înlocuire pe același rând); restul rândurilor
// rămân întocmai. → { cale, rand }, sau null dacă partea nu are nota.
function rescrieNota(loc, rol, parte, nume, nota) {
  const rand = note.scrieRand(nota);
  const doc = citesteParte(loc, rol, parte);
  const vechea = doc.note.find((n) => n.nume === nume);
  if (!vechea) return null;
  const randuri = [...doc.randuri];
  randuri[vechea.rand] = rand;
  scrieParte(loc, doc, randuri);
  return { cale: doc.cale, rand };
}

const alegator = (alege) => (typeof alege === 'function' ? alege : (n) => n.nume === alege);

// Scoate din parte notele alese (un nume sau o funcție pe notă) și le întoarce; restul rândurilor rămân întocmai.
function scoateNote(loc, rol, parte, alege) {
  const doc = citesteParte(loc, rol, parte);
  const f = alegator(alege);
  const scoase = doc.note.filter((n) => f(n));
  if (!scoase.length) return [];
  const rand = new Set(scoase.map((n) => n.rand));
  scrieParte(loc, doc, doc.randuri.filter((_, i) => !rand.has(i)));
  return scoase.map(({ rand: _r, ...n }) => n);
}

// Mută notele alese dintr-o parte în alta, așa cum sunt (în forma scrisă de program). Întâi scrie în partea nouă,
// apoi scoate din cea veche. O notă care nu se poate scrie aruncă eroarea înainte să se scoată ceva.
function mutaNota(loc, rol, alege, din, inParte) {
  if (din === inParte) return [];
  const f = alegator(alege);
  const alese = citesteParte(loc, rol, din).note.filter((n) => f(n));
  for (const n of alese) note.scrieRand(n);
  for (const n of alese) scrieNota(loc, rol, inParte, n);
  // partea veche n-a fost atinsă între timp (alt fișier), deci rândurile notelor sunt aceleași
  const randuri = new Set(alese.map((n) => n.rand));
  scoateNote(loc, rol, din, (n) => randuri.has(n.rand));
  return alese.map(({ rand: _r, ...n }) => n);
}

// Fișierele `.md` dintr-un folder, fără extensie, în ordine.
function numeMd(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isFile() && d.name.endsWith('.md')).map((d) => d.name.slice(0, -3)).sort(); } catch { return []; }
}

const teme = (loc, rol) => { const r = radacina(rol); return numeMd(path.join(loc, r.dirTeme)).filter(r.eTema); };
const aniIstoric = (loc, rol) => numeMd(path.join(loc, radacina(rol).dirIstoric)).filter((a) => /^\d{4}$/.test(a));

function citesteCaiet(loc, rol) {
  return { peDeRost: citesteParte(loc, rol, 'pe-de-rost'), zilei: citesteParte(loc, rol, 'zilei'), teme: teme(loc, rol).map((t) => citesteParte(loc, rol, t)) };
}

// Cuprinsul temelor (`caiet/cuprins.md`), făcut de program: un rând pe temă, cu câte note are și data ultimei
// (cea mai nouă dintre data notei și ultima întărire). Se scrie doar când se schimbă.
function faCuprins(loc, rol) {
  const randuri = teme(loc, rol).map((t) => {
    const n = citesteParte(loc, rol, t).note;
    const ultima = n.reduce((m, x) => [x.data, x.ultima].reduce((a, b) => (b && b > a ? b : a), m), '');
    return `- ${t} (\`caiet/${t}.md\`): ${n.length === 1 ? 'o notă' : `${n.length} ${n.length < 20 ? 'note' : 'de note'}`}${ultima ? `, ultima din ${ultima}` : ''}`;
  });
  const text = ['# Cuprinsul caietului', '', 'Făcut de program din temele caietului; nu se editează aici. O temă se deschide când treaba o atinge.', '',
    ...(randuri.length ? randuri : ['Caietul nu are încă teme.']), ''].join('\n');
  const abs = path.join(loc, cale.cuprinsCaiet(rol));
  let vechi = null;
  try { vechi = fs.readFileSync(abs, 'utf8'); } catch { /* nou */ }
  if (vechi !== text) scrieAtomic(abs, text);
  return text;
}

module.exports = { REZERVATE, eTema, radacina, caleParte, citesteParte, citesteCaiet, teme, aniIstoric, scrieNota, rescrieNota, scoateNote, mutaNota, faCuprins };
