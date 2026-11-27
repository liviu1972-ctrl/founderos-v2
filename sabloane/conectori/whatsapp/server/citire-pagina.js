// WhatsApp personal: citirea direct din colecțiile WhatsApp Web, pentru adaptorul whatsapp-web.js (client-wwebjs.js).
// De ce: în whatsapp-web.js 1.34.7, pe WhatsApp Web din octombrie 2026, `getChats` cade în pagină cu o eroare internă
// („r”), iar `fetchMessages` la fel pe unele conversații (problemele cunoscute ale bibliotecii). Funcțiile de aici rulează
// în pagină (`page.evaluate`) și folosesc doar colecțiile de bază (`WAWebCollections.Chat`, `chat.msgs`,
// `WAWebChatLoadMessages.loadEarlierMsgs`, pentru contul propriu `WAWebUserPrefsMeUser`), fiecare conversație separat,
// cu erorile întoarse ca diagnostic.
// Fragilitatea: numele modulelor interne ale WhatsApp Web se pot schimba; atunci funcțiile întorc o eroare clară, iar
// `whatsapp.js stare` o arată. Nimic de aici nu scrie în WhatsApp: doar citește ce e deja în pagină sau cere telefonului
// mesajele mai vechi ale unei conversații (ca derularea în sus din WhatsApp Web).
'use strict';

// În pagină: lista conversațiilor, fără statusuri și canale. { lista: [...], erori: [text] }.
/* eslint-disable no-undef */
function conversatii() {
  const C = window.require('WAWebCollections');
  const ser = (k) => { if (k == null) return null; if (typeof k === 'string') return k; if (typeof k._serialized === 'string') return k._serialized; const s = typeof k.toString === 'function' ? k.toString() : ''; return s && s !== '[object Object]' ? s : null; };
  const lista = [];
  const erori = [];
  for (const chat of C.Chat.getModelsArray()) {
    try {
      const id = ser(chat.id);
      if (!id || /@(broadcast|newsletter)$/.test(id)) continue;
      lista.push({
        id,
        nume: chat.formattedTitle || chat.name || (chat.contact && (chat.contact.name || chat.contact.pushname)) || null,
        grup: Boolean(chat.groupMetadata) || /@g\.us$/.test(id),
        necitite: Number(chat.unreadCount) || 0,
        ultimul_ts: Number(chat.t) || null,
        ultimul_text: '',
      });
    } catch (e) {
      erori.push(String((e && e.stack) || e).slice(0, 300));
    }
  }
  return { lista, erori };
}

// În pagină: ultimele `limita` mesaje ale unei conversații; cere telefonului mesajele mai vechi cât lipsesc. Fără
// notificările de sistem. Textul unui mesaj cu fișier e legenda lui (corpul ar fi miniatura). Întoarce și id-ul
// conversației cum îl ține pagina (`conversatie`): mesajele citite de aici sunt ale ei, oricare le-ar fi from/to. O
// conversație pe care pagina n-o are întoarce `{ necunoscuta: true }`, nu o eroare (adaptorul o face eroarea cu cod).
async function mesaje(chatId, limita) {
  const C = window.require('WAWebCollections');
  const wid = window.require('WAWebWidFactory').createWid(chatId);
  const chat = C.Chat.get(wid);
  if (!chat) return { necunoscuta: true };
  const ser = (k) => { if (k == null) return null; if (typeof k === 'string') return k; if (typeof k._serialized === 'string') return k._serialized; const s = typeof k.toString === 'function' ? k.toString() : ''; return s && s !== '[object Object]' ? s : null; };
  let msgs = chat.msgs.getModelsArray();
  let partial = false;
  let inceput = false;
  let eroareIncarcare = null;
  // Diagnosticul, fără conținut: câte erau în memorie, ce a întors prima cerere de mesaje mai vechi.
  const diag = { inMemorie: msgs.length, cereri: 0, primulRezultat: null, functii: [] };
  try { diag.functii = Object.keys(window.require('WAWebChatLoadMessages') || {}).slice(0, 12); } catch { /* nimic */ }
  if (limita > 0 && msgs.length < limita) {
    try {
      const L = window.require('WAWebChatLoadMessages');
      while (msgs.length < limita) {
        const noi = await L.loadEarlierMsgs({ chat });
        diag.cereri++;
        if (diag.primulRezultat === null) diag.primulRezultat = noi == null ? String(noi) : Array.isArray(noi) ? `lista:${noi.length}` : typeof noi;
        if (!noi || !noi.length) {
          // Unele versiuni pun mesajele încărcate direct în conversație, fără să le întoarcă.
          const acum = chat.msgs.getModelsArray();
          if (acum.length > msgs.length) { msgs = acum; continue; }
          inceput = true;
          break;
        }
        msgs = [...noi, ...msgs];
      }
    } catch (e) {
      partial = true;
      eroareIncarcare = String((e && e.stack) || e).slice(0, 300);
    }
  }
  msgs = msgs.filter((m) => m && !m.isNotification).sort((a, b) => (a.t || 0) - (b.t || 0));
  if (limita > 0) msgs = msgs.slice(-limita);
  return {
    conversatie: ser(chat.id),
    partial,
    inceput,
    eroareIncarcare,
    diag,
    mesaje: msgs.map((m) => {
      const cuFisier = Boolean(m.directPath || m.mediaKey || m.isMedia);
      return {
        id: ser(m.id), from: ser(m.from), to: ser(m.to), author: ser(m.author), t: Number(m.t) || 0, fromMe: Boolean(m.id && m.id.fromMe),
        type: m.type || null, text: cuFisier ? m.caption || '' : m.body || '', cuFisier,
        filename: m.filename || null, mimetype: m.mimetype || null, size: Number(m.size) || null,
        isForwarded: Boolean(m.isForwarded), quoted: ser(m.quotedStanzaID), notifyName: m.notifyName || null,
        // Citatul (doar la răspunsuri): cine a scris mesajul citat și ce conținea, cum le știe WhatsApp Web acum.
        quotedParticipant: m.quotedStanzaID ? ser(m.quotedParticipant) : null,
        quotedMsg: m.quotedStanzaID && m.quotedMsg ? { type: m.quotedMsg.type || null, body: m.quotedMsg.body || '', caption: m.quotedMsg.caption || '' } : null,
      };
    }),
  };
}

// În pagină: confirmarea unei trimiteri. Mesajul propriu cel mai nou, de după `dela` (secunde), cu același text (sau cu
// fișier), din conversația în care a plecat. Conversația se caută și cum o știe pagina: la unele conturi, conversația
// cu un număr (`…@c.us`) stă sub alt id (`…@lid`, de exemplu cea cu tine însuți), iar mesajul trimis e acolo.
// Doar citește. { id, conversatie, lid, gasite, ack }: `ack` e starea mesajului găsit (0: ceasul, încă pe calculator;
// 1: la serverul WhatsApp; 2: livrat; 3: citit; negativ: eroare), null dacă nu e găsit.
async function trimisRecent(chatId, text, dela, cuFisier) {
  const C = window.require('WAWebCollections');
  const ser = (k) => { if (k == null) return null; if (typeof k === 'string') return k; if (typeof k._serialized === 'string') return k._serialized; const s = typeof k.toString === 'function' ? k.toString() : ''; return s && s !== '[object Object]' ? s : null; };
  const tinte = new Set([chatId]);
  try { const c = C.Chat.get(window.require('WAWebWidFactory').createWid(chatId)); if (c && c.id) tinte.add(ser(c.id)); } catch { /* doar id-ul dat */ }
  try { const W = window.WWebJS; const c = W && W.getChat ? await W.getChat(chatId, { getAsModel: false }) : null; if (c && c.id) tinte.add(ser(c.id)); } catch { /* doar id-ul dat */ }
  const potrivite = C.Msg.getModelsArray()
    .filter((m) => m && m.id && m.id.fromMe && (Number(m.t) || 0) >= dela && tinte.has(ser(m.id.remote))
      && (cuFisier ? Boolean(m.directPath || m.mediaKey || m.isMedia) && (!text || (m.caption || '') === text) : (m.body || '') === text))
    .sort((a, b) => (Number(b.t) || 0) - (Number(a.t) || 0));
  const ack = potrivite.length && typeof potrivite[0].ack === 'number' ? potrivite[0].ack : null;
  return { id: potrivite.length ? ser(potrivite[0].id) : null, conversatie: potrivite.length ? ser(potrivite[0].id.remote) : null, lid: [...tinte].some((t) => /@lid$/.test(String(t))), gasite: potrivite.length, ack };
}

// În pagină: contul propriu, cu numărul (`…@c.us`) și id-ul `@lid`, dacă îl are. { id, lid } sau null.
function eu() {
  const ser = (k) => { if (k == null) return null; if (typeof k === 'string') return k; if (typeof k._serialized === 'string') return k._serialized; const s = typeof k.toString === 'function' ? k.toString() : ''; return s && s !== '[object Object]' ? s : null; };
  try {
    const U = window.require('WAWebUserPrefsMeUser');
    const pn = (U.getMaybeMePnUser && U.getMaybeMePnUser()) || (U.getMeUser && U.getMeUser()) || null;
    const lid = U.getMaybeMeLidUser ? U.getMaybeMeLidUser() : null;
    return pn || lid ? { id: ser(pn), lid: ser(lid) } : null;
  } catch { return null; }
}
// În pagină: ce știe WhatsApp Web despre câteva contacte (id-uri `@lid` sau `@c.us`): `nume` din agendă, `push` numele de profil,
// `alias` celălalt id al persoanei, dacă pagina îl are pe contact. Un id necunoscut paginii întoarce `{}`; o eroare pe un id
// se întoarce ca `eroare` (scurtă, fără conținut), fără să le oprească pe celelalte.
function contacte(ids) {
  const C = window.require('WAWebCollections');
  const F = window.require('WAWebWidFactory');
  const ser = (k) => { if (k == null) return null; if (typeof k === 'string') return k; if (typeof k._serialized === 'string') return k._serialized; const s = typeof k.toString === 'function' ? k.toString() : ''; return s && s !== '[object Object]' ? s : null; };
  const out = {};
  for (const id of ids) {
    try {
      const c = C.Contact.get(F.createWid(id));
      if (!c) { out[id] = {}; continue; }
      let alias = null;
      try { alias = ser(c.phoneNumber) || ser(c.lid); } catch { /* fără alias */ }
      out[id] = { nume: c.name || null, push: c.pushname || c.notifyName || null, alias: alias && alias !== id ? alias : null };
    } catch (e) {
      out[id] = { eroare: String((e && e.message) || e).slice(0, 100) };
    }
  }
  return out;
}

// În pagină: descărcarea fișierului unui mesaj, direct din colecțiile WhatsApp Web. De ce: în whatsapp-web.js 1.34.7,
// `Message.downloadMedia` cheamă managerul de descărcare fără `mimetype`; WhatsApp Web de acum pune atunci
// `application/octet-stream` și refuză o poză („InvalidMediaFileType”, în pagină minificat „r”), dacă fișierul nu e deja în
// memoria paginii (whatsapp-web.js#201908, PR #201914 deschis; 27 oct. 2026). Managerul mai cere și un obiect de măsurare
// (`downloadQpl`, cu `addAnnotations`/`addPoint`, whatsapp-web.js#5744), fără de care cade cu „reading 'addAnnotations'”.
// Trei căi, pe rând, fiecare cu diagnosticul ei (nume, tip, primele rânduri din stivă, etapa; fără conținut):
//  1. memoria paginii (`WAWebMediaInMemoryBlobCache` după `filehash`, apoi `mediaObject.mediaBlob`), fără rețea;
//  2. managerul de descărcare (`WAWebDownloadManager.downloadAndMaybeDecrypt`), cu `mimetype` și `downloadQpl`;
//  3. descărcarea paginii (`msg.downloadMedia`, ca la apăsarea pe fișier, calea din whatsapp-web.js#201697), apoi memoria.
// Doar citește: nu trimite, nu marchează nimic citit; rețeaua e cea a paginii, spre serverele de fișiere WhatsApp.
// Autonomă (rulează serializată în pagină). { ok, date (base64), tip, nume, via } sau { ok: false, motiv, diag: [text] }.
async function descarca(msgId) {
  const diag = [];
  const cum = (e) => {
    if (e == null) return String(e);
    if (typeof e !== 'object') return `${typeof e}: ${String(e).slice(0, 120)}`;
    const stiva = String(e.stack || '').split('\n').slice(0, 3).map((s) => s.trim()).join(' | ');
    return `${e.name || 'Obiect'}: ${String(e.message != null ? e.message : e).slice(0, 120)}${e.status ? ` [status ${e.status}]` : ''}${stiva ? ` | ${stiva}` : ''}`.slice(0, 400);
  };
  if (typeof msgId !== 'string' || !msgId) return { ok: false, motiv: 'id-ul mesajului lipsește', diag };
  const b64 = (date) => {
    const octeti = date instanceof Uint8Array ? date : new Uint8Array(date);
    let s = '';
    for (let i = 0; i < octeti.length; i += 0x8000) s += String.fromCharCode.apply(null, octeti.subarray(i, i + 0x8000));
    return btoa(s);
  };
  let msg = null;
  try {
    const C = window.require('WAWebCollections');
    msg = C.Msg.get(msgId) || null;
    if (!msg && C.Msg.getMessagesById) {
      const r = await C.Msg.getMessagesById([msgId]);
      msg = (r && r.messages && r.messages[0]) || null;
    }
  } catch (e) { diag.push(`căutarea mesajului: ${cum(e)}`); }
  if (!msg) return { ok: false, motiv: 'mesajul nu e în WhatsApp Web', diag };
  if (!(msg.directPath || msg.mediaKey || msg.isMedia)) return { ok: false, motiv: 'mesajul nu are atașament', diag };
  const etapa = () => (msg.mediaData ? String(msg.mediaData.mediaStage) : 'fără mediaData');
  if (etapa() === 'REUPLOADING') return { ok: false, motiv: 'fișierul a expirat pe server și telefonul îl încarcă din nou; încearcă peste câteva minute', diag };
  // Tipul fișierului: cel din mesaj; doar dacă lipsește, cel obișnuit pentru felul mesajului (managerul refuză un tip gol).
  const TIP_IMPLICIT = { image: 'image/jpeg', sticker: 'image/webp', video: 'video/mp4', gif: 'video/mp4', ptv: 'video/mp4', ptt: 'audio/ogg; codecs=opus', audio: 'audio/ogg; codecs=opus' };
  const tip = msg.mimetype || TIP_IMPLICIT[msg.type] || undefined;
  const rezultat = (date, via) => ({ ok: true, date: b64(date), tip: tip || null, nume: msg.filename || null, via });
  const octetiDin = async (x) => {
    if (!x) return null;
    const blob = typeof x.forceToBlob === 'function' ? await x.forceToBlob() : x;
    if (blob && typeof blob.arrayBuffer === 'function') { const d = await blob.arrayBuffer(); return d && d.byteLength ? d : null; }
    if (blob instanceof ArrayBuffer || ArrayBuffer.isView(blob)) return blob.byteLength ? blob : null;
    return null;
  };
  // Ce are pagina deja în memorie: după `filehash` (cum ține WhatsApp Web fișierele descărcate), apoi blobul obiectului media.
  const dinMemorie = async (cand) => {
    const surse = [];
    try {
      const fh = (msg.mediaObject && msg.mediaObject.filehash) || msg.filehash;
      const cache = window.require('WAWebMediaInMemoryBlobCache').InMemoryMediaBlobCache;
      if (fh && cache && typeof cache.get === 'function') surse.push(['memorie', cache.get(fh)]);
    } catch (e) { diag.push(`memoria paginii (${cand}): ${cum(e)}`); }
    surse.push(['obiect', msg.mediaObject && msg.mediaObject.mediaBlob], ['date', msg.mediaData && msg.mediaData.mediaBlob]);
    for (const [via, x] of surse) {
      try { const d = await octetiDin(x); if (d) return rezultat(d, `${via}-${cand}`); } catch (e) { diag.push(`blobul (${via}, ${cand}): ${cum(e)}`); }
    }
    diag.push(`nimic în memoria paginii ${cand} (etapa ${etapa()})`);
    return null;
  };

  // 1. Memoria paginii, fără rețea.
  const r1 = await dinMemorie('la început');
  if (r1) return r1;

  // 2. Managerul de descărcare, cu tipul fișierului și cu obiectul de măsurare cerut de pagină. Obiectul răspunde la orice
  //    metodă cu el însuși (azi se folosesc `addAnnotations` și `addPoint`; dacă WhatsApp Web adaugă altele, nu mai cade).
  try {
    const M = window.require('WAWebDownloadManager');
    const manager = M.downloadManager || M.default || M;
    if (!manager || typeof manager.downloadAndMaybeDecrypt !== 'function') throw new Error('downloadAndMaybeDecrypt lipsește din WAWebDownloadManager');
    if (!msg.directPath) throw new Error('mesajul nu are directPath');
    const qpl = new Proxy({}, {
      get: (t, p) => {
        if (typeof p === 'symbol' || p === 'then' || p === 'toJSON') return undefined;
        if (p === 'toString' || p === 'valueOf') return () => '[qpl]';
        return function () { return qpl; };
      },
    });
    const date = await manager.downloadAndMaybeDecrypt({
      directPath: msg.directPath, encFilehash: msg.encFilehash, filehash: msg.filehash, mediaKey: msg.mediaKey,
      mediaKeyTimestamp: msg.mediaKeyTimestamp, type: msg.type, mimetype: tip,
      signal: new AbortController().signal, downloadQpl: qpl,
    });
    const d = await octetiDin(date);
    if (d) return rezultat(d, 'manager');
    diag.push('managerul de descărcare nu a întors date');
  } catch (e) {
    if (e && e.status === 404) diag.push('managerul de descărcare: fișierul nu mai e pe server (404; atașament expirat)');
    else diag.push(`managerul de descărcare: ${cum(e)}`);
  }

  // 3. Descărcarea paginii (ca apăsarea pe fișier), apoi din nou memoria.
  try {
    if (typeof msg.downloadMedia !== 'function') throw new Error('msg.downloadMedia lipsește');
    await msg.downloadMedia({ downloadEvenIfExpensive: true, rmrReason: 1, isUserInitiated: true });
  } catch (e) { diag.push(`descărcarea paginii: ${cum(e)}`); }
  const r3 = await dinMemorie('după descărcarea paginii');
  if (r3) return r3;
  return { ok: false, motiv: 'fișierul nu s-a putut descărca din pagină', diag };
}
/* eslint-enable no-undef */

// În Node: citatul unui răspuns, `{ de_la, text }`, sau null când mesajul nu e răspuns. Textul mesajului citat e corpul lui
// doar la mesajele text; la cele cu fișier corpul ar fi miniatura, deci se ia legenda (sau nimic).
const MAX_CITAT = 1000;
function citat(participant, q) {
  if (!participant && !q) return null;
  const text = q ? ((!q.type || q.type === 'chat') ? q.body : q.caption) || '' : null;
  return { de_la: participant || null, text: text == null ? null : String(text).slice(0, MAX_CITAT) };
}

// În Node: forma comună a mesajelor (aceeași ca a clientului simulat). `conversatie`: id-ul conversației din care a fost
// citit mesajul, cum îl ține pagina; fără el, cel din from/to (care la discuțiile ținute sub `@lid` poate fi numărul).
function forma(m, conversatie = null) {
  return {
    id: m.id, conversatie: (typeof conversatie === 'string' && conversatie) || (m.fromMe ? m.to : m.from), ts: m.t, de_la: m.author || m.from, de_la_nume: m.notifyName, eu: m.fromMe,
    tip: m.cuFisier ? 'media' : m.type || 'text', text: m.text || '',
    media: m.cuFisier ? { nume: m.filename || m.type, tip: m.mimetype, octeti: m.size } : null,
    raspuns_la: m.quoted, citat: m.quoted ? citat(m.quotedParticipant, m.quotedMsg) : null, redirectionat: m.isForwarded,
  };
}

// În Node: eroarea „conversația nu e în WhatsApp Web”, recunoscută după cod (`CONVERSATIE_NECUNOSCUTA`), nu după text.
const CONVERSATIE_NECUNOSCUTA = 'conversatie_necunoscuta';
const conversatieNecunoscuta = (chatId) => Object.assign(new Error(`conversatia ${chatId} nu e in WhatsApp Web`), { cod: CONVERSATIE_NECUNOSCUTA });
const esteNecunoscuta = (e) => Boolean(e && e.cod === CONVERSATIE_NECUNOSCUTA);

module.exports = { conversatii, mesaje, contacte, trimisRecent, eu, descarca, forma, citat, conversatieNecunoscuta, esteNecunoscuta, CONVERSATIE_NECUNOSCUTA };
