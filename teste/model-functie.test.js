'use strict';
// Modelul ca funcție (adaptoare/claude/model.js; docs/memoria-agentilor.md §6, §8): argumentele apelului, textul pe stdin,
// folderul gol, mediul curat, traducerea clasei și erorile. În locul lui `claude` stă o comandă falsă (`claude-fals.js`).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../adaptoare/claude/model');

const FALS = path.join(__dirname, 'claude-fals.js');
const SCHEMA = { type: 'object', properties: { candidati: { type: 'array' } }, required: ['candidati'], additionalProperties: false };

function cuFals(mod = 'ok', extra = {}) {
  const jurnal = path.join(temp('fos-model-fals-'), 'apeluri.ndjson');
  const env = { ...process.env, FALS_JURNAL: jurnal, FALS_MOD: mod, ANTHROPIC_API_KEY: 'sk-ant-nu-trebuie-sa-ajunga', CLAUDECODE: '1', ...extra };
  return { env, apeluri: () => (fs.existsSync(jurnal) ? fs.readFileSync(jurnal, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []) };
}

const loc = (yaml = 'fel: personal\n') => { const d = temp('fos-model-loc-'); fs.writeFileSync(path.join(d, 'loc.yaml'), yaml); return d; };

test('argumentele: fără unelte, după schemă, în safe-mode, fără hook-uri, MCP, comenzi și transcriere; niciodată --bare', () => {
  const a = M.argumente({ model: 'sonnet', instructiuni: 'Scoți ce s-a aflat.', schema: SCHEMA });
  const dupa = (n) => a[a.indexOf(n) + 1];
  assert.strictEqual(a[0], '-p');
  assert.strictEqual(dupa('--output-format'), 'json');
  assert.deepStrictEqual(JSON.parse(dupa('--json-schema')), SCHEMA);
  assert.strictEqual(dupa('--tools'), '', 'nicio unealtă');
  assert.deepStrictEqual(JSON.parse(dupa('--settings')), { disableAllHooks: true });
  assert.strictEqual(dupa('--model'), 'sonnet');
  assert.strictEqual(dupa('--system-prompt'), 'Scoți ce s-a aflat.');
  for (const o of ['--safe-mode', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence']) assert.ok(a.includes(o), o);
  for (const o of ['--bare', '--agent', '--allowedTools', '--permission-mode', '--add-dir']) assert.ok(!a.includes(o), `nu: ${o}`);
});

test('clasa: „ieftin” e sonnet, „bun” e opus; locul le schimbă în loc.yaml; o clasă necunoscută e eroare', () => {
  assert.deepStrictEqual([M.modelPentru('ieftin'), M.modelPentru('bun')], ['sonnet', 'opus']);
  const d = loc('fel: personal\nmodele:\n  ieftin: haiku\n  bun: claude-opus-5-5\n');
  assert.deepStrictEqual([M.modelPentru('ieftin', d), M.modelPentru('bun', d)], ['haiku', 'claude-opus-5-5']);
  const rau = loc('fel: personal\nmodele:\n  ieftin: "sonnet; rm -rf"\n');
  assert.strictEqual(M.modelPentru('ieftin', rau), 'sonnet', 'un nume care nu arată a model se ignoră');
  assert.throws(() => M.modelPentru('mijlociu'), (e) => e.cod === 'clasa');
});

test('apelul: textul pe stdin, dintr-un folder gol, șters după; mediul fără chei și cu FOUNDEROS_SOMN=1; întoarce obiectul și costul', () => {
  const f = cuFals('ok', { FALS_OBIECT: JSON.stringify({ candidati: [{ text: 'x' }] }) });
  const text = 'mesajul omului '.repeat(4000); // ~60.000 de caractere: peste linia de comandă a Windows
  const r = M.apel({ clasa: 'bun', instructiuni: 'Instrucțiunile.', text, schema: SCHEMA, env: f.env, claude: FALS });
  assert.deepStrictEqual(r.obiect, { candidati: [{ text: 'x' }] });
  assert.deepStrictEqual([r.cost, r.model, r.modele], [0.0123, 'opus', ['claude-opus-fals']]);
  const [a] = f.apeluri();
  assert.strictEqual(a.stdin, text);
  assert.ok(!a.argv.includes(text.slice(0, 50)), 'textul nu e în argumente');
  assert.strictEqual(a.cwdGol, true);
  assert.match(path.basename(a.cwd), /^founderos-somn-/);
  assert.strictEqual(fs.existsSync(a.cwd), false, 'folderul gol se șterge după apel');
  assert.deepStrictEqual(a.env, { FOUNDEROS_SOMN: '1', ANTHROPIC_API_KEY: null, CLAUDECODE: null });
});

test('erorile au cod: limita abonamentului, eroarea platformei, ieșirea fără schemă, ieșirea care nu e JSON, comanda lipsă, timpul', () => {
  const cere = (mod, opt = {}, extra = {}) => { try { M.apel({ instructiuni: 'i', text: 't', schema: SCHEMA, env: cuFals(mod, extra).env, claude: FALS, ...opt }); return null; } catch (e) { return e; } };
  const limita = cere('limita');
  assert.deepStrictEqual([limita.cod, limita.cost], ['limita', 0.0123]);
  assert.match(limita.message, /abonamentul a ajuns la limită/);
  assert.strictEqual(cere('eroare').cod, 'eroare');
  assert.match(cere('eroare').message, /Invalid API key/);
  assert.strictEqual(cere('schema').cod, 'schema');
  assert.strictEqual(cere('ok', {}, { FALS_OBIECT: '{"altceva":[]}' }).cod, 'schema', 'o cheie cerută lipsă');
  assert.strictEqual(cere('gunoi').cod, 'eroare');
  const lipsa = cere('ok', { claude: path.join(temp('fos-fara-claude-'), 'claude.exe') });
  assert.strictEqual(lipsa.cod, 'lipsa');
  assert.match(lipsa.message, /nu se găsește/);
  const lent = cere('lent', { timp: 1500 });
  assert.strictEqual(lent.cod, 'timp');
});

test('pentruSomn: ține apelurile, costul și de ce s-a oprit; după timpul rulării nu mai pornește niciun apel', async () => {
  const f = cuFals('ok');
  const cheama = M.pentruSomn(loc(), { env: f.env, claude: FALS });
  const o = await cheama({ fel: 'extragere', clasa: 'ieftin', instructiuni: 'i', text: 'abc', schema: SCHEMA });
  assert.deepStrictEqual(o, { candidati: [] });
  assert.deepStrictEqual(cheama.apeluri.map((a) => [a.fel, a.clasa, a.model, a.cost, a.caractere]), [['extragere', 'ieftin', 'sonnet', 0.0123, 3]]);
  assert.strictEqual(cheama.cost(), 0.0123);
  assert.strictEqual(cheama.oprit, null);

  const lim = M.pentruSomn(loc(), { env: cuFals('limita').env, claude: FALS });
  await assert.rejects(lim({ fel: 'extragere', clasa: 'ieftin', instructiuni: 'i', text: 't', schema: SCHEMA }), (e) => e.cod === 'limita');
  assert.strictEqual(lim.oprit, 'limita');
  assert.strictEqual(lim.cost(), 0.0123, 'costul apelului căzut se numără');

  const g = cuFals('ok');
  const tarziu = M.pentruSomn(loc(), { env: g.env, claude: FALS, pana: Date.now() + 1000 });
  await assert.rejects(tarziu({ fel: 'extragere', clasa: 'ieftin', instructiuni: 'i', text: 't', schema: SCHEMA }), (e) => e.cod === 'timp');
  assert.deepStrictEqual([tarziu.oprit, g.apeluri().length], ['timp', 0], 'modelul nu e pornit');
});

test('comanda: un .js se pornește cu Node; FOUNDEROS_CLAUDE are întâietate', () => {
  assert.deepStrictEqual(M.comanda(FALS), [process.execPath, FALS]);
  assert.deepStrictEqual(M.comanda('C:/x/claude.exe'), ['C:/x/claude.exe']);
  assert.strictEqual(M.gasesteClaude({ FOUNDEROS_CLAUDE: FALS }), FALS);
});
