'use strict';
// Ancorele și codul din Markdown, pentru verificarea legăturilor (migrare, consolidare).
// Funcțiile sunt luate ca atare din v1 (`tools/legaturi.js`: `faraCod`, `faraFrontmatter`, `slug`, `ancore`),
// cu testele lor (`tests/legaturi.test.js`); sunt pure și n-au nicio dependență. Din v1 nu s-au luat
// parcurgerea folderelor OS-ului, carantina, [[wiki]] și „cine trimite aici”, care țin de structura v1.

// Textul cu codul înlocuit prin spații: pozițiile și rândurile rămân, legăturile și titlurile din cod nu se mai văd.
// Cu `inline: false` rămân secvențele de cod din rând, care fac parte din titluri și deci din ancore.
function faraCod(text, { inline = true } = {}) {
  const linii = text.split('\n');
  let gard = null;
  for (let i = 0; i < linii.length; i++) {
    const m = /^ {0,3}(`{3,}|~{3,})/.exec(linii[i]);
    if (gard) {
      if (m && m[1][0] === gard[0] && m[1].length >= gard.length && /^ {0,3}[`~]+\s*$/.test(linii[i])) gard = null;
      linii[i] = ' '.repeat(linii[i].length);
    } else if (m) {
      gard = m[1];
      linii[i] = ' '.repeat(linii[i].length);
    }
  }
  const blocuri = linii.join('\n');
  return inline ? blocuri.replace(/(`+)[^\n]*?\1/g, (s) => ' '.repeat(s.length)) : blocuri;
}

// Frontmatter-ul nu e text afișat: se golește, păstrând rândurile.
function faraFrontmatter(text) {
  const m = /^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/.exec(text);
  return m ? m[0].replace(/[^\n]/g, ' ') + text.slice(m[0].length) : text;
}

// Ancora GitHub a unui titlu (github-slugger): litere mici, fără marcaje și punctuație, spațiile devin cratime.
function slug(titlu) {
  return titlu
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*`~]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

// Ancorele unui text: titlurile (ATX și setext), cu `-1`, `-2` la cele repetate, și `id`/`name` din HTML.
function ancore(text) {
  const curat = faraCod(faraFrontmatter(text), { inline: false });
  const rezultat = new Set();
  const vazute = new Map();
  const adauga = (titlu) => {
    const baza = slug(titlu);
    const n = vazute.get(baza) || 0;
    vazute.set(baza, n + 1);
    rezultat.add(n ? `${baza}-${n}` : baza);
  };
  const linii = curat.split(/\r?\n/);
  for (let i = 0; i < linii.length; i++) {
    const atx = /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(linii[i]);
    if (atx) { adauga(atx[1]); continue; }
    const urm = linii[i + 1];
    if (urm !== undefined && /^ {0,3}(=+|-+)[ \t]*$/.test(urm) && linii[i].trim() && !/^\s*([|>*+-]|\d+\.)/.test(linii[i])
        && (i === 0 || !linii[i - 1].trim())) {
      adauga(linii[i].trim());
      i++;
    }
  }
  for (const m of curat.matchAll(/<[a-z][^>]*?\b(?:id|name)\s*=\s*["']([^"']+)["']/gi)) rezultat.add(m[1]);
  return rezultat;
}

module.exports = { faraCod, faraFrontmatter, slug, ancore };
