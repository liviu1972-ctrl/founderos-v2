'use strict';
// Migrarea unui loc din v1 (§6, §16): fișierele urmărite de Git în OS-ul v1 se copiază în structura v2,
// cu identificatorii păstrați și legăturile relative rescrise spre căile noi; la sfârșit se verifică legăturile.
// Ce scrie migrarea se ține într-un manifest (`.founderos/migrare.json`). Refacerea șterge doar ce e în manifest,
// așa că tot ce s-a născut în v2 (fișele și caietele rolurilor personale, de exemplu) rămâne neatins.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { frontmatter, parseaza } = require('./yaml');
const { peUnRand } = require('./harta');
const { dinV1 } = require('./conversatii');
const { faraCod, faraFrontmatter, ancore } = require('./legaturi');

const MANIFEST = '.founderos/migrare.json';
const posix = (p) => p.split(path.sep).join('/');

// Rolurile personale din v1 (asistentul, coach-ul și pachetul personal) și numele lor în v2: merg cu omul în orice loc.
// Celelalte roluri active ale unui OS personal rămân roluri ale locului personal, ca la o firmă.
const PERSONALE_V1 = { assistant: 'personal-asistent', coach: 'personal-coach', 'health-energy': 'personal-sanatate',
  'family-relationships': 'personal-familie', learning: 'personal-invatare' };
const PACHET_PERSONAL = ['assistant', 'coach', 'health-energy', 'family-relationships', 'learning'];

// Nu se copiază: adaptoarele v1, datele locale, conectorii locului, secretele.
const SARITE = [/^\.git\//, /^\.claude\/(?!agent-memory\/)/, /^\.codex\//, /^\.agents\//, /^data\//, /^\.scratch\//, /^node_modules\//,
  /^_arhiva\//, /^integrations\//, /^\.obsidian\//, /^\.mcp\.json$/, /(^|\/)\.env(\..*)?$/, /\.(pem|key|p12|pfx)$/i, /\.local\./,
  /^\.gitignore$/, /^\.gitattributes$/];
const CHEIE = [
  /\b(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[abpr]-[A-Za-z0-9-]{20,}|AIza[0-9A-Za-z_-]{35}|pat[A-Za-z0-9]{14}\.[a-f0-9]{64})/,
  /\b[A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|API_KEY|PRIVATE_KEY|ACCESS_KEY)[A-Z0-9_]*\s*[=:]\s*"?[A-Za-z0-9_\-./+]{20,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

// Calea v2 a unui fișier v1, sau null dacă nu se copiază.
// `active`: rolurile active din organigrama v1; fără ea, într-un loc personal se așază doar rolurile personale.
function mapeaza(rel, fel, active = null) {
  const alLocului = (id) => (fel === 'firma' ? !PACHET_PERSONAL.includes(id) : !!active && active.has(id) && !PERSONALE_V1[id]);
  if (SARITE.some((re) => re.test(rel))) return null;
  let m;
  if ((m = rel.match(/^domains\/(.+)$/))) return `proiecte/${m[1]}`;
  if ((m = rel.match(/^knowledge\/(.+)$/))) return `cunoastere/${m[1]}`;
  if (rel === 'memory/working.md') return 'memorie/stare.md';
  if ((m = rel.match(/^memory\/journal\/(.+)$/))) return `memorie/jurnal/${m[1]}`;
  if ((m = rel.match(/^memory\/decisions\/(.+)$/))) return `memorie/decizii/${m[1]}`;
  if ((m = rel.match(/^memory\/lessons\/(.+)$/))) return `memorie/lectii/${m[1]}`;
  // conversațiile v1 intră ca text, ca să fie căutate și citite la fel ca cele v2; brutul rămâne în v1
  if ((m = rel.match(/^memory\/arhiva\/conversatii\/(.+)\.ndjson$/))) return `memorie/conversatii/v1/${m[1]}.md`;
  if ((m = rel.match(/^memory\/arhiva\/conversatii\/(.+)$/))) return `memorie/conversatii/v1/${m[1]}`;
  if ((m = rel.match(/^memory\/(.+)$/))) return `memorie/${m[1]}`;
  if ((m = rel.match(/^\.claude\/agent-memory\/([^/]+)\/(.+)$/))) {
    const [, id, rest] = m;
    if (fel === 'personal' && PERSONALE_V1[id] && (!active || active.has(id))) return `roluri/${PERSONALE_V1[id]}/caiet/v1/${rest}`;
    if (alLocului(id)) return `roluri/${id}/caiet/v1/${rest}`;
    return `cunoastere/istoric/v1/agent-memory/${id}/${rest}`;
  }
  if ((m = rel.match(/^org\/roles\/([^/]+)\.md$/)) && m[1] !== 'README') {
    const id = m[1];
    if (fel === 'personal' && PERSONALE_V1[id] && (!active || active.has(id))) return `roluri/${PERSONALE_V1[id]}/fisa-v1.md`;
    if (alLocului(id)) return `roluri/${id}/fisa-v1.md`;
    return `cunoastere/istoric/v1/org/roles/${id}.md`;
  }
  if ((m = rel.match(/^dna\/(.+)$/))) return fel === 'personal' ? `cunoastere/profil/${m[1]}` : `cunoastere/istoric/v1/dna/${m[1]}`;
  if ((m = rel.match(/^(docs|rapoarte|research)\/(.+)$/))) return `cunoastere/istoric/${m[1]}/${m[2]}`;
  if (rel === 'PROGRES.md') return 'cunoastere/istoric/PROGRES.md';
  return `cunoastere/istoric/v1/${rel}`;
}

// Un fișier pus de șablon și neatins (starea goală) cedează locul celui din v1.
const dinSablon = (p) => p.endsWith(path.join('memorie', 'stare.md')) && fs.readFileSync(p, 'utf8').includes('Nimic în lucru încă.');

const esteText = (rel) => /\.(md|ya?ml|json|txt|csv|toml|js|html?)$/i.test(rel);

// ---------- Legăturile ----------

const LEGATURA = /(\]\()(<[^>]+>|[^)\s]+)(\s+"[^"]*")?\)/g;
const exterioara = (t) => /^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(t) || path.isAbsolute(t) || /^[a-zA-Z]:[\\/]/.test(t);

// Rescrie legăturile relative spre căile noi. `ctx.explicate` primește legăturile care nu pot duce
// în loc, cu motivul lor: spre afară (primesc calea întreagă), spre ce nu se copiază, rupte deja în v1.
function rescrieLegaturi(text, vecheRel, nouRel, harta, ctx = { sursa: null, explicate: [] }) {
  const deLa = path.posix.dirname(vecheRel);
  const explica = (tinta, motiv) => ctx.explicate.push({ fisier: nouRel, tinta, motiv });
  return text.replace(LEGATURA, (tot, inceput, tinta, titlu = '') => {
    const t = tinta.replace(/^<|>$/g, '');
    if (exterioara(t)) return tot;
    const [cale, ancora] = t.split('#');
    if (!cale) return tot;
    let veche;
    try { veche = path.posix.normalize(path.posix.join(deLa, decodeURI(cale))); } catch { return tot; }
    if (veche.startsWith('..')) {
      if (!ctx.sursa) return tot;
      // în afara OS-ului v1 (programul v1, alt OS): aceeași țintă, cu calea întreagă
      const abs = posix(path.resolve(ctx.sursa, veche));
      explica(t, 'în afara locului (programul v1 sau alt OS): duce la calea întreagă');
      return `${inceput}<${abs}${ancora !== undefined ? `#${ancora}` : ''}>${titlu})`;
    }
    const noua = harta.get(veche) || harta.get(veche.replace(/\/$/, '')) || dirMapat(veche, harta);
    if (!noua) {
      if (ctx.sursa) explica(t, fs.existsSync(path.join(ctx.sursa, veche)) ? 'spre ce nu se copiază (adaptoarele v1, date locale, conectori, secrete)' : 'ruptă și în v1');
      return tot;
    }
    let rel = path.posix.relative(path.posix.dirname(nouRel), noua) || path.posix.basename(noua);
    if (/\s/.test(rel)) rel = `<${rel}>`;
    return `${inceput}${rel}${ancora !== undefined ? `#${ancora}` : ''}${titlu})`;
  });
}

// O legătură spre un folder: folderul v2 al primului fișier din el.
function dirMapat(veche, harta) {
  const pref = `${veche.replace(/\/$/, '')}/`;
  for (const [v, n] of harta) {
    if (v.startsWith(pref)) {
      const restV = v.slice(pref.length);
      if (n.endsWith(restV)) return n.slice(0, n.length - restV.length - 1);
    }
  }
  return null;
}

// Legăturile relative rupte din fișierele Markdown date: { fisier, tinta, motiv }. Ca în v1 (`tools/legaturi.js`),
// legăturile din cod nu se socotesc, iar o ancoră (`fisier.md#titlu` sau `#titlu`) trebuie să existe în fișierul țintă.
function verificaLegaturi(loc, fisiere) {
  const rupte = [];
  const cache = new Map();
  const ancoreDin = (r) => {
    if (!cache.has(r)) cache.set(r, ancore(fs.readFileSync(path.join(loc, r), 'utf8')));
    return cache.get(r);
  };
  const decod = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  for (const rel of fisiere.filter((f) => f.endsWith('.md'))) {
    const text = faraCod(faraFrontmatter(fs.readFileSync(path.join(loc, rel), 'utf8')));
    for (const m of text.matchAll(LEGATURA)) {
      const t = m[2].replace(/^<|>$/g, '');
      if (exterioara(t) && !t.startsWith('#')) continue;
      const diez = t.indexOf('#');
      const cale = diez < 0 ? t : t.slice(0, diez);
      const ancora = diez < 0 ? '' : decod(t.slice(diez + 1));
      let tinta = rel;
      if (cale) {
        try { tinta = path.posix.normalize(path.posix.join(path.posix.dirname(rel), decodeURI(cale))); } catch { tinta = cale; }
        if (tinta.startsWith('..')) { rupte.push({ fisier: rel, tinta: t, motiv: 'în afara locului (programul v1 sau alt OS)' }); continue; }
        if (!fs.existsSync(path.join(loc, tinta))) { rupte.push({ fisier: rel, tinta: t, motiv: 'lipsea și în v1 sau n-a fost copiată' }); continue; }
      }
      if (!ancora || !tinta.endsWith('.md') || !fs.statSync(path.join(loc, tinta)).isFile()) continue;
      const a = ancoreDin(tinta);
      if (!a.has(ancora) && !a.has(ancora.toLowerCase())) rupte.push({ fisier: rel, tinta: t, motiv: `ancora #${ancora} nu există` });
    }
  }
  return rupte;
}

// ---------- Rolurile firmei: fișa v2 din v1 ----------

function citesteYaml(p) { return fs.existsSync(p) ? parseaza(fs.readFileSync(p, 'utf8')) : {}; }

function persoana(skin, id) {
  const r = (skin.roles || {})[id] || {};
  return { personaj: r.name || id, voce: [r.voice, r.tone, r.style].filter(Boolean).join('; ') };
}

// Fișa v2 a unui rol al firmei, din organigrama, rolul din program și personajul skin-ului v1.
function fisaRolFirma(id, sursa, programV1, skin, titular) {
  // rolurile din program, din pachetele de roluri și din pachetele de unelte (specialistul unei aplicații)
  const caiRol = [path.join(programV1, 'roles', `${id}.md`), ...['business', 'personal'].map((p) => path.join(programV1, 'packs', 'roles', p, `${id}.md`)),
    path.join(programV1, 'packs', 'tools', id, 'roles', `${id}.md`)];
  const rolProgram = caiRol.find((p) => fs.existsSync(p));
  const { date, corp } = rolProgram ? frontmatter(fs.readFileSync(rolProgram, 'utf8')) : { date: {}, corp: '' };
  const { personaj, voce } = persoana(skin, id);
  const functie = date.title || id;
  const local = path.join(sursa, 'org', 'roles', `${id}.md`);
  const yaml = (s) => JSON.stringify(String(s));
  return `---
id: ${id}
personaj: ${yaml(personaj)}
voce: ${yaml(voce)}
functie: ${yaml(functie)}
se_ocupa_de: ${yaml(peUnRand(date.mandate || ''))}
titular: ${titular}
unelte: []
face_singur: []
intreaba_omul: [trimite-in-afara, sterge, plateste]
nu_face: []
---

# ${personaj}, ${functie}

Repetiție: fișă făcută automat din v1 (rolul \`${id}\` din program${fs.existsSync(local) ? ', cu completările locului din `fisa-v1.md`' : ''} și personajul din skin-ul v1). Se rescrie la trecere.

## Mandatul

${String(date.mandate || '').trim() || '…'}

${corp.trim()}
`;
}

// Fișa v2 a unui rol personal din v1: merge cu omul, deci semnează cu personajul și omul și nu trimite nimic singur.
function fisaRolPersonal(idV1, idV2, sursa, programV1, skin, om, numeOm) {
  const rolProgram = [path.join(programV1, 'roles', `${idV1}.md`), path.join(programV1, 'packs', 'roles', 'personal', `${idV1}.md`)].find((p) => fs.existsSync(p));
  const { date, corp } = rolProgram ? frontmatter(fs.readFileSync(rolProgram, 'utf8')) : { date: {}, corp: '' };
  const { personaj, voce } = persoana(skin, idV1);
  const functie = date.title || idV1;
  const local = fs.existsSync(path.join(sursa, 'org', 'roles', `${idV1}.md`));
  const yaml = (s) => JSON.stringify(String(s));
  return `---
id: ${idV2}
personaj: ${yaml(personaj)}
voce: ${yaml(voce)}
functie: ${yaml(functie)}
semneaza: ${yaml(`${personaj} (${functie}, pentru ${numeOm})`)}
se_ocupa_de: ${yaml(peUnRand(date.mandate || ''))}
titular: ${om}
unelte: []
face_singur: []
intreaba_omul: []
nu_face: [trimite-email, trimite-whatsapp, partajeaza, sterge, sterge-definitiv]
---

# ${personaj}, ${functie}

Sursa: rolul \`${idV1}\` din founderOS v1 și personajul din skin-ul v1, fără întrebări noi${local ? '; completările din v1 sunt în `fisa-v1.md`' : ''}.

## Mandatul

${String(date.mandate || '').trim() || '…'}

${corp.trim().replace(/^# .*\r?\n+/, '').trim()}

## Cum lucrez

- Ce aflu despre ${numeOm} rămâne în locul lui personal și nu intră în livrabilele unei firme.
- Ce învăț scriu în caietul meu de aici, cu data, sursa și proveniența.
`;
}

// ---------- Migrarea ----------

// Starea din fișa unui rol: `stare: pregatit` în antet sau, pentru un rol pornit, niciun rând.
function puneStare(caleFisa, pregatit) {
  const t = fs.readFileSync(caleFisa, 'utf8');
  const fara = t.replace(/^(---\r?\n[\s\S]*?)^stare:.*\r?\n([\s\S]*?^---)/m, '$1$2');
  const nou = pregatit ? fara.replace(/^(---\r?\nid:.*\r?\n)/, '$1stare: pregatit\n') : fara;
  if (nou !== t) fs.writeFileSync(caleFisa, nou);
}

function scrieCheie(caleYaml, cheie, valoare) {
  let t = fs.readFileSync(caleYaml, 'utf8');
  const rand = `${cheie}: ${valoare}`;
  t = new RegExp(`^${cheie}:.*$`, 'm').test(t) ? t.replace(new RegExp(`^${cheie}:.*$`, 'm'), rand) : `${t.replace(/\n*$/, '\n')}${rand}\n`;
  fs.writeFileSync(caleYaml, t);
}

// sursa: folderul OS-ului v1; loc: locul v2 (există deja, făcut cu loc-nou). Întoarce raportul.
// `roluri`: într-un loc personal, rolurile care se păstrează pe lângă asistent (id-urile v1); fără ea, toate cele pornite.
// `pregatite`: dintre ele, cele care intră cu fișa făcută, dar nepornite (§7).
function migreaza({ sursa, loc, repetitie = true, titular, roluri = null, pregatite = [] }) {
  const date = citesteYaml(path.join(loc, 'loc.yaml'));
  const fel = date.fel;
  if (!['personal', 'firma'].includes(fel)) throw new Error(`${loc} nu e un loc v2 (lipsește loc.yaml).`);
  const programV1 = path.join(path.dirname(sursa), 'founderOS');
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: sursa, encoding: 'utf8' }).trim();
  const urmarite = execFileSync('git', ['ls-files', '-z'], { cwd: sursa, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);

  // 1. Refacerea: se șterge doar ce a scris migrarea trecută.
  const caleManifest = path.join(loc, MANIFEST);
  const vechi = fs.existsSync(caleManifest) ? JSON.parse(fs.readFileSync(caleManifest, 'utf8')) : { fisiere: [] };
  for (const f of vechi.fisiere) {
    fs.rmSync(path.join(loc, f), { force: true });
    // folderele rămase goale pleacă și ele, ca un rol scos între timp să nu lase un folder fără fișă
    for (let d = path.dirname(path.join(loc, f)); d.startsWith(loc + path.sep); d = path.dirname(d)) {
      try { fs.rmdirSync(d); } catch { break; }
    }
  }

  // 2. Harta căilor.
  const organigrama = citesteYaml(path.join(sursa, 'org', 'chart.yaml'));
  const pornite = Object.entries(organigrama.roles || {}).filter(([, r]) => r && r.status === 'active').map(([id]) => id);
  const lipsa = (roluri || []).filter((id) => !pornite.includes(id));
  if (lipsa.length) throw new Error(`Rolurile cerute nu sunt pornite în v1: ${lipsa.join(', ')}.`);
  // asistentul personal vine mereu (§5); din celelalte rămân cele alese de om
  const active = new Set(pornite.filter((id) => fel !== 'personal' || !roluri || id === 'assistant' || roluri.includes(id)));
  const nealese = pregatite.filter((id) => !active.has(id));
  if (nealese.length) throw new Error(`Rolurile pregătite nu sunt printre cele păstrate: ${nealese.join(', ')}.`);
  const harta = new Map();
  for (const rel of urmarite) {
    const nou = mapeaza(rel, fel, active);
    if (nou && fs.existsSync(path.join(sursa, rel))) harta.set(rel, nou);
  }

  // 3. Copierea, cu legăturile rescrise; ce e născut în v2 nu se suprascrie.
  const scrise = [];
  const pastrate = [];
  const cuChei = [];
  const ctx = { sursa, explicate: [] };
  for (const [rel, nou] of harta) {
    const tinta = path.join(loc, nou);
    if (fs.existsSync(tinta) && !dinSablon(tinta)) { pastrate.push(nou); continue; }
    let continut = fs.readFileSync(path.join(sursa, rel));
    if (/^memory\/arhiva\/conversatii\/.+\.ndjson$/.test(rel)) {
      continut = Buffer.from(dinV1(continut.toString('utf8'), { sursa: `v1:${rel}` }), 'utf8');
    } else if (esteText(rel)) {
      let text = continut.toString('utf8');
      if (CHEIE.some((re) => re.test(text))) { cuChei.push(rel); continue; }
      if (rel.endsWith('.md')) text = rescrieLegaturi(text, rel, nou, harta, ctx);
      continut = Buffer.from(text, 'utf8');
    }
    fs.mkdirSync(path.dirname(tinta), { recursive: true });
    fs.writeFileSync(tinta, continut);
    scrise.push(nou);
  }

  // 4. Rolurile: o fișă v2 pentru fiecare rol activ, ca rolurile să poată fi chemate. Într-o firmă, rolurile ei, fără cele
  // personale; în locul personal, rolurile personale (`personal-…`, merg cu omul) și celelalte, ca roluri ale locului.
  {
    const os = citesteYaml(path.join(sursa, 'os.yaml'));
    const skin = citesteYaml(path.join(programV1, 'skins', `${os.skin || 'corporate-ro'}.yaml`));
    for (const id of active) {
      if (fel === 'firma' && PACHET_PERSONAL.includes(id)) continue;
      const personal = fel === 'personal' && PERSONALE_V1[id];
      const dir = personal || id;
      const rel = `roluri/${dir}/fisa.md`;
      if (fs.existsSync(path.join(loc, rel))) { puneStare(path.join(loc, rel), pregatite.includes(id)); pastrate.push(rel); continue; }
      fs.mkdirSync(path.join(loc, 'roluri', dir), { recursive: true });
      fs.writeFileSync(path.join(loc, rel), personal
        ? fisaRolPersonal(id, personal, sursa, programV1, skin, titular, date.nume || titular)
        : fisaRolFirma(id, sursa, programV1, skin, titular));
      puneStare(path.join(loc, rel), pregatite.includes(id));
      scrise.push(rel);
    }
  }

  // 4b. Standardul proiectului (al doilea sertar, §9): în v1 stă în secțiunea „Reguli” din `proiect.md`.
  for (const nou of scrise.filter((x) => /^proiecte\/[^/]+\/proiect\.md$/.test(x))) {
    const rel = nou.replace(/proiect\.md$/, 'standard.md');
    if (fs.existsSync(path.join(loc, rel))) { pastrate.push(rel); continue; }
    const reguli = /^## Reguli\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(fs.readFileSync(path.join(loc, nou), 'utf8'));
    if (!reguli || !reguli[1].trim()) continue;
    fs.writeFileSync(path.join(loc, rel), `# Standardul proiectului\n\nDin v1, secțiunea „Reguli” din [proiect.md](proiect.md).\n\n${reguli[1].trim()}\n`);
    scrise.push(rel);
  }

  // 5. Locul știe ce e: repetiție, din ce sursă, de când.
  if (repetitie) scrieCheie(path.join(loc, 'loc.yaml'), 'repetitie', 'true');
  else fs.writeFileSync(path.join(loc, 'loc.yaml'), fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8').replace(/^repetitie:.*\r?\n/m, '')); // la trecere, marca dispare (§16)
  scrieCheie(path.join(loc, 'loc.yaml'), 'sursa_v1', JSON.stringify(posix(sursa)));
  scrieCheie(path.join(loc, 'loc.yaml'), 'sursa_commit', commit.slice(0, 12));

  fs.mkdirSync(path.dirname(caleManifest), { recursive: true });
  const manifest = { sursa: posix(sursa), commit, copiata: new Date().toISOString(), repetitie, fisiere: scrise.sort() };
  fs.writeFileSync(caleManifest, `${JSON.stringify(manifest, null, 1)}\n`);

  // Verificarea: orice legătură care nu duce nicăieri și n-are un motiv de mai sus e ruptă de migrare.
  const cunoscute = new Set(ctx.explicate.map((x) => `${x.fisier}\n${x.tinta}`));
  const gasite = verificaLegaturi(loc, scrise).filter((x) => !cunoscute.has(`${x.fisier}\n${x.tinta}`));
  // migrarea nu schimbă titlurile și păstrează ancora fiecărei legături, deci o ancoră fără titlu lipsea și în v1
  const eAncora = (x) => x.motiv.startsWith('ancora ');
  for (const x of gasite.filter(eAncora)) ctx.explicate.push({ fisier: x.fisier, tinta: x.tinta, motiv: 'ancoră fără titlu, ruptă și în v1' });
  const rupte = gasite.filter((x) => !eAncora(x));
  return { commit, copiate: scrise.length, sarite: urmarite.length - harta.size, pastrate, cuChei, explicate: ctx.explicate, rupte };
}

module.exports = { migreaza, mapeaza, rescrieLegaturi, verificaLegaturi, MANIFEST };
