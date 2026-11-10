'use strict';
// Sincronizarea de bază a unui loc (§9): se salvează local, se aduc modificările colegilor,
// se trimit ale noastre. Când același fișier s-a schimbat în ambele părți, se păstrează
// ambele variante, una lângă alta; nimic nu se alege automat și nimic nu se pierde.
// Fără internet, salvarea rămâne locală și trimiterea se face la prima ocazie.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function git(loc, args, { timeout = 60000, binar = false } = {}) {
  const r = spawnSync('git', args, { cwd: loc, encoding: binar ? null : 'utf8', timeout, windowsHide: true });
  return { cod: r.status == null ? -1 : r.status, out: r.stdout || (binar ? Buffer.alloc(0) : ''), err: String(r.stderr || (r.error && r.error.message) || '').trim() };
}

// O singură sincronizare odată, pe loc: hook-ul de sfârșit și o sesiune nouă pot porni deodată.
function subBlocare(loc, fn, { asteptare = 20000, vechime = 180000 } = {}) {
  const lacat = path.join(loc, '.git', 'founderos-sync.lock');
  const limita = Date.now() + asteptare;
  for (;;) {
    try { fs.writeFileSync(lacat, String(process.pid), { flag: 'wx' }); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - fs.statSync(lacat).mtimeMs > vechime) { fs.rmSync(lacat, { force: true }); continue; } } catch { continue; }
      if (Date.now() >= limita) return { rezultat: 'ocupat' };
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
    }
  }
  try { return fn(); } finally { fs.rmSync(lacat, { force: true }); }
}

function salveaza(loc, mesaj) {
  git(loc, ['add', '-A']);
  if (git(loc, ['diff', '--cached', '--quiet']).cod === 0) return false;
  const r = git(loc, ['commit', '-q', '-m', mesaj]);
  if (r.cod !== 0) throw new Error(`Commitul n-a mers: ${r.err}`);
  return true;
}

// Calea variantei păstrate lângă fișier: `nota.md` → `nota.varianta-liviu-2026-11-10.md`.
function caleVarianta(cale, om, zi) {
  const ext = path.posix.extname(cale);
  return `${cale.slice(0, cale.length - ext.length)}.varianta-${om}-${zi}${ext}`;
}

// Unește @{u} în ramura curentă. La conflict, fișierul rămâne cu varianta de pe GitHub,
// iar varianta de aici se pune alături. Întoarce lista variantelor create.
function uneste(loc, om) {
  const m = git(loc, ['merge', '--no-edit', '-q', '@{u}']);
  if (m.cod === 0) return [];
  const conflicte = git(loc, ['diff', '--name-only', '--diff-filter=U']).out.split('\n').filter(Boolean);
  if (!conflicte.length) { git(loc, ['merge', '--abort']); throw new Error(`Unirea n-a mers: ${m.err}`); }
  const zi = new Date().toISOString().slice(0, 10);
  const variante = [];
  for (const cale of conflicte) {
    const aici = git(loc, ['show', `:2:${cale}`], { binar: true });
    const acolo = git(loc, ['show', `:3:${cale}`], { binar: true });
    const abs = path.join(loc, cale);
    if (acolo.cod === 0) fs.writeFileSync(abs, acolo.out); else fs.rmSync(abs, { force: true });
    if (aici.cod === 0) {
      const v = acolo.cod === 0 ? caleVarianta(cale, om, zi) : cale; // șters acolo, schimbat aici: rămâne al nostru
      fs.writeFileSync(path.join(loc, v), aici.out);
      if (v !== cale) variante.push({ cale, varianta: v });
    }
    git(loc, ['add', '-A', '--', cale]);
  }
  git(loc, ['add', '-A']);
  const c = git(loc, ['commit', '-q', '--no-edit']);
  if (c.cod !== 0) throw new Error(`Commitul unirii n-a mers: ${c.err}`);
  return variante;
}

// { rezultat: 'local' | 'offline' | 'la-zi' | 'sincronizat' | 'ocupat', variante: [...] }
function sincronizeaza(loc, { om = 'necunoscut', mesaj = 'Salvare founderOS', timeoutRetea = 30000 } = {}) {
  return subBlocare(loc, () => {
    salveaza(loc, mesaj);
    if (git(loc, ['rev-parse', '--abbrev-ref', '@{u}']).cod !== 0) return { rezultat: 'local', variante: [] };
    if (git(loc, ['fetch', '-q'], { timeout: timeoutRetea }).cod !== 0) return { rezultat: 'offline', variante: [] };
    const adus = Number(git(loc, ['rev-list', '--count', 'HEAD..@{u}']).out.trim() || 0);
    const variante = uneste(loc, om);
    const inainte = Number(git(loc, ['rev-list', '--count', '@{u}..HEAD']).out.trim() || 0);
    if (inainte > 0 && git(loc, ['push', '-q'], { timeout: timeoutRetea * 2 }).cod !== 0) return { rezultat: 'offline', variante };
    return { rezultat: inainte > 0 || adus > 0 ? 'sincronizat' : 'la-zi', variante };
  });
}

module.exports = { sincronizeaza, salveaza, caleVarianta, git };
