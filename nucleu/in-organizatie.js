'use strict';
// Singurul loc din program care scrie din locul personal într-o organizație (19 dec., arhitectura cazului fără
// activități, punctele 6 și 7): „Păstrează” o propunere acolo, „Mă răzgândesc” la ea și mutarea unui task personal.
// Verificările vin întâi, toate: organizația se caută doar după id, printre locurile rădăcinii acestui calculator
// (niciodată o cale din intrare), omul e membru în ea (`membri.yaml`), iar actorul e cel adevărat (omul sau asistentul
// lui, cu id-ul lui de membru). Apoi scrierile, prin funcțiile organizației (cazuri, taskuri), comise în organizație și
// trimise la colegi ca la `POST /server/task-organizatie`. Nimic din locul personal nu se scrie aici.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('./structura');

const eroare = (cod, mesaj, camp = 'destinatie') => Object.assign(new Error(mesaj), { cod, camp });
const unRand = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const DESCHIS = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];

// ---------- Verificările ----------

// Organizația `id` a omului locului personal, de pe acest calculator: { id, nume, loc, membru }. Altfel `validare`,
// cu mesajul pentru om, și nu se scrie nimic.
function organizatia(personal, id) {
  if (S.felulLocului(personal) !== 'personal') throw eroare('interzis', 'Se scrie într-o organizație doar din locul personal al omului.', 'loc');
  if (typeof id !== 'string' || !S.ID.test(id) || id === 'personal') throw eroare('validare', '„destinatie.loc” e id-ul unei organizații.', 'loc');
  const loc = S.locurile(personal).find((l) => path.basename(l) === id && S.felulLocului(l) === 'organizatie');
  if (!loc) throw eroare('indisponibil', `Organizația „${id}” nu e pe acest calculator.`, 'loc');
  const o = require('./sursa-somnului').organizatiileOmului(personal).find((x) => x.id === id && path.resolve(x.loc) === path.resolve(loc));
  if (!o) throw eroare('interzis', `Nu ești membru în „${S.dateLoc(loc).nume || id}”: taskul nu se scrie acolo.`, 'loc');
  return o;
}

// Actorul din organizație: omul (sau asistentul lui), cu id-ul lui de membru acolo, cu aceeași sesiune și semnătură.
function actorul(A, membru) {
  const de = /^asistent:/.test(String(A.de)) ? `asistent:${membru}` : `om:${membru}`;
  return { ...A, de };
}

// Destinația, verificată în organizație înainte de orice scriere: cazul deschis, procesul care primește un caz nou fără
// ștafetă, proiectul deschis cu livrabilul lui. → titlurile, pentru alegere și pentru om.
function verifica(org, d) {
  const M = require('./model');
  const Cz = require('./cazuri');
  const r = { caz: null, cazTitlu: null, proces: null, procesTitlu: null, proiect: null, proiectTitlu: null, livrabil: null };
  if (d.caz) {
    let c = null;
    try { c = Cz.gaseste(org.loc, d.caz); } catch { c = null; }
    if (!c) throw eroare('validare', `Cazul „${d.caz}” nu e în ${org.nume}.`, 'caz');
    if (c.stare !== 'deschis') throw eroare('validare', `Cazul „${c.titlu}” e închis: alege alt caz.`, 'caz');
    let p = null;
    try { p = M.proces(org.loc, c.proces); } catch { p = null; }
    Object.assign(r, { caz: c.id, cazTitlu: c.titlu, proces: c.proces, procesTitlu: p ? p.titlu : c.proces });
  }
  if (d.cazNou) {
    let p = null;
    try { p = M.proces(org.loc, d.cazNou.proces); } catch { p = null; }
    if (!p || p.grup === 'founderos') throw eroare('validare', `Procesul „${d.cazNou.proces}” nu e în ${org.nume}.`, 'cazNou');
    const altSistem = p.sistemDeLucru !== M.BAZA;
    if (!altSistem && p.activitati.length) throw eroare('validare', `Procesul „${p.titlu}” are activități: cazul lui se deschide în ${org.nume}, cu taskul primei activități.`, 'cazNou');
    if (altSistem && !d.cazNou.inAfara) throw eroare('validare', `Cazurile procesului „${p.titlu}” se lucrează în ${M.sistemulProcesului(org.loc, p).nume}: aici, doar „în afara sistemului” („inAfara”).`, 'cazNou');
    if (!altSistem && d.cazNou.inAfara) throw eroare('validare', `Procesul „${p.titlu}” se lucrează în founderOS: cazul lui nu e „în afara sistemului”.`, 'cazNou');
    if (p.stare === 'pauza') throw eroare('validare', `Procesul „${p.titlu}” e pe pauză: nu primește cazuri noi.`, 'cazNou');
    Object.assign(r, { proces: p.id, procesTitlu: p.titlu, cazTitlu: d.cazNou.titlu });
  }
  if (d.proiect) {
    let p = null;
    try { p = M.proiect(org.loc, d.proiect); } catch { p = null; }
    if (!p) throw eroare('validare', `Proiectul „${d.proiect}” nu e în ${org.nume}.`, 'proiect');
    if (!M.STARI_PROIECT_DESCHISE.includes(p.stare)) throw eroare('validare', `Proiectul „${p.titlu}” e închis: alege alt proiect.`, 'proiect');
    Object.assign(r, { proiect: p.id, proiectTitlu: p.titlu });
    if (d.livrabil) {
      let l = null;
      try { l = M.livrabile(org.loc, p.id).find((x) => x.id === d.livrabil); } catch { l = null; }
      if (!l) throw eroare('validare', `Livrabilul „${d.livrabil}” nu e în proiectul „${p.titlu}”.`, 'livrabil');
      r.livrabil = l.id;
    }
  }
  return r;
}

// ---------- Scrierea ----------

const amprenta = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 8);

// Scrie în organizație, comite ce s-a scris și trimite la colegi (în fundal; `sincron`, pe loc, pentru comenzi).
function inOrganizatie(org, mesaj, scrie, { sincron = false } = {}) {
  const Sy = require('./sincronizare');
  const git = fs.existsSync(path.join(org.loc, '.git'));
  let inainte = null;
  if (git) { try { inainte = Sy.nesalvate(org.loc); } catch { inainte = null; } }
  const r = scrie();
  if (inainte) { try { Sy.salveazaCai(org.loc, mesaj, Sy.scrisDe(inainte, Sy.nesalvate(org.loc))); } catch { /* rămâne pentru salvarea următoare */ } }
  if (git) {
    const trimite = () => { try { Sy.sincronizeaza(org.loc, { om: org.membru.id, cuSalvare: false }); } catch { /* la sincronizarea următoare */ } };
    if (sincron) trimite(); else setTimeout(trimite, 100).unref();
  }
  return r;
}

// Taskul în organizație, din locul personal: la `destinatie` (forma din `destinatii.forma`, cu `loc` o organizație),
// cu `task` ({ titlu, ziLucru, durataMin, descriere, termen }) și cheia de creare (`propus:<task>/<n>` sau
// `mutat:<id>`): aceeași cheie, reluată, găsește același task și nu deschide alt caz. La „caz nou”, cazul se deschide
// întâi, cu un id din cheie (o deschidere întreruptă se reia cu același caz). `cu`: checklistul unui task mutat.
// → { loc, nume, task, caz, cazTitlu, proces, procesTitlu, proiect, proiectTitlu, livrabil, cazNou }
function scrieTask(personal, { destinatie, task, creare, cu = null }, A, { sincron = false } = {}) {
  const d = require('./destinatii').forma(destinatie);
  if (d.loc === 'personal') throw eroare('validare', 'Destinația e o organizație.', 'loc');
  const org = organizatia(personal, d.loc);
  const T = require('./taskuri');
  const Cz = require('./cazuri');
  const a = actorul(A, org.membru.id);
  const existent = T.toate(org.loc).find((x) => x.creare === creare);
  if (existent) {
    // aceeași păstrare sau mutare, reluată: același task, cu părinții lui
    const v = existent.caz ? verifica(org, { caz: existent.caz }) : existent.proiect ? verifica(org, { proiect: existent.proiect }) : verifica(org, {});
    return { loc: org.id, nume: org.nume, task: existent.id, ...v, livrabil: existent.livrabil || null, cazNou: false };
  }
  const v = verifica(org, d);
  return inOrganizatie(org, `${org.membru.nume || org.membru.id}: ${/^mutat:/.test(creare) ? 'task mutat din locul personal' : 'task păstrat din propunerea asistentului personal'}, „${unRand(task.titlu)}”`, () => {
    let caz = v.caz;
    let cazTitlu = v.cazTitlu;
    if (d.cazNou) {
      const reluari = T.toate(org.loc).filter((x) => String(x.creare || '').startsWith(`${creare}~`)).length;
      const zi = S.ziLocala(new Date()).replace(/-/g, '');
      const id = `${d.cazNou.proces}-${zi}-${amprenta(`${creare}/${reluari}`)}`;
      const r = Cz.deschide(org.loc, { proces: d.cazNou.proces, titlu: d.cazNou.titlu, inAfara: d.cazNou.inAfara, id, context: unRand(task.descriere) }, a);
      caz = r.caz.id;
      cazTitlu = r.caz.titlu;
    }
    const om = `om:${org.membru.id}`;
    const nou = T.creeaza(org.loc, {
      titlu: task.titlu, responsabil: om, solicitant: om, creare,
      ...(task.ziLucru ? { ziLucru: task.ziLucru } : {}), ...(task.termen ? { termen: task.termen } : {}), ...(task.durataMin ? { durataMin: task.durataMin } : {}),
      ...(unRand(task.descriere) ? { descriere: String(task.descriere).trim() } : {}),
      ...(caz ? { caz } : {}), ...(v.proiect ? { proiect: v.proiect } : {}), ...(v.livrabil ? { livrabil: v.livrabil } : {}),
    }, a, cu);
    Cz.tineMinteTaskul(org.loc, nou);
    return { loc: org.id, nume: org.nume, task: nou.id, caz, cazTitlu, proces: v.proces, procesTitlu: v.procesTitlu, proiect: v.proiect, proiectTitlu: v.proiectTitlu, livrabil: v.livrabil, cazNou: !!d.cazNou };
  }, { sincron });
}

// „Mă răzgândesc” la o propunere păstrată într-o organizație: taskul, cât n-a fost atins (versiunea 1), se anulează cu
// „Scos din propunere.” (nu se șterge), iar cazul deschis odată cu el, dacă nu mai are alt task, se anulează la fel.
// Altfel `validare`: „S-a lucrat deja la „…”; rămâne cum e.”. → { loc, nume, task }
function anuleazaPastrarea(personal, { loc, task, cazNou = false }, A, { sincron = false } = {}) {
  const org = organizatia(personal, loc);
  const T = require('./taskuri');
  const Cz = require('./cazuri');
  const a = actorul(A, org.membru.id);
  let t = null;
  try { t = T.gaseste(org.loc, task); } catch { t = null; }
  if (!t) return { loc: org.id, nume: org.nume, task };   // nu mai e acolo: nimic de anulat
  if (t.versiune !== 1 && !(t.stare === 'anulata' && t.explicatie === T.SCOS_DIN_PROPUNERE)) throw eroare('validare', `S-a lucrat deja la „${t.titlu}”; rămâne cum e.`, 'cheie');
  return inOrganizatie(org, `${org.membru.nume || org.membru.id}: s-a răzgândit la „${t.titlu}”`, () => {
    T.scoateDinPropunere(org.loc, t.id, a);
    if (cazNou && t.caz) {
      let c = null;
      try { c = Cz.gaseste(org.loc, t.caz); } catch { c = null; }
      const altele = T.toate(org.loc).filter((x) => x.caz === t.caz && x.id !== t.id);
      if (c && c.stare === 'deschis' && !altele.length) Cz.anuleaza(org.loc, c.id, { explicatie: T.SCOS_DIN_PROPUNERE }, a);
    }
    return { loc: org.id, nume: org.nume, task: t.id };
  }, { sincron });
}

// ---------- Mutarea (punctul 7) ----------

// Mută un task personal deschis, fără caz, în organizația destinației: taskul nou de acolo are titlul, descrierea,
// termenul, ziua, durata și checklistul (cu bifele); nu comentariile, contribuțiile sau istoricul. Cel vechi se
// anulează cu „Mutat în <organizație>.” și `mutat_in`. Reluată, găsește același task (cheia `mutat:<id vechi>`). Dacă
// taskul vine dintr-o propunere, alegerea „muta” se scrie pe taskul rulării. → { vechi, mutat: { …ca scrieTask } }
function muta(personal, id, destinatie, A, { sincron = false } = {}) {
  const T = require('./taskuri');
  const d = require('./destinatii').forma(destinatie);
  if (d.loc === 'personal') throw eroare('validare', 'Taskul e deja în locul personal: spune organizația în care îl muți.', 'loc');
  organizatia(personal, d.loc);
  const t = T.gaseste(personal, id);
  if (t.mutat_in) {
    if (t.mutat_in.loc !== d.loc) throw eroare('validare', `Taskul „${t.titlu}” e mutat deja (în ${t.mutat_in.loc}).`, 'id');
  } else {
    if (!DESCHIS.includes(t.stare)) throw eroare('validare', `Taskul „${t.titlu}” e închis: se mută doar un task deschis.`, 'id');
    if (t.caz) throw eroare('validare', `Taskul „${t.titlu}” ține de un caz: nu se mută.`, 'id');
  }
  const mutat = scrieTask(personal, {
    destinatie: t.mutat_in ? { loc: d.loc } : d,
    task: { titlu: t.titlu, ziLucru: t.ziLucru, durataMin: t.durataMin, descriere: t.descriere, termen: t.termen },
    creare: `mutat:${t.id}`,
    cu: { liste: t.liste, pasi: t.pasi },
  }, A, { sincron });
  const vechi = T.marcheazaMutat(personal, t.id, { loc: mutat.loc, task: mutat.task, nume: mutat.nume }, A);
  const propus = String(t.creare || '').replace(/~mutat$/, '');
  const m = /^propus:(t-\d{8}-[a-z0-9]{8})\/\d{1,2}$/.exec(propus);
  if (m) {
    try {
      T.noteazaMutarea(personal, m[1], { propus, titlu: t.titlu, task: mutat.task, alegere: alegerea(mutat) }, A);
    } catch { /* taskul rulării nu mai e: mutarea rămâne făcută */ }
  }
  return { vechi, mutat };
}

// Câmpurile alegerii scrise pe taskul rulării, din ce a întors `scrieTask`.
const alegerea = (r) => ({
  loc: r.loc, locNume: r.nume, caz: r.caz, cazTitlu: r.cazTitlu, proces: r.proces, procesTitlu: r.procesTitlu,
  proiect: r.proiect, proiectTitlu: r.proiectTitlu, livrabil: r.livrabil, cazNou: r.cazNou === true,
});

module.exports = { organizatia, scrieTask, anuleazaPastrarea, muta, alegerea, verifica };
