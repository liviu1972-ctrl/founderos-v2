// Interfața de bază: oglinda metodologiei, voit simplă. Citește instantaneul și cheamă operațiile contractului prin
// serverul local; nu ține date (după fiecare scriere recitește instantaneul) și nu are reguli (le spune programul,
// prin erorile operațiilor). Textele sunt construite cu textContent, niciodată din HTML venit din date.
(function () {
  'use strict';
  var L = window.Logica;
  var CHEIE = (document.querySelector('meta[name="founderos-cheie"]') || {}).content || '';
  var CAPITOLE = [
    { id: 'taskuri', titlu: 'Taskurile mele' },
    { id: 'operational', titlu: 'Sistemul Operațional' },
    { id: 'crestere', titlu: 'Sistemul de Creștere' },
    { id: 'jurnal', titlu: 'Jurnalul Operațional' },
    { id: 'roluri', titlu: 'Rolurile' },
  ];
  var stare = { despre: null, inst: null, idx: null, capitol: 'taskuri', deschis: null };

  // ---------- Serverul contractului ----------

  function cere(metoda, cale, corp) {
    return fetch(cale, { method: metoda, headers: { 'x-cheie': CHEIE, 'Content-Type': 'application/json' }, body: corp === undefined ? undefined : JSON.stringify(corp) })
      .then(function (r) { return r.json().then(function (j) { return { cod: r.status, json: j }; }); });
  }
  function operatie(nume, intrare) { return cere('POST', '/contract/operatie/' + nume, intrare).then(function (r) { return r.json; }); }
  function incarca() {
    return cere('GET', '/contract/instantaneu').then(function (r) {
      if (r.json.eroare) throw new Error(r.json.eroare.mesaj);
      var gresit = L.verificaContract(r.json);
      if (gresit) throw new Error(gresit);
      stare.inst = r.json;
      stare.idx = L.indexeaza(r.json);
    });
  }

  // ---------- Construcția paginii ----------

  function h(tag, atr) {
    var e = document.createElement(tag);
    Object.keys(atr || {}).forEach(function (k) {
      var v = atr[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') e.textContent = v;
      else if (k === 'clasa') e.className = v;
      else if (k.slice(0, 2) === 'la') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) adauga(e, arguments[i]);
    return e;
  }
  function adauga(e, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { adauga(e, x); }); return; }
    e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function eticheta(text, fel) { return text ? h('span', { clasa: 'eticheta' + (fel ? ' ' + fel : ''), text: text }) : null; }
  function golește(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }
  function camp(textEticheta, control) { return h('label', { clasa: 'camp' }, h('span', { text: textEticheta }), control); }
  function alege(nume, optiuni, ales, cuGol) {
    var s = h('select', { name: nume });
    if (cuGol) s.appendChild(h('option', { value: '', text: cuGol }));
    optiuni.forEach(function (o) { s.appendChild(h('option', { value: o.valoare, text: o.text, selected: o.valoare === ales })); });
    return s;
  }
  function dinHarta(harta) { return Object.keys(harta).map(function (k) { return { valoare: k, text: harta[k] }; }); }
  function valori(form) {
    var v = {};
    Array.prototype.forEach.call(form.elements, function (x) { if (x.name) v[x.name] = x.value.trim(); });
    return v;
  }
  function faraGoale(o) { var r = {}; Object.keys(o).forEach(function (k) { if (o[k] !== '' && o[k] !== undefined) r[k] = o[k]; }); return r; }

  // Mesajul unui răspuns: eroarea programului, gata scrisă, sau nimic.
  function mesajEroare(r) { return r && r.eroare ? r.eroare.mesaj : null; }
  function anunta(text, fel) {
    var a = document.getElementById('anunt');
    golește(a);
    if (!text) { a.hidden = true; return; }
    a.hidden = false;
    a.className = 'anunt ' + (fel || 'bun');
    a.appendChild(h('span', { text: text }));
    a.appendChild(h('button', { clasa: 'mic', type: 'button', text: 'Închide', laclick: function () { anunta(null); } }));
  }

  // O scriere din interfață: trimite, iar la reușită recitește instantaneul și desenează din nou. La „conflict”, ciorna
  // omului rămâne pe ecran, cu diferența față de ce e acum și cu alegerea lui.
  function scrie(nume, intrare, laConflict, mesajBun) {
    return operatie(nume, intrare).then(function (r) {
      if (r.eroare && r.eroare.cod === 'conflict' && laConflict && r.eroare.actual) { laConflict(r.eroare); return r; }
      if (r.eroare) { anunta(r.eroare.mesaj, 'rau'); return r; }
      return incarca().then(function () { deseneaza(); if (mesajBun) anunta(mesajBun); return r; });
    });
  }

  // ---------- Capitolele ----------

  function randTask(t, cuContext) {
    var idx = stare.idx;
    var fel = L.felulTaskului(idx, t);
    return h('li', { clasa: 'rand task' + (L.deschis(t) ? '' : ' inchis') },
      h('button', { clasa: 'legatura', type: 'button', text: t.titlu, laclick: function () { deschide(t.cheie); } }),
      eticheta(L.stare(t), 'stare-' + t.stare),
      t.campuri.termen ? eticheta('termen ' + L.zi(t.campuri.termen), 'termen') : null,
      t.campuri.prioritate && t.campuri.prioritate !== 'normala' ? eticheta(L.PRIORITATE[t.campuri.prioritate], 'urgent') : null,
      eticheta(L.FEL_DE_LUCRU[fel] || fel, 'fel'),
      h('span', { clasa: 'cine', text: L.numeActor(idx, t.responsabil) }),
      cuContext ? h('span', { clasa: 'context', text: L.contextTask(idx, t) }) : null);
  }

  function capitolTaskuri() {
    var idx = stare.idx;
    var mele = stare.inst.vederi.taskurileMele.map(idx.element).filter(Boolean);
    var form = h('form', { clasa: 'formular', id: 'task-nou', lasubmit: function (ev) {
      ev.preventDefault();
      var v = valori(form);
      scrie('task.creeaza', faraGoale({ titlu: v.titlu, responsabil: v.responsabil, termen: v.termen, descriere: v.descriere }), null, 'Taskul „' + v.titlu + '” e creat.');
    } },
    h('h3', { text: 'Task nou' }),
    camp('Titlul', h('input', { name: 'titlu', required: true, autocomplete: 'off' })),
    camp('Responsabilul', alege('responsabil', L.responsabili(idx).map(function (r) { return { valoare: r.ref, text: r.text }; }), 'om:' + stare.inst.om.id)),
    camp('Termenul', h('input', { name: 'termen', type: 'date' })),
    camp('Descrierea', h('textarea', { name: 'descriere', rows: 2 })),
    h('button', { type: 'submit', text: 'Creează taskul' }));
    return [
      h('p', { clasa: 'intro', text: 'Taskurile deschise de care răspunzi tu, ' + stare.inst.om.nume + ': întâi termenul cel mai apropiat.' }),
      mele.length ? h('ul', { clasa: 'lista' }, mele.map(function (t) { return randTask(t, true); })) : h('p', { clasa: 'gol', text: 'Nu ai niciun task deschis.' }),
      form,
    ];
  }

  function capitolOperational() {
    var idx = stare.idx;
    var radacini = stare.inst.vederi.operational.map(idx.element).filter(Boolean);
    return [h('p', { clasa: 'intro', text: 'Funcționarea repetabilă: macroprocesele, procesele cu activitățile lor și cazurile, adică execuțiile lor.' })].concat(radacini.map(function (r) {
      if (r.tip === 'macroproces') {
        var procese = idx.copii(r.cheie, 'proces');
        return h('section', { clasa: 'bloc' }, h('h3', {}, (r.campuri.cod ? r.campuri.cod + ' · ' : '') + r.titlu),
          r.campuri.scop ? h('p', { clasa: 'scop', text: r.campuri.scop }) : null,
          procese.length ? procese.map(proces) : h('p', { clasa: 'gol', text: 'Niciun proces.' }));
      }
      if (r.tip === 'proces') return h('section', { clasa: 'bloc' }, proces(r));
      return h('section', { clasa: 'bloc' }, h('ul', { clasa: 'lista' }, caz(r)));
    }));
  }

  function proces(p) {
    var idx = stare.idx;
    var activitati = idx.copii(p.cheie, ['activitate', 'subproces']);
    var cazuri = L.cazurileProcesului(idx, p);
    var form = h('form', { clasa: 'formular in-linie', hidden: true, lasubmit: function (ev) {
      ev.preventDefault();
      var v = valori(form);
      scrie('caz.deschide', faraGoale({ proces: p.id, titlu: v.titlu, context: v.context }), null, 'Cazul „' + v.titlu + '” e deschis.');
    } }, camp('Titlul cazului', h('input', { name: 'titlu', required: true, autocomplete: 'off' })), camp('Contextul', h('input', { name: 'context' })), h('button', { type: 'submit', text: 'Deschide' }));
    return h('div', { clasa: 'proces' },
      h('h4', {}, p.titlu, eticheta(L.stare(p), 'stare-' + p.stare), eticheta(p.campuri.declansator.text, 'declansator')),
      p.campuri.rezultat ? h('p', { clasa: 'scop', text: 'Rezultatul: ' + p.campuri.rezultat }) : null,
      h('ol', { clasa: 'activitati' }, activitati.map(function (a) { return activitate(a); })),
      h('div', { clasa: 'cazuri' }, h('h5', { text: 'Cazurile' }),
        cazuri.length ? h('ul', { clasa: 'lista' }, cazuri.map(caz)) : h('p', { clasa: 'gol', text: 'Niciun caz în ultimele 30 de zile.' }),
        h('button', { clasa: 'mic', type: 'button', text: 'Deschide un caz', laclick: function () { form.hidden = !form.hidden; } }), form));
  }

  function activitate(a) {
    var idx = stare.idx;
    if (a.tip === 'subproces') {
      var sub = idx.copii(a.cheie, 'activitate');
      return h('li', { clasa: 'subproces' }, h('span', { text: 'Subprocesul ' + a.titlu + (a.campuri.cand ? ', când ' + a.campuri.cand : '') }), h('ol', {}, sub.map(activitate)));
    }
    return h('li', {}, h('span', { text: a.titlu }), eticheta(L.FEL_DE_LUCRU[a.campuri.felDeLucru], 'fel'), a.responsabil ? h('span', { clasa: 'cine', text: L.numeActor(idx, a.responsabil) }) : null);
  }

  function caz(c) {
    var idx = stare.idx;
    var taskuri = L.taskurileLui(idx, c);
    return h('li', { clasa: 'rand caz' + (c.stare === 'deschis' ? '' : ' inchis') },
      h('div', {}, h('strong', { text: c.titlu }), eticheta(L.stare(c), 'stare-' + c.stare), h('span', { clasa: 'context', text: L.zi(c.campuri.deschisLa) }),
        c.campuri.rezultat ? h('span', { clasa: 'context', text: 'Rezultatul: ' + c.campuri.rezultat }) : null),
      taskuri.length ? h('ul', { clasa: 'lista sub' }, taskuri.map(function (t) { return randTask(t, false); })) : null);
  }

  function capitolCrestere() {
    var idx = stare.idx;
    var radacini = stare.inst.vederi.crestere.map(idx.element).filter(Boolean);
    if (!radacini.length) return [h('p', { clasa: 'gol', text: 'Nicio strategie și niciun proiect.' })];
    return [h('p', { clasa: 'intro', text: 'Dezvoltarea: strategiile, proiectele cu etapele și livrabilele lor.' })].concat(radacini.map(function (r) {
      if (r.tip === 'strategie') return h('section', { clasa: 'bloc' }, h('h3', { text: r.titlu }), h('p', { clasa: 'scop', text: r.campuri.descriere }), idx.copii(r.cheie, 'proiect').map(proiect));
      return h('section', { clasa: 'bloc' }, proiect(r));
    }));
  }

  function proiect(p) {
    var idx = stare.idx;
    var copii = idx.copii(p.cheie);
    return h('div', { clasa: 'proiect' },
      h('h4', {}, p.titlu, eticheta(L.stare(p), 'stare-' + p.stare), h('span', { clasa: 'cine', text: L.numeActor(idx, p.responsabil) })),
      p.campuri.obiectiv ? h('p', { clasa: 'scop', text: 'Obiectivul: ' + p.campuri.obiectiv }) : null,
      p.campuri.conditiiFinalizare ? h('p', { clasa: 'scop', text: 'Gata când: ' + p.campuri.conditiiFinalizare }) : null,
      copii.filter(function (e) { return e.tip === 'etapa'; }).map(function (e) { return h('div', { clasa: 'etapa' }, h('h5', { text: 'Etapa ' + e.titlu }), h('ul', { clasa: 'lista' }, idx.copii(e.cheie, 'livrabil').map(livrabil))); }),
      h('ul', { clasa: 'lista' }, copii.filter(function (e) { return e.tip === 'livrabil'; }).map(livrabil)),
      L.taskurileLui(idx, p).length ? h('ul', { clasa: 'lista sub' }, L.taskurileLui(idx, p).map(function (t) { return randTask(t, false); })) : null);
  }

  function livrabil(l) {
    var idx = stare.idx;
    var citit = l;
    var s = alege('stare', dinHarta(L.STARI.livrabil), l.stare);
    s.addEventListener('change', function () {
      var ciorna = { id: l.id, versiune: citit.versiune, stare: s.value };
      scrie('livrabil.modifica', ciorna, function (e) { conflict(e, ciorna, citit, 'livrabil.modifica'); }, 'Livrabilul „' + l.titlu + '” e acum ' + L.STARI.livrabil[s.value] + '.');
    });
    var taskuri = L.taskurileLui(idx, l);
    return h('li', { clasa: 'rand livrabil' }, h('strong', { text: l.titlu }), s,
      l.campuri.termen ? eticheta('termen ' + L.zi(l.campuri.termen), 'termen') : null,
      h('span', { clasa: 'cine', text: L.numeActor(idx, l.responsabil) }),
      l.campuri.criteriiAcceptare ? h('span', { clasa: 'context', text: 'Criterii: ' + l.campuri.criteriiAcceptare }) : null,
      taskuri.length ? h('ul', { clasa: 'lista sub' }, taskuri.map(function (t) { return randTask(t, false); })) : null);
  }

  function capitolJurnal() {
    var idx = stare.idx;
    var obs = stare.inst.vederi.jurnal.map(idx.element).filter(Boolean);
    var form = h('form', { clasa: 'formular', lasubmit: function (ev) {
      ev.preventDefault();
      var v = valori(form);
      scrie('observatie.adauga', faraGoale({ text: v.text, fel: v.fel, despre: v.despre }), null, 'Observația e în Jurnalul Operațional.');
    } }, h('h3', { text: 'Observație nouă' }),
    camp('Ce ai observat', h('textarea', { name: 'text', rows: 3, required: true })),
    camp('Felul', alege('fel', dinHarta(L.FEL_OBSERVATIE), 'problema')),
    camp('Despre', alege('despre', L.despreCe(idx).map(function (d) { return { valoare: d.cheie, text: d.text }; }), '', '(nimic anume)')),
    h('button', { type: 'submit', text: 'Scrie observația' }));
    return [
      h('p', { clasa: 'intro', text: 'Problemele, blocajele, neconformitățile și oportunitățile observate, cele mai noi întâi.' }),
      obs.length ? h('ul', { clasa: 'lista' }, obs.map(observatie)) : h('p', { clasa: 'gol', text: 'Nicio observație.' }),
      form,
    ];
  }

  function observatie(o) {
    var idx = stare.idx;
    var c = o.campuri;
    var despre = c.despre ? idx.element(c.despre) : null;
    var urmare = alege('urmare', dinHarta(L.URMARE), 'ajustare');
    return h('li', { clasa: 'rand observatie' + (o.stare === 'inchisa' ? ' inchis' : '') },
      h('div', {}, eticheta(L.FEL_OBSERVATIE[c.fel] || c.fel, 'fel'), eticheta(L.stare(o), 'stare-' + o.stare), h('span', { clasa: 'context', text: L.zi(c.la) + ' · ' + L.numeActor(idx, c.de) }),
        c.despre ? h('span', { clasa: 'context', text: '· despre ' + (despre ? L.TIPURI[despre.tip] + ' „' + despre.titlu + '”' : c.despre) }) : null),
      h('p', { clasa: 'text', text: c.text }),
      c.urmare ? h('p', { clasa: 'context', text: 'Urmarea: ' + L.URMARE[c.urmare] + (c.legatura ? ' (' + c.legatura + ')' : '') }) : null,
      o.stare === 'noua' ? h('button', { clasa: 'mic', type: 'button', text: 'Analizată', laclick: function () { scrie('observatie.analizeaza', { id: o.id, versiune: o.versiune }, function (e) { conflict(e, { id: o.id, versiune: o.versiune }, o, 'observatie.analizeaza'); }); } }) : null,
      o.stare !== 'inchisa' ? h('span', { clasa: 'actiuni' }, urmare, h('button', { clasa: 'mic', type: 'button', text: 'Închide', laclick: function () {
        var ciorna = { id: o.id, versiune: o.versiune, urmare: urmare.value };
        scrie('observatie.inchide', ciorna, function (e) { conflict(e, ciorna, o, 'observatie.inchide'); }, 'Observația e închisă.');
      } })) : null);
  }

  function capitolRoluri() {
    var idx = stare.idx;
    var roluri = stare.inst.vederi.roluri.map(idx.element).filter(Boolean);
    return [h('p', { clasa: 'intro', text: 'Posturile organizației: cine le ocupă, ce face agentul lor singur și ce nu, și în ce procese lucrează.' })].concat(roluri.map(function (r) {
      var c = r.campuri;
      var procese = L.proceseleRolului(idx, r.id);
      var lista = function (titlu, l) { return h('div', { clasa: 'mandat' }, h('h5', { text: titlu }), l.length ? h('ul', {}, l.map(function (x) { return h('li', { text: x }); })) : h('p', { clasa: 'gol', text: 'nimic' })); };
      return h('section', { clasa: 'bloc rol' },
        h('h3', {}, r.titlu, c.functie ? h('span', { clasa: 'functie', text: ' · ' + c.functie }) : null, eticheta(L.stare(r), 'stare-' + r.stare)),
        h('dl', {},
          h('dt', { text: 'Se ocupă de' }), h('dd', { text: c.seOcupaDe || '' }),
          h('dt', { text: 'Titularul' }), h('dd', { text: c.titular ? L.numeActor(idx, 'om:' + c.titular) : 'niciunul' }),
          h('dt', { text: 'Agentul' }), h('dd', { text: c.areAgent ? (c.personaj || r.titlu) : 'fără agent: rol doar al omului' }),
          h('dt', { text: 'Fișa' }), h('dd', { clasa: 'cale', text: r.cale || '' })),
        h('div', { clasa: 'mandate' }, lista('Face singur', c.mandat.faceSingur), lista('Întreabă omul', c.mandat.intreabaOmul), lista('Nu face', c.mandat.nuFace)),
        h('h5', { text: 'Procesele' }),
        procese.length ? h('ul', { clasa: 'lista' }, procese.map(function (p) {
          return h('li', { clasa: 'rand' }, h('strong', { text: p.titlu }), eticheta(p.declansator, p.automat ? 'declansator automat' : 'declansator'), p.stare ? eticheta(p.stare, 'stare-' + (p.proces && p.proces.stare)) : null,
            h('span', { clasa: 'context', text: p.activitati.map(function (a) { return a.titlu + ' (' + L.FEL_DE_LUCRU[a.campuri.felDeLucru] + ')'; }).join(', ') }));
        })) : h('p', { clasa: 'gol', text: 'Nu lucrează în niciun proces.' }),
        h('h5', { text: 'Rulările' }),
        h('p', { clasa: 'gol', text: 'Contractul 1.1 nu dă rulările agentului; le afli în chat („ce a făcut ' + (c.personaj || r.titlu) + ' azi?”).' }));
    }));
  }

  // ---------- Taskul deschis ----------

  function deschide(cheie) { stare.deschis = cheie; deseneazaPanou(); }

  function deseneazaPanou() {
    var panou = golește(document.getElementById('panou'));
    var t = stare.deschis ? stare.idx.element(stare.deschis) : null;
    if (!t) { panou.hidden = true; return; }
    panou.hidden = false;
    var idx = stare.idx;
    var c = t.campuri;
    var citit = t;
    var fel = L.felulTaskului(idx, t);
    var activ = L.activitateaTaskului(idx, t);
    var form = h('form', { clasa: 'formular', id: 'modifica', lasubmit: function (ev) {
      ev.preventDefault();
      var v = valori(form);
      var ciorna = { id: t.id, versiune: citit.versiune };
      if (v.titlu !== t.titlu) ciorna.titlu = v.titlu;
      if ((v.termen || null) !== (c.termen || null)) ciorna.termen = v.termen || null;
      if (v.descriere !== (c.descriere || '')) ciorna.descriere = v.descriere;
      if (v.stare && v.stare !== t.stare) ciorna.stare = v.stare;
      if (v.stare === 'asteapta' && v.motiv) ciorna.motiv = v.motiv;
      if (Object.keys(ciorna).length === 2) { anunta('Nu ai schimbat nimic.', 'rau'); return; }
      scrie('task.modifica', ciorna, function (e) { conflict(e, ciorna, citit, 'task.modifica'); }, 'Taskul e salvat.');
    } },
    h('h3', { text: 'Modifică' }),
    camp('Titlul', h('input', { name: 'titlu', value: t.titlu })),
    camp('Termenul', h('input', { name: 'termen', type: 'date', value: c.termen || '' })),
    camp('Starea', alege('stare', dinHarta(L.STARI.task).filter(function (o) { return L.deschis({ stare: o.valoare }); }), L.deschis(t) ? t.stare : 'de_facut')),
    camp('Ce aștepți (la „așteaptă”)', h('input', { name: 'motiv', value: c.motiv || '' })),
    camp('Descrierea', h('textarea', { name: 'descriere', rows: 4 }, c.descriere || '')),
    h('button', { type: 'submit', text: L.deschis(t) ? 'Salvează' : 'Redeschide și salvează' }));

    var incheiere = h('form', { clasa: 'formular', lasubmit: function (ev) {
      ev.preventDefault();
      var v = valori(incheiere);
      var ciorna = faraGoale({ id: t.id, versiune: citit.versiune, rezultat: v.rezultat, explicatie: v.explicatie });
      scrie('task.incheie', ciorna, function (e) { conflict(e, ciorna, citit, 'task.incheie'); }, 'Taskul „' + t.titlu + '” e încheiat.').then(function (r) {
        if (r && !r.eroare && r.urmator) anunta('Taskul e încheiat; cazul merge mai departe: „' + r.urmator.titlu + '”, la ' + L.numeActor(stare.idx, r.urmator.responsabil) + '.');
        else if (r && !r.eroare && r.cazInchis) anunta('Taskul e încheiat, iar cazul s-a închis.');
      });
    } }, h('h3', { text: 'Încheie' }),
    camp('Rezultatul', alege('rezultat', [{ valoare: 'reusita', text: 'reușită' }, { valoare: 'nereusita', text: 'nereușită' }, { valoare: 'anulata', text: 'anulat' }], 'reusita')),
    camp('Explicația (cerută la nereușită și la anulare)', h('input', { name: 'explicatie' })),
    h('button', { type: 'submit', text: 'Încheie taskul' }));

    var comentariu = h('form', { clasa: 'formular in-linie', lasubmit: function (ev) {
      ev.preventDefault();
      var v = valori(comentariu);
      scrie('task.comenteaza', { id: t.id, text: v.text }, null, 'Comentariul e scris.');
    } }, h('input', { name: 'text', placeholder: 'Un comentariu', required: true }), h('button', { type: 'submit', text: 'Comentează' }));

    // Un task asistat se lucrează în chat, cu agentul rolului: comanda cu care se deschide sesiunea în loc.
    var chat = h('div', { clasa: 'chat' + (fel === 'asistat' ? ' asistat' : '') },
      h('h3', { text: fel === 'asistat' ? 'Se lucrează în chat, cu agentul' : 'Lucrul cu agentul' }),
      h('p', { text: 'Deschide sesiunea în loc cu comanda de mai jos, apoi scrie textul de sub ea.' }),
      h('pre', { text: stare.despre.comandaChat }),
      h('pre', { text: L.textPentruChat(t) }),
      h('button', { clasa: 'mic', type: 'button', text: 'Pornește sesiunea de aici', laclick: function () {
        cere('POST', '/server/sesiune', { element: t.cheie, rol: activ && activ.campuri.rol, text: L.textPentruChat(t) }).then(function (r) {
          anunta(r.json.neconstruit ? r.json.mesaj : mesajEroare(r.json) || 'Sesiunea a pornit.', r.json.neconstruit ? 'info' : 'bun');
        });
      } }));

    panou.appendChild(h('div', { clasa: 'cap-panou' }, h('h2', { text: t.titlu }), h('button', { clasa: 'mic', type: 'button', text: 'Închide', laclick: function () { stare.deschis = null; deseneazaPanou(); } })));
    panou.appendChild(h('div', { id: 'conflict' }));
    panou.appendChild(h('p', {}, eticheta(L.stare(t), 'stare-' + t.stare), eticheta(L.FEL_DE_LUCRU[fel], 'fel'), ' ', L.numeActor(idx, t.responsabil), ' · ', L.contextTask(idx, t) || 'task liber', ' · versiunea ' + t.versiune));
    if (c.explicatie) panou.appendChild(h('p', { clasa: 'context', text: 'Explicația: ' + c.explicatie }));
    if (c.pasi.length) panou.appendChild(h('div', { clasa: 'checklist' }, h('h3', { text: 'Checklistul' }), h('ul', {}, c.pasi.map(function (p) {
      var bifa = h('input', { type: 'checkbox', checked: p.gata, disabled: !L.deschis(t) });
      bifa.addEventListener('change', function () {
        var ciorna = { id: t.id, versiune: citit.versiune, pas: p.id, gata: bifa.checked };
        scrie('task.bifeaza', ciorna, function (e) { bifa.checked = !bifa.checked; conflict(e, ciorna, citit, 'task.bifeaza'); });
      });
      return h('li', {}, h('label', {}, bifa, ' ' + p.text));
    }))));
    if (L.deschis(t)) panou.appendChild(chat);
    panou.appendChild(form);
    if (L.deschis(t)) panou.appendChild(incheiere);
    panou.appendChild(h('div', { clasa: 'comentarii' }, h('h3', { text: 'Comentariile' }),
      h('ul', {}, c.comentarii.map(function (x) { return h('li', {}, h('span', { clasa: 'context', text: L.numeActor(idx, x.de) + ', ' + L.zi(x.la) + ': ' }), x.text); })), comentariu));
    panou.appendChild(h('details', { clasa: 'istoric' }, h('summary', { text: 'Istoricul' }), h('ul', {}, c.istoric.map(function (x) { return h('li', { text: L.zi(x.la) + ' · ' + L.numeActor(idx, x.de) + ': ' + x.ce }); }))));
  }

  // Conflictul de versiune: altcineva a schimbat elementul între timp. Ciorna rămâne; omul vede diferența și alege.
  function conflict(e, ciorna, citit, nume) {
    var idx = stare.idx;
    var loc = stare.deschis && document.getElementById('conflict') ? document.getElementById('conflict') : document.getElementById('anunt');
    var dif = L.diferente(ciorna, e.actual, citit);
    golește(loc);
    loc.hidden = false;
    loc.className = 'conflict';
    loc.appendChild(h('h3', { text: 'Conflict: „' + e.actual.titlu + '” s-a schimbat între timp' }));
    loc.appendChild(h('p', { text: e.mesaj }));
    loc.appendChild(h('p', { text: 'Tu ai citit versiunea ' + citit.versiune + ', acum e ' + e.actual.versiune + '. Ce ai scris n-a plecat nicăieri:' }));
    if (dif.length) loc.appendChild(h('table', {}, h('tr', {}, h('th', { text: 'Câmpul' }), h('th', { text: 'Ce ai scris tu' }), h('th', { text: 'Ce e acum' })),
      dif.map(function (d) {
        var arata = function (v) { return v == null ? '' : d.camp === 'stare' ? L.stare({ tip: e.actual.tip, stare: v }) : typeof v === 'object' ? JSON.stringify(v) : String(v); };
        return h('tr', {}, h('td', { text: d.camp }), h('td', { text: arata(d.ciorna) }), h('td', { text: arata(d.acum) }));
      })));
    var istoric = (e.actual.campuri && e.actual.campuri.istoric) || [];
    var ultim = istoric[istoric.length - 1];
    if (ultim) loc.appendChild(h('p', { clasa: 'context', text: 'Ultima schimbare: ' + L.numeActor(idx, ultim.de) + ', ' + ultim.ce }));
    loc.appendChild(h('div', { clasa: 'actiuni' },
      h('button', { type: 'button', text: 'Scrie-o pe a mea peste versiunea de acum', laclick: function () {
        var din = {};
        Object.keys(ciorna).forEach(function (k) { din[k] = ciorna[k]; });
        din.versiune = e.actual.versiune;
        scrie(nume, din, function (e2) { conflict(e2, din, e.actual, nume); }, 'Am scris peste versiunea ' + e.actual.versiune + '.');
      } }),
      h('button', { type: 'button', text: 'Renunț la ce am scris', laclick: function () { incarca().then(function () { deseneaza(); anunta('Ai renunțat; vezi versiunea de acum.'); }); } })));
  }

  // ---------- Pagina ----------

  function deseneaza() {
    var cap = golește(document.getElementById('nav'));
    CAPITOLE.forEach(function (c) {
      var n = c.id === 'taskuri' ? stare.inst.vederi.taskurileMele.length : null;
      cap.appendChild(h('a', { href: '#' + c.id, clasa: c.id === stare.capitol ? 'ales' : '' }, c.titlu, n ? h('span', { clasa: 'numar', text: String(n) }) : null));
    });
    var main = golește(document.getElementById('continut'));
    var cap2 = CAPITOLE.filter(function (c) { return c.id === stare.capitol; })[0];
    main.appendChild(h('h2', { text: cap2.titlu }));
    adauga(main, { taskuri: capitolTaskuri, operational: capitolOperational, crestere: capitolCrestere, jurnal: capitolJurnal, roluri: capitolRoluri }[stare.capitol]());
    if (stare.inst.erori.length) main.appendChild(h('details', { clasa: 'erori' }, h('summary', { text: 'Fișiere pe care programul nu le-a putut citi: ' + stare.inst.erori.length }), h('ul', {}, stare.inst.erori.map(function (x) { return h('li', { text: x.cale + ': ' + x.mesaj }); }))));
    deseneazaPanou();
  }

  function laAdresa() {
    var id = (location.hash || '#taskuri').slice(1);
    stare.capitol = CAPITOLE.some(function (c) { return c.id === id; }) ? id : 'taskuri';
    stare.deschis = null;
    anunta(null);
    if (stare.inst) deseneaza();
  }

  window.addEventListener('hashchange', laAdresa);
  document.getElementById('reincarca').addEventListener('click', function () { incarca().then(function () { deseneaza(); anunta('Am recitit locul.'); }); });
  cere('GET', '/server/despre').then(function (r) {
    if (r.json.eroare) throw new Error(r.json.eroare.mesaj);
    stare.despre = r.json;
    document.getElementById('organizatia').textContent = '';
    document.getElementById('om').textContent = r.json.om.nume;
    return incarca();
  }).then(function () {
    document.getElementById('organizatia').textContent = stare.inst.loc.nume;
    document.title = stare.inst.loc.nume + ' · founderOS';
    laAdresa();
  }).catch(function (e) {
    var m = golește(document.getElementById('continut'));
    m.appendChild(h('p', { clasa: 'anunt rau', text: e.message }));
  });
}());
