'use strict';
const temp = require('./temp');
const parinti = require('./parinti');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const t = require('../nucleu/taskuri');

const LIVIU = { de: 'om:liviu', client: 'claude', sesiune: 'abc' };

function locGol(cuParinti = true) {
  const loc = temp('founderos-taskuri-');
  fs.mkdirSync(path.join(loc, '.git'));
  return cuParinti ? parinti(loc) : loc;
}

test('creare: fișierul stă în folderul anului din id, cu contractul și istoricul; taskul n-are nevoie de părinte', () => {
  const loc = locGol(false);
  const S = t.creeaza(loc, { titlu: 'Verificarea lunară', responsabil: 'rol:ssm', pasi: ['Citește tabelul', 'Scrie raportul'] }, LIVIU);
  assert.match(S.id, /^t-\d{8}-[a-z0-9]{8}$/);
  assert.strictEqual(S.cale, `taskuri/${S.id.slice(2, 6)}/${S.id}.md`);
  assert.strictEqual(S.cale, t.caleTask(S.id));
  assert.ok(fs.existsSync(path.join(loc, 'taskuri', String(new Date().getUTCFullYear()), `${S.id}.md`)));
  const citit = t.citeste(loc, S.cale);
  assert.strictEqual(citit.editataInAfara, false);
  assert.strictEqual(citit.versiune, 1);
  assert.deepStrictEqual(citit.pasi.map((p) => p.text), ['Citește tabelul', 'Scrie raportul']);
  assert.deepStrictEqual(citit.istoric.map((e) => [e.tip, e.ce]), [['creare', 'A creat taskul.']]);
  assert.deepStrictEqual([citit.contract, citit.tip], ['task-v1', 'task']);
  assert.deepStrictEqual([citit.caz, citit.activitate, citit.proiect, citit.livrabil], [null, null, null, null], 'fără părinte, fără proiect implicit');
  assert.ok(!fs.existsSync(path.join(loc, 'proiecte')) && !fs.existsSync(path.join(loc, 'crestere')), 'nu apare niciun folder de proiect');
});

test('calea cu anul: un task din alt an se citește din folderul lui; pus în folderul altui an, se raportează', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  // același fișier, cu id-ul din 2025, în folderul 2025
  const vechi = 't-20251230-abcd2345';
  fs.mkdirSync(path.join(loc, 'taskuri', '2025'), { recursive: true });
  const { compune } = t;
  fs.writeFileSync(path.join(loc, 'taskuri', '2025', `${vechi}.md`), compune({ ...t.gaseste(loc, S.id), id: vechi }));
  assert.strictEqual(t.caleTask(vechi), `taskuri/2025/${vechi}.md`);
  assert.deepStrictEqual(t.toate(loc).map((x) => x.cale), [`taskuri/2025/${vechi}.md`, S.cale], 'anii, în ordine');
  const m = t.modifica(loc, vechi, { versiune: 1, termen: '2026-12-01' }, LIVIU);
  assert.strictEqual(m.cale, `taskuri/2025/${vechi}.md`, 'scris tot în folderul anului din id, nu în al anului curent');
  // un fișier pus de mână în folderul altui an nu e citit ca task: scrierea l-ar dubla
  fs.mkdirSync(path.join(loc, 'taskuri', '2024'), { recursive: true });
  fs.copyFileSync(path.join(loc, S.cale), path.join(loc, 'taskuri', '2024', `${S.id}.md`));
  assert.strictEqual(t.toate(loc).length, 2);
  assert.deepStrictEqual(t.ilizibile(loc).map((x) => x.cale), [`taskuri/2024/${S.id}.md`]);
  assert.match(t.ilizibile(loc)[0].mesaj, /folderul anului 2024/);
});

test('creare repetabilă: aceeași cheie nu face al doilea task; cheia unui caz dă și id-ul', () => {
  const loc = locGol();
  const a = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', creare: 'cerere-12345678' }, LIVIU);
  const b = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', creare: 'cerere-12345678' }, LIVIU);
  assert.strictEqual(a.id, b.id);
  const cerere = { titlu: 'Redactarea ofertei: Ofertă client X', responsabil: 'rol:vanzari', caz: 'ofertare-20261112-ab12cd34', activitate: 'redactare', creare: 'caz:ofertare-20261112-ab12cd34/redactare' };
  const r1 = t.creeaza(loc, cerere, { de: 'rol:vanzari' });
  const r2 = t.creeaza(loc, cerere, { de: 'rol:vanzari' });
  assert.strictEqual(r1.id, r2.id);
  assert.strictEqual(t.toate(loc).length, 2);
  // id-ul vine din cheie (sha, 8 caractere, în alfabetul id-urilor): în alt loc, aceeași cheie dă același id
  const ALFABET = 'abcdefghijkmnpqrstuvwxyz23456789';
  const sha = [...require('crypto').createHash('sha256').update(cerere.creare).digest().subarray(0, 8)].map((b) => ALFABET[b % 32]).join('');
  assert.strictEqual(r1.id.slice(-8), sha);
  // aceeași formă ca un task liber (proba 08: hex din ștafetă, alt alfabet din contract)
  for (const x of [a, r1]) assert.match(x.id, /^t-\d{8}-[a-km-np-z2-9]{8}$/);
  assert.strictEqual(t.creeaza(locGol(), cerere, { de: 'sistem' }).id, r1.id);
  assert.notStrictEqual(a.id.slice(-8), require('crypto').createHash('sha256').update('cerere-12345678').digest('hex').slice(0, 8), 'o cheie obișnuită nu dă id-ul');
  const citit = t.gaseste(loc, r1.id);
  assert.deepStrictEqual([citit.caz, citit.activitate, citit.creare, citit.contract], ['ofertare-20261112-ab12cd34', 'redactare', cerere.creare, 'task-v1']);
  assert.match(citit.istoric[0].ce, /^A creat taskul în cazul ofertare-20261112-ab12cd34\.$/);
  // aceeași cheie cu alți părinți sau cu alt titlu e altă cerere
  assert.throws(() => t.creeaza(loc, { ...cerere, activitate: 'trimitere' }, { de: 'rol:vanzari' }), (e) => e.cod === 'conflict' && e.task.id === r1.id);
  assert.throws(() => t.creeaza(loc, { ...cerere, titlu: 'Altceva' }, { de: 'rol:vanzari' }), (e) => e.cod === 'conflict');
  const p = { titlu: 'Y', responsabil: 'om:liviu', proiect: 'implementare-crm', livrabil: 'lista-campuri', creare: 'cerere-87654321' };
  const p1 = t.creeaza(loc, p, LIVIU);
  assert.strictEqual(t.creeaza(loc, p, LIVIU).id, p1.id);
  assert.throws(() => t.creeaza(loc, { ...p, livrabil: 'alt-livrabil' }, LIVIU), (e) => e.cod === 'conflict' && e.task.id === p1.id);
});

test('părinții: activitatea cere caz, livrabilul cere proiect, cazul și proiectul nu merg împreună; id-urile au forma lor', () => {
  const loc = locGol();
  const CAZ = 'ofertare-20261112-ab12cd34';
  for (const [parinti, mesaj] of [
    [{ activitate: 'redactare' }, /O activitate ține de un caz/], [{ livrabil: 'lista-campuri' }, /Un livrabil ține de un proiect/],
    [{ caz: CAZ, proiect: 'implementare-crm' }, /nu de amândouă/], [{ caz: 'ofertare' }, /Caz invalid/], [{ caz: CAZ, activitate: 'Redactare!' }, /Activitate invalidă/],
    [{ proiect: '../../../afara' }, /Proiect invalid/], [{ proiect: 'implementare-crm', livrabil: 'a/b' }, /Livrabil invalid/],
  ]) assert.throws(() => t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', ...parinti }, LIVIU), (e) => e.cod === 'validare' && mesaj.test(e.message), JSON.stringify(parinti));
  assert.deepStrictEqual(t.toate(loc), [], 'nimic nu s-a scris');
  // formele bune: cazul deschis de om, de timp și de email; cazul fără activitate; proiectul fără livrabil
  for (const caz of [CAZ, 'raport-lunar-2026-12-01', 'facturi-2026-12-01t09']) assert.strictEqual(t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', caz }, LIVIU).caz, caz);
  const P = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', proiect: 'implementare-crm' }, LIVIU);
  assert.deepStrictEqual([P.proiect, P.livrabil, P.caz], ['implementare-crm', null, null]);
  assert.match(P.istoric[0].ce, /^A creat taskul în proiectul implementare-crm\.$/);
  // aceleași reguli la modificare, pe starea de după schimbare
  for (const [schimbare, mesaj] of [
    [{ caz: CAZ }, /nu de amândouă/], [{ activitate: 'redactare' }, /O activitate ține de un caz/], [{ livrabil: 'Lista' }, /Livrabil invalid/],
  ]) assert.throws(() => t.modifica(loc, P.id, { versiune: 1, ...schimbare }, LIVIU), mesaj, JSON.stringify(schimbare));
  const L = t.modifica(loc, P.id, { versiune: 1, livrabil: 'lista-campuri' }, LIVIU);
  assert.throws(() => t.modifica(loc, P.id, { versiune: L.versiune, proiect: null }, LIVIU), /Un livrabil ține de un proiect/);
  // trecerea de la proiect la caz, dintr-o singură modificare; apoi fără niciun părinte
  const C = t.modifica(loc, P.id, { versiune: L.versiune, proiect: null, livrabil: null, caz: CAZ, activitate: 'redactare' }, LIVIU);
  assert.deepStrictEqual([C.caz, C.activitate, C.proiect, C.livrabil], [CAZ, 'redactare', null, null]);
  const F = t.modifica(loc, P.id, { versiune: C.versiune, caz: null, activitate: null }, LIVIU);
  assert.deepStrictEqual([F.caz, F.activitate, F.proiect, F.livrabil], [null, null, null, null]);
});

test('schimbarea livrabilului sau a proiectului nu mută fișierul taskului', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'Lista câmpurilor', responsabil: 'om:liviu', proiect: 'implementare-crm', livrabil: 'lista-campuri' }, LIVIU);
  const a = t.modifica(loc, S.id, { versiune: 1, livrabil: 'configurare' }, LIVIU);
  assert.deepStrictEqual([a.cale, a.livrabil, a.versiune], [S.cale, 'configurare', 2]);
  assert.strictEqual(a.istoric[a.istoric.length - 1].ce, 'A schimbat „livrabil”: lista-campuri → configurare.');
  const b = t.modifica(loc, S.id, { versiune: 2, proiect: 'site-nou', livrabil: null }, LIVIU);
  assert.deepStrictEqual([b.cale, b.proiect, b.livrabil], [S.cale, 'site-nou', null]);
  assert.deepStrictEqual(fs.readdirSync(path.join(loc, 'taskuri', S.id.slice(2, 6))), [`${S.id}.md`], 'un singur fișier, în același loc');
  assert.deepStrictEqual(fs.readdirSync(loc).sort(), ['.git', 'crestere', 'operational', 'taskuri'], 'nimic scris în altă parte');
  assert.strictEqual(t.gaseste(loc, S.id).proiect, 'site-nou');
});

test('versiunea: o modificare pe o versiune veche e refuzată, cu taskul actual', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  const v2 = t.modifica(loc, S.id, { versiune: 1, termen: '2026-12-01' }, LIVIU);
  assert.strictEqual(v2.versiune, 2);
  assert.throws(() => t.modifica(loc, S.id, { versiune: 1, termen: '2026-12-05' }, { de: 'om:madalina' }),
    (e) => e.cod === 'conflict' && e.task.termen === '2026-12-01' && /Taskul s-a schimbat între timp/.test(e.message));
  assert.throws(() => t.modifica(loc, S.id, { termen: '2026-12-05' }, LIVIU), /versiunea citită a taskului/);
});

test('fără schimbare reală, versiunea nu crește; pașii, comentariile, încheierea intră în istoric', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', pasi: ['Unu'] }, LIVIU);
  assert.strictEqual(t.modifica(loc, S.id, { versiune: 1, titlu: 'X' }, LIVIU).versiune, 1);
  const b = t.bifeaza(loc, S.id, { versiune: 1, pas: S.pasi[0].id }, LIVIU);
  assert.strictEqual(b.pasi[0].bifatDe, 'om:liviu');
  const c = t.comenteaza(loc, S.id, { text: 'Gata partea mea', mentiuni: ['om:madalina'] }, LIVIU);
  const k = t.contribuie(loc, S.id, { rezumat: 'Am citit tabelul', stare: 'partiala' }, { de: 'rol:ssm', client: 'claude' });
  const i = t.incheie(loc, S.id, { versiune: k.versiune, rezultat: 'reusita', explicatie: 'Totul la zi' }, LIVIU);
  assert.strictEqual(i.stare, 'incheiata');
  assert.deepStrictEqual(i.istoric.map((e) => e.tip), ['creare', 'pas', 'comentariu', 'contributie', 'incheiere']);
  assert.strictEqual(i.istoric[4].ce, 'A încheiat taskul: reușită. Totul la zi.');
  assert.strictEqual(c.comentarii[0].mentiuni[0], 'om:madalina');
  assert.throws(() => t.modifica(loc, S.id, { versiune: i.versiune, stare: 'incheiata' }, LIVIU), /incheie/);
});

test('cine scrie trebuie să fie un actor', () => {
  assert.throws(() => t.creeaza(locGol(), { titlu: 'X', responsabil: 'om:liviu' }, { de: 'liviu' }), /om:<id>/);
});

// Forma scrisă de biblioteca v1 (ghilimele, rânduri noi, obiecte pe un rând), cu cheile de acum: așa ajunge un task adus de migrare.
test('un task scris de altcineva în aceeași formă se citește fără conversie; amprenta falsă îl arată editat în afară', () => {
  const loc = locGol();
  const text = `---
contract: task-v1
id: t-20261031-h6asw4qq
tip: task
titlu: "Proba: termenele, cu \\"ghilimele\\" și # diez"
caz: null
activitate: null
proiect: null
livrabil: null
versiune: 3
responsabil: "om:liviu"
participanti: []
solicitant: "om:liviu"
continua: null
continuaMotiv: null
inceput: null
ziLucru: null
termen: null
durataMin: null
prioritate: normala
fel: null
stare: "de_facut"
motiv: null
verificator: null
rezultat: null
explicatie: null
criteriu: null
cerinte: []
cerere: null
blocataDe: null
ordine: null
recurenta: null
liste:
  - { id: l1, titlu: "" }
pasi:
  - { id: p22kv7s, lista: l1, text: "Pasul unu, cu: două puncte", executant: "rol:secretary", gata: true, bifatDe: "om:liviu", bifatLa: "2026-10-31T09:34:21Z", zi: null, promovat: null }
legaturi: []
contributii:
  - { id: cp7q2vknh, la: "2026-10-31T09:34:20Z", actor: "rol:secretary", executie: { client: claude, sesiune: e29106ff-c912, agent: null }, dovada: declarata, rezumat: "Rând\\nnou", stare: gata, pas: p22kv7s, materiale: [], amprentaCerere: "78163534ea80" }
verificari: []
predare: null
actiuni: []
comentarii: []
cos: null
creataDe: "om:liviu"
creataLa: "2026-10-31T09:32:45Z"
creataPrin: { canal: chat, client: claude, sesiune: e29106ff-c912, rol: secretary }
creare: null
actualizata: "2026-11-02T11:50:01Z"
modificataDe: "om:liviu"
istoric:
  - { la: "2026-10-31T09:32:45Z", de: "om:liviu", tip: creare, ce: "A creat taskul.", client: claude }
amprenta: 0000000000000000
---

## Descriere

Proba.
`;
  const rel = 'taskuri/2026/t-20261031-h6asw4qq.md';
  fs.mkdirSync(path.join(loc, 'taskuri', '2026'), { recursive: true });
  fs.writeFileSync(path.join(loc, rel), text);
  const S = t.citeste(loc, rel);
  assert.strictEqual(S.titlu, 'Proba: termenele, cu "ghilimele" și # diez');
  assert.strictEqual(S.pasi[0].text, 'Pasul unu, cu: două puncte');
  assert.strictEqual(S.contributii[0].rezumat, 'Rând\nnou');
  assert.deepStrictEqual(S.contributii[0].executie, { client: 'claude', sesiune: 'e29106ff-c912', agent: null });
  assert.strictEqual(S.descriere, 'Proba.');
  assert.strictEqual(S.editataInAfara, true, 'amprenta falsă: editat în afara operațiilor');
  // scris din nou de noi, amprenta se potrivește, iar citirea dă aceleași date
  const m = t.modifica(loc, S.id, { versiune: 3, termen: '2026-12-01' }, LIVIU);
  const din = t.citeste(loc, rel);
  assert.strictEqual(din.editataInAfara, false);
  assert.deepStrictEqual({ ...din, cale: null }, { ...m, cale: null, editataInAfara: false });
  // contractele vechi nu se mai citesc aici (le convertește migrarea), iar cheile scoase se raportează, nu se pierd
  fs.writeFileSync(path.join(loc, rel), text.replace('contract: task-v1', 'contract: sarcina-v2').replace('tip: task', 'tip: sarcina'));
  assert.throws(() => t.citeste(loc, rel), /nu e un task/);
  fs.writeFileSync(path.join(loc, rel), text.replace('ordine: null', 'ordine: null\netapa: analiza'));
  assert.throws(() => t.citeste(loc, rel), /chei pe care taskurile nu le cunosc \(etapa\)/);
});

test('taskul de împăcare: unul singur pentru aceleași variante, fără părinte', () => {
  const loc = locGol();
  const v = [{ cale: 'caiet/nota.md', varianta: 'caiet/nota.varianta-madalina-2026-11-10.md' }];
  const a = t.taskImpacare(loc, v, 'madalina');
  const b = t.taskImpacare(loc, v, 'madalina');
  assert.strictEqual(a.id, b.id);
  assert.strictEqual(a.responsabil, 'om:madalina');
  assert.match(a.pasi[0].text, /nota\.varianta-madalina/);
  assert.deepStrictEqual([a.caz, a.activitate, a.proiect, a.livrabil], [null, null, null, null]);
  assert.strictEqual(a.cale, t.caleTask(a.id));
  assert.strictEqual(t.taskImpacare(loc, [], 'madalina'), null);
});

test('un rol personal scrie în taskul organizației cu referința tehnică și semnează cu personajul', () => {
  const radacina = temp('founderos-semnatura-');
  const fisa = path.join(radacina, 'personal', 'roluri', 'personal-asistent');
  fs.mkdirSync(fisa, { recursive: true });
  fs.writeFileSync(path.join(fisa, 'fisa.md'), '---\nid: personal-asistent\npersonaj: "Janice Rand"\nsemneaza: "Janice (asistenta lui Liviu)"\n---\n');
  const organizatie = path.join(radacina, 'organizatii', 'yobi');
  fs.mkdirSync(path.join(organizatie, '.git'), { recursive: true });
  process.env.FOUNDEROS_OM = 'Liviu';
  const { main } = require('../task');
  const S = main(['creeaza', JSON.stringify({ titlu: 'Comanda', responsabil: 'om:liviu', de: 'rol:personal-asistent' }), '--loc', organizatie]);
  assert.strictEqual(S.creataDe, 'asistent:liviu');
  const C = main(['contribuie', S.id, JSON.stringify({ rezumat: 'Am pregătit ciorna.', de: 'rol:personal-asistent' }), '--loc', organizatie]);
  assert.strictEqual(C.contributii[0].actor, 'asistent:liviu');
  const text = fs.readFileSync(path.join(organizatie, C.cale), 'utf8');
  assert.match(text, /Janice \(asistenta lui Liviu\) \(gata\): Am pregătit ciorna\./);
  assert.doesNotMatch(text, /personal-asistent/);
});

test('comanda: lista arată cazul, activitatea, proiectul și livrabilul; încheierea unui task fără caz nu cere modulul cazurilor', () => {
  const loc = locGol();
  process.env.FOUNDEROS_OM = 'Liviu';
  const { main } = require('../task');
  const P = main(['creeaza', JSON.stringify({ titlu: 'Lista câmpurilor', responsabil: 'om:liviu', proiect: 'implementare-crm', livrabil: 'lista-campuri' }), '--loc', loc]);
  const C = main(['creeaza', JSON.stringify({ titlu: 'Redactarea ofertei', responsabil: 'om:liviu', caz: 'ofertare-20261112-ab12cd34', activitate: 'redactare' }), '--loc', loc]);
  const lista = main(['lista', '--loc', loc]);
  const rand = (id) => { const { titlu, stare, responsabil, termen, versiune, ...rest } = lista.find((x) => x.id === id); return rest; };
  assert.deepStrictEqual(rand(P.id), { id: P.id, caz: null, activitate: null, proiect: 'implementare-crm', livrabil: 'lista-campuri' });
  assert.deepStrictEqual(rand(C.id), { id: C.id, caz: 'ofertare-20261112-ab12cd34', activitate: 'redactare', proiect: null, livrabil: null });
  // fără caz, „subprocese” se scoate din cerere și răspunsul e taskul închis, fără „urmator”
  const I = main(['incheie', P.id, JSON.stringify({ versiune: 1, rezultat: 'reusita', subprocese: ['negociere'] }), '--loc', loc]);
  assert.deepStrictEqual([I.stare, I.rezultat, 'urmator' in I, 'cazInchis' in I], ['incheiata', 'reusita', false, false]);
  // un task al unui caz închis fără succes nu duce ștafeta mai departe
  const N = main(['incheie', C.id, JSON.stringify({ versiune: 1, rezultat: 'nereusita', explicatie: 'clientul a renunțat' }), '--loc', loc]);
  assert.deepStrictEqual([N.stare, N.rezultat, 'urmator' in N], ['incheiata', 'nereusita', false]);
  assert.deepStrictEqual(main(['lista', '--loc', loc]), []);
  assert.strictEqual(main(['ajutor']), null);
});

// Comportamentele de mai jos sunt cele din v1 (`tests/punte-sarcini.test.js`, `punte-acceptare` C12), pe nucleul v2.
test('varianta lăsată de sincronizare nu e al doilea task; un fișier de task ilizibil se raportează', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  const an = S.id.slice(2, 6);
  const dir = path.join(loc, 'taskuri', an);
  fs.copyFileSync(path.join(dir, `${S.id}.md`), path.join(dir, `${S.id}.varianta-madalina-2026-11-11.md`));
  assert.deepStrictEqual(t.toate(loc).map((x) => x.id), [S.id]);
  assert.deepStrictEqual(t.ilizibile(loc), []);
  fs.writeFileSync(path.join(dir, `t-${an}1111-stricata.md`), '---\ncontract: task-v1\ntip: nota\n---\n');
  assert.deepStrictEqual(t.toate(loc).map((x) => x.id), [S.id]);
  assert.deepStrictEqual(t.ilizibile(loc).map((x) => x.cale), [`taskuri/${an}/t-${an}1111-stricata.md`]);
  assert.match(t.ilizibile(loc)[0].mesaj, /nu e un task/);
  const lista = require('../task').main(['lista', '--loc', loc]);
  assert.deepStrictEqual([lista.taskuri.length, lista.ilizibile.length], [1, 1]);
});

test('crearea reluată: altă cerere sub aceeași cheie e conflict, nu primește tăcut taskul vechi', () => {
  const loc = locGol();
  const a = t.creeaza(loc, { titlu: 'Comanda de blaturi', responsabil: 'om:liviu', creare: 'cerere-12345678' }, LIVIU);
  assert.throws(() => t.creeaza(loc, { titlu: 'Altceva', responsabil: 'om:liviu', creare: 'cerere-12345678' }, LIVIU), (e) => e.cod === 'conflict' && e.task.id === a.id && /alt task/.test(e.message));
});

test('modificarea validează: dată reală, actor, proiect cu id bun, titlu, prioritate', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  for (const [schimbare, mesaj] of [
    [{ termen: '2026-02-30' }, /dată de forma/], [{ ziLucru: 'mâine' }, /dată de forma/], [{ responsabil: 'Worf' }, /om:<id>/], [{ responsabil: null }, /om:<id>/],
    [{ verificator: 'cineva' }, /om:<id>/], [{ proiect: '../../../afara' }, /Proiect invalid/], [{ titlu: '   ' }, /Taskul are nevoie de un titlu/], [{ prioritate: 'maxima' }, /Prioritatea/],
    [{ etapa: 'analiza' }, /nu se schimbă așa/], [{ rulare: 'x' }, /nu se schimbă așa/],
  ]) assert.throws(() => t.modifica(loc, S.id, { versiune: 1, ...schimbare }, LIVIU), mesaj, JSON.stringify(schimbare));
  assert.throws(() => t.creeaza(loc, { titlu: 'Y', responsabil: 'om:liviu', termen: '31.12.2026' }, LIVIU), /dată de forma/);
  assert.strictEqual(t.gaseste(loc, S.id).versiune, 1, 'nimic nu s-a scris');
  assert.strictEqual(t.modifica(loc, S.id, { versiune: 1, verificator: null, termen: null }, LIVIU).versiune, 1);
});

test('mutarea zilei intră în istoric cu valoarea veche și cea nouă', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', termen: '2026-12-01' }, LIVIU);
  const v2 = t.modifica(loc, S.id, { versiune: 1, termen: '2026-12-05', descriere: 'o descriere nouă, mai lungă decât încape pe un rând de istoric, așa că rămâne doar numele câmpului' }, LIVIU);
  assert.deepStrictEqual(v2.istoric.slice(1).map((e) => e.ce), ['A schimbat „termen”: 2026-12-01 → 2026-12-05.', 'A schimbat „descriere”.']);
});

test('așteptarea cere motiv; taskul închis nu se modifică până nu e redeschis', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  assert.throws(() => t.modifica(loc, S.id, { versiune: 1, stare: 'asteapta' }, LIVIU), /motivul e obligatoriu/);
  const a = t.modifica(loc, S.id, { versiune: 1, stare: 'asteapta', motiv: 'oferta furnizorului' }, LIVIU);
  assert.match(a.istoric.map((e) => e.ce).join(' '), /Starea: de_facut → asteapta \(oferta furnizorului\)\./);
  const l = t.modifica(loc, S.id, { versiune: a.versiune, stare: 'in_lucru' }, LIVIU);
  assert.strictEqual(l.motiv, null, 'motivul pleacă odată cu așteptarea');
  const i = t.incheie(loc, S.id, { versiune: l.versiune, rezultat: 'reusita' }, LIVIU);
  assert.throws(() => t.modifica(loc, S.id, { versiune: i.versiune, termen: '2026-12-01' }, LIVIU), /Taskul e închis\. Redeschide-l întâi/);
  assert.throws(() => t.modifica(loc, S.id, { versiune: i.versiune, stare: 'anulata' }, LIVIU), /se fac cu „incheie”/);
  const r = t.modifica(loc, S.id, { versiune: i.versiune, stare: 'de_facut' }, LIVIU);
  assert.deepStrictEqual([r.stare, r.rezultat, r.explicatie], ['de_facut', null, null]);
  assert.match(r.istoric.map((e) => e.ce).join(' '), /A redeschis taskul \(era încheiat cu succes\)\./);
});

test('încheierea fără succes și anularea cer explicație; un task închis nu se închide a doua oară altfel', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  assert.throws(() => t.incheie(loc, S.id, { versiune: 1, rezultat: 'nereusita' }, LIVIU), /explicația e obligatorie/);
  assert.throws(() => t.incheie(loc, S.id, { versiune: 1, rezultat: 'anulata', explicatie: ' ' }, LIVIU), /explicația e obligatorie/);
  const n = t.incheie(loc, S.id, { versiune: 1, rezultat: 'nereusita', explicatie: 'furnizorul a renunțat' }, LIVIU);
  assert.deepStrictEqual([n.stare, n.rezultat], ['incheiata', 'nereusita']);
  assert.strictEqual(t.incheie(loc, S.id, { versiune: n.versiune, rezultat: 'nereusita', explicatie: 'furnizorul a renunțat' }, LIVIU).versiune, n.versiune, 'aceeași încheiere, reluată, nu schimbă nimic');
  assert.throws(() => t.incheie(loc, S.id, { versiune: n.versiune, rezultat: 'reusita' }, { de: 'sistem' }), /Taskul e deja închis/);
  const T = t.creeaza(loc, { titlu: 'Y', responsabil: 'om:liviu' }, LIVIU);
  const an = t.incheie(loc, T.id, { versiune: 1, rezultat: 'anulata', explicatie: 'nu mai e nevoie' }, LIVIU);
  assert.deepStrictEqual([an.stare, an.rezultat, an.explicatie], ['anulata', null, 'nu mai e nevoie']);
  assert.strictEqual(an.istoric[an.istoric.length - 1].ce, 'A anulat taskul: nu mai e nevoie');
});

test('contribuția reluată din aceeași sesiune nu se scrie a doua oară', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu' }, LIVIU);
  t.contribuie(loc, S.id, { rezumat: 'Am citit tabelul.' }, LIVIU);
  t.contribuie(loc, S.id, { rezumat: 'Am citit tabelul.' }, LIVIU);
  t.contribuie(loc, S.id, { rezumat: 'Am citit tabelul.' }, { ...LIVIU, sesiune: 'alta' });
  assert.strictEqual(t.gaseste(loc, S.id).contributii.length, 2);
});

test('pas: un pas se corectează și se scoate, cu istoric; o cheie necunoscută nu se pierde, taskul se raportează', () => {
  const loc = locGol();
  const S = t.creeaza(loc, { titlu: 'Oferta', responsabil: 'om:liviu', pasi: ['Cere pretul', 'Trimite'] }, LIVIU);
  const a = t.schimbaPas(loc, S.id, { versiune: 1, pas: S.pasi[0].id, text: 'Cere prețul' }, LIVIU);
  assert.deepStrictEqual(a.pasi.map((p) => p.text), ['Cere prețul', 'Trimite']);
  const b = t.schimbaPas(loc, S.id, { versiune: a.versiune, pas: S.pasi[1].id, sterge: true }, LIVIU);
  assert.deepStrictEqual(b.pasi.map((p) => p.text), ['Cere prețul']);
  assert.match(b.istoric[b.istoric.length - 1].ce, /A scos pasul „Trimite”/);
  assert.throws(() => t.schimbaPas(loc, S.id, { versiune: b.versiune, pas: 'pxxxxxx', text: 'x' }, LIVIU), /Taskul n-are pasul/);
  const abs = path.join(loc, S.cale);
  fs.writeFileSync(abs, fs.readFileSync(abs, 'utf8').replace(/^titlu:/m, 'culoare: rosie\ntitlu:'));
  assert.deepStrictEqual(t.toate(loc), []);
  assert.match(t.ilizibile(loc)[0].mesaj, /culoare/);
  assert.match(fs.readFileSync(abs, 'utf8'), /culoare: rosie/, 'fișierul rămâne neatins');
});

test('pazele din v1, reluate (citirea critică din 12 nov.): legăturile există, câmpurile creării rămân, motivul, pașii, contribuția', () => {
  const loc = locGol();
  const CAZ = 'ofertare-20261112-ab12cd34';
  for (const [parinti_, mesaj] of [
    [{ caz: 'ofertare-20261112-zzzzzzzz' }, /Cazul ofertare-20261112-zzzzzzzz nu există/],
    [{ caz: CAZ, activitate: 'negociere' }, /nu e în procesul cazului/],
    [{ proiect: 'nu-exista' }, /Proiectul „nu-exista” nu există/],
    [{ proiect: 'site-nou', livrabil: 'lista-campuri' }, /nu e în proiectul „site-nou”/],
  ]) assert.throws(() => t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', ...parinti_ }, LIVIU), mesaj);
  const S = t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', proiect: 'implementare-crm', inceput: '2026-11-12', durataMin: 30, ordine: 3, recurenta: 'lunar', blocataDe: ['t-20261112-aaaaaaaa'] }, LIVIU);
  assert.deepStrictEqual([S.inceput, S.durataMin, S.ordine, S.recurenta, S.blocataDe], ['2026-11-12', 30, 3, 'lunar', ['t-20261112-aaaaaaaa']]);
  assert.throws(() => t.modifica(loc, S.id, { versiune: 1, livrabil: 'nu-e' }, LIVIU), /nu e în proiectul/);
  assert.throws(() => t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', participanti: 'om:ana' }, LIVIU), /Participanții sunt o listă/);
  assert.throws(() => t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', durataMin: 'o oră' }, LIVIU), /durataMin/);
  const A = t.modifica(loc, S.id, { versiune: 1, stare: 'asteapta', motiv: 'oferta furnizorului' }, LIVIU);
  assert.throws(() => t.modifica(loc, S.id, { versiune: A.versiune, motiv: '' }, LIVIU), /motivul e obligatoriu/);
  for (const [pas, mesaj] of [[{ text: 'a', lista: 'l9' }, /Lista nu există/], [{ text: 'a', zi: '2026-13-01' }, /„zi”/], [{ text: 'a', executant: 'Ana' }, /Executantul/]]) {
    assert.throws(() => t.adaugaPas(loc, S.id, { versiune: A.versiune, ...pas }, LIVIU), mesaj);
  }
  assert.throws(() => t.creeaza(loc, { titlu: 'X', responsabil: 'om:liviu', pasi: [{ text: 'a', zi: 'mâine' }] }, LIVIU), /„zi”/);
  assert.throws(() => t.contribuie(loc, S.id, { rezumat: 'gata', pas: 'pnuexista' }, LIVIU), /Pasul nu există/);
});

test('împăcarea unei note din caietul unui rol ajunge la titularul rolului; altfel la cel care sincronizează (13; proba 11)', () => {
  const loc = locGol();
  fs.mkdirSync(path.join(loc, 'roluri', 'calitate'), { recursive: true });
  fs.writeFileSync(path.join(loc, 'roluri', 'calitate', 'fisa.md'), '---\nid: calitate\ntitular: liviu\n---\n');
  const nota = [{ cale: 'roluri/calitate/caiet/prag.md', varianta: 'roluri/calitate/caiet/prag.varianta-ilinca-2026-11-12.md' }];
  assert.strictEqual(t.taskImpacare(loc, nota, 'ilinca').responsabil, 'om:liviu');
  const amestec = [...nota, { cale: 'memorie/stare.md', varianta: 'memorie/stare.varianta-ilinca-2026-11-12.md' }];
  assert.strictEqual(t.taskImpacare(loc, amestec, 'ilinca').responsabil, 'om:ilinca');
  const faraTitular = [{ cale: 'roluri/fara/caiet.md', varianta: 'roluri/fara/caiet.varianta-ilinca-2026-11-12.md' }];
  assert.strictEqual(t.taskImpacare(loc, faraTitular, 'ilinca').responsabil, 'om:ilinca');
});
