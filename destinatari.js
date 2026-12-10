#!/usr/bin/env node
'use strict';
// Destinatarii omului (22 nov.; §11, „Destinatarii omului”): lista din `personal\destinatari.yaml` și adresele omului.
// Comanda doar scrie și stă întreagă la „întreabă”: programul pune regula `ask` pentru ea în `settings.local.json` al
// fiecărui loc al omului, deci fereastra aplicației îi arată omului comanda întreagă (numele, adresa, regula), iar el
// apasă. Nu e între comenzile unei rulări autonome (acolo e refuzată) și, într-o sesiune fără fereastră, „întreabă”
// devine refuz. Asistentul o rulează când omul i-o cere sau când propune și omul vrea; hotărârea e apăsarea omului.
//
//   node destinatari.js pune "<nume>" --regula permite|intreaba|refuza [--email a@x.ro,b@y.ro] [--whatsapp <număr|id>,…] [--pentru "<la ce>"]
//   node destinatari.js scoate "<nume>"
//   node destinatari.js eu --email a@x.ro[,b@y.ro]      adresele omului însuși, în membri.yaml
// Comun: --loc <cale> (implicit folderul curent; locul personal se găsește de acolo), --json.
// Ce e în listă se citește cu `anunta.js --canale` (asistentul) și pe pagina asistentului (omul).
//
// Destinatarii organizației (10 dec.; §11, „Destinatarii organizației”): cu `--organizatie`, `pune` și `scoate` lucrează
// pe `destinatari.yaml` din rădăcina organizației din --loc: cui le scriu rolurile ei fără om, în rulările autonome.
// Lista o schimbă doar responsabilul organizației (omul de la acest calculator trebuie să fie el), tot la „întreabă”.

const fs = require('fs');
const path = require('path');
const D = require('./nucleu/destinatari');
const O = require('./nucleu/catre-om');
const { locPersonal } = require('./nucleu/structura');

const CU_VALOARE = ['--loc', '--regula', '--email', '--whatsapp', '--pentru'];
function argumente(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (CU_VALOARE.includes(argv[i])) o[argv[i].slice(2)] = argv[++i];
    else if (/^--(json|help|organizatie)$/.test(argv[i])) o[argv[i].slice(2)] = true;
    else o._.push(argv[i]);
  }
  return o;
}

const FOLOSIRE = 'Folosire: node destinatari.js pune "<nume>" --regula permite|intreaba|refuza [--email a@x.ro,…] [--whatsapp <număr|id>,…] [--pentru "<la ce>"]\n  | scoate "<nume>" | eu --email a@x.ro[,b@y.ro]\nLista o schimbă omul: aplicația îi cere acordul pentru fiecare comandă.';
const CUVANT = { permite: 'fără acord', intreaba: 'cu acordul tău', refuza: 'niciodată' };
function iesire(o, text, json) { process.stdout.write(o.json ? `${JSON.stringify(json, null, 1)}\n` : `${text}\n`); }
const unde = (x) => [...x.email, ...x.whatsapp.map((w) => `WhatsApp ${w}`)].join(', ');

function main(argv) {
  const o = argumente(argv);
  const [ce, nume] = o._;
  if (o.help || !ce || /^(ajutor|help|-h)$/.test(ce)) return iesire(o, FOLOSIRE, { folosire: FOLOSIRE });
  if (o.organizatie) return organizatie(o, ce, nume);
  const personal = locPersonal(path.resolve(o.loc || process.cwd()));
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error('Nu există locul personal al omului pe acest calculator.');
  if (ce === 'eu') {
    if (!o.email) throw new Error('Adresele omului: node destinatari.js eu --email a@x.ro[,b@y.ro]');
    const l = O.scrieAdrese(personal, o.email);
    const e = O.emailul(personal);
    return iesire(o, `Adresele tale: ${l.join(', ')}.${e.gata ? '' : ` Emailul nu e încă un canal: ${e.lipsa}.`}`, { adrese: l, email: e.gata });
  }
  if (ce === 'pune') {
    const r = D.pune(personal, { nume, regula: o.regula, email: o.email, whatsapp: o.whatsapp, pentru: o.pentru });
    const x = r.destinatar;
    return iesire(o, `${r.nou ? 'Pus' : 'Schimbat'}: ${x.nume} (${unde(x)}), ${CUVANT[x.regula]}${x.pentru ? `, pentru: ${x.pentru}` : ''}.`, r);
  }
  if (ce === 'scoate') {
    const r = D.scoate(personal, nume);
    return iesire(o, `Scos: ${r.scos.nume}. De acum urmează drepturile tale pe acțiuni.`, r);
  }
  throw new Error(FOLOSIRE);
}

// Lista organizației: doar `pune` și `scoate`, doar de responsabilul ei. Fișierul are aceeași formă ca al omului.
function organizatie(o, ce, nume) {
  const S = require('./nucleu/structura');
  const loc = S.loculCareCuprinde(path.resolve(o.loc || process.cwd()));
  if (!loc || S.felulLocului(loc) !== 'organizatie') throw new Error('--organizatie cere locul unei organizații (--loc <calea ei>).');
  const om = require('./nucleu/om').omulDeAici(loc).om;
  const r = require('./nucleu/responsabil').cine(loc, 'organizatie').seOcupa;
  if (!r.oameni.includes(om)) throw new Error(`Destinatarii organizației îi schimbă doar responsabilul ei (${r.oameni.join(', ') || 'nescris'}); tu ești „${om}”. Îi spui lui ce ar trebui pus.`);
  const numeOrg = S.dateLoc(loc).nume || path.basename(loc);
  if (ce === 'pune') {
    const x = D.pune(loc, { nume, regula: o.regula, email: o.email, whatsapp: o.whatsapp, pentru: o.pentru }).destinatar;
    return iesire(o, `Pus la ${numeOrg}: ${x.nume} (${unde(x)}), ${CUVANT_ORG[x.regula]}${x.pentru ? `, pentru: ${x.pentru}` : ''}.`, { destinatar: x, organizatie: numeOrg });
  }
  if (ce === 'scoate') {
    const r2 = D.scoate(loc, nume);
    return iesire(o, `Scos de la ${numeOrg}: ${r2.scos.nume}. Rolurile organizației nu-i mai scriu fără om.`, { scos: r2.scos, organizatie: numeOrg });
  }
  throw new Error('Cu --organizatie: pune "<nume>" --regula … sau scoate "<nume>".');
}
const CUVANT_ORG = { permite: 'rolurile organizației îi scriu și fără om', intreaba: 'doar cu un om de față', refuza: 'niciodată' };

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}

module.exports = { main, argumente };
