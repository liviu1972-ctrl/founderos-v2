'use strict';
// Omul de la acest calculator: din `FOUNDEROS_OM`, altfel din numele Git al locului (cel local bate cel global).

const { execFileSync } = require('child_process');

const slug = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function omulDeAici(loc) {
  let nume = process.env.FOUNDEROS_OM || '';
  try { if (!nume) nume = execFileSync('git', ['config', 'user.name'], { cwd: loc, encoding: 'utf8', windowsHide: true }).trim(); } catch { /* fără identitate */ }
  return { om: slug(nume) || 'necunoscut', numeOm: nume || 'Omul' };
}

module.exports = { omulDeAici, slug };
