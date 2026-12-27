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
//   node anunta.js "<text>" --pe <canal>[,<canal>…]   doar pe canalele numite, de data asta (omul a cerut un canal
//                                                 anume); alegerea lui nu se schimbă. Un canal care nu e gata oprește
//                                                 tot: nu pleacă nimic, iar comanda spune care sunt gata (S103)
//   node anunta.js --canale                       canalele omului, cele pe care pleacă acum, adresele omului și
//                                                 destinatarii lui (cui scrie asistentul fără acord, cui niciodată)
//   node anunta.js --canal <id>[,<id>…]|primul    alegerea omului („Unde vrei să-ți scriu?”), în setari.yaml
// Comun: --loc <cale> (implicit folderul curent; locul personal se găsește de acolo), --json.
// Adresele omului nu se mai scriu de aici (22 nov., §11, „Destinatarii omului”): comanda era în „allow” și în rulările
// autonome, deci un text citit putea face asistentul să adauge o adresă străină între ale omului. Se pun cu
// `destinatari.js eu --email …`, care cere acordul omului în fereastra aplicației; `--adrese` spune asta și iese.

const fs = require('fs');
const path = require('path');
const O = require('./nucleu/catre-om');
const { locPersonal } = require('./nucleu/structura');

function argumente(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (['--loc', '--canal', '--adrese', '--pe'].includes(argv[i])) o[argv[i].slice(2)] = argv[++i];
    else if (/^--(grabnic|canale|json|help)$/.test(argv[i])) o[argv[i].slice(2)] = true;
    else o._.push(argv[i]);
  }
  return o;
}

const FOLOSIRE = 'Folosire: node anunta.js "<text>" [--grabnic] [--pe <canal>[,<canal>…]]   îi scrie omului pe canalele lui (fără destinatar: e mereu omul); cu --pe, doar pe cele numite, de data asta\n  | --canale | --canal <id>[,<id>…]|primul';
const D = require('./nucleu/destinatari');
// Destinatarii omului, de citit pentru asistent: cui scrie fără acord (cu „pentru”) și cui niciodată.
function randDestinatari(personal) {
  const r = D.peReguli(D.citeste(personal));
  const permite = r.permite.map((x) => `${x.nume}${x.pentru ? ` (${x.pentru})` : ''}`);
  return `Scrii fără acord: ${permite.length ? permite.join('; ') : 'nimănui în afară de om'}.${r.refuza.length ? ` Niciodată: ${r.refuza.map((x) => x.nume).join(', ')}.` : ''}`;
}
function iesire(o, text, json) { process.stdout.write(o.json ? `${JSON.stringify(json, null, 1)}\n` : `${text}\n`); }
const pe = (a) => (a.canale.length ? `Pleacă pe: ${a.canale.map((x) => x.nume).join(', ')}.` : 'Niciun canal ales nu e gata: mesajele rămân pe placa asistentului personal.');

async function main(argv) {
  const o = argumente(argv);
  const personal = locPersonal(path.resolve(o.loc || process.cwd()));
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error('Nu există locul personal al omului pe acest calculator: mesajul n-are cui să plece.');
  if (o.adrese !== undefined) throw new Error(`Adresele omului nu se mai scriu cu anunta.js: se pun cu node "${__dirname.replace(/\\/g, '/')}/destinatari.js" eu --email a@x.ro[,b@y.ro], iar omul apasă în fereastra aplicației. Nu s-a scris nimic.`);
  if (o.canal !== undefined) {
    const s = require('./nucleu/setari').scrie(personal, { canal_catre_om: String(o.canal) });
    const a = O.alege(personal);
    const ales = s.canal_catre_om === 'primul' ? 'primul canal instalat' : s.canal_catre_om.join(', ');
    return iesire(o, `Ales: ${ales}. ${pe(a)}${a.lipsa.length ? ` Nu sunt gata încă: ${a.lipsa.join(', ')}.` : ''}`, { canal_catre_om: s.canal_catre_om, acum: a.canale.map((x) => x.id), lipsa: a.lipsa });
  }
  if (o.canale) {
    const a = O.alege(personal);
    const e = O.emailul(personal);
    return iesire(o, `${a.lista.length ? `Canalele omului: ${a.lista.map((x) => x.nume).join(', ')}.` : 'Niciun canal către om nu e gata.'} Alegerea omului: ${Array.isArray(a.dorit) ? a.dorit.join(', ') : a.dorit}. ${pe(a)}${a.lipsa.length ? ` Alese, dar negata: ${a.lipsa.join(', ')}.` : ''}${!e.gata ? ` Email: ${e.lipsa}.` : ''}\nAdresele omului: ${e.adrese.length ? e.adrese.join(', ') : 'nespuse'}. ${randDestinatari(personal)}`,
      { canale: a.lista.map((x) => x.id), ales: a.dorit, acum: a.canale.map((x) => x.id), lipsa: a.lipsa, email: e.gata ? null : e.lipsa, adrese: e.adrese, destinatari: D.peReguli(D.citeste(personal)) });
  }
  const text = o._.join(' ');
  // „ajutor”, ca la celelalte comenzi ale programului, nu e un mesaj (proba 62a: haiku a trimis „ajutor” pe ambele canale)
  if (/^\s*(--?)?(ajutor|help|h)\s*$/i.test(text) || o.help) return iesire(o, FOLOSIRE, { folosire: FOLOSIRE });
  if (!text.trim()) throw new Error(FOLOSIRE);
  if (!O.asistentul(personal)) throw new Error('Doar asistentul personal (personal-asistent) îi scrie omului pe canalele lui, iar locul personal nu-l are pornit.');
  if (o.pe !== undefined && !String(o.pe || '').trim()) throw new Error('--pe cere unul sau mai multe canale (cele din anunta.js --canale).');
  const r = await O.trimite(personal, { text, grabnic: !!o.grabnic, pe: o.pe || null });
  return iesire(o, O.textTrimitere(r), r);
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { main, argumente };
