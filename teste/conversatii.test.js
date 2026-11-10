'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { extrage, capteaza, redacteaza } = require('../nucleu/conversatii');

const rand = (o) => JSON.stringify(o);
const BRUT = [
  rand({ type: 'queue-operation' }),
  'nu e json',
  rand({ type: 'user', sessionId: '4fa8da72-8dd0-4ab8-95de-c2996342e72c', cwd: 'C:\\founderos\\firme\\proba', timestamp: '2026-11-10T13:10:00.000Z', message: { role: 'user', content: 'Ion, ce ai în mandat? Cheia e API_KEY=abcdef1234567890' } }),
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
  const loc = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-conv-'));
  const brut = path.join(loc, 'brut.jsonl');
  fs.writeFileSync(brut, BRUT);
  const rel = capteaza(brut, { loc, om: 'liviu', numeOm: 'Liviu', sursa: 'arhiva/proba/conversatii/x.jsonl' });
  assert.strictEqual(rel, 'memorie/conversatii/2026/11/2026-11-10-liviu-mandatul-lui-ion-4fa8da72.md');
  const md = fs.readFileSync(path.join(loc, rel), 'utf8');
  assert.match(md, /^---\nsesiune: 4fa8da72/);
  assert.match(md, /\*\*Liviu\*\* \(15:10\):\nIon, ce ai în mandat\?/);
  assert.match(md, /> Read: \{"file_path":"roluri\/ion\/fisa.md"\}/);

  fs.appendFileSync(brut, '\n' + rand({ type: 'custom-title', customTitle: 'Alt titlu' }));
  assert.strictEqual(capteaza(brut, { loc, om: 'liviu', numeOm: 'Liviu', sursa: 's' }), rel, 'sesiunea continuată nu face alt fișier');
});

test('capteaza: sesiune fără niciun mesaj al omului nu lasă fișier', () => {
  const loc = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-conv-'));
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
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-fortat-'));
  const loc = path.join(radacina, 'firme', 'proba');
  fs.mkdirSync(path.join(loc, '.git'), { recursive: true });
  const platforma = path.join(radacina, 'profil-claude', 'projects', 'C--founderos-firme-proba');
  fs.mkdirSync(platforma, { recursive: true });
  fs.writeFileSync(path.join(platforma, '4fa8da72-8dd0-4ab8-95de-c2996342e72c.jsonl'), BRUT); // fără hook-ul de sfârșit
  copiazaTranscrieri(loc, platforma);
  const scrise = captureazaRamase(loc, { om: 'liviu', numeOm: 'Liviu' });
  assert.deepStrictEqual(scrise, ['memorie/conversatii/2026/11/2026-11-10-liviu-mandatul-lui-ion-4fa8da72.md']);
  copiazaTranscrieri(loc, platforma);
  assert.deepStrictEqual(captureazaRamase(loc, { om: 'liviu', numeOm: 'Liviu' }), [], 'neschimbată, nu se mai convertește');
});

test('text: răspunsurile poartă numele rolului chemat, până la alt rol sau „gata”', () => {
  const { text } = require('../nucleu/conversatii');
  const m = (rol, t) => ({ t: '2026-11-10T13:10:00.000Z', rol, text: t });
  const roluri = [{ nume: ['janice', 'rand'], semnatura: 'Janice (asistenta lui Liviu)' }, { nume: ['deanna', 'troi'], semnatura: 'Deanna Troi (coach-ul lui Liviu)' }];
  const md = text({ info: { sesiune: 's', inceput: 'i', sfarsit: 's', modele: [], titlu: 't' }, mesaje: [
    m('om', 'Salut'), m('model', 'a'), m('om', 'Janice, rezumă inboxul'), m('model', 'b'), m('om', 'Și urgent?'), m('model', 'c'),
    m('om', 'Troi, cum e ziua?'), m('model', 'd'), m('om', 'gata'), m('model', 'e'),
  ] }, { loc: 'proba', om: 'liviu', numeOm: 'Liviu', sursa: 's', roluri });
  const cine = [...md.matchAll(/\*\*(.+?)\*\* \(.*?\):\n(\w+)/g)].filter((x) => x[1] !== 'Liviu').map((x) => `${x[2]}=${x[1]}`);
  assert.deepStrictEqual(cine, ['a=Claude', 'b=Janice (asistenta lui Liviu)', 'c=Janice (asistenta lui Liviu)', 'd=Deanna Troi (coach-ul lui Liviu)', 'e=Claude']);
  assert.doesNotMatch(md, /personal-/);
});
