'use strict';
// Afișarea (contractul 1.10; raportul 52a): tema, mărimea textului și rândurile, ale calculatorului, aceleași în toate
// interfețele. Funcțiile care transformă date (pornirea după ecran, starea pe calculator: citire, scriere, valori
// necunoscute, fișier stricat; foaia, scriptul și ce se pune în pagină), regula pentru autorii de interfețe și
// scenariul S71. Din v1 (`tests/punte-v4-stil.test.js`): testul care oprește valorile scrise direct, adaptat la regula
// de aici (pixeli în loc de culori), și cel care cere treptele densității.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'ilinca' });
process.env.FOUNDEROS_STARE = temp('fos-stare-afisare-');
const A = require('../nucleu/afisare');
const S = require('../nucleu/server-interfata');
const forma = require('../contract/verifica');

// ---------- valorile și pornirea ----------

test('valorile stau într-un singur loc: treptele, procentele, înmulțitorii, pragul ecranului, numele pentru om', () => {
  assert.deepStrictEqual(A.ALEGERI, { tema: ['aparat', 'zi', 'noapte'], marime: ['mica', 'normala', 'mare', 'foarte-mare'], randuri: ['dens', 'compact', 'aerisit'] });
  assert.deepStrictEqual(A.MARIMI, { mica: 0.88, normala: 1, mare: 1.125, 'foarte-mare': 1.25 });
  assert.deepStrictEqual(A.RANDURI, { dens: 0.5, compact: 0.75, aerisit: 1 });
  assert.strictEqual(A.PRAG_ECRAN, 1700);
  assert.deepStrictEqual([A.NUME.tema.aparat, A.NUME.marime['foarte-mare'], A.NUME.randuri.aerisit], ['Ca aparatul', 'Foarte mare', 'Aerisit']);
  for (const k of Object.keys(A.ALEGERI)) assert.deepStrictEqual(Object.keys(A.NUME[k]), A.ALEGERI[k], `fiecare treaptă are nume: ${k}`);
});

test('pornirea după ecran: sub 1700 de pixeli CSS, „mică” și „compact”; altfel „normală” și „aerisit”; tema, ca aparatul', () => {
  assert.deepStrictEqual(A.pornire(1536), { tema: 'aparat', marime: 'mica', randuri: 'compact' }, 'laptop 1920 la 125%');
  assert.deepStrictEqual(A.pornire(1280), { tema: 'aparat', marime: 'mica', randuri: 'compact' }, 'laptop 1920 la 150%');
  assert.deepStrictEqual(A.pornire(1699), { tema: 'aparat', marime: 'mica', randuri: 'compact' });
  assert.deepStrictEqual(A.pornire(1700), { tema: 'aparat', marime: 'normala', randuri: 'aerisit' });
  assert.deepStrictEqual(A.pornire(2560), { tema: 'aparat', marime: 'normala', randuri: 'aerisit' }, 'monitor');
  assert.deepStrictEqual(A.pornire(undefined), { tema: 'aparat', marime: 'normala', randuri: 'aerisit' }, 'ecran necunoscut: ca la un ecran mare');
});

// ---------- starea pe calculator ----------

test('citirea e îngăduitoare: fișier lipsă sau stricat înseamnă nimic ales; o cheie sau o valoare necunoscută nu există', () => {
  const dir = temp('fos-afisare-citire-');
  assert.deepStrictEqual(A.citeste(dir), {}, 'lipsă');
  fs.writeFileSync(path.join(dir, A.FISIER), '{ stricat');
  assert.deepStrictEqual(A.citeste(dir), {}, 'stricat');
  fs.writeFileSync(path.join(dir, A.FISIER), '[1, 2]');
  assert.deepStrictEqual(A.citeste(dir), {}, 'nu e obiect');
  fs.writeFileSync(path.join(dir, A.FISIER), JSON.stringify({ tema: 'noapte', marime: 'uriasa', randuri: 3, culoare: 'roz' }));
  assert.deepStrictEqual(A.citeste(dir), { tema: 'noapte' });
  assert.deepStrictEqual(A.curata({ marime: 'mare', randuri: 'dens', alta: 'x' }), { marime: 'mare', randuri: 'dens' });
});

test('scrierea: doar valorile cunoscute; fiecare alegere separat; null o întoarce la program; atomică, fără resturi', () => {
  const dir = temp('fos-afisare-scriere-');
  assert.deepStrictEqual(A.scrie({ tema: 'noapte' }, dir), { tema: 'noapte' });
  assert.deepStrictEqual(A.scrie({ marime: 'mare' }, dir), { tema: 'noapte', marime: 'mare' }, 'tema rămâne');
  assert.deepStrictEqual(A.citeste(dir), { tema: 'noapte', marime: 'mare' });
  assert.deepStrictEqual(A.scrie({ tema: null }, dir), { marime: 'mare' }, 'tema, la program');
  assert.deepStrictEqual(A.scrie({}, dir), { marime: 'mare' }, 'nimic de schimbat');
  for (const [rau, camp] of [[{ culoare: 'roz' }, 'culoare'], [{ marime: 'uriasa' }, 'marime'], [{ randuri: 0.5 }, 'randuri']]) {
    assert.throws(() => A.scrie(rau, dir), (e) => e.cod === 'validare' && e.camp === camp, JSON.stringify(rau));
  }
  assert.throws(() => A.scrie([1], dir), (e) => e.cod === 'validare');
  assert.deepStrictEqual(A.citeste(dir), { marime: 'mare' }, 'o scriere refuzată nu schimbă nimic');
  assert.deepStrictEqual(A.scrie({ tema: null, marime: null, randuri: null }, dir), {}, 'ca la început');
  assert.deepStrictEqual(fs.readdirSync(dir), [A.FISIER], 'nici un fișier temporar rămas');
  // un fișier stricat se înlocuiește la prima scriere
  fs.writeFileSync(path.join(dir, A.FISIER), 'stricat');
  assert.deepStrictEqual(A.scrie({ randuri: 'dens' }, dir), { randuri: 'dens' });
});

test('citirea din contract: forma Afisare, cu alegerile (null = programul), treptele cu numele lor și regula pornirii', () => {
  const dir = temp('fos-afisare-stare-');
  const gol = A.stare(dir);
  assert.deepStrictEqual(forma.verificaAfisare(gol), []);
  assert.deepStrictEqual(gol.alese, { tema: null, marime: null, randuri: null });
  assert.deepStrictEqual(gol.trepte.marime.map((t) => t.nume), ['Mică', 'Normală', 'Mare', 'Foarte mare']);
  assert.deepStrictEqual(gol.pornire, { prag: 1700, sub: { marime: 'mica', randuri: 'compact' }, peste: { marime: 'normala', randuri: 'aerisit' }, tema: 'aparat' });
  A.scrie({ tema: 'zi', randuri: 'dens' }, dir);
  assert.deepStrictEqual(A.stare(dir).alese, { tema: 'zi', marime: null, randuri: 'dens' });
  assert.ok(forma.verificaAfisare({ ...gol, alese: { tema: 'roz', marime: null, randuri: null } }).length, 'o treaptă necunoscută nu trece');
});

// ---------- ce se servește ----------

test('foaia servită: litera rădăcinii pe fiecare mărime, --k-rand pe fiecare treaptă a rândurilor, color-scheme pe temă', () => {
  const css = A.css();
  assert.match(css, /:root \{ --k-rand: 1; \}/);
  assert.match(css, /:root\[data-marime="mica"\] \{ font-size: 88%; \}/);
  assert.match(css, /:root\[data-marime="normala"\] \{ font-size: 100%; \}/);
  assert.match(css, /:root\[data-marime="mare"\] \{ font-size: 112\.5%; \}/);
  assert.match(css, /:root\[data-marime="foarte-mare"\] \{ font-size: 125%; \}/);
  // din v1: densitatea are trei trepte și înmulțește doar spațiile
  assert.match(css, /:root\[data-randuri="dens"\] \{ --k-rand: \.5; \}/);
  assert.match(css, /:root\[data-randuri="compact"\] \{ --k-rand: \.75; \}/);
  assert.match(css, /:root\[data-randuri="aerisit"\] \{ --k-rand: 1; \}/);
  assert.match(css, /:root\[data-tema="noapte"\] \{ color-scheme: dark; \}/);
  assert.doesNotMatch(css, /prefers-color-scheme/);
});

// Scriptul servit, rulat ca în browser: un <html> cu atribute, ecranul, tema aparatului, fetch.
function ruleaza(cod, { ecran = 1536, latime = 1536, inaltime = 1304, intunecat = false, litera = 16 } = {}) {
  const atr = {};
  const cereri = [];
  const asc = [];
  const html = { setAttribute: (k, v) => { atr[k] = String(v); }, getAttribute: (k) => (k in atr ? atr[k] : null) };
  const mq = { matches: intunecat, addEventListener: (e, f) => asc.push(f) };
  const fereastra = {
    screen: { width: ecran }, innerWidth: latime, innerHeight: inaltime, matchMedia: () => mq, addEventListener: () => {},
    getComputedStyle: () => ({ fontSize: `${(A.MARIMI[atr['data-marime']] || 1) * litera}px` }),
    fetch: (url, o) => { cereri.push({ url, ...o, corp: JSON.parse(o.body) }); return Promise.resolve({ json: () => Promise.resolve({}) }); },
  };
  fereastra.window = fereastra;
  fereastra.document = { documentElement: html, querySelector: () => ({ content: 'c'.repeat(64) }) };
  vm.runInNewContext(cod, fereastra);
  return { atr, cereri, Afisare: fereastra.Afisare, schimbaTema: (v) => { mq.matches = v; asc.forEach((f) => f()); } };
}

test('scriptul servit: pune pe <html>, înainte de primul desen, tema rezolvată, mărimea, rândurile și pragurile; dă unealta', async () => {
  // laptop, nimic ales: programul alege după ecran; tema, după aparat
  let p = ruleaza(A.script({}), { ecran: 1536, latime: 1536 });
  assert.deepStrictEqual([p.atr['data-tema'], p.atr['data-marime'], p.atr['data-randuri']], ['zi', 'mica', 'compact']);
  p.schimbaTema(true);
  assert.strictEqual(p.atr['data-tema'], 'noapte', 'urmărește tema aparatului');
  const s = p.Afisare.stare();
  assert.deepStrictEqual([s.marime.valoare, s.marime.deOm, s.marime.program, s.tema.valoare, s.tema.acum], ['mica', false, 'mica', 'aparat', 'noapte']);
  // monitor, cu alegerile omului: ale lui câștigă; „ca aparatul” se rezolvă, „noapte” nu se schimbă cu aparatul
  p = ruleaza(A.script({ tema: 'noapte', marime: 'foarte-mare', alta: 'x' }), { ecran: 2560, latime: 1000 });
  assert.deepStrictEqual([p.atr['data-tema'], p.atr['data-marime'], p.atr['data-randuri']], ['noapte', 'foarte-mare', 'aerisit']);
  p.schimbaTema(false);
  assert.strictEqual(p.atr['data-tema'], 'noapte');
  // pragurile de lățime urmează litera: 1000 de pixeli la „foarte mare” sunt 800 la litera normală
  assert.deepStrictEqual(p.atr['data-ingust'].split(' '), ['900', '1024', '1280']);
  assert.strictEqual(ruleaza(A.script({}), { ecran: 2560, latime: 1000 }).atr['data-ingust'], '1024 1280', 'la „normală”, 1000 e sub 1024');
  // o alegere se vede pe loc și pleacă la server, cu cheia paginii; „ca la început” le șterge pe toate
  p = ruleaza(A.script({}), { ecran: 1536 });
  await p.Afisare.alege('marime', 'mare');
  assert.strictEqual(p.atr['data-marime'], 'mare');
  assert.deepStrictEqual([p.cereri[0].url, p.cereri[0].method, p.cereri[0].headers['x-cheie'].length, p.cereri[0].corp], ['/server/afisare', 'POST', 64, { marime: 'mare' }]);
  assert.strictEqual(p.Afisare.stare().marime.deOm, true);
  await p.Afisare.inapoi();
  assert.deepStrictEqual([p.atr['data-marime'], p.cereri[1].corp], ['mica', { tema: null, marime: null, randuri: null }]);
  await assert.rejects(p.Afisare.alege('marime', 'uriasa'));
  // fără script în linie: tot ce pune serverul în pagină se încarcă din fișiere
  assert.strictEqual(A.IN_PAGINA('a'.repeat(64)), `<meta name="founderos-cheie" content="${'a'.repeat(64)}"><link rel="stylesheet" href="/server/afisare.css"><script src="/server/afisare.js"></script>`);
});

// ---------- ecranul scund (raportul 53a) ----------

test('pragurile ferestrei, socotite la litera normală: data-ingust pe lățime, data-scund pe înălțime (sub 860, plăcile joase)', () => {
  assert.deepStrictEqual(A.PRAGURI_INALTIME, [860]);
  // funcția însăși: măsura împărțită la literă, înmulțită cu 16; pragul se atinge și la egalitate
  assert.strictEqual(A.sub(728, 16, [860]), '860', 'laptop 1920×1080 la 125%, la „normală”');
  assert.strictEqual(A.sub(728, 16 * 0.88, [860]), '860', 'același, la „mică”: 827');
  assert.strictEqual(A.sub(584, 16 * 0.88, [860]), '860', 'laptop la 150%, la „mică”: 664');
  assert.strictEqual(A.sub(944, 16, [860]), '', 'monitor 1920×1080 la 100%, la „normală”: înalt');
  assert.strictEqual(A.sub(944, 16 * 1.25, [860]), '860', 'același, la „foarte mare”: 755, scund');
  assert.strictEqual(A.sub(1304, 16 * 1.25, [860]), '', 'monitor 2560×1440, la „foarte mare”: 1043, înalt');
  assert.strictEqual(A.sub(860, 16, [860]), '860', 'la egalitate, sub prag');
  assert.strictEqual(A.sub(861, 16, [860]), '');
  assert.strictEqual(A.sub(1000, 20, A.PRAGURI_LATIME), '900 1024 1280', 'lățimea, cu aceeași funcție');
  assert.strictEqual(A.sub(500, 0, [480, 640]), '640', 'o literă necunoscută: cea normală');
  assert.strictEqual(A.sub(500, undefined, [480, 640]), '640');
  // scriptul servit are întocmai funcția și pune data-scund pe <html>, după litera aleasă
  assert.ok(A.script({}).includes(A.sub.toString()), 'funcția testată e cea din pagină');
  assert.strictEqual(ruleaza(A.script({}), { ecran: 1536, latime: 1536, inaltime: 728 }).atr['data-scund'], '860', 'laptop, la pornire');
  assert.strictEqual(ruleaza(A.script({}), { ecran: 1920, latime: 1920, inaltime: 944 }).atr['data-scund'], '', 'monitor, la „normală”');
  assert.strictEqual(ruleaza(A.script({ marime: 'foarte-mare' }), { ecran: 1920, latime: 1920, inaltime: 944 }).atr['data-scund'], '860', 'monitor, la „foarte mare”');
  assert.strictEqual(ruleaza(A.script({}), { ecran: 2560, latime: 2560, inaltime: 1304 }).atr['data-scund'], '');
});

// Selectorii regulilor dintr-o foaie (fără comentarii), cu blocurile @media/@container ale lor.
function selectori(text) {
  const s = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const r = [];
  let inceput = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '{') { r.push(s.slice(inceput, i).trim()); inceput = i + 1; } else if (s[i] === '}' || s[i] === ';') inceput = i + 1;
  }
  return r.filter((x) => x && !x.startsWith('@'));
}
const imparte = (sel) => { const b = []; let n = 0; let st = 0; for (let j = 0; j < sel.length; j++) { const c = sel[j]; if (c === '(' || c === '[') n++; else if (c === ')' || c === ']') n--; else if (c === ',' && n === 0) { b.push(sel.slice(st, j)); st = j + 1; } } b.push(sel.slice(st)); return b.map((x) => x.trim()); };

test('pe un ecran înalt nu se schimbă nimic: regulile ecranului scund stau doar sub data-scund, cu pragurile din nucleu/afisare.js, fără @media pe înălțime', () => {
  const praguri = A.PRAGURI_INALTIME.map(String);
  const abateri = [];
  let reguli = 0;
  for (const i of fs.readdirSync(path.join(PROGRAM, 'interfete'))) {
    const dir = path.join(PROGRAM, 'interfete', i, 'pagina');
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.css'))) {
      const text = fs.readFileSync(path.join(dir, f), 'utf8');
      if (/@media[^{]*(min|max)-height|@media[^{]*orientation/.test(text)) abateri.push(`${i}/${f}: @media pe înălțime (se scrie cu data-scund)`);
      for (const sel of selectori(text).filter((x) => /data-scund/.test(x))) {
        reguli++;
        for (const p of imparte(sel)) {
          const m = /^:where\(:root\[data-scund~="(\d+)"\]/.exec(p);
          if (!m) abateri.push(`${i}/${f}: „${p}” nu începe cu :where(:root[data-scund~="…"])`);
          else if (!praguri.includes(m[1])) abateri.push(`${i}/${f}: pragul ${m[1]} nu e în PRAGURI_INALTIME`);
        }
      }
    }
  }
  assert.deepStrictEqual(abateri, []);
  assert.ok(reguli > 20, `regulile ecranului scund există (${reguli})`);
  // un ecran înalt nu primește atributul (vezi testul de mai sus), deci niciuna dintre reguli nu i se aplică
  assert.strictEqual(A.sub(944, 16, A.PRAGURI_INALTIME), '');
});

// ---------- serverul ----------

const locNou = (cale, nume, fel) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'ilinca', '--nume-om', 'Ilinca Marin'], { stdio: 'pipe' });
async function pornit(t, loc) {
  const s = S.creeazaServer({ loc, port: 0 });
  const url = (await s.porneste()).replace(/\/$/, '');
  t.after(() => s.opreste());
  const html = await (await fetch(`${url}/`)).text();
  const cheie = /<meta name="founderos-cheie" content="([a-f0-9]{64})">/.exec(html)[1];
  const cere = async (cale, metoda = 'GET', corp, antete = {}) => {
    const r = await fetch(url + cale, { method: metoda, headers: { 'x-cheie': cheie, 'Content-Type': 'application/json', ...antete }, body: corp === undefined ? undefined : JSON.stringify(corp) });
    const text = await r.text();
    return { cod: r.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), tip: r.headers.get('content-type') };
  };
  return { url, html, cere };
}
const git = (loc) => execFileSync('git', ['status', '--porcelain'], { cwd: loc }).toString();

test('serverul pune afișarea în orice index.html, înaintea foilor interfeței; foaia și scriptul se încarcă fără cheie; citirea și scrierea, cu apărările operațiilor', async (t) => {
  const r = temp('fos-afisare-server-');
  const loc = path.join(r, 'organizatii', 'nord');
  locNou(path.join(r, 'personal'), 'Ilinca Marin', 'personal');
  locNou(loc, 'Atelier Nord', 'organizatie');
  fs.appendFileSync(path.join(loc, 'loc.yaml'), 'zona_de_lucru: zona-de-lucru\n');
  const f = await pornit(t, loc);
  for (const [pagina, html] of [['/', f.html], ['/zona/', await (await fetch(`${f.url}/zona/`)).text()]]) {
    const i = html.indexOf('/server/afisare.css');
    assert.ok(i > 0 && html.indexOf('/server/afisare.js') > i, `${pagina}: foaia și scriptul`);
    assert.ok(i < html.indexOf('comun.css') && i < html.indexOf('stil.css'), `${pagina}: înaintea foilor interfeței`);
    assert.ok(html.indexOf('/server/afisare.js') < html.indexOf('<body'), `${pagina}: scriptul e în <head>, înainte de primul desen`);
    assert.doesNotMatch(html, /<script>/, `${pagina}: fără script în linie`);
  }
  const css = await fetch(`${f.url}/server/afisare.css`);
  assert.deepStrictEqual([css.status, css.headers.get('content-type'), await css.text()], [200, 'text/css; charset=utf-8', A.css()]);
  const js = await fetch(`${f.url}/server/afisare.js`);
  assert.deepStrictEqual([js.status, js.headers.get('content-type'), js.headers.get('cache-control')], [200, 'text/javascript; charset=utf-8', 'no-store']);
  // citirea și scrierea: cu cheia, din aceeași origine
  assert.strictEqual((await fetch(`${f.url}/server/afisare`)).status, 403, 'fără cheie');
  assert.strictEqual((await fetch(`${f.url}/server/afisare`, { method: 'POST', body: '{"tema":"zi"}' })).status, 403, 'scrierea fără cheie');
  assert.strictEqual((await f.cere('/server/afisare', 'POST', { tema: 'zi' }, { Origin: 'https://evil.example' })).cod, 403, 'altă origine');
  const g = await f.cere('/server/afisare');
  assert.deepStrictEqual([g.cod, forma.verificaAfisare(g.json)], [200, []]);
  const rau = await f.cere('/server/afisare', 'POST', { tema: 'roz' });
  assert.deepStrictEqual([rau.cod, rau.json.eroare.cod, rau.json.eroare.camp], [400, 'validare', 'tema']);
  assert.strictEqual((await f.cere('/server/afisare', 'POST', { culoare: 'roz' })).json.eroare.camp, 'culoare');
  const bun = await f.cere('/server/afisare', 'POST', { randuri: 'dens' });
  assert.deepStrictEqual([bun.cod, bun.json.alese.randuri, forma.verificaAfisare(bun.json)], [200, 'dens', []]);
  assert.match((await (await fetch(`${f.url}/server/afisare.js`)).text()), /var alese = \{"randuri":"dens"\};/, 'scriptul are alegerile salvate');
  await f.cere('/server/afisare', 'POST', { randuri: null });
});

test('S71: omul alege «mare» și «noapte» în interfața de bază a locului personal; Zona de lucru și interfața altui loc de pe același calculator le au la următoarea deschidere; nimic din alegere nu ajunge în Git; «ca la început» întoarce alegerea programului', async (t) => {
  const r = temp('fos-afisare-s71-');
  const personal = path.join(r, 'personal');
  const nord = path.join(r, 'organizatii', 'atelier-nord');
  const sud = path.join(r, 'organizatii', 'brutaria-sud');
  locNou(personal, 'Ilinca Marin', 'personal');
  locNou(nord, 'Atelier Nord', 'organizatie');
  locNou(sud, 'Brutăria Sud', 'organizatie');
  fs.appendFileSync(path.join(sud, 'loc.yaml'), 'zona_de_lucru: zona-de-lucru\n');
  execFileSync('git', ['commit', '-qam', 'Zona de lucru'], { cwd: sud });
  const inainte = [personal, nord, sud].map(git);
  // în interfața de bază a locului personal, Ilinca alege din „Setările tale” (unealta scrie prin /server/afisare)
  const p = await pornit(t, personal);
  await p.cere('/server/afisare', 'POST', { marime: 'mare' });
  await p.cere('/server/afisare', 'POST', { tema: 'noapte' });
  // la următoarea deschidere, altă interfață, pe alt server (alt port, altă origine): Atelier Nord și Zona Brutăriei
  const n = await pornit(t, nord);
  const z = await pornit(t, sud);
  for (const [unde, f, pagina] of [['Atelier Nord', n, '/'], ['Zona de lucru a Brutăriei', z, '/zona/']]) {
    const html = await (await fetch(`${f.url}${pagina}`)).text();
    assert.match(html, /<script src="\/server\/afisare\.js"><\/script>/, unde);
    const cod = await (await fetch(`${f.url}/server/afisare.js`)).text();
    const b = ruleaza(cod, { ecran: 1536 });
    assert.deepStrictEqual([b.atr['data-marime'], b.atr['data-tema'], b.atr['data-randuri']], ['mare', 'noapte', 'compact'], `${unde}: alegerile omului; rândurile, ale programului`);
    assert.deepStrictEqual((await f.cere('/server/afisare')).json.alese, { tema: 'noapte', marime: 'mare', randuri: null }, unde);
  }
  // pe calculator, nu în locuri: niciun fișier nou sau schimbat în Git
  assert.deepStrictEqual([personal, nord, sud].map(git), inainte, 'nimic din alegere în Git');
  for (const loc of [personal, nord, sud]) assert.doesNotMatch(JSON.stringify(fs.readdirSync(loc, { recursive: true })), /afisare/, loc);
  assert.ok(fs.existsSync(path.join(process.env.FOUNDEROS_STARE, A.FISIER)), 'fișierul e în folderul de stare al programului');
  // „ca la început”, din Zona de lucru: peste tot, iar alegerea programului
  await z.cere('/server/afisare', 'POST', { tema: null, marime: null, randuri: null });
  const b = ruleaza(await (await fetch(`${p.url}/server/afisare.js`)).text(), { ecran: 1536 });
  assert.deepStrictEqual([b.atr['data-marime'], b.atr['data-randuri'], b.atr['data-tema']], ['mica', 'compact', 'zi'], 'laptop: mică, compact, ca aparatul (zi)');
  assert.deepStrictEqual(ruleaza(await (await fetch(`${n.url}/server/afisare.js`)).text(), { ecran: 2560 }).atr['data-marime'], 'normala', 'monitor: normală');
});

// ---------- regula pentru autorii de interfețe (din v1, adaptat) ----------

test('regula afișării: în foile și în codul oricărei interfețe din interfete/ nu rămâne nicio măsură în pixeli în afara celor îngăduite și niciun prefers-color-scheme', () => {
  const abateri = [];
  for (const i of fs.readdirSync(path.join(PROGRAM, 'interfete'))) {
    const dir = path.join(PROGRAM, 'interfete', i, 'pagina');
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => /\.(css|js|html)$/.test(x))) {
      const ext = path.extname(f);
      for (const a of A.abateri(fs.readFileSync(path.join(dir, f), 'utf8'), ext === '.css' ? '.css' : '.js')) abateri.push(`${i}/${f} ${a}`);
    }
  }
  assert.deepStrictEqual(abateri, []);
});

test('regula afișării, verificarea însăși: ce oprește și ce îngăduie', () => {
  const css = (t) => A.abateri(t, '.css');
  assert.strictEqual(css('.a { padding: 12px; }').length, 1, 'un spațiu în pixeli');
  assert.strictEqual(css('.a { font-size: 15px; }').length, 1, 'o literă în pixeli');
  assert.strictEqual(css('.a { border-radius: 2px; }').length, 1, 'colțul nu e o linie');
  assert.strictEqual(css('.a { border-left: 4px solid red; }').length, 1, 'o linie de 4 px');
  assert.strictEqual(css('@media (prefers-color-scheme: dark) { .a { color: red; } }').length, 1, 'tema aparatului în foaie');
  assert.deepStrictEqual(css('.a { border: 1px solid var(--linie); outline: 2px solid; padding: calc(.75rem * var(--k-rand)); }'), []);
  assert.deepStrictEqual(css('.a { box-shadow: 0 1px 3px rgba(0,0,0,.1); --umbra: 0 12px 40px #000; --inel: 0 0 0 3px red; }'), []);
  assert.deepStrictEqual(css('@media (max-width: 900px) { .a { margin: 0; } }'), [], 'pragul de lățime');
  assert.deepStrictEqual(css('.n text { font-size: 15px; } /* px: în desen */'), [], 'geometria unui desen, cu semnul');
  const js = (t) => A.abateri(t, '.js');
  assert.strictEqual(js("h('p', { style: 'margin-top:20px' })").length, 1);
  assert.strictEqual(js('e.style.width = `${w}px`;').length, 1, 'pixelii lipiți de o valoare calculată');
  assert.deepStrictEqual(js('e.style.width = `${w}px`; // px: geometria schemei'), []);
  assert.deepStrictEqual(js("h('p', { style: 'margin:var(--s-2) 0' })"), []);
});

test('foile interfeței de bază: scara spațiilor o dată, cu --k-rand; noaptea sub :root[data-tema="noapte"]; Zona de lucru are copia întocmai', () => {
  const comun = fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', 'comun.css'), 'utf8');
  for (const [k, px] of Object.entries({ 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 32, 8: 40, 9: 56 })) {
    assert.match(comun, new RegExp(`--s-${k}: calc\\(${String(px / 16).replace(/^0/, '')}rem \\* var\\(--k-rand\\)\\);`), `--s-${k}`);
  }
  assert.strictEqual((comun.match(/--s-1:/g) || []).length, 1, 'scara, o singură dată');
  assert.match(comun, /:root\[data-tema="noapte"\] \{\s*color-scheme: dark;/);
  for (const v of ['--legatura-peste', '--text-buton-peste', '--tip-fond', '--tip-text']) assert.strictEqual((comun.match(new RegExp(`${v}:`, 'g')) || []).length, 2, `${v}: ziua și noaptea`);
  assert.match(fs.readFileSync(path.join(PROGRAM, 'interfete', 'zona-de-lucru', 'pagina', 'stil.css'), 'utf8'), /:root\[data-tema="noapte"\] \{/);
  assert.deepStrictEqual(require('../nucleu/interfete').comuneDepartate(), []);
});

test('o interfață venită dintr-un pachet: verificarea pachetului cere regula de la contractul 1.10; una mai veche se verifică ca până acum', () => {
  const I = require('../nucleu/interfete');
  assert.deepStrictEqual(I.verifica(I.DIR_BAZA, { instalare: false }).filter((x) => /afișarea/.test(x)), [], 'interfața de bază');
  assert.deepStrictEqual(I.verifica(I.DIR_ZONA, { instalare: false }).filter((x) => /afișarea/.test(x)), [], 'Zona de lucru');
  const dir = path.join(temp('fos-afisare-pachet-'), 'proba');
  fs.cpSync(I.DIR_BAZA, dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'pachet.yaml'), fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace('id: baza', 'id: proba'));
  fs.appendFileSync(path.join(dir, 'pagina', 'stil.css'), '\n.noua { padding: 12px; }\n@media (prefers-color-scheme: dark) { .noua { color: #fff; } }\n');
  const pb = I.verifica(dir, { instalare: false }).filter((x) => /afișarea/.test(x));
  assert.strictEqual(pb.length, 2, pb.join('\n'));
  assert.ok(pb.every((x) => x.startsWith('pagina/stil.css: afișarea (contractul 1.10)')));
  fs.writeFileSync(path.join(dir, 'pachet.yaml'), fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace(/contract: "[\d.]+"/, 'contract: "1.9"'));
  assert.deepStrictEqual(I.verifica(dir, { instalare: false }).filter((x) => /afișarea/.test(x)), [], 'cere 1.9: regula nu i se cere');
});
