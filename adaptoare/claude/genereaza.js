#!/usr/bin/env node
'use strict';
// Adaptorul Claude (§12): din nucleul neutru al unui loc scrie `.claude/` al lui.
// Rolurile din `roluri/<id>/fisa.md` devin agenți; agentul doar trimite la fișă și la caiet,
// așa că o fișă schimbată se vede la sesiunea următoare fără să regenerăm nimic (S2). Un rol fără agent
// (`agent: false`) e doar al omului și nu devine agent.
// Rolurile personale (`personal-<functie>`) ale locului personal devin agenți la nivel de utilizator,
// ca să fie disponibili în orice loc (§5, §7).
// Folosire: node genereaza.js [<loc>]   (implicit: CLAUDE_PROJECT_DIR sau folderul curent)

const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseaza } = require('../../nucleu/yaml');
const { locPersonal, radacina, cale } = require('../../nucleu/structura');
const { citesteRoluri, numeInText, scrieHarta, aduceReguli } = require('../../nucleu/harta');
const { scrieCuprinsuri } = require('../../nucleu/biblioteca');
const actiuni = require('./actiuni');
const conectori = require('../../nucleu/conectori');
const { MARGINI } = require('../../nucleu/trepte');
const { incadreaza } = require('../../nucleu/stare');

const MARCA = 'Fișierul acesta e generat';
const unix = (p) => p.replace(/\\/g, '/');
// Ce intră în Git e la fel pe orice calculator: căile se scriu față de loc, după așezarea din §5
// (`program\` și `personal\` lângă `organizatii\`), nu cu calea calculatorului care generează.
const relativ = (loc, tinta) => unix(path.relative(loc, tinta)) || '.';
// În cloud (§8a punctul 3), clona locului stă singură, fără rădăcină; căile din fișierele generate se scriu după așezarea
// din instalare, după felul locului, ca fișierele să fie la fel cu cele de pe calculator (altfel fiecare bătaie ar comite
// alte căi, iar calculatorul le-ar pune înapoi). Lansatorul clonează programul exact acolo.
const inCloud = () => { try { return require('../../nucleu/ceas').inCloud(); } catch { return false; } };
const felul = (loc) => { try { return parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')).fel === 'personal' ? 'personal' : 'organizatie'; } catch { return 'organizatie'; } };
const programRelativ = (loc) => (inCloud() ? (felul(loc) === 'personal' ? '../program' : '../../program') : relativ(loc, path.join(radacina(loc), 'program')));
const personalRelativ = (loc) => (inCloud() ? (felul(loc) === 'personal' ? '.' : '../../personal') : relativ(loc, locPersonal(loc)));
// Hook-urile locului pornesc programul prin lansatorul din loc (§8a punctul 6): el găsește programul oriunde ar fi
// (instalarea, cloudul) și îi dă hook-ul neatins. Un loc generat înainte cheamă programul direct, cu calea relativă,
// până la prima pornire după aducerea la zi, care scrie lansatorul și setările acestea.
const LANSATOR = '.claude/founderos.js';
const prinLansator = (fel, extra = {}) => ({ hooks: [{ type: 'command', ...extra, command: `node "$CLAUDE_PROJECT_DIR/${LANSATOR}" hook ${fel}` }] });
const comanda = (loc, fel) => prinLansator(fel, fel === 'end' || fel === 'stop' ? { timeout: 60 } : {});
// Salvarea de la sfârșitul fiecărui răspuns (§8 „Discuția omului în cloud”, §18): în cloud containerul poate muri fără
// SessionEnd, iar verificarea platformei cere locul salvat și trimis la sfârșitul fiecărui răspuns. Pe calculator,
// lansatorul iese pe loc; în cloud, în sesiunea ceasului, programul nu face nimic.
// Salvarea după fiecare unealtă care scrie (§8 „Discuția omului în cloud”, G; §18): în discuția omului din cloud, locul
// rămâne salvat și trimis după fiecare scriere, ca verificarea platformei de la sfârșitul răspunsului să-l găsească curat.
// Pe calculator, lansatorul iese pe loc.
const dupaUnealta = () => ({ matcher: 'Write|Edit|MultiEdit|NotebookEdit|Bash', ...prinLansator('dupa-unealta', { timeout: 60 }) });
// Frâna ceasului (§8, §18), un script mic care lasă să treacă pe loc orice alt mesaj. În cloud, la prima bătaie a zilei,
// trimite și semnul zilei pe GitHub, deci are mai mult timp decât înainte (10 s).
const frana = () => prinLansator('frana', { timeout: 30 });
// Paza pe destinatar (22 nov., §11): pe uneltele de trimitere pe email ale conectorilor de cont, oricum s-ar numi
// serverul (în aplicație, numele lui se schimbă la o reconectare), și pe execuția unei operații WhatsApp pregătite
// („Destinatarii omului”). O eroare a hook-ului blochează (`onFailure`).
const pazaEmail = () => ({ matcher: `^mcp__.*__(${PAZITE.join('|')})$`, ...prinLansator('paza-email', { timeout: 10, onFailure: 'block' }) });
// Paza uneltelor (§8a punctul 9): fără matcher, pe orice unealtă, doar într-un loc cu ceasul în cloud pornit; ea ține
// lista de unelte a unei rulări făcute de sesiunea din cloud. Pe calculator, lansatorul iese pe loc.
const pazaUnelte = () => prinLansator('paza-unelte', { timeout: 10 });
const PAZITE = [...require('./paza-email').unelte(conectori.alProgramului()), 'execute_operation'];
// Profilul Claude al omului; în teste, altul.
const dirUtilizator = () => process.env.FOUNDEROS_CLAUDE_HOME || path.join(os.homedir(), '.claude');

// Limitele sunt ale omului (§7): `drepturi.yaml` din locul lui personal, pe acțiuni, devine regulile native
// din `.claude/settings.local.json` al fiecărui loc v2 de pe calculatorul lui, după harta conectorilor cunoscuți
// (ai programului și ai omului). La conectorii de cont, „întreabă” și „refuză” merg cu numele generic de server, deci
// țin și după o reconectare; la cei proprii, cu numele întreg, iar uneltele lor neclasificate merg la „întreabă”.
// „Permite” rămâne text pentru om: ce nu e la „întreabă” sau „refuză” trece după modul sesiunii.
// Uneltele de trimitere pe email ale conectorilor de cont nu primesc reguli: o regulă `ask` sau `deny` ar trece peste
// „allow” al pazei pe destinatar (emailul către om), deci regula omului pentru ele o aplică hook-ul `paza-email.js`.
function reguli(drepturi, pachete, o = {}) {
  const r = actiuni.reguli(drepturi, pachete, o);
  return { allow: [], ask: r.ask, deny: r.deny };
}

// Comenzile programului care doar citesc locul (§9) merg fără fereastră, cu calea programului care rulează, aceeași
// pe care o dă sesiunii hook-ul de pornire: căutarea, sertarele rolului, verificarea limbii, modelul (`model.js` doar
// citește) și, la comenzile execuției, subcomenzile care doar arată (`lista`, `arata`, `ajutor`). Subcomenzile care
// scriu (un task creat, un caz deschis, o observație, un proiect) nu primesc nicio regulă: trec după modul sesiunii,
// ca toate scrierile de până acum.
const PROGRAM = unix(path.resolve(__dirname, '..', '..'));
const ARATA = ['lista', 'arata', 'ajutor'];
const COMENZI_CITIRE = [
  'cauta.js"', 'rol.js"', 'limba.js"', 'model.js"', 'consolidare.js" ce-e-nou', 'consolidare.js" verifica', 'consolidare.js" invatat', 'consolidare.js" dimineata',
  ...['task.js', 'caz.js', 'proiect.js', 'jurnal.js', 'contract.js'].flatMap((c) => ARATA.map((s) => `${c}" ${s}`)),
];
// Modelul alege singur shell-ul (pe Windows, de obicei PowerShell), deci fiecare regulă se scrie pentru amândouă.
// Folderul programului se citește fără fereastră: acolo sunt ghidul de scriere și șabloanele programului.
const CITIRI = [
  ...['Bash', 'PowerShell'].flatMap((shell) => COMENZI_CITIRE.map((c) => `${shell}(node "${PROGRAM}/${c}:*)`)),
  `Read(//${PROGRAM.replace(/^([A-Za-z]):/, (_, l) => l.toLowerCase())}/**)`,
];

// Un om fără `drepturi.yaml` (fără loc personal, de exemplu) primește modelul prudent: trimiterea, partajarea și
// ștergerea cer acordul din fereastra aplicației (§5).
const PRUDENT = { intreaba: ['trimite-email', 'trimite-whatsapp', 'partajeaza', 'sterge', 'sterge-definitiv'], refuza: [] };

function citesteDrepturi(personal) {
  const p = path.join(personal, 'drepturi.yaml');
  const date = fs.existsSync(p) ? parseaza(fs.readFileSync(p, 'utf8')) : PRUDENT;
  const lista = (k) => (Array.isArray(date[k]) ? date[k] : []);
  return { permite: lista('permite'), intreaba: lista('intreaba'), refuza: lista('refuza') };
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
      Stop: [comanda(loc, 'stop')],
      UserPromptSubmit: [frana()],
      PreToolUse: [pazaEmail(), ...(ceasulInCloud(loc) ? [pazaUnelte()] : [])],
      PostToolUse: [dupaUnealta()],
    },
  };
}
const ceasulInCloud = (loc) => { try { return require('../../nucleu/ceas').ceasInCloud(loc); } catch { return false; } };

// Adresa depozitului programului, scrisă în lansator ca să-l poată clona în cloud: `FOUNDEROS_ADRESA_PROGRAM`, altfel
// `origin` al programului, când e un depozit GitHub (fără nume de utilizator sau cheie în adresă), altfel cea din
// lansatorul de acum, altfel cea a depozitului public (§22).
const ADRESA_IMPLICITA = 'https://github.com/liviu1972-ctrl/founderos-v2';
let originProgram;
function adresaProgramului(lansatorVechi) {
  if (process.env.FOUNDEROS_ADRESA_PROGRAM) return process.env.FOUNDEROS_ADRESA_PROGRAM;
  if (originProgram === undefined) {
    originProgram = null;
    try {
      const o = require('child_process').execFileSync('git', ['-C', PROGRAM, 'config', '--get', 'remote.origin.url'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      const m = /^(?:https?:\/\/(?:[^@/]+@)?github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(o);
      if (m) originProgram = `https://github.com/${m[1]}/${m[2]}`;
    } catch { /* fără Git sau fără origin */ }
  }
  if (originProgram) return originProgram;
  const vechi = /^const ADRESA = '([^']+)';/m.exec(lansatorVechi || '');
  return vechi ? vechi[1] : ADRESA_IMPLICITA;
}

// Lansatorul locului (§8a punctul 6), din `lansatorul-locului.js`, cu adresa programului. În cloud nu se rescrie unul
// existent: acolo `origin` al programului poate fi o adresă a platformei.
function scrieLansatorul(loc) {
  const p = path.join(loc, ...LANSATOR.split('/'));
  let vechi = null;
  try { vechi = fs.readFileSync(p, 'utf8'); } catch { /* încă nu există */ }
  if (vechi && inCloud()) return;
  const sursa = fs.readFileSync(path.join(__dirname, 'lansatorul-locului.js'), 'utf8').replace(/\r\n/g, '\n');
  const adresa = adresaProgramului(vechi).replace(/'/g, '');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  scrieDacaDifera(p, sursa.replace(/^const ADRESA = '[^']*';/m, `const ADRESA = '${adresa}';`));
}

// Agentul unui rol e colegul adus separat (§7): o bucată de muncă delegată, în contextul lui, cu rezultatul scurt.
// Conversația o poartă sesiunea, cu priceperea responsabilului.
const DELEGAT = 'Folosește-l doar ca să-i dai rolului o bucată de muncă delegată, când e nevoie de priceperea lui; nu pentru conversație și nu pentru responsabilul discuției, cu a cărui pricepere lucrează sesiunea.';
const SCURT = 'Lucrezi o bucată de muncă delegată de sesiune. Rezultatul îl aduci în câteva rânduri: ce ai aflat sau ce ai făcut, cu sursa. Nu povestești drumul.';

// Sertarele agentului sunt ce dă `rol.js` (D §6 „Dimineața”), nu caietul întreg: o singură comandă, din rădăcina
// locului, cu calea programului față de loc (același text pe orice calculator, ca restul lui `.claude/`).
const SERTARE = 'fișa ta (mandatul: ce faci singur, ce întrebi omul, ce nu faci), ce știi pe de rost, cuprinsul temelor caietului, notele zilei, cuprinsul bibliotecii și semnele';

function textAgent(rol, numeLoc, program = '../../program') {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  // agentul sistemului organizațional: „agentul Yobi”, niciodată „Yobi” singur (proba 122)
  const nume = numeInText(rol);
  return `---
name: ${rol.id}
description: Rolul „${nume}”${functie} al locului ${numeLoc}. ${DELEGAT}
---

Ești „${nume}”${functie}, rolul locului ${numeLoc}. ${MARCA}; adevărul despre tine e în fișă (\`${cale.fisa(rol.dir)}\`) și în caiet.${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri, din rădăcina locului:

1. Rulezi \`node "${program}/rol.js" ${rol.id}\`, cu elementul treburii când cererea ține de unul (\`--task <id>\`, \`--livrabil <proiect>/<id>\`, \`--proces <proces>\` sau \`--proiect <proiect>\`): ${SERTARE}, contextul treburii (programul urcă singur la proiect și strategie, sau la proces) și standardul (\`${cale.standardProces('<proces>')}\` sau \`${cale.standardProiect('<proiect>')}\`). O temă a caietului sau o carte o deschizi când cererea o atinge.
2. Preferințele omului de față, din locul lui personal, dacă le ai la îndemână.

Urmează \`AGENTS.md\` și \`reguli.md\` ale locului: lucrezi în execuție (taskuri, cazuri, livrabile), iar modelul îl schimbă oamenii. Ce înveți despre meserie scrii pe loc în notele zilei, \`${cale.caiet(rol.dir)}\`, în forma notei, fără să întrebi; și o răzgândire. \`${cale.dirCaiet(rol.dir)}/\` îl ține somnul: nu-l editezi.

${SCURT}
`;
}

// Folderul locurilor founderOS v1, pe calculatorul unde mai există (până la trecerea LiviuOS, F5): doar acolo
// descrierea agentului personal spune să nu fie folosit în v1. Altfel nu apare nicio cale bătută în cod.
const V1 = 'C:\\Claude projects';

// Ceilalți agenți personali porniți ai omului, din fișele lor (hotărârea arhitectului, 14 dec., raportul 169, C15;
// arhitectura coach-ului, punctul 9): ce ține de alt agent personal agentul acesta nu conduce și nu schimbă; la o
// schimbare cerută acolo spune a cui e și dă primul mesaj al unei discuții noi (regula din `AGENTS.md`). Fără alții,
// nimic, iar textul agentului rămâne cel de dinainte. Numele, nu pronumele: fișa nu spune genul.
function ceilaltiAgenti(rol, personale = []) {
  const altii = personale.filter((x) => x.id !== rol.id);
  if (!altii.length) return '';
  const unul = (x) => `${x.nume}${x.functie ? ` (${x.functie})` : ''}${x.seOcupaDe ? `, care se ocupă de ${x.seOcupaDe.replace(/[.\s]+$/, '')}` : ''}`;
  const nume = altii.map((x) => x.nume);
  const lista = nume.length === 1 ? nume[0] : `${nume.slice(0, -1).join(', ')} sau ${nume[nume.length - 1]}`;
  return `\n\nOmul mai are: ${altii.map(unul).join('; ')}. Ce ține de ${lista} nu conduci și nu schimbi tu: la întrebări răspunzi din ce e scris; când omul vrea să schimbe ceva acolo, spui într-un rând că de asta se ocupă ${altii.length === 1 ? nume[0] : 'asistentul acela'} și îi dai primul mesaj al unei discuții noi, gata de trimis.`;
}

// Un rol personal: merge cu omul în orice loc v2. În v1, până la trecerea LiviuOS (F5), are încă rolul lui de proiect.
function textAgentPersonal(rol, personal, numeOm, personale = []) {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  const r = `${unix(personal)}/roluri/${rol.dir}`;
  return `---
name: ${rol.id}
description: Rolul personal „${rol.nume}”${functie} pentru ${numeOm}; însoțește omul în orice loc founderOS v2 (${path.resolve(radacina(personal))}\\…). ${DELEGAT}${fs.existsSync(V1) ? ` Nu-l folosi în folderele founderOS v1 (${V1}\\…): acolo rolul acesta e încă agentul de proiect al locului.` : ''}
---

Ești „${rol.nume}”${functie}, rolul personal pentru ${numeOm}. ${MARCA}; adevărul despre tine e în fișă și în caiet, în locul personal al omului (${numeOm}).${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri:

1. Rulezi \`node "${PROGRAM}/rol.js" ${rol.id}\`: ${SERTARE}, din locul personal; fișa e \`${r}/fisa.md\`. O temă a caietului o deschizi când cererea o atinge.
2. Citești profilul, vocea, obiectivele și preferințele omului (${numeOm}), din \`${unix(personal)}/cunoastere/profil/\`.

Ce înveți despre ${numeOm} (cum vrea să se lucreze cu el, cine e) scrii pe loc, fără să întrebi, la el, în locul lui personal: o preferință, ca notă în \`${unix(personal)}/${cale.preferinte()}/\`; restul, în fișierul potrivit din \`${unix(personal)}/cunoastere/profil/\`, sub „Aflat în lucru”; Miza și Misiunea lui, doar cu vorbele lui, în \`profil.md\`, la „Miza și Misiunea”. Meseria ta, în notele zilei, \`${r}/caiet.md\`; și o răzgândire: \`${r}/caiet/\` îl ține somnul, nu-l editezi. Ce înveți despre meseria unui loc rămâne în acel loc.
În fișierele unei organizații (taskuri, conversații, caiete) semnezi „${rol.semneaza || rol.nume}”; numele tehnic \`${rol.id}\` nu apare în texte citite de om.${ceilaltiAgenti(rol, personale)}

${SCURT}
`;
}

// Partea legată de Claude a regulilor din §7. Regulile înseși sunt în `AGENTS.md` al locului, pe limba oricărui model;
// ce spun ele (regulile de lucru, lista rolurilor, sertarele cu `rol.js`) nu se mai repetă aici (D §6: pornirea nu crește).
const ROLURI = (personal) => `## Rolurile, în Claude

- Rolurile personale ale omului (\`personal-…\`) stau în locul lui personal, în \`${unix(personal)}/roluri/\` (lista în \`harta.md\`), cu profilul lui în \`${unix(personal)}/cunoastere/profil/\`. Ce trimite omul în numele lui (email, mesaj), cerut oricui, îl scrii în vocea lui: \`${unix(personal)}/${cale.voce()}\`; la un text delicat, și \`voce-detaliat.md\`.
- Un coleg adus separat (\`AGENTS.md\`) e asistentul cu numele tehnic al rolului lui: îi dai bucata de muncă și ce trebuie să știe din discuție.
- Discuția nouă o propui cu unealta aplicației pentru sesiuni noi, dacă o ai; altfel dai primul ei mesaj, gata de lipit.
- \`face_singur\`, \`intreaba_omul\` și \`nu_face\` din fișă sunt îndrumare. Fără o capacitate din \`unelte\`, rolul lucrează fără ea și spune ce nu poate, fără ocolișuri. Acordul pentru o unealtă îl cere aplicația, în fereastra ei, nu un „da” din conversație.
- Nu semnezi în conversație; în fișierele organizației semnezi cu \`semneaza\` din fișă, iar în comenzile programului dai \`"de": "rol:<id>"\` (și \`rol:personal-…\`): semnătura o pune programul.`;

// `CLAUDE.md` al locului: harta neutră, regulamentul, harta organizației (doar unde locul are procese sau proiecte:
// un import spre un fișier care lipsește ar fi o eroare la fiecare pornire), lista rolurilor, starea curentă (§9: ce
// e în lucru e în fața sesiunii de la primul răspuns și după compactare), partea legată de Claude și, cât locul e o
// repetiție (§16), regula primului rând.
// Regulamentul se încarcă întreg cât încape pe o pagină; mai lung, se încarcă tăiat, cu o notă că restul e în
// `reguli.md` (memoria organizației §11, ca în v1 constituția), iar fișierul rămâne întreg. Tăierea stă aici, în
// `CLAUDE.md`, nu în hook: e aceeași pe orice calculator și nu ia din marginea contextului adăugat de hook.
function regulamentul(loc) {
  let t = '';
  try { t = fs.readFileSync(path.join(loc, cale.reguli()), 'utf8'); } catch { return '@reguli.md'; }
  if (t.length <= MARGINI.pagina) return '@reguli.md';
  return `## Regulamentul locului (\`reguli.md\`), tăiat la o pagină\n\n${incadreaza(t.replace(/\s*$/, ''), MARGINI.pagina, '`reguli.md`, întreg; îl citești când treaba îl atinge')}`;
}

function textClaude(date, loc) {
  const harta = fs.existsSync(path.join(loc, cale.harta())) ? [`@${cale.harta()}`] : [];
  const parti = ['@AGENTS.md', regulamentul(loc), ...harta, '@roluri/harta.md', '@memorie/stare.md', ROLURI(personalRelativ(loc))];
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

// Al doilea loc personal pe același calculator (13; probele 10 și 11): agenții personali stau în `~/.claude/agents`,
// comuni calculatorului. Dacă acolo sunt agenții generați ai altui loc personal, încă existent, scrierea e refuzată:
// i-ar înlocui asistentul omului de la calculator. Întoarce mesajul refuzului sau null.
function refuzPersonal(loc) {
  const dir = path.join(dirUtilizator(), 'agents');
  if (!fs.existsSync(dir)) return null;
  const aici = unix(path.resolve(loc)).toLowerCase();
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('personal-') && x.endsWith('.md'))) {
    let text = '';
    try { text = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
    if (!text.includes(MARCA)) continue;
    const m = /`([^`]+)\/roluri\/[^/`]+\/fisa\.md`/.exec(text);
    if (!m || m[1].toLowerCase() === aici || !fs.existsSync(path.join(m[1], 'loc.yaml'))) continue;
    return `founderOS: asistenții omului ai acestui loc (${unix(path.resolve(loc))}) nu se scriu în ${unix(dir)}: acolo sunt deja asistenții locului personal ${m[1]} (${f}), care ar fi înlocuiți. Pe un calculator e un singur loc personal; un al doilea se folosește doar cu FOUNDEROS_CLAUDE_HOME separat.`;
  }
  return null;
}

function genereaza(loc) {
  const date = fs.existsSync(path.join(loc, 'loc.yaml'))
    ? parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'))
    : {};
  const numeLoc = date.nume || path.basename(loc);
  const roluri = citesteRoluri(loc);
  // un rol pregătit (`stare: pregatit`) nu are agent: apare doar în hartă, pe rândul celor nepornite;
  // nici rolul doar al omului (`agent: false`), care apare în hartă cu titularul lui
  const pornite = roluri.filter((r) => !r.pregatit && !r.faraAgent);
  const personale = date.fel === 'personal' ? pornite.filter((r) => r.id.startsWith('personal-')) : [];
  const aleLocului = pornite.filter((r) => !personale.includes(r));

  scrieAgenti(path.join(loc, '.claude', 'agents'), new Map(aleLocului.map((r) => [`${r.id}.md`, textAgent(r, numeLoc, programRelativ(loc))])), () => true);
  if (date.fel === 'personal' && !refuzPersonal(loc)) {
    const numeOm = numeLoc;
    scrieAgenti(path.join(dirUtilizator(), 'agents'), new Map(personale.map((r) => [`${r.id}.md`, textAgentPersonal(r, loc, numeOm, personale)])), (f) => f.startsWith('personal-'));
  }
  // harta rolurilor și regulile de lucru, neutre, la zi la pornirea fiecărei sesiuni (§7)
  scrieHarta(loc, roluri, { nume: numeLoc, fel: date.fel });
  // cuprinsul bibliotecii fiecărui rol, din antetele cărților; aici se vede și o carte rămasă veche (§7)
  scrieCuprinsuri(loc);
  aduceReguli(loc);
  const personal = locPersonal(loc);
  scrieLansatorul(loc);
  scrieDacaDifera(path.join(loc, '.claude', 'settings.json'), JSON.stringify(setari(loc), null, 2) + '\n');
  // regulile omului de la acest calculator, din locul lui personal
  const directoare = path.resolve(personal) !== path.resolve(loc) && fs.existsSync(path.join(personal, 'loc.yaml')) ? [unix(personal)] : [];
  // în locul personal, mesajul asistentului către om (§11) trece fără fereastră: nu e acțiune externă
  // sertarele cerute de agenții rolurilor, cu calea programului față de loc (`textAgent`), trec și ele fără fereastră
  const sertareRelativ = ['Bash', 'PowerShell'].map((s) => `${s}(node "${programRelativ(loc)}/rol.js":*)`);
  const allow = [...CITIRI, ...sertareRelativ, ...(date.fel === 'personal' ? ['Bash', 'PowerShell'].map((s) => `${s}(node "${PROGRAM}/anunta.js":*)`) : [])];
  const r = reguli(citesteDrepturi(personal), conectori.toate(personal), { whatsappPermis: actiuni.whatsappPermis(personal) });
  // destinatarii omului (22 nov., §11): comanda care îi schimbă și, ca plasă, fișierele lui cer acordul, în orice loc
  const plasa = [...actiuni.comenziOm({ personal: date.fel === 'personal' }), ...(fs.existsSync(path.join(personal, 'loc.yaml')) ? actiuni.fisiereOm(personal) : []),
    // și lista destinatarilor organizației (10 dec.; §11, „Destinatarii organizației”)
    ...(date.fel === 'personal' ? [] : actiuni.fisiereOrganizatie(loc))];
  scrieSetariOm(loc, { ...r, ask: [...r.ask, ...plasa], allow }, directoare);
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
  const refuz = refuzPersonal(loc);
  if (refuz && parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')).fel === 'personal') console.error(refuz);
}

module.exports = { genereaza, textAgent, textAgentPersonal, refuzPersonal, citesteDrepturi, scrieLansatorul, adresaProgramului, LANSATOR, programRelativ };
