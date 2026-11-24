'use strict';
// Somnul organizației (docs/memoria-organizatiei.md §4, §5, §7, §8; pachetul P4): lotul fără agent, faptul pe pagina
// cunoașterii, hotărârea, nota discuției, contrazicerea între doi oameni și închiderea ei aplicată, regula spusă de cine
// nu răspunde de ea, taskul doar cu om și termen. Scenariile 1, 2 și 3 din §14, cu model fals. Organizația Delta și
// oamenii ei sunt inventați.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const somn = require('../nucleu/somn');
const C = require('../nucleu/caiet');
const K = require('../nucleu/cunoastere');
const H = require('../nucleu/decizii');
const J = require('../nucleu/jurnal');
const note = require('../nucleu/note');
const { cauta } = require('../nucleu/memorie');
const { conversatia } = require('./memoria-exemplu');

const OAMENI = [['ilinca', 'Ilinca Marin', 'admin'], ['luciana', 'Luciana Pop', 'membru'], ['andreea', 'Andreea Ionescu', 'membru']];
const REGULI = '# Regulile organizației\n\n- Nicio ofertă nu pleacă fără prețul verificat.\n';

// Organizația Delta: Ilinca e administratoarea agenților (deci responsabilul organizației); `roluri`: id → titular.
function delta({ oameni = OAMENI, roluri = {}, taskuri = false } = {}) {
  const d = temp('fos-somn-org-');
  const scrie = (rel, t) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), t); };
  scrie('loc.yaml', 'id: delta\nnume: Delta\nfel: organizatie\nadmin_agenti: ilinca\n');
  scrie('membri.yaml', `membri:\n${oameni.map(([id, n, nivel]) => `  - id: ${id}\n    nume: ${n}\n    nivel: ${nivel}\n`).join('')}`);
  scrie('reguli.md', REGULI);
  scrie('memorie/stare.md', '# Starea locului\n');
  for (const [id, titular] of Object.entries(roluri)) scrie(`roluri/${id}/fisa.md`, `---\nid: ${id}\npersonaj: "Nog"\ntitular: ${titular}\n---\n\n# Nog\n`);
  fs.mkdirSync(path.join(d, 'jurnal-operational'), { recursive: true });
  if (taskuri) fs.mkdirSync(path.join(d, 'taskuri'), { recursive: true });
  return d;
}

const NUME = Object.fromEntries(OAMENI.map(([id, n]) => [id, n]));
// O discuție a unui om din Delta, fără agent (sau cu agentul dat).
const disc = (d, nume, om, mesaje, { zi = '2026-11-23', agent = null } = {}) => conversatia(d, nume, { zi, om, numeOm: NUME[om], titlu: nume, mesaje, agent });

function model(raspunde) {
  const apeluri = [];
  const m = async (a) => { apeluri.push(a); return a.fel === 'extragere' ? { candidati: raspunde(a, apeluri) } : { generale: [] }; };
  m.apeluri = apeluri;
  return m;
}
const fara = () => model(() => { throw new Error('modelul nu trebuia chemat'); });
const cand = (o) => ({ fel: 'fapt', provenienta: 'spus de om', temei: 'omul', ...o });
const citeste = (d, rel) => { try { return fs.readFileSync(path.join(d, rel), 'utf8'); } catch { return null; } };
const notaSomnului = (d, zi) => citeste(d, `memorie/somn/${zi}.md`) || '';
const pagina = (d, p) => C.citesteParte(d, K.RADACINA, p).note;
const numele = (a, inceput) => (new RegExp(`^- (n-[a-z0-9]+)(?: \\([^)]*\\))?: ${inceput}`, 'm').exec(a.text) || [])[1];
const instantaneu = (d) => {
  const out = {};
  const umbla = (rel) => { for (const e of fs.readdirSync(path.join(d, rel), { withFileTypes: true })) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) umbla(r); else out[r] = fs.readFileSync(path.join(d, r), 'utf8'); } };
  umbla('');
  return out;
};

test('faptul din treacăt (§14, scenariul 1), într-o organizație fără agent: doi oameni în același lot; pagina nouă, cu proprietar și termen; nota discuției; somnul rulat a doua oară nu schimbă nimic', async () => {
  const d = delta();
  const c1 = disc(d, 'lumina', 'luciana', [['om', 'Să știți: Lumina plătește mereu la 30 de zile.'], ['model', 'Am reținut.']]);
  const c2 = disc(d, 'tipar', 'andreea', [['om', 'Tiparul mare îl facem doar la Cluj, nu la București.'], ['model', 'Bine.']]);
  assert.strictEqual(somn.areCeva(d), true);
  assert.strictEqual(require('../nucleu/somn-ritm').deLucru(d).are, true, 'ceasul vede lotul organizației');
  const m = model(() => [
    cand({ text: 'Lumina plătește facturile la 30 de zile.', vorbe: '„Lumina plătește mereu la 30 de zile”', tema: 'clienti', conversatia: c1 }),
    cand({ text: 'Tiparul mare se face doar la Cluj.', vorbe: '„Tiparul mare îl facem doar la Cluj”', tema: 'productie', conversatia: c2 }),
    cand({ fel: 'nota-discutiei', text: 'Plata Luminii', titlu: 'Plata Luminii', provenienta: 'dedus de model', temei: 'lucru', conversatia: c1, randuri: ['Ce s-a făcut: Luciana a spus termenul de plată al Luminii.', 'Ce s-a hotărât: nimic.', 'Ce a rămas: nimic deschis.'] }),
    cand({ fel: 'nota-discutiei', text: 'Tiparul mare', titlu: 'Tiparul mare', provenienta: 'dedus de model', temei: 'lucru', conversatia: c2, randuri: ['Ce s-a făcut: Andreea a spus unde se face tiparul mare.', 'Ce s-a hotărât: doar la Cluj.', 'De unde se continuă: nimic.'] }),
    cand({ fel: 'preferinta', text: 'Luciana vrea mesajele scurte.', titlu: 'Scurt', conversatia: c1, vorbe: '„Să știți”' }),
  ]);
  const r = await somn.ruleaza(d, { cheama: m, azi: '2026-11-24' });
  assert.strictEqual(r.eroare, null);
  assert.deepStrictEqual([r.loturi.asezate, r.adaugate, r.neasezate], [1, 4, 1]);
  const a = m.apeluri[0];
  assert.match(a.text, /^Lotul organizației: discuțiile fără agent din organizația „Delta”/);
  assert.match(a.text, /Organizația are 3 oameni: Ilinca Marin, Luciana Pop, Andreea Ionescu\./);
  assert.match(a.text, /conversația: memorie\/conversatii\/2026\/11\/2026-11-23-lumina\.md · om · 2026-11-23 · omul: Luciana Pop · fără notă\n/);
  assert.match(a.text, /· omul: Andreea Ionescu · fără notă\n/, 'doi oameni în același lot, fiecare numit');
  assert.match(a.instructiuni, /Într-o organizație/);
  assert.match(a.instructiuni, /„nota-discutiei”/);

  // pagina nouă: proprietarul e responsabilul organizației (discuția n-are rol), verificare trimestrială
  const clienti = citeste(d, 'cunoastere/clienti.md');
  assert.match(clienti, /^---\ntitlu: "Clienti"\nproprietar: om:ilinca\nse_verifica: trimestrial\nverificat_la: 2026-11-24\n---\n\n# Clienti\n/);
  assert.match(clienti, /\n- 2026-11-23 · Luciana Pop, discuția „lumina” · spus de om: Lumina plătește facturile la 30 de zile\. `n-[a-z0-9]+ ×1 2026-11-23`\n/);
  assert.deepStrictEqual(K.pagini(d), ['clienti', 'productie']);
  assert.match(citeste(d, 'cunoastere/cuprins.md'), /- Clienti \(`cunoastere\/clienti\.md`\): o notă, proprietar om:ilinca, verificată la 2026-11-24\n/);
  // nota discuției, cu conversația ei: data viitoare discuția are notă
  const sesiuni = fs.readdirSync(path.join(d, 'memorie/sesiuni')).sort();
  assert.deepStrictEqual(sesiuni, ['2026-11-23-plata-luminii.md', '2026-11-23-tiparul-mare.md']);
  assert.match(citeste(d, 'memorie/sesiuni/2026-11-23-plata-luminii.md'), /^---\nconversatia: "memorie\/conversatii\/2026\/11\/2026-11-23-lumina\.md"\ndata: "2026-11-23"\nom: "om:luciana"\nscrisa_de: somn\n---\n\n# Plata Luminii\n\nNota discuției „lumina”, cu Luciana Pop, scrisă de somn: discuția nu avea notă\.\n\n- Ce s-a făcut: /);
  assert.ok(require('../nucleu/sursa-somnului').conversatiiCuNota(d).has(c1));
  // nimic despre oameni; regulamentul neatins
  assert.match(notaSomnului(d, '2026-11-24'), /\*\*neașezat\*\*: „Luciana vrea mesajele scurte\.” · ține de om/);
  assert.strictEqual(citeste(d, 'reguli.md'), REGULI);
  assert.match(notaSomnului(d, '2026-11-24'), /^## organizatie · \d\d:\d\d, lotul 1$/m);

  // a doua zi, sesiunea Andreei îl găsește
  const g = cauta(d, 'cum plătește Lumina');
  assert.strictEqual(g.rezultate[0].fisier, 'cunoastere/clienti.md');

  // somnul rulat a doua oară nu schimbă nimic
  const inainte = instantaneu(d);
  const r2 = await somn.ruleaza(d, { cheama: fara(), azi: '2026-11-24' });
  assert.strictEqual(r2.nimic, true);
  assert.deepStrictEqual(instantaneu(d), inainte);
});

test('notele zilei ale locului: o notă „verificat în sursă” despre un fapt existent îl întărește și reînnoiește termenul paginii; faptul retras iese din față și din căutare', async () => {
  const d = delta();
  const c1 = disc(d, 'lumina', 'luciana', [['om', 'Lumina plătește mereu la 30 de zile.'], ['model', 'Bine.']]);
  await somn.ruleaza(d, { cheama: model(() => [cand({ text: 'Lumina plătește facturile la 30 de zile.', vorbe: '„Lumina plătește mereu la 30 de zile”', tema: 'clienti', conversatia: c1 })]), azi: '2026-06-02' });
  const [n] = pagina(d, 'clienti');
  assert.strictEqual(K.veche(d, 'clienti', '2026-11-24'), true, 'trecută de termen');

  // ziua, un agent verifică faptul în sursă și scrie în notele zilei ale locului
  fs.writeFileSync(path.join(d, K.ZILEI), `${K.RADACINA.cap('zilei').join('\n')}\n\n- 2026-11-24 · factura Luminii din Drive · verificat în sursă: Lumina plătește la 30 de zile.\n`);
  assert.strictEqual(somn.areCeva(d), true, 'notele zilei ale locului sunt de lucru, fără conversații noi');
  const m = model((a) => {
    assert.match(a.text, /## Notele zilei ale locului de așezat \(`cunoastere\/notele-zilei\.md`\)\n\n- z-1: 2026-11-24 · factura Luminii din Drive/);
    return [cand({ text: 'la fel', aceeasi_cu: numele(a, 'Lumina plătește'), provenienta: 'verificat în sursă', temei: 'lucru', din_zilei: 'z-1' })];
  });
  const r = await somn.ruleaza(d, { cheama: m, azi: '2026-11-25' });
  assert.deepStrictEqual([r.intarite, m.apeluri.length], [1, 1]);
  assert.deepStrictEqual([pagina(d, 'clienti')[0].nume, pagina(d, 'clienti')[0].intariri], [n.nume, 2]);
  assert.strictEqual(K.antet(d, 'clienti').verificatLa, '2026-11-24');
  assert.strictEqual(K.veche(d, 'clienti', '2026-11-25'), false);
  assert.strictEqual(C.citesteParte(d, K.RADACINA, 'zilei').note.length, 0, 'notele zilei s-au golit');
  assert.match(citeste(d, K.ZILEI), /^# Notele zilei ale locului\n/, 'antetul rămâne');

  // un fapt la care s-a renunțat: retras, cu data, în istoricul cunoașterii; căutarea obișnuită nu-l mai arată
  const c2 = disc(d, 'lumina-2', 'luciana', [['om', 'Lumina nu mai e clientul nostru, a plecat la alții.'], ['model', 'Notat.']], { zi: '2026-11-25' });
  await somn.ruleaza(d, { cheama: model((a) => [cand({ text: 'Lumina nu mai e clientă.', vorbe: '„Lumina nu mai e clientul nostru”', retrage: [numele(a, 'Lumina plătește')], conversatia: c2 })]), azi: '2026-11-26' });
  assert.deepStrictEqual(pagina(d, 'clienti'), []);
  const ist = C.citesteParte(d, K.RADACINA, 'istoric/2026').note;
  assert.deepStrictEqual(ist.map((x) => [x.nume, x.alte]), [[n.nume, ['retras 2026-11-26']]]);
  const g = cauta(d, 'Lumina plătește 30 zile');
  assert.ok(!g.rezultate.some((x) => x.fisier.startsWith('cunoastere/')), 'retras: nu se arată');
  assert.ok(g.retrase >= 1);
});

test('doi oameni, două vorbe (§14, scenariul 2): rămân amândouă și apare o observație la responsabil, cu vorbele, alegerile și recomandarea doar cu sprijin în memorie; adunată pe subiect; închiderea se aplică la somnul următor', async () => {
  const d = delta();
  const c1 = disc(d, 'oferta-a', 'luciana', [['om', 'Ofertele le trimitem în PDF, întotdeauna.'], ['model', 'Bine.']], { zi: '2026-11-20' });
  await somn.ruleaza(d, { cheama: model(() => [cand({ text: 'Ofertele se trimit în PDF.', vorbe: '„Ofertele le trimitem în PDF”', tema: 'oferte', conversatia: c1 })]), azi: '2026-11-21' });
  const [luc] = pagina(d, 'oferte');

  const c2 = disc(d, 'oferta-b', 'andreea', [['om', 'Ofertele le trimitem în Word, să le poată schimba clientul.'], ['model', 'Bine.']], { zi: '2026-11-21' });
  const m2 = model((a) => {
    assert.match(a.text, new RegExp(`- ${luc.nume} \\(Luciana Pop\\): Ofertele se trimit în PDF\\.`), 'nota își arată omul');
    return [cand({ text: 'Ofertele se trimit în Word.', vorbe: '„Ofertele le trimitem în Word”', inlocuieste: [luc.nume], conversatia: c2, recomandare: 'veche', motiv: 'așa e de obicei', sprijin: 'n-zzzz' })];
  });
  await somn.ruleaza(d, { cheama: m2, azi: '2026-11-22' });
  const dupa2 = pagina(d, 'oferte');
  assert.deepStrictEqual(dupa2.map((x) => x.text), ['Ofertele se trimit în PDF.', 'Ofertele se trimit în Word.'], 'rămân amândouă');
  const and = dupa2[1];
  let [o] = J.lista(d);
  assert.deepStrictEqual([o.de, o.despre, o.stare, o.fel], ['sistem', null, 'noua', 'problema']);
  assert.deepStrictEqual(o.vorbe, [{ om: 'luciana', text: 'Ofertele le trimitem în PDF' }, { om: 'andreea', text: 'Ofertele le trimitem în Word' }]);
  assert.deepStrictEqual(o.alegeri, ['rămâne ce a spus Luciana', 'rămâne ce a spus Andreea', somn.AMANDOUA]);
  assert.strictEqual(o.recomandare, null, 'fără sprijin în memorie, fără recomandare');
  assert.match(o.text, new RegExp(`\`${luc.nume}\` \\(om:luciana\\) · \`${and.nume}\` \\(om:andreea\\)`));
  assert.strictEqual(J.cine(d, o).seOcupa.om, 'ilinca', 'la responsabilul cel mai apropiat: al organizației');
  assert.match(notaSomnului(d, '2026-11-22'), /recomandarea pentru „oferte” n-are sprijin în memorie/);

  // o nouă contrazicere pe același subiect se adaugă la observația deschisă; recomandarea, sprijinită pe o notă
  const c3 = disc(d, 'oferta-c', 'andreea', [['om', 'Ofertele mari le trimitem tot în Word.'], ['model', 'Bine.']], { zi: '2026-11-22' });
  await somn.ruleaza(d, { cheama: model(() => [cand({ text: 'Ofertele mari se trimit în Word.', vorbe: '„Ofertele mari le trimitem tot în Word”', inlocuieste: [luc.nume], conversatia: c3, recomandare: 'veche', motiv: 'regula prețului verificat cere PDF', sprijin: 'reguli.md' })]), azi: '2026-11-23' });
  assert.strictEqual(J.lista(d).length, 1, 'o singură observație pe subiect');
  [o] = J.lista(d);
  assert.strictEqual(o.adaugari.length, 1);
  assert.strictEqual(o.recomandare, 'rămâne ce a spus Luciana');
  assert.match(o.motiv, /regula prețului verificat cere PDF \(reguli\.md\)/);
  assert.strictEqual(pagina(d, 'oferte').length, 3);

  // Ilinca închide cu un cuvânt; somnul următor aplică alegerea, fără model
  J.inchide(d, o.id, { alegere: '1' }, { de: 'om:ilinca' });
  assert.strictEqual(somn.areCeva(d), true, 'o închidere de aplicat e de lucru');
  const r = await somn.ruleaza(d, { cheama: fara(), azi: '2026-11-24' });
  assert.strictEqual(r.eroare, null);
  assert.deepStrictEqual(pagina(d, 'oferte').map((x) => x.nume), [luc.nume], 'rămâne vorba aleasă');
  assert.deepStrictEqual(C.citesteParte(d, K.RADACINA, 'istoric/2026').note.map((x) => x.text).sort(), ['Ofertele mari se trimit în Word.', 'Ofertele se trimit în Word.']);
  assert.match(notaSomnului(d, '2026-11-24'), /## organizatie · \d\d:\d\d, închiderile aplicate\n/);
  assert.match(notaSomnului(d, '2026-11-24'), new RegExp(`\\*\\*înlocuită\\*\\* \`${and.nume}\` de pe pagina „oferte” în istoricul cunoașterii 2026 \\(observația ${o.id}, închisă cu „rămâne ce a spus Luciana”`));
  const inainte = instantaneu(d);
  assert.strictEqual((await somn.ruleaza(d, { cheama: fara(), azi: '2026-11-24' })).nimic, true, 'aplicată o dată');
  assert.deepStrictEqual(instantaneu(d), inainte);
});

test('cine răspunde de lucru: rămâne vorba lui, iar celălalt e de anunțat; vorbele care se împacă rămân amândouă; o organizație cu un singur om nu are contraziceri', async () => {
  // Luciana e titulara rolului de vânzări (Nog): de meseria lui răspunde ea
  const d = delta({ roluri: { vanzari: 'luciana' } });
  const nog = { id: 'vanzari', semnatura: 'Nog' };
  const meserie = (o) => cand({ fel: 'meserie', tema: 'oferte', ...o });
  const c1 = disc(d, 'pdf', 'luciana', [['om', 'Nog, ofertele le faci în PDF.'], ['model', 'Bine.']], { zi: '2026-11-20', agent: nog });
  await somn.ruleaza(d, { cheama: model(() => [meserie({ text: 'Ofertele le fac în PDF.', vorbe: '„ofertele le faci în PDF”', conversatia: c1 })]), azi: '2026-11-21' });
  const [pdf] = C.citesteParte(d, 'vanzari', 'oferte').note;
  assert.match(pdf.sursa, /^Luciana Pop, discuția/);

  // Andreea spune altceva: rămâne vorba Lucianei, a Andreei nu se scrie, iar Andreea află dimineața
  const c2 = disc(d, 'word', 'andreea', [['om', 'Nog, ofertele le faci în Word de acum.'], ['model', 'Bine.']], { zi: '2026-11-21', agent: nog });
  await somn.ruleaza(d, { cheama: model(() => [meserie({ text: 'Ofertele le fac în Word.', vorbe: '„ofertele le faci în Word”', inlocuieste: [pdf.nume], conversatia: c2 })]), azi: '2026-11-22' });
  assert.deepStrictEqual(C.citesteParte(d, 'vanzari', 'oferte').note.map((x) => x.nume), [pdf.nume]);
  assert.deepStrictEqual(somn.deAnuntat(d, { de: '2026-11-22' }).map((x) => x.om), ['andreea']);
  assert.strictEqual(J.lista(d).length, 0, 'fără observație: unul răspunde de lucru');

  // invers: Andreea a spus întâi, Luciana o înlocuiește; Andreea e de anunțat
  const c3 = disc(d, 'email', 'andreea', [['om', 'Nog, facturile le trimiți pe email.'], ['model', 'Bine.']], { zi: '2026-11-22', agent: nog });
  await somn.ruleaza(d, { cheama: model(() => [meserie({ text: 'Facturile le trimit pe email.', vorbe: '„facturile le trimiți pe email”', tema: 'facturi', conversatia: c3 })]), azi: '2026-11-23' });
  const [email] = C.citesteParte(d, 'vanzari', 'facturi').note;
  const c4 = disc(d, 'posta', 'luciana', [['om', 'Nog, facturile le trimiți prin poștă.'], ['model', 'Bine.']], { zi: '2026-11-23', agent: nog });
  await somn.ruleaza(d, { cheama: model(() => [meserie({ text: 'Facturile le trimit prin poștă.', vorbe: '„facturile le trimiți prin poștă”', tema: 'facturi', inlocuieste: [email.nume], conversatia: c4 })]), azi: '2026-11-24' });
  assert.deepStrictEqual(C.citesteParte(d, 'vanzari', 'facturi').note.map((x) => x.text), ['Facturile le trimit prin poștă.']);
  assert.ok(C.citesteParte(d, 'vanzari', 'istoric/2026').note.some((x) => x.nume === email.nume));
  assert.deepStrictEqual(somn.deAnuntat(d, { de: '2026-11-24' }).map((x) => x.om), ['andreea']);

  // vorbele care se împacă (cazuri diferite): rămân amândouă, fără observație
  const c5 = disc(d, 'noi', 'andreea', [['om', 'Nog, pentru clienții noi faci ofertele în Word.'], ['model', 'Bine.']], { zi: '2026-11-24', agent: nog });
  await somn.ruleaza(d, { cheama: model(() => [meserie({ text: 'Ofertele pentru clienții noi le fac în Word.', vorbe: '„pentru clienții noi faci ofertele în Word”', inlocuieste: [pdf.nume], impacare: 'PDF de regulă, Word pentru clienții noi', conversatia: c5 })]), azi: '2026-11-25' });
  assert.deepStrictEqual(C.citesteParte(d, 'vanzari', 'oferte').note.map((x) => x.text), ['Ofertele le fac în PDF.', 'Ofertele pentru clienții noi le fac în Word.']);
  assert.strictEqual(J.lista(d).length, 0);

  // o organizație cu un singur om: el răspunde de toate, iar o vorbă nouă o înlocuiește pe cea veche, fără observație
  const s = delta({ oameni: [['ilinca', 'Ilinca Marin', 'admin']] });
  const s1 = disc(s, 'a', 'ilinca', [['om', 'Ofertele le trimitem în PDF.'], ['model', 'Bine.']], { zi: '2026-11-20' });
  await somn.ruleaza(s, { cheama: model(() => [cand({ text: 'Ofertele se trimit în PDF.', vorbe: '„Ofertele le trimitem în PDF”', tema: 'oferte', conversatia: s1 })]), azi: '2026-11-21' });
  const [v] = pagina(s, 'oferte');
  const s2 = disc(s, 'b', 'ilinca', [['om', 'M-am răzgândit: ofertele le trimitem în Word.'], ['model', 'Bine.']], { zi: '2026-11-21' });
  const rs = await somn.ruleaza(s, { cheama: model(() => [cand({ text: 'Ofertele se trimit în Word.', vorbe: '„ofertele le trimitem în Word”', inlocuieste: [v.nume], conversatia: s2 })]), azi: '2026-11-22' });
  assert.strictEqual(rs.inlocuite, 1);
  assert.deepStrictEqual(pagina(s, 'oferte').map((x) => x.text), ['Ofertele se trimit în Word.']);
  assert.deepStrictEqual(J.lista(s), [], 'nicio observație de contrazicere');
});

test('hotărârea (§14, scenariul 3): un fișier cu data, omul, vorbele lui și ce a schimbat; cea înlocuită primește „înlocuită de”; regulamentul e neatins; regula spusă de cine nu răspunde de ea e o observație', async () => {
  const d = delta();
  const c1 = disc(d, 'pdf', 'luciana', [['om', 'Am hotărât: de acum ofertele merg doar în PDF.'], ['model', 'Notat.']], { zi: '2026-11-20' });
  const r1 = await somn.ruleaza(d, { cheama: model(() => [
    cand({ fel: 'hotarare', text: 'Ofertele se trimit doar în PDF.', titlu: 'Ofertele merg doar în PDF', vorbe: '„de acum ofertele merg doar în PDF”', conversatia: c1 }),
    cand({ fel: 'hotarare', text: 'Ofertele au termen de o săptămână.', titlu: 'Termenul ofertelor', vorbe: '„ofertele au termen o săptămână”', conversatia: c1 }),
  ]), azi: '2026-11-21' });
  assert.deepStrictEqual([r1.adaugate, r1.respinse], [1, 1], 'fără vorbele omului găsite, nicio hotărâre');
  const [h] = H.lista(d);
  assert.strictEqual(h.id, '2026-11-20-ofertele-merg-doar-in-pdf');
  assert.strictEqual(citeste(d, `memorie/decizii/${h.fisier}`), [
    '---', 'tip: hotarare', 'titlu: "Ofertele merg doar în PDF"', 'data: "2026-11-20"', 'hotarat_de: "om:luciana"',
    `conversatia: "${c1}"`, 'scrisa_de: somn', '---', '', '# Ofertele merg doar în PDF', '',
    'Hotărât de Luciana Pop, pe 2026-11-20, în discuția „pdf”. Scrisă de somn, din vorbele omului.', '', '## Vorbele', '', '> de acum ofertele merg doar în PDF', '',
    '## Ce a schimbat', '', 'Ofertele se trimit doar în PDF.', '',
  ].join('\n'));
  assert.strictEqual(citeste(d, 'reguli.md'), REGULI, 'regulamentul neatins');

  // hotărârea nouă o înlocuiește pe cea veche, care primește `inlocuita_de`
  const c2 = disc(d, 'word', 'luciana', [['om', 'Revin: ofertele merg în PDF și în Word.'], ['model', 'Notat.']], { zi: '2026-11-21' });
  await somn.ruleaza(d, { cheama: model((a) => {
    assert.match(a.text, /### Hotărârile valabile \(memorie\/decizii\/\)\n\n- 2026-11-20-ofertele-merg-doar-in-pdf: Ofertele merg doar în PDF/);
    return [cand({ fel: 'hotarare', text: 'Ofertele se trimit în PDF și în Word.', titlu: 'Ofertele în PDF și Word', vorbe: '„ofertele merg în PDF și în Word”', inlocuieste: [h.id], conversatia: c2 })];
  }), azi: '2026-11-22' });
  const [vechea, noua] = H.lista(d);
  assert.deepStrictEqual([vechea.id, vechea.inlocuitaDe, noua.inlocuitaDe], [h.id, `${noua.id}.md`, null]);
  assert.match(citeste(d, `memorie/decizii/${noua.fisier}`), /^inlocuieste: "2026-11-20-ofertele-merg-doar-in-pdf\.md"$/m);
  const g = cauta(d, 'ofertele PDF Word');
  assert.strictEqual(g.rezultate[0].fisier, `memorie/decizii/${noua.fisier}`);

  // regula: spusă de Luciana, care nu răspunde de regulament, e o observație; spusă de Ilinca, e o hotărâre
  const c3 = disc(d, 'regula-l', 'luciana', [['om', 'Regula e: nicio ofertă nu pleacă vinerea.'], ['model', 'Notat.']], { zi: '2026-11-22' });
  const c4 = disc(d, 'regula-i', 'ilinca', [['om', 'Regula e: ofertele le semnează doar Ilinca.'], ['model', 'Notat.']], { zi: '2026-11-22' });
  await somn.ruleaza(d, { cheama: model(() => [
    cand({ fel: 'regula', text: 'Nicio ofertă nu pleacă vinerea.', vorbe: '„nicio ofertă nu pleacă vinerea”', conversatia: c3 }),
    cand({ fel: 'regula', text: 'Ofertele le semnează doar Ilinca.', vorbe: '„ofertele le semnează doar Ilinca”', conversatia: c4 }),
  ]), azi: '2026-11-23' });
  const [o] = J.lista(d);
  assert.deepStrictEqual([o.despre, o.vorbe], [null, [{ om: 'luciana', text: 'nicio ofertă nu pleacă vinerea' }]]);
  assert.match(o.text, /^Luciana Pop a spus o regulă: „nicio ofertă nu pleacă vinerea”\. De regulament răspunde ilinca/);
  assert.ok(H.lista(d).some((x) => x.titlu === 'Ofertele le semnează doar Ilinca.' && x.hotaratDe === 'om:ilinca'));
  assert.strictEqual(citeste(d, 'reguli.md'), REGULI);
});

test('taskul doar când omul a spus limpede cine și până când; altfel nimic, iar firul rămâne în nota discuției', async () => {
  const d = delta({ taskuri: true });
  const c = disc(d, 'tipar', 'luciana', [['om', 'Andreea trimite oferta la Lumina până vineri, 27. Și mai vedem cu tiparul.'], ['model', 'Bine.']]);
  const r = await somn.ruleaza(d, { cheama: model(() => [
    cand({ fel: 'de-rezolvat', text: 'Oferta pentru Lumina, de trimis.', cine: 'andreea', termen: '2026-11-27', vorbe: '„Andreea trimite oferta la Lumina până vineri”', conversatia: c }),
    cand({ fel: 'de-rezolvat', text: 'De văzut cu tiparul.', vorbe: '„mai vedem cu tiparul”', conversatia: c }),
    cand({ fel: 'de-rezolvat', text: 'Tiparul, de comandat.', cine: 'andreea', termen: '2026-11-30', provenienta: 'dedus de model', temei: 'lucru', conversatia: c }),
  ]), azi: '2026-11-24' });
  const T = require('../nucleu/taskuri').toate(d);
  assert.deepStrictEqual(T.map((t) => [t.titlu, t.responsabil, t.termen]), [['Oferta pentru Lumina, de trimis.', 'om:andreea', '2026-11-27']]);
  assert.strictEqual(r.adaugate, 1);
  const ns = notaSomnului(d, '2026-11-24');
  assert.match(ns, /fără task: „De văzut cu tiparul\.” \(omul n-a spus până când\); firul rămâne în nota discuției/);
  assert.match(ns, /fără task: „Tiparul, de comandat\.” \(nu l-a spus omul, cu vorbele lui\)/);
  assert.strictEqual(citeste(d, 'memorie/stare.md'), '# Starea locului\n', 'nimic în stare');
});

test('lotul căzut la mijloc în organizație: paginile, hotărârile și observațiile se desfac; semnul rămâne', async () => {
  const d = delta();
  // o hotărâre veche, pe care lotul ar înlocui-o
  const c0 = disc(d, 'vechi', 'luciana', [['om', 'Am hotărât: ofertele doar în Word.'], ['model', 'Bine.']], { zi: '2026-11-20' });
  await somn.ruleaza(d, { cheama: model(() => [cand({ fel: 'hotarare', text: 'Ofertele doar în Word.', titlu: 'Ofertele doar în Word', vorbe: '„ofertele doar în Word”', conversatia: c0 })]), azi: '2026-11-21' });
  const [veche] = H.lista(d);
  const c = disc(d, 'lumina', 'luciana', [['om', 'Lumina plătește la 30 de zile. Am hotărât: ofertele doar în PDF.'], ['model', 'Bine.']]);
  const inainte = instantaneu(d);
  // după ce a scris pagina, hotărârea și „înlocuită de”, lotul cade (un candidat care nu se poate citi)
  const r = await somn.ruleaza(d, { cheama: model(() => [
    cand({ text: 'Lumina plătește la 30 de zile.', vorbe: '„Lumina plătește la 30 de zile”', tema: 'clienti', conversatia: c }),
    cand({ fel: 'hotarare', text: 'Ofertele doar în PDF.', titlu: 'Ofertele doar în PDF', vorbe: '„ofertele doar în PDF”', inlocuieste: [veche.id], conversatia: c }),
    { get fel() { throw new Error('căzut la mijloc'); } },
  ]), azi: '2026-11-24' });
  assert.match(r.eroare, /lotul 1 \(organizația\) a căzut: căzut la mijloc/);
  const dupa = instantaneu(d);
  assert.deepStrictEqual(Object.keys(dupa).filter((k) => !k.startsWith('memorie/somn/')).sort(), Object.keys(inainte).filter((k) => !k.startsWith('memorie/somn/')).sort(), 'niciun fișier nou');
  for (const k of Object.keys(dupa)) if (!k.startsWith('memorie/somn/')) assert.strictEqual(dupa[k], inainte[k], k);
  assert.strictEqual(dupa['memorie/somn/semn.json'], inainte['memorie/somn/semn.json'], 'semnul rămâne pe loc');
  assert.strictEqual(H.lista(d)[0].inlocuitaDe, null);
  assert.ok(note.NUME.test(note.nume('2026-11-24', 'x')));
});
