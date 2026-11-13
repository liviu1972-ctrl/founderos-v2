'use strict';
// Pachetul 22: același câmp schimbat de doi oameni pe calculatoare diferite. La sincronizare rămâne varianta mai nouă
// (ca înainte), fără oprire și fără task de împăcare, iar celui înlocuit i se scrie în element un rând, cu valoarea
// lui. Rândul apare la „Te așteaptă” (contractul 1.3) și la pornirea sesiunii lui, până îl vede. La fel la proiect,
// livrabil și observație, care înainte rămâneau ca două variante alăturate.
const temp = require('./temp');
const parinti = require('./parinti');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const { sincronizeaza } = require('../nucleu/sincronizare');
const taskuri = require('../nucleu/taskuri');
const proiecte = require('../nucleu/proiecte');
const jurnal = require('../nucleu/jurnal');
const C = require('../nucleu/contract');
const inlocuiri = require('../nucleu/inlocuiri');
const unireAntet = require('../nucleu/unire-antet');

const g = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: 'pipe' }).toString();
const MEMBRI = 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: teodora\n    nume: Teodora Lungu\n    nivel: standard\n';

// Locul pe „GitHub”, clonat de Liviu (A) și de Teodora (B), fiecare cu numele lui Git.
function doiOameni() {
  const dir = temp('founderos-inlocuiri-');
  const remote = path.join(dir, 'github.git');
  g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const a = path.join(dir, 'liviu');
  fs.mkdirSync(a);
  g(a, 'init', '-q', '-b', 'main');
  g(a, 'config', 'user.name', 'Liviu'); g(a, 'config', 'user.email', 'l@example.com');
  fs.writeFileSync(path.join(a, 'loc.yaml'), 'id: orion\nnume: "Orion"\nfel: organizatie\nlimba: ro\n');
  fs.writeFileSync(path.join(a, 'membri.yaml'), MEMBRI);
  parinti(a);
  const T = taskuri.creeaza(a, { titlu: 'Fișa de tipar', responsabil: 'om:liviu', termen: '2026-11-20' }, { de: 'om:liviu' });
  proiecte.creeazaProiect(a, { titlu: 'Mașina nouă', id: 'masina', responsabil: 'om:liviu', etape: ['alegere'] }, { de: 'om:liviu' });
  proiecte.creeazaLivrabil(a, 'masina', { titlu: 'Oferte', id: 'oferte', etapa: 'alegere', termen: '2026-12-01' }, { de: 'om:liviu' });
  const O = jurnal.adauga(a, { text: 'Hârtia vine târziu.', subiect: 'hartie' }, { de: 'om:liviu' });
  g(a, 'add', '-A'); g(a, 'commit', '-q', '-m', 'început');
  g(a, 'remote', 'add', 'origin', remote); g(a, 'push', '-q', '-u', 'origin', 'main');
  const b = path.join(dir, 'teodora');
  g(dir, 'clone', '-q', remote, b);
  g(b, 'config', 'user.name', 'Teodora Lungu'); g(b, 'config', 'user.email', 't@example.com');
  return { a, b, idT: T.id, idO: O.id };
}

test('același termen, schimbat de doi oameni: rămâne cel mai nou; celui înlocuit i se scrie rândul, fără variante și fără împăcare', (t) => {
  const { a, b, idT, idO } = doiOameni();
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-11-13T09:00:00Z') });
  // Liviu schimbă întâi (A), Teodora mai târziu (B); amândoi înainte să sincronizeze
  taskuri.modifica(a, idT, { versiune: 1, termen: '2026-11-25' }, { de: 'om:liviu' });
  proiecte.schimbaLivrabil(a, 'masina', 'oferte', { termen: '2026-12-05' }, { de: 'om:liviu' });
  jurnal.inchide(a, idO, { urmare: 'nimic' }, { de: 'om:liviu' });
  t.mock.timers.setTime(new Date('2026-11-13T09:30:00Z').getTime());
  taskuri.modifica(b, idT, { versiune: 1, termen: '2026-11-22' }, { de: 'om:teodora' });
  proiecte.schimbaLivrabil(b, 'masina', 'oferte', { termen: '2026-12-03' }, { de: 'om:teodora' });
  jurnal.inchide(b, idO, { urmare: 'task', legatura: idT }, { de: 'om:teodora' });
  t.mock.timers.reset();
  assert.strictEqual(sincronizeaza(b, { om: 'teodora' }).rezultat, 'sincronizat');
  // Liviu sincronizează al doilea: varianta lui e mai veche, deci el e înlocuitul
  const r = sincronizeaza(a, { om: 'liviu' });
  assert.strictEqual(r.rezultat, 'sincronizat');
  assert.deepStrictEqual(r.variante, [], 'nicio variantă alăturată, deci niciun task de împăcare');
  assert.strictEqual(r.unite.length, 3);
  // proba 22: raportul de pornire numește livrabilul cu titlul lui, nu cu calea
  assert.deepStrictEqual(r.unite.map((u) => u.titlu).sort(), ['Fișa de tipar', 'Hârtia vine târziu.', 'Oferte'].sort());

  const T = taskuri.gaseste(a, idT);
  assert.strictEqual(T.termen, '2026-11-22');
  const [x] = inlocuiri.dinTask(T.istoric);
  assert.deepStrictEqual({ ...x, id: null, la: null }, { id: null, la: null, camp: 'termenul', valoare: '2026-11-25', pentru: 'om:liviu', inlocuitDe: 'om:teodora', vazuta: null });

  const inst = C.instantaneu(a, { om: 'liviu', tot: true });
  const pentruLiviu = inlocuiri.nevazute(inst.elemente, 'liviu');
  assert.deepStrictEqual(pentruLiviu.map((y) => [y.element.cheie, y.inlocuire.camp, y.inlocuire.valoare]).sort(), [
    [`observatie:${idO}`, 'starea', 'inchisa, nimic'].map(String),
    [`task:${idT}`, 'termenul', '2026-11-25'],
    ['livrabil:masina/oferte', 'termenul', '2026-12-05'],
  ].sort());
  assert.match(pentruLiviu.find((y) => y.element.tip === 'task').inlocuire.text, /^Schimbarea ta la „termenul” a fost înlocuită de Teodora Lungu\. Valoarea ta era: 2026-11-25$/);
  assert.deepStrictEqual(inlocuiri.nevazute(inst.elemente, 'teodora'), [], 'cel a cărui schimbare a rămas nu are nimic de văzut');
  assert.deepStrictEqual(C.instantaneu(a, { om: 'liviu', tot: true }).elemente.find((e) => e.cheie === 'livrabil:masina/oferte').stare, 'de_facut');

  // „Am văzut” din pagină, pe task; doar Liviu îl poate marca
  const idInl = x.id;
  assert.strictEqual(C.executa(a, 'inlocuire.vazuta', { cheie: `task:${idT}`, id: idInl }, { de: 'om:teodora' }).eroare.cod, 'interzis');
  assert.ok(!C.executa(a, 'inlocuire.vazuta', { cheie: `task:${idT}`, id: idInl }, { de: 'om:liviu' }).eroare);
  assert.ok(inlocuiri.dinTask(taskuri.gaseste(a, idT).istoric)[0].vazuta);

  // la pornirea sesiunii lui: restul se spun o dată și se marchează văzute
  const { raportInlocuiri } = require('../adaptoare/claude/hook');
  const raport = raportInlocuiri(a, { om: 'liviu' });
  assert.match(raport, /livrabil:masina\/oferte/);
  assert.match(raport, /înlocuită de Teodora Lungu/);
  assert.doesNotMatch(raport, /task:/, 'cel văzut în pagină nu se mai spune');
  assert.strictEqual(raportInlocuiri(a, { om: 'liviu' }), '', 'a doua pornire nu le mai spune');

  // după sincronizare, la Teodora e la fel, iar rândurile văzute rămân văzute
  assert.strictEqual(sincronizeaza(a, { om: 'liviu' }).rezultat, 'sincronizat');
  sincronizeaza(b, { om: 'teodora' });
  assert.deepStrictEqual(inlocuiri.nevazute(C.instantaneu(b, { om: 'liviu', tot: true }).elemente, 'liviu'), []);
});

test('unirea antetului: schimbările din locuri diferite rămân toate; textul de sub antet se unește ca un câmp; un text străin întoarce null', () => {
  const baza = '---\ntip: proiect\nid: masina\nversiune: 2\ntitlu: "Mașina nouă"\nresponsabil: om:liviu\nstare: activ\nmodificat_la: "2026-11-13T08:00:00Z"\n---\n\n## Obiectiv\n\nO mașină.\n';
  const a = baza.replace('responsabil: om:liviu', 'responsabil: om:teodora').replace('versiune: 2', 'versiune: 3').replace('08:00', '09:00');
  const gh = baza.replace('O mașină.', 'O mașină de tipar nouă.').replace('versiune: 2', 'versiune: 3').replace('08:00', '09:10');
  const r = unireAntet.uneste({ baza, a, g: gh, oameni: { a: 'liviu', g: 'teodora' } });
  assert.deepStrictEqual(r.suprapuneri, []);
  assert.match(r.text, /responsabil: "?om:teodora"?/);
  assert.match(r.text, /O mașină de tipar nouă\./);
  assert.match(r.text, /versiune: 4/);
  assert.doesNotMatch(r.text, /inlocuiri/);
  // textul schimbat în ambele: rămâne cel mai nou, cu rândul pentru celălalt
  const a2 = baza.replace('O mașină.', 'O mașină, până în martie.').replace('08:00', '09:20');
  const r2 = unireAntet.uneste({ baza, a: a2, g: gh, oameni: { a: 'liviu', g: 'teodora' } });
  assert.deepStrictEqual(r2.suprapuneri, [{ unde: 'textul', pierde: 'github' }]);
  assert.match(r2.text, /până în martie/);
  assert.match(r2.text, /pentru: "?om:teodora"?/);
  assert.strictEqual(unireAntet.uneste({ baza, a: 'nu e antet', g: gh }), null);
  assert.strictEqual(unireAntet.uneste({ baza, a: baza.replace('id: masina', 'id: alta'), g: gh }), null);
});
