'use strict';
// Numerele de cont și de card din textele citite (emailuri, mesaje de WhatsApp) nu se păstrează: în tot ce scrie
// programul local (corpusul, firele testului), un IBAN sau un număr de card devine „[cont]”. Regula era pusă de
// asistentul lui Liviu singur, la proba din 22 nov.; acum e a programului, aceeași la orice om.
//
// Ca să nu strice telefoane, sume, date sau numere de comandă, se înlocuiește doar ce trece verificarea proprie:
//   IBAN: două litere, două cifre de control, 11–30 de litere și cifre (grupate sau nu câte 4), cu suma de control
//         mod 97 corectă (ISO 13616);
//   card: 13–19 cifre (grupate sau nu, cu spațiu sau cratimă), care încep cu 2–6 (Visa, Mastercard, Amex, Discover),
//         nu stau după „+” sau după altă cifră și trec de verificarea Luhn.

const IBAN = /\b([A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30})\b/g;
const CARD = /(?<![+\d])([2-6]\d{3}(?:[ -]?\d){9,15})(?!\d)/g;

function ibanValid(s) {
  const c = s.replace(/ /g, '');
  if (c.length < 15 || c.length > 34) return false;
  const mutat = (c.slice(4) + c.slice(0, 4)).replace(/[A-Z]/g, (l) => String(l.charCodeAt(0) - 55));
  let rest = 0;
  for (const d of mutat) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1;
}

function luhn(cifre) {
  let s = 0;
  for (let i = 0; i < cifre.length; i++) {
    let d = Number(cifre[cifre.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    s += d;
  }
  return s % 10 === 0;
}

// Textul cu IBAN-urile și numerele de card înlocuite cu „[cont]”, și câte s-au înlocuit.
function ascundeConturi(text) {
  let n = 0;
  let t = String(text ?? '');
  t = t.replace(IBAN, (m) => {
    // un IBAN lipit de cuvântul următor (fără spațiu) se taie la ultimul grup întreg care trece de control
    let x = m.trim();
    while (x.replace(/ /g, '').length >= 15 && !ibanValid(x)) x = x.slice(0, -1).trimEnd();
    if (x.replace(/ /g, '').length < 15) return m;
    n += 1;
    return `[cont]${m.slice(x.length)}`;
  });
  // grupat („4111 1111 1111 1111 2026”), numărul se poate opri la capătul oricărui grup; lipit, doar întreg
  t = t.replace(CARD, (m) => {
    const grupuri = m.split(/(?<=\d)(?=[ -])/);
    for (let k = grupuri.length; k > 0; k--) {
      const x = grupuri.slice(0, k).join('');
      const c = x.replace(/[ -]/g, '');
      if (c.length >= 13 && c.length <= 19 && luhn(c)) { n += 1; return `[cont]${m.slice(x.length)}`; }
    }
    return m;
  });
  return { text: t, inlocuite: n };
}

module.exports = { ascundeConturi, ibanValid, luhn };
