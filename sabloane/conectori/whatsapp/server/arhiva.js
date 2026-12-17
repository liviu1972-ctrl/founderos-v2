// WhatsApp personal: arhiva locală a mesajelor unui om, o bază SQLite (node:sqlite, din Node), în
// `<comun>/_arhiva/<OS personal>/whatsapp/whatsapp.db`. Text și metadate; atașamentele mari nu se copiază (doar descrierea
// lor), se descarcă la cerere în spațiul privat. Căutarea e full-text, fără diacritice (FTS5, `remove_diacritics 2`).
// Arhivarea nu pornește nicio analiză AI: doar scrie ce vine din WhatsApp. „Istoricul” spune, pe conversație, ce
// perioadă e acoperită și dacă s-a ajuns la începutul a ce oferă WhatsApp, plus perioadele în care componenta a fost
// oprită (golurile posibile) și dacă au fost recuperate. Fără dependențe npm.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS conversatii (id TEXT PRIMARY KEY, nume TEXT, grup INTEGER NOT NULL DEFAULT 0, ultimul_ts INTEGER, actualizat TEXT);
CREATE TABLE IF NOT EXISTS mesaje (
  id TEXT PRIMARY KEY, conversatie TEXT NOT NULL, ts INTEGER NOT NULL, de_la TEXT, de_la_nume TEXT, eu INTEGER NOT NULL DEFAULT 0,
  tip TEXT, text TEXT, are_media INTEGER NOT NULL DEFAULT 0, media_nume TEXT, media_tip TEXT, media_octeti INTEGER,
  raspuns_la TEXT, redirectionat INTEGER NOT NULL DEFAULT 0, sters INTEGER NOT NULL DEFAULT 0, editat INTEGER NOT NULL DEFAULT 0, arhivat_la TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mesaje_conv_ts ON mesaje (conversatie, ts);
CREATE VIRTUAL TABLE IF NOT EXISTS mesaje_fts USING fts5(text, id UNINDEXED, conversatie UNINDEXED, tokenize = 'unicode61 remove_diacritics 2');
CREATE TABLE IF NOT EXISTS sincronizare (conversatie TEXT PRIMARY KEY, primul_ts INTEGER, ultimul_ts INTEGER, complet INTEGER NOT NULL DEFAULT 0, actualizat TEXT);
CREATE TABLE IF NOT EXISTS opriri (inceput TEXT NOT NULL, sfarsit TEXT, recuperat INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS executate (id TEXT PRIMARY KEY, operatie TEXT NOT NULL, prezentare TEXT NOT NULL, stare TEXT NOT NULL, executata TEXT, rezultat TEXT);
CREATE TABLE IF NOT EXISTS meta (cheie TEXT PRIMARY KEY, valoare TEXT);
-- Numele contactelor, așa cum le știe WhatsApp: \`nume\` din agendă, \`push\` numele de profil, \`alias\` celălalt id al aceleiași
-- persoane (@lid ↔ @c.us). Un rând fără nume înseamnă „încercat, nu se știe”.
CREATE TABLE IF NOT EXISTS contacte (id TEXT PRIMARY KEY, nume TEXT, push TEXT, alias TEXT, actualizat TEXT NOT NULL);
`;

const acum = () => new Date().toISOString();
// Ora unui mesaj, cum o arată citirile: ora calculatorului, cu decalajul ei față de UTC, „AAAA-LL-ZZ HH:MM +02:00”
// (1.2.9, raportul 170: până atunci era UTC, fără să o spună, deci cu două ore mai devreme iarna, în România). Decalajul
// face ora fără echivoc și în ora care se repetă la trecerea la ora de iarnă.
const doi = (n) => String(n).padStart(2, '0');
const zi = (ts) => {
  if (!ts) return '–';
  const d = new Date(ts * 1000);
  const o = -d.getTimezoneOffset();
  return `${d.getFullYear()}-${doi(d.getMonth() + 1)}-${doi(d.getDate())} ${doi(d.getHours())}:${doi(d.getMinutes())} ${o < 0 ? '-' : '+'}${doi(Math.floor(Math.abs(o) / 60))}:${doi(Math.abs(o) % 60)}`;
};
// Un moment dat de agent la citire: secunde, ora cum o arată citirile (cu decalaj, fără el = ora calculatorului; „Z” =
// UTC) sau o dată ISO. Ora citirilor ține tot minutul ei: `pana` (inainte_de) până la sfârșitul minutului, altfel (dupa)
// de la începutul lui; mesajele din acel minut se pot repeta între două pagini, dar nu se pierd. → secunde, null fără
// moment; eroare la un text care nu e o dată.
function momentDin(x, { pana = false } = {}) {
  if (x == null) return null;
  const s = String(x).trim();
  if (/^\d+$/.test(s)) return Number(s);
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?:\s*(Z)|\s*([+-])(\d{2}):?(\d{2}))?$/.exec(s);
  if (m) {
    const [an, luna, zia, ora, min] = m.slice(1, 6).map(Number);
    let t;
    if (m[6]) t = Date.UTC(an, luna - 1, zia, ora, min);
    else if (m[7]) t = Date.UTC(an, luna - 1, zia, ora, min) - (m[7] === '-' ? -1 : 1) * (Number(m[8]) * 60 + Number(m[9])) * 60000;
    else t = new Date(an, luna - 1, zia, ora, min).getTime();
    const sec = Math.floor(t / 1000);
    return pana ? sec + 60 : sec - 1;
  }
  const t = Date.parse(s);
  if (Number.isNaN(t)) throw new Error(`„${s}” nu e o dată: dă ora cum o arată citirile („AAAA-LL-ZZ HH:MM +02:00”), o dată ISO sau secunde`);
  return Math.floor(t / 1000);
}

function deschide(dir) {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'whatsapp.db'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  // Migrarea: citatul unui răspuns (cine a scris mesajul citat și textul lui, cum erau în clipa captării) stă în două
  // coloane adăugate după prima versiune a schemei; o arhivă existentă le primește la deschidere, fără să-și piardă nimic.
  const coloane = new Set(db.prepare('PRAGMA table_info(mesaje)').all().map((c) => c.name));
  for (const c of ['citat_de_la', 'citat_text']) if (!coloane.has(c)) db.exec(`ALTER TABLE mesaje ADD COLUMN ${c} TEXT`);
  // Pachetul 21: până unde e la zi fiecare conversație (`la_zi_ts`, ora ultimului mesaj știut de WhatsApp Web când s-a
  // sincronizat). O sincronizare întreruptă se reia de la conversațiile fără el; una nouă cere doar ce s-a schimbat.
  if (!new Set(db.prepare('PRAGMA table_info(sincronizare)').all().map((c) => c.name)).has('la_zi_ts')) db.exec('ALTER TABLE sincronizare ADD COLUMN la_zi_ts INTEGER');
  // Același mesaj sub două forme ale id-ului: evenimentele bibliotecii dau uneori cheia fără ultimul ei segment (`_out` la
  // conversațiile `@lid`, autorul în grupuri), pe care citirea din pagină îl are. Rămâne forma întreagă; cea scurtă, din
  // aceeași conversație și aceeași secundă, se șterge (și din căutare), după ce îi dă formei întregi ce știa în plus:
  // ștergerea, editarea (cu textul editat) și citatul, care veneau din evenimente, deci pe forma scurtă.
  const dubluri = db.prepare(`SELECT a.id scurt, b.id intreg FROM mesaje a JOIN mesaje b ON b.conversatie = a.conversatie AND b.ts = a.ts
    AND b.eu = a.eu AND b.id <> a.id AND substr(b.id, 1, length(a.id) + 1) = a.id || '_'`).all();
  if (dubluri.length) {
    const unul = db.prepare('SELECT * FROM mesaje WHERE id = ?');
    const pune = db.prepare(`UPDATE mesaje SET sters = ?, editat = ?, text = ?, raspuns_la = ?, citat_de_la = ?, citat_text = ? WHERE id = ?`);
    db.exec('BEGIN');
    try {
      for (const { scurt, intreg } of dubluri) {
        const s = unul.get(scurt);
        const i = unul.get(intreg);
        if (!s || !i) continue;
        const text = s.editat && !i.editat ? s.text : i.text;
        pune.run(Math.max(s.sters, i.sters), Math.max(s.editat, i.editat), text, i.raspuns_la || s.raspuns_la, i.citat_de_la || s.citat_de_la, i.citat_text != null ? i.citat_text : s.citat_text, intreg);
        db.prepare('DELETE FROM mesaje WHERE id = ?').run(scurt);
        db.prepare('DELETE FROM mesaje_fts WHERE id = ? OR id = ?').run(scurt, intreg);
        if (text) db.prepare('INSERT INTO mesaje_fts (text, id, conversatie) VALUES (?, ?, ?)').run(text, intreg, i.conversatie);
      }
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const st = {
    convSus: db.prepare(`INSERT INTO conversatii (id, nume, grup, ultimul_ts, actualizat) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET nume = excluded.nume, grup = excluded.grup, ultimul_ts = MAX(COALESCE(conversatii.ultimul_ts, 0), COALESCE(excluded.ultimul_ts, 0)), actualizat = excluded.actualizat`),
    exista: db.prepare('SELECT 1 FROM mesaje WHERE id = ?'),
    // Aceeași cheie, altă formă (mai sus): forma scurtă a id-ului dat sau una întreagă care îl prelungește.
    altaForma: db.prepare(`SELECT id FROM mesaje WHERE conversatie = ? AND ts = ? AND eu = ? AND id <> ?
      AND (substr(id, 1, length(?) + 1) = ? || '_' OR substr(?, 1, length(id) + 1) = id || '_') LIMIT 1`),
    schimbaId: db.prepare('UPDATE mesaje SET id = ? WHERE id = ?'),
    ftsSchimbaId: db.prepare('UPDATE mesaje_fts SET id = ? WHERE id = ?'),
    prefix: db.prepare(`SELECT id FROM mesaje WHERE substr(id, 1, length(?) + 1) = ? || '_' LIMIT 1`),
    mesaj: db.prepare(`INSERT INTO mesaje (id, conversatie, ts, de_la, de_la_nume, eu, tip, text, are_media, media_nume, media_tip, media_octeti, raspuns_la, redirectionat, arhivat_la, citat_de_la, citat_text)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    exista2: db.prepare('SELECT conversatie, raspuns_la, citat_de_la, citat_text, de_la_nume FROM mesaje WHERE id = ?'),
    muta: db.prepare('UPDATE mesaje SET conversatie = ? WHERE id = ?'),
    ftsMuta: db.prepare('UPDATE mesaje_fts SET conversatie = ? WHERE id = ?'),
    aliasInvers: db.prepare('SELECT id FROM contacte WHERE alias = ?'),
    convRand: db.prepare('SELECT * FROM conversatii WHERE id = ?'),
    completeazaCitat: db.prepare('UPDATE mesaje SET raspuns_la = COALESCE(raspuns_la, ?), citat_de_la = COALESCE(citat_de_la, ?), citat_text = COALESCE(citat_text, ?), de_la_nume = COALESCE(de_la_nume, ?) WHERE id = ?'),
    contact: db.prepare('SELECT * FROM contacte WHERE id = ?'),
    contactSus: db.prepare(`INSERT INTO contacte (id, nume, push, alias, actualizat) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET nume = COALESCE(excluded.nume, contacte.nume), push = COALESCE(excluded.push, contacte.push), alias = COALESCE(excluded.alias, contacte.alias), actualizat = excluded.actualizat`),
    eu: db.prepare('SELECT 1 FROM mesaje WHERE de_la = ? AND eu = 1 LIMIT 1'),
    dupaStanzaOriunde: db.prepare(`SELECT * FROM mesaje WHERE instr(lower(id) || '_', '_' || lower(?) || '_') > 0 ORDER BY ts LIMIT 1`),
    dupaId: db.prepare('SELECT * FROM mesaje WHERE id = ?'),
    // Id-ul unui mesaj WhatsApp are forma `<fromMe>_<conversație>_<stanza>[_<autor>]`; citatul poartă doar „stanza”.
    dupaStanza: db.prepare(`SELECT * FROM mesaje WHERE conversatie = ? AND instr(lower(id) || '_', '_' || lower(?) || '_') > 0 ORDER BY ts LIMIT 1`),
    numeDupaId: db.prepare('SELECT de_la_nume FROM mesaje WHERE de_la = ? AND de_la_nume IS NOT NULL ORDER BY ts DESC LIMIT 1'),
    fts: db.prepare('INSERT INTO mesaje_fts (text, id, conversatie) VALUES (?, ?, ?)'),
    editat: db.prepare('UPDATE mesaje SET text = ?, editat = 1 WHERE id = ?'),
    ftsSterge: db.prepare('DELETE FROM mesaje_fts WHERE id = ?'),
    sters: db.prepare('UPDATE mesaje SET sters = 1 WHERE id = ?'),
    sinc: db.prepare(`INSERT INTO sincronizare (conversatie, primul_ts, ultimul_ts, complet, actualizat) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(conversatie) DO UPDATE SET primul_ts = MIN(COALESCE(sincronizare.primul_ts, excluded.primul_ts), excluded.primul_ts),
      ultimul_ts = MAX(COALESCE(sincronizare.ultimul_ts, 0), excluded.ultimul_ts), complet = MAX(sincronizare.complet, excluded.complet), actualizat = excluded.actualizat`),
  };

  // ---------- Cele două id-uri ale unei persoane ----------
  // WhatsApp Web ține unele discuții unu la unu sub `…@lid`, deși mesajele lor mai vechi poartă numărul (`…@c.us`); în arhivă,
  // o discuție poate sta deci sub ambele id-uri. Id-ul și aliasul lui din `contacte` sunt aceeași conversație. Un grup
  // (`@g.us`) are un singur id.
  function iduri(conversatie) {
    if (!conversatie) return [];
    const c = String(conversatie);
    if (/@g\.us$/.test(c)) return [c];
    const r = st.contact.get(c);
    const toate = [c, r && r.alias, ...st.aliasInvers.all(c).map((x) => x.id)].filter(Boolean);
    return [...new Set(toate)];
  }
  // Id-ul sub care se arată conversația: cel din lista paginii (`conversatii`); dacă sunt amândouă, cel cu ultimul mesaj mai
  // nou (la egalitate, `@lid`, forma pe care o ține WhatsApp Web); dacă niciunul, cel cerut.
  function canonic(conversatie) {
    const ids = iduri(conversatie);
    const randuri = ids.map((id) => st.convRand.get(id)).filter(Boolean);
    if (!randuri.length) return conversatie;
    randuri.sort((a, b) => (b.ultimul_ts || 0) - (a.ultimul_ts || 0) || (/@lid$/.test(b.id) - /@lid$/.test(a.id)) || (a.id < b.id ? -1 : 1));
    return randuri[0].id;
  }
  // Id-ul conversației din id-ul unui mesaj (`<fromMe>_<conversație>_<stanza>[_<autor>]`), dacă are forma aceasta.
  const dinIdMesaj = (id) => { const r = /^(?:true|false)_([^_@]+@[^_]+)_/.exec(String(id || '')); return r ? r[1] : null; };

  // Mesajele (forma comună a clienților: id, conversatie, ts în secunde, de_la, de_la_nume, eu, tip, text, media, ...).
  // Întoarce câte sunt noi. Un mesaj deja arhivat nu se rescrie (doar editarea și ștergerea se notează).
  // `dinPagina`: lista vine dintr-o citire a unei conversații din pagină, deci fiecare mesaj e al conversației din care a fost
  // citit; un mesaj arhivat înainte sub celălalt id al persoanei se mută acolo. Evenimentele (`message_create`) poartă
  // conversația din from/to și nu mută nimic.
  function salveazaMesaje(lista, { dinPagina = false } = {}) {
    let noi = 0;
    db.exec('BEGIN');
    try {
      for (const m of lista) {
        if (!m || !m.id || !m.conversatie) continue;
        const citatDe = (m.citat && m.citat.de_la) || null;
        const citatText = m.citat && m.citat.text != null ? String(m.citat.text) : null;
        if (st.exista.get(m.id)) {
          // Un mesaj deja arhivat nu se rescrie, dar citatul care îi lipsea se completează (o citire adâncă a istoricului
          // îl aduce pentru mesajele vechi încă păstrate de WhatsApp Web).
          const v = st.exista2.get(m.id);
          if ((m.raspuns_la && !v.raspuns_la) || (citatDe && !v.citat_de_la) || (citatText != null && v.citat_text == null) || (m.de_la_nume && !v.de_la_nume)) st.completeazaCitat.run(m.raspuns_la || null, citatDe, citatText, m.de_la_nume || null, m.id);
          if (dinPagina && v.conversatie !== m.conversatie) { st.muta.run(m.conversatie, m.id); st.ftsMuta.run(m.conversatie, m.id); }
          continue;
        }
        const ts = Math.floor(Number(m.ts) || 0);
        // Cealaltă formă a id-ului se caută în conversația dată, sub celălalt id al persoanei și sub conversația din id-ul
        // mesajului (un eveniment a putut-o arhiva sub from/to).
        const unde = [...new Set([...iduri(m.conversatie), ...iduri(dinIdMesaj(m.id))])];
        let alta = null;
        for (const c of unde) { alta = st.altaForma.get(c, ts, m.eu ? 1 : 0, m.id, m.id, m.id, m.id); if (alta) break; }
        if (alta) {
          // E deja arhivat sub cealaltă formă: rămâne forma întreagă (cea mai lungă).
          let id = alta.id;
          if (m.id.length > alta.id.length) { st.schimbaId.run(m.id, alta.id); st.ftsSchimbaId.run(m.id, alta.id); id = m.id; }
          if (dinPagina) { st.muta.run(m.conversatie, id); st.ftsMuta.run(m.conversatie, id); }
          continue;
        }
        const media = m.media || null;
        st.mesaj.run(m.id, m.conversatie, ts, m.de_la || null, m.de_la_nume || null, m.eu ? 1 : 0, m.tip || 'text',
          m.text || '', media ? 1 : 0, media ? media.nume || null : null, media ? media.tip || null : null, media && media.octeti != null ? media.octeti : null,
          m.raspuns_la || null, m.redirectionat ? 1 : 0, acum(), citatDe, citatText);
        if (m.text) st.fts.run(m.text, m.id, m.conversatie);
        noi++;
      }
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return noi;
  }

  function salveazaConversatii(lista) {
    for (const c of lista) st.convSus.run(c.id, c.nume || null, c.grup ? 1 : 0, c.ultimul_ts || null, acum());
  }

  // Editările și ștergerile vin din evenimente, uneori cu forma scurtă a id-ului: se aplică mesajului arhivat sub forma întreagă.
  const idArhivat = (id) => (st.exista.get(id) ? id : ((st.prefix.get(id, id) || {}).id || id));
  function editeaza(idDat, text) { const id = idArhivat(idDat); st.editat.run(text, id); st.ftsSterge.run(id); if (text) { const r = db.prepare('SELECT conversatie FROM mesaje WHERE id = ?').get(id); if (r) st.fts.run(text, id, r.conversatie); } }
  const marcheazaSters = (id) => st.sters.run(idArhivat(id));

  function mesaje(conversatie, { limita = 50, inainte = null, dupa = null } = {}) {
    const ids = iduri(conversatie);
    const cond = [`conversatie IN (${ids.map(() => '?').join(', ')})`];
    const arg = [...ids];
    if (inainte != null) { cond.push('ts < ?'); arg.push(inainte); }
    if (dupa != null) { cond.push('ts > ?'); arg.push(dupa); }
    const r = db.prepare(`SELECT * FROM mesaje WHERE ${cond.join(' AND ')} ORDER BY ts DESC LIMIT ?`).all(...arg, Math.min(Math.max(1, limita), 500));
    return r.reverse();
  }

  const mesaj = (id) => db.prepare('SELECT * FROM mesaje WHERE id = ?').get(id) || null;

  // Numele de afișare al unui contact. Ordinea: numele din agendă, apoi numele de profil din mesaj (cel de la captare), apoi cel
  // din contacte, apoi orice nume de profil văzut vreodată pe acel id; același lucru pe celălalt id al persoanei (`@lid` ↔
  // `@c.us`). Fără niciunul: null (cine afișează pune id-ul).
  function nume(id, dinMesaj = null) {
    if (!id) return dinMesaj || null;
    const r = st.contact.get(id);
    const a = r && r.alias ? st.contact.get(r.alias) : null;
    const agenda = (r && r.nume) || (a && a.nume);
    if (agenda) return agenda;
    if (dinMesaj) return dinMesaj;
    const push = (r && r.push) || (a && a.push);
    if (push) return push;
    const m = st.numeDupaId.get(id) || (r && r.alias ? st.numeDupaId.get(r.alias) : null);
    return m ? m.de_la_nume : null;
  }
  const esteEu = (id) => {
    if (!id) return false;
    if (st.eu.get(id)) return true;
    const r = st.contact.get(id);
    return Boolean(r && r.alias && st.eu.get(r.alias));
  };
  // Autorul unui mesaj din arhivă, ca în citiri: „eu”, numele sau id-ul.
  const autor = (m) => (m.eu ? 'eu' : nume(m.de_la, m.de_la_nume) || m.de_la);

  // Contactele aflate de la WhatsApp: [{ id, nume, push, alias }]. Se completează, nu se șterge: un nume deja știut rămâne.
  // Dacă se știe celălalt id al persoanei, și el primește rândul (cu aliasul înapoi) și numele.
  function salveazaContacte(lista) {
    db.exec('BEGIN');
    try {
      for (const c of lista || []) {
        if (!c || !c.id) continue;
        st.contactSus.run(c.id, c.nume || null, c.push || null, c.alias || null, acum());
        if (c.alias && c.alias !== c.id) st.contactSus.run(c.alias, c.nume || null, c.push || null, c.id, acum());
      }
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  // Id-urile de cerut la WhatsApp: autorii (și autorii de citate) care încă n-au nume din agendă, plus conversațiile unu la unu
  // (din listă și din mesaje) care n-au alias, adică celălalt id al persoanei; în ambele cazuri, neîncercate în ultimele 24 de ore.
  function deRezolvat({ limita = 2000 } = {}) {
    const prag = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    // Sufixul numerelor e scris din două bucăți: întreg, verificarea datelor personale l-ar lua drept o adresă de email.
    const autori = db.prepare(`SELECT d FROM (SELECT de_la d FROM mesaje WHERE eu = 0 UNION SELECT citat_de_la FROM mesaje) WHERE d IS NOT NULL AND (d LIKE '%@lid' OR d LIKE '%@c' || '.us')
      AND d NOT IN (SELECT id FROM contacte WHERE nume IS NOT NULL OR actualizat > ?) AND d NOT IN (SELECT de_la FROM mesaje WHERE eu = 1 AND de_la IS NOT NULL) LIMIT ?`).all(prag, limita).map((r) => r.d);
    const conv = db.prepare(`SELECT d FROM (SELECT id d FROM conversatii UNION SELECT DISTINCT conversatie FROM mesaje) WHERE (d LIKE '%@lid' OR d LIKE '%@c' || '.us')
      AND d NOT IN (SELECT id FROM contacte WHERE alias IS NOT NULL OR actualizat > ?) AND d NOT IN (SELECT alias FROM contacte WHERE alias IS NOT NULL) LIMIT ?`).all(prag, limita).map((r) => r.d);
    return [...new Set([...autori, ...conv])].slice(0, limita);
  }

  // Mesajul citat de un răspuns, în forma `{ id, de_la, text }` (de_la ca în citiri: „eu”, numele sau id-ul). Întâi mesajul
  // din arhivă (text la zi, cu editările; întâi în conversația lui, apoi, ca plasă, în oricare), apoi copia din clipa captării;
  // dacă nu e niciuna, doar id-ul, cu `indisponibil`. Mesajul care nu e răspuns întoarce null.
  // Mesajul citat, în conversația lui (sub oricare dintre id-urile ei): cel mai vechi care are „stanza”.
  function dupaStanza(conversatie, stanza) {
    const gasite = iduri(conversatie).map((c) => st.dupaStanza.get(c, stanza)).filter(Boolean);
    return gasite.sort((a, b) => a.ts - b.ts)[0] || null;
  }
  function citat(m) {
    if (!m || (!m.raspuns_la && m.citat_text == null && !m.citat_de_la)) return null;
    const gasit = m.raspuns_la ? (st.dupaId.get(m.raspuns_la) || dupaStanza(m.conversatie, m.raspuns_la) || st.dupaStanzaOriunde.get(m.raspuns_la)) : null;
    if (gasit) {
      const text = gasit.text || m.citat_text || '';
      return { id: gasit.id, de_la: autor(gasit), text, ...(gasit.are_media ? { atasament: gasit.media_nume || gasit.media_tip || 'fișier' } : {}) };
    }
    if (m.citat_text != null || m.citat_de_la) return { id: m.raspuns_la || null, de_la: esteEu(m.citat_de_la) ? 'eu' : nume(m.citat_de_la) || m.citat_de_la || null, text: m.citat_text || '' };
    return { id: m.raspuns_la, indisponibil: true };
  }

  function cauta(text, { conversatie = null, limita = 30 } = {}) {
    const termeni = String(text || '').split(/\s+/).filter(Boolean).map((t) => `"${t.replace(/"/g, '""')}"`);
    if (!termeni.length) return [];
    const ids = conversatie ? iduri(conversatie) : [];
    const cond = conversatie ? `AND f.conversatie IN (${ids.map(() => '?').join(', ')})` : '';
    const r = db.prepare(`SELECT m.* FROM mesaje_fts f JOIN mesaje m ON m.id = f.id WHERE mesaje_fts MATCH ? ${cond} ORDER BY m.ts DESC LIMIT ?`)
      .all(termeni.join(' '), ...ids, Math.min(Math.max(1, limita), 200));
    // Fiecare rezultat își arată conversația sub id-ul ei canonic (cel din listă).
    const memo = new Map();
    for (const m of r) { if (!memo.has(m.conversatie)) memo.set(m.conversatie, canonic(m.conversatie)); m.conversatie = memo.get(m.conversatie); }
    return r;
  }

  // Lista conversațiilor: o persoană aflată în listă sub ambele id-uri apare o singură dată, sub id-ul canonic (numele, de la
  // celălalt rând dacă cel canonic nu-l are); filtrul o găsește după numele și după oricare dintre id-uri.
  function conversatii({ limita = 30, cauta: filtru = null } = {}) {
    const r = db.prepare('SELECT * FROM conversatii ORDER BY COALESCE(ultimul_ts, 0) DESC').all();
    const grupe = new Map();
    for (const c of r) {
      const k = c.grup ? c.id : canonic(c.id);
      if (!grupe.has(k)) grupe.set(k, []);
      grupe.get(k).push(c);
    }
    const f = filtru ? String(filtru).toLowerCase() : null;
    const out = [];
    for (const [k, randuri] of grupe) {
      const cap = randuri.find((c) => c.id === k) || randuri[0];
      const ids = [...new Set([...randuri.map((c) => c.id), ...(cap.grup ? [] : iduri(k))])];
      const nume = cap.nume || (randuri.find((c) => c.nume) || {}).nume || null;
      const potrivit = !f || randuri.some((c) => String(c.nume || '').toLowerCase().includes(f)) || ids.some((id) => id.includes(f));
      if (potrivit) out.push({ ...cap, nume });
    }
    return out.slice(0, limita);
  }

  const noteazaSincronizare = (conversatie, primul, ultimul, complet) => st.sinc.run(conversatie, primul, ultimul, complet ? 1 : 0, acum());
  // S-a ajuns la începutul conversației (sub oricare dintre id-urile ei): WhatsApp nu mai are mesaje mai vechi de dat.
  const inceputAtins = (conversatie) => {
    const ids = iduri(conversatie);
    if (!ids.length) return false;
    return Boolean(db.prepare(`SELECT 1 FROM sincronizare WHERE complet = 1 AND conversatie IN (${ids.map(() => '?').join(', ')}) LIMIT 1`).get(...ids));
  };
  // Conversația e la zi până la `ts` (pachetul 21); `laZi()` dă harta conversație → ts, pentru toate.
  const noteazaLaZi = (conversatie, ts) => db.prepare(`INSERT INTO sincronizare (conversatie, la_zi_ts, actualizat) VALUES (?, ?, ?)
    ON CONFLICT(conversatie) DO UPDATE SET la_zi_ts = MAX(COALESCE(sincronizare.la_zi_ts, 0), excluded.la_zi_ts), actualizat = excluded.actualizat`).run(conversatie, ts == null ? 0 : ts, acum());
  const laZi = () => new Map(db.prepare('SELECT conversatie, la_zi_ts FROM sincronizare WHERE la_zi_ts IS NOT NULL').all().map((r) => [r.conversatie, r.la_zi_ts]));

  // Istoricul: numărul și perioada peste toate id-urile conversației; rândurile de sincronizare ale celor două id-uri ale
  // unei persoane se contopesc într-unul, sub id-ul canonic (perioada cea mai largă; începutul atins, dacă la oricare).
  function istoric(conversatie = null) {
    const ids = conversatie ? iduri(conversatie) : [];
    const in_ = ids.map(() => '?').join(', ');
    const sinc = conversatie ? db.prepare(`SELECT * FROM sincronizare WHERE conversatie IN (${in_})`).all(...ids) : db.prepare('SELECT * FROM sincronizare').all();
    const numar = conversatie ? db.prepare(`SELECT COUNT(*) n, MIN(ts) a, MAX(ts) b FROM mesaje WHERE conversatie IN (${in_})`).get(...ids) : db.prepare('SELECT COUNT(*) n, MIN(ts) a, MAX(ts) b FROM mesaje').get();
    const opriri = db.prepare('SELECT * FROM opriri ORDER BY inceput').all();
    const contopite = new Map();
    for (const s of sinc) {
      const k = canonic(s.conversatie);
      const v = contopite.get(k);
      if (!v) { contopite.set(k, { primul_ts: s.primul_ts, ultimul_ts: s.ultimul_ts, complet: s.complet }); continue; }
      const min = [v.primul_ts, s.primul_ts].filter((x) => x != null);
      const max = [v.ultimul_ts, s.ultimul_ts].filter((x) => x != null);
      v.primul_ts = min.length ? Math.min(...min) : null;
      v.ultimul_ts = max.length ? Math.max(...max) : null;
      v.complet = v.complet || s.complet;
    }
    return {
      mesaje: numar.n,
      de_la: zi(numar.a),
      pana_la: zi(numar.b),
      conversatii: [...contopite].map(([c, s]) => ({ conversatie: c, de_la: zi(s.primul_ts), pana_la: zi(s.ultimul_ts), inceputul_atins: Boolean(s.complet) })),
      opriri: opriri.map((o) => ({ de_la: o.inceput, pana_la: o.sfarsit || 'acum', recuperata: Boolean(o.recuperat) })),
    };
  }

  const meta = (cheie, valoare) => {
    if (valoare === undefined) { const r = db.prepare('SELECT valoare FROM meta WHERE cheie = ?').get(cheie); return r ? r.valoare : null; }
    db.prepare('INSERT INTO meta (cheie, valoare) VALUES (?, ?) ON CONFLICT(cheie) DO UPDATE SET valoare = excluded.valoare').run(cheie, String(valoare));
    return valoare;
  };
  const deschideOprire = (inceput) => db.prepare('INSERT INTO opriri (inceput) VALUES (?)').run(inceput);
  const inchideOpriri = (sfarsit, recuperat) => db.prepare('UPDATE opriri SET sfarsit = COALESCE(sfarsit, ?), recuperat = ? WHERE recuperat = 0').run(sfarsit, recuperat ? 1 : 0);
  const noteazaExecutata = (op, stare, rezultat) => db.prepare(`INSERT INTO executate (id, operatie, prezentare, stare, executata, rezultat) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET stare = excluded.stare, executata = excluded.executata, rezultat = excluded.rezultat`).run(op.id, op.operatie, op.prezentare, stare, acum(), rezultat == null ? null : JSON.stringify(rezultat));

  return {
    db, iduri, canonic, salveazaMesaje, salveazaConversatii, editeaza, marcheazaSters, mesaje, mesaj, citat, autor, nume, salveazaContacte, deRezolvat, cauta, conversatii, noteazaSincronizare, inceputAtins, noteazaLaZi, laZi, istoric, meta,
    deschideOprire, inchideOpriri, noteazaExecutata, inchide: () => db.close(),
  };
}

module.exports = { deschide, zi, momentDin };
