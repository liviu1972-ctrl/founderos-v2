'use strict';
// Publicarea unui pachet de test, ca la sursă (`pachet.js publica`, fără verificare): folderul pachetului într-un
// depozit Git și versiunea din pachet.yaml cu tagul ei. Organizațiile iau pachetul doar dintr-o versiune publicată (§7).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { parseaza } = require('../nucleu/yaml');

module.exports = function publica(pachet) {
  const git = (...a) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-C', pachet, ...a], { stdio: 'pipe' });
  if (!fs.existsSync(path.join(pachet, '.git'))) git('init', '-q', '-b', 'main');
  const d = parseaza(fs.readFileSync(path.join(pachet, 'pachet.yaml'), 'utf8'));
  git('add', '-A');
  try { git('commit', '-q', '-m', `${d.id} ${d.versiune}`); } catch { /* nimic nou */ }
  git('tag', '-f', `${d.id}-${d.versiune}`);
  return `${d.id}-${d.versiune}`;
};
