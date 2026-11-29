'use strict';
// Modelul panoului de onboarding (`nucleu/profil.js`, contractul 1.9): un profil gol, unul pe jumătate, unul complet,
// rânduri stricate. Rândurile au forma fixă din șabloane; un rând fără formă apare ca text simplu.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const P = require('../nucleu/profil');
const forma = require('../contract/verifica');
const ex = require('./profil-exemplu');

test('adnotările: fiecare stare, cu sursa, data și textul dinainte; fără adnotare, text simplu', () => {
  assert.deepStrictEqual(P.afirmatie('Atelier Nord · organizație (dedus; sursa: semnătura (din 2009) a emailurilor)'), { text: 'Atelier Nord · organizație', stare: 'dedus', sursa: 'semnătura (din 2009) a emailurilor', la: null, vechi: null });
  assert.deepStrictEqual(P.afirmatie('Hotelul primul (corectat, 2026-11-20; era: „pe locul 2”)'), { text: 'Hotelul primul', stare: 'corectat', sursa: null, la: '2026-11-20', vechi: 'pe locul 2' });
  assert.deepStrictEqual(P.afirmatie('Limba: română (confirmat, 2026-11-20; sursa: 98% din emailuri)'), { text: 'Limba: română', stare: 'confirmat', sursa: '98% din emailuri', la: '2026-11-20', vechi: null });
  assert.strictEqual(P.afirmatie('Seri libere (spus de om, 2026-11-20)').stare, 'spus');
  assert.deepStrictEqual([P.afirmatie('~~Un al doilea atelier~~ (respins, 2026-11-20)').text, P.afirmatie('~~Un al doilea atelier~~ (respins, 2026-11-20)').stare], ['Un al doilea atelier', 'respins']);
  assert.strictEqual(P.afirmatie('Mostrele (făcut, 2026-11-20)').stare, 'facut');
  // stricate: adnotare neînchisă, paranteză care nu e adnotare, nimic
  assert.deepStrictEqual(P.afirmatie('Scrii seara (dedus; sursa: calendarul'), { text: 'Scrii seara (dedus; sursa: calendarul', stare: null, sursa: null, la: null, vechi: null });
  assert.strictEqual(P.afirmatie('Oana (de la comenzi)').stare, null);
  assert.strictEqual(P.afirmatie('').text, '');
});

test('panoul gol: doar șabloanele (cu exemplele lor între comentarii) nu dau nicio afirmație; zonele sunt null', () => {
  const p = P.panou(ex.gol());
  assert.deepStrictEqual(forma.verificaPanou(p), []);
  assert.strictEqual(p.gol, true);
  assert.strictEqual(p.final, false);
  assert.deepStrictEqual(p.minim.pasi.map((x) => [x.titlu, x.stare]), [['Sursele', 'nu'], ['Cine ești', 'nu'], ['Cum lucrezi', 'nu'], ['Prioritățile', 'nu'], ['Testul vocii', 'nu'], ['Fundația', 'nu'], ['Primul câștig', 'nu']]);
  for (const z of ['citit', 'cine', 'oameni', 'timp', 'lucru', 'voce', 'whatsapp', 'prioritati', 'test', 'fundatie', 'castig']) assert.strictEqual(p[z], null, z);
  assert.deepStrictEqual(p.unelte.map((u) => [u.id, u.stare]), [['email', 'nelegat'], ['calendar', 'nelegat'], ['drive', 'nelegat'], ['whatsapp', 'nelegat']]);
  assert.strictEqual(p.unelte[3].text, 'îl leagă administratorul');
  assert.deepStrictEqual([p.asistent.personaj, p.om.nume, p.contract], ['Ada', 'Ilinca Marin', '1.15']);
  assert.doesNotMatch(JSON.stringify(p), /R\d\b/, 'fără codurile reprizelor');
});

test('panoul pe jumătate: ce s-a citit, cine e, o parte din oameni; pasul curent e „Cine ești”', () => {
  const p = P.panou(ex.jumatate());
  assert.deepStrictEqual(forma.verificaPanou(p), []);
  assert.strictEqual(p.gol, false);
  assert.deepStrictEqual(p.minim.pasi.slice(0, 3).map((x) => x.stare), ['gata', 'acum', 'nu']);
  assert.strictEqual(p.minim.gata, 1);
  assert.deepStrictEqual(p.unelte.map((u) => u.stare), ['merge', 'merge', 'nu-merge', 'nelegat']);
  assert.strictEqual(p.unelte[2].text, 'nu văd unealta');
  assert.deepStrictEqual(p.citit.emailuri.peAni, [{ an: 2007, citite: 1, trimise: null }, { an: 2025, citite: 54, trimise: null }, { an: 2026, citite: 96, trimise: null }]);
  assert.deepStrictEqual(p.citit.calendar, { intalniri: 148, zile: 90, deLa: '2026-08-18', panaLa: '2026-11-19' });
  assert.strictEqual(p.citit.cost.inCurs, true, 'citirea e pornită');
  assert.strictEqual(p.citit.limite[0].text, 'N-am deschis: familia și sănătatea');
  assert.deepStrictEqual(p.cine.organizatii.map((o) => [o.nume, o.fel, o.alCui, o.ce, o.stare]), [
    ['Atelier Nord', 'organizatie', null, 'o conduci: vânzări, oameni', 'dedus'], ['Showroomul nou', 'proiect', 'Atelier Nord', 'chiria, mobilierul de expoziție', 'dedus']]);
  assert.deepStrictEqual(p.oameni.categorii.lista, ['echipa', 'clienții', 'furnizorii', 'partenerii']);
  const oana = p.oameni.oameni[0];
  assert.deepStrictEqual([oana.nume, oana.rol, oana.organizatie, oana.categorie, oana.emailuri, oana.ani, oana.ce, oana.cum, oana.whatsapp], ['Oana', 'comenzi și documente', 'Atelier Nord', 'echipa', 380, { de: 2017, pana: 2026 }, 'ofertele, comenzile, facturile', null, null]);
  for (const z of ['timp', 'prioritati', 'test', 'fundatie', 'castig', 'whatsapp']) assert.strictEqual(p[z], null, z);
});

test('panoul complet: toate zonele, toate stările, WhatsApp cu ce nu se citește, minimul gata', () => {
  const p = P.panou(ex.complet());
  assert.deepStrictEqual(forma.verificaPanou(p), []);
  assert.strictEqual(p.final, true);
  assert.deepStrictEqual(p.minim.pasi.map((x) => x.stare), Array(7).fill('gata'));
  const bs = p.cine.organizatii.find((o) => o.nume === 'Brutăria Sud');
  assert.deepStrictEqual([bs.stare, bs.ce, bs.vechi], ['corectat', 'asociată, marketingul', 'asociată, contabilitatea']);
  assert.deepStrictEqual(p.citit.emailuri.peAni.find((x) => x.an === 2025), { an: 2025, citite: 54, trimise: 2300 });
  assert.deepStrictEqual(p.citit.cost, { tokeni: 3100000, minute: 14, sursa: 'sesiune', inCurs: false, peSurse: { emailuri: 2400000, whatsapp: 700000 } });
  assert.deepStrictEqual(p.citit.whatsapp, { deLa: '2025-03-02', mesaje: 11970, aleTale: 2420, grupuri: 2, conversatii: 15, citit: true });
  assert.deepStrictEqual(p.timp.promisiuni.map((x) => [x.text, x.cui, x.panaLa, x.stare]), [['Oferta pentru recepția hotelului', 'Sorin, Hotelul Brădet Sus', '2026-11-22', 'confirmat'], ['Mostrele de culoare', 'un client', '2026-11-25', 'facut']]);
  assert.strictEqual(p.timp.parti[0].procent, 32);
  assert.strictEqual(p.lucru.afirmatii[0].vechi, 'Scrii dimineața și seara; așa îți place.');
  assert.strictEqual(p.lucru.ore.length, 24);
  assert.deepStrictEqual(p.prioritati.luni.map((x) => [x.loc, x.stare]), [[1, 'corectat'], [2, 'confirmat']], 'în ordinea omului, după număr');
  assert.deepStrictEqual(p.prioritati.an.map((x) => x.stare), ['spus', 'respins']);
  assert.strictEqual(p.prioritati.an[1].text, 'Un al doilea atelier');
  assert.deepStrictEqual(p.voce.categorii.map((x) => [x.categorie, x.stare]), [['echipa', 'confirmat'], ['furnizorii', 'corectat']]);
  assert.deepStrictEqual(p.voce.mostre.map((x) => x.registru), ['email', 'whatsapp']);
  assert.strictEqual(p.voce.masurat.cuvintePeText, 64);
  assert.strictEqual(p.voce.masurat.peCategorii[0].diacriticeTexte, 12);
  // WhatsApp: felul grupurilor, la ce le folosește omul, ce nu se citește (din cifre și din whatsapp.md, o dată)
  assert.deepStrictEqual(p.whatsapp.grupuri.map((g) => [g.nume, g.fel, g.tacutDeLuni, g.folosire && g.folosire.stare]), [['Atelier Nord, echipa', 'scrii-des', null, 'confirmat'], ['Vecinii', 'tacut', 3, null]]);
  assert.deepStrictEqual(p.whatsapp.scoase, [{ nume: 'Familia', fel: 'grup' }, { nume: 'Carmen', fel: null }]);
  assert.deepStrictEqual([p.whatsapp.conversatii[0].rol, p.whatsapp.conversatii[0].categorie, p.whatsapp.conversatii[0].folosire.stare], ['comenzi și documente', 'echipa', 'dedus'], 'omul din „Oamenii”, după prenume');
  assert.deepStrictEqual(p.oameni.oameni.find((o) => o.nume === 'Oana').whatsapp, { mesaje: 800 }, 'și pe WhatsApp');
  assert.strictEqual(p.whatsapp.masurat.emojiLa100, 22);
  assert.strictEqual(p.whatsapp.afirmatii[0].stare, 'dedus');
  // testul vocii, după ștergerea corpusului: din cifre și din vocea detaliată
  assert.deepStrictEqual([p.test.pacalit, p.test.titlu, p.test.texte[1].autor, p.test.tradari], [86.4, 'Dubla de încredere', 'asistent', ['prea politicoasă cu furnizorii']]);
  assert.deepStrictEqual([p.fundatie.limba.text, p.fundatie.nuFac.length, p.fundatie.nuFac[1].stare, p.fundatie.local.length], ['îți scriu în română, pe „tu”', 2, 'spus', 1]);
  assert.deepStrictEqual([p.castig.propuse.length, p.castig.propuse[0].nota, p.castig.ales.stare, p.castig.facut.stare, p.castig.singur], [2, 'așteaptă de ieri', 'spus', 'facut', []]);
  // nimic de pe calculator: nicio cale
  assert.doesNotMatch(JSON.stringify(p), /[A-Za-z]:\\\\|founderos-profil-/);
});

test('rânduri stricate: nu strică panoul; apar ca text simplu; un cifre.yaml stricat se citește ca gol', () => {
  const personal = ex.gol();
  fs.appendFileSync(path.join(personal, 'cunoastere/profil/oameni.md'), '\n- Andrei\n- Oana, comenzi · categoria echipa · multe emailuri (dedus; sursa\n');
  fs.appendFileSync(path.join(personal, 'cunoastere/profil/obiective.md'), '\n1. Hotelul (confirmat, ieri)\nText liber, care nu e listă.\n');
  fs.appendFileSync(path.join(personal, 'cunoastere/profil/stil-de-lucru.md'), '\n## Ce ai promis\n- Oferta · până la: vineri (dedus; sursa: un email)\n');
  fs.writeFileSync(path.join(personal, 'cunoastere/profil/cifre.yaml'), 'emailuri: [nu e\n  bine: {\n');
  const p = P.panou(personal);
  assert.deepStrictEqual(forma.verificaPanou(p), []);
  assert.deepStrictEqual(p.oameni.oameni.map((o) => [o.nume, o.stare]), [['Andrei', null], ['Oana', null]]);
  assert.strictEqual(p.oameni.oameni[1].emailuri, null);
  assert.deepStrictEqual([p.prioritati.luni[0].stare, p.prioritati.luni[0].la], ['confirmat', null], 'data nevalidă nu se inventează');
  assert.deepStrictEqual([p.timp.promisiuni[0].panaLa, p.timp.promisiuni[0].text], [null, 'Oferta'], '„până la” fără dată: fără termen');
  assert.strictEqual(p.citit, null);
});

test('proba 49: o frază despre om sub „Organizațiile și proiectele” e afirmație, nu organizație', () => {
  const personal = ex.gol();
  fs.appendFileSync(path.join(personal, 'cunoastere/profil/profil.md'), '\n## Organizațiile și proiectele\n- Atelier Nord SRL · organizație · administrator (dedus; sursa: semnătura)\n- Recepția hotelului · proiect, Atelier Nord · blatul de 5,2 m (dedus; sursa: emailurile)\n- Faci mobilier pe comandă din lemn masiv, în zona Clujului (dedus; sursa: emailurile exportate)\n');
  const p = P.panou(personal);
  assert.deepStrictEqual(forma.verificaPanou(p), []);
  assert.deepStrictEqual(p.cine.organizatii.map((o) => [o.nume, o.fel]), [['Atelier Nord SRL', 'organizatie'], ['Recepția hotelului', 'proiect']]);
  assert.deepStrictEqual(p.cine.afirmatii.map((a) => [a.text, a.stare]), [['Faci mobilier pe comandă din lemn masiv, în zona Clujului', 'dedus']]);
});
