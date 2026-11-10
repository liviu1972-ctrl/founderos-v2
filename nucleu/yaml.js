'use strict';
// YAML-ul simplu al formatelor founderOS (§7): chei cu valori, hărți pe niveluri prin indentare,
// liste de hărți („- id: x”) și valori pe un rând: [a, b], { k: v }, "text" cu escapările din JSON.
// Sarcinile v1 sunt scrise în această formă și se citesc fără conversie. Nimic mai mult.

function cuvant(t) {
  if (t === '' || t === 'null' || t === '~') return null;
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t;
}

// O valoare pe un rând, citită caracter cu caracter.
function valoare(text) {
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

function parseaza(text) {
  const randuri = text.split(/\r?\n/)
    .map((l) => faraComentariu(l).replace(/\s+$/, ''))
    .filter((l) => l.trim() !== '')
    .map((l) => ({ ind: l.match(/^ */)[0].length, text: l.trim() }));
  let i = 0;

  function bloc(ind) {
    if (i < randuri.length && randuri[i].text.startsWith('- ')) return lista(ind);
    const harta = {};
    while (i < randuri.length && randuri[i].ind === ind && !randuri[i].text.startsWith('- ')) {
      const m = randuri[i].text.match(/^([^:]+):(.*)$/);
      if (!m) throw new Error(`Rând YAML neînțeles: „${randuri[i].text}”`);
      i++;
      const cheie = m[1].trim();
      const bloc_ = m[2].trim().match(/^([>|])[-+]?$/);
      if (bloc_) {
        // text pe mai multe rânduri: „>” le unește cu spații, „|” păstrează rândurile
        const parti = [];
        while (i < randuri.length && randuri[i].ind > ind) parti.push(randuri[i++].text);
        harta[cheie] = parti.join(bloc_[1] === '>' ? ' ' : '\n');
      } else if (m[2].trim() !== '') harta[cheie] = scalar(m[2]);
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

  return randuri.length ? bloc(randuri[0].ind) : {};
}

// Desparte un fișier Markdown în frontmatter (obiect) și corp (text).
function frontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { date: {}, corp: text };
  return { date: parseaza(m[1]), corp: m[2] };
}

module.exports = { parseaza, frontmatter };
