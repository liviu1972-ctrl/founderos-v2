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
