'use strict';
// Legăturile (§10, §13; cerute de Liviu pe 7 dec., după ușa Slack moartă în noaptea de 4 spre 5 dec., la 0:29, văzută
// abia după două zile): ce ține founderOS legat de lumea omului, pe acest calculator, citit de pe disc, fără model și
// fără rețea. Aplicația le arată discret, sub om, în subsolul lateral (macheta o, varianta A): gri cât merg toate,
// portocaliu cu ce s-a oprit; la clic, panoul „Legăturile”. (Nu e `nucleu/legaturi.js`: acela ține legăturile dintre
// fișierele Markdown, din v1.)
//
//  - ușile (Slack): din semnul lor de viață la un minut (`nucleu/usa.js`), cu repornirile de azi ale ceasului;
//  - WhatsApp: din `stare.json` al componentei (asociat sau nu, ultima sincronizare);
//  - un conector propriu cu autorizare (Gmail personal): legat, cu adresa, sau de reconectat, din funcția lui `stare`;
//  - conectorii din contul Claude (Gmail, Calendarul, Drive): doar că sunt legați în cont. Un conector expirat se vede
//    abia când îl folosește o sesiune, deci rândul lor e cel mai slab și nu se face niciodată portocaliu;
//  - ceasul: ultima bătaie a programării, din `.git/founderos-batai.ndjson` al locului personal;
//  - salvarea locului: ultima sincronizare a serverului (o dă serverul, din memorie).
// Textele pe limba omului le face pagina (`interfete/baza/pagina/logica.js`, `legaturi`); aici sunt doar date.

const fs = require('fs');
const path = require('path');
const C = require('./conectori');
const U = require('./usa');
const { locPersonal, dateLoc } = require('./structura');

const PROGRAM = path.resolve(__dirname, '..');
// Ceasul bate din oră în oră; fără bătaie de atâta timp, cu aplicația deschisă, nu mai bate.
const CEAS_TACUT_MS = 3 * 60 * 60 * 1000;

// Ultimul rând al unui fișier ndjson care îndeplinește condiția; citește doar coada lui (fișierul crește cu fiecare bătaie).
function ultimulRand(f, conditie, coadaOcteti = 64 * 1024) {
  let text;
  try {
    const fd = fs.openSync(f, 'r');
    try {
      const n = fs.fstatSync(fd).size;
      const de = Math.max(0, n - coadaOcteti);
      const b = Buffer.alloc(n - de);
      fs.readSync(fd, b, 0, b.length, de);
      text = b.toString('utf8');
    } finally { fs.closeSync(fd); }
  } catch { return null; }
  const r = text.split('\n');
  for (let i = r.length - 1; i >= 0; i -= 1) {
    try { const o = JSON.parse(r[i]); if (o && conditie(o)) return o; } catch { /* rând tăiat sau stricat */ }
  }
  return null;
}

function usa(p, { env, acum }) {
  const s = U.stare(p, { env, acum });
  const azi = U.repornirileDeAzi(p.id, { env, acum: new Date(acum) });
  return {
    id: p.id, nume: p.nume, fel: 'usa', bine: s.merge, deCand: s.deCand, niciodata: s.niciodata,
    motiv: s.oprita ? s.oprita.motiv : null, deOm: !s.merge && !s.niciodata && !U.cazuta(s),
    reporniri: azi.n ? { n: azi.n, la: azi.la, cazutaLa: azi.cazutaLa, max: U.REPORNIRI_PE_ZI } : null,
    comanda: U.comandaPornire(p.id),
  };
}

function whatsapp(p, personal, { env }) {
  const s = (() => { try { return JSON.parse(fs.readFileSync(path.join(U.dirDate('whatsapp', env), 'cont', 'stare.json'), 'utf8')); } catch { return null; } })();
  const sinc = s && s.sincronizare ? s.sincronizare : null;
  return {
    id: p.id, nume: p.nume, fel: 'whatsapp', bine: !!(s && s.asociat), asociatLa: s && s.asociat_la ? s.asociat_la : null,
    niciodata: !s || !s.asociat_la, deCand: s && !s.asociat ? s.actualizat || null : null,
    sincronizare: sinc ? { stare: sinc.stare || null, la: sinc.sfarsit || sinc.inceput || null } : null,
    comanda: `node "${path.join(p.dir, 'server', 'whatsapp.js')}" asociaza`,
  };
}

// Un conector propriu cu autorizare la un serviciu (Gmail personal, 7 dec.): starea o citește funcția lui `stare`, din
// fișierele lui din profilul omului (tokenul nu iese de acolo); „Reconectează” pornește `conecteaza` pe calculator.
// `acord`: legat, dar serviciul așteaptă acordul omului pentru o unealtă (Google, la citire, cerut într-o rulare fără
// om); rândul e portocaliu, fără buton: acordul se dă dintr-o sesiune.
function autorizare(p, { env }) {
  const f = path.join(p.dir, p.autorizare);
  const s = require(f).stare({ env });
  const acord = s.legat && s.acordCerut ? { unealta: s.acordCerut.unealta, la: s.acordCerut.la || null } : null;
  return {
    id: p.id, nume: p.nume, fel: 'autorizare', bine: !!s.legat && !acord, acord, cont: s.cont || null, niciodata: !!s.niciodata,
    deCand: s.legat ? s.legatLa || null : (s.eroare && s.eroare.la) || null, ultima: s.ultimaReusita || null,
    motiv: s.eroare && s.eroare.text ? String(s.eroare.text).slice(0, 300) : null,
    comanda: `node "${f}" conecteaza${s.cont ? ` --cont ${s.cont}` : ''}`,
  };
}

function ceas(personal, { env, acum }) {
  let ales = '';
  try { ales = String(dateLoc(personal).calculator_ceas || ''); } catch { ales = ''; }
  const aici = require('./ceas').calculatorul(env);
  const u = ultimulRand(path.join(personal, '.git', 'founderos-batai.ndjson'), (o) => o.origine === 'frana');
  const ultima = u && u.ts ? u.ts : null;
  const mod = u && u.mod && u.mod !== 'auto' && u.mod !== 'lipsa' ? u.mod : null;
  const tacut = !ultima || acum - Date.parse(ultima) > CEAS_TACUT_MS;
  // pe alt calculator: nu e treaba acestuia; fără niciun calculator ales, ceasul nu bate nicăieri
  const bine = !!ales && (ales !== aici || (!tacut && !mod));
  return { id: 'ceas', fel: 'ceas', bine, ales: ales || null, aici: !!ales && ales === aici, ultima, mod, comanda: `node "${path.join(PROGRAM, 'ceas.js')}" ceas --aici` };
}

// `sincronizare`: { rezultat, motiv, la, reusita } de la server (ultima sincronizare și ultima reușită), sau null.
function salvarea(sincronizare) {
  const r = sincronizare && sincronizare.rezultat;
  return {
    id: 'salvarea', fel: 'salvarea', bine: !['oprit', 'offline', 'eroare'].includes(r), rezultat: r || null,
    motiv: sincronizare && sincronizare.motiv ? String(sincronizare.motiv).slice(0, 300) : null,
    la: sincronizare && sincronizare.la ? sincronizare.la : null, reusita: sincronizare && sincronizare.reusita ? sincronizare.reusita : null,
  };
}

// → { canale: [...], programul: [ceas, salvarea], rele: număr }
function stare(loc, { env = process.env, acum = Date.now(), sincronizare = null, config = null } = {}) {
  let personal = null;
  try { personal = locPersonal(loc); } catch { personal = null; }
  if (personal && !fs.existsSync(personal)) personal = null;
  const canale = [];
  if (personal) {
    const cfg = config || C.configClaude();
    for (const p of C.toate(personal)) {
      try {
        if (p.forma === 'propriu' && p.usa && p.instalat) canale.push(usa(p, { env, acum }));
        else if (p.forma === 'propriu' && p.id === 'whatsapp') canale.push(whatsapp(p, personal, { env }));
        else if (p.forma === 'propriu' && p.autorizare && p.instalat) canale.push(autorizare(p, { env }));
        else if (p.forma === 'cont' && C.conectat(p, cfg)) canale.push({ id: p.id, nume: p.nume, fel: 'cont', bine: true });
      } catch { /* un conector stricat nu ascunde restul */ }
    }
  }
  const ordine = { usa: 0, whatsapp: 1, autorizare: 2, cont: 3 };
  canale.sort((a, b) => ordine[a.fel] - ordine[b.fel]);
  const programul = [...(personal ? [ceas(personal, { env, acum })] : []), salvarea(sincronizare)];
  return { canale, programul, rele: [...canale, ...programul].filter((x) => !x.bine).length };
}

module.exports = { stare, ultimulRand, CEAS_TACUT_MS };
