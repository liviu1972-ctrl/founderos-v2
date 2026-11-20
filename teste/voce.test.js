'use strict';
// Primirea unui om nou (S37): locul personal vine cu asistentul pornit și onboardingul de făcut; emailurile dintr-un
// folder devin corpusul vocii și firele testului (cele din test nu intră în corpus); parolele se semnalează fără
// valoare; rezultatul testului ajunge în profilul omului; orice loc știe să scrie în vocea lui.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' });
const voce = require('../nucleu/voce');

const node = (args, cwd) => execFileSync('node', args, { cwd, stdio: 'pipe', encoding: 'utf8', env: process.env });

function asezare() {
  const radacina = temp('founderos-om-nou-');
  process.env.FOUNDEROS_CLAUDE_HOME = path.join(radacina, 'profil-claude');
  const personal = path.join(radacina, 'personal');
  node([path.join(PROGRAM, 'loc-nou.js'), personal, '--nume', 'Ana Pop', '--fel', 'personal', '--om', 'ana', '--nume-om', 'Ana Pop', '--asistent', 'Ada'], radacina);
  return { radacina, personal };
}

const EU = 'ana@exemplu.test';
function eml({ id, de, catre, data, subiect, raspunsLa, corp, extra = '' }) {
  return `Message-ID: <${id}>\nFrom: ${de}\nTo: ${catre}\nDate: ${data}\nSubject: ${subiect}\n${raspunsLa ? `In-Reply-To: <${raspunsLa}>\n` : ''}${extra}\n${corp}`;
}

test('emailul: antet codat, multipart cu quoted-printable, base64, antet românesc; doar textul lui, fără citat și semnătură', () => {
  const qp = 'Subject: =?UTF-8?B?' + Buffer.from('Ofertă nouă').toString('base64') + '?=\nFrom: X <x@a.test>\nTo: ana@exemplu.test\nContent-Type: multipart/alternative; boundary="b1"\n\n--b1\nContent-Type: text/plain; charset=utf-8\nContent-Transfer-Encoding: quoted-printable\n\nBun=C4=83 ziua, v=C4=83 trimit oferta.\n--b1\nContent-Type: text/html\n\n<p>html</p>\n--b1--\n';
  const m = voce.parseazaEmail(qp);
  assert.strictEqual(m.subiect, 'Ofertă nouă');
  assert.strictEqual(m.de, 'x@a.test');
  assert.strictEqual(m.corp.trim(), 'Bună ziua, vă trimit oferta.');
  const b64 = voce.parseazaEmail(`From: a@b.test\nContent-Transfer-Encoding: base64\n\n${Buffer.from('Salut, revin mâine.').toString('base64')}`);
  assert.strictEqual(b64.corp, 'Salut, revin mâine.');
  const ro = voce.parseazaEmail('De: Ana <ana@exemplu.test>\nCătre: b@c.test\nData: 2026-10-01\nSubiect: Re: plata\nRăspuns-la: abc\n\ntext');
  assert.deepStrictEqual([ro.de, ro.catre, ro.data, ro.raspunsLa], ['ana@exemplu.test', ['b@c.test'], '2026-10-01', 'abc']);
  const propriu = voce.corpPropriu('ok, merge joi.\n\nAna\n-- \nAna Pop | 0700\n\nOn Mon, 3 Nov 2026, X <x@a.test> wrote:\n> vrei joi?');
  assert.strictEqual(propriu, 'ok, merge joi.\n\nAna');
  assert.strictEqual(voce.corpPropriu('da\n\nÎn 3 nov. 2026, X a scris:\n> ceva'), 'da');
});

test('locul personal al unui om nou: asistentul pornit, cu onboardingul de făcut, și formularele profilului', () => {
  const { radacina, personal } = asezare();
  const fisa = fs.readFileSync(path.join(personal, 'roluri', 'personal-asistent', 'fisa.md'), 'utf8');
  assert.match(fisa, /^personaj: "Ada"$/m);
  assert.match(fisa, /^semneaza: "Ada \(asistent personal, pentru Ana Pop\)"$/m);
  // neutre ca gen (13): fără „lui” și „el” despre om, în fișă și în formularele profilului
  assert.doesNotMatch(fisa, /\blui\b|\bel\b/);
  assert.match(fisa, /^onboarding: de-facut$/m);
  assert.doesNotMatch(fisa, /stare: pregatit/, 'asistentul e pornit');
  assert.ok(fs.existsSync(path.join(personal, 'roluri', 'personal-asistent', 'indrumari', 'onboarding.md')));
  // 13: testul vocii rămâne cu stele; R5 confirmă forma pe categorii; ghidul cere cel puțin 20 de răspunsuri ale omului
  const ob = fs.readFileSync(path.join(personal, 'roluri', 'personal-asistent', 'indrumari', 'onboarding.md'), 'utf8');
  assert.match(ob, /Dă fiecăruia 1–5 stele/);
  assert.match(ob, /\*\*R5\. Fundația, scurtă\.\*\*[^\n]*forma, pe categorii de destinatari[^\n]*diacriticele, literele mici[^\n]*omul confirmă/);
  assert.doesNotMatch(ob, /\blui \{\{|\blui [A-Z]|\bel\b/);
  assert.match(fs.readFileSync(path.join(PROGRAM, 'docs', 'om-nou.md'), 'utf8'), /cel puțin 20 de răspunsuri ale tale/);
  for (const f of ['de-confirmat.md', 'profil.md', 'oameni.md', 'stil-de-lucru.md', 'obiective.md', 'surse.md', 'voce.md', 'voce-detaliat.md', 'whatsapp.md']) {
    const t = fs.readFileSync(path.join(personal, 'cunoastere', 'profil', f), 'utf8');
    assert.doesNotMatch(t, /\{\{/, `${f}: rămas un loc gol din șablon`);
    assert.doesNotMatch(t, /\blui\b|\bel\b/, `${f}: neutru ca gen`);
  }
  assert.match(fs.readFileSync(path.join(personal, 'roluri', 'harta.md'), 'utf8'), /\*\*Ada\*\*, Asistent personal[^\n]*onboardingul\. Onboardingul nu e făcut: la prima treabă începe cu `roluri\/personal-asistent\/indrumari\/onboarding\.md`/);
  assert.match(fs.readFileSync(path.join(process.env.FOUNDEROS_CLAUDE_HOME, 'agents', 'personal-asistent.md'), 'utf8'), /Rolul personal „Ada” \(Asistent personal\) pentru Ana Pop/);
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: personal, encoding: 'utf8' }).trim(), '', 'totul e comis');
  // o organizație de pe același calculator știe vocea omului
  const org = path.join(radacina, 'organizatii', 'zefir');
  node([path.join(PROGRAM, 'loc-nou.js'), org, '--nume', 'Zefir', '--fel', 'organizatie', '--om', 'ana', '--nume-om', 'Ana Pop'], radacina);
  assert.match(fs.readFileSync(path.join(org, 'CLAUDE.md'), 'utf8'), /în numele lui \(email, mesaj\), cerut oricui, îl scrii în vocea lui: `\.\.\/\.\.\/personal\/cunoastere\/profil\/voce\.md`/);
  // un loc de organizație nu primește asistentul
  assert.ok(!fs.existsSync(path.join(org, 'roluri', 'personal-asistent')));
});

function folderEmailuri(dir, { fire = 12, singure = 4 } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < fire; i++) {
    const cine = i % 2 ? 'client@magazin.test' : 'furnizor@moara.test';
    fs.writeFileSync(path.join(dir, `p${i}.eml`), eml({ id: `p${i}@x`, de: cine, catre: EU, data: `Mon, ${i + 1} Sep 2026 09:00:00 +0300`, subiect: `Comanda ${i}`, corp: `Bună ziua, puteți confirma comanda ${i} până vineri?` }));
    // un răspuns legat prin In-Reply-To, altul doar prin subiect
    fs.writeFileSync(path.join(dir, `r${i}.eml`), eml({ id: `comanda-${i}-raspuns@mail.exemplu.test`, de: `Ana Pop <${EU}>`, catre: cine, data: `Mon, ${i + 1} Sep 2026 11:00:00 +0300`, subiect: `Re: Comanda ${i}`, raspunsLa: i % 3 ? `p${i}@x` : '', corp: `buna, da confirm comanda ${i} pana vineri, revin cu factura\n\nOn Mon, X wrote:\n> Bună ziua` }));
  }
  for (let i = 0; i < singure; i++) fs.writeFileSync(path.join(dir, `s${i}.txt`), `De: ${EU}\nCătre: echipa@zefir.test\nData: 2026-10-0${i + 1}\nSubiect: program\n\nsalut echipa, maine incepem la 7, va rog sa fiti la timp ${i}`);
  fs.writeFileSync(path.join(dir, 'parola.eml'), eml({ id: 'pw@x', de: 'it@zefir.test', catre: EU, data: 'Tue, 1 Oct 2026 10:00:00 +0300', subiect: 'cont nou', corp: 'Contul tău:\nutilizator: ana\nparola: Zefir#2026' }));
  fs.writeFileSync(path.join(dir, 'fwd.eml'), eml({ id: 'fw@x', de: EU, catre: 'x@y.test', data: 'Tue, 1 Oct 2026 10:00:00 +0300', subiect: 'Fwd: ceva', corp: 'Fwd: uite\n---------- Forwarded message ---------\nDe la x' }));
}

test('importul din folder: firele testului nu intră în corpus, rezervele ies, parolele se spun fără valoare, nimic în Git', () => {
  const { radacina, personal } = asezare();
  const sursa = path.join(radacina, 'emailuri');
  folderEmailuri(sursa);
  fs.writeFileSync(path.join(radacina, 'categorii.json'), JSON.stringify({ 'magazin.test': 'clienti', 'moara.test': 'furnizori', 'zefir.test': 'echipa' }));
  fs.writeFileSync(path.join(sursa, 'sora.txt'), `De: ${EU}
Către: sora@familie.test
Data: 2026-11-07
Subiect: duminica

vin duminica la mama, cum se mai simte?`);
  const r = JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'importa', sursa, '--adrese', EU, '--categorii', path.join(radacina, 'categorii.json'), '--fara', 'familie.test'], personal));
  assert.strictEqual(r.mesaje, 12 * 2 + 4 + 2);
  assert.strictEqual(r.nu_se_citesc, 1, 'ce a spus omul că nu se citește lipsește cu totul');
  assert.strictEqual(r.ale_lui, 12 + 4 + 1);
  assert.deepStrictEqual(r.rezerve, { 'redirecționat': 1 });
  assert.strictEqual(r.fire, 12, 'toate răspunsurile sunt legate de mesajul primit, prin In-Reply-To sau prin subiect');
  assert.strictEqual(r.fire_pentru_test, 10);
  assert.strictEqual(r.corpus, 2 + 4);
  assert.deepStrictEqual(Object.keys(r.amprenta).sort(), ['clienti', 'echipa', 'furnizori'].filter((c) => r.amprenta[c]).sort());
  assert.ok(r.amprenta.echipa.diacritice < 0.5, 'textele lui sunt necorectate: lipsa diacriticelor e dată');
  // din v1 (`rataImitata`), adusă pe 21 nov.: asistentul imită forma omului mult mai rar, cu rata spusă în cuvinte
  assert.ok(r.imitare.echipa.curat === false && r.imitare.echipa.diacritice_omise > 0 && r.imitare.echipa.diacritice_omise <= (1 - r.amprenta.echipa.diacritice) / 5 + 0.001, 'diacriticele, de 5 ori mai rar');
  assert.match(r.imitare.echipa.text, /fără diacritice cam un cuvânt din \d+ dintre cele care le cer/);
  const { cumImita } = require('../nucleu/voce');
  assert.match(cumImita({ greseli_la_100: 0.25, diacritice_omise: 0, curat: false }).text, /^o greșeală mică .* la cam 400 de cuvinte$/);
  assert.match(cumImita({ greseli_la_100: 0, diacritice_omise: 0, curat: true }).text, /scrii curat/);
  assert.deepStrictEqual(r.parole, [{ fisier: 'parola.eml', data: '2026-10-01', linie: 3, tip: 'parolă în clar' }]);
  assert.doesNotMatch(JSON.stringify(r), /Zefir#2026/);
  const v = path.join(personal, '.founderos', 'voce');
  const fire = JSON.parse(fs.readFileSync(path.join(v, 'quiz', 'fire.json'), 'utf8'));
  const corpus = fs.readFileSync(path.join(v, 'corpus.md'), 'utf8');
  for (const f of fire.filter((x) => !x.in_esantion)) assert.ok(!corpus.includes(`comanda ${f.raspuns_om.match(/comanda (\d+)/)[1]} pana`), 'un fir al testului a ajuns în corpus');
  assert.doesNotMatch(corpus, /On Mon|> Bună/, 'fără citate');
  assert.match(corpus, /maine incepem la 7/, 'textul lui, necorectat');
  assert.doesNotMatch(corpus, /mama/);
  // corpusul nu intră în Git; în profil apar doar cifrele (cifre.yaml), scrise de program
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: personal, encoding: 'utf8' }).trim(), '?? cunoastere/profil/cifre.yaml', 'corpusul nu intră în Git');
  const c = require('../nucleu/cifre').citeste(personal);
  assert.deepStrictEqual([c.emailuri.citite, c.emailuri.adrese, c.emailuri.nu_se_citesc, c.emailuri.citite_pe_ani, c.emailuri.primul_an], [17, 1, 1, { 2026: 17 }, 2026]);
  assert.strictEqual(c.voce.texte, r.corpus, 'vocea măsurată pe corpus, fără firele testului');
  assert.strictEqual(c.voce.ore[11], 2, 'ora din antet, în fusul celui care a scris');
  assert.doesNotMatch(fs.readFileSync(path.join(personal, 'cunoastere', 'profil', 'cifre.yaml'), 'utf8'), /comanda \d|maine incepem|magazin\.test/, 'doar cifre și expresii scurte');

  // testul vocii, cap-coadă, prin comandă; rezultatul ajunge în profilul omului
  const p = JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'quiz', 'pregateste'], personal));
  assert.strictEqual(p.pentru_os, 5);
  const pentru = JSON.parse(fs.readFileSync(path.join(v, 'quiz', 'pentru-os-1.json'), 'utf8'));
  fs.writeFileSync(path.join(v, 'quiz', 'raspunsuri-os-1.json'), JSON.stringify(Object.fromEntries(pentru.map((x) => [x.id, `buna, confirm si revin cu factura pana vineri ${x.id}`]))));
  node([path.join(PROGRAM, 'voce.js'), 'quiz', 'construieste'], personal);
  const vedere = JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'quiz', 'vedere'], personal));
  assert.strictEqual(vedere.itemi.length, 10);
  for (const i of vedere.itemi) node([path.join(PROGRAM, 'voce.js'), 'quiz', 'noteaza', '--text', String(i.nr), '--nota', '4'], personal);
  const d = JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'quiz', 'dezvaluie'], personal));
  assert.strictEqual(d.scor.pacalit_procent, 100);
  node([path.join(PROGRAM, 'voce.js'), 'quiz', 'tradare', '--text', 'semnătura lipsă'], personal);
  // din organizație, comanda lucrează tot în locul personal
  const org = path.join(radacina, 'organizatii', 'zefir');
  node([path.join(PROGRAM, 'loc-nou.js'), org, '--nume', 'Zefir', '--fel', 'organizatie', '--om', 'ana', '--nume-om', 'Ana Pop'], radacina);
  node([path.join(PROGRAM, 'voce.js'), 'quiz', 'scrie-voce'], org);
  const detaliat = fs.readFileSync(path.join(personal, 'cunoastere', 'profil', 'voce-detaliat.md'), 'utf8');
  assert.match(detaliat, /Păcălit în medie: 100%/);
  assert.match(detaliat, /semnătura lipsă \(calupul 1; confirmat de om\)/);
  assert.strictEqual((detaliat.match(/quiz-voce:inceput/g) || []).length, 1);
  // rezultatul testului rămâne în cifre și după ștergerea corpusului: scorul, notele, autorii, fără texte
  const tv = require('../nucleu/cifre').citeste(personal).test_vocii;
  assert.deepStrictEqual([tv.calupuri, tv.pacalit, tv.note.length, tv.tradari, tv.note.filter((n) => n.autor === 'tu').length], [1, 100, 10, 1, 5]);
  assert.strictEqual(JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'sterge'], personal)).sters, true);
  assert.ok(!fs.existsSync(v));
});

test('noteaza: ce știe doar asistentul ajunge în cifre.yaml; costul citirii se măsoară din transcrierea sesiunii, pe surse', () => {
  const { radacina, personal } = asezare();
  const v = (...a) => JSON.parse(node([path.join(PROGRAM, 'voce.js'), 'noteaza', ...a], personal));
  assert.deepStrictEqual(v('calendar', '--intalniri', '148', '--zile', '90', '--de-la', '2026-08-18').intalniri, 148);
  const t = v('timp', '--zile', '90', '--ore', '190', 'Clienți și oferte=32', 'Mobilier pentru hotel=12');
  assert.deepStrictEqual(t.parti, [{ nume: 'Clienți și oferte', procent: 32 }, { nume: 'Mobilier pentru hotel', procent: 12 }]);
  assert.deepStrictEqual(v('inventar', '--trimise-pe-ani', '2007=60,2026=1.900').trimise_pe_ani, { 2007: 60, 2026: 1900 });
  assert.throws(() => v('timp', '--zile', '90', 'A=70', 'B=60'), /Procentele fac 130/);
  assert.throws(() => v('calendar', '--zile', '90'), /--intalniri e un număr/);
  assert.throws(() => v('ceva'), /se notează: inventar, calendar, timp, citire, cost/);
  // transcrierea sesiunii: tokenii fiecărui răspuns, o singură dată pe răspuns (același id apare de mai multe ori)
  const dir = path.join(process.env.FOUNDEROS_CLAUDE_HOME, 'projects', require('../nucleu/ceas').codProiect(personal));
  fs.mkdirSync(dir, { recursive: true });
  const rand = (id, n) => JSON.stringify({ type: 'assistant', message: { id, usage: { input_tokens: n, cache_read_input_tokens: n * 10, cache_creation_input_tokens: 0, output_tokens: n } } });
  fs.writeFileSync(path.join(dir, 's1.jsonl'), `${rand('a', 100)}\n${rand('a', 100)}\n`);
  v('citire', '--porneste');
  fs.appendFileSync(path.join(dir, 's1.jsonl'), `${rand('b', 1000)}\n{stricat\n`);
  const c = v('citire', '--gata');
  assert.deepStrictEqual([c.tokeni, c.pe_surse, c.sursa, c.inceput], [12000, { emailuri: 12000 }, 'sesiune', null]);
  v('citire', '--porneste', '--sursa', 'whatsapp');
  fs.appendFileSync(path.join(dir, 's1.jsonl'), `${rand('c', 500)}\n`);
  assert.deepStrictEqual(v('citire', '--gata', '--sursa', 'whatsapp').pe_surse, { emailuri: 12000, whatsapp: 6000 });
  assert.strictEqual(v('cost', '--tokeni', '2000000', '--sursa', 'whatsapp').tokeni, 2012000, 'spus de asistent, peste ce era');
  assert.throws(() => v('citire', '--gata'), /n-a fost pornită/);
  assert.ok(radacina);
});

test('importul cere adresele omului', () => {
  const { radacina, personal } = asezare();
  folderEmailuri(path.join(radacina, 'e'), { fire: 1, singure: 0 });
  assert.throws(() => voce.importa(personal, path.join(radacina, 'e'), { adrese: [] }), /adresele omului/);
  assert.throws(() => voce.importa(personal, path.join(radacina, 'nu-exista'), { adrese: [EU] }), /Nu există folderul/);
});
