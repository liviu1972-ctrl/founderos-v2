// Preluat din v1 (tests/quiz-voce.test.js), adaptat la căile v2: eșantionul în calupuri (benzi, categorii, filtre, cost) și quiz-ul vocii cu fire reale
// (asistentul vede doar mesajul primit, normalizare uniformă, note, scor, titlu, scrierea în vocea detaliată).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { planifica, motivRezerva, semnaleazaParole, TOKENI_PE_EMAIL } = require('../nucleu/esantion');
const q = require('../nucleu/quiz-voce');

const temporare = [];
test.after(() => { for (const d of temporare) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-quiz-'));
  temporare.push(d);
  return d;
};
const zi = (s) => new Date(`${s}T00:00:00Z`);
const baza = { deLa: zi('2004-12-06'), panaLa: zi('2026-10-01'), samanta: 's1' };

test('eșantionul de bază: benzile noi, între 200 și 400, cost măsurat, categorii egale', () => {
  const p = planifica({ ...baza, categorii: ['clienti', 'furnizori', 'echipa', 'institutii'] });
  assert.equal(p.total, 50 + 55 + 45 + 30 + 20 + 60 + 59);
  assert.ok(p.total >= 200 && p.total <= 400);
  assert.equal(p.cost_estimat_tokeni, p.total * TOKENI_PE_EMAIL);
  assert.equal(TOKENI_PE_EMAIL, 8000);
  const numar = {};
  for (const b of p.benzi) for (const x of b.puncte.filter((y) => !y.rezerva)) numar[x.categorie] = (numar[x.categorie] || 0) + 1;
  const valori = Object.values(numar);
  assert.equal(valori.length, 4);
  assert.ok(Math.max(...valori) - Math.min(...valori) <= 1, `categoriile nu sunt egale: ${JSON.stringify(numar)}`);
  assert.match(p.benzi[0].puncte[0].interogare, /-subject:\(fwd OR fw/);
  const fara = planifica({ ...baza, filtru: false });
  assert.doesNotMatch(fara.benzi[0].puncte[0].interogare, /subject/);
});

test('calupurile de extindere: 50 în plus, aceleași proporții, ferestre noi, plafon de 400', () => {
  const b = planifica(baza);
  const c2 = planifica({ ...baza, calup: 2 });
  assert.equal(c2.total, 50);
  assert.equal(c2.cumulat, b.total + 50);
  // proporții apropiate de ale bazei
  for (const bnd of c2.benzi) {
    const ref = b.benzi.find((x) => x.id === bnd.id);
    assert.ok(Math.abs(bnd.cota / 50 - ref.cota / b.total) < 0.03, `${bnd.id}`);
  }
  // fără ferestre repetate față de bază, pe aceeași bandă
  for (const bnd of c2.benzi) {
    const dejaFolosite = new Set(b.benzi.find((x) => x.id === bnd.id).puncte.map((x) => x.dupa));
    const noi = bnd.puncte.filter((x) => !x.rezerva && !dejaFolosite.has(x.dupa));
    assert.ok(noi.length >= bnd.cota - 1, `${bnd.id}: ferestre repetate`);
  }
  assert.deepEqual(planifica({ ...baza, calup: 2 }), c2, 'reproductibil');
  assert.notDeepEqual(planifica({ ...baza, calup: 3 }).benzi[0].puncte, c2.benzi[0].puncte);
  // 319 + 50 = 369; al treilea calup se taie la plafon (31), al patrulea e refuzat
  const ultim = planifica({ ...baza, calup: 3 });
  assert.equal(ultim.cumulat, 400);
  assert.equal(ultim.total, 400 - b.total - 50);
  assert.throws(() => planifica({ ...baza, calup: 4 }), /plafonul de 400/);
  assert.throws(() => planifica({ ...baza, calup: 0 }), /calup/);
});

test('filtrarea textelor: redirecționări, linkuri, prea scurte, automate; parolele se semnalează fără valoare', () => {
  assert.equal(motivRezerva('Fwd: oferta\n\nvezi mai jos'), 'redirecționat');
  assert.equal(motivRezerva('Salut,\n---------- Forwarded message ---------\nDe la x'), 'redirecționat');
  assert.equal(motivRezerva('https://exemplu.ro/document/123'), 'doar link');
  assert.equal(motivRezerva('Ok, mersi'), 'sub 5 cuvinte');
  assert.equal(motivRezerva('Vă rugăm nu răspundeți la acest mesaj, este generat automat de sistem'), 'generat automat');
  assert.equal(motivRezerva('Bună, revin mâine cu oferta completă pentru voi.'), null);
  const hit = semnaleazaParole('Salut\nuser: ana\nparola: SuperSecret123\nmulțumesc');
  assert.deepEqual(hit, [{ linie: 3, tip: 'parolă în clar' }]);
  assert.doesNotMatch(JSON.stringify(hit), /SuperSecret/);
});

test('normalizarea: aceleași reguli pentru toate textele; nu schimbă nume, adrese, cifre', () => {
  const n = (t) => q.normalizeaza(t);
  assert.equal(n('buna ziua,  va rog sa  confirmati ,pana maine .'), 'Bună ziua, vă rog să confirmati, până mâine.');
  assert.equal(n('salut ..  multumesc'), 'Salut. Mulțumesc');
  const adresa = ['contact', 'exemplu.test'].join('@');
  assert.equal(n(`scrie la ${adresa} sau www.exemplu.ro/oferta, suma 1.500 lei`), `Scrie la ${adresa} sau www.exemplu.ro/oferta, suma 1.500 lei`);
  assert.equal(n('Ana si Mihai, in Brasov'), 'Ana și Mihai, în Brasov', 'numele nu se ating');
  assert.equal(n('ştiu şi ţara'), 'Știu și țara', 'cedilele devin virgule');
  assert.equal(n(n('buna,  sa  vedem')), n('buna,  sa  vedem'), 'idempotentă');
  const d = q.invata(['Mulțumesc pentru ofertă, ofertă bună', 'Ofertă nouă, mulțumesc'], {});
  assert.equal(d.oferta, 'ofertă');
  assert.equal(q.normalizeaza('oferta ta', { dictionar: d }), 'Ofertă ta');
});

test('amprenta de formă: măsurată pe categorii; imitată de 10× mai discret la greșeli și 5× la diacritice; zero în categoriile curate', () => {
  const murdare = ['buna ziua,  nu stiu sa  va spun .', 'ok ,revin maine pana atunci'];
  const am = q.amprenta(murdare);
  assert.ok(am.greseli_la_100 > 5);
  assert.ok(am.diacritice < 0.5);
  const r = q.rataImitata({ greseli_la_100: 5, diacritice: 0.5 });
  assert.equal(r.greseli_la_100, 0.5);
  assert.equal(r.diacritice_omise, 0.1);
  assert.equal(q.rataImitata({ greseli_la_100: 5, diacritice: 0.5 }, { factorGreseli: 5, factorDiacritice: 2 }).greseli_la_100, 1);
  assert.deepEqual(q.rataImitata({ greseli_la_100: 0.1, diacritice: 0.99 }), { greseli_la_100: 0, diacritice_omise: 0, curat: true });
  assert.equal(q.rataImitata({ greseli_la_100: 9, diacritice: 0.3 }, { confirmata: false }).curat, true, 'neconfirmată de om: zero');
  const curate = q.amprenta(['Bună ziua, vă rog să confirmați până mâine.']);
  assert.equal(curate.greseli_la_100, 0);
});

function fire(k) {
  const cat = ['clienti-noi', 'clienti-vechi', 'furnizori', 'echipa'];
  return Array.from({ length: k }, (_, i) => ({
    id: `f${i}`, categorie: cat[i % 4], data: '2026-05-01',
    primit: `Mesaj primit ${i} de la Ion Popescu despre comanda ${i}`,
    raspuns_om: `buna ziua,  va rog sa confirmati comanda ${i} pana maine ,multumesc`,
    in_esantion: i === 3,
  }));
}

test('quiz: OS-ul vede doar mesajul primit; calup de 10 cu fiecare fir o dată, echilibrat; dezvăluire, scor, titlu', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'fire.json'), JSON.stringify(fire(80)));
  const p = q.pregateste(dir, { samanta: 'x' });
  assert.equal(p.pentru_os, 5);
  const pentru = JSON.parse(fs.readFileSync(path.join(dir, 'pentru-os-1.json'), 'utf8'));
  assert.equal(pentru.length, 5);
  for (const f of pentru) {
    assert.deepEqual(Object.keys(f).sort(), ['categorie', 'id', 'primit']);
    assert.doesNotMatch(JSON.stringify(f), /confirmati|buna ziua/, 'răspunsul real nu ajunge la OS');
  }
  const stare = q.citesteStare(dir);
  const itemi = stare.calupuri[0].itemi;
  assert.equal(itemi.length, 10);
  assert.equal(new Set(itemi.map((i) => i.fir)).size, 10, 'fiecare fir o singură dată');
  assert.ok(!itemi.some((i) => i.fir === 'f3'), 'firele din eșantion nu intră');
  assert.equal(itemi.filter((i) => i.autor === 'om').length, 5);
  for (const j of [1, 2]) {
    const om = itemi.filter((i) => i.jumatate === j && i.autor === 'om').length;
    assert.ok(om === 2 || om === 3, `jumătatea ${j}: ${om} ai omului`);
  }
  const cats = new Set(itemi.map((i) => i.categorie));
  assert.ok(cats.size >= 3, 'echilibrat pe categorii');

  // fără răspunsurile OS-ului nu se construiește
  assert.throws(() => q.construieste(dir, 1), /raspunsuri-os-1/);
  const rasp = {};
  for (const f of pentru) rasp[f.id] = `Buna, Ion Popescu,  confirm comanda si revin ,pana maine ${f.id}.`;
  fs.writeFileSync(path.join(dir, 'raspunsuri-os-1.json'), JSON.stringify(rasp));
  const c = q.construieste(dir, 1);
  assert.equal(c.valid, true, c.avertismente.join('; '));
  const v = q.vedere(dir, 1);
  assert.equal(v.itemi.length, 10);
  assert.ok(v.itemi.every((i) => !('autor' in i)), 'autorii nu se văd înainte de dezvăluire');
  // aceeași normalizare: niciun text nu mai are spații duble sau spațiu înainte de virgulă
  assert.ok(v.itemi.every((i) => !/ {2}| ,/.test(i.text) && /^\p{Lu}/u.test(i.text)));
  assert.ok(v.itemi.some((i) => /ă/.test(i.text)), 'diacritice restaurate');
  // proba 49a: cât n-a primit note, calupul se poate reconstrui cu corecturi de mână, aplicate tuturor textelor
  q.construieste(dir, 1, { corectii: { confirm: 'adeveresc' } });
  const v2 = q.vedere(dir, 1);
  assert.deepStrictEqual(v2.itemi.map((i) => i.nr), v.itemi.map((i) => i.nr), 'aceeași ordine la reconstruire');
  assert.ok(v2.itemi.some((i) => /adeveresc comanda/.test(i.text)) && !v2.itemi.some((i) => /confirm comanda/.test(i.text)));
  q.construieste(dir, 1);
  assert.throws(() => q.dezvaluie(dir, 1), /mai lipsesc notele/);
  assert.throws(() => q.noteaza(dir, 1, 1, 6), /1 la 5/);
  for (const i of itemi) {
    const item = q.vedere(dir, 1).itemi.find((x) => x.nr === (stare.calupuri[0].itemi.indexOf(i) + 1));
    assert.ok(item);
  }
  const dupa = q.citesteStare(dir).calupuri[0].itemi;
  dupa.forEach((i) => q.noteaza(dir, 1, i.nr, i.autor === 'om' ? 4 : 3));
  assert.throws(() => q.tradare(dir, 1, 'x'), /după dezvăluire/);
  const r = q.dezvaluie(dir, 1);
  assert.equal(r.scor.media_om, 4);
  assert.equal(r.scor.media_os, 3);
  assert.equal(r.scor.pacalit_procent, 75);
  assert.equal(r.scor.verdict, 'inca-un-calup');
  assert.ok(r.itemi.every((i) => i.autor === 'om' || i.autor === 'os'));
  q.tradare(dir, 1, 'saluturile mai lungi');

  // calupul următor: alt set de fire, pe categoria aleasă
  const p2 = q.pregateste(dir, { categorie: 'furnizori' });
  assert.equal(p2.calup, 2);
  const s2 = q.citesteStare(dir);
  const noi = s2.calupuri[1].itemi.map((i) => i.fir);
  assert.equal(noi.filter((id) => s2.calupuri[0].itemi.some((i) => i.fir === id)).length, 0, 'fire noi');
  assert.ok(s2.calupuri[1].itemi.filter((i) => i.categorie === 'furnizori').length >= 8);
  assert.throws(() => q.pregateste(dir), /nedezvăluit/);

  // vocea detaliată
  const fisier = path.join(dir, 'voce-detaliat.md');
  fs.writeFileSync(fisier, '# Vocea\n\nText.\n');
  const rez = q.scrieVoce(dir, fisier);
  assert.equal(rez.calupuri, 1);
  assert.equal(rez.titlu, 'Ucenicul de condei');
  const continut = fs.readFileSync(fisier, 'utf8');
  assert.match(continut, /Păcălit în medie: 75%/);
  assert.match(continut, /Hotărârea: încă un calup\./);
  assert.match(continut, /saluturile mai lungi/);
  q.scrieVoce(dir, fisier);
  assert.equal((fs.readFileSync(fisier, 'utf8').match(/quiz-voce:inceput/g) || []).length, 1, 'se rescrie secțiunea, nu se dublează');
});

test('quiz: pragurile și titlurile; formă greșită când textele reale primesc sub 3 stele; calup invalid când forma deosebește autorii', () => {
  const cu = (om, os) => [...om.map((n) => ({ autor: 'om', nota: n })), ...os.map((n) => ({ autor: 'os', nota: n }))];
  assert.equal(q.scor(cu([4, 4], [4, 4])).verdict, 'trece');
  assert.equal(q.scor(cu([4, 4], [3.4, 3.4])).verdict, 'trece');
  assert.equal(q.scor(cu([5, 5], [3, 3])).verdict, 'inca-un-calup');
  assert.equal(q.scor(cu([5, 5], [2, 2])).verdict, 'mai-e-de-lucru');
  assert.match(q.scor(cu([2, 2], [2, 2])).forma, /forma/);
  assert.equal(q.titlu(97), 'Gemenul de cerneală');
  assert.equal(q.titlu(90), 'Dubla de încredere');
  assert.equal(q.titlu(40), 'Începătorul cu răbdare');
  // din v1: între 60% și 85%, încă un calup; de la al doilea, hotărârea pe media lor (trece de la 85%)
  assert.deepEqual([q.hotarare([]), q.hotarare([90]), q.hotarare([75]), q.hotarare([50])], [null, 'trece', 'inca-un-calup', 'mai-e-de-lucru']);
  assert.deepEqual([q.hotarare([75, 95]), q.hotarare([75, 80]), q.hotarare([55, 70])], ['trece', 'mai-e-de-lucru', 'mai-e-de-lucru']);

  const dir = tmp();
  const f = fire(20).map((x) => ({ ...x, raspuns_om: 'asta e un text tastat gresit ,fara diacritice si cu  greseli deloc normale' }));
  fs.writeFileSync(path.join(dir, 'fire.json'), JSON.stringify(f));
  q.pregateste(dir);
  const pentru = JSON.parse(fs.readFileSync(path.join(dir, 'pentru-os-1.json'), 'utf8'));
  const rasp = {};
  for (const x of pentru) rasp[x.id] = 'Bună ziua, vă mulțumesc pentru mesaj și vă confirm că voi reveni mâine, după ședință.';
  fs.writeFileSync(path.join(dir, 'raspunsuri-os-1.json'), JSON.stringify(rasp));
  const c = q.construieste(dir, 1);
  assert.equal(c.valid, false, 'diacriticele deosebesc autorii');
  assert.match(c.avertismente.join(' '), /diacriticele diferă/);
});

test('quiz: răspunsul OS-ului identic cu cel real e refuzat (OS-ul n-a avut voie să-l vadă)', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'fire.json'), JSON.stringify(fire(20)));
  q.pregateste(dir);
  const pentru = JSON.parse(fs.readFileSync(path.join(dir, 'pentru-os-1.json'), 'utf8'));
  const dupaId = new Map(fire(20).map((x) => [x.id, x]));
  const rasp = {};
  for (const x of pentru) rasp[x.id] = dupaId.get(x.id).raspuns_om;
  fs.writeFileSync(path.join(dir, 'raspunsuri-os-1.json'), JSON.stringify(rasp));
  assert.throws(() => q.construieste(dir, 1), /identic/);
  assert.throws(() => q.pregateste(tmp()), /fire\.json/);
});

// Raportul 20 (Teodora, care scrie cu diacritice peste tot): dicționarul învățat din corpus („două”, „probă”) schimba
// „varianta a doua” în „a două” și „proba o aveți” în „probă”. Un text cu diacritice rămâne cum e; unul fără, se îndreaptă.
test('normalizarea: un text care are deja diacritice nu primește altele din dicționar', () => {
  const d = q.invata(['Două propuneri, două variante.', 'Vă trimit două probe; probă bună, probă nouă.'], {});
  assert.strictEqual(d.doua, 'două');
  assert.strictEqual(q.normalizeaza('Atașez varianta a doua. Dacă e bună, o trimit.', { dictionar: d }), 'Atașez varianta a doua. Dacă e bună, o trimit.');
  assert.strictEqual(q.normalizeaza('Ne trimiți factura pe octombrie? Mulțumesc.'), 'Ne trimiți factura pe octombrie? Mulțumesc.');
  assert.strictEqual(q.normalizeaza('va trimit doua variante', { dictionar: d }), 'Vă trimit două variante', 'fără diacritice, se îndreaptă ca înainte');
});

// Proba 49a: un text scris pe jumătate cu diacritice rămânea pe jumătate („refa-le pe amandoua, te rog, și pune-le
// inapoi în dosar”), fiindcă dicționarul nu se atinge de un text care are deja diacritice. Ce nu poate ști dicționarul
// se dă de mână, ca în v1 (`--corectii`): pe cuvânt întreg, cu majuscula păstrată.
test('corecturile de mână (din v1): pe cuvânt întreg, cu majuscula păstrată, și într-un text care are deja diacritice', () => {
  const corectii = { refa: 'refă', amandoua: 'amândouă', inapoi: 'înapoi', sa: 'să' };
  assert.strictEqual(q.normalizeaza('refa-le pe amandoua, te rog, și pune-le inapoi în dosar. Inapoi le vreau, ca sa fie la casa lor.', { corectii }),
    'Refă-le pe amândouă, te rog, și pune-le înapoi în dosar. Înapoi le vreau, ca să fie la casa lor.');
  assert.strictEqual(q.normalizeaza('Casa e gata.', { corectii }), 'Casa e gata.', '„sa” nu atinge „casa”');
});
