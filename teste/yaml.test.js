'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parseaza, frontmatter } = require('../nucleu/yaml');

test('fișa rolului: scalari, ghilimele, liste și comentarii', () => {
  const { date, corp } = frontmatter(`---
id: ssm
nume: "SSM"                # numele ales de firmă
titular: luciana
unelte: [email, calendar, drive]
nu_face: [semneaza-in-numele-firmei]
---

# SSM
`);
  assert.deepStrictEqual(date, {
    id: 'ssm', nume: 'SSM', titular: 'luciana',
    unelte: ['email', 'calendar', 'drive'], nu_face: ['semneaza-in-numele-firmei'],
  });
  assert.match(corp, /^\n# SSM/);
});

test('rutina: hartă pe niveluri, boolean, „#” între ghilimele', () => {
  const { date } = frontmatter(`---
id: ssm-email
declansator:
  fel: email
  de_la: "contact#1@medicina-muncii.example"   # adresa exactă
  verifica_la: "1h"
citeste_din_afara: true
la_ratare: ultima
---
`);
  assert.deepStrictEqual(date.declansator, { fel: 'email', de_la: 'contact#1@medicina-muncii.example', verifica_la: '1h' });
  assert.strictEqual(date.citeste_din_afara, true);
});

test('membri.yaml: listă de hărți, cu diacritice', () => {
  assert.deepStrictEqual(parseaza(`membri:
  - id: liviu
    nume: Liviu
    nivel: admin
  - id: madalina
    nume: Mădălina
    nivel: admin
`), { membri: [
    { id: 'liviu', nume: 'Liviu', nivel: 'admin' },
    { id: 'madalina', nume: 'Mădălina', nivel: 'admin' },
  ] });
});

test('listă de hărți la același nivel cu cheia', () => {
  assert.deepStrictEqual(parseaza('membri:\n- id: a\n  nivel: citire\n'), { membri: [{ id: 'a', nivel: 'citire' }] });
});

test('text pe mai multe rânduri, „>” și „|”', () => {
  assert.deepStrictEqual(parseaza('mandate: >\n  Obiectivele, obiceiurile,\n  energia.\nlista: |\n  unu\n  doi\nid: coach\n'),
    { mandate: 'Obiectivele, obiceiurile, energia.', lista: 'unu\ndoi', id: 'coach' });
});

test('fără frontmatter, totul e corp', () => {
  assert.deepStrictEqual(frontmatter('# Titlu\n'), { date: {}, corp: '# Titlu\n' });
});

test('textul pe mai multe rânduri păstrează „#”, rândurile goale și indentarea din interior (citirea critică din 12 nov.)', () => {
  const { parseaza } = require('../nucleu/yaml');
  const d = parseaza('a: |\n  linia # unu\n\n    indentată\n  ultima\nb: >\n  unu\n  doi\n\n  trei\nc: 3 # comentariu\n');
  assert.deepStrictEqual(d, { a: 'linia # unu\n\n  indentată\nultima', b: 'unu doi\ntrei', c: 3 });
});

test('avertismentele: textul rămas după o valoare închisă și rândul cu indentarea greșită se spun, iar citirea merge mai departe (hotărârea din 12 nov.)', () => {
  const av = [];
  assert.deepStrictEqual(parseaza('titlu: "Ofertă" client X\na: 1\n  b: 2\nc: 3\nl: [x] y\n', { avertismente: av }), { titlu: 'Ofertă', a: 1, c: 3, l: ['x'] });
  assert.deepStrictEqual(av.map((x) => [x.rand, x.text]), [[1, 'titlu: "Ofertă" client X'], [3, 'b: 2'], [5, 'l: [x] y']]);
  const f = [];
  assert.deepStrictEqual(frontmatter('---\nid: x\n  rau: 1\nactivitati: [a]\n---\ncorp', { avertismente: f }).date, { id: 'x', activitati: ['a'] });
  assert.deepStrictEqual(f.map((x) => x.rand), [3], 'rândul e numărat în fișier, cu „---”');
  assert.deepStrictEqual(parseaza('a: 1\n'), { a: 1 }, 'fără listă de avertismente, la fel ca înainte');
});
