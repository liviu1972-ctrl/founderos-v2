'use strict';
// Captarea conversațiilor (docs/memoria-organizatiei.md §11, §15; pachetul P3): captarea repetată, transcrierea
// micșorată, sesiunea pornită dintr-un subfolder al locului și nota discuției care își numește conversația.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { copiazaTranscrieri, captureazaRamase, loculDin } = require('../adaptoare/claude/hook');
const { noteleScrise, leagaNota } = require('../nucleu/conversatii');

const S1 = '11111111-2222-4333-8444-555555555555';
const S2 = '66666666-7777-4888-9999-aaaaaaaaaaaa';
const rand = (o) => JSON.stringify(o);
const om = (t, text, cwd, sesiune = S1) => rand({ type: 'user', sessionId: sesiune, cwd, timestamp: t, message: { role: 'user', content: text } });
const scrie = (t, unealta, fisier, cwd, alt = {}) => rand({ type: 'assistant', sessionId: S1, cwd, timestamp: t, ...alt, message: { role: 'assistant', model: 'm', content: [{ type: 'tool_use', id: 'x', name: unealta, input: { file_path: fisier, content: 'c' } }] } });
const codProiect = (dir) => path.resolve(dir).replace(/[^a-zA-Z0-9]/g, '-');
const OM = { om: 'liviu', numeOm: 'Liviu' };

function mediu() {
  const radacina = temp('founderos-captarea-');
  const loc = path.join(radacina, 'organizatii', 'proba');
  fs.mkdirSync(path.join(loc, '.git'), { recursive: true });
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'fel: organizatie\n');
  const proiecte = path.join(radacina, 'profil-claude', 'projects');
  const platforma = path.join(proiecte, codProiect(loc));
  fs.mkdirSync(platforma, { recursive: true });
  return { radacina, loc, proiecte, platforma, arhiva: path.join(radacina, 'arhiva', 'proba', 'conversatii') };
}

// mtime-ul unui fișier, mutat înainte, ca o schimbare să fie văzută și când testul merge mai repede decât ceasul
const maiTarziu = (f, s) => { const t = new Date(Date.now() + s * 1000); fs.utimesSync(f, t, t); };

// Din v1 (`tests/arhiva.test.js`, „captarea repetată: neschimbatul nu se rescrie, crescutul se actualizează, micșoratul
// nu atinge arhiva”), pe forma v2: copia brută din arhivă și textul din `memorie/conversatii/`.
test('captarea repetată: neschimbatul nu se rescrie, crescutul se actualizează, micșoratul nu atinge arhiva, dispărutul nu șterge', () => {
  const m = mediu();
  const f = path.join(m.platforma, `${S1}.jsonl`);
  fs.writeFileSync(f, `${om('2026-10-24T10:00:00Z', 'primul', m.loc)}\n`);
  copiazaTranscrieri(m.loc, m.platforma);
  const [rel] = captureazaRamase(m.loc, OM);
  assert.ok(rel);
  copiazaTranscrieri(m.loc, m.platforma);
  assert.deepStrictEqual(captureazaRamase(m.loc, OM), [], 'neschimbatul nu se mai convertește');
  fs.appendFileSync(f, `${om('2026-10-25T09:00:00Z', 'al doilea', m.loc)}\n`);
  maiTarziu(f, 10);
  copiazaTranscrieri(m.loc, m.platforma);
  assert.deepStrictEqual(captureazaRamase(m.loc, OM), [rel], 'același fișier, rescris întreg');
  const text = path.join(m.loc, rel);
  assert.match(fs.readFileSync(text, 'utf8'), /al doilea/);
  const inainte = fs.readFileSync(text, 'utf8');
  const brutInainte = fs.readFileSync(path.join(m.arhiva, `${S1}.jsonl`), 'utf8');
  fs.writeFileSync(f, `${om('2026-10-24T10:00:00Z', 'x', m.loc)}\n`);
  maiTarziu(f, 20);
  copiazaTranscrieri(m.loc, m.platforma);
  captureazaRamase(m.loc, OM);
  assert.strictEqual(fs.readFileSync(path.join(m.arhiva, `${S1}.jsonl`), 'utf8'), brutInainte, 'copia brută rămâne neatinsă');
  assert.strictEqual(fs.readFileSync(text, 'utf8'), inainte, 'textul conversației rămâne neatins');
  fs.rmSync(f);
  copiazaTranscrieri(m.loc, m.platforma);
  captureazaRamase(m.loc, OM);
  assert.ok(fs.existsSync(text) && fs.existsSync(path.join(m.arhiva, `${S1}.jsonl`)), 'o transcriere dispărută nu șterge arhiva');
});

// Din v1 (`tests/arhiva.test.js`, „atribuirea după folder: un subfolder al OS-ului…”), pe forma v2.
test('o sesiune pornită dintr-un subfolder al locului e captată în locul ei; a unui loc cu nume asemănător, nu', () => {
  const m = mediu();
  fs.writeFileSync(path.join(m.platforma, `${S1}.jsonl`), `${om('2026-10-20T09:00:00Z', 'Din loc.', m.loc)}\n`);
  const sub = path.join(m.loc, 'operational', 'cazuri');
  fs.mkdirSync(sub, { recursive: true });
  const dirSub = path.join(m.proiecte, codProiect(sub));
  fs.mkdirSync(dirSub, { recursive: true });
  fs.writeFileSync(path.join(dirSub, `${S2}.jsonl`), `${om('2026-10-20T10:00:00Z', 'Proba din subfolder.', sub, S2)}\n`);
  // alt loc, `proba-2`: folderul lui în platformă începe la fel
  const alt = path.join(m.radacina, 'organizatii', 'proba-2');
  fs.mkdirSync(alt, { recursive: true });
  const dirAlt = path.join(m.proiecte, codProiect(alt));
  fs.mkdirSync(dirAlt, { recursive: true });
  fs.writeFileSync(path.join(dirAlt, '77777777-7777-4777-8777-777777777777.jsonl'), `${om('2026-10-20T11:00:00Z', 'Din alt loc.', alt, '77777777-7777-4777-8777-777777777777')}\n`);

  copiazaTranscrieri(m.loc, m.platforma);
  assert.deepStrictEqual(fs.readdirSync(m.arhiva).sort(), [`${S1}.jsonl`, `${S2}.jsonl`]);
  const scrise = captureazaRamase(m.loc, OM);
  assert.strictEqual(scrise.length, 2);
  assert.ok(scrise.some((r) => /proba-din-subfolder-66666666\.md$/.test(r)));
  // la sfârșitul unei sesiuni pornite din subfolder, locul se găsește urcând până la `loc.yaml`
  assert.strictEqual(loculDin(sub), m.loc);
  assert.strictEqual(loculDin(m.loc), m.loc);
  assert.strictEqual(loculDin(alt), null);
  // pornită din subfolder, sesiunea care se închide le aduce și pe ale locului
  fs.rmSync(m.arhiva, { recursive: true });
  copiazaTranscrieri(m.loc, dirSub);
  assert.deepStrictEqual(fs.readdirSync(m.arhiva).sort(), [`${S1}.jsonl`, `${S2}.jsonl`]);
});

test('noteleScrise: notele discuției scrise de sesiune în acest loc, nu ale unui subagent și nu alte fișiere', () => {
  const loc = path.resolve(temp('founderos-note-'));
  const brut = [
    om('2026-11-10T10:00:00Z', 'Facem oferta.', loc),
    scrie('2026-11-10T10:05:00Z', 'Write', path.join(loc, 'memorie', 'sesiuni', '2026-11-10-oferta.md'), loc),
    scrie('2026-11-10T10:06:00Z', 'Edit', path.join(loc, 'memorie', 'sesiuni', '2026-11-10-oferta.md'), loc),
    scrie('2026-11-10T10:07:00Z', 'Edit', 'memorie/sesiuni/2026-11-09-pret.md', loc),
    scrie('2026-11-10T10:08:00Z', 'Write', path.join(loc, 'memorie', 'stare.md'), loc),
    scrie('2026-11-10T10:09:00Z', 'Write', path.join(loc, 'memorie', 'sesiuni', 'README.md'), loc),
    scrie('2026-11-10T10:10:00Z', 'Write', path.join(loc, 'memorie', 'sesiuni', '2026-11-10-subagent.md'), loc, { isSidechain: true }),
    scrie('2026-11-10T10:11:00Z', 'Read', path.join(loc, 'memorie', 'sesiuni', '2026-11-08-citita.md'), loc),
    scrie('2026-11-10T10:12:00Z', 'Write', path.join(path.dirname(loc), 'alt-loc', 'memorie', 'sesiuni', '2026-11-10-alt.md'), loc),
  ].join('\n');
  assert.deepStrictEqual(noteleScrise(brut, loc), ['memorie/sesiuni/2026-11-10-oferta.md', 'memorie/sesiuni/2026-11-09-pret.md']);
});

test('leagaNota: antetul primește `conversatia:`; fără antet se face unul; a doua discuție se adaugă; repetarea nu schimbă nimic', () => {
  const loc = temp('founderos-leaga-');
  fs.mkdirSync(path.join(loc, 'memorie', 'sesiuni'), { recursive: true });
  const p = (n) => path.join(loc, 'memorie', 'sesiuni', n);
  fs.writeFileSync(p('a.md'), '# Oferta\n\nCe s-a făcut.\n');
  fs.writeFileSync(p('b.md'), '---\nsubiect: oferta\n---\n# Oferta\n');
  fs.writeFileSync(p('c.md'), '---\r\nsubiect: oferta\r\n---\r\n# Oferta\r\n');
  const C1 = 'memorie/conversatii/2026/11/2026-11-10-liviu-oferta-11111111.md';
  const C2 = 'memorie/conversatii/2026/11/2026-11-11-liviu-oferta-66666666.md';
  assert.strictEqual(leagaNota(loc, 'memorie/sesiuni/a.md', C1), true);
  assert.strictEqual(fs.readFileSync(p('a.md'), 'utf8'), `---\nconversatia: ${C1}\n---\n# Oferta\n\nCe s-a făcut.\n`);
  leagaNota(loc, 'memorie/sesiuni/b.md', C1);
  assert.strictEqual(fs.readFileSync(p('b.md'), 'utf8'), `---\nsubiect: oferta\nconversatia: ${C1}\n---\n# Oferta\n`);
  assert.strictEqual(leagaNota(loc, 'memorie/sesiuni/b.md', C1), false, 'aceeași conversație nu se repetă');
  leagaNota(loc, 'memorie/sesiuni/b.md', C2);
  assert.match(fs.readFileSync(p('b.md'), 'utf8'), new RegExp(`\\nconversatia: \\[${C1}, ${C2}\\]\\n`));
  assert.strictEqual(leagaNota(loc, 'memorie/sesiuni/b.md', C2), false);
  leagaNota(loc, 'memorie/sesiuni/c.md', C1);
  assert.strictEqual(fs.readFileSync(p('c.md'), 'utf8'), `---\r\nsubiect: oferta\r\nconversatia: ${C1}\r\n---\r\n# Oferta\r\n`);
  assert.strictEqual(leagaNota(loc, 'memorie/sesiuni/lipsa.md', C1), false, 'o notă ștearsă între timp se sare');
  assert.deepStrictEqual(require('../nucleu/yaml').frontmatter(fs.readFileSync(p('b.md'), 'utf8')).date.conversatia, [C1, C2]);
});

test('la captare, nota discuției scrisă în sesiune primește conversația ei în antet, fără nimic în plus de la asistent', () => {
  const m = mediu();
  const nota = path.join(m.loc, 'memorie', 'sesiuni', '2026-11-10-oferta.md');
  fs.mkdirSync(path.dirname(nota), { recursive: true });
  fs.writeFileSync(nota, '# Oferta pentru hotel\n\nAm trimis oferta; continuăm luni.\n');
  fs.writeFileSync(path.join(m.platforma, `${S1}.jsonl`), [
    om('2026-11-10T10:00:00Z', 'Facem oferta pentru hotel.', m.loc),
    scrie('2026-11-10T10:30:00Z', 'Write', nota, m.loc),
  ].join('\n'));
  copiazaTranscrieri(m.loc, m.platforma);
  const [conv] = captureazaRamase(m.loc, OM);
  assert.strictEqual(fs.readFileSync(nota, 'utf8'), `---\nconversatia: ${conv}\n---\n# Oferta pentru hotel\n\nAm trimis oferta; continuăm luni.\n`);
  assert.ok(fs.existsSync(path.join(m.loc, conv)), 'antetul numește fișierul conversației, care există');
});
