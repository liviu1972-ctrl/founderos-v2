// WhatsApp personal: canalul către om (§10, „Canalele către om”; §11, „Mesajul către omul locului nu e acțiune
// externă”). Programul îi scrie omului, fără model: mesajul pleacă în conversația omului cu sine („Message yourself”),
// singura țintă posibilă, fiindcă destinatarul e contul însuși, aflat de componentă, nu dat în cerere. Fără operație
// pregătită și fără acord; trimiterea către oricine altcineva rămâne `prepare_operation` + `execute_operation`, la
// „întreabă”. Componenta oprită pornește la cerere, ca la o unealtă. Telefonul nu sună pentru un mesaj trimis sieși:
// omul îl vede când deschide conversația (fișa, la limite).
//  - `trimite({ text, grabnic, de }, { env })` → `{ unde }`;
//  - `proba`: pentru `pachet.js verifica` (clientul simulat, într-un folder temporar).
// Fără dependențe npm.
'use strict';
const path = require('node:path');
const locuri = require('./locuri.js');
const ipc = require('./ipc.js');

// Textul din conversația cu sine: numele asistentului în față, ca omul să știe cine scrie (mesajul apare ca al lui).
// Îngroșarea din Markdown (`**…**`, cum vine rezultatul unui proces) devine cea a WhatsApp-ului (`*…*`; proba 62a).
const textMesaj = ({ text, grabnic, de }) => `${grabnic ? '*Grabnic.* ' : ''}${de ? `*${String(de).replace(/[*\n]/g, ' ').trim()}:* ` : ''}${String(text).replace(/\*\*([^*\n]+)\*\*/g, '*$1*')}`;

async function laComponenta(op, parametri, env) {
  try { return await ipc.cere(locuri.CONT, op, parametri, { env }); } catch (e) {
    if (e.cod !== 'OPRITA') throw e;
    const { pornesteLaCerere } = require('./server.js');
    if (await pornesteLaCerere(locuri.CONT, env)) return ipc.cere(locuri.CONT, op, parametri, { env });
    throw new Error(`componenta WhatsApp nu a pornit; jurnalul ei: ${locuri.aleOmului(locuri.CONT, env).jurnal}`);
  }
}

async function trimite({ text, grabnic = false, de = null } = {}, { env = process.env } = {}) {
  const t = typeof text === 'string' ? text.trim() : '';
  if (!t) throw Object.assign(new Error('Lipsește textul mesajului.'), { cod: 'validare' });
  // doar textul: destinatarul îl știe componenta (contul însuși)
  await laComponenta('catre_om', { text: textMesaj({ text: t, grabnic, de }) }, env);
  return { unde: 'WhatsApp, în conversația ta cu tine' };
}

const proba = {
  mediu: (dir) => ({ ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(dir, 'profil'), FOUNDEROS_DEPENDENTE: path.join(dir, 'profil', '_lib'),
    FOUNDEROS_WHATSAPP_SIMULAT: path.join(__dirname, '..', 'teste', 'fixtures', 'whatsapp-simulat.json') }),
  // ce a ajuns unde: mesajele proprii din conversația cu sine („om”) și din celelalte conversații („altcineva”)
  async primite(env) {
    const s = await ipc.cere(locuri.CONT, 'stare', {}, { env });
    const eu = s.eu && (s.eu.id || s.eu.lid);
    const r = [];
    for (const c of await ipc.cere(locuri.CONT, 'conversatii', { limita: 200 }, { env })) {
      const m = await ipc.cere(locuri.CONT, 'mesaje', { conversatie: c.id, limita: 200 }, { env }).catch(() => []);
      for (const x of m.filter((y) => y.de_la === 'eu')) r.push({ catre: c.id === eu ? 'om' : 'altcineva', text: x.text });
    }
    return r;
  },
  opreste: (env) => ipc.cere(locuri.CONT, 'opreste', {}, { env }).catch(() => null),
};

module.exports = { trimite, textMesaj, proba };
