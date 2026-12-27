'use strict';
// Gesturile pe diagramă (2.42.0, contractul 1.27; docs/diagrama-procesului.md, punctul 3; hotărârea lui Liviu, 19 dec.):
// trasă pe altă bandă, redenumită, adăugată la un „+”, scoasă. Ce se cere: fiecare gest scrie doar în copia din
// propunerea omului, niciodată în loc; benzile rămân în ordinea pe care o vedea omul; ce cere vorbire se refuză cu un
// mesaj și fără propunere goală; „Înapoi un pas” dă ultimul gest înapoi; propunerea făcută cu mouse-ul se păstrează ca
// oricare alta și lasă un model fără erori.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'liviu' });
process.env.FOUNDEROS_PROPUNERI = temp('fos-gesturi-');
process.env.FOUNDEROS_STARE = temp('fos-stare-gesturi-');
const Pr = require('../nucleu/propuneri');
const G = require('../nucleu/gesturi-diagrama');
const C = require('../nucleu/contract');
const model = require('../nucleu/model');
const forma = require('../contract/verifica');

const git = (loc, ...a) => execFileSync('git', ['-C', loc, ...a], { encoding: 'utf8' }).trim();
function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const D = 'operational/procese/contractare';
const PROCES = [
  '---',
  'id: contractare',
  'titlu: "Contractare client"',
  'rezultat: "contract semnat"    # ce urmărește',
  'din_afara: [{ id: client, titlu: "Clientul" }]',
  'activitati: [primire, calcul, oferta, semnare]',
  'subprocese:',
  '  - { id: negociere, titlu: "Negociere", responsabil: director, cand: "alt preț", activitati: [aprobare], apoi: calcul }',
  'faze:',
  '  - { id: pregatire, titlu: "Pregătire", activitati: [primire, calcul] }',
  'sfarsituri:',
  '  - { id: semnat, titlu: "Contract semnat", fel: rezultat }',
  '  - { id: pierdut, titlu: "Client pierdut", fel: fara-rezultat }',
  'nesigur:',
  '  - { la: "activitate:primire", parte: rol, intrebare: "Primește Andreea sau Cristina?" }',
  '---',
  '',
  'Procesul prin care un client ajunge la contract.',
  '',
].join('\n');
const act = (id, titlu, rol, inPlus = '') => `---\nid: ${id}\ntitlu: "${titlu}"\nrol: ${rol}   # cine face\nfel_de_lucru: asistat\n${inPlus}---\n\n## Pași\n\n- primul pas\n`;
const DECIZIE = 'asteapta: client\ndecizie:\n  intrebare: "Clientul acceptă oferta?"\n  ia: client\n  iesiri:\n    - { eticheta: "acceptă", duce: mai-departe }\n    - { eticheta: "alt preț", duce: "subproces:negociere" }\n    - { eticheta: "nu", duce: "sfarsit:pierdut" }\n';

// SalesONE în mic: trei roluri cu fișă (unul fără agent), un client din afară, un proces cu decizie, subproces și fază.
function locul() {
  const loc = temp('fos-gest-');
  scrie(loc, {
    'loc.yaml': 'id: salesmic\nnume: "Sales mic"\nfel: organizatie\nlimba: ro\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: madalina\n    nume: Mădălina\n    nivel: admin\n  - id: andreea\n    nume: Andreea\n    nivel: standard\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\npersonaj: "Uhura"\nfunctie: "Manager de cont"\ntitular: andreea\n---\n',
    'roluri/director/fisa.md': '---\nid: director\npersonaj: "Sisko"\nfunctie: "Director vânzări"\ntitular: madalina\n---\n',
    'roluri/operator/fisa.md': '---\nid: operator\nagent: false\nfunctie: "Operator comenzi"\ntitular: liviu\n---\n',
    [`${D}/proces.md`]: PROCES,
    [`${D}/activitati/primire.md`]: act('primire', 'Primirea cererii', 'vanzari'),
    [`${D}/activitati/calcul.md`]: act('calcul', 'Calculul prețului', 'vanzari'),
    [`${D}/activitati/oferta.md`]: act('oferta', 'Trimiterea ofertei', 'vanzari', DECIZIE),
    [`${D}/activitati/semnare.md`]: act('semnare', 'Semnarea contractului', 'director'),
    [`${D}/activitati/aprobare.md`]: act('aprobare', 'Aprobarea reducerii', 'director'),
  });
  git(loc, 'init', '-q', '-b', 'main');
  git(loc, 'add', '-A');
  git(loc, 'commit', '-q', '-m', 'început');
  return loc;
}
const copia = (loc, id, rel) => { const m = Pr.citeste(loc, 'liviu', id); const f = path.join(m.dir, 'model', ...`${D}/${rel}`.split('/')); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
const antet = (t) => require('../nucleu/yaml').frontmatter(t).date;
const refuz = (fn, re) => assert.throws(fn, (e) => { assert.match(e.message, re); return true; });
const BENZI = ['vanzari', 'director'];

test('trasă pe altă bandă: rolul se schimbă doar în copie; benzile rămân în ordinea văzută; legăturile rămân', () => {
  const loc = locul();
  const r = G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'muta', activitate: 'calcul', rol: 'director', benzi: BENZI });
  assert.match(r.propunere, Pr.ID_PROPUNERE);
  assert.strictEqual(r.rezumat, '„Calculul prețului” trece la Director vânzări.');
  assert.strictEqual(git(loc, 'status', '--porcelain'), '', 'locul nu se atinge');
  const a = copia(loc, r.propunere, 'activitati/calcul.md');
  assert.strictEqual(antet(a).rol, 'director');
  assert.ok(a.includes('titlu: "Calculul prețului"') && a.includes('## Pași\n\n- primul pas'), 'restul fișierului rămâne întocmai');
  const p = antet(copia(loc, r.propunere, 'proces.md'));
  assert.deepStrictEqual(p.activitati, ['primire', 'calcul', 'oferta', 'semnare'], 'ordinea activităților, deci legăturile, nu se schimbă');
  assert.deepStrictEqual(p.benzi, ['vanzari', 'director']);
  assert.ok(copia(loc, r.propunere, 'proces.md').includes('rezultat: "contract semnat"    # ce urmărește'), 'celelalte rânduri, cu comentariul lor, rămân');
  // al doilea gest, pe aceeași propunere, pe o bandă nouă: banda nouă vine la sfârșit
  const r2 = G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'muta', activitate: 'primire', rol: 'operator', benzi: BENZI });
  assert.strictEqual(r2.propunere, r.propunere);
  assert.deepStrictEqual(antet(copia(loc, r.propunere, 'proces.md')).benzi, ['vanzari', 'director', 'operator']);
  const [pr] = C.propunerile(loc, { om: 'liviu' }).propuneri;
  assert.strictEqual(pr.rezumat, '„Calculul prețului” trece la Director vânzări. „Primirea cererii” trece la Operator comenzi.');
  assert.deepStrictEqual(pr.erori, []);
  assert.deepStrictEqual(pr.elemente.find((e) => e.cheie === 'proces:contractare').campuri.benzi, ['vanzari', 'director', 'operator'], 'contractul 1.27 dă benzile');
  assert.deepStrictEqual(forma.verificaPropuneri(C.propunerile(loc, { om: 'liviu' })), []);
});

test('trasă: refuzurile spun de ce și nu lasă o propunere goală', () => {
  const loc = locul();
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'muta', activitate: 'calcul', rol: 'vanzari' }), /deja pe banda/);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'muta', activitate: 'calcul', rol: 'client' }), /nu e un rol al organizației/);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'muta', activitate: 'nimic', rol: 'director' }), /nu e în proces/);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'nu-e', fel: 'muta', activitate: 'calcul', rol: 'director' }), /Nu există procesul/);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'deseneaza' }), /„fel”/);
  assert.deepStrictEqual(Pr.aleOmului(loc, 'liviu'), [], 'niciun gest refuzat nu face propunere');
});

test('fără benzile paginii: ordinea în care apar rolurile, apoi banda nouă', () => {
  const loc = locul();
  const r = G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'muta', activitate: 'semnare', rol: 'operator' });
  assert.deepStrictEqual(antet(copia(loc, r.propunere, 'proces.md')).benzi, ['vanzari', 'director', 'operator']);
});

test('redenumită: doar titlul; același nume sau unul gol se refuză', () => {
  const loc = locul();
  const r = G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'redenumeste', activitate: 'primire', titlu: '  Primirea   comenzii ', benzi: BENZI });
  assert.strictEqual(antet(copia(loc, r.propunere, 'activitati/primire.md')).titlu, 'Primirea comenzii');
  assert.ok(copia(loc, r.propunere, 'activitati/primire.md').includes('rol: vanzari   # cine face'));
  assert.strictEqual(r.rezumat, '„Primirea cererii” se numește „Primirea comenzii”.');
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'redenumeste', activitate: 'primire', titlu: 'Primirea comenzii' }), /același/);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'redenumeste', activitate: 'primire', titlu: '   ' }), /Scrie numele/);
});

test('adăugată la „+”: după o activitate, prima, într-un subproces; id din nume, fără să se repete; manuală la un rol fără asistent', () => {
  const loc = locul();
  const r = G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'adauga', titlu: 'Verificarea stocului de cutii', rol: 'operator', unde: { sub: null, dupa: 'calcul' }, benzi: BENZI });
  assert.deepStrictEqual(antet(copia(loc, r.propunere, 'proces.md')).activitati, ['primire', 'calcul', 'verificarea-stocului-de-cutii', 'oferta', 'semnare']);
  assert.deepStrictEqual(antet(copia(loc, r.propunere, 'activitati/verificarea-stocului-de-cutii.md')), { id: 'verificarea-stocului-de-cutii', titlu: 'Verificarea stocului de cutii', rol: 'operator', fel_de_lucru: 'manual' });
  assert.deepStrictEqual(antet(copia(loc, r.propunere, 'proces.md')).benzi, ['vanzari', 'director', 'operator']);
  assert.strictEqual(r.rezumat, '„Verificarea stocului de cutii” e nouă, la Operator comenzi, după „Calculul prețului”.');
  // același nume încă o dată, la început: alt id
  G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'adauga', titlu: 'Verificarea stocului de cutii', rol: 'vanzari', unde: { dupa: null } });
  assert.deepStrictEqual(antet(copia(loc, r.propunere, 'proces.md')).activitati.slice(0, 2), ['verificarea-stocului-de-cutii-2', 'primire']);
  assert.strictEqual(antet(copia(loc, r.propunere, 'activitati/verificarea-stocului-de-cutii-2.md')).fel_de_lucru, undefined, 'la un rol cu asistent, felul implicit (asistat)');
  // în subproces, la început
  G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'adauga', titlu: 'Discuția cu clientul', rol: 'director', unde: { sub: 'negociere', dupa: null } });
  const s = antet(copia(loc, r.propunere, 'proces.md')).subprocese[0];
  assert.deepStrictEqual([s.id, s.activitati, s.apoi, s.titlu], ['negociere', ['discutia-cu-clientul', 'aprobare'], 'calcul', 'Negociere']);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'adauga', titlu: 'X', rol: 'vanzari', unde: { dupa: 'aprobare' } }), /printre activitățile principale/);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'adauga', titlu: 'X', rol: 'vanzari', unde: { sub: 'nu-e' } }), /Subprocesul/);
  const [pr] = C.propunerile(loc, { om: 'liviu' }).propuneri;
  assert.deepStrictEqual(pr.erori, [], 'modelul propus e fără erori');
});

test('adăugată între două activități ale aceleiași faze: intră și în fază, ca faza să rămână la rând (proba pe viu, 19 dec.)', () => {
  const loc = locul();
  const r = G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'adauga', titlu: 'Verificarea stocului', rol: 'operator', unde: { dupa: 'primire' }, benzi: BENZI });
  const p = antet(copia(loc, r.propunere, 'proces.md'));
  assert.deepStrictEqual([p.activitati, p.faze[0].activitati], [['primire', 'verificarea-stocului', 'calcul', 'oferta', 'semnare'], ['primire', 'verificarea-stocului', 'calcul']]);
  // după ultima din fază, rămâne în afara ei
  G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'adauga', titlu: 'Pregătirea ofertei', rol: 'vanzari', unde: { dupa: 'calcul' } });
  assert.deepStrictEqual(antet(copia(loc, r.propunere, 'proces.md')).faze[0].activitati, ['primire', 'verificarea-stocului', 'calcul']);
  const [pr] = C.propunerile(loc, { om: 'liviu' }).propuneri;
  assert.deepStrictEqual(pr.erori, [], 'modelul propus e fără erori');
});

test('scoasă: din listă și din fază și din ce a ghicit asistentul; întoarcerea unui subproces se cere; ce are decizie sau ține un subproces, vorbind', () => {
  const loc = locul();
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'sterge', activitate: 'oferta' }), /decizia „Clientul acceptă oferta\?”.*vorbind/);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'sterge', activitate: 'aprobare' }), /singura activitate a subprocesului „Negociere”/);
  const e = (() => { try { G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'sterge', activitate: 'calcul' }); } catch (x) { return x; } return null; })();
  assert.deepStrictEqual([e.camp, e.message], ['intoarcere', 'Subprocesul „Negociere” se întoarce la „Calculul prețului”. Spune unde se întoarce de acum.']);
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'sterge', activitate: 'calcul', intoarcere: 'calcul' }), /alta decât cea scoasă/);
  assert.deepStrictEqual(Pr.aleOmului(loc, 'liviu'), []);
  const r = G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'sterge', activitate: 'calcul', intoarcere: 'primire', benzi: BENZI });
  const p = antet(copia(loc, r.propunere, 'proces.md'));
  assert.deepStrictEqual(p.activitati, ['primire', 'oferta', 'semnare']);
  assert.strictEqual(p.subprocese[0].apoi, 'primire');
  assert.deepStrictEqual(p.faze[0].activitati, ['primire']);
  assert.strictEqual(copia(loc, r.propunere, 'activitati/calcul.md'), null);
  assert.ok(copia(loc, r.propunere, 'proces.md').includes('\nProcesul prin care un client ajunge la contract.\n'), 'corpul rămâne');
  // primirea: ultima din fază (faza dispare) și cu „?” al agentului (dispare și el)
  G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'sterge', activitate: 'primire', intoarcere: '' });
  const p2 = antet(copia(loc, r.propunere, 'proces.md'));
  assert.deepStrictEqual([p2.activitati, p2.faze, p2.nesigur, p2.subprocese[0].apoi], [['oferta', 'semnare'], undefined, undefined, undefined]);
  const [pr] = C.propunerile(loc, { om: 'liviu' }).propuneri;
  assert.deepStrictEqual(pr.erori, []);
  assert.deepStrictEqual(pr.schimbate, [`${D}/activitati/calcul.md`, `${D}/activitati/primire.md`, `${D}/proces.md`]);
  assert.strictEqual(git(loc, 'status', '--porcelain'), '');
});

test('scoasă: activitatea după care pornește un subproces se scoate vorbind', () => {
  const loc = locul();
  fs.writeFileSync(path.join(loc, D, 'proces.md'), PROCES.replace('apoi: calcul }', 'dupa: semnare }'));
  refuz(() => G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'sterge', activitate: 'semnare' }), /pornește după „Semnarea contractului”/);
});

test('„Înapoi un pas”: ultimul gest se dă înapoi, cu rândul propunerii; la capăt, refuz', () => {
  const loc = locul();
  const r = G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'muta', activitate: 'calcul', rol: 'director', benzi: BENZI });
  G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'sterge', activitate: 'semnare', benzi: BENZI });
  assert.strictEqual(copia(loc, r.propunere, 'activitati/semnare.md'), null);
  assert.deepStrictEqual(G.inapoi(loc, { om: 'liviu', propunere: r.propunere }), { propunere: r.propunere, pasi: 1 });
  assert.ok(copia(loc, r.propunere, 'activitati/semnare.md'));
  assert.deepStrictEqual(antet(copia(loc, r.propunere, 'proces.md')).activitati, ['primire', 'calcul', 'oferta', 'semnare']);
  assert.strictEqual(Pr.citeste(loc, 'liviu', r.propunere).rezumat, '„Calculul prețului” trece la Director vânzări.');
  G.inapoi(loc, { om: 'liviu', propunere: r.propunere });
  assert.strictEqual(antet(copia(loc, r.propunere, 'activitati/calcul.md')).rol, 'vanzari');
  assert.deepStrictEqual(Pr.schimbate(loc, Pr.citeste(loc, 'liviu', r.propunere)), [], 'înapoi de tot: propunerea nu mai schimbă nimic');
  refuz(() => G.inapoi(loc, { om: 'liviu', propunere: r.propunere }), /Nu mai e niciun gest/);
});

test('propunerea făcută cu mouse-ul se păstrează ca oricare: modelul e fără erori și diagrama are benzile', () => {
  const loc = locul();
  const r = G.aplica(loc, { om: 'liviu', proces: 'contractare', fel: 'muta', activitate: 'calcul', rol: 'director', benzi: BENZI });
  G.aplica(loc, { om: 'liviu', proces: 'contractare', propunere: r.propunere, fel: 'adauga', titlu: 'Verificarea stocului', rol: 'operator', unde: { dupa: 'calcul' }, benzi: BENZI });
  const p = Pr.pastreaza(loc, { om: 'liviu', id: r.propunere });
  assert.ok(p.comis);
  assert.deepStrictEqual(model.verifica(loc), []);
  const el = C.instantaneu(loc, { inchise: 0, om: 'liviu' }).elemente;
  assert.deepStrictEqual(el.find((e) => e.cheie === 'proces:contractare').campuri.benzi, ['vanzari', 'director', 'operator']);
  assert.strictEqual(el.find((e) => e.cheie === 'activitate:contractare/calcul').campuri.rol, 'director');
  assert.ok(el.some((e) => e.cheie === 'activitate:contractare/verificarea-stocului'));
});

test('cheia din antet: se schimbă doar blocul ei; una nouă se pune după cea cerută', () => {
  const t = '---\nid: x\nactivitati:\n  - a\n  - b\n# notă\nrol: y   # cine\n---\n\ncorp\n';
  assert.strictEqual(G.puneCheia(t, 'activitati', ['a', 'c']), '---\nid: x\nactivitati: [a, c]\n# notă\nrol: y   # cine\n---\n\ncorp\n');
  assert.strictEqual(G.puneCheia(t, 'benzi', ['r'], ['activitati']), '---\nid: x\nactivitati:\n  - a\n  - b\nbenzi: [r]\n# notă\nrol: y   # cine\n---\n\ncorp\n');
  assert.strictEqual(G.puneCheia(t, 'rol', undefined), '---\nid: x\nactivitati:\n  - a\n  - b\n# notă\n---\n\ncorp\n');
});
