'use strict';
// Procesul `consolidare` al unui loc (docs/memoria-agentilor.md §6 „Reguli de mers”): somnul agenților, un proces al
// programului (`grup: founderos`), cu declanșator pe timp, zilnic, noaptea, și o activitate autonomă a unui rol, făcută
// `prin: somn`. Șablonul stă în program (`sabloane/procese/consolidare/`); aici e așezarea lui într-un loc.
//
//   rolulSomnului(loc)      al cui e: în locul personal, asistentul; într-o organizație, agentul Yobi (`metoda`), altfel
//                           rolul care ține cunoașterea, altfel primul agent pornit; fără niciun agent pornit, null
//   instaleaza(loc, rol)    scrie procesul și activitatea din șablon, cu rolul și gazda completate; într-o organizație
//                           fără niciun agent, `rol` e null și activitatea n-are rol: o face programul somnului
//                           (memoria organizației §5: somnul e al locului, nu al unui rol)
//   punePeLoc(loc)          o singură dată, fără să strice: îl pune unde lipsește, aduce la forma nouă procesul de
//                           dinainte (care pornea un agent cu unelte), păstrând starea, gazda și rolul lui; altfel nimic

const fs = require('fs');
const path = require('path');
const { cale, dateLoc, felulLocului } = require('./structura');
const { frontmatter } = require('./yaml');

const SABLON = path.join(__dirname, '..', 'sabloane', 'procese', 'consolidare');
const ID = 'consolidare';
const ORDINE_ORG = ['metoda', 'knowledge', 'cunoastere'];

function roluriPornite(loc) {
  try { return require('./harta').citesteRoluri(loc).filter((r) => !r.pregatit && !r.faraAgent); } catch { return []; }
}

function rolulSomnului(loc) {
  const pornite = roluriPornite(loc);
  if (felulLocului(loc) === 'personal') return pornite.some((r) => r.id === 'personal-asistent') ? 'personal-asistent' : null;
  const ales = ORDINE_ORG.find((id) => pornite.some((r) => r.id === id));
  return ales || (pornite[0] ? pornite[0].id : null);
}

// Gazda (contul și calculatorul pe care rulează): pentru un rol personal, omul lui; altfel organizația, adică
// administratorul agenților.
const gazdaPentru = (loc, rol) => (/^personal-/.test(rol) ? String(dateLoc(loc).admin_agenti || 'organizatie') : 'organizatie');

function scrie(loc, rel, text) {
  fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true });
  fs.writeFileSync(path.join(loc, rel), text);
  return rel;
}

function instaleaza(loc, rol, { gazda = null, stare = null } = {}) {
  const faraRol = rol == null && felulLocului(loc) !== 'personal';
  if (!faraRol && (!rol || !fs.existsSync(path.join(loc, cale.fisa(rol))))) throw new Error(`Rolul „${rol}” nu are fișă în ${loc}.`);
  const valori = { rol: rol || '', gazda: gazda || gazdaPentru(loc, rol || '') };
  const din = (sursa) => fs.readFileSync(path.join(SABLON, sursa), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m));
  let proces = din('proces.md');
  if (stare && stare !== 'activ') proces = proces.replace(/^stare: activ$/m, `stare: ${stare}`);
  // fără agent, rândul `rol:` lipsește: activitatea o face programul somnului, nu un agent
  const activitate = faraRol ? din(`activitati/${ID}.md`).replace(/^rol: *\r?\n/m, '') : din(`activitati/${ID}.md`);
  return { proces: scrie(loc, cale.proces(ID), proces), activitate: scrie(loc, cale.activitate(ID, ID), activitate) };
}

const citeste = (loc, rel) => { try { return frontmatter(fs.readFileSync(path.join(loc, rel), 'utf8')).date || {}; } catch { return null; } };

// → { pus | adus | deja | faraAgent | altul: true, rol?, fisiere? }
function punePeLoc(loc) {
  const p = citeste(loc, cale.proces(ID));
  if (p) {
    // un proces `consolidare` care nu e al programului (altul decât grupul founderos) rămâne neatins
    if (String(p.grup || '') !== 'founderos') return { altul: true };
    const a = citeste(loc, cale.activitate(ID, ID));
    if (a && String(a.prin || '') === 'somn') return { deja: true, rol: String(a.rol || '') };
    // forma de dinainte (un agent cu unelte, săptămânal): rolul ei rămâne dacă are încă agent pornit
    const vechi = a && a.rol && roluriPornite(loc).some((r) => r.id === String(a.rol)) ? String(a.rol) : rolulSomnului(loc);
    const org = felulLocului(loc) !== 'personal';
    if (!vechi && !org) return { faraAgent: true };
    for (const f of fs.readdirSync(path.join(loc, cale.activitati(ID))).filter((x) => x.endsWith('.md') && x !== `${ID}.md`)) {
      fs.rmSync(path.join(loc, cale.activitati(ID), f), { force: true });
    }
    const fisiere = instaleaza(loc, vechi, { gazda: p.gazda ? String(p.gazda) : null, stare: p.stare ? String(p.stare) : null });
    return { adus: true, rol: vechi, fisiere };
  }
  const rol = rolulSomnului(loc);
  // o organizație fără niciun agent are și ea somnul: al locului, fără rol (memoria organizației §5)
  if (!rol && felulLocului(loc) === 'personal') return { faraAgent: true };
  return { pus: true, rol, fisiere: instaleaza(loc, rol) };
}

// Rândul pentru om, după `punePeLoc`; null când n-a fost nimic de făcut.
function rand(loc, r) {
  const nume = path.basename(loc);
  if (r.pus) return r.rol ? `Somnul agenților e pus în ${nume}, la ${r.rol}: rulează noaptea, între 1 și 5.` : `Somnul organizației e pus în ${nume}: rulează noaptea, între 1 și 5, fără niciun agent.`;
  if (r.adus) return `Consolidarea din ${nume} e adusă la forma nouă: somnul agenților, zilnic, noaptea, la ${r.rol || 'programul somnului, fără agent'}.`;
  return null;
}

module.exports = { ID, SABLON, rolulSomnului, gazdaPentru, instaleaza, punePeLoc, rand };
