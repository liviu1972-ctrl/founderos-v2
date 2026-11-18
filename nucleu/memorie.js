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
const { cale, dateLoc } = require('./structura');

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

// Aliasurile locului (`aliases` și `roluri` din `cunoastere/aliasuri.yaml`, ca în v1) și, pe fiecare rol, id-ul și
// personajul din fișă: oricare formă găsește toate formele.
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
    const forme = [d, date.personaj, date.nume].filter(Boolean).map(String);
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
// rolurile, standardele proceselor și ale proiectelor, modelul, Jurnalul Operațional, cunoașterea, starea și notele
// sesiunilor, la urmă conversațiile. Execuția (taskurile și cazurile) nu se caută aici: se citește cu comenzile ei.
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
  ['cunoastere', (loc) => fisiere(loc, cale.cunoastere())],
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
// Semnul v2 e `inlocuita_de:` sau `retrasa:` în frontmatter; se citesc și cele din v1 (`superseded_by`, `lifecycle`).
function stareaNotei(text) {
  const cap = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!cap) return null;
  const camp = (...nume) => { const m = new RegExp(`^(?:${nume.join('|')}):[ \\t]*["']?([^"'\\r\\n]+)`, 'm').exec(cap[1]); return m ? m[1].trim() : null; };
  const de = camp('inlocuita_de', 'superseded_by');
  const ciclu = camp('lifecycle');
  if (de || ciclu === 'superseded') return { fel: 'inlocuita', de };
  if (camp('retrasa', 'retracted_at') || ciclu === 'retracted') return { fel: 'retrasa', de: null };
  return null;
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
function cauta(loc, intrebare, { max = 30, peZona = 4, zona: doar = null } = {}) {
  const t = termeni(intrebare, loc);
  if (!t.length) return { termeni: [], rezultate: [], ramase: {} };
  const prag = Math.max(1, Math.ceil(t.length / 2));
  const peZone = [];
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
      const gasite = nume.slice();
      const randuri = [];
      text.split('\n').forEach((r, i) => {
        const a = are(curat(r));
        const potriviri = a.filter(Boolean).length;
        if (!potriviri) return;
        a.forEach((x, k) => { if (x) gasite[k] = true; });
        randuri.push({ rand: i + 1, potriviri, text: fragment(r, t) });
      });
      const cuvinte = gasite.filter(Boolean).length;
      if (cuvinte >= prag && randuri.length) {
        randuri.sort((a, b) => b.potriviri - a.potriviri || a.rand - b.rand);
        dinZona.push({ zona, ordine, fisier: rel, data: dataSursei(rel, text), stare: stareaNotei(text), cuvinte, din: t.length, inTitlu, potriviri: randuri[0].potriviri, randuri: randuri.slice(0, 3) });
      }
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
  return { termeni: t.map((g) => g.join('/')), rezultate, ramase };
}

// ---------- Sertarele rolului (§9) ----------

const unix = (p) => p.split(path.sep).join('/');
const MARGINE_CAIET = 12000;

// Ce are în față un rol când lucrează: fișa, caietul întreg și, dacă se dă procesul sau proiectul, standardul lui;
// la proces, și activitățile de care răspunde rolul, cu felul de lucru al fiecăreia.
// Un singur text, ca responsabilul discuției să nu depindă de câte fișiere își amintește modelul să deschidă.
// Rolul se dă cu id-ul, folderul sau personajul; un rol personal se caută și în locul personal al omului.
function sertare(loc, cine, { proces = null, proiect = null, personal = null } = {}) {
  const { citesteRoluri } = require('./harta');
  const la = (s) => fara(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const gaseste = (l) => {
    if (!l || !fs.existsSync(l)) return null;
    const toate = citesteRoluri(l).filter((x) => !x.pregatit);
    const r = toate.find((x) => [x.id, x.dir, x.nume].some((n) => la(n) === la(cine))) || toate.find((x) => la(cine) && ` ${la(x.nume)} `.includes(` ${la(cine)} `));
    return r ? { rol: r, baza: l } : null;
  };
  const gasit = gaseste(loc) || (personal && path.resolve(personal) !== path.resolve(loc) ? gaseste(personal) : null);
  if (!gasit) return null;
  const { rol, baza } = gasit;
  const inLoc = (r) => (baza === loc ? r : unix(path.join(baza, r)));
  const bucati = [];
  const pune = (titlu, rel, b = baza) => {
    const p = path.join(b, rel);
    if (fs.existsSync(p) && fs.readFileSync(p, 'utf8').trim()) bucati.push({ titlu, fisier: b === loc ? rel : unix(p), text: fs.readFileSync(p, 'utf8').trim() });
  };
  pune('Fișa', cale.fisa(rol.dir));
  const inainte = bucati.length;
  // ce a scos consolidarea din caiet (`caiet/istoric/`) rămâne în căutare, dar nu mai stă în fața rolului
  for (const rel of [cale.caiet(rol.dir), ...fisiere(baza, cale.dirCaiet(rol.dir)).filter((f) => !f.includes('/caiet/istoric/'))]) pune('Caietul', rel);
  const caiet = bucati.slice(inainte).reduce((n, b) => n + b.text.length, 0);
  // al doilea sertar: standardul procesului sau al proiectului la care se lucrează
  const alDoilea = proces ? 'Standardul procesului' : proiect ? 'Standardul proiectului' : null;
  if (proces) pune(alDoilea, cale.standardProces(proces), loc);
  else if (proiect) pune(alDoilea, cale.standardProiect(proiect), loc);
  const cap = [`# ${rol.nume}${rol.functie ? `, ${rol.functie}` : ''}: fișa, caietul${alDoilea ? ` și ${alDoilea.toLowerCase()}` : ''}`];
  // un rol fără agent e doar al omului: fișa lui spune titularul și de ce se ocupă, iar treaba e a titularului
  if (rol.faraAgent) cap.push(`Rolul e fără agent: treaba e a ${(rol.titulari || []).length > 1 ? 'titularilor' : 'titularului'}${(rol.titulari || []).length ? ` (${rol.titulari.map((t) => `\`${t}\``).join(', ')})` : ''}. Nu lucrezi cu priceperea lui; îi spui omului a cui e treaba.`);
  // Ce are rolul de făcut înainte de altă treabă stă primul, aici, unde își deschide sertarele: harta încărcată
  // la pornire poate fi cea de dinaintea aducerii la zi, deci semnul din ea nu ajunge singur (probă, 11 nov.).
  if (rol.onboarding) cap.push(`**Înainte de altă treabă:** onboardingul nu e făcut. Începi cu \`${inLoc(`${cale.indrumari(rol.dir)}/onboarding.md`)}\`; la o întrebare urgentă răspunzi întâi la ea.`);
  // și în timpul onboardingului, când pachetul a adus schimbări peste formularele deja începute (§7, 04c)
  if (rol.schimbari) cap.push(`**Înainte de altă treabă:** pachetul tău a adus schimbări. Citești intrările noi din \`${inLoc(cale.schimbariRol(rol.dir))}\` și faci pașii din \`${inLoc(`${cale.indrumari(rol.dir)}/schimbari.md`)}\`: ce privește locul, ce se recalculează sau se mută, ce îi spui omului. La sfârșit scoți \`schimbari: de-citit\` din antetul fișei.`);
  if (bucati.length === inainte) cap.push(`Caietul e gol: ce înveți despre meserie scrii în \`${inLoc(cale.caiet(rol.dir))}\`.`);
  if (caiet > MARGINE_CAIET) cap.push(`Caietul are ${caiet} de caractere, peste marginea de ${MARGINE_CAIET}: e de strâns la consolidare.`);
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
  return { rol: rol.id, caiet, text: `${cap.join('\n\n')}\n\n${bucati.map((b) => `## ${b.titlu}: \`${b.fisier}\`\n\n${b.text}`).join('\n\n')}\n` };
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
  const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=false', ...a], { cwd: loc, stdio: 'pipe' }).toString();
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

// Consolidarea e un proces al programului (§9): declanșator pe timp, săptămânal, noaptea, cu o singură activitate
// autonomă, a rolului care ține cunoașterea. Șablonul lui stă în program; instalarea îl pune în locul lui din
// Sistemul Operațional, cu rolul și gazda completate. Îl pornește ceasul.
const PROCES = path.join(__dirname, '..', 'sabloane', 'procese', 'consolidare');

function instaleazaConsolidarea(loc, rol) {
  if (!rol || !fs.existsSync(path.join(loc, cale.fisa(rol)))) throw new Error(`Rolul „${rol}” nu are fișă în ${loc}.`);
  // Gazda (contul și calculatorul pe care rulează): pentru un rol personal, omul lui; altfel organizația,
  // adică administratorul agenților.
  const gazda = /^personal-/.test(rol) ? String(dateLoc(loc).admin_agenti || 'organizatie') : 'organizatie';
  const pune = (sursa, rel) => {
    const text = fs.readFileSync(path.join(PROCES, sursa), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => ({ rol, gazda }[k] || m));
    fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true });
    fs.writeFileSync(path.join(loc, rel), text);
    return rel;
  };
  return { proces: pune('proces.md', cale.proces('consolidare')), activitate: pune('activitati/consolidare.md', cale.activitate('consolidare', 'consolidare')) };
}

// Rolul care ține cunoașterea: într-o organizație, cel cu id-ul `knowledge` sau `cunoastere`; în locul personal, asistentul.
function rolulCunoasterii(loc, fel) {
  const ids = fel === 'personal' ? ['personal-asistent'] : ['knowledge', 'cunoastere'];
  return ids.find((id) => fs.existsSync(path.join(loc, cale.fisa(id)))) || null;
}

module.exports = { instaleazaConsolidarea, rolulCunoasterii, fara, radacina, termeni, cauta, sertare, preferinte, fireActive, verificaStare, ultimaConsolidare, deLaConsolidare };
