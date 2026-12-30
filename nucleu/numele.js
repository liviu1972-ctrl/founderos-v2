'use strict';
// Numele la care vine un asistent (metodologia 1.13, §12; specificația §7, „Numele rolurilor”; §19, 167). Un rol are un
// nume canonic, funcția („Asistentul de sistem”, „Calitate”), iar asistentul lui poate avea un personaj („ObiONE”) și
// alte nume la care răspunde (`raspunde_la`). Rolul e identitatea; personajul e doar felul în care e chemat și vorbește:
// drepturile, memoria și trimiterile merg pe id.
//
// Din v1 (`hooks/lib/identitate.js`, `rolDupaNume`; `tools/lib/vocea-personajelor.js`): compararea fără diacritice și fără
// semne, cel mult 8 nume în plus și regula că un nume care duce la două roluri nu duce nicăieri. N-am luat skin-urile și
// butoanele vocii (§21): vocea e un rând din fișă.

const LIMITE = { nume: 80, altele: 8 };
const cuvinte = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const cheie = (s) => cuvinte(s).join(' ');

// „asistentul de sistem”, „asistent sistem” și „sistem” spun același lucru: rămâne doar cuvântul care deosebește.
const DE_LEGATURA = new Set(['asistent', 'asistentul', 'asistenta', 'asistentului', 'asistentei', 'agent', 'agentul', 'agentului', 'rol', 'rolul', 'rolului', 'de', 'al', 'ai', 'ale', 'a']);
const miez = (s) => cuvinte(s).filter((c) => !DE_LEGATURA.has(c));
const cereAsistent = (s) => /^(asistent|agent)/.test(cuvinte(s)[0] || '');

// Numele în plus din fișă (`raspunde_la: [ObiWan, Kenobi]`), curate, fără dubluri.
function raspundeLa(date) {
  const l = date && date.raspunde_la;
  const vazute = new Set();
  return (Array.isArray(l) ? l : l == null || l === '' ? [] : [l]).map((x) => String(x).replace(/\s+/g, ' ').trim())
    .filter((x) => { const k = cheie(x); if (!k || vazute.has(k)) return false; vazute.add(k); return true; }).slice(0, LIMITE.altele);
}

// Rolul chemat cu `cine`, dintre `roluri` (`citesteRoluri`): { rol, intre }. Pe trepte, de la sigur la larg: id-ul,
// personajul și numele în plus, întregi; funcția; un cuvânt din personaj; „asistentul de <ceva din funcție>”. Prima
// treaptă care găsește hotărăște. Două roluri pe aceeași treaptă: `rol` null și amândouă în `intre`.
function rolulDupaNume(roluri, cine) {
  const k = cheie(cine);
  const nimic = { rol: null, intre: [] };
  if (!k) return nimic;
  const m = miez(cine);
  const D = require('./asistentul-de-sistem');
  const vechi = (r) => (D.eDeSistem(r.id) || D.eDeSistem(r.dir) ? D.NUME_VECHI : []);
  const trepte = [
    (r) => [r.id, r.dir, r.nume, ...(r.raspundeLa || [])].some((n) => cheie(n) === k),
    (r) => [r.functie, ...vechi(r)].some((n) => cheie(n) === k) || (m.length && r.functie && miez(r.functie).join(' ') === m.join(' ')),
    (r) => ` ${cheie(r.nume)} `.includes(` ${k} `),
    (r) => cereAsistent(cine) && m.length && m.every((c) => [...cuvinte(r.functie), ...cuvinte(r.id)].includes(c)),
  ];
  for (const treapta of trepte) {
    const gasite = roluri.filter(treapta);
    if (gasite.length === 1) return { rol: gasite[0], intre: gasite };
    if (gasite.length > 1) return { rol: null, intre: gasite };
  }
  return nimic;
}

// Funcția de spus lângă nume, sau '' când numele e chiar ea („asistentul de sistem”, fără personaj).
const functieDeSpus = (r) => (r.functie && cheie(r.functie) !== cheie(r.nume) ? r.functie : '');

// Cât se simte personajul (Liviu, 30 dec.: „ton of voice și puțin stilul de discuție, dar nu exagerat”). La asistenții
// organizației; la ai omului, vocea o alege omul, întreagă.
const DOZA = 'Vocea se simte puțin: dă tonul și ceva din stil, iar ce spui rămâne limpede și scurt. Mai mult, doar când o cere chiar `voce` din fișă, hotărâtă de administratorul organizației sau de gazda asistentului. Faptele, cifrele și erorile le spui drept, fără joc de rol și fără replici lungi din filme sau cărți.';

// Cum se numește un asistent al organizației care are personaj, pentru sertarele rolului; '' fără personaj.
function numeleSiVocea(r) {
  if (!r.personaj || r.faraAgent || String(r.id).startsWith('personal-')) return '';
  const f = functieDeSpus(r);
  const alte = r.raspundeLa || [];
  return `Te cheamă ${r.nume}${f ? `; numele canonic: ${f}` : ''}.${alte.length ? ` Vii și la: ${alte.join(', ')}.` : ''} ${DOZA}`;
}

// Ce e greșit în numele rolurilor unui loc: prea multe, prea lungi, sau același nume la două roluri.
function probleme(roluri, cale) {
  const pb = [];
  const ale = new Map();
  for (const r of roluri) {
    const l = Array.isArray(r.raspundeLaScris) ? r.raspundeLaScris : [];
    if (l.length > LIMITE.altele) pb.push(`${cale(r.dir)}: raspunde_la are ${l.length} nume; cel mult ${LIMITE.altele}`);
    for (const x of [r.personaj, ...l].filter(Boolean)) if (String(x).length > LIMITE.nume) pb.push(`${cale(r.dir)}: un nume de cel mult ${LIMITE.nume} de caractere: „${String(x).slice(0, 30)}…”`);
    if (r.faraAgent) continue;
    for (const k of new Set([r.personaj, ...(r.raspundeLa || [])].map(cheie).filter(Boolean))) {
      if (ale.has(k)) pb.push(`${cale(r.dir)}: „${k}” e și numele rolului „${ale.get(k)}”: cine îl cheamă nu ajunge la niciunul; schimbă unul`);
      else ale.set(k, r.id);
    }
  }
  return pb;
}

module.exports = { LIMITE, cheie, raspundeLa, rolulDupaNume, functieDeSpus, numeleSiVocea, DOZA, probleme };
