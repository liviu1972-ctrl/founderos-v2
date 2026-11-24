#!/usr/bin/env node
// WhatsApp personal: comanda omului pentru componenta lui. Din v1 (`tools/whatsapp.js`), fără instalare (o face
// `conector.js instaleaza whatsapp`), fără modul „permanent”, pornirea la logare și mutarea din AppData (pachetul 18).
//   node whatsapp.js stare
//   node whatsapp.js asociaza        (Chrome se deschide vizibil; scanezi codul QR din fereastra lui)
//   node whatsapp.js opreste
//   node whatsapp.js sincronizeaza [--adanc]
//   node whatsapp.js sincronizeaza --adanc --conversatie <id>   (tot istoricul unei singure conversații)
//   node whatsapp.js deconecteaza    (scoate dispozitivul din WhatsApp și șterge sesiunea locală)
// Comanda nu citește și nu trimite mesaje: asta o face sesiunea, prin serverul MCP. Nu afișează niciodată codul QR,
// cheia canalului sau conținutul sesiunii.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const locuri = require('./locuri.js');
const ipc = require('./ipc.js');

const OM = locuri.CONT;
const COMPONENTA = path.join(__dirname, 'componenta.js');
const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));

function biblioteca() {
  try { return JSON.parse(fs.readFileSync(path.join(locuri.dirLib(), 'node_modules', 'whatsapp-web.js', 'package.json'), 'utf8')).version; } catch { return null; }
}

function pornesteProces({ asociere = false } = {}) {
  const args = [COMPONENTA, '--om', OM, ...(asociere ? ['--asociere'] : []), ...(process.env.FOUNDEROS_WHATSAPP_SIMULAT ? ['--simulat', process.env.FOUNDEROS_WHATSAPP_SIMULAT] : [])];
  const p = spawn(process.execPath, args, { detached: true, stdio: 'ignore', windowsHide: !asociere });
  p.unref();
}

async function asteaptaPornirea(secunde = 60) {
  for (let i = 0; i < secunde * 2; i++) {
    if (fs.existsSync(locuri.aleOmului(OM).conexiune)) return true;
    await asteapta(500);
  }
  return false;
}

async function stareComponenta() {
  try { return await ipc.cere(OM, 'stare', {}, { timpMs: 15000 }); } catch (e) { return { eroare: e.message }; }
}

async function opresteComponenta() {
  const cai = locuri.aleOmului(OM);
  if (!fs.existsSync(cai.conexiune)) return false;
  try { await ipc.cere(OM, 'opreste', {}, { timpMs: 15000 }); } catch { /* o oprim prin fișier */ }
  for (let i = 0; i < 40 && fs.existsSync(cai.conexiune); i++) await asteapta(250);
  fs.rmSync(cai.conexiune, { force: true }); // componenta urmărește fișierul legăturii: ștergerea lui o oprește
  return true;
}

// Din erori se arată doar tipul și cadrele stivei, nu mesajul: un mesaj de eroare din pagină poate cita un fragment
// de text (v1, verificarea rolului de risc, 26 oct.).
const faraMesaj = (v) => {
  if (typeof v !== 'string') return v;
  const m = /^([^:|]{1,80}):[^|]*(.*)$/s.exec(v);
  return m ? `${m[1]}: …${m[2]}`.slice(0, 200) : '…';
};
const CHEI_EROARE = new Set(['eroare', 'mesaj', 'prima', 'primaEroare', 'motiv']);

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0] || 'stare';
  const cai = locuri.aleOmului(OM);

  if (cmd === 'stare') {
    console.log(`WhatsApp personal (founderOS v2), pe acest calculator, în ${cai.dir}:`);
    console.log(`- biblioteca whatsapp-web.js: ${biblioteca() || `neinstalată (\`conector.js instaleaza whatsapp\`), în ${locuri.dirLib()}`}`);
    // Starea pe înțeles (pachetul 21): din `stare.json`, scris de componentă; fără ea, „neasociat”.
    const disc = locuri.citesteJson(path.join(cai.dir, 'stare.json'), {}) || {};
    const sit = locuri.situatie(disc);
    console.log(`- starea: ${sit.eticheta}. ${sit.text}`);
    let ultimele = [];
    try { ultimele = fs.readFileSync(cai.jurnal, 'utf8').trim().split('\n').slice(-8); } catch { /* fără jurnal */ }
    const arataJurnal = () => {
      if (!ultimele.length) return;
      console.log('- ultimele evenimente:');
      for (const l of ultimele) {
        try {
          const { ts, eveniment, ...rest } = JSON.parse(l);
          for (const k of Object.keys(rest)) if (CHEI_EROARE.has(k)) rest[k] = faraMesaj(rest[k]);
          console.log(`  ${ts} ${eveniment}${Object.keys(rest).length ? ` ${JSON.stringify(rest).slice(0, 300)}` : ''}`);
        } catch { /* rând ilizibil */ }
      }
    };
    if (!fs.existsSync(cai.conexiune)) { console.log('- componenta: oprită (o pornește serverul la prima cerere)'); arataJurnal(); return; }
    const c = await stareComponenta();
    if (c.eroare) { console.log(`- componenta: nu răspunde (${c.eroare})`); return; }
    console.log(`- componenta: pornită (${c.client}, din ${c.pornit}, modul ${c.mod}), conexiunea: ${c.stare}`);
    if (c.situatie && c.situatie.eticheta !== sit.eticheta) console.log(`- acum: ${c.situatie.eticheta}. ${c.situatie.text}`);
    console.log(`- arhivate${c.arhiva_simulata ? ' (arhiva simulată, separată de cea reală)' : ''}: ${c.arhiva.mesaje} mesaje, ${c.arhiva.de_la} → ${c.arhiva.pana_la}; opriri nerecuperate: ${c.arhiva.opriri_nerecuperate}`);
    console.log(`- operații pregătite care așteaptă execuția: ${c.pregatite}`);
    if (c.executate) console.log(`- operații executate: ${c.executate.executata}${c.executate.neclara ? `, cu rezultat neclar: ${c.executate.neclara}` : ''}`);
    arataJurnal();
    return;
  }

  if (cmd === 'asociaza') {
    if (!biblioteca()) throw new Error('biblioteca nu e instalată: `node C:\\founderos\\program\\conector.js instaleaza whatsapp`');
    await opresteComponenta();
    // O sesiune pe care WhatsApp a închis-o (dispozitivul scos din telefon) se șterge întâi: biblioteca n-o poate șterge
    // singură cât Chrome o ține deschisă (EBUSY, proba din 12 nov.), iar asocierea nouă pornește de la un cod QR curat.
    // Arhiva rămâne: sincronizarea de după asociere aduce doar ce lipsește.
    if (!(locuri.citesteJson(path.join(cai.dir, 'stare.json'), {}) || {}).asociat) fs.rmSync(cai.sesiune, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    const pornitLa = new Date().toISOString(); // o sincronizare de dinainte (din stare.json) nu se socotește
    pornesteProces({ asociere: true });
    if (!(await asteaptaPornirea())) throw new Error(`componenta nu a pornit; jurnalul: ${cai.jurnal}`);
    console.log('Se deschide Chrome cu WhatsApp Web. Pe telefon: WhatsApp → Dispozitive asociate → Asociază un dispozitiv, apoi scanezi codul din fereastra Chrome. Aștept până la 5 minute…');
    for (let i = 0; i < 150; i++) {
      await asteapta(2000);
      const c = await stareComponenta();
      if (c.stare === 'conectat') {
        console.log('Asociat. Sincronizez conversațiile; telefonul să rămână pornit și conectat la internet…');
        // Prima sincronizare pornește singură la conectare; aștept să se încheie (starea ei, în `stare.json`), cel mult
        // o oră, cu progresul la jumătate de minut. În 0.1.0 componenta se oprea în mijlocul ei (proba din 12 nov.).
        // Dacă se oprește totuși, se reia de unde a rămas la pornirea următoare.
        let s = null;
        for (let j = 0; j < 1800; j++) {
          await asteapta(2000);
          s = (locuri.citesteJson(path.join(cai.dir, 'stare.json'), {}) || {}).sincronizare;
          if (s && s.sfarsit && s.inceput >= pornitLa && ['la_zi', 'cu_erori'].includes(s.stare)) break;
          if (s && j % 15 === 14) console.log(`  ${s.la_zi} din ${s.total} conversații${s.erori ? `, ${s.erori} cu eroare` : ''}…`);
        }
        await opresteComponenta();
        const sit = locuri.situatie(locuri.citesteJson(path.join(cai.dir, 'stare.json'), {}) || {});
        console.log(`Gata: ${sit.text} Fereastra se închide; de acum componenta pornește singură, fără fereastră, când o cere o sesiune.`);
        return;
      }
    }
    await opresteComponenta();
    throw new Error('asocierea nu s-a încheiat în 5 minute; o reiei cu `whatsapp.js asociaza`');
  }

  if (cmd === 'opreste') {
    console.log((await opresteComponenta()) ? 'Componenta WhatsApp e oprită.' : 'Componenta WhatsApp era deja oprită.');
    return;
  }

  if (cmd === 'sincronizeaza') {
    const adanc = argv.includes('--adanc');
    const i = argv.indexOf('--conversatie');
    const conversatie = i >= 0 ? argv[i + 1] : null;
    if (i >= 0 && (!conversatie || conversatie.startsWith('--'))) throw new Error('după --conversatie vine id-ul conversației (oricare dintre cele două ale persoanei, de exemplu 407…@c.us sau …@lid)');
    if (conversatie && !adanc) throw new Error('--conversatie merge doar cu --adanc: `whatsapp.js sincronizeaza --adanc --conversatie <id>`');
    if (!fs.existsSync(cai.conexiune)) { pornesteProces(); if (!(await asteaptaPornirea())) throw new Error('componenta nu a pornit'); await asteapta(5000); }
    const r = await ipc.cere(OM, 'sincronizeaza', { adanc, ...(conversatie ? { conversatie } : {}) }, { timpMs: 60 * 60 * 1000 });
    if (conversatie) {
      console.log(`Sincronizat în adâncime: conversația ${r.conversatie}, ${r.mesaje_noi} mesaje noi; în arhivă ${r.mesaje} mesaje. ${r.inceput_atins ? 'S-a ajuns la începutul conversației.' : 'Începutul conversației nu e atins încă.'}`);
      if (r.partiale) console.log('- WhatsApp Web n-a putut încărca tot istoricul cerut; ce a venit e în arhivă, iar comanda se poate relua.');
      return;
    }
    console.log(`Sincronizat${r.adanc ? ' în adâncime' : ''}: ${r.conversatii} conversații, ${r.mesaje_noi} mesaje noi în arhivă.`);
    if (r.partiale) console.log(`- ${r.partiale} conversații doar cu mesajele deja încărcate în WhatsApp Web.`);
    if (r.erori) console.log(`- ${r.erori} conversații cu eroare (fără conținut în jurnal).`);
    return;
  }

  if (cmd === 'deconecteaza') {
    if (fs.existsSync(cai.conexiune)) {
      try { await ipc.cere(OM, 'deconecteaza', {}, { timpMs: 60000 }); } catch (e) { console.log(`Componenta nu a confirmat deconectarea (${e.message}); șterg sesiunea locală.`); }
    }
    await opresteComponenta();
    fs.rmSync(cai.sesiune, { recursive: true, force: true });
    console.log('Deconectat: sesiunea locală e ștearsă. Verifică pe telefon (Dispozitive asociate) că dispozitivul a dispărut. Revenirea cere `whatsapp.js asociaza`.');
    return;
  }

  throw new Error(`comandă necunoscută: ${cmd} (stare, asociaza, opreste, sincronizeaza, deconecteaza)`);
}

if (require.main === module) main().catch((e) => { console.error(`whatsapp: ${e.message}`); process.exit(1); });
