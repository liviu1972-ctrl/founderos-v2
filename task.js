#!/usr/bin/env node
'use strict';
// Taskurile unui loc, din linia de comandă: așa lucrează modelul cu ele din chat.
// Folosire: node task.js <comanda> [<id>] ['<json>'] [--loc <cale>]   (implicit: folderul curent)

const fs = require('fs');
const path = require('path');
const { jsonDin, FORMA } = require('./nucleu/intrare');
const t = require('./nucleu/taskuri');
const { omulDeAici } = require('./nucleu/om');
const { locPersonal, cale } = require('./nucleu/structura');
const { frontmatter } = require('./nucleu/yaml');

// Un rol personal (§7) scrie în taskul organizației cu referința tehnică `asistent:<om>` și semnează cu `semneaza` din fișă.
function cine(loc, de, om) {
  const m = /^(?:rol:personal-([a-z0-9-]+)|asistent:([a-z0-9-]+))$/.exec(de);
  if (!m) return { de };
  const functie = m[1] || 'asistent';
  const fisa = path.join(locPersonal(loc), cale.fisa(`personal-${functie}`));
  const date = fs.existsSync(fisa) ? frontmatter(fs.readFileSync(fisa, 'utf8')).date : {};
  return { de: functie === 'asistent' ? `asistent:${m[2] || om}` : de, semnatura: date.semneaza || date.personaj || null };
}

const AJUTOR = `Taskurile locului founderOS. Răspunsul e JSON.

  lista                              taskurile deschise (cu --toate, și cele închise)
  arata <id>                         un task întreg
  creeaza '<json>'                   { titlu, responsabil, caz?, activitate?, proiect?, livrabil?, descriere?, pasi?: [text], termen?, solicitant?, creare? }
  modifica <id> '<json>'             { versiune, <câmp>: <valoare>, ... }   de ex. stare, termen, responsabil, proiect, livrabil
  pas <id> '<json>'                  { versiune, text, executant? }   pas nou; cu „pas” (id-ul lui): { versiune, pas, text? } îl corectează, { versiune, pas, sterge: true } îl scoate
  bifeaza <id> '<json>'              { versiune, pas, gata?: true }
  comenteaza <id> '<json>'           { text, mentiuni?: ["om:x"] }
  contribuie <id> '<json>'           { rezumat, stare?: gata|partiala|blocata, pas? }
  incheie <id> '<json>'              { versiune, rezultat: reusita|nereusita|anulata, explicatie, subprocese?: [id] }   explicația e obligatorie, în afară de reușită

Un task ține de un caz (cu „activitate”), de un proiect (cu „livrabil”) sau de nimic; „caz” și „proiect” nu se pun amândouă.
„activitate” cere „caz”, iar „livrabil” cere „proiect”. Toate patru se pot schimba cu modifica (null le scoate); fișierul taskului nu se mută.
Un task închis se redeschide cu modifica și o stare deschisă (de_facut, in_lucru). Starea „asteapta” cere și „motiv”.
La un task al unui caz, încheiat cu „reusita”, răspunsul are și „urmator” (taskul activității următoare sau null) și „cazInchis”.
„subprocese” spune ce subprocese ale procesului se aplică de aici înainte în acest caz.

${FORMA}
Cine scrie: "de" în JSON („om:<id>” sau „rol:<id>”, și pentru rolurile personale: „rol:personal-asistent”); implicit, omul de la calculator.
„versiune” e cea citită: dacă taskul s-a schimbat între timp, comanda refuză și arată taskul actual.
„creare” e o cheie a cererii: aceeași cheie, reluată, întoarce același task, nu unul nou.`;

function main(argv) {
  const iLoc = argv.indexOf('--loc');
  const loc = path.resolve(iLoc >= 0 ? argv.splice(iLoc, 2)[1] : process.cwd());
  const toateFlag = argv.includes('--toate');
  const [cmd, ...rest] = argv.filter((a) => a !== '--toate');
  const json = jsonDin(rest);
  const id = rest[0];
  const { om } = omulDeAici(loc);
  const A = { ...cine(loc, json.de || `om:${om}`, om), client: process.env.CLAUDECODE ? 'claude' : 'chat', sesiune: json.sesiune || null, rol: json.rol || null };
  for (const k of ['de', 'sesiune', 'rol']) delete json[k];

  switch (cmd) {
    case 'lista': {
      const lista = t.toate(loc)
        .filter((x) => toateFlag || !['incheiata', 'anulata'].includes(x.stare))
        .filter((x) => !x.cos)
        .map((x) => ({ id: x.id, titlu: x.titlu, caz: x.caz, activitate: x.activitate, proiect: x.proiect, livrabil: x.livrabil, stare: x.stare, responsabil: x.responsabil, termen: x.termen, versiune: x.versiune }));
      // un fișier de task care nu se poate citi se spune, nu se sare în tăcere
      const stricate = t.ilizibile(loc);
      return stricate.length ? { taskuri: lista, ilizibile: stricate } : lista;
    }
    case 'arata': return t.gaseste(loc, id);
    case 'creeaza': {
      // Un task scris de o rulare a ceasului (agentul pornit de `ceas.js agent`) e al cazului rulării: îl pune programul,
      // nu alegerea modelului (proba 08; hotărârea arhitectului, 09). Un task al unui proiect rămâne al proiectului.
      if (process.env.FOUNDEROS_CEAS === '1' && !json.caz && !json.proiect) {
        const l = require('./nucleu/ceas').lacat(loc);
        if (l && l.caz && Date.parse(l.expira) > Date.now()) json.caz = l.caz;
      }
      const T = t.creeaza(loc, json, A);
      if (T.caz) require('./nucleu/cazuri').tineMinteTaskul(loc, T);
      return T;
    }
    case 'modifica': {
      const T = t.modifica(loc, id, json, A);
      if (T.caz && 'caz' in json) require('./nucleu/cazuri').tineMinteTaskul(loc, T);
      return T;
    }
    case 'pas': return json.pas ? t.schimbaPas(loc, id, json, A) : t.adaugaPas(loc, id, json, A);
    case 'bifeaza': return t.bifeaza(loc, id, json, A);
    case 'comenteaza': return t.comenteaza(loc, id, json, A);
    case 'contribuie': return t.contribuie(loc, id, json, A);
    case 'incheie': {
      const subprocese = json.subprocese || [];
      const iesire = json.iesire || null;
      delete json.subprocese;
      delete json.iesire;
      // un subproces greșit se refuză înainte de închidere, nu după: altfel taskul ar rămâne închis și cazul pe loc
      // (la un task fără caz, subprocesele nu au sens și se lasă deoparte, fără să fie cerut modulul cazurilor)
      const inainte = subprocese.length || iesire || json.rezultat === 'reusita' ? t.gaseste(loc, id) : null;
      if (inainte && inainte.caz && json.rezultat === 'reusita' && subprocese.length) require('./nucleu/cazuri').verificaSubprocese(loc, inainte, subprocese);
      // decizia (17 nov.): la o activitate cu decizie, cine închide cu reușită alege ieșirea; altfel refuzul vine înainte
      if (inainte && inainte.caz && inainte.activitate) require('./nucleu/cazuri').verificaIesirea(loc, inainte, iesire, json.rezultat);
      else if (iesire) throw Object.assign(new Error('Ieșirea unei decizii se alege doar la taskul unei activități dintr-un caz.'), { cod: 'validare' });
      const T = t.incheie(loc, id, json, A);
      // la orice rezultat: un task pus de om, ultimul deschis al unui caz ajuns la capăt, închide cazul (§8)
      if (!T.caz) return T;
      // Ștafeta cazului: taskul activității următoare sau, după ultima, închiderea cazului. Modulul se cere abia aici:
      // taskurile fără caz nu au nevoie de el. O încheiere reluată trece din nou pe aici și duce ștafeta la capăt.
      const { urmator, cazInchis, cazNou, mesaj } = require('./nucleu/cazuri').dupaInchidere(loc, T, { subprocese, iesire }, A);
      if (json.rezultat !== 'reusita') return cazInchis ? { ...T, cazInchis } : T;
      return { ...T, urmator, cazInchis, ...(cazNou ? { cazNou } : {}), ...(mesaj ? { mesaj } : {}) };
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
    console.log(JSON.stringify({ eroare: e.cod || 'eroare', mesaj: e.message, ...(e.task ? { task: e.task } : {}) }, null, 2));
    process.exit(1);
  }
}

module.exports = { main };
