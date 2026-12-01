'use strict';
// Cunoașterea locului (docs/memoria-organizatiei.md §7): faptele despre organizație, câte o pagină pe subiect,
// `cunoastere/<subiect>.md`, cu note în forma din documentul agenților (`note.js`). Paginile le scrie doar somnul; ziua,
// agenții scriu în notele zilei ale locului, `cunoastere/notele-zilei.md`, pe care Git le unește pe rânduri. Notele
// ieșite din față (înlocuite, coborâte, retrase) stau în `cunoastere/istoric/<an>.md`. Cuprinsul îl face programul.
//
// Părțile sunt ale caietului (`caiet.js`), pe altă rădăcină: `RADACINA` se dă în locul id-ului rolului. Aici e doar ce
// e propriu paginilor: antetul, cu proprietarul și termenul de verificare (ca la cărți), și cuprinsul.
//
// Antetul unei pagini:
//   ---
//   titlu: "Clienții"
//   proprietar: rol:vanzari        (rolul din discuția în care s-a aflat faptul, altfel `om:<responsabilul organizației>`)
//   se_verifica: trimestrial
//   verificat_la: 2026-11-24
//   ---
//
//   pagini(loc)                                 subiectele, în ordine
//   antet(loc, subiect)                         { titlu, proprietar, seVerifica, verificatLa } sau null
//   facePagina(loc, subiect, { titlu, proprietar, azi })   o pagină nouă, cu antetul; una care există rămâne
//   reinnoieste(loc, subiect, zi, { de })       `verificat_la: <zi>` (și `verificat_de`, la vorba unui om); true dacă s-a schimbat
//   termen(loc, subiect)                        ziua până la care trebuia verificată
//   veche(loc, subiect, zi)                     termenul a trecut
//   inventar(loc)                               Map nume → { pagina, nota }, notele din față
//   faCuprins(loc, { zi })                      `cunoastere/cuprins.md`, un rând pe pagină

const fs = require('fs');
const path = require('path');
const { ID, cale, ziLocala } = require('./structura');
const { frontmatter } = require('./yaml');
const C = require('./caiet');

const DIR = 'cunoastere';
const ZILEI = `${DIR}/notele-zilei.md`;
const CUPRINS = `${DIR}/cuprins.md`;
const DIR_ISTORIC = `${DIR}/istoric`;
const SE_VERIFICA = 'trimestrial';
// Fișierele din `cunoastere/` care nu sunt pagini de subiect: ale programului, notele zilei, cuprinsul.
const REZERVATE = ['metodologie', 'formate', 'diagrama', 'schema', 'notele-zilei', 'cuprins', 'aliasuri', 'istoric', 'zilei', 'pe-de-rost', 'profil'];
const eSubiect = (n) => ID.test(String(n || '')) && !REZERVATE.includes(String(n));

const titluDin = (subiect) => { const t = String(subiect).replace(/-/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };

const RADACINA = Object.freeze({
  eTema: eSubiect,
  dirTeme: DIR,
  dirIstoric: DIR_ISTORIC,
  caleParte(parte) {
    if (parte === 'zilei') return ZILEI;
    const m = /^istoric\/(\d{4})$/.exec(String(parte || ''));
    if (m) return `${DIR_ISTORIC}/${m[1]}.md`;
    if (eSubiect(parte)) return `${DIR}/${parte}.md`;
    throw Object.assign(new Error(`„${parte}” nu e o parte a cunoașterii locului (zilei, istoric/<an> sau subiectul unei pagini: litere mici, cifre și cratimă, nu ${REZERVATE.join(', ')}).`), { cod: 'parte' });
  },
  cap(parte) {
    if (parte === 'zilei') return ['# Notele zilei ale locului', '', 'Faptele despre organizație aflate azi, câte una pe rând, în forma notei. Somnul le așază pe paginile cunoașterii.'];
    const m = /^istoric\/(\d{4})$/.exec(parte);
    if (m) return [`# Istoricul cunoașterii, ${m[1]}`, '', 'Faptele ieșite din pagini: înlocuite, coborâte, retrase. Nu se încarcă; se caută.'];
    return [`# ${titluDin(parte)}`];
  },
});

const pagini = (loc) => C.teme(loc, RADACINA);

function citeste(loc, rel) { try { return fs.readFileSync(path.join(loc, rel), 'utf8'); } catch { return null; } }
function scrieAtomic(abs, text) {
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, abs);
}

const zi = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null);

function antet(loc, subiect) {
  const t = citeste(loc, RADACINA.caleParte(subiect));
  if (t == null) return null;
  const { date } = frontmatter(t);
  return {
    titlu: date.titlu ? String(date.titlu) : titluDin(subiect),
    proprietar: date.proprietar ? String(date.proprietar) : null,
    seVerifica: date.se_verifica ? String(date.se_verifica) : null,
    verificatLa: zi(date.verificat_la),
    verificatDe: date.verificat_de ? String(date.verificat_de) : null,
  };
}

// O pagină nouă: antetul, titlul și un rând despre cine o scrie. Una care există nu se atinge.
function facePagina(loc, subiect, { titlu = null, proprietar = null, azi = ziLocala() } = {}) {
  const rel = RADACINA.caleParte(subiect);
  if (citeste(loc, rel) != null) return false;
  const t = String(titlu || titluDin(subiect)).replace(/["\r\n]/g, ' ').replace(/\s+/g, ' ').trim();
  scrieAtomic(path.join(loc, rel), [
    '---', `titlu: "${t}"`, ...(proprietar ? [`proprietar: ${proprietar}`] : []), `se_verifica: ${SE_VERIFICA}`, `verificat_la: ${azi}`, '---', '',
    `# ${t}`, '', 'Pagina cunoașterii locului. O scrie somnul; ziua, un fapt nou se scrie în `cunoastere/notele-zilei.md`.', '',
  ].join('\n'));
  return true;
}

// Titlul paginii, cum îl spune un om („Mașinile”, nu „Masini”; raportul 93, după paginile din raportul 91): îl dă
// modelul odată cu subiectul. Numele fișierului rămâne subiectul, fără diacritice. Un titlu trebuie să înceapă ca
// subiectul (fără diacritice, cel puțin primele patru litere), ca textul unei note să nu ajungă titlu. → titlul bun sau null
function titluBun(subiect, titlu) {
  const t = String(titlu || '').replace(/["\r\n]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 60) return null;
  const fara = t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '');
  const n = Math.min(4, String(subiect).length);
  return fara.slice(0, n) === String(subiect).slice(0, n) ? t : null;
}

// Pune titlul omului pe o pagină care are încă titlul făcut din subiect; unul ales deja (de om sau de somn) rămâne.
// → true dacă l-a schimbat
function puneTitlu(loc, subiect, titlu) {
  const t = titluBun(subiect, titlu);
  const rel = RADACINA.caleParte(subiect);
  const text = citeste(loc, rel);
  if (!t || text == null) return false;
  const a = antet(loc, subiect);
  if (!a || a.titlu !== titluDin(subiect) || t === a.titlu) return false;
  const cap = /^---(\r?\n)([\s\S]*?)\r?\n---/.exec(text);
  if (!cap) return false;
  const nl = cap[1];
  const linii = cap[2].split(/\r?\n/).filter((l) => !/^titlu:/.test(l));
  const dupa = text.slice(cap[0].length).replace(new RegExp(`^(\\s*)# ${a.titlu.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \\t]*$`, 'm'), `$1# ${t}`);
  scrieAtomic(path.join(loc, rel), `---${nl}titlu: "${t}"${nl}${linii.join(nl)}${nl}---${dupa}`);
  return true;
}

// `verificat_la` adus la ziua dată (o verificare în sursă sau vorba proprietarului); doar înainte, niciodată înapoi.
// `de`: cine a spus-o (`om:<id>`), când e vorba unui om, la rândul „pagina e veche” din dimineața lui (§7); se scrie
// `verificat_de`. O verificare în sursă (somnul) scoate `verificat_de`: termenul nu mai e al vorbei unui om.
function reinnoieste(loc, subiect, ziua, { de = null } = {}) {
  const rel = RADACINA.caleParte(subiect);
  const t = citeste(loc, rel);
  if (t == null) return false;
  const cap = /^---(\r?\n)([\s\S]*?)\r?\n---/.exec(t);
  if (!cap) return false;
  const nl = cap[1];
  const linii = cap[2].split(/\r?\n/).filter((l) => !/^verificat_de:/.test(l));
  const i = linii.findIndex((l) => /^verificat_la:/.test(l));
  const acum = i >= 0 ? zi(linii[i].replace(/^verificat_la:\s*/, '').replace(/["']/g, '')) : null;
  if (acum && acum >= ziua) return false;
  if (i >= 0) linii[i] = `verificat_la: ${ziua}`;
  else linii.push(`verificat_la: ${ziua}`);
  if (de) linii.splice(linii.findIndex((l) => /^verificat_la:/.test(l)) + 1, 0, `verificat_de: ${de}`);
  scrieAtomic(path.join(loc, rel), `---${nl}${linii.join(nl)}${nl}---${t.slice(cap[0].length)}`);
  return true;
}

// Până când trebuia verificată pagina: `verificat_la` plus termenul ei (ca la cărți, `biblioteca.eVeche`), sau null.
function termen(loc, subiect) {
  const a = antet(loc, subiect);
  const zile = a && require('./biblioteca').ZILE[a.seVerifica];
  if (!zile || !a.verificatLa) return null;
  return new Date(Date.parse(a.verificatLa) + zile * 864e5).toISOString().slice(0, 10);
}

function veche(loc, subiect, ziua = ziLocala()) {
  const a = antet(loc, subiect);
  if (!a || !a.seVerifica) return false;
  return require('./biblioteca').eVeche({ seVerifica: a.seVerifica, verificatLa: a.verificatLa }, ziua);
}

// Notele din față ale tuturor paginilor: Map nume → { pagina, nota } (nota fără rândul ei).
function inventar(loc) {
  const inv = new Map();
  for (const p of pagini(loc)) {
    for (const n of C.citesteParte(loc, RADACINA, p).note) if (n.nume && !inv.has(n.nume)) { const { rand: _r, ...x } = n; inv.set(n.nume, { pagina: p, nota: x }); }
  }
  return inv;
}

// Cuprinsul cunoașterii: un rând pe pagină, cu proprietarul, termenul și semnul „veche”. Se scrie doar când se schimbă.
function faCuprins(loc, { zi: ziua = ziLocala() } = {}) {
  const randuri = pagini(loc).map((p) => {
    const a = antet(loc, p) || {};
    const n = C.citesteParte(loc, RADACINA, p).note.length;
    const ver = a.verificatLa ? `verificată la ${a.verificatLa}` : 'neverificată';
    return `- ${a.titlu || titluDin(p)} (\`${DIR}/${p}.md\`): ${n === 1 ? 'o notă' : `${n} ${n < 20 ? 'note' : 'de note'}`}${a.proprietar ? `, proprietar ${a.proprietar}` : ''}, ${ver}${veche(loc, p, ziua) ? ', veche' : ''}`;
  });
  const text = ['# Cuprinsul cunoașterii locului', '', 'Făcut de program din paginile cunoașterii; nu se editează aici. Ziua, faptele noi merg în `cunoastere/notele-zilei.md`.', '',
    ...(randuri.length ? randuri : ['Locul nu are încă pagini de cunoaștere.']), ''].join('\n');
  if (citeste(loc, CUPRINS) !== text) scrieAtomic(path.join(loc, CUPRINS), text);
  return text;
}

module.exports = { RADACINA, REZERVATE, ZILEI, CUPRINS, SE_VERIFICA, eSubiect, titluDin, titluBun, puneTitlu, pagini, antet, facePagina, reinnoieste, termen, veche, inventar, faCuprins };
