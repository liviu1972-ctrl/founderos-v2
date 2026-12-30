'use strict';
// Asistentul de sistem (metodologia 1.4 și 1.13, §12; raportul 119): rolul prefabricat care vine cu
// orice organizație, cum asistentul personal vine cu omul. Pachetul lui, `sistem-organizational`, se face și se publică în locul
// pachetelor (rețeta 3), iar versiunea publicată vine cu programul, în `sabloane/pachete/sistem-organizational/`, ca
// `loc-nou.js --fel organizatie` și `instaleaza.js organizatie` să-l pună fără rețea și fără locul pachetelor (planul
// nivelului 2, „Rețeta 3, hotărârile arhitectului”). Locul pachetelor de pe calculator e sursă doar când are o versiune
// publicată mai nouă decât copia programului: e dezvoltarea pachetului, ca la conectorii care vin cu programul
// (`nucleu/conectori.js`, `sursaDe`). La egalitate rămâne copia programului, care e pe orice calculator.
//
// Id-ul rolului e `sistem-organizational`; până pe 1 dec. specificația îi spunea `metoda` (`ID_VECHI`), citit încă acolo
// unde contează (nivelul organizației).
//
// Numele (Liviu, 30 dec.; §19, 167): canonic, „asistentul de sistem”; organizația îi poate da un personaj. Până atunci se
// numea „asistentul Yobi”, cu personajul „Yobi” venit din pachet, nu ales de cineva: scris încă într-o fișă, se citește ca
// lipsă. Numele vechi îl cheamă în continuare (`nucleu/numele.js`) și găsește ce s-a scris atunci (`nucleu/memorie.js`).

const fs = require('fs');
const path = require('path');
const { parseaza } = require('./yaml');
const { cale } = require('./structura');

const PACHET_SISTEM = 'sistem-organizational';
const ID_VECHI = 'metoda';
const eDeSistem = (id) => [PACHET_SISTEM, ID_VECHI].includes(String(id || ''));
const NUME = 'asistentul de sistem';
const PERSONAJ_VECHI = 'Yobi';
const NUME_VECHI = ['asistentul', 'agentul'].flatMap((x) => [`${x} ${PERSONAJ_VECHI}`, `${x} sistemului`, `${x} sistemului organizațional`]);
// Funcția din antet; una scrisă înainte de 30 dec. se spune cu numele de azi, și într-o fișă rămasă a organizației.
const FUNCTIE_VECHE = /^(agentul|asistentul) sistemului organizațional$/i;
const functia = (id, date) => { const f = String((date && date.functie) || '').trim(); return eDeSistem(id) && FUNCTIE_VECHE.test(f) ? 'Asistentul de sistem' : f; };
// Personajul ales, din antetul fișei rolului `id`, sau ''. „Yobi” e cel din pachet doar până la 0.2.0; de acolo încolo,
// scris în fișă, l-a ales cineva.
const dinainte = (date) => !/@(0\.([2-9]|\d\d)|[1-9])/.test(String((date && date.pachet) || ''));
const personajul = (id, date) => { const p = String((date && date.personaj) || '').trim(); return eDeSistem(id) && p === PERSONAJ_VECHI && dinainte(date) ? '' : p; };

const versiuneaDin = (dir) => { try { return String(parseaza(fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8')).versiune || ''); } catch { return ''; } };

// De unde se pune asistentul de sistem: { dir, versiune, deLa: 'program' | 'atelier' } sau null, când nu e nicăieri.
function sursa(radacinaFounderos) {
  const P = require('./pachete');
  const inclus = P.inclus(PACHET_SISTEM);
  const vInclus = inclus ? versiuneaDin(inclus) : '';
  let atelier = null;
  if (radacinaFounderos) {
    const d = path.join(radacinaFounderos, 'organizatii', 'pachete', 'pachete', PACHET_SISTEM);
    if (fs.existsSync(path.join(d, 'pachet.yaml'))) {
      let pub = [];
      try { pub = P.versiuni(d, PACHET_SISTEM); } catch { pub = []; }
      if (pub.length) atelier = { dir: d, versiune: pub[pub.length - 1], deLa: 'atelier' };
    }
  }
  const program = inclus && /^\d+\.\d+\.\d+$/.test(vInclus) ? { dir: inclus, versiune: vInclus, deLa: 'program' } : null;
  if (!atelier || !program) return atelier || program;
  return P.comparaVersiuni(atelier.versiune, program.versiune) > 0 ? atelier : program;
}

// Pune asistentul de sistem în organizația `loc`, pornit, cu `titular` (fondatorul) și onboardingul de făcut. Nu face commit și
// nu reface adaptorul: le face cine îl cheamă (`loc-nou.js` face commitul locului; `instaleaza.js` pe al lui).
// → { pus, era, versiune, deLa } ; `era`: rolul era deja în loc și n-a fost atins.
function pune(loc, { titular = null, radacinaFounderos = null, pornit = true } = {}) {
  if (fs.existsSync(path.join(loc, cale.fisa(PACHET_SISTEM)))) return { pus: false, era: true };
  const s = sursa(radacinaFounderos);
  if (!s) return { pus: false, era: false };
  const { instaleazaRol } = require('./pachet-rol');
  if (s.deLa === 'program') {
    instaleazaRol({ pachet: s.dir, sursa: s.dir, loc, titular, pornit });
    return { pus: true, era: false, versiune: s.versiune, deLa: s.deLa };
  }
  const P = require('./pachete');
  const dir = P.scoateVersiunea(s.dir, PACHET_SISTEM, s.versiune);
  try { instaleazaRol({ pachet: dir, sursa: s.dir, loc, titular, pornit }); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return { pus: true, era: false, versiune: s.versiune, deLa: s.deLa };
}

module.exports = { PACHET_SISTEM, ID_VECHI, eDeSistem, NUME, NUME_VECHI, PERSONAJ_VECHI, personajul, functia, sursa, pune };
