'use strict';
// Măsurătorile programului pentru `doar_daca` (rețeta 3, raportul 111, §5c; raportul 113): un proces pe timp poate cere
// să pornească modelul doar când programul are ce să-i arate. La scadență, ceasul face măsurătoarea, fără model; când
// iese goală, rularea se încheie „sarita”, ca somnul fără nimic nou, iar bătaia rămâne goală (frâna o oprește, 0
// tokeni). Când are ceva, textul ei e punctul de plecare al rulării.
//
// O măsurătoare se scrie `doar_daca: <nume>` sau, la cele cu un număr, `doar_daca: <nume>:<număr>`. Registrul e mic și
// se lărgește aici: un nume nou, ce spune pe pagină și funcția care măsoară.
//
//   goluri-model            golurile proceselor organizației (ce nu spune modelul, „de lămurit”; fără cele despre
//                           founderOS) și problemele verificării modelului
//   verificare-memorie      constatările ultimei verificări săptămânale a memoriei care se mai țin
//   observatii-vechi[:N]    observațiile din Jurnal deschise de peste N zile (fără număr, marginea verificării memoriei)
//
//   citeste(v)                    { nume, numar } sau null
//   problema(v)                   ce nu se citește, sau null
//   cand(v)                       „doar când …”, pentru pagina și harta organizației
//   masoara(loc, v, { acum })     { are, numar, text, motiv }

const { ziLocala } = require('./structura');

const MAX_RANDURI = 25;
const ziUTC = (s) => Date.parse(`${String(s).slice(0, 10)}T00:00:00Z`);
const zileIntre = (a, b) => Math.round((ziUTC(b) - ziUTC(a)) / 864e5);
// „o zi”, „14 zile”, „30 de zile”
const zile = (n) => (n === 1 ? 'o zi' : `${n} ${n % 100 >= 20 || n % 100 === 0 ? 'de ' : ''}zile`);

// Rândurile, cel mult MAX_RANDURI, cu restul numărat.
function randuri(lista) {
  const r = lista.slice(0, MAX_RANDURI).map((x) => `- ${String(x).replace(/\s+/g, ' ').trim()}`);
  if (lista.length > MAX_RANDURI) r.push(`- și încă ${lista.length - MAX_RANDURI}`);
  return r.join('\n');
}

const MASURATORI = {
  'goluri-model': {
    cand: () => 'doar când modelul are goluri',
    masoara(loc) {
      const model = require('./model');
      const out = [];
      // doar procesele organizației: cele despre founderOS (somnul, raportul lunar) le pune programul, cu activități
      // fără rol cu voie, deci golurile lor nu sunt de lămurit de nimeni (la proba din 1 dec., somnul dădea mereu două)
      for (const p of model.procese(loc).filter((x) => x.grup !== 'founderos')) {
        for (const g of model.goluri(loc, p)) out.push(`„${p.titlu}”: ${g.intrebare}`);
      }
      for (const m of model.verifica(loc)) out.push(m);
      return { lista: out, titlu: 'Golurile modelului organizației', gol: 'modelul nu are goluri' };
    },
  },
  'verificare-memorie': {
    cand: () => 'doar când verificarea memoriei a găsit ceva',
    masoara(loc, { zi }) {
      const V = require('./verificare-memorie');
      const s = V.citesteSemn(loc);
      if (!s) return { lista: [], gol: 'nicio verificare a memoriei încă' };
      const tin = s.constatari.filter((c) => V.tineInca(loc, c, zi));
      return { lista: tin.map((c) => `${c.text}${c.detaliu ? ` ${c.detaliu}` : ''}`), titlu: `Ce a găsit verificarea memoriei din ${s.zi || s.saptamana} și se mai ține`, gol: `verificarea memoriei din ${s.zi || s.saptamana} n-a găsit nimic care să se mai țină` };
    },
  },
  'observatii-vechi': {
    numar: true,
    implicit: () => require('./trepte').MARGINI.zileObservatieVeche,
    cand: (n) => `doar când sunt observații deschise de peste ${zile(n)}`,
    masoara(loc, { zi, numar }) {
      const J = require('./jurnal');
      let lista = [];
      try { lista = J.lista(loc, { stare: J.STARI_DESCHISE }); } catch { lista = []; }
      const vechi = lista.map((o) => ({ o, z: zileIntre(o.id.slice(0, 10), zi) })).filter((x) => x.z > numar).sort((a, b) => b.z - a.z);
      return { lista: vechi.map(({ o, z }) => `„${String(o.subiect || o.text || o.id).replace(/\s+/g, ' ').slice(0, 120)}” (${o.id}), deschisă de ${zile(z)}`), titlu: `Observațiile deschise de peste ${zile(numar)}`, gol: `nicio observație deschisă de peste ${zile(numar)}` };
    },
  },
};
const NUME = Object.keys(MASURATORI);

function citeste(v) {
  const m = /^([a-z][a-z-]*[a-z])(?::(\d{1,4}))?$/.exec(String(v == null ? '' : v).trim());
  if (!m || !Object.hasOwn(MASURATORI, m[1])) return null;
  const x = MASURATORI[m[1]];
  if (m[2] && !x.numar) return null;
  return { nume: m[1], numar: x.numar ? (m[2] ? Number(m[2]) : x.implicit()) : null };
}

function problema(v) {
  const m = /^([a-z][a-z-]*[a-z])(?::(\d{1,4}))?$/.exec(String(v == null ? '' : v).trim());
  if (!m || !Object.hasOwn(MASURATORI, m[1])) return `nu e o măsurătoare a programului (${NUME.join(', ')})`;
  if (m[2] && !MASURATORI[m[1]].numar) return `măsurătoarea „${m[1]}” nu primește un număr`;
  if (m[2] && Number(m[2]) < 1) return 'numărul e de la 1';
  return null;
}

const cand = (v) => { const c = citeste(v); return c ? MASURATORI[c.nume].cand(c.numar) : `doar dacă „${v}” (măsurătoare necitită)`; };

// Măsoară, fără model. O măsurătoare care cade nu oprește procesul: rularea pornește, cu motivul spus (mai bine o
// rulare în plus decât un proces care tace din cauza programului).
function masoara(loc, v, { acum = new Date() } = {}) {
  const c = citeste(v);
  if (!c) return { are: true, numar: null, text: null, motiv: `doar_daca „${v}” nu se citește; rularea pornește oricum` };
  const zi = ziLocala(acum);
  let r;
  try { r = MASURATORI[c.nume].masoara(loc, { zi, numar: c.numar }); } catch (e) { return { are: true, numar: null, text: null, motiv: `măsurătoarea „${c.nume}” n-a mers (${e.message}); rularea pornește oricum` }; }
  const n = r.lista.length;
  if (!n) return { are: false, numar: 0, text: null, motiv: `nimic de arătat: ${r.gol}` };
  return { are: true, numar: n, text: `${r.titlu} (${n}):\n${randuri(r.lista)}`, motiv: null };
}

module.exports = { NUME, MASURATORI, citeste, problema, cand, masoara };
