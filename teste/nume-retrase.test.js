'use strict';
// Numele retrase (arhitectura pe metodologie, §9): founderOS vorbește cu numele din Metodologia Organizația adaptivă, iar cele pe care
// le-au înlocuit nu mai apar în șabloane, în textele pe care programul le arată omului sau modelului și în
// specificație. Testul citește `sabloane/**`, șirurile din `*.js` (rădăcina, `nucleu/`, `adaptoare/`) și
// `docs/specificatie.md` și spune fiecare loc, cu numele nou. Comentariile și numele din cod nu se citesc aici.
//
// Excepțiile sunt puține și scrise mai jos: trimiterile la v1 (un rând care numește v1; în migrare, numele de fișiere
// și de foldere din v1) și locurile în care specificația spune ce a fost înlocuit.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const RADACINA = path.join(__dirname, '..');
const fara = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---------- Ce e retras ----------

// `re` se aplică pe rând, fără diacritice și cu litere mici; cu `brut`, pe rândul așa cum e scris.
const REGULI = [
  { nume: 'sarcină', nou: 'task', re: /\bsarcin[a-z]*\b/ },
  { nume: 'lucrare', nou: 'livrabil (în Creștere) sau caz (în Operațional)', re: /\blucrar(e|ea|i|ii|ile|ilor)\b/ },
  { nume: 'firmă', nou: 'organizație', re: /\bfirm(a|e|ei|ele|elor)\b/ },
  // Metodologia 1.5 (hotărârea lui Liviu, 10 dec.): „rutină” e numele canonic al procesului pornit de ceas, deci vorba
  // rămâne. Retrase rămân rutina din v1 ca obiect separat de proces și orice nume tehnic cu „rutin”: o cale
  // (`rutine/<id>.md`, `memorie/rutine/`, `org/rutine.yaml`, `tools/rutine.js`), un identificator (`calculator_rutine`,
  // `ceas-rutine`, `ceasRutine`) și marcajul vechi al ceasului.
  { nume: 'rutina ca obiect sau nume tehnic', nou: 'proces (`proces`); comanda e ceas.js', re: /rutin[a-z]*([/\\]|\.(ya?ml|js|md)\b|[_-][a-z0-9])|[/\\_-]rutin|ceasul rutinelor founderos/ },
  { nume: 'rutina ca obiect sau nume tehnic', nou: 'proces (`proces`); comanda e ceas.js', brut: true, re: /[a-z]Rutin|\brutin\p{L}*[A-Z]/u },
  { nume: 'memorie/jurnal', nou: 'memorie/sesiuni', re: /memorie[/\\]jurnal\b/ },
  { nume: 'jurnalul sesiunii', nou: 'nota sesiunii', re: /\bjurnalul(ui)? sesiunii\b/ },
  { nume: 'jurnalul schimbărilor', nou: 'lista schimbărilor', re: /\bjurnalul(ui)? schimbarilor\b/ },
  { nume: 'roluri/<id>/proceduri', nou: 'activitățile unui proces; îndrumările rolului, în roluri/<id>/indrumari', re: /roluri[/\\][^/\\\s`'"]+[/\\]proceduri\b/ },
  { nume: 'regimul „chemat” / „pornit”', nou: 'felul de lucru asistat / autonom', re: /\bregim(ul|ului|uri|urile|urilor)?\b[^.\n]{0,30}\b(chemat|pornit)\b/ },
  { nume: 'id de task cu s-', nou: 't-AAAALLZZ-xxxxxxxx', re: /(^|[^a-z0-9])s-(\d{8}|aaaallzz)-/ },
  { nume: 'executa:', nou: 'gazda:', brut: true, re: /(^|[^\p{L}])executa:/u },
  { nume: 'codurile L0–L6', nou: 'numele elementului (activitate, livrabil, proces)', brut: true, re: /\bL[0-6]\b/ },
  // Pachetul 14: o față a founderOS e o „interfață”; „Puntea” rămâne doar numele celei din v1.
  { nume: 'Puntea', nou: 'interfața (cea de bază sau a organizației)', re: /\bpunt(e|ea|ii)\b/ },
  // Metodologia 1.4 (hotărârea lui Liviu, 1 dec.): „ședința Jurnalului” e „sesiunea de Jurnal Operațional”. Se citește
  // pe rândul scris, cu diacritice (textele pentru oameni le au mereu): numele tehnic vechi, `sedinta`, rămâne în cod
  // doar ca să fie citite datele scrise cu el.
  { nume: 'ședință', nou: 'sesiunea de Jurnal (Operațional)', brut: true, re: /[ȘșŞş]edin[țţ]/u },
  // Metodologia 1.9 (hotărârea lui Liviu, 27 dec., cu acordul Mădălinei): AI-ul unui rol e „asistentul”. „Agent” rămâne
  // pentru lucrul făcut singur („lucrează ca agent la …”), în „Sistemul Agentic”, „administratorul agenților”, „contul
  // agenților” și în numele tehnice (`agent: false`). `istorie`: textele care spun ce a fost (istoricele, §19) îl păstrează.
  { nume: 'agent, ca nume al AI-ului unui rol', nou: 'asistent', istorie: true, re: /\bagentul(ui)? (yobi|metodei|rolului|omului|personal|sistemului organizational)\b|\bagenti(i|lor)? (personali|de rol|omului)\b|\b(cu|spune-i|fara) agent(ul|ului)?\b(?! ?:)/ },
  // Metodologia 1.13 (hotărârea lui Liviu, 30 dec.; §19, 167): numele canonic, după funcție, iar personajul îl alege organizația.
  { nume: 'asistentul Yobi, asistentul sistemului organizațional', nou: 'asistentul de sistem', istorie: true, re: /\basistentul(ui)? (yobi|sistemului organizational)\b/ },
];

// „executant” rămâne doar câmpul unui pas din checklist (cine face pasul): pe un rând care vorbește despre un pas,
// sau singur într-un șir (numele câmpului). Orice altă folosire e a gazdei.
function executantRetras(f, { singur = false } = {}) {
  if (!/\bexecutant[a-z]*\b/.test(f)) return false;
  return !(singur || /\bpas(ul|ului|i|ii|ilor)?\b/.test(f));
}

// Numele retrase de pe un rând: [{ nume, nou }].
function retrase(rand, { singur = false } = {}) {
  const f = fara(rand);
  const gasite = REGULI.filter((r) => r.re.test(r.brut ? rand : f)).map(({ nume, nou, istorie }) => ({ nume, nou, ...(istorie ? { istorie } : {}) }));
  if (executantRetras(f, { singur: singur && f.trim() === 'executant' })) gasite.push({ nume: 'executant', nou: 'gazdă (rămâne doar câmpul unui pas)' });
  return gasite;
}

// ---------- Excepțiile ----------

// 1. O trimitere la v1: rândul numește v1.
const spuneV1 = (rand) => /\bv1\b/i.test(rand);

// 2. Specificația spune ce a fost înlocuit: rândul o spune el însuși („înlocuiește”, „în locul”, „retras”, „fostul”),
//    e într-un tabel al cărui cap are o coloană despre ce se înlocuiește sau despre v1, ori e într-o secțiune al cărei
//    titlu numește v1.
const SPUNE_INLOCUIREA = /\binlocui|\bin locul\b|\bretras|\bfost(a|ul|ele|ii)\b/;
function exceptiiSpecificatie(randuri) {
  const scutite = new Set();
  let capTabel = null;
  let sectiuneV1 = 0; // nivelul titlului care numește v1; 0 = în afara unei asemenea secțiuni
  randuri.forEach((rand, i) => {
    const titlu = /^(#{1,6})\s/.exec(rand);
    if (titlu) {
      if (sectiuneV1 && titlu[1].length <= sectiuneV1) sectiuneV1 = 0;
      if (!sectiuneV1 && spuneV1(rand)) sectiuneV1 = titlu[1].length;
    }
    const inTabel = /^\s*\|/.test(rand);
    if (!inTabel) capTabel = null;
    else if (capTabel === null) capTabel = fara(rand);
    if (sectiuneV1 || spuneV1(rand) || SPUNE_INLOCUIREA.test(fara(rand)) || (inTabel && (SPUNE_INLOCUIREA.test(capTabel) || spuneV1(capTabel)))) scutite.add(i);
  });
  return scutite;
}

// 3. Lista explicită: fișierul și bucata de text care rămân, cu motivul. Se lungește doar cu un motiv de același fel.
const EXCEPTII = [
  // Migrarea citește OS-urile v1 (specificația, tabelul mapării): `domains/<d>/lucrari/`, `domains/<d>/sarcini/`,
  // `org/rutine.yaml` și contractele `sarcina-v1/v2/v3` sunt numele lor, nu ale unui loc v2. Scutit e doar șirul care
  // e el însuși o cale sau un nume (fără spații); un text pentru om din migrare se verifică la fel ca oricare altul.
  { fisier: /^(nucleu\/migrare\.js|migreaza\.js)$/, contine: /^(?=\S+$).*((^|\/)(lucrari|sarcini)(\/|$)|rutine\.yaml|sarcina-v\d)/, motiv: 'nume de fișiere și foldere din v1, citite de migrare' },
  // Frâna recunoaște și marcajul de dinaintea rescrierii, ca să oprească o programare rămasă cu textul vechi.
  { fisier: /^adaptoare\/claude\/frana\.js$/, contine: /^Ești ceasul rutinelor founderOS\.$/, motiv: 'marcajul vechi al ceasului, recunoscut ca să fie oprit' },
  // „Ședința” ca întâlnire oarecare a omului, nu a Jurnalului: cuvântul din dicționarul diacriticelor al testului vocii
  // și mesajele de WhatsApp inventate din testele conectorului.
  { fisier: /^nucleu\/quiz-voce\.js$/, contine: /^ședință$/, motiv: 'cuvântul cu diacritice, în dicționarul testului vocii' },
  { fisier: /^sabloane\/conectori\/whatsapp\/teste\//, contine: /ședinț/, motiv: 'mesaje de WhatsApp inventate, despre o ședință oarecare' },
];
const scutit = (fisier, text) => EXCEPTII.some((e) => e.fisier.test(fisier) && e.contine.test(text));

// 4. Istoria, doar pentru numele cu `istorie`: istoricele și listele schimbărilor (intrările vechi spun cum se numea
//    atunci), iar în specificație §15 (v1) și §19 (hotărârile, cu vorbele lor).
const eIstoric = (fisier) => /(^|\/)(istoric|schimbari)\.md$/.test(fisier);
function randuriIstorice(randuri) {
  let in19 = false;
  return new Set(randuri.flatMap((rand, i) => { if (/^## /.test(rand)) in19 = /^## (15|19)\./.test(rand); return in19 ? [i] : []; }));
}

// ---------- Citirea ----------

function toate(dir, filtru = () => true) {
  const abs = path.join(RADACINA, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) return toate(rel, filtru);
    return filtru(rel) ? [rel] : [];
  }).sort();
}

// Șirurile unui fișier JavaScript: cele dintre ghilimele și șabloanele dintre accente, fără comentarii și fără
// expresiile regulate. Expresiile dintr-un șablon (`${…}`) se citesc ca un cod, iar în text le ține locul „${}”.
// Un șir între ghilimele care trece pe alt rând înseamnă că citirea s-a rătăcit: se spune, nu se tace.
function siruri(sursa, fisier = '') {
  const gasite = [];
  const n = sursa.length;
  let i = sursa.startsWith('#!') ? sursa.indexOf('\n') : 0;
  let linie = 1;
  let dupaValoare = false; // după o valoare, „/” e împărțire; altfel începe o expresie regulată
  const INAINTE_DE_EXPRESIE = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await']);
  const SCAPARI = { n: '\n', t: '\t', r: '\r', 0: '\0', b: '\b', f: '\f', v: '\v' };
  function scapare() { // i e pe „\”
    const c = sursa[i + 1];
    if (c === 'u' && /^[0-9a-fA-F]{4}$/.test(sursa.slice(i + 2, i + 6))) { const x = String.fromCharCode(parseInt(sursa.slice(i + 2, i + 6), 16)); i += 6; return x; }
    if (c === 'x' && /^[0-9a-fA-F]{2}$/.test(sursa.slice(i + 2, i + 4))) { const x = String.fromCharCode(parseInt(sursa.slice(i + 2, i + 4), 16)); i += 4; return x; }
    if (c === '\n') { linie++; i += 2; return ''; }
    i += 2;
    return c in SCAPARI ? SCAPARI[c] : c || '';
  }
  function sir(ghilimea) {
    const start = linie;
    let text = '';
    i++;
    while (i < n && sursa[i] !== ghilimea) {
      if (sursa[i] === '\\') { text += scapare(); continue; }
      if (sursa[i] === '\n') throw new Error(`${fisier}:${start}: nu pot citi șirurile (un șir între ghilimele trece pe alt rând)`);
      text += sursa[i++];
    }
    i++;
    gasite.push({ linie: start, text });
  }
  function sablon() {
    const start = linie;
    let text = '';
    i++;
    while (i < n && sursa[i] !== '`') {
      if (sursa[i] === '\\') { text += scapare(); continue; }
      if (sursa[i] === '$' && sursa[i + 1] === '{') { i += 2; cod(true); text += '${}'; continue; }
      if (sursa[i] === '\n') linie++;
      text += sursa[i++];
    }
    i++;
    gasite.push({ linie: start, text });
  }
  function expresieRegulata() {
    let inClasa = false;
    i++;
    while (i < n && sursa[i] !== '\n') {
      const c = sursa[i];
      if (c === '\\') { i += 2; continue; }
      if (c === '[') inClasa = true;
      else if (c === ']') inClasa = false;
      else if (c === '/' && !inClasa) { i++; break; }
      i++;
    }
    while (i < n && /[a-z]/.test(sursa[i])) i++;
  }
  function cod(panaLaAcolada) {
    let adancime = 0;
    dupaValoare = false; // la începutul fișierului și al unei expresii `${…}` nu e nicio valoare înainte
    while (i < n) {
      const c = sursa[i];
      if (c === '\n') { linie++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && sursa[i + 1] === '/') { while (i < n && sursa[i] !== '\n') i++; continue; }
      if (c === '/' && sursa[i + 1] === '*') {
        const sfarsit = sursa.indexOf('*/', i + 2);
        const bucata = sursa.slice(i, sfarsit < 0 ? n : sfarsit + 2);
        linie += bucata.split('\n').length - 1;
        i += bucata.length;
        continue;
      }
      if (c === "'" || c === '"') { sir(c); dupaValoare = true; continue; }
      if (c === '`') { sablon(); dupaValoare = true; continue; }
      if (c === '/' && !dupaValoare) { expresieRegulata(); dupaValoare = true; continue; }
      if (/[\p{L}\p{N}_$]/u.test(c)) {
        let j = i;
        while (j < n && /[\p{L}\p{N}_$]/u.test(sursa[j])) j++;
        dupaValoare = !INAINTE_DE_EXPRESIE.has(sursa.slice(i, j));
        i = j;
        continue;
      }
      if (panaLaAcolada && c === '{') adancime++;
      else if (panaLaAcolada && c === '}') { if (!adancime) { i++; return; } adancime--; }
      dupaValoare = c === ')' || c === ']' || c === '}';
      i++;
    }
  }
  cod(false);
  return gasite;
}

// ---------- Verificarea ----------

// Numele retrase dintr-un text obișnuit (un șablon, specificația), rând cu rând.
function inText(fisier, text, { specificatie = false } = {}) {
  const randuri = text.split('\n');
  const scutite = specificatie ? exceptiiSpecificatie(randuri) : new Set();
  const istorice = specificatie ? randuriIstorice(randuri) : new Set();
  return randuri.flatMap((rand, i) => {
    if (scutite.has(i) || spuneV1(rand) || scutit(fisier, rand)) return [];
    return retrase(rand).filter((r) => !(r.istorie && (istorice.has(i) || eIstoric(fisier)))).map((r) => ({ fisier, linie: i + 1, ...r, text: rand.trim().slice(0, 140) }));
  });
}

// Numele retrase din șirurile unui fișier al programului.
function inProgram(fisier, sursa) {
  return siruri(sursa, fisier).flatMap((s) => {
    if (scutit(fisier, s.text)) return [];
    return s.text.split('\n').flatMap((rand, k) => {
      if (spuneV1(rand)) return [];
      return retrase(rand, { singur: !s.text.includes('\n') }).map((r) => ({ fisier, linie: s.linie + k, ...r, text: rand.trim().slice(0, 140) }));
    });
  });
}

function raport(gasite) {
  const peFisier = new Map();
  for (const g of gasite) peFisier.set(g.fisier, [...(peFisier.get(g.fisier) || []), g]);
  const cap = [...peFisier].map(([f, l]) => `${f}: ${l.length}`).join('; ');
  const randuri = gasite.map((g) => `  ${g.fisier}:${g.linie}  „${g.nume}” → ${g.nou}\n      ${g.text}`);
  return `${gasite.length} nume retrase (${cap}):\n${randuri.join('\n')}`;
}

const fisiereProgram = () => [...toate('', (f) => !f.includes('/') && f.endsWith('.js')), ...toate('nucleu', (f) => f.endsWith('.js')), ...toate('adaptoare', (f) => f.endsWith('.js'))]
  .filter((f) => !f.startsWith('node_modules/'));
const citeste = (rel) => fs.readFileSync(path.join(RADACINA, rel), 'utf8');

// ---------- Testele verificării înseși ----------

test('retrase: recunoaște numele retrase, în orice formă, și lasă în pace cuvintele care doar seamănă', () => {
  const nume = (rand, o) => retrase(rand, o).map((r) => r.nume);
  assert.deepStrictEqual(nume('Sarcinile se creează cu `sarcini.js`.'), ['sarcină']);
  assert.deepStrictEqual(nume('o lucrare a firmei, pornită de o rutină'), ['lucrare', 'firmă']);
  assert.deepStrictEqual(nume('lucrările firmelor și rutinele lor'), ['lucrare', 'firmă']);
  assert.deepStrictEqual(nume('C:\\founderos\\firme\\yobi, fel: firma'), ['firmă']);
  // rutina din v1, ca obiect separat de proces, și numele tehnice cu „rutin” (metodologia 1.5: vorba e canonică)
  const RUTINA = 'rutina ca obiect sau nume tehnic';
  for (const rau of ['calculator_rutine: birou', '`rutine/dimineata.md`', '`org/rutine.yaml`', '`memorie/rutine/2026-12-10.md`', 'memorie\\rutine',
    '`tools/rutine.js`', 'hooks/ceas-rutine.js', 'const ceasRutine = 1', 'rutinaId', 'rutine-ceas', 'Ești ceasul rutinelor founderOS.']) assert.deepStrictEqual(nume(rau), [RUTINA], rau);
  assert.deepStrictEqual(nume('`memorie/jurnal/<data>.md`, jurnalul sesiunii'), ['memorie/jurnal', 'jurnalul sesiunii']);
  assert.deepStrictEqual(nume('jurnalul schimbărilor din bibliotecă'), ['jurnalul schimbărilor']);
  assert.deepStrictEqual(nume('`roluri/ssm/proceduri/onboarding.md`'), ['roluri/<id>/proceduri']);
  assert.deepStrictEqual(nume('Regimul „chemat”: un om de față'), ['regimul „chemat” / „pornit”']);
  assert.deepStrictEqual(nume('id: s-20261112-abcd2345'), ['id de task cu s-']);
  assert.deepStrictEqual(nume('executa: organizatie'), ['executa:']);
  assert.deepStrictEqual(nume('Activitatea e la L5, pasul la L6.'), ['codurile L0–L6']);
  assert.deepStrictEqual(nume('Executantul unei rulări e administratorul agenților.'), ['executant']);
  assert.deepStrictEqual(nume('gazda sau executant'), ['executant']);
  assert.deepStrictEqual(nume('Ședința Jurnalului de luni'), ['ședință']);
  // metodologia 1.9: AI-ul unui rol e „asistentul”
  for (const rau of ['agentul Yobi', 'Spune-i agentului Yobi', 'agenții personali ai omului', 'agentul rolului lucrează', 'Schimbă cu agentul', 'un rol fără agent']) assert.deepStrictEqual(nume(rau), ['agent, ca nume al AI-ului unui rol'], rau);
  for (const bun of ['lucrează ca agent la strângerea extraselor', 'administratorul agenților', 'contul agenților', 'Sistemul Agentic', '`agent: false`', 'fără asistent (agent: false)', 'asistentul de sistem']) assert.deepStrictEqual(nume(bun), [], bun);
  for (const rau of ['asistentul Yobi', 'Spune-i asistentului Yobi', 'asistentul sistemului organizațional']) assert.deepStrictEqual(nume(rau), ['asistentul Yobi, asistentul sistemului organizațional'], rau);
  assert.deepStrictEqual(nume('observația merge la următoarea ședință'), ['ședință']);
  assert.deepStrictEqual(nume('`sedinta:` în antet, numele vechi'), [], 'numele tehnic vechi, fără diacritice, nu e un text pentru om');
  // ce rămâne
  for (const bun of [
    'Taskurile se creează cu `task.js`; cazul e execuția unui proces.', 'Jurnalul Operațional ține observațiile; nota sesiunii stă în `memorie/sesiuni/`.',
    'Omul confirmă, afirmă și lucrează în zi lucrătoare, cu lucrul lui.', 'pas nou: { versiune, text, executant? }', 'A schimbat executantul pasului „X”.', 'Cine execută: omul. Procedura e a activității.',
    '`roluri/ssm/indrumari/onboarding.md`', 'Rolul a pornit; omul l-a chemat.', 'MP01, t-20261112-abcd2345, activitati: [calcul-pret]', 'Ea însărcinează pe cineva cu treaba.',
    'Rutina de dimineață pornește singură; rutinele tale sunt la „Rutinele mele”.', 'O organizație pornește fără asistenți, cu asistentul de sistem și două rutine. Închiderea lunii e o rutină.', 'ceasul rutinelor tale', 'Rutină',
  ]) assert.deepStrictEqual(nume(bun), [], bun);
  assert.deepStrictEqual(nume('executant', { singur: true }), [], 'numele câmpului unui pas, singur într-un șir');
});

test('siruri: citește șirurile și șabloanele unui fișier JavaScript, nu comentariile și nici expresiile regulate', () => {
  const sursa = [
    '#!/usr/bin/env node',
    "'use strict';",
    '// o sarcină în comentariu',
    '/* și o rutină,',
    '   pe două rânduri */',
    "const a = 'unu', b = \"doi \\\"trei\\\"\";",
    'const re = /^proiecte\\/[^/]+\\/sarcini\\//.test(x) ? 1 : y / 2 / z;',
    'const t = `patru ${f(`cinci ${g(\'șase\')}`)} șapte',
    'opt${a}-${/^caz:/.test(b) ? \'zece\' : c}`;',
    "if (/'/.test(a)) scrie('nouă'); // 'nu'",
  ].join('\n');
  assert.deepStrictEqual(siruri(sursa).map((s) => [s.linie, s.text]), [
    [2, 'use strict'], [6, 'unu'], [6, 'doi "trei"'], [8, 'șase'], [8, 'cinci ${}'], [9, 'zece'], [8, 'patru ${} șapte\nopt${}-${}'], [10, 'nouă'],
  ]);
  assert.throws(() => siruri("const a = 'neînchis\nb';", 'x.js'), /x\.js:1: nu pot citi șirurile/);
});

test('excepțiile: trimiterile la v1 și locurile unde specificația spune ce a fost înlocuit; restul se semnalează', () => {
  const spec = [
    '## 3. Numele',                                                 // 1
    '| Nume | Ce înlocuiește |',                                    // 2
    '|---|---|',                                                    // 3
    '| Task | „sarcină” |',                                         // 4
    '',                                                             // 5
    'Taskul ține locul lucrării: „livrabil” e folosit în locul lucrării.', // 6
    'În v1, `tools/sarcini.js` făcea asta.',                        // 7
    'O sarcină are un responsabil.',                                // 8
    '## 15. Ce se ia din v1',                                       // 9
    '### Rutinele',                                                 // 10
    'Rutinele se preiau ca procese.',                               // 11
    '## 16. Altceva',                                               // 12
    'Un `rutine/<id>.md` rămas aici e o greșeală; o rutină, nu.',   // 13
  ].join('\n');
  assert.deepStrictEqual(inText('spec.md', spec, { specificatie: true }).map((g) => [g.linie, g.nume]), [[8, 'sarcină'], [13, 'rutina ca obiect sau nume tehnic']]);
  // în afara specificației, doar trimiterea la v1 scutește
  assert.deepStrictEqual(inText('sabloane/x.md', 'Sarcina, în locul taskului.\nÎn v1 se numea sarcină.').map((g) => g.linie), [1]);
  assert.deepStrictEqual(inProgram('nucleu/migrare.js', "const dinV1 = ['domains/x/lucrari/y.md', 'org/rutine.yaml', 'sarcina-v2']; const text = 'Am mutat sarcinile.'; const fel = 'firma';").map((g) => g.nume), ['sarcină', 'firmă'],
    'în migrare, doar numele de fișiere și foldere din v1 sunt scutite');
  assert.deepStrictEqual(inProgram('nucleu/altul.js', "const dir = 'lucrari/x.md';").map((g) => g.nume), ['lucrare']);
});

// ---------- Programul, șabloanele și specificația ----------

test('șabloanele (`sabloane/**`) nu folosesc nume retrase', () => {
  // Codul unui conector care vine cu programul (`sabloane/conectori/<id>/…/*.js`) e program, nu text de șablon: la el
  // se citesc șirurile, ca la restul programului, nu numele câmpurilor din cod (20 nov.).
  const eCod = (f) => f.startsWith('sabloane/conectori/') && f.endsWith('.js');
  // Cărțile unui pachet de rol care vine cu programul (agentul Yobi: metodologia, întocmai) sunt textul sursei, copiat
  // cum e, cu tot cu rândul în care spune ce nume a înlocuit (raportul 119); semnele și cuprinsul nu sunt cărți.
  const eCarte = (f) => /^sabloane\/pachete\/[^/]+\/rol\/biblioteca\/[^/]+\.md$/.test(f) && !/\/(semne|cuprins|schimbari)\.md$/.test(f);
  const gasite = toate('sabloane').filter((f) => !eCarte(f)).flatMap((f) => (eCod(f) ? inProgram(f, citeste(f)) : inText(f, citeste(f))));
  assert.strictEqual(gasite.length, 0, raport(gasite));
});

test('textele pe care programul le arată omului sau modelului (șirurile din `*.js`, `nucleu/`, `adaptoare/`) nu folosesc nume retrase', () => {
  const fisiere = fisiereProgram();
  assert.ok(fisiere.includes('cauta.js') && fisiere.includes('nucleu/memorie.js') && fisiere.includes('adaptoare/claude/hook.js'), 'fișierele programului sunt citite');
  const gasite = fisiere.flatMap((f) => inProgram(f, citeste(f)));
  assert.strictEqual(gasite.length, 0, raport(gasite));
});

test('contractul (`contract/`), ghidurile limbii (`limba/`) și package.json nu folosesc nume retrase (citirea critică din 12 nov.)', () => {
  const md = [...toate('contract', (f) => f.endsWith('.md')), ...toate('limba', (f) => f.endsWith('.md')), 'package.json'];
  // la .ts, ca la .js, contează șirurile (`executant` e numele câmpului unui pas, permis)
  const js = toate('contract', (f) => f.endsWith('.js') || f.endsWith('.ts'));
  assert.ok(md.includes('contract/README.md') && md.includes('limba/ro/ghid-scriere.md'), 'fișierele sunt citite');
  const gasite = [...md.flatMap((f) => inText(f, citeste(f))), ...js.flatMap((f) => inProgram(f, citeste(f)))];
  assert.strictEqual(gasite.length, 0, raport(gasite));
});

test('specificația (`docs/specificatie.md`) nu folosește nume retrase, în afara locurilor unde spune ce a fost înlocuit', () => {
  const f = 'docs/specificatie.md';
  const gasite = inText(f, citeste(f), { specificatie: true });
  assert.strictEqual(gasite.length, 0, raport(gasite));
});
