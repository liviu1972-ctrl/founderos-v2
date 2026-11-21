'use strict';
// Un conector de probă cu operații pregătite (§10, contractul 1.11), pentru testele programului: îl instalează în locul
// personal dat (`conectori/proba-operatii/`, cu `pachet.json`, ca după `conector.js instaleaza`) și ține operațiile în
// `FOUNDEROS_PROBA_OPERATII_DIR`, câte un fișier JSON, ca WhatsApp. Ce „pleacă” se scrie în `trimise.jsonl`.
// Conectorul adevărat (WhatsApp, cu clientul simulat) are testele lui, în pachetul lui.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SERVER = `'use strict';
// Serverul MCP al conectorului de probă: nicio unealtă în afară de listare.
require('readline').createInterface({ input: process.stdin }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  if (m.id === undefined) return;
  const r = m.method === 'initialize' ? { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'proba-operatii', version: '1' } }
    : m.method === 'tools/list' ? { tools: [{ name: 'list_prepared', description: 'Lista.', inputSchema: { type: 'object', properties: {} } }] } : {};
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: r }) + '\\n');
});
`;

const OPERATII = `'use strict';
const fs = require('fs');
const path = require('path');
const dir = (env) => env.FOUNDEROS_PROBA_OPERATII_DIR;
const citeste = (env, id) => { try { return JSON.parse(fs.readFileSync(path.join(dir(env), id + '.json'), 'utf8')); } catch { return null; } };
const scrie = (env, o) => fs.writeFileSync(path.join(dir(env), o.id + '.json'), JSON.stringify(o));
const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
async function lista({ env = process.env } = {}) {
  if (!dir(env) || !fs.existsSync(dir(env))) return [];
  return fs.readdirSync(dir(env)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir(env), f), 'utf8'))).filter((o) => o.stare === 'pregatita')
    .map((o) => ({ id: o.id, amprenta: o.amprenta, prezentare: o.prezentare, creata: o.creata, expira: o.expira }));
}
async function executa({ id, amprenta }, { env = process.env } = {}) {
  const o = citeste(env, id);
  if (!o) throw eroare('inexistent', 'Operația ' + id + ' nu există.');
  if (o.amprenta !== amprenta) throw eroare('conflict', 'Operația nu mai e cea văzută.');
  if (o.stare === 'executata') return { id, deja: true };
  if (o.stare !== 'pregatita') throw eroare('conflict', 'Operația e ' + o.stare + '.');
  fs.appendFileSync(path.join(dir(env), 'trimise.jsonl'), JSON.stringify({ id, text: o.text }) + '\\n');
  scrie(env, { ...o, stare: 'executata' });
  return { id, deja: false };
}
async function anuleaza({ id }, { env = process.env } = {}) {
  const o = citeste(env, id);
  if (!o) throw eroare('inexistent', 'Operația ' + id + ' nu există.');
  if (o.stare !== 'pregatita') throw eroare('conflict', 'Operația e ' + o.stare + '.');
  scrie(env, { ...o, stare: 'anulata' });
  return { id };
}
module.exports = { lista, executa, anuleaza };
`;

// Instalează conectorul în `personal/conectori/proba-operatii` și pune folderul operațiilor în mediul procesului.
function instaleaza(personal, dirOperatii) {
  const d = path.join(personal, 'conectori', 'proba-operatii');
  fs.mkdirSync(path.join(d, 'server'), { recursive: true });
  fs.writeFileSync(path.join(d, 'pachet.yaml'), 'id: proba-operatii\nfel: conector\nversiune: 0.1.0\nnume: "Conectorul de probă"\ndescriere: "Operații pregătite de probă."\nforma: propriu\nserver: proba-operatii\nchei: []\ncapacitati: [mesagerie]\nal: om\n');
  fs.writeFileSync(path.join(d, 'actiuni.yaml'), 'citeste-proba: [list_prepared]\n');
  fs.writeFileSync(path.join(d, 'server', 'server.js'), SERVER);
  fs.writeFileSync(path.join(d, 'server', 'operatii-pregatite.js'), OPERATII);
  fs.writeFileSync(path.join(d, 'pachet.json'), JSON.stringify({ sursa: 'proba', versiune: '0.1.0', instalat_la: '2026-11-21', unelte: ['list_prepared'] }));
  fs.mkdirSync(dirOperatii, { recursive: true });
  process.env.FOUNDEROS_PROBA_OPERATII_DIR = dirOperatii;
  return d;
}

// O operație pregătită, ca la un conector adevărat: blocul de prezentare și amprenta lui.
let n = 0;
function pregateste(dirOperatii, text, { catre = 'Maria Pop' } = {}) {
  const id = `op-${String(++n).padStart(3, '0')}`;
  const prezentare = `Mesaj: un răspuns\nCătre: ${catre}\nTextul:\n${text}`;
  const o = { id, text, prezentare, amprenta: crypto.createHash('sha256').update(prezentare).digest('hex').slice(0, 8), stare: 'pregatita', creata: `2026-11-21T08:00:0${n % 10}Z`, expira: '2026-11-22T08:00:00Z' };
  fs.writeFileSync(path.join(dirOperatii, `${id}.json`), JSON.stringify(o));
  return o;
}
const trimise = (dirOperatii) => { const f = path.join(dirOperatii, 'trimise.jsonl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : []; };

module.exports = { instaleaza, pregateste, trimise };
