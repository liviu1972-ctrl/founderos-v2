'use strict';
// Starea locului (docs/memoria-organizatiei.md §10, §11): `memorie/stare.md` o face programul, din ce există, nu o scrie
// nimeni de mână. Ce e în ea: taskurile deschise și la cine, cazurile în lucru, observațiile care așteaptă (întâi cele de
// discutat), rularea căzută, ce a notat ultimul somn și firele deschise ale discuțiilor („de unde se continuă”, din
// notele lor; un fir fără mișcare de 14 zile iese din stare și rămâne în notă). O pagină, cu marginea ținută aici.
//
// Programul nu face taskuri din fire: starea doar le arată, cu trimitere la notă. Fișierul e același pentru toți și e
// trecut între cele făcute de program (`sincronizare.GENERAT`), deci doi oameni în aceeași zi nu lasă nicio variantă a
// lui; după o unire, sincronizarea îl reface din ce s-a unit.
//
// Se reface la sfârșitul sesiunii (`hook.js`, procesul de după sfârșit), al oricărei rulări a ceasului (`ceas.js
// incheie`, deci și după somn) și la facerea locului: `refa(loc)`. „Ale tale” (`aleTale`) le pune pornirea sesiunii,
// pentru omul de la calculator, înaintea stării. Aici e și marginea pornirii (`incadreaza`, din v1).
//
// Starea veche, scrisă de mână (un loc făcut înainte, migrarea din v1, care copiază `memory/working.md`), nu se pierde: la
// prima refacere trece întreagă într-o notă a discuțiilor, `memorie/sesiuni/<azi>-starea-scrisa-de-mana.md`, cu firele
// active la „De unde se continuă”, deci în stare încă 14 zile și în căutare oricând.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');
const { cale, ziLocala, dateLoc, citesteYaml, felulLocului } = require('./structura');
const { MARGINI } = require('./trepte');

const MARCA = 'Starea o face programul';
const GOL = 'Nimic în lucru încă.'; // și semnul stării din șablon, pentru migrare (`migrare.dinSablon`)
const TASK_DESCHIS = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
const OBS_DESCHISA = ['de_discutat', 'noua', 'analizata'];
const STARE_TASK = { in_lucru: 'în lucru', asteapta: 'așteaptă', de_verificat: 'de verificat' };
const STARE_OBS = { de_discutat: 'de discutat', noua: 'nouă', analizata: 'analizată' };
const RAND = 220; // un rând al stării, cel mult
const ZI = 864e5;

const fara = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const peRand = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const scurt = (s, n) => { const t = peRand(s); return t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…`; };
const incearca = (fn, implicit) => { try { return fn(); } catch { return implicit; } };
const ziUTC = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const zileIntre = (a, b) => Math.round((ziUTC(b) - ziUTC(a)) / ZI);

// Marginea pornirii (D §6, din v1 `hooks/lib/common.js`): textul final, cu tot cu nota tăierii, nu trece de `max`,
// fără jumătate de caracter.
function incadreaza(text, max = MARGINI.contextPornire, unde = 'fișierele indicate') {
  const s = String(text == null ? '' : text);
  if (s.length <= max) return s;
  const nota = `\n[… tăiat la ${max} de caractere; restul în ${unde}]`;
  let taiat = s.slice(0, Math.max(0, max - nota.length));
  if (/[\uD800-\uDBFF]$/.test(taiat)) taiat = taiat.slice(0, -1);
  return `${taiat}${nota}`.slice(0, max);
}

// ---------- Cine e cine ----------

function oamenii(loc) {
  const m = citesteYaml(path.join(loc, 'membri.yaml')).membri;
  return (Array.isArray(m) ? m : []).filter((x) => x && x.id).map((x) => ({ id: String(x.id), nume: x.nume ? String(x.nume) : String(x.id) }));
}

function numitor(loc) {
  const om = new Map(oamenii(loc).map((x) => [x.id, x.nume]));
  // agentul sistemului organizațional: „agentul Yobi”, niciodată „Yobi” singur (proba 122)
  const H = require('./harta');
  const roluri = new Map(incearca(() => H.citesteRoluri(loc), []).map((r) => [r.id, r.functie ? `${H.numeInText(r)} (${r.functie})` : H.numeInText(r)]));
  return (actor) => {
    const m = /^(om|asistent|rol):(.+)$/.exec(String(actor || ''));
    if (!m) return actor === 'sistem' ? 'sistemul' : 'fără responsabil';
    if (m[1] === 'om') return om.get(m[2]) || m[2];
    if (m[1] === 'asistent') return `asistentul lui ${om.get(m[2]) || m[2]}`;
    return roluri.get(m[2]) || `rolul ${m[2]}`;
  };
}

// ---------- Ce există ----------

const titluTask = (t) => {
  const parti = [STARE_TASK[t.stare], t.termen ? `până pe ${t.termen}` : null].filter(Boolean);
  return `„${scurt(t.titlu || t.id, 70)}”${parti.length ? `, ${parti.join(', ')}` : ''}`;
};
const ordineTask = (a, b) => String(a.termen || '9999').localeCompare(String(b.termen || '9999')) || String(a.titlu).localeCompare(String(b.titlu));

function taskurileDeschise(loc) {
  return incearca(() => require('./taskuri').toate(loc), []).filter((t) => !t.cos && TASK_DESCHIS.includes(t.stare));
}

function observatiileDeschise(loc) {
  const o = incearca(() => require('./jurnal').lista(loc, { stare: OBS_DESCHISA }), []);
  return o.sort((a, b) => OBS_DESCHISA.indexOf(a.stare) - OBS_DESCHISA.indexOf(b.stare) || String(a.id).localeCompare(String(b.id)));
}
const titluObs = (o) => `„${scurt(o.subiect || o.text, 70)}”`;

// Ultima notă a somnului: { data, n, deAnuntat: [{ om, text }], cazut }.
function ultimulSomn(loc) {
  let fis = [];
  try { fis = fs.readdirSync(path.join(loc, cale.somn())).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort(); } catch { return null; }
  if (!fis.length) return null;
  const data = fis[fis.length - 1].slice(0, 10);
  const S = incearca(() => require('./somn'), null);
  const n = S ? incearca(() => S.ceAmInvatat(loc, { de: data, pana: data }).n, 0) : 0;
  const deAnuntat = S ? incearca(() => S.deAnuntat(loc, { de: data, pana: data }), []) : [];
  const text = incearca(() => fs.readFileSync(path.join(loc, cale.notaSomnului(data)), 'utf8'), '');
  const cazut = /^- \*\*căzut\*\*: (.*)$/m.exec(text);
  return { data, n, deAnuntat, cazut: cazut ? scurt(cazut[1], 120) : null };
}

// ---------- Firele discuțiilor ----------

// Eticheta firului într-o notă: „De unde se continuă” (AGENTS.md) sau „Ce a rămas” (nota scrisă de somn), ca titlu, ca
// rând îngroșat sau ca început de rând, cu textul după două puncte sau în rândurile de sub titlu.
const ETICHETA = /^(?:#{1,4}\s*)?(?:[-*]\s+)?(?:\*\*|__)?\s*(de unde se continua|ce a ramas)\b/;
const NIMIC = /^(nimic|-+|—|nu e cazul|nimic deschis)\b/;

function fireleNotei(text) {
  const { corp } = frontmatter(text);
  const fire = [];
  let sub = false; // în rândurile de sub o etichetă fără text
  let luate = 0; // câte fire are eticheta de acum: un rând gol după ele o încheie
  let paragraf = [];
  let gard = false;
  const inchide = () => { if (paragraf.length) { fire.push(paragraf.join(' ')); luate += 1; } paragraf = []; };
  for (const r of String(corp).split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(r)) { gard = !gard; continue; }
    if (gard) continue;
    const n = fara(r).trim();
    const m = ETICHETA.exec(n);
    if (m) {
      inchide();
      const dupa = r.indexOf(':');
      const valoare = dupa >= 0 ? r.slice(dupa + 1).replace(/^[\s*_]+/, '') : '';
      if (peRand(valoare.replace(/[*_]/g, ''))) { fire.push(valoare); sub = false; } else { sub = true; luate = 0; }
      continue;
    }
    if (!sub) continue;
    if (/^#{1,6}\s/.test(r) || (/^\s*(?:\*\*|__)[^*_]+(?:\*\*|__)\s*:?\s*$/.test(r))) { inchide(); sub = false; continue; }
    const b = /^\s*(?:[-*]|\d+[.)])\s+(.*)$/.exec(r);
    if (b) { inchide(); fire.push(b[1]); luate += 1; continue; }
    if (!r.trim()) { inchide(); if (luate) sub = false; continue; }
    paragraf.push(r.trim());
  }
  inchide();
  return fire.map((x) => peRand(String(x).replace(/\*\*|__/g, ''))).filter((x) => x && !NIMIC.test(fara(x)));
}

// Ziua ultimei mișcări a unei note: data din nume și din antet (`data`, `actualizata`), cea mai nouă.
function ziuaNotei(f, text) {
  const { date } = frontmatter(text);
  const zile = [/^(\d{4}-\d{2}-\d{2})/.exec(f), /^(\d{4}-\d{2}-\d{2})/.exec(String(date.data || '')), /^(\d{4}-\d{2}-\d{2})/.exec(String(date.actualizata || ''))]
    .filter(Boolean).map((m) => m[1]);
  return zile.sort().pop() || null;
}

// Firele deschise din notele discuțiilor, cele mai noi întâi: [{ text, nota, data }]. Un fir fără mișcare de
// `MARGINI.zileFir` zile iese de aici și rămâne în notă. Același fir, scris în două note, apare o dată.
function fireleDeschise(loc, { azi = ziLocala() } = {}) {
  const dir = path.join(loc, cale.sesiuni());
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !f.includes('.varianta-')); } catch { return []; }
  const out = [];
  const vazute = new Set();
  const note = fis.map((f) => { const text = incearca(() => fs.readFileSync(path.join(dir, f), 'utf8'), ''); return { f, text, data: ziuaNotei(f, text) }; })
    .filter((x) => x.data && zileIntre(x.data, azi) < MARGINI.zileFir)
    .sort((a, b) => b.data.localeCompare(a.data) || b.f.localeCompare(a.f));
  for (const n of note) {
    for (const t of fireleNotei(n.text)) {
      const k = fara(t).replace(/[^a-z0-9]+/g, ' ').trim();
      if (vazute.has(k)) continue;
      vazute.add(k);
      out.push({ text: t, nota: `${cale.sesiuni()}/${n.f}`, data: n.data });
    }
  }
  return out;
}

// ---------- Starea ----------

// Secțiunile stării, cu rândurile lor întregi: [{ titlu, randuri, rest }], doar cele care au ceva.
function sectiuni(loc, { acum = new Date() } = {}) {
  const azi = ziLocala(acum);
  const nume = numitor(loc);
  const out = [];

  const taskuri = taskurileDeschise(loc);
  if (taskuri.length) {
    const pe = new Map();
    for (const t of taskuri) { const k = nume(t.responsabil); if (!pe.has(k)) pe.set(k, []); pe.get(k).push(t); }
    // pe om, primele trei după termen; restul, numărat
    const randuri = [...pe].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .map(([cine, l]) => `- ${cine} (${l.length}): ${l.sort(ordineTask).slice(0, 3).map(titluTask).join('; ')}${l.length > 3 ? `; și încă ${l.length - 3}` : ''}`);
    out.push({ titlu: `Taskurile deschise: ${taskuri.length}`, randuri, rest: '`task.js lista`' });
  }

  const cazuri = incearca(() => require('./cazuri').toate(loc), []).filter((c) => c.stare === 'deschis')
    .sort((a, b) => String(b.deschis_la).localeCompare(String(a.deschis_la)));
  if (cazuri.length) {
    out.push({ titlu: `Cazurile în lucru: ${cazuri.length}`, randuri: cazuri.map((c) => `- \`${c.proces}\`: „${scurt(c.titlu, 80)}”, din ${String(c.deschis_la).slice(0, 10)}`), rest: '`caz.js lista`' });
  }

  const obs = observatiileDeschise(loc);
  if (obs.length) {
    const deDiscutat = obs.filter((o) => o.stare === 'de_discutat').length;
    const la = (o) => incearca(() => { const r = require('./jurnal').cine(loc, o).seOcupa; return r && r.om ? nume(`om:${r.om}`) : null; }, null);
    out.push({
      titlu: `Observațiile care așteaptă: ${obs.length}${deDiscutat ? `, de discutat ${deDiscutat}` : ''}`,
      randuri: obs.map((o) => { const cine = la(o); return `- ${STARE_OBS[o.stare]}: ${titluObs(o)}${o.despre ? ` (${o.despre})` : ''}${cine ? `, la ${cine}` : ''}${o.alegeri.length ? `, cu ${o.alegeri.length} alegeri` : ''}`; }),
      rest: '`jurnal.js lista`',
    });
  }

  const cazute = incearca(() => require('./ceas').cazute(loc, { acum }), []);
  if (cazute.length) {
    const fel = { esuata: 'a căzut', asteapta: 'așteaptă' };
    out.push({ titlu: 'Rulările căzute', randuri: cazute.map((x) => `- \`${x.id}\` ${fel[x.rezultat]} (${String(x.inceput).slice(0, 10)})${x.rezumat ? `: ${scurt(x.rezumat, 100)}` : ''}`), rest: '`memorie/rulari/`' });
  }

  const somn = ultimulSomn(loc);
  if (somn) {
    const anunt = somn.deAnuntat.length ? `; de anunțat: ${[...new Set(somn.deAnuntat.map((x) => nume(`om:${x.om}`)))].join(', ')}` : '';
    const n = somn.n === 0 ? 'nimic nou de ținut minte' : somn.n === 1 ? 'un lucru notat' : `${somn.n} lucruri notate`;
    out.push({ titlu: 'Ultimul somn', randuri: [`- ${somn.data}: ${n}${somn.n ? ' (`consolidare.js invatat`; le spui omului când le cere)' : ''}${anunt}${somn.cazut ? `; căzut: ${somn.cazut}` : ''}`], rest: `\`${cale.notaSomnului(somn.data)}\`` });
  }

  const fire = fireleDeschise(loc, { azi });
  if (fire.length) {
    out.push({ titlu: 'Firele deschise ale discuțiilor', randuri: fire.map((f) => `- „${scurt(f.text, 120)}”, \`${f.nota}\``), rest: `\`${cale.sesiuni()}/\`` });
  }
  return out;
}

function cap(loc) {
  const nume = dateLoc(loc).nume || path.basename(loc);
  const aleTale = felulLocului(loc) === 'personal' ? '' : ' Ale tale le spune pornirea sesiunii.';
  return `# Starea locului „${nume}”\n\n${MARCA}, la sfârșitul fiecărei sesiuni și rulări; nu se scrie de mână.${aleTale}\n`;
}

// Textul stării, în marginea ei: fiecare secțiune își ține rândurile întâi; când nu încap, pierde rânduri secțiunea cea
// mai lungă, iar ce a rămas afară se spune într-un rând cu comanda care arată tot.
function text(loc, o = {}) {
  const S = sectiuni(loc, o).map((s) => ({ ...s, randuri: s.randuri.map((r) => scurt(r, RAND)) }));
  const capul = cap(loc);
  if (!S.length) return `${capul}\n${GOL}\n`;
  const luate = S.map((s) => s.randuri.length);
  const scrie = () => `${capul}${S.map((s, i) => {
    const rest = s.randuri.length - luate[i];
    return `\n## ${s.titlu}\n\n${[...s.randuri.slice(0, luate[i]), ...(rest ? [`- … și încă ${rest}: ${s.rest}`] : [])].join('\n')}\n`;
  }).join('')}`;
  let t = scrie();
  while (t.length > MARGINI.stare) {
    let k = -1;
    luate.forEach((n, i) => { if (n > 0 && (k < 0 || n >= luate[k])) k = i; });
    if (k < 0) break;
    luate[k] -= 1;
    t = scrie();
  }
  return incadreaza(t, MARGINI.stare, cale.stare());
}

// Starea scrisă de mână: are ceva în ea, nu e a programului și nu e starea goală din șablon.
function scrisaDeMana(t) {
  if (!String(t).trim() || t.includes(MARCA)) return false;
  const randuri = frontmatter(t).corp.split(/\r?\n/).map((r) => r.trim()).filter((r) => r && !/^#/.test(r));
  return !(t.includes(GOL) && randuri.every((r) => !/^[-*]\s/.test(r)));
}

// Punctele de sub „Fire active” (sau „Firele active”) ale unei stări scrise de mână, întregi.
function fireScrise(t) {
  const out = [];
  let in_ = false;
  for (const r of String(t).split(/\r?\n/)) {
    if (/^#{1,4}\s/.test(r)) { in_ = /^#{1,4}\s+fire(le)? active/.test(fara(r)); continue; }
    const m = in_ && /^\s*[-*]\s+(.*)$/.exec(r);
    if (m) out.push(peRand(m[1]));
  }
  return out;
}

// Starea veche, scrisă de mână, trece întreagă într-o notă a discuțiilor: nimic nu se pierde fără urmă.
function pastreazaStareaVeche(loc, vechi, azi) {
  const dir = path.join(loc, cale.sesiuni());
  fs.mkdirSync(dir, { recursive: true });
  let f = `${azi}-starea-scrisa-de-mana.md`;
  for (let n = 2; fs.existsSync(path.join(dir, f)); n++) f = `${azi}-starea-scrisa-de-mana-${n}.md`;
  const fire = fireScrise(vechi);
  const gard = vechi.includes('````') ? '~~~~~' : '````';
  const t = `---\ndata: ${azi}\nscrisa_de: program\n---\n# Starea scrisă de mână, până pe ${azi}\n\nStarea locului o face de acum programul (memoria organizației, §10). Ce era scris de mână în \`${cale.stare()}\` e păstrat aici întreg; firele active stau în stare încă ${MARGINI.zileFir} zile, apoi rămân doar aici.\n${fire.length ? `\n## De unde se continuă\n\n${fire.map((x) => `- ${x}`).join('\n')}\n` : ''}\n## Starea de dinainte, întreagă\n\n${gard}markdown\n${vechi.replace(/\s*$/, '')}\n${gard}\n`;
  fs.writeFileSync(path.join(dir, f), t);
  return `${cale.sesiuni()}/${f}`;
}

// Reface `memorie/stare.md`. Întoarce { scrisa, pastrata, text } sau null într-un folder care nu e loc.
function refa(loc, { acum = new Date() } = {}) {
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) return null;
  const f = path.join(loc, cale.stare());
  let vechi = null;
  try { vechi = fs.readFileSync(f, 'utf8'); } catch { /* lipsește */ }
  const pastrata = vechi != null && scrisaDeMana(vechi) ? pastreazaStareaVeche(loc, vechi, ziLocala(acum)) : null;
  const t = text(loc, { acum });
  if (vechi === t) return { scrisa: false, pastrata, text: t };
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, t);
  fs.renameSync(tmp, f);
  return { scrisa: true, pastrata, text: t };
}

// ---------- Ale tale ----------

// Rândul responsabilului, într-o organizație cu mai mulți oameni: cine răspunde de regulament și cum se află
// responsabilul unui proces. Regula și standardul se scriu doar la vorba lor (memoria organizației §3, §4).
function randResponsabil(loc, om, membri) {
  const r = incearca(() => require('./responsabil').responsabil(loc, 'organizatie'), null);
  const nume = r && r.om ? (membri.find((m) => m.id === r.om) || {}).nume || r.om : 'responsabilul organizației';
  if (r && r.om === om) return `- de regulament (\`reguli.md\`) răspunzi tu: o regulă spusă de tine o scrii acolo pe loc; de un proces răspunde responsabilul lui (\`model.js responsabil proces:<id>\`), iar standardul lui îl scrii doar la vorba lui.`;
  return `- de regulament (\`reguli.md\`) răspunde ${nume}, nu tu: o regulă spusă de tine nu o scrii în \`reguli.md\`, ci ca observație pentru ${nume} (\`jurnal.js adauga\`); la fel standardul unui proces, al cărui responsabil îl afli cu \`model.js responsabil proces:<id>\`.`;
}

// Ce e al omului de la calculator, pentru pornirea sesiunii într-o organizație cu mai mulți oameni: taskurile lui (ca
// om, prin asistentul lui sau ca titular al rolului), ce are de hotărât ca responsabil (observațiile deschise de care se
// ocupă, `responsabil.js`) și ce i-a lăsat ultimul somn. Restul e în stare. În locul personal și într-o organizație cu
// un singur om, starea e toată a lui: nimic aici.
// `dimineata`: rândurile de dimineață ale omului care nu are procesul dimineții (`dimineata.laPornire`, memoria
// organizației §6), deja făcute rând (`dimineata.randPornire`); intră aici, în marginea lui „ale tale”, și într-o
// organizație cu un singur om.
function aleTale(loc, om, { numeOm = null, acum = new Date(), dimineata = null } = {}) {
  if (felulLocului(loc) === 'personal') return '';
  const membri = oamenii(loc);
  if (!membri.some((m) => m.id === om) || (membri.length < 2 && !dimineata)) return '';
  const nume = numeOm || membri.find((m) => m.id === om).nume;
  const randuri = [];
  if (membri.length >= 2) {
    const model = require('./model');
    const roluri = incearca(() => require('./harta').citesteRoluri(loc), []).filter((r) => model.titulari(loc, r.id).includes(om)).map((r) => r.id);
    const alLui = (a) => { const m = /^(om|asistent|rol):(.+)$/.exec(String(a || '')); return !!m && (m[1] === 'rol' ? roluri.includes(m[2]) : m[2] === om); };
    const taskuri = taskurileDeschise(loc).filter((t) => alLui(t.responsabil)).sort(ordineTask);
    if (taskuri.length) randuri.push(`- taskurile tale (${taskuri.length}): ${taskuri.map(titluTask).join('; ')}`);
    const R = require('./responsabil');
    const deHotarat = observatiileDeschise(loc).filter((o) => incearca(() => R.cine(loc, o.despre).seOcupa.oameni.includes(om), false));
    if (deHotarat.length) {
      randuri.push(`- de hotărât de tine, ca responsabil (${deHotarat.length}): ${deHotarat.map((o) => `${titluObs(o)} (\`${o.id}\`, ${STARE_OBS[o.stare]}${o.alegeri.length ? `; se închide cu o alegere: ${o.alegeri.map((x, i) => `${i + 1}. ${scurt(x, 40)}`).join(', ')}` : ''})`).join('; ')}`);
    }
    const somn = ultimulSomn(loc);
    const anunt = somn ? somn.deAnuntat.filter((x) => x.om === om) : [];
    if (anunt.length) randuri.push(`- de la somnul din ${somn.data}: ${anunt.map((x) => scurt(x.text, 160)).join('; ')}`);
  }
  if (dimineata) randuri.push(`- ${dimineata}`);
  // Cine răspunde de regulament (raportul 93; memoria organizației §3, §4): regula o scrie sesiunea doar la vorba
  // responsabilului ei, deci agentul îl află fără să caute. Rândul vine ultimul, ca rândurile omului să rămână întâi.
  if (membri.length >= 2) randuri.push(randResponsabil(loc, om, membri));
  if (!randuri.length) return '';
  const capul = `founderOS: ale tale, ${nume}, întâi; restul e în starea locului (\`${cale.stare()}\`):\n`;
  const lim = MARGINI.aleTale - capul.length - 1;
  let t = randuri.map((r) => scurt(r, Math.max(120, Math.floor(lim / randuri.length)))).join('\n');
  if (t.length > lim) t = incadreaza(t, lim, cale.stare());
  return `${capul}${t}\n`;
}

module.exports = { MARCA, GOL, incadreaza, sectiuni, text, refa, aleTale, fireleNotei, fireleDeschise, scrisaDeMana, pastreazaStareaVeche };
