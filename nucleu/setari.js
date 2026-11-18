'use strict';
// Setările omului în aplicații (§5): `personal\setari.yaml`, în locul personal al omului de la calculator, nu în browser
// și nu în organizație. Aceeași alegere în orice organizație și, prin Git-ul locului personal, pe orice calculator al
// omului. Scrierea comite doar fișierul setărilor, ca operațiile interfeței (pachetul 17). Setările de azi:
//  - `prima_pagina` (contractul 1.4, §13): vederea primei pagini în founderOS, `cerere` (implicită) sau `placi`;
//  - `vedere_proces` (contractul 1.5, schema procesului): pagina unui proces, `lista` (implicită) sau `schema`.

const fs = require('fs');
const path = require('path');
const { parseaza } = require('./yaml');
const { locPersonal } = require('./structura');

// Fiecare setare: valorile ei (prima e cea implicită) și rândul scris în fișier, cu explicația pentru om.
const SETARI = {
  prima_pagina: { valori: ['cerere', 'placi'], explicatie: 'prima pagină în founderOS: cerere (o cerere mare) sau placi (patru plăci)' },
  vedere_proces: { valori: ['lista', 'schema'], explicatie: 'pagina unui proces în founderOS: lista sau schema' },
};
const PRIMA_PAGINA = SETARI.prima_pagina.valori;
const VEDERE_PROCES = SETARI.vedere_proces.valori;
const FISIER = 'setari.yaml';
const NUME = { prima_pagina: 'prima pagină', vedere_proces: 'pagina procesului' };

const eroare = (cod, mesaj, camp) => Object.assign(new Error(mesaj), { cod, camp });
const caleSetari = (loc) => path.join(locPersonal(loc), FISIER);

// Toate setările, cu valorile implicite pentru ce lipsește sau e greșit.
function citeste(loc) {
  let d = {};
  try { d = parseaza(fs.readFileSync(caleSetari(loc), 'utf8')) || {}; } catch { d = {}; }
  return Object.fromEntries(Object.entries(SETARI).map(([k, s]) => [k, s.valori.includes(d[k]) ? d[k] : s.valori[0]]));
}

// Scrie una sau mai multe setări; întoarce setările de acum. Locul personal trebuie să existe (cine n-are loc personal
// nu are unde ține alegerea, deci rămâne la cea implicită).
function scrie(loc, cerute = {}) {
  const chei = Object.keys(cerute);
  if (!chei.length) throw eroare('validare', `Spune o setare: ${Object.keys(SETARI).join(', ')}.`, null);
  for (const k of chei) {
    if (!SETARI[k]) throw eroare('validare', `Setare necunoscută: „${k}”.`, k);
    if (!SETARI[k].valori.includes(cerute[k])) throw eroare('validare', `„${k}” e una dintre: ${SETARI[k].valori.join(', ')}.`, k);
  }
  const personal = locPersonal(loc);
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw eroare('indisponibil', 'Nu ai un loc personal pe acest calculator: alegerea nu are unde să se țină.', null);
  const acum = citeste(loc);
  if (chei.every((k) => acum[k] === cerute[k]) && fs.existsSync(caleSetari(loc))) return acum;
  let text = fs.existsSync(caleSetari(loc)) ? fs.readFileSync(caleSetari(loc), 'utf8') : '# Setările mele în aplicațiile founderOS (§5). Le scrie aplicația; se pot schimba și de mână.\n';
  for (const k of chei) {
    const rand = `${k}: ${cerute[k]}                # ${SETARI[k].explicatie}`;
    const re = new RegExp(`^${k}:.*$`, 'm');
    text = re.test(text) ? text.replace(re, rand) : `${text.replace(/\s*$/, '\n')}${rand}\n`;
  }
  fs.writeFileSync(caleSetari(loc), text);
  if (fs.existsSync(path.join(personal, '.git'))) {
    try { require('./sincronizare').salveazaCai(personal, `Setările: ${chei.map((k) => `${NUME[k]} „${cerute[k]}”`).join(', ')}`, [FISIER]); } catch { /* rămâne pentru salvarea următoare */ }
  }
  return citeste(loc);
}

module.exports = { citeste, scrie, SETARI, PRIMA_PAGINA, VEDERE_PROCES, FISIER };
