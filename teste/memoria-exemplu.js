'use strict';
// Memoria unei asistente inventate (Ada, a Ilincăi Marin), făcută prin program: conversații în forma conversiei și trei
// nopți de somn cu un model fals, care întoarce candidații. Folosită de testele memoriei agentului (memoria-agentilor.md
// §9) și, pe același drum, la proba pe viu și la exemplele contractului. Nimic real: oamenii și discuțiile sunt inventate.
//
//   faLocul(dir, { fel, roluri })   un loc de probă (loc.yaml, membri.yaml, fișele), dacă nu există deja
//   conversatia(dir, nume, opt)     o conversație în `memorie/conversatii/`, ca la conversie
//   nopti(dir, { rol, zile })       trei nopți de somn pentru agent, cu adăugat, întărit, urcat, înlocuit
//
// Nopțile: 20, 21 și 22 nov. 2026 (sau `zile`), fiecare cu conversațiile din ziua de dinainte.

const fs = require('fs');
const path = require('path');
const { text: textConv } = require('../nucleu/conversatii');
const somn = require('../nucleu/somn');

const AS = 'personal-asistent';

function faLocul(dir, { fel = 'personal', roluri = { [AS]: 'Ada' }, membri = [['ilinca', 'Ilinca Marin']], nume = 'Proba' } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(path.join(dir, 'loc.yaml'))) fs.writeFileSync(path.join(dir, 'loc.yaml'), `id: ${path.basename(dir)}\nnume: ${nume}\nfel: ${fel}\n`);
  if (!fs.existsSync(path.join(dir, 'membri.yaml'))) fs.writeFileSync(path.join(dir, 'membri.yaml'), `membri:\n${membri.map(([id, n]) => `  - id: ${id}\n    nume: ${n}\n`).join('')}`);
  for (const [id, r] of Object.entries(roluri)) {
    const { personaj, memorie } = typeof r === 'string' ? { personaj: r } : r;
    const f = path.join(dir, 'roluri', id, 'fisa.md');
    if (fs.existsSync(f)) continue;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, `---\nid: ${id}\npersonaj: "${personaj}"\n${memorie ? `memorie: ${memorie}\n` : ''}---\n\n# ${personaj}\n`);
  }
  fs.mkdirSync(path.join(dir, 'memorie'), { recursive: true });
  if (!fs.existsSync(path.join(dir, 'memorie', 'stare.md'))) fs.writeFileSync(path.join(dir, 'memorie', 'stare.md'), '# Starea locului\n\n## Fire active\n\n- nimic deschis\n');
  return dir;
}

// `mesaje`: [rol, text], cu rolurile conversiei (`om`, `model`, `unealta`, `platforma`); titlul e al conversației.
// `agent`: { id, semnatura }, agentul cu care a pornit sesiunea (într-o organizație, conversația e a lui).
function conversatia(dir, nume, { zi, ora = '09:00', titlu, mesaje, om = 'ilinca', numeOm = 'Ilinca Marin', agent = null }) {
  const t = `${zi}T${ora}:00.000Z`;
  const roluri = agent ? [{ id: agent.id, nume: [agent.id], semnatura: agent.semnatura || agent.id, personal: false }] : [];
  const md = textConv({ info: { sesiune: `s-${nume}`, inceput: t, sfarsit: t, modele: [], titlu: titlu || nume, agentSesiune: agent ? agent.id : null }, mesaje: mesaje.map(([rol, x]) => ({ t, rol, text: x })) },
    { loc: 'proba', om, numeOm, sursa: 's', roluri });
  const rel = `memorie/conversatii/${zi.slice(0, 4)}/${zi.slice(5, 7)}/${zi}-${nume}.md`;
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), md);
  return rel;
}

// Modelul fals: întoarce candidații pentru extragere, un extras pentru profil și nimic de contopit.
const model = (candidati) => async (a) => (a.fel === 'extragere' ? { candidati: candidati(a) } : a.fel === 'extras' ? { text: 'Ilinca Marin conduce Tipografia Delta; lucrează cu Mădălina (facturi) și cu Radu (tura de zi).' } : { generale: [] });
const numele = (a, inceput) => (new RegExp(`^- (n-[a-z0-9]+)(?: \\([^)]*\\))?: ${inceput}`, 'm').exec(a.text) || [])[1];
const c = (o) => ({ fel: 'meserie', provenienta: 'dedus de model', temei: 'lucru', ...o });

const TEXTE = {
  facturi: 'Facturile pentru Tipografia Delta le trimit la Mădălina, nu la Ilinca.',
  whatsapp: 'Legătura cu WhatsApp poate rămâne „în pornire”; verific întâi starea, apoi trimit.',
  luni: 'Lunea vin cele mai multe emailuri; rezumatul de luni iese mai lung.',
  sedinta10: 'Ședințele de luni cu tura de zi le pun la 10.',
  sedinta930: 'Ședințele de luni cu tura de zi le pun la 9:30, nu la 10.',
  scurt: 'Pe WhatsApp îi scriu Ilincăi scurt, fără formule.',
  radu: 'Radu e șeful turei de zi la tipografie.',
  newsletter: 'Newsletterele nu intră în rezumatul de dimineață.',
};

async function nopti(dir, { rol = AS, zile = ['2026-11-20', '2026-11-21', '2026-11-22'], personal = true } = {}) {
  const [z1, z2, z3] = zile;
  const ieri = (z) => new Date(Date.parse(`${z}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);
  const c1 = conversatia(dir, 'factura-de-la-antalis', { zi: ieri(z1), titlu: 'Factura de la Antalis', mesaje: [
    ['om', 'Ada, unde trimit factura de la Antalis?'], ['model', 'O trimit Ilincăi?'], ['om', 'nu mie, Mădălinei. tot ce e factură pentru tipografie merge direct la ea'],
    ['om', 'și ședința de luni cu tura de zi pune-o la 10'], ['om', 'pe whatsapp scrie-mi scurt, fără formule'],
    ['unealta', 'Bash: {"command":"wa status"}'], ['model', 'Legătura WhatsApp era „în pornire”; am așteptat și am trimis.'], ['om', 'scoate newsletterele din rezumat, nu le citesc oricum']] });
  await somn.ruleaza(dir, { cheama: model(() => [
    c({ text: TEXTE.facturi, provenienta: 'spus de om', temei: 'omul', indreptare: true, vorbe: 'tot ce e factură pentru tipografie merge direct la ea', tema: 'facturi', conversatia: c1 }),
    c({ text: TEXTE.sedinta10, provenienta: 'spus de om', temei: 'omul', indreptare: true, vorbe: 'ședința de luni cu tura de zi pune-o la 10', tema: 'calendar', conversatia: c1 }),
    c({ text: TEXTE.whatsapp, provenienta: 'verificat în sursă', tema: 'whatsapp', conversatia: c1, sursa: 'răspunsul legăturii WhatsApp' }),
    c({ text: TEXTE.luni, tema: 'email', conversatia: c1 }),
    c({ text: TEXTE.newsletter, provenienta: 'spus de om', temei: 'omul', vorbe: 'scoate newsletterele din rezumat', tema: 'email', conversatia: c1 }),
    ...(personal ? [c({ fel: 'preferinta', text: TEXTE.scurt, provenienta: 'spus de om', temei: 'omul', vorbe: 'pe whatsapp scrie-mi scurt, fără formule', conversatia: c1, titlu: 'Scurt pe WhatsApp' }),
      c({ fel: 'despre-om', text: TEXTE.radu, provenienta: 'dedus de model', fisier_profil: 'oameni', conversatia: c1 })] : []),
  ]), azi: z1, agenti: null });
  const c2 = conversatia(dir, 'factura-de-curent', { zi: ieri(z2), titlu: 'Factura de curent', mesaje: [
    ['om', 'A venit factura de curent; tot la Mădălina, da?'], ['model', 'Da, la Mădălina.'], ['unealta', 'Bash: {"command":"wa status"}'], ['model', 'Legătura era iar „în pornire”.']] });
  await somn.ruleaza(dir, { cheama: model((a) => [
    c({ text: 'la fel', aceeasi_cu: numele(a, 'Facturile pentru'), provenienta: 'spus de om', temei: 'omul', vorbe: 'tot la Mădălina', conversatia: c2 }),
    c({ text: 'la fel', aceeasi_cu: numele(a, 'Legătura cu WhatsApp'), provenienta: 'verificat în sursă', conversatia: c2 }),
  ]), azi: z2 });
  const c3 = conversatia(dir, 'sedinta-de-luni', { zi: ieri(z3), titlu: 'Ședința de luni', mesaje: [
    ['om', 'de acum ședința de luni e la 9:30, nu mai e la 10'], ['model', 'Am notat.'], ['unealta', 'Bash: {"command":"wa status"}'], ['model', 'Legătura WhatsApp, „în pornire” încă o dată.']] });
  await somn.ruleaza(dir, { cheama: model((a) => [
    c({ text: TEXTE.sedinta930, provenienta: 'spus de om', temei: 'omul', indreptare: true, vorbe: 'de acum ședința de luni e la 9:30, nu mai e la 10', tema: 'calendar', inlocuieste: numele(a, 'Ședințele de luni'), conversatia: c3 }),
    c({ text: 'la fel', aceeasi_cu: numele(a, 'Legătura cu WhatsApp'), provenienta: 'verificat în sursă', conversatia: c3 }),
  ]), azi: z3 });
  return { c1, c2, c3 };
}

module.exports = { AS, TEXTE, faLocul, conversatia, nopti, model };
