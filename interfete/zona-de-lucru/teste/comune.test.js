'use strict';
// Piesele comune ale suitei (raportul 35a): Zona de lucru a programului are copia întocmai a pieselor interfeței de
// bază (rama, piesele, diagrama, logica, stilul, fontul, iconițele, licențele). Testul prinde depărtarea și la
// `pachet.js verifica`: o piesă schimbată doar într-o parte se vede aici. Se aduc la loc cu `node interfata.js comune`.
// O Zonă făcută după rețetă, în afara programului, are copiile ei și nu e legată de interfața de bază: testul o sare.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const program = process.env.FOUNDEROS_PROGRAM || path.join(__dirname, '..', '..', '..');
const aici = path.resolve(__dirname, '..');
const baza = path.join(program, 'interfete', 'baza');
const aProgramului = aici === path.resolve(program, 'interfete', 'zona-de-lucru');
// lista e a programului (nucleu/interfete.js), ca să nu fie două liste care se pot depărta
const COMUNE = aProgramului ? require(path.join(program, 'nucleu', 'interfete.js')).COMUNE : [];

test('piesele comune: întocmai ca în interfața de bază (altfel: node interfata.js comune)', { skip: !aProgramului && 'Zonă din afara programului' }, () => {
  assert.ok(COMUNE.length >= 8);
  const departate = COMUNE.filter((rel) => !fs.existsSync(path.join(aici, rel)) || !fs.readFileSync(path.join(baza, rel)).equals(fs.readFileSync(path.join(aici, rel))));
  assert.deepStrictEqual(departate, [], `S-au depărtat de interfața de bază: ${departate.join(', ')}. Schimbarea se face în interfete/baza și se aduce cu: node interfata.js comune`);
});

test('pagina încarcă piesele comune în aceeași ordine ca aplicația founderOS', { skip: !aProgramului && 'Zonă din afara programului' }, () => {
  const resurse = (f) => [...fs.readFileSync(f, 'utf8').matchAll(/(?:src|href)="([^"#]+\.(?:js|css))"/g)].map((m) => m[1]);
  assert.deepStrictEqual(resurse(path.join(aici, 'pagina', 'index.html')), resurse(path.join(baza, 'pagina', 'index.html')));
});
