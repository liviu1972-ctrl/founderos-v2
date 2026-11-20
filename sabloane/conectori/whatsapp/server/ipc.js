// WhatsApp personal: legătura locală dintre componentă (procesul care ține sesiunea) și clienții ei (serverul MCP,
// comanda `whatsapp.js`). Din v1 (`tools/lib/whatsapp-ipc.js`), neschimbată. O țeavă Windows cu nume aleator (un socket în spațiul privat, în rest), mesaje JSON pe rânduri
// și o cheie aleatoare, ambele scrise doar în `conexiune.json`, în folderul contului din profilul omului. Fără
// cheie, componenta nu răspunde la nimic. Fără dependențe npm.
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const locuri = require('./locuri.js');

const MAX_MESAJ = 8 * 1024 * 1024;
const egal = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Serverul componentei. `trateaza(op, parametri)` întoarce rezultatul sau aruncă. Întoarce { server, canal, cheie, inchide }.
function serveste(om, trateaza, { env = process.env } = {}) {
  const aleator = crypto.randomBytes(8).toString('hex');
  const cheie = crypto.randomBytes(24).toString('hex');
  const canal = locuri.numeCanal(om, aleator, env);
  const server = net.createServer((sock) => {
    let tampon = '';
    sock.setEncoding('utf8');
    sock.on('data', (bucata) => {
      tampon += bucata;
      if (tampon.length > MAX_MESAJ) { sock.destroy(); return; }
      let i;
      while ((i = tampon.indexOf('\n')) >= 0) {
        const linie = tampon.slice(0, i);
        tampon = tampon.slice(i + 1);
        if (!linie.trim()) continue;
        let m;
        try { m = JSON.parse(linie); } catch { sock.end(`${JSON.stringify({ ok: false, eroare: 'JSON invalid' })}\n`); return; }
        if (!m || !egal(m.cheie || '', cheie)) { sock.end(`${JSON.stringify({ id: m && m.id, ok: false, eroare: 'cheie greșită' })}\n`); return; }
        Promise.resolve()
          .then(() => trateaza(String(m.op || ''), m.parametri || {}))
          .then((rezultat) => sock.write(`${JSON.stringify({ id: m.id, ok: true, rezultat })}\n`))
          .catch((e) => sock.write(`${JSON.stringify({ id: m.id, ok: false, eroare: String((e && e.message) || e) })}\n`));
      }
    });
    sock.on('error', () => {});
  });
  if (process.platform !== 'win32') { try { fs.rmSync(canal, { force: true }); } catch { /* nimic */ } }
  return new Promise((rezolva, respinge) => {
    server.once('error', respinge);
    server.listen(canal, () => {
      if (process.platform !== 'win32') { try { fs.chmodSync(canal, 0o600); } catch { /* nimic */ } }
      rezolva({ server, canal, cheie, inchide: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

// O cerere către componenta omului. Aruncă dacă nu e pornită sau dacă răspunde cu eroare. `conexiune`: alt fișier al
// legăturii (al unei componente pornite din locul vechi al spațiului privat; `whatsapp.js muta-spatiul` o oprește așa).
function cere(om, op, parametri = {}, { env = process.env, timpMs = 120000, conexiune = null } = {}) {
  const con = locuri.citesteJson(conexiune || locuri.aleOmului(om, env).conexiune, null);
  if (!con || !con.canal || !con.cheie) return Promise.reject(Object.assign(new Error('componenta WhatsApp nu e pornită pe acest calculator'), { cod: 'OPRITA' }));
  return new Promise((rezolva, respinge) => {
    const sock = net.connect(con.canal);
    let tampon = '';
    const ceas = setTimeout(() => { sock.destroy(); respinge(Object.assign(new Error('componenta WhatsApp nu a răspuns la timp'), { cod: 'TIMP' })); }, timpMs);
    sock.setEncoding('utf8');
    sock.on('connect', () => sock.write(`${JSON.stringify({ id: 1, cheie: con.cheie, op, parametri })}\n`));
    sock.on('data', (b) => {
      tampon += b;
      const i = tampon.indexOf('\n');
      if (i < 0) return;
      clearTimeout(ceas);
      sock.end();
      let r;
      try { r = JSON.parse(tampon.slice(0, i)); } catch { respinge(new Error('răspuns ilizibil de la componentă')); return; }
      if (r.ok) rezolva(r.rezultat);
      else respinge(new Error(r.eroare || 'eroare necunoscută'));
    });
    sock.on('error', (e) => {
      clearTimeout(ceas);
      respinge(Object.assign(new Error(`componenta WhatsApp nu răspunde (${e.code || e.message})`), { cod: 'OPRITA' }));
    });
  });
}

module.exports = { serveste, cere };
