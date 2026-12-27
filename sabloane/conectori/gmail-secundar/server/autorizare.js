#!/usr/bin/env node
'use strict';
// Autorizarea conectorului „gmail-secundar” (§10; docs/gmail-secundar.md §3), ca `asociaza` la WhatsApp: omul o pornește
// o dată, din Terminal, din instaleaza-gmail-secundar.cmd sau cu butonul „Reconectează” din Legături.
//
//   node autorizare.js conecteaza [--cont <adresa>]   deschide pagina Google; omul alege contul secundar și acceptă
//   node autorizare.js stare [--json]                 legat (cu adresa) sau de reconectat, fără nicio cheie
//   node autorizare.js deconecteaza                   retrage accesul la Google și șterge tokenul de pe calculator
//
// OAuth pentru o aplicație de calculator (clientul „Desktop” din proiectul Google al omului, în Personal mode): PKCE
// (S256), întoarcerea pe 127.0.0.1 la un port liber, `access_type=offline` și `prompt=consent`, ca Google să dea tokenul
// de reîmprospătare. Drepturile: openid email gmail.readonly gmail.compose gmail.modify (fără gmail.settings.basic).
// Cheile clientului vin din mediu sau din .env al locului personal (doar cele două, nimic altceva din fișier). Tokenul
// de reîmprospătare se scrie doar în token.json, în profilul omului; pe ecran apare doar adresa contului.

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const G = require('./google.js');

const ASTEPTARE_MS = 10 * 60 * 1000;
const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function pkce() {
  const verificator = b64url(crypto.randomBytes(48));
  return { verificator, provocare: b64url(crypto.createHash('sha256').update(verificator).digest()) };
}

function urlAutorizare({ env = process.env, clientId, redirect, provocare, stare, cont = '' }) {
  const q = new URLSearchParams({
    client_id: clientId, redirect_uri: redirect, response_type: 'code', scope: G.DREPTURI.join(' '),
    code_challenge: provocare, code_challenge_method: 'S256', state: stare, access_type: 'offline', prompt: 'consent',
    ...(cont ? { login_hint: cont } : {}),
  });
  return `${G.adrese(env).auth}?${q.toString()}`;
}

// Adresa contului, din `id_token` primit direct de la Google, pe TLS (fără verificarea semnăturii: tokenul nu vine de la
// un terț). null dacă lipsește.
function emailDinIdToken(idToken) {
  try {
    const p = JSON.parse(Buffer.from(String(idToken).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    return p && p.email ? String(p.email).toLowerCase() : null;
  } catch { return null; }
}

// Cheile clientului: din mediu, altfel din .env al locului personal (`<personal>\conectori\gmail-secundar\server`).
function cheiClient(env = process.env, { dirServer = __dirname } = {}) {
  const k = G.chei(env);
  if (k.id && k.secret) return k;
  const f = path.resolve(dirServer, '..', '..', '..', '.env');
  const r = { ...k };
  try {
    for (const rand of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = /^\s*(GMAIL_SECUNDAR_CLIENT_ID|GMAIL_SECUNDAR_CLIENT_SECRET)\s*=\s*(.*?)\s*$/.exec(rand);
      if (m) r[m[1] === 'GMAIL_SECUNDAR_CLIENT_ID' ? 'id' : 'secret'] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch { /* fără .env */ }
  return r;
}

// Browserul omului, fără shell (adresa are „&”): pe Windows prin handlerul de adrese al sistemului.
function deschideBrowser(url) {
  const [prog, args] = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(prog, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref(); return true; } catch { return false; }
}

const PAGINA = (titlu, text) => `<!doctype html><meta charset="utf-8"><title>${titlu}</title><body style="font:18px system-ui;max-width:560px;margin:15vh auto;line-height:1.5"><h1 style="font-size:24px">${titlu}</h1><p>${text}</p></body>`;

// Legarea: pagina Google, întoarcerea pe calculator, schimbul codului pe tokenuri. `deschide(url)` se dă la probe (un
// browser simulat). Întoarce { cont, drepturi, lipsa } sau aruncă, cu mesajul pentru om, fără niciun secret în el.
async function conecteaza({ env = process.env, deschide = deschideBrowser, spune = () => {}, cont = '', fetchFn = globalThis.fetch, asteptare = ASTEPTARE_MS, dirServer = __dirname } = {}) {
  const k = cheiClient(env, { dirServer });
  if (!k.id || !k.secret) throw G.eroareLegatura('fara-chei', G.TEXTE['fara-chei']);
  const secrete = [k.secret];
  const { verificator, provocare } = pkce();
  const stare = b64url(crypto.randomBytes(24));
  let terminat;
  const cod = new Promise((ok, nu) => { terminat = { ok, nu }; });
  // un refuz poate veni cât încă se deschide browserul: nu e o respingere neprinsă, o ia `await cod` mai jos
  cod.catch(() => {});
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname !== '/') { res.writeHead(404).end(); return; }
    const p = u.searchParams;
    if (p.get('state') !== stare) { res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' }).end(PAGINA('Cererea nu e a acestei legări', 'Pornește din nou legarea, din founderOS.')); return; }
    if (p.get('error')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(PAGINA('Gmail-ul secundar nu e legat', 'Ai refuzat accesul în pagina Google. Poți închide fereastra.'));
      terminat.nu(G.eroareLegatura('refuzat', `Google spune „${String(p.get('error')).slice(0, 60)}”: accesul n-a fost dat. Gmail-ul secundar rămâne nelegat.`));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(PAGINA('Gata', 'Gmail-ul secundar e legat de founderOS. Poți închide fereastra.'));
    terminat.ok(String(p.get('code') || ''));
  });
  await new Promise((ok, nu) => { server.once('error', nu); server.listen(0, '127.0.0.1', ok); });
  const redirect = `http://127.0.0.1:${server.address().port}`;
  const ceas = setTimeout(() => terminat.nu(G.eroareLegatura('asteptare', 'Pagina Google n-a întors nimic în 10 minute: legarea se pornește din nou.')), asteptare);
  try {
    const url = urlAutorizare({ env, clientId: k.id, redirect, provocare, stare, cont });
    spune(`Se deschide pagina Google. Alege contul ${cont || 'secundar'} (nu pe cel de lucru) și acceptă accesul. Dacă nu se deschide, copiezi adresa aceasta în browser:\n${url}`);
    if (!(await deschide(url))) spune('Browserul nu s-a deschis singur: copiezi adresa de mai sus.');
    const code = await cod;
    let r;
    try {
      r = await fetchFn(G.adrese(env).token, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: k.id, client_secret: k.secret, redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verificator }).toString(),
        signal: AbortSignal.timeout(30000),
      });
    } catch { throw G.eroareLegatura('retea', 'Google nu răspunde la schimbul codului: încearcă din nou peste un minut.'); }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || !j.refresh_token) {
      if (j && j.error === 'invalid_client') throw G.eroareLegatura('fara-chei', 'Google nu recunoaște clientul din .env (ID-ul sau secretul greșit).');
      throw G.eroareLegatura('google', `Google n-a dat tokenul de reîmprospătare (${r.status}${j && j.error ? `, ${G.ascunde(String(j.error), secrete).slice(0, 60)}` : ''}).`);
    }
    secrete.push(j.refresh_token, j.access_token);
    const adresa = emailDinIdToken(j.id_token);
    if (cont && adresa && adresa !== String(cont).toLowerCase()) throw G.eroareLegatura('alt-cont', `Ai ales contul ${adresa}, nu ${cont}: legarea nu s-a făcut. O pornești din nou și alegi contul secundar.`);
    const drepturi = String(j.scope || '').split(/\s+/).filter(Boolean);
    const lipsa = G.DREPTURI.filter((d) => d.startsWith('https://') && !drepturi.includes(d));
    if (drepturi.length && lipsa.includes('https://www.googleapis.com/auth/gmail.readonly')) throw G.eroareLegatura('drepturi', 'În pagina Google n-a fost bifat accesul de citire la Gmail: legarea nu s-a făcut. O pornești din nou și bifezi tot.');
    const legat = new Date().toISOString();
    G.scrieJson(G.caiDate(env).token, { refresh_token: String(j.refresh_token), cont: adresa, drepturi, legat_la: legat }, { secret: true });
    G.scrieStarea(env, { cont: adresa, legat_la: legat, ultima_reusita: legat, eroare: null });
    return { cont: adresa, drepturi, lipsa };
  } finally {
    clearTimeout(ceas);
    // conexiunea ținută deschisă de browser se închide și ea: altfel serverul nu se oprește, iar ieșirea procesului
    // cădea pe Windows (proba din 7 dec.: „Assertion failed … async.c”, codul 9, după „Legat”)
    if (server.closeAllConnections) server.closeAllConnections();
    server.close();
  }
}

// Starea legăturii, pentru program (Legăturile, conector.js stare, verificarea instalării), fără model și fără rețea.
// { legat, cont, legatLa, ultimaReusita, eroare: { cod, text, la } | null, niciodata, deReconectat,
//   acordCerut: { unealta, la } | null }  (acordCerut: Google așteaptă acordul omului, cerut într-o rulare fără om)
function stare({ env = process.env } = {}) {
  const t = G.citesteJson(G.caiDate(env).token);
  const s = G.citesteStarea(env);
  const areToken = !!(t && t.refresh_token);
  const eroare = s.eroare && s.eroare.cod ? { cod: String(s.eroare.cod), text: s.eroare.text ? String(s.eroare.text) : null, la: s.eroare.la || null } : null;
  // „de reconectat”: Google a refuzat accesul dat; o eroare de rețea nu cere reconectarea
  const deReconectat = !areToken ? !!s.legat_la : !!(eroare && ['invalid_grant', 'neconectat'].includes(eroare.cod));
  const acordCerut = s.acord_cerut && s.acord_cerut.unealta ? { unealta: String(s.acord_cerut.unealta), la: s.acord_cerut.la || null } : null;
  return {
    legat: areToken && !deReconectat, cont: (t && t.cont) || s.cont || null, legatLa: (t && t.legat_la) || s.legat_la || null,
    ultimaReusita: s.ultima_reusita || null, eroare, niciodata: !areToken && !s.legat_la, deReconectat, acordCerut,
  };
}

// Retragerea: accesul revocat la Google (dacă se poate) și tokenul șters de pe calculator.
async function deconecteaza({ env = process.env, fetchFn = globalThis.fetch } = {}) {
  const f = G.caiDate(env).token;
  const t = G.citesteJson(f);
  let revocat = false;
  if (t && t.refresh_token) {
    try { const r = await fetchFn(`${G.adrese(env).revoca}?${new URLSearchParams({ token: t.refresh_token })}`, { method: 'POST', signal: AbortSignal.timeout(20000) }); revocat = r.ok; } catch { revocat = false; }
  }
  fs.rmSync(f, { force: true });
  G.scrieStarea(env, { eroare: null, acord_cerut: null, legat_la: null, ultima_reusita: null, deconectat_la: new Date().toISOString() });
  return { revocat };
}

function randStare(s) {
  if (s.legat) return `legat: ${s.cont || 'contul secundar'}${s.ultimaReusita ? `; ultima chemare reușită ${s.ultimaReusita.slice(0, 16).replace('T', ' ')}` : ''}${s.eroare ? `; ultima eroare: ${s.eroare.text || s.eroare.cod}` : ''}${s.acordCerut ? `; Google așteaptă acordul omului pentru ${s.acordCerut.unealta} (îl dă dintr-o sesiune, cu „Always allow this tool”)` : ''}`;
  if (s.niciodata) return 'nelegat: omul rulează `conecteaza`';
  return `de reconectat${s.cont ? ` (${s.cont})` : ''}: ${s.eroare && s.eroare.text ? s.eroare.text : 'tokenul nu mai e pe calculator'}`;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  const i = rest.indexOf('--cont');
  const cont = i >= 0 ? String(rest[i + 1] || '') : '';
  if (cmd === 'conecteaza') {
    const r = await conecteaza({ cont, spune: (t) => console.log(t) });
    console.log(`Legat: Gmail-ul secundar ${r.cont || ''} merge cu founderOS.${r.lipsa.length ? ` În pagina Google n-au fost bifate: ${r.lipsa.map((d) => d.replace(/^.*\//, '')).join(', ')}; fără ele, unele unelte nu merg.` : ''} Asistentul personal îl vede din sesiunea următoare.`);
    return 0;
  }
  if (cmd === 'stare') {
    const s = stare();
    console.log(rest.includes('--json') ? JSON.stringify(s, null, 1) : `Gmail secundar: ${randStare(s)}`.replace(/\.?$/, '.'));
    return 0;
  }
  if (cmd === 'deconecteaza') {
    const r = await deconecteaza();
    console.log(`Tokenul e șters de pe calculator${r.revocat ? ', iar accesul e retras la Google' : '; la Google, accesul se retrage și din contul Google, la „Securitate” → „Aplicații terțe”'}.`);
    return 0;
  }
  console.error('Folosire: node autorizare.js conecteaza [--cont <adresa>] | stare [--json] | deconecteaza');
  return 1;
}

if (require.main === module) {
  // Ieșirea fără `process.exit` pe loc: pe Windows, oprirea bruscă cât se mai închid conexiunile lui fetch cădea cu codul
  // 9 deși legarea reușise (proba din 7 dec.), iar scriptul de instalare spunea „Legarea n-a mers”. Procesul se încheie
  // singur cu codul dat; ceasul, care nu ține procesul în viață, îl oprește doar dacă ceva rămâne agățat.
  const iesi = (c) => { process.exitCode = c; setTimeout(() => process.exit(c), 3000).unref(); };
  main(process.argv.slice(2)).then(iesi).catch((e) => { console.error(e.message); iesi(1); });
}

module.exports = { conecteaza, stare, deconecteaza, randStare, pkce, urlAutorizare, emailDinIdToken, cheiClient, deschideBrowser };
