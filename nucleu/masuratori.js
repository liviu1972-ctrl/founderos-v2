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
//   de-discutat             observațiile puse de discutat, care așteaptă sesiunea de Jurnal (pachetul asistentului de sistem,
//                           raportul 119)
//
// Mai multe măsurători se dau ca listă, `doar_daca: [goluri-model, observatii-vechi]` (în model, „a, b”): procesul
// pornește când oricare are ceva, iar punctul de plecare le are pe toate cele pline, una după alta (raportul 119:
// verificarea săptămânală a asistentului de sistem privește trei).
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
      // golurile organizației întregi (metodologia 1.4, §3a): obiectul pe care nu-l face nimeni, numele dublu,
      // promisiunea lipsă; tot ontologia, pe care o verifică asistentul de sistem (raportul 119)
      for (const g of require('./obiecte').goluriOrganizatie(loc)) out.push(g.intrebare);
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
  'de-discutat': {
    cand: () => 'doar când sunt observații de discutat',
    masoara(loc) {
      const J = require('./jurnal');
      let lista = [];
      try { lista = J.lista(loc, { stare: ['de_discutat'] }); } catch { lista = []; }
      return { lista: lista.map((o) => `„${String(o.subiect || o.text || o.id).replace(/\s+/g, ' ').slice(0, 120)}” (${o.id})${o.despre ? `, despre ${o.despre}` : ''}`), titlu: 'Observațiile de discutat', gol: 'nicio observație de discutat' };
    },
  },
};
const NUME = Object.keys(MASURATORI);

// Bucățile unei valori `doar_daca`: o listă YAML sau un text cu virgule („a, b”), fiecare cu numele lui.
const bucati = (v) => (Array.isArray(v) ? v : String(v == null ? '' : v).split(',')).map((x) => String(x == null ? '' : x).trim()).filter(Boolean);

function citesteUna(s) {
  const m = /^([a-z][a-z-]*[a-z])(?::(\d{1,4}))?$/.exec(s);
  if (!m || !Object.hasOwn(MASURATORI, m[1])) return null;
  const x = MASURATORI[m[1]];
  if (m[2] && !x.numar) return null;
  return { nume: m[1], numar: x.numar ? (m[2] ? Number(m[2]) : x.implicit()) : null };
}

// Prima măsurătoare citită (forma veche, cu un singur nume); `toate` le dă pe toate, sau null dacă una nu se citește.
function citeste(v) {
  const t = toate(v);
  return t ? t[0] : null;
}
function toate(v) {
  const b = bucati(v);
  if (!b.length) return null;
  const l = b.map(citesteUna);
  return l.every(Boolean) ? l : null;
}

function problemaUna(s) {
  const m = /^([a-z][a-z-]*[a-z])(?::(\d{1,4}))?$/.exec(s);
  if (!m || !Object.hasOwn(MASURATORI, m[1])) return `nu e o măsurătoare a programului (${NUME.join(', ')})`;
  if (m[2] && !MASURATORI[m[1]].numar) return `măsurătoarea „${m[1]}” nu primește un număr`;
  if (m[2] && Number(m[2]) < 1) return 'numărul e de la 1';
  return null;
}
function problema(v) {
  const b = bucati(v);
  if (!b.length) return `nu e o măsurătoare a programului (${NUME.join(', ')})`;
  for (const s of b) { const p = problemaUna(s); if (p) return b.length > 1 ? `„${s}”: ${p}` : p; }
  return null;
}

// „doar când modelul are goluri sau sunt observații de discutat”
function cand(v) {
  const t = toate(v);
  if (!t) return `doar dacă „${bucati(v).join(', ')}” (măsurătoare necitită)`;
  const l = t.map((c) => MASURATORI[c.nume].cand(c.numar));
  return l.length === 1 ? l[0] : `${l[0]}${l.slice(1).map((x, i) => `${i === l.length - 2 ? ' sau' : ','} ${x.replace(/^doar când /, '')}`).join('')}`;
}

// Măsoară, fără model. O măsurătoare care cade nu oprește procesul: rularea pornește, cu motivul spus (mai bine o
// rulare în plus decât un proces care tace din cauza programului). La o listă: pornește când oricare are ceva.
function masoara(loc, v, { acum = new Date() } = {}) {
  const t = toate(v);
  if (!t) return { are: true, numar: null, text: null, motiv: `doar_daca „${bucati(v).join(', ')}” nu se citește; rularea pornește oricum` };
  const zi = ziLocala(acum);
  const pline = [];
  const goale = [];
  for (const c of t) {
    let r;
    try { r = MASURATORI[c.nume].masoara(loc, { zi, numar: c.numar }); } catch (e) { return { are: true, numar: null, text: null, motiv: `măsurătoarea „${c.nume}” n-a mers (${e.message}); rularea pornește oricum` }; }
    if (r.lista.length) pline.push(r); else goale.push(r.gol);
  }
  if (!pline.length) return { are: false, numar: 0, text: null, motiv: `nimic de arătat: ${goale.join('; ')}` };
  return { are: true, numar: pline.reduce((s, r) => s + r.lista.length, 0), text: pline.map((r) => `${r.titlu} (${r.lista.length}):\n${randuri(r.lista)}`).join('\n\n'), motiv: null };
}

module.exports = { NUME, MASURATORI, citeste, toate, problema, cand, masoara };
