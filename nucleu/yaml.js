'use strict';
// YAML-ul simplu al formatelor founderOS (§7): chei cu valori, liste [a, b],
// hărți pe niveluri prin indentare și liste de hărți („- id: x”). Nimic mai mult.

function scalar(text) {
  const t = text.trim();
  if (t === '') return null;
  if (/^".*"$/.test(t) || /^'.*'$/.test(t)) return t.slice(1, -1);
  if (/^\[.*\]$/.test(t)) {
    const inner = t.slice(1, -1).trim();
    return inner === '' ? [] : inner.split(',').map((x) => scalar(x));
  }
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t;
}

// Scoate comentariul de la sfârșitul rândului, fără să atingă un „#” dintre ghilimele.
function faraComentariu(linie) {
  let ghilimea = null;
  for (let i = 0; i < linie.length; i++) {
    const c = linie[i];
    if (ghilimea) { if (c === ghilimea) ghilimea = null; continue; }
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
      if (m[2].trim() !== '') harta[cheie] = scalar(m[2]);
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
      if (/^[^:"'[]+:/.test(rest)) {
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
