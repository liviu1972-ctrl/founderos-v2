'use strict';
// Legătura cu Google a conectorului „gmail-secundar”, doar cu ce are Node (fetch): unde stau tokenul și starea, tokenul
// de acces reîmprospătat și clientul MCP spre serverul MCP Gmail al Google, pe forma fără sesiune (protocolul
// 2026-07-28): fără `initialize` și fără `Mcp-Session-Id`; fiecare cerere își poartă antetele și `_meta` (versiunea,
// clientul, capacitatea de formular), iar acordul Google vine ca rezultat `input_required` și se dă repetând chemarea.
//
// Ce se ține și unde (§10; docs/gmail-secundar.md §3):
//  - `token.json`, în %USERPROFILE%\.founderos\v2\gmail-secundar (FOUNDEROS_GMAIL_SECUNDAR_DIR la probe), în afara Git:
//    tokenul de reîmprospătare, adresa contului și drepturile date. Îl scrie doar autorizarea (`conecteaza`).
//  - `stare.json`, alături: adresa, de când e legat, ultima chemare reușită, ultima eroare, acordul Google așteptat
//    (`acord_cerut`: unealta și ora). Fără niciun token și fără nimic din emailuri.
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
// Protocolul MCP vorbit cu Google (proba pe viu din 7 dec.): pe cel vechi, cu sesiune (2025-06-18), Google tratează
// clientul ca fără formular și omite emailurile („DATA_PROTECTION_POLICY”). Ghidul Google:
// https://developers.google.com/workspace/guides/mcp-elicitation
const VERSIUNE_MCP = '2026-07-28';
// Pașii buclei de acord: o chemare cere de obicei un singur formular; după atâtea, chemarea se oprește cu o eroare.
const PASI_ACORD = 4;

// Adresele Google; la probe, un Google simulat, doar pe acest calculator. Altă adresă e refuzată: tokenul nu pleacă
// nicăieri în afara Google, oricum ar fi mediul.
function adrese(env = process.env) {
  const s = String(env.GMAIL_SECUNDAR_GOOGLE || '');
  if (!s) return GOOGLE;
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d{2,5}$/.test(s)) throw new Error('GMAIL_SECUNDAR_GOOGLE e doar pentru probe, cu un Google simulat pe acest calculator (http://127.0.0.1:<port>)');
  return { mcp: s, token: `${s}/token`, auth: `${s}/auth`, revoca: `${s}/revoke` };
}

const dirDate = (env = process.env) => (env.FOUNDEROS_GMAIL_SECUNDAR_DIR ? path.resolve(env.FOUNDEROS_GMAIL_SECUNDAR_DIR) : path.join(os.homedir(), '.founderos', 'v2', 'gmail-secundar'));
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
const chei = (env = process.env) => ({ id: String(env.GMAIL_SECUNDAR_CLIENT_ID || '').trim(), secret: String(env.GMAIL_SECUNDAR_CLIENT_SECRET || '').trim() });

// Orice valoare secretă cunoscută (secretul clientului, tokenurile) iese ca „[ascuns]”.
function ascunde(text, secrete) {
  let t = String(text == null ? '' : text);
  for (const s of secrete || []) if (s && String(s).length >= 6) t = t.split(String(s)).join('[ascuns]');
  return t;
}

// O eroare a legăturii: `cod` spune ce face omul (neconectat, fara-chei, invalid_grant, google, retea).
function eroareLegatura(cod, mesaj) { const e = new Error(mesaj); e.cod = cod; return e; }
const TEXTE = {
  neconectat: 'Gmail-ul secundar nu e legat pe acest calculator: omul rulează `conecteaza` (pașii din instalare.md al conectorului).',
  'fara-chei': 'Lipsesc cheile clientului Google (GMAIL_SECUNDAR_CLIENT_ID și GMAIL_SECUNDAR_CLIENT_SECRET) din .env al locului personal: le scrie omul, după instalare.md.',
  invalid_grant: 'Google nu mai primește accesul dat Gmail-ului secundar (parola contului schimbată sau accesul retras din contul Google): omul îl reconectează, cu „Reconectează” din Legături sau cu `conecteaza`.',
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
// Google așteaptă acordul omului pentru o unealtă, iar aici n-a avut cine să-l dea (o rulare a ceasului, un client fără
// formular): `acord_cerut`, doar cu numele uneltei și ora, fără nimic din formular (el poartă subiecte de emailuri).
// Se șterge la prima chemare încheiată a aceleiași unelte.
function noteazaAcordCerut(env, unealta) {
  const s = citesteStarea(env);
  if (s.acord_cerut && s.acord_cerut.unealta === unealta) return s;
  return scrieStarea(env, { acord_cerut: { unealta: String(unealta), la: new Date().toISOString() } });
}
function stergeAcordCerut(env, unealta) {
  const s = citesteStarea(env);
  if (!s.acord_cerut || s.acord_cerut.unealta !== unealta) return s;
  return scrieStarea(env, { acord_cerut: null });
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
    if (j && j.error === 'invalid_client') throw eroareLegatura('fara-chei', 'Google nu recunoaște clientul din .env (GMAIL_SECUNDAR_CLIENT_ID sau secretul greșit).');
    throw eroareLegatura('google', `Google a refuzat reîmprospătarea (${r.status}${j && j.error ? `, ${String(j.error).slice(0, 60)}` : ''}).`);
  }
  ctx.acces = String(j.access_token);
  ctx.expira = Date.now() + Number(j.expires_in || 3600) * 1000;
  // Google poate da un token de reîmprospătare nou: îl ține pe cel nou
  if (j.refresh_token && j.refresh_token !== t.refresh_token) scrieJson(caiDate(ctx.env).token, { ...t, refresh_token: String(j.refresh_token) }, { secret: true });
  return ctx.acces;
}

// ---------- Clientul MCP (Streamable HTTP, fără sesiune) ----------

// Mesajele unui flux SSE, pe rând, pe măsură ce vin (Google poate răspunde și așa, nu doar cu JSON).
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

// Ce declară clientul la fiecare cerere, în `params._meta` (fără ele, Google dă -32602): versiunea, cine e clientul și
// că știe formularul de acord. Formularul se declară mereu, și în rulările fără om: fără el, Google nu aplică acordul
// „Always allow this tool” dat de om și omite emailurile pe tăcute; cu el, spune limpede când vrea acordul omului.
const meta = (versiune) => ({
  'io.modelcontextprotocol/protocolVersion': VERSIUNE_MCP,
  'io.modelcontextprotocol/clientInfo': { name: 'founderos-gmail-secundar', version: String(versiune || '0') },
  'io.modelcontextprotocol/clientCapabilities': { elicitation: { form: {} } },
});

// `cale`: '/mcp/v1' sau '/mcp/v1self'. Clientul nu ține nimic între cereri afară de tokenul de acces (din `ctx`).
function clientMcp(ctx, { cale, versiune = '0' } = {}) {
  let n = 0;
  const url = () => `${adrese(ctx.env).mcp}${cale}`;

  // Antetele cerute de Google la fiecare POST; `Mcp-Method` și `Mcp-Name` repetă corpul (altfel, -32020 Header mismatch).
  async function posteaza(mesaj, { timeout = 60000 } = {}) {
    const acces = await tokenDeAcces(ctx);
    const h = {
      Authorization: `Bearer ${acces}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': VERSIUNE_MCP, 'Mcp-Method': mesaj.method,
    };
    if (mesaj.method === 'tools/call' && mesaj.params && mesaj.params.name) h['Mcp-Name'] = String(mesaj.params.name);
    try {
      return await ctx.fetchFn(url(), { method: 'POST', headers: h, body: JSON.stringify(mesaj), signal: AbortSignal.timeout(timeout) });
    } catch (e) { throw eroareLegatura('retea', `Serverul MCP Gmail al Google nu răspunde (${e.name === 'TimeoutError' ? 'așteptare depășită' : 'fără rețea'}).`); }
  }

  // Răspunsul la cererea cu `id`, din JSON sau din fluxul SSE (unde pot veni înainte notificări, care se lasă).
  async function raspuns(r, id) {
    const tip = String(r.headers.get('content-type') || '');
    if (!tip.includes('text/event-stream')) {
      const j = await r.json().catch(() => null);
      const lista = Array.isArray(j) ? j : [j];
      return lista.find((m) => m && m.id === id) || null;
    }
    for await (const m of mesajeSse(r.body)) {
      if (m && m.id === id && m.method === undefined && (m.result !== undefined || m.error !== undefined)) return m;
    }
    return null;
  }

  async function verificaStarea(r) {
    if (r.status === 401) { const e = eroareLegatura('acces', 'Google a refuzat tokenul de acces.'); e.status = 401; throw e; }
    if (r.status === 403) throw eroareLegatura('google', 'Google a refuzat chemarea (403): proiectul Google nu are pornit serverul MCP Gmail sau contul nu are dreptul cerut.');
    // o eroare JSON-RPC poate veni și cu 400 (de pildă -32020, -32602): se citește din corp
    if (!r.ok && r.status !== 400) throw eroareLegatura('google', `Serverul MCP Gmail al Google a răspuns ${r.status}.`);
  }

  // O cerere, cu o singură reluare: tokenul de acces refuzat (401) se reîmprospătează o dată.
  async function cere(metoda, params = {}, { timeout = 60000 } = {}) {
    for (let incercare = 0; ; incercare += 1) {
      try {
        const id = `c${++n}`;
        const r = await posteaza({ jsonrpc: '2.0', id, method: metoda, params: { ...params, _meta: { ...(params._meta || {}), ...meta(versiune) } } }, { timeout });
        await verificaStarea(r);
        const m = await raspuns(r, id);
        if (!m) throw eroareLegatura('google', `Serverul MCP Gmail n-a dat răspunsul cererii${r.status === 400 ? ' (400)' : ''}.`);
        return m;
      } catch (e) {
        if (incercare === 0 && e.status === 401) { await tokenDeAcces(ctx, { nou: true }); continue; }
        throw e;
      }
    }
  }

  // Chemarea unei unelte, cu bucla de acord. La `input_required`, pentru fiecare cerere din `inputRequests` se cheamă
  // `laCerere(cerere, { unealta, cheie })`, care întoarce răspunsul omului ({ action, content? }) sau `null` când nu
  // are cine răspunde (fără om, client fără formular). Răspunsurile se strâng în `inputResponses` și chemarea se repetă
  // cu același nume, aceleași argumente și `requestState` întors întocmai, până la `complete`.
  // → mesajul JSON-RPC final, sau { acordCerut: { unealta, metoda? } } când nimeni nu poate răspunde.
  async function cheama(nume, args = {}, { laCerere = async () => null, pasi = PASI_ACORD } = {}) {
    let stare = null;
    for (let pas = 0; ; pas += 1) {
      const params = { name: nume, arguments: args, ...(stare ? { requestState: stare.requestState, inputResponses: stare.inputResponses } : {}) };
      const m = await cere('tools/call', params);
      // -32021 MissingRequiredClientCapability: Google vrea formularul; nu ar trebui (îl declarăm mereu), dar se spune la fel
      if (m.error && Number(m.error.code) === -32021) return { acordCerut: { unealta: nume } };
      const r = m.result;
      if (!r || r.resultType !== 'input_required') return m;
      if (pas >= pasi) throw eroareLegatura('google', `Google a cerut acordul de ${pas + 1} ori pentru aceeași chemare (${nume}); chemarea s-a oprit.`);
      const cereri = r.inputRequests && typeof r.inputRequests === 'object' ? Object.entries(r.inputRequests) : [];
      if (!cereri.length) throw eroareLegatura('google', 'Google a cerut acordul fără niciun formular.');
      const raspunsuri = {};
      for (const [cheie, c] of cereri) {
        const formular = c && c.method === 'elicitation/create' && (!c.params || !c.params.mode || c.params.mode === 'form');
        const x = formular ? await laCerere(c, { unealta: nume, cheie }) : null;
        if (!x) return { acordCerut: { unealta: nume, ...(formular ? {} : { metoda: String((c && c.method) || '?') }) } };
        raspunsuri[cheie] = x.action === 'accept' && x.content ? { action: 'accept', content: x.content } : { action: ['accept', 'decline', 'cancel'].includes(x.action) && x.action !== 'accept' ? x.action : 'cancel' };
      }
      stare = { requestState: r.requestState, inputResponses: raspunsuri };
    }
  }
  return { cere, cheama, url };
}

module.exports = {
  GOOGLE, CAI, DREPTURI, VERSIUNE_MCP, PASI_ACORD, TEXTE, meta, adrese, dirDate, caiDate, citesteJson, scrieJson, chei, ascunde,
  eroareLegatura, citesteStarea, scrieStarea, noteazaReusita, noteazaEroarea, noteazaAcordCerut, stergeAcordCerut, context, tokenDeAcces, mesajeSse, clientMcp,
};
