'use strict';
// Memoria unui loc (§9): regăsirea cu surse (S7), sertarele rolului și ce îi trebuie consolidării (S8): ce s-a strâns
// de la ultima consolidare, verificarea că `stare.md` scurtat n-a pierdut firele active și așezarea procesului de
// consolidare în Sistemul Operațional al locului. Căutarea e cea obișnuită,
// în fișiere, fără index. Din `tools/search.js` al v1 se iau rădăcina românească („deciziile” găsește „decizie”)
// și aliasurile locului (`cunoastere/aliasuri.yaml`), plus numele rolurilor din fișe; fără SQLite (§21).

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { frontmatter, parseaza } = require('./yaml');
const { cale, felulLocului } = require('./structura');

const fara = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const NEUTRE = new Set('care cand cum unde ce cine cat despre pentru dintre intre prin peste spre fara sau dar mai mult foarte este sunt am ai au avem aveti fost fi nu da si cu la de pe din in un una unui unei niste acest aceasta acesta asta ale lui lor noi voi ei ele eu tu el ea anul luna ziua hotarat hotarit hotarare decis stim stiu spus'.split(' '));

// Rădăcina românească din v1 (`tools/search.js`): se taie terminația cea mai lungă, cât rămân cel puțin 4 litere.
const SUFIXE = ['urilor', 'ilor', 'elor', 'ului', 'iile', 'urile', 'ile', 'ele', 'uri', 'lor', 'ul', 'le', 'ii', 'ei', 'ea', 'ia', 'ie', 'a', 'e', 'i', 'u'];
function radacina(cuvant) {
  const w = fara(cuvant);
  if (w.length <= 4) return w;
  for (const x of SUFIXE) if (w.endsWith(x) && w.length - x.length >= 4) return w.slice(0, -x.length);
  return w;
}

const curat = (t) => ` ${fara(t).replace(/([a-z0-9])-(ul|ului|uri|urile|urilor|ule|ii|iei|a|ei|le|lor)\b/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim()} `;

// Aliasurile locului (`aliases` și `roluri` din `cunoastere/aliasuri.yaml`, ca în v1) și, pe fiecare rol, id-ul,
// personajul și celelalte nume din fișă (la asistentul de sistem, și numele lui vechi): oricare formă găsește toate formele.
function aliasuri(loc) {
  const grupe = [];
  const p = path.join(loc, cale.aliasuri());
  if (fs.existsSync(p)) {
    let a = {};
    try { a = parseaza(fs.readFileSync(p, 'utf8')) || {}; } catch { /* aliasuri stricate: căutarea merge fără ele */ }
    for (const k of ['aliases', 'roluri']) for (const [nume, forme] of Object.entries(a[k] || {})) grupe.push([nume, ...[].concat(forme || [])]);
  }
  const dir = path.join(loc, cale.roluri());
  if (fs.existsSync(dir)) for (const d of fs.readdirSync(dir)) {
    const f = path.join(dir, d, 'fisa.md');
    if (!fs.existsSync(f)) continue;
    const { date } = frontmatter(fs.readFileSync(f, 'utf8'));
    const D = require('./asistentul-de-sistem');
    const forme = [d, D.personajul(d, date), date.nume, ...require('./numele').raspundeLa(date), ...(D.eDeSistem(d) ? [D.NUME, ...D.NUME_VECHI] : [])].filter(Boolean).map(String);
    const g = grupe.find((x) => x.some((y) => forme.some((z) => fara(y) === fara(z))));
    if (g) g.push(...forme); else if (forme.length > 1) grupe.push(forme);
  }
  return grupe.map((g) => [...new Set(g.map((x) => curat(x).trim()).filter(Boolean))]);
}

// Grupurile întrebării: un alias găsit devine un grup cu toate formele lui; fiecare cuvânt rămas, un grup cu rădăcina lui.
function termeni(intrebare, loc = null) {
  let q = curat(intrebare);
  const grupe = [];
  for (const forme of loc ? aliasuri(loc) : []) {
    const gasita = forme.find((f) => q.includes(` ${f} `));
    if (!gasita) continue;
    q = q.replace(` ${gasita} `, ' ');
    grupe.push(forme.map((f) => (f.includes(' ') ? f : radacina(f))));
  }
  for (const w of q.trim().split(/\s+/)) if (w.length >= 3 && !NEUTRE.has(w)) grupe.push([radacina(w)]);
  return grupe.filter((g, i) => grupe.findIndex((h) => h.join('|') === g.join('|')) === i);
}

// Ordinea în care se caută: întâi regula de azi, apoi deciziile (istorie) și lecțiile aduse din v1, ce au învățat
// rolurile, standardele proceselor și ale proiectelor, modelul, Jurnalul Operațional, cunoașterea locului, ce știu
// rolurile (despre loc, meseria, cuprinsul bibliotecii), starea și notele sesiunilor, la urmă conversațiile. Execuția (taskurile și cazurile) nu se caută aici: se citește cu comenzile ei.
const ZONE = [
  ['regula', () => [cale.reguli()]],
  ['decizie', (loc) => fisiere(loc, cale.decizii())],
  ['lectie', (loc) => fisiere(loc, cale.lectii())],
  ['caiet', (loc) => subRoluri(loc)],
  ['standard', (loc) => standarde(loc)],
  // modelul: procesele cu activitățile lor și proiectele cu livrabilele și materialele lor (în v1, `domains/` se căuta
  // întreg); standardele au zona lor, dinainte
  ['model', (loc) => { const std = new Set(standarde(loc)); return [...fisiere(loc, cale.procese()), ...fisiere(loc, cale.proiecte())].filter((f) => !std.has(f)); }],
  ['jurnal', (loc) => fisiere(loc, cale.jurnal())],
  // cunoașterea locului: paginile pe subiect și notele zilei ale locului (`cunoastere/notele-zilei.md`)
  ['cunoastere', (loc) => fisiere(loc, cale.cunoastere())],
  // ce știu rolurile (memoria organizației §11): ce a aflat fiecare despre loc la onboarding (`organizatia.md`),
  // cunoașterea meseriei venită cu pachetul (`roluri/*/cunoastere/`) și cuprinsul bibliotecii; cărțile nu se caută întregi
  ['despre-loc', (loc) => peRoluri(loc, (r) => [`${cale.dirRol(r)}/organizatia.md`])],
  ['meserie', (loc) => peRoluri(loc, (r) => fisiere(loc, `${cale.dirRol(r)}/cunoastere`))],
  ['biblioteca', (loc) => peRoluri(loc, (r) => [`${cale.biblioteca(r)}/cuprins.md`])],
  ['stare', () => [cale.stare()]],
  ['sesiune', (loc) => fisiere(loc, cale.sesiuni())],
  ['conversatie', (loc) => fisiere(loc, cale.conversatii())],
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
  const dir = path.join(loc, cale.roluri());
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => [
    ...(fs.existsSync(path.join(dir, d.name, 'caiet.md')) ? [cale.caiet(d.name)] : []),
    ...fisiere(loc, cale.dirCaiet(d.name)),
  ]);
}

function peRoluri(loc, ale) {
  const dir = path.join(loc, cale.roluri());
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => ale(d.name));
}

// Standardele: ce e propriu fiecărui proces și fiecărui proiect (al doilea sertar al rolului).
function standarde(loc) {
  const din = (rel, standard) => {
    const dir = path.join(loc, rel);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => standard(d.name)).filter((f) => fs.existsSync(path.join(loc, f)));
  };
  return [...din(cale.procese(), cale.standardProces), ...din(cale.proiecte(), cale.standardProiect)];
}

// Data unei surse: din numele fișierului (`2026-11-10-…`, `dec-2026-10-16-…`) sau din `date`/`updated` din frontmatter.
function dataSursei(rel, text) {
  const m = /(\d{4}-\d{2}-\d{2})/.exec(path.basename(rel));
  if (m) return m[1];
  const { date } = frontmatter(text);
  const d = date.date || date.data || date.updated;
  return d ? String(d).slice(0, 10) : null;
}

// Ce mai e valabil dintr-o notă (§9): o decizie înlocuită sau retrasă rămâne ca istorie, dar căutarea o spune.
// Semnul v2 e `inlocuita_de:` sau `retrasa:` în frontmatter (`retras:` la o pagină de cunoaștere, memoria organizației
// §7); se citesc și cele din v1 (`superseded_by`, `lifecycle`).
function stareaNotei(text) {
  const cap = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!cap) return null;
  const camp = (...nume) => { const m = new RegExp(`^(?:${nume.join('|')}):[ \\t]*["']?([^"'\\r\\n]+)`, 'm').exec(cap[1]); return m ? m[1].trim() : null; };
  const de = camp('inlocuita_de', 'superseded_by');
  const ciclu = camp('lifecycle');
  if (de || ciclu === 'superseded') return { fel: 'inlocuita', de };
  if (camp('retrasa', 'retras', 'retracted_at') || ciclu === 'retracted') return { fel: 'retrasa', de: null };
  return null;
}

// O notă în forma din memoria agenților §4, de pe un rând: { data, sursa, provenienta, retrasa, deReverificat }, sau
// null. Retragerea stă în coada notei, pusă de program (`… · retras 2026-11-24`).
function notaDinRand(rand) {
  const N = require('./note');
  const n = N.citesteRand(rand);
  if (!n) return null;
  const retrasa = n.alte.some((a) => /^retras/.test(fara(a)));
  return { data: n.data, sursa: n.sursa, provenienta: N.provenienta(n.provenienta) || n.provenienta, text: n.text, retrasa, deReverificat: n.deReverificat };
}

// O pagină cu termen de verificare (`se_verifica`, `verificat_la` în antet, ca la cărți) e veche când termenul a trecut.
function paginaVeche(text, zi) {
  const cap = /^---\r?\n[\s\S]*?\r?\n---/.exec(text);
  if (!cap || !/^se_verifica:/m.test(cap[0])) return false;
  const { date } = frontmatter(text);
  const ziua = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null);
  return require('./biblioteca').eVeche({ seVerifica: String(date.se_verifica || ''), verificatLa: ziua(date.verificat_la) }, zi || undefined);
}

// Bucata dintr-un rând lung care conține potrivirea (din v1): cel mult 240 de caractere, în jurul primului cuvânt găsit.
function fragment(rand, t) {
  const r = rand.trim();
  if (r.length <= 240) return r;
  const f = fara(r);
  const pozitii = t.flat().map((x) => f.indexOf(x.split(' ')[0])).filter((i) => i >= 0);
  const de = Math.max(0, Math.min(...(pozitii.length ? pozitii : [0])) - 60);
  return `${de > 0 ? '…' : ''}${r.slice(de, de + 240)}${de + 240 < r.length ? '…' : ''}`;
}

// Rândurile care conțin cele mai multe cuvinte ale întrebării, grupate pe fișier, în ordinea zonelor;
// în aceeași zonă, întâi ce e încă valabil, apoi cele mai noi. Un rând intră dacă are cel puțin jumătate din cuvinte
// (minim unul). Fiecare zonă dă întâi cel mult `peZona` fișiere, ca una mare (deciziile) să nu le acopere pe
// celelalte; locurile rămase până la `max` se umplu în ordinea zonelor. `ramase` spune câte n-au încăput, pe zone.
// Ce e retras (memoria organizației §7: o pagină cu `retras:`/`retrasa:` în antet, o notă cu „retras” în coadă) iese din
// căutarea obișnuită și se numără în `retrase`; `toate` le arată, cu semnul lor. Hotărârile sunt istorie: una înlocuită
// sau retrasă se arată mereu, după cele valabile, cu starea ei. Un rând în forma notei (memoria agenților §4) se
// potrivește singur, cu numele paginii, și își arată data, sursa și proveniența (`nota`). O pagină cu termenul de
// verificare trecut are `veche`.
function cauta(loc, intrebare, { max = 30, peZona = 4, zona: doar = null, toate = false, azi = null } = {}) {
  const t = termeni(intrebare, loc);
  if (!t.length) return { termeni: [], rezultate: [], ramase: {}, retrase: 0 };
  const prag = Math.max(1, Math.ceil(t.length / 2));
  const peZone = [];
  let retrase = 0;
  ZONE.forEach(([zona, lista], ordine) => {
    if (doar && zona !== doar) return;
    const dinZona = [];
    for (const rel of lista(loc)) {
      const p = path.join(loc, rel);
      if (!fs.existsSync(p)) continue;
      const text = fs.readFileSync(p, 'utf8');
      // Ca în v1 (`tools/search.js`): cuvântul se potrivește de la începutul lui („rol” nu găsește „control”), iar
      // cuvintele întrebării se numără pe toată nota, cu numele ei, nu pe un singur rând: titlul poate avea unul,
      // iar textul pe celelalte. O notă intră dacă are cel puțin jumătate din cuvinte; cele cu toate ies primele.
      const are = (f) => t.map((g) => g.some((x) => f.includes(x.includes(' ') ? ` ${x} ` : ` ${x}`)));
      // numele notei e numele fișierului și titlul din frontmatter (`title` sau `titlu`), unde e
      const titlu = (/^(?:title|titlu):[ \t]*["']?(.+?)["']?[ \t]*$/m.exec((/^---\r?\n([\s\S]*?)\r?\n---/.exec(text) || [])[1] || '') || [])[1] || '';
      const nume = are(curat(`${path.basename(rel, '.md')} ${titlu}`));
      const inTitlu = nume.filter(Boolean).length;
      const stare = stareaNotei(text);
      const ascunsa = stare && stare.fel === 'retrasa' && zona !== 'decizie' && !toate;
      const gasite = nume.slice();
      const randuri = [];
      let cuvinteNote = 0;
      let ascunseAici = 0;
      text.split('\n').forEach((r, i) => {
        const a = are(curat(r));
        const potriviri = a.filter(Boolean).length;
        if (!potriviri) return;
        const nota = notaDinRand(r);
        if (nota) {
          // rând cu rând: cuvintele notei, cu numele paginii; ea singură trebuie să ajungă la prag
          const cuvinte = a.filter((x, k) => x || nume[k]).length;
          if (cuvinte < prag) return;
          if (nota.retrasa && !toate) { ascunseAici += 1; return; }
          cuvinteNote = Math.max(cuvinteNote, cuvinte);
          randuri.push({ rand: i + 1, potriviri, cuvinte, text: nota.text, nota: { data: nota.data, sursa: nota.sursa, provenienta: nota.provenienta, ...(nota.retrasa ? { retrasa: true } : {}), ...(nota.deReverificat ? { deReverificat: true } : {}) } });
          return;
        }
        a.forEach((x, k) => { if (x) gasite[k] = true; });
        randuri.push({ rand: i + 1, potriviri, text: fragment(r, t) });
      });
      const dinText = gasite.filter(Boolean).length >= prag;
      const luate = randuri.filter((r) => r.nota || dinText);
      const cuvinte = Math.max(cuvinteNote, dinText ? gasite.filter(Boolean).length : 0);
      if (!luate.length) { if (!ascunsa) retrase += ascunseAici; continue; }
      if (ascunsa) { retrase += 1; continue; }
      retrase += ascunseAici;
      luate.sort((a, b) => (b.cuvinte || 0) - (a.cuvinte || 0) || b.potriviri - a.potriviri || a.rand - b.rand);
      const veche = paginaVeche(text, azi);
      dinZona.push({ zona, ordine, fisier: rel, data: dataSursei(rel, text), stare, ...(veche ? { veche } : {}), cuvinte, din: t.length, inTitlu, potriviri: luate[0].potriviri, randuri: luate.slice(0, 3) });
    }
    dinZona.sort((a, b) => Boolean(a.stare) - Boolean(b.stare) || b.cuvinte - a.cuvinte || b.inTitlu - a.inTitlu || b.potriviri - a.potriviri || String(b.data).localeCompare(String(a.data)));
    peZone.push(dinZona);
  });
  const limita = doar ? max : peZona;
  const luate = peZone.map((z) => Math.min(z.length, limita));
  let liber = max - luate.reduce((a, b) => a + b, 0);
  peZone.forEach((z, i) => { const plus = Math.max(0, Math.min(z.length - luate[i], liber)); luate[i] += plus; liber -= plus; });
  const rezultate = peZone.flatMap((z, i) => z.slice(0, luate[i])).slice(0, max);
  const ramase = {};
  peZone.forEach((z) => { const n = z.length - rezultate.filter((r) => z[0] && r.zona === z[0].zona).length; if (n > 0) ramase[z[0].zona] = n; });
  return { termeni: t.map((g) => g.join('/')), rezultate, ramase, retrase };
}

// ---------- Sertarele rolului (§9) ----------

const unix = (p) => p.split(path.sep).join('/');

// O notă a caietului, încărcată: fără coadă (numele, întăririle și semnele le ține programul, D §4).
const randNota = (n) => `- ${n.data} · ${n.sursa} · ${require('./note').provenienta(n.provenienta) || n.provenienta}: ${n.text}`;
const corpFaraAntet = (text) => String(text).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();

// Ce se încarcă singur la pornirea oricărei sesiuni, în locul personal (D §6 „Dimineața”): extrasul din profil
// (`cunoastere/profil/pe-scurt.md`) și „pe de rost” al asistentului, fără cozi, cele mai întărite întâi, cât încap
// împreună în marginea din `trepte.js`. → { extras, note: [text], incarcate: Set (cheile notelor încărcate), ramase }.
function laPornire(personal) {
  const T = require('./trepte');
  const N = require('./note');
  const max = T.MARGINI.peDeRostLaPornire;
  let extras = '';
  try { extras = corpFaraAntet(fs.readFileSync(path.join(personal, cale.peScurt()), 'utf8')); } catch { /* fără extras încă */ }
  if (extras.length > max) extras = '';
  let toate = [];
  try { toate = require('./caiet').citesteParte(personal, 'personal-asistent', 'pe-de-rost').note; } catch { /* fără asistent */ }
  const note = N.pentruContext(toate, { caractere: max - extras.length });
  const incarcate = new Set(note.map((t) => N.fara(t)));
  return { extras, note, incarcate, ramase: toate.filter((n) => !incarcate.has(N.fara(N.scurt(n.text)))).length };
}

// Ce are în față un rol când lucrează (D §6 „Dimineața”): fișa, „pe de rost”, cuprinsul temelor, notele zilei (cel mult
// ultimele, după `trepte.js`), cuprinsul bibliotecii și semnele; dacă se dă procesul sau proiectul, standardul lui, iar
// la proces și activitățile de care răspunde rolul, cu felul de lucru al fiecăreia. Temele, cărțile și istoricul nu se
// încarcă: un rând spune cum se deschid. Un singur text, ca responsabilul discuției să nu depindă de câte fișiere își
// amintește modelul să deschidă. Rolul se dă cu id-ul, folderul sau personajul; un rol personal se caută și în locul
// personal al omului. În locul personal, ce a încărcat pornirea din „pe de rost” al asistentului nu se repetă.
function sertare(loc, cine, { proces = null, proiect = null, task = null, livrabil = null, personal = null } = {}) {
  const { citesteRoluri } = require('./harta');
  const Nume = require('./numele');
  const gaseste = (l) => {
    if (!l || !fs.existsSync(l)) return null;
    const { rol, intre } = Nume.rolulDupaNume(citesteRoluri(l).filter((x) => !x.pregatit), cine);
    // un nume care duce la două roluri nu duce nicăieri (din v1): se spun amândouă, iar rolul se alege pe id
    if (!rol && intre.length > 1) throw new Error(`„${cine}” poate fi ${intre.map((x) => `${x.nume} (${x.id})`).join(' sau ')}: spune-l pe id.`);
    return rol ? { rol, baza: l } : null;
  };
  const gasit = gaseste(loc) || (personal && path.resolve(personal) !== path.resolve(loc) ? gaseste(personal) : null);
  if (!gasit) return null;
  const { rol, baza } = gasit;
  const inLoc = (r) => (baza === loc ? r : unix(path.join(baza, r)));
  const bucati = [];
  const fisierul = (rel, b = baza) => (b === loc ? rel : unix(path.join(b, rel)));
  const adauga = (titlu, rel, text, b = baza) => { if (String(text || '').trim()) bucati.push({ titlu, fisier: fisierul(rel, b), text: String(text).trim() }); };
  const citeste = (rel, b = baza) => { try { return fs.readFileSync(path.join(b, rel), 'utf8'); } catch { return ''; } };
  const pune = (titlu, rel, b = baza) => adauga(titlu, rel, citeste(rel, b), b);
  const C = require('./caiet');
  const T = require('./trepte');
  const N = require('./note');
  const m = T.margini(rol.treapta);
  pune('Fișa', cale.fisa(rol.dir));
  adauga('Numele și vocea', cale.fisa(rol.dir), Nume.numeleSiVocea(rol));
  // Caietul, pe părți (D §3): „pe de rost” întreg (marginea lui o ține somnul), cuprinsul temelor și notele zilei; temele
  // și istoricul nu se încarcă. Un caiet fără nicio notă primește doar rândul care spune unde se scrie.
  const caiet = (() => { try { return C.citesteCaiet(baza, rol.dir); } catch { return null; } })();
  let incarcate = 0;
  if (caiet) {
    // în locul personal, „pe de rost” al asistentului l-a adus deja pornirea, cât a încăput: aici doar restul
    const dinPornire = rol.id === 'personal-asistent' && felulLocului(loc) === 'personal' ? laPornire(baza).incarcate : null;
    const peDeRost = caiet.peDeRost.note.filter((n) => !dinPornire || !dinPornire.has(N.fara(N.scurt(n.text))));
    if (dinPornire && dinPornire.size) adauga('Pe de rost', cale.peDeRost(rol.dir), `Încărcat la pornirea sesiunii (${dinPornire.size} ${dinPornire.size === 1 ? 'notă' : 'note'}, cele mai întărite)${peDeRost.length ? '; aici, restul:' : '; nu mai e nimic.'}\n\n${peDeRost.map(randNota).join('\n')}`);
    else adauga('Pe de rost', cale.peDeRost(rol.dir), peDeRost.map(randNota).join('\n'));
    if (caiet.teme.length) {
      const cuprins = citeste(cale.cuprinsCaiet(rol.dir)) || (() => { try { return C.faCuprins(baza, rol.dir); } catch { return ''; } })();
      adauga('Cuprinsul temelor', cale.cuprinsCaiet(rol.dir), cuprins.replace(/^# .*\r?\n+/, ''));
    }
    const zilei = caiet.zilei.randuri.filter((r) => /^\s*[-*]\s+\S/.test(r));
    const ultimele = zilei.slice(-m.noteleZilei);
    if (ultimele.length) adauga('Notele zilei', cale.caiet(rol.dir), `${zilei.length > ultimele.length ? `Ultimele ${ultimele.length}${ultimele.length >= 20 ? ' de' : ''} rânduri; încă ${zilei.length - ultimele.length}, mai vechi, sunt în fișier și le așază somnul.\n\n` : ''}${ultimele.join('\n')}`);
    incarcate = caiet.peDeRost.note.length + caiet.teme.length + zilei.length;
  }
  // biblioteca: cuprinsul ei (făcut de program, și gol) și semnele locului
  adauga('Biblioteca', `${cale.biblioteca(rol.dir)}/cuprins.md`, citeste(`${cale.biblioteca(rol.dir)}/cuprins.md`).replace(/^# .*\r?\n+/, ''));
  const semne = citeste(`${cale.biblioteca(rol.dir)}/semne.md`);
  if (require('./semne').citeste(baza, rol.dir).semne.length || /^\s*-\s+\S/m.test(semne.replace(/_Niciun semn încă\._/g, ''))) pune('Semnele', `${cale.biblioteca(rol.dir)}/semne.md`);
  // al doilea sertar (29 nov.): contextul treburii și standardul, de la elementul dat în sus (taskul urcă la livrabil,
  // proiect și strategie, sau la caz și proces), din `treaba.js`
  const tr = (task || livrabil || proces || proiect) ? require('./treaba').contextul(loc, { task, livrabil, proces, proiect }) : null;
  if (tr && !proces && tr.ancora.proces && !tr.ancora.proiect) proces = tr.ancora.proces;
  if (tr && !proiect && tr.ancora.proiect) proiect = tr.ancora.proiect;
  const alDoilea = tr && tr.standard ? tr.standard.titlu : proces ? 'Standardul procesului' : proiect ? 'Standardul proiectului' : null;
  if (tr && tr.context) bucati.push({ titlu: 'Contextul treburii', fisier: unix(tr.ancora.proiect ? cale.proiect(tr.ancora.proiect) : cale.proces(tr.ancora.proces)), text: tr.context });
  if (tr && tr.standard) bucati.push({ titlu: tr.standard.titlu, fisier: unix(tr.standard.fisier), text: tr.standard.text });
  // 1.17 (lucrul pregătit, raportul 105, §6): ce a ales omul la ce a pregătit rolul (proiectele pregătite de el și
  // propunerile proceselor lui), ultimele 60 de zile, cel mult 800 de caractere; date de program, scrise din alegeri
  if (!rol.faraAgent) {
    let alese = '';
    try { alese = require('./pregatite').randuriAlegeri(loc, { rol: rol.id, zile: 60, max: 10, plafon: 800 }); } catch { alese = ''; }
    if (alese) bucati.push({ titlu: 'Ce a ales omul la ce ai pregătit', fisier: null, text: alese });
  }
  const cap = [`# ${rol.nume}${rol.functie ? `, ${rol.functie}` : ''}: fișa, caietul${tr && tr.context ? ', contextul treburii' : ''}${alDoilea ? ` și ${alDoilea.toLowerCase()}` : ''}`];
  // un rol fără agent e doar al omului: fișa lui spune titularul și de ce se ocupă, iar treaba e a titularului
  if (rol.faraAgent) cap.push(`Rolul e fără asistent: treaba e a ${(rol.titulari || []).length > 1 ? 'titularilor' : 'titularului'}${(rol.titulari || []).length ? ` (${rol.titulari.map((t) => `\`${t}\``).join(', ')})` : ''}. Nu lucrezi cu priceperea lui; îi spui omului a cui e treaba.`);
  // Ce are rolul de făcut înainte de altă treabă stă primul, aici, unde își deschide sertarele: harta încărcată
  // la pornire poate fi cea de dinaintea aducerii la zi, deci semnul din ea nu ajunge singur (probă, 11 nov.).
  if (rol.onboarding) cap.push(`**Înainte de altă treabă:** onboardingul nu e făcut. Începi cu \`${inLoc(`${cale.indrumari(rol.dir)}/onboarding.md`)}\`; la o întrebare urgentă răspunzi întâi la ea.`);
  // și în timpul onboardingului, când pachetul a adus schimbări peste formularele deja începute (§7, 04c)
  if (rol.schimbari) cap.push(`**Înainte de altă treabă:** pachetul tău a adus schimbări. Citești intrările noi din \`${inLoc(cale.schimbariRol(rol.dir))}\` și faci pașii din \`${inLoc(`${cale.indrumari(rol.dir)}/schimbari.md`)}\`: ce privește locul, ce se recalculează sau se mută, ce îi spui omului. La sfârșit scoți \`schimbari: de-citit\` din antetul fișei.`);
  // După proba pe viu din 19 dec. (raportul 180; arhitectura cazului fără activități, 16.12): rolul personal cu propuneri
  // de task încă nealese află aici, unde își deschide sertarele, cu ce comenzi le păstrează din chat. Fișa lui nu se
  // aduce la zi la oamenii care au deja locul, iar pornirea nu mai are loc (§18); rândul apare doar când are ce păstra.
  if (!rol.faraAgent) {
    try {
      if (require('./structura').felulLocului(loc) === 'personal') {
        const E = require('./contract').construieste(loc, { erori: false }).elemente;
        const nealese = E.filter((e) => e.tip === 'proces' && e.campuri.ultimulRezultat && (e.campuri.rol == null || e.campuri.rol === rol.id))
          .flatMap((e) => e.campuri.ultimulRezultat.propuse || []).filter((x) => !x.pastrat && !x.pastratIn && !x.lasat).length;
        if (nealese) cap.push(`Ai ${nealese === 1 ? 'o propunere de task încă nealeasă' : `${nealese} propuneri de task încă nealese`} pe placă. La „păstrează …” găsești cheia cu \`task.js propuse\` și rulezi \`task.js pastreaza <cheie>\` (\`--in <organizație>\` sau \`--personal\`, după vorba omului); la „mă răzgândesc”, \`task.js razgandeste <cheie>\`. Într-o organizație taskul ajunge fără caz: cazul nu-l deschizi și nu-l alegi tu, iar organizația n-o citești; îl alege omul, din pagină.`);
      }
    } catch { /* fără propuneri de citit */ }
  }
  // ce a schimbat o carte sub semne și note (D §7): de citit din nou înainte să te sprijini pe ele
  try {
    const r = require('./biblioteca').deReverificat(baza, rol.dir);
    const lista = [...r.semne.map((s) => `- semnul ${s.carte}${s.titlu ? `#${s.titlu}` : ''}: ${s.text}`), ...r.note.map((n) => `- nota din ${n.parte === 'pe-de-rost' ? 'pe de rost' : `tema „${n.parte}”`}: ${n.text}`)];
    if (lista.length) cap.push(`**De reverificat:** cartea s-a schimbat sub ${lista.length === 1 ? 'acesta' : 'acestea'}; recitești locul din carte înainte să te sprijini pe ${lista.length === 1 ? 'el' : 'ele'}.\n${lista.join('\n')}`);
  } catch { /* fără bibliotecă */ }
  if (!incarcate) cap.push(`Caietul e gol: ce înveți despre meserie scrii în notele zilei, \`${inLoc(cale.caiet(rol.dir))}\`.`);
  // cum se deschide ce nu se încarcă, și căutarea în istoric după treapta rolului (D §8)
  const istoric = { 'la-cerere': ' Istoricul îl cauți când ți-l cere omul.', singur: ' La un răspuns cu urmări (o sumă, un termen, ceva ce pleacă în afară) cauți singur și în istoric, înainte să răspunzi.' }[m.cautaInIstoric] || '';
  const deschide = `O temă a caietului o deschizi din cuprins (\`${inLoc(cale.dirCaiet(rol.dir))}/<tema>.md\`), când treaba o atinge; o carte, din cuprinsul bibliotecii, căutând în ea locul de care ai nevoie; istoricul (\`caiet/istoric/\`) nu se citește întreg, se caută: \`cauta.js "<întrebarea>" --zona caiet\`.${istoric}`;
  if (proces) {
    // Activitățile nu se încarcă întregi: se spune care sunt ale rolului și cum se lucrează fiecare, iar rolul o
    // deschide pe cea a taskului la care lucrează (pașii ei sunt deja checklistul taskului).
    if (!fs.existsSync(path.join(loc, cale.proces(proces)))) cap.push(`Procesul „${proces}” nu e definit în \`${cale.procese()}/\`.`);
    else {
      if (!bucati.some((b) => b.titlu === alDoilea)) cap.push(`Procesul „${proces}” nu are încă \`standard.md\`.`);
      const ale = require('./model').activitati(loc, proces).filter((a) => a.rol === rol.id);
      cap.push(ale.length
        ? `Activitățile tale din procesul „${proces}”, cu felul de lucru; procedura fiecăreia e în fișierul ei, de deschis când treaba o cere:\n${ale.map((a) => `- ${a.titlu || a.id} (${a.felDeLucru || 'asistat'}): \`${cale.activitate(proces, a.id)}\``).join('\n')}`
        : `Rolul nu răspunde de nicio activitate a procesului „${proces}”.`);
    }
  } else if (proiect && !bucati.some((b) => b.titlu === alDoilea)) cap.push(`Proiectul „${proiect}” nu are încă \`standard.md\`.`);
  if (!rol.faraAgent) cap.push(deschide);
  return { rol: rol.id, caiet: incarcate, text: `${cap.join('\n\n')}\n\n${bucati.map((b) => `## ${b.titlu}${b.fisier ? `: \`${b.fisier}\`` : ''}\n\n${b.text}`).join('\n\n')}\n` };
}

// Preferințele generale ale omului, pe scurt (§9, al treilea sertar): câte un rând pe notă din
// `cunoastere/profil/preferinte/` a locului lui personal, cu fișierul în care e detaliul. Cele retrase sau
// înlocuite nu intră. E cuprinsul încărcat la pornirea oricărei sesiuni, deci e plafonat.
function preferinte(personal, { max = 2000 } = {}) {
  const dir = cale.preferinte();
  const randuri = [];
  for (const rel of fisiere(personal, dir).sort().reverse()) {
    const text = fs.readFileSync(path.join(personal, rel), 'utf8');
    if (stareaNotei(text)) continue;
    const titlu = (/^(?:title|titlu):[ \t]*["']?(.+?)["']?[ \t]*$/m.exec((/^---\r?\n([\s\S]*?)\r?\n---/.exec(text) || [])[1] || '') || /^#\s+(.+)$/m.exec(text) || [])[1];
    randuri.push(`- ${(titlu || path.basename(rel, '.md')).trim()} (\`${path.basename(rel)}\`)`);
  }
  const luate = [];
  let n = 0;
  for (const r of randuri) { if (n + r.length + 1 > max) break; luate.push(r); n += r.length + 1; }
  return { randuri: luate, ramase: randuri.length - luate.length, dir: unix(path.join(personal, dir)) };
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

// Un fir activ e păstrat dacă apare în starea nouă sau în nota consolidării (închis, mutat).
// Se compară fără diacritice și fără semne, pe cheia firului.
function verificaStare(vechi, nou, nota = '', limita = 3000) {
  const curat = (s) => fara(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const unde = curat(`${nou}\n${nota}`);
  const pierdute = fireActive(vechi).filter((f) => !unde.includes(curat(f)));
  const caractere = String(nou).length;
  return { fire: fireActive(vechi).length, pierdute, caractere, inLimita: caractere <= limita };
}

// Data ultimei consolidări, din frontmatter-ul lui `stare.md` (`consolidat: AAAA-LL-ZZ`); fără ea, data
// la care starea a fost scrisă ultima oară (`updated`, din v1).
function ultimaConsolidare(loc, { siScrisa = false } = {}) {
  const p = path.join(loc, cale.stare());
  if (!fs.existsSync(p)) return null;
  const { date } = frontmatter(fs.readFileSync(p, 'utf8'));
  const v = date.consolidat || (siScrisa ? date.updated : null);
  return v ? String(v).slice(0, 10) : null;
}

// Ce s-a strâns de la ultima consolidare: conversațiile, notele sesiunilor, deciziile, caietele, cunoașterea, modelul cu
// standardele lui și observațiile din Jurnalul Operațional; taskurile și cazurile nu. Un fișier cu data în nume
// (conversații, note, decizii, observații) contează după acea dată; celelalte, după commiturile de după consolidare,
// fără commitul migrării din v1, care atinge tot. Se adaugă ce e încă necomis. Fără nicio dată, ultimele 30 de zile.
function deLaConsolidare(loc, azi = new Date()) {
  const de = ultimaConsolidare(loc, { siScrisa: true }) || new Date(azi.getTime() - 30 * 864e5).toISOString().slice(0, 10);
  const cuData = [cale.conversatii(), cale.sesiuni(), cale.decizii(), cale.jurnal(), cale.cunoastere()];
  const cai = [...cuData, cale.roluri(), cale.procese(), cale.proiecte(), cale.reguli()];
  // fără core.quotepath, Git scrie căile cu diacritice escapate în octal și fișierul n-ar mai fi găsit
  const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=false', ...a], { cwd: loc, stdio: 'pipe', windowsHide: true }).toString();
  const dinGit = new Set();
  try {
    git('log', `--since=${de}T00:00:00`, '-E', '--invert-grep', '--grep=^(Repetiție: copia|Migrarea) din v1', '--name-only', '--format=', '--', ...cai)
      .split('\n').forEach((f) => f && dinGit.add(f));
    git('status', '--porcelain', '--untracked-files=all', '--', ...cai)
      .split('\n').forEach((l) => l && dinGit.add(l.slice(3).replace(/^"|"$/g, '')));
  } catch { /* loc fără Git */ }
  const toate = new Set([...dinGit, ...cuData.flatMap((z) => fisiere(loc, z))]);
  const { METODOLOGIE } = require('./harta');
  const ramase = [...toate].filter((f) => {
    // fișele, hărțile și pagina metodologiei nu sunt lucruri învățate: le scriu oamenii sau programul
    if (!f.endsWith('.md') || !fs.existsSync(path.join(loc, f)) || /(^|\/)(fisa|harta|README)\.md$/.test(f) || f === METODOLOGIE) return false;
    const d = /(\d{4}-\d{2}-\d{2})/.exec(path.basename(f));
    return d ? d[1] >= de : dinGit.has(f);
  });
  return { de, fisiere: ramase.sort() };
}

// Așezarea procesului de consolidare (somnul locului) într-un loc e în `nucleu/consolidare.js`.

module.exports = { fara, radacina, termeni, cauta, sertare, laPornire, preferinte, fireActive, verificaStare, ultimaConsolidare, deLaConsolidare };
