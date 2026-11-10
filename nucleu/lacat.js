'use strict';
// O blocare pe fișier, între procese: hook-uri, sesiuni paralele, ceasul rutinelor.
// O blocare rămasă de la un proces oprit expiră după `vechime`.

const fs = require('fs');
const path = require('path');

const dormi = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Rulează fn sub blocare. Dacă blocarea rămâne ocupată peste `asteptare`, întoarce `ocupat()`.
function subLacat(cale, fn, { asteptare = 20000, vechime = 180000, ocupat = () => { throw new Error(`Ocupat: ${cale}`); } } = {}) {
  fs.mkdirSync(path.dirname(cale), { recursive: true });
  const limita = Date.now() + asteptare;
  for (;;) {
    try { fs.writeFileSync(cale, String(process.pid), { flag: 'wx' }); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - fs.statSync(cale).mtimeMs > vechime) { fs.rmSync(cale, { force: true }); continue; } } catch { continue; }
      if (Date.now() >= limita) return ocupat();
      dormi(100);
    }
  }
  try { return fn(); } finally { fs.rmSync(cale, { force: true }); }
}

module.exports = { subLacat };
