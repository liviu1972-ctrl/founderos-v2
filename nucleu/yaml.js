'use strict';
// YAML-ul simplu al formatelor founderOS (§7): chei cu valori, hărți pe niveluri prin indentare,
// liste de hărți („- id: x”) și valori pe un rând: [a, b], { k: v }, "text" cu escapările din JSON.
// Taskurile se scriu în această formă; formatele v1 le convertește migrarea. Nimic mai mult.

function cuvant(t) {
  if (t === '' || t === 'null' || t === '~') return null;
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t;
}

// O valoare pe un rând, citită caracter cu caracter. `rest` primește ce rămâne după o valoare închisă („"X" rest”,
// „[a] b”): parserul nu e strict (hotărârea arhitectului, 12 nov.), dar nu pierde nimic în tăcere.
function valoare(text, rest = null) {
  const s = text.trim();
  let i = 0;
  const spatiu = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  function una(oprire) {
    spatiu();
    const c = s[i];
    if (c === '"') {
      let j = i + 1;
      while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
      const v = JSON.parse(s.slice(i, j + 1));
      i = j + 1;
      return v;
    }
    if (c === "'") {
      let j = i + 1;
      let v = '';
      for (;;) {
        if (j >= s.length) throw new Error(`Ghilimea neînchisă: ${s}`);
        if (s[j] === "'" && s[j + 1] === "'") { v += "'"; j += 2; continue; }
        if (s[j] === "'") break;
        v += s[j++];
      }
      i = j + 1;
      return v;
    }
    if (c === '[') {
      i++;
      const lista = [];
      spatiu();
      if (s[i] === ']') { i++; return lista; }
      for (;;) {
        lista.push(una(',]'));
        spatiu();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === ']') { i++; return lista; }
        throw new Error(`Listă neînchisă: ${s}`);
      }
    }
    if (c === '{') {
      i++;
      const harta = {};
      spatiu();
      if (s[i] === '}') { i++; return harta; }
      for (;;) {
        spatiu();
        let j = i;
        while (j < s.length && s[j] !== ':') j++;
        const cheie = s.slice(i, j).trim();
        i = j + 1;
        harta[cheie] = una(',}');
        spatiu();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === '}') { i++; return harta; }
        throw new Error(`Hartă neînchisă: ${s}`);
      }
    }
    let j = i;
    while (j < s.length && !(oprire && oprire.includes(s[j]))) j++;
    const v = cuvant(s.slice(i, j).trim());
    i = j;
    return v;
  }
  if (s === '') return null;
  const v = una(null);
  spatiu();
  if (i < s.length && rest) rest(s.slice(i));
  return v;
}

const scalar = valoare;

// Scoate comentariul de la sfârșitul rândului, fără să atingă un „#” dintre ghilimele.
function faraComentariu(linie) {
  let ghilimea = null;
  for (let i = 0; i < linie.length; i++) {
    const c = linie[i];
    if (ghilimea) {
      if (c === '\\' && ghilimea === '"') i++;
      else if (c === ghilimea) ghilimea = null;
      continue;
    }
    if (c === '"' || c === "'") ghilimea = c;
    else if (c === '#' && (i === 0 || /\s/.test(linie[i - 1]))) return linie.slice(0, i);
  }
  return linie;
}

// `avertismente`, când e dată, primește rândurile pe care parserul le-a sărit sau le-a citit doar în parte:
// { rand, text, motiv }, cu rândul numărat de la 1. Parserul nu se oprește la ele.
function parseaza(text, { avertismente = null, primulRand = 1 } = {}) {
  const avert = (r, motiv) => { if (avertismente) avertismente.push({ rand: r.nr + primulRand - 1, text: r.text, motiv }); };
  // Rândurile, fără comentarii și fără cele goale. Un text pe mai multe rânduri („cheie: |” sau „>”) se ia întreg, din
  // rândurile brute: acolo „#” e text, iar rândurile goale și indentarea din interior rămân (citirea din 12 nov.).
  const brute = text.split(/\r?\n/);
  const randuri = [];
  for (let k = 0; k < brute.length; k++) {
    const l = faraComentariu(brute[k]).replace(/\s+$/, '');
    if (l.trim() === '') continue;
    const r = { ind: l.match(/^ */)[0].length, text: l.trim(), nr: k + 1 };
    if (/^[^:]+:\s*[>|][-+]?$/.test(r.text)) {
      const parti = [];
      let indBloc = null;
      while (k + 1 < brute.length) {
        const b = brute[k + 1].replace(/\s+$/, '');
        const ib = b.match(/^ */)[0].length;
        if (b.trim() !== '' && ib <= r.ind) break;
        k++;
        if (b.trim() === '') { parti.push(''); continue; }
        if (indBloc === null) indBloc = ib;
        parti.push(b.slice(Math.min(indBloc, ib)));
      }
      while (parti.length && parti[parti.length - 1] === '') parti.pop();
      r.bloc = parti;
    }
    randuri.push(r);
  }
  let i = 0;

  function bloc(ind) {
    if (i < randuri.length && randuri[i].text.startsWith('- ')) return lista(ind);
    const harta = {};
    while (i < randuri.length && randuri[i].ind === ind && !randuri[i].text.startsWith('- ')) {
      const m = randuri[i].text.match(/^([^:]+):(.*)$/);
      if (!m) throw new Error(`Rând YAML neînțeles: „${randuri[i].text}”`);
      const r = randuri[i];
      i++;
      const cheie = m[1].trim();
      const bloc_ = m[2].trim().match(/^([>|])[-+]?$/);
      if (bloc_) {
        // text pe mai multe rânduri: „|” păstrează rândurile; „>” le unește cu spații, iar un rând gol desparte paragrafe
        const parti = randuri[i - 1].bloc || [];
        harta[cheie] = bloc_[1] === '|' ? parti.join('\n')
          : parti.join('\n').split(/\n{2,}/).map((p) => p.split('\n').map((x) => x.trim()).join(' ')).join('\n');
      } else if (m[2].trim() !== '') harta[cheie] = scalar(m[2], (rest) => avert(r, `după valoarea lui „${cheie}” a rămas „${rest}”, necitit`));
      else if (i < randuri.length && randuri[i].ind > ind) harta[cheie] = bloc(randuri[i].ind);
      else if (i < randuri.length && randuri[i].ind === ind && randuri[i].text.startsWith('- ')) harta[cheie] = lista(ind);
      else harta[cheie] = null;
    }
    return harta;
  }

  function lista(ind) {
    const elemente = [];
    while (i < randuri.length && randuri[i].ind === ind && randuri[i].text.startsWith('- ')) {
      const rest = randuri[i].text.slice(2);
      if (/^[^:"'[{]+:/.test(rest)) {
        // un element-hartă: primul rând e chiar pe linia cu „- ”
        randuri[i] = { ind: ind + 2, text: rest };
        elemente.push(bloc(ind + 2));
      } else {
        elemente.push(scalar(rest));
        i++;
      }
    }
    return elemente;
  }

  if (!randuri.length) return {};
  const rad = randuri[0].ind;
  const rez = bloc(rad);
  // Un rând cu indentarea greșită oprea citirea; acum se sare, se spune, iar citirea merge mai departe.
  while (i < randuri.length) {
    avert(randuri[i], 'rând sărit: indentarea nu se potrivește cu rândul dinainte');
    i++;
    if (i < randuri.length && randuri[i].ind === rad && rez && !Array.isArray(rez)) Object.assign(rez, bloc(rad));
  }
  return rez;
}

// Desparte un fișier Markdown în frontmatter (obiect) și corp (text).
// Cu `avertismente`, rândurile din antet (numărate în fișier) pe care parserul le-a sărit.
function frontmatter(text, { avertismente = null } = {}) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { date: {}, corp: text };
  return { date: parseaza(m[1], { avertismente, primulRand: 2 }), corp: m[2] };
}

module.exports = { parseaza, frontmatter };
