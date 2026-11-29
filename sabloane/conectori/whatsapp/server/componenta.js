#!/usr/bin/env node
// WhatsApp personal: componenta, procesul care ține conexiunea WhatsApp a omului pe calculatorul lui. Din v1
// (`packs/tools/whatsapp/componenta.js`). O pornește serverul MCP la prima cerere (modul „la cerere”) sau
// `whatsapp.js asociaza`; se oprește singură după 15 minute fără cereri.
//   node componenta.js [--om <cont>] [--simulat <fișier.json>] [--asociere]
// `--asociere` deschide Chrome-ul bibliotecii vizibil; din 1.2.6 îl folosește doar asocierea simulată, fiindcă cea reală
// se face într-un Chrome simplu (`whatsapp.js asociaza`), iar componenta pornește apoi fără fereastră.
// Ce face:
//  - ține clientul (whatsapp-web.js sau cel simulat) și ascultă pe un canal local, cu o cheie aleatoare scrisă doar în
//    folderul contului (`conexiune.json`);
//  - arhivează mesajele în baza locală, din profilul omului, fără nicio analiză AI;
//  - răspunde la citiri, pregătește operațiile cu efect (blocul de prezentare, pe înțelesul omului; amprenta le leagă) și
//    le execută o singură dată. Acordul omului îl cere aplicația, la `execute_operation` (`trimite-whatsapp`, la
//    „întreabă”); acordurile scrise de frâna din v1 nu se preiau (§15);
//  - ține starea vizibilă (`whatsapp.js stare`), se reconectează controlat și cere reasocierea prin QR când WhatsApp
//    închide sesiunea;
//  - jurnalul (`componenta.log`) are doar evenimente și id-uri, niciun text de mesaj.
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const locuri = require('./locuri.js');
const operatii = require('./operatii.js');
const ipc = require('./ipc.js');
const arhivaLib = require('./arhiva.js');
const pagina = require('./citire-pagina.js');

const VALABILITATE_PREGATITA_MS = 12 * 3600 * 1000;
const MAX_ATASAMENT = 16 * 1024 * 1024;
const MAX_IMAGINE_INAPOI = 3 * 1024 * 1024;
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.txt': 'text/plain', '.md': 'text/markdown', '.csv': 'text/csv', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.zip': 'application/zip' };
// Fișierele care nu se atașează niciodată: chei, acreditări, configurații cu chei, profiluri de browser, baze locale ale
// programului, „cine sunt”. Omul vede oricum numele, mărimea și folderul real al fiecărui atașament în blocul de prezentare.
const CHEI_SECRETE = new RegExp([
  String.raw`(^|[\\/])\.env(\.|$)`, String.raw`\.claude\.json`, String.raw`[\\/]\.claude[\\/]`, String.raw`[\\/]\.ssh[\\/]`, String.raw`[\\/]\.codex[\\/]`,
  String.raw`[\\/]\.aws[\\/]`, String.raw`[\\/]\.azure[\\/]`, String.raw`[\\/]\.gnupg[\\/]`, String.raw`[\\/]\.docker[\\/]`, String.raw`[\\/]\.kube[\\/]`,
  String.raw`\.npmrc$`, String.raw`\.yarnrc`, String.raw`\.pypirc$`, String.raw`\.netrc$`, String.raw`\.git-credentials$`, String.raw`[\\/]\.git[\\/]config$`,
  String.raw`\.mcp\.json$`, String.raw`cine-sunt\.yaml$`, String.raw`[\\/]data[\\/](mecanism|stare)[\\/]`, String.raw`[\\/]hooks-approved[\\/]`,
  String.raw`\.(pem|key|p12|pfx|kdbx|keychain|ovpn|jks|keystore)$`, String.raw`id_(rsa|dsa|ecdsa|ed25519)`, String.raw`credentials`, String.raw`secret`,
  String.raw`[\\/](Google[\\/]Chrome|Microsoft[\\/]Edge|Mozilla[\\/]Firefox|BraveSoftware)[\\/]`, String.raw`[\\/]User Data[\\/]`, String.raw`(Login Data|Cookies)$`,
].join('|'), 'i');

function argumente(argv) {
  const o = { om: locuri.CONT, simulat: null, asociere: false, mod: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--om') o.om = argv[++i];
    else if (a === '--simulat') o.simulat = argv[++i];
    else if (a === '--asociere') o.asociere = true;
    else if (a === '--mod') o.mod = argv[++i];
  }
  return o;
}

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const idNou = () => `wa-${crypto.randomBytes(6).toString('base64').replace(/[^a-z0-9]/gi, '').toLowerCase().padEnd(8, '0').slice(0, 8)}`;

async function porneste({ om = locuri.CONT, simulat = null, asociere = false, mod = null, env = process.env, clientDat = null, laOprire = null } = {}) {
  locuri.verificaOm(om);
  const cai = locuri.aleOmului(om, env);
  const cfg = locuri.config(om, env);
  for (const d of [cai.dir, cai.pregatite, cai.descarcari]) fs.mkdirSync(d, { recursive: true });
  // La pornire: nicio descărcare rămasă (fișierele descărcate sunt doar pentru citirea de atunci).
  for (const d of [cai.descarcari]) for (const f of fs.readdirSync(d)) fs.rmSync(path.join(d, f), { recursive: true, force: true });
  const modul = mod || cfg.mod || 'la-cerere';
  const jurnal = (eveniment, extra = {}) => {
    try { fs.appendFileSync(cai.jurnal, `${JSON.stringify({ ts: new Date().toISOString(), eveniment, ...extra })}\n`); } catch { /* jurnalul nu oprește */ }
  };
  // Clientul simulat (probele) are arhiva lui, în spațiul privat: mesajele inventate nu intră în arhiva reală și nici în backup.
  const arhiva = arhivaLib.deschide(simulat || clientDat ? path.join(cai.dir, 'arhiva-simulata') : cfg.arhiva);
  const client = clientDat || (simulat
    ? require('./client-simulat.js').creeaza(simulat)
    : require('./client-wwebjs.js').creeaza({ om, vizibil: asociere, env }));
  const pornitLa = new Date().toISOString();
  let ultimaActivitate = Date.now();
  let incercari = 0;
  let oprire = null;

  // ---------- Numele contactelor ----------
  // Autorii mesajelor apar uneori doar ca id (`@lid`). După sincronizare, și la scurt timp după un mesaj de la un autor încă
  // fără nume, se cer clientului numele din agendă, numele de profil și celălalt id al persoanei; ce se află intră în arhivă
  // (tabela `contacte`), iar citirile îl folosesc și pentru mesajele vechi. O eroare nu oprește nimic: rămâne id-ul.
  let ceasContacte = null;
  let contacteInCurs = false;
  async function rezolvaContacte() {
    if (contacteInCurs || !conectat() || typeof client.contacte !== 'function') return { cerute: 0 };
    contacteInCurs = true;
    let cerute = 0;
    try {
      const ids = arhiva.deRezolvat();
      for (let i = 0; i < ids.length; i += 100) {
        const bucata = ids.slice(i, i + 100);
        cerute += bucata.length;
        try { arhiva.salveazaContacte(await client.contacte(bucata)); } catch (e) { jurnal('eroare-contacte', { eroare: detaliu(e) }); }
      }
    } finally { contacteInCurs = false; }
    return { cerute };
  }
  function programeazaContacte() {
    if (ceasContacte) return;
    ceasContacte = setTimeout(() => { ceasContacte = null; rezolvaContacte().catch(() => {}); }, 3000);
    ceasContacte.unref();
  }

  // ---------- Arhivarea, din evenimentele clientului ----------
  client.on('mesaj', (m) => {
    try {
      arhiva.salveazaMesaje([m]);
      arhiva.salveazaConversatii([{ id: m.conversatie, ultimul_ts: m.ts }]);
      if (!m.eu && m.de_la) programeazaContacte();
    } catch (e) { jurnal('eroare-arhivare', { mesaj: e.message }); }
  });
  client.on('editat', (id, text) => { try { arhiva.editeaza(id, text); } catch { /* nimic */ } });
  client.on('sters', (id) => { try { if (id) arhiva.marcheazaSters(id); } catch { /* nimic */ } });
  client.on('eveniment', (e) => jurnal('whatsapp', e));
  // Erorile pierdute ale bibliotecii (de exemplu, din pregătirea paginii după autentificare) ajung măcar în jurnal.
  const neprinsa = (e) => jurnal('eroare-neprinsa', { eroare: detaliu(e) });
  if (!clientDat) process.on('unhandledRejection', neprinsa);
  // „conectat” repetat (biblioteca trimite „gata” la fiecare reîncărcare a paginii) nu pornește nimic a doua oară: doar
  // trecerea dintr-o altă stare în „conectat” e o conectare.
  let stareaDinainte = null;
  client.on('stare', (s) => {
    const repetat = s === stareaDinainte;
    stareaDinainte = s;
    if (repetat) return;
    jurnal('stare', { stare: s });
    if (s === 'neasociat') scrieStare({ asociat: false });
    if (s === 'conectat') {
      if (!stareDisc.asociat) scrieStare({ asociat: true, asociat_la: new Date().toISOString() });
      incercari = 0;
      client.prezentaIndisponibila().catch(() => {}); // fără „online” la fiecare conectare (efectul real se verifică la B3)
      sincronizeaza({ adanc: false }).catch((e) => jurnal('eroare-sincronizare', { mesaj: e.message }));
    }
  });
  client.on('deconectat', (motiv) => {
    jurnal('deconectat', { motiv });
    if (client.stare() === 'neasociat') return; // WhatsApp a închis sesiunea: doar omul o reasociază (QR)
    if (incercari >= 5 || oprire) return;
    incercari++;
    setTimeout(() => { client.porneste().catch((e) => jurnal('eroare-reconectare', { mesaj: e.message })); }, Math.min(60000, 5000 * 2 ** incercari));
  });

  const conectat = () => client.stare() === 'conectat';

  // Detaliul unei erori pentru jurnal: tipul, mesajul și primele rânduri ale stivei (fără date din mesaje).
  const detaliu = (e) => `${(e && e.name) || 'Error'}: ${(e && e.message) || e} | ${String((e && e.stack) || '').split('\n').slice(1, 4).map((s) => s.trim()).join(' | ')}`.slice(0, 600);

  // ---------- Starea scrisă pe disc (pachetul 21) ----------
  // `stare.json` din folderul contului: asociat sau nu, și ultima sincronizare (în curs, cu câte din câte; la zi; cu
  // erori, câte). O citește `whatsapp.js stare` și când componenta e oprită. Doar numere, niciun text de mesaj.
  const stareDisc = locuri.citesteJson(path.join(cai.dir, 'stare.json'), {}) || {};
  const scrieStare = (schimbari) => { Object.assign(stareDisc, schimbari, { actualizat: new Date().toISOString() }); try { locuri.scrieJson(path.join(cai.dir, 'stare.json'), stareDisc); } catch { /* starea nu oprește nimic */ } };
  let progres = stareDisc.sincronizare || null;

  // O singură sincronizare odată: la asociere, WhatsApp Web se reîncarcă de câteva ori, iar biblioteca trimite „gata” la
  // fiecare reîncărcare (5 în proba din 12 nov., deci 5 sincronizări paralele ale acelorași conversații). Un apel cât
  // una e în curs primește aceeași promisiune.
  let sincInCurs = null;
  // Prima sincronizare de după pornirea componentei s-a încheiat (la zi sau cu erori pe conversații). Doar pe ea o
  // așteaptă citirile (vezi `asteaptaLaZi`); o sincronizare de mai târziu (la reconectare, cerută, adâncă) nu le ține,
  // ele merg pe ce e deja în arhivă. Dacă prima eșuează de tot (lista conversațiilor), semnul rămâne nepus și eroarea se
  // ține aici: citirile o spun, până când o sincronizare reluată (la reconectare sau `whatsapp.js sincronizeaza`) reușește.
  let primaSincronizareIncheiata = false;
  let eroarePrimaSincronizare = null;
  // Sincronizarea adâncă a unei singure conversații (`whatsapp.js sincronizeaza --adanc --conversatie <id>`) așteaptă
  // sincronizarea în curs, apoi rulează ea: rezultatul celeilalte nu e al ei.
  function sincronizeaza(o = {}) {
    if (sincInCurs && o.adanc && o.conversatie) return sincInCurs.catch(() => {}).then(() => sincronizeaza(o));
    if (sincInCurs) { jurnal('sincronizare-deja-in-curs', {}); return sincInCurs; }
    sincInCurs = (o.adanc && o.conversatie ? sincronizeazaUna(o.conversatie) : sincronizeazaO(o)).finally(() => { sincInCurs = null; ultimaActivitate = Date.now(); });
    return sincInCurs;
  }

  // ---------- Istoricul mai vechi al unei singure conversații ----------
  // Din v1 vine doar sincronizarea adâncă a tuturor conversațiilor (`--adanc`: sute de conversații, până la o oră). Aici,
  // aceeași cerere către pagină (`maiVechi`), pe o singură conversație, sub oricare dintre id-urile ei (cel pe care îl știe
  // pagina): mesajele se salvează ca citite din pagină, iar perioada citită și începutul atins se notează sub id-ul canonic.
  const noteazaCitirea = (conversatie, lista, inceput) => {
    const t = (lista || []).map((m) => m.ts).filter(Boolean);
    if (t.length) arhiva.noteazaSincronizare(arhiva.canonic(conversatie), Math.min(...t), Math.max(...t), inceput);
  };
  async function adancUna(conversatie, { limita = null } = {}) {
    let r = null;
    let necunoscuta = null;
    for (const id of arhiva.iduri(conversatie)) {
      try { r = await client.maiVechi(id, limita ? { limita } : {}); break; } catch (e) {
        if (!pagina.esteNecunoscuta(e)) throw e;
        necunoscuta = e;
      }
    }
    if (!r) throw necunoscuta || pagina.conversatieNecunoscuta(conversatie);
    const noi = arhiva.salveazaMesaje(r.mesaje, { dinPagina: true });
    noteazaCitirea(conversatie, r.mesaje, r.inceputAtins);
    return { noi, citite: r.mesaje.length, inceputAtins: Boolean(r.inceputAtins), partial: Boolean(r.partial) };
  }
  async function sincronizeazaUna(conversatie) {
    if (!conectat()) throw new Error('conexiunea nu e activă');
    const r = await adancUna(conversatie);
    const k = arhiva.canonic(conversatie);
    jurnal('sincronizare', { conversatie: k, adanc: true, noi: r.noi, citite: r.citite, inceput: r.inceputAtins, partial: r.partial });
    return { conversatie: k, adanc: true, mesaje_noi: r.noi, mesaje: arhiva.istoric(conversatie).mesaje, inceput_atins: arhiva.inceputAtins(conversatie), partiale: r.partial ? 1 : 0, erori: 0 };
  }

  // Citirea înapoi în timp (`read_messages` cu `inainte_de`): când arhiva nu are destule mesaje înaintea acelui moment și
  // începutul conversației nu e atins, se cere paginii istoricul mai vechi al conversației, o singură dată pe cerere. Pagina
  // încarcă până are `limita` mesaje în total, deci adâncimea cerută e cât e deja arhivat plus un pas (500, cât dă o
  // cerere). Așteptarea are un termen (`istoric_adanc_secunde`, 45 s): cu așteptarea conexiunii (cel mult 60 s) rămâne
  // sub termenul canalului (120 s, `ipc.js`). Dacă pagina nu termină în termen, citirea răspunde din arhivă, iar ce vine
  // după se salvează oricum (citirea următoare îl găsește). O cerere în curs pentru aceeași conversație nu se dublează.
  const PAS_ADANC = 500;
  const adanciInCurs = new Map();
  async function aduMaiVechi(conversatie, { limita, inainte }) {
    if (arhiva.inceputAtins(conversatie)) return;
    if (arhiva.mesaje(conversatie, { limita, inainte }).length >= limita) return;
    const k = arhiva.canonic(conversatie);
    let lucru = adanciInCurs.get(k);
    if (!lucru) {
      const adancime = arhiva.istoric(conversatie).mesaje + PAS_ADANC;
      lucru = adancUna(conversatie, { limita: adancime })
        .then((r) => { jurnal('istoric-adus', { conversatie: k, adancime, noi: r.noi, inceput: r.inceputAtins, partial: r.partial }); })
        .catch((e) => { jurnal('eroare-istoric-adanc', { conversatie: k, eroare: detaliu(e) }); })
        .finally(() => { adanciInCurs.delete(k); ultimaActivitate = Date.now(); });
      adanciInCurs.set(k, lucru);
    }
    let ceas = null;
    const termen = new Promise((r) => { ceas = setTimeout(r, (cfg.istoric_adanc_secunde || 45) * 1000); });
    await Promise.race([lucru, termen]);
    clearTimeout(ceas);
  }

  // Câte mesaje se cer unei conversații: la prima sincronizare `limita_sincronizare`; la una deja la zi, doar ce e nou
  // (cele din memoria paginii), iar dacă acolo nu se ajunge până la mesajele știute, din nou, cu limita întreagă.
  async function mesajeNoi(c, dinainte) {
    const limita = cfg.limita_sincronizare || 200;
    if (dinainte == null) return client.mesaje(c.id, { limita });
    let m = await client.mesaje(c.id, { limita: 50 });
    const cel = m.map((x) => x.ts).filter(Boolean);
    if (m.length >= 50 && cel.length && Math.min(...cel) > dinainte) m = await client.mesaje(c.id, { limita });
    return m;
  }

  // Conversațiile la zi (ultimul mesaj știut de WhatsApp Web nu e mai nou decât marcajul lor) se sar: așa o
  // sincronizare întreruptă se reia de unde a rămas, iar una nouă aduce doar ce e nou. O conversație care eșuează nu
  // oprește sincronizarea: se notează (id-ul și eroarea, fără conținut). Oprirea componentei o încheie curat: ce n-a
  // apucat rămâne pentru data viitoare, fără erori. Opririle se socotesc recuperate doar dacă toate au mers.
  async function sincronizeazaO({ adanc = false } = {}) {
    if (!conectat()) throw new Error('conexiunea nu e activă');
    eroarePrimaSincronizare = null;
    let lista;
    try { lista = await client.conversatii(); } catch (e) {
      jurnal('eroare-sincronizare', { faza: 'conversatii', eroare: detaliu(e) });
      const err = new Error(`lista conversațiilor din WhatsApp Web a eșuat (${detaliu(e).slice(0, 200)})`);
      if (!primaSincronizareIncheiata) eroarePrimaSincronizare = err.message;
      throw err;
    }
    arhiva.salveazaConversatii(lista);
    const marcaje = arhiva.laZi();
    const deFacut = adanc ? lista : lista.filter((c) => !marcaje.has(c.id) || (c.ultimul_ts || 0) > marcaje.get(c.id));
    progres = { stare: 'in_curs', total: lista.length, la_zi: lista.length - deFacut.length, de_facut: deFacut.length, erori: 0, inceput: new Date().toISOString(), sfarsit: null };
    scrieStare({ sincronizare: progres });
    let noi = 0;
    let partiale = 0;
    let intrerupta = false;
    const erori = [];
    for (const c of deFacut) {
      if (oprire) { intrerupta = true; break; }
      try {
        const r = adanc ? await client.maiVechi(c.id) : { mesaje: await mesajeNoi(c, marcaje.get(c.id)), inceputAtins: false };
        if (r.partial || r.mesaje.partial) partiale++;
        noi += arhiva.salveazaMesaje(r.mesaje, { dinPagina: true });
        const ts = r.mesaje.map((m) => m.ts).filter(Boolean);
        if (ts.length) arhiva.noteazaSincronizare(c.id, Math.min(...ts), Math.max(...ts), r.inceputAtins);
        arhiva.noteazaLaZi(c.id, Math.max(c.ultimul_ts || 0, ...ts));
        progres.la_zi++;
      } catch (e) {
        if (oprire) { intrerupta = true; break; } // Chrome se închide: nu e o eroare a conversației
        erori.push({ conversatie: c.id, eroare: detaliu(e) });
        progres.erori = erori.length;
      }
      ultimaActivitate = Date.now();
      if ((progres.la_zi + erori.length) % 10 === 0) scrieStare({ sincronizare: progres });
    }
    progres.stare = intrerupta ? 'intrerupta' : erori.length ? 'cu_erori' : 'la_zi';
    progres.sfarsit = new Date().toISOString();
    scrieStare({ sincronizare: progres });
    if (!intrerupta) primaSincronizareIncheiata = true;
    if (!erori.length && !intrerupta) arhiva.inchideOpriri(pornitLa, true);
    if (!intrerupta) { try { const c = await rezolvaContacte(); jurnal('contacte', c); } catch (e) { jurnal('eroare-contacte', { eroare: detaliu(e) }); } }
    jurnal('sincronizare', { conversatii: lista.length, de_facut: deFacut.length, la_zi: progres.la_zi, noi, adanc, partiale, erori: erori.length, intrerupta, primaEroare: erori[0] ? erori[0].eroare : null });
    return { conversatii: lista.length, de_facut: deFacut.length, la_zi: progres.la_zi, mesaje_noi: noi, adanc, partiale, erori: erori.length, intrerupta, prima_eroare: erori[0] ? erori[0].eroare.slice(0, 300) : null };
  }

  // ---------- Operațiile pregătite ----------
  const caleOp = (id) => {
    if (!locuri.ID_PREGATITA.test(String(id || ''))) throw new Error(`id de operație nevalid: „${id}”`);
    return path.join(cai.pregatite, `${id}.json`);
  };
  const citesteOp = (id) => {
    const op = locuri.citesteJson(caleOp(id), null);
    if (!op) throw new Error(`operația ${id} nu există`);
    return op;
  };

  // Un atașament: un mesaj din arhivă (id) sau un fișier de pe calculator, cu nume, mărime și amprentă (legată de acord).
  function atasament(x) {
    const m = arhiva.mesaj(x);
    if (m) {
      if (!m.are_media) throw new Error(`mesajul ${x} nu are atașament`);
      const din = `mesajul ${m.eu ? 'tău' : `de la ${operatii.unRand(m.de_la_nume || m.de_la)}`} din ${arhivaLib.zi(m.ts)}`;
      return { sursa: 'mesaj', mesaj: x, din, nume: m.media_nume || 'atașament', octeti: m.media_octeti, tip: m.media_tip };
    }
    // Doar o cale locală, pe un disc, verificată înaintea oricărui acces: o cale de rețea ar face Windows să se
    // autentifice la acea gazdă.
    if (!locuri.caleLocala(x)) throw new Error(`atașamentul „${x}”: dă calea locală întreagă a fișierului (pe un disc) sau id-ul unui mesaj cu atașament`);
    // Calea reală (legăturile, joncțiunile și numele scurte 8.3 rezolvate): verificările și blocul arătat omului o folosesc.
    let abs;
    try { abs = fs.realpathSync.native(path.resolve(String(x))); } catch { throw new Error(`fișierul „${x}” nu există`); }
    for (const p of [path.resolve(String(x)), abs]) {
      if (locuri.inZonaPrivata(p, env)) throw new Error('un fișier din spațiul privat WhatsApp sau din arhivă nu se atașează');
      if (CHEI_SECRETE.test(p)) throw new Error('fișierele cu chei sau configurații personale nu se atașează');
    }
    const st = fs.statSync(abs);
    if (!st.isFile()) throw new Error(`„${x}” nu e un fișier`);
    if (st.size > MAX_ATASAMENT) throw new Error(`„${x}” are peste 16 MB`);
    return { sursa: 'fisier', cale: abs, nume: path.basename(abs), octeti: st.size, tip: MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', sha: sha(fs.readFileSync(abs)) };
  }

  async function numeleTintelor(op) {
    const p = op.parametri;
    const nume = {};
    const dinArhiva = (id) => { const k = arhiva.canonic(id); const c = arhiva.conversatii({ limita: 100000 }).find((x) => x.id === k); return c ? c.nume : null; };
    for (const k of ['catre', 'conversatie', 'grup']) {
      if (!p[k]) continue;
      if (conectat()) {
        const r = await client.rezolvaDestinatar(p[k]);
        p[k] = r.id;
        nume[k] = operatii.numeAfisat(r.nume || dinArhiva(r.id), { eu: r.eu, id: r.id });
      } else if (/@(c\.us|g\.us|lid)$/.test(p[k])) {
        nume[k] = operatii.numeAfisat(dinArhiva(p[k]), { id: p[k] });
      } else {
        throw new Error('conexiunea WhatsApp nu e activă, deci numărul sau numele nu se pot verifica; folosește id-ul conversației sau pornește conexiunea');
      }
    }
    for (const k of ['mesaj', 'raspuns_la']) {
      if (!p[k]) continue;
      const m = arhiva.mesaj(p[k]);
      if (!m) throw new Error(`mesajul ${p[k]} nu e în arhivă`);
      nume[k] = `${m.eu ? 'mesajul tău' : `de la ${operatii.unRand(m.de_la_nume || m.de_la)}`}, ${arhivaLib.zi(m.ts)}: „${operatii.unRand(m.text || m.media_nume || '', 80)}”`;
    }
    return nume;
  }

  async function pregateste(parametri) {
    const op = operatii.verificaPregatire(parametri && typeof parametri === 'object' ? parametri : {});
    op.nume = await numeleTintelor(op);
    op.atasamente = (op.parametri.atasamente || []).map(atasament);
    op.id = idNou();
    op.amprenta = operatii.amprenta({ ...op, nume: { ...op.nume, atasamente: op.atasamente.map((a) => `${a.nume}:${a.octeti}:${a.sha || a.mesaj}`) } });
    op.prezentare = operatii.prezentare(op);
    op.stare = 'pregatita';
    op.creata = new Date().toISOString();
    op.expira = new Date(Date.now() + VALABILITATE_PREGATITA_MS).toISOString();
    locuri.scrieJson(caleOp(op.id), op);
    jurnal('pregatita', { id: op.id, operatie: op.operatie });
    return {
      id: op.id,
      amprenta: op.amprenta,
      prezentare: op.prezentare,
      executa: formaExecutiei(op),
      urmatorul_pas: `Când omul vrea operația, chemi \`execute_operation\` cu exact parametrii din câmpul „executa” (neschimbați): aplicația îi arată operația și îi cere aprobarea, o singură dată. O schimbare cere o operație nouă (\`cancel_operation\` pe aceasta).`,
    };
  }

  // Parametrii apelului `executa`: blocul de prezentare (`aprobare`, primul: fereastra de aprobare arată parametrii în
  // ordine) și id-ul. Parametrii tehnici rămân aici, în operația pregătită, legați de bloc prin amprentă (28 oct. 2026).
  const formaExecutiei = (op) => ({ aprobare: op.prezentare, id: op.id });

  // Două cereri apropiate pentru aceeași operație (două clicuri, două drumuri de aprobare): a doua e refuzată cât prima
  // e în lucru, chiar înainte ca starea „in_curs” să fie scrisă (descărcarea unui atașament durează).
  const inLucru = new Set();
  async function executa(cerere) {
    const id = String(cerere.id || '');
    if (inLucru.has(id)) throw new Error(`operația ${id} e deja în lucru; nu se execută a doua oară`);
    inLucru.add(id);
    try { return await executaO(cerere); } finally { inLucru.delete(id); }
  }

  async function executaO(cerere) {
    const { id } = cerere;
    const cale = caleOp(id);
    const op = citesteOp(id);
    // Integritatea: apelul poartă exact blocul operației (ce a văzut omul când a aprobat) și nimic în plus.
    const { id: _id, aprobare, ...inPlus } = cerere;
    if (aprobare !== op.prezentare || Object.keys(inPlus).length) throw new Error(`apelul nu poartă operația ${id} exact cum a fost pregătită; o schimbare cere o operație nouă`);
    if (op.stare === 'executata') return { id, stare: 'executata', deja: true, rezultat: op.rezultat, mesaj: 'Operația a fost deja executată; nu se repetă.' };
    if (op.stare === 'in_curs' || op.stare === 'neclara') throw new Error(`operația ${id} are un rezultat neclar (${op.stare}); nu se repetă automat. Verifică pe telefon dacă a avut efect; pentru o încercare nouă se pregătește o operație nouă, cu acord nou.`);
    if (op.stare !== 'pregatita') throw new Error(`operația ${id} e ${op.stare}`);
    if (Date.parse(op.expira) < Date.now()) { op.stare = 'expirata'; locuri.scrieJson(cale, op); throw new Error(`operația ${id} a expirat; se pregătește din nou`); }
    if (!conectat()) throw new Error('conexiunea WhatsApp nu e activă');
    const atasamente = [];
    for (const a of op.atasamente || []) {
      if (a.sursa === 'fisier') {
        const buf = fs.readFileSync(a.cale);
        if (sha(buf) !== a.sha) throw new Error(`fișierul ${a.nume} s-a schimbat după acord; se pregătește din nou`);
        atasamente.push({ nume: a.nume, tip: a.tip, octeti: buf.length, date: buf.toString('base64') });
      } else {
        const m = await client.descarcaMedia(a.mesaj);
        atasamente.push({ nume: m.nume, tip: m.tip, octeti: m.octeti, date: m.date });
      }
    }
    op.stare = 'in_curs';
    op.inceputa = new Date().toISOString();
    locuri.scrieJson(cale, op);
    const p = op.parametri;
    let rezultat;
    try {
      switch (op.operatie) {
        case 'trimite': rezultat = await client.trimite(p.catre, { text: p.text || '', atasamente, raspunsLa: p.raspuns_la || null }); break;
        case 'redirectioneaza': rezultat = await client.redirectioneaza(p.mesaj, p.catre); break;
        case 'reactioneaza': rezultat = await client.reactioneaza(p.mesaj, p.emoji); break;
        case 'editeaza': rezultat = await client.editeaza(p.mesaj, p.text); break;
        case 'sterge': rezultat = await client.sterge(p.mesaj, p.pentru_toti); break;
        case 'marcheaza_citit': rezultat = await client.marcheazaCitit(p.conversatie); break;
        case 'conversatie': rezultat = await client.conversatie(p.conversatie, p.actiune); break;
        case 'grup': rezultat = await client.grup(p.actiune, { grup: p.grup, participanti: p.participanti || [], text: p.text || '' }); break;
        case 'contact': rezultat = await client.contactActiune(p.contact, p.actiune); break;
        case 'cont': rezultat = await client.cont(p.actiune, p.text); break;
        default: throw new Error(`operație necunoscută: ${op.operatie}`);
      }
    } catch (e) {
      // Orice eroare în timpul execuției e un rezultat neclar: poate a plecat, poate nu. Nu se reîncearcă.
      op.stare = 'neclara';
      op.eroare = e.message;
      locuri.scrieJson(cale, op);
      arhiva.noteazaExecutata(op, 'neclara', { eroare: e.message });
      jurnal('neclara', { id, operatie: op.operatie });
      throw new Error(`operația ${id} nu are un rezultat sigur (${e.message}); nu se reîncearcă. Verifică pe telefon.`);
    }
    op.stare = 'executata';
    op.executata = new Date().toISOString();
    op.rezultat = rezultat;
    locuri.scrieJson(cale, op);
    arhiva.noteazaExecutata(op, 'executata', rezultat);
    jurnal('executata', { id, operatie: op.operatie });
    return { id, stare: 'executata', rezultat };
  }

  // ---------- Citirile ----------
  // Citirile răspund doar cu arhiva la zi: clientul „conectat” și prima sincronizare de după pornire încheiată. Până
  // atunci așteaptă, cel mult `asteptare_citire_secunde` (60), ca `catre_om`; termenul stă sigur sub cel al canalului
  // dintre server și componentă (120 s, `ipc.js`). La termen depășit, o eroare cu starea și ora până la care e la zi
  // arhiva, nu o listă goală. Componenta deja conectată și sincronizată nu întârzie nimic. Incidentul: seara din 23 nov.,
  // în modul „la cerere”, prima citire a venit cât starea era „porneste” și a primit arhiva veche de o zi, fără niciun
  // semn; conexiunea și sincronizarea au venit 4 secunde după ultima citire. Doar prima sincronizare ține citirile: o
  // sincronizare de mai târziu nu le întârzie (arhiva era la zi înainte de ea). Una primă eșuată de tot dă eroarea ei.
  const arhivaLaZi = () => conectat() && primaSincronizareIncheiata;
  const panaLa = () => { try { const z = arhiva.istoric().pana_la; return z && z !== '–' ? z : 'niciun mesaj'; } catch { return 'necunoscut'; } };
  async function asteaptaLaZi() {
    if (arhivaLaZi()) return;
    const secunde = cfg.asteptare_citire_secunde || 60;
    const limita = Date.now() + secunde * 1000;
    const neasociat = () => ['neasociat', 'asteapta_qr'].includes(String(client.stare()));
    const esuata = () => Boolean(eroarePrimaSincronizare) && !sincInCurs;
    while (!arhivaLaZi() && !neasociat() && !esuata() && !oprire && Date.now() < limita) await new Promise((r) => setTimeout(r, 100));
    if (arhivaLaZi()) return;
    const zi = panaLa();
    if (neasociat()) throw new Error(`WhatsApp nu e asociat pe acest calculator: omul rulează \`whatsapp.js asociaza\`; arhiva e la zi doar până la ${zi}`);
    if (esuata()) throw new Error(`prima sincronizare de după pornire a eșuat: ${eroarePrimaSincronizare}; se reia la reconectare sau cu \`whatsapp.js sincronizeaza\`; arhiva e la zi doar până la ${zi}`);
    if (oprire) throw new Error(`componenta WhatsApp se oprește; arhiva e la zi doar până la ${zi}`);
    if (conectat()) throw new Error(`sincronizarea de după pornire nu s-a încheiat în ${secunde} s${progres && progres.stare === 'in_curs' ? ` (${progres.la_zi} din ${progres.total} conversații)` : ''}; arhiva e la zi doar până la ${zi}`);
    throw new Error(`WhatsApp nu s-a conectat în ${secunde} s (starea: ${client.stare()}); arhiva e la zi doar până la ${zi}`);
  }

  const randMesaj = (m) => ({ id: m.id, ora: arhivaLib.zi(m.ts), de_la: arhiva.autor(m), text: m.text, ...(m.are_media ? { atasament: `${m.media_nume || m.media_tip || 'fișier'}${m.media_octeti ? ` (${m.media_octeti} octeți)` : ''}` } : {}), ...(m.raspuns_la || m.citat_text != null || m.citat_de_la ? { raspuns_la: arhiva.citat(m) } : {}), ...(m.redirectionat ? { redirectionat: true } : {}), ...(m.sters ? { sters: true } : {}), ...(m.editat ? { editat: true } : {}) });
  // Un moment din cerere: secunde, o dată ISO sau ora cum o arată citirile (`ora`, „AAAA-LL-ZZ HH:MM”, în UTC, ca `zi`).
  // Ora citirilor se citește în UTC (`Date.parse` ar lua-o drept oră locală și ar sări ore întregi la mersul înapoi) și cu
  // tot minutul ei: `inainte_de` (pana) până la sfârșitul minutului, `dupa` de la începutul lui. Mesajele din acel minut se
  // pot repeta între două pagini, dar nu se pierd.
  const ts = (x, { pana = false } = {}) => {
    if (x == null) return null;
    const s = String(x).trim();
    if (/^\d+$/.test(s)) return Number(s);
    const ora = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/.exec(s);
    if (ora) { const t = Math.floor(Date.parse(`${ora[1]}T${ora[2]}:00Z`) / 1000); return pana ? t + 60 : t - 1; }
    const t = Date.parse(s);
    if (Number.isNaN(t)) throw new Error(`„${s}” nu e o dată: dă ora cum o arată citirile („AAAA-LL-ZZ HH:MM”), o dată ISO sau secunde`);
    return Math.floor(t / 1000);
  };

  async function atasamentCitit({ mesaj }) {
    let m;
    try { m = await client.descarcaMedia(mesaj); } catch (e) { jurnal('eroare-atasament', { eroare: detaliu(e) }); throw e; }
    const buf = Buffer.from(m.date || '', 'base64');
    if (m.via) jurnal('atasament-descarcat', { cale: String(m.via).slice(0, 60), octeti: buf.length });
    const fisier = path.join(cai.descarcari, `${mesaj.replace(/[^\w.-]/g, '_')}-${path.basename(String(m.nume || 'fisier')).replace(/[^\w.-]/g, '_')}`);
    fs.writeFileSync(fisier, buf);
    const r = { nume: m.nume, tip: m.tip, octeti: buf.length };
    if (/^image\//.test(m.tip || '') && buf.length <= MAX_IMAGINE_INAPOI) r.imagine = m.date;
    else if (/^text\//.test(m.tip || '') && buf.length <= 200000) r.text = buf.toString('utf8');
    else r.nota = 'Fișierul e descărcat doar în spațiul privat WhatsApp; aici se arată doar descrierea lui.';
    return r;
  }

  const ops = {
    stare: () => ({
      // `situatie` întâi: ce e de spus omului (pachetul 21)
      situatie: locuri.situatie(stareDisc, client.stare(), { sincronizat: primaSincronizareIncheiata, eroare: eroarePrimaSincronizare, panaLa: panaLa() }), asociat: Boolean(stareDisc.asociat), sincronizare: progres,
      om, stare: client.stare(), client: client.tip, mod: modul, pornit: pornitLa, eu: client.eu(), arhiva_simulata: Boolean(simulat || clientDat),
      pregatite: fs.readdirSync(cai.pregatite).filter((f) => f.endsWith('.json')).map((f) => locuri.citesteJson(path.join(cai.pregatite, f), {})).filter((o) => o.stare === 'pregatita').length,
      // Execuțiile, fără conținut: câte, pe stare, și ultimele cinci (id, operația, starea, ora).
      executate: (() => {
        const r = arhiva.db.prepare('SELECT id, operatie, stare, executata FROM executate ORDER BY executata DESC').all();
        return { total: r.length, executata: r.filter((x) => x.stare === 'executata').length, neclara: r.filter((x) => x.stare === 'neclara').length, ultimele: r.slice(0, 5) };
      })(),
      arhiva: (({ mesaje, de_la, pana_la, opriri }) => ({ mesaje, de_la, pana_la, opriri_nerecuperate: opriri.filter((o) => !o.recuperata).length }))(arhiva.istoric()),
    }),
    conversatii: async (p) => {
      await asteaptaLaZi();
      const vii = conectat() ? await client.conversatii() : [];
      arhiva.salveazaConversatii(vii);
      const necitite = new Map(vii.map((c) => [c.id, c.necitite]));
      return arhiva.conversatii({ limita: p.limita || 30, cauta: p.cauta || null })
        .map((c) => ({ id: c.id, nume: c.nume, grup: Boolean(c.grup), ultimul: arhivaLib.zi(c.ultimul_ts), necitite: necitite.get(c.id) || 0 }))
        .filter((c) => !p.doar_necitite || c.necitite > 0);
    },
    // Întâi ce e nou în pagină, apoi arhiva. Dacă pagina nu cunoaște id-ul cerut (o discuție ținută sub celălalt id al
    // persoanei), se încearcă aliasul lui; dacă nici așa, eroarea paginii merge în jurnal, iar arhiva se întoarce oricum.
    // Un id pe care nu-l știe nici pagina, nici arhiva (de exemplu scris greșit) rămâne eroare: un rezultat gol ar arăta ca
    // o discuție fără mesaje. Celelalte erori ale paginii rămân erori. Citirea se notează (perioada și, dacă pagina a ajuns
    // acolo, începutul conversației), ca `get_history` să spună adevărul. Cu `inainte_de`, ce lipsește din arhivă se cere
    // paginii (`aduMaiVechi`).
    mesaje: async (p) => {
      await asteaptaLaZi();
      const limita = Math.min(p.limita || 50, 500);
      const inainte = ts(p.inainte_de, { pana: true });
      if (conectat()) {
        let citite = null;
        let necunoscuta = null;
        for (const id of arhiva.iduri(p.conversatie)) {
          try { citite = await client.mesaje(id, { limita }); break; } catch (e) {
            if (!pagina.esteNecunoscuta(e)) throw e;
            necunoscuta = e;
          }
        }
        if (citite) {
          arhiva.salveazaMesaje(citite, { dinPagina: true });
          noteazaCitirea(p.conversatie, citite, citite.inceput);
          if (inainte != null) await aduMaiVechi(p.conversatie, { limita, inainte });
        } else if (necunoscuta) {
          if (!arhiva.istoric(p.conversatie).mesaje) throw necunoscuta;
          jurnal('conversatie-necunoscuta-paginii', { conversatie: p.conversatie, incercate: arhiva.iduri(p.conversatie).length, eroare: necunoscuta.message.slice(0, 200) });
        }
      }
      return arhiva.mesaje(p.conversatie, { limita, inainte, dupa: ts(p.dupa) }).map(randMesaj);
    },
    cauta: async (p) => {
      await asteaptaLaZi();
      return arhiva.cauta(p.text, { conversatie: p.conversatie || null, limita: p.limita || 30 }).map((m) => ({ conversatie: m.conversatie, ...randMesaj(m) }));
    },
    contact: async (p) => {
      await asteaptaLaZi();
      return conectat() ? client.contact(p.id) : (arhiva.conversatii({ limita: 100000 }).find((c) => c.id === p.id) || (() => { throw new Error(`${p.id} nu e în arhivă, iar conexiunea nu e activă`); })());
    },
    atasament: async (p) => { await asteaptaLaZi(); return atasamentCitit(p); },
    istoric: async (p) => { await asteaptaLaZi(); return arhiva.istoric(p.conversatie || null); },
    pregatite: () => fs.readdirSync(cai.pregatite).filter((f) => f.endsWith('.json'))
      .map((f) => locuri.citesteJson(path.join(cai.pregatite, f), {}))
      .filter((o) => o.stare === 'pregatita' && Date.parse(o.expira) > Date.now())
      .map((o) => ({ id: o.id, amprenta: o.amprenta, prezentare: o.prezentare, executa: formaExecutiei(o), expira: o.expira })),
    pregateste,
    anuleaza: ({ id }) => {
      const op = citesteOp(id);
      if (op.stare !== 'pregatita') throw new Error(`operația ${id} e ${op.stare}`);
      op.stare = 'anulata';
      locuri.scrieJson(caleOp(id), op);
      jurnal('anulata', { id });
      return { id, stare: 'anulata' };
    },
    executa,
    // Mesajul către om (§10, „Canalele către om”): îl cere programul, fără model (`catre-om.js`), nu o unealtă MCP. Pleacă
    // doar în conversația omului cu sine: destinatarul e contul însuși, nu vine din cerere. Fără operație pregătită și
    // fără acord: nu iese din casă (§11). Așteaptă conexiunea cel mult un minut și jumătate (pornirea „la cerere”).
    catre_om: async (p) => {
      const text = typeof (p && p.text) === 'string' ? p.text.trim() : '';
      if (!text) throw new Error('lipsește textul');
      if (text.length > 4000) throw new Error('textul are peste 4000 de semne');
      for (let i = 0; i < 450 && !conectat(); i++) await new Promise((r) => setTimeout(r, 200));
      if (!conectat()) throw new Error('conexiunea WhatsApp nu e activă');
      const e = client.eu() || {};
      const eu = e.id || e.lid;
      if (!eu) throw new Error('contul propriu nu se cunoaște încă');
      let r;
      try { r = await client.trimite(eu, { text }); } catch (er) { jurnal('catre-om', { confirmat: false, eroare: String(er.message || er).slice(0, 200) }); throw er; }
      jurnal('catre-om', { confirmat: r && r.confirmat !== false });
      return { id: r && r.id ? r.id : null, catre: 'eu' };
    },
    sincronizeaza: (p) => sincronizeaza({ adanc: Boolean(p.adanc), conversatie: p.conversatie ? String(p.conversatie) : null }),
    opreste: () => { setTimeout(() => opreste('cerere'), 50); return { stare: 'se oprește' }; },
    // Deconectarea: WhatsApp scoate dispozitivul asociat, apoi sesiunea locală se șterge; revenirea cere QR.
    deconecteaza: async () => {
      try { await client.deconecteaza(); } catch (e) { jurnal('eroare-deconectare', { mesaj: e.message }); }
      await opreste('deconectare');
      fs.rmSync(cai.sesiune, { recursive: true, force: true });
      return { stare: 'deconectat', sesiune: 'ștearsă' };
    },
  };

  // Uneltele MCP își verifică parametrii după schema din operatii.js; comenzile interne (`sincronizeaza`,
  // `opreste`) vin doar de la `whatsapp.js`.
  const SCHEME = Object.fromEntries(operatii.UNELTE.map((u) => [u.op, u.parametri]));
  async function trateaza(op, parametri) {
    ultimaActivitate = Date.now();
    if (!Object.hasOwn(ops, op)) throw new Error(`operație necunoscută: ${op}`);
    const p = SCHEME[op] && op !== 'pregateste' ? operatii.verificaParametri(SCHEME[op], parametri, op) : parametri;
    return ops[op](p || {});
  }

  const serv = await ipc.serveste(om, trateaza, { env });
  locuri.scrieJson(cai.conexiune, { canal: serv.canal, cheie: serv.cheie, pid: process.pid, pornit: pornitLa, mod: modul, simulat: Boolean(simulat || clientDat) });
  jurnal('pornita', { mod: modul, client: client.tip, asociere });

  const ceasuri = [];
  ceasuri.push(setInterval(() => { if (conectat()) client.prezentaIndisponibila().catch(() => {}); }, 30 * 60 * 1000));
  if (modul === 'la-cerere') {
    const inactiv = (cfg.inactivitate_minute || 15) * 60 * 1000;
    // Inactivitatea nu se numără cât componenta se conectează (pornirea, încărcarea paginii) sau sincronizează:
    // ceasul pornește din nou după ele (proba pe viu din 12 nov.: cu 3 secunde, se oprea înainte de „conectat”).
    const ocupata = () => sincInCurs || adanciInCurs.size || /^(porneste|autentificat|se_incarca)/.test(String(client.stare()));
    ceasuri.push(setInterval(() => {
      if (ocupata()) { ultimaActivitate = Date.now(); return; }
      if (Date.now() - ultimaActivitate > inactiv) opreste('inactivitate');
    }, Math.min(60 * 1000, Math.max(200, inactiv / 2))));
  }
  for (const c of ceasuri) c.unref();

  async function opreste(motiv) {
    if (oprire) return oprire;
    oprire = (async () => {
      for (const c of ceasuri) clearInterval(c);
      jurnal('oprita', { motiv });
      try { fs.rmSync(cai.conexiune, { force: true }); } catch { /* nimic */ }
      try { arhiva.deschideOprire(new Date().toISOString()); } catch { /* nimic */ }
      try { await serv.inchide(); } catch { /* nimic */ }
      try { await client.opreste(); } catch { /* nimic */ }
      // sincronizarea în curs se încheie curat („întreruptă”, cu progresul scris) înainte să se închidă arhiva
      if (sincInCurs) await Promise.race([sincInCurs.catch(() => {}), new Promise((r) => setTimeout(r, 10000).unref())]);
      try { arhiva.inchide(); } catch { /* nimic */ }
      if (laOprire) laOprire();
    })();
    return oprire;
  }

  client.porneste().catch((e) => jurnal('eroare-pornire', { mesaj: e.message }));
  return { opreste, trateaza, client, arhiva, canal: serv.canal };
}

if (require.main === module) {
  const o = argumente(process.argv.slice(2));
  // Procesul nu ține ocupat folderul din care a fost pornit.
  try { process.chdir(require('node:os').homedir()); } catch { /* rămâne unde e */ }
  porneste({ ...o, laOprire: () => setTimeout(() => process.exit(0), 50) }).then((c) => {
    for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, () => c.opreste('semnal'));
    const verifica = setInterval(() => { if (!fs.existsSync(locuri.aleOmului(o.om).conexiune)) { clearInterval(verifica); c.opreste('conexiune ștearsă'); } }, 1000);
  }).catch((e) => {
    process.stderr.write(`componenta WhatsApp: ${e.message}\n`);
    process.exit(1);
  });
}

module.exports = { porneste, argumente };
