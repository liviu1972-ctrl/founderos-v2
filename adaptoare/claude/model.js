'use strict';
// Modelul ca funcție (docs/memoria-agentilor.md §6 „Noaptea”, §8): adaptorul Claude al somnului. Somnul (`nucleu/somn.js`)
// cheamă `cheama({ fel, clasa, instructiuni, text, schema })` și primește un obiect; aici, apelul e un `claude -p` fără
// unelte, cu ieșirea după schemă și textul pe stdin, pe abonamentul omului (niciodată `--bare`, care cere cheie de API).
//
// Opțiunile, probate pe viu pe 24 nov. (Claude Code 2.1.323, raportul 75):
//   --tools ""                    nicio unealtă (rămâne doar StructuredOutput, cu care modelul întoarce obiectul)
//   --json-schema <schema>        ieșirea în `structured_output`, validată de platformă
//   --safe-mode                   fără CLAUDE.md (și cel global al omului), skilluri, pluginuri instalate, hook-uri, MCP,
//                                 comenzi; autentificarea rămâne a abonamentului (`apiKeySource: none`)
//   --settings {disableAllHooks}  plasă pentru hook-uri, dacă `--safe-mode` s-ar schimba
//   --strict-mcp-config           niciun server MCP
//   --disable-slash-commands      nicio comandă sau skill
//   --no-session-persistence      nicio transcriere în ~/.claude/projects: somnul nu se citește pe el însuși și nu strică
//                                 liniștea ceasului
// Folderul de lucru e unul gol, făcut pentru fiecare apel și șters după: nu se încarcă nimic din loc. Mediul e cel curat
// al ceasului (fără variabilele CLAUDE* și ANTHROPIC*, deci fără o cheie rătăcită), plus `FOUNDEROS_SOMN=1`.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { dateLoc } = require('../../nucleu/structura');
const { LIMITA_ATINSA } = require('../../nucleu/ceas');

// „Cel ieftin” și „cel bun” (D §8), ca aliasuri ale platformei. Locul le schimbă în `loc.yaml`:
//   modele:
//     ieftin: sonnet
//     bun: opus
const CLASE = Object.freeze({ ieftin: 'sonnet', bun: 'opus' });
const ALIAS = /^[A-Za-z0-9][A-Za-z0-9._\[\]-]{0,63}$/;
const MINUT = 60 * 1000;
const TIMP_PE_APEL = 4 * MINUT;

const eroare = (mesaj, cod) => Object.assign(new Error(mesaj), { cod });

// Claude Code: FOUNDEROS_CLAUDE, apoi instalările cunoscute, apoi PATH (ca la ceas).
function gasesteClaude(env = process.env) {
  const c = [env.FOUNDEROS_CLAUDE, path.join(os.homedir(), '.local', 'bin', 'claude.exe'), path.join(os.homedir(), '.local', 'bin', 'claude'),
    path.join(env.APPDATA || '', 'npm', 'claude.cmd')].filter(Boolean);
  return c.find((x) => fs.existsSync(x)) || 'claude';
}

// Comanda de pornit: un fișier `.js` (o comandă falsă, în teste) se pornește cu Node-ul acesta.
const comanda = (c) => (/\.js$/i.test(c) ? [process.execPath, c] : [c]);

const mediuCurat = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([k]) => !/^(CLAUDE|ANTHROPIC)/.test(k)));

// Aliasul modelului pentru o clasă, în locul dat: `modele.<clasa>` din loc.yaml, altfel cel al programului.
function modelPentru(clasa, loc = null) {
  if (!Object.hasOwn(CLASE, clasa)) throw eroare(`clasa modelului e „ieftin” sau „bun”, nu „${clasa}”`, 'clasa');
  let ales = null;
  try { const m = loc ? dateLoc(loc).modele : null; ales = m && typeof m === 'object' ? m[clasa] : null; } catch { ales = null; }
  return typeof ales === 'string' && ALIAS.test(ales.trim()) ? ales.trim() : CLASE[clasa];
}

// Argumentele apelului, fără comandă. Textul nu e aici: merge pe stdin (pe Windows, linia de comandă are ~32.000 de
// caractere, iar un lot are mai mult).
function argumente({ model, instructiuni, schema }) {
  return ['-p', '--output-format', 'json', '--json-schema', JSON.stringify(schema), '--tools', '', '--safe-mode',
    '--settings', JSON.stringify({ disableAllHooks: true }), '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence',
    '--model', model, '--system-prompt', String(instructiuni || '')];
}

// Cheile cerute de schemă, la primul nivel, sunt în obiect.
function dupaSchema(o, schema) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
  return (schema && Array.isArray(schema.required) ? schema.required : []).every((k) => Object.hasOwn(o, k));
}

// Un apel. → { obiect, cost, ms, modele, model }. Erorile au `cod`: lipsa (comanda nu e), timp, limita (abonamentul),
// schema (ieșirea nu e după schemă), eroare (orice altă eroare a platformei).
function apel({ clasa = 'ieftin', model = null, instructiuni, text, schema, loc = null, timp = TIMP_PE_APEL, env = process.env, claude = null }) {
  const alias = model || modelPentru(clasa, loc);
  const [exe, ...inainte] = comanda(claude || gasesteClaude(env));
  const gol = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-somn-'));
  const t0 = Date.now();
  let p;
  try {
    p = spawnSync(exe, [...inainte, ...argumente({ model: alias, instructiuni, schema })], {
      cwd: gol, env: { ...mediuCurat(env), FOUNDEROS_SOMN: '1' }, input: String(text || ''), encoding: 'utf8',
      timeout: timp, killSignal: 'SIGKILL', windowsHide: true, maxBuffer: 32 * 1024 * 1024,
    });
  } finally {
    try { fs.rmSync(gol, { recursive: true, force: true }); } catch { /* un folder gol rămas în temp nu strică */ }
  }
  const ms = Date.now() - t0;
  if (p.error && p.error.code === 'ENOENT') throw eroare(`comanda Claude Code nu se găsește („${exe}”): somnul are nevoie de ea, ca ceasul`, 'lipsa');
  if (p.error && (p.error.code === 'ETIMEDOUT' || p.signal)) throw eroare(`apelul modelului a trecut de ${Math.round(timp / 1000)} s și a fost oprit`, 'timp');
  if (p.error) throw eroare(`Claude Code nu a pornit: ${p.error.message}`, 'eroare');
  let j;
  try { j = JSON.parse(p.stdout); } catch { throw eroare(`ieșire neașteptată de la Claude Code (cod ${p.status}): ${String(p.stderr || p.stdout).trim().slice(0, 300)}`, LIMITA_ATINSA.test(String(p.stderr || p.stdout)) ? 'limita' : 'eroare'); }
  const cost = Number.isFinite(Number(j.total_cost_usd)) ? Number(j.total_cost_usd) : null;
  const modele = Object.keys(j.modelUsage || {});
  if (j.is_error) {
    const r = String(j.result || j.subtype || 'eroare');
    if (LIMITA_ATINSA.test(r)) throw Object.assign(eroare(`abonamentul a ajuns la limită: ${r.slice(0, 200)}`, 'limita'), { cost });
    if (/structured|schema/i.test(String(j.subtype || ''))) throw Object.assign(eroare(`ieșirea modelului nu e după schemă (${j.subtype})`, 'schema'), { cost });
    throw Object.assign(eroare(`Claude Code a dat o eroare: ${r.slice(0, 300)}`, 'eroare'), { cost });
  }
  if (!dupaSchema(j.structured_output, schema)) throw Object.assign(eroare(`ieșirea modelului nu e după schemă: ${String(j.result || '').slice(0, 200) || 'fără obiect'}`, 'schema'), { cost });
  return { obiect: j.structured_output, cost, ms, modele, model: alias };
}

// Modelul somnului unui loc: funcția `cheama` pe care o primește `somn.ruleaza`. Ține minte fiecare apel (`apeluri`: fel,
// clasa, modelul, durata, costul) și de ce s-a oprit (`oprit`: limita, timp, lipsa, schema, eroare). `pana` (ms) e
// sfârșitul timpului rulării: un apel nu mai pornește după el, iar cel pornit are cel mult cât a rămas.
function pentruSomn(loc, { pana = null, timp = TIMP_PE_APEL, env = process.env, claude = null } = {}) {
  const apeluri = [];
  const cheama = async ({ fel, clasa, instructiuni, text, schema }) => {
    const ramas = pana ? pana - Date.now() : timp;
    if (ramas < 30000) { cheama.oprit = 'timp'; throw eroare('timpul rulării s-a terminat; ce a rămas trece la somnul următor', 'timp'); }
    try {
      const r = apel({ clasa, instructiuni, text, schema, loc, timp: Math.min(timp, ramas), env, claude });
      apeluri.push({ fel, clasa, model: r.model, modele: r.modele, ms: r.ms, cost: r.cost, caractere: String(text || '').length });
      return r.obiect;
    } catch (e) {
      apeluri.push({ fel, clasa, model: modelPentru(clasa, loc), ms: null, cost: e.cost == null ? null : e.cost, eroare: e.cod || 'eroare', caractere: String(text || '').length });
      cheama.oprit = e.cod || 'eroare';
      throw e;
    }
  };
  cheama.apeluri = apeluri;
  cheama.oprit = null;
  cheama.cost = () => apeluri.reduce((s, a) => s + (Number.isFinite(a.cost) ? a.cost : 0), 0);
  return cheama;
}

module.exports = { CLASE, TIMP_PE_APEL, gasesteClaude, comanda, mediuCurat, modelPentru, argumente, dupaSchema, apel, pentruSomn };
