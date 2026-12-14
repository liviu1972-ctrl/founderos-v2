'use strict';
// Scrierea unui fișier Markdown cu antet YAML, în forma pe care o citește `frontmatter` din `yaml.js`: proiectele,
// livrabilele, observațiile din Jurnalul Operațional, cazurile. Regula valorilor e cea a taskurilor (`val`, din
// contractul v1): text simplu fără ghilimele doar când e sigur, altfel JSON, ca diacriticele, ghilimelele, „#” și
// două puncte din text să se citească înapoi întocmai. Scrierea trece printr-un fișier temporar și o redenumire,
// ca la taskuri: un fișier nu rămâne niciodată scris pe jumătate.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');

// Numele unei chei: fără „:”, „#”, spații sau ghilimele, altfel rândul nu s-ar mai citi la fel.
// Poate începe și cu o cifră: id-ul unui livrabil („5-km-cronometrati”) e cheie în `pornit.livrabile` (14 dec.).
const CHEIE = /^[A-Za-z0-9_][A-Za-z0-9_-]*$/;
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function cheie(k) {
  if (!CHEIE.test(k)) throw new Error(`Cheie de antet nepermisă: „${k}” (litere, cifre, „_” și „-”).`);
  return k;
}

// O valoare pe un rând. Un număr pe care cititorul nu l-ar recunoaște (1e+21, NaN) se scrie ca text.
function val(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') return /^-?\d+(\.\d+)?$/.test(String(v)) ? String(v) : JSON.stringify(String(v));
  if (Array.isArray(v)) return `[${v.map(val).join(', ')}]`;
  if (typeof v === 'object') {
    const chei = Object.keys(v).filter((k) => v[k] !== undefined);
    return chei.length ? `{ ${chei.map((k) => `${cheie(k)}: ${val(v[k])}`).join(', ')} }` : '{}';
  }
  const s = String(v);
  return /^[a-z][a-z0-9-]*$/.test(s) && !/^(true|false|null)$/.test(s) ? s : JSON.stringify(s);
}

// Corpul, fără rândurile goale de la început și fără spațiile de la sfârșit: așa se scrie și așa se citește.
const curataCorp = (corp) => String(corp == null ? '' : corp).replace(/\r\n/g, '\n').replace(/^(?:[ \t]*\n)+/, '').replace(/\s+$/, '');

// Textul fișierului. Cheile din `ordine` vin primele, restul în ordinea din `date`; o cheie `undefined` nu se scrie.
// O listă de hărți se scrie câte un rând pe element („  - { … }”); o hartă de la primul nivel, pe niveluri, cu
// indentare (cum e `declansator:`); orice altceva, pe un rând.
function compune(date, corp = '', { ordine = [] } = {}) {
  const chei = [...ordine.filter((k) => date[k] !== undefined), ...Object.keys(date).filter((k) => !ordine.includes(k) && date[k] !== undefined)];
  const linii = ['---'];
  for (const k of chei) {
    const v = date[k];
    cheie(k);
    if (Array.isArray(v) && v.length && v.every(eHarta)) {
      linii.push(`${k}:`);
      for (const x of v) linii.push(`  - ${val(x)}`);
    } else if (eHarta(v) && Object.keys(v).some((c) => v[c] !== undefined)) {
      linii.push(`${k}:`);
      for (const c of Object.keys(v)) if (v[c] !== undefined) linii.push(`  ${cheie(c)}: ${val(v[c])}`);
    } else linii.push(`${k}: ${val(v)}`);
  }
  // un antet fără nicio cheie are nevoie de un rând gol, altfel cititorul nu-l mai recunoaște ca antet
  if (!chei.length) linii.push('');
  linii.push('---');
  const text = curataCorp(corp);
  return `${linii.join('\n')}\n${text ? `\n${text}\n` : ''}`;
}

// Scrie `rel` în loc, cu folderul creat la nevoie. Întoarce calea relativă.
function scrie(loc, rel, date, corp = '', optiuni = {}) {
  const abs = path.join(loc, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const temp = `${abs}.${process.pid}.tmp`;
  fs.writeFileSync(temp, compune(date, corp, optiuni));
  fs.renameSync(temp, abs);
  return rel;
}

// { date, corp }: antetul ca obiect și corpul curățat. Un fișier fără antet are `date` gol.
function citeste(loc, rel) {
  const { date, corp } = frontmatter(fs.readFileSync(path.join(loc, rel), 'utf8'));
  return { date: eHarta(date) ? date : {}, corp: curataCorp(corp) };
}

module.exports = { compune, scrie, citeste, val };
