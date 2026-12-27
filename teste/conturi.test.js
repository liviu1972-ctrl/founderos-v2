'use strict';
// Numerele de cont și de card devin „[cont]” în ce scrie programul local (proba lui Liviu, 22 nov.: asistentul își
// pusese singur regula); telefoanele, sumele, datele și numerele de comandă rămân. Și folderul citirii vocii e în
// afara Git din prima clipă, nu abia de la prima comandă. Date inventate.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const temp = require('./temp');
const { ascundeConturi } = require('../nucleu/conturi');

const PROGRAM = path.resolve(__dirname, '..');

test('IBAN și card: înlocuite cu „[cont]”, grupate sau lipite, și când le urmează alt cuvânt sau alt număr', () => {
  const cazuri = [
    ['IBAN: RO49 AAAA 1B31 0075 9384 0000, la BCR', 'IBAN: [cont], la BCR'],
    ['contul RO49AAAA1B31007593840000.', 'contul [cont].'],
    ['IBAN RO49 AAAA 1B31 0075 9384 0000 BCR Unirii', 'IBAN [cont] BCR Unirii'],
    ['DE89 3704 0044 0532 0130 00 (Germania)', '[cont] (Germania)'],
    ['cardul 4111 1111 1111 1111, exp 12/28', 'cardul [cont], exp 12/28'],
    ['card 5500-0000-0000-0004', 'card [cont]'],
    ['cardul 4111111111111111', 'cardul [cont]'],
    ['amex 3782 822463 10005', 'amex [cont]'],
    ['cardul 4111 1111 1111 1111 2026', 'cardul [cont] 2026'],
  ];
  for (const [t, asteptat] of cazuri) assert.strictEqual(ascundeConturi(t).text, asteptat, t);
  assert.strictEqual(ascundeConturi('RO49AAAA1B31007593840000 și 4111111111111111').inlocuite, 2);
});

test('nu strică telefoane, sume, date, coduri și IBAN-uri care nu trec de control', () => {
  const raman = [
    'sună-mă la +40 722 123 456 sau 0722123456', 'din străinătate: 0040722123456', 'tel. +40722123456',
    'total 1.250.000,00 lei', 'avansul: 12 500 lei, restul 37.500 lei', 'pe 2026-11-22 sau 22.11.2026, la 09:30',
    'comanda nr. 4111111111111112', 'factura 2026000123', 'RO49AAAA1B31007593840001 (o cifră greșită)',
    'CUI RO12345678', 'seria RO12 ABC', 'codul poștal 010011',
  ];
  for (const t of raman) assert.deepStrictEqual(ascundeConturi(t), { text: t, inlocuite: 0 }, t);
});

function asezare() {
  const radacina = temp('founderos-conturi-');
  process.env.FOUNDEROS_CLAUDE_HOME = path.join(radacina, 'profil-claude');
  const personal = path.join(radacina, 'personal');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), personal, '--nume', 'Ana Pop', '--fel', 'personal', '--om', 'ana', '--nume-om', 'Ana Pop', '--asistent', 'Ada'], { cwd: radacina, stdio: 'pipe' });
  return { radacina, personal };
}
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8' });

test('importa: corpusul și firele au „[cont]” în locul IBAN-ului și al cardului; câte s-au înlocuit se spune', () => {
  const { radacina, personal } = asezare();
  const sursa = path.join(radacina, 'sursa');
  fs.mkdirSync(sursa);
  fs.writeFileSync(path.join(sursa, 'p.eml'), 'Message-ID: <p@x>\nFrom: b@banca.test\nTo: ana@exemplu.test\nDate: Mon, 3 Nov 2026 09:00:00 +0200\nSubject: Contul RO49AAAA1B31007593840000\n\nVă rugăm confirmați contul RO49 AAAA 1B31 0075 9384 0000.\n');
  fs.writeFileSync(path.join(sursa, 'r.eml'), 'Message-ID: <r@x>\nIn-Reply-To: <p@x>\nFrom: ana@exemplu.test\nTo: b@banca.test\nDate: Mon, 3 Nov 2026 10:00:00 +0200\nSubject: Re: Contul\n\nConfirm, contul e bun; plătesc cu cardul 4111 1111 1111 1111 suma de 1.250,00 lei, sună-mă la 0722123456.\n');
  const r = JSON.parse(execFileSync('node', [path.join(PROGRAM, 'voce.js'), 'importa', sursa, '--adrese', 'ana@exemplu.test', '--fire', '1'], { cwd: personal, encoding: 'utf8' }));
  assert.strictEqual(r.conturi, 3);
  const fire = fs.readFileSync(r.fisiere.fire, 'utf8');
  assert.doesNotMatch(fire, /RO49|4111/);
  assert.match(fire, /contul \[cont\]/);
  assert.match(fire, /cardul \[cont\] suma de 1\.250,00 lei, sună-mă la 0722123456/);
  assert.match(fs.readFileSync(path.join(sursa, 'p.eml'), 'utf8'), /RO49AAAA/, 'fișierele sursei rămân neatinse');
});

test('folderul citirii vocii e în afara Git din prima clipă, și când îl face asistentul personal înaintea oricărei comenzi', () => {
  const { personal } = asezare();
  const voce = require('../nucleu/voce');
  // asistentul pune un email citit prin conector, înainte de orice comandă
  fs.mkdirSync(path.join(personal, '.founderos', 'voce', 'sursa'), { recursive: true });
  fs.writeFileSync(path.join(personal, '.founderos', 'voce', 'sursa', 'm1.txt'), 'De: ana@exemplu.test\n\ntext');
  fs.writeFileSync(path.join(personal, '.founderos', 'voce', 'categorii.json'), '{}');
  assert.strictEqual(git(['status', '--porcelain', '--untracked-files=all'], personal).trim(), '', 'nimic din .founderos/voce nu apare în Git');
  assert.strictEqual(voce.ignoraVoce(personal), false, 'rândul e deja, din șablon');
  // un loc făcut înaintea șablonului: rândul se adaugă o dată; restul din .founderos (manifestul migrării) rămâne în Git
  const gi = path.join(personal, '.gitignore');
  fs.writeFileSync(gi, fs.readFileSync(gi, 'utf8').replace(/\n# Citirea vocii[^\n]*\n\.founderos\/voce\/\n/, '\n'));
  assert.match(git(['status', '--porcelain', '--untracked-files=all'], personal), /\.founderos\/voce\/sursa\/m1\.txt/);
  assert.strictEqual(voce.ignoraVoce(personal), true);
  assert.strictEqual(voce.ignoraVoce(personal), false);
  fs.writeFileSync(path.join(personal, '.founderos', 'migrare.json'), '{}');
  const st = git(['status', '--porcelain', '--untracked-files=all'], personal);
  assert.doesNotMatch(st, /voce/);
  assert.match(st, /\.founderos\/migrare\.json/);
  // `sterge` șterge folderul; rândul rămâne, deci o citire nouă e tot în afara Git
  voce.sterge(personal);
  fs.mkdirSync(path.join(personal, '.founderos', 'voce'), { recursive: true });
  fs.writeFileSync(path.join(personal, '.founderos', 'voce', 'antete.json'), '[]');
  assert.doesNotMatch(git(['status', '--porcelain', '--untracked-files=all'], personal), /voce/);
});
