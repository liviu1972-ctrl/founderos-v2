// WhatsApp personal: clientul simulat, cu aceeași interfață ca adaptorul real (client-wwebjs.js). Folosit în dezvoltare
// și în probele fără cont (A1–A11): conversațiile vin dintr-un fișier JSON, iar orice efect care în WhatsApp ar ieși în
// afară (trimitere, confirmare de citire, prezență, reacție, ștergere) se notează în `efecte`, ca probele să vadă ce s-ar
// fi întâmplat. Nu deschide nicio conexiune. Simularea nu dovedește comportamentul serviciului WhatsApp.
// Fișierul: { eu: { id, nume }, contacte: [{ id, nume, numar }], conversatii: [{ id, nume, grup, participanti,
// necitite, inceput_disponibil (câte mesaje vechi se văd doar la cerere, prin `maiVechi`), mesaje: [{ id, ts, de_la, text, media,
// raspuns_la (id-ul sau „stanza” mesajului citat), citat: { de_la, text } (copia citatului, ca în WhatsApp) }] }],
// defecte: { <operație>: 'eroare' | 'neclar' } }.
// Discuțiile ținute de WhatsApp Web sub `@lid`: conversația are id-ul `…@lid` și `numar` (`…@c.us`), iar mesajele ei cu
// `pe_numar: true` poartă numărul în from/to. Ca la adaptorul real: citirea din pagină (`mesaje`, `maiVechi`) dă fiecărui
// mesaj conversația din care a fost citit, evenimentul (`mesaj`) pe cea din from/to; o conversație pe care „pagina” n-o
// are (de exemplu numărul unei discuții ținute sub `@lid`) dă eroarea cu cod `conversatie_necunoscuta`.
'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');
const { conversatieNecunoscuta } = require('./citire-pagina.js');

function creeaza(sursa) {
  const date = typeof sursa === 'string' ? JSON.parse(fs.readFileSync(sursa, 'utf8')) : JSON.parse(JSON.stringify(sursa || {}));
  const eu = date.eu || { id: '40700000000@c.us', nume: 'Eu' };
  const contacte = new Map((date.contacte || []).map((c) => [c.id, c]));
  const conv = new Map((date.conversatii || []).map((c) => [c.id, { ...c, mesaje: c.mesaje || [] }]));
  const defecte = date.defecte || {};
  const efecte = [];
  const ascultatori = {};
  let stare = 'oprit';
  let id = 0;
  const nouId = () => `sim-${Date.now().toString(36)}-${++id}`;
  const emite = (ev, ...a) => { for (const f of ascultatori[ev] || []) f(...a); };
  const defect = (op) => {
    if (defecte[op] === 'eroare') throw new Error(`eroare simulată la ${op}`);
    if (defecte[op] === 'neclar') throw Object.assign(new Error(`rezultat neclar simulat la ${op}`), { neclar: true });
  };
  // `eveniment`: forma unui `message_create`, cu conversația din from/to (numărul, la mesajele `pe_numar`).
  const forma = (c, m, eveniment = false) => ({
    id: m.id, conversatie: eveniment && m.pe_numar && c.numar ? c.numar : c.id, ts: m.ts, de_la: m.de_la || (m.eu ? eu.id : c.id), de_la_nume: m.de_la_nume || (contacte.get(m.de_la) || {}).nume || null,
    eu: Boolean(m.eu), tip: m.media ? 'media' : 'text', text: m.text || '', media: m.media ? { nume: m.media.nume, tip: m.media.tip, octeti: m.media.octeti } : null,
    raspuns_la: m.raspuns_la || null, citat: m.citat || null, redirectionat: Boolean(m.redirectionat),
  });
  const vizibile = (c) => c.mesaje.slice(Math.min(c.inceput_disponibil || 0, c.mesaje.length));
  const cauta = (msgId) => { for (const c of conv.values()) { const m = c.mesaje.find((x) => x.id === msgId); if (m) return { c, m }; } return null; };
  const cere = (x, ce) => { if (!x) throw new Error(`${ce} nu există`); return x; };
  // Ca în WhatsApp: un mesaj către un contact fără conversație o deschide.
  const conversatia = (chatId) => {
    if (!conv.has(chatId) && contacte.has(chatId)) conv.set(chatId, { id: chatId, nume: contacte.get(chatId).nume, mesaje: [] });
    // conversația cu tine („Message yourself”)
    if (!conv.has(chatId) && chatId === eu.id) conv.set(chatId, { id: chatId, nume: eu.nume, mesaje: [] });
    return conv.get(chatId);
  };

  return {
    tip: 'simulat',
    efecte,
    on(ev, f) { (ascultatori[ev] = ascultatori[ev] || []).push(f); },
    async porneste() {
      if (date.neasociat) { stare = 'neasociat'; emite('stare', stare); return; }
      stare = 'conectat';
      emite('stare', stare);
    },
    async opreste() { stare = 'oprit'; emite('stare', stare); },
    async deconecteaza() { stare = 'neasociat'; efecte.push({ tip: 'deconectare' }); emite('deconectat', 'LOGOUT'); },
    stare: () => stare,
    eu: () => ({ ...eu }),
    async prezentaIndisponibila() { efecte.push({ tip: 'prezenta', valoare: 'indisponibil' }); },
    async conversatii() {
      return [...conv.values()].map((c) => {
        const ult = c.mesaje[c.mesaje.length - 1];
        return { id: c.id, nume: c.nume, grup: Boolean(c.grup), necitite: c.necitite || 0, ultimul_ts: ult ? ult.ts : null, ultimul_text: ult ? ult.text || '' : '' };
      }).sort((a, b) => (b.ultimul_ts || 0) - (a.ultimul_ts || 0));
    },
    // Ca pagina: lista poartă `inceput` când s-au cerut mai multe mesaje decât are conversația și nu mai sunt altele
    // (în simulare, când nu are mesaje vechi văzute doar la cerere).
    async mesaje(chatId, { limita = 50 } = {}) {
      const c = conv.get(chatId);
      if (!c) throw conversatieNecunoscuta(chatId);
      const v = vizibile(c);
      const lista = v.slice(-limita).map((m) => forma(c, m));
      if (v.length < limita && v.length === c.mesaje.length) lista.inceput = true;
      return lista;
    },
    // Istoricul mai vechi: ce are telefonul pentru conversație (în simulare, toate mesajele), cel mult ultimele `limita`;
    // începutul e atins când au încăput toate (ca pagina: a cerut mai multe decât erau).
    async maiVechi(chatId, { limita = 5000 } = {}) {
      const c = conv.get(chatId);
      if (!c) throw conversatieNecunoscuta(chatId);
      return { mesaje: c.mesaje.slice(-limita).map((m) => forma(c, m)), inceputAtins: c.mesaje.length < limita };
    },
    async contact(cid) {
      const c = contacte.get(cid);
      if (c) return { id: c.id, nume: c.nume, numar: c.numar || null, grup: false };
      const g = cere(conv.get(cid), `contactul ${cid}`);
      return { id: g.id, nume: g.nume, grup: Boolean(g.grup), participanti: g.participanti || [] };
    },
    // Numele pentru id-uri de persoane. Un contact din fișier poate avea `lid` (celălalt id al lui) și `pushname`.
    async contacte(ids) {
      return [...new Set(ids)].map((id) => {
        const c = [...contacte.values()].find((x) => x.id === id || x.lid === id);
        if (!c) return { id, nume: null, push: null, alias: null };
        return { id, nume: c.nume || null, push: c.pushname || null, alias: id === c.id ? c.lid || null : c.id };
      });
    },
    async rezolvaDestinatar(catre) {
      const t = String(catre).trim();
      if (conv.has(t)) return { id: t, nume: conv.get(t).nume };
      if (contacte.has(t)) return { id: t, nume: contacte.get(t).nume };
      const cifre = t.replace(/[^\d]/g, '');
      const dupaNumar = [...contacte.values()].find((c) => String(c.numar || '').replace(/[^\d]/g, '') === cifre || c.id.startsWith(`${cifre}@`));
      if (cifre.length >= 8 && dupaNumar) return { id: dupaNumar.id, nume: dupaNumar.nume };
      const dupaNume = [...conv.values()].filter((c) => String(c.nume || '').toLowerCase() === t.toLowerCase());
      if (dupaNume.length === 1) return { id: dupaNume[0].id, nume: dupaNume[0].nume };
      throw new Error(`destinatarul „${catre}” nu e găsit (sau nu e unic); folosește id-ul conversației`);
    },
    async descarcaMedia(msgId) {
      const { m } = cere(cauta(msgId), `mesajul ${msgId}`);
      if (!m.media) throw new Error('mesajul nu are atașament');
      return { nume: m.media.nume, tip: m.media.tip, octeti: m.media.octeti, date: m.media.date || Buffer.from(m.media.text || '').toString('base64') };
    },
    async trimite(chatId, { text = '', atasamente = [], raspunsLa = null } = {}) {
      const c = cere(conversatia(chatId), `conversația ${chatId}`);
      defect('trimite');
      const m = { id: nouId(), ts: Math.floor(Date.now() / 1000), eu: true, text, raspuns_la: raspunsLa, media: atasamente[0] ? { nume: atasamente[0].nume, tip: atasamente[0].tip, octeti: atasamente[0].octeti } : null };
      c.mesaje.push(m);
      efecte.push({ tip: 'trimis', catre: chatId, text, atasamente: atasamente.map((a) => a.nume), raspunsLa });
      emite('mesaj', forma(c, m, true));
      return { id: m.id };
    },
    async redirectioneaza(msgId, chatId) { cere(cauta(msgId), `mesajul ${msgId}`); cere(conversatia(chatId), `conversația ${chatId}`); defect('redirectioneaza'); efecte.push({ tip: 'redirectionat', mesaj: msgId, catre: chatId }); return { ok: true }; },
    async reactioneaza(msgId, emoji) { cere(cauta(msgId), `mesajul ${msgId}`); defect('reactioneaza'); efecte.push({ tip: 'reactie', mesaj: msgId, emoji }); return { ok: true }; },
    async editeaza(msgId, text) { const { m } = cere(cauta(msgId), `mesajul ${msgId}`); if (!m.eu) throw new Error('se pot edita doar mesajele proprii'); defect('editeaza'); m.text = text; efecte.push({ tip: 'editat', mesaj: msgId, text }); emite('editat', msgId, text); return { ok: true }; },
    async sterge(msgId, pentruToti) { cere(cauta(msgId), `mesajul ${msgId}`); defect('sterge'); efecte.push({ tip: 'sters', mesaj: msgId, pentruToti: Boolean(pentruToti) }); emite('sters', msgId); return { ok: true }; },
    async marcheazaCitit(chatId) { const c = cere(conv.get(chatId), `conversația ${chatId}`); c.necitite = 0; efecte.push({ tip: 'citit', conversatie: chatId }); return { ok: true }; },
    async conversatie(chatId, actiune) { cere(conv.get(chatId), `conversația ${chatId}`); efecte.push({ tip: 'conversatie', conversatie: chatId, actiune }); return { ok: true }; },
    async grup(actiune, p) { efecte.push({ tip: 'grup', actiune, ...p }); return { ok: true, id: actiune === 'creeaza' ? `${crypto.randomBytes(5).toString('hex')}@g.us` : undefined }; },
    async contactActiune(cid, actiune) { efecte.push({ tip: 'contact', contact: cid, actiune }); return { ok: true }; },
    async cont(actiune, text) { efecte.push({ tip: 'cont', actiune, text }); return { ok: true }; },
    // Doar pentru probe: un mesaj primit „din afară”.
    primeste(chatId, text, { raspuns_la = null, citat = null } = {}) {
      const c = cere(conv.get(chatId), `conversația ${chatId}`);
      const m = { id: nouId(), ts: Math.floor(Date.now() / 1000), de_la: chatId, text, raspuns_la, citat };
      c.mesaje.push(m);
      emite('mesaj', forma(c, m, true));
      return m.id;
    },
    // Doar pentru probe: un mesaj deja știut, trimis din nou ca eveniment (cum îl dă `message_create`, cu from/to).
    reemite(msgId) {
      const { c, m } = cere(cauta(msgId), `mesajul ${msgId}`);
      emite('mesaj', forma(c, m, true));
    },
  };
}

module.exports = { creeaza };
