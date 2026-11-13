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
    { fisier: 'legea-1.md', titlu: 'Legea 1', pentru: 'merele', formaDin: '2021-07-25', verificatLa: '2026-01-01', seVerifica: 'lunar', marime: 60000 },
    { fisier: 'kaizen.md', titlu: 'Kaizen', pentru: '', formaDin: '', verificatLa: '', seVerifica: 'niciodata', marime: 4000 },
  ];
  const proaspat = B.textCuprins(carti, { alePachetului: new Set(['legea-1.md']), zi: '2026-01-20' });
  assert.match(proaspat, /## Cărțile cu care a venit rolul\n\n- \[Legea 1\]\(legea-1\.md\): merele \(forma din 2021-07-25; verificată la 2026-01-01; 60 mii de caractere\)\.\n/);
  assert.match(proaspat, /## Cărțile adăugate aici[\s\S]*- \[Kaizen\]\(kaizen\.md\) \(carte stabilă; 4 mii de caractere\)\./);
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
