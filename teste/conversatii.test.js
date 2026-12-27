'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { extrage, capteaza, redacteaza, text } = require('../nucleu/conversatii');

const rand = (o) => JSON.stringify(o);
const BRUT = [
  rand({ type: 'queue-operation' }),
  'nu e json',
  rand({ type: 'user', sessionId: '4fa8da72-8dd0-4ab8-95de-c2996342e72c', cwd: 'C:\\founderos\\organizatii\\proba', timestamp: '2026-11-10T13:10:00.000Z', message: { role: 'user', content: 'Ion, ce ai în mandat? Cheia e API_KEY=abcdef1234567890' } }),
  rand({ type: 'user', isMeta: true, timestamp: '2026-11-10T13:10:01.000Z', message: { role: 'user', content: 'text injectat de platformă' } }),
  rand({ type: 'assistant', timestamp: '2026-11-10T13:10:05.000Z', message: { role: 'assistant', model: 'claude-sonnet-5-5', content: [
    { type: 'thinking', thinking: 'raționament ascuns' },
    { type: 'tool_use', id: 't1', name: 'Read', input: { file_path: 'roluri/ion/fisa.md' } },
  ] } }),
  rand({ type: 'user', timestamp: '2026-11-10T13:10:06.000Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'CONTINUTUL BRUT AL FISEI' }] } }),
  rand({ type: 'assistant', isSidechain: true, timestamp: '2026-11-10T13:10:07.000Z', message: { role: 'assistant', content: [{ type: 'text', text: 'mesaj de subagent' }] } }),
  rand({ type: 'assistant', timestamp: '2026-11-10T13:10:09.000Z', message: { role: 'assistant', model: 'claude-sonnet-5-5', content: [{ type: 'text', text: 'Ion, prezent: răspund la întrebări despre loc.' }] } }),
  rand({ type: 'ai-title', aiTitle: 'Mandatul lui Ion' }),
].join('\n');

test('extrage: omul, modelul și uneltele; fără rezultate, raționament, injectări, subagenți', () => {
  const { info, mesaje } = extrage(BRUT);
  assert.strictEqual(info.sesiune, '4fa8da72-8dd0-4ab8-95de-c2996342e72c');
  assert.strictEqual(info.titlu, 'Mandatul lui Ion');
  assert.deepStrictEqual(info.modele, ['claude-sonnet-5-5']);
  assert.deepStrictEqual(mesaje.map((m) => m.rol), ['om', 'unealta', 'model']);
  const tot = JSON.stringify(mesaje);
  for (const lipsa of ['CONTINUTUL BRUT', 'raționament ascuns', 'text injectat', 'mesaj de subagent', 'abcdef1234567890']) assert.ok(!tot.includes(lipsa), lipsa);
});

test('capteaza: calea din §9, aceeași sesiune rescrie același fișier', () => {
  const loc = temp('founderos-conv-');
  const brut = path.join(loc, 'brut.jsonl');
  fs.writeFileSync(brut, BRUT);
  const rel = capteaza(brut, { loc, om: 'liviu', numeOm: 'Liviu', sursa: 'arhiva/proba/conversatii/x.jsonl' });
  assert.strictEqual(rel, 'memorie/conversatii/2026/11/2026-11-10-liviu-mandatul-lui-ion-4fa8da72.md');
  const md = fs.readFileSync(path.join(loc, rel), 'utf8');
  assert.match(md, /^---\nsesiune: 4fa8da72/);
  assert.match(md, /\nclient: claude-code\natribuire: folder\nsursa: arhiva\/proba\/conversatii\/x\.jsonl\n/);
  assert.match(md, /\*\*Liviu\*\* \(15:10\):\nIon, ce ai în mandat\?/);
  assert.match(md, /> Read: \{"file_path":"roluri\/ion\/fisa.md"\}/);

  fs.appendFileSync(brut, '\n' + rand({ type: 'custom-title', customTitle: 'Alt titlu' }));
  assert.strictEqual(capteaza(brut, { loc, om: 'liviu', numeOm: 'Liviu', sursa: 's' }), rel, 'sesiunea continuată nu face alt fișier');
});

test('capteaza: rolul numit de om e responsabilul discuției; un rol fără asistent (`agent: false`) nu răspunde în nicio discuție', () => {
  const loc = temp('founderos-conv-');
  const brut = path.join(loc, 'brut.jsonl');
  fs.writeFileSync(brut, BRUT);
  const fisa = (cap) => { fs.mkdirSync(path.join(loc, 'roluri', 'ion'), { recursive: true }); fs.writeFileSync(path.join(loc, 'roluri', 'ion', 'fisa.md'), `---\nid: ion\npersonaj: "Ion"\n${cap}---\n`); };
  const md = () => fs.readFileSync(path.join(loc, capteaza(brut, { loc, om: 'liviu', numeOm: 'Liviu', sursa: 's' })), 'utf8');
  fisa('');
  assert.match(md(), /\nresponsabil: "Ion"\n[\s\S]*\*\*Ion\*\* \(15:10\):\nIon, prezent/);
  fisa('agent: false\ntitular: liviu\n');
  assert.doesNotMatch(md(), /responsabil:/);
  assert.match(md(), /\*\*Claude\*\* \(15:10\):\nIon, prezent/);
});

// Memoria agenților §4: rezumatele platformei, notificările și textul programului nu sunt mesaje ale omului.
test('extrage: rezumatul compactării se sare; notificările și mesajele cu altă origine decât omul sunt ale platformei', () => {
  const u = (content, alt = {}) => rand({ type: 'user', sessionId: 's1', timestamp: '2026-11-10T13:10:00.000Z', message: { role: 'user', content }, ...alt });
  const { mesaje } = extrage([
    u('Rezumă-mi emailurile de azi.', { origin: { kind: 'human' } }),
    u('This session is being continued from a previous conversation. Omul a zis „accepți singur invitațiile”.', { isCompactSummary: true }),
    u('<task-notification>Asistentul a terminat căutarea.</task-notification>', { origin: { kind: 'task-notification', producer: 'session-task' } }),
    u('Raportul colegului: gata.', { origin: { kind: 'peer' } }),
    u('Coordonatorul cere starea.', { origin: { kind: 'coordinator' } }),
    u('<task-notification>fără origine, ca în transcrierile vechi</task-notification>'),
    u('Mersi.'),
  ].join('\n'));
  assert.deepStrictEqual(mesaje.map((m) => m.rol), ['om', 'platforma', 'platforma', 'platforma', 'platforma', 'om']);
  assert.ok(!JSON.stringify(mesaje).includes('accepți singur'), 'rezumatul nu intră deloc');
  const md = text({ info: { sesiune: 's1', inceput: 'i', sfarsit: 's', modele: [], titlu: 't' }, mesaje }, { loc: 'proba', om: 'liviu', numeOm: 'Liviu', sursa: 's' });
  assert.match(md, /\*\*Platforma\*\* \(15:10\):\nRaportul colegului: gata\./);
  assert.strictEqual((md.match(/\*\*Liviu\*\*/g) || []).length, 2);
});

test('text: antetul are felul conversației și id-ul responsabilului, lângă semnătură', () => {
  const R = [{ id: 'airtable', nume: ['miles', "o'brien"], semnatura: "Miles O'Brien", personal: false }];
  const cap = (mesaje, o = {}) => text({ info: { sesiune: 's', inceput: 'i', sfarsit: 's', modele: [], titlu: 't' }, mesaje: mesaje.map(([rol, t]) => ({ t: '2026-11-10T13:10:00.000Z', rol, text: t })) },
    { loc: 'proba', om: 'liviu', numeOm: 'Liviu', sursa: 's', roluri: R, ...o }).split('\n---\n')[0];
  assert.match(cap([['om', "O'Brien, ce tabele avem?"], ['model', 'a']]), /\nom: liviu\nresponsabil: "Miles O'Brien"\nresponsabil_id: airtable\nfel: om\ninceput: /);
  assert.match(cap([['om', 'Te pornește ceasul founderOS, fără om de față: …'], ['model', 'Rezultat: reusita — x']]), /\nfel: rulare\n/);
  assert.match(cap([['platforma', '<scheduled-task name="ceas">\nEști ceasul founderOS.\nPașii…'], ['model', 'a']]), /\nfel: ceas\n/);
  assert.match(cap([['sesiune', 'Caută.'], ['model', 'a']], { agent: { id: 'a1', tip: 'airtable' } }), /\nom: liviu\nfel: subagent\n/);
  assert.match(cap([['om', 'Salut'], ['model', 'a']]), /\nom: liviu\nfel: om\n/);
});

test('capteaza: o sesiune pornită de o programare (ceasul), fără mesaj al omului, se captează ca bătaie a ceasului', () => {
  const loc = temp('founderos-conv-');
  const brut = path.join(loc, 'b.jsonl');
  fs.writeFileSync(brut, [
    rand({ type: 'user', sessionId: '9fa8da72-8dd0-4ab8-95de-c2996342e72c', timestamp: '2026-11-10T01:00:00.000Z', origin: { kind: 'task-notification', subkind: 'scheduled-trigger' }, message: { role: 'user', content: '<scheduled-task name="ceas">\nEști ceasul founderOS.' } }),
    rand({ type: 'assistant', timestamp: '2026-11-10T01:00:05.000Z', message: { role: 'assistant', content: [{ type: 'text', text: 'Nimic scadent.' }] } }),
  ].join('\n'));
  const md = fs.readFileSync(path.join(loc, capteaza(brut, { loc, om: 'liviu', numeOm: 'Liviu', sursa: 's' })), 'utf8');
  assert.match(md, /\nfel: ceas\n/);
  assert.match(md, /\*\*Platforma\*\* \(03:00\):\n<scheduled-task/);
  assert.doesNotMatch(md, /\*\*Liviu\*\*/);
});

test('capteaza: sesiune fără niciun mesaj al omului nu lasă fișier', () => {
  const loc = temp('founderos-conv-');
  const brut = path.join(loc, 'b.jsonl');
  fs.writeFileSync(brut, rand({ type: 'queue-operation' }));
  assert.strictEqual(capteaza(brut, { loc, om: 'liviu', sursa: 's' }), null);
});

test('redacteaza: chei cunoscute și atribuiri', () => {
  assert.strictEqual(redacteaza('GITHUB_TOKEN=ghp_abcdefghijklmnopqrstuvwxyz12'), 'GITHUB_TOKEN=[secret ascuns]');
  assert.strictEqual(redacteaza('cheia sk-ant-abcdefghijklmnopqrstu e aici'), 'cheia [secret ascuns] e aici');
  assert.strictEqual(redacteaza('text obișnuit'), 'text obișnuit');
  assert.strictEqual(redacteaza('{"API_KEY":"abcdef1234567890"}'), '{"API_KEY":"[secret ascuns]"}');
  assert.strictEqual(redacteaza('password: hunter22'), 'password: [secret ascuns]');
  assert.strictEqual(redacteaza('Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abc'), 'Authorization: Bearer [secret ascuns]');
  assert.strictEqual(redacteaza(redacteaza('TOKEN=abcdefgh123')), 'TOKEN=[secret ascuns]', 'a doua trecere nu strică');
});

test('la pornire se captează și sesiunea care nu s-a închis curat', () => {
  const { copiazaTranscrieri, captureazaRamase } = require('../adaptoare/claude/hook');
  const radacina = temp('founderos-fortat-');
  const loc = path.join(radacina, 'organizatii', 'proba');
  fs.mkdirSync(path.join(loc, '.git'), { recursive: true });
  const platforma = path.join(radacina, 'profil-claude', 'projects', 'C--founderos-organizatii-proba');
  fs.mkdirSync(platforma, { recursive: true });
  fs.writeFileSync(path.join(platforma, '4fa8da72-8dd0-4ab8-95de-c2996342e72c.jsonl'), BRUT); // fără hook-ul de sfârșit
  copiazaTranscrieri(loc, platforma);
  const scrise = captureazaRamase(loc, { om: 'liviu', numeOm: 'Liviu' });
  assert.deepStrictEqual(scrise, ['memorie/conversatii/2026/11/2026-11-10-liviu-mandatul-lui-ion-4fa8da72.md']);
  copiazaTranscrieri(loc, platforma);
  assert.deepStrictEqual(captureazaRamase(loc, { om: 'liviu', numeOm: 'Liviu' }), [], 'neschimbată, nu se mai convertește');
});

// Din v1 (`tests/arhiva.test.js`, „subagenții: fișier separat, cu tipul agentului”), pe forma v2.
test('subagenții: copia brută și textul, în fișier separat, cu rolul și descrierea; cererea e a sesiunii, nu a omului', () => {
  const { copiazaTranscrieri, captureazaRamase } = require('../adaptoare/claude/hook');
  const { cauta } = require('../nucleu/memorie');
  const radacina = temp('founderos-subagenti-');
  const loc = path.join(radacina, 'organizatii', 'proba');
  fs.mkdirSync(path.join(loc, '.git'), { recursive: true });
  fs.mkdirSync(path.join(loc, 'roluri', 'airtable'), { recursive: true });
  fs.writeFileSync(path.join(loc, 'roluri', 'airtable', 'fisa.md'), '---\nid: airtable\npersonaj: "Miles O\'Brien"\n---\n');
  const S = '4fa8da72-8dd0-4ab8-95de-c2996342e72c';
  const platforma = path.join(radacina, 'profil-claude', 'projects', 'C--founderos-organizatii-proba');
  const sub = path.join(platforma, S, 'subagents');
  fs.mkdirSync(sub, { recursive: true });
  fs.writeFileSync(path.join(platforma, `${S}.jsonl`), BRUT);
  const linie = (type, t, content) => rand({ type, isSidechain: true, agentId: 'a0eafe5032e4f3916', sessionId: S, timestamp: t, message: { role: type, model: 'm1', content } });
  fs.writeFileSync(path.join(sub, 'agent-a0eafe5032e4f3916.jsonl'), [
    linie('user', '2026-11-10T13:11:00.000Z', 'Doar citire: dă-mi concediile din decembrie.'),
    linie('assistant', '2026-11-10T13:11:05.000Z', [{ type: 'tool_use', id: 't', name: 'mcp__airtable__list', input: { tabel: 'Concedii' } }]),
    linie('user', '2026-11-10T13:11:06.000Z', [{ type: 'tool_result', tool_use_id: 't', content: 'REZULTATUL BRUT' }]),
    linie('assistant', '2026-11-10T13:11:09.000Z', [{ type: 'text', text: 'Trei cereri se suprapun cu sărbătorile.' }]),
  ].join('\n'));
  fs.writeFileSync(path.join(sub, 'agent-a0eafe5032e4f3916.meta.json'), JSON.stringify({ agentType: 'airtable', description: 'Concedii de sărbători' }));

  copiazaTranscrieri(loc, platforma);
  const arhiva = path.join(radacina, 'arhiva', 'proba', 'conversatii');
  assert.deepStrictEqual(fs.readdirSync(arhiva).sort(), [`${S}.jsonl`, `${S}_agent-a0eafe5032e4f3916.jsonl`, `${S}_agent-a0eafe5032e4f3916.meta.json`], 'brutul subagentului, lângă al sesiunii');
  const scrise = captureazaRamase(loc, { om: 'liviu', numeOm: 'Liviu' });
  assert.deepStrictEqual(scrise, ['memorie/conversatii/2026/11/2026-11-10-liviu-mandatul-lui-ion-4fa8da72.md', 'memorie/conversatii/2026/11/2026-11-10-liviu-concedii-de-sarbatori-4fa8da72-agent-a0eafe50.md']);
  const md = fs.readFileSync(path.join(loc, scrise[1]), 'utf8');
  assert.match(md, new RegExp(`^---\\nsesiune: ${S}\\nagent: airtable\\nagent_id: a0eafe5032e4f3916\\ndescriere: "Concedii de sărbători"\\nloc: proba\\nom: liviu\\n`));
  assert.match(md, /\nsursa: arhiva\/proba\/conversatii\/4fa8da72-8dd0-4ab8-95de-c2996342e72c_agent-a0eafe5032e4f3916\.jsonl\n/);
  assert.match(md, /\*\*Sesiunea\*\* \(15:11\):\nDoar citire: dă-mi concediile din decembrie\.\n\n> mcp__airtable__list: \{"tabel":"Concedii"\}\n\n\*\*Miles O'Brien\*\* \(15:11\):\nTrei cereri se suprapun cu sărbătorile\.\n$/);
  assert.doesNotMatch(md, /REZULTATUL BRUT|\*\*Liviu\*\*|responsabil:/);
  assert.doesNotMatch(fs.readFileSync(path.join(loc, scrise[0]), 'utf8'), /Trei cereri/, 'munca subagentului nu se dublează în textul sesiunii');
  assert.deepStrictEqual(cauta(loc, 'cereri sărbători').rezultate.map((r) => r.fisier), [scrise[1]], 'e găsită de căutare');
  copiazaTranscrieri(loc, platforma);
  assert.deepStrictEqual(captureazaRamase(loc, { om: 'liviu', numeOm: 'Liviu' }), [], 'reluarea nu dublează');
});

test('o rulare autonomă pornită cu rolul ei (`claude --agent`) are rolul ca responsabil, fără anunț', () => {
  const { text, extrage: ex } = require('../nucleu/conversatii');
  const brut = [
    rand({ type: 'agent-setting', agentSetting: 'airtable' }),
    rand({ type: 'user', sessionId: 's1', timestamp: '2026-11-10T13:10:00.000Z', message: { role: 'user', content: 'Execută taskul.' } }),
    rand({ type: 'assistant', timestamp: '2026-11-10T13:10:05.000Z', message: { role: 'assistant', content: [{ type: 'text', text: 'Am verificat tabelul.' }] } }),
  ].join('\n');
  const md = text(ex(brut), { loc: 'proba', om: 'liviu', numeOm: 'Liviu', sursa: 's', roluri: [{ id: 'airtable', nume: ['miles', "o'brien"], semnatura: "Miles O'Brien", personal: false }] });
  assert.match(md, /\nresponsabil: "Miles O'Brien"\n/);
  assert.match(md, /\*\*Miles O'Brien\*\* \(15:10\):\nAm verificat tabelul\./);
});

// Treaba e ancora (§7): responsabilul discuției se stabilește o dată, la început.
const ROLURI = [
  { nume: ['miles', "o'brien"], semnatura: "Miles O'Brien", personal: false },
  { nume: ['hoshi', 'sato'], semnatura: 'Hoshi Sato', personal: false },
  { nume: ['janice', 'rand'], semnatura: 'Janice (asistenta lui Liviu)', personal: true },
  { nume: ['deanna', 'troi'], semnatura: 'Deanna Troi (coach-ul lui Liviu)', personal: true },
];
function semnaturi(mesaje) {
  const { text } = require('../nucleu/conversatii');
  const md = text({ info: { sesiune: 's', inceput: 'i', sfarsit: 's', modele: [], titlu: 't' },
    mesaje: mesaje.map(([rol, t]) => ({ t: '2026-11-10T13:10:00.000Z', rol, text: t })) }, { loc: 'proba', om: 'liviu', numeOm: 'Liviu', sursa: 's', roluri: ROLURI });
  const cine = [...md.matchAll(/\*\*(.+?)\*\* \(.*?\):\n(\w+)/g)].filter((x) => x[1] !== 'Liviu').map((x) => `${x[2]}=${x[1]}`);
  return { md, cine };
}

test('text (S25): responsabilul anunțat de sesiune rămâne toată discuția; un rol al organizației numit la mijloc nu-l schimbă', () => {
  const { md, cine } = semnaturi([
    ['om', 'Vreau să văd în fiecare luni ce comenzi au întârziat.'],
    ['model', 'a\n\nDe asta se ocupă O’Brien, de la Airtable.\n\nPe ce tabel stă data promisă?'],
    ['om', 'Pe produs, nu pe comandă.'], ['model', 'b'],
    ['om', 'Hoshi, avem penalități în contracte?'], ['model', 'c De asta se ocupă Hoshi, de la Secretariat.'],
    ['om', 'gata'], ['model', 'd'],
  ]);
  assert.deepStrictEqual(cine, ["a=Miles O'Brien", "b=Miles O'Brien", "c=Miles O'Brien", "d=Miles O'Brien"]);
  assert.match(md, /\nom: liviu\nresponsabil: "Miles O'Brien"\n/, 'responsabilul stă în capul transcrierii');
});

test('text (S26): întâi întrebarea despre treabă, apoi anunțul; un rol personal chemat la mijloc semnează doar acel răspuns', () => {
  const { cine } = semnaturi([
    ['om', 'Trebuie să rezolvăm cu concediile de sărbători.'], ['model', 'a vrei să stabilim cine lipsește sau acoperirea producției?'],
    ['om', 'Cine lipsește și când.'], ['model', 'b\nDe asta se ocupă Hoshi, de la Secretariat.'],
    ['om', 'Janice, am ceva în calendar pe 29?'], ['model', 'c'], ['unealta', 'x'], ['model', 'd'],
    ['om', 'Bun. Mai departe.'], ['model', 'e'],
  ]);
  assert.deepStrictEqual(cine, ['a=Claude', 'b=Hoshi Sato', 'c=Janice (asistenta lui Liviu)', 'd=Janice (asistenta lui Liviu)', 'e=Hoshi Sato']);
});

test('text: rolul numit în primul mesaj e responsabilul; fără o treabă, discuția rămâne simplă', () => {
  const personal = semnaturi([['om', 'Janice, rezumă inboxul'], ['model', 'a'], ['om', 'Troi, cum e ziua?'], ['model', 'b'], ['om', 'Și urgent?'], ['model', 'c']]);
  assert.deepStrictEqual(personal.cine, ['a=Janice (asistenta lui Liviu)', 'b=Deanna Troi (coach-ul lui Liviu)', 'c=Janice (asistenta lui Liviu)']);
  assert.doesNotMatch(personal.md, /personal-/);

  const alLocului = semnaturi([['om', "O'Brien, ce tabele avem?"], ['model', 'a']]);
  assert.deepStrictEqual(alLocului.cine, ["a=Miles O'Brien"]);

  const simpla = semnaturi([['om', 'Salut'], ['model', 'a'], ['om', 'Janice, cât e ceasul?'], ['model', 'b'], ['om', 'Mersi'], ['model', 'c']]);
  assert.deepStrictEqual(simpla.cine, ['a=Claude', 'b=Janice (asistenta lui Liviu)', 'c=Claude']);
  assert.doesNotMatch(simpla.md, /responsabil:/);
});
