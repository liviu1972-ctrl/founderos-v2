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
    { id: 'activitate', titlu: 'Activitatea mea' },
  ];
  var stare = { despre: null, inst: null, idx: null, capitol: 'taskuri', deschis: null, ciorna: false, agent: null, cautare: '' };
  // O ciornă în lucru: orice câmp al unui formular atins de om (nu căutarea). Recitirea nu desenează peste ea.
  document.addEventListener('input', function (ev) { if (ev.target && ev.target.form) stare.ciorna = true; });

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
      stare.ciorna = false;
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
      scrie('task.creeaza', faraGoale({ titlu: v.titlu, responsabil: v.responsabil, verificator: v.verificator, termen: v.termen, descriere: v.descriere }), null, 'Taskul „' + v.titlu + '” e creat.');
    } },
    h('h3', { text: 'Task nou' }),
    camp('Titlul', h('input', { name: 'titlu', required: true, autocomplete: 'off' })),
    camp('Responsabilul', alege('responsabil', L.responsabili(idx).map(function (r) { return { valoare: r.ref, text: r.text }; }), 'om:' + stare.inst.om.id)),
    camp('Termenul', h('input', { name: 'termen', type: 'date' })),
    camp('Verifică (opțional)', alege('verificator', L.responsabili(idx).filter(function (r) { return /^om:/.test(r.ref); }).map(function (r) { return { valoare: r.ref, text: r.text }; }), '', '(nimeni)')),
    camp('Descrierea', h('textarea', { name: 'descriere', rows: 2 })),
    h('button', { type: 'submit', text: 'Creează taskul' }));
    var asteapta = L.teAsteapta(idx, stare.inst.om.id);
    // 1.3: schimbările tale înlocuite la unirea a două calculatoare (pachetul 22)
    var inlocuite = L.inlocuiriNevazute(idx, stare.inst.om.id);
    var randInlocuire = function (x) {
      return h('li', { clasa: 'rand task' },
        h('button', { clasa: 'legatura', type: 'button', text: x.element.titlu, laclick: function () { deschide(x.element.cheie); } }),
        eticheta('înlocuită', 'urgent'),
        h('span', { clasa: 'cine', text: x.inlocuire.text }),
        h('button', { clasa: 'mic', type: 'button', text: 'Am văzut', laclick: function () { scrie('inlocuire.vazuta', { cheie: x.element.cheie, id: x.inlocuire.id }); } }));
    };
    var nrAsteapta = asteapta.length + inlocuite.length;
    return [
      h('p', { clasa: 'intro', text: 'Taskurile deschise de care răspunzi tu, ' + stare.inst.om.nume + ': întâi termenul cel mai apropiat.' }),
      mele.length ? h('ul', { clasa: 'lista' }, mele.map(function (t) { return randTask(t, true); })) : h('p', { clasa: 'gol', text: 'Nu ai niciun task deschis.' }),
      h('h3', { text: 'Te așteaptă' + (nrAsteapta ? ' (' + nrAsteapta + ')' : '') }),
      inlocuite.length ? h('ul', { clasa: 'lista' }, inlocuite.map(randInlocuire)) : null,
      asteapta.length ? h('ul', { clasa: 'lista' }, asteapta.map(function (x) { var r = randTask(x.task, true); r.insertBefore(eticheta(x.de, 'urgent'), r.children[1]); return r; }))
        : inlocuite.length ? null : h('p', { clasa: 'gol', text: 'Niciun task al altcuiva nu te așteaptă (ca verificator, participant, cel care continuă sau cu un pas al tău).' }),
      form,
    ];
  }

  // Un text de copiat (o comandă, un rând pentru agent), cu butonul „Copiază”.
  // Când browserul nu dă voie la clipboard (unele ferestre încorporate), textul se selectează și se copiază ca pe
  // vremuri; dacă nici asta nu merge, rămâne selectat pentru Ctrl+C.
  function deCopiat(text) {
    var pre = h('pre', { text: text });
    var buton = h('button', { clasa: 'mic copiaza', type: 'button', text: 'Copiază', laclick: function () {
      var gata = function () { buton.textContent = 'Copiat'; setTimeout(function () { buton.textContent = 'Copiază'; }, 1500); };
      var selecteaza = function () {
        var r = document.createRange();
        r.selectNodeContents(pre);
        var s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        if (ok) gata(); else buton.textContent = 'Selectat: apasă Ctrl+C';
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(gata, selecteaza);
      else selecteaza();
    } });
    return h('div', { clasa: 'decopiat' }, pre, buton);
  }

  // Răspunsul agentului, formatat din Markdown (pachetul 19), tot cu textContent.
  function rand(bucati) {
    return bucati.map(function (b) {
      if (b.fel === 'tare') return h('strong', { text: b.text });
      if (b.fel === 'cursiv') return h('em', { text: b.text });
      if (b.fel === 'cod') return h('code', { text: b.text });
      return b.text;
    });
  }
  function formatat(text) {
    return L.markdown(text).map(function (b) {
      if (b.fel === 'titlu') return h(b.nivel <= 2 ? 'h4' : 'h5', {}, rand(b.rand));
      if (b.fel === 'cod') return h('pre', { clasa: 'continut', text: b.text });
      if (b.fel === 'linie') return h('hr');
      if (b.fel === 'lista') return h(b.ordonata ? 'ol' : 'ul', {}, b.elemente.map(function (x) { return h('li', {}, x.bifa === null ? null : (x.bifa ? '☑ ' : '☐ '), rand(x.rand)); }));
      if (b.fel === 'tabel') return h('div', { clasa: 'tabel' }, h('table', {}, b.randuri.map(function (r, i) { return h('tr', {}, r.map(function (c) { return h(i ? 'td' : 'th', {}, rand(c)); })); })));
      return h('p', {}, b.randuri.map(function (r, i) { return [i ? h('br') : null, rand(r)]; }));
    });
  }

  // ---------- Activitatea mea, peste toate locurile omului (pachetul 19), doar citire ----------
  // Se recitește ca restul paginii, la 30 de secunde (raportul 20: rămânea cum era până la reîncărcare); până vine
  // citirea nouă, rămâne cea de dinainte, fără „Citesc…”.
  function capitolActivitate() {
    var main = h('div', {}, h('p', { clasa: 'gol', text: 'Citesc locurile tale…' }));
    if (stare.activitate) deseneazaActivitate(main, stare.activitate);
    cere('GET', '/server/activitate').then(function (r) {
      stare.activitate = r;
      deseneazaActivitate(main, r);
    }).catch(function (e) { golește(main); adauga(main, h('p', { clasa: 'anunt rau', text: e.message })); });
    return main;
  }
  function deseneazaActivitate(main, r) {
    {
      golește(main);
      if (r.json.eroare) { adauga(main, h('p', { clasa: 'anunt rau', text: r.json.eroare.mesaj })); return; }
      adauga(main, h('p', { clasa: 'intro', text: 'Ce îți revine în fiecare loc de pe acest calculator în care ești membru. Doar citire: scrii din interfața locului.' }));
      r.json.locuri.forEach(function (l) {
        var titlu = h('h3', {}, l.nume || l.id, l.proba ? eticheta('probă', 'proba') : null, l.curent ? eticheta('aici', 'fel') : null);
        if (l.eroare) { adauga(main, [titlu, h('p', { clasa: 'gol', text: 'Nu se poate citi: ' + l.eroare + '.' })]); return; }
        var rand2 = function (t, de) {
          return h('li', { clasa: 'rand task' },
            l.curent ? h('button', { clasa: 'legatura', type: 'button', text: t.titlu, laclick: function () { deschide(t.cheie); } }) : h('span', { clasa: 'titlu', text: t.titlu }),
            de ? eticheta(de, 'urgent') : null,
            eticheta(L.STARI.task[t.stare] || t.stare, 'stare-' + t.stare),
            t.termen ? eticheta('termen ' + L.zi(t.termen), 'termen') : null,
            t.prioritate && t.prioritate !== 'normala' ? eticheta(L.PRIORITATE[t.prioritate], 'urgent') : null,
            t.cine ? h('span', { clasa: 'cine', text: t.cine }) : null);
        };
        var grup = function (nume, lista, de) { return lista.length ? [h('h4', { text: nume + ' (' + lista.length + ')' }), h('ul', { clasa: 'lista' }, lista.map(function (t) { return rand2(t, de ? t.de : null); }))] : null; };
        var nimic = !l.de_facut.length && !l.te_asteapta.length && !l.delegate.length;
        adauga(main, [titlu,
          nimic ? h('p', { clasa: 'gol', text: 'Nimic deschis pentru tine.' }) : null,
          grup('De făcut', l.de_facut), grup('Te așteaptă', l.te_asteapta, true), grup('Cerute de tine', l.delegate),
          l.comanda && !nimic ? h('details', { clasa: 'in-chat' }, h('summary', { text: 'Deschide interfața acestui loc' }), deCopiat(l.comanda)) : null]);
      });
    }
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
      taskuri.length ? h('ul', { clasa: 'lista sub' }, taskuri.map(function (t) { return randTask(t, false); })) : null,
      fisiereCaz(c));
  }

  // Fișierele din folderul cazului (1.2): cele text se deschid în pagină, celelalte sunt doar numite.
  function fisiereCaz(c) {
    var f = c.campuri.fisiere || [];
    if (!f.length) return null;
    return h('div', { clasa: 'fisiere' }, h('span', { clasa: 'context', text: 'Fișierele cazului: ' }), f.map(function (x) {
      if (x.text === null) return h('span', { clasa: 'eticheta', title: x.cale, text: x.nume + ' (' + Math.max(1, Math.round(x.marime / 1024)) + ' KB)' });
      return h('details', { clasa: 'fisier' }, h('summary', { text: x.nume }), h('pre', { clasa: 'continut', text: x.text }));
    }));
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
        c.text ? h('details', { clasa: 'fisa' }, h('summary', { text: 'Fișa întreagă' }), h('pre', { clasa: 'continut', text: c.text })) : null,
        h('h5', { text: 'Procesele' }),
        procese.length ? h('ul', { clasa: 'lista' }, procese.map(function (p) {
          return h('li', { clasa: 'rand' }, h('strong', { text: p.titlu }), eticheta(p.declansator, p.automat ? 'declansator automat' : 'declansator'), p.stare ? eticheta(p.stare, 'stare-' + (p.proces && p.proces.stare)) : null,
            h('span', { clasa: 'context', text: p.activitati.map(function (a) { return a.titlu + ' (' + L.FEL_DE_LUCRU[a.campuri.felDeLucru] + ')'; }).join(', ') }));
        })) : h('p', { clasa: 'gol', text: 'Nu lucrează în niciun proces.' }),
        h('h5', { text: 'Rulările autonome' }),
        rulariRol(r));
    }));
  }

  // Rulările autonome ale rolului (1.2), cele mai noi întâi, cu taskul lor și costul.
  function rulariRol(r) {
    var idx = stare.idx;
    var l = L.rularileRolului(stare.inst, r.id);
    if (!l.length) return h('p', { clasa: 'gol', text: 'Nicio rulare autonomă în ultimele 30 de zile.' });
    return h('ul', { clasa: 'lista' }, l.map(function (x) {
      var p = idx.element('proces:' + x.proces);
      var t = x.task ? idx.element(x.task) : null;
      return h('li', { clasa: 'rand' }, h('span', { clasa: 'context', text: L.zi(x.la) + ' ' + x.la.slice(11, 16) }), h('strong', { text: p ? p.titlu : x.proces }),
        eticheta(x.rezultat === 'reusita' ? 'reușită' : x.rezultat === 'esuata' ? 'eșuată' : x.rezultat === 'recuperata' ? 'recuperată' : x.rezultat === 'sarita' ? 'sărită' : x.rezultat, 'stare-' + x.rezultat),
        x.cost != null ? eticheta(x.cost.toFixed(2) + ' $', 'fel') : null,
        t ? h('button', { clasa: 'legatura', type: 'button', text: 'taskul', laclick: function () { deschide(t.cheie); } }) : null,
        x.rezumat ? h('span', { clasa: 'context', text: x.rezumat }) : null);
    }));
  }

  // ---------- Taskul deschis ----------

  function deschide(cheie) { stare.deschis = cheie; stare.ciorna = false; deseneazaPanou(); }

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
      if (v.criteriu !== (c.criteriu || '')) ciorna.criteriu = v.criteriu || null;
      if (v.stare && v.stare !== t.stare) ciorna.stare = v.stare;
      if (v.stare === 'asteapta' && v.motiv) ciorna.motiv = v.motiv;
      if (Object.keys(ciorna).length === 2) { anunta('Nu ai schimbat nimic.', 'rau'); return; }
      scrie('task.modifica', ciorna, function (e) { conflict(e, ciorna, citit, 'task.modifica'); }, 'Taskul e salvat.');
    } },
    h('h3', { text: 'Modifică' }),
    camp('Titlul', h('input', { name: 'titlu', value: t.titlu })),
    camp('Termenul', h('input', { name: 'termen', type: 'date', value: c.termen || '' })),
    // un task închis își arată starea; o stare deschisă aleasă aici îl redeschide (raportul 20: arăta „de făcut”)
    camp('Starea', alege('stare', dinHarta(L.STARI.task).filter(function (o) { return L.deschis({ stare: o.valoare }); }), L.deschis(t) ? t.stare : '',
      L.deschis(t) ? null : (L.STARI.task[t.stare] || t.stare) + ' (alege o stare ca să-l redeschizi)')),
    camp('Ce aștepți (la „așteaptă”)', h('input', { name: 'motiv', value: c.motiv || '' })),
    camp('Descrierea', h('textarea', { name: 'descriere', rows: 4 }, c.descriere || '')),
    camp('Gata când', h('input', { name: 'criteriu', value: c.criteriu || '' })),
    baghetaPentru(t),
    h('button', { type: 'submit', text: 'Salvează' }));
    form.addEventListener('input', function () { stare.ciorna = true; });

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

    var chat = agentPentru(t, fel, activ);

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

  // ---------- Sesiunea rolului pe task (pachetul 17) ----------
  // Omul scrie ce vrea; rolul pornește în loc, pe task, cu drepturile unei sesiuni a omului. Pagina îi cere starea la
  // câteva secunde; la sfârșit arată răspunsul, costul și comanda cu care sesiunea continuă în chat.
  function agentPentru(t, fel, activ) {
    var idx = stare.idx;
    var rol = activ && activ.campuri.rol ? activ.campuri.rol : (/^rol:/.test(String(t.responsabil)) ? t.responsabil.slice(4) : null);
    var numeRol = rol ? L.numeActor(idx, 'rol:' + rol) : null;
    // un rol fără agent (al omului): sesiunea pornește fără rol, ca în chat (raportul 20)
    var faraAgent = rol && !L.rolCuAgent(idx, rol) ? numeRol : null;
    if (faraAgent) { rol = null; numeRol = null; }
    var a = stare.agent && stare.agent.cheie === t.cheie ? stare.agent : null;
    var ce = h('textarea', { name: 'ce', rows: 3, placeholder: 'Ce vrei să facă, de exemplu: „scrie oferta după calculul din caz”' });
    ce.addEventListener('input', function () { stare.ciorna = true; });
    var rezultat = h('div', { clasa: 'rezultat-agent' });
    // fără agent (rol al omului sau task fără rol), pagina nu oferă „Pornește agentul” (pachetul 22, §7)
    var buton = h('button', { type: 'button', text: rol ? 'Pornește agentul (' + numeRol + ')' : 'Pornește o sesiune', laclick: function () {
      buton.disabled = true;
      cere('POST', '/server/sesiune', { element: t.cheie, rol: rol, text: ce.value.trim() }).then(function (r) {
        if (r.json.eroare) { buton.disabled = false; anunta(r.json.eroare.mesaj, 'rau'); return; }
        stare.agent = { cheie: t.cheie, l: r.json };
        stare.ciorna = false;
        urmareste(r.json.id);
        deseneazaPanou();
      });
    } });
    if (a && a.l.stare === 'lucreaza') {
      buton.disabled = true;
      adauga(rezultat, h('p', { clasa: 'lucreaza', text: 'Lucrează… (pornit la ' + new Date(a.l.inceput).toTimeString().slice(0, 8) + '). Poți să te uiți prin alte capitole; răspunsul apare aici.' }));
    } else if (a && a.l.stare === 'gata') {
      var asteapta = a.l.asteapta || [];
      adauga(rezultat, [
        h('h4', { text: 'Răspunsul' + (numeRol ? ' lui ' + numeRol : '') }),
        h('div', { clasa: 'raspuns' }, formatat(a.l.text)),
        asteapta.length ? h('div', { clasa: 'asteapta-acord' },
          h('h4', { text: 'Așteaptă acordul tău (' + asteapta.length + ')' }),
          h('p', { clasa: 'context', text: 'Drepturile tale cer acordul pentru acestea, iar din pagină nu ți-l poate cere nimeni: n-au trecut. Continuă sesiunea în chat; acolo aplicația îți cere acordul.' }),
          h('ul', {}, asteapta.map(function (x) { return h('li', {}, h('code', { text: x.unealta }), x.ce ? ' · ' + x.ce : ''); })),
          a.l.continua ? deCopiat(a.l.continua) : null) : null,
        h('p', { clasa: 'context', text: (a.l.cost != null ? 'Costul: ' + a.l.cost.toFixed(2) + ' $' : 'Costul nu se știe') + (a.l.refuzate && a.l.refuzate.length ? ' · uneltele refuzate: ' + a.l.refuzate.join(', ') : '') }),
        a.l.continua && !asteapta.length ? [h('p', { clasa: 'context', text: 'Continui sesiunea în chat cu:' }), deCopiat(a.l.continua)] : null,
      ]);
    } else if (a && a.l.stare === 'eroare') {
      adauga(rezultat, h('p', { clasa: 'anunt rau', text: a.l.mesaj }));
    }
    return h('div', { clasa: 'chat' + (fel === 'asistat' ? ' asistat' : '') },
      h('h3', { text: rol ? 'Lucrează cu agentul' : 'Lucrează într-o sesiune' }),
      h('p', { clasa: 'context', text: rol ? 'Pornește ' + numeRol + ' în loc, pe acest task, cu ce scrii aici. Ce face trece prin program, ca în chat.' : faraAgent ? 'Rolul ' + faraAgent + ' e fără agent, al omului: pornește o sesiune fără agent, în loc, pe acest task.' : 'Taskul nu e al unei activități cu rol: pornește o sesiune fără agent, în loc, pe acest task.' }),
      ce, buton, rezultat,
      h('details', { clasa: 'in-chat' }, h('summary', { text: 'Sau lucrează în chat' }), deCopiat(stare.despre.comandaChat), deCopiat(L.textPentruChat(t))));
  }
  function urmareste(id) {
    var o = setInterval(function () {
      cere('GET', '/server/sesiune/' + id).then(function (r) {
        if (!stare.agent || stare.agent.l.id !== id) { clearInterval(o); return; }
        if (r.json.eroare) { clearInterval(o); stare.agent.l = { id: id, stare: 'eroare', mesaj: r.json.eroare.mesaj }; deseneazaPanou(); return; }
        if (r.json.stare === 'lucreaza') return;
        clearInterval(o);
        stare.agent.l = r.json;
        incarca().then(function () { deseneaza(); anunta(r.json.stare === 'gata' ? 'Agentul a terminat.' : 'Sesiunea agentului n-a mers.', r.json.stare === 'gata' ? 'bun' : 'rau'); });
      });
    }, 3000);
  }

  // ---------- Bagheta (din v1): o propunere pe care omul o acceptă sau nu ----------
  function baghetaPentru(t) {
    var loc = h('div', { clasa: 'propunere' });
    var cerere = function (fel) {
      var form = document.getElementById('modifica');
      var text = form ? form.elements.descriere.value : (t.campuri.descriere || '');
      golește(loc);
      adauga(loc, h('p', { clasa: 'lucreaza', text: 'Bagheta lucrează…' }));
      cere('POST', '/server/bagheta', { cerere: fel, text: text, titlu: form ? form.elements.titlu.value : t.titlu }).then(function (r) {
        golește(loc);
        if (r.json.eroare) { adauga(loc, h('p', { clasa: 'anunt rau', text: r.json.eroare.mesaj })); return; }
        var p = r.json;
        var pret = h('span', { clasa: 'context', text: (p.cost != null ? p.cost.toFixed(4) + ' $' : 'cost necunoscut') + ' · ' + p.model });
        var renunta = h('button', { clasa: 'mic', type: 'button', text: 'Renunță', laclick: function () { golește(loc); } });
        if (p.cerere === 'pasi') {
          adauga(loc, [h('h4', { text: 'Pașii propuși' }), h('ol', {}, p.pasi.map(function (x) { return h('li', { text: x }); })), pret,
            h('div', { clasa: 'actiuni' }, h('button', { type: 'button', text: 'Adaugă-i în checklist', laclick: function () { adaugaPasi(t, p.pasi); } }), renunta)]);
        } else {
          adauga(loc, [h('h4', { text: p.cerere === 'clar' ? 'Descrierea, mai clar' : 'Gata când' }), h('div', { clasa: 'raspuns', text: p.text }), pret,
            h('div', { clasa: 'actiuni' }, h('button', { type: 'button', text: 'Folosește', laclick: function () {
              var f = document.getElementById('modifica');
              f.elements[p.cerere === 'clar' ? 'descriere' : 'criteriu'].value = p.text;
              stare.ciorna = true;
              golește(loc);
              anunta('Propunerea e în formular; se scrie când apeși „Salvează”.', 'info');
            } }), renunta)]);
        }
      });
    };
    return h('div', { clasa: 'bagheta' },
      h('span', { clasa: 'context', text: 'Bagheta: ' }),
      h('button', { clasa: 'mic', type: 'button', text: 'Mai clar', laclick: function () { cerere('clar'); } }),
      h('button', { clasa: 'mic', type: 'button', text: 'Pașii din text', laclick: function () { cerere('pasi'); } }),
      h('button', { clasa: 'mic', type: 'button', text: 'Gata când', laclick: function () { cerere('criteriu'); } }),
      loc);
  }
  // Pașii acceptați intră în checklist pe rând, prin `task.pas`, fiecare cu versiunea dată de pasul dinainte. Un pas
  // doar se adaugă: dacă altcineva a schimbat taskul între timp, pasul se pune pe versiunea de acum, o singură dată.
  function adaugaPasi(t, pasi) {
    var versiune = t.versiune;
    var reluat = false;
    var urmatorul = function (i) {
      if (i >= pasi.length) return incarca().then(function () { stare.ciorna = false; deseneaza(); anunta(pasi.length + ' pași au intrat în checklist.'); });
      return operatie('task.pas', { id: t.id, versiune: versiune, text: pasi[i] }).then(function (r) {
        if (r.eroare && r.eroare.cod === 'conflict' && r.eroare.actual && !reluat) { reluat = true; versiune = r.eroare.actual.versiune; return urmatorul(i); }
        if (r.eroare) { anunta(r.eroare.mesaj, 'rau'); return incarca().then(deseneaza); }
        versiune = r.element.versiune;
        return urmatorul(i + 1);
      });
    };
    return urmatorul(0);
  }

  // Conflictul de versiune: altcineva a schimbat elementul între timp. Ciorna rămâne; omul vede diferența și alege.
  function conflict(e, ciorna, citit, nume) {
    var idx = stare.idx;
    var loc = stare.deschis && document.getElementById('conflict') ? document.getElementById('conflict') : document.getElementById('anunt');
    var dif = L.diferente(ciorna, e.actual, citit);
    golește(loc);
    loc.hidden = false;
    loc.className = 'conflict';
    // salvarea e jos în panou, iar conflictul se arată sus: fără asta, omul nu vede nimic și apasă din nou (raportul 20)
    setTimeout(function () { if (loc.scrollIntoView) loc.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 0);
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
    if (stare.cautare) adauga(main, rezultateCautare(stare.cautare));
    else {
      main.appendChild(h('h2', { text: cap2.titlu }));
      adauga(main, { taskuri: capitolTaskuri, activitate: capitolActivitate, operational: capitolOperational, crestere: capitolCrestere, jurnal: capitolJurnal, roluri: capitolRoluri }[stare.capitol]());
    }
    if (stare.inst.erori.length) main.appendChild(h('details', { clasa: 'erori' }, h('summary', { text: 'Fișiere pe care programul nu le-a putut citi: ' + stare.inst.erori.length }), h('ul', {}, stare.inst.erori.map(function (x) { return h('li', { text: x.cale + ': ' + x.mesaj }); }))));
    deseneazaPanou();
  }

  function laAdresa() {
    var id = (location.hash || '#taskuri').slice(1);
    stare.capitol = CAPITOLE.some(function (c) { return c.id === id; }) ? id : 'taskuri';
    stare.deschis = null;
    stare.ciorna = false;
    stare.cautare = '';
    document.getElementById('cauta').value = '';
    anunta(null);
    if (stare.inst) deseneaza();
  }

  // ---------- Căutarea în pagină (în instantaneu, fără server) ----------
  // Capitolul în care stă un element, ca un rezultat să ducă acolo.
  var CAPITOL_TIP = { macroproces: 'operational', proces: 'operational', subproces: 'operational', activitate: 'operational', caz: 'operational', strategie: 'crestere', proiect: 'crestere', etapa: 'crestere', livrabil: 'crestere', observatie: 'jurnal', rol: 'roluri', divizie: 'operational' };
  function rezultateCautare(q) {
    var idx = stare.idx;
    var l = L.cauta(idx, q);
    return [h('h2', { text: 'Caut „' + q + '”' }), l.length ? h('ul', { clasa: 'lista' }, l.map(function (e) {
      return h('li', { clasa: 'rand' }, eticheta(L.TIPURI[e.tip], 'fel'),
        h('button', { clasa: 'legatura', type: 'button', text: e.titlu, laclick: function () {
          if (e.tip === 'task') { deschide(e.cheie); return; }
          location.hash = '#' + (CAPITOL_TIP[e.tip] || 'taskuri');
        } }),
        e.stare ? eticheta(L.stare(e), 'stare-' + e.stare) : null,
        e.responsabil ? h('span', { clasa: 'cine', text: L.numeActor(idx, e.responsabil) }) : null,
        e.tip === 'task' ? h('span', { clasa: 'context', text: L.contextTask(idx, e) }) : null);
    })) : h('p', { clasa: 'gol', text: 'Nimic în ce arată pagina (deschise și închise în ultimele 30 de zile).' })];
  }
  document.getElementById('cauta').addEventListener('input', function (ev) {
    stare.cautare = ev.target.value.trim();
    if (stare.inst) deseneaza();
  });

  // ---------- Recitirea la 30 de secunde ----------
  // Serverul aduce ce au trimis colegii; pagina recitește instantaneul. Dacă omul are o ciornă în lucru, nu se
  // desenează peste ea: se spune doar că s-a schimbat ceva, iar la taskul deschis, că s-a schimbat chiar el.
  function reciteste() {
    if (document.hidden) return;
    cere('POST', '/server/sincronizare').catch(function () {}).then(function () { return cere('GET', '/contract/instantaneu'); }).then(function (r) {
      if (!r || r.json.eroare || L.verificaContract(r.json)) return;
      // „Activitatea mea” citește și alte locuri, pe care instantaneul de aici nu le arată: se recitește oricum
      if (stare.capitol === 'activitate' && !stare.ciorna && L.amprenta(r.json) === L.amprenta(stare.inst)) { var sus0 = window.scrollY; deseneaza(); window.scrollTo(0, sus0); return; }
      if (L.amprenta(r.json) === L.amprenta(stare.inst)) return;
      var deschisInainte = stare.deschis ? stare.idx.element(stare.deschis) : null;
      if (!stare.ciorna && !(stare.agent && stare.agent.l.stare === 'lucreaza')) {
        stare.inst = r.json; stare.idx = L.indexeaza(r.json);
        var sus = window.scrollY;
        deseneaza();
        window.scrollTo(0, sus);
        anunta('Am adus schimbările colegilor (' + new Date().toTimeString().slice(0, 5) + ').', 'info');
        return;
      }
      var acum = deschisInainte ? L.indexeaza(r.json).element(deschisInainte.cheie) : null;
      if (acum && deschisInainte && acum.versiune !== deschisInainte.versiune) {
        var cine = acum.campuri.istoric[acum.campuri.istoric.length - 1];
        anunta('Taskul deschis s-a schimbat între timp (versiunea ' + acum.versiune + (cine ? ', ' + L.numeActor(stare.idx, cine.de) + ': ' + cine.ce : '') + '). Ce scrii acum va da conflict; vei putea alege.', 'rau');
      } else anunta('S-a schimbat ceva în loc. Apasă „Recitește” când termini ce scrii.', 'info');
    });
  }
  setInterval(reciteste, 30000);

  window.addEventListener('hashchange', laAdresa);
  document.getElementById('reincarca').addEventListener('click', function () {
    cere('POST', '/server/sincronizare').catch(function () {}).then(incarca).then(function () { stare.ciorna = false; deseneaza(); anunta('Am recitit locul.'); });
  });
  cere('GET', '/server/despre').then(function (r) {
    if (r.json.eroare) throw new Error(r.json.eroare.mesaj);
    stare.despre = r.json;
    document.getElementById('organizatia').textContent = '';
    document.getElementById('om').textContent = r.json.om.nume;
    return incarca();
  }).then(function () {
    document.getElementById('organizatia').textContent = stare.inst.loc.nume;
    if (stare.inst.loc.proba) document.getElementById('organizatia').appendChild(eticheta('probă', 'proba'));
    document.title = stare.inst.loc.nume + ' · founderOS';
    laAdresa();
  }).catch(function (e) {
    var m = golește(document.getElementById('continut'));
    m.appendChild(h('p', { clasa: 'anunt rau', text: e.message }));
  });
}());
