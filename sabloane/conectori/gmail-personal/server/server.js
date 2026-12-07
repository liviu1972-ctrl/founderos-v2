#!/usr/bin/env node
// Serverul MCP al conectorului „gmail-personal” (Gmail personal): MCP pe stdio, câte un mesaj JSON pe rând, doar cu Node.
// Nu are unelte ale lui: trece chemările la serverul MCP Gmail al Google (Streamable HTTP, cu `fetch`), pentru al doilea
// cont Gmail al omului, cu tokenul ținut de autorizare (`server/autorizare.js`). Drepturile le aplică aplicația, după
// drepturi.yaml al omului, cu aceleași acțiuni ca la Gmail-ul de firmă (actiuni.yaml), iar paza pe destinatar păzește
// trimiterile lui ca pe ale aceluia (§11).
//
// Calea la Google (docs/gmail-personal.md §3, „Acordurile, în două straturi”):
//  - `/mcp/v1`, când clientul (Claude Code) știe formularele MCP („elicitation”) și nu e o rulare a ceasului: Google cere
//    acordul la acțiunile sensibile cu un formular, pe care serverul îl trece clientului, iar răspunsul omului îl duce
//    înapoi; un refuz oprește acțiunea;
//  - `/mcp/v1self`, într-o rulare fără om (FOUNDEROS_CEAS=1) sau la un client fără formulare: acolo lipsesc uneltele
//    care cer mereu acord, iar căutarea dă doar ce nu cere acord.
// Lista uneltelor e fixă (actiuni.yaml, numele Google): `tools/list` o dă și fără token (verificarea pachetului); cu
// tokenul, ia schemele de la Google și lasă doar uneltele din listă pe care Google le are pe acea cale.
// Niciun token și niciun secret în răspunsuri, în erori sau în jurnal (testul cheii-capcană).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const G = require('./google.js');

const VERSIUNE = (() => { try { return /^versiune:\s*(\S+)/m.exec(fs.readFileSync(path.join(__dirname, '..', 'pachet.yaml'), 'utf8'))[1]; } catch { return '0'; } })();

// Uneltele, în ordinea din actiuni.yaml (numele Google, aceleași ca la Gmail-ul de firmă).
function uneltePachet() {
  const t = fs.readFileSync(path.join(__dirname, '..', 'actiuni.yaml'), 'utf8');
  const r = [];
  for (const m of t.matchAll(/^[a-z][a-z0-9-]*:\s*\[([^\]]*)\]/gm)) r.push(...m[1].split(',').map((x) => x.trim()).filter(Boolean));
  return r;
}
const UNELTE = uneltePachet();
const UNELTE_SET = new Set(UNELTE);

const DESPRE = 'În Gmail-ul PERSONAL al omului (al doilea cont, nu cel de firmă).';
const descriere = (u, d, cont) => `${DESPRE}${cont ? ` Contul: ${cont}.` : ''} ${d || u.replace(/_/g, ' ')}`.trim();
// Fără token: numele, cu o schemă deschisă; schemele adevărate vin de la Google după legare.
const fixe = (cont) => UNELTE.map((u) => ({ name: u, description: descriere(u, null, cont), inputSchema: { type: 'object', additionalProperties: true } }));

// Calea la Google, după client și după rulare.
function calea({ env = process.env, elicitare = null } = {}) {
  return env.FOUNDEROS_CEAS === '1' || !elicitare ? G.CAI.fara_om : G.CAI.sesiune;
}

function porneste({ env = process.env, intrare = process.stdin, iesire = process.stdout, fetchFn = globalThis.fetch } = {}) {
  const ctx = G.context(env, { fetchFn });
  const scrie = (o) => iesire.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
  const curat = (t) => G.ascunde(t, ctx.secrete());
  let elicitare = null;
  let client = null;
  let n = 0;
  const asteapta = new Map();

  const contul = () => { const t = G.citesteJson(G.caiDate(env).token); return t && t.cont ? String(t.cont) : null; };

  // Formularul de acord al Google, trecut clientului; răspunsul omului se duce înapoi. Fără client care știe
  // formularele (sau într-o rulare fără om), răspunsul e „cancel”: nu se face nimic.
  async function laCerere(m) {
    if (m.method === 'ping') return { result: {} };
    if (m.method !== 'elicitation/create') return { error: { code: -32601, message: `metodă nesuportată: ${m.method}` } };
    if (!elicitare || env.FOUNDEROS_CEAS === '1') return { result: { action: 'cancel' } };
    const id = `gp-${++n}`;
    const r = await new Promise((ok) => {
      const ceas = setTimeout(() => { asteapta.delete(id); ok({ result: { action: 'cancel' } }); }, 15 * 60 * 1000);
      asteapta.set(id, (x) => { clearTimeout(ceas); ok(x); });
      scrie({ id, method: 'elicitation/create', params: m.params || {} });
    });
    return r.error ? { error: r.error } : { result: r.result || { action: 'cancel' } };
  }

  const google = () => {
    if (!client) client = G.clientMcp(ctx, { cale: calea({ env, elicitare }), elicitare, laCerere, versiune: VERSIUNE });
    return client;
  };

  async function listeaza() {
    const t = G.citesteJson(G.caiDate(env).token);
    const cont = t && t.cont ? String(t.cont) : null;
    // fără token sau fără cheile clientului (verificarea pachetului, instalarea), lista fixă, fără rețea
    if (!t || !t.refresh_token) return fixe(null);
    const k = G.chei(env);
    if (!k.id || !k.secret) return fixe(cont);
    try {
      const m = await google().cere('tools/list', {}, { timeout: 15000 });
      const ale = (m.result && Array.isArray(m.result.tools) ? m.result.tools : []).filter((t) => t && UNELTE_SET.has(t.name));
      if (!ale.length) return fixe(cont);
      G.noteazaReusita(env);
      return ale.map((t) => ({ ...t, description: descriere(t.name, t.description, cont) }));
    } catch (e) {
      // fără Google, lista rămâne cea fixă: o unealtă chemată spune atunci ce nu merge
      try { G.noteazaEroarea(env, e, ctx.secrete()); } catch { /* starea nu se scrie: lista merge oricum */ }
      return fixe(cont);
    }
  }

  async function cheama(nume, args) {
    if (!UNELTE_SET.has(nume)) return { content: [{ type: 'text', text: `Unealta „${nume}” nu e a conectorului Gmail personal.` }], isError: true };
    try {
      const m = await google().cere('tools/call', { name: nume, arguments: args || {} });
      if (m.error) return { content: [{ type: 'text', text: curat(`Gmail personal: ${m.error.message || 'eroare'}`) }], isError: true };
      G.noteazaReusita(env);
      const r = m.result || {};
      const cont = contul();
      const continut = (Array.isArray(r.content) ? r.content : []).map((c) => (c && c.type === 'text' ? { ...c, text: curat(c.text) } : c));
      return { ...r, content: [{ type: 'text', text: `[Gmail personal${cont ? `: ${cont}` : ''}]` }, ...continut] };
    } catch (e) {
      try { G.noteazaEroarea(env, e, ctx.secrete()); } catch { /* starea nu se scrie: eroarea se spune oricum */ }
      return { content: [{ type: 'text', text: curat(`Gmail personal: ${e.message}`) }], isError: true };
    }
  }

  readline.createInterface({ input: intrare }).on('line', async (linie) => {
    let m;
    try { m = JSON.parse(linie); } catch { return; }
    if (!m || typeof m !== 'object') return;
    // răspunsul clientului la un formular trecut de noi
    if (m.method === undefined && m.id !== undefined && asteapta.has(m.id)) { const f = asteapta.get(m.id); asteapta.delete(m.id); f(m); return; }
    if (m.id === undefined) return;
    try {
      switch (m.method) {
        case 'initialize': {
          const cap = (m.params && m.params.capabilities) || {};
          elicitare = cap.elicitation && typeof cap.elicitation === 'object' ? cap.elicitation : null;
          client = null;
          const v = (m.params && m.params.protocolVersion) || G.VERSIUNE_MCP;
          return scrie({ id: m.id, result: { protocolVersion: v, capabilities: { tools: {} }, serverInfo: { name: 'gmail-personal', version: VERSIUNE } } });
        }
        case 'ping': return scrie({ id: m.id, result: {} });
        case 'tools/list': return scrie({ id: m.id, result: { tools: await listeaza() } });
        case 'tools/call': return scrie({ id: m.id, result: await cheama(m.params && m.params.name, m.params && m.params.arguments) });
        default: return scrie({ id: m.id, error: { code: -32601, message: `metodă necunoscută: ${m.method}` } });
      }
    } catch (e) {
      return scrie({ id: m.id, error: { code: -32603, message: curat(e.message) } });
    }
  });
  return { calea: () => calea({ env, elicitare }) };
}

if (require.main === module) porneste();

module.exports = { porneste, calea, UNELTE, DESPRE };
