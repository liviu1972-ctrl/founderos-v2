'use strict';
// „Spune-mi pe Slack”: o activitate a rutinei pe care o face programul, fără model (`prin: scrie-omului`, `canal`;
// hotărârea lui Liviu, 10 dec., §19, 125). Îi scrie omului pe canal rezultatul activității de dinainte din același caz,
// o singură dată pe canal și pe caz. La împărțire e a calculatorului: din cloud, pagina se face acolo, iar mesajul
// pleacă de pe calculator, pe ștafetă. Pe calculator, rezultatul paginii nu mai pleacă pe același canal și din
// încheierea ei (fără dublare). Omul inventat: Ela Popa, cu asistenta Ada; canalele sunt conectori de probă.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const R = require('../nucleu/ceas');
const C = require('../nucleu/conectori');
const model = require('../nucleu/model');
const setari = require('../nucleu/setari');
const taskuri = require('../nucleu/taskuri');

function om() {
  const r = temp('fos-scrie-omului-');
  const personal = path.join(r, 'personal');
  const env = { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(r, 'claude-home'), FOUNDEROS_CATRE_OM_DIR: path.join(r, 'stare'), FOUNDEROS_CLAUDE_CONFIG: path.join(r, 'claude.json'), FOUNDEROS_CATRE_OM_SINCRON: '1' };
  delete env.FOUNDEROS_CALCULATOR;
  delete env.CLAUDE_CODE_REMOTE;
  env.FOUNDEROS_OM = 'ela';
  process.env.FOUNDEROS_OM = 'ela';
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), personal, '--nume', 'Ela', '--fel', 'personal', '--om', 'ela', '--nume-om', 'Ela Popa'], { stdio: 'pipe', env });
  fs.writeFileSync(env.FOUNDEROS_CLAUDE_CONFIG, '{}');
  const rol = path.join(personal, 'roluri', 'personal-asistent');
  fs.mkdirSync(rol, { recursive: true });
  fs.writeFileSync(path.join(rol, 'fisa.md'), '---\nid: personal-asistent\npersonaj: "Ada"\nfunctie: "Asistentă"\n---\n# Ada\n');
  for (const id of ['slack', 'whatsapp']) {
    const d = path.join(personal, 'conectori', id);
    fs.mkdirSync(path.join(d, 'server'), { recursive: true });
    fs.writeFileSync(path.join(d, 'pachet.yaml'), `id: ${id}\nfel: conector\nversiune: 1.0.0\nnume: "${id}"\nforma: propriu\nserver: ${id}\nchei: []\ncapacitati: [${id}]\nal: om\ncatre_om: server/catre-om.js\n`);
    fs.writeFileSync(path.join(d, 'actiuni.yaml'), `citeste-${id}: [get_status]\n`);
    const K = `FOUNDEROS_${id.toUpperCase()}_DIR`;
    fs.writeFileSync(path.join(d, 'server', 'catre-om.js'), `'use strict';\nconst fs = require('fs'); const path = require('path');\nasync function trimite({ text }, { env }) { fs.mkdirSync(env.${K}, { recursive: true }); fs.appendFileSync(path.join(env.${K}, 'primite.jsonl'), JSON.stringify({ text }) + '\\n'); return { unde: '${id}' }; }\nmodule.exports = { trimite };\n`);
    env[K] = path.join(r, `serviciu-${id}`);
  }
  setari.scrie(personal, { canal_catre_om: ['slack', 'whatsapp'] });
  // rutina: pagina (rolul ei, ca dimineața) și „Spune-mi pe Slack”, făcută de program
  const dir = path.join(personal, 'operational', 'procese', 'pagina');
  fs.mkdirSync(path.join(dir, 'activitati'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'proces.md'), '---\nid: pagina\ntitlu: "Pagina"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 7-9\ngazda: ela\nactivitati: [fa-pagina, spune-pe-slack]\n---\n');
  fs.writeFileSync(path.join(dir, 'activitati', 'fa-pagina.md'), '---\nid: fa-pagina\ntitlu: "Pagina"\nrol: personal-asistent\nfel_de_lucru: autonom\nunelte_permise: [citeste-calendar]\n---\n\n## Procedura\n\nCitește agenda.\n');
  fs.writeFileSync(path.join(dir, 'activitati', 'spune-pe-slack.md'), '---\nid: spune-pe-slack\ntitlu: "Spune-mi pe Slack"\nrol: personal-asistent\nfel_de_lucru: autonom\nprin: scrie-omului\ncanal: slack\n---\n\nRezultatul paginii, pe Slack, cât calculatorul e pornit.\n');
  const primite = (id) => { try { return fs.readFileSync(path.join(env[`FOUNDEROS_${id.toUpperCase()}_DIR`], 'primite.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse); } catch { return []; } };
  const ceas = (...a) => spawnSync(process.execPath, [path.join(PROGRAM, 'ceas.js'), ...a, '--loc', personal], { encoding: 'utf8', env, cwd: personal });
  return { r, personal, env, primite, ceas };
}

test('S173: forma activității și împărțirea: „scrie-omului” cere calculatorul, cu numele canalului', () => {
  const { personal } = om();
  assert.deepStrictEqual(model.verifica(personal).filter((x) => /spune-pe-slack|scrie-omului/.test(x)), []);
  const a = model.activitate(personal, 'pagina', 'spune-pe-slack');
  assert.deepStrictEqual([a.prin, a.canal], ['scrie-omului', 'slack']);
  assert.deepStrictEqual(C.undeRuleazaActivitatea(a), { cereCalculator: true, deCalculator: [{ actiune: 'scrie-omului', conector: 'Slack' }] });
  assert.strictEqual(C.cereCalculator(model.activitate(personal, 'pagina', 'fa-pagina')), false, 'pagina rămâne a cloudului');
  // în cloud: pagina rulează, mesajul așteaptă calculatorul
  assert.strictEqual(R.undeNuRuleaza(personal, a, { FOUNDEROS_CALCULATOR: 'cloud' }), 'așteaptă calculatorul: cere Slack');
  assert.strictEqual(R.undeNuRuleaza(personal, model.activitate(personal, 'pagina', 'fa-pagina'), { FOUNDEROS_CALCULATOR: 'cloud' }), null);
  // un canal necunoscut și unelte la o activitate făcută de program se spun
  const f = path.join(personal, 'operational', 'procese', 'pagina', 'activitati', 'spune-pe-slack.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('canal: slack', 'canal: fax\nunelte_permise: [citeste-calendar]'));
  const p = model.verifica(personal).join('\n');
  assert.match(p, /prin scrie-omului: canal „fax”: slack, whatsapp/);
  assert.match(p, /prin scrie-omului: programul nu folosește unelte_permise/);
});

test('S174: rutina întreagă pe calculator: pagina pleacă pe WhatsApp din încheiere, pe Slack doar din activitatea a doua, o singură dată', () => {
  const { personal, primite, ceas } = om();
  const acum = new Date();
  R.incepe(personal, 'pagina', { acum, program: PROGRAM, oricum: true });
  const inch = ceas('incheie', `${R.idLoc(personal)}/pagina`, '--rezultat', 'reusita', '--rezumat', '12 emailuri, 3 așteaptă răspuns');
  assert.strictEqual(inch.status, 0, inch.stderr);
  assert.match(inch.stdout, /urmează taskul/);
  assert.strictEqual(primite('slack').length, 0, 'Slack îl duce activitatea a doua');
  assert.strictEqual(primite('whatsapp').length, 1);
  // ștafeta: taskul activității a doua, făcut de program, fără model
  const T = taskuri.toate(personal).find((x) => x.activitate === 'spune-pe-slack');
  assert.strictEqual(T.responsabil, 'rol:personal-asistent');
  const ref = `${R.idLoc(personal)}/pagina#${T.id}`;
  assert.strictEqual(ceas('incepe', ref).status, 0);
  const ag = ceas('agent', ref);
  assert.strictEqual(ag.status, 0, ag.stderr);
  assert.match(ag.stdout, /Programul \([^)]+, fără model\) i-a scris omului:[\s\S]*Rezultat: reusita — scris omului pe slack/);
  assert.deepStrictEqual(primite('slack').map((x) => x.text), ['**Pagina** a mers azi, la ' + /la (\d+:\d\d)/.exec(primite('slack')[0].text)[1] + '.\n12 emailuri, 3 așteaptă răspuns\nPagina întreagă e pe placa asistentului personal, în aplicația founderOS.']);
  const fin = ceas('incheie', ref, '--rezultat', 'reusita', '--rezumat', 'scris omului pe slack');
  assert.strictEqual(fin.status, 0, fin.stderr);
  assert.match(fin.stdout, /cazul .* s-a închis/);
  assert.strictEqual(primite('slack').length, 1, 'încheierea activității a doua nu mai trimite');
  assert.strictEqual(primite('whatsapp').length, 1, 'nici pe celelalte canale');
});

test('S175: pagina făcută în cloud: din cloud nu pleacă nimic pe Slack; activitatea a doua îl trimite de pe calculator, iar a doua oară nu', () => {
  const { personal, env, primite, ceas } = om();
  const acum = new Date();
  // pagina, încheiată ca în cloud: acolo programul nu trimite pe canale (`catre-om.inFundal`, încercat în
  // ceas-in-cloud-hookuri), deci aici doar încheierea, fără trimitere
  R.incepe(personal, 'pagina', { acum, program: PROGRAM, oricum: true });
  R.incheie(personal, 'pagina', { rezultat: 'reusita', rezumat: '5 emailuri', acum });
  assert.strictEqual(primite('slack').length + primite('whatsapp').length, 0);
  const T = taskuri.toate(personal).find((x) => x.activitate === 'spune-pe-slack');
  const ref = `${R.idLoc(personal)}/pagina#${T.id}`;
  assert.strictEqual(ceas('incepe', ref).status, 0);
  assert.strictEqual(ceas('agent', ref).status, 0);
  assert.match(primite('slack')[0].text, /^\*\*Pagina\*\* a mers azi, la \d+:\d\d\.\n5 emailuri\n/);
  // aceeași cheie (cazul): reluată, rularea nu scrie a doua oară
  const ag = ceas('agent', ref);
  assert.match(ag.stdout, /plecase deja/);
  assert.strictEqual(primite('slack').length, 1);
  assert.strictEqual(primite('whatsapp').length, 0, 'WhatsApp n-are activitatea lui: rezultatul din cloud nu pleacă acolo');
});

// Raportul 146b: pagina are rezultatul și propunerile; „Spune-mi pe Slack” doar le duce. Câte o pagină făcută „în
// cloud” (doar încheierea, ca în S175), cu `acum` dat; `ref` e referința taskului de ștafetă al cazului.
function paginaFacuta(personal, acum, rezumat, pagina = null) {
  const l = R.incepe(personal, 'pagina', { acum, program: PROGRAM, oricum: true });
  if (pagina) {
    const C = require('../nucleu/cazuri').gaseste(personal, l.caz);
    const dir = path.join(personal, String(C.cale).replace(/\.md$/, ''));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'pagina.md'), pagina);
  }
  R.incheie(personal, 'pagina', { rezultat: 'reusita', rezumat, acum: new Date(acum.getTime() + 5 * 60000) });
  const T = taskuri.toate(personal).find((x) => x.activitate === 'spune-pe-slack' && x.caz === l.caz);
  return { l, T, ref: `${R.idLoc(personal)}/pagina#${T.id}` };
}

test('146b, 1: placa și cazul iau rezultatul și propunerile de la taskul paginii, nu de la „Spune-mi pe Slack”', () => {
  const { personal, ceas } = om();
  const { l, ref } = paginaFacuta(personal, new Date(), '5 emailuri', '## Taskuri propuse\n\n- Sună-l pe Dan · email de la Dan · cere azi\n');
  for (const c of ['incepe', 'agent']) assert.strictEqual(ceas(c, ref).status, 0);
  assert.strictEqual(ceas('incheie', ref, '--rezultat', 'reusita', '--rezumat', 'scris omului pe slack').status, 0);
  const caz = require('../nucleu/cazuri').gaseste(personal, l.caz);
  assert.deepStrictEqual([caz.stare, caz.rezultat], ['inchis', '5 emailuri'], 'rezultatul cazului e al paginii');
  const u = require('../nucleu/contract').instantaneu(personal, { om: 'ela' }).elemente.find((e) => e.cheie === 'proces:pagina').campuri.ultimulRezultat;
  assert.strictEqual(u.task, `task:${l.task}`);
  assert.strictEqual(u.rezumat, '5 emailuri');
  assert.deepStrictEqual(u.propuse.map((p) => [p.titlu, p.creare]), [['Sună-l pe Dan', `propus:${l.task}/1`]]);
});

test('146b, 2: calculatorul oprit două zile: pleacă doar pagina cea mai nouă, cu ziua și ora ei; cea veche se încheie „sarita”', () => {
  const { personal, primite, ceas } = om();
  const zi = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(8, 10, 0, 0); return d; };
  const vechi = paginaFacuta(personal, zi(2), 'alaltăieri');
  const nou = paginaFacuta(personal, zi(1), 'ieri');
  // bătaia de pe calculator le ia în ordinea lor: întâi cea veche
  for (const x of [vechi, nou]) {
    assert.strictEqual(ceas('incepe', x.ref).status, 0);
    const ag = ceas('agent', x.ref);
    const rez = /Rezultat: (\w+) — (.*)/.exec(ag.stdout);
    assert.strictEqual(ceas('incheie', x.ref, '--rezultat', rez[1], '--rezumat', rez[2]).status, 0);
    if (x === vechi) assert.deepStrictEqual([rez[1], rez[2]], ['sarita', 'a venit o pagină mai nouă: pleacă doar ea']);
  }
  assert.deepStrictEqual(primite('slack').map((x) => x.text.split('\n').slice(0, 2).join('\n')), ['**Pagina** a mers ieri, la 8:10.\nieri']);
  // amândouă cazurile s-au închis, fiecare cu rezultatul paginii lui
  const cz = require('../nucleu/cazuri');
  assert.deepStrictEqual([vechi, nou].map((x) => [cz.gaseste(personal, x.l.caz).stare, cz.gaseste(personal, x.l.caz).rezultat]), [['inchis', 'alaltăieri'], ['inchis', 'ieri']]);
  // ziua spusă: azi, ieri, altfel data
  const C = require('../nucleu/catre-om');
  const t = (d) => C.textRezultat({ titlu: 'P', rezultat: 'reusita', la: d, rezumat: '', cuZiua: true, acum: new Date(2026, 11, 10, 9) });
  assert.deepStrictEqual([new Date(2026, 11, 10, 8, 5), new Date(2026, 11, 9, 8, 5), new Date(2026, 11, 7, 8, 5)].map(t), ['**P** a mers azi, la 8:05.', '**P** a mers ieri, la 8:05.', '**P** a mers pe 7 dec., la 8:05.']);
});

test('146b, 6: pagina eșuată pe calculator: anunțul pleacă și pe Slack (ștafeta nu mai merge)', () => {
  const { personal, primite, ceas } = om();
  R.incepe(personal, 'pagina', { acum: new Date(), program: PROGRAM, oricum: true });
  const inch = ceas('incheie', `${R.idLoc(personal)}/pagina`, '--rezultat', 'esuata', '--rezumat', 'Gmail nu răspunde');
  assert.strictEqual(inch.status, 0, inch.stderr);
  assert.strictEqual(primite('slack').length, 1, 'pe Slack, ca pe celelalte canale');
  assert.strictEqual(primite('whatsapp').length, 1);
  assert.match(primite('slack')[0].text, /n-a mers/);
});

test('146b, 8: „scrie-omului” într-o organizație e greșeală la verifica, cu ce e de făcut', () => {
  const { personal } = om();
  const f = path.join(personal, 'loc.yaml');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^fel: .*$/m, 'fel: organizatie'));
  assert.match(model.verifica(personal).join('\n'), /spune-pe-slack\.md: prin scrie-omului: merge doar în locul personal, .*rezultatul unei rulări rămâne în caz și în task/);
});

test('bătaia de pe calculator lângă cloud: `ceas.js ceas` propune minutul 25 doar când un loc are ceasul și în cloud', () => {
  const { personal, ceas } = om();
  assert.doesNotMatch(ceas('ceas').stdout, /minutul 25/);
  R.puneCeasInCloud(personal, true);
  const t = ceas('ceas').stdout;
  assert.match(t, /programarea de pe acest calculator se pune să bată pe la minutul 25/);
  assert.match(t, /întârziere fixă, de până la 15 minute, deci minutul din cron îl alegi după ora la care bate de fapt, pe care o vezi în lista programărilor/);
});
