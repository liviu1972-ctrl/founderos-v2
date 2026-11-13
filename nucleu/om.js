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

module.exports = { omulDeAici, membrul, slug };
