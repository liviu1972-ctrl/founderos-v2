'use strict';
// Fluxul de valoare desenat la nivel de macroproces (hotărârea lui Liviu, 13 dec., macheta s; §7 „Macroproces”;
// nucleu/flux.js): ordinea scrisă de om (`procese:`), obiectul de pe săgeată, dedus, și nepotrivirile, „de lămurit”.
// Un scenariu din §17 pe comportament: S210 (ordinea scrisă), S211 (obiectul de pe săgeată), S212 (nepotrivirile și
// `model.js verifica`), S214 (macroprocesul fără listă rămâne cum era). Organizația e inventată (SalesONE, ca în machetă).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const m = require('../nucleu/model');
const F = require('../nucleu/flux');
const { salesone, LISTA } = require('./flux-exemplu');

const RADACINA = path.join(__dirname, '..');
const loc = (o) => salesone(temp('founderos-flux-'), o);
const fluxul = (l) => F.fluxurile(l).get('flux-de-valoare');
const scrie = (l, rel, text) => { fs.mkdirSync(path.dirname(path.join(l, rel)), { recursive: true }); fs.writeFileSync(path.join(l, rel), text); };
const lista = (l, ids) => {
  const p = path.join(l, 'operational/macroprocese/flux-de-valoare.md');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/procese: \[.*\]/, `procese: [${ids.join(', ')}]`));
};
const verifica = (l) => spawnSync(process.execPath, [path.join(RADACINA, 'model.js'), 'verifica'], { cwd: l, encoding: 'utf8' });

test('S210: câmpul `procese` se citește din fișierul macroprocesului, în ordinea scrisă; fără el, null', () => {
  const l = loc();
  const mp = m.macroprocese(l);
  assert.deepStrictEqual(mp.find((x) => x.id === 'flux-de-valoare').procese, LISTA);
  assert.strictEqual(mp.find((x) => x.id === 'oameni').procese, null);
  // o listă goală e ca una lipsă
  lista(l, []);
  assert.strictEqual(m.macroprocese(l).find((x) => x.id === 'flux-de-valoare').procese, null);
});

test('S210: fluxul urmează ordinea scrisă; procesele macroprocesului care nu sunt în listă stau deoparte', () => {
  const f = fluxul(loc());
  assert.deepStrictEqual(f.procese, LISTA);
  assert.deepStrictEqual(f.deoparte, ['mostre']);
  assert.deepStrictEqual(f.necunoscute, []);
  // ordinea e a omului: alt șir, alt desen
  const l = loc();
  lista(l, ['ofertare', 'atragere', 'comanda']);
  assert.deepStrictEqual(fluxul(l).procese, ['ofertare', 'atragere', 'comanda']);
});

test('S211: obiectul de pe săgeată se deduce când rezultatul unuia e chiar intrarea următorului, sau când următorul nu spune din ce pornește; după o cutie goală, săgeată simplă', () => {
  const f = fluxul(loc());
  assert.deepStrictEqual(f.predari.map((x) => [x.de, x.la, x.titlu, x.obiect.text]), [
    ['atragere', 'ofertare', 'Lead', 'Lead (calificat)'],
    ['ofertare', 'comanda', 'Ofertă', 'Ofertă (acceptată)'],
    ['comanda', 'personalizare', 'Comandă', 'Comandă (fermă)'],
    // 2.43.1 (S274): Livrarea e o cutie goală și nu spune din ce pornește: pe săgeată, ce predă Personalizarea
    ['personalizare', 'livrare', 'Cutie', 'Cutie (personalizată)'],
  ]);
  assert.deepStrictEqual(f.predari[0].obiect, { obiect: 'lead', cheie: 'obiect:lead', stare: 'calificat', text: 'Lead (calificat)' });
  // Livrarea, cutie goală, nu predă nimic: săgeata de după ea rămâne simplă
  assert.ok(!f.predari.some((x) => x.de === 'livrare'));
});

test('S212: nepotrivirile — paralel, lipsa din listă; după o cutie goală nu se semnalează nimic', () => {
  const f = fluxul(loc());
  assert.deepStrictEqual(f.nepotriviri.map((n) => [n.proces, n.fel]), [['facturare', 'paralel'], ['mostre', 'lipsa-din-lista']]);
  const par = f.nepotriviri[0].text;
  assert.match(par, /Facturarea vine după Livrarea/);
  assert.match(par, /„Comandă \(fermă\)”, predat de Comanda: merge deci în paralel cu Personalizarea și producția/);
  // Feedbackul pornește din „Colet (livrat)”, pe care nu-l predă nimeni: dar înaintea lui (peste Facturare, care merge în
  // paralel) e Livrarea, cutie goală, deci e început, nu nepotrivire
  assert.ok(!f.nepotriviri.some((n) => n.proces === 'feedback'));
  // un proces fără obiecte la intrare nu e semnalat nicăieri în listă (Atragerea, Livrarea)
  assert.ok(!f.nepotriviri.some((n) => ['atragere', 'livrare'].includes(n.proces)));
});

test('S212: nepotrivirile — ordinea inversă, ce nu se leagă, rezultatul pe care nu-l ia nimeni, trimiterea înapoi', () => {
  // Comanda înaintea Ofertării: Comanda pornește din oferta acceptată, pe care o predă Ofertarea, care vine după ea
  let l = loc();
  lista(l, ['atragere', 'comanda', 'ofertare']);
  let f = fluxul(l);
  assert.deepStrictEqual(f.nepotriviri.filter((n) => n.fel === 'ordine').map((n) => n.proces), ['comanda']);
  assert.match(f.nepotriviri.find((n) => n.fel === 'ordine').text, /Comanda vine înaintea lui Ofertarea/);
  // Feedbackul direct după Ofertare: Ofertarea predă oferta, Feedbackul pornește din colet; nimeni nu predă coletul
  l = loc();
  lista(l, ['atragere', 'ofertare', 'feedback']);
  f = fluxul(l);
  assert.deepStrictEqual(f.nepotriviri.filter((n) => n.fel === 'nu-se-leaga').map((n) => n.proces), ['feedback']);
  // aici Ofertarea predă o ofertă pe care o ia Comanda (în afara listei): nu e „nepreluat”
  assert.ok(!f.nepotriviri.some((n) => n.fel === 'nepreluat'));
  // un rezultat pe care nu-l ia niciun proces: părerea clientului, înaintea Ofertării
  l = loc();
  lista(l, ['feedback', 'ofertare']);
  f = fluxul(l);
  assert.deepStrictEqual(f.nepotriviri.filter((n) => n.fel === 'nepreluat').map((n) => n.proces), ['feedback']);
  // o trimitere de caz înapoi: Comanda trimite cazul în Ofertare (la „alt preț”), care în listă vine înainte
  l = loc();
  const p = path.join(l, 'operational/procese/comanda/proces.md');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('activitati:', 'sfarsituri:\n  - { id: alt-pret, titlu: "alt preț", proces: ofertare }\nactivitati:'));
  f = fluxul(l);
  assert.deepStrictEqual(f.nepotriviri.filter((n) => n.fel === 'trimitere-inapoi').map((n) => n.proces), ['comanda']);
});

test('S212: nepotrivirile listei — id necunoscut, de două ori, proces al altui macroproces', () => {
  const l = loc();
  lista(l, ['atragere', 'ofertare', 'ofertare', 'vanzare-online', 'recrutare', ...LISTA.slice(2), 'mostre']);
  const f = fluxul(l);
  assert.deepStrictEqual(f.necunoscute, ['vanzare-online']);
  assert.deepStrictEqual(f.deoparte, []);
  const fel = (x) => f.nepotriviri.filter((n) => n.fel === x).map((n) => n.proces);
  assert.deepStrictEqual(fel('necunoscut'), [null]);
  assert.deepStrictEqual(fel('de-doua-ori'), ['ofertare']);
  assert.deepStrictEqual(fel('alt-macroproces'), ['recrutare']);
  assert.match(f.nepotriviri.find((n) => n.fel === 'alt-macroproces').text, /ține de Oameni/);
  // procesul altui macroproces se desenează totuși, la locul scris
  assert.deepStrictEqual(f.procese.slice(0, 3), ['atragere', 'ofertare', 'recrutare']);
});

test('S212: `model.js verifica`: id-ul care nu e proces e problemă (cod 1); restul, „De lămurit”, fără să schimbe codul', () => {
  const l = loc();
  let r = verifica(l);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /De lămurit \(proces:facturare\): În lista ta, Facturarea vine după Livrarea/);
  assert.match(r.stdout, /De lămurit \(proces:mostre\): Mostrele ține de Fluxul de Valoare, dar nu e în lista lui/);
  lista(l, [...LISTA, 'vanzare-online']);
  r = verifica(l);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout + r.stderr, /operational\/macroprocese\/flux-de-valoare\.md: procese: „vanzare-online” nu e un proces al organizației/);
  // id-ul necunoscut nu apare de două ori, și ca „de lămurit”
  assert.doesNotMatch(r.stdout, /De lămurit \(macroproces:flux-de-valoare\)/);
  assert.deepStrictEqual(m.verifica(l).filter((x) => /procese:/.test(x)).length, 1);
});

test('S214: fără listă, niciun flux și nimic de lămurit despre ordine: macroprocesul rămâne cum era', () => {
  const l = loc({ faraLista: true });
  assert.strictEqual(F.fluxurile(l).size, 0);
  assert.deepStrictEqual(F.deLamurit(l), []);
  assert.strictEqual(F.deduce({ id: 'x', procese: null }, [], []), null);
});

test('șablonul locului nou și pagina formatelor învață forma: `procese:` în macroproces', () => {
  const sablon = fs.readFileSync(path.join(RADACINA, 'sabloane/loc/operational/macroprocese/flux-de-valoare.md'), 'utf8');
  assert.match(sablon, /procese: \[\]/);
  // șablonul, citit ca macroproces, nu are încă listă: locul nou arată harta de azi
  const l = temp('founderos-flux-sablon-');
  scrie(l, 'operational/macroprocese/flux-de-valoare.md', sablon);
  assert.strictEqual(m.macroprocese(l)[0].procese, null);
  const formate = fs.readFileSync(path.join(RADACINA, 'sabloane/loc/cunoastere/formate.md'), 'utf8');
  assert.match(formate, /`procese`/);
  assert.match(fs.readFileSync(path.join(RADACINA, 'sabloane/loc/cunoastere/diagrama.md'), 'utf8'), /\*\*Ordinea fluxului\*\*/);
});
