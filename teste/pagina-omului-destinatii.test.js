'use strict';
// Pagina omului: unde ajunge taskul (aplicația 2.41.0; docs/arhitectura-cazul-fara-activitati.md, punctele 6, 7 și
// 16.10; macheta u-2, varianta A; contractul 1.26). Pe un loc personal adevărat (Ilinca, asistenta Ada) cu Atelier Nord
// lângă el, prin contract, ca prin serverul paginii: pastila locului pe propunere (personal, organizație cu caz, „caz
// nou”, corectată), fereastra în doi pași și ce trimite, „Păstrează” cu locul de pe pastilă, rândul după păstrare (în
// organizație și cu organizația lipsă de pe calculator), „Mă răzgândesc”, „Mută în organizație” pe rând și pe pagina
// taskului, „ține de … · Mută”, rândurile venite din organizație (sursa) și cazurile lucrate în afara sistemului.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('../nucleu/contract');
const T = require('../nucleu/taskuri');
const Cz = require('../nucleu/cazuri');
const D = require('../nucleu/destinatii');
const PG = require('../nucleu/pregatite');
const act = require('../nucleu/activitate');

process.env.FOUNDEROS_OM = 'ilinca';
const ILINCA = { de: 'om:ilinca', client: 'test' };
const ADA = { de: 'rol:personal-asistent', client: 'test' };
const PAGINA = path.join(__dirname, '..', 'interfete', 'baza', 'pagina');

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const bine = (r, ce) => { assert.ok(r && !r.eroare, `${ce}: ${JSON.stringify(r && r.eroare)}`); return r; };

const RANDURI = [
  'Trimite oferta · email de la Brutăria Sud · cere azi · → Atelier Nord: comanda Brutăria Sud',
  'Cere avansul · email de la Cofetăria Est · → Atelier Nord: comanda Cofetăria Est',
  'Fotografiile fișei · ți-ai notat · → Atelier Nord: fișa de calitate',
  'Sună la bancă · ți-ai notat · → Personal',
];
const ORG = {
  'loc.yaml': 'id: atelier-nord\nnume: "Atelier Nord"\nfel: organizatie\nlimba: ro\n',
  'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: maria\n    nume: Maria Pop\n    nivel: standard\n',
  'operational/procese/comanda/proces.md': '---\nid: comanda\ntitlu: "Comandă"\nrezultat: "comanda livrată"\nactivitati: []\n---\n',
};
// Atelier Nord: „Comandă” fără activități, cu cazul deschis „Comanda Brutăria Sud”, și un proiect activ cu un livrabil.
function organizatia(org) {
  scrie(org, ORG);
  const caz = bine(C.executa(org, 'caz.deschide', { proces: 'comanda', titlu: 'Comanda Brutăria Sud' }, ILINCA), 'cazul').element;
  bine(C.executa(org, 'proiect.creeaza', { titlu: 'Sistemul de calitate', id: 'calitate', responsabil: 'om:ilinca', stare: 'activ' }, ILINCA), 'proiectul');
  bine(C.executa(org, 'livrabil.creeaza', { proiect: 'calitate', titlu: 'Fișa de calitate', id: 'fisa' }, ILINCA), 'livrabilul');
  return caz;
}
// Locul personal al Ilincăi, cu rularea de dimineață a Adei (propunerile de mai sus) și, dacă `cuOrg`, Atelier Nord.
function radacina({ cuOrg = true } = {}) {
  const r = temp('founderos-pagina-dest-');
  const personal = path.join(r, 'personal');
  const org = path.join(r, 'organizatii', 'atelier-nord');
  scrie(personal, {
    'loc.yaml': 'id: personal\nnume: "Ilinca"\nfel: personal\nlimba: ro\n',
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n',
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\npersonaj: "Ada"\nfunctie: "Asistent personal"\ntitular: ilinca\n---\n',
    'operational/procese/dimineata/proces.md': '---\nid: dimineata\ntitlu: "Dimineața"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 7-9\ngazda: ilinca\nactivitati: [pregateste]\n---\n',
    'operational/procese/dimineata/activitati/pregateste.md': '---\nid: pregateste\ntitlu: "Pagina dimineții"\nrol: personal-asistent\nfel_de_lucru: autonom\n---\n',
  });
  const caz = cuOrg ? organizatia(org) : null;
  const rulare = bine(C.executa(personal, 'caz.deschide', { proces: 'dimineata', titlu: 'Dimineața' }, ILINCA), 'rularea');
  scrie(personal, { [`${rulare.element.cale.replace(/\.md$/, '')}/dimineata.md`]: `## Taskuri propuse\n\n${RANDURI.map((x) => `- ${x}`).join('\n')}\n` });
  bine(C.executa(personal, 'task.incheie', { id: rulare.task.id, versiune: rulare.task.versiune, rezultat: 'reusita', explicatie: 'gata' }, ADA), 'rularea încheiată');
  return { personal, org, caz, cheie: (n) => `propus:${rulare.task.id}/${n}` };
}
const propuse = (personal) => C.instantaneu(personal, { om: 'ilinca' }).elemente.find((e) => e.cheie === 'proces:dimineata').campuri.ultimulRezultat.propuse;

// ---------- pagina, pe un DOM de jucărie ----------

class El {
  constructor(tag) { Object.assign(this, { tag, atribute: {}, copii: [], ascultatori: {}, className: '', style: {} }); }
  setAttribute(k, v) { this.atribute[k] = String(v); }
  getAttribute(k) { return k in this.atribute ? this.atribute[k] : null; }
  appendChild(c) { this.copii.push(c); return c; }
  insertBefore(n) { this.copii.unshift(n); return n; }
  removeChild(c) { this.copii = this.copii.filter((x) => x !== c); return c; }
  get firstChild() { return this.copii[0] || null; }
  addEventListener(t, f) { (this.ascultatori[t] = this.ascultatori[t] || []).push(f); }
  get textContent() { return this.copii.map((c) => c.textContent).join(''); }
  set textContent(t) { this.copii = [{ nodeType: 3, textContent: String(t) }]; }
  get classList() {
    const l = () => this.className.split(/\s+/).filter(Boolean);
    return { add: (c) => { this.className = [...new Set([...l(), c])].join(' '); }, remove: (c) => { this.className = l().filter((x) => x !== c).join(' '); }, contains: (c) => l().includes(c), toggle: () => {} };
  }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  focus() {}
}
const gaseste = (x, cond) => (Array.isArray(x) ? x : [x]).flatMap((e) => (!e || typeof e !== 'object' ? [] : [...(cond(e) ? [e] : []), ...gaseste(e.copii || [], cond)]));
const unul = (x, cond, ce) => { const l = gaseste(x, cond); assert.ok(l.length, `lipsește: ${ce}`); return l[0]; };
const buton = (x, text) => unul(x, (e) => e.tag === 'button' && (text instanceof RegExp ? text.test(e.textContent) : e.textContent === text), `butonul „${text}”`);
const pas = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
const ev = (e, extra) => Object.assign({ preventDefault() {}, stopPropagation() {}, target: e, currentTarget: e }, extra || {});
const clic = async (e) => { for (const f of e.ascultatori.click || []) await f(ev(e)); await pas(); };

// Pagina omului pe locul personal: instantaneul și operațiile prin contract; `/server/destinatii` și
// `/server/activitate`, ca serverul paginii. Operațiile trimise se țin minte, în ordine.
async function pagina(loc) {
  const nimic = () => {};
  const operatii = [];
  const cereri = [];
  const fetch = (cale, o) => {
    const corp = o && o.body ? JSON.parse(o.body) : undefined;
    cereri.push(cale);
    let j = {};
    if (cale === '/contract/instantaneu') j = C.instantaneu(loc, { om: 'ilinca' });
    else if (cale.startsWith('/contract/operatie/')) { const n = cale.slice('/contract/operatie/'.length); operatii.push([n, corp]); j = C.executa(loc, n, corp, ILINCA); }
    else if (cale === '/contract/gesturi') j = { contract: '1.28', feluri: PG.publica() };
    else if (cale === '/server/destinatii') j = D.citeste(loc);
    else if (cale === '/server/activitate') j = act.activitatea(loc, 'ilinca');
    else if (cale === '/server/subiect') j = { subiect: null };
    return Promise.resolve({ status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(j))) });
  };
  const adresa = { hash: '' };
  const ctx = vm.createContext({ setInterval: () => 0, setTimeout: () => 0, clearTimeout: nimic, addEventListener: nimic, fetch, location: adresa, innerWidth: 1280, innerHeight: 728,
    LaCerere: () => ({ rand: () => null, randuri: () => null }), window: { addEventListener: nimic, scrollY: 0, scrollTo: nimic },
    document: { body: new El('body'), querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener: nimic, createElement: (t) => new El(t), createTextNode: (s) => ({ nodeType: 3, textContent: String(s) }) } });
  for (const f of ['logica.js', 'comun.js', 'gesturi.js', 'omul.js']) vm.runInContext(fs.readFileSync(path.join(PAGINA, f), 'utf8'), ctx, { filename: f });
  const P = ctx.Pagina({ deseneaza: nimic });
  const O = ctx.PaginaOmului(P, { randeaza: nimic });
  const incarca = () => { P.stare.inst = JSON.parse(JSON.stringify(C.instantaneu(loc, { om: 'ilinca' }))); P.stare.idx = ctx.Logica.indexeaza(P.stare.inst); };
  incarca();
  O.acasa('activitate');
  await pas();
  // placa asistentei sau „Activitatea mea”, desenată din nou (pagina adevărată o redesenează singură)
  const placa = async (id) => { await pas(); incarca(); return O.acasa(id); };
  return { P, O, ctx, operatii, cereri, placa, incarca, adresa };
}
const randPropus = (d, titlu) => unul(d, (e) => /\bpropus cu-gesturi\b/.test(e.className) && e.copii[0] && e.copii[0].textContent.startsWith(titlu), `propunerea „${titlu}”`);
const pastilaDin = (r) => unul(r, (e) => /\bpastila-loc\b/.test(e.className), 'pastila');
const titluRand = (e) => unul(e, (x) => x.className === 'alege-t', 'titlul rândului').copii[0].textContent;
const fereastraDin = (d) => gaseste(d, (e) => /\balege-loc\b/.test(e.className))[0] || null;

test('pastila: „Atelier Nord · comanda Brutăria Sud” (cazul deschis), „· caz nou”, doar organizația (fără caz și proiect), „Personal”; locul întâi, apoi ziua și durata, apoi sursa', async () => {
  const { personal } = radacina();
  const a = await pagina(personal);
  const d = await a.placa('asistent');
  const p = ['Trimite oferta', 'Cere avansul', 'Fotografiile fișei', 'Sună la bancă'].map((t) => pastilaDin(randPropus(d, t)));
  assert.deepStrictEqual(p.map((x) => x.textContent), ['Atelier Nord · comanda Brutăria Sud', 'Atelier Nord · comanda Cofetăria Estcaz nou', 'Atelier Nord', 'Personal']);
  assert.deepStrictEqual(p.map((x) => /\bpersonal\b/.test(x.className)), [false, false, false, true]);
  assert.match(p[1].getAttribute('data-tip'), /se deschide unul nou/);
  // rândul mic: pastila, apoi ziua și durata, apoi de unde vine
  const mic = unul(randPropus(d, 'Trimite oferta'), (e) => /meta-propus/.test(e.className), 'rândul mic');
  assert.deepStrictEqual(mic.copii.map((x) => x.className), ['pastila-loc', 'm', 'm nota']);
  assert.strictEqual(mic.copii[2].textContent, 'email de la Brutăria Sud · cere azi');
  assert.ok(!a.cereri.includes('/server/destinatii'), 'organizația se citește abia la prima fereastră');
});

test('fereastra în doi pași: „Unde?” (Personal și organizațiile), apoi „Pentru ce?”; alegerea pleacă pe loc cu `propus.schimba`, iar pastila se schimbă', async () => {
  const { personal, caz, cheie } = radacina();
  const a = await pagina(personal);
  let d = await a.placa('asistent');
  // „Personal” deschide la „Unde?”
  await clic(pastilaDin(randPropus(d, 'Sună la bancă')));
  d = await a.placa('asistent');
  let f = fereastraDin(d);
  assert.ok(f, 'fereastra e deschisă, lângă pastilă');
  assert.strictEqual(a.cereri.filter((c) => c === '/server/destinatii').length, 1);
  assert.match(f.textContent, /^Unde\?/);
  assert.deepStrictEqual(gaseste(f, (e) => /\balege-rand\b/.test(e.className)).map(titluRand), ['Personal', 'Atelier Nord']);
  assert.strictEqual(gaseste(f, (e) => /alege-rand ales/.test(e.className))[0].textContent.startsWith('Personal'), true);
  // Atelier Nord: pleacă pe loc (fără „pentru ce”, ca task liber), iar fereastra trece la „Pentru ce?”
  await clic(buton(f, /^ANAtelier Nord/));
  assert.deepStrictEqual(a.operatii.pop(), ['propus.schimba', { cheie: cheie(4), schimbari: [{ parte: 'propunere', campuri: { destinatie: { loc: 'atelier-nord', caz: null, cazNou: null, proiect: null, livrabil: null } } }] }]);
  d = await a.placa('asistent');
  f = fereastraDin(d);
  assert.match(f.textContent, /Unde\?ANAtelier Nord.*Pentru ce\?/);
  const randuri = () => gaseste(fereastraDin(d), (e) => /\balege-rand\b/.test(e.className)).map(titluRand);
  assert.deepStrictEqual(randuri(), ['Caz nou în Comandă', 'Cazul deschis', 'La un proiect', 'Fără caz și fără proiect']);
  assert.strictEqual(pastilaDin(randPropus(d, 'Sună la bancă')).textContent, 'Atelier Nord');
  // „La un proiect” se desface; proiectul, cu livrabilul la cerere
  await clic(buton(f, /^La un proiect/));
  d = await a.placa('asistent');
  await clic(buton(fereastraDin(d), 'livrabilul'));
  d = await a.placa('asistent');
  await clic(buton(fereastraDin(d), 'Fișa de calitate'));
  assert.deepStrictEqual(a.operatii.pop()[1].schimbari[0].campuri.destinatie, { loc: 'atelier-nord', caz: null, cazNou: null, proiect: 'calitate', livrabil: 'fisa' });
  d = await a.placa('asistent');
  assert.strictEqual(fereastraDin(d), null, 'alegerea închide fereastra');
  assert.strictEqual(pastilaDin(randPropus(d, 'Sună la bancă')).textContent, 'Atelier Nord · Sistemul de calitate');
  // la „Cere avansul” (caz nou din oficiu): celelalte cazuri, la un clic; cazul ales e cel corectat
  await clic(pastilaDin(randPropus(d, 'Cere avansul')));
  d = await a.placa('asistent');
  assert.deepStrictEqual(randuri(), ['Caz nou în Comandă', 'Cazul deschis', 'La un proiect', 'Fără caz și fără proiect']);
  assert.match(fereastraDin(d).textContent, /Caz nou în Comandă„Comanda Cofetăria Est”/);
  await clic(buton(fereastraDin(d), /^Cazul deschis/));
  d = await a.placa('asistent');
  await clic(buton(fereastraDin(d), /^Comanda Brutăria Sud/));
  assert.deepStrictEqual(a.operatii.pop()[1].schimbari[0].campuri.destinatie, { loc: 'atelier-nord', caz: caz.id, cazNou: null, proiect: null, livrabil: null });
  d = await a.placa('asistent');
  assert.strictEqual(pastilaDin(randPropus(d, 'Cere avansul')).textContent, 'Atelier Nord · comanda Brutăria Sud', 'corectată: fără „caz nou”');
  assert.deepStrictEqual(propuse(personal)[1].destinatie.caz, caz.id);
});

test('„Păstrează” trimite locul de pe pastilă; rândul spune unde a ajuns taskul; „Mă răzgândesc” îl anulează acolo, cu cazul nou', async () => {
  const { personal, org, caz, cheie } = radacina();
  const a = await pagina(personal);
  let d = await a.placa('asistent');
  await clic(buton(randPropus(d, 'Trimite oferta'), 'Păstrează'));
  assert.deepStrictEqual(a.operatii.pop(), ['propus.pastreaza', { cheie: cheie(1), destinatie: { loc: 'atelier-nord', caz: caz.id, cazNou: null, proiect: null, livrabil: null } }]);
  const t = T.toate(org).find((x) => x.titlu === 'Trimite oferta');
  assert.deepStrictEqual([t.caz, t.responsabil], [caz.id, 'om:ilinca']);
  assert.doesNotMatch(fs.readFileSync(path.join(org, t.cale), 'utf8'), /Brutăria Sud · cere azi|email de la/, 'sursa rămâne în personal');
  d = await a.placa('asistent');
  assert.match(randPropus(d, 'Trimite oferta').textContent, /Păstrat în Atelier Nord · cazul „Comanda Brutăria Sud”/);
  // caz nou: titlul schimbat în fereastră, apoi „Păstrează”
  await clic(pastilaDin(randPropus(d, 'Cere avansul')));
  d = await a.placa('asistent');
  await clic(buton(fereastraDin(d), 'schimbă titlul'));
  d = await a.placa('asistent');
  const form = unul(fereastraDin(d), (e) => e.tag === 'form', 'titlul cazului');
  for (const f of form.ascultatori.submit) await f(ev(form, { target: { elements: { titlu: { value: '  Comanda Cofetăria Est, tortul ' } } } }));
  await pas();
  assert.deepStrictEqual(a.operatii.pop()[1].schimbari[0].campuri.destinatie.cazNou, { proces: 'comanda', titlu: 'Comanda Cofetăria Est, tortul', inAfara: false });
  d = await a.placa('asistent');
  await clic(buton(randPropus(d, 'Cere avansul'), 'Păstrează'));
  const nou = Cz.toate(org).find((c) => c.titlu === 'Comanda Cofetăria Est, tortul');
  assert.ok(nou && nou.stare === 'deschis', 'cazul nou');
  assert.strictEqual(T.toate(org).find((x) => x.titlu === 'Cere avansul').caz, nou.id);
  d = await a.placa('asistent');
  const r = randPropus(d, 'Cere avansul');
  assert.match(r.textContent, /Păstrat în Atelier Nord · s-a deschis cazul „Comanda Cofetăria Est, tortul” în Comandă/);
  await clic(buton(r, 'Mă răzgândesc'));
  assert.deepStrictEqual(a.operatii.pop(), ['propus.razgandeste', { cheie: cheie(2) }]);
  assert.strictEqual(T.toate(org).find((x) => x.titlu === 'Cere avansul').stare, 'anulata');
  assert.strictEqual(Cz.toate(org).find((c) => c.id === nou.id).stare, 'anulat');
  d = await a.placa('asistent');
  assert.match(pastilaDin(randPropus(d, 'Cere avansul')).textContent, /^Atelier Nord/, 'propunerea e iar de ales');
  // personal: ca înainte, în Activitatea mea; a doua apăsare nu face al doilea task
  await clic(buton(randPropus(d, 'Sună la bancă'), 'Păstrează'));
  assert.deepStrictEqual(a.operatii.pop(), ['propus.pastreaza', { cheie: cheie(4), destinatie: { loc: 'personal', caz: null, cazNou: null, proiect: null, livrabil: null } }]);
  const r2 = C.executa(personal, 'propus.pastreaza', { cheie: cheie(4), destinatie: { loc: 'personal' } }, ILINCA);
  assert.strictEqual(r2.eroare.cod, 'validare');
  assert.strictEqual(T.toate(personal).filter((x) => x.titlu === 'Sună la bancă').length, 1);
  // „Activitatea mea”: rândul din organizație își spune sursa și cazul
  d = await a.placa('activitate');
  await pas();
  d = await a.placa('activitate');
  const rand = unul(d, (e) => e.tag === 'li' && /Trimite oferta/.test(e.textContent), 'rândul din organizație');
  assert.match(rand.textContent, /Atelier Nord · din cazul „Comanda Brutăria Sud” · Comandă · email de la Brutăria Sud/);
});

test('păstrat cu organizația lipsă de pe calculator: „Păstrat la tine · ține de Atelier Nord”; în „Activitatea mea”, „ține de Atelier Nord · Mută” când e iar aici', async () => {
  const { personal, org, cheie } = radacina({ cuOrg: false });
  require('../nucleu/setari').tineMinteOrganizatiile(personal, [{ id: 'atelier-nord', nume: 'Atelier Nord' }]);
  const a = await pagina(personal);
  let d = await a.placa('asistent');
  await clic(buton(randPropus(d, 'Trimite oferta'), 'Păstrează'));
  d = await a.placa('asistent');
  assert.match(randPropus(d, 'Trimite oferta').textContent, /Păstrat la tine · ține de Atelier Nord/);
  // fără organizație pe calculator: doar „ține de”, fără „Mută”
  d = await a.placa('activitate');
  d = await a.placa('activitate');
  let rand = unul(d, (e) => e.tag === 'li' && /Trimite oferta/.test(e.textContent), 'rândul personal');
  assert.match(rand.textContent, /personal · email de la Brutăria Sud ține de Atelier Nord$/m);
  assert.strictEqual(gaseste(rand, (e) => e.tag === 'button' && e.textContent === 'Mută').length, 0);
  // organizația ajunge pe calculator: „Mută” deschide fereastra la „Pentru ce?”, cu cazul potrivit
  const caz = organizatia(org);
  await pas();
  a.O.activitatea(true);
  d = await a.placa('activitate');
  rand = unul(d, (e) => e.tag === 'li' && /Trimite oferta/.test(e.textContent), 'rândul personal');
  assert.match(rand.textContent, /ține de Atelier Nord · Mută/);
  await clic(buton(rand, 'Mută'));
  d = await a.placa('activitate');
  const f = fereastraDin(d);
  assert.match(f.textContent, /Pentru ce\?Comanda Brutăria Sudse potrivește/);
  assert.doesNotMatch(f.textContent, /Personal/);
  await clic(buton(f, /^Comanda Brutăria Sud/));
  const [n, corp] = a.operatii.pop();
  assert.deepStrictEqual([n, corp.destinatie], ['task.muta', { loc: 'atelier-nord', caz: caz.id, cazNou: null, proiect: null, livrabil: null }]);
  assert.strictEqual(T.toate(org).find((x) => x.titlu === 'Trimite oferta').caz, caz.id);
});

test('„Mută în organizație” pe rândul unui task personal deschis, fără caz: fereastra fără „Personal”, apoi `task.muta`; „Mutat în Atelier Nord”; pe pagina taskului, mereu la vedere', async () => {
  const { personal, org } = radacina();
  const zi = new Date(); const azi = `${zi.getFullYear()}-${String(zi.getMonth() + 1).padStart(2, '0')}-${String(zi.getDate()).padStart(2, '0')}`;
  const t = bine(C.executa(personal, 'task.creeaza', { titlu: 'Comandă cutii pentru tort', responsabil: 'om:ilinca', ziLucru: azi, durataMin: 20 }, ILINCA), 'task').element;
  const a = await pagina(personal);
  let d = await a.placa('activitate');
  const rand = unul(d, (e) => e.tag === 'li' && /Comandă cutii/.test(e.textContent), 'rândul');
  const gest = buton(rand, 'Mută în organizație');
  assert.match(gest.className, /muta-gest/);
  await clic(gest);
  d = await a.placa('activitate');
  let f = fereastraDin(d);
  // o singură organizație pe calculator: direct „Pentru ce?” în ea; „← Unde?” arată doar organizațiile, fără „Personal”
  assert.match(f.textContent, /Unde\?ANAtelier Nord.*Pentru ce\?/);
  await clic(buton(f, /Unde\?/));
  d = await a.placa('activitate');
  f = fereastraDin(d);
  assert.deepStrictEqual(gaseste(f, (e) => /\balege-rand\b/.test(e.className)).map(titluRand), ['Atelier Nord'], 'fără „Personal”');
  await clic(buton(f, /^ANAtelier Nord/));
  assert.deepStrictEqual(a.operatii, [], 'organizația singură nu mută nimic');
  d = await a.placa('activitate');
  f = fereastraDin(d);
  await clic(buton(f, /^Fără caz și fără proiect/));
  assert.deepStrictEqual(a.operatii.pop(), ['task.muta', { id: t.id, destinatie: { loc: 'atelier-nord', caz: null, cazNou: null, proiect: null, livrabil: null } }]);
  const vechi = T.gaseste(personal, t.id);
  assert.strictEqual(vechi.stare, 'anulata');
  assert.match(JSON.stringify(vechi), /Mutat în Atelier Nord\./);
  assert.strictEqual(vechi.mutat_in.loc, 'atelier-nord');
  assert.ok(T.toate(org).some((x) => x.titlu === 'Comandă cutii pentru tort' && !x.caz), 'taskul nou, liber, în organizație');
  d = await a.placa('activitate');
  d = await a.placa('activitate');
  assert.match(unul(d, (e) => /mutat-linie/.test(e.className), 'rândul „Mutat”').textContent, /^Mutat în Atelier Nord · fără caz și fără proiectDeschide/);
  assert.strictEqual(gaseste(d, (e) => e.tag === 'li' && /cu-bulina/.test(e.className) && /Comandă cutii/.test(e.textContent)).length, 0, 'rândul vechi a plecat');
  // pe pagina taskului: gestul la vedere; după mutare, unde e
  const t2 = bine(C.executa(personal, 'task.creeaza', { titlu: 'Sună furnizorul', responsabil: 'om:ilinca', ziLucru: azi }, ILINCA), 'task').element;
  a.incarca();
  const pe = a.O.pePaginaTaskului(a.P.stare.idx.element(`task:${t2.id}`));
  assert.match(buton(pe, 'Mută în organizație').className, /buton linie muta-pe-pagina/);
  a.incarca();
  assert.match(a.O.pePaginaTaskului(a.P.stare.idx.element(`task:${t.id}`)).textContent, /^Mutat în Atelier Nord\. Deschide/);
});

test('„Activitatea mea”: cazul lucrat în afara sistemului, la cine răspunde de proces, e un rând de citit care duce la caz', async () => {
  const { personal, org } = radacina();
  scrie(org, { 'loc.yaml': `${ORG['loc.yaml']}sisteme_de_lucru:\n  minicrm: { nume: "MiniCRM", adresa: "https://crm.example/" }\n`,
    'operational/procese/incasari/proces.md': '---\nid: incasari\ntitlu: "Încasări"\nresponsabil: om:ilinca\nsistem_de_lucru: minicrm\nactivitati: [factura]\n---\n',
    'operational/procese/incasari/activitati/factura.md': '---\nid: factura\ntitlu: "Emite factura"\nfel_de_lucru: manual\n---\n' });
  bine(C.executa(org, 'caz.deschide', { proces: 'incasari', titlu: 'Plata Hotel Lac', inAfara: true }, { de: 'om:maria', client: 'test' }), 'cazul în afara sistemului');
  const a = await pagina(personal);
  let d = await a.placa('activitate');
  d = await a.placa('activitate');
  const rand = unul(d, (e) => e.tag === 'li' && /in-afara/.test(e.className), 'rândul în afara');
  assert.match(rand.textContent, /Plata Hotel LacANAtelier Nord · lucrat în afara MiniCRM · Încasări|Plata Hotel Lac.*Atelier Nord · lucrat în afara MiniCRM · Încasări/);
  assert.strictEqual(gaseste(rand, (e) => e.tag === 'button').length, 0, 'gesturile rămân în aplicația organizației');
});
