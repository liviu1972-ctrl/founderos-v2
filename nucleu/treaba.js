'use strict';
// Contextul treburii (29 nov., hotărârea lui Liviu; §9, al doilea sertar). Cine lucrează la un element primește și ce
// e deasupra lui, pe scurt: la taskul unui livrabil, livrabilul, proiectul și strategia proiectului (în locul personal,
// „aria vieții”); la taskul unei activități, procesul. Plus standardul procesului sau al proiectului.
//
// Treaba e ancora, nu folderul: taskurile stau toate în `taskuri/`, deci un fișier de reguli pus în folderul procesului
// n-ar fi văzut tocmai când se lucrează. Programul urcă prin antete (task → caz → proces; task → livrabil → proiect →
// strategie) și dă textul gata făcut, oricui lucrează: sesiunii (`rol.js --task`), rulării de pe ceas, sesiunii pornite
// din pagină. Din strategie intră direcția și obiectivul; „De ce”, lung, rămâne în fișier, de deschis la nevoie.

const fs = require('fs');
const path = require('path');
const cale = require('./structura').cale;
const model = require('./model');
const { MARGINI } = require('./trepte');

const curat = (s, max) => {
  const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};
const corpFaraAntet = (text) => String(text).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();
const citeste = (loc, rel) => { try { return fs.readFileSync(path.join(loc, rel), 'utf8'); } catch { return ''; } };
const incearca = (f) => { try { return f(); } catch { return null; } };
const unix = (p) => p.split(path.sep).join('/');

// Ancora unei treburi: de la orice element dat, elementele de deasupra lui. Ce nu există se lasă deoparte, fără eroare:
// contextul ajută, nu oprește lucrul. → { proces, activitate, proiect, livrabil } (id-uri sau null).
function ancora(loc, { task = null, caz = null, proces = null, activitate = null, proiect = null, livrabil = null, strategie = null } = {}) {
  const a = { proces, activitate, proiect, livrabil, strategie };
  if (livrabil && /\//.test(livrabil)) [a.proiect, a.livrabil] = livrabil.split('/');
  if (task) {
    const T = incearca(() => require('./taskuri').gaseste(loc, task));
    if (T) {
      if (T.caz) caz = caz || T.caz;
      if (T.activitate) a.activitate = a.activitate || T.activitate;
      if (T.proiect) a.proiect = a.proiect || T.proiect;
      if (T.livrabil) a.livrabil = a.livrabil || T.livrabil;
    }
  }
  if (caz && !a.proces) {
    const C = incearca(() => require('./cazuri').gaseste(loc, caz));
    if (C) a.proces = C.proces;
  }
  return a;
}

const label = (personal) => (personal ? 'Aria vieții' : 'Strategia');

// Textul despre o strategie: titlul, starea, direcția, obiectivul cu măsura, ținta și orizontul; „De ce” doar trimis.
function despreStrategie(loc, id, { personal = false } = {}) {
  const s = model.strategii(loc).find((x) => x.id === id);
  if (!s) return null;
  const randuri = [`${label(personal)} „${curat(s.titlu, 120)}” (\`${s.id}\`)${s.stare && s.stare !== 'activa' ? `, ${s.stare === 'pauza' ? 'în pauză' : 'încheiată'}` : ''}:`];
  if (s.directia) randuri.push(`- Direcția: ${curat(s.directia, 400)}`);
  if (s.obiectiv || s.tinta) {
    const detalii = [s.masura && `măsura: ${curat(s.masura, 120)}`, s.tinta && `ținta: ${curat(s.tinta, 80)}`, s.orizont && `până la ${s.orizont}`].filter(Boolean);
    randuri.push(`- Obiectivul: ${[curat(s.obiectiv || '', 300), detalii.length ? `(${detalii.join(', ')})` : ''].filter(Boolean).join(' ')}`);
  }
  if (!s.directia && !s.obiectiv && s.descriere) randuri.push(`- Pe scurt: ${curat(s.descriere, 300)}`);
  if (s.deCe) randuri.push(`- „De ce” (presupunerile și analizele): în \`${s.cale}\`, de deschis când treaba o atinge.`);
  if (randuri.length === 1) randuri.push(`- Elementele ei (direcția, obiectivul) nu sunt scrise încă, în \`${s.cale}\`.`);
  return randuri.join('\n');
}

function despreProiect(loc, id, livrabilId, { personal = false } = {}) {
  const p = incearca(() => model.proiect(loc, id));
  if (!p) return { text: null, strategie: null };
  const l = livrabilId ? incearca(() => model.livrabil(loc, id, livrabilId)) : null;
  const etapa = l && l.etapa ? ((p.titluriEtape || {})[l.etapa] || l.etapa) : null;
  const randuri = [`Proiectul „${curat(p.titlu, 120)}” (\`${p.id}\`), ${p.stare}${etapa ? `, etapa „${curat(etapa, 80)}”` : ''}${p.responsabil ? `; responsabil ${p.responsabil}` : ''}:`];
  if (p.obiectiv) randuri.push(`- Obiectivul: ${curat(p.obiectiv, 400)}`);
  if (p.conditii) randuri.push(`- Se încheie când: ${curat(p.conditii, 300)}`);
  if (l) {
    const det = [l.stare, l.termen && `termen ${l.termen}`].filter(Boolean).join(', ');
    randuri.push(`- Livrabilul „${curat(l.titlu, 120)}” (\`${p.id}/${l.id}\`)${det ? `, ${det}` : ''}${l.criterii ? `; se acceptă când: ${curat(l.criterii, 300)}` : ''}`);
  }
  if (!p.strategie) randuri.push(`- Nu ține de ${personal ? 'nicio arie a vieții' : 'nicio strategie'}.`);
  return { text: randuri.join('\n'), strategie: p.strategie };
}

function despreProces(loc, id) {
  const p = incearca(() => model.proces(loc, id));
  if (!p) return null;
  const mp = p.macroproces ? model.macroprocese(loc).find((x) => x.id === p.macroproces) : null;
  const randuri = [`Procesul „${curat(p.titlu, 120)}” (\`${p.id}\`)${mp ? `, din macroprocesul „${curat(mp.titlu, 80)}”` : ''}${p.responsabil ? `; responsabil ${p.responsabil}` : ''}:`];
  if (p.rezultat) randuri.push(`- Rezultatul: ${curat(p.rezultat, 300)}`);
  const ce = corpFaraAntet(citeste(loc, cale.proces(id)));
  if (ce) randuri.push(`- Ce urmărește: ${curat(ce, 400)}`);
  return randuri.join('\n');
}

// Standardul procesului sau al proiectului, cu marginea unei pagini; peste ea, tăiat, cu nota care spune unde e restul.
function standard(loc, rel) {
  const t = corpFaraAntet(citeste(loc, rel)) || '';
  if (!t) return null;
  const max = MARGINI.pagina;
  return t.length > max ? `${t.slice(0, max).trimEnd()}\n\n(Tăiat la o pagină; restul e în \`${rel}\`, întreg.)` : t;
}

// Contextul treburii, gata de dat agentului. → { context, standard: { titlu, fisier, text } | null, ancora }.
// `context` e null când nu e nimic deasupra (un task liber).
function contextul(loc, date, { personal = null } = {}) {
  const a = ancora(loc, date);
  const pers = personal === null ? felul(loc) === 'personal' : personal;
  const bucati = [];
  let std = null;
  if (a.proiect) {
    const p = despreProiect(loc, a.proiect, a.livrabil, { personal: pers });
    if (p.text) bucati.push(p.text);
    if (p.strategie) { const s = despreStrategie(loc, p.strategie, { personal: pers }); if (s) bucati.push(s); }
    const t = standard(loc, cale.standardProiect(a.proiect));
    if (t) std = { titlu: 'Standardul proiectului', fisier: cale.standardProiect(a.proiect), text: t };
  } else if (a.proces) {
    const p = despreProces(loc, a.proces);
    if (p) bucati.push(p);
    const t = standard(loc, cale.standardProces(a.proces));
    if (t) std = { titlu: 'Standardul procesului', fisier: cale.standardProces(a.proces), text: t };
  } else if (a.strategie) {
    const s = despreStrategie(loc, a.strategie, { personal: pers });
    if (s) bucati.push(s);
  }
  let context = bucati.length ? bucati.join('\n\n') : null;
  if (context && context.length > MARGINI.contextTreburii) context = `${context.slice(0, MARGINI.contextTreburii - 1).trimEnd()}…`;
  return { context, standard: std, ancora: a };
}

const felul = (loc) => incearca(() => require('./structura').felulLocului(loc));

// Același context, ca bucată de text (pentru textul unei rulări sau al unei sesiuni pornite din pagină).
function text(loc, date, opt = {}) {
  const r = contextul(loc, date, opt);
  const parti = [];
  if (r.context) parti.push(`## Contextul treburii\n\n${r.context}`);
  if (r.standard) parti.push(`## ${r.standard.titlu}: \`${unix(r.standard.fisier)}\`\n\n${r.standard.text}`);
  return parti.join('\n\n');
}

module.exports = { ancora, contextul, text, despreStrategie, despreProiect, despreProces };
