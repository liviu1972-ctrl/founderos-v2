'use strict';
// Treapta de memorie (docs/memoria-agentilor.md §8): tabelul într-un singur loc, „medie” fără rând sau cu o valoare
// necunoscută, citită din fișă de hartă și verificată de `model.js verifica`, ca și `prin:` al unei activități.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const T = require('../nucleu/trepte');

test('tabelul din D §8: pe de rost, teme, ritmul somnului, modelul, căutarea în istoric', () => {
  const rand = (t) => { const m = T.margini(t); return [m.peDeRost, m.teme, m.ritm, m.zileIntreSomnuri, m.trecereDupaTipare, m.model, m.cautaInIstoric]; };
  assert.deepStrictEqual(rand('mica'), [10, 8, 'saptamanal', 7, false, 'ieftin', 'nu']);
  assert.deepStrictEqual(rand('medie'), [20, 12, 'zilnic', 1, false, 'ieftin', 'la-cerere']);
  assert.deepStrictEqual(rand('mare'), [40, 20, 'zilnic', 1, true, 'bun', 'singur']);
  const m = T.margini('mare');
  assert.deepStrictEqual([m.paginaTemei, m.noteleZilei, m.nota, m.sursa, m.extras, m.peDeRostLaPornire], [4000, 20, 240, 80, 800, 2200]); // 2.200: raportul 77, pornirea nu crește
  assert.throws(() => { T.TREPTE.mare.peDeRost = 1; }, 'marginile nu se schimbă din afară');
});

test('treapta lipsă sau necunoscută e „medie”; majusculele și diacriticele nu contează', () => {
  for (const v of [undefined, null, '', 'uriasa', 3]) assert.strictEqual(T.treapta(v), 'medie', String(v));
  assert.strictEqual(T.treapta('Mică'), 'mica');
  assert.strictEqual(T.cunoscuta('uriasa'), null);
  assert.strictEqual(T.clasaModelului('mare'), 'bun');
  assert.strictEqual(T.clasaModelului(), 'ieftin');
  assert.strictEqual(T.ceaMaiMare(['mica', 'mare', 'medie']), 'mare');
  assert.strictEqual(T.ceaMaiMare(['mica']), 'mica');
  assert.strictEqual(T.ceaMaiMare([]), 'medie');
});

const scrie = (loc, rel, text) => { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), text); };

function loc() {
  const l = temp('fos-trepte-');
  scrie(l, 'loc.yaml', 'id: proba\nnume: "Proba"\nfel: organizatie\nadmin_agenti: ana\n');
  scrie(l, 'membri.yaml', 'membri:\n  - id: ana\n    nume: "Ana"\n');
  scrie(l, 'roluri/vanzari/fisa.md', '---\nid: vanzari\npersonaj: "Quark"\nfunctie: "Vânzări"\ntitular: ana\nmemorie: mare\n---\n# Quark\n');
  scrie(l, 'roluri/birou/fisa.md', '---\nid: birou\npersonaj: "Odo"\nfunctie: "Birou"\ntitular: ana\n---\n# Odo\n');
  scrie(l, 'roluri/arhiva/fisa.md', '---\nid: arhiva\npersonaj: "Rom"\nfunctie: "Arhiva"\ntitular: ana\nmemorie: uriasa\n---\n# Rom\n');
  scrie(l, 'operational/procese/consolidare/proces.md', '---\nid: consolidare\ntitlu: "Consolidarea"\nstare: activ\nrezultat: "memoria la zi"\ndeclansator:\n  fel: om\nactivitati: [somn, alta]\n---\n');
  scrie(l, 'operational/procese/consolidare/activitati/somn.md', '---\nid: somn\ntitlu: "Somnul"\nrol: birou\nfel_de_lucru: autonom\nprin: somn\n---\n');
  scrie(l, 'operational/procese/consolidare/activitati/alta.md', '---\nid: alta\ntitlu: "Alta"\nrol: birou\nfel_de_lucru: autonom\nprin: vis\n---\n');
  return l;
}

test('harta dă treapta fiecărui rol; „medie” fără rând', () => {
  const { citesteRoluri } = require('../nucleu/harta');
  const r = Object.fromEntries(citesteRoluri(loc()).map((x) => [x.id, x.treapta]));
  assert.deepStrictEqual(r, { arhiva: 'medie', birou: 'medie', vanzari: 'mare' });
});

test('model.js verifica spune o treaptă necunoscută și un `prin:` necunoscut; cele cunoscute trec', () => {
  const M = require('../nucleu/model');
  const pb = M.verifica(loc());
  assert.ok(pb.includes('roluri/arhiva/fisa.md: memorie „uriasa”: mica, medie, mare (fără rând, „medie”)'), pb.join('\n'));
  assert.ok(pb.includes('operational/procese/consolidare/activitati/alta.md: prin „vis”: somn, scrie-omului'), pb.join('\n'));
  assert.ok(!pb.some((x) => /vanzari\/fisa|birou\/fisa|activitati\/somn\.md: prin/.test(x)), pb.join('\n'));
  assert.strictEqual(M.activitate(loc(), 'consolidare', 'somn').prin, 'somn');
});
