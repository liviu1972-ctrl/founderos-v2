'use strict';
// Legătura cu Google a conectorului „gmail-personal”, doar cu ce are Node (fetch): unde stau tokenul și starea, tokenul
// de acces reîmprospătat și clientul MCP pe Streamable HTTP spre serverul MCP Gmail al Google.
//
// Ce se ține și unde (§10; docs/gmail-personal.md §3):
//  - `token.json`, în %USERPROFILE%\.founderos\v2\gmail-personal (FOUNDEROS_GMAIL_PERSONAL_DIR la probe), în afara Git:
//    tokenul de reîmprospătare, adresa contului și drepturile date. Îl scrie doar autorizarea (`conecteaza`).
//  - `stare.json`, alături: adresa, de când e legat, ultima chemare reușită, ultima eroare. Fără niciun token.
//  - tokenul de acces stă doar în memorie, cât trăiește procesul.
// Niciun token și niciun secret nu ajung într-un răspuns, într-o eroare sau în jurnal: tot ce iese trece prin `ascunde`.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const GOOGLE = {
  mcp: 'https://gmailmcp.googleapis.com',
  token: 'https://oauth2.googleapis.com/token',
  auth: 'https://accounts.google.com/o/oauth2/v2/auth',
  revoca: 'https://oauth2.googleapis.com/revoke',
};
// În sesiunea cu omul, `/mcp/v1`, unde Google cere acordul prin formularul MCP; fără om (ceasul) sau la un client care
// nu știe formularul, `/mcp/v1self`, unde lipsesc uneltele care cer mereu acord.
const CAI = { sesiune: '/mcp/v1', fara_om: '/mcp/v1self' };
const DREPTURI = ['openid', 'email', 'https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.compose', 'https://www.googleapis.com/auth/gmail.modify'];
const VERSIUNE_MCP = '2025-06-18';

// Adresele Google; la probe, un Google simulat, doar pe acest calculator. Altă adresă e refuzată: tokenul nu pleacă
// nicăieri în afara Google, oricum ar fi mediul.
function adrese(env = process.env) {
  const s = String(env.GMAIL_PERSONAL_GOOGLE || '');
  if (!s) return GOOGLE;
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d{2,5}$/.test(s)) throw new Error('GMAIL_PERSONAL_GOOGLE e doar pentru probe, cu un Google simulat pe acest calculator (http://127.0.0.1:<port>)');
  return { mcp: s, token: `${s}/token`, auth: `${s}/auth`, revoca: `${s}/revoke` };
}

const dirDate = (env = process.env) => (env.FOUNDEROS_GMAIL_PERSONAL_DIR ? path.resolve(env.FOUNDEROS_GMAIL_PERSONAL_DIR) : path.join(os.homedir(), '.founderos', 'v2', 'gmail-personal'));
const caiDate = (env = process.env) => { const d = dirDate(env); return { dir: d, token: path.join(d, 'token.json'), stare: path.join(d, 'stare.json') }; };

function citesteJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }
// Scris întreg sau deloc (fișier alăturat, apoi redenumit); `secret`: doar pentru omul calculatorului, unde se poate.
function scrieJson(f, o, { secret = false } = {}) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(o, null, 2)}\n`, secret ? { mode: 0o600 } : undefined);
  fs.renameSync(tmp, f);
}

// Cheile clientului OAuth, din mediu (le dă lansatorul, din .env).
const chei = (env = process.env) => ({ id: String(env.GMAIL_PERSONAL_CLIENT_ID || '').trim(), secret: String(env.GMAIL_PERSONAL_CLIENT_SECRET || '').trim() });

// Orice valoare secretă cunoscută (secretul clientului, tokenurile) iese ca „[ascuns]”.
function ascunde(text, secrete) {
  let t = String(text == null ? '' : text);
  for (const s of secrete || []) if (s && String(s).length >= 6) t = t.split(String(s)).join('[ascuns]');
  return t;
}

// O eroare a legăturii: `cod` spune ce face omul (neconectat, fara-chei, invalid_grant, google, retea).
function eroareLegatura(cod, mesaj) { const e = new Error(mesaj); e.cod = cod; return e; }
const TEXTE = {
  neconectat: 'Gmail-ul personal nu e legat pe acest calculator: omul rulează `conecteaza` (pașii din instalare.md al conectorului).',
  'fara-chei': 'Lipsesc cheile clientului Google (GMAIL_PERSONAL_CLIENT_ID și GMAIL_PERSONAL_CLIENT_SECRET) din .env al locului personal: le scrie omul, după instalare.md.',
  invalid_grant: 'Google nu mai primește accesul dat Gmail-ului personal (parola contului schimbată sau accesul retras din contul Google): omul îl reconectează, cu „Reconectează” din Legături sau cu `conecteaza`.',
};

// ---------- Starea (fără tokenuri) ----------

function citesteStarea(env = process.env) { return citesteJson(caiDate(env).stare) || {}; }
function scrieStarea(env, schimbari) {
  const s = { ...citesteStarea(env), ...schimbari, actualizat: new Date().toISOString() };
  scrieJson(caiDate(env).stare, s);
  return s;
}
// Ultima chemare reușită, scrisă cel mult o dată pe minut; o eroare de dinainte se șterge.
function noteazaReusita(env, { acum = Date.now() } = {}) {
  const s = citesteStarea(env);
  if (!s.eroare && s.ultima_reusita && acum - Date.parse(s.ultima_reusita) < 60000) return s;
  return scrieStarea(env, { ultima_reusita: new Date(acum).toISOString(), eroare: null });
}
function noteazaEroarea(env, e, secrete) {
  const cod = e && e.cod ? String(e.cod) : 'google';
  const s = citesteStarea(env);
  // aceeași eroare nu rescrie ora de la care a început
  if (s.eroare && s.eroare.cod === cod) return s;
  return scrieStarea(env, { eroare: { cod, text: ascunde(e && e.message, secrete).slice(0, 300), la: new Date().toISOString() } });
}

// ---------- Tokenul de acces ----------

// Contextul unui proces: tokenul de acces în memorie și secretele de ascuns.
function context(env = process.env, { fetchFn = globalThis.fetch } = {}) {
  const ctx = { env, fetchFn, acces: null, expira: 0 };
  ctx.secrete = () => { const t = citesteJson(caiDate(env).token) || {}; return [chei(env).secret, t.refresh_token, ctx.acces]; };
  return ctx;
}

async function tokenDeAcces(ctx, { nou = false } = {}) {
  if (!nou && ctx.acces && ctx.expira - Date.now() > 60000) return ctx.acces;
  const t = citesteJson(caiDate(ctx.env).token);
  if (!t || !t.refresh_token) throw eroareLegatura('neconectat', TEXTE.neconectat);
  const k = chei(ctx.env);
  if (!k.id || !k.secret) throw eroareLegatura('fara-chei', TEXTE['fara-chei']);
  let r;
  try {
    r = await ctx.fetchFn(adrese(ctx.env).token, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: k.id, client_secret: k.secret, refresh_token: t.refresh_token, grant_type: 'refresh_token' }).toString(),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) { throw eroareLegatura('retea', `Google nu răspunde (${e.name === 'TimeoutError' ? 'așteptare depășită' : 'fără rețea'}).`); }
  let j = null;
  try { j = await r.json(); } catch { j = null; }
  if (!r.ok || !j || !j.access_token) {
    if (j && (j.error === 'invalid_grant' || j.error === 'unauthorized_client')) throw eroareLegatura('invalid_grant', TEXTE.invalid_grant);
    if (j && j.error === 'invalid_client') throw eroareLegatura('fara-chei', 'Google nu recunoaște clientul din .env (GMAIL_PERSONAL_CLIENT_ID sau secretul greșit).');
    throw eroareLegatura('google', `Google a refuzat reîmprospătarea (${r.status}${j && j.error ? `, ${String(j.error).slice(0, 60)}` : ''}).`);
  }
  ctx.acces = String(j.access_token);
  ctx.expira = Date.now() + Number(j.expires_in || 3600) * 1000;
  // Google poate da un token de reîmprospătare nou: îl ține pe cel nou
  if (j.refresh_token && j.refresh_token !== t.refresh_token) scrieJson(caiDate(ctx.env).token, { ...t, refresh_token: String(j.refresh_token) }, { secret: true });
  return ctx.acces;
}

// ---------- Clientul MCP (Streamable HTTP) ----------

// Mesajele unui flux SSE, pe rând, pe măsură ce vin (formularul de acord trebuie primit și trimis înapoi cât fluxul e
// deschis: Google așteaptă răspunsul omului înainte să încheie chemarea).
async function* mesajeSse(corp) {
  const dec = new TextDecoder();
  let tampon = '';
  for await (const bucata of corp) {
    tampon += dec.decode(bucata, { stream: true }).replace(/\r\n/g, '\n');
    let i;
    while ((i = tampon.indexOf('\n\n')) >= 0) {
      const ev = tampon.slice(0, i);
      tampon = tampon.slice(i + 2);
      const date = ev.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n');
      if (!date) continue;
      try { yield JSON.parse(date); } catch { /* un eveniment stricat nu oprește fluxul */ }
    }
  }
}

// `cale`: '/mcp/v1' sau '/mcp/v1self'. `elicitare`: capacitatea de formular a clientului (din `initialize` al lui
// Claude Code), declarată mai departe la Google; `laCerere(mesaj)`: răspunsul la o cerere a serverului Google
// (formularul de acord), întors ca { result } sau { error }.
function clientMcp(ctx, { cale, elicitare = null, laCerere = async () => ({ error: { code: -32601, message: 'nesuportat' } }), versiune = '0' } = {}) {
  let sesiune = null;
  let protocol = null;
  let pornit = null;
  let n = 0;
  const url = () => `${adrese(ctx.env).mcp}${cale}`;

  async function posteaza(mesaj, { timeout = 30000 } = {}) {
    const acces = await tokenDeAcces(ctx);
    const h = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${acces}` };
    if (sesiune) h['Mcp-Session-Id'] = sesiune;
    if (protocol) h['MCP-Protocol-Version'] = protocol;
    try {
      return await ctx.fetchFn(url(), { method: 'POST', headers: h, body: JSON.stringify(mesaj), signal: AbortSignal.timeout(timeout) });
    } catch (e) { throw eroareLegatura('retea', `Serverul MCP Gmail al Google nu răspunde (${e.name === 'TimeoutError' ? 'așteptare depășită' : 'fără rețea'}).`); }
  }

  // Răspunsul la cererea cu `id`: din JSON sau din fluxul SSE, unde pot veni înainte cererile serverului.
  async function raspuns(r, id) {
    const tip = String(r.headers.get('content-type') || '');
    if (!tip.includes('text/event-stream')) {
      const j = await r.json().catch(() => null);
      const lista = Array.isArray(j) ? j : [j];
      return lista.find((m) => m && m.id === id) || null;
    }
    for await (const m of mesajeSse(r.body)) {
      if (m && m.id === id && (m.result !== undefined || m.error !== undefined) && m.method === undefined) return m;
      if (m && m.method && m.id !== undefined) {
        const rasp = await laCerere(m);
        const r2 = await posteaza({ jsonrpc: '2.0', id: m.id, ...(rasp && rasp.error ? { error: rasp.error } : { result: (rasp && rasp.result) || {} }) });
        if (r2.body) { try { await r2.arrayBuffer(); } catch { /* nimic de citit */ } }
      }
    }
    return null;
  }

  async function verificaStarea(r) {
    if (r.status === 401) { const e = eroareLegatura('acces', 'Google a refuzat tokenul de acces.'); e.status = 401; throw e; }
    if (r.status === 404 && sesiune) { const e = eroareLegatura('sesiune', 'sesiunea MCP a expirat'); e.status = 404; throw e; }
    if (r.status === 403) throw eroareLegatura('google', 'Google a refuzat chemarea (403): proiectul Google nu are pornit serverul MCP Gmail sau contul nu are dreptul cerut.');
    if (!r.ok && r.status !== 202) throw eroareLegatura('google', `Serverul MCP Gmail al Google a răspuns ${r.status}.`);
  }

  async function initializeaza() {
    sesiune = null; protocol = null;
    const id = `i${++n}`;
    const r = await posteaza({ jsonrpc: '2.0', id, method: 'initialize', params: { protocolVersion: VERSIUNE_MCP, capabilities: elicitare ? { elicitation: elicitare } : {}, clientInfo: { name: 'founderos-gmail-personal', version: versiune } } });
    await verificaStarea(r);
    sesiune = r.headers.get('mcp-session-id') || null;
    const m = await raspuns(r, id);
    if (!m || m.error) throw eroareLegatura('google', `Serverul MCP Gmail nu s-a deschis${m && m.error ? `: ${String(m.error.message || '').slice(0, 200)}` : ''}.`);
    protocol = String((m.result && m.result.protocolVersion) || VERSIUNE_MCP);
    const r2 = await posteaza({ jsonrpc: '2.0', method: 'notifications/initialized' });
    if (r2.body) { try { await r2.arrayBuffer(); } catch { /* gol */ } }
  }

  // Chemarea, cu o singură reluare: tokenul de acces refuzat se reîmprospătează, iar o sesiune expirată se redeschide.
  async function cere(metoda, params, { timeout = 15 * 60 * 1000 } = {}) {
    for (let incercare = 0; ; incercare += 1) {
      try {
        if (!pornit) pornit = initializeaza().catch((e) => { pornit = null; throw e; });
        await pornit;
        const id = `c${++n}`;
        const r = await posteaza({ jsonrpc: '2.0', id, method: metoda, params }, { timeout });
        await verificaStarea(r);
        const m = await raspuns(r, id);
        if (!m) throw eroareLegatura('google', 'Serverul MCP Gmail n-a dat răspunsul cererii.');
        return m;
      } catch (e) {
        if (incercare === 0 && e.status === 401) { await tokenDeAcces(ctx, { nou: true }); pornit = null; continue; }
        if (incercare === 0 && e.status === 404) { pornit = null; continue; }
        throw e;
      }
    }
  }
  return { cere, url, get sesiune() { return sesiune; } };
}

module.exports = {
  GOOGLE, CAI, DREPTURI, VERSIUNE_MCP, TEXTE, adrese, dirDate, caiDate, citesteJson, scrieJson, chei, ascunde,
  eroareLegatura, citesteStarea, scrieStarea, noteazaReusita, noteazaEroarea, context, tokenDeAcces, mesajeSse, clientMcp,
};
