#!/usr/bin/env node
'use strict';
// Vocea omului (S37): sursele citite întâi, testul vocii, rezultatul în profilul din locul personal.
// Folosire (din orice loc; lucrează în locul personal al omului, sau în cel dat cu --loc):
//   node voce.js importa <folder cu emailuri> --adrese a@x.ro[,b@y.ro] [--categorii <fisier.json>] [--fara a@z.ro,domeniu.ro] [--fire 10]
//        citește .eml/.txt/.md, pune local corpusul (textele lui) și firele testului; spune amprenta și parolele găsite
//   node voce.js plan --de-la AAAA-LL-ZZ [...]      eșantionul pe vechime, pentru citirea printr-un conector (din v1)
//   node voce.js quiz pregateste [--categorie <c>]  alege 10 fire; asistentul primește doar mesajele primite
//   node voce.js quiz construieste                  după ce asistentul a scris raspunsuri-os-N.json
//   node voce.js quiz vedere | noteaza --text I --nota 1..5 | dezvaluie | tradare --text "…" | stare
//   node voce.js quiz scrie-voce                     rezultatul în cunoastere/profil/voce-detaliat.md
//   node voce.js sterge                              șterge corpusul și testul de pe calculator
// `--categorii`: { "adresa sau domeniul": "categoria" } (clienți, furnizori, echipa…); fără el, categoria e domeniul.

const fs = require('fs');
const path = require('path');
const voce = require('./nucleu/voce');
const q = require('./nucleu/quiz-voce');
const esantion = require('./nucleu/esantion');
const { cale, locPersonal } = require('./nucleu/structura');
const { parseaza } = require('./nucleu/yaml');

const json = (v) => process.stdout.write(`${JSON.stringify(v, null, 2)}\n`);

// Locul personal: cel dat, folderul curent dacă e personal, altfel cel de lângă organizații.
function personalDe(loc) {
  const yaml = path.join(loc, 'loc.yaml');
  if (fs.existsSync(yaml) && parseaza(fs.readFileSync(yaml, 'utf8')).fel === 'personal') return loc;
  return locPersonal(loc);
}

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const personal = personalDe(path.resolve(ia('--loc') || process.cwd()));
  const [comanda, ...rest] = argv;
  if (comanda === 'plan') return esantion.main(rest);
  if (comanda === 'importa') {
    const adrese = String(ia('--adrese') || '').split(',').map((a) => a.trim()).filter(Boolean);
    const fCat = ia('--categorii');
    const fire = ia('--fire');
    const fara = String(ia('--fara') || '').split(',').map((a) => a.trim()).filter(Boolean);
    const folder = argv[1];
    if (!folder) throw new Error('Folosire: node voce.js importa <folder cu emailuri> --adrese a@x.ro[,b@y.ro]');
    const categorii = fCat ? JSON.parse(fs.readFileSync(fCat, 'utf8')) : {};
    return json(voce.importa(personal, path.resolve(folder), { adrese, categorii, fara, fire: fire ? Number(fire) : undefined }));
  }
  if (comanda === 'sterge') return json({ sters: voce.sterge(personal), folder: voce.dirVoce(personal) });
  if (comanda === 'quiz') {
    const dir = path.join(voce.dirVoce(personal), 'quiz');
    const sub = rest[0];
    const categorie = ia('--categorie');
    const calup = ia('--calup');
    const text = ia('--text');
    const nota = ia('--nota');
    const ultimul = () => (calup ? Number(calup) : q.citesteStare(dir).calupuri.length);
    switch (sub) {
      case 'pregateste': return json(q.pregateste(dir, { categorie }));
      case 'construieste': {
        const nr = calup ? Number(calup) : q.citesteStare(dir).calupuri.find((c) => c.stare === 'asteapta-os')?.nr;
        const r = q.construieste(dir, nr);
        json(r);
        if (!r.valid) process.exitCode = 3;
        return undefined;
      }
      case 'vedere': return json(q.vedere(dir, ultimul()));
      case 'noteaza': return json(q.noteaza(dir, ultimul(), text, nota));
      case 'dezvaluie': return json(q.dezvaluie(dir, ultimul()));
      case 'tradare': return json(q.tradare(dir, ultimul(), text));
      case 'stare': return json(q.rezumat(q.citesteStare(dir)));
      case 'scrie-voce': return json(q.scrieVoce(dir, path.join(personal, cale.voceDetaliat())));
      default: throw new Error('quiz: pregateste | construieste | vedere | noteaza | dezvaluie | tradare | stare | scrie-voce');
    }
  }
  throw new Error('Folosire: node voce.js importa | plan | quiz | sterge (vezi antetul fișierului)');
}

try { main(process.argv.slice(2)); } catch (e) { console.error(`voce: ${e.message}`); process.exit(1); }
