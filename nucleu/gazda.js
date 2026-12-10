'use strict';
// Uneltele gazdei (§8, „Schimbarea gazdei”): pentru activitățile care rulează pe omul de la acest calculator, acțiunile
// din `unelte_permise` ale activităților autonome pe care calculatorul nu le are. O acțiune a unui conector e a gazdei
// când unul dintre pachetele care o au e conectat aici (conectorul de cont în aplicație, cel propriu ca server MCP de
// utilizator). Doar verificare: ceasul nu se oprește din cauza ei; `model.js verifica` și verificarea de securitate
// o spun.

const C = require('./conectori');
const model = require('./model');
const ceas = require('./ceas');
const { cale, locPersonal } = require('./structura');

// `program`: acțiunile pe care le dă programul oricărei gazde (fișierele, comenzile numite), din adaptor.
function unelteLipsa(loc, { om, program = [], pachete = C.toate(locPersonal(loc)), config = C.configClaude() } = {}) {
  const lipsa = [];
  const ale = new Set(program);
  const deCont = C.actiuniDeCont(pachete);
  for (const p of model.procese(loc)) {
    const ids = [...new Set([...p.activitati, ...p.subprocese.flatMap((s) => s.activitati)])];
    for (const id of ids) {
      let a = null;
      try { a = model.activitate(loc, p.id, id); } catch { continue; }
      if (!a || a.felDeLucru !== 'autonom') continue;
      // pe activitate (10 dec.): într-o organizație, ce cere calculator e al gazdei ei, restul al administratorului
      const gazda = ceas.omulActivitatii(loc, p, a);
      if (!gazda || gazda !== om) continue;
      for (const x of a.unelte) {
        if (ale.has(x)) continue;
        // după numele din proces (10 dec., §19, 135): `citeste-email` e doar al contului, `citeste-email-secundar` al Gmail-ului secundar
        const au = pachete.filter((k) => C.actiuneaDinProces(k, x, deCont));
        // un conector din cont despre care nu se știe nu se spune lipsă (8 dec.): poate merge
        if (au.some((k) => C.nuLipseste(k, config))) continue;
        lipsa.push({ proces: p.id, activitate: id, cale: cale.activitate(p.id, id), gazda, actiune: x, pachete: au.map((k) => k.id) });
      }
    }
  }
  return lipsa;
}

const text = (x) => `${x.cale}: gazda „${x.gazda}” (acest calculator) nu are „${x.actiune}” din unelte_permise: ${x.pachete.length
  ? `${x.pachete.join(' sau ')} nu e conectat aici (conector.js stare)` : 'nicio hartă de conector nu o are, deci nu dă nicio unealtă'}`;

module.exports = { unelteLipsa, text };
