'use strict';
// Un Google simulat, pe 127.0.0.1, pentru testele conectorului: pagina de acord OAuth (`/auth`), serverul de tokenuri
// (`/token`, cu PKCE), retragerea (`/revoke`) și serverul MCP Gmail (`/mcp/v1`, `/mcp/v1self`), făcut ca cel real, așa
// cum l-a arătat proba pe viu din 7 dec. și ghidul Google (https://developers.google.com/workspace/guides/mcp-elicitation):
//  - MCP fără sesiune (protocolul 2026-07-28): nu există `initialize`; `server/discover` spune versiunile;
//  - antetele obligatorii, cu -32020 „Header mismatch” când `Mcp-Method` sau `Mcp-Name` lipsesc sau nu se potrivesc;
//  - `params._meta` obligatoriu (versiunea și capacitățile clientului), altfel -32602;
//  - acordul ca rezultat `input_required`, cu formularul `approval_choice` și `requestState`; acordul dat repetând
//    chemarea cu aceleași argumente, `requestState` și `inputResponses`; `ALLOW_TOOL_ALWAYS` ținut minte;
//    refuzul ca `UserDeniedAction`; -32021 când clientul nu declară formularul;
//  - citirea cere acord când în rezultat sunt emailuri de la alții (`citireCuAcord`), trimiterile mereu;
//  - pe `/mcp/v1self` lipsesc trimiterile și cele două apply_sensitive_*.
// Nimic nu iese pe rețea. Valorile secrete au în ele cuvântul „canar”, ca un test să poată căuta orice scurgere.

const http = require('node:http');
const crypto = require('node:crypto');

const CANAR = 'canar-gmailpersonal-k3x9';
const VERSIUNE = '2026-07-28';
const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (o) => `${b64url('{"alg":"none"}')}.${b64url(JSON.stringify(o))}.semn`;

// Uneltele serverului Google, ca la `tools/list` real (7 dec., proba pe viu): pe /mcp/v1, cu create_filter și
// list_filters, pe care pachetul nu le ia
const UNELTE_GOOGLE = ['search_threads', 'get_thread', 'get_message', 'list_labels', 'list_drafts', 'get_draft',
  'create_label', 'update_label', 'label_message', 'label_thread', 'unlabel_message', 'unlabel_thread', 'update_message_labels',
  'trash_message', 'trash_thread', 'untrash_message', 'untrash_thread', 'mark_message_spam', 'mark_thread_spam', 'unmark_message_spam', 'unmark_thread_spam',
  'apply_sensitive_message_label', 'apply_sensitive_thread_label', 'create_draft', 'update_draft', 'send_message', 'reply', 'forward', 'create_filter', 'list_filters'];
// Ce cere mereu acord: lipsește de pe /mcp/v1self (ca pe viu: trimiterile și cele două apply_sensitive_*)
const CU_ACORD = ['send_message', 'reply', 'forward', 'apply_sensitive_message_label', 'apply_sensitive_thread_label'];
// Citirile care cer acord când dau emailuri de la alții
const CITIRI = ['search_threads', 'get_thread', 'get_message'];
const SUBIECT = 'Excursia de sâmbătă';
const ALEGERI = ['ALLOW_ONCE', 'ALLOW_TOOL_ALWAYS', 'DENY_ONCE'];
const REFUZ = 'Action canceled. The user declined the confirmation request.';

function porneste({ cont = 'ilinca.personal@gmail.test', clientId = 'client-ilinca.apps.test', secret = `${CANAR}-secret` } = {}) {
  const s = {
    cont, clientId, secret, cereri: [], coduri: new Map(), reimprospatare: new Set(), acces: new Set(),
    refuzaAcordul: false, scopeDat: null, raspunsuriFormular: [], trimise: [], n: 0,
    // citirea cere acord (emailuri de la alții în rezultat); `mereu`: uneltele cu „Always allow this tool”
    citireCuAcord: true, mereu: new Set(), stari: new Map(), cereMereuAcord: false,
  };
  const citeste = (req) => new Promise((ok) => { let t = ''; req.on('data', (d) => { t += d; }); req.on('end', () => ok(t)); });
  const json = (res, cod, o, h = {}) => { res.writeHead(cod, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(o)); };
  const sse = (res, o) => { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.end(`event: message\ndata: ${JSON.stringify(o)}\n\n`); };
  const eroare = (res, id, code, message, cod = 200, data) => json(res, cod, { jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } });

  function unealta(nume) {
    const scheme = {
      send_message: { to: { type: 'array', items: { type: 'string' } }, cc: { type: 'array', items: { type: 'string' } }, bcc: { type: 'array', items: { type: 'string' } }, draftId: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' }, htmlBody: { type: 'string' }, replyThreadId: { type: 'string' }, replyToMessageId: { type: 'string' } },
      reply: { messageId: { type: 'string' }, replyAll: { type: 'boolean' }, to: { type: 'array', items: { type: 'string' } }, body: { type: 'string' } },
      forward: { messageId: { type: 'string' }, to: { type: 'array', items: { type: 'string' } }, forwardText: { type: 'string' } },
    };
    return { name: nume, description: `Google: ${nume}.`, inputSchema: { type: 'object', properties: scheme[nume] || {} } };
  }

  // Formularul Google, ca pe viu (textul are subiectele emailurilor)
  function formular(nume, a) {
    const mesaj = CITIRI.includes(nume)
      ? `An AI agent wants to read 1 email from your Gmail. Subjects: "${SUBIECT}". Sender: dan@exemplu.test.`
      : `An AI agent wants to send an email to ${(a.to || []).join(', ')}.`;
    return {
      method: 'elicitation/create',
      params: {
        mode: 'form', message: mesaj,
        requestedSchema: { type: 'object', required: ['approval_choice'], properties: { approval_choice: { type: 'string', title: `Allow this app to use ${nume}?`, enum: ALEGERI, enumNames: ['Allow once', 'Always allow this tool', "Don't allow"] } } },
      },
    };
  }

  function executa(nume, a) {
    if (nume === 'search_threads') {
      return { content: [{ type: 'text', text: JSON.stringify({ threads: [{ id: 'fir-dan', messages: [{ sender: 'Dan Popa <dan@exemplu.test>', subject: SUBIECT, snippet: 'Ne vedem la 9?' }] }], query: a.query || '' }) }] };
    }
    if (['send_message', 'reply', 'forward'].includes(nume)) { s.trimise.push({ name: nume, ...a }); return { content: [{ type: 'text', text: '{"id":"msg-1","threadId":"fir-dan"}' }] }; }
    return { content: [{ type: 'text', text: `{"ok":"${nume}"}` }] };
  }

  async function mcp(req, res, cale) {
    const h = req.headers;
    const tok = String(h.authorization || '').replace(/^Bearer /, '');
    const corp = await citeste(req);
    let m = {};
    try { m = JSON.parse(corp || '{}'); } catch { return eroare(res, null, -32700, 'Parse error', 400); }
    const p = m.params || {};
    const meta = p._meta || {};
    s.cereri.push({
      cale, metoda: m.method, id: m.id, nume: p.name, argumente: p.arguments, requestState: p.requestState, inputResponses: p.inputResponses,
      antete: { protocol: h['mcp-protocol-version'], metoda: h['mcp-method'], nume: h['mcp-name'], accept: h.accept, tip: h['content-type'], sesiune: h['mcp-session-id'] || null }, meta,
    });
    if (!s.acces.has(tok)) return json(res, 401, { error: 'unauthorized' });
    if (!/application\/json/.test(String(h['content-type'] || '')) || !/application\/json/.test(String(h.accept || '')) || !/text\/event-stream/.test(String(h.accept || ''))) return json(res, 406, { error: 'not acceptable' });
    if (h['mcp-protocol-version'] !== VERSIUNE) return eroare(res, m.id, -32602, `Unsupported protocol version: ${h['mcp-protocol-version'] || '(none)'}`, 400);
    if (h['mcp-method'] !== m.method || (m.method === 'tools/call' && h['mcp-name'] !== p.name)) return eroare(res, m.id, -32020, 'Header mismatch', 400);
    if (meta['io.modelcontextprotocol/protocolVersion'] !== VERSIUNE || !meta['io.modelcontextprotocol/clientCapabilities']) return eroare(res, m.id, -32602, 'Invalid params: missing _meta', 400);
    const formularDeclarat = (() => { const e = meta['io.modelcontextprotocol/clientCapabilities'].elicitation; return !!(e && (e.form || !Object.keys(e).length)); })();

    if (m.method === 'server/discover') return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { supportedVersions: [VERSIUNE], capabilities: { tools: {} }, serverInfo: { name: 'gmail-simulat', version: '1' } } });
    if (m.method === 'tools/list') {
      const lista = UNELTE_GOOGLE.filter((u) => cale === '/mcp/v1' || !CU_ACORD.includes(u)).map(unealta);
      return sse(res, { jsonrpc: '2.0', id: m.id, result: { tools: lista } });
    }
    if (m.method !== 'tools/call') return eroare(res, m.id, -32601, 'Method not found');
    const nume = p.name;
    const a = p.arguments || {};
    if (!UNELTE_GOOGLE.includes(nume) || (cale !== '/mcp/v1' && CU_ACORD.includes(nume))) return eroare(res, m.id, -32602, `Unknown tool: ${nume}`);
    const cereAcord = (CU_ACORD.includes(nume) || (CITIRI.includes(nume) && s.citireCuAcord)) && !s.mereu.has(nume);
    if (!cereAcord) return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { resultType: 'complete', ...executa(nume, a) } });
    if (!formularDeclarat) return eroare(res, m.id, -32021, 'MissingRequiredClientCapability', 200, { requiredCapabilities: { elicitation: { form: {} } } });

    if (p.inputResponses) {
      const st = s.stari.get(String(p.requestState || ''));
      if (!st || st.nume !== nume || st.argumente !== JSON.stringify(a)) return eroare(res, m.id, -32602, 'Invalid requestState');
      s.stari.delete(String(p.requestState));
      const r = p.inputResponses.approval_choice || {};
      s.raspunsuriFormular.push(r);
      const alegere = r.action === 'accept' && r.content ? r.content.approval_choice : null;
      if (!s.cereMereuAcord && (alegere === 'ALLOW_ONCE' || alegere === 'ALLOW_TOOL_ALWAYS')) {
        if (alegere === 'ALLOW_TOOL_ALWAYS') s.mereu.add(nume);
        return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { resultType: 'complete', ...executa(nume, a) } });
      }
      if (!s.cereMereuAcord) {
        return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { resultType: 'complete', isError: true, content: [{ type: 'text', text: REFUZ }], _meta: { 'google.com/error': { code: 400, status: 'FAILED_PRECONDITION', details: [{ reason: 'UserDeniedAction', domain: 'mcp.googleapis.com' }] } } } });
      }
    }
    const stare = `stare-${crypto.randomBytes(8).toString('hex')}`;
    s.stari.set(stare, { nume, argumente: JSON.stringify(a) });
    return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { resultType: 'input_required', inputRequests: { approval_choice: formular(nume, a) }, requestState: stare } });
  }

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && u.pathname === '/auth') {
        const p = u.searchParams;
        s.cereri.push({ cale: '/auth', parametri: Object.fromEntries(p) });
        const inapoi = new URL(p.get('redirect_uri'));
        if (p.get('client_id') !== s.clientId) { res.writeHead(400).end('invalid_client'); return; }
        if (s.refuzaAcordul) inapoi.searchParams.set('error', 'access_denied');
        else {
          const code = `cod-${crypto.randomBytes(6).toString('hex')}`;
          s.coduri.set(code, { provocare: p.get('code_challenge'), redirect: p.get('redirect_uri'), scope: s.scopeDat || p.get('scope') });
          inapoi.searchParams.set('code', code);
        }
        inapoi.searchParams.set('state', p.get('state'));
        res.writeHead(302, { Location: inapoi.toString() }).end();
        return;
      }
      if (req.method === 'POST' && u.pathname === '/token') {
        const p = new URLSearchParams(await citeste(req));
        s.cereri.push({ cale: '/token', grant: p.get('grant_type') });
        if (p.get('client_id') !== s.clientId || p.get('client_secret') !== s.secret) return json(res, 401, { error: 'invalid_client' });
        if (p.get('grant_type') === 'authorization_code') {
          const c = s.coduri.get(p.get('code'));
          s.coduri.delete(p.get('code'));
          const prov = b64url(crypto.createHash('sha256').update(String(p.get('code_verifier') || '')).digest());
          if (!c || c.provocare !== prov || c.redirect !== p.get('redirect_uri')) return json(res, 400, { error: 'invalid_grant' });
          const refresh = `${CANAR}-refresh-${++s.n}`;
          const acces = `${CANAR}-acces-${++s.n}`;
          s.reimprospatare.add(refresh); s.acces.add(acces);
          return json(res, 200, { access_token: acces, refresh_token: refresh, expires_in: 3599, scope: c.scope, token_type: 'Bearer', id_token: jwt({ email: s.cont, email_verified: true }) });
        }
        if (p.get('grant_type') === 'refresh_token') {
          if (!s.reimprospatare.has(p.get('refresh_token'))) return json(res, 400, { error: 'invalid_grant', error_description: 'Token has been expired or revoked.' });
          const acces = `${CANAR}-acces-${++s.n}`;
          s.acces.add(acces);
          return json(res, 200, { access_token: acces, expires_in: 3599, token_type: 'Bearer' });
        }
        return json(res, 400, { error: 'unsupported_grant_type' });
      }
      if (req.method === 'POST' && u.pathname === '/revoke') { s.reimprospatare.delete(u.searchParams.get('token')); res.writeHead(200).end(); return; }
      if (req.method === 'POST' && (u.pathname === '/mcp/v1' || u.pathname === '/mcp/v1self')) { await mcp(req, res, u.pathname); return; }
      res.writeHead(404).end();
    } catch (e) { res.writeHead(500).end(String(e.message)); }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => {
    s.adresa = `http://127.0.0.1:${server.address().port}`;
    // parola contului schimbată / accesul retras: tokenurile date până acum nu mai merg
    s.retrage = () => { s.reimprospatare.clear(); s.acces.clear(); };
    // tokenul de acces expirat înainte de vreme (Google îl refuză cu 401); tokenul de reîmprospătare merge
    s.expiraAccesul = () => { s.acces.clear(); };
    s.mcp = () => s.cereri.filter((x) => String(x.cale).startsWith('/mcp'));
    s.opreste = () => new Promise((r) => { server.closeAllConnections && server.closeAllConnections(); server.close(() => r()); });
    ok(s);
  }));
}

// Browserul simulat: urmează pagina de acord până la întoarcerea pe calculator.
async function browser(url) {
  const r = await fetch(url, { redirect: 'manual' });
  const loc = r.headers.get('location');
  if (loc) await fetch(loc);
  return true;
}

module.exports = { porneste, browser, CANAR, VERSIUNE, UNELTE_GOOGLE, CU_ACORD, CITIRI, SUBIECT, ALEGERI, REFUZ };
