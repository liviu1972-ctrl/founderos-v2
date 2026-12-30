'use strict';
// Cazurile unui proces fără activități, în aplicația founderOS (2.41.0; arhitectura cazului fără activități, punctele 4,
// 5, 8; macheta u-3; contractul 1.26), pe un instantaneu mic, inventat (Atelier Nord): pastila de pe cutia goală,
// pagina procesului cu cazuri și „Caz nou” (și „în afara MiniCRM”), pagina cazului (bulina, „Închizi și cazul?”,
// închiderea cu rezultat), grupa „Lucrate în afara MiniCRM” din „Activitatea mea” și de unde vine un task. Logica e
// încercată direct; paginile, în `app.js` adevărat, pe un DOM de jucărie, cu serverul simulat.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const L = require('../pagina/logica.js');
const S = require('../pagina/diagrama.js');

const PAGINA = path.join(__dirname, '..', 'pagina');
const el = (tip, id, titlu, parinte, rest = {}) => ({ tip, cheie: `${tip}:${id}`, id, titlu, parinte, stare: null, responsabil: null, divizie: null, versiune: 1, cale: null, campuri: {}, ...rest });
const AZI = new Date();
const zi = (n) => { const d = new Date(AZI); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const BAZA = { id: 'baza', nume: 'Zona de lucru', adresa: null };
const MINICRM = { id: 'minicrm', nume: 'MiniCRM', adresa: 'https://minicrm.example/comenzi' };

function instantaneu({ om = 'maria', inchise = 5, golul = true } = {}) {
  const org = el('organizatie', 'atelier-nord', 'Atelier Nord', null, { campuri: { fel: 'organizatie', goluri: [] } });
  const mp = 'macroproces:flux-de-valoare';
  const pr = (id, titlu, rest = {}) => el('proces', id, titlu, mp, { stare: 'activ', ...rest, campuri: { grup: null, declansator: { fel: 'om', text: 'când îl deschide un om' }, sistemDeLucru: BAZA, cazuriDeschise: 0, cazuri: { deschise: 0, inchise: 0 }, sfarsituri: [], goluri: [], ...(rest.campuri || {}) } });
  const caz = (id, titlu, proces, rest = {}) => el('caz', id, titlu, `proces:${proces}`, { stare: 'deschis', ...rest, campuri: { proces, deschisDe: 'om:ilinca', deschisLa: `${zi(-4)}T09:00:00Z`, inchisLa: null, rezultat: null, subprocese: [], inAfara: null, sfarsitAles: null, faraStafeta: true, ...(rest.campuri || {}) } });
  const task = (id, titlu, cazId, responsabil, rest = {}) => el('task', id, titlu, `caz:${cazId}`, { stare: 'de_facut', responsabil, ...rest, campuri: { caz: cazId, activitate: null, termen: null, comentarii: [], istoric: [], pasi: [], creataDe: 'om:ilinca', ...(rest.campuri || {}) } });
  const elemente = [
    org,
    el('macroproces', 'flux-de-valoare', 'Fluxul de Valoare', org.cheie, { responsabil: 'om:ilinca', campuri: { cod: 'MP01', scop: 'Cum ajunge o comandă la client.', flux: null } }),
    pr('ofertare', 'Ofertare', { responsabil: 'om:ilinca' }), el('activitate', 'ofertare/trimite', 'Trimite oferta', 'proces:ofertare', { campuri: { rol: 'fondator', felDeLucru: 'manual' } }),
    pr('comanda', 'Comandă', { responsabil: 'om:maria', campuri: { cazuri: { deschise: 2, inchise }, goluri: golul ? [{ grav: 'lamurit', element: 'proces:comanda', parte: null, intrebare: `${inchise} cazuri închise și nicio activitate: procesul se poate scrie din ele.` }] : [] } }),
    pr('incasari', 'Încasări', { responsabil: 'om:maria', campuri: { sistemDeLucru: MINICRM, cazuriDeschise: null, cazuri: { deschise: 1, inchise: 0 } } }),
    el('activitate', 'incasari/factura', 'Emite factura', 'proces:incasari', { campuri: { rol: 'fondator', felDeLucru: 'manual' } }),
    el('rol', 'fondator', 'Fondatoare', org.cheie, { stare: 'pornit', campuri: { functie: 'Fondatoare', titulari: ['ilinca'], areAgent: false } }),
    caz('brutaria', 'Comanda Brutăria Sud', 'comanda'), caz('hotel', 'Comanda Hotel Lac', 'comanda'),
    task('t1', 'Confirmă termenul cu Brutăria Sud', 'brutaria', 'om:maria', { campuri: { termen: zi(0) } }),
    task('t2', 'Trimite factura proformă', 'brutaria', 'om:ilinca', { campuri: { termen: zi(3) } }),
    task('t0', 'Preia comanda pe email', 'brutaria', 'om:ilinca', { stare: 'incheiata' }),
    task('t3', 'Comandă cutiile pentru torturi', 'hotel', 'om:maria'),
    caz('cofetaria', 'Comanda Cofetăria Est', 'incasari', { campuri: { inAfara: { sistem: 'minicrm', nume: 'MiniCRM', raspuns: null, adresa: null, la: null, de: null } } }),
  ];
  for (let i = 0; i < inchise; i++) elemente.push(caz(`vechi-${i}`, `Comanda veche ${i + 1}`, 'comanda', { stare: 'inchis', campuri: { inchisLa: `${zi(-10 - i)}T10:00:00Z`, rezultat: 'livrată și plătită' } }));
  return {
    contract: '1.30', la: 'acum', erori: [], schimbari: [],
    loc: { id: 'atelier-nord', nume: 'Atelier Nord', fel: 'organizatie' },
    om: { id: om, nume: om === 'maria' ? 'Maria Pop' : 'Ilinca Marin', agentPersonal: null, primaPagina: 'cerere', vedereProces: 'lista' },
    elemente,
    actori: [{ ref: 'om:ilinca', tip: 'om', id: 'ilinca', nume: 'Ilinca Marin' }, { ref: 'om:maria', tip: 'om', id: 'maria', nume: 'Maria Pop' }],
    vederi: { operational: [mp], activitateaMea: om === 'maria' ? ['task:t1', 'task:t3'] : ['task:t2'], taskurileMele: [], inAfara: om === 'maria' ? ['caz:cofetaria'] : [] },
  };
}

// ---------- logica ----------

test('numerele pe limba omului: „un caz”, „2 cazuri”, „20 de cazuri”; la fel taskurile', () => {
  assert.deepStrictEqual([1, 2, 19, 20, 101, 120].map(L.nrCazuri), ['un caz', '2 cazuri', '19 cazuri', '20 de cazuri', '101 cazuri', '120 de cazuri']);
  assert.deepStrictEqual([1, 3].map(L.nrTaskuri), ['un task', '3 taskuri']);
});

test('fluxul de valoare: pe cutia goală cu cazuri deschise, pastila „2 cazuri” (sau „un caz”); cutia rămâne goală; fără cazuri sau pe o cutie scrisă, nimic', () => {
  const cfg = { titlu: 'Fluxul de Valoare', litera: 'M', predari: [], procese: [
    { id: 'ofertare', titlu: 'Ofertare', goala: false, activitati: 1, cazuri: 3 },
    { id: 'comanda', titlu: 'Comandă', goala: true, activitati: 0, cazuri: 2 },
    { id: 'productie', titlu: 'Producția', goala: true, activitati: 0, cazuri: 1 },
    { id: 'livrare', titlu: 'Livrarea', goala: true, activitati: 0, cazuri: 0 },
  ] };
  // 2.43.0: desenat cu motorul diagramei procesului (`fluxGraf`); un index gol: doar procesele din cfg
  const idx = { element: () => null, copii: () => [], actor: () => null };
  const { g, model } = S.fluxGraf(idx, cfg);
  const masoara = (t) => String(t).length * 7;
  const r = { svg: S.deseneaza(S.aseaza(g, { masoara }), { model, ctx: S.contextDin(idx), G: [], litera: 'M', stil: S.STIL }) };
  const cutie = (id) => r.svg.k.find((x) => x && x.a && x.a['data-nod'] === `p:${id}`);
  const pastila = (id) => cutie(id).k.find((x) => x && x.a && /cazuri-flx/.test(x.a.class || ''));
  const text = (g) => g.k.find((x) => x.t === 'text').k[0];
  assert.strictEqual(text(pastila('comanda')), '2 cazuri');
  assert.strictEqual(text(pastila('productie')), 'un caz');
  assert.match(pastila('comanda').a['data-tip'], /^2 cazuri deschise\. Procesul nu are încă activități/);
  assert.match(cutie('comanda').a.class, /goala/);
  assert.match(cutie('comanda').a['aria-label'], /Comandă, 2 cazuri deschise/);
  assert.strictEqual(pastila('livrare'), undefined);
  assert.strictEqual(pastila('ofertare'), undefined);
  assert.match(S.text(r.svg), /\.sc \.pastila\.cazuri-flx rect/);
});

test('pagina procesului fără activități: cazurile deschise (titlul, câte taskuri, cine), cele închise; rândul cu asistentul de sistem doar cu golul programului', () => {
  const idx = L.indexeaza(instantaneu());
  const p = idx.element('proces:comanda');
  const C = L.cazurileFaraStafeta(idx, p);
  assert.deepStrictEqual(C.deschise.map((r) => [r.caz.titlu, r.sub]), [['Comanda Hotel Lac', 'un task · Maria'], ['Comanda Brutăria Sud', '2 taskuri · Maria, Ilinca']]);
  assert.strictEqual(C.inchise.length, 5);
  assert.deepStrictEqual([C.inchise[0].sub, C.inchise[0].anulat], ['livrată și plătită', false]);
  assert.match(L.golulDinCazuri(p), /^5 cazuri închise și nicio activitate/);
  assert.strictEqual(L.golulDinCazuri(L.indexeaza(instantaneu({ inchise: 3, golul: false })).element('proces:comanda')), null);
});

test('pagina cazului: taskurile deschise după termen și cele închise; fără ștafetă se lucrează aici; semnul „în afara MiniCRM” după răspuns', () => {
  const inst = instantaneu();
  let idx = L.indexeaza(inst);
  const D = L.paginaCazului(idx, idx.element('caz:brutaria'));
  assert.deepStrictEqual([D.proces.id, D.aici, D.deschis, D.deschisDe, D.inainteDeActivitati, D.inAfara], ['comanda', true, true, 'Ilinca', false, null]);
  assert.deepStrictEqual(D.deschise.map((t) => t.id), ['t1', 't2']);
  assert.deepStrictEqual(D.inchise.map((t) => t.id), ['t0']);
  const afara = (raspuns, adresa) => {
    inst.elemente.find((e) => e.id === 'cofetaria').campuri.inAfara = { sistem: 'minicrm', nume: 'MiniCRM', raspuns, adresa, la: raspuns ? `${zi(0)}T10:00:00Z` : null, de: raspuns ? 'om:maria' : null };
    idx = L.indexeaza(inst);
    return L.semnulInAfara(idx, idx.element('caz:cofetaria'));
  };
  assert.deepStrictEqual([afara(null).fel, afara(null).text], ['afara', 'lucrat în afara MiniCRM']);
  assert.match(afara(null).tip, /Procesul Încasări se lucrează în MiniCRM\. Cazul s-a deschis aici; Maria Pop, care răspunde de proces, a aflat\./);
  assert.deepStrictEqual([afara('ramane').fel, afara('ramane').text], ['ramane', 'lucrat în afara MiniCRM']);
  const t = afara('trecut', 'https://minicrm.example/caz/77');
  assert.deepStrictEqual([t.fel, t.text, t.adresa], ['trecut', 'e și în MiniCRM', 'https://minicrm.example/caz/77']);
  assert.match(t.tip, /^Maria l-a trecut în MiniCRM azi\./);
  // fără adresa cazului: cea a sistemului
  assert.strictEqual(afara('trecut', null).adresa, MINICRM.adresa);
});

test('„început înainte de activități”: un caz fără ștafetă al unui proces care are acum activități', () => {
  const inst = instantaneu();
  inst.elemente.push(el('activitate', 'comanda/preia', 'Preia comanda', 'proces:comanda', { campuri: { rol: 'fondator', felDeLucru: 'manual' } }));
  const idx = L.indexeaza(inst);
  assert.strictEqual(L.paginaCazului(idx, idx.element('caz:brutaria')).inainteDeActivitati, true);
  // cazul cu ștafetă (taskuri de activități) nu se lucrează aici
  idx.element('caz:hotel').campuri.faraStafeta = false;
  assert.deepStrictEqual([L.paginaCazului(idx, idx.element('caz:hotel')).aici, L.paginaCazului(idx, idx.element('caz:hotel')).inainteDeActivitati], [false, false]);
});

test('„Activitatea mea”: taskul unui caz fără ștafetă spune din ce caz vine; grupa „Lucrate în afara MiniCRM” din `vederi.inAfara`; cazul de întrebat după `task.incheie`', () => {
  const idx = L.indexeaza(instantaneu());
  const c = L.cereri(idx, 'maria');
  assert.deepStrictEqual(c.map((x) => [x.titlu, x.fel, x.din && x.din.caz.id]), [
    ['Confirmă termenul cu Brutăria Sud', 'din cazul „Comanda Brutăria Sud” · Comandă', 'brutaria'],
    ['Comandă cutiile pentru torturi', 'din cazul „Comanda Hotel Lac” · Comandă', 'hotel'],
  ]);
  const G = L.grupeleInAfara(idx);
  assert.deepStrictEqual(G.map((g) => [g.sistem, g.randuri.map((r) => [r.caz.id, r.proces.id])]), [['MiniCRM', [['cofetaria', 'incasari']]]]);
  assert.match(G[0].randuri[0].sub, /^deschis de Ilinca, /);
  assert.deepStrictEqual(L.grupeleInAfara(L.indexeaza(instantaneu({ om: 'ilinca' }))), []);
  assert.strictEqual(L.cazulDeIntrebat({ ultimulTask: true, caz: { id: 'brutaria' } }), 'brutaria');
  assert.strictEqual(L.cazulDeIntrebat({ ultimulTask: true, caz: 'caz:brutaria' }), 'brutaria');
  assert.strictEqual(L.cazulDeIntrebat({ ultimulTask: false, caz: null }), null);
});

// ---------- paginile, în app.js adevărat ----------

// Un DOM de jucărie, cât îi trebuie aplicației ca să deseneze o pagină și să primească un clic.
class El {
  constructor(tag) { Object.assign(this, { tag, atribute: {}, copii: [], ascultatori: {}, className: '', dataset: {}, style: {}, parentNode: null, hidden: false, open: false }); }
  setAttribute(k, v) { this.atribute[k] = String(v); if (k === 'open') this.open = true; if (k === 'hidden') this.hidden = true; }
  getAttribute(k) { return k in this.atribute ? this.atribute[k] : null; }
  removeAttribute(k) { delete this.atribute[k]; }
  appendChild(c) { if (c && typeof c === 'object') c.parentNode = this; this.copii.push(c); return c; }
  insertBefore(n, r) { const i = this.copii.indexOf(r); this.copii.splice(i < 0 ? this.copii.length : i, 0, n); n.parentNode = this; return n; }
  removeChild(c) { this.copii = this.copii.filter((x) => x !== c); return c; }
  replaceChildren(...c) { this.copii = []; c.forEach((x) => this.appendChild(x)); }
  get firstChild() { return this.copii[0] || null; }
  addEventListener(t, f) { (this.ascultatori[t] = this.ascultatori[t] || []).push(f); }
  get textContent() { return this.copii.map((c) => c.textContent).join(''); }
  set textContent(t) { this.copii = [{ nodeType: 3, textContent: String(t) }]; }
  get classList() {
    const l = () => this.className.split(/\s+/).filter(Boolean);
    return { add: (c) => { this.className = [...new Set([...l(), c])].join(' '); }, remove: (c) => { this.className = l().filter((x) => x !== c).join(' '); }, contains: (c) => l().includes(c), toggle: (c, da) => { if (da === undefined ? !l().includes(c) : da) this.classList.add(c); else this.classList.remove(c); } };
  }
  get type() { return this.atribute.type || (this.tag === 'select' ? 'select-one' : ''); }
  get value() {
    if (this._v !== undefined) return this._v;
    if (this.tag === 'select') { const o = this.copii.filter((x) => x.tag === 'option'); const s = o.find((x) => 'selected' in x.atribute) || o[0]; return s ? s.atribute.value : ''; }
    return this.atribute.value || '';
  }
  set value(v) { this._v = String(v); }
  get checked() { return 'checked' in this.atribute; }
  get elements() { return toate(this).filter((x) => ['input', 'select', 'textarea'].includes(x.tag) && x.atribute.name).map((x) => Object.assign(x, { name: x.atribute.name })); }
  get isConnected() { return true; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
  contains() { return false; }
  focus() {}
  scrollIntoView() {}
}
const toate = (e) => (e && e.copii ? [e, ...e.copii.flatMap(toate)] : []);
const cuText = (rad, tag, text) => toate(rad).find((x) => x.tag === tag && (text instanceof RegExp ? text.test(x.textContent) : x.textContent === text));
const clic = async (e) => { for (const f of e.ascultatori.click || []) await f({ preventDefault() {}, target: e }); await asteapta(); };
const trimite = async (form) => { for (const f of form.ascultatori.submit || []) await f({ preventDefault() {}, target: form }); await asteapta(); };
const asteapta = () => new Promise((r) => setImmediate(r));

// Aplicația, cu serverul simulat: întoarce instantaneul de acum; o operație e notată și primește răspunsul dat de test.
function aplicatia(inst, raspunsuri = {}) {
  const operatii = [];
  const timpi = [];
  const elemente = {};
  const doc = {
    body: new El('body'), title: '', hidden: false,
    querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {},
    createElement: (t) => new El(t), createTextNode: (s) => ({ nodeType: 3, textContent: String(s) }),
    getElementById: (id) => elemente[id] || (elemente[id] = new El('div')),
  };
  const ascultatori = {};
  const fetch = (cale, o) => {
    const corp = o && o.body ? JSON.parse(o.body) : null;
    const m = /^\/contract\/operatie\/(.+)$/.exec(cale);
    let r = {};
    // pornirea obișnuită (`/server/despre`) nu se termină: testul pune singur instantaneul, ca după pornire
    if (cale === '/server/despre') return new Promise(() => {});
    if (cale === '/contract/instantaneu') r = JSON.parse(JSON.stringify(inst));
    else if (cale === '/contract/propuneri') r = { propuneri: [] };
    else if (m) { operatii.push([m[1], corp]); r = raspunsuri[m[1]] ? raspunsuri[m[1]](corp) : { element: { id: corp.id || 'nou', cheie: `x:${corp.id || 'nou'}` } }; }
    return Promise.resolve({ status: 200, json: () => Promise.resolve(r) });
  };
  const ctx = vm.createContext({
    document: doc, fetch, location: { hash: '#/', replace() {}, reload() {} }, console, performance: { now: () => 0, getEntriesByType: () => [] },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: (f, ms) => { timpi.push({ f, ms }); return timpi.length; }, clearTimeout: (i) => { if (timpi[i - 1]) timpi[i - 1].f = null; },
    requestAnimationFrame: () => 0, addEventListener: (t, f) => { (ascultatori[t] = ascultatori[t] || []).push(f); }, scrollTo: () => {}, scrollY: 0, innerWidth: 1280, getComputedStyle: () => ({ fontSize: '16px' }),
  });
  ctx.window = ctx;
  ctx.self = ctx;
  for (const f of ['logica.js', 'comun.js', 'diagrama.js', 'diagrama-vedere.js']) vm.runInContext(fs.readFileSync(path.join(PAGINA, f), 'utf8'), ctx, { filename: f });
  // piesele comune ale paginii, ca testul să pună instantaneul
  const pagina = ctx.Pagina;
  let P = null;
  ctx.Pagina = (o) => { P = pagina(o); return P; };
  vm.runInContext(fs.readFileSync(path.join(PAGINA, 'app.js'), 'utf8'), ctx, { filename: 'app.js' });
  P.stare.despre = { zona: null, comandaChat: 'claude' };
  P.stare.inst = JSON.parse(JSON.stringify(inst));
  P.stare.idx = ctx.Logica.indexeaza(P.stare.inst);
  const mergi = async (hash) => { ctx.location.hash = hash; for (const f of ascultatori.hashchange || []) f(); await asteapta(); return elemente.app; };
  return { ctx, operatii, timpi, mergi, app: () => elemente.app, anunt: () => elemente.anunt };
}
async function pornita(inst, raspunsuri) { const A = aplicatia(inst, raspunsuri); await asteapta(); return A; }

test('„Închise · N” numără doar cazurile închise, ca „Ai N cazuri închise”; cel anulat stă în aceeași listă, marcat „anulat”, nenumărat', async () => {
  const inst = instantaneu({ inchise: 2, golul: false });
  inst.elemente.push(Object.assign(JSON.parse(JSON.stringify(inst.elemente.find((e) => e.id === 'vechi-0'))), { cheie: 'caz:renuntat', id: 'renuntat', titlu: 'Comanda Cofetăria Est', stare: 'anulat' }));
  inst.elemente.find((e) => e.id === 'renuntat').campuri.rezultat = 'Mă răzgândesc.';
  const A = await pornita(inst);
  const t = (await A.mergi('#/proces/comanda')).textContent;
  assert.match(t, /Închise · 2/);
  assert.match(t, /Comanda Cofetăria Estanulat · Mă răzgândesc\./);
  assert.match(t, /Comanda veche 1livrată și plătită/);
  // doar anulate: titlul o spune
  const doar = instantaneu({ inchise: 1, golul: false });
  doar.elemente.find((e) => e.id === 'vechi-0').stare = 'anulat';
  doar.elemente.find((e) => e.id === 'vechi-0').campuri.rezultat = null;
  const B = await pornita(doar);
  const u = (await B.mergi('#/proces/comanda')).textContent;
  assert.match(u, /Anulate · 1/);
  assert.doesNotMatch(u, /Închise · /);
});

test('pagina procesului „Comandă” (fără activități): semnul, cazurile deschise, „Caz nou” care deschide un rând și trimite `caz.deschide`; „Închise · 5”', async () => {
  const inst = instantaneu();
  const A = await pornita(inst, { 'caz.deschide': (c) => ({ element: { id: 'cofetaria-noua', cheie: 'caz:cofetaria-noua' }, task: null, intrare: c }) });
  let app = await A.mergi('#/proces/comanda');
  const t = app.textContent;
  assert.match(t, /Fără activități încă/);
  assert.match(t, /răspunde Maria Pop/);
  assert.match(t, /Cazuri deschise · 2/);
  assert.match(t, /Comanda Brutăria Sud2 taskuri · Maria, Ilinca/);
  assert.match(t, /Închise · 5/);
  assert.doesNotMatch(t, /Zona de lucru|ștafetă|dosar/);
  const legaturi = toate(app).filter((x) => x.tag === 'a' && /^#\/caz\//.test(x.getAttribute('href') || '')).map((x) => x.getAttribute('href'));
  assert.ok(legaturi.includes('#/caz/brutaria') && legaturi.includes('#/caz/vechi-0'), legaturi.join(' '));
  await clic(cuText(app, 'button', 'Caz nou'));
  app = A.app();
  const form = toate(app).find((x) => x.tag === 'form' && x.className === 'un-rand');
  assert.ok(form, 'rândul „Pentru ce e cazul?”');
  assert.match(form.textContent, /Pentru ce e cazul\?/);
  toate(form).find((x) => x.tag === 'input').value = 'Comanda Cofetăria Est';
  await trimite(form);
  assert.deepStrictEqual(A.operatii, [['caz.deschide', { proces: 'comanda', titlu: 'Comanda Cofetăria Est' }]]);
  assert.strictEqual(A.ctx.location.hash, '#/caz/cofetaria-noua');
});

test('procesul „Încasări”, ținut în MiniCRM: legătura spre sistem rămâne; „Caz nou · în afara MiniCRM” trimite `inAfara: true`; cazul deschis aici stă sub ea', async () => {
  const inst = instantaneu();
  const A = await pornita(inst, { 'caz.deschide': () => ({ element: { id: 'x', cheie: 'caz:x' }, task: null }) });
  let app = await A.mergi('#/proces/incasari');
  assert.match(app.textContent, /Cazurile se lucrează în MiniCRM/);
  assert.match(app.textContent, /Lucrate aici, în afara MiniCRM · 1/);
  assert.ok(toate(app).some((x) => x.tag === 'a' && x.getAttribute('href') === MINICRM.adresa));
  await clic(cuText(app, 'button', 'Caz nou · în afara MiniCRM'));
  app = A.app();
  const form = toate(app).find((x) => x.tag === 'form' && x.className === 'un-rand');
  assert.match(form.textContent, /Se lucrează aici, în afara MiniCRM/);
  toate(form).find((x) => x.tag === 'input').value = 'Plata Hotel Lac';
  await trimite(form);
  assert.deepStrictEqual(A.operatii, [['caz.deschide', { proces: 'incasari', titlu: 'Plata Hotel Lac', inAfara: true }]]);
});

test('pagina cazului: bulina închide taskul; la ultimul, „A fost ultimul task. Închizi și cazul?”, apoi „Închide cazul” cere rezultatul și trimite `caz.inchide`', async () => {
  const inst = instantaneu();
  // Brutăria are un singur task deschis rămas
  inst.elemente.find((e) => e.id === 't2').stare = 'incheiata';
  const A = await pornita(inst, {
    'task.incheie': (c) => { inst.elemente.find((e) => e.id === c.id).stare = 'incheiata'; return { element: { id: c.id, cheie: `task:${c.id}`, versiune: 2 }, ultimulTask: true, caz: { id: 'brutaria', cheie: 'caz:brutaria' }, cazInchis: false }; },
    'caz.inchide': (c) => { const x = inst.elemente.find((e) => e.id === c.id); x.stare = 'inchis'; x.campuri.rezultat = c.rezultat; x.campuri.inchisLa = `${zi(0)}T12:00:00Z`; return { element: { id: c.id, cheie: `caz:${c.id}` } }; },
  });
  let app = await A.mergi('#/caz/brutaria');
  let t = app.textContent;
  assert.match(t, /Comanda Brutăria Sud/);
  assert.match(t, /din procesul Comandă/);
  assert.match(t, /deschis de Ilinca/);
  assert.match(t, /Taskuri deschise · 1/);
  assert.match(t, /Task nou în caz/);
  assert.match(t, /Taskuri închise · 2/);
  assert.match(t, /Anulează cazul/);
  await clic(toate(app).find((x) => x.tag === 'button' && x.getAttribute('aria-label') === 'Gata: Confirmă termenul cu Brutăria Sud'));
  assert.deepStrictEqual(A.operatii[0], ['task.incheie', { id: 't1', versiune: 1, rezultat: 'reusita' }]);
  app = A.app();
  t = app.textContent;
  assert.match(t, /A fost ultimul task\. Închizi și cazul\?/);
  assert.ok(cuText(app, 'button', 'Mai are de lucru'));
  assert.doesNotMatch(t, /Task nou în caz/);
  await clic(cuText(app, 'button', 'Închide cazul'));
  app = A.app();
  const form = toate(app).find((x) => x.tag === 'form' && x.className === 'un-rand');
  assert.match(form.textContent, /Rezultatul, într-un rând/);
  toate(form).find((x) => x.tag === 'input').value = 'livrată și plătită';
  await trimite(form);
  assert.deepStrictEqual(A.operatii[1], ['caz.inchide', { id: 'brutaria', rezultat: 'livrată și plătită' }]);
  t = A.app().textContent;
  assert.match(t, /Închis azi, cu rezultatul: livrată și plătită\./);
  assert.doesNotMatch(t, /Închizi și cazul/);
});

test('pagina cazului: „Mai are de lucru” deschide „Task nou în caz”, care trimite `task.creeaza` cu cazul, omul și ziua', async () => {
  const inst = instantaneu();
  inst.elemente.find((e) => e.id === 't1').stare = 'incheiata';
  inst.elemente.find((e) => e.id === 't2').stare = 'incheiata';
  inst.elemente.find((e) => e.id === 't1').stare = 'de_facut';
  const A = await pornita(inst, {
    'task.incheie': (c) => { inst.elemente.find((e) => e.id === c.id).stare = 'incheiata'; return { element: { id: c.id, cheie: `task:${c.id}` }, ultimulTask: true, caz: 'caz:brutaria' }; },
    'task.creeaza': () => ({ element: { id: 'nou', cheie: 'task:nou' } }),
  });
  let app = await A.mergi('#/caz/brutaria');
  await clic(toate(app).find((x) => x.tag === 'button' && x.getAttribute('aria-label') === 'Gata: Confirmă termenul cu Brutăria Sud'));
  app = A.app();
  assert.match(app.textContent, /Închizi și cazul\?/);
  A.operatii.length = 0;
  await clic(cuText(app, 'button', 'Mai are de lucru'));
  app = A.app();
  const form = toate(app).find((x) => x.tag === 'form' && x.className === 'un-rand');
  assert.match(form.textContent, /Ce e de făcut\?/);
  toate(form).find((x) => x.tag === 'input' && x.atribute.type === 'text').value = 'Sună clientul pentru adresă';
  toate(form).find((x) => x.tag === 'select').value = 'om:ilinca';
  await trimite(form);
  assert.deepStrictEqual(A.operatii, [['task.creeaza', { titlu: 'Sună clientul pentru adresă', responsabil: 'om:ilinca', termen: zi(0), caz: 'brutaria', solicitant: 'om:maria' }]]);
});

test('pagina taskului: la închiderea ultimului task al cazului, aplicația merge la pagina cazului, care întreabă', async () => {
  const inst = instantaneu();
  inst.elemente.find((e) => e.id === 't2').stare = 'incheiata';
  const A = await pornita(inst, { 'task.incheie': (c) => { inst.elemente.find((e) => e.id === c.id).stare = 'incheiata'; return { element: { id: c.id, cheie: `task:${c.id}` }, ultimulTask: true, caz: { id: 'brutaria' } }; } });
  let app = await A.mergi('#/task/t1');
  assert.ok(toate(app).some((x) => x.tag === 'a' && x.getAttribute('href') === '#/caz/brutaria'), 'legătura spre caz');
  const form = toate(app).find((x) => x.tag === 'form' && /Închide taskul/.test(x.textContent));
  await trimite(form);
  assert.strictEqual(A.ctx.location.hash, '#/caz/brutaria');
  app = await A.mergi('#/caz/brutaria');
  assert.match(app.textContent, /A fost ultimul task\. Închizi și cazul\?/);
});

test('„Activitatea mea” a Mariei: grupa „Lucrate în afara MiniCRM” sus; „Rămâne aici” → „Notat · Anulează”, iar `caz.inAfara` pleacă abia după 6 secunde; „L-am trecut” cere adresa', async () => {
  const inst = instantaneu();
  const A = await pornita(inst, { 'caz.inAfara': (c) => { inst.vederi.inAfara = []; return { element: { id: c.id, cheie: `caz:${c.id}` } }; } });
  let app = await A.mergi('#/');
  let t = app.textContent;
  assert.match(t, /Ai 3 lucruri de conducere\./);
  assert.ok(t.indexOf('Lucrate în afara MiniCRM · 1') < t.indexOf('Confirmă termenul'), 'grupa e primul lucru');
  assert.match(t, /Comanda Cofetăria Estdeschis de Ilinca, .* · Încasări/);
  assert.ok(toate(app).some((x) => x.tag === 'a' && x.getAttribute('href') === '#/caz/brutaria' && x.textContent === '„Comanda Brutăria Sud”'), 'de unde vine taskul, cu legătura spre caz');
  // „Rămâne aici”, apoi „Anulează”: nimic nu pleacă
  await clic(cuText(app, 'button', 'Rămâne aici'));
  app = A.app();
  assert.match(app.textContent, /Notat: „Comanda Cofetăria Est” rămâne aici\./);
  const timp = A.timpi.filter((x) => x.f && x.ms === 6000);
  assert.strictEqual(timp.length, 1);
  await clic(cuText(app, 'button', 'Anulează'));
  assert.strictEqual(timp[0].f, null, 'ceasul e oprit');
  assert.deepStrictEqual(A.operatii, []);
  // „L-am trecut în MiniCRM”: un rând pentru adresă; după „Gata”, 6 secunde, apoi operația
  app = A.app();
  await clic(cuText(app, 'button', 'L-am trecut în MiniCRM'));
  app = A.app();
  const form = toate(app).find((x) => x.tag === 'form' && x.className === 'un-rand');
  assert.match(form.textContent, /Adresa din MiniCRM, dacă vrei/);
  toate(form).find((x) => x.tag === 'input').value = 'https://minicrm.example/caz/77';
  await trimite(form);
  assert.match(A.app().textContent, /Notat: „Comanda Cofetăria Est” e și în MiniCRM\./);
  assert.deepStrictEqual(A.operatii, []);
  const t6 = A.timpi.filter((x) => x.f && x.ms === 6000).pop();
  await t6.f();
  await asteapta();
  assert.deepStrictEqual(A.operatii, [['caz.inAfara', { id: 'cofetaria', raspuns: 'trecut', adresa: 'https://minicrm.example/caz/77' }]]);
  t = A.app().textContent;
  assert.doesNotMatch(t, /Lucrate în afara MiniCRM/);
  assert.match(t, /Ai 2 lucruri de conducere\./);
});

// 2.48.0 (contractul 1.29, §19, 163): granița cu cei din afară, în cuvintele aplicațiilor
test('S285–S287: prin ce pornește procesul și cazul; ce ai de trimis pe un răspuns; unde se închide cazul după un subproces care se încheie singur', () => {
  const el = (tip, id, titlu, parinte, campuri, stare = null) => ({ tip, id, cheie: `${tip}:${id}`, titlu, parinte, stare, responsabil: null, divizie: null, versiune: null, cale: '', campuri });
  const trimite = (ce) => ({ cui: 'client', ce, obiect: null });
  const decizie = { intrebare: 'Bun?', ia: null, iaDinAfara: false, criteriu: null, iesiri: [
    { eticheta: 'da', duce: 'decizie', trimite: trimite('Confirmarea'), decizie: { intrebare: 'Special?', ia: null, iaDinAfara: false, criteriu: null, iesiri: [{ eticheta: 'nu', duce: 'mai-departe', decizie: null, trimite: null }, { eticheta: 'da', duce: 'subproces', subproces: 'subproces:p/s', decizie: null, trimite: trimite('Mostre') }] } },
    { eticheta: 'nu', duce: 'sfarsit', sfarsit: 'pierdut', decizie: null, trimite: trimite('Mesaj de refuz') }] };
  const act = (id, titlu, parinte, d = null) => el('activitate', `p/${id}`, titlu, parinte, { rol: 'vanzari', felDeLucru: 'manual', pasi: [], decizie: d, trimite: null });
  const idx = L.indexeaza({
    contract: '1.30', la: 'acum', erori: [], schimbari: [], loc: { fel: 'organizatie' }, om: { id: 'ana', nume: 'Ana' }, actori: [], rulari: [], vederi: {},
    elemente: [
      el('proces', 'p', 'Calificare', null, { declansator: { fel: 'om', text: 'pornit de om' }, declansatoare: [{ id: 'quiz', titlu: 'Quiz completat', cine: 'client', dinAfara: true }, { id: 'noi', titlu: 'Sunat de noi', cine: null, dinAfara: false }], dinAfara: [{ id: 'client', titlu: 'Clientul' }], sfarsituri: [{ id: 'pierdut', titlu: 'Lead pierdut', fel: 'fara-rezultat', proces: null }], faze: [], goluri: [] }),
      el('proces', 'vechi', 'Vechi', null, { declansator: { fel: 'om', text: 'pornit de om' } }),
      act('a', 'Discuția', 'proces:p', decizie), act('b', 'Predarea', 'proces:p'), el('subproces', 'p/s', 'Recomandare', 'proces:p', { cand: 'x', dupa: null, apoi: null, sfarsit: 'pierdut' }), act('c', 'Alegerea', 'subproces:p/s'), act('d', 'Mesajul', 'subproces:p/s'),
      el('caz', 'k', 'Hotel Lac', 'proces:p', { proces: 'p', subprocese: ['s@a'], pornitPrin: 'quiz' }, 'deschis'),
      ...['c', 'd'].map((x) => el('task', `t${x}`, x, 'caz:k', { caz: 'k', activitate: x }, 'de_facut')),
    ],
  });
  assert.strictEqual(L.pornesteText(idx, idx.element('proces:p')), 'Pornește prin „Quiz completat” (client) sau „Sunat de noi”');
  assert.strictEqual(L.pornesteText(idx, idx.element('proces:vechi')), 'Pornește când îl deschide un om');
  assert.strictEqual(L.pornitPrin(idx, idx.element('caz:k')), 'Quiz completat');
  // gesturile de pe tot drumul, ca în `deTrimis` al programului
  const afara = [{ id: 'client', titlu: 'Clientul' }];
  assert.deepStrictEqual(L.iesiriFinale(decizie).map((e) => [e.eticheta, L.gesturile(e, afara)]), [['da › nu', ['Confirmarea, către client']], ['da › da', ['Confirmarea, către client', 'Mostre, către client']], ['nu', ['Mesaj de refuz, către client']]]);
  assert.deepStrictEqual([L.catre('Client'), L.catre('ANAF'), L.catre('Banca Est')], ['client', 'ANAF', 'banca Est']);
  const [tc, td] = [idx.element('task:tc'), idx.element('task:td')];
  assert.strictEqual(L.activitateaUrmatoare(idx, tc).titlu, 'Mesajul');
  assert.strictEqual(L.sfarsitulDupa(idx, tc), null);
  assert.strictEqual(L.activitateaUrmatoare(idx, td), null, 'cazul nu se întoarce în flux');
  assert.strictEqual(L.sfarsitulDupa(idx, td).titlu, 'Lead pierdut');
  assert.strictEqual(L.undeDuce(idx, idx.element('activitate:p/d'), { duce: 'mai-departe' }), 'cazul se închide: Lead pierdut');
  assert.strictEqual(L.undeDuce(idx, idx.element('activitate:p/c'), { duce: 'mai-departe' }), 'mai departe, la „Mesajul”');
});

// 2.49.0 (contractul 1.30, §19, 164): procesul chemat, în cuvintele aplicațiilor
test('S289–S292: procesul chemat: ce urmează la „Gata”, ce așteaptă cazul, hotărârea și urmărirea din alt sistem', () => {
  const el = (tip, id, titlu, parinte, campuri = {}, plus = {}) => ({ cheie: `${tip}:${id}`, tip, id, titlu, parinte, stare: null, responsabil: null, campuri, ...plus });
  const chemat = (id, plus = {}) => ({ id, proces: 'proces:livrare', titlu: 'Livrarea mostrelor', responsabil: 'om:ana', sistem: null, dupa: 'activitate:p/a', cand: null, eticheta: null, apoi: null, sfarsit: null, trimite: null, ...plus });
  const ies = (eticheta, duce, cheama = null) => ({ eticheta, duce, cheama, subproces: null, sfarsit: null, proces: null, decizie: null, trimite: null });
  const task = (id, caz, activitate) => el('task', id, id, `caz:${caz}`, { caz, activitate, cos: null }, { stare: 'de_facut', responsabil: 'om:ana' });
  const chemare = (plus) => ({ id: 'mostre', proces: 'livrare', titlu: 'Livrarea mostrelor', caz: null, stare: 'asteapta', task: null, continua: null, hotarare: null, ...plus });
  const inst = {
    contract: '1.30', la: 'acum', erori: [], schimbari: [], loc: { fel: 'organizatie' }, om: { id: 'ana', nume: 'Ana' }, actori: [{ ref: 'om:ana', fel: 'om', nume: 'Ana' }], rulari: [], vederi: {},
    elemente: [
      el('proces', 'p', 'Contractare', null, { dinAfara: [], sfarsituri: [{ id: 'semnat', titlu: 'Contract semnat', fel: 'rezultat' }], proceseChemate: [chemat('mostre'), chemat('vizita', { titlu: 'Vizita', dupa: 'activitate:p/b', cand: 'clientul vrea să vadă', sfarsit: 'semnat', sistem: { id: 'x', nume: 'Agenda', adresa: null } }), chemat('masuratori', { titlu: 'Măsurătorile', dupa: null, apoi: 'activitate:p/a' })] }),
      el('proces', 'livrare', 'Livrarea mostrelor', null, {}),
      el('activitate', 'p/a', 'Oferta', 'proces:p', { rol: null, decizie: null }),
      el('activitate', 'p/b', 'Urmărirea', 'proces:p', { rol: null, decizie: null }),
      el('activitate', 'p/c', 'Discuția', 'proces:p', { rol: null, decizie: { intrebare: 'Știm mărimea?', ia: null, iesiri: [ies('nu', 'cheama', 'masuratori'), ies('da', 'mai-departe')] } }),
      el('caz', 'k', 'Hotel Lac', 'proces:p', { proces: 'p', subprocese: [], chemate: [chemare({ caz: 'l' })], chematDin: null }, { stare: 'deschis' }),
      el('caz', 'l', 'Hotel Lac', 'proces:livrare', { proces: 'livrare', subprocese: [], chemate: [], chematDin: 'k', rezultat: null }, { stare: 'deschis' }),
      el('caz', 'h', 'Hotel Munte', 'proces:p', { proces: 'p', subprocese: [], chemate: [chemare({ stare: 'fara-rezultat', caz: 'dus', task: 'task:th', hotarare: { intrebare: 'Ce urmează?', iesiri: ['Mergem mai departe', 'Îl cerem din nou', 'Închidem cazul'] } })] }, { stare: 'deschis' }),
      el('caz', 's', 'Pensiunea', 'proces:p', { proces: 'p', subprocese: [], chemate: [chemare({ task: 'task:ts', continua: { proces: 'proces:livrare', titlu: 'Livrarea mostrelor', sistem: 'Curierat', adresa: 'https://c.example' } })] }, { stare: 'deschis' }),
      task('ta', 'k', 'a'), task('tb', 'k', 'b'), task('th', 'h', null), task('ts', 's', null),
    ],
  };
  const idx = L.indexeaza(inst);
  const E = (k) => idx.element(k);
  assert.strictEqual(L.chematulDupa(idx, E('activitate:p/a')).id, 'mostre');
  assert.strictEqual(L.chematText(idx, L.chematulDupa(idx, E('activitate:p/a'))), 'procesul „Livrarea mostrelor” (răspunde Ana); îi așteptăm rezultatul, apoi mergem mai departe');
  assert.deepStrictEqual(L.chemateLaInchidere(idx, E('task:tb')).map((x) => L.chematText(idx, x)), ['procesul „Vizita” (răspunde Ana), care se lucrează în Agenda; îi așteptăm rezultatul, apoi cazul se închide: Contract semnat']);
  assert.deepStrictEqual(L.chemateLaInchidere(idx, E('task:ta')), [], 'cel chemat de fiecare dată nu se bifează, iar cel de pe o ieșire se alege');
  assert.strictEqual(L.undeDuce(idx, E('activitate:p/c'), E('activitate:p/c').campuri.decizie.iesiri[0]), 'procesul „Măsurătorile” (răspunde Ana); îi așteptăm rezultatul, apoi ne întoarcem la „Oferta”');
  // cazul care așteaptă
  assert.strictEqual(L.asteaptaProcesul(E('caz:k')), 'Livrarea mostrelor');
  const [n] = L.chemarileCazului(idx, E('caz:k'));
  assert.deepStrictEqual([n.inainte, n.titlu, n.caz.id, n.asteapta], ['Așteaptă rezultatul procesului ', 'Livrarea mostrelor', 'l', true]);
  assert.deepStrictEqual([L.stariChemate(E('caz:k')), L.stariChemate(E('caz:h'))], [{ mostre: 'asteapta' }, { mostre: 'hotarare' }]);
  assert.deepStrictEqual([L.deHotarat(E('caz:h')), L.deHotarat(E('caz:k'))], ['Livrarea mostrelor', null]);
  // hotărârea: întrebarea și ieșirile vin din program
  const d = L.deciziaTaskului(idx, E('task:th'));
  assert.deepStrictEqual([d.intrebare, L.iesiriFinale(d).map((e) => L.undeDuce(idx, null, e))], ['Ce urmează?', ['cazul merge mai departe de aici, fără rezultatul acela', 'se cheamă încă o dată „Livrarea mostrelor”', 'cazul se închide']]);
  // urmărirea din alt sistem: fără decizie, cu adresa
  assert.strictEqual(L.deciziaTaskului(idx, E('task:ts')), null);
  assert.strictEqual(L.chemareaTaskului(idx, E('task:ts')).stare, 'asteapta');
  assert.deepStrictEqual([L.chemarileCazului(idx, E('caz:s'))[0].dupa, L.chemarileCazului(idx, E('caz:s'))[0].adresa], [', care se lucrează în Curierat', 'https://c.example']);
  // un instantaneu de dinainte, fără câmpurile noi
  assert.deepStrictEqual([L.chemarileCazului(idx, { stare: 'deschis', campuri: {} }), L.asteaptaProcesul({ stare: 'deschis', campuri: {} })], [[], null]);
});
