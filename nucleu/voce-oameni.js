'use strict';
// Vocea pe oameni (Liviu, 22 nov. 2026, la proba onboardingului): celor cărora omul le scrie cel mai des nu le scrie
// „ca echipei”, ci ca lor. Programul alege oamenii și măsoară cum le scrie omul; asistentul scrie din cifre și din
// texte rândul fiecăruia, iar omul îl confirmă.
//
// Alegerea (la inventar, din antete, înaintea citirii):
//   - unitatea e ziua de contact: în câte zile din ultimele 24 de luni i-a scris omul direct (un email în care e
//     singurul destinatar din „Către”, copiile nu contează; o conversație de WhatsApp în doi; grupurile nu intră). O zi
//     se numără o dată, oricâte mesaje și pe orice canal;
//   - candidații sunt primii 20 după zile; ponderea p = zilele lui / suma zilelor celor 20;
//   - câți: N = rotunjit(1 / Σ p²) („câți oameni contează de fapt”), între 5 și 10;
//   - pragul de text: un om intră doar cu cel puțin 8 texte ale omului către el (emailuri și zile de WhatsApp la un
//     loc); altfel e sărit și intră următorul, până la N sau până se termină cei 20. Pot ieși mai puțini de 5;
//   - rezerva, când o sursă nu are zilele (doar câte mesaje pe om): ponderea = media ponderilor pe fiecare canal citit,
//     fiecare canal adus la 100%.
// Ce nu se citește nu intră deloc: adresele și domeniile scoase (`--fara`, R0) și conversațiile de WhatsApp scoase de
// om; un om legat de o conversație scoasă iese cu totul, și din emailuri.
// Legarea emailului de WhatsApp, ca în profil (`nucleu/profil.js`): după numele întreg; altfel după prenume, doar când
// prenumele e al unui singur om de fiecare parte (două „Andrei” nu se ghicesc).
//
// Măsurarea (la `voce.js importa` și `voce.js whatsapp importa`): pe textele omului către fiecare om ales (cel mult 20
// recente pe canal; pe WhatsApp, un text e o zi de mesaje), cu stilometria pe categorii (`nucleu/stilometrie.js`),
// nu cu una nouă: cifrele pe toate textele (`comun`) și pe fiecare canal; pe email, și separat pentru răspunsuri și
// pentru treburile noi, când fiecare are cel puțin 3 texte (`email_feluri`).
// Vocea pe canal (observația din 30 nov., cu Luciana; a înlocuit „abaterea doar când forma diferă”, din 22 nov.):
// când ambele canale au cel puțin 5 texte, asistentul scrie un rând pentru fiecare canal, oricare ar fi cifrele. Un
// rând comun din texte amestecate descrie canalul cu mai multe texte și strică celălalt (12 emailuri și 27 de zile de
// WhatsApp au dat „fără salut, 1–3 rânduri”, iar emailul scris după el a ieșit prea sec). `pe_canal.diferente` arată
// doar ce se vede limpede în cifre (salutul, literele mici, diacriticele, cu cel puțin 40 de puncte; lungimea, de cel
// puțin două ori); restul (contextul, motivul, îndulcirea) îl citește asistentul din textele fiecărui canal.
//
// Local, în `.founderos/voce/` (în afara Git, șters cu `voce.js sterge`): `oameni.json` (alegerea, cu adresele),
// `oameni-email.json`, `oameni-whatsapp.json` (textele pe om). În `cifre.yaml`, `oameni_voce`: doar nume și cifre.

const fs = require('fs');
const path = require('path');
const stilometrie = require('./stilometrie');
const cifre = require('./cifre');
const { cale, ziLocala } = require('./structura');

const LUNI = 24;
const CANDIDATI = 20;
const MINIM = 5;
const MAXIM = 10;
const PRAG_TEXTE = 8;
const COTA = 20;
const REZERVE = 3;
const PRAG_CANAL = 5;
const PRAG_DIFERENTA = 40;
const PRAG_LUNGIME = 2;
const PRAG_FEL = 3;

const fara = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[şș]/g, 's').replace(/[ţț]/g, 't').toLowerCase().replace(/\s+/g, ' ').trim();
// „1 email”, „12 emailuri”, „20 de emailuri”
const cate = (n, unu, multe) => (n === 1 ? `1 ${unu}` : `${n} ${n % 100 === 0 || n % 100 >= 20 ? 'de ' : ''}${multe}`);
const prenume = (n) => fara(String(n || '').split(/[\s,]+/)[0]);

// N = rotunjit(1 / Σ p²), între 5 și 10. Fără ponderi, 0.
function numarul(ponderi) {
  const s = ponderi.reduce((a, p) => a + p * p, 0);
  if (!s) return 0;
  return Math.min(MAXIM, Math.max(MINIM, Math.round(1 / s)));
}

// Destinatarii unui antet „Către”: [{ adresa, nume }] („Oana Pop <oana@x.ro>, b@y.ro”).
function persoane(antet) {
  const lista = Array.isArray(antet) ? antet : [antet];
  const r = [];
  for (const bucata of lista) {
    const s = String(bucata || '');
    const re = /(?:"?([^"<>,;]*?)"?\s*<([^<>\s]+@[^<>\s]+)>)|([^\s<>,;"']+@[^\s<>,;"']+)/g;
    for (const m of s.matchAll(re)) {
      const adresa = (m[2] || m[3]).toLowerCase();
      const nume = (m[1] || '').trim().replace(/^'|'$/g, '');
      r.push({ adresa, nume: nume && !nume.includes('@') ? nume : null });
    }
  }
  return r;
}

const minusLuni = (d, n) => { const x = new Date(d.getTime()); x.setMonth(x.getMonth() - n); return x; };

// Alegerea oamenilor. `email`: emailurile trimise de om, [{ data: 'AAAA-LL-ZZ', catre: '<antetul Către>' }]; fără
// `data`, cu `mesaje: n`, e varianta de rezervă (doar câte, fără zile). `whatsapp`: conversațiile în doi,
// [{ id, nume, zile: ['AAAA-LL-ZZ', …] (zilele în care omul a scris), scoasa? }].
function alege({ email = [], whatsapp = [], adrese = [], fara: oprite = [], acum = new Date() } = {}) {
  const lui = new Set(adrese.map((a) => String(a).toLowerCase()));
  const op = new Set(oprite.map((a) => String(a).toLowerCase()));
  const oprit = (a) => op.has(a) || op.has(a.split('@')[1] || '');
  const deLa = ziLocala(minusLuni(acum, LUNI));
  const peOm = new Map();
  const om = (cheie, nume) => {
    if (!peOm.has(cheie)) peOm.set(cheie, { nume, adrese: new Set(), conversatii: [], zile: { email: new Set(), whatsapp: new Set() }, texte: { email: 0, whatsapp: 0 }, scos: false, faraZile: false });
    return peOm.get(cheie);
  };
  const intrari = email.map((e) => ({ ...e, catre: persoane(e.catre).filter((p) => !lui.has(p.adresa)) }));
  // o adresă văzută vreodată cu nume e a omului cu acel nume (mai multe adrese, același om)
  const cheieAdresei = new Map();
  for (const e of intrari) for (const p of e.catre) if (p.nume && !cheieAdresei.has(p.adresa)) cheieAdresei.set(p.adresa, fara(p.nume));
  for (const e of intrari) {
    if (e.catre.length !== 1) continue;
    const p = e.catre[0];
    const o = om(cheieAdresei.get(p.adresa) || p.adresa, p.nume || p.adresa);
    if (p.nume && o.nume.includes('@')) o.nume = p.nume;
    o.adrese.add(p.adresa);
    if (oprit(p.adresa)) o.scos = true;
    if (!e.data && Number.isFinite(Number(e.mesaje))) { o.texte.email += Number(e.mesaje); o.faraZile = true; continue; }
    const z = String(e.data || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(z) || z < deLa) continue;
    o.zile.email.add(z);
    o.texte.email += 1;
  }
  const dinEmail = [...peOm.values()];
  for (const c of whatsapp) {
    const zile = (c.zile || []).filter((z) => z >= deLa);
    if (!zile.length && !c.scoasa) continue;
    let o = c.nume ? peOm.get(fara(c.nume)) : null;
    if (!o && c.nume) {
      const pr = prenume(c.nume);
      const e = dinEmail.filter((x) => prenume(x.nume) === pr);
      const w = whatsapp.filter((y) => y.nume && prenume(y.nume) === pr);
      if (e.length === 1 && w.length === 1) o = e[0];
    }
    if (!o) o = om(c.nume ? fara(c.nume) : `whatsapp:${c.id}`, c.nume || null);
    o.conversatii.push({ id: c.id, nume: c.nume || null });
    if (c.scoasa) o.scos = true;
    for (const z of zile) o.zile.whatsapp.add(z);
    o.texte.whatsapp += zile.length;
  }
  const toti = [...peOm.values()];
  const ramasi = toti.filter((o) => !o.scos);
  const mod = ramasi.some((o) => o.faraZile) ? 'medie-canale' : 'zile';
  for (const o of ramasi) o.zileContact = new Set([...o.zile.email, ...o.zile.whatsapp]).size;
  if (mod === 'zile') for (const o of ramasi) o.scor = o.zileContact;
  else {
    const valoare = { email: (o) => o.texte.email, whatsapp: (o) => o.zile.whatsapp.size };
    const sume = Object.fromEntries(Object.entries(valoare).map(([k, f]) => [k, ramasi.reduce((s, o) => s + f(o), 0)]));
    const canale = Object.keys(valoare).filter((k) => sume[k] > 0);
    for (const o of ramasi) o.scor = canale.length ? canale.reduce((s, k) => s + valoare[k](o) / sume[k], 0) / canale.length : 0;
  }
  const texte = (o) => o.texte.email + o.texte.whatsapp;
  const candidati = ramasi.filter((o) => o.scor > 0)
    .sort((a, b) => b.scor - a.scor || texte(b) - texte(a) || String(a.nume).localeCompare(String(b.nume))).slice(0, CANDIDATI);
  const suma = candidati.reduce((s, o) => s + o.scor, 0);
  for (const o of candidati) o.pondere = suma ? o.scor / suma : 0;
  const n = numarul(candidati.map((o) => o.pondere));
  const forma = (o) => ({
    nume: o.nume, adrese: [...o.adrese].sort(), conversatii: o.conversatii, zile: mod === 'zile' ? o.zileContact : null,
    pondere: Math.round(o.pondere * 1000) / 10, texte: { ...o.texte },
  });
  const alesi = [];
  const rezerve = [];
  const sariti = [];
  for (const o of candidati) {
    if (alesi.length >= n && rezerve.length >= REZERVE) break;
    if (!o.nume) sariti.push({ nume: 'fără nume', motiv: 'fără nume în agendă' });
    else if (texte(o) < PRAG_TEXTE) sariti.push({ nume: o.nume, motiv: `prea puține texte (${texte(o)}, trebuie ${PRAG_TEXTE})` });
    else (alesi.length < n ? alesi : rezerve).push(forma(o));
  }
  return {
    la: ziLocala(acum), de_la: deLa, mod, n, candidati: candidati.length, prag_texte: PRAG_TEXTE, alesi, rezerve, sariti,
    scoase: toti.filter((o) => o.scos).length, mai_putini: alesi.length < MINIM,
  };
}

// ---------- Din locul personal ----------

const dirVoce = (personal) => path.join(personal, cale.voceLocal());
const fisier = (personal, f) => path.join(dirVoce(personal), f);
function citesteJson(f, implicit) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return implicit; } }

// Conversațiile în doi ale omului, cu zilele în care a scris (doar mesajele lui cu text), și cele scoase, pe nume.
function dinWhatsapp(personal, { fisier: f, fara: dati = [] } = {}) {
  const W = require('./voce-whatsapp');
  const arhiva = f || W.fisierArhiva(personal);
  if (!fs.existsSync(arhiva)) return null;
  const db = W.deschide(arhiva);
  try {
    const r = W.mesajeleOmului(db, { fara: [...W.scoaseDeja(personal), ...dati] });
    const pe = new Map();
    for (const m of r.lista.filter((x) => !x.grup)) {
      if (!pe.has(m.conversatie)) pe.set(m.conversatie, { id: m.conversatie, nume: m.nume, zile: new Set() });
      pe.get(m.conversatie).zile.add(ziLocala(new Date(m.ts * 1000)));
    }
    return [...[...pe.values()].map((c) => ({ ...c, zile: [...c.zile] })), ...r.scoase.map((nume) => ({ id: `scoasa:${nume}`, nume, zile: [], scoasa: true }))];
  } finally { db.close(); }
}

// Emailurile trimise dintr-un folder (exportul omului): doar antetele.
function dinFolder(dir, adrese) {
  const V = require('./voce');
  const lui = new Set(adrese.map((a) => a.toLowerCase()));
  return V.fisiereEmail(dir).map((f) => V.parseazaEmail(fs.readFileSync(f, 'utf8'))).filter((m) => lui.has(m.de))
    .map((m) => ({ data: m.data, catre: m.principal.map((p) => (p.nume ? `${p.nume} <${p.adresa}>` : p.adresa)).join(', ') }));
}

// `voce.js oameni alege`: alegerea, în `oameni.json` (local) și în `cifre.yaml` (doar nume și cifre).
function alegeInLoc(personal, { antete = null, folder = null, adrese = [], fara: oprite = [], faraWhatsapp = [], arhiva, acum = new Date() } = {}) {
  if (!adrese.length) throw new Error('Lipsesc adresele omului (--adrese a@exemplu.ro): după ele se știe cui a scris.');
  const email = antete || (folder ? dinFolder(folder, adrese) : []);
  const wa = dinWhatsapp(personal, { fisier: arhiva, fara: faraWhatsapp });
  const r = alege({ email, whatsapp: wa || [], adrese, fara: oprite, acum });
  require('./voce').pregatesteDirVoce(personal);
  fs.writeFileSync(fisier(personal, 'oameni.json'), `${JSON.stringify(r, null, 2)}\n`);
  const scurt = (o) => ({ nume: o.nume, zile: o.zile, pondere: o.pondere, emailuri: o.texte.email, whatsapp: o.texte.whatsapp });
  cifre.scrie(personal, {
    oameni_voce: { la: r.la, mod: r.mod, n: r.n, candidati: r.candidati, prag_texte: r.prag_texte, alesi: r.alesi.map(scurt), rezerve: r.rezerve.map((o) => o.nume), sariti: r.sariti, scoase: r.scoase },
  }, { inlocuieste: ['oameni_voce'] });
  return { ...r, whatsapp: Boolean(wa), emailuri: email.length, fisier: fisier(personal, 'oameni.json') };
}

// Oamenii aleși și rezervele, cu adresele: pentru planul citirii și pentru importuri. null fără alegere.
function alesii(personal) {
  const r = citesteJson(fisier(personal, 'oameni.json'), null);
  return r && Array.isArray(r.alesi) ? r : null;
}

// Planul citirii pe oameni: până la COTA emailuri recente ale omului către fiecare (și către rezerve).
function pentruPlan(personal) {
  const r = alesii(personal);
  if (!r) return null;
  return [...r.alesi, ...r.rezerve].filter((o) => o.adrese.length).map((o) => ({
    nume: o.nume, rezerva: r.rezerve.includes(o), cota: COTA, interogare: `in:sent to:(${o.adrese.join(' OR ')})`,
  }));
}

// Textele pe om ale unui canal, cele mai recente COTA: { <nume>: [{ data, text }] }, scrise local.
function scrieTexte(personal, canal, pe) {
  const r = {};
  for (const [nume, l] of pe) r[nume] = l.filter((t) => String(t.text || '').trim()).sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, COTA);
  fs.writeFileSync(fisier(personal, `oameni-${canal}.json`), `${JSON.stringify(r, null, 2)}\n`);
  return r;
}

// Forma unui om pe un set de texte, din stilometrie: doar ce se compară și ce trebuie rândului.
function forma(s, { email = true } = {}) {
  if (!s) return null;
  const fara_ = (l) => (l.find((x) => x.text === null) || { procent: 0 }).procent || 0;
  const primul = (l) => (l.find((x) => x.text !== null) || { text: null }).text;
  return {
    texte: s.texte, cuvinte_pe_text: s.cuvinte_pe_text, cuvinte_pe_fraza: s.cuvinte_pe_fraza, diacritice_texte_procent: s.diacritice_texte_procent,
    litera_mica_procent: s.litera_mica_procent, cu_salut_procent: 100 - fara_(s.incepe), salut: primul(s.incepe),
    incheiere: email ? primul(s.incheie) : null, formal_la_1000: s.formal_la_1000, informal_la_1000: s.informal_la_1000,
    emoji_la_100: s.emoji_la_100, exclamari_la_100: s.exclamari_la_100,
  };
}

const ETICHETE = { cu_salut_procent: 'salutul', litera_mica_procent: 'literele mici la început', diacritice_texte_procent: 'diacriticele' };
// Vocea pe canal: null când un canal are sub PRAG_CANAL texte (atunci un singur rând, al canalului citit); altfel
// rândurile pe canal se scriu oricum, iar `diferente` spune ce se vede limpede în cifre (poate fi gol).
function peCanal(canale) {
  const { email: e, whatsapp: w } = canale || {};
  if (!e || !w || e.texte < PRAG_CANAL || w.texte < PRAG_CANAL) return null;
  const diferente = [];
  for (const k of Object.keys(ETICHETE)) {
    if (e[k] == null || w[k] == null || Math.abs(e[k] - w[k]) < PRAG_DIFERENTA) continue;
    diferente.push({ ce: ETICHETE[k], email: e[k], whatsapp: w[k] });
  }
  const [a, b] = [e.cuvinte_pe_text, w.cuvinte_pe_text];
  if (a > 0 && b > 0 && Math.max(a, b) / Math.min(a, b) >= PRAG_LUNGIME) diferente.push({ ce: 'lungimea (cuvinte pe text)', email: a, whatsapp: b });
  return { diferente };
}

// Măsurarea pe oameni, din textele locale ale ambelor canale (cât s-a citit). Pragul de text se pune din nou, pe ce
// s-a citit: cine nu are destule e sărit și intră rezerva următoare. Scrie `oameni_voce.masurat` în cifre.
function masoara(personal) {
  const r = alesii(personal);
  if (!r) return null;
  const pe = { email: citesteJson(fisier(personal, 'oameni-email.json'), {}), whatsapp: citesteJson(fisier(personal, 'oameni-whatsapp.json'), {}) };
  const scoase = new Set(require('./voce-whatsapp').scoaseDeja(personal).map(fara));
  const nume = require('./voce').numeleOmului(personal);
  const masurati = [];
  const sariti = [];
  for (const o of [...r.alesi, ...r.rezerve]) {
    if (masurati.length >= r.n) break;
    if ((o.conversatii || []).some((c) => c.nume && scoase.has(fara(c.nume)))) { sariti.push({ nume: o.nume, motiv: 'nu se citește' }); continue; }
    const e = pe.email[o.nume] || [];
    const w = pe.whatsapp[o.nume] || [];
    if (e.length + w.length < PRAG_TEXTE) { sariti.push({ nume: o.nume, motiv: `prea puține texte citite (${e.length + w.length}, trebuie ${PRAG_TEXTE})` }); continue; }
    const masura = (l, sursa) => (l.length ? stilometrie.masoara(l.map((t) => ({ text: t.text, sursa })), { nume }) : null);
    const canale = { email: forma(masura(e, 'email')), whatsapp: forma(masura(w, 'whatsapp'), { email: false }) };
    // pe email, răspunsurile și treburile noi, separat, doar cu destule texte din fiecare
    const raspunsuri = e.filter((t) => t.raspuns);
    const noi = e.filter((t) => t.raspuns === false);
    const emailFeluri = raspunsuri.length >= PRAG_FEL && noi.length >= PRAG_FEL ? { raspuns: forma(masura(raspunsuri, 'email')), nou: forma(masura(noi, 'email')) } : null;
    // cifrele pe toate textele, fiecare cu sursa lui (liniile rupte ale emailului se leagă doar la email)
    const toate = stilometrie.masoara([...e.map((t) => ({ text: t.text, sursa: 'email' })), ...w.map((t) => ({ text: t.text, sursa: 'whatsapp' }))], { nume });
    masurati.push({
      nume: o.nume, emailuri: e.length, whatsapp: w.length, rezerva: r.rezerve.some((x) => x.nume === o.nume),
      comun: { ...forma(toate), incheiere: canale.email ? canale.email.incheiere : null }, canale, email_feluri: emailFeluri, pe_canal: peCanal(canale),
      sursa: [e.length ? cate(e.length, 'email', 'emailuri') : null, w.length ? `${cate(w.length, 'zi', 'zile')} de mesaje WhatsApp` : null].filter(Boolean).join(', '),
    });
  }
  const rez = { la: ziLocala(), masurati, sariti, mai_putini: masurati.length < MINIM };
  cifre.scrie(personal, { oameni_voce: { masurat_la: rez.la, masurat: masurati, sariti_la_citire: sariti } });
  return rez;
}

module.exports = {
  numarul, persoane, alege, alegeInLoc, alesii, pentruPlan, scrieTexte, masoara, peCanal, forma, dinWhatsapp,
  LUNI, CANDIDATI, MINIM, MAXIM, PRAG_TEXTE, COTA, REZERVE, PRAG_CANAL, PRAG_DIFERENTA, PRAG_LUNGIME, PRAG_FEL,
};
