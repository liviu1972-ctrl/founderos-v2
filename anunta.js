#!/usr/bin/env node
'use strict';
// Asistentul îi scrie omului lui (22 nov.; §11, „Mesajul către omul locului nu e acțiune externă”; §10, „Canalele către
// om”). Pe fiecare canal ales de om (`canal_catre_om` în `personal\setari.yaml`), altfel pe primul instalat: Slack,
// WhatsApp, email. Destinatarul nu se dă: e mereu omul locului personal. Pe Slack și pe WhatsApp trimite programul; pe
// email, comanda îi spune asistentului să-l trimită el, cu unealta Gmail, la adresa omului (o pază pe destinatar,
// hook-ul `paza-email.js`, lasă să treacă doar adresele omului fără acord). Fără canal, mesajul rămâne pe placa
// asistentului și comanda spune asta. Merge în sesiune și într-o rulare autonomă a asistentului (`dontAsk`: e una dintre
// comenzile numite ale rulării, doar pentru `personal-asistent`, în locul personal).
//
//   node anunta.js "<text>" [--grabnic]           îi scrie omului
//   node anunta.js --canale                       canalele omului și cele pe care pleacă acum
//   node anunta.js --canal <id>[,<id>…]|primul    alegerea omului („Unde vrei să-ți scriu?”), în setari.yaml
//   node anunta.js --adrese a@x.ro[,b@y.ro]       adresele de email ale omului, confirmate de el, în membri.yaml
// Comun: --loc <cale> (implicit folderul curent; locul personal se găsește de acolo), --json.

const fs = require('fs');
const path = require('path');
const O = require('./nucleu/catre-om');
const { locPersonal } = require('./nucleu/structura');

function argumente(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (['--loc', '--canal', '--adrese'].includes(argv[i])) o[argv[i].slice(2)] = argv[++i];
    else if (/^--(grabnic|canale|json|help)$/.test(argv[i])) o[argv[i].slice(2)] = true;
    else o._.push(argv[i]);
  }
  return o;
}

const FOLOSIRE = 'Folosire: node anunta.js "<text>" [--grabnic]   îi scrie omului pe canalele lui (fără destinatar: e mereu omul)\n  | --canale | --canal <id>[,<id>…]|primul | --adrese a@x.ro[,b@y.ro]';
function iesire(o, text, json) { process.stdout.write(o.json ? `${JSON.stringify(json, null, 1)}\n` : `${text}\n`); }
const pe = (a) => (a.canale.length ? `Pleacă pe: ${a.canale.map((x) => x.nume).join(', ')}.` : 'Niciun canal ales nu e gata: mesajele rămân pe placa asistentului.');

async function main(argv) {
  const o = argumente(argv);
  const personal = locPersonal(path.resolve(o.loc || process.cwd()));
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error('Nu există locul personal al omului pe acest calculator: mesajul n-are cui să plece.');
  if (o.adrese !== undefined) {
    const l = O.scrieAdrese(personal, o.adrese);
    const e = O.emailul(personal);
    return iesire(o, `Adresele omului: ${l.join(', ')}.${e.gata ? '' : ` Emailul nu e încă un canal: ${e.lipsa}.`}`, { adrese: l, email: e.gata });
  }
  if (o.canal !== undefined) {
    const s = require('./nucleu/setari').scrie(personal, { canal_catre_om: String(o.canal) });
    const a = O.alege(personal);
    const ales = s.canal_catre_om === 'primul' ? 'primul canal instalat' : s.canal_catre_om.join(', ');
    return iesire(o, `Ales: ${ales}. ${pe(a)}${a.lipsa.length ? ` Nu sunt gata încă: ${a.lipsa.join(', ')}.` : ''}`, { canal_catre_om: s.canal_catre_om, acum: a.canale.map((x) => x.id), lipsa: a.lipsa });
  }
  if (o.canale) {
    const a = O.alege(personal);
    const e = O.emailul(personal);
    return iesire(o, `${a.lista.length ? `Canalele omului: ${a.lista.map((x) => x.nume).join(', ')}.` : 'Niciun canal către om nu e gata.'} Alegerea omului: ${Array.isArray(a.dorit) ? a.dorit.join(', ') : a.dorit}. ${pe(a)}${a.lipsa.length ? ` Alese, dar negata: ${a.lipsa.join(', ')}.` : ''}${!e.gata ? ` Email: ${e.lipsa}.` : ''}`,
      { canale: a.lista.map((x) => x.id), ales: a.dorit, acum: a.canale.map((x) => x.id), lipsa: a.lipsa, email: e.gata ? null : e.lipsa });
  }
  const text = o._.join(' ');
  // „ajutor”, ca la celelalte comenzi ale programului, nu e un mesaj (proba 62a: haiku a trimis „ajutor” pe ambele canale)
  if (/^\s*(--?)?(ajutor|help|h)\s*$/i.test(text) || o.help) return iesire(o, FOLOSIRE, { folosire: FOLOSIRE });
  if (!text.trim()) throw new Error(FOLOSIRE);
  if (!O.asistentul(personal)) throw new Error('Doar asistentul personal (personal-asistent) îi scrie omului pe canalele lui, iar locul personal nu-l are pornit.');
  const r = await O.trimite(personal, { text, grabnic: !!o.grabnic });
  return iesire(o, O.textTrimitere(r), r);
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { main, argumente };
