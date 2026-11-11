'use strict';
// Ancorele și codul din Markdown (`nucleu/legaturi.js`) și verificarea legăturilor unui loc (`verificaLegaturi`).
// Cazurile sunt cele din v1 (`tests/legaturi.test.js`), pe structura v2; fără [[wiki]], carantină și majuscule.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { slug, ancore } = require('../nucleu/legaturi');
const { verificaLegaturi } = require('../nucleu/migrare');

test('ancora GitHub a unui titlu: litere mici, fără punctuație și marcaje, cu diacritice', () => {
  assert.strictEqual(slug('Raportul programat (`inbox-expira`)'), 'raportul-programat-inbox-expira');
  assert.strictEqual(slug('11. Postările în Slack cu `slack-post.js` (raportul programat)'), '11-postările-în-slack-cu-slack-postjs-raportul-programat');
  assert.strictEqual(slug('Adaptoarele (F3)'), 'adaptoarele-f3');
  assert.strictEqual(slug('**Gras** și [legătură](x.md): „ghilimele”'), 'gras-și-legătură-ghilimele');
  assert.strictEqual(slug('snake_case și A-B'), 'snake_case-și-a-b');
});

const TINTA = [
  '---', 'title: "# nu e titlu"', '---',
  '# Tinta', '',
  '## Raportul programat (`inbox-expira`)', '',
  '#### 11. Postările în Slack cu `slack-post.js` (raportul programat)', '',
  '## Repetat', '', '## Repetat', '',
  'Titlu setext', '============', '',
  '<a id="ancora-html"></a>', '',
  '```', '## Din cod', '```', '',
].join('\n');

test('ancore: titlurile, cele repetate, setext și HTML; nu și frontmatter-ul sau codul', () => {
  assert.deepStrictEqual([...ancore(TINTA)].sort(), ['11-postările-în-slack-cu-slack-postjs-raportul-programat', 'ancora-html', 'raportul-programat-inbox-expira', 'repetat', 'repetat-1', 'tinta', 'titlu-setext']);
});

test('verificaLegaturi: semnalează exact legăturile rupte, fișier și ancoră; codul și adresele externe se sar', () => {
  const loc = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-legaturi-'));
  const scrie = (rel, text) => { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), text); };
  scrie('cunoastere/tinta.md', TINTA);
  scrie('cunoastere/cu spatiu.md', '# S\n');
  scrie('loc.yaml', 'fel: firma\n');
  scrie('memorie/jurnal/sursa.md', [
    '# Sursa', '',
    '[bun](../../cunoastere/tinta.md) și [folder](../../cunoastere/) și [extern](https://exemplu.ro/x.md) și [mail](mailto:adresa)',
    '[ancoră cu cod](../../cunoastere/tinta.md#raportul-programat-inbox-expira)',
    '[ancoră cu diacritice](../../cunoastere/tinta.md#11-postările-în-slack-cu-slack-postjs-raportul-programat)',
    '[repetat](../../cunoastere/tinta.md#repetat-1) [setext](../../cunoastere/tinta.md#titlu-setext) [html](../../cunoastere/tinta.md#ancora-html)',
    '[aici](#sursa) [spațiu codat](../../cunoastere/cu%20spatiu.md) [între paranteze](<../../cunoastere/cu spatiu.md>)',
    '[yaml cu rând](../../loc.yaml#L1) ![imagine](../../cunoastere/tinta.md "titlu")',
    '`[în cod](lipsa-din-cod.md)`', '',
    '```md', '[în bloc](lipsa-din-bloc.md)', '```', '',
    '[lipsă](../../cunoastere/nu-exista.md)',
    '[ancoră lipsă](../../cunoastere/tinta.md#nu-exista) [ancoră din cod](../../cunoastere/tinta.md#din-cod) [repetat prea mult](../../cunoastere/tinta.md#repetat-2)',
    '[aici lipsă](#nicaieri) [afară](../../../alt-loc/x.md)',
    '[din frontmatter](../../cunoastere/tinta.md#-nu-e-titlu)',
  ].join('\n'));
  assert.deepStrictEqual(verificaLegaturi(loc, ['memorie/jurnal/sursa.md', 'loc.yaml']).map((x) => `${x.tinta}: ${x.motiv}`), [
    '../../cunoastere/nu-exista.md: lipsea și în v1 sau n-a fost copiată',
    '../../cunoastere/tinta.md#nu-exista: ancora #nu-exista nu există',
    '../../cunoastere/tinta.md#din-cod: ancora #din-cod nu există',
    '../../cunoastere/tinta.md#repetat-2: ancora #repetat-2 nu există',
    '#nicaieri: ancora #nicaieri nu există',
    '../../../alt-loc/x.md: în afara locului (programul v1 sau alt OS)',
    '../../cunoastere/tinta.md#-nu-e-titlu: ancora #-nu-e-titlu nu există',
  ]);
});
