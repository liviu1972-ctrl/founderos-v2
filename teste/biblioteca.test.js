'use strict';
// Biblioteca unui rol (§7): cărțile copiate de la sursă, cuprinsul, verificarea la termen și aducerea la zi a rolurilor.
const temp = require('./temp');
const publica = require('./publica');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const B = require('../nucleu/biblioteca');
const { instaleazaRol, aduceLaZiRolurile, puneCheie } = require('../nucleu/pachet-rol');
const { citesteRoluri, textHarta } = require('../nucleu/harta');

function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}

// O pagină a portalului legislativ, redusă la ce citește programul.
const pagina = ({ art2 = 'Angajatorul instruiește lucrătorii la cel mult 6 luni.', forma = '25.07.2021', baza = 100 } = {}) => `<html><body>
<div id="istoric_fa"><a title='Consolidarea din ${forma}' style='color:red;text-decoration:none;cursor:default'>${forma}</a><br/>
<a title='Consolidarea din 06.05.2021' style='color:#428BCA' href='~/../../../Public/DetaliiDocument/90'>06.05.2021</a></div>
<input id="Formadebaza" onchange="incarcaFormaDeBaza(${baza});" type="radio" />
<div id="forme_act_container"><div id="div_Formaconsolidata" class="content_forma_act" data-state="loaded">
<span class="S_DEN">LEGE nr. 1 din 14 iulie 2006 </span><span class="S_HDR">a merelor</span>
<span class="S_PUB"><span class="S_PUB_TTL">Publicat în</span><span class="S_PUB_BDY">MONITORUL OFICIAL nr. 646 din 26 iulie 2006</span></span>
<span class="S_CAP"><span class="S_CAP_TTL" id="c1">Capitolul I</span><span class="S_CAP_DEN"><!----></span><span class="S_CAP_BDY"><span class="S_PAR">Dispoziții generale</span>
<span class="S_ART"><span class="S_ART_TTL" id="a1">Articolul 1</span><span class="S_ART_DEN"><!----></span><span class="S_ART_BDY"><span class="S_ALN"><span class="S_ALN_TTL">(1)</span><span class="S_ALN_BDY">Firma are 17&nbsp;mere.</span></span>
<span class="S_PAR">(la 13-03-2026, Alineatul (1) a fost modificat de ORDONANȚA DE URGENȚĂ nr. 2 din 2026)</span>
<span class="S_NTA"><span class="S_NTA_TTL">Notă</span><span style="display: none" class="S_NTA_SHORT">...</span></span></span></span>
<span class="S_ART"><span class="S_ART_TTL" id="a2">Articolul 2</span><span class="S_ART_DEN"><!----></span><span class="S_ART_BDY">${art2}</span></span>
</span></span>
</div>
<div id="div_Formerepublicate" class="content_forma_act"></div></div></body></html>`;

test('o lege de pe portal devine carte: forma la zi, cu titluri, cu data formei și cu nota din ce act vine modificarea', () => {
  const p = B.dinPortal(pagina());
  assert.strictEqual(p.titlu, 'LEGE nr. 1 din 14 iulie 2006 a merelor');
  assert.strictEqual(p.formaDin, '2021-07-25');
  assert.match(p.text, /^## Capitolul I: Dispoziții generale$/m);
  assert.match(p.text, /^#### Articolul 1$/m);
  assert.match(p.text, /\(1\) ?Firma are 17 mere\./);
  assert.match(p.text, /modificat de ORDONANȚA DE URGENȚĂ nr\. 2 din 2026/);
  assert.doesNotMatch(p.text, /\.\.\.|<span|&nbsp;/);
});

test('adresa unei forme anume se duce la actul de bază, care arată mereu forma la zi', async () => {
  const cerute = [];
  const ia = async (url) => { cerute.push(url); return pagina({ baza: 100 }); };
  const dir = temp('fos-bib-');
  const r = await B.adaugaCarte(dir, 'https://legislatie.just.ro/Public/DetaliiDocumentAfis/555', { id: 'legea-1', pentru: 'merele', ia, zi: '2026-11-11' });
  assert.deepStrictEqual(cerute, ['https://legislatie.just.ro/Public/DetaliiDocument/555', 'https://legislatie.just.ro/Public/DetaliiDocument/100']);
  assert.strictEqual(r.formaDin, '2021-07-25');
  const [c] = B.citesteCarti(dir);
  assert.deepStrictEqual([c.sursa, c.formaDin, c.verificatLa, c.seVerifica, c.pentru], ['https://legislatie.just.ro/Public/DetaliiDocument/100', '2021-07-25', '2026-11-11', 'lunar', 'merele']);
});

test('verificarea: cartea neschimbată primește doar data; cea schimbată se înlocuiește și se spune ce articol s-a schimbat', async () => {
  const dir = temp('fos-bib-');
  const adresa = 'https://legislatie.just.ro/Public/DetaliiDocument/100';
  await B.adaugaCarte(dir, adresa, { id: 'legea-1', ia: async () => pagina(), zi: '2026-01-01' });
  scrie(dir, { 'kaizen.md': '---\ntitlu: "Kaizen"\nfel: metoda\nse_verifica: niciodata\n---\n\n# Kaizen\n\nPași mici.\n', 'semne.md': '# Semne\n' });
  // la o săptămână nu e nimic la termen
  assert.deepStrictEqual(await B.verificaCarti(dir, { ia: async () => { throw new Error('nu trebuia cerută'); }, zi: '2026-01-08' }), []);
  // la termen, neschimbată
  const r1 = await B.verificaCarti(dir, { ia: async () => pagina(), zi: '2026-02-05' });
  assert.deepStrictEqual(r1.map((x) => [x.fisier, x.rezultat]), [['legea-1.md', 'neschimbata']]);
  assert.strictEqual(B.citesteCarti(dir).find((c) => c.fisier === 'legea-1.md').verificatLa, '2026-02-05');
  // la termen, schimbată: articolul 2 are alt termen și a apărut o consolidare nouă
  const r2 = await B.verificaCarti(dir, { toate: true, ia: async () => pagina({ art2: 'Angajatorul instruiește lucrătorii la cel mult 3 luni.', forma: '01.03.2026' }), zi: '2026-03-10' });
  assert.deepStrictEqual([r2[0].rezultat, r2[0].formaVeche, r2[0].formaNoua, r2[0].schimbate], ['schimbata', '2021-07-25', '2026-03-01', ['Articolul 2']]);
  assert.match(fs.readFileSync(path.join(dir, 'legea-1.md'), 'utf8'), /cel mult 3 luni/);
  // cărțile care nu sunt ale celui care verifică se sar; o sursă care nu răspunde nu strică nimic
  assert.deepStrictEqual(await B.verificaCarti(dir, { toate: true, sari: new Set(['legea-1.md']), ia: async () => pagina() }), []);
  const r3 = await B.verificaCarti(dir, { toate: true, ia: async () => { throw new Error('fără rețea'); } });
  assert.strictEqual(r3[0].rezultat, 'neajunsa');
  assert.match(fs.readFileSync(path.join(dir, 'legea-1.md'), 'utf8'), /cel mult 3 luni/);
});

test('cuprinsul: cărțile pachetului și ale locului, separat; cartea cu verificarea trecută de termen e spusă ca veche', () => {
  const carti = [
    { fisier: 'legea-1.md', titlu: 'Legea 1', fel: 'lege', pentru: 'merele', formaDin: '2021-07-25', verificatLa: '2026-01-01', seVerifica: 'lunar', marime: 60000 },
    { fisier: 'kaizen.md', titlu: 'Kaizen', pentru: '', formaDin: '', verificatLa: '', seVerifica: 'niciodata', marime: 4000 },
  ];
  const proaspat = B.textCuprins(carti, { alePachetului: new Set(['legea-1.md']), zi: '2026-01-20' });
  assert.match(proaspat, /## Cărțile cu care a venit rolul\n\n- \[Legea 1\]\(legea-1\.md\): merele \(obligă; forma din 2021-07-25; verificată la 2026-01-01; 60 mii de caractere\)\.\n/);
  assert.match(proaspat, /## Cărțile adăugate aici[\s\S]*- \[Kaizen\]\(kaizen\.md\) \(sfătuiește; carte stabilă; 4 mii de caractere\)\./);
  // regula celor trei puteri, într-un rând
  assert.match(proaspat, /^Puterea cărții spune cine are dreptate când cartea și locul spun altceva: [^\n]*\*\*obligă\*\*[^\n]*cartea;[^\n]*\*\*sfătuiește\*\*[^\n]*hotărârea locului[^\n]*\*\*descrie\*\*[^\n]*sursa, la zi\.$/m);
  assert.doesNotMatch(proaspat, /proceduri\//, 'îndrumarea bibliotecii nu mai stă în `proceduri/`');
  assert.doesNotMatch(proaspat, /Veche|vechi/);
  const vechi = B.textCuprins(carti, { alePachetului: new Set(['legea-1.md']), zi: '2026-06-01' });
  assert.match(vechi, /O carte e veche: verificarea a trecut de termen/);
  assert.match(vechi, /legea-1\.md[^\n]*\*\*Veche/);
  // o carte stabilă nu se învechește niciodată
  assert.strictEqual(B.eVeche(carti[1], '2040-01-01'), false);
});

// ---------- Biblioteca într-un rol venit din pachet ----------

const fisa = '---\nid: calitate\npersonaj: "Calitate"\nfunctie: "Calitate"\nse_ocupa_de: "calitatea"\n---\n\n# Calitate\n';
const carte = (text, verificat = '2026-11-01') => `---\ntitlu: "Legea 1"\nfel: lege\nsursa: https://exemplu.ro/legea-1\nforma_din: 2021-07-25\nverificat_la: ${verificat}\nse_verifica: lunar\n---\n\n# Legea 1\n\n#### Articolul 1\n\n${text}\n`;

function pregateste() {
  const radacina = temp('fos-bibrol-');
  const pachet = path.join(radacina, 'pachet');
  const loc = path.join(radacina, 'organizatie');
  scrie(pachet, {
    'pachet.yaml': 'id: calitate\nversiune: 1.0.0\n',
    'rol/fisa.md': fisa,
    'rol/indrumari/onboarding.md': '# Onboarding\n',
    'rol/indrumari/biblioteca.md': '# Biblioteca\n\nCând deschid o carte.\n',
    'rol/biblioteca/legea-1.md': carte('La 6 luni.'),
    'rol/biblioteca/semne.md': '# Semnele locului\n\nGol până la onboarding.\n',
    'rol/schimbari.md': '# Schimbări\n\nPrima ediție.\n',
  });
  scrie(loc, { 'loc.yaml': 'id: organizatie\nnume: "Organizația"\nfel: organizatie\nadmin_agenti: ana\n' });
  return { pachet, loc };
}
const versiuneNoua = (pachet) => scrie(pachet, {
  'pachet.yaml': 'id: calitate\nversiune: 1.1.0\n',
  'rol/biblioteca/legea-1.md': carte('La 3 luni.', '2026-12-01'),
  'rol/schimbari.md': '# Schimbări\n\n## 1.1.0\n\nInstruirea se face la 3 luni, nu la 6.\n\nPrima ediție.\n',
});

test('rolul cu aducere la zi își primește cărțile noi; semnele și cărțile locului rămân, iar harta îl trimite la schimbări', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc, pornit: true });
  const rol = path.join(loc, 'roluri/calitate');
  // locul: onboarding încheiat, semne puse, o carte a lui
  fs.writeFileSync(path.join(rol, 'fisa.md'), puneCheie(fs.readFileSync(path.join(rol, 'fisa.md'), 'utf8'), 'onboarding', 'incheiat'));
  scrie(rol, { 'biblioteca/semne.md': '# Semnele locului\n\n- Legea 1, articolul 1: facem instruiri des.\n', 'biblioteca/manualul-nostru.md': '---\ntitlu: "Manualul nostru"\nse_verifica: niciodata\n---\n\n# Manualul nostru\n' });
  // fără versiune nouă, nimic
  assert.deepStrictEqual(aduceLaZiRolurile(loc, { retea: false }), []);
  versiuneNoua(pachet);
  // ce e în lucru în folderul pachetului nu ajunge în organizație: doar o versiune publicată
  assert.deepStrictEqual(aduceLaZiRolurile(loc, { retea: false }), []);
  publica(pachet);
  const [r] = aduceLaZiRolurile(loc, { retea: false });
  assert.deepStrictEqual([r.dinVersiunea, r.versiune], ['1.0.0', '1.1.0']);
  assert.match(fs.readFileSync(path.join(rol, 'biblioteca/legea-1.md'), 'utf8'), /La 3 luni/);
  assert.match(fs.readFileSync(path.join(rol, 'biblioteca/semne.md'), 'utf8'), /facem instruiri des/);
  assert.ok(fs.existsSync(path.join(rol, 'biblioteca/manualul-nostru.md')));
  assert.match(fs.readFileSync(path.join(rol, 'fisa.md'), 'utf8'), /^schimbari: de-citit$/m);
  const harta = textHarta(citesteRoluri(loc), { nume: 'Organizația', fel: 'organizatie' });
  assert.match(harta, /Pachetul lui a adus schimbări: la prima treabă începe cu `roluri\/calitate\/schimbari\.md`/);
  // rolul află și când își deschide sertarele, nu doar din hartă
  fs.writeFileSync(path.join(rol, 'fisa.md'), puneCheie(fs.readFileSync(path.join(rol, 'fisa.md'), 'utf8'), 'stare', null));
  assert.match(require('../nucleu/memorie').sertare(loc, 'calitate').text, /Înainte de altă treabă:\*\* pachetul tău a adus schimbări[\s\S]*roluri\/calitate\/schimbari\.md/);
  // cuprinsul deosebește cărțile pachetului de ale locului
  B.scrieCuprinsuri(loc, '2026-12-05');
  const cuprins = fs.readFileSync(path.join(rol, 'biblioteca/cuprins.md'), 'utf8');
  assert.match(cuprins, /## Cărțile cu care a venit rolul\n\n- \[Legea 1\]/);
  assert.match(cuprins, /## Cărțile adăugate aici[\s\S]*Manualul nostru/);
  // cuprinsul trimite la îndrumarea bibliotecii, care a venit cu rolul
  assert.match(cuprins, /Când și cum se deschide o carte e în `indrumari\/biblioteca\.md`\./);
  assert.ok(fs.existsSync(path.join(rol, 'indrumari/biblioteca.md')));
});

test('rolul fără aducere la zi rămâne cum a fost instalat, iar cuprinsul îi spune când cărțile au ajuns vechi', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc, pornit: true, aducereLaZi: false });
  versiuneNoua(pachet);
  assert.deepStrictEqual(aduceLaZiRolurile(loc, { retea: false }), []);
  assert.match(fs.readFileSync(path.join(loc, 'roluri/calitate/biblioteca/legea-1.md'), 'utf8'), /La 6 luni/);
  B.scrieCuprinsuri(loc, '2028-11-11');
  assert.match(fs.readFileSync(path.join(loc, 'roluri/calitate/biblioteca/cuprins.md'), 'utf8'), /O carte e veche: verificarea a trecut de termen/);
  // alegerea ține și la o aducere la zi cerută cu mâna, până o schimbă cineva
  instaleazaRol({ pachet, loc });
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(loc, 'roluri/calitate/pachet.json'), 'utf8')).aducere_la_zi, false);
});

test('raportul 20: aducerea la zi a rolului are commitul ei; lucrul nesalvat al altora nu intră în el', () => {
  const { execFileSync } = require('child_process');
  const gl = (...a) => execFileSync('git', ['-C', loc, ...a], { stdio: 'pipe', env: { ...process.env, GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@e', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@e' } }).toString();
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc, pornit: true });
  gl('init', '-q', '-b', 'main'); gl('add', '-A'); gl('commit', '-q', '-m', 'început');
  fs.writeFileSync(path.join(loc, 'nota-nesalvata.md'), 'a altei sesiuni\n');
  versiuneNoua(pachet);
  publica(pachet);
  const [r] = aduceLaZiRolurile(loc, { retea: false });
  assert.strictEqual(r.versiune, '1.1.0');
  assert.match(gl('log', '-1', '--format=%s').trim(), /^Rolul calitate adus la zi din pachet: 1\.0\.0 → 1\.1\.0$/);
  assert.match(gl('show', '--name-only', '--format=', 'HEAD'), /roluri\/calitate\/biblioteca\/legea-1\.md/);
  assert.strictEqual(gl('status', '--porcelain').trim(), '?? nota-nesalvata.md');
});

// ---------- Memoria agenților, §7: biblioteca la orice agent, puterea, semnele, cartea schimbată ----------

const S = require('../nucleu/semne');
const Caiet = require('../nucleu/caiet');

test('§7: orice rol cu asistent are cuprins, chiar fără cărți; rolul fără asistent nu primește nimic; asistentul personal vine cu raftul gol', () => {
  const loc = temp('fos-bibgoala-');
  scrie(loc, {
    'loc.yaml': 'id: o\nnume: "O"\nfel: organizatie\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\npersonaj: "Uhura"\n---\n\n# Vânzări\n',
    'roluri/contabil/fisa.md': '---\nid: contabil\nagent: false\ntitular: ana\n---\n\n# Contabil\n',
  });
  assert.deepStrictEqual(B.scrieCuprinsuri(loc, '2026-11-23'), ['vanzari']);
  const cuprins = fs.readFileSync(path.join(loc, 'roluri/vanzari/biblioteca/cuprins.md'), 'utf8');
  assert.match(cuprins, /^Biblioteca nu are încă nicio carte\.$/m);
  // fără cărți, cuprinsul nu trimite la semne care încă nu există
  assert.doesNotMatch(cuprins, /\]\(semne\.md\)/);
  assert.ok(!fs.existsSync(path.join(loc, 'roluri/contabil/biblioteca')));
  // un rol scos (fișa ștearsă, de pildă de migrare) nu rămâne în loc doar cu cuprinsul făcut de program
  fs.rmSync(path.join(loc, 'roluri/vanzari/fisa.md'));
  assert.deepStrictEqual(B.scrieCuprinsuri(loc, '2026-11-23'), []);
  assert.ok(!fs.existsSync(path.join(loc, 'roluri/vanzari')));
  // șablonul asistentului personal: raftul semnelor există, gol
  const sablon = path.join(__dirname, '..', 'sabloane/om/loc/roluri/personal-asistent/biblioteca/semne.md');
  const doc = fs.readFileSync(sablon, 'utf8');
  assert.match(doc, /^# Semnele locului/);
  assert.strictEqual(doc.split('\n').filter((r) => S.citesteRand(r)).length, 0);
});

test('§7: puterea cărții se scrie în antet (implicit după fel), se citește, apare în cuprins; o carte veche fără ea are implicitul', async () => {
  const dir = temp('fos-putere-');
  assert.match(B.textCarte({ titlu: 'L', fel: 'lege', text: 'x' }), /^fel: lege\nputere: obliga$/m);
  assert.match(B.textCarte({ titlu: 'M', fel: 'metoda', seVerifica: 'niciodata', text: 'x' }), /^putere: sfatuieste$/m);
  // norma și regulamentul (regula casei) obligă, ca legea
  assert.deepStrictEqual(['norma', 'regulament', 'manual'].map(B.putereImplicita), ['obliga', 'obliga', 'sfatuieste']);
  assert.match(B.textCarte({ titlu: 'D', fel: 'documentatie', putere: 'descrie', text: 'x' }), /^putere: descrie$/m);
  assert.throws(() => B.textCarte({ titlu: 'X', putere: 'porunceste', text: 'x' }), /Puterea cărții/);
  // adăugată de la sursă, cu putere aleasă; verificarea la sursă o păstrează
  const r = await B.adaugaCarte(dir, 'https://exemplu.ro/doc', { id: 'unealta', fel: 'documentatie', putere: 'descrie', ia: async () => pagina(), zi: '2026-01-01' });
  assert.strictEqual(r.putere, 'descrie');
  await assert.rejects(B.adaugaCarte(dir, 'https://exemplu.ro/doc', { id: 'alta', putere: 'x', ia: async () => pagina() }), /--putere/);
  await B.verificaCarti(dir, { toate: true, ia: async () => pagina({ art2: 'Alt text, destul de lung ca să fie altă formă.' }), zi: '2026-02-01' });
  assert.match(fs.readFileSync(path.join(dir, 'unealta.md'), 'utf8'), /^putere: descrie$/m);
  // cărțile vechi, fără `putere`: legea obligă, restul sfătuiește; o valoare necunoscută se citește tot cu implicitul
  scrie(dir, {
    'veche-lege.md': '---\ntitlu: "Veche"\nfel: lege\nse_verifica: niciodata\n---\n\n# Veche\n',
    'veche-metoda.md': '---\ntitlu: "Metoda"\nfel: metoda\nse_verifica: niciodata\n---\n\n# Metoda\n',
    'stricata.md': '---\ntitlu: "Stricată"\nfel: lege\nputere: porunceste\nse_verifica: niciodata\n---\n\n# Stricată\n',
  });
  const dupa = Object.fromEntries(B.citesteCarti(dir).map((c) => [c.fisier, [c.putere, c.puterePusa]]));
  assert.deepStrictEqual(dupa, { 'unealta.md': ['descrie', 'descrie'], 'veche-lege.md': ['obliga', null], 'veche-metoda.md': ['sfatuieste', null], 'stricata.md': ['obliga', 'porunceste'] });
  assert.match(B.textCuprins(B.citesteCarti(dir), { zi: '2026-02-02' }), /\[Veche\]\(veche-lege\.md\) \(obligă; carte stabilă/);
});

// Un rând de semn: cartea, locul din ea, la ce îl folosește locul, de câte ori și când ultima oară.
test('semnele: forma rândului, citită și scrisă; ce nu e rând de semn nu e semn', () => {
  const r = '- legea-1#Capitolul I: Dispoziții generale · definițiile pe care le folosim la instruire `×3 2026-11-30`';
  const s = S.citesteRand(r);
  assert.deepStrictEqual(s, { fel: 'semn', carte: 'legea-1', titlu: 'Capitolul I: Dispoziții generale', text: 'definițiile pe care le folosim la instruire', intariri: 3, ultima: '2026-11-30', deReverificat: false, coada: true });
  assert.strictEqual(S.scrieRand(s), r);
  assert.strictEqual(S.scrieRand({ ...s, deReverificat: true }), r.replace('2026-11-30`', '2026-11-30 · de reverificat`'));
  assert.strictEqual(S.citesteRand(S.scrieRand({ ...s, deReverificat: true })).deReverificat, true);
  // semnul fără coadă (scris de agent) e întărit o dată
  assert.deepStrictEqual([S.citesteRand('- legea-1#Articolul 2 · termenul instruirii').intariri, S.citesteRand('- legea-1#Articolul 2 · termenul instruirii').ultima], [1, null]);
  // „nu ne privește”: o parte mare, sau cartea întreagă
  const nu = S.citesteRand('- nu ne privește: legea-1 · firma nu are hidranți `2026-11-23`');
  assert.deepStrictEqual([nu.fel, nu.carte, nu.titlu, nu.text, nu.ultima], ['nu-ne-priveste', 'legea-1', null, 'firma nu are hidranți', '2026-11-23']);
  assert.strictEqual(S.scrieRand({ ...nu, deReverificat: true }), '- nu ne privește: legea-1 · firma nu are hidranți `2026-11-23 · de reverificat`');
  // nu sunt semne: textul liber de la onboarding, un semn fără loc în carte, un titlu
  for (const x of ['- Legea 1, articolul 1: facem instruiri des.', '- legea-1 · fără titlu', '## Securitatea muncii', '_Niciun semn încă._', '- Legea 1#Art 1 · cu majuscule în numele cărții'])
    assert.strictEqual(S.citesteRand(x), null, x);
  // un „…” care nu e coada programului rămâne text
  assert.strictEqual(S.citesteRand('- legea-1#Articolul 2 · folosim `formularul F2`').text, 'folosim `formularul F2`');
  assert.throws(() => S.scrieRand({ fel: 'semn', carte: 'legea-1', titlu: '', text: 'x' }), (e) => e.cod === 'semn');
  assert.throws(() => S.scrieRand({ fel: 'semn', carte: 'legea-1', titlu: 'A', text: 'x'.repeat(241) }), /peste 240/);
});

// Un loc cu un rol, o carte cu două capitole și semnele scrise liber la onboarding (forma formularului din pachete).
const CARTEA = (art2 = 'La 6 luni.') => `---\ntitlu: "Legea 1"\nfel: lege\nputere: obliga\nsursa: https://legislatie.just.ro/Public/DetaliiDocument/100\nforma_din: 2021-07-25\nverificat_la: 2026-01-01\nse_verifica: lunar\n---\n\n# Legea 1\n\n## Capitolul I: Dispoziții generale\n\n#### Articolul 1\n\nFirma are 17 mere, ținute în depozitul de la parter, numărate la fiecare inventar și trecute în registrul de evidență al firmei, cu data și semnătura celui care a numărat.\n\n## Capitolul II: Instruirea\n\n#### Articolul 2\n\n${art2}\n\n#### Articolul 3\n\nInstruirea se consemnează.\n`;
const SEMNE_LIBERE = '# Semnele locului\n\nUnde deschid cărțile pentru firma aceasta.\n\n## Securitatea și sănătatea în muncă\n\n- Legea 1, articolul 1: numărăm merele la inventar.\n\n## Situații de urgență\n\n_Niciun semn încă._\n\n## Ce nu privește firma aceasta\n\nPărțile mari din cărți care nu se aplică aici.\n\n_Nimic încă._\n';
function locCuCarte() {
  const loc = temp('fos-semne-');
  scrie(loc, {
    'loc.yaml': 'id: o\nnume: "O"\nfel: organizatie\n',
    'roluri/calitate/fisa.md': fisa,
    'roluri/calitate/biblioteca/legea-1.md': CARTEA(),
    'roluri/calitate/biblioteca/semne.md': SEMNE_LIBERE,
  });
  return loc;
}

test('semnele: pune, întărește, „nu ne privește”; textul scris liber rămâne întocmai; locul din carte se verifică', () => {
  const loc = locCuCarte();
  const p = path.join(loc, 'roluri/calitate/biblioteca/semne.md');
  // titlul se găsește fără să conteze majusculele și diacriticele și se scrie cum e în carte
  const a = S.puneSemn(loc, 'calitate', { carte: 'legea-1', titlu: 'articolul 2', text: 'termenul instruirii periodice', zi: '2026-11-20' });
  assert.deepStrictEqual([a.nou, a.semn.titlu, a.semn.intariri, a.semn.ultima], [true, 'Articolul 2', 1, '2026-11-20']);
  S.puneSemn(loc, 'calitate', { carte: 'legea-1', titlu: 'Capitolul I: Dispozitii generale', text: 'definițiile', zi: '2026-11-20' });
  // a doua oară pe același loc: nu un rând nou, ci întărire
  const b = S.puneSemn(loc, 'calitate', { carte: 'legea-1.md', titlu: 'Articolul 2', text: 'alt text', zi: '2026-11-25' });
  assert.deepStrictEqual([b.nou, b.semn.intariri, b.semn.ultima, b.semn.text], [false, 2, '2026-11-25', 'termenul instruirii periodice']);
  assert.deepStrictEqual(S.intaresteSemn(loc, 'calitate', { carte: 'legea-1', titlu: 'ARTICOLUL 2' }, '2026-11-30').intariri, 3);
  assert.strictEqual(S.intaresteSemn(loc, 'calitate', { carte: 'legea-1', titlu: 'Articolul 3' }), null);
  S.puneNuNePriveste(loc, 'calitate', { carte: 'legea-1', titlu: 'Capitolul II: Instruirea', text: 'n-avem angajați', zi: '2026-11-20' });
  // locul din carte trebuie să existe
  assert.throws(() => S.puneSemn(loc, 'calitate', { carte: 'legea-1', titlu: 'Art. 99', text: 'x' }), /nu are titlul/);
  assert.throws(() => S.puneSemn(loc, 'calitate', { carte: 'legea-9', titlu: 'Articolul 1', text: 'x' }), /nu e în biblioteca/);
  const text = fs.readFileSync(p, 'utf8');
  // semnele noi intră în ultima secțiune dinaintea „Ce nu privește”, în locul rândului-loc; textul liber e neatins
  assert.strictEqual(text, [
    '# Semnele locului', '', 'Unde deschid cărțile pentru firma aceasta.', '',
    '## Securitatea și sănătatea în muncă', '', '- Legea 1, articolul 1: numărăm merele la inventar.', '',
    '## Situații de urgență', '', '- legea-1#Articolul 2 · termenul instruirii periodice `×3 2026-11-30`',
    '- legea-1#Capitolul I: Dispoziții generale · definițiile `×1 2026-11-20`', '',
    '## Ce nu privește firma aceasta', '', 'Părțile mari din cărți care nu se aplică aici.', '',
    '- nu ne privește: legea-1#Capitolul II: Instruirea · n-avem angajați `2026-11-20`', ''].join('\n'));
  const doc = S.citeste(loc, 'calitate');
  assert.deepStrictEqual([doc.semne.length, doc.nuNePrivesc.length], [2, 1]);
  // un rol fără semne.md: fișierul se face, cu secțiunea semnelor
  fs.rmSync(p);
  S.puneSemn(loc, 'calitate', { carte: 'legea-1', titlu: 'Articolul 1', text: 'merele', zi: '2026-11-20' });
  assert.match(fs.readFileSync(p, 'utf8'), /^# Semnele locului\n\n[^\n]+\n\n## Semnele\n\n- legea-1#Articolul 1 · merele `×1 2026-11-20`\n$/);
});

test('scenariul 8 (verificarea cărților locului): un articol schimbat pune „de reverificat” doar pe semnele și notele de pe el', async () => {
  const loc = locCuCarte();
  const rol = 'calitate';
  S.puneSemn(loc, rol, { carte: 'legea-1', titlu: 'Articolul 1', text: 'merele', zi: '2026-11-20' });
  S.puneSemn(loc, rol, { carte: 'legea-1', titlu: 'Articolul 2', text: 'termenul instruirii', zi: '2026-11-20' });
  S.puneSemn(loc, rol, { carte: 'legea-1', titlu: 'Articolul 3', text: 'registrul', zi: '2026-11-20' });
  S.puneSemn(loc, rol, { carte: 'legea-1', titlu: 'Capitolul II: Instruirea', text: 'tot capitolul', zi: '2026-11-20' });
  const nota = (text, carte, extra = {}) => ({ data: '2026-11-20', sursa: 'legea-1', provenienta: 'verificat în sursă', text, nume: null, carti: [carte], ...extra });
  const n2 = Caiet.scrieNota(loc, rol, 'instruiri', { ...nota('Instruirea periodică se face la 6 luni.', 'legea-1#Articolul 2'), nume: 'n-aaaa', intariri: 2, ultima: '2026-11-21' });
  Caiet.scrieNota(loc, rol, 'instruiri', { ...nota('Merele se numără la inventar.', 'legea-1#Articolul 1'), nume: 'n-bbbb' });
  Caiet.scrieNota(loc, rol, 'pe-de-rost', { ...nota('Instruirea se consemnează în registru.', 'legea-1#Articolul 3'), nume: 'n-cccc' });
  assert.match(n2.rand, /`n-aaaa ×2 2026-11-21 · carte: legea-1#Articolul 2`$/);
  // cartea se verifică la sursă (`carti.js verifica` pe cărțile locului): s-a schimbat doar articolul 2
  const nou = B.corpCarte(CARTEA('La 3 luni.'));
  const [r] = await B.verificaCarti(path.join(loc, 'roluri', rol, 'biblioteca'), { toate: true, ia: async () => `<html><body>${nou}</body></html>`, zi: '2026-12-01' });
  assert.deepStrictEqual([r.rezultat, r.schimbate, r.noi, r.scoase], ['schimbata', ['Articolul 2'], [], []]);
  const dr = B.deReverificat(loc, rol);
  // semnele: articolul 2 și capitolul care îl cuprinde; nu articolele 1 și 3
  assert.deepStrictEqual(dr.semne.map((s) => s.titlu).sort(), ['Articolul 2', 'Capitolul II: Instruirea']);
  assert.deepStrictEqual(dr.note.map((n) => [n.parte, n.nume]), [['instruiri', 'n-aaaa']]);
  assert.deepStrictEqual(r.deReverificat.note.map((n) => n.nume), ['n-aaaa']);
  // nota marcată își păstrează coada; restul rândurilor caietului rămân
  const tema = Caiet.citesteParte(loc, rol, 'instruiri').note;
  assert.deepStrictEqual(tema.map((n) => [n.nume, n.intariri, n.deReverificat]), [['n-aaaa', 2, true], ['n-bbbb', 1, false]]);
  // agentul redeschide locul: întărirea ia „de reverificat” de pe semn
  S.intaresteSemn(loc, rol, { carte: 'legea-1', titlu: 'Articolul 2' }, '2026-12-02');
  assert.deepStrictEqual(B.deReverificat(loc, rol).semne.map((s) => s.titlu), ['Capitolul II: Instruirea']);
});

test('cartea schimbată, pe titluri: capitolele care cuprind un articol schimbat sau nou sunt și ele atinse', () => {
  const vechi = B.corpCarte(CARTEA());
  const nou = B.corpCarte(CARTEA('La 3 luni.'));
  assert.deepStrictEqual(B.titluriAtinse(vechi, nou).sort(), ['Articolul 2', 'Capitolul II: Instruirea']);
  const cuArticolNou = vechi.replace('#### Articolul 3', '#### Articolul 1^1\n\nNou.\n\n#### Articolul 3');
  assert.deepStrictEqual(B.titluriAtinse(vechi, cuArticolNou).sort(), ['Capitolul II: Instruirea']);
  assert.deepStrictEqual(B.titluriAtinse(vechi, vechi), []);
});

// ---------- Actele UE, din Cellar (EUR-Lex nu dă paginile programelor) ----------

// O consolidare Cellar, redusă la ce citește programul.
const consolidarea = ({ art2 = 'În sensul prezentului regulament, „aliment” are sensul din Regulamentul (CE) nr. 178/2002.', ref = '02004R0852 — RO — 24.03.2021' } = {}) => `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>TEXT consolidat</title></head><body>
<p class="reference">${ref}</p>
<table><tr><td><p class="arrow"><a href="x" title="32004R0852">►B</a></p></td><td>
<p class="title-doc-first">REGULAMENTUL (CE) NR. 852/2004</p><p class="title-doc-first">din 29 aprilie 2004</p><p class="title-doc-last"><a href="x">privind igiena produselor alimentare</a></p></td></tr></table>
<p class="hd-modifiers">Astfel cum a fost modificat prin:</p>
<table><tr><td><p class="arrow"><a title="32021R0382">►M3</a></p></td><td><p class="norm">REGULAMENTUL (UE) 2021/382</p></td><td><p class="norm">L 74</p></td></tr></table>
<p class="arrow"><a title="32004R0852">▼B</a></p>
<p class="title-doc-first">REGULAMENTUL (CE) NR. 852/2004</p><p class="title-doc-first">din 29 aprilie 2004</p><p class="title-doc-last">privind igiena produselor alimentare</p>
<p class="title-division-1">CAPITOLUL I</p><p class="title-division-2">DISPOZIȚII GENERALE</p>
<p class="title-article-norm">Articolul 1</p><p class="stitle-article-norm">Domeniul de aplicare</p>
<p class="norm">(1) Prezentul regulament stabilește norme generale:</p>
<div class="grid-container grid-list"><div class="list grid-list-column-1"><span>(a) </span></div><div class="grid-list-column-2"><p class="norm">responsabilitatea revine operatorului;</p></div></div>
<p class="title-article-norm">Articolul 2</p><p class="stitle-article-norm">Definiții</p>
<p class="norm">${art2}</p>
<p class="title-annex-1">ANEXA II</p><p class="title-annex-2">CERINȚE SANITARE GENERALE</p>
<p class="modref"><a title="32021R0382: REPLACED">▼M3</a></p>
<p class="title-gr-seq-level-1">CAPITOLUL XIa</p><p class="title-gr-seq-level-1">Cultura siguranței alimentare</p>
<p class="norm">1. Operatorii stabilesc o cultură adecvată a siguranței alimentare.</p>
<table><tr><td><p class="tbl-norm">Categoria</p></td><td><p class="tbl-norm">Limite</p></td><td><p class="tbl-norm">Metodă</p></td></tr>
<tr><td><p class="tbl-norm">1.2 Produse gata pentru consum</p></td><td><p class="tbl-norm">100 ufc/g</p></td><td><p class="tbl-norm">EN/ISO 11290-2</p></td></tr></table>
</body></html>`;

// Cellar, cu răspunsurile date: lista consolidărilor (SPARQL) și textele, pe CELEX; ține minte cererile.
const cellar = (consolidari, texte) => {
  const cerute = [];
  const ia = async (url, { headers = {} } = {}) => {
    cerute.push({ url, headers });
    if (url.startsWith('https://publications.europa.eu/webapi/rdf/sparql?')) {
      const prefix = /STRSTARTS\(STR\(\?celex\), "([^"]+)"/.exec(decodeURIComponent(url))[1];
      return JSON.stringify({ results: { bindings: consolidari.filter((c) => c.startsWith(prefix)).map((c) => ({ celex: { type: 'literal', value: c } })) } });
    }
    const celex = url.replace('http://publications.europa.eu/resource/celex/', '');
    if (!(celex in texte)) throw new Error(`${url}: răspuns 404`);
    return texte[celex];
  };
  return { ia, cerute };
};

test('un act UE se recunoaște după CELEX, ELI sau adresa EUR-Lex și se duce la actul de bază', () => {
  for (const a of ['32004R0852', 'CELEX:32004R0852', '02004R0852-20210324', 'https://eur-lex.europa.eu/legal-content/RO/TXT/?uri=CELEX:32004R0852',
    'https://eur-lex.europa.eu/legal-content/RO/TXT/HTML/?uri=CELEX%3A02004R0852-20210324', 'https://eur-lex.europa.eu/eli/reg/2004/852/oj/ron',
    'http://data.europa.eu/eli/reg/2004/852/oj', 'http://publications.europa.eu/resource/celex/32004R0852']) assert.strictEqual(B.celexDin(a), '32004R0852', a);
  assert.strictEqual(B.celexDin('https://eur-lex.europa.eu/eli/reg/2011/10/oj'), '32011R0010');
  assert.strictEqual(B.celexDin('https://eur-lex.europa.eu/eli/reg_impl/2019/627/oj'), '32019R0627');
  for (const a of ['https://legislatie.just.ro/Public/DetaliiDocument/52134', 'https://exemplu.ro/CELEX:32004R0852', 'legea-1']) assert.strictEqual(B.celexDin(a), null, a);
});

test('textul unei consolidări Cellar: titlurile ca la portal, cu denumirea pe rând, listele și tabelele pe rânduri, semnele modificărilor', () => {
  const p = B.dinCellar(consolidarea());
  assert.strictEqual(p.titlu, 'REGULAMENTUL (CE) NR. 852/2004 din 29 aprilie 2004 privind igiena produselor alimentare');
  assert.match(p.text, /^## CAPITOLUL I: DISPOZIȚII GENERALE$/m);
  assert.match(p.text, /^#### Articolul 1: Domeniul de aplicare$/m);
  assert.match(p.text, /^\(a\) responsabilitatea revine operatorului;$/m);
  assert.match(p.text, /^## ANEXA II: CERINȚE SANITARE GENERALE$/m);
  assert.match(p.text, /^### CAPITOLUL XIa: Cultura siguranței alimentare$/m);
  assert.match(p.text, /^▼M3 \[32021R0382\]$/m);
  assert.match(p.text, /^►M3 \[32021R0382\] \| REGULAMENTUL \(UE\) 2021\/382 \| L 74$/m);
  assert.match(p.text, /^1\.2 Produse gata pentru consum \| 100 ufc\/g \| EN\/ISO 11290-2$/m);
  assert.doesNotMatch(p.text, /<|&nbsp;/);
  assert.deepStrictEqual([...B.diferente(p.text, p.text).schimbate], []);
});

test('un act UE devine carte din consolidarea cea mai nouă care se aplică azi, în română; sursa e actul de bază, ca verificarea să caute din nou', async () => {
  const { ia, cerute } = cellar(['02004R0852-20090420', '02004R0852-20210324', '02004R0852-20270101'], { '02004R0852-20210324': consolidarea() });
  const dir = temp('fos-bib-ue-');
  const r = await B.adaugaCarte(dir, 'https://eur-lex.europa.eu/legal-content/RO/TXT/?uri=CELEX:32004R0852', { id: 'ue-852-2004-igiena', pentru: 'igiena', ia, zi: '2026-12-21' });
  assert.deepStrictEqual([r.formaDin, r.titlu, r.putere], ['2021-03-24', 'REGULAMENTUL (CE) NR. 852/2004 din 29 aprilie 2004 privind igiena produselor alimentare', 'obliga']);
  // consolidarea din 2027 nu se aplică încă: se cere doar cea din 2021, în română, ca XHTML
  const texte = cerute.filter((c) => !c.url.includes('sparql'));
  assert.deepStrictEqual(texte.map((c) => c.url), ['http://publications.europa.eu/resource/celex/02004R0852-20210324']);
  assert.deepStrictEqual([texte[0].headers['Accept-Language'], texte[0].headers.Accept], ['ron', 'application/xhtml+xml']);
  const [c] = B.citesteCarti(dir);
  assert.deepStrictEqual([c.sursa, c.formaDin, c.verificatLa], ['http://publications.europa.eu/resource/celex/32004R0852', '2021-03-24', '2026-12-21']);
  assert.match(fs.readFileSync(path.join(dir, 'ue-852-2004-igiena.md'), 'utf8'), /^#### Articolul 2: Definiții$/m);

  // la verificare, o consolidare nouă cu articolul 2 schimbat: cartea se înlocuiește și se spune ce articol s-a schimbat
  const nou = cellar(['02004R0852-20210324', '02004R0852-20260601'], { '02004R0852-20260601': consolidarea({ art2: 'Definițiile din Regulamentul (CE) nr. 178/2002 se aplică întocmai.', ref: '02004R0852 — RO — 01.06.2026' }) });
  const [v] = await B.verificaCarti(dir, { toate: true, ia: nou.ia, zi: '2026-12-22' });
  // „Început” e capul consolidării: data ei și lista actelor care au modificat-o
  assert.deepStrictEqual([v.rezultat, v.formaVeche, v.formaNoua, v.schimbate], ['schimbata', '2021-03-24', '2026-06-01', ['Început', 'Articolul 2: Definiții']]);
  // aceeași consolidare a doua oară: neschimbată
  const [v2] = await B.verificaCarti(dir, { toate: true, ia: nou.ia, zi: '2026-12-23' });
  assert.strictEqual(v2.rezultat, 'neschimbata');
});

test('consolidarea fără text românesc se sare; un act fără consolidări se ia din Jurnalul Oficial, cu data din titlu', async () => {
  const oj = `<html><body><p class="oj-doc-ti">REGULAMENTUL (UE) 2017/2158 AL COMISIEI</p><p class="oj-doc-ti">din 20 noiembrie 2017</p><p class="oj-doc-ti">de stabilire a măsurilor de diminuare a acrilamidei</p><p class="oj-doc-ti">(Text cu relevanță pentru SEE)</p>
<p class="oj-ti-art">Articolul 1</p><p class="oj-sti-art">Domeniu de aplicare</p><p class="oj-normal">${'Operatorii din sectorul alimentar aplică măsurile. '.repeat(6)}</p>
<table><tr><td><p class="oj-normal">(a)</p></td><td><p class="oj-normal">cartofi prăjiți;</p></td></tr></table>
<p class="oj-doc-ti">ANEXA I</p><p class="oj-ti-grseq-1">MĂSURI DE DIMINUARE</p></body></html>`;
  const { ia } = cellar([], { '32017R2158': oj });
  const dir = temp('fos-bib-ue-');
  const r = await B.adaugaCarte(dir, '32017R2158', { id: 'ue-2158-2017-acrilamida', ia, zi: '2026-12-21' });
  assert.deepStrictEqual([r.formaDin, r.titlu], ['2017-11-20', 'REGULAMENTUL (UE) 2017/2158 AL COMISIEI din 20 noiembrie 2017 de stabilire a măsurilor de diminuare a acrilamidei']);
  const text = fs.readFileSync(path.join(dir, 'ue-2158-2017-acrilamida.md'), 'utf8');
  assert.match(text, /^#### Articolul 1: Domeniu de aplicare$/m);
  assert.match(text, /^\(a\) cartofi prăjiți;$/m);
  assert.match(text, /^## ANEXA I: MĂSURI DE DIMINUARE$/m);

  const sare = cellar(['02004R0852-20210324', '02004R0852-20260601'], { '02004R0852-20210324': consolidarea() });
  const r2 = await B.adaugaCarte(dir, '32004R0852', { id: 'ue-852', ia: sare.ia, zi: '2026-12-21' });
  assert.strictEqual(r2.formaDin, '2021-03-24');
  await assert.rejects(B.adaugaCarte(dir, '32004R0853', { id: 'ue-853', ia: cellar([], {}).ia }), /404/);
});
