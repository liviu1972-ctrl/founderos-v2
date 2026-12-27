'use strict';
// Paginile memoriei organizației (docs/memoria-organizatiei.md §3, §4, §6, §7, §12; contractul 1.13; pachetul P8):
// rezumatul din instantaneu, memoria întreagă la cerere, rândurile de dimineață la cerere și cele patru operații prin
// care pagina închide un rând cu un cuvânt și alege la „Țin de”. Tipografia Delta e inventată și făcută prin program,
// cu modelul fals (teste/memoria-organizatiei-exemplu.js).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const c = require('../nucleu/contract');
const forma = require('../contract/verifica');
const MO = require('../nucleu/memoria-organizatiei');
const K = require('../nucleu/cunoastere');
const J = require('../nucleu/jurnal');
const TD = require('../nucleu/tin-de');
const { ziLocala } = require('../nucleu/structura');
const X = require('./memoria-organizatiei-exemplu');

const AZI = ziLocala();
const SERGIU = { de: 'om:sergiu', client: 'test' };
const ANDREEA = { de: 'om:andreea', client: 'test' };
const citeste = (dir, rel) => { try { return fs.readFileSync(path.join(dir, rel), 'utf8'); } catch { return null; } };
const caOm = (om, fn) => { const v = process.env.FOUNDEROS_OM; process.env.FOUNDEROS_OM = om; try { return fn(); } finally { if (v === undefined) delete process.env.FOUNDEROS_OM; else process.env.FOUNDEROS_OM = v; } };

// O singură Delta pentru testele de citire; cele care scriu își fac una a lor.
let gata = null;
const delta = () => (gata = gata || (async () => { const r = X.radacina(temp('fos-mo-pagini-')); await X.memoria(r, { zile: ['2026-07-01', '2026-11-22', '2026-11-23', AZI] }); await X.tinDe(r, { zile: ['2026-11-17', AZI] }); return r; })());
const deltaNoua = async () => { const r = X.radacina(temp('fos-mo-pagini-')); await X.memoria(r, { zile: ['2026-07-01', '2026-11-22', '2026-11-23', AZI] }); await X.tinDe(r, { zile: ['2026-11-17', AZI] }); return r; };

test('ce a atins somnul în memoria organizației, din rândurile notei lui; hotărârea, vorbele și ce a schimbat; regulile unui text; omul unei note', () => {
  assert.deepStrictEqual(MO.felul({ miscare: 'adaugă', unde: 'pe pagina „clienti”' }), { ce: 'fapt', pagina: 'clienti', fel: 'adaugat' });
  assert.deepStrictEqual(MO.felul({ miscare: 'retrage', unde: 'de pe pagina „clienti” în istoricul cunoașterii 2026 (x)' }), { ce: 'fapt', pagina: 'clienti', fel: 'retras' });
  assert.deepStrictEqual(MO.felul({ miscare: 'adaugă', unde: 'în hotărârea `2026-11-20-pdf`' }), { ce: 'hotarare', hotarare: '2026-11-20-pdf', fel: 'hotarare' });
  assert.deepStrictEqual(MO.felul({ miscare: 'adaugă', unde: 'în Jurnalul Operațional (2026-11-20-lipsa)' }), { ce: 'observatie', observatie: '2026-11-20-lipsa', fel: 'observatie' });
  assert.deepStrictEqual(MO.felul({ miscare: 'adaugă', unde: 'în nota discuției `memorie/sesiuni/2026-11-20-x.md`' }), { ce: 'nota-discutiei', cale: 'memorie/sesiuni/2026-11-20-x.md', fel: 'nota' });
  assert.strictEqual(MO.felul({ miscare: 'adaugă', unde: 'în tema „facturi”' }), null, 'caietul unui rol nu e memoria organizației');
  assert.strictEqual(MO.felul({ miscare: 'aceeași', unde: 'pe pagina „clienti”' }), null);
  assert.strictEqual(MO.felul({ miscare: 'înlocuită', unde: 'în istoricul cunoașterii 2026 (de n-x)' }), null, 'cea veche apare la cea nouă');
  assert.deepStrictEqual(MO.hotararea('# T\n\nHotărât de L.\n\n## Vorbele\n\n> de acum ofertele\n> merg doar în PDF\n\n## Ce a schimbat\n\nOfertele merg în PDF.\n\nÎnlocuiește hotărârea [x](x.md).\n'), { vorbe: 'de acum ofertele merg doar în PDF', ceASchimbat: 'Ofertele merg în PDF.' });
  assert.deepStrictEqual(MO.hotararea('# Fără secțiuni\n'), { vorbe: null, ceASchimbat: null });
  assert.strictEqual(MO.reguliIn('# R\n\nText liber.\n\n- una\n* două\n1. trei\n  - patru\n-fără spațiu\n'), 4);
  const membri = [{ id: 'luciana', nume: 'Luciana Pop' }, { id: 'andreea', nume: 'Andreea Stan' }];
  assert.deepStrictEqual(MO.omulNotei({ deUnde: { discutia: { om: 'luciana' } }, sursa: 'x' }, membri), { om: 'luciana', numeOm: 'Luciana Pop' });
  assert.deepStrictEqual(MO.omulNotei({ deUnde: { discutia: null }, sursa: 'Andreea Stan, adus din locul personal, discuția „x”' }, membri), { om: 'andreea', numeOm: 'Andreea Stan' });
  assert.deepStrictEqual(MO.omulNotei({ deUnde: {}, sursa: 'fișa tehnică a mașinii' }, membri), { om: null, numeOm: null });
});

test('nopțile: lucrurile atinse, o dată fiecare, cele mai noi întâi; vorbele diferite și nota „de reverificat” vin din rândurile programului', () => {
  const m = (data, miscare, nume, unde, text = 't') => ({ data, agent: 'organizatie', miscare, nume, unde, text });
  const n = MO.noptile([
    m('2026-11-23', 'adaugă', 'n-aaaa', 'pe pagina „clienti”'),
    m('2026-11-23', 'întărește', 'n-aaaa', 'pe pagina „clienti” (×2)'),
    m('2026-11-24', 'adaugă', 'n-bbbb', 'în hotărârea `2026-11-24-x`', 'Hotărârea X'),
    m('2026-11-24', 'adaugă', 'n-cccc', 'în tema „facturi”'),
  ], [{ data: '2026-11-24', subiect: 'oferte', note: ['n-aaaa', 'n-dddd'], observatie: '2026-11-24-vorbe-diferite-despre-oferte' }, { data: '2026-11-24', reverificat: 'n-aaaa' }], (nume) => ({ nume }));
  assert.deepStrictEqual(n.map((x) => [x.data, x.miscari.map((y) => [y.ce, y.fel])]), [
    ['2026-11-24', [['hotarare', ['hotarare']], ['observatie', ['contrazicere']], ['fapt', ['reverificat']]]],
    ['2026-11-23', [['fapt', ['adaugat', 'intarit']]]],
  ]);
  assert.deepStrictEqual(MO.ceAAdus(n[0]), { data: '2026-11-24', fapte: 0, schimbari: 1, hotarari: 1, observatii: 1, note: 0 });
  assert.match('- vorbe diferite despre „termene”: rămân amândouă (`n-nj1n`, `n-dzpx`); observația 2026-11-24-vorbe-diferite-despre-termene', MO.VORBE_DIFERITE);
});

test('rezumatul în instantaneu și memoria întreagă la cerere, în forma contractului 1.13: paginile cu proprietarul, termenul și „veche”, notele cu omul lor, hotărârile cu vorbele, regulamentul cum e scris, standardele', async () => {
  const r = await delta();
  const s = c.instantaneu(r.org, { om: 'sergiu' });
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  const rez = s.memorieOrganizatie;
  assert.deepStrictEqual([rez.responsabil, rez.regulament.reguli, rez.regulament.peste, rez.hotarari.numar, rez.cunoastere, rez.standarde.procese, rez.standarde.cuStandard], ['om:luciana', 8, false, 2, { pagini: 3, note: 9, vechi: 1 }, 4, 3]);
  assert.deepStrictEqual(rez.somn.ultimaNoapte, { data: AZI, fapte: 1, schimbari: 0, hotarari: 1, observatii: 1, note: 0 });
  // la observația scrisă de somn: vorbele cu oamenii lor, alegerile, recomandarea, cine se ocupă
  const o = s.elemente.find((e) => e.tip === 'observatie');
  assert.deepStrictEqual([o.campuri.vorbe.map((v) => [v.om, v.nume]), o.campuri.alegeri.length, o.campuri.recomandare, o.campuri.seOcupa, o.campuri.alegere, o.campuri.sesiuneJurnal],
    [[['om:luciana', 'Luciana Pop'], ['om:andreea', 'Andreea Stan']], 3, 'rămâne ce a spus Andreea', ['om:sergiu'], null, null]);
  assert.deepStrictEqual(s.dimineata, { deInchis: 3, deAflat: 0, adunate: 0, tinDe: null }, 'contrazicerea, pagina veche și nota de reverificat sunt ale lui Sergiu');

  const m = c.memoriaOrganizatiei(r.org);
  assert.deepStrictEqual(forma.verificaMemorieOrganizatie(m), []);
  assert.strictEqual(m.regulament.text, X.REGULI, 'regulamentul, întocmai');
  const masini = m.cunoastere.find((p) => p.subiect === 'masini');
  assert.deepStrictEqual([masini.proprietar, masini.numeProprietar, masini.seVerifica, masini.verificatLa, masini.veche, masini.termen], ['rol:productie', 'Sergiu Ene', 'trimestrial', '2026-07-01', true, '2026-11-13']);
  const termene = m.cunoastere.find((p) => p.subiect === 'termene');
  assert.deepStrictEqual(termene.note.map((n) => [n.provenienta, n.om, n.numeOm, n.pagina]).sort(), [['om', 'andreea', 'Andreea Stan', 'termene'], ['om', 'luciana', 'Luciana Pop', 'termene']]);
  const luc = termene.note.find((n) => n.om === 'luciana');
  assert.deepStrictEqual([luc.deUnde.discutia.titlu, luc.deUnde.vorbe], ['Oferta pentru Brutăria Sud', 'la broșuri le spunem 5 zile lucrătoare, nu mai mult'], 'vorbele, fără ghilimelele somnului');
  assert.match(luc.drum[0].text, /^Pusă pe pagina „Termene”, în discuția „Oferta pentru Brutăria Sud”\.$/);
  const antalis = m.cunoastere.find((p) => p.subiect === 'hartia').note.find((n) => /Antalis livrează/.test(n.text));
  assert.deepStrictEqual([antalis.deReverificat, antalis.om], [true, 'sergiu']);
  assert.deepStrictEqual(m.hotarari.map((h) => [h.titlu, h.numeOm, h.vorbe, h.discutia.titlu]), [
    ['Tura de noapte nu lucrează sâmbăta', 'Luciana Pop', 'Din decembrie sâmbăta noaptea nu mai lucrăm, nu se justifică', 'Planul turelor pe decembrie'],
    ['Furnizorii se plătesc la 15 zile', 'Luciana Pop', 'De acum furnizorii îi plătim la 15 zile, ca să prindem reducerea', 'Plățile din noiembrie'],
  ]);
  assert.deepStrictEqual(m.standarde.map((x) => [x.proces, x.areStandard, x.reguli, x.numeResponsabil]), [['facturarea', true, 1, 'Luciana Pop'], ['livrarea', false, 0, 'Sergiu Ene'], ['oferta-si-comanda', true, 3, 'Andreea Stan'], ['productie', true, 4, 'Sergiu Ene']]);
  assert.deepStrictEqual(m.nopti[0].miscari.map((x) => [x.ce, x.fel]), [['fapt', ['adaugat']], ['hotarare', ['hotarare']], ['observatie', ['contrazicere']]]);
  assert.deepStrictEqual(m.nopti.find((n) => n.data === '2026-11-23').miscari.map((x) => x.fel), [['adaugat'], ['adaugat'], ['reverificat']]);
  // în locul personal nu e: memoria organizației e a unei organizații
  assert.strictEqual(c.instantaneu(r.personal, { om: 'andreea' }).memorieOrganizatie, null);
  assert.throws(() => c.memoriaOrganizatiei(r.personal), (e) => e.cod === 'inexistent');
});

test('rândurile de dimineață la cerere: într-o organizație, ale ei; în locul personal, „Țin de”, cu cele de azi rând cu rând și cele din zilele trecute adunate', async () => {
  const r = await delta();
  const d = c.dimineataOmului(r.org, { om: 'sergiu' });
  assert.deepStrictEqual(forma.verificaDimineata(d), []);
  assert.deepStrictEqual(d.deInchis.map((g) => g.randuri.map((x) => x.fel)), [['contrazicere'], ['pagina-veche'], ['nota-de-reverificat']], 'contrazicerile întâi');
  assert.ok(d.deInchis.every((g) => g.randuri.every((x) => !('comenzi' in x))), 'fără comenzile de chat');
  assert.strictEqual(d.tinDe, null);
  assert.deepStrictEqual(c.dimineataOmului(r.org, { om: 'luciana' }).n, { deInchis: 0, deAflat: 0, adunate: 0, tinDe: 0 }, 'Luciana nu răspunde de „Producția”');
  const p = c.dimineataOmului(r.personal, { om: 'andreea' });
  assert.deepStrictEqual(forma.verificaDimineata(p), []);
  assert.deepStrictEqual(p.tinDe.organizatii.map((o) => [o.id, o.nume, o.peCalculator, o.noi.length, o.vechi.length, o.adunat]), [['delta', 'Tipografia Delta', true, 3, 4, '4 lucruri țin de Tipografia Delta, nehotărâte']]);
  assert.deepStrictEqual(c.instantaneu(r.personal, { om: 'andreea' }).dimineata, { deInchis: null, deAflat: null, adunate: null, tinDe: 7 });
  assert.strictEqual(c.instantaneu(r.org, { om: 'cineva' }).dimineata, null, 'cine nu e membru n-are rânduri aici');
});

test('închiderile cu un cuvânt, prin operațiile contractului: „E tot așa” reînnoiește pagina, contrazicerea se închide (din dimineață sau din Jurnal), iar un asistent nu închide rândurile omului', async () => {
  const r = await deltaNoua();
  const d = c.dimineataOmului(r.org, { om: 'sergiu' });
  const rand = (fel) => d.deInchis.flatMap((g) => g.randuri).find((x) => x.fel === fel);
  // pagina veche: „E tot așa”
  const pv = caOm('sergiu', () => c.executa(r.org, 'dimineata.raspunde', { cheie: rand('pagina-veche').cheie, alegere: 'E tot așa' }, SERGIU));
  assert.deepStrictEqual(forma.verificaRaspuns('dimineata.raspunde', pv), []);
  assert.deepStrictEqual(pv.raspuns.facute.map((x) => [x.fel, x.alegere]), [['pagina-veche', 'E tot așa']]);
  assert.deepStrictEqual([K.antet(r.org, 'masini').verificatLa, K.antet(r.org, 'masini').verificatDe, K.veche(r.org, 'masini')], [AZI, 'om:sergiu', false]);
  // nota de reverificat: „Nu mai e așa” o retrage
  caOm('sergiu', () => c.executa(r.org, 'dimineata.raspunde', { cheie: rand('nota-de-reverificat').cheie, alegere: '2' }, SERGIU));
  assert.ok(!require('../nucleu/caiet').citesteParte(r.org, K.RADACINA, 'hartia').note.some((n) => /Antalis livrează/.test(n.text)), 'retrasă de pe pagină');
  // un agent al unui rol nu închide rândurile omului
  const ag = c.executa(r.org, 'dimineata.raspunde', { cheie: rand('contrazicere').cheie, alegere: '1' }, { de: 'rol:productie' });
  assert.deepStrictEqual([ag.eroare.cod, ag.eroare.camp], ['interzis', 'de']);
  // contrazicerea, din Jurnal: observatie.alege, cu versiunea citită
  const o = J.lista(r.org).find((x) => x.alegeri.length);
  const vechi = c.executa(r.org, 'observatie.alege', { id: o.id, versiune: o.versiune + 1, alegere: '2' }, SERGIU);
  assert.strictEqual(vechi.eroare.cod, 'conflict');
  const ales = c.executa(r.org, 'observatie.alege', { id: o.id, versiune: o.versiune, alegere: 'rămâne ce a spus andreea' }, SERGIU);
  assert.deepStrictEqual(forma.verificaRaspuns('observatie.alege', ales), []);
  assert.deepStrictEqual([ales.element.stare, ales.element.campuri.alegere, ales.element.campuri.urmare, ales.element.campuri.inchisaDe, ales.element.campuri.seOcupa], ['inchisa', 'rămâne ce a spus Andreea', 'nimic', 'om:sergiu', []]);
  assert.deepStrictEqual(c.dimineataOmului(r.org, { om: 'sergiu' }).n, { deInchis: 0, deAflat: 0, adunate: 0, tinDe: 0 }, 'nimic nu mai așteaptă');
  // a doua oară: rândul nu mai e
  const iar = caOm('sergiu', () => c.executa(r.org, 'dimineata.raspunde', { cheie: rand('contrazicere').cheie, alegere: '1' }, SERGIU));
  assert.strictEqual(iar.eroare.cod, 'inexistent');
  assert.ok(!fs.existsSync(path.join(r.org, 'taskuri')), 'niciun task');
});

test('„Țin de”, prin operațiile contractului: doar în locul personal și doar de omul lui; „du” duce textul notei în notele zilei ale organizației, „închide” îl lasă al omului; toate, pe „din”', async () => {
  const r = await deltaNoua();
  const l = TD.lista(r.personal, { deLa: AZI }).organizatii[0];
  const [a, b] = l.noi;
  const du = caOm('andreea', () => c.executa(r.personal, 'tinde.du', { nume: a.nume }, ANDREEA));
  assert.deepStrictEqual(forma.verificaRaspuns('tinde.du', du), []);
  assert.deepStrictEqual([du.element, du.tinDe.ce, du.tinDe.alese.map((x) => x.nume), du.tinDe.organizatii.map((o) => [o.id, o.randuri])], [null, 'du', [a.nume], [['delta', 1]]]);
  assert.match(citeste(r.org, K.ZILEI), new RegExp(`· Andreea Stan, adus din locul personal, discuția „Planul săptămânii” · spus de om: ${a.text.replace(/[.]/g, '\\.')}\\n$`));
  const inch = caOm('andreea', () => c.executa(r.personal, 'tinde.inchide', { nume: [b.nume] }, ANDREEA));
  assert.deepStrictEqual([inch.tinDe.ce, inch.tinDe.organizatii], ['inchide', []]);
  assert.doesNotMatch(citeste(r.org, K.ZILEI), new RegExp(b.text.slice(0, 20)));
  // cele din zilele trecute, toate deodată
  const vechi = caOm('andreea', () => c.executa(r.personal, 'tinde.inchide', { toate: true, organizatie: 'delta', din: 'vechi' }, ANDREEA));
  assert.strictEqual(vechi.tinDe.alese.length, 4);
  assert.deepStrictEqual(TD.lista(r.personal, { deLa: AZI }).organizatii.map((o) => [o.noi.length, o.vechi.length]), [[1, 0]]);
  // altundeva sau altcineva: interzis; fără ce: validare
  const inOrg = caOm('andreea', () => c.executa(r.org, 'tinde.du', { toate: true }, ANDREEA));
  assert.deepStrictEqual([inOrg.eroare.cod, inOrg.eroare.camp], ['interzis', 'operatie']);
  const altul = caOm('andreea', () => c.executa(r.personal, 'tinde.du', { toate: true }, SERGIU));
  assert.deepStrictEqual([altul.eroare.cod, altul.eroare.camp], ['interzis', 'de']);
  const nimic = caOm('andreea', () => c.executa(r.personal, 'tinde.du', {}, ANDREEA));
  assert.deepStrictEqual([nimic.eroare.cod, nimic.eroare.camp], ['validare', 'nume']);
  const gresit = caOm('andreea', () => c.executa(r.personal, 'tinde.du', { toate: true, din: 'azi' }, ANDREEA));
  assert.deepStrictEqual([gresit.eroare.cod, gresit.eroare.camp], ['validare', 'din']);
});

test('serverul: memoria organizației și rândurile de dimineață, la cerere, cu cheia paginii; o operație nouă trece prin aceeași poartă', async () => {
  const r = await delta();
  const { creeazaServer } = require('../nucleu/server-interfata');
  const s = creeazaServer({ loc: r.org, port: 0, om: 'sergiu' });
  const url = (await s.porneste()).replace(/\/$/, '');
  try {
    const pagina = await (await fetch(`${url}/`)).text();
    const cheie = /name="founderos-cheie" content="([a-f0-9]+)"/.exec(pagina)[1];
    const cere = (cale, o = {}) => fetch(`${url}${cale}`, { ...o, headers: { 'x-cheie': cheie, 'Content-Type': 'application/json' } }).then(async (x) => ({ cod: x.status, json: await x.json() }));
    const m = await cere('/server/memoria-organizatiei');
    assert.deepStrictEqual([m.cod, forma.verificaMemorieOrganizatie(m.json)], [200, []]);
    const d = await cere('/server/dimineata');
    assert.deepStrictEqual([d.cod, d.json.om.id, d.json.n.deInchis], [200, 'sergiu', 3]);
    assert.strictEqual((await fetch(`${url}/server/dimineata`)).status, 403, 'fără cheie, nimic');
    const t = await cere('/contract/operatie/tinde.du', { method: 'POST', body: JSON.stringify({ toate: true }) });
    assert.deepStrictEqual([t.cod, t.json.eroare.cod], [403, 'interzis'], '„Țin de” nu e al organizației');
  } finally { await s.opreste(); }
});
