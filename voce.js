#!/usr/bin/env node
'use strict';
// Vocea omului (S37): sursele citite întâi, testul vocii, rezultatul în profilul din locul personal.
// Folosire (din orice loc; lucrează în locul personal al omului, sau în cel dat cu --loc):
//   node voce.js importa <folder cu emailuri> --adrese a@x.ro[,b@y.ro] [--categorii <fisier.json>] [--fara a@z.ro,domeniu.ro] [--fire 20]
//        citește .eml/.txt/.md, pune local corpusul (textele lui) și firele testului (implicit două calupuri, dacă
//        sunt destule; altfel unul); spune amprenta, parolele și caracterele invizibile găsite
//   node voce.js oameni alege --antete <fisier.json> | --folder <dir> --adrese … [--fara …] [--fara-whatsapp "…"]
//        vocea pe oameni: cei 5–10 cărora le scrie cel mai des (zilele de contact pe 24 de luni, email și WhatsApp);
//        `--antete`: [{ "data": "AAAA-LL-ZZ", "catre": "<antetul Către>" }], emailurile trimise, doar antetele
//   node voce.js oameni masoara                      cifrele pe oameni din textele citite (o fac singure și importurile)
//   node voce.js plan --de-la AAAA-LL-ZZ [...]      eșantionul pe vechime, pentru citirea printr-un conector (din v1);
//        după `oameni alege`, și cota pe oameni (până la 20 de emailuri recente de om)
//   node voce.js quiz pregateste [--categorie <c>]  alege 10 fire; asistentul primește doar mesajele primite
//   node voce.js quiz construieste [--corectii <fisier.json>]   după ce asistentul a scris raspunsuri-os-N.json;
//        corecturile, { "cuvântul greșit": "cel îndreptat" }, se aplică la fel tuturor textelor calupului
//   node voce.js quiz vedere | noteaza --text I --nota 1..5 | dezvaluie | tradare --text "…" | stare
//   node voce.js quiz scrie-voce                     rezultatul în cunoastere/profil/voce-detaliat.md
//   node voce.js sterge                              șterge corpusul și testul de pe calculator
//   node voce.js whatsapp inventar                   WhatsApp, doar din metadate: grupurile, conversațiile, orele
//   node voce.js whatsapp importa [--fara "<grup sau persoană>,…"]   doar mesajele omului, ca registru informal
//   node voce.js noteaza inventar --trimise-pe-ani "2007=60,2008=120"   ce știe doar asistentul, în cifre.yaml
//   node voce.js noteaza calendar --intalniri 148 --zile 90 [--de-la AAAA-LL-ZZ --pana-la AAAA-LL-ZZ]
//   node voce.js noteaza timp --zile 90 [--ore 190] "Clienți și oferte=32" "Atelierul=24" …
//   node voce.js noteaza citire --porneste | --gata [--sursa emailuri | whatsapp]   costul citirii, în tokeni, din
//        transcrierea sesiunii, pe surse (emailurile, calendarul și documentele; WhatsApp)
//   node voce.js noteaza cost --tokeni <n> [--minute <n>] [--sursa …]   costul spus de asistent, fără transcriere
// `--categorii`: { "adresa sau domeniul": "categoria" } (clienți, furnizori, echipa…); fără el, categoria e domeniul.
// Cifrele (emailurile citite, vocea măsurată, WhatsApp, calendarul, timpul, costul, testul vocii) le scriu doar aceste
// comenzi, în cunoastere/profil/cifre.yaml (nucleu/cifre.js); afirmațiile rămân în fișierele .md ale profilului.

const fs = require('fs');
const path = require('path');
const voce = require('./nucleu/voce');
const q = require('./nucleu/quiz-voce');
const esantion = require('./nucleu/esantion');
const cifre = require('./nucleu/cifre');
const { cale, locPersonal } = require('./nucleu/structura');
const { parseaza } = require('./nucleu/yaml');

// Rezumatul testului vocii, pentru cifre.yaml: scorul, titlul, notele cu autorul (după dezvăluire), fără texte.
function rezumatTest(stare) {
  const r = q.rezumat(stare);
  const gata = stare.calupuri.filter((c) => c.stare === 'dezvaluit');
  const u = gata[gata.length - 1] || null;
  return {
    calupuri: r.calupuri, pacalit: r.pacalit_mediu, titlu: r.titlu, media_ta: u ? u.scor.media_om : null, media_asistent: u ? u.scor.media_os : null,
    note: u ? u.itemi.map((i) => ({ nr: i.nr, nota: i.nota, autor: i.autor === 'om' ? 'tu' : 'asistent', categorie: i.categorie })) : [],
    tradari: stare.tradari.length,
  };
}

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
  if (comanda === 'plan') return esantion.main(rest, { oameni: require('./nucleu/voce-oameni').pentruPlan(personal) });
  if (comanda === 'oameni') {
    const VO = require('./nucleu/voce-oameni');
    if (rest[0] === 'masoara') return json(VO.masoara(personal) || { eroare: 'Oamenii nu sunt aleși încă: întâi `voce.js oameni alege`.' });
    if (rest[0] !== 'alege') throw new Error('oameni: alege [--antete <fisier.json> | --folder <dir>] --adrese … [--fara …] | masoara');
    const lista = (n) => String(ia(n) || '').split(',').map((a) => a.trim()).filter(Boolean);
    const fAntete = ia('--antete');
    const folder = ia('--folder');
    const arhiva = ia('--arhiva');
    return json(VO.alegeInLoc(personal, {
      antete: fAntete ? JSON.parse(fs.readFileSync(path.resolve(fAntete), 'utf8')) : null, folder: folder ? path.resolve(folder) : null,
      adrese: lista('--adrese'), fara: lista('--fara'), faraWhatsapp: lista('--fara-whatsapp'), arhiva: arhiva ? path.resolve(arhiva) : undefined,
    }));
  }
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
        // calupul care așteaptă; altfel ultimul, pentru o reconstruire cu corecturi (cât n-a primit note)
        const calupuri = q.citesteStare(dir).calupuri;
        const nr = calup ? Number(calup) : (calupuri.find((c) => c.stare === 'asteapta-os') || calupuri[calupuri.length - 1])?.nr;
        // corecturile de mână, din v1: { "amandoua": "amândouă", … }, aplicate la fel tuturor textelor calupului
        const fisierCorectii = ia('--corectii');
        const corectii = fisierCorectii ? JSON.parse(fs.readFileSync(path.resolve(fisierCorectii), 'utf8')) : {};
        const r = q.construieste(dir, nr, { corectii });
        json(r);
        if (!r.valid) process.exitCode = 3;
        return undefined;
      }
      case 'vedere': return json(q.vedere(dir, ultimul()));
      case 'noteaza': return json(q.noteaza(dir, ultimul(), text, nota));
      case 'dezvaluie': {
        const r = q.dezvaluie(dir, ultimul());
        cifre.scrie(personal, { test_vocii: rezumatTest(q.citesteStare(dir)) }, { inlocuieste: ['test_vocii'] });
        return json(r);
      }
      case 'tradare': return json(q.tradare(dir, ultimul(), text));
      case 'stare': return json(q.rezumat(q.citesteStare(dir)));
      case 'scrie-voce': {
        const r = q.scrieVoce(dir, path.join(personal, cale.voceDetaliat()));
        cifre.scrie(personal, { test_vocii: rezumatTest(q.citesteStare(dir)) }, { inlocuieste: ['test_vocii'] });
        return json(r);
      }
      default: throw new Error('quiz: pregateste | construieste | vedere | noteaza | dezvaluie | tradare | stare | scrie-voce');
    }
  }
  if (comanda === 'whatsapp') {
    const W = require('./nucleu/voce-whatsapp');
    const fisier = ia('--arhiva');
    const fara = ia('--fara');
    const o = fisier ? { fisier: path.resolve(fisier) } : {};
    if (rest[0] === 'inventar') return json(W.inventar(personal, o));
    if (rest[0] === 'importa') return json(W.importa(personal, { ...o, fara: fara ? [fara] : [] }));
    throw new Error('whatsapp: inventar | importa [--fara "<grup sau persoană>,…"]');
  }
  if (comanda === 'noteaza') {
    const o = {
      trimisePeAni: ia('--trimise-pe-ani'), intalniri: ia('--intalniri'), zile: ia('--zile'), ore: ia('--ore') ?? undefined,
      deLa: ia('--de-la') ?? undefined, panaLa: ia('--pana-la') ?? undefined, tokeni: ia('--tokeni'), minute: ia('--minute') ?? undefined,
      porneste: argv.includes('--porneste'), gata: argv.includes('--gata'), sursa: ia('--sursa') ?? undefined,
    };
    o.parti = argv.slice(2).filter((x) => !x.startsWith('--'));
    return json(cifre.noteaza(personal, rest[0], o));
  }
  throw new Error('Folosire: node voce.js importa | plan | quiz | sterge | whatsapp | noteaza (vezi antetul fișierului)');
}

try { main(process.argv.slice(2)); } catch (e) { console.error(`voce: ${e.message}`); process.exit(1); }
