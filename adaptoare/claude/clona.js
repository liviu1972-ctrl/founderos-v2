'use strict';
// Clona unui loc într-o sesiune din cloud (ceasul în cloud, §8a punctele 4 și 6; discuția omului în cloud, §8), după ce
// lansatorul locului (`.claude/founderos.js`) a adus programul și a trecut clona de pe HEAD detașat pe ramura principală:
//  - autorul commiturilor e omul ceasului (`identitateaClonei`), cel care le comite e platforma (`comitePlatforma`), ca
//    verificarea platformei de la sfârșitul răspunsului să le primească, iar memoria să-l știe pe om;
//  - locul lucrează mereu pe ramura principală, și când platforma l-a adus pe o ramură a ei (`claude/<nume>`, sesiunea
//    pornită de om din Claude Code pe web; 11 dec.): acolo salvările n-ar fi văzute de nimeni.
// Lansatorul o cheamă la fiecare hook și comandă din cloud; pe calculator nu face nimic. Stă în program, nu în lansator,
// ca să se poată schimba fără să se regenereze locurile.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const git = (loc, args, env = process.env, timeout = 60000) => {
  const r = spawnSync('git', args, { cwd: loc, encoding: 'utf8', timeout, windowsHide: true, env: { ...env, GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true', GIT_MERGE_AUTOEDIT: 'no' } });
  return { cod: r.status == null ? -1 : r.status, out: String(r.stdout || '').trim(), err: `${r.stderr || ''}${r.error ? ` ${r.error.message}` : ''}`.replace(/\s+/g, ' ').trim().slice(0, 300) };
};

// Trecerea pe ramura principală (hotărârea A, 11 dec.). Principala: cea din `refs/remotes/origin/HEAD`, altfel `main`,
// altfel `master`, adusă întâi de pe GitHub (ca `peRamura` din lansator: niciodată pe un `origin/<r>` neadus acum).
// Fără commituri proprii, ramura platformei se lasă și locul trece pe principală, cu fișierele nesalvate purtate; cu
// commituri proprii, ele se unesc în principală. O unire care nu merge se anulează, iar locul rămâne pe ramura lui.
// Fără reset, fără force. Întoarce { ramura, din, unit } la o trecere, altfel null; ce n-a mers, un rând pe stderr.
function peRamuraPrincipala(loc, env = process.env) {
  const cur = git(loc, ['symbolic-ref', '-q', '--short', 'HEAD'], env);
  if (cur.cod !== 0 || !cur.out) return null; // HEAD detașat: îl trece lansatorul
  const din = cur.out;
  const spus = git(loc, ['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD'], env).out.replace(/^origin\//, '');
  const candidate = [...new Set([spus, 'main', 'master'].filter(Boolean))];
  if (candidate.includes(din)) return null;
  if (git(loc, ['remote', 'get-url', 'origin'], env).cod !== 0) return null; // fără GitHub: nimic de unde aduce
  const adu = (x) => git(loc, ['fetch', '-q', 'origin', `+refs/heads/${x}:refs/remotes/origin/${x}`], env).cod === 0;
  const r = candidate.find(adu);
  if (!r) {
    process.stderr.write(`founderOS: ramura principală nu s-a putut aduce de pe GitHub; locul rămâne pe ramura ${din}, iar salvările de acum stau acolo până la următoarea pornire.\n`);
    return null;
  }
  const numara = (de) => Number(git(loc, ['rev-list', '--count', `refs/remotes/origin/${r}..${de}`], env).out || 0);
  const proprii = numara('HEAD');
  // o ramură principală locală cu commituri netrimise (o sesiune de mai înainte, în același mediu) nu se mută peste ele
  const localaInainte = git(loc, ['rev-parse', '--verify', '-q', `refs/heads/${r}`], env).cod === 0 && numara(`refs/heads/${r}`) > 0;
  const c = localaInainte ? git(loc, ['checkout', '-q', r], env) : git(loc, ['checkout', '-q', '-B', r, '--track', `origin/${r}`], env);
  if (c.cod !== 0) {
    process.stderr.write(`founderOS: locul n-a putut trece de pe ramura ${din} pe ${r} (${c.err}); rămâne pe ${din}.\n`);
    return null;
  }
  if (localaInainte) git(loc, ['branch', '-q', `--set-upstream-to=origin/${r}`, r], env);
  if (!proprii && !localaInainte) return { ramura: r, din, unit: false };
  let m = localaInainte ? git(loc, ['merge', '-q', '--no-edit', `origin/${r}`], env) : { cod: 0 };
  if (m.cod === 0 && proprii) m = git(loc, ['merge', '-q', '--no-edit', din], env);
  if (m.cod === 0) return { ramura: r, din, unit: proprii > 0 };
  const gitDir = path.resolve(loc, git(loc, ['rev-parse', '--git-dir'], env).out || '.git');
  if (fs.existsSync(path.join(gitDir, 'MERGE_HEAD'))) git(loc, ['merge', '--abort'], env);
  const inapoi = git(loc, ['checkout', '-q', din], env);
  process.stderr.write(`founderOS: commiturile de pe ramura ${din} nu s-au putut uni în ${r} (${m.err}); ${inapoi.cod === 0 ? `locul a rămas pe ${din}, cu ele, iar ${r} e cea de pe GitHub` : `locul e pe ${r}, iar commiturile au rămas pe ramura ${din}`}. Nimic nu s-a pierdut; unirea o face un om.\n`);
  return null;
}

function pregateste(loc, env = process.env) {
  const R = require('../../nucleu/ceas');
  if (!R.inCloud(env)) return null;
  const O = require('../../nucleu/om');
  const out = { identitate: null, comite: null, ramura: null };
  try { out.identitate = O.identitateaClonei(loc, R.omulCeasului(loc, env)); } catch { /* rămâne identitatea clonei */ }
  try { out.comite = O.comitePlatforma(loc, env); } catch { /* rămâne cel care comite de acum */ }
  try { out.ramura = peRamuraPrincipala(loc, env); } catch (e) { process.stderr.write(`founderOS: trecerea pe ramura principală n-a mers: ${e.message}\n`); }
  return out;
}

module.exports = { pregateste, peRamuraPrincipala };
