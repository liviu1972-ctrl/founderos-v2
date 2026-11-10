'use strict';
// Așezarea pe disc (§5): C:\founderos\{program, personal, firme\<id>, arhiva}.

const path = require('path');

// C:\founderos\firme\yobi → C:\founderos ; C:\founderos\personal → C:\founderos
function radacina(loc) {
  const parinte = path.dirname(loc);
  return path.basename(parinte).toLowerCase() === 'firme' ? path.dirname(parinte) : parinte;
}

const locPersonal = (loc) => path.join(radacina(loc), 'personal');

module.exports = { radacina, locPersonal };
