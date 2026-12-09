'use strict';
// Folderele temporare ale testelor, șterse la ieșirea procesului (fiecare fișier de test rulează în procesul lui).
// Înainte rămâneau în %TEMP%: câteva mii după o zi de lucru (12 nov. 2026).

const fs = require('fs');
const os = require('os');
const path = require('path');

// Fusul testelor: comenzile pornite într-un loc își pun fusul locului (implicit Europe/Bucharest, ceasul în cloud §8a
// punctul 5); testul care le compară zilele și orele cu ale lui trebuie să fie în același fus. Pe Windows, calculatorul
// e deja în fusul lui; pe Linux-ul din cloud, containerul e pe UTC.
if (process.platform !== 'win32' && !process.env.TZ) process.env.TZ = 'Europe/Bucharest';

const facute = [];
process.on('exit', () => {
  for (const d of facute) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 }); } catch { /* un fișier ținut deschis rămâne */ } }
});

module.exports = (prefix) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  facute.push(d);
  return d;
};
