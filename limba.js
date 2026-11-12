#!/usr/bin/env node
// Verificarea mecanică a textelor românești din fișierele Markdown. Luată întocmai din v1 (`tools/lang-check-ro.js`),
// cu testele ei; s-au schimbat doar căile (ghidul și catalogul stau în `limba/ro/`) și cititorul de frontmatter.
// Zero tokeni. Doar semnalează, nu modifică nimic; corectura o face omul sau agentul.
// Utilizare:
//   node limba.js <fișier.md | director>...   cod 1 dacă găsește ceva, 0 dacă textul e curat
//   --json          rezultatele ca JSON (pentru hook-uri și alte instrumente)
//   --fara-ticuri   sare peste ticurile AI (catalogul din limba/ro/ticuri-ai-ro.md)
// Formele greșite frecvente (RO12) vin din blocul lang-check-ro-forme al ghidului de scriere.
// Ce nu se verifică: frontmatter-ul, blocurile de cod, codul inline, adresele web, țintele legăturilor, etichetele HTML,
// comentariile HTML și zonele dintre <!-- lang-check-ro: off --> și <!-- lang-check-ro: on -->.
// Un fișier cu `lang: en` în frontmatter se sare în întregime.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { frontmatter } = require('./nucleu/yaml');

const PACHET_RO = path.join(__dirname, 'limba', 'ro');
const CATALOG_TICURI = path.join(PACHET_RO, 'ticuri-ai-ro.md');
const GHID = path.join(PACHET_RO, 'ghid-scriere.md');
const MASCA = ''; // caracter neutru (nici literă, nici spațiu, nici punctuație): zonele sărite își păstrează pozițiile
const LITERA = /\p{L}/u;
const LIPIT = /[\p{L}\p{N}]/u;
const DIACRITICE = /[ăâîșțĂÂÎȘȚ]/;
// Căi și nume de fișiere (`framework/tools`, `os.yaml`): nu sunt proză.
const CALE = /[\w.-]*[\w-][/\\][\w./\\-]*|\b[\w-]+\.(?:md|ya?ml|js|json|txt|sh|py|toml|tmpl)\b/g;

// Cuvinte care, scrise fără diacritice, nu sunt altă formă corectă a limbii (lista e scurtă intenționat: fără ambiguități ca „sa”, „ca”, „fata”).
const FARA_DIACRITICE = {
  si: 'și', in: 'în', intr: 'într', daca: 'dacă', fara: 'fără', pana: 'până', dupa: 'după', catre: 'către',
  intre: 'între', insa: 'însă', cand: 'când', asa: 'așa', inca: 'încă', niste: 'niște', decat: 'decât',
  poti: 'poți', stiu: 'știu', sunteti: 'sunteți', acesti: 'acești', impreuna: 'împreună', intotdeauna: 'întotdeauna',
  niciodata: 'niciodată', astazi: 'astăzi', maine: 'mâine', romana: 'română', romanesc: 'românesc', romaneste: 'românește',
};
// Un rând cu cel puțin două dintre aceste cuvinte e tratat ca text englezesc: nu i se cer diacritice.
const CUVINTE_EN = new Set(['the', 'and', 'of', 'to', 'is', 'are', 'with', 'for', 'when', 'this', 'that', 'use', 'your', 'you']);

// Litera fără semne diacritice, cu majuscula redusă; păstrează lungimea textului, deci și coloanele.
const simplu = (text) => Array.from(text, (c) => {
  const baza = c.normalize('NFD')[0];
  return (baza.length === c.length ? baza : c).toLowerCase();
}).join('');

function mascheaza(sir, start, sfarsit) {
  return sir.slice(0, start) + sir.slice(start, sfarsit).replace(/[^\n]/g, MASCA) + sir.slice(sfarsit);
}

// Înlocuiește cu MASCA tot ce nu e proză românească, păstrând rândurile și coloanele.
function textDeVerificat(text) {
  let t = text.replace(/\r\n?/g, '\n');
  const fm = /^---\n[\s\S]*?\n---(?:\n|$)/.exec(t);
  if (fm) t = mascheaza(t, 0, fm[0].length);
  for (const re of [/<!--\s*lang-check-ro:\s*off\s*-->[\s\S]*?(?:<!--\s*lang-check-ro:\s*on\s*-->|$)/g, /<!--[\s\S]*?-->/g]) {
    t = t.replace(re, (m) => m.replace(/[^\n]/g, MASCA));
  }
  const linii = t.split('\n');
  let gard = null; // marcajul blocului de cod deschis (``` sau ~~~)
  for (let i = 0; i < linii.length; i++) {
    const deschidere = /^\s*(`{3,}|~{3,})/.exec(linii[i]);
    if (gard || deschidere) {
      if (!gard) gard = deschidere[1];
      else if (deschidere && deschidere[1][0] === gard[0] && deschidere[1].length >= gard.length && !linii[i].trim().slice(deschidere[1].length)) gard = null;
      linii[i] = linii[i].replace(/./g, MASCA);
      continue;
    }
    let l = linii[i];
    for (const re of [/(`+)[\s\S]*?\1/g, /\]\([^)]*\)/g, /<[a-zA-Z/][^>]*>/g, /\b(?:https?|ftp):\/\/\S+/g, /\bwww\.\S+/g, CALE]) {
      l = l.replace(re, (m) => (m.startsWith('](') ? `]${MASCA.repeat(m.length - 1)}` : MASCA.repeat(m.length)));
    }
    linii[i] = l;
  }
  return linii.join('\n');
}

// Un bloc ```<eticheta> dintr-un fișier al pachetului: rânduri separate prin „|”, comentarii cu #.
function randuriBloc(cale, eticheta) {
  if (!fs.existsSync(cale)) return [];
  const bloc = new RegExp('```' + eticheta + '\\n([\\s\\S]*?)```').exec(fs.readFileSync(cale, 'utf8').replace(/\r\n?/g, '\n'));
  if (!bloc) return [];
  return bloc[1].split('\n').map((r) => r.trim()).filter((r) => r && !r.startsWith('#')).map((r) => ({ r, campuri: r.split('|').map((x) => x.trim()) }));
}

// Catalogul de ticuri: blocul ```lang-check-ro-ticuri din ticuri-ai-ro.md, câte un rând „ID | expresie | sugestie”.
function incarcaTicuri(cale = CATALOG_TICURI) {
  return randuriBloc(cale, 'lang-check-ro-ticuri').map(({ r, campuri: [id, expresie, sugestie] }) => {
    if (!id || !expresie) throw new Error(`catalogul de ticuri: rând invalid „${r}” (se așteaptă „ID | expresie | sugestie”)`);
    return { id, expresie, cautat: simplu(expresie), sugestie };
  });
}

// Formele greșite: blocul ```lang-check-ro-forme din ghid-scriere.md, câte un rând „greșit | corect”.
function incarcaForme(cale = GHID) {
  return randuriBloc(cale, 'lang-check-ro-forme').map(({ r, campuri: [gresit, corect] }) => {
    if (!gresit || !corect) throw new Error(`formele greșite: rând invalid „${r}” (se așteaptă „greșit | corect”)`);
    return { gresit, cautat: simplu(gresit), corect };
  });
}

// Pozițiile unde expresia (fără diacritice, cu litere mici) apare ca întreg în rând.
function aparitii(linie, simplificat, cautat) {
  const rezultat = [];
  let de = 0;
  let poz;
  while ((poz = simplificat.indexOf(cautat, de)) !== -1) {
    de = poz + 1;
    const inainte = linie[poz - 1];
    const dupa = linie[poz + cautat.length];
    // Cuvinte întregi: marginea contează doar când expresia începe sau se termină cu o literă.
    if (LITERA.test(cautat[0]) && inainte && LITERA.test(inainte)) continue;
    if (LITERA.test(cautat.at(-1)) && dupa && LITERA.test(dupa)) continue;
    // Un semn fără litere (T29, „—”) e tic doar lipit de un cuvânt: „a—b”, nu „Titlu — 12:16”.
    if (!LITERA.test(cautat) && !(inainte && LIPIT.test(inainte)) && !(dupa && LIPIT.test(dupa))) continue;
    rezultat.push(poz);
  }
  return rezultat;
}

function eEnglez(linie) {
  const cuvinte = linie.toLowerCase().match(/[a-z]+/g) || [];
  return cuvinte.filter((c) => CUVINTE_EN.has(c)).length >= 2;
}

// Reguli pe rând: [cod, nivel, tipar, mesaj(potrivire)]. Coloana raportată e cea a grupului 1, dacă există.
const REGULI = [
  ['RO01', 'eroare', /[şţŞŢ]/g, (m) => `„${m[0]}” cu sedilă; se scrie cu virgulă: ${{ ş: 'ș', ţ: 'ț', Ş: 'Ș', Ţ: 'Ț' }[m[0]]}`],
  ['RO02', 'avertisment', /"/g, () => 'ghilimele drepte "; în română: „…” (secundare: «…»)'],
  ['RO03', 'avertisment', /[“]/g, () => 'ghilimele englezești sau germane “; în română: „…”'],
  ['RO04', 'avertisment', /\.{3}/g, () => 'trei puncte „...”; se scrie „…”'],
  ['RO05', 'avertisment', /[^\s|](\s+)[,;:!?.](?=\s|$)/g, () => 'spațiu înaintea semnului de punctuație'],
  ['RO05', 'avertisment', /„(\s+)|(?<=\S)(\s+)”/g, () => 'spațiu în interiorul ghilimelelor'],
  ['RO06', 'avertisment', /[,;](?=[\p{L}])/gu, () => 'lipsește spațiul după virgulă sau punct și virgulă'],
  ['RO06', 'avertisment', /(?<=[a-zăâîșț]{2})[.!?](?=[A-ZĂÂÎȘȚ][a-zăâîșț])/g, () => 'lipsește spațiul după sfârșitul propoziției'],
  ['RO07', 'avertisment', /(?<=[^\s|])( {2,})(?=[^\s|])/g, () => 'spații duble'],
  ['RO08', 'avertisment', /(?<=[^\s>]) (-) (?=\S)/g, () => 'cratimă folosită ca linie de pauză; se scrie „ – ”'],
];

function verificaText(text, { ticuri = [], forme = [] } = {}) {
  const gasite = [];
  const data = (() => { try { return frontmatter(text).date; } catch { return null; } })();
  if (data && (data.lang === 'en' || data.language === 'en')) return gasite;
  const masca = textDeVerificat(text);
  const linii = masca.split('\n');
  // Un fișier scris majoritar în engleză păstrează doar verificarea sedilelor.
  const toate = (masca.toLowerCase().match(/\p{L}+/gu) || []);
  const englez = toate.length >= 20 && toate.filter((c) => CUVINTE_EN.has(c)).length / toate.length > 0.08;
  const adauga = (rand, col, cod, nivel, mesaj) => gasite.push({ rand, col, cod, nivel, mesaj });
  let cuvinteRo = 0;
  let cuDiacritice = false;
  let primulRandRo = 0;

  linii.forEach((linie, i) => {
    const rand = i + 1;
    for (const [cod, nivel, tipar, mesaj] of REGULI) {
      if (englez && cod !== 'RO01') continue;
      for (const m of linie.matchAll(tipar)) {
        const grup = m.slice(1).findIndex((g) => g !== undefined);
        const col = grup === -1 ? m.index : m.index + m[0].indexOf(m[grup + 1]);
        adauga(rand, col + 1, cod, nivel, mesaj(m));
      }
    }
    if (englez) return;
    const randEnglez = eEnglez(linie);
    for (const m of linie.matchAll(/\p{L}+/gu)) {
      const corect = FARA_DIACRITICE[m[0].toLowerCase()];
      if (corect && !randEnglez) adauga(rand, m.index + 1, 'RO09', 'avertisment', `„${m[0]}” fără diacritice; probabil „${corect}”`);
    }
    if (!randEnglez) {
      const n = (linie.match(/\p{L}+/gu) || []).length;
      if (n && !primulRandRo) primulRandRo = rand;
      cuvinteRo += n;
      if (DIACRITICE.test(linie)) cuDiacritice = true;
    }
    if (ticuri.length || forme.length) {
      const s = simplu(linie);
      const bucata = (poz, n) => linie.slice(poz, poz + n);
      for (const f of forme) {
        for (const poz of aparitii(linie, s, f.cautat)) adauga(rand, poz + 1, 'RO12', 'avertisment', `formă greșită „${bucata(poz, f.cautat.length)}” → ${f.corect}`);
      }
      for (const t of ticuri) {
        for (const poz of aparitii(linie, s, t.cautat)) adauga(rand, poz + 1, 'RO10', 'avertisment', `tic AI ${t.id}: „${bucata(poz, t.cautat.length)}”${t.sugestie ? ` → ${t.sugestie}` : ''}`);
      }
    }
  });
  if (cuvinteRo >= 40 && !cuDiacritice) adauga(primulRandRo, 1, 'RO11', 'avertisment', `text de ${cuvinteRo} de cuvinte fără nicio diacritică`);
  return gasite.sort((a, b) => a.rand - b.rand || a.col - b.col);
}

function fisiereMd(tinta) {
  const st = fs.statSync(tinta);
  if (st.isFile()) return [tinta];
  const rezultat = [];
  for (const intrare of fs.readdirSync(tinta, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'data', '.scratch'].includes(intrare.name)) continue;
    const cale = path.join(tinta, intrare.name);
    if (intrare.isDirectory()) rezultat.push(...fisiereMd(cale));
    else if (intrare.name.endsWith('.md')) rezultat.push(cale);
  }
  return rezultat.sort();
}

function main(argv) {
  const opt = { json: false, ticuri: true, tinte: [] };
  for (const a of argv) {
    if (a === '--json') opt.json = true;
    else if (a === '--fara-ticuri') opt.ticuri = false;
    else if (a.startsWith('--')) throw new Error(`argument necunoscut: ${a}`);
    else opt.tinte.push(a);
  }
  if (opt.tinte.length === 0) throw new Error('utilizare: node limba.js <fișier.md | director>... [--json] [--fara-ticuri]');
  const ticuri = opt.ticuri ? incarcaTicuri() : [];
  const forme = incarcaForme();
  const rezultat = [];
  let citite = 0;
  for (const tinta of opt.tinte) {
    for (const f of fisiereMd(tinta)) {
      citite++;
      for (const g of verificaText(fs.readFileSync(f, 'utf8'), { ticuri, forme })) rezultat.push({ fisier: f.split(path.sep).join('/'), ...g });
    }
  }
  if (opt.json) process.stdout.write(`${JSON.stringify(rezultat, null, 2)}\n`);
  else {
    for (const g of rezultat) process.stdout.write(`${g.fisier}:${g.rand}:${g.col}  ${g.cod} ${g.nivel}: ${g.mesaj}\n`);
    if (rezultat.length) process.stdout.write(`\n${rezultat.length} semnalări (${rezultat.filter((g) => g.nivel === 'eroare').length} erori).\n`);
    // pe un text curat, un rând: altfel cine a rulat verificarea nu știe dacă a rulat (proba S33, 12 nov.)
    else process.stdout.write(`Nicio semnalare în ${citite === 1 ? '1 fișier' : `${citite} fișiere`}.\n`);
  }
  return rezultat.length ? 1 : 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(`lang-check-ro: ${e.message}\n`);
    process.exitCode = 2;
  }
}

module.exports = { verificaText, incarcaTicuri, incarcaForme, textDeVerificat, CATALOG_TICURI, GHID };
