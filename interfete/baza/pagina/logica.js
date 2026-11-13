// Logica interfeței de bază, fără pagină: citește instantaneul contractului și pregătește ce se arată. Nu ține date
// și nu are reguli; tot ce e de hotărât hotărăște programul, prin operații. Merge în browser (`window.Logica`) și în
// Node (testele).
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.Logica = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CONTRACT = '1.3';

  // Etichetele valorilor închise (contract/README.md, regula 2: eticheta o alege interfața), pe tip.
  var STARI = {
    task: { de_facut: 'de făcut', in_lucru: 'în lucru', asteapta: 'așteaptă', de_verificat: 'de verificat', incheiata: 'încheiat', anulata: 'anulat' },
    caz: { deschis: 'deschis', inchis: 'închis', anulat: 'anulat' },
    proiect: { propus: 'propus', activ: 'activ', incheiat: 'încheiat', oprit: 'oprit' },
    livrabil: { de_facut: 'de făcut', in_lucru: 'în lucru', de_acceptat: 'de acceptat', acceptat: 'acceptat', anulat: 'anulat' },
    observatie: { noua: 'nouă', analizata: 'analizată', inchisa: 'închisă' },
    proces: { activ: 'activ', pauza: 'în pauză', proba: 'în probă' },
    rol: { pornit: 'pornit', pregatit: 'pregătit' },
  };
  var FEL_DE_LUCRU = { manual: 'manual', asistat: 'asistat', autonom: 'autonom', om: 'al omului' };
  var FEL_OBSERVATIE = { problema: 'problemă', blocaj: 'blocaj', neconformitate: 'neconformitate', oportunitate: 'oportunitate' };
  var URMARE = { ajustare: 'ajustare', task: 'task', proiect: 'proiect', strategie: 'strategie', nimic: 'nimic' };
  var PRIORITATE = { normala: 'normală', ridicata: 'ridicată', urgenta: 'urgentă' };
  var TIPURI = {
    organizatie: 'organizație', divizie: 'divizie', macroproces: 'macroproces', proces: 'proces', subproces: 'subproces',
    activitate: 'activitate', caz: 'caz', strategie: 'strategie', proiect: 'proiect', etapa: 'etapă', livrabil: 'livrabil',
    task: 'task', observatie: 'observație', rol: 'rol',
  };
  var TASK_DESCHIS = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
  var LUNI = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.'];

  // Versiunea contractului (regula 3): aceeași cifră mare și cel puțin zecimala cerută; o zecimală e o adăugire, deci
  // o interfață 1.2 merge și pe 1.3. Altfel se oprește, nu ghicește.
  function verificaContract(inst) {
    var a = /^(\d+)\.(\d+)$/.exec(CONTRACT);
    var b = /^(\d+)\.(\d+)$/.exec(String(inst && inst.contract));
    if (!b || a[1] !== b[1] || Number(b[2]) < Number(a[2])) return 'Interfața cere contractul ' + CONTRACT + ', iar programul dă ' + (inst && inst.contract) + '. Interfața nu se deschide.';
    return null;
  }

  // „Te așteaptă”: taskurile deschise ale altora în care omul are ceva de făcut: verificator, participant, cel care
  // continuă, sau un pas din checklist al lui (v1, Puntea V4).
  function teAsteapta(idx, omId) {
    var eu = 'om:' + omId;
    return idx.toate('task').filter(function (t) {
      if (!deschis(t) || t.responsabil === eu || t.campuri.cos) return false;
      var c = t.campuri;
      return c.verificator === eu || (c.participanti || []).indexOf(eu) >= 0 || c.continua === eu
        || (c.pasi || []).some(function (p) { return !p.gata && p.executant === eu; });
    }).map(function (t) {
      var c = t.campuri;
      var de = c.verificator === eu ? (t.stare === 'de_verificat' ? 'de verificat de tine' : 'tu verifici') : c.continua === eu ? 'continui tu' : (c.participanti || []).indexOf(eu) >= 0 ? 'participi' : 'ai un pas';
      return { task: t, de: de };
    });
  }

  // Contract 1.3 (pachetul 22): schimbările omului înlocuite la unirea a două calculatoare, încă nevăzute, din
  // taskuri, proiecte, livrabile și observații. Apar la „Te așteaptă” până când omul apasă „Am văzut”.
  function inlocuiriNevazute(idx, omId) {
    var eu = 'om:' + omId;
    var out = [];
    idx.inst.elemente.forEach(function (e) {
      ((e.campuri && e.campuri.inlocuiri) || []).forEach(function (x) { if (x.pentru === eu && !x.vazuta) out.push({ element: e, inlocuire: x }); });
    });
    return out.sort(function (a, b) { return String(b.inlocuire.la).localeCompare(String(a.inlocuire.la)); });
  }

  // Căutarea în pagină, în instantaneu: titlul, textul și descrierea, fără diacritice și fără litere mari.
  var faraDiacritice = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  function cauta(idx, intrebare, cate) {
    var cuvinte = faraDiacritice(intrebare).split(/\s+/).filter(Boolean);
    if (!cuvinte.length) return [];
    return idx.inst.elemente.filter(function (e) {
      if (e.tip === 'organizatie') return false;
      var c = e.campuri || {};
      var tot = faraDiacritice([e.titlu, e.id, c.descriere, c.text, c.context, c.scop, c.rezultat, c.seOcupaDe, c.obiectiv].join(' '));
      return cuvinte.every(function (w) { return tot.indexOf(w) >= 0; });
    }).sort(function (a, b) {
      var ta = faraDiacritice(a.titlu).indexOf(cuvinte[0]) >= 0 ? 0 : 1;
      var tb = faraDiacritice(b.titlu).indexOf(cuvinte[0]) >= 0 ? 0 : 1;
      return ta - tb;
    }).slice(0, cate || 30);
  }

  // Rulările autonome ale unui rol, din instantaneu (1.2), cele mai noi întâi.
  function rularileRolului(inst, rolId) { return (inst.rulari || []).filter(function (r) { return r.rol === rolId; }); }

  // Instantaneul s-a schimbat (recitirea la 30 de secunde)? Se compară elementele, nu momentul citirii.
  function amprenta(inst) { return JSON.stringify([inst.elemente.map(function (e) { return [e.cheie, e.versiune, e.stare]; }), (inst.rulari || []).length]); }

  // Indexul instantaneului: elementul după cheie și copiii fiecărui element, în ordinea din `elemente` (regula „frații
  // se afișează în ordinea din elemente”).
  function indexeaza(inst) {
    var dupaCheie = {};
    var copii = {};
    inst.elemente.forEach(function (e) {
      dupaCheie[e.cheie] = e;
      var p = e.parinte || '';
      (copii[p] = copii[p] || []).push(e);
    });
    var actori = {};
    inst.actori.forEach(function (a) { actori[a.ref] = a; });
    return { inst: inst, element: function (c) { return dupaCheie[c] || null; }, copii: function (c, tip) {
      var l = copii[c] || [];
      return tip ? l.filter(function (e) { return Array.isArray(tip) ? tip.indexOf(e.tip) >= 0 : e.tip === tip; }) : l;
    }, actor: function (r) { return actori[r] || null; }, toate: function (tip) { return inst.elemente.filter(function (e) { return e.tip === tip; }); } };
  }

  function stare(e) { return e && e.stare ? ((STARI[e.tip] || {})[e.stare] || e.stare) : ''; }
  // Rolul are agent? Doar fișa cu `agent: false` spune că nu (raportul 20); un rol necunoscut în instantaneu (cel personal)
  // rămâne de hotărât de server.
  function rolCuAgent(idx, rol) {
    var e = rol ? idx.element('rol:' + rol) : null;
    return !(e && e.campuri && e.campuri.areAgent === false);
  }
  function numeActor(idx, ref) {
    if (!ref) return '';
    var a = idx.actor(ref);
    return a ? a.nume : ref.replace(/^[a-z]+:/, '');
  }
  function zi(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? Number(m[3]) + ' ' + LUNI[Number(m[2]) - 1] + (m[1] !== String(new Date().getFullYear()) ? ' ' + m[1] : '') : '';
  }
  function deschis(t) { return TASK_DESCHIS.indexOf(t.stare) >= 0; }

  // Procesul unui caz și activitatea unui task, ca elemente.
  function procesulCazului(idx, caz) { return caz ? idx.element('proces:' + caz.campuri.proces) : null; }
  function activitateaTaskului(idx, t) {
    if (!t || t.tip !== 'task' || !t.campuri.caz || !t.campuri.activitate) return null;
    var caz = idx.element('caz:' + t.campuri.caz);
    var proces = caz ? caz.campuri.proces : null;
    return proces ? idx.element('activitate:' + proces + '/' + t.campuri.activitate) : null;
  }
  // Felul de lucru de arătat la un task: al activității, când taskul e al unui caz; altfel cel dedus de contract.
  function felulTaskului(idx, t) {
    var a = activitateaTaskului(idx, t);
    return a ? a.campuri.felDeLucru : t.campuri.felDeLucru;
  }
  // Unde stă un task: cazul (cu procesul) sau proiectul (cu livrabilul); text gata de afișat.
  function contextTask(idx, t) {
    var c = t.campuri;
    if (c.caz) {
      var caz = idx.element('caz:' + c.caz);
      return caz ? 'caz: ' + caz.titlu : 'caz ' + c.caz;
    }
    if (c.livrabil && c.proiect) {
      var l = idx.element('livrabil:' + c.proiect + '/' + c.livrabil);
      return l ? 'livrabil: ' + l.titlu : 'livrabil ' + c.livrabil;
    }
    if (c.proiect) {
      var p = idx.element('proiect:' + c.proiect);
      return p ? 'proiect: ' + p.titlu : 'proiect ' + c.proiect;
    }
    return '';
  }

  // Taskurile unui element (caz, livrabil, proiect), în ordinea din instantaneu.
  function taskurileLui(idx, e) { return idx.copii(e.cheie, 'task'); }

  // Procesele în care lucrează un rol: cele care au o activitate a lui, cu declanșatorul gata scris și activitățile lui.
  function proceseleRolului(idx, rolId) {
    var pe = {};
    var ordine = [];
    idx.toate('activitate').forEach(function (a) {
      if (a.campuri.rol !== rolId) return;
      var proces = a.id.split('/')[0];
      if (!pe[proces]) { pe[proces] = []; ordine.push(proces); }
      pe[proces].push(a);
    });
    return ordine.map(function (id) {
      var p = idx.element('proces:' + id);
      return { proces: p, id: id, titlu: p ? p.titlu : id, declansator: p ? p.campuri.declansator.text : '', automat: !!(p && p.campuri.declansator.fel !== 'om'), stare: p ? stare(p) : '', activitati: pe[id] };
    });
  }

  // Cazurile unui proces: cele deschise întâi, apoi cele închise, fiecare grup în ordinea din instantaneu.
  function cazurileProcesului(idx, proces) {
    var l = idx.copii(proces.cheie, 'caz');
    return l.filter(function (c) { return c.stare === 'deschis'; }).concat(l.filter(function (c) { return c.stare !== 'deschis'; }));
  }

  // Ce s-a schimbat între ciorna omului și elementul de acum, la un conflict: câmpurile pe care le-a scris omul.
  function diferente(ciorna, actual, citit) {
    var l = [];
    Object.keys(ciorna).forEach(function (k) {
      if (k === 'id' || k === 'versiune') return;
      var acum = valoare(actual, k);
      var inainte = citit ? valoare(citit, k) : undefined;
      if (String(acum == null ? '' : acum) !== String(ciorna[k] == null ? '' : ciorna[k])) l.push({ camp: k, ciorna: ciorna[k], acum: acum, schimbatDeAltcineva: citit ? String(inainte == null ? '' : inainte) !== String(acum == null ? '' : acum) : null });
    });
    return l;
  }
  function valoare(e, k) {
    if (!e) return undefined;
    if (k in e && k !== 'campuri') return e[k];
    return e.campuri ? e.campuri[k] : undefined;
  }

  // Cheile elementelor despre care se poate scrie o observație (despre ce e), cu textul de afișat.
  function despreCe(idx) {
    return idx.inst.elemente.filter(function (e) { return ['proces', 'activitate', 'caz', 'proiect', 'livrabil'].indexOf(e.tip) >= 0; })
      .map(function (e) { return { cheie: e.cheie, text: TIPURI[e.tip] + ': ' + e.titlu }; });
  }

  // Cine poate fi responsabil al unui task: oamenii și rolurile locului (asistenții personali nu primesc taskuri de aici).
  function responsabili(idx) {
    return idx.inst.actori.filter(function (a) { return a.tip === 'om' || a.tip === 'rol'; })
      .map(function (a) { return { ref: a.ref, text: a.tip === 'rol' ? a.nume + (a.titlu ? ' (' + a.titlu + ')' : '') : a.nume }; });
  }

  // Răspunsul agentului e Markdown (pachetul 19): îl desfacem în blocuri și bucăți de rând, pe care pagina le
  // construiește cu textContent (fără HTML din date). Doar ce scrie un agent de obicei: titluri, liste, paragrafe,
  // cod, tabele, **tare**, *cursiv*, `cod`.
  // (fără „_cursiv_”: ar strica numele tehnice ca `de_facut` scrise fără cod)
  var INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\s][^*\n]*\*)/g;
  function inline(s) {
    var r = [];
    var la = 0;
    var m;
    INLINE.lastIndex = 0;
    while ((m = INLINE.exec(s))) {
      if (m.index > la) r.push({ fel: 'text', text: s.slice(la, m.index) });
      if (m[1]) r.push({ fel: 'cod', text: m[1].slice(1, -1) });
      else if (m[2]) r.push({ fel: 'tare', text: m[2].slice(2, -2) });
      else r.push({ fel: 'cursiv', text: m[3].slice(1, -1) });
      la = INLINE.lastIndex;
    }
    if (la < s.length) r.push({ fel: 'text', text: s.slice(la) });
    return r;
  }
  var LISTA = /^\s*([-*•+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/;
  function markdown(text) {
    var linii = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    var blocuri = [];
    var par = null;
    var lista = null;
    var inchide = function () { par = null; lista = null; };
    for (var i = 0; i < linii.length; i++) {
      var l = linii[i];
      if (/^\s*```/.test(l)) {
        inchide();
        var cod = [];
        for (i++; i < linii.length && !/^\s*```/.test(linii[i]); i++) cod.push(linii[i]);
        blocuri.push({ fel: 'cod', text: cod.join('\n') });
        continue;
      }
      if (!l.trim()) { inchide(); continue; }
      var t = /^\s*(#{1,6})\s+(.*)$/.exec(l);
      if (t) { inchide(); blocuri.push({ fel: 'titlu', nivel: t[1].length, rand: inline(t[2].replace(/\s#+\s*$/, '')) }); continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { inchide(); blocuri.push({ fel: 'linie' }); continue; }
      if (/^\s*\|.*\|\s*$/.test(l)) {
        inchide();
        var randuri = [];
        for (; i < linii.length && /^\s*\|.*\|\s*$/.test(linii[i]); i++) {
          if (/^\s*\|[\s:|-]+\|\s*$/.test(linii[i])) continue;
          randuri.push(linii[i].trim().slice(1, -1).split('|').map(function (c) { return inline(c.trim()); }));
        }
        i--;
        blocuri.push({ fel: 'tabel', randuri: randuri });
        continue;
      }
      var li = LISTA.exec(l);
      if (li) {
        var ordonata = /\d/.test(li[1]);
        if (!lista || lista.ordonata !== ordonata) { par = null; lista = { fel: 'lista', ordonata: ordonata, elemente: [] }; blocuri.push(lista); }
        lista.elemente.push({ bifa: li[2] ? li[2] !== ' ' : null, rand: inline(li[3]) });
        continue;
      }
      if (lista && /^\s+\S/.test(l)) { var ult = lista.elemente[lista.elemente.length - 1]; ult.rand = ult.rand.concat([{ fel: 'text', text: ' ' }], inline(l.trim())); continue; }
      lista = null;
      if (/^\s*>\s?/.test(l)) l = l.replace(/^\s*>\s?/, '');
      if (!par) { par = { fel: 'paragraf', randuri: [] }; blocuri.push(par); }
      par.randuri.push(inline(l.trim()));
    }
    return blocuri;
  }

  // Textul cu care omul deschide lucrul în chat la un task asistat.
  function textPentruChat(t) { return 'Lucrăm la taskul „' + t.titlu + '” (' + t.id + ').'; }

  return {
    rolCuAgent: rolCuAgent,
    CONTRACT: CONTRACT, STARI: STARI, FEL_DE_LUCRU: FEL_DE_LUCRU, FEL_OBSERVATIE: FEL_OBSERVATIE, URMARE: URMARE, PRIORITATE: PRIORITATE, TIPURI: TIPURI,
    verificaContract: verificaContract, indexeaza: indexeaza, stare: stare, numeActor: numeActor, zi: zi, deschis: deschis,
    procesulCazului: procesulCazului, activitateaTaskului: activitateaTaskului, felulTaskului: felulTaskului, contextTask: contextTask,
    taskurileLui: taskurileLui, proceseleRolului: proceseleRolului, cazurileProcesului: cazurileProcesului, diferente: diferente,
    despreCe: despreCe, responsabili: responsabili, textPentruChat: textPentruChat,
    teAsteapta: teAsteapta, inlocuiriNevazute: inlocuiriNevazute, cauta: cauta, rularileRolului: rularileRolului, amprenta: amprenta, markdown: markdown, inline: inline,
  };
}));
