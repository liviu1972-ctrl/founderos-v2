#!/usr/bin/env node
// Serverul MCP al conectorului „whatsapp” (WhatsApp personal): MCP pe stdio, câte un mesaj JSON pe rând, doar cu Node.
// Din v1 (`packs/tools/whatsapp/mcp/server.js`), cu uneltele în engleză, verb_substantiv (pachetul 18). Serverul nu ține
// sesiunea și nu decide drepturile: fiecare cerere merge la componenta omului (procesul care ține conexiunea), pe canalul
// ei local; drepturile le aplică aplicația, după `drepturi.yaml` al omului (`execute_operation` e `trimite-whatsapp`).
// Modul „la cerere”: dacă componenta e oprită, serverul o pornește; ea se oprește singură după 15 minute fără cereri.
// Biblioteca (whatsapp-web.js) n-o încarcă serverul, ci componenta: `tools/list` merge și fără ea.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const operatii = require('./operatii.js');
const ipc = require('./ipc.js');
const locuri = require('./locuri.js');

const TIP_SCHEMA = { s: { type: 'string' }, b: { type: 'boolean' }, a: { type: 'array', items: { type: 'string' } }, n: { type: 'integer', minimum: 1 } };

function schema(parametri) {
  const properties = {};
  const required = [];
  for (const [k, t] of Object.entries(parametri)) {
    properties[k] = TIP_SCHEMA[t.replace('!', '')];
    if (t.endsWith('!')) required.push(k);
  }
  return { type: 'object', properties, ...(required.length ? { required } : {}), additionalProperties: false };
}

const DESCRIERI_EXTRA = {
  read_messages: ' Înapoi în timp: `inainte_de` cu ora celui mai vechi mesaj primit, câte cel mult 500 pe cerere (mesajele din acel minut pot reveni). Mesajele mai vechi pe care arhiva nu le are se aduc singure din WhatsApp, cu conexiunea pornită; `get_history` spune dacă s-a ajuns la începutul conversației.',
  prepare_operation: ` Operațiile: ${Object.entries(operatii.OPERATII).map(([k, v]) => `${k} (${v.ce}${v.actiuni ? `; acțiuni: ${v.actiuni.join(', ')}` : ''})`).join('; ')}. Pentru „trimite”: catre (numărul, numele unic sau id-ul conversației), text, raspuns_la (id-ul mesajului citat). Atașamentele, redirecționarea și blocarea nu se oferă: sunt stricate în biblioteca de acum.`,
};
const UNELTE = operatii.UNELTE.map((u) => ({ name: u.nume, description: u.ce + (DESCRIERI_EXTRA[u.nume] || ''), inputSchema: schema(u.parametri) }));
const OP = Object.fromEntries(operatii.UNELTE.map((u) => [u.nume, u.op]));

const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));

// Componenta, pornită de server, separat de el (rămâne după ce sesiunea se închide, până la inactivitate).
// Cât omul asociază (1.2.7: fereastra Chrome cu codul e deschisă pe profilul sesiunii), componenta nu pornește: ar
// deschide același profil și ar strica asocierea. Cererea primește o eroare pe înțeles, fără să aștepte.
async function pornesteLaCerere(om, env) {
  const a = locuri.asociereInCurs(om, env);
  if (a) throw Object.assign(new Error(`WhatsApp se asociază acum pe acest calculator (fereastra cu codul e deschisă din ${locuri.ora(a.inceput)}). Reîncearcă după ce omul scanează codul și închide fereastra.`), { cod: 'ASOCIERE' });
  // `FOUNDEROS_WHATSAPP_SIMULAT`: doar în teste, clientul simulat în locul celui real
  const simulat = env.FOUNDEROS_WHATSAPP_SIMULAT ? ['--simulat', env.FOUNDEROS_WHATSAPP_SIMULAT] : [];
  const p = spawn(process.execPath, [path.join(__dirname, 'componenta.js'), '--om', om, ...simulat], { detached: true, stdio: 'ignore', windowsHide: true, env });
  p.unref();
  for (let i = 0; i < 60; i++) {
    await asteapta(1000);
    if (fs.existsSync(locuri.aleOmului(om, env).conexiune)) return true;
  }
  return false;
}

function text(rezultat, op) {
  if (op === 'pregateste' && rezultat && rezultat.prezentare) {
    return `Operația e pregătită, NU executată.\n\n\`\`\`\n${rezultat.prezentare}\n\`\`\`\n\nParametrii pentru \`execute_operation\` (neschimbați):\n\`\`\`json\n${JSON.stringify(rezultat.executa)}\n\`\`\`\n\n${rezultat.urmatorul_pas}`;
  }
  if (op === 'pregatite' && Array.isArray(rezultat)) {
    if (!rezultat.length) return 'Nicio operație pregătită nu așteaptă execuția.';
    return rezultat.map((o) => `\`\`\`\n${o.prezentare}\n\`\`\`\nParametrii pentru \`execute_operation\`: \`${JSON.stringify(o.executa)}\` (expiră ${o.expira})`).join('\n\n');
  }
  return JSON.stringify(rezultat, null, 2);
}

async function apeleaza(nume, argumente, { env = process.env, om = locuri.CONT, laCerere = pornesteLaCerere } = {}) {
  const op = OP[nume];
  if (!op) throw new Error(`unealtă necunoscută: ${nume}`);
  const args = argumente && typeof argumente === 'object' ? argumente : {};
  try {
    return await ipc.cere(om, op, args, { env });
  } catch (e) {
    if (e.cod !== 'OPRITA') throw e;
    if (await laCerere(om, env)) return ipc.cere(om, op, args, { env });
    throw new Error(`componenta WhatsApp nu a pornit; jurnalul ei: ${locuri.aleOmului(om, env).jurnal}`);
  }
}

function porneste({ intrare = process.stdin, iesire = process.stdout, env = process.env, ...rest } = {}) {
  const scrie = (o) => iesire.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
  readline.createInterface({ input: intrare }).on('line', async (linie) => {
    if (!linie.trim()) return;
    let msg;
    try { msg = JSON.parse(linie); } catch { scrie({ id: null, error: { code: -32700, message: 'JSON invalid' } }); return; }
    if (msg.id === undefined || msg.id === null) return;
    switch (msg.method) {
      case 'initialize':
        scrie({ id: msg.id, result: { protocolVersion: (msg.params && msg.params.protocolVersion) || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'whatsapp', version: '0.1.0' } } });
        return;
      case 'ping': scrie({ id: msg.id, result: {} }); return;
      case 'tools/list': scrie({ id: msg.id, result: { tools: UNELTE } }); return;
      case 'tools/call': {
        const p = msg.params || {};
        try {
          const r = await apeleaza(p.name, p.arguments || {}, { env, ...rest });
          const continut = [];
          if (OP[p.name] === 'atasament' && r && r.imagine) {
            const { imagine, ...altele } = r;
            continut.push({ type: 'image', data: imagine, mimeType: r.tip }, { type: 'text', text: JSON.stringify(altele, null, 2) });
          } else {
            continut.push({ type: 'text', text: text(r, OP[p.name]) });
          }
          scrie({ id: msg.id, result: { content: continut } });
        } catch (e) {
          scrie({ id: msg.id, result: { content: [{ type: 'text', text: `Eroare: ${e.message}` }], isError: true } });
        }
        return;
      }
      default:
        scrie({ id: msg.id, error: { code: -32601, message: `metodă necunoscută: ${msg.method}` } });
    }
  });
}

if (require.main === module) porneste();

module.exports = { UNELTE, OP, schema, apeleaza, porneste, text, pornesteLaCerere };
