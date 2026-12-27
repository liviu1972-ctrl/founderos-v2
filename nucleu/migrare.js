'use strict';
// Migrarea unui loc din v1 (§6, §16): fișierele urmărite de Git în OS-ul v1 se așază în structura unui loc, după
// metodologie, cu legăturile relative rescrise spre căile noi; la sfârșit se verifică legăturile.
//   domains/<d>/            → crestere/proiecte/<d>/, cu un `proiect.md` scris de migrare; „Reguli” devine `standard.md`
//   domains/<d>/lucrari/*   → livrabile/<id>.md, cu antetul livrabilului (materialele, într-un folder alături)
//   domains/<d>/sarcini/*   → taskuri/<an>/t-….md, în contractul `task-v1` (id-ul `s-…` devine `t-…`)
//   org/rutine.yaml         → câte un proces în operational/procese/<id>/, cu o activitate autonomă, în probă
// Omul alege ce domenii vin (`proiecte`); `listaProiecte` i le arată, fără să migreze nimic.
// Ce scrie migrarea se ține într-un manifest (`.founderos/migrare.json`). Refacerea șterge doar ce e în manifest,
// așa că tot ce s-a născut în loc (fișele și caietele rolurilor personale, de exemplu) rămâne neatins.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { frontmatter, parseaza } = require('./yaml');
const { dinV1 } = require('./conversatii');
const { faraCod, faraFrontmatter, ancore } = require('./legaturi');
const { ID, cale, membri } = require('./structura');
const antet = require('./antet');
const taskuri = require('./taskuri');

const MANIFEST = '.founderos/migrare.json';
const posix = (p) => p.split(path.sep).join('/');
const peUnRand = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

// Rolurile personale din v1 (asistentul, coach-ul și pachetul personal) și numele lor de acum: merg cu omul în orice loc.
// Celelalte roluri active ale unui OS personal rămân roluri ale locului personal, ca la o organizație.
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

// Fișierele unui domeniu v1 care își schimbă forma, nu doar locul.
const TASK_V1 = /^domains\/([^/]+)\/sarcini\/s-(\d{8}-[a-z0-9]{8})\.md$/;
const LIVRABIL_V1 = /^domains\/([^/]+)\/lucrari\/([^/]+)\.md$/;
const PROIECT_V1 = /^domains\/([^/]+)\/proiect\.md$/;
const DOMENIU = /^domains\/([^/]+)\/(.+)$/;

// Calea din loc a unui fișier v1, sau null dacă nu se copiază.
// `active`: rolurile active din organigrama v1; fără ea, într-un loc personal se așază doar rolurile personale.
// `proiecte`: domeniile alese de om; fără ea, vin toate.
function mapeaza(rel, fel, active = null, proiecte = null) {
  const alLocului = (id) => (fel !== 'personal' ? !PACHET_PERSONAL.includes(id) : !!active && active.has(id) && !PERSONALE_V1[id]);
  if (SARITE.some((re) => re.test(rel))) return null;
  let m;
  if ((m = rel.match(DOMENIU))) {
    const [, d, rest] = m;
    if (proiecte && !proiecte.has(d)) return null;
    let x;
    // taskurile stau toate într-un loc, pe ani; anul e cel din id, iar fișierul nu se mai mută
    if ((x = rest.match(/^sarcini\/s-(\d{8}-[a-z0-9]{8})\.md$/))) return cale.task(`t-${x[1]}`);
    // orice altceva din folderul lor (varianta lăsată de sincronizare) nu e un task: rămâne istorie
    if (/^sarcini\//.test(rest)) return `cunoastere/istoric/v1/${rel}`;
    if ((x = rest.match(/^lucrari\/(.+)$/))) return `${cale.livrabile(d)}/${x[1]}`;
    return `${cale.dirProiect(d)}/${rest}`;
  }
  if ((m = rel.match(/^knowledge\/(.+)$/))) return `cunoastere/${m[1]}`;
  if (rel === 'memory/working.md') return 'memorie/stare.md';
  if ((m = rel.match(/^memory\/journal\/(.+)$/))) return `${cale.sesiuni()}/${m[1]}`;
  if ((m = rel.match(/^memory\/decisions\/(.+)$/))) return `memorie/decizii/${m[1]}`;
  if ((m = rel.match(/^memory\/lessons\/(.+)$/))) return `memorie/lectii/${m[1]}`;
  // conversațiile v1 intră ca text, ca să fie căutate și citite la fel ca cele de acum; brutul rămâne în v1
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
const dinSablon = (p) => p.endsWith(path.join(...cale.stare().split('/'))) && fs.readFileSync(p, 'utf8').includes('Nimic în lucru încă.');

const esteText = (rel) => /\.(md|ya?ml|json|txt|csv|toml|js|html?)$/i.test(rel);

// ---------- Legăturile ----------

const LEGATURA = /(\]\()(<[^>]+>|[^)\s]+)(\s+"[^"]*")?\)/g;
const exterioara = (t) => /^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(t) || path.isAbsolute(t) || /^[a-zA-Z]:[\\/]/.test(t);

// Rescrie legăturile relative spre căile noi. `ctx.explicate` primește legăturile care nu pot duce
// în loc, cu motivul lor: spre afară (primesc calea întreagă), spre ce nu se copiază, rupte deja în v1.
// `ctx.proiecte`: domeniile alese; o legătură spre un domeniu neales are motivul ei.
function rescrieLegaturi(text, vecheRel, nouRel, harta, ctx = { sursa: null, explicate: [] }) {
  const deLa = path.posix.dirname(vecheRel);
  const explica = (tinta, motiv) => ctx.explicate.push({ fisier: nouRel, tinta, motiv });
  return text.replace(LEGATURA, (tot, inceput, tinta, titlu = '') => {
    const t = tinta.replace(/^<|>$/g, '');
    if (exterioara(t)) return tot;
    const [cale_, ancora] = t.split('#');
    if (!cale_) return tot;
    let veche;
    try { veche = path.posix.normalize(path.posix.join(deLa, decodeURI(cale_))); } catch { return tot; }
    if (veche.startsWith('..')) {
      if (!ctx.sursa) return tot;
      // în afara OS-ului v1 (programul v1, alt OS): aceeași țintă, cu calea întreagă
      const abs = posix(path.resolve(ctx.sursa, veche));
      explica(t, 'în afara locului (programul v1 sau alt OS): duce la calea întreagă');
      return `${inceput}<${abs}${ancora !== undefined ? `#${ancora}` : ''}>${titlu})`;
    }
    const noua = harta.get(veche) || harta.get(veche.replace(/\/$/, '')) || dirMapat(veche, harta);
    if (!noua) {
      if (ctx.sursa) {
        const d = /^domains\/([^/]+)(\/|$)/.exec(veche);
        const neales = d && ctx.proiecte && !ctx.proiecte.has(d[1]);
        explica(t, !fs.existsSync(path.join(ctx.sursa, veche)) ? 'ruptă și în v1'
          : neales ? 'spre un domeniu din v1 care n-a fost ales ca proiect' : 'spre ce nu se copiază (adaptoarele v1, date locale, conectori, secrete)');
      }
      return tot;
    }
    let rel = path.posix.relative(path.posix.dirname(nouRel), noua) || path.posix.basename(noua);
    if (/\s/.test(rel)) rel = `<${rel}>`;
    return `${inceput}${rel}${ancora !== undefined ? `#${ancora}` : ''}${titlu})`;
  });
}

// O legătură spre un folder: folderul din loc al primului fișier din el. Folderele unui domeniu își schimbă și
// numele (`lucrari/` → livrabile, `sarcini/` → taskuri), deci se iau din căile noi, nu din potrivirea numelor.
function dirMapat(veche, harta) {
  const baza = veche.replace(/\/$/, '');
  const pref = `${baza}/`;
  const d = /^domains\/([^/]+)(?:\/(lucrari|sarcini))?$/.exec(baza);
  if (d && [...harta.keys()].some((v) => v.startsWith(pref))) {
    return d[2] === 'lucrari' ? cale.livrabile(d[1]) : d[2] === 'sarcini' ? cale.taskuri() : cale.dirProiect(d[1]);
  }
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
      const cale_ = diez < 0 ? t : t.slice(0, diez);
      const ancora = diez < 0 ? '' : decod(t.slice(diez + 1));
      let tinta = rel;
      if (cale_) {
        try { tinta = path.posix.normalize(path.posix.join(path.posix.dirname(rel), decodeURI(cale_))); } catch { tinta = cale_; }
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

// ---------- Rolurile locului: fișa de acum, din v1 ----------

function citesteYaml(p) { return fs.existsSync(p) ? parseaza(fs.readFileSync(p, 'utf8')) : {}; }

function persoana(skin, id) {
  const r = (skin.roles || {})[id] || {};
  return { personaj: r.name || id, voce: [r.voice, r.tone, r.style].filter(Boolean).join('; ') };
}

// Fișa unui rol al organizației, din organigrama, rolul din program și personajul skin-ului v1.
function fisaRolOrganizatie(id, sursa, programV1, skin, titular) {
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

// Fișa unui rol personal din v1: merge cu omul, deci semnează cu personajul și omul și nu trimite nimic singur.
function fisaRolPersonal(idV1, idNou, sursa, programV1, skin, om, numeOm) {
  const rolProgram = [path.join(programV1, 'roles', `${idV1}.md`), path.join(programV1, 'packs', 'roles', 'personal', `${idV1}.md`)].find((p) => fs.existsSync(p));
  const { date, corp } = rolProgram ? frontmatter(fs.readFileSync(rolProgram, 'utf8')) : { date: {}, corp: '' };
  const { personaj, voce } = persoana(skin, idV1);
  const functie = date.title || idV1;
  const local = fs.existsSync(path.join(sursa, 'org', 'roles', `${idV1}.md`));
  const yaml = (s) => JSON.stringify(String(s));
  return `---
id: ${idNou}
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

- Ce aflu despre ${numeOm} rămâne în locul lui personal și nu intră în livrabilele unei organizații.
- Ce învăț scriu în caietul meu de aici, cu data, sursa și proveniența.
`;
}

// ---------- Domeniul v1 devine proiect: proiectul, livrabilele, taskurile ----------

// Corpul unui fișier v1, pe secțiuni „## …”: ce e înaintea primei secțiuni (fără titlul „# …”), apoi secțiunile.
function sectiuni(corp) {
  const bucati = String(corp || '').replace(/\r\n/g, '\n').split(/^(?=## )/m);
  const lista = bucati.filter((b) => b.startsWith('## ')).map((b) => {
    const sf = b.indexOf('\n');
    return { titlu: (sf < 0 ? b : b.slice(0, sf)).slice(3).trim(), text: sf < 0 ? '' : b.slice(sf + 1).trim() };
  });
  const inainte = bucati[0] && !bucati[0].startsWith('## ') ? bucati[0] : '';
  const titlu = /^# +(.+?)\s*$/m.exec(inainte);
  return { titlu: titlu ? titlu[1].trim() : '', inainte: inainte.replace(/^# +.*$/m, '').trim(), lista };
}
const sectiune = (s, nume) => (s.lista.find((x) => x.titlu.normalize('NFC').toLowerCase() === nume) || { text: '' }).text;
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const gol = (v) => v === null || v === undefined || v === '' || v === false || (Array.isArray(v) && !v.length) || (eHarta(v) && !Object.keys(v).length);
const rand = (v) => (typeof v === 'string' ? peUnRand(v) : JSON.stringify(v));

// Proiectul unui domeniu v1 (`text` e `proiect.md` din v1, sau null când domeniul nu are): titlul și obiectivul din ce
// are domeniul, activ, fără strategie, cu proprietarul OS-ului ca responsabil. Secțiunea „Reguli” pleacă în
// `standard.md` (al doilea sertar, §9) când `cuStandard`; restul secțiunilor rămân în corp, ca să nu se piardă nimic.
function proiectDinV1(text, { id, titular, cuStandard = true, descriere = '' }) {
  const { date: d, corp } = text ? frontmatter(text) : { date: {}, corp: descriere };
  const s = sectiuni(corp);
  const obiectiv = sectiune(s, 'obiectiv');
  const reguli = sectiune(s, 'reguli');
  const creat = (Array.isArray(d.istoric) ? d.istoric : []).find((x) => eHarta(x) && /^\d{4}-\d{2}-\d{2}/.test(String(x.la || '')));
  const date = {
    tip: 'proiect', id, titlu: peUnRand(d.titlu || s.titlu || id), responsabil: `om:${titular}`, stare: 'activ',
    inceput: creat ? String(creat.la).slice(0, 10) : null, conditii_finalizare: null, inchis_la: null, decizie: null,
  };
  const parti = [s.inainte, `## Obiectiv\n\n${obiectiv}`.trim()];
  for (const x of s.lista) {
    const nume = x.titlu.normalize('NFC').toLowerCase();
    if (nume === 'obiectiv' || !x.text || (nume === 'reguli' && cuStandard)) continue;
    parti.push(`## ${x.titlu}\n\n${x.text}`);
  }
  // ce spunea antetul v1 și nu are loc în antetul proiectului
  const e = eHarta(d.echipa) ? d.echipa : {};
  const dinV1_ = [
    e.responsabil && `Rolul care răspundea de conținut: \`${e.responsabil}\`${e.provizoriu === true ? ' (provizoriu)' : ''}${e.mandat ? `. Mandatul lui: ${peUnRand(e.mandat)}` : ''}`,
    !gol(e.colegi) && `Roluri colege: ${e.colegi.join(', ')}`,
    d.ramura && `Ramura: ${d.ramura}`,
    d.stare && d.stare !== 'activ' && `Starea din v1: ${d.stare}`,
  ].filter(Boolean);
  if (dinV1_.length) parti.push(`## Din v1\n\n${dinV1_.map((x) => `- ${x.replace(/\.$/, '')}.`).join('\n')}`);
  return {
    text: antet.compune(date, parti.filter(Boolean).join('\n\n'), { ordine: ['tip', 'id', 'titlu', 'strategie', 'divizie', 'responsabil', 'stare', 'inceput', 'conditii_finalizare', 'etape', 'inchis_la', 'decizie'] }),
    reguli: cuStandard ? reguli : '',
  };
}

// Starea livrabilului, din starea execuției din v1.
const STARE_LIVRABIL = { neinceputa: 'de_facut', in_lucru: 'in_lucru', in_asteptare: 'in_lucru', de_verificat: 'de_acceptat', incheiata: 'acceptat', anulata: 'anulat' };
const STARI_V1_INCHISE = ['incheiata', 'anulata'];
const actorNou = (a, fel) => { const m = /^rol:(.+)$/.exec(a); return m && fel === 'personal' && PERSONALE_V1[m[1]] ? `rol:${PERSONALE_V1[m[1]]}` : a; };

// Livrabilul dintr-un fișier din `lucrari/`: titlul, responsabilul (omul numit în v1, altfel cine l-a creat, altfel
// proprietarul OS-ului), starea din starea execuției, criteriile din „Rezultat și verificare”. Textul rămâne corp;
// ce spunea antetul v1 despre mersul lucrului (pasul următor, blocajul, rolul, etapele) se adaugă la sfârșit.
function livrabilDinV1(text, { id, titular, fel = 'organizatie' }) {
  const { date: d, corp } = frontmatter(text);
  const s = sectiuni(corp);
  const ex = eHarta(d.executie) ? d.executie : {};
  const actor = eHarta(d.responsabil) ? d.responsabil.actor : d.responsabil;
  const creator = eHarta(d.oameni) && d.oameni.creator ? `om:${d.oameni.creator}` : null;
  const responsabil = [actor, creator].map((a) => String(a || '')).find((a) => /^(om|rol):[a-z0-9][a-z0-9-]{0,63}$/.test(a)) || `om:${titular}`;
  const date = {
    tip: 'livrabil', id, titlu: peUnRand(d.titlu || s.titlu || id), etapa: null, responsabil: actorNou(responsabil, fel), termen: null,
    stare: d.arhivata === true && !STARI_V1_INCHISE.includes(ex.stare) ? 'anulat' : STARE_LIVRABIL[ex.stare] || 'de_facut',
    criterii_acceptare: peUnRand(sectiune(s, 'rezultat și verificare')) || null,
  };
  const e = eHarta(d.echipa) ? d.echipa : {};
  const bl = ex.blocaj;
  const dinV1_ = [
    ex.stare && `Starea în v1: ${ex.stare}${d.arhivata === true ? ', arhivată' : ''}`,
    ex.pasUrmator && `Pasul următor: ${peUnRand(ex.pasUrmator)}`,
    !gol(bl) && `Blocaj: ${rand(eHarta(bl) && bl.text ? bl.text : bl)}`,
    e.responsabil && `Rolul care răspundea de conținut: \`${e.responsabil}\`${e.provizoriu === true ? ' (provizoriu)' : ''}${e.mandat ? `. Mandatul lui: ${peUnRand(e.mandat)}` : ''}`,
    !gol(e.colegi) && `Roluri colege: ${e.colegi.join(', ')}`,
    !gol(d.proiecteLegate) && `Proiecte legate: ${d.proiecteLegate.join(', ')}`,
    !gol(d.etape) && `Etapele din v1: ${d.etape.map(rand).join(', ')}${d.etapa ? `; etapa curentă: ${rand(d.etapa)}` : ''}`,
    d.turaDeNoapte === true && 'Pusă deoparte pentru lucrul de noapte',
  ].filter(Boolean);
  const corpNou = [String(corp || '').trim(), dinV1_.length ? `## Din v1\n\n${dinV1_.map((x) => `- ${x.replace(/\.$/, '')}.`).join('\n')}` : ''].filter(Boolean).join('\n\n');
  return antet.compune(date, corpNou, { ordine: ['tip', 'id', 'titlu', 'etapa', 'responsabil', 'termen', 'stare', 'criterii_acceptare'] });
}

// Listele contractului: lipsa lor în v1 înseamnă listă goală.
const LISTE_TASK = ['participanti', 'cerinte', ...taskuri.LISTE_DE_OBIECTE];

// Taskul dintr-un fișier din `sarcini/` (contractele `sarcina-v1/v2/v3`): contractul `task-v1`, id-ul `t-…`,
// `lucrare` devenită `livrabil`. O cheie care nu mai e în contract (`etapa`, `rutina`, `rulare`) pleacă din antet,
// iar valoarea ei, dacă avea una, se mută în descriere. `areLivrabil(id)`: livrabilul există în proiectul taskului;
// altfel trimiterea se mută și ea în descriere, fiindcă un task nu ține de un livrabil care nu există.
function taskDinV1(text, { id, proiect, areLivrabil = () => true }) {
  const { date: d, corp } = frontmatter(text);
  if (!/^sarcina$/.test(String(d.tip)) || !/^sarcina-v[123]$/.test(String(d.contract))) throw new Error(`nu are contractul unui task din v1 (contract: ${d.contract || 'lipsă'}, tip: ${d.tip || 'lipsă'})`);
  const m = /^\s*## Descriere\s*\n([\s\S]*)$/.exec(corp || '');
  const descriere = m ? m[1].trim() : String(corp || '').trim();
  const vechi = { ...d, livrabil: d.lucrare === undefined ? null : d.lucrare };
  delete vechi.lucrare;
  const mutate = [];
  if (vechi.livrabil && !areLivrabil(String(vechi.livrabil))) { mutate.push(['livrabil (nu a venit cu proiectul)', vechi.livrabil]); vechi.livrabil = null; }
  for (const [k, v] of Object.entries(vechi)) if (!taskuri.CHEI.includes(k) && !gol(v)) mutate.push([k, v]);
  const S = {};
  for (const k of taskuri.CHEI) S[k] = vechi[k] === undefined ? null : vechi[k];
  Object.assign(S, { id, tip: 'task', proiect, caz: null, activitate: null });
  for (const k of LISTE_TASK) if (!Array.isArray(S[k])) S[k] = [];
  if (!S.prioritate) S.prioritate = 'normala';
  S.descriere = [descriere, mutate.length ? `Din v1, chei care nu mai sunt în antetul taskului: ${mutate.map(([k, v]) => `${k}: ${rand(v)}`).join('; ')}.` : ''].filter(Boolean).join('\n\n');
  return taskuri.compune(S);
}

// ---------- Rutina v1 devine proces cu declanșator automat ----------

const CADENTA = /^(zilnic|saptamanal|lunar|la-\d{1,3}-zile)$/;
const FERESTRE = ['zi-lucratoare', 'noaptea', 'oricand'];

// Procesul și activitatea lui dintr-o intrare din `org/rutine.yaml`. Ce rula ceasul v1 (`unde: ceas`, cu cadență și
// fereastră) primește declanșator pe timp; restul (programările din aplicație, cele manuale) n-au un calendar
// pe care programul să-l poată citi, deci vin cu declanșator „om”, cu vorbele din v1 păstrate în text.
// Ce era activ în v1 vine în probă: ceasul îl vede, dar nu-l pornește singur după migrare. Limitele din v1 sunt în
// cuvinte, deci `unelte_permise` e gol și îl completează omul înainte de pornire.
function procesDinRutina(id, r, { rol }) {
  const automat = (r.unde == null || r.unde === 'ceas') && CADENTA.test(String(r.cadenta || '')) && FERESTRE.includes(r.fereastra);
  const titlu = peUnRand(r.titlu || id);
  const proces = {
    id, titlu, stare: r.stare === 'pauza' ? 'pauza' : 'proba', rezultat: peUnRand(r.raporteaza) || null,
    declansator: automat ? { fel: 'timp', cadenta: String(r.cadenta), fereastra: r.fereastra } : { fel: 'om' },
    gazda: automat ? (typeof r.executa === 'string' && r.executa.trim() ? r.executa.trim() : 'organizatie') : undefined,
    activitati: [id],
  };
  const dinV1_ = [
    `\`org/rutine.yaml\` din v1, intrarea \`${id}\``, r.stare && `stare: ${r.stare}`, r.unde && `unde: ${r.unde}`, r.cand && `când: ${peUnRand(r.cand)}`,
    !automat && r.cadenta && `cadența: ${r.cadenta}`, r.marja != null && r.marja !== 0 && `marja: ${r.marja}`, r.proiect && `proiect: ${r.proiect}`,
    r.idExtern && `programarea din aplicație: ${r.idExtern}`, r.cost && `cost: ${peUnRand(r.cost)}`,
  ].filter(Boolean).map((x) => x.replace(/\.$/, '')).join('; ');
  const corpProces = [`Adus din ${dinV1_}.`,
    automat ? 'Vine în probă: ceasul îl vede, dar nu-l pornește. Înainte de pornire se completează `unelte_permise` la activitate (în v1 limitele erau scrise în cuvinte) și se verifică rolul.'
      : 'În v1 nu-l rula ceasul și nu avea un calendar pe care programul să-l poată citi, deci aici îl pornește omul. Ca să pornească singur, primește un declanșator pe timp (cadența și fereastra).'].join('\n\n');
  const activitate = {
    id, titlu, rol: rol || null, fel_de_lucru: 'autonom', rezultat: peUnRand(r.raporteaza) || null, unelte_permise: [], citeste_din_afara: false,
  };
  const procedura = [peUnRand(r.sarcina || r.ceFace), r.limite && `Limite: ${peUnRand(r.limite)}`, r.raporteaza && `Raportează: ${peUnRand(r.raporteaza)}`,
    r.comanda && `În v1, ceasul rula el comanda \`${peUnRand(r.comanda)}\`, fără asistent. Comanda e a programului v1; aici munca o face asistentul rolului, cu uneltele permise.`].filter(Boolean);
  return {
    proces: antet.compune(proces, corpProces, { ordine: ['id', 'titlu', 'macroproces', 'divizie', 'stare', 'rezultat', 'declansator', 'gazda', 'activitati'] }),
    activitate: antet.compune(activitate, `## Procedura\n\n${procedura.join('\n\n') || '…'}`, { ordine: ['id', 'titlu', 'rol', 'fel_de_lucru', 'intrare', 'rezultat', 'unelte_permise', 'citeste_din_afara'] }),
    automat,
  };
}

// ---------- Lista domeniilor din v1, din care omul alege proiectele ----------

const urmariteDe = (sursa) => execFileSync('git', ['ls-files', '-z'], { cwd: sursa, encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true }).split('\0').filter(Boolean);
const domeniileDin = (urmarite) => [...new Set(urmarite.map((f) => (DOMENIU.exec(f) || [])[1]).filter(Boolean))].sort();

// Titlul și descrierea de un rând ale unui domeniu: din `proiect.md` (titlul, „Ce e”, altfel „Obiectiv”), altfel din README.
function descriereDomeniu(sursa, d) {
  for (const f of ['proiect.md', 'README.md']) {
    const p = path.join(sursa, 'domains', d, f);
    if (!fs.existsSync(p)) continue;
    try {
      const { date, corp } = frontmatter(fs.readFileSync(p, 'utf8'));
      const s = sectiuni(corp);
      const descriere = [sectiune(s, 'ce e'), sectiune(s, 'obiectiv'), s.inainte].map(peUnRand).find(Boolean) || '';
      return { titlu: peUnRand(date.titlu || s.titlu || d), descriere: descriere.length > 160 ? `${descriere.slice(0, 157).trimEnd()}…` : descriere };
    } catch { /* un antet necitit nu oprește lista */ }
  }
  return { titlu: d, descriere: '' };
}

// Pentru fiecare domeniu din v1: id-ul, titlul, o descriere de un rând, câte livrabile și taskuri ar aduce (deschise
// și închise) și data ultimei schimbări. Nu scrie nimic.
function listaProiecte(sursa) {
  const urmarite = urmariteDe(sursa).filter((f) => fs.existsSync(path.join(sursa, f)));
  return domeniileDin(urmarite).map((d) => {
    const numara = (tipar, inchis) => {
      const n = { deschise: 0, inchise: 0 };
      for (const f of urmarite.filter((x) => { const m = tipar.exec(x); return m && m[1] === d; })) {
        let date = {};
        try { date = frontmatter(fs.readFileSync(path.join(sursa, f), 'utf8')).date || {}; } catch { /* se numără ca deschis */ }
        n[inchis(date) ? 'inchise' : 'deschise']++;
      }
      return n;
    };
    let ultima = '';
    try { ultima = execFileSync('git', ['log', '-1', '--format=%cs', '--', `domains/${d}`], { cwd: sursa, encoding: 'utf8', windowsHide: true }).trim(); } catch { /* fără istoric */ }
    return {
      id: d, ...descriereDomeniu(sursa, d),
      livrabile: numara(LIVRABIL_V1, (x) => x.arhivata === true || STARI_V1_INCHISE.includes((eHarta(x.executie) ? x.executie : {}).stare)),
      taskuri: numara(TASK_V1, (x) => STARI_V1_INCHISE.includes(x.stare)),
      ultimaSchimbare: ultima,
    };
  });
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
  const rand_ = `${cheie}: ${valoare}`;
  t = new RegExp(`^${cheie}:.*$`, 'm').test(t) ? t.replace(new RegExp(`^${cheie}:.*$`, 'm'), rand_) : `${t.replace(/\n*$/, '\n')}${rand_}\n`;
  fs.writeFileSync(caleYaml, t);
}

// sursa: folderul OS-ului v1; loc: locul (există deja, făcut cu loc-nou). Întoarce raportul.
// `roluri`: într-un loc personal, rolurile care se păstrează pe lângă asistent (id-urile v1); fără ea, toate cele pornite.
// `pregatite`: dintre ele, cele care intră cu fișa făcută, dar nepornite (§7).
// `proiecte`: domeniile din v1 care vin ca proiecte; fără ea, toate.
function migreaza({ sursa, loc, repetitie = true, titular, roluri = null, pregatite = [], proiecte = null }) {
  const date = citesteYaml(path.join(loc, cale.locYaml()));
  if (!['personal', 'organizatie'].includes(date.fel)) throw new Error(`${loc} nu e un loc founderOS (lipsește loc.yaml sau felul lui: personal, organizatie).`);
  const fel = date.fel;
  const programV1 = path.join(path.dirname(sursa), 'founderOS');
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: sursa, encoding: 'utf8', windowsHide: true }).trim();
  const urmarite = urmariteDe(sursa);
  const domenii = domeniileDin(urmarite.filter((f) => fs.existsSync(path.join(sursa, f))));
  const necunoscute = (proiecte || []).filter((d) => !domenii.includes(d));
  if (necunoscute.length) throw new Error(`Proiectele cerute nu sunt domenii în v1: ${necunoscute.join(', ')}. Cele care există: ${domenii.join(', ') || 'niciunul'}.`);
  const alese = proiecte ? new Set(proiecte) : null;
  const aduse = domenii.filter((d) => !alese || alese.has(d));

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
    const nou = mapeaza(rel, fel, active, alese);
    if (nou && fs.existsSync(path.join(sursa, rel))) harta.set(rel, nou);
  }
  // legăturile spre `proiect.md` al unui domeniu care nu avea unul duc la cel scris de migrare
  for (const d of aduse) if (!harta.has(`domains/${d}/proiect.md`)) harta.set(`domains/${d}/proiect.md`, cale.proiect(d));

  // 3. Copierea, cu legăturile rescrise; ce e născut în loc nu se suprascrie. Fișierele unui domeniu care își schimbă
  // forma (proiectul, livrabilele, taskurile) se convertesc aici, după ce legăturile lor au fost rescrise.
  const scrise = [];
  const pastrate = [];
  const cuChei = [];
  const neconvertite = [];
  const ctx = { sursa, explicate: [], proiecte: alese };
  const scrie = (nou, continut) => {
    const tinta = path.join(loc, nou);
    fs.mkdirSync(path.dirname(tinta), { recursive: true });
    fs.writeFileSync(tinta, continut);
    scrise.push(nou);
  };
  const liber = (nou) => { const t = path.join(loc, nou); if (fs.existsSync(t) && !dinSablon(t)) { pastrate.push(nou); return false; } return true; };
  // un task ține de un livrabil doar dacă livrabilul vine și el, în același proiect
  const livrabileAduse = new Set([...harta.keys()].map((f) => LIVRABIL_V1.exec(f)).filter((m) => m && ID.test(m[2])).map((m) => `${m[1]}/${m[2]}`));
  // id-urile taskurilor aduse: pomenite în text cu numele vechi (`s-…`), se scriu cu cel nou. Țintele legăturilor
  // rămân cum le-a lăsat rescrierea de mai sus (cele spre fișierele aduse au deja calea nouă).
  const taskuriAduse = new Set([...harta.keys()].map((f) => TASK_V1.exec(f)).filter(Boolean).map((m) => m[2]));
  const cuIdNoi = (text) => text.replace(/(\]\((?:<[^>]+>|[^)\s]+))|\bs-(\d{8}-[a-z0-9]{8})\b/g, (tot, tinta, x) => (!tinta && taskuriAduse.has(x) ? `t-${x}` : tot));
  const reguliDe = new Map();
  const numar = { proiecte: 0, livrabile: 0, taskuri: 0 };
  for (const [rel, nou] of harta) {
    if (!fs.existsSync(path.join(sursa, rel))) continue; // proiect.md pe care îl scrie migrarea, la pasul 3b
    if (!liber(nou)) continue;
    let continut = fs.readFileSync(path.join(sursa, rel));
    if (/^memory\/arhiva\/conversatii\/.+\.ndjson$/.test(rel)) {
      continut = Buffer.from(dinV1(continut.toString('utf8'), { sursa: `v1:${rel}` }), 'utf8');
    } else if (esteText(rel)) {
      let text = continut.toString('utf8');
      if (CHEIE.some((re) => re.test(text))) { cuChei.push(rel); continue; }
      if (rel.endsWith('.md')) text = rescrieLegaturi(text, rel, nou, harta, ctx);
      if (DOMENIU.test(rel) && rel.endsWith('.md')) text = cuIdNoi(text);
      let m;
      try {
        if ((m = TASK_V1.exec(rel))) {
          text = taskDinV1(text, { id: `t-${m[2]}`, proiect: m[1], areLivrabil: (id) => livrabileAduse.has(`${m[1]}/${id}`) });
          numar.taskuri++;
        } else if ((m = LIVRABIL_V1.exec(rel)) && ID.test(m[2])) {
          text = livrabilDinV1(text, { id: m[2], titular, fel });
          numar.livrabile++;
        } else if ((m = PROIECT_V1.exec(rel))) {
          // un `standard.md` al domeniului rămâne standardul; altfel îl face migrarea din „Reguli”
          const cuStandard = !harta.has(`domains/${m[1]}/standard.md`) && !fs.existsSync(path.join(loc, cale.standardProiect(m[1])));
          const p = proiectDinV1(text, { id: m[1], titular, cuStandard });
          text = p.text;
          if (p.reguli) reguliDe.set(m[1], p.reguli);
          numar.proiecte++;
        }
      } catch (e) { neconvertite.push({ fisier: rel, motiv: e.message }); continue; }
      continut = Buffer.from(text, 'utf8');
    }
    scrie(nou, continut);
  }

  // 3b. Fiecare domeniu adus e un proiect: cel fără `proiect.md` în v1 primește unul, cu titlul din ce are domeniul.
  for (const d of aduse) {
    const rel = cale.proiect(d);
    if (fs.existsSync(path.join(sursa, 'domains', d, 'proiect.md'))) continue;
    if (!liber(rel)) continue;
    const { titlu, descriere } = descriereDomeniu(sursa, d);
    scrie(rel, proiectDinV1(null, { id: d, titular, descriere: `# ${titlu}\n\n## Obiectiv\n\n${descriere}` }).text);
    numar.proiecte++;
  }
  // Standardul proiectului (al doilea sertar, §9): în v1 stă în secțiunea „Reguli” din `proiect.md`.
  for (const [d, reguli] of reguliDe) {
    const rel = cale.standardProiect(d);
    if (!liber(rel)) continue;
    scrie(rel, `# Standardul proiectului\n\nDin v1, secțiunea „Reguli” a proiectului.\n\n${reguli}\n`);
  }

  // 4. Rolurile: o fișă pentru fiecare rol activ, ca rolurile să poată fi chemate. Într-o organizație, rolurile ei, fără
  // cele personale; în locul personal, rolurile personale (`personal-…`, merg cu omul) și celelalte, ca roluri ale locului.
  {
    const os = citesteYaml(path.join(sursa, 'os.yaml'));
    const skin = citesteYaml(path.join(programV1, 'skins', `${os.skin || 'corporate-ro'}.yaml`));
    for (const id of active) {
      if (fel !== 'personal' && PACHET_PERSONAL.includes(id)) continue;
      const personal = fel === 'personal' && PERSONALE_V1[id];
      const dir = personal || id;
      const rel = cale.fisa(dir);
      if (fs.existsSync(path.join(loc, rel))) { puneStare(path.join(loc, rel), pregatite.includes(id)); pastrate.push(rel); continue; }
      fs.mkdirSync(path.join(loc, cale.dirRol(dir)), { recursive: true });
      fs.writeFileSync(path.join(loc, rel), personal
        ? fisaRolPersonal(id, personal, sursa, programV1, skin, titular, date.nume || titular)
        : fisaRolOrganizatie(id, sursa, programV1, skin, titular));
      puneStare(path.join(loc, rel), pregatite.includes(id));
      scrise.push(rel);
    }
  }

  // 4b. Rutinele v1 devin procese cu o activitate autonomă. Un proces cu același id, născut în loc (făcut aici sau
  // venit cu un pachet), rămâne al locului.
  const procese = [];
  {
    let registru = {};
    try { registru = citesteYaml(path.join(sursa, 'org/rutine.yaml')).rutine || {}; } catch (e) { neconvertite.push({ fisier: 'org/rutine.yaml', motiv: e.message }); }
    for (const [id, r] of Object.entries(eHarta(registru) ? registru : {})) {
      if (!ID.test(id) || !eHarta(r)) { neconvertite.push({ fisier: 'org/rutine.yaml', motiv: `intrarea „${id}” din v1 nu are un id sau un conținut care să poată deveni proces` }); continue; }
      if (fs.existsSync(path.join(loc, cale.dirProces(id)))) { pastrate.push(cale.proces(id)); continue; }
      const v1 = typeof r.responsabil === 'string' ? r.responsabil : null;
      const rol = v1 && fel === 'personal' && PERSONALE_V1[v1] ? PERSONALE_V1[v1] : v1;
      const p = procesDinRutina(id, r, { rol });
      scrie(cale.proces(id), p.proces);
      scrie(cale.activitate(id, id), p.activitate);
      const gazda = p.automat && typeof r.executa === 'string' && r.executa.trim() ? r.executa.trim() : null;
      const lipsuri = [!rol ? 'fără rol' : !fs.existsSync(path.join(loc, cale.fisa(rol))) ? `rolul „${rol}” nu are fișă în loc` : null,
        gazda && !membri(loc).includes(gazda) ? `gazda „${gazda}” nu e un om al locului` : null, !p.automat ? 'fără calendar citibil: îl pornește omul' : null].filter(Boolean);
      procese.push({ id, stare: r.stare === 'pauza' ? 'pauza' : 'proba', automat: p.automat, lipsuri });
    }
  }

  // 5. Locul știe ce e: repetiție, din ce sursă, de când.
  if (repetitie) scrieCheie(path.join(loc, cale.locYaml()), 'repetitie', 'true');
  else fs.writeFileSync(path.join(loc, cale.locYaml()), fs.readFileSync(path.join(loc, cale.locYaml()), 'utf8').replace(/^repetitie:.*\r?\n/m, '')); // la trecere, marca dispare (§16)
  scrieCheie(path.join(loc, cale.locYaml()), 'sursa_v1', JSON.stringify(posix(sursa)));
  scrieCheie(path.join(loc, cale.locYaml()), 'sursa_commit', commit.slice(0, 12));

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
  return { commit, copiate: scrise.length, sarite: urmarite.length - urmarite.filter((f) => harta.has(f)).length, pastrate, cuChei, neconvertite,
    proiecte: aduse, proiecteLasate: domenii.filter((d) => !aduse.includes(d)), numar, procese, explicate: ctx.explicate, rupte };
}

module.exports = { migreaza, mapeaza, rescrieLegaturi, verificaLegaturi, listaProiecte, proiectDinV1, livrabilDinV1, taskDinV1, procesDinRutina, MANIFEST };
