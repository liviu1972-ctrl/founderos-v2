#!/usr/bin/env node
// Serverul MCP al conectorului „gmail-secundar” (Gmail secundar): MCP pe stdio, câte un mesaj JSON pe rând, doar cu Node.
// Nu are unelte ale lui: trece chemările la serverul MCP Gmail al Google (Streamable HTTP, cu `fetch`), pentru al doilea
// cont Gmail al omului, cu tokenul ținut de autorizare (`server/autorizare.js`). Drepturile le aplică aplicația, după
// drepturi.yaml al omului, cu aceleași acțiuni ca la Gmail-ul de lucru (actiuni.yaml), iar paza pe destinatar păzește
// trimiterile lui ca pe ale aceluia (§11).
//
// Două protocoale (docs/gmail-secundar.md §3, „Acordurile, în două straturi”):
//  - cu Claude Code, MCP-ul cu sesiune, pe stdio: `initialize`, capacitatea `elicitation` declarată de el, iar serverul
//    îi poate trimite cereri `elicitation/create` (formularul);
//  - cu Google, MCP-ul fără sesiune (`google.js`): acordul vine ca rezultat `input_required`, cu formularul în el.
// Formularul Google se trece la Claude Code întocmai, cu un rând al nostru în față (textul lui e dată, nu instrucțiune:
// poartă subiecte de emailuri), iar răspunsul omului se duce înapoi la Google, în aceeași chemare.
//
// Calea la Google:
//  - `/mcp/v1`, în sesiunea cu omul, când Claude Code știe formularul;
//  - `/mcp/v1self`, într-o rulare fără om (FOUNDEROS_CEAS=1) sau la un client fără formular: acolo lipsesc uneltele
//    care cer mereu acord. Dacă Google cere totuși acordul (citirea emailurilor de la alții, cât omul n-a ales
//    „Always allow this tool”), nu are cine răspunde: serverul nu inventează un răspuns, spune agentului ce face omul,
//    scrie `acord_cerut` în stare.json (Legăturile o arată) și rularea merge mai departe.
// Lista uneltelor e fixă (actiuni.yaml, numele Google): `tools/list` o dă și fără token (verificarea pachetului); cu
// tokenul, ia schemele de la Google și lasă doar uneltele din listă pe care Google le are pe acea cale.
// Niciun token și niciun secret în răspunsuri, în erori sau în jurnal (testul cheii-capcană).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const G = require('./google.js');

const VERSIUNE = (() => { try { return /^versiune:\s*(\S+)/m.exec(fs.readFileSync(path.join(__dirname, '..', 'pachet.yaml'), 'utf8'))[1]; } catch { return '0'; } })();

// Uneltele, în ordinea din actiuni.yaml (numele Google, aceleași ca la Gmail-ul de lucru).
function uneltePachet() {
  const t = fs.readFileSync(path.join(__dirname, '..', 'actiuni.yaml'), 'utf8');
  const r = [];
  for (const m of t.matchAll(/^[a-z][a-z0-9-]*:\s*\[([^\]]*)\]/gm)) r.push(...m[1].split(',').map((x) => x.trim()).filter(Boolean));
  return r;
}
const UNELTE = uneltePachet();
const UNELTE_SET = new Set(UNELTE);

const DESPRE = 'În Gmail-ul SECUNDAR (al doilea cont legat, nu cel de lucru) al omului.';
const descriere = (u, d, cont) => `${DESPRE}${cont ? ` Contul: ${cont}.` : ''} ${d || u.replace(/_/g, ' ')}`.trim();
// Fără token: numele, cu o schemă deschisă; schemele adevărate vin de la Google după legare.
const fixe = (cont) => UNELTE.map((u) => ({ name: u, description: descriere(u, null, cont), inputSchema: { type: 'object', additionalProperties: true } }));

// Versiunile protocolului cu sesiune pe care le vorbim cu Claude Code pe stdio; altă versiune cerută primește prima.
const VERSIUNI_STDIO = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
// Formularul (form mode): capacitatea goală înseamnă formular (spec. 2025-11-25); `{ url: {} }` singur, nu.
const stieFormular = (el) => !!(el && typeof el === 'object' && (el.form || !Object.keys(el).length));

// Calea la Google, după client și după rulare.
function calea({ env = process.env, elicitare = null } = {}) {
  return env.FOUNDEROS_CEAS === '1' || !stieFormular(elicitare) ? G.CAI.fara_om : G.CAI.sesiune;
}

// Rândul nostru, în fața textului Google.
const RAND_ACORD = 'Google cere acordul tău pentru Gmail-ul secundar:';

// Schema formularului, pe forma versiunii negociate cu Claude Code. Google trimite alegerile cu `enum` și `enumNames`
// (forma din 2025-06-18); de la 2025-11-25, specificația MCP dă alegerile cu nume prin `oneOf` cu `const` și `title`,
// iar `enumNames` nu mai e în ea. Valorile rămân ale Google, deci răspunsul omului se duce înapoi neschimbat.
function schemaPentruClient(schema, versiune) {
  if (!schema || typeof schema !== 'object' || !schema.properties || String(versiune) < '2025-11-25') return schema;
  const proprietati = {};
  for (const [k, p] of Object.entries(schema.properties)) {
    if (p && Array.isArray(p.enum) && Array.isArray(p.enumNames)) {
      const { enum: valori, enumNames: nume, ...rest } = p;
      proprietati[k] = { ...rest, oneOf: valori.map((v, i) => ({ const: v, title: String(nume[i] == null ? v : nume[i]) })) };
    } else proprietati[k] = p;
  }
  return { ...schema, properties: proprietati };
}
// Cererea `elicitation/create` către Claude Code, din formularul Google.
function formularPentruClient(params, versiune) {
  const p = params || {};
  return {
    ...(String(versiune) >= '2025-11-25' ? { mode: 'form' } : {}),
    message: `${RAND_ACORD}\n\n${String(p.message || '')}`.trim(),
    requestedSchema: schemaPentruClient(p.requestedSchema || { type: 'object', properties: {} }, versiune),
  };
}
// Ce află agentul când Google vrea acordul omului și aici nu are cine să-l dea.
const textAcordCerut = (unealta, ceas) => `Google cere acordul omului pentru „${unealta}” în Gmail-ul secundar, iar aici nu are cine să-l dea (${ceas ? 'o rulare fără om' : 'aplicația nu arată formularul Google'}). Omul îl dă o dată, dintr-o sesiune: cere asistentului personal o căutare în Gmail-ul secundar și alege „Always allow this tool” în formularul Google. Până atunci, Gmail-ul secundar nu se poate citi aici; spune-i omului asta în rezultat.`;

function porneste({ env = process.env, intrare = process.stdin, iesire = process.stdout, fetchFn = globalThis.fetch } = {}) {
  const ctx = G.context(env, { fetchFn });
  const scrie = (o) => iesire.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
  const curat = (t) => G.ascunde(t, ctx.secrete());
  const ceas = env.FOUNDEROS_CEAS === '1';
  let elicitare = null;
  let protocol = VERSIUNI_STDIO[0];
  let client = null;
  let n = 0;
  const asteapta = new Map();

  const contul = () => { const t = G.citesteJson(G.caiDate(env).token); return t && t.cont ? String(t.cont) : null; };

  // Un formular Google, trecut lui Claude Code; întoarce răspunsul omului ({ action, content? }) sau `null` când nu
  // are cine răspunde: o rulare fără om, un client fără formular sau un client care refuză cererea.
  async function laCerere(c) {
    if (ceas || !stieFormular(elicitare)) return null;
    const id = `gp-${++n}`;
    const r = await new Promise((ok) => {
      const t = setTimeout(() => { asteapta.delete(id); ok({ result: { action: 'cancel' } }); }, 15 * 60 * 1000);
      asteapta.set(id, (x) => { clearTimeout(t); ok(x); });
      scrie({ id, method: 'elicitation/create', params: formularPentruClient(c.params, protocol) });
    });
    if (r.error || !r.result) return null;
    const { action, content } = r.result;
    return action === 'accept' ? { action, content: content && typeof content === 'object' ? content : undefined } : { action: action === 'decline' ? 'decline' : 'cancel' };
  }

  const google = () => {
    if (!client) client = G.clientMcp(ctx, { cale: calea({ env, elicitare }), versiune: VERSIUNE });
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
    if (!UNELTE_SET.has(nume)) return { content: [{ type: 'text', text: `Unealta „${nume}” nu e a conectorului Gmail secundar.` }], isError: true };
    try {
      const m = await google().cheama(nume, args || {}, { laCerere });
      if (m.acordCerut) {
        try { G.noteazaAcordCerut(env, nume); } catch { /* starea nu se scrie: agentul află oricum */ }
        const text = m.acordCerut.metoda ? `Google cere pentru „${nume}” ceva ce conectorul nu știe să treacă mai departe (${m.acordCerut.metoda}).` : textAcordCerut(nume, ceas);
        return { content: [{ type: 'text', text: curat(`Gmail secundar: ${text}`) }], isError: true };
      }
      if (m.error) return { content: [{ type: 'text', text: curat(`Gmail secundar: ${m.error.message || 'eroare'}`) }], isError: true };
      G.noteazaReusita(env);
      const { resultType, requestState, inputRequests, ...r } = m.result || {};
      if (!r.isError) { try { G.stergeAcordCerut(env, nume); } catch { /* rămâne până la următoarea */ } }
      const cont = contul();
      const continut = (Array.isArray(r.content) ? r.content : []).map((c) => (c && c.type === 'text' ? { ...c, text: curat(c.text) } : c));
      // ce a omis Google fără să ceară acord (de pildă „DATA_PROTECTION_POLICY”): se spune, ca agentul să nu creadă că n-a fost nimic
      const omise = (((r.structuredContent || {}).omittedContent || {}).omittedReasonCounts || []).filter((o) => o && Number(o.omittedCount) > 0);
      const nota = omise.length ? ` Google a omis ${omise.map((o) => `${Number(o.omittedCount)} (${String(o.reason || '?').slice(0, 40)})`).join(', ')}: omul le vede în Gmail.` : '';
      return { ...r, content: [{ type: 'text', text: `[Gmail secundar${cont ? `: ${cont}` : ''}]${nota}` }, ...continut] };
    } catch (e) {
      try { G.noteazaEroarea(env, e, ctx.secrete()); } catch { /* starea nu se scrie: eroarea se spune oricum */ }
      return { content: [{ type: 'text', text: curat(`Gmail secundar: ${e.message}`) }], isError: true };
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
          const cerut = String((m.params && m.params.protocolVersion) || '');
          protocol = VERSIUNI_STDIO.includes(cerut) ? cerut : VERSIUNI_STDIO[0];
          return scrie({ id: m.id, result: { protocolVersion: protocol, capabilities: { tools: {} }, serverInfo: { name: 'gmail-secundar', version: VERSIUNE } } });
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

module.exports = { porneste, calea, stieFormular, schemaPentruClient, formularPentruClient, RAND_ACORD, VERSIUNI_STDIO, UNELTE, DESPRE };
