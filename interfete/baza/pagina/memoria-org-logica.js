// Logica paginilor memoriei organizației (2.12.0, contractul 1.13; docs/memoria-organizatiei.md §3, §4, §6, §7, §12;
// macheta aprobată de Liviu pe 24 nov., `lucru/machete/m-memoria-organizatiei.html`): funcțiile care fac din rezumatul
// din instantaneu (`memorieOrganizatie`, `dimineata`), din memoria dată la cerere (`GET /server/memoria-organizatiei`) și
// din rândurile de dimineață (`GET /server/dimineata`) ce se desenează, fără pagină: rezumatele rândurilor, cuvintele
// pe limba omului („a Lucianei”, „o hotărâre”), ordinea alegerilor cu recomandarea întâi, unde stă contrazicerea în
// dimineață (cererea mare sau un rând), ce se arată în „Se închid cu un cuvânt” și în „Țin de”. Nimic nu se scrie.
// Doar a aplicației founderOS. Merge în browser (`window.LogicaMemorieiOrganizatiei`) și în Node (testele).
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.LogicaMemorieiOrganizatiei = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LUNI = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sep.', 'oct.', 'nov.', 'dec.'];
  function zi(d, azi) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ''));
    if (!m) return '';
    var an = String(azi || '').slice(0, 4);
    return Number(m[3]) + ' ' + LUNI[Number(m[2]) - 1] + (an && m[1] !== an ? ' ' + m[1] : '');
  }
  // „o hotărâre”, „3 hotărâri”, „20 de hotărâri”
  function cate(n, una, multe) {
    if (n === 1) return una;
    return n + ' ' + (n % 100 >= 20 || (n >= 20 && n % 100 === 0) ? 'de ' : '') + multe;
  }
  var prenume = function (n) { return String(n || '').split(/\s+/)[0]; };
  var mare = function (s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
  // Genitivul unui prenume, pentru „rămâne a Lucianei”, „ultima, a lui Sergiu”: un nume de femeie (în -a) ia „-ei”
  // („Lucianei”), cel în -ea ia „-i” („Andreei”), cel în -ca, -ga ia „-ăi” („Ilincăi”).
  function al(nume) {
    var p = prenume(nume);
    if (!p) return '';
    if (/ea$/i.test(p)) return p.slice(0, -1) + 'i';
    if (/[cg]a$/i.test(p)) return p.slice(0, -1) + 'ăi';
    return /a$/i.test(p) ? p.slice(0, -1) + 'ei' : 'lui ' + p;
  }

  // ---------- Rezumatele (rândurile închise) ----------

  var gol = function (rez) {
    return !rez || (!rez.regulament.reguli && !rez.regulament.caractere && !rez.hotarari.numar && !rez.cunoastere.pagini && !rez.standarde.cuStandard && !(rez.somn && rez.somn.ultimaNoapte));
  };
  // Ce a adus o noapte: „un fapt nou, o hotărâre, o observație”.
  function ceAAdus(n) {
    if (!n) return null;
    var l = [];
    if (n.fapte) l.push(n.fapte === 1 ? 'un fapt nou' : cate(n.fapte, '', 'fapte noi'));
    if (n.schimbari) l.push(n.schimbari === 1 ? 'un fapt schimbat' : cate(n.schimbari, '', 'fapte schimbate'));
    if (n.hotarari) l.push(cate(n.hotarari, 'o hotărâre', 'hotărâri'));
    if (n.observatii) l.push(cate(n.observatii, 'o observație', 'observații'));
    if (n.note) l.push(cate(n.note, 'o notă a unei discuții', 'note ale discuțiilor'));
    return l.length ? l.join(', ') : null;
  }
  function eticheta(data, azi) { return data === azi ? 'azi-noapte' : 'în noaptea spre ' + zi(data, azi); }
  function rezumatInvatat(rez, azi) {
    var u = rez && rez.somn && rez.somn.ultimaNoapte;
    if (!u) return 'nimic încă';
    var ce = ceAAdus(u);
    return eticheta(u.data, azi) + (ce ? ': ' + ce : '');
  }
  var pagini = function (n) { return cate(n, 'o pagină', 'pagini'); };
  function rezumatCeStie(rez, azi) {
    if (gol(rez)) return 'nimic încă · se umple din lucrul vostru, în fiecare noapte';
    var v = rez.cunoastere.vechi;
    return [rez.somn.ultimaNoapte ? rezumatInvatat(rez, azi) : null,
      rez.cunoastere.pagini ? pagini(rez.cunoastere.pagini) + ' de cunoaștere' + (v ? ', ' + (v === 1 ? 'una veche' : v + ' vechi') : '') : 'nicio pagină de cunoaștere'].filter(Boolean).join(' · ');
  }
  // Fraza din „Ce știe organizația”: „Regulamentul, 7 hotărâri, 7 pagini de cunoaștere și standardele a 4 procese.”
  function frazaCeStie(rez) {
    var l = [rez.regulament.caractere ? 'Regulamentul' : null, rez.hotarari.numar ? cate(rez.hotarari.numar, 'o hotărâre', 'hotărâri') : null,
      rez.cunoastere.pagini ? pagini(rez.cunoastere.pagini) + ' de cunoaștere' : null,
      rez.standarde.cuStandard ? (rez.standarde.cuStandard === 1 ? 'standardul unui proces' : 'standardele a ' + rez.standarde.cuStandard + ' procese') : null].filter(Boolean);
    if (!l.length) return '';
    return mare(l.length === 1 ? l[0] : l.slice(0, -1).join(', ') + ' și ' + l[l.length - 1]) + '.';
  }
  // „o pagină · 8 reguli · schimbat pe 23 nov., de Luciana”; „peste o pagină (5.200 de caractere)”; gol
  function rezumatRegulament(reg, azi, numeDe, numeResponsabil) {
    if (!reg || !reg.caractere) return 'gol · îl scrie ' + (prenume(numeResponsabil) || 'responsabilul organizației');
    var lung = reg.peste ? 'peste o pagină (' + mii(reg.caractere) + ' de caractere)' : 'o pagină';
    return [lung, reg.reguli ? cate(reg.reguli, 'o regulă', 'reguli') : 'text liber',
      reg.schimbatLa ? 'schimbat pe ' + zi(reg.schimbatLa, azi) + (numeDe ? ', de ' + prenume(numeDe) : '') : null].filter(Boolean).join(' · ');
  }
  function mii(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  // „7 hotărâri · ultima pe 23 nov., a Lucianei”
  function rezumatHotarari(h, azi, numeUltima) {
    if (!h || !h.numar) return 'niciuna încă';
    return [cate(h.numar, 'o hotărâre', 'hotărâri'), h.ultima && h.ultima.data ? 'ultima pe ' + zi(h.ultima.data, azi) + (numeUltima ? ', a ' + al(numeUltima) : '') : null].filter(Boolean).join(' · ');
  }
  // „7 pagini pe subiecte · 21 de fapte, fiecare cu sursa lui”
  function rezumatCunoastere(c) {
    if (!c || !c.pagini) return 'nicio pagină încă';
    return (c.pagini === 1 ? 'o pagină' : c.pagini + ' pagini pe subiecte') + ' · ' + cate(c.note, 'un fapt', 'fapte') + (c.note === 1 ? ', cu sursa lui' : ', fiecare cu sursa lui');
  }
  // „4 procese · ultimul schimbat pe 19 nov.”
  function rezumatStandarde(s, azi) {
    if (!s || !s.procese) return 'niciun proces încă';
    return [cate(s.procese, 'un proces', 'procese') + (s.cuStandard < s.procese ? ', ' + (s.cuStandard === 0 ? 'fără standard încă' : s.cuStandard + ' cu standard') : ''),
      s.schimbatLa ? 'ultimul schimbat pe ' + zi(s.schimbatLa, azi) : null].filter(Boolean).join(' · ');
  }
  // Rezumatul unei pagini a cunoașterii: „rolul Producție · Sergiu · 3 fapte · 14 nov.”
  function subPagina(p, numeRol, azi) {
    return [p.proprietar && /^rol:/.test(p.proprietar) ? 'rolul ' + (numeRol || p.proprietar.slice(4)) : null, prenume(p.numeProprietar) || null,
      cate(p.numarNote, 'un fapt', 'fapte'), p.ultima ? zi(p.ultima, azi) : null].filter(Boolean).join(' · ');
  }
  var SE_VERIFICA = { lunar: 'lunar', trimestrial: 'la 3 luni', anual: 'o dată pe an' };
  var seVerifica = function (s) { return SE_VERIFICA[s] || s || 'nespus'; };

  // ---------- Contrazicerea ----------

  // Alegerile de arătat, cu recomandarea întâi (butonul plin), fiecare cu textul cu literă mare. → [{ text, alegere, recomandata }]
  function alegeri(lista, recomandare) {
    var l = (lista || []).map(function (a) { return { text: mare(a), alegere: a, recomandata: a === recomandare }; });
    return l.filter(function (x) { return x.recomandata; }).concat(l.filter(function (x) { return !x.recomandata; }));
  }
  // Motivul recomandării, pe limba omului: programul pune în paranteză sprijinul din memorie (numele unei note, id-ul
  // unei hotărâri, `reguli.md`); omul vede „regulamentul”, „o hotărâre”, iar numele notei nu.
  function motivul(m) {
    var s = String(m || '').trim();
    if (!s) return '';
    return s.replace(/\s*\(reguli\.md\)\s*$/, ' (regulamentul)').replace(/\s*\(\d{4}-\d{2}-\d{2}-[a-z0-9-]+(?:\.md)?\)\s*$/, ' (o hotărâre)').replace(/\s*\(n-[a-z0-9]{4,16}\)\s*$/, '');
  }
  // „Luciana și Andreea au spus altceva despre „termene”.”
  function cineASpus(vorbe) {
    var n = (vorbe || []).map(function (v) { return prenume(v.nume); });
    return n.length > 1 ? n.slice(0, -1).join(', ') + ' și ' + n[n.length - 1] : n[0] || '';
  }
  // Ce înseamnă alegerea, după închidere: „Rămâne vorba Andreei. Vorba Lucianei trece în istoric la noapte; Luciana află
  // dimineața, printr-un rând.” Fără vorbe recunoscute, textul alegerii.
  function textInchis(alegere, vorbe, amandoua) {
    var v = vorbe || [];
    if (amandoua && alegere === amandoua) return 'Rămân amândouă, fiecare la cazul ei. ' + cineASpus(v) + ' află dimineața, printr-un rând.';
    var castiga = v.filter(function (x) { return String(alegere).indexOf(prenume(x.nume)) >= 0; })[0];
    if (!castiga) return mare(alegere) + '. La noapte, somnul o aplică.';
    var altii = v.filter(function (x) { return x !== castiga; });
    return 'Rămâne vorba ' + al(castiga.nume).replace(/^lui /, 'lui ') + '. ' + (altii.length ? 'Vorba ' + al(altii[0].nume) + ' trece în istoric la noapte; ' + prenume(altii[0].nume) + ' află dimineața, printr-un rând.' : '');
  }

  // ---------- Dimineața: unde stă fiecare rând ----------

  // Rândurile de închis și de aflat, din răspunsul lui `GET /server/dimineata`: contrazicerile (cererea mare sau un rând),
  // celelalte rânduri de închis (cu un cuvânt), cele de aflat (o linie liniștită) și cele adunate.
  function despartite(d) {
    var deInchis = d ? [].concat.apply([], d.deInchis.map(function (g) { return g.randuri; })) : [];
    return {
      contraziceri: deInchis.filter(function (r) { return r.fel === 'contrazicere'; }),
      unCuvant: deInchis.filter(function (r) { return r.fel !== 'contrazicere'; }),
      deAflat: d ? d.deAflat : [],
      adunate: d ? d.adunate : [],
    };
  }
  // Ordinea din „Activitatea mea”, cu contrazicerile la locul observației lor (scrise de somn, sunt observații): prima e
  // cererea mare doar când nimic nu e înaintea ei. `cereri`: [{ element: { cheie } }] (logica.js, `cereri`). → { mare,
  // contraziceriRand, cereri (fără observațiile contrazicerilor) }
  function ordinea(cereri, contraziceri) {
    var cheie = function (r) { return 'observatie:' + r.observatie; };
    var aleLor = {};
    (contraziceri || []).forEach(function (r) { aleLor[cheie(r)] = r; });
    var rest = (cereri || []).filter(function (c) { return !aleLor[c.element.cheie]; });
    var prima = (cereri || [])[0];
    var dinLista = prima && aleLor[prima.element.cheie] ? aleLor[prima.element.cheie] : null;
    // o contrazicere care nu e printre cererile omului (de ea răspunde, dar nu e titularul rolului) vine întâi
    var inafara = (contraziceri || []).filter(function (r) { return !(cereri || []).some(function (c) { return c.element.cheie === cheie(r); }); });
    var mareC = dinLista || (inafara.length ? inafara[0] : null);
    return { mare: mareC, contraziceriRand: (contraziceri || []).filter(function (r) { return r !== mareC; }), cereri: rest };
  }

  // ---------- „Țin de <organizație>” ----------

  // Ce se arată în „Țin de”, pe organizație: cele noi rând cu rând (fără cele alese acum, în pagină) și rândul adunat al
  // celor din zilele trecute. `alese`: { nume: 'dus' | 'inchis' }.
  function tinDe(lista, alese) {
    var a = alese || {};
    return ((lista && lista.organizatii) || []).map(function (o) {
      var vechi = o.vechi.filter(function (x) { return !a[x.nume]; });
      return { id: o.id, nume: o.nume, peCalculator: o.peCalculator, noi: o.noi, deAles: o.noi.filter(function (x) { return !a[x.nume]; }), vechi: o.vechi, vechiNehotarate: vechi, adunat: vechi.length ? (vechi.length === 1 ? 'Un lucru ține de ' + o.nume + ', nehotărât' : cate(vechi.length, '', 'lucruri') + ' țin de ' + o.nume + ', nehotărâte') : null };
    });
  }
  // Pe placa asistentului: „7 țin de Tipografia Delta”; mai multe organizații: „7 țin de organizațiile tale”.
  function etichetaTinDe(lista) {
    var o = ((lista && lista.organizatii) || []).filter(function (x) { return x.noi.length || x.vechi.length; });
    var n = o.reduce(function (s, x) { return s + x.noi.length + x.vechi.length; }, 0);
    if (!n) return null;
    return n + ' țin de ' + (o.length === 1 ? o[0].nume : 'organizațiile tale');
  }
  // Rândul unei note din „Țin de”: de unde vine („din discuția „…””, „dedus de Iris din …”).
  function deUndeTinDe(x, asistent) {
    var d = /discuția „([^”]+)”/.exec(String(x.sursa || ''));
    if (/dedus/.test(String(x.provenienta))) return 'dedus de ' + (asistent || 'asistent') + (d ? ' din discuția „' + d[1] + '”' : x.sursa ? ' din ' + x.sursa : '');
    return d ? 'din discuția „' + d[1] + '”' : x.sursa || '';
  }

  return {
    LUNI: LUNI, zi: zi, cate: cate, prenume: prenume, mare: mare, al: al, mii: mii, gol: gol,
    ceAAdus: ceAAdus, eticheta: eticheta, rezumatInvatat: rezumatInvatat, rezumatCeStie: rezumatCeStie, frazaCeStie: frazaCeStie,
    rezumatRegulament: rezumatRegulament, rezumatHotarari: rezumatHotarari, rezumatCunoastere: rezumatCunoastere, rezumatStandarde: rezumatStandarde,
    subPagina: subPagina, seVerifica: seVerifica,
    alegeri: alegeri, motivul: motivul, cineASpus: cineASpus, textInchis: textInchis, despartite: despartite, ordinea: ordinea,
    tinDe: tinDe, etichetaTinDe: etichetaTinDe, deUndeTinDe: deUndeTinDe,
  };
}));
