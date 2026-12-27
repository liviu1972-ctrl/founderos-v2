'use strict';
// Pachetul 19: sesiunea rolului desparte ce așteaptă acordul omului (regulile „întreabă”) de ce e refuzat și nu mai
// oprește nota sesiunii; serverul aduce locul la zi la pornire; „Activitatea mea” peste toate locurile omului.
// (Formatarea răspunsului e în testele interfeței de bază, `interfete/baza/teste/logica.test.js`.) Claude e simulat.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'liviu' });
process.env.FOUNDEROS_STARE = temp('fos-stare-19-');
const SI = require('../nucleu/sesiune-interfata');
const S = require('../nucleu/server-interfata');
const C = require('../nucleu/contract');

const git = (loc, ...a) => execFileSync('git', ['-C', loc, ...a], { encoding: 'utf8' }).trim();
const locNou = (cale, nume, fel) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });
function organizatie() {
  const r = temp('fos-19-');
  const loc = path.join(r, 'organizatii', 'nord');
  locNou(path.join(r, 'personal'), 'Liviu', 'personal');
  locNou(loc, 'Nord', 'organizatie');
  if (!fs.existsSync(path.join(loc, '.git'))) git(loc, 'init', '-q', '-b', 'main');
  git(loc, 'add', '-A');
  try { git(loc, 'commit', '-q', '-m', 'început'); } catch { /* deja */ }
  return loc;
}
function simulat(raspuns) {
  const dir = temp('fos-claude-simulat-');
  const jurnal = path.join(dir, 'apel.json');
  const script = path.join(dir, 'claude-simulat.js');
  fs.writeFileSync(script, `let i='';process.stdin.on('data',d=>i+=d);process.stdin.on('end',()=>{require('fs').writeFileSync(${JSON.stringify(jurnal)},JSON.stringify({stdin:i}));process.stdout.write(${JSON.stringify(JSON.stringify(raspuns))});});`);
  return { exe: [process.execPath, script], apel: () => JSON.parse(fs.readFileSync(jurnal, 'utf8')) };
}
const asteapta = async (cond, ms = 15000) => { const t0 = Date.now(); while (!(await cond())) { if (Date.now() - t0 > ms) throw new Error('timp depășit'); await new Promise((r) => setTimeout(r, 50)); } };
function cuRol(loc) {
  fs.mkdirSync(path.join(loc, 'operational', 'procese', 'oferte', 'activitati'), { recursive: true });
  fs.writeFileSync(path.join(loc, 'operational', 'procese', 'oferte', 'proces.md'), '---\nid: oferte\ntitlu: "Ofertele"\nstare: activ\ndeclansator: { fel: om }\nactivitati: [redactare]\n---\n');
  fs.writeFileSync(path.join(loc, 'operational', 'procese', 'oferte', 'activitati', 'redactare.md'), '---\nid: redactare\ntitlu: "Redactarea"\nrol: vanzari\nfel_de_lucru: asistat\n---\n');
  fs.mkdirSync(path.join(loc, 'roluri', 'vanzari'), { recursive: true });
  fs.writeFileSync(path.join(loc, 'roluri', 'vanzari', 'fisa.md'), '---\nid: vanzari\npersonaj: "Vera"\nfunctie: "Vânzări"\ntitular: liviu\n---\n\n# Vânzări\n');
  fs.mkdirSync(path.join(loc, '.claude', 'agents'), { recursive: true });
  fs.writeFileSync(path.join(loc, '.claude', 'agents', 'vanzari.md'), '---\nname: vanzari\n---\nVera.\n');
  const caz = C.executa(loc, 'caz.deschide', { proces: 'oferte', titlu: 'Clientul X' }, { de: 'om:liviu' });
  assert.ok(!caz.eroare, JSON.stringify(caz.eroare));
  return caz.task;
}
async function client(url) {
  const cheie = /founderos-cheie" content="([a-f0-9]+)/.exec(await (await fetch(url)).text())[1];
  return async (p) => { const r = await fetch(url.replace(/\/$/, '') + p, { headers: { 'x-cheie': cheie } }); return { cod: r.status, json: await r.json() }; };
}

test('sesiunea rolului: ce e la „întreabă” în drepturile omului se desparte de ce e refuzat de tot; promptul nu mai oprește nota sesiunii', async (t) => {
  const loc = organizatie();
  const task = cuRol(loc);
  const acasa = temp('fos-acasa-');
  const vechi = process.env.FOUNDEROS_CLAUDE_HOME;
  process.env.FOUNDEROS_CLAUDE_HOME = acasa;
  t.after(() => { if (vechi === undefined) delete process.env.FOUNDEROS_CLAUDE_HOME; else process.env.FOUNDEROS_CLAUDE_HOME = vechi; });
  fs.writeFileSync(path.join(loc, '.claude', 'settings.local.json'), JSON.stringify({ permissions: { ask: ['mcp__*__send_message', 'Bash(git push:*)'], deny: ['mcp__*__share_file'] } }));
  fs.writeFileSync(path.join(acasa, 'settings.json'), JSON.stringify({ permissions: { ask: ['WebFetch'] } }));
  assert.deepStrictEqual(SI.reguliIntreaba(loc), ['mcp__*__send_message', 'Bash(git push:*)', 'WebFetch']);
  assert.ok(SI.potriveste('mcp__*__send_message', { tool_name: 'mcp__claude_ai_Gmail__send_message' }));
  assert.ok(!SI.potriveste('mcp__*__send_message', { tool_name: 'mcp__claude_ai_Gmail__send_message_draft' }));
  assert.ok(SI.potriveste('Bash(git push:*)', { tool_name: 'Bash', tool_input: { command: 'git push origin main' } }));
  assert.ok(!SI.potriveste('Bash(git push:*)', { tool_name: 'Bash', tool_input: { command: 'rm -rf x' } }));
  const refuzuri = [
    { tool_name: 'mcp__claude_ai_Gmail__send_message', tool_input: { to: 'client@exemplu.ro', subject: 'Oferta' } },
    { tool_name: 'WebFetch', tool_input: { url: 'https://example.com' } },
    { tool_name: 'Bash', tool_input: { command: 'rm -rf x' } },
    { tool_name: 'mcp__claude_ai_Drive__share_file', tool_input: {} },
  ];
  assert.deepStrictEqual(SI.desparteRefuzurile(loc, refuzuri), {
    asteapta: [{ unealta: 'mcp__claude_ai_Gmail__send_message', ce: 'to: client@exemplu.ro, subject: Oferta' }, { unealta: 'WebFetch', ce: 'url: https://example.com' }],
    refuzate: ['Bash', 'mcp__claude_ai_Drive__share_file'],
  });
  const s = simulat({ is_error: false, result: 'Am pregătit emailul; așteaptă acordul tău.', total_cost_usd: 0.2, session_id: 's-19', permission_denials: refuzuri });
  const ses = SI.creeazaSesiuni({ loc, om: { id: 'liviu', nume: 'Liviu' }, exe: s.exe });
  const l = ses.porneste({ element: task.cheie, text: 'Trimite oferta.', inst: C.instantaneu(loc, { tot: true, om: 'liviu' }) });
  await asteapta(() => ses.stare(l.id).stare !== 'lucreaza');
  assert.strictEqual(ses.stare(l.id).asteapta.length, 2);
  assert.deepStrictEqual(ses.stare(l.id).refuzate, ['Bash', 'mcp__claude_ai_Drive__share_file']);
  const p = s.apel().stdin;
  assert.ok(!/doar prin comenzile programului/.test(p));
  assert.match(p, /inclusiv nota sesiunii/);
  assert.match(p, /continuă sesiunea în chat, unde aplicația îi cere acordul/);
});

test('pornirea: serverul unui om oprit aduce locul la zi înainte să arate ceva, fără să salveze lucrul nesalvat', async (t) => {
  const r = temp('fos-19-pornire-');
  const gol = path.join(r, 'gh', 'nord.git');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', gol]);
  const a = organizatie();
  git(a, 'remote', 'add', 'origin', gol); git(a, 'push', '-q', '-u', 'origin', 'main');
  const b = path.join(r, 'b', 'organizatii', 'nord');
  execFileSync('git', ['clone', '-q', gol, b]);
  // cât serverul lui Liviu (a) e oprit, în clona colegei se pune un task pentru el și se trimite
  const pus = C.executa(b, 'task.creeaza', { titlu: 'Pus cât erai plecat', responsabil: 'om:liviu' }, { de: 'om:liviu' });
  assert.ok(!pus.eroare, JSON.stringify(pus.eroare));
  git(b, 'push', '-q');
  fs.writeFileSync(path.join(a, 'ciorna.md'), 'nesalvat');
  assert.ok(!C.instantaneu(a, { om: 'liviu' }).vederi.taskurileMele.includes(pus.element.cheie), 'înainte de pornire, clona e în urmă');
  const serv = S.creeazaServer({ loc: a, port: 0, om: 'liviu' });
  const url = await serv.porneste();
  t.after(() => serv.opreste());
  assert.strictEqual(serv.laPornire.rezultat, 'sincronizat');
  const cere = await client(url);
  assert.ok((await cere('/contract/instantaneu')).json.vederi.taskurileMele.includes(pus.element.cheie), 'prima pagină arată deja taskul');
  assert.match(git(a, 'status', '--porcelain'), /\?\? ciorna\.md/, 'ciorna rămâne nesalvată');
});

test('activitatea mea: peste locurile în care omul e membru, doar citire, fără căi; de făcut, te așteaptă, cerute de el', async (t) => {
  const r = temp('fos-19-activ-');
  const locuri = { nord: path.join(r, 'organizatii', 'nord'), sud: path.join(r, 'organizatii', 'sud'), strain: path.join(r, 'organizatii', 'strain') };
  locNou(path.join(r, 'personal'), 'Liviu', 'personal');
  locNou(locuri.nord, 'Nord', 'organizatie');
  locNou(locuri.sud, 'Sud', 'organizatie');
  locNou(locuri.strain, 'Străin', 'organizatie');
  for (const l of [locuri.nord, locuri.sud]) fs.appendFileSync(path.join(l, 'membri.yaml'), '  - id: ioana\n    nume: Ioana Vlad\n    nivel: standard\n');
  fs.writeFileSync(path.join(locuri.strain, 'membri.yaml'), 'membri:\n  - id: ioana\n    nume: Ioana Vlad\n    nivel: admin\n');
  const fa = (loc, i) => { const x = C.executa(loc, 'task.creeaza', i, { de: 'om:liviu' }); assert.ok(!x.eroare, JSON.stringify(x.eroare)); return x.element; };
  const mieNord = fa(locuri.nord, { titlu: 'Al meu în Nord', responsabil: 'om:liviu', termen: '2026-11-20' });
  const verificSud = fa(locuri.sud, { titlu: 'Îl verific în Sud', responsabil: 'om:ioana', verificator: 'om:liviu' });
  const cerutSud = fa(locuri.sud, { titlu: 'Cerut de mine în Sud', responsabil: 'om:ioana', solicitant: 'om:liviu' });
  fa(locuri.strain, { titlu: 'Nu-l vede Liviu', responsabil: 'om:ioana' });
  const serv = S.creeazaServer({ loc: locuri.nord, port: 0, om: 'liviu' });
  const url = await serv.porneste();
  t.after(() => serv.opreste());
  const cere = await client(url);
  const { cod, json: a } = await cere('/server/activitate');
  assert.strictEqual(cod, 200);
  assert.deepStrictEqual(a.locuri.map((l) => [l.id, l.curent]), [['nord', true], ['personal', false], ['sud', false]], 'întâi locul de aici; „strain” lipsește: Liviu nu e membru');
  const [nord, , sud] = a.locuri;
  assert.deepStrictEqual(nord.de_facut.map((x) => [x.cheie, x.termen]), [[mieNord.cheie, '2026-11-20']]);
  assert.deepStrictEqual(sud.te_asteapta.map((x) => [x.cheie, x.de, x.cine]), [[verificSud.cheie, 'tu verifici', 'Ioana Vlad']]);
  assert.deepStrictEqual(sud.delegate.map((x) => x.cheie), [cerutSud.cheie]);
  assert.strictEqual(nord.comanda, null);
  assert.match(sud.comanda, /interfata\.js" porneste --loc ".*sud" --port \d+ --deschide$/);
  const faraComenzi = JSON.stringify(a.locuri.map(({ comanda, ...rest }) => rest));
  assert.ok(!faraComenzi.includes(path.basename(r)), 'nicio cale în afară de comanda de deschidere');
  assert.strictEqual((await fetch(`${url}server/activitate`)).status, 403, 'fără cheia paginii nu se citește');
});

// Raportul 20: porturile propuse în comenzi nu se verificau; pe al doilea calculator, locul personal primea chiar
// portul paginii deschise. Acum: interfața care merge deja își păstrează portul, iar celelalte primesc un port liber.
test('activitatea mea: porturile din comenzi sunt libere, iar o interfață pornită își păstrează portul', async () => {
  const A = require('../nucleu/activitate');
  const r = temp('fos-20-porturi-');
  const loc = (id) => path.join(r, 'organizatii', id);
  locNou(path.join(r, 'personal'), 'Liviu', 'personal');
  for (const id of ['nord', 'sud', 'vest']) locNou(loc(id), id, 'organizatie');
  const port = (l, id) => Number(/--port (\d+)/.exec(l.locuri.find((x) => x.id === id).comanda)[1]);
  // pagina lui Nord merge pe 3231, Vest are deja interfața pe 3240, 3232 e ținut de alt program
  const a = await A.activitateaCuPorturi(loc('nord'), 'liviu', { portAici: 3231, pornite: [{ port: 3240, loc: loc('vest') }], liber: async (p) => p !== 3232 });
  assert.deepStrictEqual(a.locuri.map((l) => l.id), ['nord', 'personal', 'sud', 'vest']);
  assert.strictEqual(port(a, 'personal'), 3233, 'nici portul paginii (3231), nici unul ocupat (3232)');
  assert.strictEqual(port(a, 'sud'), 3234, 'fiecare loc are portul lui');
  assert.strictEqual(port(a, 'vest'), 3240, 'interfața care merge deja: pornirea doar o deschide');
  // pe server: portul paginii nu se propune altui loc, iar interfața pornită a lui Vest (cu fișierul ei de stare) e
  // recunoscută și își păstrează portul
  const serv = S.creeazaServer({ loc: loc('nord'), port: 0, om: 'liviu' });
  const vest = S.creeazaServer({ loc: loc('vest'), port: 0, om: 'liviu' });
  const url = await serv.porneste();
  const portVest = Number(new URL(await vest.porneste()).port);
  fs.mkdirSync(S.dirStare(), { recursive: true });
  const stareVest = path.join(S.dirStare(), `${portVest}.json`);
  fs.writeFileSync(stareVest, JSON.stringify({ pid: process.pid, port: portVest, loc: loc('vest') }));
  try {
    const cere = await client(url);
    const { json } = await cere('/server/activitate');
    const propuse = json.locuri.filter((l) => l.comanda).map((l) => Number(/--port (\d+)/.exec(l.comanda)[1]));
    assert.ok(!propuse.includes(Number(new URL(url).port)), 'portul paginii nu e propus');
    assert.strictEqual(new Set(propuse).size, propuse.length, 'porturi diferite');
    assert.strictEqual(port(json, 'vest'), portVest, 'interfața pornită a lui Vest își păstrează portul');
  } finally { await serv.opreste(); await vest.opreste(); fs.rmSync(stareVest, { force: true }); }
});

// Raportul 20: taskul unei activități manuale, al unui rol fără agent (`agent: false`): sesiunea din pagină pornește
// fără rol, ca în chat; serverul o refuza („nu are încă agent”). Un rol fără agent cerut anume rămâne refuzat.
test('sesiunea din pagină pe taskul unui rol fără asistent pornește fără rol', async () => {
  const loc = organizatie();
  const task = cuRol(loc);
  fs.writeFileSync(path.join(loc, 'roluri', 'vanzari', 'fisa.md'), '---\nid: vanzari\nfunctie: "Vânzări"\ntitular: liviu\nagent: false\n---\n\n# Vânzări\n');
  fs.rmSync(path.join(loc, '.claude', 'agents', 'vanzari.md'));
  const s = simulat({ is_error: false, result: 'Gata.', total_cost_usd: 0.1, session_id: 's-20' });
  const ses = SI.creeazaSesiuni({ loc, om: { id: 'liviu', nume: 'Liviu' }, exe: s.exe });
  const inst = C.instantaneu(loc, { tot: true, om: 'liviu' });
  const l = ses.porneste({ element: task.cheie, text: 'Scrie-mi ce lipsește.', inst });
  assert.strictEqual(l.rol, null);
  await asteapta(() => ses.stare(l.id).stare !== 'lucreaza');
  assert.strictEqual(ses.stare(l.id).stare, 'gata');
  assert.throws(() => ses.porneste({ element: task.cheie, rol: 'vanzari', text: 'x', inst }), /nu are încă asistent/);
});
