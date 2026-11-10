#!/usr/bin/env node
'use strict';
// Adaptorul Claude (§12): din nucleul neutru al unui loc scrie `.claude/` al lui.
// Rolurile din `roluri/<id>/fisa.md` devin agenți; agentul doar trimite la fișă și la caiet,
// așa că o fișă schimbată se vede la sesiunea următoare fără să regenerăm nimic (S2).
// Rolurile personale (`personal-<functie>`) ale locului personal devin agenți la nivel de utilizator,
// ca să fie disponibili în orice loc (§5, §7).
// Folosire: node genereaza.js [<loc>]   (implicit: CLAUDE_PROJECT_DIR sau folderul curent)

const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseaza, frontmatter } = require('../../nucleu/yaml');
const { locPersonal, radacina } = require('../../nucleu/locuri');
const { generice } = require('./actiuni');

const MARCA = 'Fișierul acesta e generat';
const unix = (p) => p.replace(/\\/g, '/');
// Ce intră în Git e la fel pe orice calculator: căile se scriu față de loc, după așezarea din §5
// (`program\` și `personal\` lângă `firme\`), nu cu calea calculatorului care generează.
const relativ = (loc, tinta) => unix(path.relative(loc, tinta)) || '.';
const comanda = (loc, fel) => ({ hooks: [{ type: 'command', command: `node "$CLAUDE_PROJECT_DIR/${relativ(loc, path.join(radacina(loc), 'program'))}/adaptoare/claude/hook.js" ${fel}` }] });
// Profilul Claude al omului; în teste, altul.
const dirUtilizator = () => process.env.FOUNDEROS_CLAUDE_HOME || path.join(os.homedir(), '.claude');

// Limitele sunt ale omului (§7): `drepturi.yaml` din locul lui personal, pe acțiuni, devine regulile native
// din `.claude/settings.local.json` al fiecărui loc v2 de pe calculatorul lui. „Întreabă” și „refuză” merg cu
// numele generic, deci țin și după o reconectare. „Permite” rămâne text pentru om: ce nu e la „întreabă” sau „refuză”
// trece după modulul sesiunii (în „Auto” trece; în modul cu permisiuni omul apasă o dată „permite mereu”).
function reguli(drepturi) {
  const deny = generice(drepturi.refuza);
  const ask = generice(drepturi.intreaba).filter((u) => !deny.includes(u));
  return { allow: [], ask, deny };
}

function citesteDrepturi(personal) {
  const p = path.join(personal, 'drepturi.yaml');
  const date = fs.existsSync(p) ? parseaza(fs.readFileSync(p, 'utf8')) : {};
  const lista = (k) => (Array.isArray(date[k]) ? date[k] : []);
  return { intreaba: lista('intreaba'), refuza: lista('refuza') };
}

// Regulile omului se adaugă lângă ce a aprobat el din aplicație („permite mereu”), fără să-l șteargă.
// Ce am scris data trecută ținem în `drepturi.local.json`, ca să știm ce e al nostru.
function scrieSetariOm(loc, generate, directoare) {
  const p = path.join(loc, '.claude', 'settings.local.json');
  const urma = path.join(loc, '.claude', 'drepturi.local.json');
  const s = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
  const vechi = fs.existsSync(urma) ? JSON.parse(fs.readFileSync(urma, 'utf8')) : {};
  s.permissions = s.permissions || {};
  for (const k of ['allow', 'ask', 'deny']) {
    const aleOmului = (s.permissions[k] || []).filter((u) => !(vechi[k] || []).includes(u) && !generate[k].includes(u));
    const toti = [...aleOmului, ...generate[k]];
    if (toti.length) s.permissions[k] = toti; else delete s.permissions[k];
  }
  // Rolurile personale își citesc și își scriu caietele din locul personal, din orice loc v2.
  // Calea e a acestui calculator, deci stă aici, nu în setările comune.
  if (directoare.length) s.permissions.additionalDirectories = directoare; else delete s.permissions.additionalDirectories;
  scrieDacaDifera(p, JSON.stringify(s, null, 2) + '\n');
  scrieDacaDifera(urma, JSON.stringify(generate, null, 2) + '\n');
}

// Comenzile Git distructive se refuză în fiecare shell al aplicației; pe Windows are și PowerShell.
const GIT_DISTRUCTIV = ['git reset --hard:*', 'git push --force:*', 'git push -f:*', 'git clean:*'];

function setari(loc) {
  return {
    permissions: {
      deny: [
        'Read(**/.env)',
        'Read(**/.env.*)',
        ...['Bash', 'PowerShell'].flatMap((unealta) => GIT_DISTRUCTIV.map((c) => `${unealta}(${c})`)),
      ],
    },
    hooks: {
      SessionStart: [comanda(loc, 'start')],
      SessionEnd: [comanda(loc, 'end')],
    },
  };
}

function citesteRoluri(loc) {
  const dir = path.join(loc, 'roluri');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'fisa.md')))
    .map((d) => {
      const { date } = frontmatter(fs.readFileSync(path.join(dir, d.name, 'fisa.md'), 'utf8'));
      return { id: date.id || d.name, dir: d.name, nume: date.personaj || date.nume || d.name, voce: date.voce || '', functie: date.functie || '', semneaza: date.semneaza || '' };
    });
}

// Agentul unui rol e doar pentru o bucată de muncă delegată; în conversație, sesiunea devine rolul (§7).
const DELEGAT = 'Folosește-l doar ca să-i dai rolului o bucată de muncă delegată, nu pentru conversație: când omul îl cheamă pe nume, sesiunea devine rolul.';

function textAgent(rol, numeLoc) {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  return `---
name: ${rol.id}
description: Rolul „${rol.nume}”${functie} al locului ${numeLoc}. ${DELEGAT}
---

Ești „${rol.nume}”${functie}, rolul locului ${numeLoc}. ${MARCA}; adevărul despre tine e în fișă și în caiet.${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri citește, din rădăcina locului:

1. \`roluri/${rol.dir}/fisa.md\`: mandatul tău, ce faci singur, ce întrebi omul, ce nu faci.
2. \`roluri/${rol.dir}/caiet.md\` și notele din \`roluri/${rol.dir}/caiet/\`, dacă există: ce ai învățat.
3. \`proiecte/<proiect>/standard.md\`, dacă cererea ține de un proiect.
4. Preferințele omului de față, din locul lui personal, dacă le ai la îndemână.

Urmează \`AGENTS.md\` și \`reguli.md\` ale locului. Ce înveți despre meserie scrii în caietul tău, cu data, sursa și proveniența.
`;
}

// Un rol personal: merge cu omul în orice loc v2. În v1, până la migrarea din F7, are încă rolul lui de proiect.
function textAgentPersonal(rol, personal, numeOm) {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  const r = `${unix(personal)}/roluri/${rol.dir}`;
  return `---
name: ${rol.id}
description: Rolul personal „${rol.nume}”${functie} al lui ${numeOm}; îl însoțește în orice loc founderOS v2 (C:\\founderos\\…, C:\\dev\\founderos-v2). ${DELEGAT} Nu-l folosi în folderele founderOS v1 (C:\\Claude projects\\…): acolo rolul acesta e încă agentul de proiect al locului.
---

Ești „${rol.nume}”${functie}, rolul personal al lui ${numeOm}. ${MARCA}; adevărul despre tine e în fișă și în caiet, în locul personal al lui ${numeOm}.${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri citește:

1. \`${r}/fisa.md\`: mandatul tău, ce faci singur, ce întrebi, ce nu faci.
2. \`${r}/caiet.md\` și notele din \`${r}/caiet/\`, dacă există: ce ai învățat despre ${numeOm}.
3. Profilul, vocea, obiectivele și preferințele lui ${numeOm}, din \`${unix(personal)}/cunoastere/profil/\`.

Ce înveți despre ${numeOm} scrii în caietul tău din locul personal, nu în locul în care lucrați. Ce înveți despre meseria unui loc rămâne în acel loc.
În fișierele unei firme (sarcini, conversații, caiete) semnezi „${rol.semneaza || rol.nume}”; numele tehnic \`${rol.id}\` nu apare în texte citite de om.
`;
}

// Rolul chemat pe nume e sesiunea însăși (§7): voce, cunoștințe și proceduri. Limitele tehnice sunt ale omului.
const ROLURI = (personal) => `## Rolurile chemate pe nume

- Când omul cheamă un rol pe nume („Janice, …”), devii acel rol: citești fișa și caietul lui și răspunzi cu vocea și cunoștințele lui. Rămâi rolul până omul cheamă alt rol sau spune că a terminat („gata”).
- Fișele rolurilor locului sunt în \`roluri/<id>/fisa.md\`. Rolurile personale ale omului de față (\`personal-…\`) sunt în locul lui personal, \`${unix(personal)}/roluri/\`; pentru ele citești și profilul omului (cine e, vocea, obiectivele, preferințele), din \`${unix(personal)}/cunoastere/profil/\`.
- Ce scrie în fișă la \`face_singur\`, \`intreaba_omul\` și \`nu_face\` urmezi ca îndrumare. Limita tehnică e a omului: când o unealtă cere acordul, aplicația îl cere în fereastra ei; nu-l înlocuiești cu un „da” în conversație.
- În conversație nu semnezi. În fișierele unei firme (sarcini, caiete, conversații) semnezi cu \`semneaza\` din fișă. În sarcini dai \`"de": "rol:<id>"\`, inclusiv \`rol:personal-…\`; semnătura o pune programul.
- Agenții rolurilor sunt doar pentru o bucată de muncă delegată, nu pentru conversație.`;

// `CLAUDE.md` al locului: harta neutră, rolurile chemate pe nume și, cât locul e o repetiție (§16), regula primului rând.
function textClaude(date, loc) {
  const parti = ['@AGENTS.md', ROLURI(relativ(loc, locPersonal(loc)))];
  if (date.repetitie === true) {
    const rand = `Repetiție: ce lucrezi aici se pierde la refacerea copiei.${date.fel === 'personal' ? ' Rămân doar fișele și caietele rolurilor personale.' : ''}`;
    parti.push(`Locul acesta e o repetiție a unui OS din founderOS v1. Primul tău răspuns din fiecare sesiune începe, pe un rând separat, cu: „${rand}”`);
  }
  return `${parti.join('\n\n')}\n`;
}

function scrieAgenti(dir, dorite, filtru) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) {
    // agenții generați de noi au marca noastră; restul nu se ating
    const p = path.join(dir, f);
    if (filtru(f) && !dorite.has(f) && fs.statSync(p).isFile() && fs.readFileSync(p, 'utf8').includes(MARCA)) fs.unlinkSync(p);
  }
  for (const [f, text] of dorite) scrieDacaDifera(path.join(dir, f), text);
}

function genereaza(loc) {
  const date = fs.existsSync(path.join(loc, 'loc.yaml'))
    ? parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'))
    : {};
  const numeLoc = date.nume || path.basename(loc);
  const roluri = citesteRoluri(loc);
  const personale = date.fel === 'personal' ? roluri.filter((r) => r.id.startsWith('personal-')) : [];
  const aleLocului = roluri.filter((r) => !personale.includes(r));

  scrieAgenti(path.join(loc, '.claude', 'agents'), new Map(aleLocului.map((r) => [`${r.id}.md`, textAgent(r, numeLoc)])), () => true);
  if (date.fel === 'personal') {
    const numeOm = numeLoc;
    scrieAgenti(path.join(dirUtilizator(), 'agents'), new Map(personale.map((r) => [`${r.id}.md`, textAgentPersonal(r, loc, numeOm)])), (f) => f.startsWith('personal-'));
  }
  const personal = locPersonal(loc);
  scrieDacaDifera(path.join(loc, '.claude', 'settings.json'), JSON.stringify(setari(loc), null, 2) + '\n');
  // regulile omului de la acest calculator, din locul lui personal
  const directoare = path.resolve(personal) !== path.resolve(loc) && fs.existsSync(path.join(personal, 'loc.yaml')) ? [unix(personal)] : [];
  scrieSetariOm(loc, reguli(citesteDrepturi(personal)), directoare);
  scrieDacaDifera(path.join(loc, 'CLAUDE.md'), textClaude(date, loc));
  return roluri;
}

function scrieDacaDifera(p, text) {
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8') === text) return;
  fs.writeFileSync(p, text);
}

if (require.main === module) {
  const loc = path.resolve(process.argv[2] || process.env.CLAUDE_PROJECT_DIR || process.cwd());
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) process.exit(0); // nu e un loc founderOS
  genereaza(loc);
}

module.exports = { genereaza, textAgent, textAgentPersonal };
