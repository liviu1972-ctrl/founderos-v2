#!/usr/bin/env node
'use strict';
// Jurnalul Operațional al unui loc, din linia de comandă: observațiile din execuție, ce a ieșit din ele și ședința Jurnalului.
// Folosire: node jurnal.js <comanda> [<id>] ['<json>'] [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const { jsonDin, FORMA } = require('./nucleu/intrare');
const j = require('./nucleu/jurnal');
const sed = require('./nucleu/sedinta');
const { omulDeAici } = require('./nucleu/om');

// Un rol personal scrie în organizație cu referința tehnică `asistent:<om>`, ca la taskuri.
function cine(de, om) {
  const m = /^(?:rol:personal-asistent|asistent:([a-z0-9-]+))$/.exec(de);
  return m ? `asistent:${m[1] || om}` : de;
}

const AJUTOR = `Jurnalul Operațional al locului founderOS. Răspunsul e JSON.

  adauga '<json>'                    { text, fel?: problema|blocaj|neconformitate|oportunitate, despre?, subiect?,
                                       vorbe?: [{ om, text }], alegeri?: [..], recomandare?, motiv? }
  adauga-la <id> '<json>'            o constatare nouă la o observație deschisă: { text, vorbe?, alegeri?, recomandare?, motiv? }
  lista                              observațiile noi, analizate și de discutat (cu --toate, și cele închise;
                                     cu --al <om>, doar cele de care se ocupă omul)
  analizeaza <id>                    observația a fost citită și cântărită: din „noua” devine „analizata”
  de-discutat <id>                   observația merge la următoarea ședință a Jurnalului (pentru un proiect sau schimbarea modelului)
  inchide <id> '<json>'              { urmare: ajustare|task|proiect|strategie|nimic, legatura?, lamurire? }
                                     sau, la o observație cu alegeri, { alegere: "<textul>" | <numărul ei> }, într-un pas
  cine <id>                          cine se ocupă de observație și cine o vede, de deasupra
  founderos --instalare <cale>       observațiile deschise despre programul founderOS („despre”: „founderos”) din toate
                                     locurile instalării (personal și organizatii\\*), pentru dezvoltare; doar citire

  sedinta incepe [<zona>] ['<json>'] începe ședința Jurnalului: { au_fost?: [<om>] }; arată ce e de discutat în zonă
  sedinta de-discutat [<zona>]       observațiile de discutat din zonă și de sub ea
  sedinta hotaraste <sedinta> <id> '<json>'
                                     { urmare?, legatura?, lamurire?, alegere?, hotarare? }; fără urmare și alegere,
                                     observația rămâne de discutat pentru ședința următoare
  sedinta incheie <sedinta> ['<json>'] { note? }: urma ședinței rămâne în memorie/decizii/, cum e
  sedinta lista                      ședințele locului

Aici se scrie ce s-a văzut în execuție și ar cere o schimbare: o problemă, un blocaj, o neconformitate, o oportunitate.
Procesele, activitățile și proiectele le schimbă oamenii; observația e felul în care un rol le spune ce a văzut.
„despre” e „proces:<id>”, „activitate:<proces>/<id>”, „subproces:<proces>/<id>”, „macroproces:<id>”, „caz:<id>”,
„strategie:<id>”, „proiect:<id>”, „livrabil:<proiect>/<id>” sau „rol:<id>”; fără el, e despre organizație.
Când omul spune „notează pentru founderOS: …”, observația e despre programul însuși: „despre”: „founderos”.
„subiect” dă numele observației (<zi>-<subiect>); fără el, se ia din primele cuvinte ale textului.
„urmare” spune ce a ieșit din observație; „legatura” e id-ul taskului sau al proiectului născut din ea.
Zona ședinței: organizatie, macroproces:<id>, proces:<id>, subproces:<proces>/<id>, strategie:<id> sau proiect:<id>.

${FORMA}
Cine scrie: "de" în JSON („om:<id>” sau „rol:<id>”, și pentru rolurile personale: „rol:personal-asistent”); implicit, omul de la calculator.`;

function main(argv) {
  // puntea spre dezvoltare (30 nov.): citește instalarea întreagă, nu un loc, deci nici omul locului
  if (argv[0] === 'founderos') {
    const iInst = argv.indexOf('--instalare');
    return j.despreFounderos(iInst >= 0 ? argv[iInst + 1] : null);
  }
  const iLoc = argv.indexOf('--loc');
  const loc = path.resolve(iLoc >= 0 ? argv.splice(iLoc, 2)[1] : process.cwd());
  const iAl = argv.indexOf('--al');
  const al = iAl >= 0 ? argv.splice(iAl, 2)[1] : null;
  const toateFlag = argv.includes('--toate');
  const [cmd, ...rest] = argv.filter((a) => a !== '--toate');
  const json = jsonDin(rest);
  const id = rest[0];
  const { om } = omulDeAici(loc);
  const A = { de: cine(json.de || `om:${om}`, om) };
  for (const k of ['de', 'sesiune', 'rol']) delete json[k];

  switch (cmd) {
    case 'adauga': return j.adauga(loc, json, A);
    case 'adauga-la': return j.adaugaLa(loc, id, json, A);
    case 'lista': {
      let lista = j.lista(loc, toateFlag ? {} : { stare: j.STARI_DESCHISE });
      if (al) lista = lista.filter((o) => j.cine(loc, o).seOcupa.oameni.includes(String(al).replace(/^om:/, '')));
      // un fișier din jurnal care nu se poate citi se spune, nu se sare în tăcere
      const stricate = j.ilizibile(loc);
      return stricate.length ? { observatii: lista, ilizibile: stricate } : lista;
    }
    case 'analizeaza': return j.analizeaza(loc, id, A);
    case 'de-discutat': return j.deDiscutat(loc, id, A);
    case 'inchide': return j.inchide(loc, id, json, A);
    case 'cine': return j.cine(loc, j.gaseste(loc, id));
    case 'sedinta': {
      const [sub, a, b] = rest;
      const zona = a && !a.startsWith('{') ? a : undefined;
      switch (sub) {
        case 'incepe': return sed.incepe(loc, { ...json, zona: zona || json.zona }, A);
        case 'de-discutat': return sed.deDiscutatIn(loc, zona);
        case 'hotaraste': return sed.hotaraste(loc, a, b, json, A);
        case 'incheie': return sed.incheie(loc, a, json, A);
        case 'lista': return sed.sedinte(loc);
        default: return null;
      }
    }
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
