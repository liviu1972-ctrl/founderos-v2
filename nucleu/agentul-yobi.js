'use strict';
// Agentul Yobi, agentul sistemului organizațional (metodologia 1.4, §12; raportul 119): rolul prefabricat care vine cu
// orice organizație, cum asistentul vine cu omul. Pachetul lui, `sistem-organizational`, se face și se publică în locul
// pachetelor (rețeta 3), iar versiunea publicată vine cu programul, în `sabloane/pachete/sistem-organizational/`, ca
// `loc-nou.js --fel organizatie` și `instaleaza.js organizatie` să-l pună fără rețea și fără locul pachetelor (planul
// nivelului 2, „Rețeta 3, hotărârile arhitectului”). Locul pachetelor de pe calculator e sursă doar când are o versiune
// publicată mai nouă decât copia programului: e dezvoltarea pachetului, ca la conectorii care vin cu programul
// (`nucleu/conectori.js`, `sursaDe`). La egalitate rămâne copia programului, care e pe orice calculator.
//
// Id-ul rolului e `sistem-organizational`; până pe 1 dec. specificația îi spunea `metoda` (`ID_VECHI`), citit încă acolo
// unde contează (nivelul organizației).

const fs = require('fs');
const path = require('path');
const { parseaza } = require('./yaml');
const { cale } = require('./structura');

const PACHET_YOBI = 'sistem-organizational';
const ID_VECHI = 'metoda';
const eYobi = (id) => [PACHET_YOBI, ID_VECHI].includes(String(id || ''));

const versiuneaDin = (dir) => { try { return String(parseaza(fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8')).versiune || ''); } catch { return ''; } };

// De unde se pune agentul Yobi: { dir, versiune, deLa: 'program' | 'atelier' } sau null, când nu e nicăieri.
function sursa(radacinaFounderos) {
  const P = require('./pachete');
  const inclus = P.inclus(PACHET_YOBI);
  const vInclus = inclus ? versiuneaDin(inclus) : '';
  let atelier = null;
  if (radacinaFounderos) {
    const d = path.join(radacinaFounderos, 'organizatii', 'pachete', 'pachete', PACHET_YOBI);
    if (fs.existsSync(path.join(d, 'pachet.yaml'))) {
      let pub = [];
      try { pub = P.versiuni(d, PACHET_YOBI); } catch { pub = []; }
      if (pub.length) atelier = { dir: d, versiune: pub[pub.length - 1], deLa: 'atelier' };
    }
  }
  const program = inclus && /^\d+\.\d+\.\d+$/.test(vInclus) ? { dir: inclus, versiune: vInclus, deLa: 'program' } : null;
  if (!atelier || !program) return atelier || program;
  return P.comparaVersiuni(atelier.versiune, program.versiune) > 0 ? atelier : program;
}

// Pune agentul Yobi în organizația `loc`, pornit, cu `titular` (fondatorul) și onboardingul de făcut. Nu face commit și
// nu reface adaptorul: le face cine îl cheamă (`loc-nou.js` face commitul locului; `instaleaza.js` pe al lui).
// → { pus, era, versiune, deLa } ; `era`: rolul era deja în loc și n-a fost atins.
function pune(loc, { titular = null, radacinaFounderos = null, pornit = true } = {}) {
  if (fs.existsSync(path.join(loc, cale.fisa(PACHET_YOBI)))) return { pus: false, era: true };
  const s = sursa(radacinaFounderos);
  if (!s) return { pus: false, era: false };
  const { instaleazaRol } = require('./pachet-rol');
  if (s.deLa === 'program') {
    instaleazaRol({ pachet: s.dir, sursa: s.dir, loc, titular, pornit });
    return { pus: true, era: false, versiune: s.versiune, deLa: s.deLa };
  }
  const P = require('./pachete');
  const dir = P.scoateVersiunea(s.dir, PACHET_YOBI, s.versiune);
  try { instaleazaRol({ pachet: dir, sursa: s.dir, loc, titular, pornit }); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return { pus: true, era: false, versiune: s.versiune, deLa: s.deLa };
}

module.exports = { PACHET_YOBI, ID_VECHI, eYobi, sursa, pune };
