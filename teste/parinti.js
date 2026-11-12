'use strict';
// Părinții la care trimit taskurile din teste: de la 12 nov. 2026, un task se leagă doar de un caz, o activitate,
// un proiect sau un livrabil care există (§7, „legături valide”). Locul primește cazurile procesului „Ofertare”
// și proiectele exemplului de referință, cât să existe.

const fs = require('fs');
const path = require('path');

const CAZURI = ['ofertare-20261112-ab12cd34', 'raport-lunar-2026-12-01', 'facturi-2026-12-01t09'];
const ACTIVITATI = ['calcul-pret', 'redactare', 'trimitere'];
const PROIECTE = { 'implementare-crm': ['lista-campuri', 'configurare', 'alt-livrabil'], 'site-nou': [] };

function scrie(loc, rel, text) {
  fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true });
  fs.writeFileSync(path.join(loc, rel), text);
}

module.exports = function parinti(loc) {
  for (const a of ACTIVITATI) scrie(loc, `operational/procese/ofertare/activitati/${a}.md`, `---\nid: ${a}\nrol: vanzari\n---\n`);
  scrie(loc, 'operational/procese/ofertare/proces.md', `---\nid: ofertare\ntitlu: "Ofertare"\nactivitati: [${ACTIVITATI.join(', ')}]\n---\n`);
  for (const c of CAZURI) scrie(loc, `operational/cazuri/2026/${c}.md`, `---\ntip: caz\nid: ${c}\nproces: ofertare\ntitlu: "${c}"\nstare: deschis\ndeschis_la: "2026-11-12T08:00:00Z"\n---\n`);
  for (const [p, livrabile] of Object.entries(PROIECTE)) {
    scrie(loc, `crestere/proiecte/${p}/proiect.md`, `---\ntip: proiect\nid: ${p}\ntitlu: "${p}"\nresponsabil: om:liviu\nstare: activ\n---\n`);
    for (const l of livrabile) scrie(loc, `crestere/proiecte/${p}/livrabile/${l}.md`, `---\ntip: livrabil\nid: ${l}\ntitlu: "${l}"\nstare: de_facut\n---\n`);
  }
  return loc;
};
