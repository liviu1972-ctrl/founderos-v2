'use strict';
// Semnele locului (docs/memoria-agentilor.md §7): `roluri/<id>/biblioteca/semne.md`, ce folosește locul din cărți.
// Un semn e un rând citibil de program; tot ce nu e rând de semn (titluri, paragrafe, semnele scrise liber la
// onboarding) rămâne întocmai. Le pune și le întărește somnul (alt pachet); aici sunt doar citirea și scrierea.
//
//   - ssm-legea-319-2006#Articolul 7 · instruirea la angajare, pentru cei 12 oameni `×3 2026-11-30`
//   - nu ne privește: su-legea-481-2004#Capitolul IV: Protecția civilă · firma nu are adăpost `2026-11-23`
//
// Semnul: cartea (numele fișierului, fără `.md`), `#`, locul din ea (titlul articolului sau al capitolului, cum
// apare ca titlu în carte), ` · `, la ce îl folosește locul, apoi coada programului: de câte ori și când ultima oară;
// după caz ` · de reverificat`. Un semn fără coadă (scris de agent) e întărit o dată, fără dată.
// „Nu ne privește”: o parte mare a cărții (sau cartea întreagă, fără `#`) pe care locul nu o folosește, cu motivul.
//
//   citesteRand(rand)                       semnul sau null
//   scrieRand(semn)                         rândul (aruncă `cod: 'semn'` cu `probleme`)
//   citeste(loc, rol)                       { cale, exista, randuri, semne, nuNePrivesc }
//   puneSemn(loc, rol, { carte, titlu, text, zi })        semn nou sau, dacă locul are deja semn acolo, întărit
//   intaresteSemn(loc, rol, { carte, titlu }, zi)         numărul crește, data se mută; „de reverificat” se ia
//   puneNuNePriveste(loc, rol, { carte, titlu, text, zi })
//   marcheaza(loc, rol, alege)              pune „de reverificat” pe rândurile alese; le întoarce

const fs = require('fs');
const path = require('path');
const { ID, cale, ziLocala } = require('./structura');
const note = require('./note');

const FISIER = 'semne.md';
const caleSemne = (rol) => `${cale.biblioteca(rol)}/${FISIER}`;

// Titlurile comparate fără să conteze majusculele, diacriticele (ș cu virgulă sau cu sedilă) și spațiile.
const cheieTitlu = (t) => note.fara(note.textFinal(t));
const faraMd = (c) => String(c || '').replace(/\.md$/i, '');

// ---------- Rândul ----------

const COADA = /^(.*?)\s*`([^`]*)`\s*$/;
const NU = /^- nu ne prive[sșş]te:\s*/i;

// Coada e a programului: `×N AAAA-LL-ZZ`, oricare din ele, apoi după caz ` · de reverificat`. Un `…` de la capăt
// care nu are această formă e text.
function coada(rest) {
  const fara = { text: rest.trim(), intariri: null, ultima: null, deReverificat: false, coada: false };
  const m = COADA.exec(rest);
  if (!m) return fara;
  const o = { text: m[1].trim(), intariri: null, ultima: null, deReverificat: false, coada: true };
  const parti = m[2].split(' · ').map((x) => x.trim());
  for (let i = 0; i < parti.length; i++) {
    const p = parti[i];
    const cap = i === 0 && /^(?:×(\d+))?\s*(\d{4}-\d{2}-\d{2})?$/.exec(p);
    if (cap && p) { if (cap[1]) o.intariri = Number(cap[1]); if (cap[2]) { if (!note.eData(cap[2])) return fara; o.ultima = cap[2]; } } else if (note.fara(p) === 'de reverificat') o.deReverificat = true;
    else return fara;
  }
  return o;
}

// Un rând → { fel: 'semn' | 'nu-ne-priveste', carte, titlu, text, intariri, ultima, deReverificat, coada } sau null.
function citesteRand(rand) {
  const r = String(rand == null ? '' : rand).replace(/\r$/, '');
  const nu = NU.exec(r);
  const corp = nu ? r.slice(nu[0].length) : (/^- /.test(r) ? r.slice(2) : null);
  if (corp == null) return null;
  const i = corp.indexOf(' · ');
  if (i < 0) return null;
  const loc = corp.slice(0, i).trim();
  const m = /^([a-z0-9][a-z0-9-]*)(?:\.md)?(?:#(.+))?$/.exec(loc);
  if (!m || !ID.test(m[1])) return null;
  if (!nu && !m[2]) return null; // un semn arată un loc din carte; doar „nu ne privește” poate numi cartea întreagă
  const c = coada(corp.slice(i + 3));
  if (!c.text) return null;
  return { fel: nu ? 'nu-ne-priveste' : 'semn', carte: m[1], titlu: m[2] ? m[2].trim() : null, text: c.text,
    intariri: c.intariri || 1, ultima: c.ultima, deReverificat: c.deReverificat, coada: c.coada };
}

// Textul unui semn, pe un rând, fără „ · ” și fără „`”, care i-ar rupe forma.
const curat = (t) => note.textScris(t).replace(/`/g, "'").split(' · ').join(', ').replace(/\s{2,}/g, ' ').trim();

function probleme(s) {
  const pb = [];
  if (!s || typeof s !== 'object') return ['semnul lipsește'];
  if (!ID.test(faraMd(s.carte))) pb.push(`cartea „${s.carte || ''}” nu e numele unui fișier din bibliotecă`);
  const titlu = s.titlu == null ? '' : note.textFinal(s.titlu);
  if (s.fel !== 'nu-ne-priveste' && !titlu) pb.push('semnul nu spune locul din carte (titlul articolului sau al capitolului)');
  if (/`| · /.test(titlu)) pb.push(`titlul „${titlu}” are „\`” sau „ · ”`);
  const text = curat(s.text);
  if (!text) pb.push('semnul nu spune la ce îl folosește locul');
  if (text.length > note.MAX_TEXT) pb.push(`textul are ${text.length} de caractere, peste ${note.MAX_TEXT}`);
  if (s.intariri != null && !(Number.isInteger(s.intariri) && s.intariri >= 1)) pb.push(`întăririle („${s.intariri}”) sunt un număr întreg, de la 1`);
  if (s.ultima != null && !note.eData(s.ultima)) pb.push(`data („${s.ultima}”) nu e o zi`);
  return pb;
}

function scrieRand(s) {
  const pb = probleme(s);
  if (pb.length) throw Object.assign(new Error(`Semnul nu se poate scrie: ${pb.join('; ')}.`), { cod: 'semn', probleme: pb });
  const loc = `${faraMd(s.carte)}${s.titlu ? `#${note.textFinal(s.titlu)}` : ''}`;
  const cap = s.fel === 'nu-ne-priveste' ? (s.ultima || '') : `×${s.intariri || 1}${s.ultima ? ` ${s.ultima}` : ''}`;
  const tot = [cap, s.deReverificat ? 'de reverificat' : ''].filter(Boolean).join(' · ');
  return `- ${s.fel === 'nu-ne-priveste' ? 'nu ne privește: ' : ''}${loc} · ${curat(s.text)}${tot ? ` \`${tot}\`` : ''}`;
}

// ---------- Fișierul ----------

function citeste(loc, rol) {
  const rel = caleSemne(rol);
  let text = null;
  try { text = fs.readFileSync(path.join(loc, rel), 'utf8'); } catch { /* nu există încă */ }
  const t = text == null ? '' : text;
  const randuri = text == null ? [] : t.split(/\r?\n/);
  const toate = [];
  randuri.forEach((r, i) => { const s = citesteRand(r); if (s) toate.push({ ...s, rand: i }); });
  return { cale: rel, exista: text != null, eol: t.includes('\r\n') ? '\r\n' : '\n', randuri,
    semne: toate.filter((s) => s.fel === 'semn'), nuNePrivesc: toate.filter((s) => s.fel === 'nu-ne-priveste') };
}

function scrieFisier(loc, doc, randuri) {
  const r = [...randuri];
  while (r.length && r[r.length - 1] === '') r.pop();
  const abs = path.join(loc, doc.cale);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${r.join(doc.eol)}${doc.eol}`);
  fs.renameSync(tmp, abs);
}

const CAP = ['# Semnele locului', '', 'Ce folosește locul din cărți: un semn pe rând, cu cartea, locul din ea și la ce îl folosește. Somnul pune și întărește semnele din ce deschide asistentul.'];
const SECTIUNE_SEMNE = '## Semnele';
const SECTIUNE_NU = '## Ce nu privește locul';
const eNu = (r) => /^## Ce nu (ne )?prive[sșş]te/i.test(r);
// rândurile-loc ale unei secțiuni goale, din formular („_Niciun semn încă._”, „_Nimic încă._”)
const eGol = (r) => /^_(Niciun semn încă|Nimic încă)[^_\n]*_\s*$/.test(r);

// Unde intră un rând nou: după ultimul rând de același fel (al aceleiași cărți, întâi); altfel la capătul secțiunii
// lui (semnele înaintea „Ce nu privește”, „nu ne privește” în ea), făcută dacă lipsește. Rândul-loc al secțiunii
// goale pleacă; restul textului rămâne cum e.
function insereaza(doc, rand, s) {
  const randuri = doc.exista ? [...doc.randuri] : [...CAP, ''];
  const aceiasi = (s.fel === 'semn' ? doc.semne : doc.nuNePrivesc);
  const dupa = aceiasi.filter((x) => x.carte === s.carte).pop() || aceiasi[aceiasi.length - 1];
  if (dupa) { randuri.splice(dupa.rand + 1, 0, rand); return randuri; }
  const iNu = randuri.findIndex(eNu);
  let inceput;
  let sfarsit;
  if (s.fel === 'semn') {
    // ultima secțiune de dinaintea „Ce nu privește”, dacă are titlu `## `; altfel una nouă, „Semnele”
    const pana = iNu < 0 ? randuri.length : iNu;
    const iSec = randuri.slice(0, pana).map((r, i) => (/^## /.test(r) ? i : -1)).filter((i) => i >= 0).pop();
    if (iSec == null) {
      randuri.splice(pana, 0, ...(pana > 0 && randuri[pana - 1] !== '' ? [''] : []), SECTIUNE_SEMNE, '', '');
      inceput = randuri.indexOf(SECTIUNE_SEMNE);
    } else inceput = iSec;
  } else if (iNu < 0) {
    while (randuri.length && randuri[randuri.length - 1] === '') randuri.pop();
    randuri.push('', SECTIUNE_NU, '');
    inceput = randuri.length - 2;
  } else inceput = iNu;
  sfarsit = randuri.findIndex((r, i) => i > inceput && /^#{1,2} /.test(r));
  if (sfarsit < 0) sfarsit = randuri.length;
  const gol = randuri.findIndex((r, i) => i > inceput && i < sfarsit && eGol(r));
  if (gol >= 0) { randuri[gol] = rand; return randuri; }
  let unde = sfarsit;
  while (unde - 1 > inceput && randuri[unde - 1] === '') unde--;
  const ins = [];
  if (randuri[unde - 1] !== undefined && !/^\s*[-*]\s/.test(randuri[unde - 1])) ins.push('');
  ins.push(rand);
  if (unde < randuri.length && randuri[unde] !== '') ins.push('');
  randuri.splice(unde, 0, ...ins);
  return randuri;
}

const acelasiLoc = (a, b) => a.carte === faraMd(b.carte) && cheieTitlu(a.titlu || '') === cheieTitlu(b.titlu || '');

// Cartea trebuie să fie în biblioteca rolului, iar titlul unul din titlurile ei; se întoarce titlul cum e scris în
// carte. Locul din carte îl numește modelul, deci programul îl verifică (§1.7).
function titluCarte(loc, rol, carte, titlu) {
  const lista = require('./biblioteca').titluriCarte(path.join(loc, cale.biblioteca(rol), `${faraMd(carte)}.md`));
  if (!lista) throw Object.assign(new Error(`Cartea „${faraMd(carte)}” nu e în biblioteca rolului ${rol}.`), { cod: 'semn', probleme: ['cartea nu e în bibliotecă'] });
  if (titlu == null) return null;
  const gasit = lista.find((t) => cheieTitlu(t) === cheieTitlu(titlu));
  if (!gasit) throw Object.assign(new Error(`Cartea „${faraMd(carte)}” nu are titlul „${titlu}”.`), { cod: 'semn', probleme: ['titlul nu e în carte'] });
  return gasit;
}

// Pune un semn; dacă locul are deja un semn pe același loc din carte, îl întărește. Cartea și titlul se verifică în
// bibliotecă, iar titlul se scrie cum e în carte. Întoarce { semn, nou }.
function puneSemn(loc, rol, { carte, titlu, text, zi = ziLocala() }) {
  if (titlu == null || !String(titlu).trim()) throw Object.assign(new Error('Semnul nu spune locul din carte.'), { cod: 'semn', probleme: ['titlul lipsește'] });
  const titluCurat = titluCarte(loc, rol, carte, titlu);
  const doc = citeste(loc, rol);
  if (doc.semne.some((x) => acelasiLoc(x, { carte, titlu: titluCurat }))) return { semn: intaresteSemn(loc, rol, { carte, titlu: titluCurat }, zi), nou: false };
  const s = { fel: 'semn', carte: faraMd(carte), titlu: titluCurat, text, intariri: 1, ultima: zi, deReverificat: false };
  const rand = scrieRand(s);
  scrieFisier(loc, doc, insereaza(doc, rand, s));
  return { semn: citesteRand(rand), nou: true };
}

// Întărește semnul de pe locul dat: numărul crește, data devine `zi`. Agentul a deschis din nou locul, deci l-a citit
// cum e acum: „de reverificat” se ia. Fără semn acolo, null.
function intaresteSemn(loc, rol, { carte, titlu }, zi = ziLocala()) {
  const doc = citeste(loc, rol);
  const s = doc.semne.find((x) => acelasiLoc(x, { carte, titlu }));
  if (!s) return null;
  const nou = { ...s, intariri: (s.intariri || 1) + 1, ultima: zi, deReverificat: false };
  const randuri = [...doc.randuri];
  randuri[s.rand] = scrieRand(nou);
  scrieFisier(loc, doc, randuri);
  return citesteRand(randuri[s.rand]);
}

function puneNuNePriveste(loc, rol, { carte, titlu = null, text, zi = ziLocala() }) {
  const titluCurat = titluCarte(loc, rol, carte, titlu);
  const doc = citeste(loc, rol);
  const vechi = doc.nuNePrivesc.find((x) => acelasiLoc(x, { carte, titlu: titluCurat }));
  const s = { fel: 'nu-ne-priveste', carte: faraMd(carte), titlu: titluCurat, text, ultima: zi, deReverificat: false };
  const rand = scrieRand(s);
  if (vechi) { const r = [...doc.randuri]; r[vechi.rand] = rand; scrieFisier(loc, doc, r); return { semn: citesteRand(rand), nou: false }; }
  scrieFisier(loc, doc, insereaza(doc, rand, s));
  return { semn: citesteRand(rand), nou: true };
}

// Pune „de reverificat” pe rândurile (semne și „nu ne privește”) alese de `alege(semn)`; le întoarce pe cele marcate acum.
function marcheaza(loc, rol, alege) {
  const doc = citeste(loc, rol);
  const alese = [...doc.semne, ...doc.nuNePrivesc].filter((s) => !s.deReverificat && alege(s));
  if (!alese.length) return [];
  const randuri = [...doc.randuri];
  for (const s of alese) randuri[s.rand] = scrieRand({ ...s, deReverificat: true });
  scrieFisier(loc, doc, randuri);
  return alese.map(({ rand: _r, ...s }) => ({ ...s, deReverificat: true }));
}

module.exports = { FISIER, caleSemne, cheieTitlu, citesteRand, scrieRand, probleme, citeste, puneSemn, intaresteSemn, puneNuNePriveste, marcheaza };
