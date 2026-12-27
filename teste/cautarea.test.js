'use strict';
// Căutarea în memoria organizației (docs/memoria-organizatiei.md §7, §8, §11; pachetul P2): ce e retras se numără și nu
// se arată, „veche”, ce știu rolurile, notele rând cu rând și scenariul 1 („Faptul din treacăt”, §14).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { cauta } = require('../nucleu/memorie');

const CAUTA = path.join(__dirname, '..', 'cauta.js');
const ruleaza = (...a) => execFileSync('node', [CAUTA, ...a]).toString();

function loc(fisiere) {
  const dir = temp('fos-cautarea-');
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const fisiere = (r) => r.rezultate.map((x) => x.fisier);

// Din v1 (`tests/search.test.js`, „ciclul de viață: depășitul și retrasul sunt ascunse și numărate, --toate le arată
// marcate”, E02, E04), adaptat: în v2 hotărârile sunt istorie, deci una înlocuită sau retrasă se arată mereu, după cele
// valabile, cu starea ei (memoria organizației §8); ce e retras altundeva (o preferință, o pagină, o notă) se ascunde.
function locCuMemorie() {
  return loc({
    'memorie/decizii/dec-2026-08-01-backup-lunar.md': '---\ninlocuita_de: dec-2026-09-15-backup-saptamanal.md\n---\n# Backup lunar\n\nBackup-ul se face lunar, pe discul extern.\n',
    'memorie/decizii/dec-2026-09-15-backup-saptamanal.md': '# Backup săptămânal\n\nDe acum, backup-ul se face săptămânal, duminica.\n',
    'cunoastere/profil/preferinte/pref-2026-09-01-ceai.md': '---\nretrasa: 2026-10-01\n---\n# Ceai verde dimineața\n\nPrefer ceai verde dimineața.\n',
    'cunoastere/furnizori-vechi.md': '---\nretras: 2026-11-20\n---\n# Furnizorii vechi\n\nBlaturile veneau de la Lemnul Bun.\n',
    'cunoastere/furnizori.md': [
      '---', 'proprietar: rol:achizitii', 'se_verifica: trimestrial', 'verificat_la: 2026-11-01', '---', '# Furnizorii', '',
      '- 2026-11-10 · discuția din 10 nov. · spus de om: Blaturile vin de la Arca. `n-a1b2 ×1 2026-11-10 · retras 2026-11-20`',
      '- 2026-11-20 · discuția din 20 nov. · spus de om: Blaturile vin de la Stejarul, din decembrie. `n-c3d4 ×2 2026-11-22`', '',
    ].join('\n'),
  });
}

test('cauta (E02, E04): hotărârea înlocuită se arată după cea valabilă, cu starea ei; ce e retras se numără și nu se arată', () => {
  const d = locCuMemorie();
  const backup = cauta(d, 'backup');
  assert.deepStrictEqual(backup.rezultate.map((r) => [path.basename(r.fisier), r.stare]), [
    ['dec-2026-09-15-backup-saptamanal.md', null],
    ['dec-2026-08-01-backup-lunar.md', { fel: 'inlocuita', de: 'dec-2026-09-15-backup-saptamanal.md' }],
  ]);
  assert.strictEqual(backup.retrase, 0);
  const ceai = cauta(d, 'ceai verde');
  assert.deepStrictEqual([ceai.rezultate.length, ceai.retrase], [0, 1], 'preferința retrasă: ascunsă și numărată');
  assert.deepStrictEqual(fisiere(cauta(d, 'ceai verde', { toate: true })), ['cunoastere/profil/preferinte/pref-2026-09-01-ceai.md']);
  assert.match(ruleaza('ceai verde', '--loc', d), /Nimic în memorie pentru: ceai, verd\. Doar una retrasă; le vezi cu --toate\./);
  assert.match(ruleaza('ceai verde', '--loc', d, '--toate'), /^\[cunoastere, retras\] cunoastere\/profil\/preferinte\/pref-2026-09-01-ceai\.md/);
});

test('cauta: o pagină retrasă și o notă retrasă ies din căutarea obișnuită; „și 2 retrase”; --toate le arată, cu semnul lor', () => {
  const d = locCuMemorie();
  const r = cauta(d, 'blaturile', { azi: '2026-11-24' });
  assert.deepStrictEqual(fisiere(r), ['cunoastere/furnizori.md']);
  assert.deepStrictEqual(r.rezultate[0].randuri.map((x) => x.text), ['Blaturile vin de la Stejarul, din decembrie.'], 'nota retrasă de pe pagină nu se arată');
  assert.strictEqual(r.retrase, 2, 'pagina retrasă și nota retrasă');
  const iesire = ruleaza('blaturile', '--loc', d);
  assert.match(iesire, /\nȘi 2 retrase; le vezi cu --toate\.\n$/);
  const toate = cauta(d, 'blaturile', { toate: true, azi: '2026-11-24' });
  assert.deepStrictEqual(fisiere(toate), ['cunoastere/furnizori.md', 'cunoastere/furnizori-vechi.md'], 'cea valabilă întâi');
  assert.strictEqual(toate.retrase, 0);
  assert.match(ruleaza('blaturile', '--loc', d, '--toate'), /: 2026-11-10 · discuția din 10 nov\. · spus de om: Blaturile vin de la Arca\. \(retrasă\)/);
});

test('cauta: o pagină de cunoaștere cu termenul de verificare trecut apare „veche”; una la zi și una fără termen, nu', () => {
  const d = locCuMemorie();
  fs.writeFileSync(path.join(d, 'cunoastere/clienti.md'), '---\nproprietar: rol:vanzari\nse_verifica: trimestrial\nverificat_la: 2026-03-01\n---\n# Clienții\n\nClientul Arca plătește blaturile la 30 de zile.\n');
  fs.writeFileSync(path.join(d, 'cunoastere/cuvinte.md'), '# Cuvintele casei\n\nBlaturile se zic „plăci”.\n');
  const r = cauta(d, 'blaturile', { azi: '2026-11-24' }).rezultate;
  assert.deepStrictEqual(r.map((x) => [x.fisier, Boolean(x.veche)]).sort(), [['cunoastere/clienti.md', true], ['cunoastere/cuvinte.md', false], ['cunoastere/furnizori.md', false]]);
  assert.match(ruleaza('plătește', '--loc', d), /^\[cunoastere, veche: verificarea a trecut de termen\] cunoastere\/clienti\.md/);
});

test('cauta: vede ce știu rolurile (despre loc, meseria), cuprinsurile bibliotecilor și notele zilei ale locului, în ordinea zonelor', () => {
  const d = loc({
    'cunoastere/notele-zilei.md': '- 2026-11-23 · discuția cu Andreea · spus de om: Garanția la blaturi e de doi ani.\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\n---\n',
    'roluri/vanzari/organizatia.md': '# Ce am aflat despre organizație\n\n- Garanția se trece pe factură.\n',
    'roluri/vanzari/cunoastere/garantii.md': '# Garanțiile, în meserie\n\nGaranția legală la bunuri e de doi ani.\n',
    'roluri/vanzari/biblioteca/cuprins.md': '# Biblioteca: cuprinsul\n\n- [Legea garanțiilor](legea-garantiilor.md): garanția bunurilor.\n',
    'roluri/vanzari/biblioteca/legea-garantiilor.md': '---\ntitlu: Legea garanțiilor\n---\nArt. 1. Garanția cărții, care nu se caută întreagă.\n',
    'memorie/stare.md': '- Garanția, de trecut în oferte.\n',
  });
  const r = cauta(d, 'garanția', { max: 100, peZona: 100 });
  assert.deepStrictEqual(r.rezultate.map((x) => [x.zona, x.fisier]), [
    ['cunoastere', 'cunoastere/notele-zilei.md'],
    ['despre-loc', 'roluri/vanzari/organizatia.md'],
    ['meserie', 'roluri/vanzari/cunoastere/garantii.md'],
    ['biblioteca', 'roluri/vanzari/biblioteca/cuprins.md'],
    ['stare', 'memorie/stare.md'],
  ], 'cartea însăși nu se caută întreagă: doar cuprinsul');
  assert.deepStrictEqual(fisiere(cauta(d, 'garanția', { zona: 'meserie' })), ['roluri/vanzari/cunoastere/garantii.md']);
});

test('cauta: notele în forma din memoria asistenților §4 se potrivesc rând cu rând și își arată data, sursa și proveniența', () => {
  const d = loc({
    'cunoastere/notele-zilei.md': [
      '- 2026-11-22 · discuția cu Luciana · spus de om: Furnizorul de blaturi e Arca.',
      '- 2026-11-23 · factura 112 · verificat în sursă: Plata se face în ianuarie.', '',
    ].join('\n'),
  });
  assert.deepStrictEqual(cauta(d, 'Arca ianuarie decembrie').rezultate, [], 'două note diferite, cu câte un cuvânt din trei, nu fac împreună un răspuns');
  const r = cauta(d, 'furnizorul de blaturi').rezultate;
  assert.deepStrictEqual(r[0].randuri, [{ rand: 1, potriviri: 2, cuvinte: 2, text: 'Furnizorul de blaturi e Arca.', nota: { data: '2026-11-22', sursa: 'discuția cu Luciana', provenienta: 'spus de om' } }]);
});

// Scenariul 1 din memoria organizației §14: un om spune un fapt într-o discuție a organizației; agentul îl scrie în
// notele zilei ale locului; a doua zi, sesiunea altui om îl găsește, cu vorbele ei, și știe de unde vine.
test('scenariul 1, faptul din treacăt: notat ieri de sesiunea Lucianei, găsit azi de sesiunea Andreei, cu data, sursa și proveniența', () => {
  const d = loc({
    'memorie/conversatii/2026/11/2026-11-23-luciana-oferta-pentru-hotel-4fa8da72.md': '---\nom: luciana\n---\n# Oferta pentru hotel\n\n**Luciana** (10:00):\nApropo, de luna asta blaturile le livrează Stejarul, nu Arca.\n',
    'cunoastere/notele-zilei.md': '- 2026-11-23 · discuția Lucianei, oferta pentru hotel · spus de om: De luna asta, Stejarul livrează blaturile, nu Arca.\n',
  });
  const r = cauta(d, 'cine livrează blaturile?');
  assert.deepStrictEqual(r.rezultate.map((x) => x.zona), ['cunoastere', 'conversatie'], 'faptul întâi, apoi discuția din care vine');
  assert.deepStrictEqual(r.rezultate[0].randuri[0].nota, { data: '2026-11-23', sursa: 'discuția Lucianei, oferta pentru hotel', provenienta: 'spus de om' });
  assert.match(ruleaza('cine livrează blaturile?', '--loc', d), /^\[cunoastere\] cunoastere\/notele-zilei\.md\n {2}1: 2026-11-23 · discuția Lucianei, oferta pentru hotel · spus de om: De luna asta, Stejarul livrează blaturile, nu Arca\.\n/);
});
