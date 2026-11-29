// WhatsApp personal: adaptorul real, peste whatsapp-web.js (WhatsApp Web într-un Chrome administrat; alegerea proprietarului,
// 25 oct. 2026). Aceeași interfață ca clientul simulat. Din v1 (`packs/tools/whatsapp/client-wwebjs.js`). Biblioteca nu e
// în program: o instalează `conector.js instaleaza whatsapp` în profilul omului (`_lib/`, versiune fixată, fără scripturi
// de instalare), iar Chrome e cel de pe calculator.
// Regulile adaptorului:
//  - sesiunea (profilul browserului) stă în spațiul privat al omului (LocalAuth, `dataPath`); nu se copiază nicăieri;
//  - codul QR nu se scrie nicăieri și nu-l arată biblioteca: la asociere, `whatsapp.js asociaza` deschide un Chrome simplu
//    pe profilul sesiunii (`dirProfil`), pagina WhatsApp Web pictează codul, omul îl scanează și închide fereastra; abia
//    apoi componenta pornește biblioteca, fără fereastră, pe sesiunea deja asociată (pagina de autentificare a bibliotecii
//    nu mai merge pe WhatsApp Web de după 27 nov.: 1.34.8 caută `WAWebSocketModel`, care acolo nu e încărcat);
//  - citirea nu trimite confirmări de citire: mesajele se iau din memoria WhatsApp Web (`fetchMessages`), fără deschiderea
//    conversației; trimiterea cere `sendSeen: false`; după conectare, prezența se pune „indisponibil”;
//  - o operație cu efect se execută o singură dată: adaptorul nu reîncearcă nimic.
// Ce face efectiv serviciul WhatsApp (istoricul oferit, bifele, notificările telefonului) se verifică la prima asociere
// reală (B2–B5). Fără dependențe în program; biblioteca se caută doar în `_lib/`.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const locuri = require('./locuri.js');
const pagina = require('./citire-pagina.js');

// Paza pentru „gata”: în whatsapp-web.js 1.34.7, după autentificare, evenimentul `ready` nu vine uneori (o cursă la
// pregătirea paginii, whatsapp-web.js#201946). Dacă nu vine în acest timp, clientul se repornește, de cel mult atâtea ori.
const ASTEPTARE_GATA_MS = 45 * 1000;
const MAX_REPORNIRI_GATA = 3;
// Starea unui mesaj trimis: dacă nu e încă la serverul WhatsApp (`ack` 0), se mai citește de atâtea ori, la acest pas.
const ASTEPTARI_ACK = 8;
const PAS_ACK_MS = Number(process.env.FOUNDEROS_WHATSAPP_PAS_ACK_MS) || 1000;

// Trimiterea cu atașament: în whatsapp-web.js 1.34.7, pe WhatsApp Web din septembrie 2026, `processMediaData` întoarce
// modelul MediaData cu câmpurile lui interne `__x_id` și `id`, pe care `sendMessage` le întinde peste id-ul mesajului
// nou; WhatsApp Web refuză apoi mesajul („Data passed to getter must include an id property…”), deci nicio poză sau
// fișier nu pleacă (whatsapp-web.js#201922; reparațiile propuse: #201923, #201925). Reparația rulează în pagină,
// înaintea fiecărei trimiteri cu atașament (biblioteca se reinjectează când pagina se reîncarcă): rezultatul devine un
// obiect simplu, cu exact ce întindea biblioteca (câmpurile proprii și `toJSON()`), fără `id` și `__x_id`, plus cele
// citite direct de `sendMessage` (`preview`, `mediaHandle`). Nu trimite nimic singură. Funcția întoarce dacă învelișul e
// pus (true) sau dacă biblioteca nu mai are forma așteptată (false: trimiterea merge pe drumul ei neschimbat).
/* eslint-disable no-undef */
function reparaMediaInPagina() {
  const W = window.WWebJS;
  if (!W || typeof W.processMediaData !== 'function') return false;
  if (W.processMediaData.__founderos) return true;
  const original = W.processMediaData;
  const invelit = async function (...args) {
    const md = await original.apply(this, args);
    if (!md || typeof md !== 'object') return md;
    const o = { ...md, ...(typeof md.toJSON === 'function' ? md.toJSON() : {}) };
    for (const k of ['preview', 'mediaHandle']) if (o[k] === undefined && md[k] !== undefined) o[k] = md[k];
    delete o.id;
    delete o.__x_id;
    return o;
  };
  invelit.__founderos = true;
  W.processMediaData = invelit;
  return true;
}
/* eslint-enable no-undef */

const CHROME = [
  process.env.FOUNDEROS_WHATSAPP_CHROME,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

// Textul unei erori, complet: nume, mesaj și primele rânduri din stivă. Biblioteca și pagina pot arunca erori interne cu
// mesajul de o literă („r”) sau valori care nu sunt erori; se spune ce a fost, ca să nu rămână doar „r”.
function eroareClara(e) {
  if (e == null) return String(e);
  if (typeof e !== 'object') return `${typeof e} „${String(e).slice(0, 120)}”`;
  const mesaj = String(e.message != null ? e.message : e).slice(0, 200);
  const scurt = mesaj.trim().length <= 2 ? ' (mesaj intern al paginii WhatsApp Web, fără explicație)' : '';
  const stiva = String(e.stack || '').split('\n').slice(1, 3).map((s) => s.trim()).filter(Boolean).join(' | ');
  return `${e.name || 'Error'}: ${mesaj}${scurt}${stiva ? ` | ${stiva}` : ''}`.slice(0, 500);
}

function biblioteca(env = process.env) {
  // Biblioteca stă la om, în afara programului și a Git (excepția de la §18, pachetul 18): se încarcă din folderul ei.
  const lib = locuri.dirLib(env);
  if (!fs.existsSync(path.join(lib, 'node_modules', 'whatsapp-web.js'))) throw new Error(`biblioteca whatsapp-web.js nu e instalată în ${lib}: \`node C:\\founderos\\program\\conector.js instaleaza whatsapp\``);
  return createRequire(path.join(lib, 'package.json'))('whatsapp-web.js');
}

const chrome = () => CHROME.find((c) => fs.existsSync(c)) || null;

// Folderul profilului Chrome al contului, singurul loc unde se calculează: e convenția `LocalAuth` a bibliotecii
// (`<dataPath>/session-<clientId>`, cu `dataPath` = `sesiune` și `clientId` = contul, ca în `creeaza`). Chrome-ul simplu
// al asocierii de mână scrie sesiunea aici, iar biblioteca o găsește la pornirea următoare.
const dirProfil = (om, env = process.env) => path.join(locuri.aleOmului(om, env).sesiune, `session-${om}`);
// Argumentele Chrome-ului simplu al asocierii (fără bibliotecă): profilul conectorului și pagina WhatsApp Web, într-o
// fereastră nouă. Profilul să aibă o cale scurtă: pe una de 145 de caractere WhatsApp Web dă „A database error occurred
// on your browser” și nu încarcă codul QR (proba din 29 nov.; pe 53 și 65 de caractere merge).
const argumenteAsociere = (profil) => [`--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', '--new-window', 'https://web.whatsapp.com'];
// Un id WhatsApp ca text. Biblioteca dă de obicei `{ _serialized }`; unele versiuni ale WhatsApp Web dau cheia fără el
// (`{ fromMe, remote, id }`), din care se compune aceeași formă: `<fromMe>_<remote>_<id>`.
function sid(x) {
  if (x == null) return null;
  if (typeof x === 'string') return x;
  if (typeof x !== 'object') return String(x);
  if (typeof x._serialized === 'string') return x._serialized;
  if (x.id !== undefined && x.remote !== undefined) return `${Boolean(x.fromMe)}_${sid(x.remote)}_${sid(x.id)}`;
  if (x.user && x.server) return `${x.user}@${x.server}`;
  return null;
}

function creeaza({ om, vizibil = false, env = process.env } = {}) {
  const { Client, LocalAuth, MessageMedia } = biblioteca(env);
  const executabil = chrome();
  if (!executabil) throw new Error('nu găsesc Chrome pe acest calculator (sau pui calea în FOUNDEROS_WHATSAPP_CHROME)');
  const cai = locuri.aleOmului(om, env);
  const client = new Client({
    authStrategy: new LocalAuth({ clientId: om, dataPath: cai.sesiune }),
    puppeteer: { headless: !vizibil, executablePath: executabil, args: ['--no-first-run', '--no-default-browser-check'] },
  });
  const ascultatori = {};
  let stare = 'oprit';
  // Reparația pentru „gata” (whatsapp-web.js#201946, ideea din #201958): legarea evenimentelor după autentificare
  // (`attachEventListeners`, ~15 funcții expuse paginii) poate eșua când un cadru temporar al paginii dispare chiar
  // atunci („Target closed”); eroarea se pierde în pagină, iar `ready` nu mai vine. Aici se reîncearcă de cel mult 5 ori
  // (funcțiile deja expuse sunt sărite de bibliotecă), iar fiecare eșec se notează în jurnal.
  const legaOriginal = client.attachEventListeners.bind(client);
  client.attachEventListeners = async (...a) => {
    for (let i = 1; ; i++) {
      try {
        return await legaOriginal(...a);
      } catch (e) {
        emite('eveniment', { tip: 'eroare_legare_evenimente', incercare: i, eroare: String((e && e.message) || e).slice(0, 200) });
        if (i >= 5) throw e;
        await new Promise((r) => setTimeout(r, 300 * i));
      }
    }
  };
  const emite = (ev, ...a) => { for (const f of ascultatori[ev] || []) { try { f(...a); } catch { /* ascultătorul nu oprește clientul */ } } };
  const seteaza = (s) => { stare = s; emite('stare', s); };

  async function forma(m) {
    let nume = null;
    try { nume = m._data && m._data.notifyName ? m._data.notifyName : null; } catch { /* nimic */ }
    // Citatul (la răspunsuri): cine a scris mesajul citat și ce conținea; aceeași logică ca la citirea din pagină.
    let citat = null;
    try {
      const d = m._data || {};
      if (m.hasQuotedMsg && d.quotedStanzaID) {
        const q = d.quotedMsg ? { type: d.quotedMsg.type || null, body: d.quotedMsg.body || '', caption: d.quotedMsg.caption || '' } : null;
        citat = pagina.citat(sid(d.quotedParticipant), q);
      }
    } catch { /* citatul lipsește, mesajul rămâne */ }
    const media = m.hasMedia ? { nume: (m._data && m._data.filename) || m.type, tip: (m._data && m._data.mimetype) || null, octeti: (m._data && m._data.size) || null } : null;
    return {
      id: sid(m.id), conversatie: sid(m.fromMe ? m.to : m.from), ts: m.timestamp, de_la: sid(m.author || m.from), de_la_nume: nume, eu: Boolean(m.fromMe),
      tip: m.type, text: m.body || '', media, raspuns_la: m.hasQuotedMsg && m._data && m._data.quotedStanzaID ? m._data.quotedStanzaID : null, citat,
      redirectionat: Boolean(m.isForwarded),
    };
  }

  let diagnostice = 0; // primele citiri de mesaje lasă un diagnostic în jurnal (numere, fără conținut)
  let ceasGata = null;
  let reporniriGata = 0;
  let oprit = false;
  const opresteCeasGata = () => { if (ceasGata) { clearTimeout(ceasGata); ceasGata = null; } };
  async function repornesteFaraGata() {
    if (oprit || stare === 'conectat') return;
    if (reporniriGata >= MAX_REPORNIRI_GATA) {
      emite('eveniment', { tip: 'fara_gata', reporniri: reporniriGata, rezultat: 'renunt' });
      seteaza('blocat_fara_gata');
      return;
    }
    reporniriGata++;
    emite('eveniment', { tip: 'fara_gata', reporniri: reporniriGata });
    try { await client.destroy(); } catch { /* repornim oricum */ }
    try { seteaza('porneste'); await client.initialize(); } catch (e) { emite('eveniment', { tip: 'eroare_repornire', eroare: String((e && e.message) || e).slice(0, 200) }); }
  }

  client.on('qr', () => { seteaza('asteapta_qr'); }); // codul nu se păstrează și nu se afișează: îl arată fereastra Chrome
  client.on('authenticated', () => {
    seteaza('autentificat');
    opresteCeasGata();
    ceasGata = setTimeout(() => { repornesteFaraGata().catch(() => {}); }, ASTEPTARE_GATA_MS);
    ceasGata.unref();
  });
  // Încărcarea WhatsApp Web după autentificare (poate dura la un cont cu mult istoric): procentul se vede în stare.
  // Biblioteca mai trimite uneori un procent întârziat după `ready`; odată conectat, el nu mai coboară starea, altfel
  // componenta ar refuza trimiterile („conexiunea nu e activă”) deși WhatsApp merge. O reconectare reală trece întâi
  // prin `disconnected`, deci procentele ei se văd din nou.
  client.on('loading_screen', (procent) => { if (stare !== 'conectat') seteaza(`se_incarca_${Math.round(Number(procent) || 0)}%`); });
  client.on('change_state', (s) => emite('eveniment', { tip: 'stare_whatsapp', valoare: String(s) }));
  client.on('auth_failure', () => seteaza('neasociat'));
  // Contul propriu, citit din pagină la conectare: `client.info` lipsește uneori după reîncercarea legării evenimentelor.
  let euPagina = null;
  const citesteEu = async () => { try { euPagina = await client.pupPage.evaluate(pagina.eu); } catch { /* rămâne cel vechi */ } return euPagina; };
  client.on('ready', async () => {
    opresteCeasGata();
    reporniriGata = 0;
    await citesteEu();
    seteaza('conectat');
    try { await client.sendPresenceUnavailable(); } catch { /* prezența rămâne cum o lasă WhatsApp; se verifică la B3 */ }
  });
  client.on('disconnected', (motiv) => { seteaza(/LOGOUT|UNPAIRED/i.test(String(motiv)) ? 'neasociat' : 'deconectat'); emite('deconectat', String(motiv)); });
  client.on('message_create', async (m) => { try { emite('mesaj', await forma(m)); } catch { /* nimic */ } });
  client.on('message_edit', (m, nou) => emite('editat', sid(m.id), String(nou || '')));
  client.on('message_revoke_everyone', (dupa, inainte) => emite('sters', sid((inainte || dupa || {}).id)));

  const mesajDupaId = async (id) => { const m = await client.getMessageById(id); if (!m) throw new Error(`mesajul ${id} nu e găsit`); return m; };
  const chatDupaId = async (id) => { const c = await client.getChatById(id); if (!c) throw new Error(`conversația ${id} nu e găsită`); return c; };

  return {
    tip: 'whatsapp-web.js',
    on(ev, f) { (ascultatori[ev] = ascultatori[ev] || []).push(f); },
    async porneste() { oprit = false; seteaza('porneste'); await client.initialize(); },
    async opreste() { oprit = true; opresteCeasGata(); try { await client.destroy(); } finally { seteaza('oprit'); } },
    async deconecteaza() { await client.logout(); seteaza('neasociat'); },
    stare: () => stare,
    eu: () => {
      const id = (client.info && sid(client.info.wid)) || (euPagina && euPagina.id) || null;
      const lid = (euPagina && euPagina.lid) || null;
      return id || lid ? { id, lid, nume: (client.info && client.info.pushname) || null } : null;
    },
    async prezentaIndisponibila() { await client.sendPresenceUnavailable(); },
    // Lista conversațiilor și mesajele: citite direct din colecțiile WhatsApp Web (citire-pagina.js), nu prin
    // `getChats`/`fetchMessages` ale bibliotecii, care cad pe WhatsApp Web din octombrie 2026 (o conversație care eșuează
    // le oprea pe toate). Erorile pe conversație se întorc ca diagnostic (`erori`), fără conținut.
    async conversatii() {
      const r = await client.pupPage.evaluate(pagina.conversatii);
      if (r.erori.length) emite('eveniment', { tip: 'erori_lista', numar: r.erori.length, prima: r.erori[0] });
      return r.lista;
    },
    // Fiecare mesaj citit primește conversația din care a fost citit, cum o ține pagina (nu from/to). O conversație pe care
    // pagina n-o are dă eroarea cu cod `conversatie_necunoscuta` (citire-pagina.js). Lista poartă `partial` (încărcarea
    // mesajelor vechi a căzut) și `inceput` (s-a ajuns la începutul conversației), ca proprietăți ale ei.
    async mesaje(chatId, { limita = 50 } = {}) {
      const r = await client.pupPage.evaluate(pagina.mesaje, chatId, limita);
      if (r && r.necunoscuta) throw pagina.conversatieNecunoscuta(chatId);
      if (r.eroareIncarcare) emite('eveniment', { tip: 'incarcare_partiala', eroare: r.eroareIncarcare });
      const lista = r.mesaje.map((m) => pagina.forma(m, r.conversatie || chatId));
      if (diagnostice < 3) {
        diagnostice++;
        emite('eveniment', { tip: 'diag_mesaje', gasite: r.mesaje.length, faraId: lista.filter((m) => !m.id).length, faraConversatie: lista.filter((m) => !m.conversatie).length, ...r.diag });
      }
      if (r.partial) lista.partial = true;
      // Pagina a cerut mesaje mai vechi și nu mai erau: s-a ajuns la începutul conversației (componenta îl notează).
      if (r.inceput) lista.inceput = true;
      return lista;
    },
    async maiVechi(chatId, { limita = 5000 } = {}) {
      const r = await client.pupPage.evaluate(pagina.mesaje, chatId, limita);
      if (r && r.necunoscuta) throw pagina.conversatieNecunoscuta(chatId);
      return { mesaje: r.mesaje.map((m) => pagina.forma(m, r.conversatie || chatId)), inceputAtins: Boolean(r.inceput), partial: Boolean(r.partial) };
    },
    // Numele pentru o listă de id-uri de persoane (`@lid` sau `@c.us`): întâi harta `@lid` ↔ număr din bibliotecă
    // (`getContactLidAndPhone`), apoi numele din colecția de contacte a paginii, pe id și pe celălalt id al lui. Harta se
    // cere doar pentru `@lid`: pentru un număr fără pereche știută, biblioteca 1.34.7 întreabă serverul WhatsApp dacă
    // numărul există (`queryWidExists`), câte 50 deodată, iar sute de asemenea întrebări arată a verificare de numere în
    // masă. Perechea unui număr se află din `@lid`-ul lui (harta se ține în ambele sensuri) sau din contactul paginii.
    // Întoarce `[{ id, nume, push, alias }]`; ce nu se știe rămâne null. Diagnosticul din jurnal are doar numere.
    async contacte(ids) {
      const lista = [...new Set((ids || []).filter(Boolean))];
      const harta = new Map();
      const lids = lista.filter((i) => /@lid$/.test(i));
      let eroareHarta = null;
      if (lids.length && typeof client.getContactLidAndPhone === 'function') {
        for (let i = 0; i < lids.length; i += 50) {
          try {
            const r = await client.getContactLidAndPhone(lids.slice(i, i + 50));
            for (const x of Array.isArray(r) ? r : []) {
              if (!x || !x.lid || !x.pn) continue;
              harta.set(sid(x.lid), sid(x.pn));
              harta.set(sid(x.pn), sid(x.lid));
            }
          } catch (e) { eroareHarta = String((e && e.message) || e).slice(0, 120); }
        }
      }
      const cerute = [...new Set([...lista, ...harta.values()])];
      const r = await client.pupPage.evaluate(pagina.contacte, cerute);
      const rezultat = lista.map((id) => {
        const c = r[id] || {};
        const alias = harta.get(id) || c.alias || null;
        const ca = (alias && r[alias]) || {};
        return { id, nume: c.nume || ca.nume || null, push: c.push || ca.push || null, alias };
      });
      emite('eveniment', { tip: 'diag_contacte', cerute: lista.length, lid: lids.length, cuAlias: rezultat.filter((x) => x.alias).length, cuNume: rezultat.filter((x) => x.nume).length, cuPush: rezultat.filter((x) => x.push).length, erori: Object.values(r).filter((x) => x.eroare).length, eroareHarta });
      return rezultat;
    },
    async contact(id) {
      if (/@g\.us$/.test(id)) {
        const g = await chatDupaId(id);
        return { id, nume: g.name || null, grup: true, participanti: (g.participants || []).map((p) => sid(p.id)) };
      }
      const c = await client.getContactById(id);
      return { id: sid(c.id), nume: c.name || c.pushname || null, numar: c.number || null, grup: Boolean(c.isGroup) };
    },
    // Destinatarul și numele lui pentru blocul din fereastra de aprobare. Numele vine din lista conversațiilor (citită din
    // pagină, ca la citire), apoi din contact; `eu` spune că e chiar contul tău (blocul îi pune eticheta lui, „tu”).
    async rezolvaDestinatar(catre) {
      const t = String(catre).trim();
      const lista = await client.pupPage.evaluate(pagina.conversatii).then((r) => r.lista).catch(() => []);
      const dupaId = async (id) => {
        const e = await citesteEu() || {};
        if (id && (id === e.id || id === e.lid)) return { id, nume: null, eu: true };
        const conv = lista.find((c) => c.id === id);
        if (conv && conv.nume) return { id, nume: conv.nume };
        const c = await client.getContactById(id).catch(() => null);
        return { id, nume: c ? c.name || c.pushname || null : null };
      };
      if (/@(c\.us|g\.us|lid)$/.test(t)) return dupaId(t);
      const cifre = t.replace(/[^\d]/g, '');
      if (cifre.length >= 8) {
        const r = await client.getNumberId(cifre);
        if (!r) throw new Error(`numărul ${t} nu are WhatsApp`);
        return dupaId(sid(r));
      }
      const potrivite = lista.filter((c) => String(c.nume || '').toLowerCase() === t.toLowerCase());
      if (potrivite.length === 1) return dupaId(potrivite[0].id);
      throw new Error(`destinatarul „${catre}” nu e găsit (sau nu e unic); folosește numărul sau id-ul conversației`);
    },
    // Întâi citirea directă din pagină (`citire-pagina.js: descarca`, trei căi), apoi biblioteca, ca rezervă. Ordinea: în
    // whatsapp-web.js 1.34.7, `downloadMedia` cade pe WhatsApp Web de acum la orice poză care nu e deja în memoria paginii
    // (cheamă managerul de descărcare fără `mimetype`, whatsapp-web.js#201908; în pagină, eroarea minificată „r”). O versiune
    // reparată a bibliotecii preia singură, ca rezervă. Dacă pică amândouă, eroarea spune ce a spus fiecare pas.
    // `via` spune calea care a mers (pentru jurnal; fără conținut).
    async descarcaMedia(msgId) {
      const pasi = [];
      let m = null;
      try { m = await mesajDupaId(msgId); } catch (e) { pasi.push(`mesajul: ${eroareClara(e)}`); }
      if (m && !m.hasMedia) throw new Error('mesajul nu are atașament');
      try {
        const r = await client.pupPage.evaluate(pagina.descarca, msgId);
        if (r && r.ok) return { nume: r.nume || (m && m.type) || 'fisier', tip: r.tip, octeti: Buffer.byteLength(r.date || '', 'base64'), date: r.date, via: `pagina:${r.via}` };
        pasi.push(`pagina: ${r ? r.motiv : 'fără răspuns'}${r && r.diag && r.diag.length ? ` (${r.diag.join('; ')})` : ''}`);
        if (r && /nu are atașament/.test(r.motiv || '')) throw new Error('mesajul nu are atașament');
      } catch (e) {
        if (/^mesajul nu are atașament$/.test(e && e.message)) throw e;
        pasi.push(`pagina: ${eroareClara(e)}`);
      }
      if (m) {
        try {
          const media = await m.downloadMedia();
          if (media) return { nume: media.filename || m.type, tip: media.mimetype, octeti: media.filesize || Buffer.byteLength(media.data || '', 'base64'), date: media.data, via: 'biblioteca' };
          pasi.push('biblioteca: fără date (atașament expirat?)');
        } catch (e) { pasi.push(`biblioteca: ${eroareClara(e)}`); }
      }
      throw new Error(`atașamentul nu s-a putut descărca. ${pasi.join(' | ')}`.slice(0, 2000));
    },
    async trimite(chatId, { text = '', atasamente = [], raspunsLa = null } = {}) {
      const inceput = Math.floor(Date.now() / 1000);
      // `waitUntilMsgSent`: biblioteca așteaptă rezultatul trimiterii în WhatsApp Web, nu doar punerea mesajului în
      // conversație; starea lui (`ack`) se citește apoi mai jos.
      const opt = { sendSeen: false, waitUntilMsgSent: true };
      if (raspunsLa) opt.quotedMessageId = raspunsLa;
      let m;
      if (atasamente.length) {
        let primul = null;
        await client.pupPage.evaluate(reparaMediaInPagina);
        for (const [i, a] of atasamente.entries()) {
          const media = new MessageMedia(a.tip, a.date, a.nume);
          const r = await client.sendMessage(chatId, media, { ...opt, caption: i === 0 && text ? text : undefined });
          if (!primul) primul = r;
        }
        m = primul;
      } else {
        m = await client.sendMessage(chatId, text, opt);
      }
      // Confirmarea: id-ul mesajului trimis. Unele versiuni ale WhatsApp Web nu-l întorc din trimitere; atunci se caută
      // printre mesajele proprii din pagină (același text, după ora trimiterii), inclusiv sub id-ul `@lid` al conversației
      // (citire-pagina.js, `trimisRecent`). Fără el: `confirmat: false`, cu un diagnostic fără conținut în jurnal.
      // Starea mesajului: WhatsApp Web pune mesajul în conversație înainte să-l trimită, deci un id nu înseamnă că a
      // plecat. Proba pe viu (27 nov.): de la o zi la alta, WhatsApp a refuzat orice trimitere a dispozitivului asociat
      // („ERROR_UNKNOWN”), mesajele au rămas cu ceasul (`ack` 0), iar componenta le dădea drept trimise trei procese la
      // rând. Un mesaj care după câteva secunde n-a ajuns la serverul WhatsApp (`ack` sub 1) e o eroare; nu se reîncearcă.
      let id = sid(m && m.id);
      let ack = m && typeof m.ack === 'number' ? m.ack : null;
      for (let i = 0; i < 1 + ASTEPTARI_ACK; i++) {
        if (i) await new Promise((r) => setTimeout(r, PAS_ACK_MS));
        try {
          const r = await client.pupPage.evaluate(pagina.trimisRecent, chatId, text, inceput - 5, atasamente.length > 0);
          if (!id) id = r.id || null;
          if (r.id && typeof r.ack === 'number') ack = r.ack;
          if (!id && i === 0) emite('eveniment', { tip: 'confirmare_lipsa', lid: r.lid, gasite: r.gasite });
        } catch (e) { if (i === 0) emite('eveniment', { tip: 'confirmare_lipsa', eroare: String((e && e.message) || e).slice(0, 200) }); }
        if (!id || typeof ack !== 'number' || ack >= 1) break;
      }
      if (id && typeof ack === 'number' && ack < 1) {
        emite('eveniment', { tip: 'trimitere_refuzata', ack });
        throw new Error('WhatsApp n-a primit mesajul: a rămas pe calculator, cu ceasul (WhatsApp Web a refuzat trimiterea). Dacă se repetă, dispozitivul se asociază din nou: `whatsapp.js deconecteaza`, apoi `whatsapp.js asociaza`.');
      }
      return { id, confirmat: Boolean(id) };
    },
    async redirectioneaza(msgId, chatId) { await (await mesajDupaId(msgId)).forward(chatId); return { ok: true }; },
    async reactioneaza(msgId, emoji) { await (await mesajDupaId(msgId)).react(emoji); return { ok: true }; },
    async editeaza(msgId, text) { const r = await (await mesajDupaId(msgId)).edit(text); if (!r) throw new Error('WhatsApp n-a acceptat editarea'); return { ok: true }; },
    async sterge(msgId, pentruToti) { await (await mesajDupaId(msgId)).delete(Boolean(pentruToti)); return { ok: true }; },
    async marcheazaCitit(chatId) { await (await chatDupaId(chatId)).sendSeen(); return { ok: true }; },
    async conversatie(chatId, actiune) {
      const c = await chatDupaId(chatId);
      const f = { arhiveaza: () => c.archive(), dezarhiveaza: () => c.unarchive(), fixeaza: () => c.pin(), anuleaza_fixarea: () => c.unpin(), amuteste: () => c.mute(), anuleaza_amutirea: () => c.unmute() }[actiune];
      if (!f) throw new Error(`acțiune necunoscută: ${actiune}`);
      await f();
      return { ok: true };
    },
    async grup(actiune, { grup = null, participanti = [], text = '' } = {}) {
      if (actiune === 'creeaza') { const r = await client.createGroup(text, participanti); return { ok: true, id: sid(r && r.gid) }; }
      const g = await chatDupaId(grup);
      if (!g.isGroup) throw new Error(`${grup} nu e un grup`);
      if (actiune === 'adauga') await g.addParticipants(participanti);
      else if (actiune === 'scoate') await g.removeParticipants(participanti);
      else if (actiune === 'subiect') await g.setSubject(text);
      else if (actiune === 'descriere') await g.setDescription(text);
      else if (actiune === 'paraseste') await g.leave();
      else throw new Error(`acțiune necunoscută: ${actiune}`);
      return { ok: true };
    },
    async contactActiune(id, actiune) {
      const c = await client.getContactById(id);
      if (actiune === 'blocheaza') await c.block(); else if (actiune === 'deblocheaza') await c.unblock(); else throw new Error(`acțiune necunoscută: ${actiune}`);
      return { ok: true };
    },
    async cont(actiune, text) {
      if (actiune === 'status') await client.setStatus(text); else if (actiune === 'nume') await client.setDisplayName(text); else throw new Error(`acțiune necunoscută: ${actiune}`);
      return { ok: true };
    },
  };
}

module.exports = { creeaza, chrome, dirProfil, argumenteAsociere, biblioteca, reparaMediaInPagina };
