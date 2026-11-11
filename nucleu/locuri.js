'use strict';
// Așezarea pe disc (§5): C:\founderos\{program, personal, organizatii\<id>, arhiva}. Totul e în `structura.js`;
// fișierul rămâne pentru cine cere doar rădăcina și spațiul personal.

const { radacina, locPersonal } = require('./structura');

module.exports = { radacina, locPersonal };
