'use strict';
// Raportul lunar al unui loc (§6, §11), fără model: ce s-a schimbat în model (cine, ce, când), cazurile și proiectele
// lunii, rulările autonome și observațiile deschise. Modelul și execuția stau în foldere diferite (§6), deci istoricul
// Git al folderelor modelului spune cine l-a schimbat. Rândurile `onboarding` și `schimbari` din fișa unui rol sunt
// starea rolului, ținută de program (§7): o schimbare care atinge doar ele nu e schimbare de model.
// Raportul se scrie în folderul de materiale al cazului procesului lunar (`raport-lunar`), din care pleacă taskul
// administratorului.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { cale, dateLoc, membri } = require('./structura');
const model = require('./model');
const cazuri = require('./cazuri');
const jurnal = require('./jurnal');
const ceas = require('./ceas');

// ---------- Luna ----------

const LUNA = /^\d{4}-(0[1-9]|1[0-2])$/;
// Luna încheiată dinaintea unei zile (AAAA-LL-ZZ): raportul din 3 decembrie e al lui noiembrie.
function lunaDinainte(zi) {
  const [y, m] = String(zi).slice(0, 7).split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
const lunaUrmatoare = (luna) => { const [y, m] = luna.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };
// Luna raportului unui caz al procesului lunar: cea dinaintea zilei scadenței, din id (`raport-lunar-2026-12-03`).
function lunaCazului(id) {
  const m = /(\d{4}-\d{2}-\d{2})(t\d{2})?$/.exec(String(id || ''));
  return m ? lunaDinainte(m[1]) : null;
}

// ---------- Ce s-a schimbat în model ----------

// Fișierele modelului (§6): diviziile, macroprocesele, procesele cu activitățile lor, strategiile, proiectele
// (fără livrabile, care sunt munca proiectului, și fără materiale), fișele rolurilor, regulamentul, membrii și loc.yaml.
// Hărțile le face programul.
function eModel(f) {
  if (/(^|\/)\.gitkeep$/.test(f)) return false;
  return /^divizii\/[^/]+\.md$/.test(f)
    || /^operational\/(macroprocese|procese)\//.test(f)
    || /^crestere\/strategii\//.test(f)
    || /^crestere\/proiecte\/[^/]+\/(proiect|standard)\.md$/.test(f)
    || /^roluri\/[^/]+\/fisa\.md$/.test(f)
    || ['reguli.md', 'membri.yaml', 'loc.yaml'].includes(f);
}

const STARE_ROL = /^[+-]\s*(onboarding|schimbari)\s*:/;

// Cine a făcut schimbarea, din mesajul commitului: o operație a unei interfețe își spune actorul, o rulare a ceasului
// e agentul unui rol fără om; altfel, omul care a comis (sesiunea lui).
function cine(subiect, autor) {
  let m = /^Interfața: [^,]+, (\S+)$/.exec(subiect);
  if (m) return { cine: m[1], cum: 'interfață' };
  m = /^(?:Rularea ceasului|Înaintea rulării ceasului): [^/]+\/([a-z0-9-]+)/.exec(subiect);
  if (m) return { cine: `ceasul (${m[1]})`, cum: 'rulare autonomă', autonom: true };
  return { cine: autor, cum: 'sesiune' };
}

const git = (loc, args) => execFileSync('git', ['-c', 'core.quotepath=false', ...args], { cwd: loc, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });

// O schimbare a fișei care atinge doar rândurile de stare ale rolului nu se arată.
function doarStareaRolului(loc, h, f) {
  let d = '';
  try { d = git(loc, ['show', '-U0', '--format=', h, '--', f]); } catch { return false; }
  const r = d.split('\n').filter((x) => /^[+-]/.test(x) && !/^(\+\+\+|---)/.test(x));
  return r.length > 0 && r.every((x) => STARE_ROL.test(x));
}

const STARI_FISIER = { A: 'adăugat', M: 'schimbat', D: 'șters', R: 'mutat' };

// [{ la, cine, cum, autonom, subiect, fisiere: [{ fisier, ce }] }], în ordinea timpului, pentru luna dată (după ora locală
// a commitului). Un loc fără Git dă [] și `fara_git: true`.
function schimbariModel(loc, luna) {
  let iesire = '';
  try {
    iesire = git(loc, ['log', '--reverse', '--no-renames', `--since=${luna}-01T00:00:00`, `--until=${lunaUrmatoare(luna)}-01T00:00:00`,
      '--name-status', '--format=@@%H%x09%aI%x09%an%x09%s']);
  } catch { return { schimbari: [], fara_git: true }; }
  const r = [];
  let c = null;
  for (const l of iesire.split('\n')) {
    if (l.startsWith('@@')) {
      const [h, la, autor, ...s] = l.slice(2).split('\t');
      c = { h, la, ...cine(s.join('\t'), autor), subiect: s.join('\t'), fisiere: [] };
      r.push(c);
    } else if (c && l.trim()) {
      const [st, f] = l.split('\t');
      const fis = String(f || '').replace(/\\/g, '/');
      if (!eModel(fis)) continue;
      if (/\/fisa\.md$/.test(fis) && st[0] === 'M' && doarStareaRolului(loc, c.h, fis)) continue;
      c.fisiere.push({ fisier: fis, ce: STARI_FISIER[st[0]] || st });
    }
  }
  return { schimbari: r.filter((x) => x.fisiere.length).map(({ h, ...x }) => ({ ...x, commit: h.slice(0, 7) })), fara_git: false };
}

// Cheia din contract a unui fișier al Sistemului Operațional: procesul, activitatea sau macroprocesul; altfel null.
function cheiaOperationala(f) {
  let m;
  if ((m = /^operational\/procese\/([^/]+)\/activitati\/([^/]+)\.md$/.exec(f))) return `activitate:${m[1]}/${m[2]}`;
  if ((m = /^operational\/procese\/([^/]+)\//.exec(f))) return `proces:${m[1]}`;
  if ((m = /^operational\/macroprocese\/([^/]+)\.md$/.exec(f))) return `macroproces:${m[1]}`;
  return null;
}

// Ce s-a schimbat în Sistemul Operațional în ultimele `zile` (contractul 1.4, §13: aplicația arată modelul și ce s-a
// schimbat în el, de cine, ca raportul lunar). Cele mai noi întâi, cel mult `max`. Un loc fără Git dă [].
// [{ la, cine, cum, autonom, elemente: [cheie], subiect, commit }]
function istoricOperational(loc, { zile = 30, acum = new Date(), max = 50 } = {}) {
  let iesire = '';
  try {
    iesire = git(loc, ['log', '--no-renames', `--since=${new Date(acum.getTime() - zile * 86400000).toISOString()}`, `-n${max * 4}`,
      '--name-status', '--format=@@%H%x09%aI%x09%an%x09%s', '--', 'operational/procese', 'operational/macroprocese']);
  } catch { return []; }
  const r = [];
  let c = null;
  for (const l of iesire.split('\n')) {
    if (l.startsWith('@@')) {
      const [h, la, autor, ...s] = l.slice(2).split('\t');
      const { cine: cineE, cum, autonom } = cine(s.join('\t'), autor);
      c = { la: new Date(la).toISOString().replace(/\.\d{3}Z$/, 'Z'), cine: String(cineE), cum, autonom: autonom === true, elemente: [], noi: [], subiect: s.join('\t'), commit: h.slice(0, 7) };
      r.push(c);
    } else if (c && l.trim()) {
      const k = cheiaOperationala(String(l.split('\t')[1] || '').replace(/\\/g, '/'));
      if (k && !c.elemente.includes(k)) c.elemente.push(k);
      // contractul 1.5: fișierul a apărut în acest commit (semnul „nou” pe diagramă)
      if (k && l.split('\t')[0] === 'A' && !c.noi.includes(k)) c.noi.push(k);
    }
  }
  return r.filter((x) => x.elemente.length).slice(0, max);
}

// ---------- Execuția lunii ----------

const inLuna = (iso, luna) => typeof iso === 'string' && iso.slice(0, 7) === luna;

function cazurileLunii(loc, luna) {
  return cazuri.toate(loc).filter((c) => inLuna(c.deschis_la, luna) || inLuna(c.inchis_la, luna) || (c.stare === 'deschis' && String(c.deschis_la || '') < `${lunaUrmatoare(luna)}`))
    .map((c) => ({ id: c.id, proces: c.proces, titlu: c.titlu, stare: c.stare, deschis_de: c.deschis_de, deschis_la: c.deschis_la, inchis_la: c.inchis_la || null, rezultat: c.rezultat || null }))
    .sort((a, b) => String(a.deschis_la).localeCompare(String(b.deschis_la)));
}

// Proiectele lunii: cele deschise în ea sau înainte și neîncheiate până la începutul ei.
function proiecteleLunii(loc, luna) {
  const pana = `${lunaUrmatoare(luna)}-01`;
  return model.proiecte(loc).filter((p) => (!p.inceput || String(p.inceput) < pana) && (!p.inchisLa || String(p.inchisLa) >= `${luna}-01`))
    .map((p) => ({ id: p.id, titlu: p.titlu, stare: p.stare, responsabil: p.responsabil, inceput: p.inceput || null, inchis_la: p.inchisLa || null }));
}

// Rulările autonome ale lunii, din `memorie/rulari/<an>-<luna>.md`. Costul e suma celor spuse de Claude Code în rândul
// rulării (13); rulările fără cost (dinainte, sau oprite înainte de răspuns) se numără, costul lor nu se ghicește.
function rularileLunii(loc, luna) {
  const toate = ceas.randuri(loc).filter((r) => inLuna(r.inceput, luna));
  const peRezultat = {};
  for (const r of toate) peRezultat[r.rezultat] = (peRezultat[r.rezultat] || 0) + 1;
  const peProces = {};
  for (const r of toate) { const p = r.id.split('/')[0]; peProces[p] = (peProces[p] || 0) + 1; }
  const cuCost = toate.filter((r) => Number.isFinite(r.cost));
  const cost = cuCost.length ? Math.round(cuCost.reduce((s, r) => s + r.cost, 0) * 100) / 100 : null;
  return { numar: toate.length, pe_rezultat: peRezultat, pe_proces: peProces, cost, fara_cost: toate.length - cuCost.length, rulari: toate };
}

const observatiileDeschise = (loc) => jurnal.lista(loc).filter((o) => jurnal.STARI_DESCHISE.includes(o.stare))
  .map((o) => ({ id: o.id, de: o.de, despre: o.despre || null, fel: o.fel, stare: o.stare, la: o.la }));

// ---------- Raportul ----------

function raport(loc, { luna }) {
  if (!LUNA.test(String(luna))) throw new Error(`luna „${luna}” nu e de forma AAAA-LL`);
  const m = schimbariModel(loc, luna);
  return {
    luna, ...m,
    cazuri: cazurileLunii(loc, luna), proiecte: proiecteleLunii(loc, luna),
    rulari: rularileLunii(loc, luna), observatii: observatiileDeschise(loc),
    // pachetul 17: sesiunile rolurilor și baghetele pornite din interfață, cu costul lor
    interfata: require('./sesiune-interfata').apasarileLunii(loc, luna),
  };
}

// Elementul modelului al unui fișier, pentru citit: „procesul comenzi-speciale”, „fișa rolului productie”.
function element(f) {
  let m;
  if ((m = /^operational\/procese\/([^/]+)\//.exec(f))) return `procesul ${m[1]}`;
  if ((m = /^operational\/macroprocese\/([^/]+)\.md$/.exec(f))) return `macroprocesul ${m[1]}`;
  if ((m = /^divizii\/([^/]+)\.md$/.exec(f))) return `divizia ${m[1]}`;
  if ((m = /^crestere\/strategii\/([^/]+)\.md$/.exec(f))) return `strategia ${m[1]}`;
  if ((m = /^crestere\/proiecte\/([^/]+)\//.exec(f))) return `proiectul ${m[1]}`;
  if ((m = /^roluri\/([^/]+)\/fisa\.md$/.exec(f))) return `fișa rolului ${m[1]}`;
  return { 'reguli.md': 'regulamentul', 'membri.yaml': 'membrii' }[f] || f;
}
function elemente(fisiere) {
  const g = new Map();
  for (const x of fisiere) { const k = element(x.fisier); g.set(k, new Set([...(g.get(k) || []), x.ce])); }
  return [...g].map(([k, ce]) => `${k} (${[...ce].join(', ')})`).join(', ');
}

const zi = (iso) => String(iso || '').slice(0, 10);
const scurt = (t, n = 160) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

function text(r, numeLoc = '') {
  const o = [`# Raportul lunar${numeLoc ? `, ${numeLoc}` : ''}, ${r.luna}`, '', 'Scris de program, fără model, din fișierele și istoricul Git ale locului.', ''];
  o.push('## Ce s-a schimbat în model', '');
  if (r.fara_git) o.push('Locul nu are istoric Git: schimbările modelului nu se pot spune.');
  else if (!r.schimbari.length) o.push('Nimic.');
  else {
    const autonome = r.schimbari.filter((x) => x.autonom);
    if (autonome.length) o.push(`**Atenție:** ${autonome.length} schimbări ale modelului au venit dintr-o rulare autonomă; asistentul lucrează în execuție, modelul îl schimbă oamenii (§11).`, '');
    for (const x of r.schimbari) o.push(`- ${zi(x.la)} · ${x.cine} (${x.cum}) · ${elemente(x.fisiere)} · „${scurt(x.subiect, 90)}”`);
  }
  o.push('', `## Cazurile (${r.cazuri.length})`, '');
  if (!r.cazuri.length) o.push('Niciunul.');
  for (const c of r.cazuri) o.push(`- ${c.id} (${c.proces}) · ${c.stare}${c.rezultat ? ` · ${scurt(c.rezultat)}` : ''}`);
  o.push('', `## Proiectele (${r.proiecte.length})`, '');
  if (!r.proiecte.length) o.push('Niciunul.');
  for (const p of r.proiecte) o.push(`- ${p.id} · ${p.stare} · ${p.responsabil || 'fără responsabil'}${p.inchis_la ? ` · încheiat ${p.inchis_la}` : ''}`);
  const ru = r.rulari;
  o.push('', `## Rulările autonome (${ru.numar})`, '');
  if (!ru.numar) o.push('Niciuna.');
  else {
    o.push(`Rezultate: ${Object.entries(ru.pe_rezultat).map(([k, v]) => `${k} ${v}`).join(', ')}. Pe proces: ${Object.entries(ru.pe_proces).map(([k, v]) => `${k} ${v}`).join(', ')}.`);
    if (ru.cost == null) o.push('Costul nu se știe: rândurile rulărilor nu-l țin.');
    else o.push(`Costul: ${ru.cost.toFixed(2)} $${ru.fara_cost ? `, fără ${ru.fara_cost} ${ru.fara_cost === 1 ? 'rulare' : 'rulări'} al căror cost nu se știe` : ''}.`);
  }
  const ap = r.interfata || { numar: 0 };
  o.push('', `## Din interfață (${ap.numar})`, '');
  if (!ap.numar) o.push('Nicio sesiune a unui rol și nicio baghetă pornite din interfață.');
  else {
    o.push(`Sesiunile rolurilor: ${ap.sesiuni}; baghetele: ${ap.baghete}.`);
    o.push(ap.cost == null ? 'Costul nu se știe.' : `Costul: ${ap.cost.toFixed(2)} $${ap.fara_cost ? `, fără ${ap.fara_cost} al căror cost nu se știe` : ''}.`);
  }
  o.push('', `## Observațiile deschise (${r.observatii.length})`, '');
  if (!r.observatii.length) o.push('Niciuna.');
  for (const x of r.observatii) o.push(`- ${x.id} · ${x.fel} · ${x.stare} · de ${x.de}${x.despre ? ` · despre ${x.despre}` : ''}`);
  return `${o.join('\n')}\n`;
}

// Rezumatul pe un rând, pentru taskul rulării.
function rezumat(r) {
  const autonome = r.schimbari.filter((x) => x.autonom).length;
  return `${r.luna}: ${r.schimbari.length} schimbări de model${autonome ? ` (${autonome} din rulări autonome)` : ''}, ${r.cazuri.length} cazuri, ${r.proiecte.length} proiecte, ${r.rulari.numar} rulări autonome, ${r.observatii.length} observații deschise`;
}

// Calea unui fișier în folderul de materiale al cazului.
function caleaInCaz(loc, caz, nume) {
  const c = cazuri.gaseste(loc, caz);
  const rel = cale.caz(caz, String(c.deschis_la).slice(0, 4)).replace(/\.md$/, `/${nume}`);
  return { rel, abs: path.join(loc, rel), caz: c };
}

// Scrie un raport în folderul cazului; întoarce calea relativă.
function scrieInCaz(loc, caz, nume, continut) {
  const x = caleaInCaz(loc, caz, nume);
  fs.mkdirSync(path.dirname(x.abs), { recursive: true });
  fs.writeFileSync(x.abs, continut);
  return x.rel;
}

// ---------- Procesele lunare ale programului ----------

// Tot pe aici se pun, în locul personal, procesele gata făcute ale asistentului (dimineața, seara; §8, §22), alese de om.
// Raportul lunar și verificarea de securitate sunt procese ale programului, ca consolidarea (§9): șablonul stă în
// program, instalarea îl pune în Sistemul Operațional al locului, cu rolul care pornește comanda. A doua activitate
// n-are rol: cazul îl deschide ceasul, deci taskul ei ajunge la administratorul agenților (§8). Rolul (13): într-o
// organizație, cel ales la instalare; în locul personal, asistentul personal, iar taskul de citire e al omului locului.
const SABLOANE = path.join(__dirname, '..', 'sabloane', 'procese');
const ROL_PERSONAL = 'personal-asistent';

function instaleazaProcesul(loc, sablon, rolCerut) {
  const d = dateLoc(loc);
  const personal = d.fel === 'personal';
  if (personal && rolCerut && rolCerut !== ROL_PERSONAL) throw new Error(`În locul personal, procesul „${sablon}” îl pornește ${ROL_PERSONAL}, nu „${rolCerut}”.`);
  const rol = personal ? ROL_PERSONAL : rolCerut;
  if (!personal && !d.admin_agenti) throw new Error('Locul nu are admin_agenti în loc.yaml: n-ar avea cine primi raportul.');
  if (!rol) throw new Error('Spune rolul care pornește comanda: --rol <id>.');
  if (!fs.existsSync(path.join(loc, cale.fisa(rol)))) throw new Error(`Rolul „${rol}” nu are fișă în ${loc}.`);
  const dir = path.join(SABLOANE, sablon);
  // Gazda (§8): în locul personal, omul locului (procesele asistentului: dimineața, seara); altfel organizația.
  const gazda = personal ? String(membri(loc)[0] || d.admin_agenti || 'organizatie') : 'organizatie';
  const scrise = [];
  const pune = (rel) => {
    const tinta = path.join(loc, cale.dirProces(sablon), rel);
    fs.mkdirSync(path.dirname(tinta), { recursive: true });
    let text = fs.readFileSync(path.join(dir, rel), 'utf8').replace(/\{\{rol\}\}/g, rol).replace(/\{\{gazda\}\}/g, gazda);
    // locul personal n-are macroprocesele organizației
    if (personal) text = text.replace(/^macroproces: .*\n/m, '');
    fs.writeFileSync(tinta, text);
    scrise.push(`${cale.dirProces(sablon)}/${rel}`);
  };
  pune('proces.md');
  for (const f of fs.readdirSync(path.join(dir, 'activitati'))) pune(`activitati/${f}`);
  return Object.assign(scrise, { rol });
}

module.exports = { istoricOperational, cheiaOperationala, element, elemente, raport, text, rezumat, lunaDinainte, lunaCazului, lunaUrmatoare, eModel, cine, caleaInCaz, scrieInCaz, instaleazaProcesul, LUNA };
