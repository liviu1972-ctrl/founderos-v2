'use strict';
// Conectorii ca pachete (§7, §10). Un pachet de conector spune ce capacitate acoperă (email, calendar, fisiere, crm…)
// și unde stă fiecare unealtă a lui între acțiunile cu nume scurte (`actiuni.yaml`). Harta acțiunilor programului se
// face din pachetele cunoscute: cele care vin cu programul (`conectori/`: Gmail, Calendar, Drive) și cele instalate de
// omul de la calculator, în locul lui personal (`conectori/<id>/`).
//
// Două forme: „cont” (conectat de om în aplicația Claude; serverul are în aplicație un nume care se schimbă la o
// reconectare, iar în `claude -p` numele fix `claude_ai_<Nume>`) și „propriu” (server MCP făcut de noi, fără
// dependențe npm, înregistrat la nivel de utilizator; cheile lui stau în `.env` din locul personal).

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseaza } = require('./yaml');
const { ID, radacina, cale } = require('./structura');

const AI_PROGRAMULUI = path.join(__dirname, '..', 'conectori');
// Conectorii proprii care vin cu programul, de instalat la om (20 nov.: WhatsApp, cerut de nivelul 1). Nu stau în
// `conectori/`, fiindcă aceia sunt cunoscuți la orice om, fără instalare; aceștia intră în joc abia instalați. Fiecare
// e copia unei versiuni publicate în locul pachetelor, unde se face și se probează.
const INCLUSI = path.join(__dirname, '..', 'sabloane', 'conectori');
const FORME = ['cont', 'propriu'];
const AL = ['om', 'organizatie'];
const lista = (v) => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []);
const citesteYaml = (p) => (fs.existsSync(p) ? parseaza(fs.readFileSync(p, 'utf8')) || {} : {});

// Numele serverului în `claude -p`: pentru un conector de cont, din numele lui în aplicație („claude.ai Gmail” →
// `claude_ai_Gmail`); pentru unul propriu, numele cu care e înregistrat.
const serverulContului = (cont) => String(cont || '').replace(/[^A-Za-z0-9]/g, '_');

// Câmpul `reconectare` al unui conector propriu: „server/whatsapp.js asociaza” → { fisier, comanda }; altfel null.
const RECONECTARE = /^(server\/[a-z0-9][a-z0-9-]*\.js) ([a-z][a-z0-9-]*)$/;
function reconectarea(v) {
  const m = v == null ? null : RECONECTARE.exec(String(v).trim());
  return m ? { fisier: m[1], comanda: m[2] } : null;
}

// Un pachet de conector, citit: din folderul lui (la sursă, în program sau instalat la om).
function citeste(dir) {
  const p = citesteYaml(path.join(dir, 'pachet.yaml'));
  const a = citesteYaml(path.join(dir, 'actiuni.yaml'));
  const instalat = fs.existsSync(path.join(dir, 'pachet.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'pachet.json'), 'utf8')) : null;
  const actiuni = Object.fromEntries(Object.entries(a).map(([k, v]) => [k, lista(v)]));
  const forma = String(p.forma || '');
  return {
    id: String(p.id || path.basename(dir)), dir, forma, nume: String(p.nume || p.id || ''), versiune: String(p.versiune || ''),
    capacitati: lista(p.capacitati), al: String(p.al || 'om'), cont: p.cont ? String(p.cont) : null,
    server: forma === 'propriu' ? String(p.server || '') : serverulContului(p.cont), chei: lista(p.chei), actiuni,
    dependente: p.dependente_la_om ? String(p.dependente_la_om) : null,
    // ușa (§10): un proces care stă pornit și ascultă un serviciu (`usa: server/usa.js`), doar la cel propriu
    usa: forma === 'propriu' && p.usa ? String(p.usa) : null,
    // canalul către om (§10, §11): funcțiile prin care programul îi scrie omului, fără model (`catre_om: server/catre-om.js`)
    catreOm: forma === 'propriu' && p.catre_om ? String(p.catre_om) : null,
    // autorizarea la un serviciu (§10; 7 dec., Gmail secundar): `conecteaza` și starea legăturii, citită fără model
    autorizare: forma === 'propriu' && p.autorizare ? String(p.autorizare) : null,
    // reconectarea (§10, §13; 7 dec., WhatsApp): `<fișier din server/> <comandă>`, pornită de butonul din Legături
    reconectare: forma === 'propriu' ? reconectarea(p.reconectare) : null,
    // uneltele serverului, aflate la instalare (doar la cel propriu): cele fără acțiune merg la „întreabă”
    unelte: instalat && Array.isArray(instalat.unelte) ? instalat.unelte.map(String) : null, instalat,
  };
}

const dinFolder = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(d, e.name, 'pachet.yaml'))).map((e) => citeste(path.join(d, e.name))) : []);

const alProgramului = () => dinFolder(AI_PROGRAMULUI);
const instalatiLa = (personal) => (personal ? dinFolder(path.join(personal, 'conectori')) : []);
// Toate pachetele cunoscute pe acest calculator; un pachet instalat de om cu id-ul unuia al programului îl înlocuiește.
function toate(personal) {
  const ale = instalatiLa(personal);
  return [...alProgramului().filter((p) => !ale.some((x) => x.id === p.id)), ...ale];
}

// ---------- Livrarea către o organizație (13 dec.; §10, „Livrarea către o organizație”; §19, 141) ----------

// Un conector făcut pentru un client ajunge la membrii organizației lui fără locul pachetelor și fără să vină cu
// programul: cine are locul pachetelor pune ultima versiune publicată în `<organizatie>/conectori/<id>/`, cu
// `livrare.json` (versiunea, ziua, cine, amprenta), iar sincronizarea locului o duce la membri. Semnul livrării e
// `livrare.json`, nu `pachet.json` (acela înseamnă „instalat la om”): un folder de acolo fără el nu e o livrare.
const LIVRARE = 'livrare.json';
const LOCUL_PACHETELOR = 'pachete';

// Fișierele unui folder, căile relative cu „/”, în ordine; fără `.git`.
function fisiereRel(dir, baza = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.name !== '.git').flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? fisiereRel(p, baza) : [path.relative(baza, p).split(path.sep).join('/')];
  }).sort();
}

// Amprenta unui pachet livrat: sha256 peste toate fișierele lui, fără `livrare.json`, în ordinea căilor, cale și
// conținut, cu sfârșiturile de rând aduse la „\n” (depozitul organizației poate fi scos pe alt calculator cu
// `core.autocrlf`). Octeții se citesc ca atare (latin1), deci și un fișier binar dă aceeași amprentă de ambele părți.
function amprentaPachet(dir) {
  const h = require('crypto').createHash('sha256');
  for (const rel of fisiereRel(dir).filter((r) => r !== LIVRARE)) {
    const t = fs.readFileSync(path.join(dir, rel)).toString('latin1').replace(/\r\n/g, '\n');
    h.update(`${rel}\n${t.length}\n`, 'utf8');
    h.update(t, 'latin1');
    h.update('\n', 'utf8');
  }
  return `sha256:${h.digest('hex')}`;
}

const citesteLivrare = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, LIVRARE), 'utf8')); } catch { return null; } };
const eLivrare = (dir) => !!dir && fs.existsSync(path.join(dir, LIVRARE)) && fs.existsSync(path.join(dir, 'pachet.yaml'));
// Organizația unei livrări: `<organizatie>/conectori/<id>` → `<organizatie>`, și numele ei pentru om.
const organizatiaLivrarii = (dir) => path.dirname(path.dirname(path.resolve(dir)));
function numeleOrganizatiei(org) {
  try { return String((parseaza(fs.readFileSync(path.join(org, 'loc.yaml'), 'utf8')) || {}).nume || path.basename(org)); } catch { return path.basename(org); }
}

// Livrările de pe acest calculator: `<radacina>/organizatii/*/conectori/<id>/` cu `livrare.json`, fără locul
// pachetelor; organizațiile în ordine alfabetică. → [{ dir, id, versiune, organizatie }]
function livrari(rad, id = null) {
  const org = rad && path.join(rad, 'organizatii');
  if (!org || !fs.existsSync(org)) return [];
  const r = [];
  for (const nume of fs.readdirSync(org, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== LOCUL_PACHETELOR).map((e) => e.name).sort()) {
    const loc = path.join(org, nume);
    const dir = path.join(loc, 'conectori');
    if (!fs.existsSync(path.join(loc, 'loc.yaml')) || !fs.existsSync(dir)) continue;
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory() && (!id || x.name === id)).sort((a, b) => a.name.localeCompare(b.name))) {
      const d = path.join(dir, e.name);
      if (!eLivrare(d)) continue;
      const l = citesteLivrare(d);
      if (!l || !l.versiune) continue;
      r.push({ dir: d, id: e.name, versiune: String(l.versiune), organizatie: loc });
    }
  }
  return r;
}

// Întâietatea între surse (13 dec.): câștigă versiunea cea mai nouă; la egalitate, locul pachetelor, apoi livrarea,
// apoi programul. O versiune care nu are forma 1.2.3 trece după toate cele care o au.
const RANG = { loc: 0, livrare: 1, program: 2 };
const VERS = /^\d+\.\d+\.\d+$/;
function comparaSurse(a, b) {
  const va = VERS.test(a.versiune || ''), vb = VERS.test(b.versiune || '');
  if (va && vb) { const c = comparaVersiuni(b.versiune, a.versiune); if (c) return c; } else if (va !== vb) return va ? -1 : 1;
  return RANG[a.fel] - RANG[b.fel];
}

// Sursele unui conector pe acest calculator, cea care câștigă întâi: locul pachetelor (ultima versiune publicată; fără
// niciuna, cea din lucru, ca instalarea să spună că nu e publicată), livrările din organizații și programul.
// `versiuniLoc: false` ia versiunea din lucru și la locul pachetelor, fără Git (pentru „ce lipsește”, la fiecare pornire).
function surse(id, locPachete, rad = locPachete ? radacina(locPachete) : null, { versiuniLoc = true } = {}) {
  const are = (d) => (d && fs.existsSync(path.join(d, 'pachet.yaml')) ? d : null);
  const r = [];
  const dinLoc = are(locPachete && path.join(locPachete, 'conectori', id));
  if (dinLoc && !eLivrare(dinLoc)) {
    let v = citeste(dinLoc).versiune;
    if (versiuniLoc) { try { const pub = require('./pachete').versiuni(dinLoc, id); if (pub.length) v = pub[pub.length - 1]; } catch { /* rămâne cea din lucru */ } }
    r.push({ fel: 'loc', dir: dinLoc, versiune: v });
  }
  for (const l of livrari(rad, id)) r.push({ fel: 'livrare', dir: l.dir, versiune: l.versiune, organizatie: l.organizatie });
  const inclus = are(path.join(INCLUSI, id));
  if (inclus) r.push({ fel: 'program', dir: inclus, versiune: citeste(inclus).versiune });
  return r.sort(comparaSurse);
}

// Pentru „ce lipsește”: și conectorii din locul pachetelor de pe acest calculator (`organizatii/pachete/conectori/`),
// cei livrați organizațiilor de pe el și cei care vin cu programul, neinstalați la om, cu aceeași întâietate ca la
// instalare. Raportul 20: rolul cerea „comenzi”, locul pachetelor avea `registru-comenzi`, iar `stare` spunea „niciun
// conector cunoscut; se face unul nou”. Regulile de acord rămân doar pe cei instalați (`toate`).
function cunoscute(personal) {
  const ale = toate(personal);
  const rad = personal ? radacina(personal) : null;
  const locPachete = rad ? path.join(rad, 'organizatii', LOCUL_PACHETELOR) : null;
  const ids = new Set([
    ...(locPachete ? dinFolder(path.join(locPachete, 'conectori')).map((p) => p.id) : []),
    ...livrari(rad).map((l) => l.id),
    ...dinFolder(INCLUSI).map((p) => p.id),
  ]);
  const alte = [...ids].filter((id) => !ale.some((x) => x.id === id)).sort().map((id) => surse(id, locPachete, rad, { versiuniLoc: false })[0]).filter(Boolean)
    .map((s) => ({ ...citeste(s.dir), ...(s.fel === 'livrare' ? { livrata: { organizatie: s.organizatie } } : {}) }));
  return [...ale, ...alte];
}

// De unde se instalează un conector numit doar cu id-ul (13 dec.: trei surse): locul pachetelor de pe acest
// calculator, livrările din organizațiile de pe el, cei care vin cu programul. Câștigă versiunea mai nouă; la egalitate,
// locul pachetelor, apoi livrarea, apoi programul (`comparaSurse`). Proba lui Liviu, 22 nov.: programul adus la zi avea
// WhatsApp 1.2.1, locul pachetelor, neadus la zi, avea 1.1.0, și s-a instalat 1.1.0. `null`, dacă nu e nicăieri.
function sursaDe(id, locPachete, rad = locPachete ? radacina(locPachete) : null) {
  const s = surse(id, locPachete, rad)[0];
  return s ? s.dir : null;
}
const eInclus = (dir) => path.dirname(path.resolve(dir)).toLowerCase() === path.resolve(INCLUSI).toLowerCase();

// Conectorii instalați la om pentru care o sursă de pe acest calculator are o versiune mai nouă (13 dec.; regula e
// generală: locul pachetelor, o livrare sau programul). → [{ id, nume, al, are, noua, fel, organizatie }]
function versiuniNoi(personal, { locPachete = personal ? path.join(radacina(personal), 'organizatii', LOCUL_PACHETELOR) : null } = {}) {
  const r = [];
  for (const p of instalatiLa(personal).filter((x) => x.instalat)) {
    const are = String(p.instalat.versiune || '');
    const s = surse(p.id, locPachete, personal ? radacina(personal) : null)[0];
    if (!s || !VERS.test(are) || !VERS.test(s.versiune || '') || comparaVersiuni(s.versiune, are) <= 0) continue;
    r.push({ id: p.id, nume: p.nume, al: p.al, are, noua: s.versiune, fel: s.fel, ...(s.organizatie ? { organizatie: s.organizatie } : {}) });
  }
  return r;
}

// Comanda de adus la zi a unui conector instalat (la unul al organizației, cu organizația).
const comandaLaZi = (x, program) => `node "${String(program).replace(/\\/g, '/')}/conector.js" instaleaza ${x.id}${x.al === 'organizatie' ? ` --organizatie ${x.organizatie ? `"${x.organizatie}"` : '<loc>'}` : ''}`;

// Rândul de la pornirea sesiunii (§7): conectorii instalați care au o versiune mai nouă, ca agentul sesiunii să-i
// propună omului aducerea la zi.
function textVersiuniNoi(lista, program) {
  if (!lista.length) return '';
  const r = lista.map((x) => `- ${x.nume || x.id}: versiune mai nouă, ${x.noua}; omul are ${x.are}${x.fel === 'livrare' ? ` (livrată în organizația „${numeleOrganizatiei(x.organizatie)}”)` : ''}; se aduce la zi cu \`${comandaLaZi(x, program)}\``);
  return `founderOS: conectori instalați la omul de față care au o versiune mai nouă:\n${r.join('\n')}\nPropune-i omului, într-un rând, aducerea la zi.\n`;
}

// Livrarea (comanda autorului, `pachet.js livreaza`): ultima versiune publicată a unui pachet de conector, întreagă,
// în `<organizatie>/conectori/<id>/` (ce era acolo pleacă), cu `livrare.json`; commitul ia doar acel folder, iar
// trimiterea o face sincronizarea locului. Nicio cheie nu ajunge vreodată într-un loc: pachetul e doar cod.
function livreaza({ pachet, organizatie, de = 'necunoscut', azi = require('./structura').ziLocala() }) {
  const P = require('./pachete');
  const sursa = path.resolve(pachet);
  if (!fs.existsSync(path.join(sursa, 'pachet.yaml'))) throw new Error(`${sursa} nu e un pachet (lipsește pachet.yaml).`);
  const felul = P.felul(sursa);
  const p = citeste(sursa);
  if (felul === 'rol') throw new Error(`„${p.id}” e un pachet de rol: rolurile se pun într-o organizație cu \`node rol-din-pachet.js <pachet> <loc>\`, nu se livrează.`);
  if (felul !== 'conector') throw new Error(`„${p.id}” nu e un pachet de conector: se livrează doar conectorii.`);
  // id-ul devine nume de folder în organizație: doar forma unui id, ca la instalare
  if (!ID.test(p.id)) throw new Error(`${sursa} nu e un pachet de conector.`);
  const org = verificaOrganizatia(organizatie);
  const locPachete = P.loculPachetelor(sursa);
  if (!locPachete) throw new Error(`Conectorul „${p.id}” se livrează din locul pachetelor de pe acest calculator (\`<locul pachetelor>/conectori/${p.id}\`).`);
  if (path.resolve(locPachete).toLowerCase() === org.toLowerCase()) throw new Error('Locul pachetelor nu își livrează lui însuși: livrarea merge într-o organizație.');
  const versiuni = P.versiuni(sursa, p.id);
  if (!versiuni.length) throw new Error(`Conectorul „${p.id}” nu are nicio versiune publicată (\`pachet.js publica ${p.id}\`).`);
  const versiune = versiuni[versiuni.length - 1];
  const scos = P.scoateVersiunea(sursa, p.id, versiune);
  const rel = cale.conectorLivrat(p.id);
  const tinta = path.join(org, rel);
  try {
    // ce ar ignora Git-ul organizației nu ar ajunge la membri, iar instalarea lor ar refuza amprenta: se spune acum
    const ignorate = ignorateDeGit(org, fisiereRel(scos).map((f) => `${rel}/${f}`));
    if (ignorate.length) throw new Error(`Organizația ignoră în Git ${ignorate.join(', ')}: n-ar ajunge la membri. Pachetul nu se livrează așa; se schimbă numele fișierului în locul pachetelor și se publică din nou.`);
    const amprenta = amprentaPachet(scos);
    const vechi = citesteLivrare(tinta);
    if (vechi && vechi.versiune === versiune && vechi.amprenta === amprenta && amprentaPachet(tinta) === amprenta) {
      return { id: p.id, versiune, organizatie: org, nume: numeleOrganizatiei(org), al: p.al, neschimbat: true, comis: false };
    }
    fs.rmSync(tinta, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(tinta), { recursive: true });
    fs.cpSync(scos, tinta, { recursive: true });
    fs.writeFileSync(path.join(tinta, LIVRARE), JSON.stringify({ versiune, livrat_la: azi, de, amprenta }, null, 2) + '\n');
    const comis = require('./sincronizare').salveazaCai(org, `Conectorul „${p.id}” ${versiune}, livrat`, [rel]);
    return { id: p.id, versiune, organizatie: org, nume: numeleOrganizatiei(org), al: p.al, amprenta, dinVersiunea: vechi ? String(vechi.versiune || '') : null, comis };
  } finally { fs.rmSync(scos, { recursive: true, force: true }); }
}

// Retragerea livrării (`pachet.js livreaza <id> --organizatie <loc> --scoate`): folderul pleacă, iar commitul ia doar
// acel folder. Ce e instalat la oameni rămâne până la `conector.js scoate`.
function retrageLivrarea({ organizatie, id }) {
  const org = verificaOrganizatia(organizatie);
  if (!ID.test(String(id || ''))) throw new Error(`„${id}” nu e un id de conector.`);
  const tinta = path.join(org, cale.conectorLivrat(id));
  if (!eLivrare(tinta)) throw new Error(`În organizația „${numeleOrganizatiei(org)}” nu e livrat conectorul „${id}”.`);
  const v = citesteLivrare(tinta) || {};
  fs.rmSync(tinta, { recursive: true, force: true });
  const comis = require('./sincronizare').salveazaCai(org, `Conectorul „${id}”, livrarea retrasă`, [cale.conectorLivrat(id)]);
  return { id, versiune: v.versiune ? String(v.versiune) : null, organizatie: org, nume: numeleOrganizatiei(org), comis };
}

function verificaOrganizatia(organizatie) {
  if (!organizatie) throw new Error('Spune organizația: --organizatie <loc>.');
  const org = path.resolve(organizatie);
  if (!fs.existsSync(path.join(org, 'loc.yaml'))) throw new Error(`${org} nu e un loc founderOS pe acest calculator.`);
  if ((parseaza(fs.readFileSync(path.join(org, 'loc.yaml'), 'utf8')) || {}).fel === 'personal') throw new Error('Un conector se livrează unei organizații, nu locului personal.');
  return org;
}

// Căile (relative la loc) pe care Git-ul locului le-ar ignora; fără Git, niciuna.
function ignorateDeGit(loc, cai) {
  if (!cai.length || !fs.existsSync(path.join(loc, '.git'))) return [];
  const r = spawnSync('git', ['-C', loc, 'check-ignore', '--no-index', '--stdin'], { input: cai.join('\n') + '\n', encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? String(r.stdout).split(/\r?\n/).filter(Boolean) : [];
}

// ---------- Harta acțiunilor ----------

// Regulile omului în aplicație (§7): pentru fiecare acțiune de la „întreabă” sau „refuză”, uneltele ei. La un conector
// propriu, numele întreg (`mcp__registru-comenzi__exporta`); la unul de cont, numele generic de server, fiindcă
// aplicația îi schimbă numele la o reconectare (10 nov.). Uneltele unui conector propriu care nu sunt la nicio acțiune
// merg la „întreabă”.
function unelteleActiunilor(actiuni, pachete, { generic = true } = {}) {
  const ale = new Set(lista(actiuni));
  const r = [];
  for (const p of pachete) for (const [act, unelte] of Object.entries(p.actiuni)) {
    if (!ale.has(act)) continue;
    for (const u of unelte) r.push(p.forma === 'cont' && generic ? `mcp__*__${u}` : `mcp__${p.server}__${u}`);
  }
  return [...new Set(r)].sort();
}

function neclasificate(pachete) {
  return pachete.filter((p) => p.forma === 'propriu' && p.unelte).flatMap((p) => {
    const clasificate = new Set(Object.values(p.actiuni).flat());
    return p.unelte.filter((u) => !clasificate.has(u)).map((u) => `mcp__${p.server}__${u}`);
  }).sort();
}

// Acțiunile unui conector instalat de om (pachetul 18) pe care drepturile lui nu le numesc nicăieri (nici la
// „permite”): citirile și instrucțiunile (`citeste-…`, `ajutor-…`) trec după modul sesiunii, orice altă acțiune
// (`scrie-…`, `trimite-…`, `exporta-…`, `sterge…`, orice alt nume) merge la „întreabă”. Așa, un conector nou nu lasă
// scrierea sau trimiterea să treacă la un om ale cărui drepturi nu-l știu încă, oricare ar fi ele.
const TREC_NENUMITE = /^(citeste|ajutor)-/;
function nenumite(drepturi, pachete) {
  const numite = new Set(['permite', 'intreaba', 'refuza'].flatMap((k) => lista(drepturi[k])));
  return pachete.filter((p) => p.instalat).flatMap((p) => Object.keys(p.actiuni))
    .filter((act) => !numite.has(act) && !TREC_NENUMITE.test(act));
}

function reguli(drepturi, pachete) {
  const deny = unelteleActiunilor(drepturi.refuza, pachete);
  const instalate = pachete.filter((p) => p.instalat);
  const ask = [...new Set([
    ...unelteleActiunilor(drepturi.intreaba, pachete),
    ...unelteleActiunilor(nenumite(drepturi, pachete), instalate),
    ...neclasificate(pachete),
  ])].filter((u) => !deny.includes(u)).sort();
  return { ask, deny };
}

// O rulare fără om (§8): uneltele acțiunilor din `unelte_permise`, cu numele fix din `claude -p`. Trimiterea pe email a
// unui conector propriu al omului (Gmail secundar, 7 dec.; §10, §19, 99) nu intră într-o rulare: rezultatul către om
// pleacă pe canalele lui, prin Gmail-ul de lucru, iar o activitate care trimite o face prin conectorul de cont.
const nuInRulare = (p, act) => p.forma === 'propriu' && p.al === 'om' && act === 'trimite-email';

// Numele unei acțiuni în procese (`unelte_permise`; hotărârea lui Liviu, 10 dec., §19, 135). Un conector propriu nu
// împarte cu unul de cont numele unei acțiuni: acțiunea lui care are și un conector de cont (al programului sau al
// listei date) se cere în procese cu sufixul id-ului său, fără prefixul conectorului de cont (`gmail-secundar`:
// `citeste-email-secundar`), iar numele simplu (`citeste-email`) e doar al contului, pe calculator și în cloud la fel.
// Drepturile omului (`drepturi.yaml`) și paza trimiterilor rămân pe numele din `actiuni.yaml` (`trimite-email` le
// acoperă pe amândouă). Regula ține doar de id și de numele acțiunilor, deci merge și cu un pachet instalat înainte.
function actiuniDeCont(pachete = []) {
  const m = new Map();
  for (const p of [...alProgramului(), ...pachete]) if (p.forma === 'cont') for (const act of Object.keys(p.actiuni)) if (!m.has(act)) m.set(act, p.id);
  return m;
}
function numeInProces(p, act, deCont = actiuniDeCont()) {
  if (p.forma !== 'propriu' || !deCont.has(act)) return act;
  const cont = deCont.get(act);
  return `${act}-${p.id.startsWith(`${cont}-`) ? p.id.slice(cont.length + 1) : p.id}`;
}
// Acțiunea din `actiuni.yaml` a unui pachet pe care o cere numele din proces, sau null.
function actiuneaDinProces(p, nume, deCont = actiuniDeCont()) {
  return Object.keys(p.actiuni).find((act) => numeInProces(p, act, deCont) === nume) || null;
}

const pentruRulare = (actiuni, pachete) => {
  const ale = new Set(lista(actiuni));
  const deCont = actiuniDeCont(pachete);
  const r = [];
  for (const p of pachete) for (const [act, unelte] of Object.entries(p.actiuni)) {
    if (!ale.has(numeInProces(p, act, deCont)) || nuInRulare(p, act)) continue;
    for (const u of unelte) r.push(`mcp__${p.server}__${u}`);
  }
  return [...new Set(r)].sort();
};

// Acțiunile care trimit în afară: cele numite `trimite-…` și partajarea, din orice pachet (§11, `citeste_din_afara`).
const trimiteInAfara = (act) => /^trimite-/.test(act) || act === 'partajeaza';

// Internetul în procese (27 nov., hotărârea lui Liviu; §11, „Conținutul citit din afară”): `citeste-web` dă căutarea
// pe internet și citirea paginilor doar de pe site-urile numite de activitate (`surse_web`). Deschiderea unei adrese
// poate scoate date afară („deschide site.ro/?<ce ai citit>”), deci o activitate cu internet nu are alături nicio
// acțiune a unui conector (emailul, WhatsApp-ul, Drive-ul, calendarul omului; nicio trimitere): doar acțiunile
// programului de mai jos (aceleași ca în harta rulărilor, `adaptoare/claude/actiuni.js`).
const CITESTE_WEB = 'citeste-web';
const ACTIUNI_PROGRAM = ['citire-fisiere', 'scriere-fisiere', 'verifica-carti', 'raport-lunar', 'verificare-securitate', 'verifica-biblioteci', CITESTE_WEB];
const DOMENIU = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
// → textele problemelor unei activități cu internet (gol: n-are internet sau e în regulă)
function problemeWeb(unelte, { citesteDinAfara = false, surse = [] } = {}) {
  if (!unelte.includes(CITESTE_WEB)) return surse.length ? ['surse_web fără citeste-web în unelte_permise: site-urile nu se deschid'] : [];
  const p = [];
  if (!citesteDinAfara) p.push('citește de pe internet, deci are nevoie de citeste_din_afara: true');
  const conectori = unelte.filter((u) => !ACTIUNI_PROGRAM.includes(u));
  if (conectori.length) p.push(`citește de pe internet, deci nu poate avea alături acțiuni ale conectorilor (${conectori.join(', ')}): o adresă deschisă ar putea scoate afară ce citesc ele; se fac în două activități`);
  const rele = surse.filter((s) => !DOMENIU.test(s));
  if (rele.length) p.push(`surse_web: ${rele.join(', ')} nu ${rele.length > 1 ? 'sunt site-uri' : 'e un site'} (doar numele, ca registry.npmjs.org, fără https:// și fără cale)`);
  return p;
}

// ---------- Unde poate rula o activitate (ceasul în cloud, §8a punctul 7) ----------

// Uneltele unei activități, după nume: `mcp__claude_ai_<Nume>__…` e a contului (o are și sesiunea din cloud); orice altă
// unealtă `mcp__…` e de calculator (un server MCP al omului); restul (fișierele, comenzile, internetul) sunt ale
// programului. Acțiunile din `unelte_permise` se traduc în nume doar cu pachetele programului, nu cu cele instalate pe
// un calculator anume: așa, ceasul din cloud și cel de pe calculator fac același calcul, doar din procesul din Git. O
// acțiune pe care programul nu o are (a unui conector propriu, instalat la om) e de calculator. Cu măcar o unealtă de
// calculator, activitatea „cere calculator”.
const UNEALTA_CONT = /^mcp__claude_ai_[A-Za-z0-9]/;
const felulUneltei = (u) => (!/^mcp__/.test(u) ? 'program' : UNEALTA_CONT.test(u) ? 'cont' : 'calculator');

// → { cereCalculator, deCalculator: [{ actiune, conector }] }; `conector` e numele pentru om („WhatsApp”), din
// pachetele cunoscute (`numite`, implicit ale programului și cele care vin cu el), altfel acțiunea.
// Fără unelte „dacă există” (retrase pe 10 dec., §19, 123): o activitate cu o unealtă de calculator rulează toată acolo.
// O acțiune a programului care se uită la calculator (verificarea de securitate: conectorii de pe el, regulile „allow”,
// `.env`) cere calculator, ca un conector de acolo (raportul 151c, 2): în cloud ar verifica clona, nu calculatorul.
// → numele pentru om.
const PROGRAM_PE_CALCULATOR = { 'verificare-securitate': 'verificarea calculatorului' };
function undeRuleaza(unelte, { numite = null } = {}) {
  const aleProgramului = alProgramului();
  const deCalculator = [];
  for (const x of lista(unelte)) {
    if (Object.hasOwn(PROGRAM_PE_CALCULATOR, x)) { deCalculator.push({ actiune: x, conector: PROGRAM_PE_CALCULATOR[x] }); continue; }
    if (ACTIUNI_PROGRAM.includes(x)) continue;
    // doar acțiuni (§8): un nume brut `mcp__…` nu e în nicio hartă, deci nu dă nicio unealtă, ca în lista rulării
    // (`pentruRulare`); merge la „cere calculator”, ca orice acțiune necunoscută, iar `model.js verifica` îl spune
    const nume = pentruRulare([x], aleProgramului);
    if (nume.length && nume.every((u) => felulUneltei(u) !== 'calculator')) continue;
    let conector = x;
    try {
      // după numele din proces: `citeste-email-secundar` e al Gmail-ului secundar (10 dec., §19, 135)
      const toti = numite || cunoscute(null);
      const deCont = actiuniDeCont(toti);
      const are = (k) => !!actiuneaDinProces(k, x, deCont);
      const p = toti.find((k) => are(k) && k.forma === 'propriu') || toti.find(are);
      if (p && p.nume) conector = p.nume;
    } catch { /* rămâne numele acțiunii */ }
    deCalculator.push({ actiune: x, conector });
  }
  return { cereCalculator: deCalculator.length > 0, deCalculator };
}

// Activitatea (din `model.activitate`) cere calculator? Pe scurt, pentru ceas.
// `prin: scrie-omului` (10 dec., §19, 125): canalele programului (Slack, WhatsApp) pleacă doar de pe calculator, deci
// activitatea care îi scrie omului pe ele e a calculatorului, la împărțire, ca orice unealtă de calculator.
const NUME_CANAL = { slack: 'Slack', whatsapp: 'WhatsApp' };
const undeRuleazaActivitatea = (a, optiuni = {}) => (a && a.prin === 'scrie-omului'
  ? { cereCalculator: true, deCalculator: [{ actiune: 'scrie-omului', conector: NUME_CANAL[a.canal] || a.canal || 'canalul omului' }] }
  : undeRuleaza((a && a.unelte) || [], optiuni));
const cereCalculator = (a, optiuni) => !!a && undeRuleazaActivitatea(a, optiuni).cereCalculator;

// Are activitatea măcar o unealtă a contului (§8a punctul 8)? Atunci, în cloud, o face sesiunea programării, singura care
// vede conectorii contului; un `claude -p` pornit din ea nu-i vede (proba din runda a doua). Același calcul ca mai sus:
// doar din numele uneltelor și din pachetele programului.
const areUnelteCont = (unelte) => lista(unelte).some((x) => pentruRulare([x], alProgramului()).some((u) => felulUneltei(u) === 'cont'));

// ---------- Ce are omul conectat ----------

// Configurația Claude Code a omului: serverele MCP de utilizator (`mcpServers`) și, pentru conectorii din contul
// Claude, `conectoriCont`: ce a aflat programul din `claude mcp list` sau din prima sesiune pornită de el
// (`conectori-cont.js`, 8 dec.), ori null. Câmpul intern `claudeAiMcpEverConnected` rămâne doar ultima sursă. Un fișier
// care lipsește sau nu se citește înseamnă „nimic conectat”. Citirea pornește, dacă e cazul, reîmprospătarea în fundal,
// fără s-o aștepte.
function configClaude() {
  const p = process.env.FOUNDEROS_CLAUDE_CONFIG || path.join(os.homedir(), '.claude.json');
  let c = {};
  try { c = JSON.parse(fs.readFileSync(p, 'utf8')) || {}; } catch { c = {}; }
  const K = require('./conectori-cont');
  let conectoriCont = null;
  try { conectoriCont = K.citeste(); K.reimprospateazaInFundal(); } catch { /* rămâne ce era */ }
  return { ...c, conectoriCont };
}

// Starea unui conector la omul de la calculator: 'legat', 'de_reconectat' (din cont, „Needs authentication”: se
// reconectează în aplicația Claude), 'nu_stiu' (din cont, fără nicio sursă: nici fișierul programului, nici câmpul
// vechi) sau null (nu e legat). Ordinea surselor la cel din cont: fișierul programului, apoi `claudeAiMcpEverConnected`.
const STARI = ['legat', 'de_reconectat', 'nu_stiu'];
function stareConector(p, config = configClaude()) {
  if (p.forma !== 'cont') return config.mcpServers && config.mcpServers[p.server] ? 'legat' : null;
  const k = config.conectoriCont;
  if (k && k.conectori && typeof k.conectori === 'object') return STARI.includes(k.conectori[p.cont]) ? k.conectori[p.cont] : null;
  if (Array.isArray(config.claudeAiMcpEverConnected)) return config.claudeAiMcpEverConnected.map(String).includes(p.cont) ? 'legat' : null;
  return 'nu_stiu';
}

// Legat și folosibil acum (doar 'legat'). Pentru „ce lipsește”, `nuLipseste`: și un conector despre care nu se știe.
const conectat = (p, config = configClaude()) => stareConector(p, config) === 'legat';
const nuLipseste = (p, config = configClaude()) => ['legat', 'nu_stiu'].includes(stareConector(p, config));

// Capacitățile cerute de rolurile pornite ale unui loc (rândul `unelte` din fișă) pe care omul de la calculator nu le
// are conectate: { capacitate, roluri, pachete, deReconectat } (pachete: id-urile care ar acoperi-o; goală dacă nu e
// niciunul; deReconectat: cele din cont care cer reconectare). Una acoperită de un conector despre care nu se știe nu
// se spune: asistentul ar spune omului că lipsește ceva care poate merge (8 dec.).
// Un conector al organizației (`al: organizatie`) declarat în `conturi_de_serviciu` la alt om (`conturi`, din
// `loc.yaml`; `om`, omul de față) nu se instalează la omul de față: cheia stă la celălalt (13 dec.). Atunci rândul
// spune la cine stă (`laAltOm: [{ id, la }]`), nu pașii de instalare.
function capacitatiLipsa(roluri, pachete, config = configClaude(), { conturi = [], om = null } = {}) {
  const cerute = new Map();
  for (const r of roluri) for (const c of r.capacitati || []) cerute.set(c, [...(cerute.get(c) || []), r.nume]);
  const declarat = (p) => (p.al === 'organizatie' ? (Array.isArray(conturi) ? conturi : []).find((k) => k && String(k.conector) === p.id && k.la && String(k.la) !== 'necunoscut' && String(k.la) !== String(om)) : null);
  const lipsa = [];
  for (const [c, cine] of [...cerute].sort((a, b) => a[0].localeCompare(b[0]))) {
    const acopera = pachete.filter((p) => p.capacitati.includes(c));
    if (acopera.some((p) => nuLipseste(p, config))) continue;
    const deReconectat = acopera.filter((p) => stareConector(p, config) === 'de_reconectat').map((p) => p.id);
    const laAltOm = acopera.map((p) => ({ p, k: declarat(p) })).filter((x) => x.k).map((x) => ({ id: x.p.id, la: String(x.k.la) }));
    lipsa.push({ capacitate: c, roluri: cine, pachete: acopera.map((p) => p.id), ...(deReconectat.length ? { deReconectat } : {}), ...(laAltOm.length ? { laAltOm } : {}) });
  }
  return lipsa;
}

// Rândul din contextul de pornire al sesiunii (§7): ce capacitate cerută lipsește și ce înseamnă pentru rol.
function textLipsa(lipsa, program) {
  if (!lipsa.length) return '';
  // `dacaVrei` (proba 122): conectorul e un pas „dacă vrei” al instalării; i se spune o dată pe zi, ca alegere
  // la un conector al organizației cu cheia la alt om (13 dec.): la cine stă, nu pașii de instalare
  const laAlt = (x) => x.laAltOm.map((k) => `conectorul ${k.id} e al organizației, cu cheia la ${k.la} (cont de serviciu): nu se instalează la omul de față, iar ce îl cere se face la ${k.la}`).join('; ');
  const altii = (x) => x.pachete.filter((id) => !(x.laAltOm || []).some((k) => k.id === id));
  const r = lipsa.map((x) => `- ${x.capacitate} (cerută de ${x.roluri.join(', ')}): ${x.deReconectat
    ? `conectorul ${x.deReconectat.join(' sau ')} e în contul Claude, dar cere reconectare: în aplicația Claude, Setări → Conectori, „Connect” la el`
    : x.laAltOm && !altii(x).length
      ? laAlt(x)
      : x.pachete.length
        ? `conectorul ${altii(x).join(' sau ')} nu e conectat la omul de față; pașii sunt în \`node "${program}/conector.js" stare\`${x.laAltOm ? `; ${laAlt(x)}` : ''}`
        : 'niciun conector cunoscut nu o acoperă'}${x.dacaVrei ? `; e un pas „dacă vrei”, spus azi o dată: dacă omul nu-l vrea, \`node "${program}/instaleaza.js" noteaza ${x.dacaVrei} --nu-vreau\`` : ''}`);
  return `founderOS: capacitățile cerute de rolurile locului, pe care omul de față nu le are conectate:\n${r.join('\n')}\nSpune-i omului într-un rând. Rolul lucrează și fără ele: când o treabă le cere, spune ce nu poate face și ce ar trebui conectat, fără să caute ocolișuri.\n`;
}

// ---------- Serverul unui conector propriu ----------

// Locurile programelor (ProgramFiles…) le cere un conector care pornește un program al calculatorului (WhatsApp: Chrome).
const CHEI_SISTEM = ['PATH', 'Path', 'SYSTEMROOT', 'SystemRoot', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'COMSPEC', 'PATHEXT', 'WINDIR',
  'ProgramFiles', 'ProgramFiles(x86)', 'ProgramW6432', 'PROGRAMFILES'];

// `.env`: rânduri `CHEIE=valoare`, fără ghilimele obligatorii; comentariile și rândurile goale se sar.
function citesteEnv(p) {
  if (!fs.existsSync(p)) return {};
  const r = {};
  for (const rand of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(rand);
    if (m && !/^\s*#/.test(rand)) r[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return r;
}

// Mediul serverului: doar variabilele de sistem și cheile declarate în `pachet.yaml`, din `.env` al locului personal.
// Alte chei din `.env` nu ajung la el. Locul personal e două niveluri mai sus de folderul instalat (`conectori/<id>`).
function mediuServer(dirInstalat, env = process.env) {
  const p = citeste(dirInstalat);
  const personal = path.dirname(path.dirname(path.resolve(dirInstalat)));
  const chei = citesteEnv(path.join(personal, '.env'));
  const m = Object.fromEntries(CHEI_SISTEM.filter((k) => env[k] !== undefined).map((k) => [k, env[k]]));
  // `PREFIX_*`: toate cheile care încep așa (o cheie pe aplicație, de exemplu la Slack: câte două pe aplicație)
  for (const k of p.chei) {
    if (k.endsWith('*')) { for (const [n, v] of Object.entries(chei)) if (n.startsWith(k.slice(0, -1))) m[n] = v; } else if (chei[k] !== undefined) m[k] = chei[k];
  }
  // Discuția de la distanță (§10): sesiunea pornită de o ușă își spune firul, ca unealta de acord să pună cardul acolo.
  // Nu e o cheie: doar id-ul discuției, din mediul sesiunii.
  if (env.FOUNDEROS_DISCUTIE && /^[\w.:-]{1,200}$/.test(env.FOUNDEROS_DISCUTIE)) m.FOUNDEROS_DISCUTIE = env.FOUNDEROS_DISCUTIE;
  // Semnul unei rulări a ceasului (§8): un conector care cere acordul omului la serviciu (Gmail secundar: formularul
  // Google) alege fără el calea pentru rulări fără om. Nu e o cheie.
  if (env.FOUNDEROS_CEAS === '1') m.FOUNDEROS_CEAS = '1';
  // folderul datelor conectorului din profilul omului, mutat (probele): `FOUNDEROS_<ID>_DIR`, ca la WhatsApp
  const dirDate = `FOUNDEROS_${p.id.toUpperCase().replace(/-/g, '_')}_DIR`;
  if (env[dirDate]) m[dirDate] = env[dirDate];
  // un conector cu biblioteca la om află folderul ei de aici, nu îl ghicește
  if (p.dependente) m.FOUNDEROS_DEPENDENTE = dirDependente(p.id, env);
  return m;
}

// Uneltele serverului, din răspunsul lui la `tools/list` (MCP pe stdio, câte un mesaj JSON pe rând). Serverul pornește
// fără chei: listarea nu are voie să le ceară.
function listeazaUnelte(dir) {
  const server = path.join(dir, 'server', 'server.js');
  const intrare = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'founderos', version: '2' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n';
  const env = Object.fromEntries(CHEI_SISTEM.filter((k) => process.env[k] !== undefined).map((k) => [k, process.env[k]]));
  const r = spawnSync(process.execPath, [server], { input: intrare, encoding: 'utf8', timeout: 10000, env, windowsHide: true });
  if (r.error) throw new Error(`serverul nu pornește: ${r.error.message}`);
  for (const rand of String(r.stdout || '').split('\n')) {
    let j; try { j = JSON.parse(rand); } catch { continue; }
    if (j.id === 2 && j.result && Array.isArray(j.result.tools)) return j.result.tools.map((t) => String(t.name)).sort();
  }
  throw new Error(`serverul nu răspunde la tools/list${r.stderr ? `: ${String(r.stderr).trim().slice(0, 300)}` : ''}`);
}

// ---------- Instalarea la om ----------

// Comanda cu care aplicația pornește serverul unui conector propriu: lansatorul programului, care îi dă cheile.
const comandaServer = (program, dir) => ['node', path.join(program, 'conector.js'), 'porneste', dir];

// Instalarea unui conector pentru omul de la calculator, dintr-o versiune publicată a pachetului (§7): pachetul se
// copiază în `<personal>/conectori/<id>/`, cu `pachet.json` (sursa, versiunea și, la cel propriu, uneltele serverului).
// Un conector al organizației (`al: organizatie`) e un cont de serviciu declarat (§10): instalarea lui cere
// organizația și se scrie în `loc.yaml` al ei, la `conturi_de_serviciu`, fără nicio cheie.
function instaleaza({ pachet, personal, organizatie = null, om = null, azi = require('./structura').ziLocala() }) {
  const P = require('./pachete');
  const sursa = path.resolve(pachet);
  const p = citeste(sursa);
  if (!ID.test(p.id)) throw new Error(`${sursa} nu e un pachet de conector.`);
  if (!personal || !fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error('Conectorul se instalează în locul personal al omului; acesta nu are loc personal pe calculator.');
  // Un conector de cont e conectat de om în aplicația Claude, cu contul lui: e mereu al omului. Contul de serviciu al
  // organizației se face doar cu un conector propriu, cu cheia comună în `.env` (hotărârea arhitectului, 12 nov., 09).
  if (p.forma === 'cont' && (p.al === 'organizatie' || organizatie)) throw new Error(`Conectorul „${p.id}” e de cont: îl conectează omul în aplicația Claude, cu contul lui, deci e mereu al omului, nu un cont de serviciu al organizației. Contul de serviciu se face cu un conector de forma „propriu”, cu cheia comună în .env (§10).`);
  if (organizatie && p.al !== 'organizatie') throw new Error(`Conectorul „${p.id}” e al omului (\`al: om\`): nu se declară în organizație. Fără --organizatie, se instalează doar la tine.`);
  if (p.al === 'organizatie' && !organizatie) throw new Error(`Conectorul „${p.id}” e al organizației: spune organizația (--organizatie <loc>), unde se declară ca un cont de serviciu.`);
  const tinta = path.join(personal, 'conectori', p.id);
  const copiaza = (de) => { fs.rmSync(tinta, { recursive: true, force: true }); fs.mkdirSync(path.dirname(tinta), { recursive: true }); fs.cpSync(de, tinta, { recursive: true }); };
  let versiune;
  if (eInclus(sursa)) {
    // Vine cu programul: folderul e deja o versiune publicată, cea scrisă în `pachet.yaml`; se copiază întocmai.
    versiune = p.versiune;
    copiaza(sursa);
  } else if (eLivrare(sursa)) {
    // Livrat în organizație (13 dec.): o versiune publicată, pusă acolo de cine are locul pachetelor. Depozitul
    // organizației îl poate scrie orice membru și orice sesiune, deci folderul trebuie să fie întocmai cel livrat.
    const l = citesteLivrare(sursa) || {};
    if (!l.amprenta || amprentaPachet(sursa) !== l.amprenta) {
      throw new Error(`Conectorul „${p.id}”, livrat în organizația „${numeleOrganizatiei(organizatiaLivrarii(sursa))}”, a fost schimbat după livrare: nu se instalează. Un conector se schimbă în locul pachetelor și se livrează din nou (\`pachet.js livreaza ${p.id} --organizatie <loc>\`), de cine are locul pachetelor.`);
    }
    versiune = String(l.versiune || p.versiune);
    copiaza(sursa);
    fs.rmSync(path.join(tinta, LIVRARE), { force: true });
  } else {
    const versiuni = P.versiuni(sursa, p.id);
    if (!versiuni.length) throw new Error(`Conectorul „${p.id}” nu are nicio versiune publicată (\`pachet.js publica ${p.id}\`).`);
    versiune = versiuni[versiuni.length - 1];
    const scos = P.scoateVersiunea(sursa, p.id, versiune);
    try { copiaza(scos); } finally { fs.rmSync(scos, { recursive: true, force: true }); }
  }
  const unelte = p.forma === 'propriu' ? listeazaUnelte(tinta) : null;
  fs.writeFileSync(path.join(tinta, 'pachet.json'), JSON.stringify({ sursa: sursa.replace(/\\/g, '/'), versiune, instalat_la: azi, ...(unelte ? { unelte } : {}) }, null, 2) + '\n');
  if (p.al === 'organizatie') declaraContul(organizatie, p, om, azi);
  return { ...citeste(tinta), versiune, unelte };
}

// ---------- Dependențele la om (excepția de la §18, pachetul 18) ----------

// Folderul în care stă biblioteca unui conector cu `dependente_la_om: lock`: în profilul omului, în afara programului și
// a Git (`%USERPROFILE%\.founderos\v2\<id>\_lib`). Serverul conectorului o încarcă de acolo, cu `createRequire`.
const dirDependente = (id, env = process.env) => path.join(env.FOUNDEROS_DEPENDENTE_DIR ? path.resolve(env.FOUNDEROS_DEPENDENTE_DIR) : path.join(os.homedir(), '.founderos', 'v2'), id, '_lib');

// Biblioteca unui conector instalat e pe acest calculator? Conectorul vine prin Git cu locul personal, biblioteca nu: pe
// al doilea calculator al omului lipsește până la `conector.js instaleaza <id>` (30 dec.). Fără dependențe: true.
function areBiblioteca(p, env = process.env) {
  if (p.dependente !== 'lock') return true;
  let nume = [];
  try { nume = Object.keys(JSON.parse(fs.readFileSync(path.join(p.dir, 'package.json'), 'utf8')).dependencies || {}); } catch { /* fără package.json: nimic de căutat */ }
  return nume.every((n) => fs.existsSync(path.join(dirDependente(p.id, env), 'node_modules', n)));
}

// npm-ul care vine cu Node, rulat direct de Node (fără shell), ca în v1 (`tools/whatsapp.js`); altfel, `npm` din PATH.
function npm(args, cwd) {
  const cli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const [prog, inainte] = fs.existsSync(cli) ? [process.execPath, [cli]] : ['npm', []];
  return spawnSync(prog, [...inainte, ...args], { cwd, encoding: 'utf8', windowsHide: true, timeout: 600000,
    env: { ...process.env, PUPPETEER_SKIP_DOWNLOAD: '1', PUPPETEER_SKIP_CHROMIUM_DOWNLOAD: '1' } });
}

// Ce face instalarea dependențelor, spus omului înainte (pachetul 18, punctul 2).
const ceFaceDependente = (p, dir) => `Conectorul „${p.id}” are o bibliotecă npm, cu versiunile fixate în pachet (excepția de la §18, hotărâtă de Liviu). O instalez în ${dir}, în afara programului și a Git, cu \`npm ci --ignore-scripts\`: exact pachetele din package-lock.json, verificate după amprentă, fără scripturile lor de instalare și fără niciun browser descărcat. Programul rămâne fără dependențe.`;

// `npm ci --ignore-scripts` în folderul de la om, din `package.json` și `package-lock.json` ale pachetului instalat.
// `ruleaza` se poate da în teste. Întoarce folderul.
function instaleazaDependente(p, { env = process.env, ruleaza = npm } = {}) {
  if (p.dependente !== 'lock') return null;
  const dir = dirDependente(p.id, env);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ['package.json', 'package-lock.json']) fs.copyFileSync(path.join(p.dir, f), path.join(dir, f));
  const r = ruleaza(['ci', '--ignore-scripts', '--no-audit', '--no-fund'], dir);
  if (r.error || r.status !== 0) throw new Error(`npm ci n-a mers în ${dir}: ${String(r.error ? r.error.message : r.stderr || r.stdout).trim().slice(-600)}`);
  return dir;
}

// Versiunile unei biblioteci publicate pe npm după cea fixată (27 nov.: WhatsApp Web s-a schimbat, iar reparația
// whatsapp-web.js se așteaptă pe npm; ceasul o verifică la două zile, fără model pentru citire). `timp` e câmpul
// `time` din registrul npm ({ "1.34.8": "2026-…", created, modified }). Doar versiunile stabile (fără „-beta”),
// mai noi decât cea fixată, cea mai nouă întâi.
const partiVersiune = (v) => String(v).split('.').map((x) => Number(x));
function comparaVersiuni(a, b) {
  const x = partiVersiune(a), y = partiVersiune(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}
function versiuniMaiNoi(timp, fixata) {
  return Object.entries(timp || {})
    .filter(([v]) => /^\d+\.\d+\.\d+$/.test(v) && comparaVersiuni(v, fixata) > 0)
    .map(([versiune, data]) => ({ versiune, data: String(data).slice(0, 10) }))
    .sort((a, b) => comparaVersiuni(b.versiune, a.versiune));
}

// Bibliotecile fixate ale unui conector (din `package.json` al pachetului) și ce s-a publicat după ele pe npm.
// `citeste(nume)` întoarce câmpul `time` din registru; în teste se dă.
async function biblioteci(p, { citeste = registruNpm } = {}) {
  const f = path.join(p.dir, 'package.json');
  if (!fs.existsSync(f)) return [];
  const dep = JSON.parse(fs.readFileSync(f, 'utf8')).dependencies || {};
  const r = [];
  for (const [nume, fixata] of Object.entries(dep)) r.push({ nume, fixata, mai_noi: versiuniMaiNoi(await citeste(nume), fixata) });
  return r;
}
async function registruNpm(nume) {
  const r = await fetch(`https://registry.npmjs.org/${encodeURIComponent(nume)}`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`registrul npm a răspuns ${r.status} pentru ${nume}`);
  return (await r.json()).time || {};
}

// Contul de serviciu declarat în organizație (§10): ce conector, pe calculatorul cărui om stă cheia, de când.
function declaraContul(organizatie, p, om, azi) {
  const f = path.join(organizatie, 'loc.yaml');
  if (!fs.existsSync(f)) throw new Error(`${organizatie} nu e un loc founderOS.`);
  const text = fs.readFileSync(f, 'utf8');
  const date = parseaza(text) || {};
  if (date.fel === 'personal') throw new Error('Un cont de serviciu se declară într-o organizație, nu în locul personal.');
  const conturi = Array.isArray(date.conturi_de_serviciu) ? date.conturi_de_serviciu : [];
  if (conturi.some((c) => c && c.conector === p.id)) return;
  const rand = `  - { conector: ${p.id}, la: ${om || 'necunoscut'}, din: ${azi} }\n`;
  fs.writeFileSync(f, /^conturi_de_serviciu:\s*$/m.test(text)
    ? text.replace(/^conturi_de_serviciu:\s*\r?\n/m, (m) => m + rand)
    : `${text.replace(/\s*$/, '\n')}conturi_de_serviciu:\n${rand}`);
  // commit doar pe loc.yaml (pachetul 17), nu pe tot locul organizației
  require('./sincronizare').salveazaCai(organizatie, `Contul de serviciu „${p.id}”, declarat`, ['loc.yaml']);
}

// Contul de serviciu retras din organizație, când conectorul pleacă de la omul la care stătea cheia.
function retrageContul(organizatie, id) {
  const f = path.join(organizatie, 'loc.yaml');
  if (!fs.existsSync(f)) throw new Error(`${organizatie} nu e un loc founderOS.`);
  const text = fs.readFileSync(f, 'utf8');
  const rand = new RegExp(`^  - \{ conector: ${id},[^\n]*\r?\n`, 'm');
  if (!rand.test(text)) return false;
  const nou = text.replace(rand, '').replace(/^conturi_de_serviciu:[ \t]*\r?\n(?!  -)/m, '');
  fs.writeFileSync(f, nou);
  require('./sincronizare').salveazaCai(organizatie, `Contul de serviciu „${id}”, retras`, ['loc.yaml']);
  return true;
}

module.exports = {
  AI_PROGRAMULUI, INCLUSI, sursaDe, FORME, AL, citeste, reconectarea, alProgramului, instalatiLa, toate, serverulContului,
  reguli, nenumite, pentruRulare, nuInRulare, numeInProces, actiuneaDinProces, actiuniDeCont, neclasificate, trimiteInAfara, CITESTE_WEB, ACTIUNI_PROGRAM, problemeWeb,
  felulUneltei, undeRuleaza, undeRuleazaActivitatea, cereCalculator, areUnelteCont,
  configClaude, stareConector, conectat, nuLipseste, capacitatiLipsa, textLipsa, cunoscute,
  LIVRARE, amprentaPachet, livrari, surse, livreaza, retrageLivrarea, versiuniNoi, textVersiuniNoi, comandaLaZi, numeleOrganizatiei,
  citesteEnv, mediuServer, listeazaUnelte, comandaServer, instaleaza, retrageContul,
  dirDependente, areBiblioteca, ceFaceDependente, instaleazaDependente, versiuniMaiNoi, biblioteci,
};
