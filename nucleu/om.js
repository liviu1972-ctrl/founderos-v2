'use strict';
// Omul de la acest calculator: din `FOUNDEROS_OM`, altfel din numele Git al locului (cel local bate cel global).
// Numele se potrivește cu `membri.yaml` al locului, pe id sau pe nume: un om „Ilinca Stan” cu id-ul `ilinca` e
// `ilinca`, nu `ilinca-stan`, altfel semnăturile, variantele și taskurile de împăcare ar numi un om care nu e
// membru (proba 11, al doilea om). Fără potrivire, rămâne numele, făcut id.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { parseaza } = require('./yaml');

const slug = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function membrul(loc, nume) {
  try {
    const lista = parseaza(fs.readFileSync(path.join(loc, 'membri.yaml'), 'utf8')).membri || [];
    const s = slug(nume);
    return lista.find((m) => m && slug(String(m.id || '')) === s) || lista.find((m) => m && m.nume && slug(String(m.nume)) === s) || null;
  } catch { return null; }
}

function omulDeAici(loc) {
  let nume = process.env.FOUNDEROS_OM || '';
  try { if (!nume) nume = execFileSync('git', ['config', 'user.name'], { cwd: loc, encoding: 'utf8', windowsHide: true }).trim(); } catch { /* fără identitate */ }
  const m = nume ? membrul(loc, nume) : null;
  if (m) return { om: String(m.id), numeOm: String(m.nume || nume) };
  return { om: slug(nume) || 'necunoscut', numeOm: nume || 'Omul' };
}

// Identitatea commiturilor într-o clonă din cloud (ceasul în cloud, §8a punctul 4): numele și emailul omului ceasului,
// din `membri.yaml`, puse ca `user.name`/`user.email` ale clonei (doar ale ei, `--local`), când lipsesc sau sunt ale
// platformei (un nume care nu e al omului). Fără adresă în `membri.yaml`, emailul rămâne cel al clonei; fără niciunul,
// unul care nu trimite nicăieri. Numele al omului, cu un email care nu e niciuna dintre adresele lui (adresa pusă mai
// târziu în `membri.yaml`, ori emailul platformei scris în clonă și păstrat de mediu; proba din 11 dec.): se pune doar
// emailul, pe prima lui adresă validă, și se întoarce { email }; fără adresă în `membri.yaml`, rămâne cum e. Întoarce
// ce a pus, sau null când era deja al omului (ori omul nu e membru).
function identitateaClonei(loc, omId) {
  const m = membrul(loc, String(omId || ''));
  if (!m) return null;
  const citeste = (k) => { try { return execFileSync('git', ['config', k], { cwd: loc, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
  const nume = citeste('user.name');
  const email = citeste('user.email');
  const adrese = (Array.isArray(m.email) ? m.email : String(m.email || '').split(',')).map((x) => String(x).trim()).filter((x) => /^[^@\s]+@[^@\s]+$/.test(x));
  const adresa = adrese[0] || '';
  const alLui = nume ? membrul(loc, nume) : null;
  if (alLui && String(alLui.id) === String(m.id) && email) {
    if (!adresa || adrese.some((x) => x.toLowerCase() === email.toLowerCase())) return null;
    execFileSync('git', ['config', '--local', 'user.email', adresa], { cwd: loc, windowsHide: true, stdio: 'ignore' });
    return { email: adresa };
  }
  const pus = { nume: String(m.nume || m.id), email: adresa || email || `${slug(String(m.id))}@founderos.invalid` };
  execFileSync('git', ['config', '--local', 'user.name', pus.nume], { cwd: loc, windowsHide: true, stdio: 'ignore' });
  execFileSync('git', ['config', '--local', 'user.email', pus.email], { cwd: loc, windowsHide: true, stdio: 'ignore' });
  return pus;
}

// Cel care comite, într-o clonă din cloud (discuția omului în cloud, §8; 11 dec.): identitatea globală a mediului (a
// platformei, care și semnează commitul), pusă ca `committer.name`/`committer.email` ale clonei (`--local`), când mediul
// are una și e alta decât a omului. Autorul rămâne omul (`identitateaClonei`): de el depind `omulDeAici`, plasa regulilor
// și memoria organizației; verificarea platformei de la sfârșitul răspunsului se uită doar la cel care comite. Nicio
// adresă scrisă aici: se citesc din mediu. Întoarce ce a pus, sau null.
function comitePlatforma(loc, env = process.env) {
  const citeste = (args) => { try { return execFileSync('git', ['config', ...args], { cwd: loc, encoding: 'utf8', windowsHide: true, env, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
  const nume = citeste(['--global', 'user.name']);
  const email = citeste(['--global', 'user.email']);
  if (!nume || !email) return null;
  if (email.toLowerCase() === citeste(['user.email']).toLowerCase()) return null;
  if (citeste(['committer.name']) === nume && citeste(['committer.email']) === email) return null;
  execFileSync('git', ['config', '--local', 'committer.name', nume], { cwd: loc, windowsHide: true, env, stdio: 'ignore' });
  execFileSync('git', ['config', '--local', 'committer.email', email], { cwd: loc, windowsHide: true, env, stdio: 'ignore' });
  return { nume, email };
}

// Cine scrie, când scrie un rol personal (§7): `rol:personal-asistent` și `asistent:<om>` devin `asistent:<om>`
// (referința tehnică a asistentului omului, și într-o organizație); orice alt `rol:personal-<x>` (coach-ul) rămâne
// `rol:personal-<x>`. Fiecare cu semnătura din fișa lui, din locul personal (`semneaza`, altfel personajul). Același
// pentru taskuri și proiecte (14 dec., arhitectura coach-ului, punctul 11). Alt autor: { de } neschimbat.
function autorPersonal(loc, de, om) {
  const m = /^(?:rol:personal-([a-z0-9-]+)|asistent:([a-z0-9-]+))$/.exec(String(de || ''));
  if (!m) return { de };
  const { locPersonal, cale } = require('./structura');
  const { frontmatter } = require('./yaml');
  const functie = m[1] || 'asistent';
  let date = {};
  try { date = frontmatter(fs.readFileSync(path.join(locPersonal(loc), cale.fisa(`personal-${functie}`)), 'utf8')).date || {}; } catch { /* fără fișă */ }
  return { de: functie === 'asistent' ? `asistent:${m[2] || om}` : de, semnatura: date.semneaza || date.personaj || null };
}

module.exports = { omulDeAici, membrul, slug, identitateaClonei, comitePlatforma, autorPersonal };
