'use strict';
// Un Google simulat, pe 127.0.0.1, pentru testele conectorului: pagina de acord OAuth (`/auth`), serverul de tokenuri
// (`/token`, cu PKCE), retragerea (`/revoke`) și serverul MCP Gmail (`/mcp/v1`, `/mcp/v1self`), cu formularul de acord
// („elicitation”) la trimitere, pe `/mcp/v1`. Nimic nu iese pe rețea. Valorile secrete au în ele cuvântul „canar”, ca un
// test să poată căuta orice scurgere.

const http = require('node:http');
const crypto = require('node:crypto');

const CANAR = 'canar-gmailpersonal-k3x9';
const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (o) => `${b64url('{"alg":"none"}')}.${b64url(JSON.stringify(o))}.semn`;

// Uneltele serverului Google, ca la `tools/list` real (7 dec., proba pe viu): 30 pe /mcp/v1, cu create_filter și
// list_filters, pe care pachetul nu le ia
const UNELTE_GOOGLE = ['search_threads', 'get_thread', 'get_message', 'list_labels', 'list_drafts', 'get_draft',
  'create_label', 'update_label', 'label_message', 'label_thread', 'unlabel_message', 'unlabel_thread', 'update_message_labels',
  'trash_message', 'trash_thread', 'untrash_message', 'untrash_thread', 'mark_message_spam', 'mark_thread_spam', 'unmark_message_spam', 'unmark_thread_spam',
  'apply_sensitive_message_label', 'apply_sensitive_thread_label', 'create_draft', 'update_draft', 'send_message', 'reply', 'forward', 'create_filter', 'list_filters'];
// Ce cere mereu acord: lipsește de pe /mcp/v1self (ca pe viu: trimiterile și cele două apply_sensitive_*)
const CU_ACORD = ['send_message', 'reply', 'forward', 'apply_sensitive_message_label', 'apply_sensitive_thread_label'];

function porneste({ cont = 'ilinca.personal@gmail.test', clientId = 'client-ilinca.apps.test', secret = `${CANAR}-secret` } = {}) {
  const s = {
    cont, clientId, secret, cereri: [], coduri: new Map(), reimprospatare: new Set(), acces: new Set(), sesiuni: new Map(),
    refuzaAcordul: false, scopeDat: null, raspunsuriFormular: [], trimise: [], asteaptaFormular: new Map(), n: 0,
  };
  const citeste = (req) => new Promise((ok) => { let t = ''; req.on('data', (d) => { t += d; }); req.on('end', () => ok(t)); });
  const json = (res, cod, o, h = {}) => { res.writeHead(cod, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(o)); };

  function unealta(nume) {
    return { name: nume, description: `Google: ${nume}.`, inputSchema: { type: 'object', properties: nume === 'send_message' ? { to: { type: 'array', items: { type: 'string' } }, subject: { type: 'string' }, body: { type: 'string' } } : {} } };
  }

  async function mcp(req, res, cale) {
    const auth = String(req.headers.authorization || '');
    const tok = auth.replace(/^Bearer /, '');
    if (!s.acces.has(tok)) return json(res, 401, { error: 'unauthorized' });
    const m = JSON.parse(await citeste(req) || '{}');
    s.cereri.push({ cale, metoda: m.method || (m.result ? 'raspuns' : '?'), sesiune: req.headers['mcp-session-id'] || null, id: m.id });
    // răspunsul clientului la formularul de acord
    if (!m.method && m.id !== undefined && s.asteaptaFormular.has(m.id)) {
      s.raspunsuriFormular.push(m.result || m.error);
      s.asteaptaFormular.get(m.id)(m);
      s.asteaptaFormular.delete(m.id);
      res.writeHead(202).end();
      return undefined;
    }
    if (m.method === 'initialize') {
      const id = `ses-${++s.n}`;
      s.sesiuni.set(id, { capabilitati: (m.params && m.params.capabilities) || {}, cale });
      return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'gmail-simulat', version: '1' } } }, { 'Mcp-Session-Id': id });
    }
    const ses = s.sesiuni.get(String(req.headers['mcp-session-id'] || ''));
    if (!ses) return json(res, 404, { error: 'sesiune necunoscută' });
    if (m.id === undefined) { res.writeHead(202).end(); return undefined; }
    if (m.method === 'tools/list') {
      const lista = UNELTE_GOOGLE.filter((u) => cale === '/mcp/v1' || !CU_ACORD.includes(u)).map(unealta);
      return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { tools: lista } });
    }
    if (m.method === 'tools/call') {
      const { name, arguments: a = {} } = m.params || {};
      if (!UNELTE_GOOGLE.includes(name) || (cale !== '/mcp/v1' && CU_ACORD.includes(name))) return json(res, 200, { jsonrpc: '2.0', id: m.id, error: { code: -32602, message: `Unknown tool: ${name}` } });
      if (name === 'search_threads') {
        return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify({ threads: [{ id: 'fir-dan', messages: [{ sender: 'Dan Popa <dan@exemplu.test>', subject: 'Excursia de sâmbătă', snippet: 'Ne vedem la 9?' }] }], query: a.query || '' }) }] } });
      }
      if (CU_ACORD.includes(name)) {
        // formularul de acord, apoi rezultatul, pe același flux SSE
        if (!(ses.capabilitati && ses.capabilitati.elicitation)) return json(res, 200, { jsonrpc: '2.0', id: m.id, error: { code: -32600, message: 'MissingRequiredClientCapability: elicitation' } });
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        const eid = `form-${++s.n}`;
        const raspuns = new Promise((ok) => s.asteaptaFormular.set(eid, ok));
        res.write(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: eid, method: 'elicitation/create', params: { mode: 'form', message: `Trimiți emailul către ${(a.to || []).join(', ')}?`, requestedSchema: { type: 'object', properties: { confirm: { type: 'boolean' } } } } })}\n\n`);
        const r = await raspuns;
        const acceptat = r.result && r.result.action === 'accept';
        if (acceptat) s.trimise.push({ name, ...a });
        res.write(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: m.id, result: acceptat ? { content: [{ type: 'text', text: '{"id":"msg-1","threadId":"fir-dan"}' }] } : { content: [{ type: 'text', text: 'The user declined the action.' }], isError: true } })}\n\n`);
        res.end();
        return undefined;
      }
      return json(res, 200, { jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: `{"ok":"${name}"}` }] } });
    }
    return json(res, 200, { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'method not found' } });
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

module.exports = { porneste, browser, CANAR, UNELTE_GOOGLE, CU_ACORD };
