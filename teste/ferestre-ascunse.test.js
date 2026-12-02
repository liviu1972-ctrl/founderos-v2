'use strict';
// Ferestrele de consolă: pe Windows, un program de consolă (git.exe, node.exe, claude.exe) pornit dintr-un părinte fără
// consolă (interfața pornită în fundal, ceasul, hook-urile) primește o fereastră nouă, vizibilă, dacă nu e pornit cu
// `windowsHide: true`. Incidentul din 2 dec. 2026: cât timp pagina era deschisă, la ~34 s clipeau ferestre, din
// `nucleu/pachete.js`. Testul parcurge sursele programului și pică la orice apel child_process fără `windowsHide: true`.
// Excepțiile sunt doar cele intenționate, numite mai jos, fiecare cu rostul ei.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PROGRAM = path.resolve(__dirname, '..');
const SARITE = new Set(['node_modules', '.git', '.claude', 'lucru', 'teste', 'docs']);

// Excepții intenționate: fișierul (relativ, cu /) și funcția în care stă apelul.
const EXCEPTII = [
  // Deschide Chrome vizibil, ca omul să scaneze codul WhatsApp; fereastra e chiar rostul apelului.
  { fisier: 'sabloane/conectori/whatsapp/server/whatsapp.js', functie: 'deschideChrome' },
];

const surse = (dir, rel = '') => {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SARITE.has(e.name)) out.push(...surse(path.join(dir, e.name), rel + e.name + '/')); }
    else if (/\.(c|m)?js$/.test(e.name) && !/\.test\.js$/.test(e.name)) out.push(rel + e.name);
  }
  return out;
};

// Textul dintre paranteze, de la deschiderea dată, cu șirurile sărite (paranteze din șiruri nu contează).
const argumente = (text, deschis) => {
  let adancime = 0;
  for (let i = deschis; i < text.length; i++) {
    const c = text[i];
    if (c === '\'' || c === '"' || c === '`') {
      for (i++; i < text.length && text[i] !== c; i++) if (text[i] === '\\') i++;
      continue;
    }
    if (c === '(') adancime++;
    else if (c === ')' && --adancime === 0) return text.slice(deschis + 1, i);
  }
  return text.slice(deschis + 1);
};

// Numele funcției care cuprinde poziția: cea mai apropiată declarație de deasupra.
const functiaDe = (text, poz) => {
  const re = /(?:function\s+([\w$]+)|(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>))/g;
  let nume = null; let m;
  while ((m = re.exec(text)) && m.index < poz) nume = m[1] || m[2];
  return nume;
};

const APEL = /(^|[^.\w$]|child_process['"]\)\.)(execFileSync|execSync|spawnSync|spawn|execFile|exec|fork)\s*\(/g;

const faraFereastraAscunsa = () => {
  const gasite = [];
  for (const f of surse(PROGRAM)) {
    const text = fs.readFileSync(path.join(PROGRAM, f), 'utf8');
    if (!/child_process/.test(text)) continue;
    APEL.lastIndex = 0; let m;
    while ((m = APEL.exec(text))) {
      const deschis = m.index + m[0].length - 1;
      const args = argumente(text, deschis);
      if (/windowsHide\s*:\s*true/.test(args)) continue;
      const functie = functiaDe(text, m.index);
      if (EXCEPTII.some((e) => e.fisier === f && e.functie === functie)) continue;
      const rand = text.slice(0, m.index).split('\n').length;
      gasite.push(`${f}:${rand} ${m[2]}(${args.replace(/\s+/g, ' ').slice(0, 120)})`);
    }
  }
  return gasite;
};

test('orice program pornit din founderOS are windowsHide: true (în afară de excepțiile numite)', () => {
  assert.deepEqual(faraFereastraAscunsa(), []);
});

test('scanarea prinde un apel fără windowsHide, și pe mai multe rânduri', () => {
  const text = "const { execFileSync } = require('child_process');\nconst git = () => execFileSync('git', ['a(b'], {\n  stdio: 'pipe',\n});\n";
  APEL.lastIndex = 0;
  const m = APEL.exec(text);
  assert.ok(m);
  assert.equal(/windowsHide\s*:\s*true/.test(argumente(text, m.index + m[0].length - 1)), false);
  const bun = text.replace("stdio: 'pipe',", "stdio: 'pipe', windowsHide: true,");
  APEL.lastIndex = 0;
  const b = APEL.exec(bun);
  assert.equal(/windowsHide\s*:\s*true/.test(argumente(bun, b.index + b[0].length - 1)), true);
});

test('excepția deschideChrome există încă (altfel lista de excepții trebuie curățată)', () => {
  const text = fs.readFileSync(path.join(PROGRAM, EXCEPTII[0].fisier), 'utf8');
  assert.match(text, /deschideChrome/);
});
