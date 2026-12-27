'use strict';
// Stratul omului (§5, §7): rolurile personale ale locului personal devin agenți la nivel de utilizator,
// iar orice loc v2 de pe calculator primește acces la locul personal.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const ENV = { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' };
Object.assign(process.env, ENV);
const { genereaza } = require('../adaptoare/claude/genereaza');

const locNou = (cale, nume, fel) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });

function asezare() {
  const radacina = temp('founderos-om-');
  const acasa = path.join(radacina, 'profil-claude');
  process.env.FOUNDEROS_CLAUDE_HOME = acasa;
  const personal = path.join(radacina, 'personal');
  locNou(personal, 'Liviu', 'personal');
  const fisa = path.join(personal, 'roluri', 'personal-asistent');
  fs.mkdirSync(fisa, { recursive: true });
  fs.writeFileSync(path.join(fisa, 'fisa.md'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\nvoce: "eficientă și discretă"\nfunctie: "Asistent personal"\nsemneaza: "Janice (asistenta lui Liviu)"\n---\n# Janice\n');
  return { radacina, acasa, personal };
}

test('rolul personal ajunge la nivel de utilizator, nu în proiect', () => {
  const { acasa, personal } = asezare();
  fs.mkdirSync(path.join(acasa, 'agents'), { recursive: true });
  fs.writeFileSync(path.join(acasa, 'agents', 'scris-de-mana.md'), '---\nname: scris-de-mana\n---\n');
  genereaza(personal);
  const agent = fs.readFileSync(path.join(acasa, 'agents', 'personal-asistent.md'), 'utf8');
  assert.match(agent, /^---\nname: personal-asistent\ndescription: Rolul personal „Janice Rand” \(Asistent personal\) pentru Liviu/);
  assert.match(agent, /doar ca să-i dai rolului o bucată de muncă delegată/);
  // rândul despre v1 apare doar pe un calculator care are v1 (C:\Claude projects); pe Linux-ul din cloud, nu (9 dec.)
  if (fs.existsSync('C:\\Claude projects')) assert.match(agent, /Nu-l folosi în folderele founderOS v1/);
  else assert.doesNotMatch(agent, /Nu-l folosi în folderele founderOS v1/);
  assert.match(agent, /Vocea ta: eficientă și discretă\./);
  assert.match(agent, /semnezi „Janice \(asistenta lui Liviu\)”/);
  assert.match(agent, new RegExp(`${personal.replace(/\\/g, '/').replace(/[.*+?^${}()|[\]]/g, '\\$&')}/roluri/personal-asistent/fisa\\.md`));
  assert.ok(!fs.existsSync(path.join(personal, '.claude', 'agents', 'personal-asistent.md')));
  assert.ok(fs.existsSync(path.join(acasa, 'agents', 'scris-de-mana.md')), 'un asistent al omului nu se atinge');

  fs.rmSync(path.join(personal, 'roluri', 'personal-asistent'), { recursive: true });
  genereaza(personal);
  assert.ok(!fs.existsSync(path.join(acasa, 'agents', 'personal-asistent.md')), 'rolul personal șters dispare');
  assert.ok(fs.existsSync(path.join(acasa, 'agents', 'scris-de-mana.md')));
});

test('drepturile omului devin reguli native în settings.local.json; fișa rolului nu scoate unelte', () => {
  const { radacina, acasa, personal } = asezare();
  // 22 nov. (64c, punctul 6): trimiterea pe email, ca pe WhatsApp, cere acordul; partajarea și ștergerea rămân refuzate
  assert.match(fs.readFileSync(path.join(personal, 'drepturi.yaml'), 'utf8'), /^intreaba: \[[^\]]*trimite-email[^\]]*\]\nrefuza: \[partajeaza/m, 'un om nou pornește cu modelul prudent');
  assert.match(fs.readFileSync(path.join(personal, 'destinatari.yaml'), 'utf8'), /^destinatari: \[\]$/m, 'și cu lista destinatarilor goală, cu antetul explicat');
  fs.writeFileSync(path.join(personal, 'drepturi.yaml'), 'permite: [organizeaza-email, trimite-email]\nintreaba: [trimite-email]\nrefuza: [sterge-definitiv, actiune-necunoscuta]\n');
  fs.writeFileSync(path.join(personal, 'roluri', 'personal-asistent', 'fisa.md'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\nnu_face: [sterge-definitiv]\n---\n');
  const org = path.join(radacina, 'organizatii', 'yobi');
  locNou(org, 'Yobi', 'organizatie');
  genereaza(personal);
  genereaza(org);
  const { permissions: p } = JSON.parse(fs.readFileSync(path.join(org, '.claude', 'settings.local.json'), 'utf8'));
  // Trec fără fereastră doar comenzile care citesc: cele întregi (căutarea, sertarele, limba, modelul) și, la comenzile
  // execuției, subcomenzile care doar arată. Ce scrie (un task creat, un caz deschis, o observație) nu are regulă.
  // (P5a) și sertarele cerute de agenții rolurilor, cu calea programului față de loc (`../../program/rol.js`)
  const citire = /^(Bash|PowerShell)\(node ".*\/((cauta|rol|limba|model)\.js"|consolidare\.js" (ce-e-nou|verifica|invatat|dimineata)|(task|caz|proiect|jurnal|contract)\.js" (lista|arata|ajutor)):\*\)$/;
  for (const s of ['Bash', 'PowerShell']) assert.ok(p.allow.includes(`${s}(node "../../program/rol.js":*)`), `sertarele asistenților, cu calea față de loc, în ${s}`);
  assert.ok(p.allow.every((u) => citire.test(u) || /^Read\(\/\/.*\/\*\*\)$/.test(u)), '„permite” nu devine regulă; trec fără fereastră doar citirile locului și ale programului');
  assert.ok(p.allow.some((u) => u.startsWith('PowerShell(node ') && u.includes('/limba.js"')), 'aceleași citiri și în PowerShell, cu verificarea limbii');
  for (const shell of ['Bash', 'PowerShell']) {
    for (const c of ['cauta.js"', 'rol.js"', 'limba.js"', 'model.js"', 'consolidare.js" ce-e-nou', 'consolidare.js" verifica', 'task.js" lista', 'task.js" arata', 'caz.js" lista', 'caz.js" arata', 'proiect.js" lista', 'jurnal.js" lista', 'contract.js" lista']) {
      assert.ok(p.allow.some((u) => u.startsWith(`${shell}(node "`) && u.endsWith(`/${c}:*)`)), `lipsește citirea ${c} în ${shell}`);
    }
  }
  assert.ok(!p.allow.some((u) => /\.js" (creeaza|modifica|incheie|deschide|inchide|adauga|instaleaza)/.test(u)), 'nicio comandă care scrie nu trece fără fereastră');
  assert.ok(!(p.ask || []).includes('mcp__*__send_message'), 'trimiterea pe email: regula omului o aplică paza pe destinatar, nu o regulă');
  assert.ok(!p.allow.some((u) => u.includes('/anunta.js"')), 'mesajul către om trece fără fereastră doar în locul personal');
  const pers = JSON.parse(fs.readFileSync(path.join(personal, '.claude', 'settings.local.json'), 'utf8')).permissions;
  assert.ok(['Bash', 'PowerShell'].every((s) => pers.allow.some((u) => u.startsWith(`${s}(node "`) && u.endsWith('/anunta.js":*)'))), 'în locul personal, anunta.js trece fără fereastră');
  assert.deepStrictEqual(p.deny, ['mcp__*__delete_draft', 'mcp__*__delete_label']);
  const comun = JSON.parse(fs.readFileSync(path.join(org, '.claude', 'settings.json'), 'utf8'));
  assert.ok(!JSON.stringify(comun.permissions).includes('mcp__'), 'regulile omului nu intră în setările comune ale organizației (acolo e doar potrivirea hook-ului de pază)');
  assert.doesNotMatch(fs.readFileSync(path.join(acasa, 'agents', 'personal-asistent.md'), 'utf8'), /disallowedTools/);
});

test('ce a aprobat omul din aplicație rămâne; ce am scris noi data trecută se înlocuiește', () => {
  const { personal } = asezare();
  fs.writeFileSync(path.join(personal, 'drepturi.yaml'), 'intreaba: [sterge-definitiv]\n');
  genereaza(personal);
  const p = path.join(personal, '.claude', 'settings.local.json');
  const s = JSON.parse(fs.readFileSync(p, 'utf8'));
  s.permissions.allow = ['mcp__6a1c__list_labels'];
  s.permissions.allow.push('mcp__6a1c__send_message', 'Bash(npm test:*)');
  s.altceva = true;
  fs.writeFileSync(p, JSON.stringify(s));
  fs.writeFileSync(path.join(personal, 'drepturi.yaml'), 'permite: [citeste-email]\nintreaba: [trimite-email]\nrefuza: []\n');
  genereaza(personal);
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  assert.ok(d.permissions.allow.includes('mcp__6a1c__send_message') && d.permissions.allow.includes('Bash(npm test:*)'), 'aprobările omului rămân');
  assert.strictEqual(d.altceva, true);
  assert.ok(!(d.permissions.ask || []).includes('mcp__*__delete_label'), 'regula noastră veche a plecat');
  // trimiterea pe email: „întreabă” o aplică paza pe destinatar (paza-email.js), nu o regulă care i-ar bate „allow”-ul
  assert.ok(!(d.permissions.ask || []).includes('mcp__*__send_message'), 'trimiterea pe email o păzește hook-ul');
  assert.strictEqual(d.permissions.deny, undefined);
});

test('fără drepturi.yaml (omul n-are loc personal), trimiterea și ștergerea întreabă: modelul prudent', () => {
  const radacina = temp('founderos-fara-personal-');
  process.env.FOUNDEROS_CLAUDE_HOME = path.join(radacina, 'profil-claude');
  const org = path.join(radacina, 'organizatii', 'yobi');
  locNou(org, 'Yobi', 'organizatie');
  genereaza(org);
  const { permissions: p } = JSON.parse(fs.readFileSync(path.join(org, '.claude', 'settings.local.json'), 'utf8'));
  for (const u of ['share_file', 'trash_file', 'delete_event', 'delete_draft']) {
    assert.ok(p.ask.includes(`mcp__*__${u}`), `${u} cere acordul`);
  }
  // trimiterea pe email cere acordul prin paza pe destinatar (modelul prudent are trimite-email la „întreabă”)
  const { decide } = require('../adaptoare/claude/paza-email');
  const { citesteDrepturi } = require('../adaptoare/claude/genereaza');
  assert.strictEqual(decide({ tool_name: 'mcp__x__send_message', tool_input: { to: ['a@b.ro'] } }, { drepturi: citesteDrepturi(path.join(radacina, 'personal')), pazite: ['send_message'] }).decizie, 'ask');
  assert.ok(!p.ask.some((u) => /list_events|search_threads|create_draft/.test(u)), 'citirea și ciornele nu întreabă');
  assert.strictEqual(p.deny, undefined, 'modelul prudent întreabă, nu refuză');
});

test('o organizație primește acces la locul personal și nu face asistenți de utilizator', () => {
  const { radacina, acasa, personal } = asezare();
  const org = path.join(radacina, 'organizatii', 'yobi');
  locNou(org, 'Yobi', 'organizatie');
  fs.mkdirSync(path.join(org, 'roluri', 'personal-ceva'), { recursive: true });
  fs.writeFileSync(path.join(org, 'roluri', 'personal-ceva', 'fisa.md'), '---\nid: personal-ceva\npersonaj: "X"\n---\n');
  genereaza(org);
  const local = JSON.parse(fs.readFileSync(path.join(org, '.claude', 'settings.local.json'), 'utf8'));
  assert.deepStrictEqual(local.permissions.additionalDirectories, [personal.replace(/\\/g, '/')], 'calea calculatorului stă în setările locale');
  const comun = JSON.parse(fs.readFileSync(path.join(org, '.claude', 'settings.json'), 'utf8'));
  assert.strictEqual(comun.permissions.additionalDirectories, undefined, 'nu în cele din Git');
  assert.ok(!fs.existsSync(path.join(acasa, 'agents', 'personal-ceva.md')));
  const pers = JSON.parse(fs.readFileSync(path.join(personal, '.claude', 'settings.local.json'), 'utf8'));
  assert.strictEqual(pers.permissions.additionalDirectories, undefined, 'locul personal nu se adaugă la el însuși');
});

test('setările comune și CLAUDE.md ale unui loc sunt la fel pe orice calculator', () => {
  const unu = asezare();
  const doi = asezare();
  const fisiere = (r) => {
    const org = path.join(r.radacina, 'organizatii', 'yobi');
    if (!fs.existsSync(org)) locNou(org, 'Yobi', 'organizatie');
    genereaza(org);
    genereaza(r.personal);
    return ['organizatii/yobi/.claude/settings.json', 'organizatii/yobi/CLAUDE.md', 'personal/.claude/settings.json', 'personal/CLAUDE.md',
      'organizatii/yobi/AGENTS.md', 'organizatii/yobi/roluri/harta.md', 'personal/roluri/harta.md']
      .map((f) => fs.readFileSync(path.join(r.radacina, f), 'utf8'));
  };
  const a = fisiere(unu);
  assert.deepStrictEqual(a, fisiere(doi), 'două rădăcini diferite dau aceleași fișiere');
  for (const t of a) assert.ok(!t.includes(unu.radacina.replace(/\\/g, '/')) && !t.includes(unu.radacina), 'nicio cale a calculatorului');
  // hook-urile trec prin lansatorul locului (ceasul în cloud, §8a punctul 6), același în organizație și în personal
  assert.match(a[0], /node \\"\$CLAUDE_PROJECT_DIR\/\.claude\/founderos\.js\\" hook start/);
  assert.match(a[2], /node \\"\$CLAUDE_PROJECT_DIR\/\.claude\/founderos\.js\\" hook start/);
  assert.strictEqual(fs.readFileSync(path.join(unu.radacina, 'personal', '.claude', 'founderos.js'), 'utf8'), fs.readFileSync(path.join(doi.radacina, 'organizatii', 'yobi', '.claude', 'founderos.js'), 'utf8'), 'lansatorul e același oriunde');
  assert.match(a[1], /stau în locul lui personal, în `\.\.\/\.\.\/personal\/roluri\/` \(lista în `harta\.md`\), cu profilul lui în `\.\.\/\.\.\/personal\/cunoastere\/profil\/`/);
  assert.match(a[6], /^# Rolurile lui Liviu\n[\s\S]*\n- \*\*Janice Rand\*\*, Asistent personal \(`roluri\/personal-asistent\/`\)\. Îi scrie omului pe canalele lui \(Slack, WhatsApp, email\) cu `anunta\.js`; când și cum: `roluri\/personal-asistent\/indrumari\/catre-om\.md`\. Ceasul în cloud, la cerere: `roluri\/personal-asistent\/indrumari\/ceasul-in-cloud\.md`\.\n$/, 'rolurile personale, în harta locului personal');
  // paza pe destinatar (22 nov.): un hook PreToolUse pe uneltele de trimitere, care blochează la eroare; din 64c
  // (destinatarii omului), și pe execuția unei operații WhatsApp pregătite
  const s = JSON.parse(a[0]);
  assert.deepStrictEqual(s.hooks.PreToolUse.map((h) => h.matcher), ['^mcp__.*__(forward|reply|send_message|execute_operation)$']);
  assert.strictEqual(s.hooks.PreToolUse[0].hooks[0].onFailure, 'block');
  assert.match(s.hooks.PreToolUse[0].hooks[0].command, /\/\.claude\/founderos\.js" hook paza-email$/);
  assert.match(a[0], /"PowerShell\(git reset --hard:\*\)"/);
});

test('o rulare autonomă primește comenzile execuției în Bash și PowerShell, plus uneltele activității; nimic altceva', () => {
  const { pentruRulare } = require('../adaptoare/claude/actiuni');
  // `consolidare.js invatat`: „Ce am învățat ieri” din pagina dimineții (P5a, raportul 76); `dimineata`: rândurile omului
  // din organizațiile lui (memoria organizației §6, P7)
  const comenzi = ['task.js"', 'caz.js"', 'jurnal.js"', 'cauta.js"', 'consolidare.js" ce-e-nou', 'consolidare.js" verifica', 'consolidare.js" invatat', 'consolidare.js" dimineata', 'rol.js"', 'limba.js"'].flatMap((c) => [`Bash(node "/p/${c}:*)`, `PowerShell(node "/p/${c}:*)`]);
  assert.ok(!pentruRulare([], '/p').some((u) => u.includes('consolidare.js":*')), 'consolidare.js instaleaza scrie în model: nu e al rulării');
  assert.deepStrictEqual(pentruRulare(['necunoscuta'], '/p'), ['Read', 'Glob', 'Grep', ...comenzi], 'citirea locului și comenzile programului, mereu; un nume necunoscut nu dă nimic');
  assert.ok(!pentruRulare([], '/p').some((u) => /(model|proiect|loc-nou|ceas)\.js/.test(u)), 'asistentul lucrează în execuție: modelul și proiectele nu sunt printre comenzile unei rulări');
  const cuUnelte = pentruRulare(['scriere-fisiere', 'scrie-ciorne', 'citeste-drive'], '/p');
  for (const u of ['Edit', 'Write', 'mcp__claude_ai_Gmail__create_draft', 'mcp__claude_ai_Google_Drive__search_files']) assert.ok(cuUnelte.includes(u), u);
  assert.ok(!cuUnelte.some((u) => /send_message|trash/.test(u)), 'doar ce numește activitatea');
  // notele zilei ale rolului și materialele cazului se scriu în orice rulare, doar pe căile lor (§11; proba S11); restul
  // caietului (pe de rost, temele, istoricul) îl ține somnul (D §3, P5a)
  const doarCitire = pentruRulare(['citire-fisiere'], '/p', { rol: 'vanzari', caz: 'ofertare-20261112-abcdefgh' });
  for (const u of ['Edit(roluri/vanzari/caiet.md)', 'Write(roluri/vanzari/caiet.md)', 'Edit(operational/cazuri/*/ofertare-20261112-abcdefgh/**)']) assert.ok(doarCitire.includes(u), u);
  assert.ok(!doarCitire.some((u) => u.includes('roluri/vanzari/caiet/')), 'nu pe de rost, temele sau istoricul');
  assert.ok(!doarCitire.includes('Edit') && !doarCitire.includes('Write'), 'scrierea liberă rămâne a activităților cu scriere-fisiere');
});

test('al doilea loc personal pe același calculator: asistenții lui nu înlocuiesc asistentul omului; mesajul spune de ce (13; probele 10 și 11)', () => {
  const { radacina, acasa, personal } = asezare();
  genereaza(personal);
  const agent = path.join(acasa, 'agents', 'personal-asistent.md');
  const inainte = fs.readFileSync(agent, 'utf8');
  // un loc personal de probă, în altă rădăcină, cu același FOUNDEROS_CLAUDE_HOME
  const doi = path.join(radacina, 'proba', 'personal');
  fs.mkdirSync(path.dirname(doi), { recursive: true });
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), doi, '--nume', 'Irina', '--fel', 'personal', '--om', 'irina', '--nume-om', 'Irina', '--asistent', 'Ada'], { stdio: 'pipe', env: process.env });
  assert.strictEqual(fs.readFileSync(agent, 'utf8'), inainte, 'Janice rămâne');
  const { refuzPersonal } = require('../adaptoare/claude/genereaza');
  const mesaj = refuzPersonal(doi);
  assert.match(mesaj, /nu se scriu în .*agents: acolo sunt deja asistenții locului personal .*personal \(personal-asistent\.md\)/);
  assert.strictEqual(refuzPersonal(personal), null, 'locul care are asistenții își scrie asistenții mai departe');
  assert.ok(fs.existsSync(path.join(doi, 'roluri', 'personal-asistent', 'fisa.md')), 'locul se face oricum');
  // locul vechi dispare de pe disc: agenții lui nu mai apără nimic, iar locul nou își scrie agenții
  fs.rmSync(personal, { recursive: true, force: true });
  assert.strictEqual(refuzPersonal(doi), null);
  genereaza(doi);
  assert.match(fs.readFileSync(agent, 'utf8'), /„Ada”/);
});
