#!/usr/bin/env node
'use strict';
// Cazurile unui loc, din linia de comandă: execuțiile proceselor. Biblioteca: nucleu/cazuri.js.
// Folosire: node caz.js <comanda> [<id>] ['<json>'] [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const { jsonDin, FORMA } = require('./nucleu/intrare');
const c = require('./nucleu/cazuri');
const t = require('./nucleu/taskuri');
const { omulDeAici } = require('./nucleu/om');

// Un rol personal scrie în organizație cu referința tehnică `asistent:<om>`, ca la taskuri.
function cine(de, om) {
  const m = /^(?:rol:personal-asistent|asistent:([a-z0-9-]+))$/.exec(de);
  return m ? `asistent:${m[1] || om}` : de;
}

const AJUTOR = `Cazurile locului founderOS. Răspunsul e JSON.

  deschide <proces> '<json>'         { titlu, context?, prin?, inAfara? }   scrie cazul și creează taskul primei activități (fără activități, fără task)
                                     „prin”: id-ul declanșatorului (declansatoare ale procesului), când omul îl spune
  lista                              cazurile deschise, cu taskurile lor deschise (cu --toate, și cele închise sau anulate)
  arata <id>                         cazul, cu taskurile lui pe scurt
  inchide <id> '<json>'              { rezultat }   îl închide omul înainte de capăt, cu rezultatul lui
  anuleaza <id> '<json>'             { explicatie }   taskurile deschise ale cazului se anulează cu aceeași explicație
  in-afara <id> '<json>'             { raspuns: "trecut" | "ramane" | null, adresa? }   răspunsul responsabilului procesului
                                     la un caz lucrat în afara sistemului echipei (doar un om); null anulează răspunsul

Un caz e execuția unui proces. Înaintează singur: când taskul unei activități se încheie cu „reusita” (task.js incheie),
apare taskul activității următoare, iar după ultima cazul se închide cu rezultatul ei. Un task încheiat altfel nu duce
cazul mai departe: rămâne deschis până îl închide sau îl anulează un om.
Un proces fără activități primește cazuri fără niciun task: taskurile le pune omul (task.js creeaza, cu „caz”), doar
membrilor organizației. Un asemenea caz nu se închide singur: la ultimul task închis, răspunsul are „ultimulTask”, iar
omul îl închide cu caz.js inchide. La un proces ținut în alt sistem de lucru, cazul se deschide aici doar cu
"inAfara": true (lucrat în afara sistemului; responsabilul procesului îl vede și răspunde cu in-afara).
Un subproces se aplică doar dacă o spune cine încheie taskul dinaintea lui: task.js incheie … "subprocese": ["<id>"].
Un proces chemat (procese_chemate) își deschide singur cazul, iar cel de aici îl așteaptă („chemate”, „asteapta”): când acela se
încheie cu rezultat, apare taskul următor de aici; fără rezultat, un task de hotărâre. Cazul chemat spune din ce caz („chemat_din”).

${FORMA}
Cine scrie: "de" în JSON („om:<id>” sau „rol:<id>”, și pentru rolurile personale: „rol:personal-asistent”); implicit, omul de la calculator.`;

const scurt = (x) => ({ id: x.id, titlu: x.titlu, activitate: x.activitate, stare: x.stare, rezultat: x.rezultat, responsabil: x.responsabil, termen: x.termen, versiune: x.versiune });
const DESCHISE = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];

// Cazul cu taskurile lui pe scurt: întâi ale activităților, în ordinea ștafetei, apoi cele puse de om în caz.
function cuTaskuri(loc, C) {
  const loc_ = (x) => (C.taskuri.includes(x.id) ? C.taskuri.indexOf(x.id) : C.taskuri.length);
  const ale = t.toate(loc).filter((x) => x.caz === C.id && !x.cos).sort((a, b) => loc_(a) - loc_(b) || String(a.creataLa).localeCompare(String(b.creataLa)));
  return { ...C, materiale: materiale(C), taskuri: ale.map(scurt) };
}
// Folderul materialelor unui caz, lângă el (§7): `operational/cazuri/<an>/<caz>/`.
const materiale = (C) => (C.cale ? `${String(C.cale).replace(/\\/g, '/').replace(/\.md$/, '')}/` : null);

function main(argv) {
  const loc = require('./nucleu/structura').loculComenzii(argv);
  const toateFlag = argv.includes('--toate');
  const [cmd, ...rest] = argv.filter((a) => a !== '--toate');
  const json = jsonDin(rest);
  const id = rest[0];
  const { om } = omulDeAici(loc);
  const A = { de: cine(json.de || `om:${om}`, om), client: process.env.CLAUDECODE ? 'claude' : 'chat', sesiune: json.sesiune || null, rol: json.rol || null };
  for (const k of ['de', 'sesiune', 'rol']) delete json[k];

  switch (cmd) {
    case 'deschide': {
      const r = c.deschide(loc, { proces: id, titlu: json.titlu, context: json.context, inAfara: json.inAfara === true, prin: json.prin }, A);
      return { caz: r.caz, task: r.task ? scurt(r.task) : null };
    }
    case 'lista': {
      const taskuri = t.toate(loc).filter((x) => x.caz && !x.cos && DESCHISE.includes(x.stare));
      const lista = c.toate(loc).filter((x) => toateFlag || x.stare === 'deschis').sort((a, b) => String(a.deschis_la).localeCompare(String(b.deschis_la))).map((x) => ({
        id: x.id, proces: x.proces, titlu: x.titlu, stare: x.stare, declansator: x.declansator, deschis_de: x.deschis_de, deschis_la: x.deschis_la, materiale: materiale(x),
        ...(x.stare === 'deschis' && c.asteptata(x) ? { asteapta: { proces: c.asteptata(x).proces, caz: c.asteptata(x).caz } } : {}),
        taskuri_deschise: taskuri.filter((y) => y.caz === x.id).map((y) => ({ id: y.id, activitate: y.activitate, responsabil: y.responsabil, termen: y.termen })),
      }));
      // un fișier de caz care nu se poate citi se spune, nu se sare în tăcere
      const stricate = c.ilizibile(loc);
      return stricate.length ? { cazuri: lista, ilizibile: stricate } : lista;
    }
    case 'arata': return cuTaskuri(loc, c.gaseste(loc, id));
    case 'inchide': return cuTaskuri(loc, c.inchide(loc, id, json, A));
    case 'anuleaza': return cuTaskuri(loc, c.anuleaza(loc, id, json, A));
    case 'in-afara': return cuTaskuri(loc, c.raspundeInAfara(loc, id, { raspuns: json.raspuns === undefined ? null : json.raspuns, adresa: json.adresa }, A));
    default: return null;
  }
}

if (require.main === module) {
  try {
    const r = main(process.argv.slice(2));
    if (r === null) { console.log(AJUTOR); process.exit(process.argv[2] && process.argv[2] !== 'ajutor' ? 1 : 0); }
    console.log(JSON.stringify(r, null, 2));
  } catch (e) {
    console.log(JSON.stringify({ eroare: e.cod || 'eroare', mesaj: e.message }, null, 2));
    process.exit(1);
  }
}

module.exports = { main };
