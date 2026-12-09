'use strict';
// Clona unui loc într-o sesiune din cloud (ceasul în cloud, §8a punctele 4 și 6), după ce lansatorul locului
// (`.claude/founderos.js`) a adus programul și a trecut clona pe ramura principală: commiturile poartă numele omului
// ceasului (`identitateaClonei`), nu al platformei. Lansatorul o cheamă la fiecare hook și comandă din cloud; pe
// calculator nu face nimic. Stă în program, nu în lansator, ca să se poată schimba fără să se regenereze locurile.

function pregateste(loc, env = process.env) {
  const R = require('../../nucleu/ceas');
  if (!R.inCloud(env)) return null;
  try { return require('../../nucleu/om').identitateaClonei(loc, R.omulCeasului(loc, env)); } catch { return null; }
}

module.exports = { pregateste };
