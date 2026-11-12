// Logica interfeței de bază, fără pagină: citește instantaneul contractului și pregătește ce se arată. Nu ține date
// și nu are reguli; tot ce e de hotărât hotărăște programul, prin operații. Merge în browser (`window.Logica`) și în
// Node (testele).
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.Logica = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CONTRACT = '1.1';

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

  // Versiunea contractului: o interfață care cere alta se oprește, nu ghicește (regula 3).
  function verificaContract(inst) {
    if (!inst || inst.contract !== CONTRACT) return 'Interfața cere contractul ' + CONTRACT + ', iar programul dă ' + (inst && inst.contract) + '. Interfața nu se deschide.';
    return null;
  }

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

  // Textul cu care omul deschide lucrul în chat la un task asistat.
  function textPentruChat(t) { return 'Lucrăm la taskul „' + t.titlu + '” (' + t.id + ').'; }

  return {
    CONTRACT: CONTRACT, STARI: STARI, FEL_DE_LUCRU: FEL_DE_LUCRU, FEL_OBSERVATIE: FEL_OBSERVATIE, URMARE: URMARE, PRIORITATE: PRIORITATE, TIPURI: TIPURI,
    verificaContract: verificaContract, indexeaza: indexeaza, stare: stare, numeActor: numeActor, zi: zi, deschis: deschis,
    procesulCazului: procesulCazului, activitateaTaskului: activitateaTaskului, felulTaskului: felulTaskului, contextTask: contextTask,
    taskurileLui: taskurileLui, proceseleRolului: proceseleRolului, cazurileProcesului: cazurileProcesului, diferente: diferente,
    despreCe: despreCe, responsabili: responsabili, textPentruChat: textPentruChat,
  };
}));
