'use strict';
// Memoria organizației, cum o vede omul în aplicație (docs/memoria-organizatiei.md §12; contractul 1.13). Doar citire:
// nimic din memorie nu se editează din pagină. Două citiri, ca la memoria agentului (`memoria-agentului.js`):
//   - rezumatul, în instantaneu (`memorieOrganizatie`): regulamentul (câte reguli, cât de lung, când s-a schimbat),
//     hotărârile, cunoașterea (pagini, fapte, câte vechi), standardele proceselor și ce a adus ultimul somn al locului;
//   - memoria întreagă, la cerere (`GET /server/memoria-organizatiei`): nopțile somnului cu ce au pus în memoria
//     organizației (faptele de pe pagini, hotărârile, observațiile, notele discuțiilor, vorbele diferite), regulamentul
//     cum e scris în `reguli.md`, hotărârile cu vorbele lor, paginile cunoașterii cu proprietarul, termenul și „veche”,
//     fiecare notă cu drumul ei și cu omul care a spus-o, și standardele proceselor.
// Nu se inventează nimic: ce programul nu ține (ce hotărâre a schimbat o regulă a regulamentului, câte comenzi spun
// ceva) nu apare.
//
//   rezumat(loc, { acum, stare })        pentru instantaneu; null în locul personal
//   memoria(loc, { acum })               memoria întreagă
//   noptile(miscari, randuri, gaseste)   nopțile cu ce s-a pus în memoria organizației, cele mai noi întâi
//   felul(m)                             ce fel de lucru a atins o mișcare a somnului (fapt, hotărâre, observație, notă)
//   hotararea(h)                         vorbele și „ce a schimbat”, din textul unei hotărâri
//   reguliIn(text)                       câte reguli are un text (rândurile de listă)
//   omulNotei(n, membri)                 omul care a spus o notă, din discuția ei sau din sursă

const fs = require('fs');
const path = require('path');
const { cale, ziLocala, felulLocului } = require('./structura');
const C = require('./caiet');
const K = require('./cunoastere');
const H = require('./decizii');
const MA = require('./memoria-agentului');
const { MARGINI } = require('./trepte');
const { slug } = require('./om');

const NOPTI = 10;
const citeste = (loc, rel) => { try { return fs.readFileSync(path.join(loc, rel), 'utf8'); } catch { return null; } };
const incearca = (fn, implicit) => { try { return fn(); } catch { return implicit; } };

// ---------- Oamenii ----------

function membrii(loc) {
  return incearca(() => require('./sursa-somnului').membrii(loc), []).filter((x) => x && x.id).map((x) => ({ id: String(x.id), nume: x.nume ? String(x.nume) : String(x.id) }));
}
const omul = (membri, ref) => { const id = String(ref || '').replace(/^(om|asistent):/, ''); return membri.find((m) => m.id === id) || null; };

// Omul care a spus o notă: din discuția ei (antetul conversației), altfel din începutul sursei („Luciana Pop, discuția…”,
// „Andreea Stan, adus din locul personal, …”), dacă e un membru. → { om, numeOm } sau nimic.
function omulNotei(n, membri) {
  const d = n.deUnde && n.deUnde.discutia;
  const dinDisc = d && d.om ? omul(membri, d.om) : null;
  if (dinDisc) return { om: dinDisc.id, numeOm: dinDisc.nume };
  const cap = String(n.sursa || '').split(',')[0].trim();
  const m = cap ? membri.find((x) => slug(x.nume) === slug(cap) || x.id === cap) : null;
  return m ? { om: m.id, numeOm: m.nume } : { om: null, numeOm: null };
}

// ---------- Ce s-a schimbat, din Git ----------

// Ultima schimbare a unor fișiere, din istoricul locului: ziua și cine (omul, când numele din Git e al unui membru).
// Un loc fără depozitul lui nu întreabă Git: altfel ar răspunde depozitul de deasupra.
function ultimaSchimbare(loc, cai, membri = []) {
  if (!fs.existsSync(path.join(loc, '.git', 'HEAD'))) return null;
  const r = incearca(() => require('./sincronizare').git(loc, ['log', '-1', '--format=%cs%x09%an', '--', ...cai], { timeout: 10000 }), null);
  if (!r || r.cod !== 0) return null;
  const [zi, autor] = String(r.out || '').trim().split('\t');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(zi || '')) return null;
  const m = autor ? membri.find((x) => slug(x.nume) === slug(autor) || x.id === slug(autor)) : null;
  return { la: zi, de: m ? m.id : null };
}

// ---------- Regulamentul ----------

// Regulile sunt rândurile de listă (cu liniuță, steluță sau număr); textul liber din jur nu se numără.
const reguliIn = (t) => String(t || '').split(/\r?\n/).filter((r) => /^\s*(?:[-*]|\d+[.)])\s+\S/.test(r)).length;

function regulamentul(loc, membri, { cuText = false, cuGit = true } = {}) {
  const t = citeste(loc, 'reguli.md');
  const s = cuGit && t != null ? ultimaSchimbare(loc, ['reguli.md'], membri) : null;
  return {
    reguli: reguliIn(t), caractere: t == null ? 0 : t.length, peste: t != null && t.length > MARGINI.pagina,
    schimbatLa: s ? s.la : null, schimbatDe: s ? s.de : null, ...(cuText ? { text: t } : {}),
  };
}

// ---------- Hotărârile ----------

// Din textul unei hotărâri: vorbele omului (citatul de sub „## Vorbele”) și ce a schimbat (sub „## Ce a schimbat”).
function hotararea(text) {
  const sectiune = (titlu) => { const m = new RegExp(`^##[ \\t]+${titlu}[ \\t]*\\r?\\n([\\s\\S]*?)(?=^##[ \\t]|$(?![\\s\\S]))`, 'm').exec(String(text || '')); return m ? m[1].trim() : null; };
  const v = sectiune('Vorbele');
  const vorbe = v ? v.split(/\r?\n/).map((r) => r.replace(/^>\s?/, '').trim()).filter(Boolean).join(' ') : null;
  const ce = sectiune('Ce a schimbat');
  return { vorbe: vorbe || null, ceASchimbat: ce ? ce.split(/\r?\n/).filter((r) => !/^Înlocuiește hotărârea /.test(r.trim())).join(' ').replace(/\s+/g, ' ').trim() || null : null };
}

function hotararile(loc, membri) {
  const l = incearca(() => H.lista(loc), []);
  const conv = new Map();
  return l.map((x) => {
    const o = omul(membri, x.hotaratDe);
    const veche = l.find((y) => y.inlocuitaDe && y.inlocuitaDe.replace(/\.md$/, '') === x.id);
    return {
      id: x.id, titlu: x.titlu, data: x.data, hotaratDe: x.hotaratDe ? `om:${String(x.hotaratDe).replace(/^om:/, '')}` : null, numeOm: o ? o.nume : null,
      ...hotararea(x.text), discutia: x.conversatia ? MA.discutia(loc, x.conversatia, conv) : null,
      inlocuieste: veche ? veche.id : null, inlocuitaDe: x.inlocuitaDe ? x.inlocuitaDe.replace(/\.md$/, '') : null, retrasa: x.retrasa || null,
    };
  }).sort((a, b) => String(b.data).localeCompare(String(a.data)) || b.id.localeCompare(a.id));
}

// ---------- Cunoașterea ----------

// Contextul notelor paginilor, ca la caiet: mișcările somnului pe nume, istoricul cunoașterii, conversațiile citite.
function context(loc, miscari) {
  const peNume = new Map();
  for (const m of miscari) {
    if (m.miscare === 'aceeași') continue;
    if (!peNume.has(m.nume)) peNume.set(m.nume, []);
    peNume.get(m.nume).push(m);
  }
  const vechi = new Map(C.aniIstoric(loc, K.RADACINA).flatMap((a) => C.citesteParte(loc, K.RADACINA, `istoric/${a}`).note).filter((n) => n.nume).map((n) => [n.nume, n]));
  return { loc, personal: false, peNume, vechi, conv: new Map() };
}

function notaPaginii(n, unde, ctx, membri, titluri) {
  const x = MA.faNota(n, unde, ctx);
  // drumul notei, cu titlul paginii în locul subiectului ei; vorbele omului fără ghilimelele puse de somn (le pune pagina)
  x.drum = x.drum.map((p) => ({ ...p, text: p.text.replace(/pagina „([^”]+)”/g, (s, id) => `pagina „${titluri.get(id) || id}”`) }));
  if (x.deUnde && x.deUnde.vorbe) x.deUnde = { ...x.deUnde, vorbe: String(x.deUnde.vorbe).trim().replace(/^[„"“]+|[”"“]+$/g, '') };
  return { ...x, ...omulNotei(x, membri), pagina: unde.pagina || null };
}

function paginile(loc, membri, { acum = new Date(), ctx = null, cuNote = true } = {}) {
  const zi = ziLocala(acum);
  const titluri = new Map();
  const pg = incearca(() => K.pagini(loc), []).map((p) => { const a = K.antet(loc, p) || {}; titluri.set(p, a.titlu || K.titluDin(p)); return [p, a]; });
  return pg.map(([p, a]) => {
    const note_ = C.citesteParte(loc, K.RADACINA, p).note;
    const prop = a.proprietar || null;
    const rolProp = /^rol:(.+)$/.exec(String(prop || ''));
    const omProp = /^om:/.test(String(prop || '')) ? omul(membri, prop) : null;
    const titularul = rolProp ? omul(membri, incearca(() => require('./model').titular(loc, rolProp[1]), null)) : null;
    return {
      subiect: p, titlu: a.titlu || K.titluDin(p), proprietar: prop, numeProprietar: omProp ? omProp.nume : titularul ? titularul.nume : null,
      seVerifica: a.seVerifica || null, verificatLa: a.verificatLa || null, verificatDe: a.verificatDe || null,
      termen: incearca(() => K.termen(loc, p), null), veche: incearca(() => K.veche(loc, p, zi), false),
      numarNote: note_.length, ultima: note_.map((n) => [n.ultima || n.data, n.data].sort().pop()).sort().pop() || null,
      ...(cuNote ? { note: note_.map((n) => notaPaginii(n, { parte: 'tema', tema: p, pagina: p }, ctx, membri, titluri)) } : {}),
    };
  });
}

// ---------- Standardele proceselor ----------

function standardele(loc, membri, { cuGit = true } = {}) {
  const procese = incearca(() => require('./model').procese(loc), []).filter((p) => p.grup !== 'founderos');
  return procese.map((p) => {
    const rel = cale.standardProces(p.id);
    const t = citeste(loc, rel);
    const r = incearca(() => require('./responsabil').responsabil(loc, `proces:${p.id}`), null);
    const o = r && r.om ? omul(membri, r.om) : null;
    const s = cuGit && t != null ? ultimaSchimbare(loc, [rel], membri) : null;
    return { proces: p.id, titlu: p.titlu, areStandard: t != null, reguli: reguliIn(t), responsabil: o ? `om:${o.id}` : null, numeResponsabil: o ? o.nume : null, schimbatLa: s ? s.la : null };
  });
}

// ---------- Nopțile ----------

// Ce fel de lucru al memoriei organizației a atins o mișcare a somnului, după locul scris de program; null pentru
// caietele rolurilor și pentru ce nu e o schimbare (aceeași, înlocuita, care apare la cea nouă).
const VERB = { adaugă: 'adaugat', întărește: 'intarit', înlocuiește: 'inlocuit', retrage: 'retras' };
function felul(m) {
  const u = String(m.unde || '');
  if (!VERB[m.miscare]) return null;
  let x;
  if ((x = /^(?:de )?pe pagina „([^”]+)”/.exec(u))) return { ce: 'fapt', pagina: x[1], fel: VERB[m.miscare] };
  if ((x = /^în hotărârea `([^`]+)`/.exec(u))) return { ce: 'hotarare', hotarare: x[1], fel: 'hotarare' };
  if ((x = /^în Jurnalul Operațional \(([^)]+)\)/.exec(u))) return { ce: 'observatie', observatie: x[1], fel: 'observatie' };
  if ((x = /^în nota discuției `([^`]+)`/.exec(u))) return { ce: 'nota-discutiei', cale: x[1], fel: 'nota' };
  return null;
}

// Vorbele diferite din notele somnului: rândul programului „vorbe diferite despre „…”: rămân amândouă (…); observația …”.
const VORBE_DIFERITE = /^- vorbe diferite despre „([^”]+)”: rămân amândouă \(`(n-[a-z0-9]+)`, `(n-[a-z0-9]+)`\); observația (\d{4}-\d{2}-\d{2}-[a-z0-9-]+?)(?:, adăugată la cea deschisă)?$/;
// Și nota spusă de om pe care o verificare în sursă a făcut-o „de reverificat” (§7): rândul „`n-…` (spus de om) e „de reverificat””.
const DE_REVERIFICAT = /^- `(n-[a-z0-9]+)` \(spus de om\) e „de reverificat”/;
function vorbeleDiferite(loc) {
  const dir = path.join(loc, cale.somn());
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort(); } catch { return []; }
  const out = [];
  for (const f of fis.slice(-NOPTI * 3)) {
    for (const r of (citeste(loc, `${cale.somn()}/${f}`) || '').split(/\r?\n/)) {
      const m = VORBE_DIFERITE.exec(r);
      if (m) out.push({ data: f.slice(0, 10), subiect: m[1], note: [m[2], m[3]], observatie: m[4] });
      const d = DE_REVERIFICAT.exec(r);
      if (d) out.push({ data: f.slice(0, 10), reverificat: d[1] });
    }
  }
  return out;
}

// Nopțile cu ce s-a pus în memoria organizației, cele mai noi întâi: pe fiecare, lucrurile atinse, o dată fiecare.
// `gaseste(nume, m)`: nota de arătat pentru un fapt. → [{ data, miscari: [{ fel: [..], ce, text, … }] }]
function noptile(miscari, vorbe, gaseste = () => null, { cate = NOPTI } = {}) {
  const pe = new Map();
  const nou = (data) => { if (!pe.has(data)) pe.set(data, []); return pe.get(data); };
  for (const m of miscari) {
    const f = felul(m);
    if (!f) continue;
    const l = nou(m.data);
    const cheie = f.ce === 'fapt' ? `fapt|${m.nume}` : f.ce === 'hotarare' ? `h|${f.hotarare}` : f.ce === 'observatie' ? `o|${f.observatie}` : `n|${f.cale}`;
    const x = l.find((y) => y.cheie === cheie);
    if (x) { if (!x.fel.includes(f.fel)) x.fel.push(f.fel); continue; }
    l.push({ cheie, fel: [f.fel], ce: f.ce, text: m.text, nume: m.nume, m, pagina: f.pagina || null, hotarare: f.hotarare || null, observatie: f.observatie || null, cale: f.cale || null });
  }
  for (const v of vorbe) {
    const l = nou(v.data);
    if (v.reverificat) {
      const x = l.find((y) => y.cheie === `fapt|${v.reverificat}`);
      if (x) { if (!x.fel.includes('reverificat')) x.fel.push('reverificat'); } else l.push({ cheie: `fapt|${v.reverificat}`, fel: ['reverificat'], ce: 'fapt', text: '', nume: v.reverificat, m: { data: v.data, text: '', unde: '' }, pagina: null, hotarare: null, observatie: null, cale: null });
      continue;
    }
    if (l.some((y) => y.cheie === `o|${v.observatie}`)) { const y = l.find((z) => z.cheie === `o|${v.observatie}`); y.fel = ['contrazicere']; y.subiect = v.subiect; continue; }
    l.push({ cheie: `o|${v.observatie}`, fel: ['contrazicere'], ce: 'observatie', text: `Vorbe diferite despre „${v.subiect}”: rămân amândouă.`, subiect: v.subiect, nume: null, m: null, pagina: null, hotarare: null, observatie: v.observatie, cale: null });
  }
  return [...pe.keys()].sort().reverse().slice(0, cate).map((data) => ({
    data,
    miscari: pe.get(data).map((x) => ({
      fel: x.fel, ce: x.ce, text: x.text, subiect: x.subiect || null, pagina: x.pagina, hotarare: x.hotarare, observatie: x.observatie, cale: x.cale,
      nota: x.ce === 'fapt' ? gaseste(x.nume, x.m) : null,
    })).filter((x) => x.ce !== 'fapt' || x.nota),
  })).filter((n) => n.miscari.length);
}

// Ce a adus o noapte, pe scurt: { data, fapte (noi), schimbari (alte mișcări de fapte), hotarari, observatii, note }.
function ceAAdus(n) {
  if (!n) return null;
  const c = (f) => n.miscari.filter(f).length;
  return {
    data: n.data, fapte: c((x) => x.ce === 'fapt' && x.fel.includes('adaugat')), schimbari: c((x) => x.ce === 'fapt' && !x.fel.includes('adaugat')),
    hotarari: c((x) => x.ce === 'hotarare'), observatii: c((x) => x.ce === 'observatie'), note: c((x) => x.ce === 'nota-discutiei'),
  };
}

const miscarileLocului = (loc) => incearca(() => require('./somn').miscarile(loc), []);

// ---------- Rezumatul (contractul, în instantaneu) ----------

function rezumat(loc, { acum = new Date(), stare = null, cuGit = true } = {}) {
  if (felulLocului(loc) === 'personal') return null;
  const membri = membrii(loc);
  const miscari = (stare && stare.miscari) || miscarileLocului(loc);
  const pagini = paginile(loc, membri, { acum, cuNote: false });
  const hot = incearca(() => H.lista(loc), []);
  const valabile = hot.filter((x) => !x.inlocuitaDe && !x.retrasa);
  const ultimaH = hot.slice().sort((a, b) => String(b.data).localeCompare(String(a.data)))[0] || null;
  const std = standardele(loc, membri, { cuGit: false });
  const stdSchimbat = cuGit && std.some((s) => s.areStandard) ? ultimaSchimbare(loc, std.filter((s) => s.areStandard).map((s) => cale.standardProces(s.proces)), membri) : null;
  const somnSt = (stare && stare.somn) || MA.stareaSomnului(loc, { acum });
  const n = noptile(miscari, vorbeleDiferite(loc), (nume) => ({ nume }), { cate: 1 })[0] || null;
  const resp = incearca(() => require('./responsabil').responsabil(loc, null), null);
  return {
    // responsabilul organizației (cel mai apropiat, socotit): el schimbă regulamentul
    responsabil: resp && resp.om ? `om:${resp.om}` : null,
    regulament: regulamentul(loc, membri, { cuGit }),
    hotarari: { numar: hot.length, valabile: valabile.length, ultima: ultimaH ? { data: ultimaH.data, de: ultimaH.hotaratDe ? `om:${String(ultimaH.hotaratDe).replace(/^om:/, '')}` : null } : null },
    cunoastere: { pagini: pagini.length, note: pagini.reduce((s, p) => s + p.numarNote, 0), vechi: pagini.filter((p) => p.veche).length },
    standarde: { procese: std.length, cuStandard: std.filter((s) => s.areStandard).length, schimbatLa: stdSchimbat ? stdSchimbat.la : null },
    somn: { ultima: somnSt.ultima, noptiFara: somnSt.noptiFara, ultimaNoapte: ceAAdus(n) },
  };
}

// ---------- Memoria întreagă (la cerere) ----------

function memoria(loc, { acum = new Date() } = {}) {
  if (felulLocului(loc) === 'personal') throw Object.assign(new Error('Memoria organizației e a unei organizații; locul personal are memoria asistentului personal.'), { cod: 'inexistent' });
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) throw Object.assign(new Error(`${loc} nu e un loc founderOS.`), { cod: 'inexistent' });
  const membri = membrii(loc);
  const miscari = miscarileLocului(loc);
  const ctx = context(loc, miscari);
  const pagini = paginile(loc, membri, { acum, ctx });
  const titluri = new Map(pagini.map((p) => [p.subiect, p.titlu]));
  const vii = new Map(pagini.flatMap((p) => p.note.filter((n) => n.nume).map((n) => [n.nume, n])));
  const gaseste = (nume, m) => {
    if (vii.has(nume)) return vii.get(nume);
    const f = felul(m) || {};
    if (ctx.vechi.has(nume)) return notaPaginii(ctx.vechi.get(nume), { parte: 'istoric', pagina: f.pagina || null }, ctx, membri, titluri);
    return notaPaginii({ nume, text: m.text, data: m.data, sursa: '', provenienta: 'dedus de model', intariri: 1, ultima: m.data, carti: [], alte: [] }, { parte: 'necunoscut', pagina: f.pagina || null }, ctx, membri, titluri);
  };
  return {
    rezumat: rezumat(loc, { acum, stare: { miscari } }),
    nopti: noptile(miscari, vorbeleDiferite(loc), gaseste),
    regulament: regulamentul(loc, membri, { cuText: true }),
    hotarari: hotararile(loc, membri),
    cunoastere: pagini,
    standarde: standardele(loc, membri),
  };
}

module.exports = { NOPTI, rezumat, memoria, noptile, felul, ceAAdus, hotararea, reguliIn, omulNotei, vorbeleDiferite, ultimaSchimbare, VORBE_DIFERITE };
