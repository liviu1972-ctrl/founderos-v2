'use strict';
// Gesturile pe diagramă (2.42.0, contractul 1.27; docs/diagrama-procesului.md, punctul 3; hotărârea lui Liviu, 19 dec.):
// omul trage o activitate pe altă bandă, o redenumește, adaugă una la un „+” sau scoate una, cu mouse-ul. Fiecare gest
// scrie, ca și agentul, în copia procesului din propunerea omului (`nucleu/propuneri.js`), niciodată în loc: diagrama
// arată schimbarea ca propunere, cu „Păstrează” și „Renunță”, la fel ca schimbarea vorbind. Nu există coordonate:
// gestul schimbă modelul (rolul activității, titlul ei, lista activităților), iar programul desenează din nou.
//
// Benzile nu se mută singure: la fiecare gest, programul scrie în proces ordinea benzilor pe care omul le vedea (`benzi`),
// iar diagrama le așază după ea. Ce cere vorbire (o activitate cu decizie, singura activitate a unui subproces, cea după
// care pornește un subproces) se refuză cu un mesaj care spune de ce; pagina îl trimite atunci la „Schimbă vorbind”.
//
// Fișierele se schimbă cheie cu cheie în antet: rândurile celorlalte chei, comentariile lor și corpul rămân întocmai.

const fs = require('fs');
const path = require('path');
const Pr = require('./propuneri');
const model = require('./model');
const { compune } = require('./antet');
const { frontmatter } = require('./yaml');
const { ID, cale } = require('./structura');

const FELURI = ['muta', 'redenumeste', 'adauga', 'sterge'];
const TITLU_MAX = 120;
const PASI_INAPOI = 20;
const eroare = (cod, mesaj, camp = null) => Object.assign(new Error(mesaj), { cod, camp });
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const slug = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');

// ---------- Antetul, cheie cu cheie ----------

// { antet: rândurile dintre „---”, corp: textul de după, inceput: rândurile dinainte (doar „---”) }
function desparte(text) {
  const t = String(text).replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---(\n[\s\S]*|)$/.exec(t);
  if (!m) return { antet: [], corp: `\n${t}` };
  return { antet: m[1].split('\n'), corp: m[2] };
}
const lipeste = ({ antet, corp }) => `---\n${antet.join('\n')}\n---${corp || '\n'}`;

// Unde stă cheia `k` în antet: [primul rând, rândul de după bloc). Blocul ține cât rândurile sunt indentate sau încep
// cu „-” (o listă scrisă sub cheie); un rând gol sau un comentariu de la margine îl încheie.
function blocul(antet, k) {
  const i = antet.findIndex((l) => l.startsWith(`${k}:`));
  if (i < 0) return null;
  let j = i + 1;
  while (j < antet.length && /^(\s+\S|-)/.test(antet[j])) j++;
  return [i, j];
}

// Rândurile cheii `k` cu valoarea `v`, în forma scrisă de program (`antet.compune`).
function randuri(k, v) {
  const a = compune({ [k]: v }).split('\n');
  return a.slice(1, a.indexOf('---', 1));
}

// Pune `k: v` în antet (sau o scoate, la `undefined`); o cheie nouă se pune după `dupa` (prima care există), altfel la sfârșit.
function puneCheia(text, k, v, dupa = []) {
  const p = desparte(text);
  const b = blocul(p.antet, k);
  const noi = v === undefined ? [] : randuri(k, v);
  if (b) p.antet.splice(b[0], b[1] - b[0], ...noi);
  else if (noi.length) {
    const dupaBloc = dupa.map((x) => blocul(p.antet, x)).find(Boolean);
    let unde = dupaBloc ? dupaBloc[1] : p.antet.length;
    while (!dupaBloc && unde > 0 && p.antet[unde - 1] === '') unde--;
    p.antet.splice(unde, 0, ...noi);
  }
  return lipeste(p);
}

const date = (text) => { const d = frontmatter(String(text).replace(/\r\n/g, '\n')).date; return eHarta(d) ? d : {}; };
const listaDe = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).map((x) => String(x).trim()).filter(Boolean);

// ---------- Fișierele procesului, din propunere sau din loc ----------

// { rel → text } ale procesului, așa cum le vede omul acum: copia propunerii peste loc, fără cele scoase.
function fisiereleDeAcum(loc, procesId, m) {
  const f = Pr.fisiereProces(loc, procesId);
  if (m) for (const [rel, t] of Object.entries(Pr.suprapunerea(m))) {
    if (!rel.startsWith(`${cale.dirProces(procesId)}/`)) continue;
    if (t === null) delete f[rel]; else f[rel] = t;
  }
  return f;
}

// ---------- Gestul ----------

// Un gest pe procesul `proces`, în propunerea omului `om` (cea dată sau una nouă). g: { fel, activitate, rol, titlu,
// unde: { sub, dupa }, intoarcere, benzi }. Întoarce { propunere, rezumat }.
function aplica(loc, { om, proces, propunere = null, benzi = null, ...g }) {
  if (!ID.test(String(proces || '')) || !fs.existsSync(path.join(loc, cale.proces(proces)))) throw eroare('inexistent', `Nu există procesul „${proces}”.`, 'proces');
  if (!FELURI.includes(g.fel)) throw eroare('validare', `„fel” e unul din: ${FELURI.join(', ')}.`, 'fel');
  let m = null;
  if (propunere) {
    m = Pr.citeste(loc, om, String(propunere));
    if (m.proces !== proces) throw eroare('validare', 'Propunerea e a altui proces.', 'propunere');
    if (m.stare === 'lucreaza') throw eroare('conflict', 'Asistentul lucrează la propunere. Așteaptă să termine, apoi schimbă cu mouse-ul.', 'propunere');
  }
  const inainte = fisiereleDeAcum(loc, proces, m);
  const f = { ...inainte };
  const relP = cale.proces(proces);
  const P = date(f[relP]);
  const relA = (id) => cale.activitate(proces, id);
  const subprocese = (Array.isArray(P.subprocese) ? P.subprocese : []).filter(eHarta);
  const principale = listaDe(P.activitati);
  // unde stă o activitate: în șirul principal sau al cărui subproces
  const undeSta = (id) => (principale.includes(id) ? { sub: null, lista: principale } : (() => { const s = subprocese.find((x) => listaDe(x.activitati).includes(id)); return s ? { sub: s, lista: listaDe(s.activitati) } : null; })());
  const activitatea = (id) => {
    if (!ID.test(String(id || '')) || !f[relA(id)] || !undeSta(id)) throw eroare('inexistent', `Activitatea „${id}” nu e în proces.`, 'activitate');
    return { d: date(f[relA(id)]), ...undeSta(id) };
  };
  const titlul = (id) => (f[relA(id)] ? String(date(f[relA(id)]).titlu || id) : id);
  const titlulSub = (s) => String(s.titlu || s.cand || s.id);
  const rolul = (r) => {
    if (!ID.test(String(r || '')) || !model.fisa(loc, r)) throw eroare('validare', `„${r}” nu e un rol al organizației.`, 'rol');
    return String(r);
  };
  const numeRol = (r) => { const x = model.fisa(loc, r) || {}; return String(x.functie || x.personaj || r); };
  const titluNou = (t) => {
    const s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    if (!s) throw eroare('validare', 'Scrie numele activității.', 'titlu');
    if (s.length > TITLU_MAX) throw eroare('validare', `Numele are cel mult ${TITLU_MAX} de caractere.`, 'titlu');
    return s;
  };
  let rezumat = '';
  let rolNou = null;

  if (g.fel === 'muta') {
    const a = activitatea(g.activitate);
    const r = rolul(g.rol);
    if (String(a.d.rol || '') === r) throw eroare('validare', 'Activitatea e deja pe banda asta.', 'rol');
    f[relA(g.activitate)] = puneCheia(f[relA(g.activitate)], 'rol', r, ['titlu', 'id']);
    rolNou = r;
    rezumat = `„${titlul(g.activitate)}” trece la ${numeRol(r)}.`;
  } else if (g.fel === 'redenumeste') {
    activitatea(g.activitate);
    const t = titluNou(g.titlu);
    const vechi = titlul(g.activitate);
    if (t === vechi) throw eroare('validare', 'Numele e același.', 'titlu');
    f[relA(g.activitate)] = puneCheia(f[relA(g.activitate)], 'titlu', t, ['id']);
    rezumat = `„${vechi}” se numește „${t}”.`;
  } else if (g.fel === 'adauga') {
    const t = titluNou(g.titlu);
    const r = rolul(g.rol);
    const u = eHarta(g.unde) ? g.unde : {};
    const s = u.sub ? subprocese.find((x) => x.id === u.sub) : null;
    if (u.sub && !s) throw eroare('validare', `Subprocesul „${u.sub}” nu e în proces.`, 'unde');
    const l = s ? listaDe(s.activitati) : principale;
    const dupa = u.dupa == null || u.dupa === '' ? null : String(u.dupa);
    if (dupa !== null && !l.includes(dupa)) throw eroare('validare', `„${dupa}” nu e ${s ? `în subprocesul „${titlulSub(s)}”` : 'printre activitățile principale'}.`, 'unde');
    const baza = slug(t) || 'activitate';
    let id = baza;
    for (let k = 2; f[relA(id)] || principale.includes(id) || subprocese.some((x) => listaDe(x.activitati).includes(id)); k++) id = `${baza}-${k}`;
    // între două activități ale aceleiași faze, cea nouă intră și în fază, ca faza să rămână la rând (proba pe viu, 19 dec.)
    const urm = dupa === null ? null : l[l.indexOf(dupa) + 1];
    if (!s && dupa && urm) {
      const faze = (Array.isArray(P.faze) ? P.faze : []).filter(eHarta);
      const fz = faze.find((x) => listaDe(x.activitati).includes(dupa) && listaDe(x.activitati).includes(urm));
      if (fz) {
        const nou = faze.map((x) => (x === fz ? { ...x, activitati: listaDe(x.activitati).flatMap((y) => (y === dupa ? [y, id] : [y])) } : x));
        f[relP] = puneCheia(f[relP], 'faze', nou);
      }
    }
    l.splice(dupa === null ? 0 : l.indexOf(dupa) + 1, 0, id);
    const fara = (model.fisa(loc, r) || {}).agent === false;
    f[relA(id)] = compune({ id, titlu: t, rol: r, fel_de_lucru: fara ? 'manual' : undefined });
    if (s) s.activitati = l;
    rolNou = r;
    rezumat = `„${t}” e nouă, la ${numeRol(r)}${dupa ? `, după „${titlul(dupa)}”` : s ? `, prima în subprocesul „${titlulSub(s)}”` : ', prima'}.`;
  } else {
    const id = g.activitate;
    const a = activitatea(id);
    const t = titlul(id);
    if (eHarta(a.d.decizie)) throw eroare('validare', `Pe „${t}” stă decizia „${a.d.decizie.intrebare || '?'}”. O scoți vorbind, ca asistentul să știe unde duc ieșirile ei.`, 'activitate');
    if (a.sub && a.lista.length === 1) throw eroare('validare', `„${t}” e singura activitate a subprocesului „${titlulSub(a.sub)}”. Scoate subprocesul vorbind.`, 'activitate');
    const pleaca = subprocese.find((s) => s.dupa === id);
    if (pleaca) throw eroare('validare', `Subprocesul „${titlulSub(pleaca)}” pornește după „${t}”. O scoți vorbind, ca asistentul să știe de unde pornește de acum.`, 'activitate');
    // 30 dec.: la fel, un proces chemat după ea sau care se întoarce la ea
    const chemat = (Array.isArray(P.procese_chemate) ? P.procese_chemate : []).filter(eHarta).find((c) => c.dupa === id || c.apoi === id);
    if (chemat) { let nume = String(chemat.proces); try { nume = model.proces(loc, nume).titlu; } catch { /* rămâne id-ul */ } throw eroare('validare', `Procesul „${nume}” ${chemat.dupa === id ? `se cheamă după „${t}”` : `se întoarce la „${t}”`}. O scoți vorbind, ca asistentul să știe de unde se cheamă și unde se întoarce de acum.`, 'activitate'); }
    if (!a.sub && principale.length === 1 && subprocese.length) throw eroare('validare', `„${t}” e singura activitate principală, iar procesul are subprocese. O scoți vorbind.`, 'activitate');
    const intorc = subprocese.filter((s) => s.apoi === id);
    if (intorc.length) {
      if (g.intoarcere === undefined) throw eroare('validare', `Subprocesul „${titlulSub(intorc[0])}” se întoarce la „${t}”. Spune unde se întoarce de acum.`, 'intoarcere');
      const la = g.intoarcere === null || g.intoarcere === '' ? null : String(g.intoarcere);
      if (la !== null && (la === id || !principale.includes(la))) throw eroare('validare', 'Întoarcerea e la o activitate principală, alta decât cea scoasă.', 'intoarcere');
      for (const s of intorc) { if (la === null) delete s.apoi; else s.apoi = la; }
    }
    a.lista.splice(a.lista.indexOf(id), 1);
    if (a.sub) a.sub.activitati = a.lista;
    // fazele și ce a ghicit agentul despre ea
    const faze = (Array.isArray(P.faze) ? P.faze : []).filter(eHarta);
    if (faze.length) {
      const rest = faze.map((x) => ({ ...x, activitati: listaDe(x.activitati).filter((y) => y !== id) })).filter((x) => x.activitati.length);
      f[relP] = puneCheia(f[relP], 'faze', rest.length ? rest : undefined);
    }
    if (Array.isArray(P.nesigur) && P.nesigur.some((x) => eHarta(x) && x.la === `activitate:${id}`)) {
      const rest = P.nesigur.filter((x) => !(eHarta(x) && x.la === `activitate:${id}`));
      f[relP] = puneCheia(f[relP], 'nesigur', rest.length ? rest : undefined);
    }
    delete f[relA(id)];
    rezumat = `„${t}” iese din proces.`;
  }
  // lista activităților principale și subprocesele, dacă s-au schimbat; apoi benzile
  if (JSON.stringify(principale) !== JSON.stringify(listaDe(P.activitati))) f[relP] = puneCheia(f[relP], 'activitati', principale);
  if (JSON.stringify(subprocese) !== JSON.stringify((Array.isArray(date(f[relP]).subprocese) ? date(f[relP]).subprocese : []).filter(eHarta))) f[relP] = puneCheia(f[relP], 'subprocese', subprocese.length ? subprocese : undefined, ['activitati']);
  if (Array.isArray(benzi) || rolNou) {
    // fără benzile trimise de pagină: cele scrise, altfel ordinea în care apar rolurile, ca pe diagrama de dinainte
    const scrise = listaDe(Array.isArray(benzi) ? benzi : listaDe(P.benzi).length ? P.benzi : ordineaDin(inainte, proces)).filter((x) => ID.test(x) && model.fisa(loc, x));
    const ordine = [...new Set([...scrise, ...(rolNou ? [rolNou] : [])])];
    if (ordine.length && JSON.stringify(ordine) !== JSON.stringify(listaDe(date(f[relP]).benzi))) f[relP] = puneCheia(f[relP], 'benzi', ordine, ['subprocese', 'activitati']);
  }

  // scrierea în propunere (una nouă abia acum, ca un gest refuzat să nu lase o propunere goală)
  if (!m) m = Pr.creeaza(loc, { om, proces });
  const pas = {};
  const dirModel = path.join(m.dir, 'model');
  for (const rel of new Set([...Object.keys(inainte), ...Object.keys(f)])) {
    if (inainte[rel] === f[rel]) continue;
    pas[rel] = inainte[rel] === undefined ? null : inainte[rel];
    const abs = path.join(dirModel, ...rel.split('/'));
    if (f[rel] === undefined) fs.rmSync(abs, { force: true });
    else { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, f[rel]); }
  }
  const gesturi = [...(m.gesturi || []), rezumat];
  const inapoi = [...(m.inapoi || []), { fisiere: pas, rezumat: m.rezumat || null, gesturi: m.gesturi || [] }].slice(-PASI_INAPOI);
  // rândul propunerii spune gesturile; cel al agentului rămâne când omul a vorbit și cu el pe aceeași propunere
  const t = gesturi.join(' ');
  Pr.actualizeaza(m, { gesturi, inapoi, rezumat: (m.conversatie || []).length ? m.rezumat : (t.length > 600 ? `${t.slice(0, 599).trimEnd()}…` : t) });
  return { propunere: m.id, rezumat };
}

// Ordinea în care apar rolurile în proces, ca pe diagramă (`diagrama.js`, `grafDin`): activitățile principale și cine
// ia decizia lor, apoi responsabilul și activitățile fiecărui subproces.
function ordineaDin(f, proces) {
  const P = date(f[cale.proces(proces)]);
  const A = (id) => (f[cale.activitate(proces, id)] ? date(f[cale.activitate(proces, id)]) : {});
  const out = [];
  const vezi = (r) => { if (r && !out.includes(String(r))) out.push(String(r)); };
  // 20 dec.: și cine ia deciziile de după ea (decizie după decizie)
  const veziDecizia = (d, rol) => {
    vezi(d.ia || rol);
    (Array.isArray(d.iesiri) ? d.iesiri : []).filter((e) => eHarta(e) && eHarta(e.decizie)).forEach((e) => veziDecizia(e.decizie, rol));
  };
  for (const id of listaDe(P.activitati)) { const a = A(id); vezi(a.rol); if (eHarta(a.decizie)) veziDecizia(a.decizie, a.rol); }
  for (const s of (Array.isArray(P.subprocese) ? P.subprocese : []).filter(eHarta)) { vezi(s.responsabil); listaDe(s.activitati).forEach((id) => vezi(A(id).rol)); }
  return out;
}

// „Înapoi un pas”: fișierele de dinaintea ultimului gest se pun la loc în propunere.
function inapoi(loc, { om, propunere }) {
  const m = Pr.citeste(loc, om, String(propunere));
  if (m.stare === 'lucreaza') throw eroare('conflict', 'Asistentul lucrează la propunere. Așteaptă să termine.', 'propunere');
  const pasi = m.inapoi || [];
  if (!pasi.length) throw eroare('validare', 'Nu mai e niciun gest de dat înapoi.', 'propunere');
  const ultim = pasi[pasi.length - 1];
  for (const [rel, t] of Object.entries(ultim.fisiere || {})) {
    if (!/^operational\/procese\/[a-z0-9][a-z0-9-]*\//.test(rel) || rel.split('/').includes('..')) continue;
    const abs = path.join(m.dir, 'model', ...rel.split('/'));
    if (t === null) fs.rmSync(abs, { force: true });
    else { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, t); }
  }
  Pr.actualizeaza(m, { inapoi: pasi.slice(0, -1), gesturi: ultim.gesturi || [], rezumat: ultim.rezumat || null });
  return { propunere: m.id, pasi: pasi.length - 1 };
}

module.exports = { FELURI, aplica, inapoi, puneCheia, desparte };
