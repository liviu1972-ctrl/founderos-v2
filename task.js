#!/usr/bin/env node
'use strict';
// Taskurile unui loc, din linia de comandă: așa lucrează modelul cu ele din chat.
// Folosire: node task.js <comanda> [<id>] ['<json>'] [--loc <cale>]   (implicit: folderul curent)

const { jsonDin, FORMA } = require('./nucleu/intrare');
const t = require('./nucleu/taskuri');
const { omulDeAici, autorPersonal } = require('./nucleu/om');

// Un rol personal (§7) scrie în taskul organizației cu referința tehnică `asistent:<om>` și semnează cu `semneaza` din
// fișă; aceeași funcție ca la proiecte (`nucleu/om.js`, `autorPersonal`).
const cine = autorPersonal;

const AJUTOR = `Taskurile locului founderOS. Răspunsul e JSON.

  lista                              taskurile deschise (cu --toate, și cele închise)
  arata <id>                         un task întreg
  creeaza '<json>'                   { titlu, responsabil, caz?, activitate?, proiect?, livrabil?, descriere?, pasi?: [text], termen?, solicitant?, creare? }
  modifica <id> '<json>'             { versiune, <câmp>: <valoare>, ... }   de ex. stare, termen, responsabil, proiect, livrabil
  pas <id> '<json>'                  { versiune, text, executant? }   pas nou; cu „pas” (id-ul lui): { versiune, pas, text? } îl corectează, { versiune, pas, sterge: true } îl scoate
  bifeaza <id> '<json>'              { versiune, pas, gata?: true }
  comenteaza <id> '<json>'           { text, mentiuni?: ["om:x"] }
  contribuie <id> '<json>'           { rezumat, stare?: gata|partiala|blocata, pas? }
  incheie <id> '<json>'              { versiune, rezultat: reusita|nereusita|anulata, explicatie, subprocese?: [id], cheama?: id }   explicația e obligatorie, în afară de reușită
  muta <id> --in <organizație> ['<json>']   doar în locul personal: mută un task deschis, fără caz, într-o organizație a ta
                                     (numele ei, „Atelier Nord”, sau id-ul); { caz } | { cazNou: { proces, titlu, inAfara? } } |
                                     { proiect, livrabil? }; fără JSON, task liber acolo
  propuse                            propunerile de task de acum, încă nealese (cu --toate, și cele alese): cheia, titlul,
                                     locul numit și „pentru ce”, și unde ajunge taskul la pastreaza fără --in
  pastreaza <cheie> [--in <organizație> | --personal]   „Păstrează” o propunere: în organizația dată (nume sau id), ca
                                     task fără caz și fără proiect, sau în locul personal; fără ele, locul corectat de om
                                     pe placă, altfel organizația numită de propunere (fără caz), altfel locul personal.
                                     Din chat nu se deschide și nu se alege un caz: cazul îl alege omul din pagină.
  razgandeste <cheie>                „Mă răzgândesc” la o propunere păstrată sau lăsată: e iar de ales

Un task ține de un caz (cu „activitate”), de un proiect (cu „livrabil”) sau de nimic; „caz” și „proiect” nu se pun amândouă.
„activitate” cere „caz”, iar „livrabil” cere „proiect”. Toate patru se pot schimba cu modifica (null le scoate); fișierul taskului nu se mută.
Un task închis se redeschide cu modifica și o stare deschisă (de_facut, in_lucru). Starea „asteapta” cere și „motiv”.
La un task al unui caz, încheiat cu „reusita”, răspunsul are și „urmator” (taskul activității următoare sau null) și „cazInchis”.
La un caz fără activități, ultimul task închis (cu orice rezultat) aduce „ultimulTask”: true și „cazul”: { id, titlu }:
întreabă omul „A fost ultimul task. Închizi și cazul?” și, la „da”, caz.js inchide <id> cu rezultatul lui.
„subprocese” spune ce subprocese ale procesului se aplică de aici înainte în acest caz. „cheama”: id-ul unui proces chemat cu
„cand” (procese_chemate), când se aplică; cazul lui se deschide singur („chemat”), iar cel de aici îi așteaptă rezultatul.

${FORMA}
Cine scrie: "de" în JSON („om:<id>” sau „rol:<id>”, și pentru rolurile personale: „rol:personal-asistent”); implicit, omul de la calculator.
„versiune” e cea citită: dacă taskul s-a schimbat între timp, comanda refuză și arată taskul actual.
„creare” e o cheie a cererii: aceeași cheie, reluată, întoarce același task, nu unul nou.`;

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });

// Organizația numită la `--in`: numele ei („Atelier Nord”) sau id-ul, dintre organizațiile știute ale omului (după
// proba pe viu, raportul 180). Una necunoscută: mesaj cu cele știute.
function organizatiaNumita(loc, nume) {
  const D = require('./nucleu/destinatii');
  const orgs = D.stiute(loc);
  const o = D.dupaNume(nume, orgs);
  if (o) return o;
  throw eroare('validare', `„${nume}” nu e o organizație a ta.${orgs.length ? ` Organizațiile tale: ${orgs.map((x) => `„${x.nume}” (${x.id})`).join(', ')}.` : ' Nu ai nicio organizație știută.'}`);
}

// O operație a contractului, din comandă: răspunsul ei sau eroarea ei, aruncată.
function operatia(loc, nume, intrare, A) {
  const r = require('./nucleu/contract').executa(loc, nume, intrare, A);
  if (r && r.eroare) throw eroare(r.eroare.cod, r.eroare.mesaj);
  return r;
}

// Unde a ajuns taskul unei propuneri păstrate, spus pentru om (după proba pe viu, raportul 180, alegerea 16.12).
function undeAAjuns(u) {
  if (!u) return 'Păstrat.';
  if (u.loc === 'personal') return u.dorit && u.dorit.unde ? `Păstrat în locul personal: ${u.dorit.unde} nu e pe acest calculator.` : 'Păstrat în locul personal.';
  const nume = u.nume || u.loc;
  if (u.caz) return `Păstrat în ${nume}, ${u.cazNou ? 'în cazul nou' : 'cazul'} „${u.cazTitlu || u.caz}”${u.procesTitlu ? ` (${u.procesTitlu})` : ''}.`;
  if (u.proiect) return `Păstrat în ${nume}, proiectul „${u.proiectTitlu || u.proiect}”.`;
  return `Păstrat în ${nume}, ca task fără caz și fără proiect. Cazul îl alegi din pagină, pe propunere sau pe task.`;
}

// Unde ajunge o propunere la `pastreaza` fără --in: locul corectat de om, altfel organizația numită (fără caz),
// altfel locul personal.
function undeAjunge(loc, p, orgs) {
  const D = require('./nucleu/destinatii');
  if (p.destinatie) { try { return D.eticheta(loc, D.forma(p.destinatie)); } catch { /* mai jos */ } }
  const o = D.dupaNume(p.unde, orgs);
  if (o && !o.peCalculator) return `Personal (${o.nume} nu e pe acest calculator)`;
  return o ? `${o.nume}, fără caz` : 'Personal';
}

function main(argv0) {
  // `--in <organizație>` (la muta și pastreaza): numele sau id-ul organizației, scos din argumente înainte de JSON
  const iIn = argv0.indexOf('--in');
  const inOrg = iIn >= 0 ? argv0[iIn + 1] || '' : null;
  const argv = iIn >= 0 ? argv0.filter((_, i) => i !== iIn && i !== iIn + 1) : argv0;
  const loc = require('./nucleu/structura').loculComenzii(argv);
  const toateFlag = argv.includes('--toate');
  const personalFlag = argv.includes('--personal');
  const [cmd, ...rest] = argv.filter((a) => a !== '--toate' && a !== '--personal');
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
      const cheama = json.cheama || null;
      delete json.cheama;
      delete json.subprocese;
      delete json.iesire;
      // un subproces greșit se refuză înainte de închidere, nu după: altfel taskul ar rămâne închis și cazul pe loc
      // (la un task fără caz, subprocesele nu au sens și se lasă deoparte, fără să fie cerut modulul cazurilor)
      const inainte = subprocese.length || iesire || cheama || json.rezultat === 'reusita' ? t.gaseste(loc, id) : null;
      if (inainte && inainte.caz && json.rezultat === 'reusita' && subprocese.length) require('./nucleu/cazuri').verificaSubprocese(loc, inainte, subprocese);
      // decizia (17 nov.): la o activitate cu decizie, cine închide cu reușită alege ieșirea; altfel refuzul vine înainte
      if (cheama && json.rezultat !== 'reusita') throw eroare('validare', '„cheama” se spune doar la o încheiere cu reușită: doar ea duce cazul mai departe.');
      if (cheama) require('./nucleu/cazuri').verificaChemarea(loc, inainte, cheama);
      const hotarare = inainte && inainte.caz ? require('./nucleu/cazuri').hotarareaTaskului(loc, inainte) : null;
      if (hotarare || (inainte && inainte.caz && inainte.activitate)) require('./nucleu/cazuri').verificaIesirea(loc, inainte, iesire, json.rezultat);
      else if (iesire) throw Object.assign(new Error('Ieșirea unei decizii se alege doar la taskul unei activități dintr-un caz.'), { cod: 'validare' });
      const T = t.incheie(loc, id, json, A);
      // la orice rezultat: un task pus de om, ultimul deschis al unui caz ajuns la capăt, închide cazul (§8)
      if (!T.caz) return T;
      // Ștafeta cazului: taskul activității următoare sau, după ultima, închiderea cazului. Modulul se cere abia aici:
      // taskurile fără caz nu au nevoie de el. O încheiere reluată trece din nou pe aici și duce ștafeta la capăt.
      // `deTrimis` (30 dec.): gestul de pe ieșirea aleasă, de amintit omului; programul nu trimite nimic
      const { urmator, cazInchis, cazNou, chemat, mesaj, ultimulTask, cazul, deTrimis } = require('./nucleu/cazuri').dupaInchidere(loc, T, { subprocese, iesire, cheama }, A);
      // 19 dec.: la cazul fără ștafetă, ultimul task închis: „A fost ultimul task. Închizi și cazul?” (cazul, în „cazul”,
      // fiindcă „caz” e deja id-ul cazului taskului)
      const ultimul = ultimulTask ? { ultimulTask: true, cazul } : {};
      if (json.rezultat !== 'reusita') return { ...T, ...(cazInchis ? { cazInchis } : {}), ...(urmator ? { urmator } : {}), ...(mesaj ? { mesaj } : {}), ...ultimul };
      return { ...T, urmator, cazInchis, ...(cazNou ? { cazNou } : {}), ...(chemat ? { chemat: { id: chemat.id, proces: chemat.proces, titlu: chemat.titlu } } : {}), ...(mesaj ? { mesaj } : {}), ...(deTrimis ? { deTrimis } : {}), ...ultimul };
    }
    // 19 dec. (punctul 7): mutarea unui task personal într-o organizație a omului; JSON-ul, dacă e, e restul destinației
    // ({ caz } | { cazNou: { proces, titlu, inAfara? } } | { proiect, livrabil? }); fără el, task liber acolo
    case 'muta': {
      if (!inOrg) throw Object.assign(new Error('Spune organizația: task.js muta <id> --in <organizație>.'), { cod: 'validare' });
      if (require('./nucleu/structura').felulLocului(loc) !== 'personal') throw Object.assign(new Error('Un task se mută într-o organizație doar din locul personal.'), { cod: 'validare' });
      // după proba pe viu (raportul 180, alegerea 16.12): și numele organizației, nu doar id-ul
      const org = organizatiaNumita(loc, inOrg);
      const { vechi, mutat } = require('./nucleu/in-organizatie').muta(loc, id, { ...json, loc: org.id }, A, { sincron: true });
      return { ...vechi, mutat };
    }
    // După proba pe viu (raportul 180, alegerea arhitectului 16.12): „Păstrează” și „Mă răzgândesc” din chat. Propunerile
    // sunt cele de pe placa asistentului (`ultimulRezultat` al fiecărei rutine a locului).
    case 'propuse': {
      const D = require('./nucleu/destinatii');
      const orgs = D.stiute(loc);
      const E = require('./nucleu/contract').construieste(loc, { erori: false }).elemente;
      const out = [];
      for (const p of E.filter((e) => e.tip === 'proces' && e.campuri.ultimulRezultat)) {
        for (const x of p.campuri.ultimulRezultat.propuse || []) {
          const stare = x.pastrat || x.pastratIn ? 'pastrat' : x.lasat ? 'lasat' : 'propus';
          if (!toateFlag && stare !== 'propus') continue;
          out.push({ cheie: x.creare, titlu: x.titlu, proces: p.campuri.titlu || p.id, unde: x.unde, pentruCe: x.pentruCe, ajunge: stare === 'propus' ? undeAjunge(loc, x, orgs) : null, ...(toateFlag ? { stare } : {}) });
        }
      }
      return out;
    }
    case 'pastreaza': {
      if (inOrg != null && personalFlag) throw eroare('validare', 'Spune ori --in <organizație>, ori --personal, nu amândouă.');
      if (Object.keys(json).length) throw eroare('validare', 'Din chat, „Păstrează” primește doar locul (--in <organizație> sau --personal), nu un caz sau un proiect: cazul îl alege omul din pagină.');
      const destinatie = inOrg != null ? { loc: organizatiaNumita(loc, inOrg).id } : personalFlag ? { loc: 'personal' } : null;
      operatia(loc, 'propus.pastreaza', { cheie: id, ...(destinatie ? { destinatie } : {}) }, A);
      const p = require('./nucleu/agentul').propunerea(loc, id);
      return { cheie: id, titlu: p.titlu, task: p.pastratIn ? p.pastratIn.task : String(p.pastrat || '').replace(/^task:/, '') || null, loc: p.pastratIn ? p.pastratIn.loc : 'personal', mesaj: undeAAjuns(p.pastratIn) };
    }
    case 'razgandeste': {
      const inainte = require('./nucleu/agentul').propunerea(loc, id);
      operatia(loc, 'propus.razgandeste', { cheie: id }, A);
      const u = inainte.pastratIn;
      return { cheie: id, titlu: inainte.titlu, mesaj: u && u.loc !== 'personal' ? `Răzgândit: taskul din ${u.nume || u.loc} s-a anulat, propunerea e iar de ales.` : 'Răzgândit: propunerea e iar de ales.' };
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
