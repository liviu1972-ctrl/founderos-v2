'use strict';
// Ritmul somnului (docs/memoria-agentilor.md §6 „Reguli de mers”, §8): ce agenți au de lucru la somnul de azi și care
// sunt săriți. Procesul `consolidare` e zilnic; un agent pe treapta „mică” e sărit până la 7 zile de la ultimul lui somn.
// Ultimul somn al unui agent e ultima notă a somnului (`memorie/somn/<data>.md`) care are o secțiune a lui. Nu cheamă
// modelul și nu scrie nimic: îl întreabă ceasul (`scadente`), ca bătaia fără nimic nou să nu pornească modelul.

const fs = require('fs');
const path = require('path');
const { cale, ziLocala } = require('./structura');
const T = require('./trepte');

const ZI = 24 * 3600 * 1000;
const nrZi = (s) => Math.round(Date.parse(`${s}T00:00:00Z`) / ZI);

// Ultima zi (AAAA-LL-ZZ) în care somnul a lucrat pentru agent, sau null.
function ultimulSomn(loc, agent) {
  const dir = path.join(loc, cale.somn());
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().reverse(); } catch { return null; }
  for (const f of fis) {
    let text = '';
    try { text = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
    if (new RegExp(`^## ${agent.replace(/[-]/g, '\\-')} · `, 'm').test(text)) return f.slice(0, 10);
  }
  return null;
}

// Agentul e sărit azi: treapta lui cere mai multe zile între somnuri decât au trecut de la ultimul.
function sarit(loc, agent, treapta, azi) {
  const z = T.margini(treapta).zileIntreSomnuri;
  if (z <= 1) return null;
  const u = ultimulSomn(loc, agent);
  if (!u || nrZi(azi) - nrZi(u) >= z) return null;
  return { ultimul: u, urmatorul: new Date((nrZi(u) + z) * ZI).toISOString().slice(0, 10) };
}

// Ce are somnul de lucru azi: { are, motiv, agenti: [{ id, treapta, deLucru, sarit }], doarSemn, verificare }. `are` e
// fals când nimic nu e nou, nicio parte nu e peste margine și verificarea memoriei nu e de făcut săptămâna asta, sau
// când tot ce e de lucru e al agenților săriți.
function deLucru(loc, { azi = ziLocala(), numeOm = null } = {}) {
  const S = require('./sursa-somnului');
  const somn = require('./somn');
  let roluri = [];
  try { roluri = require('./harta').citesteRoluri(loc).filter((r) => !r.faraAgent); } catch { roluri = []; }
  const p = S.pachet(loc, { numeOm });
  const ids = new Set([...roluri.map((r) => r.id), ...p.loturi.map((l) => l.agent).filter(Boolean)]);  const toate = somn.miscarile(loc);
  const agenti = [...ids].map((id) => {
    const r = roluri.find((x) => x.id === id);
    const treapta = r ? r.treapta : T.IMPLICITA;
    const areLot = p.loturi.some((l) => l.agent === id);
    const peste = r ? somn.peste(loc, id, treapta) : [];
    // o notă rescrisă de mână în `caiet/` se înlocuiește fără model, dar tot la somn
    const rescrise = r ? somn.rescrise(loc, id, toate) : [];
    return { id, treapta, deLucru: areLot || peste.length > 0 || rescrise.length > 0, sarit: sarit(loc, id, treapta, azi) };
  });
  // lotul organizației: discuțiile fără agent, notele zilei ale locului, o contrazicere închisă de aplicat
  const faraAgent = p.loturi.some((l) => !l.agent) || somn.areOrganizatia(loc);
  const deFacut = agenti.filter((a) => a.deLucru && !a.sarit);
  const sariti = agenti.filter((a) => a.deLucru && a.sarit);
  // verificarea săptămânală a memoriei unei organizații (memoria organizației §6): o face somnul, o dată pe săptămână
  let verificare = false;
  try { verificare = require('./verificare-memorie').deFacut(loc, azi); } catch { verificare = false; }
  const are = deFacut.length > 0 || faraAgent || p.doarSemn.length > 0 || verificare;
  const motiv = are ? null : sariti.length
    ? `nimic nou; treapta mică: ${sariti.map((a) => `${a.id} până pe ${a.sarit.urmatorul}`).join(', ')}`
    : 'nimic nou';
  return { are, motiv, agenti, doarSemn: p.doarSemn.length, verificare };
}

module.exports = { ultimulSomn, sarit, deLucru };
