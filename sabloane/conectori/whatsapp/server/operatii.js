// WhatsApp personal: lista operațiilor componentei, sursa comună pentru serverul MCP (uneltele) și componentă (execuția).
// Din v1 (`tools/lib/whatsapp-operatii.js`), cu uneltele în engleză, verb_substantiv (pachetul 18): verificarea
// pachetului citește verbul din nume. `op` e numele operației la componentă, neschimbat față de v1.
//  - citirile: starea, conversațiile, mesajele, căutarea în arhivă, contactele, atașamentele, istoricul sincronizat;
//  - pregătirea (`prepare_operation`): o operație cu efect în afară se pregătește întâi și se arată omului întreagă
//    (blocul de prezentare, pe limba lui); parametrii tehnici rămân la componentă, legați de bloc prin amprentă;
//  - execuția (`execute_operation`): acțiunea `trimite-whatsapp`, la „întreabă” în drepturile omului; fereastra
//    aplicației îi arată blocul și îi cere acordul. Frâna și cheile de autonomie din v1 nu se preiau (§15).
// Fără dependențe npm.
'use strict';
const crypto = require('node:crypto');
const path = require('node:path');

// Textul cel mai lung al unei operații (de reglat după proba pe viu a ferestrei de aprobare).
const MAX_TEXT = 1500;

// Uneltele serverului MCP (numele, fără prefixul serverului; `op`, operația la componentă). `clasa`: citire | pregatire | executie.
const UNELTE = [
  { nume: 'get_status', op: 'stare', clasa: 'citire', ce: 'Starea conexiunii WhatsApp a omului de la calculator (asociată, conectată, modul, perioada arhivată).', parametri: {} },
  { nume: 'list_chats', op: 'conversatii', clasa: 'citire', ce: 'Conversațiile, cele mai recente întâi: nume, id, necitite, ultimul mesaj.', parametri: { limita: 'n', cauta: 's', doar_necitite: 'b' } },
  { nume: 'read_messages', op: 'mesaje', clasa: 'citire', ce: 'Mesajele unei conversații, din arhivă și, cu conexiunea pornită, din WhatsApp; fără confirmări de citire. Ora e a calculatorului, cu decalajul față de UTC („2026-12-17 10:31 +02:00”).', parametri: { conversatie: 's!', limita: 'n', inainte_de: 's', dupa: 's' } },
  { nume: 'search_messages', op: 'cauta', clasa: 'citire', ce: 'Caută text în arhiva locală a mesajelor (toate conversațiile sau una).', parametri: { text: 's!', conversatie: 's', limita: 'n' } },
  { nume: 'get_contact', op: 'contact', clasa: 'citire', ce: 'Datele unui contact sau ale unui grup (nume, număr, participanți).', parametri: { id: 's!' } },
  { nume: 'get_attachment', op: 'atasament', clasa: 'citire', ce: 'Atașamentul unui mesaj: imaginile și textul se întorc aici; restul, doar descrierea (fișierul rămâne în spațiul privat).', parametri: { mesaj: 's!' } },
  { nume: 'get_history', op: 'istoric', clasa: 'citire', ce: 'Ce perioadă e arhivată, pe conversație, și golurile cunoscute.', parametri: { conversatie: 's' } },
  { nume: 'list_prepared', op: 'pregatite', clasa: 'citire', ce: 'Operațiile pregătite care așteaptă acordul, cu blocul lor de prezentare.', parametri: {} },
  { nume: 'prepare_operation', op: 'pregateste', clasa: 'pregatire', ce: 'Pregătește o operație cu efect în WhatsApp (un mesaj text, un răspuns, o reacție etc.; fără atașamente, redirecționări sau blocări). Nu execută nimic: întoarce blocul de prezentare, care se arată omului întreg, iar execuția cere acordul lui.', parametri: { operatie: 's!', catre: 's', text: 's', raspuns_la: 's', mesaj: 's', emoji: 's', pentru_toti: 'b', conversatie: 's', actiune: 's', grup: 's', participanti: 'a' } },
  { nume: 'cancel_operation', op: 'anuleaza', clasa: 'pregatire', ce: 'Anulează o operație pregătită (nu mai poate fi executată).', parametri: { id: 's!' } },
  { nume: 'execute_operation', op: 'executa', clasa: 'executie', ce: 'Execută o operație pregătită: blocul de prezentare (`aprobare`) și id-ul, exact cum i le-a întors `prepare_operation` (câmpul `executa`), ca fereastra aplicației să-i arate omului ce aprobă, pe înțelesul lui. Aplicația îi cere aprobarea pentru acest apel; o schimbare cere o operație nouă.', parametri: { aprobare: 's!', id: 's!' } },
];

// Operațiile pregătite: tipul, cheia de autonomie, ce înseamnă și parametrii (s = text, b = da/nu, a = listă; „!” =
// obligatoriu). `actiuni`: valorile permise pentru `actiune`.
const OPERATII = {
  // Pachetul 21: nu se oferă ce e stricat în biblioteca de acum și nu reparăm (fișa, la limite): redirecționarea,
  // blocarea unui contact și atașamentele trimise. Codul lor din componentă și din adaptor rămâne, nefolosit.
  trimite: { ce: 'trimiterea unui mesaj', parametri: { catre: 's!', text: 's!', raspuns_la: 's' } },
  reactioneaza: { ce: 'o reacție la un mesaj', parametri: { mesaj: 's!', emoji: 's!' } },
  editeaza: { ce: 'editarea unui mesaj trimis', parametri: { mesaj: 's!', text: 's!' } },
  sterge: { ce: 'ștergerea unui mesaj', parametri: { mesaj: 's!', pentru_toti: 'b' } },
  marcheaza_citit: { ce: 'marcarea unei conversații ca citită (confirmări de citire trimise)', parametri: { conversatie: 's!' } },
  conversatie: { ce: 'o schimbare a unei conversații', parametri: { conversatie: 's!', actiune: 's!' }, actiuni: ['arhiveaza', 'dezarhiveaza', 'fixeaza', 'anuleaza_fixarea', 'amuteste', 'anuleaza_amutirea'] },
  grup: { ce: 'o schimbare într-un grup', parametri: { actiune: 's!', grup: 's', participanti: 'a', text: 's' }, actiuni: ['creeaza', 'adauga', 'scoate', 'subiect', 'descriere', 'paraseste'] },
  cont: { ce: 'o schimbare a contului (status, nume)', parametri: { actiune: 's!', text: 's!' }, actiuni: ['status', 'nume'] },
};


const TIPURI = { s: (v) => typeof v === 'string', b: (v) => typeof v === 'boolean', a: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string'), n: (v) => Number.isInteger(v) && v > 0 };

// Parametrii verificați după schemă: întoarce obiectul curat sau aruncă (cheie necunoscută, tip greșit, lipsă).
function verificaParametri(schema, p, ce) {
  const ob = p && typeof p === 'object' && !Array.isArray(p) ? p : {};
  const r = {};
  for (const [k, v] of Object.entries(ob)) {
    if (v === null || v === undefined) continue;
    if (!Object.hasOwn(schema, k)) throw new Error(`${ce}: parametrul „${k}” nu e cunoscut`);
    if (!TIPURI[schema[k].replace('!', '')](v)) throw new Error(`${ce}: parametrul „${k}” are o valoare de alt tip`);
    r[k] = v;
  }
  for (const [k, t] of Object.entries(schema)) if (t.endsWith('!') && (r[k] === undefined || r[k] === '')) throw new Error(`${ce}: lipsește „${k}”`);
  return r;
}

// Operația pregătită, verificată: { operatie, parametri } sau aruncă.
function verificaPregatire(p) {
  const ob = p && typeof p === 'object' ? { ...p } : {};
  const operatie = String(ob.operatie || '');
  const def = OPERATII[operatie];
  if (!def) throw new Error(`operația „${operatie}” nu există; cele posibile: ${Object.keys(OPERATII).join(', ')}`);
  delete ob.operatie;
  const parametri = verificaParametri(def.parametri, ob, `operația „${operatie}”`);
  if (def.actiuni && !def.actiuni.includes(parametri.actiune)) throw new Error(`operația „${operatie}”: acțiunea e una dintre ${def.actiuni.join(', ')}`);
  if (operatie === 'trimite' && !parametri.text && !(parametri.atasamente || []).length) throw new Error('trimiterea are nevoie de text sau de un atașament');
  // Un text lung ar putea fi tăiat de fereastra de aprobare: omul trebuie să vadă tot ce aprobă.
  if (typeof parametri.text === 'string' && parametri.text.length > MAX_TEXT) throw new Error(`textul are peste ${MAX_TEXT} de caractere: fereastra de aprobare l-ar putea arăta tăiat; se împarte în mai multe mesaje`);
  return { operatie, parametri };
}

// ---------- Blocul de prezentare ----------

// Numele unei ținte, cum apare în bloc. Numele vine din WhatsApp (un contact nesalvat și-l alege singur): nu poate desena
// rânduri noi (caracterele de control și de direcție devin spații), nu poate fi oricât de lung și nu se poate da drept
// contul tău, care are eticheta lui. La un id `@lid` (fără număr vizibil), numele e singurul indiciu: blocul o spune.
const ETICHETA_EU = 'tu (conversația cu tine)';
// Un text venit din afară (un nume din WhatsApp, numele unui fișier) pe un singur rând: caracterele de control și de
// direcție devin spații, iar lungimea e limitată. Așa nu poate desena rânduri noi în bloc.
const ascuns = (c) => { const k = c.codePointAt(0); return k < 0x20 || (k >= 0x7f && k <= 0x9f) || (k >= 0x200b && k <= 0x200f) || (k >= 0x2028 && k <= 0x202e) || (k >= 0x2060 && k <= 0x206f) || k === 0xfeff; };
// `mijloc`: un text prea lung se scurtează din mijloc, ca finalul (extensia unui fișier, ultimul folder) să rămână
// vizibil: un `.exe` lung nu se poate ascunde după tăiere (rolul de risc, 28 oct.).
function unRand(x, max = 60, { mijloc = false } = {}) {
  const n = x == null ? '' : [...String(x)].map((c) => (ascuns(c) ? ' ' : c)).join('').replace(/\s+/g, ' ').trim();
  if (n.length <= max) return n;
  if (!mijloc) return `${n.slice(0, max)}…`;
  const coada = Math.min(40, Math.floor(max / 3));
  return `${n.slice(0, max - coada - 1)}…${n.slice(-coada)}`;
}
// Numele, între ghilimele și separat de număr: un nume ales de contact nu poate închide ghilimelele (ghilimelele din el
// devin apostrofuri) și nu poate trece drept număr (un „+40 7…” în nume rămâne în ghilimele). La un id `@lid`, fără
// număr vizibil, blocul spune că numele poate fi ales chiar de contact.
function numeAfisat(nume, { eu = false, id = '' } = {}) {
  if (eu) return ETICHETA_EU;
  const n = unRand(nume).replace(/[„”“"«»]/g, "'");
  if (!n) return null;
  if (/^tu(\s|\(|$)/i.test(n)) return `„${n}” (un contact, nu tu)`;
  if (/@lid$/.test(String(id))) return `„${n}” (WhatsApp nu arată numărul, iar numele îl poate alege chiar contactul: verifică-l)`;
  return `„${n}”`;
}

// Numărul de telefon din id-ul unei persoane (`407…@c.us`), pe înțelesul omului: +40 7xx xxx xxx pentru România,
// altfel +<cifre>. Celelalte id-uri (`@lid`, grupuri) n-au număr: null.
function telefon(id) {
  const m = /^(\d{6,15})@c\.us$/.exec(String(id || ''));
  if (!m) return null;
  const d = m[1];
  return /^40\d{9}$/.test(d) ? `+40 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}` : `+${d}`;
}

// Cum apare o țintă (persoană, conversație, grup): numele, cu numărul când WhatsApp îl arată; fără nume, numărul;
// fără niciunul, id-ul (rar: o conversație necunoscută arhivei).
function tintaAfisata(id, nume) {
  if (nume === ETICHETA_EU) return nume;
  const tel = telefon(id);
  if (nume) return tel ? `${nume}, numărul ${tel}` : /@g\.us$/.test(String(id)) ? `grupul ${nume}` : nume;
  return tel || unRand(id, 80);
}

// Mărimea unui fișier, pe înțelesul omului.
function marime(octeti) {
  if (octeti == null || !Number.isFinite(Number(octeti))) return null;
  const o = Number(octeti);
  if (o < 1024) return `${o} octeți`;
  if (o < 1024 * 1024) return `${Math.round(o / 1024)} KB`;
  return `${(o / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

const ETICHETE = { catre: 'Către', mesaj: 'Mesajul', raspuns_la: 'Răspuns la', emoji: 'Reacția', pentru_toti: 'Pentru toți', conversatie: 'Conversația', actiune: 'Acțiunea', grup: 'Grupul', participanti: 'Participanți', contact: 'Contactul' };
const TINTE = new Set(['catre', 'conversatie', 'grup', 'contact']);

// Amprenta unei operații pregătite: din tip, parametri și numele rezolvate (ce vede omul), primele 8 semne hex.
function amprenta(op) {
  const canonic = JSON.stringify([op.operatie, Object.keys(op.parametri).sort().map((k) => [k, op.parametri[k]]), op.nume || {}]);
  return crypto.createHash('sha256').update(canonic).digest('hex').slice(0, 8);
}

// Blocul pe care omul trebuie să-l vadă întreg înaintea acordului, pe înțelesul lui (cererea proprietarului, 28 oct.
// 2026): fără id-ul operației, amprentă sau id-uri WhatsApp; ținta cu numele și numărul ei, fișierele cu nume, mărime și
// folder. `op`: { operatie, parametri, nume, atasamente } (`nume`: numele rezolvate ale țintelor și descrierea
// mesajelor vizate; `atasamente`: [{ nume, octeti, cale | din }]). Legătura cu parametrii tehnici o ține amprenta, la
// componentă. Textul mesajului e ultimul, ca să nu poată ascunde rândurile de dinainte.
function prezentare(op) {
  const def = OPERATII[op.operatie];
  const p = op.parametri;
  const nume = op.nume || {};
  const r = [`WhatsApp: ${def.ce}`];
  for (const k of ['catre', 'conversatie', 'grup', 'contact', 'mesaj', 'raspuns_la', 'actiune', 'emoji']) {
    if (p[k] === undefined) continue;
    let v;
    if (TINTE.has(k)) v = tintaAfisata(p[k], nume[k]);
    else if (k === 'actiune') v = String(p[k]).replace(/_/g, ' ');
    else v = nume[k] || unRand(p[k], 80);
    r.push(`${ETICHETE[k]}: ${v}`);
  }
  if (p.participanti) r.push(`${ETICHETE.participanti}: ${p.participanti.map((x) => telefon(x) || unRand(x, 80)).join(', ')}`);
  if (p.pentru_toti !== undefined) r.push(`${ETICHETE.pentru_toti}: ${p.pentru_toti ? 'da' : 'nu'}`);
  if (op.operatie === 'trimite') {
    const at = op.atasamente || [];
    // Fiecare atașament cu numele, mărimea și locul: folderul de pe calculator sau mesajul din care vine.
    const unul = (a) => {
      const det = [marime(a.octeti), a.cale ? `din ${unRand(path.dirname(a.cale), 200, { mijloc: true })}` : a.din ? `din ${a.din}` : null].filter(Boolean);
      return `${unRand(a.nume, 120, { mijloc: true })}${det.length ? ` (${det.join(', ')})` : ''}`;
    };
    if (!at.length) r.push('Atașamente: niciunul');
    else if (at.length === 1) r.push(`Atașament: ${unul(at[0])}`);
    else r.push('Atașamente:', ...at.map((a) => `- ${unul(a)}`));
  }
  if (p.text !== undefined) r.push(op.operatie === 'editeaza' ? 'Textul nou:' : 'Textul:', p.text);
  return r.join('\n');
}

// Parametrii din apelul `executa` sunt exact cei ai operației pregătite: aceleași chei, aceleași valori (listele în
// aceeași ordine). Orice diferență, și o cheie în plus sau în minus, înseamnă altă operație.
function aceiasiParametri(a, b) {
  const curat = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== null && v !== undefined));
  const x = curat(a);
  const y = curat(b);
  const kx = Object.keys(x).sort();
  const ky = Object.keys(y).sort();
  return kx.length === ky.length && kx.every((k, i) => k === ky[i] && JSON.stringify(x[k]) === JSON.stringify(y[k]));
}

module.exports = { UNELTE, OPERATII, MAX_TEXT, ETICHETA_EU, verificaParametri, verificaPregatire, amprenta, prezentare, aceiasiParametri, numeAfisat, telefon, marime, unRand };
