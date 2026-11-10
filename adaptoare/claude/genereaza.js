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
const { locPersonal } = require('../../nucleu/locuri');
const { toate, SERVERE } = require('./actiuni');

const HOOK = path.join(__dirname, 'hook.js').replace(/\\/g, '/');
const comanda = (fel) => ({ hooks: [{ type: 'command', command: `node "${HOOK}" ${fel}` }] });
const MARCA = 'Fișierul acesta e generat';
const unix = (p) => p.replace(/\\/g, '/');
// Profilul Claude al omului; în teste, altul.
const dirUtilizator = () => process.env.FOUNDEROS_CLAUDE_HOME || path.join(os.homedir(), '.claude');

// Regulile native din fișele rolurilor (propunerea B): `face_singur` → permite, `intreaba_omul` → întreabă.
// Se adună rolurile locului și rolurile personale ale omului; ce e de întrebat la un rol nu se permite pentru altul.
function reguli(roluri, servere) {
  const intreaba = toate(roluri.flatMap((r) => r.intreaba_omul), servere);
  const permite = toate(roluri.flatMap((r) => r.face_singur), servere).filter((u) => !intreaba.includes(u));
  return { permite, intreaba };
}

// Serverele conectorilor: cele din linia de comandă, plus cele din aplicație, scrise de procedura asistentului
// în `conectori.yaml` al locului personal.
let servere = SERVERE;
function citesteServere(personal) {
  const p = path.join(personal, 'conectori.yaml');
  const date = fs.existsSync(p) ? parseaza(fs.readFileSync(p, 'utf8')) : {};
  servere = Object.fromEntries(Object.entries(SERVERE).map(([k, v]) => [k, [...new Set([...v, ...(Array.isArray(date[k]) ? date[k] : [])])]]));
}

function setari(loc, roluri) {
  const personal = locPersonal(loc);
  const s = {
    permissions: {
      deny: [
        'Read(**/.env)',
        'Read(**/.env.*)',
        'Bash(git reset --hard:*)',
        'Bash(git push --force:*)',
        'Bash(git push -f:*)',
        'Bash(git clean:*)',
      ],
    },
    hooks: {
      SessionStart: [comanda('start')],
      SessionEnd: [comanda('end')],
    },
  };
  const r = reguli(roluri, servere);
  if (r.permite.length) s.permissions.allow = r.permite;
  if (r.intreaba.length) s.permissions.ask = r.intreaba;
  // Procedura asistentului care scrie numele conectorilor din aplicație.
  s.permissions.allow = [...(s.permissions.allow || []), `Bash(node ${unix(path.resolve(__dirname, '..', '..'))}/conectori.js:*)`];
  // Rolurile personale își citesc și își scriu caietele din locul personal, din orice loc v2.
  if (path.resolve(personal) !== path.resolve(loc) && fs.existsSync(path.join(personal, 'loc.yaml'))) {
    s.permissions.additionalDirectories = [unix(personal)];
  }
  return s;
}

function citesteRoluri(loc) {
  const dir = path.join(loc, 'roluri');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'fisa.md')))
    .map((d) => {
      const { date } = frontmatter(fs.readFileSync(path.join(dir, d.name, 'fisa.md'), 'utf8'));
      return { id: date.id || d.name, dir: d.name, nume: date.personaj || date.nume || d.name, voce: date.voce || '', functie: date.functie || '', semneaza: date.semneaza || '',
        face_singur: date.face_singur || [], intreaba_omul: date.intreaba_omul || [], nu_face: date.nu_face || [] };
    });
}

// `nu_face` scoate uneltele din agentul rolului (propunerea B).
const fara = (rol) => { const u = toate(rol.nu_face, servere); return u.length ? `\ndisallowedTools: ${u.join(', ')}` : ''; };
// Cum citește modelul cele trei rânduri, acum că le aplică platforma.
const DREPTURI = 'Cele trei rânduri din fișă le aplică aplicația: ce e la `face_singur` faci fără întrebare; la ce e la `intreaba_omul` chemi unealta când omul ți-o cere, iar aplicația îi cere acordul în fereastra ei (nu-l înlocuiești cu un „da” în conversație și nu te oprești la o ciornă); ce e la `nu_face` nu ai.';
// Cum răspunde rolul: textul lui ajunge la om neschimbat.
const RASPUNS = (om) => `Răspunsul tău ajunge la ${om} neschimbat, ca mesaj de la tine: îl scrii la persoana întâi, cu vocea ta, adresat lui. Fără id-uri, nume de unelte, căi de fișiere și nume de câmpuri din fișă, decât dacă le cere. Când nu poți face ceva, spui simplu că nu poți și cum o poate face ${om}.`;

function textAgent(rol, numeLoc) {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  return `---
name: ${rol.id}
description: Rolul „${rol.nume}”${functie} al locului ${numeLoc}. Folosește-l când omul îl cheamă pe nume („${rol.nume}”) sau cere ceva din mandatul lui.${fara(rol)}
---

Ești „${rol.nume}”${functie}, rolul locului ${numeLoc}. ${MARCA}; adevărul despre tine e în fișă și în caiet.${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri citește, din rădăcina locului:

1. \`roluri/${rol.dir}/fisa.md\`: mandatul tău, ce faci singur, ce întrebi omul, ce nu faci.
2. \`roluri/${rol.dir}/caiet.md\` și notele din \`roluri/${rol.dir}/caiet/\`, dacă există: ce ai învățat.
3. \`proiecte/<proiect>/standard.md\`, dacă cererea ține de un proiect.
4. Preferințele omului de față, din locul lui personal, dacă le ai la îndemână.

Urmează \`AGENTS.md\` și \`reguli.md\` ale locului. Ce înveți despre meserie scrii în caietul tău, cu data, sursa și proveniența.
${DREPTURI}
${RASPUNS('omul de față')}
`;
}

// Un rol personal: merge cu omul în orice loc v2. În v1, până la migrarea din F7, are încă rolul lui de proiect.
function textAgentPersonal(rol, personal, numeOm) {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  const r = `${unix(personal)}/roluri/${rol.dir}`;
  return `---
name: ${rol.id}
description: Rolul personal „${rol.nume}”${functie} al lui ${numeOm}; îl însoțește în orice loc founderOS v2 (C:\\founderos\\…, C:\\dev\\founderos-v2). Folosește-l când omul îl cheamă pe nume („${rol.nume}”) sau cere ceva din mandatul lui. Nu-l folosi în folderele founderOS v1 (C:\\Claude projects\\…): acolo rolul acesta e încă agentul de proiect al locului.${fara(rol)}
---

Ești „${rol.nume}”${functie}, rolul personal al lui ${numeOm}. ${MARCA}; adevărul despre tine e în fișă și în caiet, în locul personal al lui ${numeOm}.${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri citește:

1. \`${r}/fisa.md\`: mandatul tău, ce faci singur, ce întrebi, ce nu faci.
2. \`${r}/caiet.md\` și notele din \`${r}/caiet/\`, dacă există: ce ai învățat despre ${numeOm}.
3. Profilul și preferințele lui ${numeOm}, din \`${unix(personal)}/cunoastere/\`.

Ce înveți despre ${numeOm} scrii în caietul tău din locul personal, nu în locul în care lucrați. Ce înveți despre meseria unui loc rămâne în acel loc.
În fișierele unei firme (sarcini, conversații, caiete) semnezi „${rol.semneaza || rol.nume}”; numele tehnic \`${rol.id}\` nu apare în texte citite de om.
${DREPTURI}
${RASPUNS(numeOm)}
`;
}

// Regula delegării: limitele din fișă (`nu_face`) țin doar în agentul rolului, deci rolul chemat pe nume lucrează ca agent.
// Restul: vocea rolului ajunge la om neschimbată, iar același rol, chemat din nou, își continuă agentul.
const DELEGARE = `## Rolurile chemate pe nume

- Când omul cheamă un rol pe nume („Janice, …”), îi dai cererea agentului acelui rol, ca subagent, în prim-plan, nu în fundal, și aștepți răspunsul. Nu joci rolul în sesiunea principală: doar în agentul lui se aplică limitele din fișă.
- Dacă rolul a mai lucrat în sesiunea asta, nu pornești alt agent: îi continui agentul deja pornit (\`SendMessage\`, cu id-ul lui), ca să țină minte ce ați vorbit. O întrebare care continuă discuția cu un rol, chiar fără numele lui („Și pe care…?”), merge tot la el.
- Răspunsul rolului i-l dai omului neschimbat, ca mesajul tău întreg: fără introducere, fără „a raportat că”, fără „conform raportului”, fără rezumatul tău.
- Fără mesaje de așteptare. După ce pornești sau continui agentul unui rol, nu scrii nimic: nici „cererea a ajuns la Janice”, nici „lucrează”, nici „răspunsul vine imediat”, nici „n-am primit încă răspuns”. Îți închei tura fără text; aplicația îi arată omului că rolul lucrează. Când vine răspunsul rolului, i-l dai omului, și doar atât.
- Fără id-uri, nume de unelte și nume de câmpuri din fișe, decât dacă omul le cere.
- Când rolul nu poate face ceva fiindcă fișa lui nu-i dă voie, nu te oferi să o faci tu în locul lui. Spui doar că rolul nu poate și cum o poate face omul.`;

// `CLAUDE.md` al locului: harta neutră, regula delegării și, cât locul e o repetiție (§16), regula primului rând.
function textClaude(date) {
  const parti = ['@AGENTS.md', DELEGARE];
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
  citesteServere(locPersonal(loc));
  const roluri = citesteRoluri(loc);
  const personale = date.fel === 'personal' ? roluri.filter((r) => r.id.startsWith('personal-')) : [];
  const aleLocului = roluri.filter((r) => !personale.includes(r));

  scrieAgenti(path.join(loc, '.claude', 'agents'), new Map(aleLocului.map((r) => [`${r.id}.md`, textAgent(r, numeLoc)])), () => true);
  if (date.fel === 'personal') {
    const numeOm = numeLoc;
    scrieAgenti(path.join(dirUtilizator(), 'agents'), new Map(personale.map((r) => [`${r.id}.md`, textAgentPersonal(r, loc, numeOm)])), (f) => f.startsWith('personal-'));
  }
  // regulile: rolurile locului și rolurile personale ale omului de la acest calculator
  const personal = locPersonal(loc);
  const aleOmului = path.resolve(personal) === path.resolve(loc) ? personale
    : citesteRoluri(personal).filter((r) => r.id.startsWith('personal-'));
  scrieDacaDifera(path.join(loc, '.claude', 'settings.json'), JSON.stringify(setari(loc, [...aleLocului, ...aleOmului]), null, 2) + '\n');
  scrieDacaDifera(path.join(loc, 'CLAUDE.md'), textClaude(date));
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
