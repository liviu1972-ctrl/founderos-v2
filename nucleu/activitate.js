'use strict';
// „Activitatea mea” peste toate locurile omului (pachetul 19), doar citire: ce îi revine omului de la calculator în
// fiecare loc de pe acest calculator (locul personal și organizațiile de sub aceeași rădăcină) în care e membru.
// Din v1 (`punte/activitate.js`, Puntea V4, „activitatea mea peste OS-uri”), redus la ce are v2 în instantaneu:
//   de_facut     taskurile deschise de care răspunde („taskurile mele” ale fiecărui loc);
//   te_asteapta  taskurile deschise ale altora în care are ceva de făcut: verificator, participant, cel care continuă
//                sau un pas din checklist al lui (aceeași regulă ca „te așteaptă” din interfața de bază);
//   delegate     taskurile deschise cerute de el, cu alt responsabil.
// Un loc se citește doar dacă omul e în `membri.yaml` al lui (v1, `cineSunt`). Se citesc doar taskurile, prin
// instantaneu; nu se întorc căi, iar un loc care nu se poate citi se spune cu un motiv general (v1: mesajul unei
// erori poate conține căi). Scrierea rămâne în locul taskului, din interfața lui.

const fs = require('fs');
const path = require('path');
const C = require('./contract');
const { locurile, membri } = require('./structura');

const DESCHIS = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
const MAX_PE_LOC = 200;
const MOTIV_EROARE = 'datele nu se pot citi acum';
const PROGRAM = path.resolve(__dirname, '..', 'interfata.js');

const scurt = (t) => ({ cheie: t.cheie, id: t.id, titlu: t.titlu, stare: t.stare, termen: t.campuri.termen || null, prioritate: t.campuri.prioritate || null, responsabil: t.responsabil });
const dupaTermen = (a, b) => String(a.termen || '9999').localeCompare(String(b.termen || '9999'));

function teAsteapta(t, eu) {
  const c = t.campuri;
  if (c.verificator === eu) return t.stare === 'de_verificat' ? 'de verificat de tine' : 'tu verifici';
  if (c.continua === eu) return 'continui tu';
  if ((c.participanti || []).includes(eu)) return 'participi';
  if ((c.pasi || []).some((p) => !p.gata && p.executant === eu)) return 'ai un pas';
  return null;
}

// Un loc: ce îi revine omului în el.
function inLoc(loc, om) {
  const inst = C.instantaneu(loc, { inchise: 0, om });
  const eu = `om:${om}`;
  const actori = Object.fromEntries(inst.actori.map((a) => [a.ref, a.nume]));
  const nume = (ref) => actori[ref] || String(ref || '').replace(/^[a-z]+:/, '');
  const deschise = inst.elemente.filter((e) => e.tip === 'task' && DESCHIS.includes(e.stare) && !e.campuri.cos);
  const deFacut = deschise.filter((t) => t.responsabil === eu).map(scurt);
  const asteapta = deschise.filter((t) => t.responsabil !== eu).map((t) => [t, teAsteapta(t, eu)]).filter(([, de]) => de)
    .map(([t, de]) => ({ ...scurt(t), de, cine: nume(t.responsabil) }));
  const delegate = deschise.filter((t) => t.responsabil !== eu && t.campuri.solicitant === eu && !teAsteapta(t, eu)).map((t) => ({ ...scurt(t), cine: nume(t.responsabil) }));
  return {
    de_facut: deFacut.sort(dupaTermen).slice(0, MAX_PE_LOC),
    te_asteapta: asteapta.sort(dupaTermen).slice(0, MAX_PE_LOC),
    delegate: delegate.sort(dupaTermen).slice(0, MAX_PE_LOC),
    nume: inst.loc.nume, fel: inst.loc.fel, proba: inst.loc.proba,
  };
}

// Toate locurile omului de pe acest calculator; `curent` e locul servit (primul în listă).
function activitatea(curent, om) {
  const aici = fs.realpathSync(curent);
  const toate = locurile(aici).map((l) => { try { return fs.realpathSync(l); } catch { return l; } });
  if (!toate.some((l) => l.toLowerCase() === aici.toLowerCase())) toate.unshift(aici);
  const ordonate = [aici, ...toate.filter((l) => l.toLowerCase() !== aici.toLowerCase())];
  const r = [];
  for (const loc of ordonate) {
    if (!membri(loc).includes(om)) continue;
    const id = path.basename(loc);
    // ce scrie omul în alt loc, scrie din interfața acelui loc, pe alt port
    const comanda = loc === aici ? null : `node "${PROGRAM}" porneste --loc "${loc}" --port ${3231 + r.length} --deschide`;
    try { r.push({ id, curent: loc === aici, comanda, ...inLoc(loc, om) }); } catch { r.push({ id, curent: loc === aici, comanda, eroare: MOTIV_EROARE }); }
  }
  return { om, locuri: r };
}

module.exports = { activitatea, inLoc };
