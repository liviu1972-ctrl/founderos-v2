// Logica celor două aplicații (founderOS și Zona de lucru), fără pagină: citește instantaneul contractului și
// pregătește ce se arată. Un singur fișier pentru amândouă (raportul 35a): sursa e aici, în interfața de bază, iar
// Zona de lucru are o copie întocmai (`node interfata.js comune`; testul prinde depărtarea). La urmă, ce e doar al
// conducerii („Activitatea mea”, plăcile, Sistemul Operațional pe grupuri, proiectele). Nu ține date
// și nu are reguli; tot ce e de hotărât hotărăște programul, prin operații. Merge în browser (`window.Logica`) și în
// Node (testele).
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.Logica = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CONTRACT = '1.7';

  // Etichetele valorilor închise (contract/README.md, regula 2: eticheta o alege interfața), pe tip.
  var STARI = {
    task: { de_facut: 'de făcut', in_lucru: 'în lucru', asteapta: 'așteaptă', de_verificat: 'de verificat', incheiata: 'încheiat', anulata: 'anulat', propus: 'propus' },
    caz: { deschis: 'deschis', inchis: 'închis', anulat: 'anulat' },
    // 1.15: strategia (metodologia 1.3, §7)
    strategie: { activa: 'activă', pauza: 'în pauză', incheiata: 'încheiată' },
    proiect: { propus: 'propus', activ: 'activ', incheiat: 'încheiat', oprit: 'oprit' },
    livrabil: { de_facut: 'de făcut', in_lucru: 'în lucru', de_acceptat: 'de acceptat', acceptat: 'acceptat', anulat: 'anulat', propus: 'propus' },
    // 1.13: „de discutat”, pusă pentru sesiunea de Jurnal (memoria organizației, P1)
    observatie: { noua: 'nouă', analizata: 'analizată', de_discutat: 'de discutat', inchisa: 'închisă' },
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
  // Locul personal (hotărârea lui Liviu, 24 nov.): aceeași structură ca o organizație, cu nume pe măsura unui om. Numele
  // canonice rămân în date, în contract și în adrese; se schimbă doar ce se afișează, de aici, într-un singur loc.
  var TIPURI_PERSONAL = { proces: 'rutină', strategie: 'arie a vieții', observatie: 'propunere de schimbare' };
  var CAPITOLE = { operational: 'Sistemul Operațional', crestere: 'Sistemul de Creștere', roluri: 'Rolurile', jurnal: 'Jurnalul Operațional', strategii: 'Strategiile' };
  var CAPITOLE_PERSONAL = { operational: 'Rutinele mele', crestere: 'Proiectele mele', jurnal: 'Propuneri de schimbare', strategii: 'Ariile vieții' };
  // Rutina (metodologia 1.5; hotărârea lui Liviu, 10 dec.): procesul pe care îl pornește ceasul, adică cel cu
  // declanșator automat (`timp` sau `email`). În date rămâne `proces`.
  function eRutina(p) {
    var d = p && p.campuri ? p.campuri.declansator : null;
    var fel = d && typeof d === 'object' ? d.fel : d;
    return fel === 'timp' || fel === 'email';
  }
  // Eticheta afișată a felului unui element, după felul locului (`personal` sau `organizatie`); un text care nu e un
  // tip („task propus”) rămâne cum e. Pe locul personal, un proces e „rutină” doar dacă îl pornește ceasul (`element`,
  // cu declanșatorul lui); cel pornit de om rămâne „proces”. În organizație, numele canonice, iar „rutina” e și ea
  // canonică (Liviu, 10 dec.: „Da, peste tot”): procesul pornit de ceas are eticheta „rutină” și acolo.
  function felulAfisat(tip, felLoc, element) {
    if (tip === 'proces') return eRutina(element) ? 'rutină' : 'proces';
    if (felLoc === 'personal' && TIPURI_PERSONAL[tip]) return TIPURI_PERSONAL[tip];
    return TIPURI[tip] || tip;
  }
  // Numele afișat al unui capitol (`operational`, `crestere`, `roluri`, `jurnal`, `strategii`), după felul locului.
  function capitolAfisat(capitol, felLoc) {
    if (felLoc === 'personal' && CAPITOLE_PERSONAL[capitol]) return CAPITOLE_PERSONAL[capitol];
    return CAPITOLE[capitol] || capitol;
  }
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

  // Scrierile mele pe un element, ținute minte în pagină (36a): două bife la rând, a doua plecată înainte ca pagina să
  // recitească locul, purtau versiunea veche și dădeau „conflict” omului cu el însuși. `mele`: { cheie: { ale: [versiunile
  // de la care am scris eu], ultima } }. O versiune de la care am scris deja eu trece la ultima mea; alta rămâne (un
  // coleg a scris între timp: conflictul e adevărat).
  function versiuneaDeTrimis(mele, cheie, v) {
    var m = mele && cheie ? mele[cheie] : null;
    return m && m.ale.indexOf(v) >= 0 && m.ultima > v ? m.ultima : v;
  }
  function tineMinteScrierea(mele, cheie, trimisa, primita) {
    if (!cheie || typeof trimisa !== 'number' || typeof primita !== 'number') return mele;
    var m = mele[cheie] || (mele[cheie] = { ale: [], ultima: primita });
    if (m.ale.indexOf(trimisa) < 0) m.ale.push(trimisa);
    m.ultima = Math.max(m.ultima, primita);
    return mele;
  }

  // 1.7: omul de la calculator lucrează și în founderOS? Nu, când aplicația lui e doar Zona de lucru
  // (`aplicatie: zona-de-lucru` în membri.yaml): atunci nu primește comutatorul și nici trimiterile spre founderOS.
  function areFounderos(inst) {
    return !(inst && inst.om && inst.om.aplicatie === 'zona-de-lucru');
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

  // Instantaneul s-a schimbat (de la colegi sau de la o sesiune, la recitire)? Se compară elementele, nu momentul citirii.
  function amprenta(inst) { return JSON.stringify([inst.elemente.map(function (e) { return [e.cheie, e.versiune, e.stare]; }), (inst.rulari || []).length]); }

  // Reîmprospătarea (hotărârea lui Liviu, 24 nov.; din 2 dec., la ritmul recitirii). Se compară tot instantaneul, fără
  // momentul citirii: amprenta de mai sus nu vede ce se schimbă fără o versiune nouă (un proces scris de mână de
  // sesiunea de chat, rezultatul unei rulări, un comentariu, „dimineața”, operațiile pregătite).
  function instantaneuLaFel(a, b) {
    if (!a || !b) return false;
    var fara = function (x) { var c = {}; Object.keys(x).forEach(function (k) { if (k !== 'la') c[k] = x[k]; }); return JSON.stringify(c); };
    // cel vechi are deja numele de afișat (indexul): cel nou le primește și el, ca să nu pară schimbat
    return fara(a) === fara(numeleAgentilor(b));
  }
  // Redesenez acum, la o recitire de la ceas? Nu cât fila e ascunsă, cât omul are focusul într-un câmp, cât
  // are ceva scris și netrimis, cât e deschis un dialog sau lucrează un agent pornit din pagină; nici când nu s-a
  // schimbat nimic. `s`: { ascunsa, focusInCamp, scrisNetrimis, dialogDeschis, schimbat }.
  function deRedesenat(s) {
    return !!(s && !s.ascunsa && !s.focusInCamp && !s.scrisNetrimis && !s.dialogDeschis && s.schimbat);
  }

  // Serverul a fost repornit (13 dec., după aducerea la zi a programului): cheia paginii e veche, iar serverul răspunde
  // 403 cu `camp: 'cheie'`. O singură dată pe pagină: se reîncarcă singură dacă nu s-ar pierde nimic (nimic scris și
  // netrimis, niciun agent pornit din pagină în lucru) și pagina n-a fost reîncărcată în ultimele 30 de secunde (împotriva
  // unui cerc; `reincarcataAcumMs`: de cât timp a fost reîncărcată, sau null dacă s-a deschis altfel); altfel doar anunță.
  // `s`: { cod, eroare, dejaTratat, scrisNetrimis, lucreazaAgentul, reincarcataAcumMs }.
  // → 'reincarca' | 'anunta' | null (nu e cheia veche, sau s-a tratat deja).
  var REINCARCARE_MS = 30000;
  function dupaCheiaVeche(s) {
    if (!s || s.cod !== 403 || !s.eroare || s.eroare.camp !== 'cheie' || s.dejaTratat) return null;
    var recent = typeof s.reincarcataAcumMs === 'number' && s.reincarcataAcumMs >= 0 && s.reincarcataAcumMs < REINCARCARE_MS;
    return !s.scrisNetrimis && !s.lucreazaAgentul && !recent ? 'reincarca' : 'anunta';
  }

  // Ritmul recitirii (hotărârea lui Liviu, 2 dec.): ales de om în setări (`recitire` din `personal\setari.yaml`), implicit
  // 2 minute, cât lucrează în pagină; după 10 minute fără mouse și tastatură, la 10 minute (și noaptea, cu pagina lăsată
  // deschisă). Înainte: la 30 de secunde, prea des.
  var RITM_RECITIRE = { '40-secunde': 40000, '2-minute': 120000, '5-minute': 300000 };
  var FARA_OM_MS = 600000;
  var ODIHNA_MS = 600000;
  function ritmRecitire(recitire) { return RITM_RECITIRE[recitire] || RITM_RECITIRE['2-minute']; }
  // Cât trece între două recitiri acum. `s`: { recitire, acum, omLa } (omLa: ultima mișcare de mouse sau tastă).
  function pasulRecitirii(s) { return s.acum - s.omLa >= FARA_OM_MS ? ODIHNA_MS : ritmRecitire(s.recitire); }
  // E timpul unei recitiri de la ceas? Nu cât fila e ascunsă. `s`: { recitire, acum, la, omLa, ascunsa } (la: ultima
  // recitire pornită, reușită sau nu, ca un server oprit să nu fie întrebat la fiecare bătaie).
  function deRecitit(s) { return !s.ascunsa && s.acum - s.la >= pasulRecitirii(s); }
  // Omul revine (mișcă mouse-ul sau apasă o tastă după odihnă, se întoarce în filă): o recitire pe loc, dacă ce vede e
  // mai vechi decât ritmul ales. `s`: { recitire, acum, la }.
  function deRecititLaRevenire(s) { return s.acum - s.la >= ritmRecitire(s.recitire); }
  // „recitit acum 2 minute”, pentru butonul „Reîmprospătează”; null: încă necitit de la deschidere.
  function recititAcum(ms) {
    if (!(ms >= 0)) return null;
    var m = Math.floor(ms / 60000);
    if (m < 1) return 'recitit acum câteva secunde';
    if (m >= 60) return 'recitit acum mai bine de o oră';
    return 'recitit acum ' + (m === 1 ? 'un minut' : m < 20 ? m + ' minute' : m + ' de minute');
  }

  // Asistentul de sistem (Liviu, 30 dec.; §19, 167) se arată cu personajul lui („ObiONE”) sau, fără personaj, cu numele
  // canonic, „asistentul de sistem”. Un singur loc, după id-ul rolului (`sistem-organizational`, până la pachetul lui
  // `metoda`, sau rolul venit din pachetul lui): indexul pune numele de afișat pe rol (personajul și titlul) și pe
  // actorul lui, iar `numePropriu` spune personajul ales, sau null. Se poate pune de mai multe ori, fără efect în plus.
  var NUME_DE_SISTEM = 'asistentul de sistem';
  var ID_DE_SISTEM = ['sistem-organizational', 'metoda'];
  function esteDeSistem(r) {
    return !!r && r.tip === 'rol' && (ID_DE_SISTEM.indexOf(r.id) >= 0 || ID_DE_SISTEM.indexOf(String((r.campuri && r.campuri.pachet) || '').split(/[@\s]/)[0]) >= 0);
  }
  // „agentul X”, fără să-l spună de două ori; `alAgentului` e forma „a cui”: „asistentului de sistem”, „lui Tudor”.
  function cuAgentul(nume) { return /^asistentul\s/i.test(String(nume)) ? String(nume) : 'asistentul ' + String(nume).replace(/^agentul\s+/i, ''); }
  function mare(t) { t = String(t || ''); return t ? t[0].toUpperCase() + t.slice(1) : t; }
  function numeleAgentilor(inst) {
    var nume = {};
    (inst.elemente || []).forEach(function (e) {
      if (!esteDeSistem(e) || !e.campuri) return;
      var p = e.campuri.personaj;
      e.campuri.numePropriu = p && p !== NUME_DE_SISTEM ? p : null;
      e.campuri.personaj = e.campuri.numePropriu || NUME_DE_SISTEM;
      e.titlu = e.campuri.personaj;
      nume['rol:' + e.id] = e.campuri.personaj;
    });
    (inst.actori || []).forEach(function (a) { if (nume[a.ref]) a.nume = nume[a.ref]; });
    return inst;
  }

  // Indexul instantaneului: elementul după cheie și copiii fiecărui element, în ordinea din `elemente` (regula „frații
  // se afișează în ordinea din elemente”).
  function indexeaza(inst) {
    numeleAgentilor(inst);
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
  // Ziua unui moment, pe calendarul omului (36a: „2026-11-17T22:29:00Z” e 18 nov. la București, nu 17); o zi fără oră
  // („2026-11-20”, un termen) rămâne cum e. Întoarce „AAAA-LL-ZZ” sau textul neschimbat.
  function ziLocala(s) {
    var t = String(s || '');
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t) || !/(Z|[+-]\d{2}:?\d{2})$/.test(t)) return t;
    var d = new Date(t);
    if (isNaN(d.getTime())) return t;
    var doi = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + doi(d.getMonth() + 1) + '-' + doi(d.getDate());
  }
  function zi(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ziLocala(s));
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
  // Taskul unei activități autonome ajuns la un om: excepția, trecută titularului de rularea agentului (36a: pagina
  // spunea doar „singur · agentul Uhura”, ca și cum taskul ar fi fost încă al agentului).
  function exceptiaAgentului(idx, t) {
    var a = activitateaTaskului(idx, t);
    return !!(a && a.campuri.felDeLucru === 'autonom' && /^om:/.test(String(t.responsabil || '')) && deschis(t));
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
      .map(function (a) { return { ref: a.ref, text: a.tip === 'rol' ? (a.titlu ? cuAgentul(a.nume) + ' (asistentul rolului ' + a.titlu + ')' : a.nume) : a.nume }; });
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

  // ---------- Zona de lucru (contractul 1.4, §13) ----------

  // Inițialele unui nume, pentru semnul omului sau al agentului: „Ana Ilie” → „AI”.
  function initiale(nume) { return String(nume || '?').replace(/^(asistentul|agentul)\s+(de\s+)?/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || '?'; }

  // Procesul e în sistemul de lucru de bază? (1.4: `sistemDeLucru.id`; un instantaneu mai vechi n-are câmpul: baza)
  function inBaza(p) { return !p || !p.campuri.sistemDeLucru || p.campuri.sistemDeLucru.id === 'baza'; }

  // „Taskurile mele”: taskurile deschise ale omului din cazuri (Zona nu arată conducerea: proiecte, livrabile,
  // observații). Întâi termenul cel mai apropiat, ca în `taskurileMele` din contract.
  function taskurileMeleDinCazuri(idx, omId) {
    var eu = 'om:' + omId;
    // fără taskurile proceselor despre founderOS: ele apar în „Activitatea mea” din aplicația founderOS (§13)
    var alGrupului = function (t) { var c = idx.element('caz:' + t.campuri.caz); var p = c ? idx.element(c.parinte) : null; return !!(p && p.campuri.grup === 'founderos'); };
    return (idx.inst.vederi.taskurileMele || []).map(idx.element).filter(function (t) { return t && t.responsabil === eu && t.campuri.caz && !alGrupului(t) && alZonei(idx.element('caz:' + t.campuri.caz)); });
  }

  // Contractul 1.26: un caz fără ștafetă (niciun task al unei activități: procesul n-avea activități sau cazul e lucrat
  // în afara sistemului) nu e al Zonei de lucru; el și taskurile lui se lucrează din „Activitatea mea” a aplicației
  // founderOS. La un contract mai vechi câmpul lipsește și cazul e al Zonei, ca până acum.
  function alZonei(c) { return !(c && c.campuri && c.campuri.faraStafeta === true); }

  // Procesele Zonei: cele din baza (fără cele despre founderOS, care rulează singure) și cele mutate în alt sistem
  // care mai au cazuri deschise aici (S50: cele vechi se termină în Zona de lucru). Cu numărul cazurilor deschise.
  // 1.26: fără cazurile fără ștafetă, nici în număr, nici ca motiv să rămână un proces din alt sistem.
  function proceseleZonei(idx) {
    var deschiseAici = function (p) { return cazurileProcesului(idx, p).filter(function (c) { return c.stare === 'deschis' && alZonei(c); }); };
    return idx.toate('proces').filter(function (p) {
      if (p.campuri.grup === 'founderos') return false;
      return inBaza(p) || deschiseAici(p).length > 0;
    }).map(function (p) {
      var deschise = deschiseAici(p).length;
      return { proces: p, deschise: deschise, inBaza: inBaza(p) };
    });
  }

  // ---------- Cazurile fără ștafetă, în aplicația founderOS (2.41.0, contractul 1.26) ----------
  // Arhitectura cazului fără activități, punctele 4, 5 și 8: cazul unui proces care n-are încă activități (sau lucrat în
  // afara sistemului echipei) se lucrează cu taskuri, din aplicația founderOS. Pe ecran se spune doar „caz”.

  // „un caz”, „2 cazuri”, „20 de cazuri”; la fel taskurile.
  function cuDe(n) { var r = n % 100; return n > 0 && (r === 0 || r >= 20); }
  function nrCazuri(n) { return n === 1 ? 'un caz' : n + (cuDe(n) ? ' de cazuri' : ' cazuri'); }
  function nrTaskuri(n) { return n === 1 ? 'un task' : n + (cuDe(n) ? ' de taskuri' : ' taskuri'); }
  function faraStafeta(c) { return !!(c && c.campuri && c.campuri.faraStafeta === true); }
  var dupaTermenul = function (a, b) { return String(a.campuri.termen || '9999').localeCompare(String(b.campuri.termen || '9999')); };
  // Taskurile unui caz, fără cele din coș: deschise (după termen) și închise.
  function taskurileCazului(idx, c) {
    var toate = idx.copii(c.cheie, 'task').filter(function (t) { return !t.campuri.cos; });
    return { deschise: toate.filter(deschis).sort(dupaTermenul), inchise: toate.filter(function (t) { return !deschis(t) && t.stare !== 'propus'; }) };
  }
  // Un caz pe un rând: titlul, câte taskuri deschise are și cine le lucrează (fără niciunul: cine l-a deschis).
  function randulCazului(idx, c, acum) {
    var t = taskurileCazului(idx, c).deschise;
    var oameni = [];
    t.forEach(function (x) { if (x.responsabil && oameni.indexOf(x.responsabil) < 0) oameni.push(x.responsabil); });
    var nume = oameni.map(function (r) { return prenume(numeActor(idx, r)); }).join(', ');
    var deschisRand = c.stare === 'deschis';
    return {
      caz: c, taskuri: t.length, oameni: oameni,
      sub: deschisRand ? (t.length ? nrTaskuri(t.length) + (nume ? ' · ' + nume : '') : 'niciun task deschis · deschis de ' + prenume(numeActor(idx, c.campuri.deschisDe)))
        : (c.campuri.rezultat || (c.stare === 'anulat' ? 'anulat' : 'închis')),
      cand: deschisRand ? '' : ziRelativa(c.campuri.inchisLa, false, acum),
      anulat: c.stare === 'anulat',
    };
  }
  function prenume(n) { return String(n || '').split(/\s+/)[0]; }
  // Cazurile fără ștafetă ale unui proces, pentru pagina lui: deschise (cele mai vechi întâi, ca de lucru) și închise.
  function cazurileFaraStafeta(idx, p, acum) {
    var l = cazurileProcesului(idx, p).filter(faraStafeta);
    var deschise = l.filter(function (c) { return c.stare === 'deschis'; }).reverse();
    return { deschise: deschise.map(function (c) { return randulCazului(idx, c, acum); }), inchise: l.filter(function (c) { return c.stare !== 'deschis'; }).map(function (c) { return randulCazului(idx, c, acum); }) };
  }
  // Rândul „Scrie procesul din ele, cu asistentul de sistem”: doar când programul a pus golul (pragul e al lui, nu al paginii).
  function golulDinCazuri(p) {
    var g = ((p && p.campuri.goluri) || []).filter(function (x) { return /închise și nicio activitate/.test(String(x.intrebare)); })[0];
    return g ? g.intrebare : null;
  }
  // Semnul unui caz lucrat în afara sistemului echipei: „lucrat în afara MiniCRM” până răspunde responsabilul procesului
  // sau când hotărăște că rămâne aici; „e și în MiniCRM ↗” după ce l-a trecut acolo (cu adresa lui, dacă a dat-o).
  function semnulInAfara(idx, c, acum) {
    var a = c && c.campuri.inAfara;
    if (!a) return null;
    var p = procesulCazului(idx, c);
    var s = a.nume || a.sistem;
    var cine = a.de ? prenume(numeActor(idx, a.de)) : null;
    var resp = p && p.responsabil ? numeResponsabil(idx, p.responsabil) : null;
    var proc = p ? 'Procesul ' + p.titlu + ' se lucrează în ' + s + '. ' : '';
    if (a.raspuns === 'trecut') {
      var adr = a.adresa || (p && p.campuri.sistemDeLucru && p.campuri.sistemDeLucru.adresa) || null;
      var z = a.la ? ziRelativa(a.la, false, acum) : '';
      return { fel: 'trecut', text: 'e și în ' + s, adresa: adr, tip: (cine || 'Cine răspunde de proces') + ' l-a trecut în ' + s + (z ? (/^\d/.test(z) ? ' pe ' : ' ') + z : '') + '. Taskurile de aici rămân aici.' };
    }
    if (a.raspuns === 'ramane') return { fel: 'ramane', text: 'lucrat în afara ' + s, adresa: null, tip: proc + (cine || 'Cine răspunde de proces') + ' a hotărât că acest caz rămâne aici.' };
    return { fel: 'afara', text: 'lucrat în afara ' + s, adresa: null, tip: proc + 'Cazul s-a deschis aici; ' + (resp ? resp + ', care răspunde de proces, a aflat.' : 'cine răspunde de proces a aflat.') };
  }
  // Pagina unui caz: procesul, cine l-a deschis și când, taskurile, dacă se lucrează aici (fără ștafetă) sau în Zona de
  // lucru (cu ștafetă), semnul „în afara” și dacă a început înainte ca procesul să aibă activități.
  function paginaCazului(idx, c, acum) {
    var p = procesulCazului(idx, c);
    var t = taskurileCazului(idx, c);
    var liber = faraStafeta(c);
    var areActivitati = !!p && idx.copii(p.cheie, ['activitate', 'subproces']).length > 0;
    return {
      caz: c, proces: p, deschise: t.deschise, inchise: t.inchise, aici: liber, deschis: c.stare === 'deschis',
      deschisDe: prenume(numeActor(idx, c.campuri.deschisDe)), cand: ziRelativa(c.campuri.deschisLa, false, acum),
      inAfara: semnulInAfara(idx, c, acum),
      inainteDeActivitati: liber && !c.campuri.inAfara && areActivitati,
    };
  }
  // Cazul de întrebat „Închizi și cazul?” după `task.incheie` (1.26: `ultimulTask`, cu `caz` element sau cheie), ca id.
  function cazulDeIntrebat(r) {
    if (!r || r.ultimulTask !== true || !r.caz) return null;
    return typeof r.caz === 'object' ? r.caz.id : String(r.caz).replace(/^caz:/, '');
  }
  // Grupele „Lucrate în afara <Sistem>” din „Activitatea mea”, din `vederi.inAfara` (programul a ales deja cazurile:
  // deschise, fără răspuns, ale proceselor de care răspunde omul). O grupă pe sistem, în ordinea primită.
  function grupeleInAfara(idx, acum) {
    var grupe = [];
    (idx.inst.vederi.inAfara || []).map(idx.element).filter(function (c) { return c && c.campuri.inAfara; }).forEach(function (c) {
      var s = c.campuri.inAfara.nume || c.campuri.inAfara.sistem;
      var g = grupe.filter(function (x) { return x.sistem === s; })[0];
      if (!g) { g = { sistem: s, randuri: [] }; grupe.push(g); }
      var p = procesulCazului(idx, c);
      g.randuri.push({ caz: c, proces: p, sub: 'deschis de ' + prenume(numeActor(idx, c.campuri.deschisDe)) + ', ' + ziRelativa(c.campuri.deschisLa, false, acum) });
    });
    return grupe;
  }

  // Titularii unui rol (17 nov.: unul sau mai mulți), ca id-uri; un instantaneu fără `titulari` are doar `titular`.
  function titulariRolului(rol) {
    if (!rol) return [];
    var c = rol.campuri || {};
    return c.titulari && c.titulari.length ? c.titulari.slice() : c.titular ? [c.titular] : [];
  }
  // Numele rolului pentru om: funcția (rolul e postul), nu personajul agentului.
  function numeRol(rol) { return rol ? (rol.campuri.functie || rol.titlu) : ''; }
  // Agentul unui rol, pe limba omului (hotărârea lui Liviu, 17 nov., după macheta diagramei): „agentul Uhura (agentul
  // rolului Manager de cont)”.
  function agentulRolului(rol) {
    return cuRolul(rol.campuri.personaj || rol.titlu, numeRol(rol));
  }
  // Numele unui asistent, cu rolul lui: „asistentul Uhura (asistentul rolului Manager de cont)”; când funcția e chiar
  // numele canonic al asistentului, „ObiONE (asistentul de sistem)” sau, fără personaj, o singură dată.
  function cuRolul(nume, functie) {
    var f = String(functie || '');
    if (!/^asistentul\s/i.test(f)) return cuAgentul(nume) + ' (asistentul rolului ' + f + ')';
    f = f[0].toLowerCase() + f.slice(1);
    return String(nume).toLowerCase() === f.toLowerCase() ? f : nume + ' (' + f + ')';
  }
  // Cine răspunde de ceva (un task, un livrabil): un om sau asistentul lui, cu numele; agentul unui rol, ca mai sus.
  function numeResponsabil(idx, ref) {
    if (!ref) return '';
    if (/^rol:/.test(ref)) {
      var r = idx.element(ref);
      if (r && r.tip === 'rol') return r.campuri.areAgent ? agentulRolului(r) : numeRol(r);
    }
    return numeActor(idx, ref);
  }
  // Pachetul din care vine rolul, pe limba omului: „din pachetul ssm-su, versiunea 3.0.0” sau „scris în organizație”.
  function deUndeRol(rol) {
    var p = rol && rol.campuri.pachet ? /^(.+)@(.+)$/.exec(rol.campuri.pachet) : null;
    return p ? 'din pachetul ' + p[1] + ', versiunea ' + p[2] : rol && rol.campuri.pachet ? 'din pachetul ' + rol.campuri.pachet : 'scris în organizație';
  }
  // Gazda agentului (10 dec., §8, revizuită în aceeași zi), doar când e scrisă în fișă: „Ce cere calculator rulează la
  // Ana Pop, gazda agentului.” (pe calculatorul ei rulează doar ce cere calculator; restul, pe ceasul organizației).
  // '' fără gazdă scrisă, la un rol fără agent și la un instantaneu fără câmp.
  function gazdaRolului(idx, rol) {
    var g = rol && rol.campuri && rol.campuri.areAgent ? rol.campuri.gazda : null;
    return g ? 'Ce cere calculator rulează la ' + numeActor(idx, 'om:' + g) + ', gazda asistentului.' : '';
  }

  // Cine face o activitate, cu omul întâi (hotărârea lui Liviu, 17 nov., după macheta diagramei; înlocuiește „rolul în
  // față”): „Liviu, cu agentul Scotty (agentul rolului Specialist packaging)”; la mai mulți titulari, „Andreea,
  // Cristina, cu agentul Uhura (agentul rolului Manager de cont)”; la autonom, agentul întâi, cu rolul în paranteză și
  // cu oamenii la care ajung excepțiile; la manual (și la un rol fără agent), doar oamenii, cu rolul în paranteză:
  // „Luciana (Operator personalizări)”. Părțile, ca pagina să facă din rol o legătură: `inainte` + numele rolului +
  // `dupa` = `text`; `oameni` și `agent` (personajul), pentru casetele separate om și agent.
  function cineFaceParti(idx, a) {
    if (!a) return { rol: null, oameni: '', agent: null, inainte: '', dupa: '', text: '' };
    var rol = a.campuri.rol ? idx.element('rol:' + a.campuri.rol) : null;
    if (!rol) {
      var r0 = a.campuri.rol ? 'rolul ' + a.campuri.rol : 'fără rol';
      return { rol: null, oameni: '', agent: null, inainte: 'o face cine deschide cazul (' + r0, dupa: ')', text: 'o face cine deschide cazul (' + r0 + ')' };
    }
    var t = titulariRolului(rol).map(function (x) { return numeActor(idx, 'om:' + x); });
    var oameni = t.length ? t.join(', ') : 'fără titular, o face cine deschide cazul';
    var agent = rol.campuri.areAgent ? (rol.campuri.personaj || rol.titlu) : null;
    var fel = a.campuri.felDeLucru;
    var inainte;
    var dupa = ')';
    if (fel === 'autonom') { inainte = (agent ? cuAgentul(agent) : 'asistentul ') + ' (asistentul rolului '; dupa = '), singur' + (t.length ? ' · excepțiile la ' + t.join(', ') : ''); }
    else if (fel === 'asistat' && agent) inainte = oameni + ', cu ' + cuAgentul(agent) + ' (asistentul rolului ';
    else inainte = oameni + ' (';
    inainte = inainte.replace('asistentul  (', 'asistentul (');
    return { rol: rol, oameni: t.join(', '), agent: agent, inainte: inainte, dupa: dupa, text: inainte + numeRol(rol) + dupa };
  }
  function cineFace(idx, a) { return cineFaceParti(idx, a).text; }

  // Taskurile deschise ale unui rol cu mai mulți titulari, aflate la alt titular decât omul (17 nov.): ceilalți
  // titulari le văd și le pot lua. Doar taskurile de caz ale unor activități făcute de om (manual, asistat).
  function taskurileColegilorDeRol(idx, omId) {
    var eu = 'om:' + omId;
    return idx.toate('task').filter(function (t) {
      if (!deschis(t) || t.responsabil === eu || !/^om:/.test(String(t.responsabil)) || !t.campuri.caz || t.campuri.cos) return false;
      var a = activitateaTaskului(idx, t);
      var rol = a && a.campuri.rol ? idx.element('rol:' + a.campuri.rol) : null;
      var tit = titulariRolului(rol);
      return tit.length > 1 && tit.indexOf(omId) >= 0 && tit.indexOf(t.responsabil.slice(3)) >= 0;
    });
  }

  // Numele unui subproces pentru om (raportul 30a): titlul scris în proces; fără el, nimic (pagina spune condiția).
  function numeSubproces(s) {
    if (!s) return null;
    var id = String(s.id).split('/').slice(-1)[0];
    return s.titlu && s.titlu !== id ? s.titlu : null;
  }

  // Activitatea de după cea a unui task, ca omul să știe unde merge cazul; aceeași ordine ca motorul (`nucleu/cazuri.js`,
  // `sirul` și `saltul`). Într-un subproces (36a: pagina spunea „E ultima activitate” la prima activitate a unui
  // subproces): următoarea din el; după ultima, „apoi” sau, fără „apoi”, activitatea principală de după locul lui
  // (`dupa` sau activitatea la care a fost cerut, din `caz.subprocese`).
  function activitateaUrmatoare(idx, t) {
    var a = activitateaTaskului(idx, t);
    if (!a) return null;
    var urmatoarea = function (lista, cheie) {
      var i = lista.map(function (x) { return x.cheie; }).indexOf(cheie);
      return i >= 0 && i + 1 < lista.length ? lista[i + 1] : null;
    };
    if (a.parinte.indexOf('subproces:') === 0) {
      var s = idx.element(a.parinte);
      if (!s) return null;
      var inEl = urmatoarea(idx.copii(s.cheie, 'activitate'), a.cheie);
      if (inEl) return inEl;
      // 1.29: subprocesul care se încheie la un sfârșit; cazul nu se mai întoarce în flux
      if (s.campuri.sfarsit) return null;
      if (s.campuri.apoi) return idx.element(s.campuri.apoi) || null;
      var p = s.parinte;
      var loc = s.campuri.dupa;
      if (!loc && t.campuri.caz) {
        var c = idx.element('caz:' + t.campuri.caz);
        var idS = String(s.id).split('/').slice(-1)[0];
        var ap = ((c && c.campuri.subprocese) || []).map(String).filter(function (x) { return x.split('@')[0] === idS && x.split('@')[1]; })[0];
        if (ap) loc = 'activitate:' + String(p).replace(/^proces:/, '') + '/' + ap.split('@')[1];
      }
      return loc ? urmatoarea(idx.copii(p, 'activitate'), loc) : null;
    }
    if (a.parinte.indexOf('proces:') !== 0) return null;
    return urmatoarea(idx.copii(a.parinte, 'activitate'), a.cheie);
  }

  // 1.29: sfârșitul la care se închide cazul după activitatea taskului, când ea e ultima a unui subproces care se încheie
  // singur; altfel null.
  function sfarsitulDupa(idx, t) {
    var a = activitateaTaskului(idx, t);
    var s = a && String(a.parinte).indexOf('subproces:') === 0 ? idx.element(a.parinte) : null;
    if (!s || !s.campuri.sfarsit || activitateaUrmatoare(idx, t)) return null;
    var p = idx.element(s.parinte);
    return ((p && p.campuri.sfarsituri) || []).filter(function (x) { return x.id === s.campuri.sfarsit; })[0] || null;
  }

  // Subprocesele pe care le poate cere cine închide taskul: cele cu `dupa` = activitatea lui și cele fără `dupa`; nu
  // cele la care duce ieșirea unei decizii (acolo omul alege ieșirea, nu bifează ramura).
  function subproceseLaInchidere(idx, t) {
    var a = activitateaTaskului(idx, t);
    if (!a || a.parinte.indexOf('proces:') !== 0) return [];
    var dinDecizii = {};
    idx.copii(a.parinte, 'activitate').forEach(function (x) {
      iesiriFinale(x.campuri.decizie).forEach(function (e) { if (e.subproces) dinDecizii[e.subproces] = true; });
    });
    return idx.copii(a.parinte, 'subproces').filter(function (s) { return !dinDecizii[s.cheie] && (!s.campuri.dupa || s.campuri.dupa === a.cheie); });
  }

  // ---------- Decizia la „Gata” (contractul 1.5, diagrama procesului) ----------

  // 1.28 (decizie după decizie): deciziile unei decizii, prima și cele de după ea, și ieșirile de la capăt, fiecare cu
  // drumul de răspunsuri în etichetă („da › nu”); la o singură decizie, etichetele ei, ca până acum.
  function deciziile(d) {
    if (!d) return [];
    return [d].concat((d.iesiri || []).reduce(function (acc, e) { return acc.concat(e.duce === 'decizie' && e.decizie ? deciziile(e.decizie) : []); }, []));
  }
  function iesiriFinale(d, drum, gesturi) {
    drum = drum || [];
    gesturi = gesturi || [];
    return ((d && d.iesiri) || []).reduce(function (acc, e) {
      var cu = drum.concat([e.eticheta]);
      // 1.29: și ce se trimite cuiva din afară pe drumul acesta
      var g = e.trimite ? gesturi.concat([e.trimite]) : gesturi;
      return acc.concat(e.duce === 'decizie' && e.decizie ? iesiriFinale(e.decizie, cu, g) : [Object.assign({}, e, { eticheta: cu.join(' › '), drum: cu }, g.length ? { gesturi: g } : {})]);
    }, []);
  }

  // 1.29 (granița cu cei din afară): ce se trimite pe drumul unei ieșiri, pentru om („Mesaj de refuz, către client”). Merge
  // și pe ieșirile de la capăt (`iesiriFinale`), cu gesturile de pe tot drumul.
  function gesturile(e, dinAfara) {
    return (e.gesturi || (e.trimite ? [e.trimite] : [])).filter(function (t) { return t && t.cui; }).map(function (t) {
      var x = (dinAfara || []).filter(function (y) { return y.id === t.cui; })[0];
      return (t.ce ? t.ce + ', ' : '') + 'către ' + catre(x ? x.titlu : t.cui);
    });
  }
  // După „către”, numele nearticulat și cu literă mică: „Clientul” → „client” (ca `deTrimis`, din nucleu/cazuri.js).
  function catre(titlu) {
    var t = String(titlu || '').replace(/^([A-Za-zĂÂÎȘȚăâîșț]{3,})ul$/, '$1');
    return /^[A-ZĂÂÎȘȚ][a-zăâîșț]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
  }

  // ---------- Procesul chemat (contractul 1.30; §19, 164) ----------
  // Cazul așteaptă, deschis, rezultatul altui proces; din fiecare caz se vede celălalt.

  // Chemarea al cărei task e `t` (urmărirea unui proces din alt sistem sau hotărârea de după unul fără rezultat), sau null.
  function chemareaTaskului(idx, t) {
    var c = t && t.campuri.caz && !t.campuri.activitate ? idx.element('caz:' + t.campuri.caz) : null;
    return ((c && c.campuri.chemate) || []).filter(function (x) { return x.task === t.cheie; })[0] || null;
  }
  // Procesul chemat de fiecare dată după activitatea taskului (fără „cand”), sau null; și cele care se pot cere aici („cand”).
  function chemateDe(idx, a) {
    var p = a && String(a.parinte).indexOf('proces:') === 0 ? idx.element(a.parinte) : null;
    if (!p) return [];
    var dinIesiri = {};
    idx.copii(p.cheie, 'activitate').forEach(function (x) { iesiriFinale(x.campuri.decizie).forEach(function (e) { if (e.cheama) dinIesiri[e.cheama] = true; }); });
    return (p.campuri.proceseChemate || []).filter(function (x) { return !dinIesiri[x.id] && (x.dupa ? x.dupa === a.cheie : !!x.cand); });
  }
  function chematulDupa(idx, a) { return chemateDe(idx, a).filter(function (x) { return x.dupa && !x.cand; })[0] || null; }
  function chemateLaInchidere(idx, t) { return chemateDe(idx, activitateaTaskului(idx, t)).filter(function (x) { return x.cand; }); }
  // Unde duce un proces chemat, în cuvinte: cine răspunde de el, unde se lucrează și unde ne întoarcem.
  function chematText(idx, x) {
    var sf = null;
    idx.toate('proces').forEach(function (p) { if ((p.campuri.proceseChemate || []).indexOf(x) >= 0) sf = (p.campuri.sfarsituri || []).filter(function (y) { return y.id === x.sfarsit; })[0] || null; });
    var apoi = x.apoi ? idx.element(x.apoi) : null;
    return 'procesul „' + x.titlu + '”' + (x.responsabil ? ' (răspunde ' + numeResponsabil(idx, x.responsabil) + ')' : '')
      + (x.sistem ? ', care se lucrează în ' + x.sistem.nume : '')
      + '; îi așteptăm rezultatul, apoi ' + (sf ? 'cazul se închide: ' + sf.titlu : apoi ? 'ne întoarcem la „' + apoi.titlu + '”' : 'mergem mai departe');
  }
  // Procesele chemate de un caz, pentru pagina lui: textul, cazul de acolo (când se vede), adresa altui sistem. Cel mai nou, la urmă.
  function chemarileCazului(idx, c) {
    return (c.campuri.chemate || []).map(function (x) {
      var alSau = x.caz ? idx.element('caz:' + x.caz) : null;
      var sistem = !x.caz && x.continua && x.continua.sistem ? x.continua : null;
      var hotarare = x.stare === 'fara-rezultat' && x.hotarare;
      return {
        chemare: x, caz: alSau, asteapta: x.stare === 'asteapta', hotarare: !!hotarare,
        inainte: x.stare === 'asteapta' ? 'Așteaptă rezultatul procesului ' : x.stare === 'venit' ? 'Rezultatul a venit din procesul ' : 'Fără rezultat din procesul ',
        titlu: x.titlu, adresa: sistem ? sistem.adresa : null,
        dupa: (sistem ? ', care se lucrează în ' + sistem.sistem : '') + (hotarare ? ': de hotărât ce urmează' : alSau && x.stare !== 'asteapta' && alSau.campuri.rezultat ? ': ' + alSau.campuri.rezultat : ''),
      };
    });
  }
  // Procesul pe care îl așteaptă cazul acum, cu titlul lui, sau null.
  function asteaptaProcesul(c) { var x = (c.campuri.chemate || []).filter(function (y) { return y.stare === 'asteapta'; })[0]; return c.stare === 'deschis' && x ? x.titlu : null; }
  // Un proces chemat fără rezultat, la care omul mai are de hotărât: titlul lui, sau null.
  function deHotarat(c) { var x = (c.campuri.chemate || []).filter(function (y) { return y.stare === 'fara-rezultat' && y.hotarare; })[0]; return c.stare === 'deschis' && x ? x.titlu : null; }
  // Stările chemărilor, pentru locul cazului pe diagramă (`cazPeGraf`): ultima stare a fiecărui proces chemat.
  function stariChemate(c) {
    var out = {};
    (c.campuri.chemate || []).forEach(function (x) { out[x.id] = c.stare === 'deschis' && x.stare === 'asteapta' ? 'asteapta' : c.stare === 'deschis' && x.hotarare ? 'hotarare' : 'gata'; });
    return out;
  }

  // Decizia activității unui task de caz, sau null. Programul nu evaluează condiții: omul alege ieșirea.
  // 1.30: și hotărârea de după un proces chemat fără rezultat, cu ieșirile pe care i le dă programul.
  function deciziaTaskului(idx, t) {
    var ch = chemareaTaskului(idx, t);
    if (ch && ch.hotarare) return { intrebare: ch.hotarare.intrebare, ia: null, iaDinAfara: false, iesiri: ch.hotarare.iesiri.map(function (e, i) { return { eticheta: e, duce: 'hotarare', spune: i === 0 ? 'cazul merge mai departe de aici, fără rezultatul acela' : i === 1 ? 'se cheamă încă o dată „' + ch.titlu + '”' : 'cazul se închide' }; }) };
    var a = activitateaTaskului(idx, t);
    var d = a && a.campuri.decizie;
    return d && d.iesiri && d.iesiri.length ? d : null;
  }
  // 1.29: prin ce pornește procesul, într-o frază („Pornește prin „Chestionar completat” (client) sau „Contact direct” (client)”).
  // Fără declanșatoare scrise, ca până acum: când îl deschide un om, sau textul celui automat.
  function pornesteText(idx, p) {
    var d = p.campuri.declansator || { fel: 'om' };
    var nume = function (x) {
      if (!x.cine) return '';
      var din = (p.campuri.dinAfara || []).filter(function (y) { return y.id === x.cine; })[0];
      var r = din ? null : idx.element('rol:' + x.cine);
      return ' (' + (din ? catre(din.titlu) : r ? numeRol(r) : x.cine) + ')';
    };
    var prin = (p.campuri.declansatoare || []).map(function (x) { return '„' + x.titlu + '”' + nume(x); }).join(' sau ');
    if (!prin) return 'Pornește ' + (d.fel === 'om' ? 'când îl deschide un om' : d.text);
    return 'Pornește ' + (d.fel === 'om' ? '' : d.text + ', sau ') + 'prin ' + prin;
  }
  // 1.29: titlul declanșatorului ales la deschiderea cazului, sau null.
  function pornitPrin(idx, caz) {
    var p = idx.element('proces:' + caz.campuri.proces);
    var id = caz.campuri.pornitPrin;
    if (!id) return null;
    var x = ((p && p.campuri.declansatoare) || []).filter(function (y) { return y.id === id; })[0];
    return x ? x.titlu : id;
  }
  // Sfârșitul la care a ajuns un caz închis printr-o ieșire (contractul 1.5), cu titlul lui, sau null.
  function sfarsitulCazului(idx, caz) {
    var p = idx.element('proces:' + caz.campuri.proces);
    var id = caz.campuri.sfarsit;
    var sf = id && p ? (p.campuri.sfarsituri || []).filter(function (x) { return x.id === id; })[0] : null;
    return sf ? { titlu: sf.titlu, rezultat: sf.fel === 'rezultat' } : null;
  }

  // Organizația folosește Zona de lucru: are cel puțin un proces al ei (nu despre founderOS) în sistemul de lucru de
  // bază. Doar atunci se arată comutatorul dintre cele două aplicații (raportul 35a).
  function folosesteZona(idx) {
    return idx.toate('proces').some(function (p) { return p.campuri.grup !== 'founderos' && p.campuri.sistemDeLucru && p.campuri.sistemDeLucru.id === 'baza'; });
  }

  // Drumul unui proces fără caz: activitățile în ordine, cu ramurile lor, toate de urmat (lista de lângă diagramă).
  function drumulProcesului(idx, p) {
    return drumulCazului(idx, { cheie: 'caz:', stare: 'deschis', campuri: { proces: p.id, subprocese: [] } });
  }

  // Drumul unui caz: activitățile procesului în ordine, cu subprocesele la locul lor, fiecare cu starea ei în caz:
  // „gata” (taskul ei s-a încheiat), „acum” (are un task deschis), „sarit” (ramura nu s-a cerut și cazul a trecut de
  // ea sau s-a închis), „urmeaza”. O ramură are `daca`, condiția ei în cuvinte.
  function drumulCazului(idx, caz) {
    var p = idx.element('proces:' + caz.campuri.proces);
    if (!p) return [];
    var taskuri = idx.copii(caz.cheie, 'task');
    var aplicate = (caz.campuri.subprocese || []).map(function (s) { return String(s).split('@')[0]; });
    // id-ul subprocesului din proces (fără procesul din fața lui); titlul poate fi altul (17 nov.)
    var idSub = function (x) { return String(x.id).split('/').slice(-1)[0]; };
    var stareaLui = function (a) {
      var ale = taskuri.filter(function (t) { return t.campuri.activitate === a.id.split('/')[1]; });
      if (ale.some(deschis)) return 'acum';
      if (ale.some(function (t) { return t.stare === 'incheiata'; })) return 'gata';
      return null;
    };
    var pasi = [];
    idx.copii(p.cheie, ['activitate', 'subproces']).forEach(function (x) {
      if (x.tip === 'activitate') { pasi.push({ activitate: x, stare: stareaLui(x) || 'urmeaza', ramura: null }); return; }
      var cerut = aplicate.indexOf(idSub(x)) >= 0;
      idx.copii(x.cheie, 'activitate').forEach(function (a, i) {
        pasi.push({ activitate: a, stare: stareaLui(a) || (cerut ? 'urmeaza' : 'nu'), ramura: { id: idSub(x), titlu: numeSubproces(x), daca: i === 0 ? x.campuri.cand : null } });
      });
    });
    // o ramură necerută: sărită, dacă cazul a trecut de ea sau s-a închis; altfel doar posibilă
    var ultimaAtinsa = -1;
    pasi.forEach(function (x, i) { if (x.stare === 'gata' || x.stare === 'acum') ultimaAtinsa = i; });
    pasi.forEach(function (x, i) { if (x.stare === 'nu') x.stare = caz.stare !== 'deschis' || i < ultimaAtinsa ? 'sarit' : 'poate'; });
    if (caz.stare !== 'deschis') pasi.forEach(function (x) { if (x.stare === 'urmeaza') x.stare = 'sarit'; });
    return pasi;
  }

  // ---------- Aplicația founderOS: conducerea (contractul 1.4, §13) ----------

  // „azi”, „ieri”, „5 nov.”; cu `pana`, pentru un termen: „până azi”, „până mâine”, „până pe 20 nov.”, „întârziat”.
  function ziRelativa(s, pana, acum) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ziLocala(s));
    if (!m) return '';
    var azi = acum ? new Date(acum) : new Date();
    azi.setHours(0, 0, 0, 0);
    var n = Math.round((new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - azi) / 86400000);
    if (pana) return n < 0 ? 'întârziat' : n === 0 ? 'până azi' : n === 1 ? 'până mâine' : 'până pe ' + zi(s);
    return n === 0 ? 'azi' : n === -1 ? 'ieri' : zi(s);
  }

  // Observația din care s-a născut un task (închisă cu urmarea „task” și cu taskul ca legătură).
  function observatiaTaskului(idx, t) {
    return idx.toate('observatie').filter(function (o) { return o.campuri.urmare === 'task' && o.campuri.legatura === t.id; })[0] || null;
  }

  // Proiectul unui element din Creștere (livrabilul urcă prin etapă).
  function proiectulLui(idx, e) { var x = e; while (x && x.tip !== 'proiect') x = idx.element(x.parinte); return x; }

  // Taskul unui proces despre founderOS, pe limba omului (raportul 27a): titlul e ce are de făcut (activitatea), iar
  // de unde vine se spune o dată, cu procesul și ziua în cuvinte: „Din procesul „Verificarea lunară de securitate”,
  // pornit azi”. Titlul tehnic („<activitate>: <caz cu data>”, §8) nu se arată. Alt task: null.
  function taskDeProcesFounderos(idx, t, acum) {
    if (!t || t.tip !== 'task' || !t.campuri.caz) return null;
    var caz = idx.element('caz:' + t.campuri.caz);
    var proces = caz ? idx.element(caz.parinte) : null;
    if (!proces || proces.campuri.grup !== 'founderos') return null;
    var a = activitateaTaskului(idx, t);
    var z = ziRelativa(caz.campuri.deschisLa, false, acum);
    return {
      titlu: a ? a.titlu : t.titlu.split(':')[0],
      din: 'Din procesul „' + proces.titlu + '”' + (z ? ', pornit ' + (/^\d/.test(z) ? 'pe ' + z : z) : ''),
      proces: proces,
    };
  }

  // Cererile din „Activitatea mea”, în ordinea din `vederi.activitateaMea` (cele care cer o hotărâre întâi), apoi ce
  // așteaptă omul în taskurile altora (din afara cazurilor) și schimbările lui înlocuite la o unire. Fiecare: cine o
  // aduce, titlul, o propoziție, felul ei, unde duce, butonul și când.
  function cereri(idx, omId, acum) {
    var inst = idx.inst;
    var out = [];
    (inst.vederi.activitateaMea || []).forEach(function (cheie) {
      var e = idx.element(cheie);
      if (!e) return;
      var c = e.campuri;
      if (e.tip === 'observatie') {
        var blocaj = c.fel === 'blocaj' && /^caz:/.test(String(c.despre)) && /^rol:/.test(String(c.de));
        out.push({ element: e, grup: 'observatii', cine: c.de, titlu: e.titlu, vorba: c.text.length > e.titlu.length ? c.text : '', fel: blocaj ? 'Un proces despre founderOS s-a oprit' : 'O observație de analizat', href: '#/observatie/' + e.id, buton: 'Analizează', cand: ziRelativa(c.la, false, acum) });
      } else if (e.tip === 'livrabil') {
        var p = proiectulLui(idx, e);
        var deAcceptat = e.stare === 'de_acceptat' && p && p.responsabil === 'om:' + omId;
        out.push({ element: e, grup: 'livrabile', cine: e.responsabil, titlu: deAcceptat ? 'Acceptă „' + e.titlu + '”' : e.titlu, vorba: c.criteriiAcceptare ? 'Gata când: ' + c.criteriiAcceptare : '', fel: deAcceptat ? 'Un livrabil de acceptat' : 'Livrabilul tău, din proiectul „' + (p ? p.titlu : '') + '”', href: '#/livrabil/' + e.id, buton: 'Deschide', cand: deAcceptat ? '' : ziRelativa(c.termen, true, acum) });
      } else if (e.tip === 'task') {
        var o = observatiaTaskului(idx, e);
        var liv = c.livrabil && c.proiect ? idx.element('livrabil:' + c.proiect + '/' + c.livrabil) : null;
        var caz = c.caz ? idx.element('caz:' + c.caz) : null;
        var proces = caz ? idx.element(caz.parinte) : null;
        var pr = !liv && c.proiect ? idx.element('proiect:' + c.proiect) : null;
        var ultim = (c.comentarii || []).slice(-1)[0];
        var fel = o ? 'Taskul tău, din observația lui ' + numeActor(idx, o.campuri.de) : liv ? 'Taskul tău, din livrabilul „' + liv.titlu + '”' : proces ? 'Taskul tău, din procesul „' + proces.titlu + '”' : pr ? 'Taskul tău, din proiectul „' + pr.titlu + '”' : 'Taskul tău';
        // cine aduce taskul: ultimul care a scris în el; la unul scris de program (ceasul), rolul activității lui
        var activ = activitateaTaskului(idx, e);
        var deLa = ultim && ultim.de !== 'sistem' ? ultim.de : o ? o.campuri.de : activ && activ.campuri.rol ? 'rol:' + activ.campuri.rol : c.creataDe;
        var fos = taskDeProcesFounderos(idx, e, acum);
        // 1.26: taskul unui caz fără ștafetă spune din ce caz vine („din cazul „…” · Comandă”), cu legătura spre caz
        var liber = caz && proces && faraStafeta(caz) ? { caz: caz, proces: proces } : null;
        if (liber) fel = 'din cazul „' + caz.titlu + '” · ' + proces.titlu;
        out.push({ element: e, grup: 'taskuri', cine: deLa, titlu: fos ? fos.titlu : e.titlu, vorba: ultim ? ultim.text : fos ? '' : (c.descriere || '').split('\n')[0], fel: fos ? fos.din : fel, din: liber, href: '#/task/' + e.id, buton: 'Deschide', cand: ziRelativa(c.termen, true, acum) });
      } else if (e.tip === 'proiect') {
        out.push({ element: e, grup: 'proiecte', cine: e.responsabil, titlu: e.titlu, vorba: c.obiectiv || '', fel: e.stare === 'propus' ? 'Proiectul tău, propus' : 'Proiectul tău', href: '#/proiect/' + e.id, buton: 'Deschide', cand: '' });
      }
    });
    teAsteapta(idx, omId).filter(function (x) { return !x.task.campuri.caz; }).forEach(function (x) {
      out.push({ element: x.task, grup: 'taskuri', cine: x.task.responsabil, titlu: x.task.titlu, vorba: '', fel: 'Te așteaptă: ' + x.de, href: '#/task/' + x.task.id, buton: 'Deschide', cand: ziRelativa(x.task.campuri.termen, true, acum) });
    });
    inlocuiriNevazute(idx, omId).forEach(function (x) {
      out.push({ element: x.element, grup: 'taskuri', cine: x.inlocuire.inlocuitDe, titlu: x.element.titlu, vorba: x.inlocuire.text, fel: 'O schimbare a ta, înlocuită', inlocuire: x.inlocuire, href: '#/' + (x.element.tip === 'livrabil' ? 'livrabil' : x.element.tip) + '/' + x.element.id, buton: 'Am văzut', cand: ziRelativa(x.inlocuire.la, false, acum) });
    });
    return out;
  }

  // Cele patru plăci ale primei pagini (vederea `placi`), peste aceleași cereri: observații, taskuri, livrabile, proiecte.
  function placi(lista) {
    var grupuri = [['observatii', 'de analizat'], ['taskuri', 'taskurile mele'], ['livrabile', 'livrabile'], ['proiecte', 'proiectele mele']];
    return grupuri.map(function (g) {
      var ale = lista.filter(function (x) { return x.grup === g[0]; });
      return { id: g[0], eticheta: g[1], numar: ale.length, cereri: ale, alarma: g[0] === 'observatii' && ale.length > 0 };
    });
  }

  // Sistemul Operațional pe grupuri: macroprocesele cu procesele lor, procesele fără macroproces, apoi grupul
  // „founderOS”, al proceselor despre program (§7). Fără codul macroprocesului: se recunoaște după nume (§3).
  function proceseOperational(idx) {
    var grupuri = [];
    idx.inst.vederi.operational.map(idx.element).filter(Boolean).forEach(function (r) {
      if (r.tip === 'macroproces') grupuri.push({ titlu: r.titlu, scop: r.campuri.scop, procese: idx.copii(r.cheie, 'proces'), founderos: false, macroproces: true, element: r });
    });
    var fara = idx.toate('proces').filter(function (p) { var x = idx.element(p.parinte); return (!x || x.tip !== 'macroproces') && p.campuri.grup !== 'founderos'; });
    if (fara.length) grupuri.push({ titlu: 'Fără macroproces', scop: '', procese: fara, founderos: false });
    var ale = idx.toate('proces').filter(function (p) { return p.campuri.grup === 'founderos'; });
    if (ale.length) grupuri.push({ titlu: 'founderOS', scop: 'Procesele care țin programul în stare. Rulează singure, nevăzute; afli de ele când se opresc.', procese: ale, founderos: true });
    return grupuri;
  }

  // ---------- Fluxul de valoare (2.37.0; hotărârea lui Liviu, 13 dec., macheta s; contractul 1.23) ----------
  // Macroprocesul fluxului de valoare: cel cu id-ul din șablon sau cu codul din metodologie.
  function esteFluxulDeValoare(m) { return !!m && (m.id === 'flux-de-valoare' || m.campuri.cod === 'MP01'); }

  // „Ești aici”: rolurile omului într-un proces (titular al rolului unei activități, sau al rolului responsabil) și dacă
  // răspunde el de proces. → { roluri: [numele rolurilor], raspunde }.
  function aiciInProces(idx, p, omId) {
    var roluri = [];
    var alLui = function (ref) {
      if (!ref) return false;
      if (ref === 'om:' + omId) return true;
      var r = /^rol:/.test(ref) ? idx.element(ref) : null;
      return !!r && titulariRolului(r).indexOf(omId) >= 0;
    };
    idx.toate('activitate').filter(function (a) { return a.id.split('/')[0] === p.id && a.campuri.rol; }).forEach(function (a) {
      var r = idx.element('rol:' + a.campuri.rol);
      if (r && titulariRolului(r).indexOf(omId) >= 0 && roluri.indexOf(numeRol(r)) < 0) roluri.push(numeRol(r));
    });
    var raspunde = alLui(p.responsabil);
    if (raspunde && /^rol:/.test(p.responsabil || '')) { var rr = idx.element(p.responsabil); if (rr && roluri.indexOf(numeRol(rr)) < 0) roluri.push(numeRol(rr)); }
    return { roluri: roluri, raspunde: raspunde, aici: roluri.length > 0 || raspunde };
  }

  // Pagina Sistemului Operațional, gata de desenat. Fluxurile întâi (fluxul de valoare primul): un macroproces cu
  // ordinea scrisă (`flux`, din contract) e desenat ca șir; fluxul de valoare fără ordine rămâne harta de azi, cu un
  // rând că ordinea nu e scrisă încă. Când măcar un macroproces are ordine, celelalte devin „Ce sprijină fluxul”
  // (benzi cu cutii mici); altfel rămân ca azi. „Fără macroproces” și „founderOS”, neschimbate. Nimic nu se deduce aici.
  // → { fluxuri: [{ grup, flux | null, procese, deoparte, predari, nepotriviri, marci, esti }], sprijin: [grup],
  //     restul: [grup] (ca azi), cuFlux }
  function sistemOperational(idx, omId) {
    var grupuri = proceseOperational(idx);
    var mps = grupuri.filter(function (g) { return g.macroproces; });
    var cuFlux = mps.some(function (g) { return !!g.element.campuri.flux; });
    var fdv = mps.filter(function (g) { return esteFluxulDeValoare(g.element); })[0] || null;
    var principale = mps.filter(function (g) { return g === fdv || !!g.element.campuri.flux; });
    principale.sort(function (a, b) { return (b === fdv) - (a === fdv); });
    var procesDin = function (k) { return idx.element(k); };
    var fluxuri = principale.map(function (g) {
      var f = g.element.campuri.flux;
      if (!f) return { grup: g, flux: null };
      var procese = f.procese.map(procesDin).filter(Boolean);
      var deoparte = f.deoparte.map(procesDin).filter(Boolean);
      var marci = {};
      var nep = f.nepotriviri.map(function (n) {
        var p = n.proces ? procesDin(n.proces) : null;
        if (p) marci[p.id] = marci[p.id] ? marci[p.id] + ' ' + n.text : n.text;
        return { proces: p, titlu: p ? p.titlu : 'Lista fluxului', text: n.text, fel: n.fel };
      });
      var predari = f.predari.map(function (x) {
        var de = procesDin(x.de); var la = procesDin(x.la);
        // 2.43.0: și obiectul, ca sertarul cilindrului să-i spună starea și să ducă la pagina lui
        return { de: de ? de.id : '', la: la ? la.id : '', titlu: x.titlu, obiect: x.obiect, tip: (de ? de.titlu : '') + ' predă „' + x.obiect.text + '”; ' + (la ? la.titlu : '') + ' pornește din el.' };
      });
      var toate = procese.concat(deoparte);
      var aici = {};
      var roluri = [];
      toate.forEach(function (p) {
        var a = aiciInProces(idx, p, omId);
        if (a.aici) aici[p.id] = true;
        a.roluri.forEach(function (r) { if (roluri.indexOf(r) < 0) roluri.push(r); });
      });
      var m = g.element;
      var raspunde = m.responsabil === 'om:' + omId || (/^rol:/.test(m.responsabil || '') && titulariRolului(idx.element(m.responsabil)).indexOf(omId) >= 0);
      return { grup: g, flux: f, procese: procese, deoparte: deoparte, predari: predari, nepotriviri: nep, marci: marci,
        esti: { procese: Object.keys(aici), din: toate.length, roluri: roluri, raspunde: raspunde } };
    });
    var sprijin = cuFlux ? mps.filter(function (g) { return principale.indexOf(g) < 0; }) : [];
    var restul = grupuri.filter(function (g) { return principale.indexOf(g) < 0 && sprijin.indexOf(g) < 0; });
    return { fluxuri: fluxuri, sprijin: sprijin, restul: restul, cuFlux: cuFlux };
  }

  // Ordinea bucăților paginii (hotărârea arhitectului, 13 dec., după raportul 162). Cu măcar un flux: desenul sus, ca în
  // macheta aleasă de Liviu, iar obiectele și „Adu o diagramă” jos, ultimele; ciornele omului (care lucrează sau îi
  // așteaptă hotărârea) rămân sus, sub frază. Fără niciun flux: ca înainte, ca nimic să nu se mute până nu există flux.
  function ordineaOperational(cuFlux) {
    return cuFlux ? ['cap', 'ciorne', 'fluxuri', 'sprijin', 'restul', 'obiecte', 'diagrama'] : ['cap', 'obiecte', 'diagrama', 'ciorne', 'fluxuri', 'sprijin', 'restul'];
  }

  // Fraza „Ești aici” de sub titlul fluxului, pentru omul de la calculator (`nume`, prenumele lui).
  function frazaEstiAici(esti, nume, areSprijin) {
    var n = esti.procese.length;
    if (n) return { tare: 'Ești aici, ' + nume + ':', rest: ' în ' + (n === 1 ? 'un proces' : n + ' procese') + ' din ' + esti.din + (esti.roluri.length ? ', ca ' + esti.roluri.join(' și ') : '') + (esti.raspunde ? '; și răspunzi de tot fluxul' : '') + '.' };
    return { tare: nume + ',', rest: esti.raspunde ? ' nu lucrezi în niciun proces al fluxului, dar răspunzi de el.' : areSprijin ? ' nu lucrezi în fluxul de valoare: locul tău e mai jos, în sprijin.' : ' nu lucrezi încă în niciun proces al fluxului.' };
  }

  // Ultima rulare autonomă a unui proces (rulările vin cele mai noi întâi).
  function ultimaRulare(inst, procesId) { return (inst.rulari || []).filter(function (r) { return r.proces === procesId; })[0] || null; }

  // Ce s-a schimbat la un element al modelului (la un proces, și la activitățile lui), din istoric.
  function schimbarileElementului(inst, cheie) {
    var proces = /^proces:/.test(cheie) ? cheie.slice(7) : null;
    return (inst.schimbari || []).filter(function (s) {
      return s.elemente.some(function (k) { return k === cheie || (proces && k.indexOf('activitate:' + proces + '/') === 0); });
    });
  }

  // Observațiile închise cu „schimbarea modelului” (urmarea `ajustare`) despre un proces sau activitățile lui.
  function cereriObservatiei(idx, cheie) {
    var proces = /^proces:/.test(cheie) ? cheie.slice(7) : null;
    return idx.toate('observatie').filter(function (o) {
      var d = String(o.campuri.despre || '');
      return o.campuri.urmare === 'ajustare' && (d === cheie || (proces && d.indexOf('activitate:' + proces + '/') === 0));
    });
  }

  // Livrabilele unui proiect și câte sunt acceptate (fără cele anulate).
  function progresProiect(idx, p) {
    var toate = idx.toate('livrabil').filter(function (l) { return l.stare !== 'anulat' && proiectulLui(idx, l) === p; });
    return { total: toate.length, acceptate: toate.filter(function (l) { return l.stare === 'acceptat'; }).length, livrabile: toate };
  }

  // Un rol al lui founderOS însuși: toate activitățile lui sunt în procese despre founderOS.
  function rolDespreFounderos(idx, rolId) {
    var a = idx.toate('activitate').filter(function (x) { return x.campuri.rol === rolId; });
    return a.length > 0 && a.every(function (x) { var p = idx.element('proces:' + x.id.split('/')[0]); return p && p.campuri.grup === 'founderos'; });
  }

  // Cine poate primi un task sau un livrabil din aplicație: oamenii (membrii founderOS) și rolurile cu agent.
  function responsabiliOameni(idx) {
    return idx.inst.actori.filter(function (a) { return a.tip === 'om' || (a.tip === 'rol' && rolCuAgent(idx, a.id)); })
      .map(function (a) { return { ref: a.ref, text: a.tip === 'rol' ? cuAgentul(a.nume) + ' (asistentul rolului ' + (a.titlu || a.id) + ')' : a.nume }; });
  }

  // Procesele și activitățile modelului, pentru „Ce se schimbă în model?” la închiderea unui proiect.
  function elementeDeModel(idx) {
    var out = [];
    idx.toate('proces').forEach(function (p) {
      out.push({ cheie: p.cheie, text: 'Procesul „' + p.titlu + '”' });
      idx.toate('activitate').filter(function (a) { return a.id.split('/')[0] === p.id; }).forEach(function (a) { out.push({ cheie: a.cheie, text: '  activitatea „' + a.titlu + '” (' + p.titlu + ')' }); });
    });
    return out;
  }

  // ---------- Diagrama procesului (contractul 1.5) ----------

  // Unde duce ieșirea `e` a deciziei activității `a`, în cuvinte (ca în Zona de lucru).
  function undeDuce(idx, a, e) {
    if (e.duce === 'hotarare') return e.spune;
    var p = idx.element('proces:' + String(a.id).split('/')[0]);
    // 1.28: la altă decizie, întrebarea ei
    if (e.duce === 'decizie') return 'decizia „' + ((e.decizie && e.decizie.intrebare) || '?') + '”';
    if (e.duce === 'mai-departe') {
      var princ = p ? idx.copii(p.cheie, 'activitate') : [];
      var i = princ.map(function (x) { return x.cheie; }).indexOf(a.cheie);
      var urm = i >= 0 ? princ[i + 1] : null;
      // 1.29: într-un subproces, „mai departe” e activitatea următoare din el, apoi capătul lui
      var s0 = String(a.parinte || '').indexOf('subproces:') === 0 ? idx.element(a.parinte) : null;
      if (s0) {
        var ale = idx.copii(s0.cheie, 'activitate');
        var j = ale.map(function (x) { return x.cheie; }).indexOf(a.cheie);
        var sfS = ((p && p.campuri.sfarsituri) || []).filter(function (x) { return x.id === s0.campuri.sfarsit; })[0];
        if (ale[j + 1]) urm = ale[j + 1];
        else if (s0.campuri.sfarsit) return 'cazul se închide: ' + (sfS ? sfS.titlu : s0.campuri.sfarsit);
        else if (s0.campuri.apoi) urm = idx.element(s0.campuri.apoi);
        else return 'mai departe, de unde a plecat subprocesul';
      }
      // 1.30: după activitatea asta se cheamă de fiecare dată un proces
      var ch = s0 ? null : chematulDupa(idx, a);
      if (ch) return chematText(idx, ch);
      return urm ? 'mai departe, la „' + urm.titlu + '”' : 'mai departe: cazul se încheie cu rezultatul procesului';
    }
    if (e.duce === 'cheama') {
      var x = ((p && p.campuri.proceseChemate) || []).filter(function (y) { return y.id === e.cheama; })[0];
      return x ? chematText(idx, x) : 'alt proces';
    }
    if (e.duce === 'subproces') {
      var s = e.subproces ? idx.element(e.subproces) : null;
      return s ? 'ramura „' + (numeSubproces(s) || s.campuri.cand || s.titlu) + '”' : 'o ramură';
    }
    if (e.duce === 'sfarsit') {
      var sf = p ? (p.campuri.sfarsituri || []).filter(function (x) { return x.id === e.sfarsit; })[0] : null;
      return 'cazul se închide: ' + (sf ? sf.titlu : e.sfarsit || 'sfârșit');
    }
    if (e.duce === 'proces') {
      var q = e.proces ? idx.element(e.proces) : null;
      return 'cazul trece în procesul „' + (q ? q.titlu : String(e.proces || '').replace(/^proces:/, '')) + '”';
    }
    return 'nu se știe unde (ieșirea nu se citește)';
  }

  // Observațiile deschise despre activitățile unui proces: { <id activitate>: număr } (punctul de pe diagramă).
  function observatiiPeActivitati(idx, procesId) {
    var out = {};
    idx.toate('observatie').forEach(function (o) {
      var d = String(o.campuri.despre || '');
      if (o.stare === 'inchisa' || d.indexOf('activitate:' + procesId + '/') !== 0) return;
      var id = d.split('/').slice(-1)[0];
      out[id] = (out[id] || 0) + 1;
    });
    return out;
  }

  // „nou” și „schimbat” pe diagramă: ce a atins ultima schimbare a procesului (activitățile lui), din istoricul Git din
  // instantaneu; „nou” când fișierul a apărut atunci. { 'a:<id>': { fel, subiect, cine, la } }.
  function marciProcesului(inst, procesId) {
    var al = function (k) { return k === 'proces:' + procesId || k.indexOf('activitate:' + procesId + '/') === 0; };
    var s = (inst.schimbari || []).filter(function (x) { return x.elemente.some(al); })[0];
    var out = {};
    if (!s) return out;
    s.elemente.filter(function (k) { return k.indexOf('activitate:' + procesId + '/') === 0; }).forEach(function (k) {
      out['a:' + k.split('/').slice(-1)[0]] = { fel: (s.noi || []).indexOf(k) >= 0 ? 'nou' : 'schimbat', subiect: s.subiect, cine: s.cine, la: s.la, commit: s.commit };
    });
    return out;
  }

  // Un rând al locului personal în „Activitatea mea” (rândurile din `nucleu/activitate.js`, `randurile`): felul lui,
  // pagina lui, bifa „Gata” (`task.incheie`) doar la task și ce stă în dreapta: la task durata, altfel eticheta stării.
  // Incidentul (Liviu, 24 nov.): observațiile din Jurnalul personal apăreau ca taskuri, cu bifa care încheia un task.
  // `azi`: ziua locală (AAAA-LL-ZZ); „întârziat” doar la un task cu ziua de lucru trecută.
  function randulPersonal(x, azi) {
    var task = x.tip === 'task';
    return {
      fel: x.tip,
      pagina: x.pagina || '#/' + x.tip + '/' + x.id,
      bifa: task,
      stare: !task && x.eticheta ? { text: x.eticheta, cere: ['de acceptat', 'de analizat'].indexOf(x.eticheta) >= 0 } : null,
      durataMin: task && x.durataMin ? x.durataMin : null,
      intarziat: !!(task && x.ziLucru && azi && x.ziLucru < azi),
    };
  }

  // ---------- Nivelul 2, restul (raportul 120): grupele Sistemului de Creștere, Rolurile pe oameni, omul ----------

  // Sistemul de Creștere pe grupe (§13; §19, 45; S55, S64): strategiile, fiecare cu proiectele ei (din legătura
  // proiectului, nu scrise în strategie); „Fără strategie”, proiectele fără ea; „Fără proiect”, taskurile deschise care
  // nu țin nici de un proiect, nici de un caz; „De lămurit”, proiectele deschise fără strategie (nu opresc nimic).
  // → { strategii: [{ strategie, proiecte }], faraStrategie, faraProiect, deLamurit }
  function grupeleCresterii(idx) {
    var proiecte = idx.toate('proiect');
    var faraStrategie = proiecte.filter(function (p) { return !/^strategie:/.test(String(p.parinte || '')); });
    return {
      strategii: idx.toate('strategie').map(function (s) { return { strategie: s, proiecte: idx.copii(s.cheie, 'proiect') }; }),
      faraStrategie: faraStrategie,
      faraProiect: idx.toate('task').filter(function (t) { return deschis(t) && !t.parinte && !t.campuri.caz && !t.campuri.cos; }),
      deLamurit: faraStrategie.filter(function (p) { return p.stare === 'propus' || p.stare === 'activ'; }),
    };
  }
  // Elementele strategiei (metodologia 1.4, §7), în ordinea paginii, fiecare cu textul lui sau null când lipsește:
  // responsabilul, „De ce”, direcția, obiectivul (cu măsura, ținta și orizontul), revizuirea și starea.
  var REVIZUIRE = { lunar: 'o dată pe lună', trimestrial: 'la trei luni', semestrial: 'la șase luni', anual: 'o dată pe an' };
  function elementeleStrategiei(idx, s) {
    var c = s.campuri || {};
    var obiectiv = c.obiectiv ? c.obiectiv + (c.masura || c.tinta ? ' · ' + [c.masura, c.tinta].filter(Boolean).join(': ') : '') + (c.orizont ? ', până la ' + zi(c.orizont) : '') : null;
    return [
      { id: 'responsabil', titlu: 'Responsabilul', text: s.responsabil ? numeResponsabil(idx, s.responsabil) : null },
      { id: 'deCe', titlu: 'De ce', text: c.deCe || null },
      { id: 'directia', titlu: 'Direcția', text: c.directia || c.descriere || null },
      { id: 'obiectiv', titlu: 'Obiectivul', text: obiectiv },
      { id: 'revizuire', titlu: 'Revizuirea', text: c.revizuire ? REVIZUIRE[c.revizuire] || c.revizuire : null },
      { id: 'stare', titlu: 'Starea', text: s.stare ? stare(s) : null },
    ];
  }

  // Rolurile organizației, fără rolurile personale (agenții personali nu apar în Rolurile organizației, §13).
  function rolurileOrganizatiei(idx) { return idx.toate('rol').filter(function (r) { return !/^personal-/.test(r.id); }); }
  // „Pe oameni” (§13; §19, 59; S68): fiecare om al locului, cu rolurile în care e titular, în ordinea din `membri.yaml`.
  function rolurilePeOameni(idx) {
    var roluri = rolurileOrganizatiei(idx);
    return idx.inst.actori.filter(function (a) { return a.tip === 'om'; }).map(function (a) {
      return { om: a, roluri: roluri.filter(function (r) { return titulariRolului(r).indexOf(a.id) >= 0; }) };
    });
  }
  // Procesele de care răspunde un rol (`responsabil: rol:<id>`), fără cele despre founderOS.
  function proceseleDeCareRaspunde(idx, ref) {
    return idx.toate('proces').filter(function (p) { return p.responsabil === ref && p.campuri.grup !== 'founderos'; });
  }
  // Pagina omului în organizație (§13; S68): de ce răspunde (organizația, macroprocesele, procesele, strategiile,
  // proiectele și livrabilele deschise; ale lui sau ale unui rol în care e titular, cu `prin`) și ce îl așteaptă
  // (observațiile de care se ocupă, taskurile lui deschise). `respOrg`: cine răspunde de organizație („om:<id>”).
  function omulInOrganizatie(idx, omId, respOrg) {
    var eu = 'om:' + omId;
    var roluri = rolurileOrganizatiei(idx).filter(function (r) { return titulariRolului(r).indexOf(omId) >= 0; });
    var prin = function (ref) { if (ref === eu) return null; var r = roluri.filter(function (x) { return 'rol:' + x.id === ref; })[0]; return r || undefined; };
    var raspunde = [];
    if (respOrg === eu) raspunde.push({ element: idx.inst.elemente[0], prin: null });
    var DESCHISE = { proiect: ['propus', 'activ'], livrabil: ['de_facut', 'in_lucru', 'de_acceptat'], strategie: ['activa', 'pauza', null] };
    ['macroproces', 'proces', 'strategie', 'proiect', 'livrabil'].forEach(function (tip) {
      idx.toate(tip).forEach(function (e) {
        var p = prin(e.responsabil);
        if (p === undefined || (tip === 'proces' && e.campuri.grup === 'founderos')) return;
        if (DESCHISE[tip] && DESCHISE[tip].indexOf(e.stare) < 0) return;
        raspunde.push({ element: e, prin: p });
      });
    });
    return {
      roluri: roluri, raspunde: raspunde,
      observatii: idx.toate('observatie').filter(function (o) { return o.stare !== 'inchisa' && (o.campuri.seOcupa || []).indexOf(eu) >= 0; }),
      taskuri: idx.toate('task').filter(function (t) { return t.responsabil === eu && deschis(t) && !t.campuri.cos; }),
    };
  }

  // Modelul pe care rulează singur un agent (contractul 1.21, `modelRulare`; hotărârea lui Liviu, 1 dec.: „la fiecare
  // agent modelul”), pe limba omului, pentru rândul „Cât costă”: { scurt: „rulează singur pe Sonnet”, din, cum } sau null.
  var DIN_MODEL = { fisa: 'ales în fișa asistentului', organizatie: 'ales de organizație, pentru toți asistenții ei', program: 'al programului: „cel ieftin”, ca lucrul fără om să nu meargă pe modelul cel mai scump' };
  function modelulRularii(r) {
    var m = r && r.campuri ? r.campuri.modelRulare : null;
    if (!m) return null;
    return { scurt: 'rulează singur pe ' + m.nume, nume: m.nume, din: DIN_MODEL[m.din] || m.din,
      cum: 'Se schimbă spunându-i asistentului, în chat, sau în fișa lui, la rândul „model:”. Un proces își poate alege modelul lui.' };
  }

  // ---------- Legăturile (7 dec.; macheta o, varianta A, aleasă de Liviu) ----------
  // Din `GET /server/legaturi` (nucleu/legaturi.js), ce scrie sub om și în panoul „Legăturile”: ușile, WhatsApp,
  // conectorii din cont, loginul Claude Code, ceasul și salvarea. Cât merg toate, un rând gri; când ceva s-a oprit, portocaliu, cu ce.

  var ZILE_SAPT = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
  var doiC = function (n) { return (n < 10 ? '0' : '') + n; };
  // „azi, la 9:10”, „azi-noapte, la 0:29”, „ieri, la 22:05”, „sâmbătă, la 0:29” (în ultima săptămână), „5 dec., la 0:29”.
  // `scurt`: fără „la” („sâmbătă, 0:29”), pentru rândul de sub om.
  function momentul(la, acum, scurt) {
    var d = new Date(la);
    if (!la || isNaN(d.getTime())) return '';
    var a = acum ? new Date(acum) : new Date();
    var z = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    var n = Math.round((z(a) - z(d)) / 86400000);
    var ziua = n === 0 ? (d.getHours() < 6 ? 'azi-noapte' : 'azi') : n === 1 ? 'ieri' : n > 1 && n < 7 ? ZILE_SAPT[d.getDay()]
      : d.getDate() + ' ' + LUNI[d.getMonth()] + (d.getFullYear() !== a.getFullYear() ? ' ' + d.getFullYear() : '');
    return ziua + (scurt ? ', ' : ', la ') + d.getHours() + ':' + doiC(d.getMinutes());
  }
  // „acum 20 de minute”, „acum o oră”, „acum 3 ore”
  function inUrma(ms) {
    if (!(ms >= 0)) return '';
    var m = Math.floor(ms / 60000);
    if (m < 1) return 'acum câteva secunde';
    if (m < 60) return 'acum ' + (m === 1 ? 'un minut' : m < 20 ? m + ' minute' : m + ' de minute');
    var o = Math.floor(m / 60);
    return 'acum ' + (o === 1 ? 'o oră' : o < 20 ? o + ' ore' : o + ' de ore');
  }

  function randUsa(x, acum) {
    var r = { id: x.id, nume: x.nume, rol: 'ușa ta: răspunde când le scrii asistenților', rau: !x.bine, actiune: x.bine ? null : { fel: 'porneste', id: x.id, text: 'Pornește ușa', comanda: x.comanda } };
    if (x.bine) {
      r.cum = 'Merge din ' + momentul(x.deCand, acum) + '.';
      if (x.reporniri) r.deCe = 'Căzută ' + momentul(x.reporniri.cazutaLa, acum) + '; ceasul a repornit-o ' + momentul(x.reporniri.la, acum) + '.';
      return r;
    }
    if (x.niciodata) { r.cum = 'N-a pornit încă de la instalare; mesajele către asistenți așteaptă.'; r.semn = x.nume + ': ușa n-a pornit'; return r; }
    r.semn = x.nume + ': ușa e oprită din ' + momentul(x.deCand, acum, true);
    if (x.deOm) { r.cum = 'Oprită de tine ' + momentul(x.deCand, acum) + '. Mesajele de atunci așteaptă; ceasul n-o pornește singur.'; return r; }
    r.cum = 'Oprită din ' + momentul(x.deCand, acum) + '. Mesajele de atunci așteaptă și le ia când pornește.';
    if (x.reporniri && x.reporniri.n >= x.reporniri.max) r.deCe = 'Ceasul a repornit-o de ' + x.reporniri.n + ' ori azi și a căzut din nou, deci n-o mai pornește singur până mâine. ' + (x.motiv ? 'Ultima dată: ' + x.motiv + '.' : '');
    else r.deCe = (x.motiv ? x.motiv.charAt(0).toUpperCase() + x.motiv.slice(1) + '. ' : '') + 'Ceasul o repornește singur la bătaia următoare; poți și acum.';
    return r;
  }
  function randWhatsapp(x, acum) {
    var r = { id: x.id, nume: 'WhatsApp', rol: 'al doilea dispozitiv, pe acest calculator', rau: !x.bine };
    if (x.bine) { r.cum = x.sincronizare && x.sincronizare.la ? 'Asociat; arhiva adusă ultima dată ' + momentul(x.sincronizare.la, acum) + '.' : 'Asociat.'; return r; }
    r.semn = 'WhatsApp: neasociat';
    r.cum = x.niciodata ? 'Neasociat încă pe acest calculator.' : 'Neasociat din ' + momentul(x.deCand, acum) + ': WhatsApp a închis legătura cu acest calculator. Până o refaci, asistentul personal nu citește și nu trimite pe WhatsApp.';
    // un conector mai vechi de 1.2.7 nu-și declară reconectarea: comanda de copiat, ca înainte
    if (!x.reconectare) {
      r.actiune = { fel: 'comanda', text: 'Asociază din nou', comanda: x.comanda };
      r.deCe = 'Rulezi comanda în PowerShell: se deschide Chrome cu un cod, pe care îl scanezi din telefon, la WhatsApp → Dispozitive asociate.';
      return r;
    }
    var a = x.asociere;
    var telefonul = 'Pe telefon: WhatsApp → Dispozitive asociate → Asociază un dispozitiv și scanezi codul. Aștepți să apară lista conversațiilor, apoi închizi fereastra.';
    if (a && a.stare === 'in_curs') {
      r.semn = 'WhatsApp: se asociază';
      r.cum = 'Fereastra Chrome cu codul e deschisă pe calculator din ' + momentul(a.inceput, acum) + '.';
      r.deCe = telefonul + ' Rândul se face verde.';
      return r;
    }
    r.actiune = {
      fel: 'reconecteaza', id: x.id, text: 'Asociază', comanda: x.comanda,
      spune: 'S-a deschis pe calculator fereastra Chrome cu codul. ' + telefonul,
      deja: 'Fereastra Chrome cu codul e deja deschisă pe calculator.',
    };
    // o încercare pornită după ce WhatsApp a închis legătura și încheiată fără asociere
    if (a && a.stare !== 'asociat' && (x.niciodata || !x.deCand || a.inceput >= x.deCand)) {
      r.cum = 'Asocierea pornită ' + momentul(a.inceput, acum) + (a.stare === 'eroare' && a.mesaj
        ? ' n-a mers: ' + a.mesaj + '.'
        : ' nu s-a prins: fereastra s-a închis înainte de scanare sau înainte să apară lista conversațiilor.') + ' Până o refaci, asistentul personal nu citește și nu trimite pe WhatsApp.';
    }
    r.deCe = 'Se deschide pe calculator o fereastră Chrome cu un cod, și când te uiți la aplicație de pe telefon. ' + telefonul;
    return r;
  }
  // Un conector propriu legat cu acordul omului la serviciu (Gmail secundar, 7 dec.): „Legat · adresa” sau „De
  // reconectat”, cu „Reconectează”, care deschide din nou pagina serviciului (pe acest calculator).
  function randAutorizare(x, acum) {
    var r = { id: x.id, nume: x.nume, rol: x.cont ? x.cont : 'al doilea cont', rau: !x.bine };
    if (x.bine) { r.cum = 'Legat' + (x.cont ? ' · ' + x.cont : '') + (x.ultima ? '; ultima citire ' + momentul(x.ultima, acum) + '.' : '.'); return r; }
    // legat, dar Google așteaptă acordul omului (cerut într-o rulare de dimineață sau de seară): fără buton, se dă din chat
    if (x.acord) { r.semn = x.nume + ': așteaptă acordul tău'; r.cum = 'Google așteaptă acordul tău pentru citire: deschide un chat și cere asistentului personal o căutare în Gmail-ul secundar.'; r.deCe = 'În formularul Google alegi „Always allow this tool”, ca asistentul personal să citească și în rutina „Emailul secundar”, care rulează fără tine.'; return r; }
    r.actiune = {
      fel: 'reconecteaza', id: x.id, text: x.niciodata ? 'Leagă' : 'Reconectează', comanda: x.comanda,
      spune: 'Se deschide pagina Google în browser: alegi contul și accepți accesul.', deja: 'Pagina Google e deja deschisă în browser: alegi contul și accepți accesul.',
    };
    if (x.niciodata) { r.semn = x.nume + ': nelegat'; r.cum = 'Instalat, dar nelegat încă: asistentul personal nu-l vede.'; r.deCe = 'Se deschide pagina Google: alegi contul și accepți accesul.'; return r; }
    r.semn = x.nume + ': de reconectat';
    r.cum = 'De reconectat' + (x.deCand ? ' din ' + momentul(x.deCand, acum) : '') + ': Google nu mai primește accesul dat (parola schimbată sau accesul retras). Până îl reconectezi, asistentul personal nu-l citește.';
    r.deCe = 'Se deschide pagina Google: alegi contul' + (x.cont ? ' ' + x.cont : '') + ' și accepți din nou accesul.';
    return r;
  }
  // Un conector din contul Claude (8 dec.): starea vine din Claude Code (`claude mcp list`, verificat cel mult o dată pe
  // oră, sau din prima sesiune pornită de program). „De reconectat” când contul cere din nou acordul omului; „nu se
  // poate verifica” când programul n-a aflat încă nimic. Un server mai vechi, fără `stare`, înseamnă legat.
  function randCont(x, acum) {
    var r = { id: x.id, nume: x.nume, rol: 'în contul Claude', rau: false, cont: true };
    if (x.stare === 'de_reconectat') {
      r.rau = true;
      r.semn = x.nume + ': de reconectat';
      r.cum = 'De reconectat: contul Claude cere din nou acordul tău pentru ' + x.nume + '. Până îl reconectezi, asistentul personal nu-l folosește.';
      r.deCe = 'În aplicația Claude: Setări → Conectori, apoi „Connect” la ' + x.nume + '.';
      return r;
    }
    if (x.stare === 'nu_stiu') { r.cum = 'Nu se poate verifica de aici încă.'; r.deCe = 'Programul întreabă Claude Code cel mult o dată pe oră; dacă asistentul personal îl folosește în chat, merge.'; return r; }
    r.cum = 'Legat' + (x.verificat ? '; verificat ' + momentul(x.verificat, acum) + '.' : '.');
    return r;
  }
  // „Adei”, „lui Matei”, „asistentului de sistem”; fără nume, „asistentului”
  function alCui(n) {
    n = String(n || '').trim();
    if (!n) return 'asistentului';
    if (/^(asistentul|agentul)\s/i.test(n)) return n.replace(/^(asistentul|agentul)/i, 'asistentului');
    return /a$/i.test(n) ? n.slice(0, -1) + 'ei' : 'lui ' + n;
  }
  var lista = function (a) { return a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' și ' + a[a.length - 1]; };
  // Ceasul în cloud (9 dec.; §8, „Ceasul în cloud”; macheta „ceasul-in-cloud”): rândul „Ceasul” rămâne unul, cu
  // rezumatul; locurile omului se desfac la un clic pe el (`locuri`), iar un ceas din cloud tăcut se arată desfăcut.
  // Fără niciun loc în cloud, rândul e cel de până acum, plus „Și cu calculatorul închis?” (`laCerere`). Pornirea o face
  // agentul omului, în chat (`spune`); oprirea, la fel: o propoziție de spus în chat (`opreste`; §19, 129).
  var CEAS_AMANDOUA = 'în amândouă';
  function randCeas(x, acum, o) {
    var r = randCeasCalculator(x, acum);
    var locuri = x.locuri || [];
    var cloud = locuri.filter(function (l) { return l.cloud; });
    var cui = alCui(o && o.asistent);
    var deSpus = function (l) { return 'Pornește ceasul în cloud pentru ' + (l.personal ? 'locul meu personal' : l.nume); };
    var numeScurt = function (l) { return l.personal ? 'locul tău personal' : l.nume; };
    var peCalc = x.aici ? 'pe acest calculator' : x.ales ? 'pe calculatorul „' + x.ales + '”' : null;
    // sub un loc: „ultima bătaie acum 20 de minute” (pe calculator) sau „aici acum 20 de minute” (în amândouă)
    var bateAici = x.aici && x.ultima && !x.mod ? inUrma(acum - Date.parse(x.ultima)) : null;
    var calcCand = { singur: bateAici ? 'ultima bătaie ' + bateAici : peCalc || 'niciun calculator ales pentru ceas', alaturi: bateAici ? 'aici ' + bateAici : peCalc || 'niciun calculator ales' };
    if (!cloud.length) {
      if (locuri.length) {
        // în ce cont bate (10 dec., §8 „Gazda și conturile”): locul personal, pe contul omului; o organizație, în contul
        // care ține ceasul ei (contul comun sau al organizației)
        var orgs = locuri.some(function (l) { return !l.personal; }), pers = locuri.some(function (l) { return l.personal; });
        var cont = !orgs ? 'Ceasul poate bate și în cloud, pe contul tău Claude: procesele pornesc la ora lor și cu calculatorul închis.'
          : !pers ? 'Ceasul poate bate și în cloud, în contul care ține ceasul organizației: procesele pornesc la ora lor și cu calculatorul închis.'
          : 'Ceasul poate bate și în cloud: procesele pornesc la ora lor și cu calculatorul închis. Locul tău personal bate pe contul tău Claude; o organizație, în contul care ține ceasul ei.';
        r.laCerere = { titlu: 'Și cu calculatorul închis?', text: cont + ' Ce cere calculatorul, ca WhatsApp, rămâne aici.',
          spune: locuri.map(function (l) { return { cui: cui, ce: deSpus(l) }; }) };
      }
      return r;
    }
    var cere = [];
    cloud.forEach(function (l) { (l.cere || []).forEach(function (c) { if (cere.indexOf(c) < 0) cere.push(c); }); });
    var rest = locuri.filter(function (l) { return !l.cloud; });
    var tacute = cloud.filter(function (l) { return l.tacut; });
    r.rau = !x.bine;
    r.locuri = locuri.map(function (l) { return locCeas(l, { acum: acum, cui: cui, deSpus: deSpus, numeScurt: numeScurt, calcCand: calcCand, faraCalc: !x.ales }); });
    r.locuriDeschise = tacute.length > 0;
    if (tacute.length) {
      var prima = tacute.map(function (l) { return l.ultimaCloud; }).sort()[0];
      r.semn = 'Ceasul din cloud a tăcut';
      r.cum = 'Ceasul din cloud a tăcut la ' + lista(tacute.map(numeScurt)) + ': n-a mai bătut din ' + momentul(prima, acum) + '.';
      delete r.deCe; delete r.actiune;
      return r;
    }
    // calculatorul încă are de bătut (un loc fără cloud sau ce cere calculator) și nu bate: ca înainte, spus pe calculator
    if (r.rau) {
      if (r.semn === 'Ceasul nu bate') r.semn = 'Ceasul de pe calculator nu bate';
      if (!x.ales) r.cum = 'Niciun calculator nu e ales pentru ceas: ' + (rest.length ? 'procesele din ' + lista(rest.map(numeScurt)) + ' nu pornesc singure.' : 'ce cere ' + lista(cere) + ' nu rulează.');
      return r;
    }
    delete r.deCe; delete r.actiune;
    if (!rest.length) r.cum = 'Bate în cloud' + (locuri.length > 1 ? ' pentru toate locurile tale' : '') + (cere.length && peCalc ? ' și ' + peCalc + ': cloudul ia ce poate, calculatorul ce cere ' + lista(cere) : '') + '.';
    else r.cum = 'Bate în cloud pentru ' + lista(cloud.map(numeScurt)) + ' și ' + (peCalc || 'pe calculator') + ' pentru ' + (rest.length === 1 ? numeScurt(rest[0]) : 'celelalte') + '.';
    return r;
  }
  // Antetul panoului „Legăturile” (10 dec.): fără niciun loc în cloud, textul de până acum, întocmai; cu măcar unul, al
  // doilea rând spune unde bate ceasul, cu vorbele rezumatului de sub „Ceasul”.
  var ANTET = 'Ce ține founderOS legat de lumea ta, pe acest calculator. Programul le verifică singur, fără model.';
  function antetLegaturi(x) {
    var locuri = (x && x.locuri) || [];
    var cloud = locuri.filter(function (l) { return l.cloud; });
    if (!cloud.length) return ANTET;
    var rest = locuri.filter(function (l) { return !l.cloud; });
    var cere = [];
    cloud.forEach(function (l) { (l.cere || []).forEach(function (c) { if (cere.indexOf(c) < 0) cere.push(c); }); });
    var numeScurt = function (l) { return l.personal ? 'locul tău personal' : l.nume; };
    var peCalc = x.aici ? 'pe acest calculator' : x.ales ? 'pe calculatorul „' + x.ales + '”' : 'pe calculator';
    var unde = !rest.length
      ? 'Ceasul bate în cloud' + (locuri.length > 1 ? ' pentru toate locurile tale' : '') + (cere.length ? ' și ' + peCalc + ' pentru ce cere ' + lista(cere) : '')
      : 'Ceasul bate în cloud pentru ' + lista(cloud.map(numeScurt)) + ' și ' + peCalc + ' pentru ' + (rest.length === 1 ? numeScurt(rest[0]) : 'celelalte');
    return 'Ce ține founderOS legat de lumea ta. ' + unde + '. Programul le verifică singur, fără model.';
  }
  // Un loc sub „Ceasul”: { id, nume, unde, cand, asteapta?, rau, deschis, texte, spune?, opreste?: { cui, ce, langa } }
  function locCeas(l, c) {
    var y = { id: l.id, nume: l.personal ? 'Locul tău personal' : l.nume, personal: !!l.personal, rau: false, deschis: false, texte: [] };
    // oprirea se cere în chat, ca pornirea (§19, 129): agentul rulează `ceas.js ceas --cloud nu`, care trimite pe loc
    var opreste = { cui: c.cui, ce: 'Oprește ceasul din cloud pentru ' + (l.personal ? 'locul meu personal' : l.nume), langa: c.faraCalc ? 'După oprire, ceasul acestui loc nu mai bate nicăieri, până alegi un calculator.' : null };
    if (!l.cloud) {
      y.unde = 'pe calculator';
      y.cand = c.calcCand.singur;
      y.texte.push('Ceasul ar bate și în cloud pentru ' + c.numeScurt(l) + ', ca procesele să pornească și cu calculatorul închis.');
      y.spune = { cui: c.cui, ce: c.deSpus(l) };
      // fără cloud, pașii care așteaptă calculatorul altei gazde (raportul 151b, 6), cu același text ca în cloud
      (l.asteapta || []).forEach(function (a) { y.texte.push('„' + a.titlu + '” ' + a.motiv + ' și rulează o dată, la prima lui bătaie.'); });
      return y;
    }
    var cere = l.cere || [];
    y.opreste = opreste;
    if (l.tacut) {
      y.unde = 'în cloud, a tăcut';
      y.rau = true;
      y.deschis = true;
      y.cand = 'ultima bătaie ' + momentul(l.ultimaCloud, c.acum);
      y.texte.push('De obicei s-a rupt legătura contului Claude cu GitHub sau programarea din cloud s-a oprit. Până merge iar, procesele locului nu pornesc; după, ce era de rulat se face o dată.');
      y.spune = { cui: c.cui, ce: 'Repară ceasul în cloud pentru ' + (l.personal ? 'locul meu personal' : l.nume) };
      return y;
    }
    y.unde = cere.length ? CEAS_AMANDOUA : 'în cloud';
    y.cand = (l.ultimaCloud ? 'în cloud ' + momentul(l.ultimaCloud, c.acum) : 'în cloud: încă n-a bătut') + (cere.length ? ' · ' + c.calcCand.alaturi : '');
    var n = (l.asteapta || []).length;
    if (n) y.asteapta = n === 1 ? 'o activitate așteaptă calculatorul' : n + (n >= 20 ? ' de' : '') + ' activități așteaptă calculatorul';
    if (!l.ultimaCloud) y.texte.push('Ceasul din cloud n-a bătut încă pentru acest loc. Bate din oră în oră, la :07; bătaia se vede aici după ce locul vine de pe GitHub.');
    // pașii care așteaptă un calculator se spun și când nu e acesta (`cere` are doar ce ia calculatorul de aici; 151b, 5)
    (l.asteapta || []).forEach(function (a) { y.texte.push('„' + a.titlu + '” ' + a.motiv + ' și rulează o dată, la prima lui bătaie.'); });
    if (cere.length) {
      y.texte.push('Ce cere ' + lista(cere) + ' rulează doar pe calculator. Restul rulează în cloud, și cu calculatorul închis.');
    } else if (l.personal) {
      y.texte.push('Rutinele locului rulează în cloud, pe contul tău Claude, și cu calculatorul închis. Rezultatele vin în task și pe email; pe Slack și pe WhatsApp pleacă doar ce rulează pe calculator.');
    } else {
      // organizația (10 dec., §8 „Gazda și conturile”): ceasul e în contul comun sau al organizației; rezultatul rămâne în caz
      y.texte.push('Rutinele organizației rulează în cloud, în contul care ține ceasul ei, și cu calculatorul închis. Rezultatul rămâne în caz și în task; ce nu poate face asistentul vine la titularul rolului, ca task.');
    }
    return y;
  }
  // Pe pagina agentului rolului (macheta, starea f): ce a sărit ceasul din cloud fiindcă cere calculatorul, în locul
  // deschis, fără task încă. Din legăturile serverului (`locuri[].asteapta`, același calcul ca al ceasului). Din 10 dec.,
  // și ștafeta: taskul activității următoare a unui caz, care există deja (`task`), cu numele cazului.
  function asteaptaCalculatorul(leg, rol) {
    var c = leg && leg.programul ? leg.programul.filter(function (x) { return x.fel === 'ceas'; })[0] : null;
    var l = c && c.locuri ? c.locuri.filter(function (y) { return y.aici; })[0] : null;
    if (!l || !l.asteapta) return [];
    return l.asteapta.filter(function (a) { return !rol || a.rol === rol; }).map(function (a) {
      var ce = String(a.motiv || '').replace(/^așteaptă calculatorul[^:]*: cere /, '');
      // gazda activității (10 dec.): „așteaptă calculatorul lui ana, gazda agentului: cere …”, când nu e administratorul
      var cui = /^așteaptă calculatorul (lui [^,:]+, gazda (?:asistentului|agentului|procesului))/.exec(String(a.motiv || ''));
      var pe = cui ? 'calculatorul ' + cui[1] : 'calculatorul tău';
      if (a.stafeta) {
        return { proces: a.proces, stafeta: true, task: a.task || null, titlu: '„' + a.titlu + '”' + (a.cazTitlu ? ', cazul „' + a.cazTitlu + '”' : ''), sub: a.motiv, semn: 'taskul așteaptă',
          dupa: 'rulează o dată, la prima bătaie a calculatorului', tip: 'Cere ' + ce + ', care e doar pe ' + pe + '. Ceasul de acolo ia taskul o dată, la prima lui bătaie.' };
      }
      return { proces: a.proces, titlu: '„' + a.titlu + '”', sub: a.motiv, semn: 'fără task încă', dupa: 'rulează o dată, la prima bătaie a calculatorului',
        tip: 'Cere ' + ce + ', care e doar pe ' + pe + '. Ceasul de acolo o rulează o dată, la prima lui bătaie.' };
    });
  }
  function randCeasCalculator(x, acum) {
    var r = { id: 'ceas', nume: 'Ceasul', rol: 'pornește procesele la ora lor', rau: !x.bine };
    if (!x.ales) { r.semn = 'Ceasul nu bate'; r.cum = 'Niciun calculator nu e ales pentru ceas, deci procesele nu pornesc singure.'; r.actiune = { fel: 'comanda', text: 'Alege acest calculator', comanda: x.comanda }; return r; }
    if (!x.aici) { r.cum = 'Bate pe calculatorul „' + x.ales + '”.'; return r; }
    if (x.mod) { r.semn = 'Ceasul nu pornește nimic'; r.cum = 'Ultima bătaie, ' + momentul(x.ultima, acum) + ', s-a oprit: programarea e în modul „' + x.mod + '”, nu în „Auto”.'; r.deCe = 'În aplicația Claude, la „Scheduled”, schimbi modul programării ceasului în „Auto”.'; return r; }
    if (x.bine) { r.cum = 'Bate din oră în oră; ultima dată ' + inUrma(acum - Date.parse(x.ultima)) + '.'; return r; }
    r.semn = 'Ceasul nu bate';
    r.cum = x.ultima ? 'N-a mai bătut din ' + momentul(x.ultima, acum) + '.' : 'N-a bătut niciodată pe acest calculator.';
    r.deCe = 'Bate din oră în oră, cât aplicația Claude e deschisă și programarea lui e pornită, la „Scheduled”.';
    return r;
  }
  function randSalvarea(x, acum) {
    var r = { id: 'salvarea', nume: 'Salvarea pe GitHub', rol: 'a acestui loc', rau: !x.bine };
    if (x.rezultat === 'offline') { r.semn = 'GitHub nu răspunde'; r.cum = 'GitHub nu răspunde' + (x.reusita ? '; ultima sincronizare reușită: ' + momentul(x.reusita, acum) : '') + '.'; r.deCe = 'Ce lucrezi rămâne pe acest calculator și pleacă la prima sincronizare reușită.'; return r; }
    if (!x.bine) { r.semn = 'Salvarea e oprită'; r.cum = 'Oprită' + (x.motiv ? ': ' + x.motiv : '') + '.'; r.deCe = 'Ce se lucrează rămâne doar pe acest calculator până se rezolvă. Spune-i asistentului personal, în chat.'; return r; }
    r.cum = x.rezultat === 'local' ? 'Locul n-are copie pe GitHub: se salvează doar pe acest calculator.' : x.la ? 'La zi cu GitHub: ' + momentul(x.la, acum) + '.' : 'Se sincronizează la deschiderea paginii.';
    return r;
  }
  // Loginul Claude Code (11 dec.; §13, „Loginul Claude Code”; §19, 139): cu el pornesc agenții când omul nu e de față
  // (rutinele ceasului de pe calculator, ușile). Rândul apare doar unde contează; `expira_curand` îl anunță cu trei zile
  // înainte, din `loginExpiresAt`. Refacerea e o comandă de copiat, în PowerShell: Claude Code deschide pagina din browser.
  var PASII_LOGIN = 'Deschizi un terminal (PowerShell), rulezi comanda de mai jos și urmezi pagina din browser.';
  // „ce pornește singur pe acest calculator (rutinele ceasului, răspunsurile de pe Slack)”: paranteza, din ce pornește
  // de fapt aici (`pentru`: ceasul, ușile pe nume); un server mai vechi, fără `pentru`, n-o are
  function pornesteSingur(p) {
    var ce = [];
    if (p && p.ceas) ce.push('rutinele ceasului');
    if (p && p.usi && p.usi.length) ce.push('răspunsurile de pe ' + lista(p.usi));
    return 'ce pornește singur pe acest calculator' + (ce.length ? ' (' + ce.join(', ') + ')' : '');
  }
  // „azi”, „mâine”, „joi” (în ultima săptămână), „pe 10 ianuarie” (cu anul, când e departe)
  function ziuaLogin(la, acum) {
    var d = new Date(la), a = new Date(acum);
    var z = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    var n = Math.round((z(d) - z(a)) / 86400000);
    if (n === 0) return 'azi';
    if (n === 1) return 'mâine';
    if (n > 1 && n < 7) return ZILE_SAPT[d.getDay()];
    return 'pe ' + d.getDate() + ' ' + LUNI_LUNGI[d.getMonth()] + (n > 300 ? ' ' + d.getFullYear() : '');
  }
  function randLogin(x, acum) {
    var r = { id: 'claude-code', nume: 'Claude Code', rol: 'pornește asistenții când nu ești de față', rau: !x.bine };
    var refa = { fel: 'comanda', text: 'Refă loginul', comanda: x.comanda || 'claude auth login' };
    var verificat = x.verificat ? ' Verificat ' + momentul(x.verificat, acum) + '.' : '';
    var expira = x.expira ? Date.parse(x.expira) : NaN;
    // conectat la ultima citire, dar ora expirării a trecut între timp: căzut, până la citirea următoare
    var trecut = x.stare === 'expira_curand' && Number.isFinite(expira) && expira <= acum;
    if (x.stare === 'cazut' || trecut) {
      r.semn = 'Loginul Claude Code a expirat';
      r.cum = trecut ? 'Loginul de pe acest calculator a expirat ' + momentul(x.expira, acum) + '.' : 'Loginul de pe acest calculator a expirat' + (x.verificat ? '; s-a văzut ' + momentul(x.verificat, acum) : '') + '.';
      r.deCe = 'Până îl refaci, ' + pornesteSingur(x.pentru) + ' nu pornește; nici ce le ceri asistenților din această aplicație. ' + PASII_LOGIN + ' Rândul se face gri la următoarea recitire a paginii.';
      r.actiune = refa;
      return r;
    }
    if (x.stare === 'expira_curand') {
      var zi = ziuaLogin(x.expira, acum);
      r.semn = 'Loginul Claude Code expiră ' + zi;
      r.cum = 'Loginul de pe acest calculator expiră ' + zi + ', la ' + new Date(expira).getHours() + ':' + doiC(new Date(expira).getMinutes()) + '.';
      r.deCe = 'După aceea, ' + pornesteSingur(x.pentru) + ' nu mai pornește până îl refaci. Îl poți reface de pe acum. ' + PASII_LOGIN;
      r.actiune = refa;
      return r;
    }
    if (x.stare === 'nu_stiu') { r.cum = 'Nu se poate verifica de aici încă.'; return r; }
    r.cum = 'Conectat' + (Number.isFinite(expira) ? '; loginul ține până ' + ziuaLogin(x.expira, acum) + '.' : '.') + verificat;
    return r;
  }
  // → { rele, semn: { text, rau }, canale: [rând], programul: [rând], contCont: bool } ; rând: { id, nume, rol, rau, cum, deCe?, actiune? }
  // `o`: { asistent } — numele agentului personal, pentru „Spune-i Adei, în chat: …” (ceasul în cloud)
  function legaturi(l, acum, o) {
    if (!l || !l.canale) return null;
    acum = acum || Date.now();
    var canale = l.canale.map(function (x) {
      if (x.fel === 'usa') return randUsa(x, acum);
      if (x.fel === 'whatsapp') return randWhatsapp(x, acum);
      if (x.fel === 'autorizare') return randAutorizare(x, acum);
      return randCont(x, acum);
    });
    var programul = (l.programul || []).map(function (x) { return x.fel === 'login' ? randLogin(x, acum) : x.fel === 'ceas' ? randCeas(x, acum, o) : randSalvarea(x, acum); });
    var rele = canale.concat(programul).filter(function (x) { return x.rau; });
    return {
      rele: rele.length, canale: canale, programul: programul, cuCont: canale.some(function (x) { return x.cont; }),
      antet: antetLegaturi((l.programul || []).filter(function (x) { return x.fel === 'ceas'; })[0]),
      semn: { rau: rele.length > 0, text: !rele.length ? 'Legăturile merg' : rele.length === 1 ? rele[0].semn || rele[0].nume + ': nu merge' : rele.length + ' legături nu merg' },
      // la hover: ce merge, pe nume
      tip: rele.length ? 'Clic: ce s-a oprit și cum pornește' : canale.concat(programul).map(function (x) { return x.nume; }).join(', ') + ': merg',
    };
  }

  // ---------- Versiunile (7 dec., §22, „Jurnalul versiunilor”; macheta p) ----------
  // Ce s-a schimbat pentru om vine din `GET /server/versiuni`: jurnalul, cel mai nou întâi, fiecare versiune cu rândurile
  // ei („Nou”, „Schimbat”, „Scos”); cea fără rânduri e o schimbare internă. Contractul, pe scurt, pe grupe.
  var FEL_SCHIMBARE = { nou: 'Nou', schimbat: 'Schimbat', scos: 'Scos' };
  var ZILE_LUNGI = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
  var LUNI_LUNGI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  // „Luni, 7 decembrie” (anul doar când nu e cel de acum)
  function ziLunga(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) return '';
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    var t = ZILE_LUNGI[d.getDay()] + ', ' + Number(m[3]) + ' ' + LUNI_LUNGI[Number(m[2]) - 1] + (m[1] !== String(new Date().getFullYear()) ? ' ' + m[1] : '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  // Jurnalul pe zile, în ordinea lui: { zi, pas, toate, pentruOm (cu rânduri), interne (fără) }. Din 12 dec. (§22, „Pașii
  // mari”), o zi în care începe un pas se rupe în două: pragul dintre pași stă între ele.
  function jurnalPeZile(jurnal) {
    var zile = [];
    (jurnal || []).forEach(function (v) {
      var z = zile.length && zile[zile.length - 1].zi === v.data && zile[zile.length - 1].pas === (v.pas || null) ? zile[zile.length - 1] : null;
      if (!z) { z = { zi: v.data, pas: v.pas || null, toate: [], pentruOm: [], interne: [] }; zile.push(z); }
      z.toate.push(v);
      (v.schimbari && v.schimbari.length ? z.pentruOm : z.interne).push(v);
    });
    return zile;
  }
  // „9 decembrie” (cu anul: „9 decembrie 2026”)
  function ziScurta(s, cuAn) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? Number(m[3]) + ' ' + LUNI_LUNGI[Number(m[2]) - 1] + (cuAn ? ' ' + m[1] : '') : '';
  }
  // Pașii mari, pentru lista de pe pagina pasului (12 dec.; `pasi`, cel mai nou întâi, de la `GET /server/versiuni`):
  // [{ id, nume, cand: „din 9 decembrie 2026” | „până la 2.0.379”, alTau, pagina }]; `alTau`: pasul versiunii omului.
  function pasiiMari(pasi, numar) {
    var lista = pasi || [];
    var alTau = null;
    for (var i = 0; i < lista.length && alTau === null; i++) if (numar && lista[i].deLa <= numar) alTau = lista[i].id;
    return lista.map(function (p, k) {
      return { id: p.id, nume: p.nume, cand: k === 0 ? 'din ' + ziScurta(p.zi, true) : 'până la ' + p.id + '.' + (lista[k - 1].deLa - 1), alTau: p.id === alTau, pagina: !!(p.grupe && p.grupe.length) };
    });
  }
  // Rândurile unei grupe de pe pagina pasului: ce omul îi spune asistentului stă între « » și se scoate în evidență.
  // → [{ text, deSpus: bool }]
  function bucatiDeSpus(t) {
    var s = String(t || '');
    var k = s.indexOf('«');
    var j = k < 0 ? -1 : s.indexOf('»', k);
    if (j < 0) return [{ text: s, deSpus: false }];
    return [{ text: s.slice(0, k), deSpus: false }, { text: s.slice(k, j + 1), deSpus: true }].concat(bucatiDeSpus(s.slice(j + 1))).filter(function (b) { return b.text; });
  }
  // „1.22” față de „1.9”: după cifra mare, apoi după cea mică (nu ca text)
  function comparaVersiuni(a, b) {
    var x = String(a).split('.').map(Number);
    var y = String(b).split('.').map(Number);
    return (x[0] - y[0]) || ((x[1] || 0) - (y[1] || 0));
  }
  // Felul cu care se colorează un rând al contractului: al lui, când s-a schimbat în `deLa` sau după; altfel nimic.
  function culoareaInContract(rand, deLa) {
    return rand && rand.fel && deLa && comparaVersiuni(rand.din, deLa) >= 0 ? rand.fel : null;
  }
  // Alegerile de colorare: ultima versiune, cea dinainte, cu trei mai devreme și fără culori.
  function alegerileContractului(versiune) {
    var m = /^(\d+)\.(\d+)$/.exec(String(versiune || ''));
    if (!m) return [['', 'Fără culori']];
    var mare = Number(m[1]);
    var mic = Number(m[2]);
    var r = [[versiune, 'Ultima: ' + versiune]];
    if (mic >= 1) r.push([mare + '.' + (mic - 1), 'De la ' + mare + '.' + (mic - 1)]);
    if (mic >= 4) r.push([mare + '.' + (mic - 4), 'De la ' + mare + '.' + (mic - 4)]);
    r.push(['', 'Fără culori']);
    return r;
  }

  return {
    momentul: momentul, inUrma: inUrma, legaturi: legaturi, asteaptaCalculatorul: asteaptaCalculatorul, alCui: alCui,
    FEL_SCHIMBARE: FEL_SCHIMBARE, ziLunga: ziLunga, jurnalPeZile: jurnalPeZile, ziScurta: ziScurta, pasiiMari: pasiiMari, bucatiDeSpus: bucatiDeSpus, comparaVersiuni: comparaVersiuni, culoareaInContract: culoareaInContract, alegerileContractului: alegerileContractului,
    modelulRularii: modelulRularii,
    esteDeSistem: esteDeSistem, NUME_DE_SISTEM: NUME_DE_SISTEM, cuAgentul: cuAgentul, cuRolul: cuRolul, mare: mare, numeleAgentilor: numeleAgentilor,
    grupeleCresterii: grupeleCresterii, elementeleStrategiei: elementeleStrategiei, rolurileOrganizatiei: rolurileOrganizatiei, rolurilePeOameni: rolurilePeOameni,
    proceseleDeCareRaspunde: proceseleDeCareRaspunde, omulInOrganizatie: omulInOrganizatie,
    randulPersonal: randulPersonal, felulAfisat: felulAfisat, capitolAfisat: capitolAfisat, eRutina: eRutina,
    undeDuce: undeDuce, observatiiPeActivitati: observatiiPeActivitati, marciProcesului: marciProcesului,
    rolCuAgent: rolCuAgent,
    CONTRACT: CONTRACT, STARI: STARI, FEL_DE_LUCRU: FEL_DE_LUCRU, FEL_OBSERVATIE: FEL_OBSERVATIE, URMARE: URMARE, PRIORITATE: PRIORITATE, TIPURI: TIPURI,
    verificaContract: verificaContract, areFounderos: areFounderos, ziLocala: ziLocala, exceptiaAgentului: exceptiaAgentului, versiuneaDeTrimis: versiuneaDeTrimis, tineMinteScrierea: tineMinteScrierea, indexeaza: indexeaza, stare: stare, numeActor: numeActor, zi: zi, deschis: deschis,
    procesulCazului: procesulCazului, activitateaTaskului: activitateaTaskului, felulTaskului: felulTaskului, contextTask: contextTask,
    taskurileLui: taskurileLui, proceseleRolului: proceseleRolului, cazurileProcesului: cazurileProcesului, diferente: diferente,
    despreCe: despreCe, responsabili: responsabili, textPentruChat: textPentruChat,
    initiale: initiale, inBaza: inBaza, taskurileMeleDinCazuri: taskurileMeleDinCazuri, proceseleZonei: proceseleZonei, alZonei: alZonei, cineFace: cineFace,
    nrCazuri: nrCazuri, nrTaskuri: nrTaskuri, faraStafeta: faraStafeta, taskurileCazului: taskurileCazului, randulCazului: randulCazului, cazurileFaraStafeta: cazurileFaraStafeta,
    golulDinCazuri: golulDinCazuri, semnulInAfara: semnulInAfara, paginaCazului: paginaCazului, cazulDeIntrebat: cazulDeIntrebat, grupeleInAfara: grupeleInAfara,
    cineFaceParti: cineFaceParti, numeResponsabil: numeResponsabil, titulariRolului: titulariRolului, numeRol: numeRol, deUndeRol: deUndeRol, gazdaRolului: gazdaRolului,taskurileColegilorDeRol: taskurileColegilorDeRol, numeSubproces: numeSubproces,
    activitateaUrmatoare: activitateaUrmatoare, subproceseLaInchidere: subproceseLaInchidere, drumulCazului: drumulCazului,
    chemareaTaskului: chemareaTaskului, chematulDupa: chematulDupa, chemateLaInchidere: chemateLaInchidere, chematText: chematText, chemarileCazului: chemarileCazului, asteaptaProcesul: asteaptaProcesul, deHotarat: deHotarat, stariChemate: stariChemate,
    deciziaTaskului: deciziaTaskului, deciziile: deciziile, iesiriFinale: iesiriFinale, gesturile: gesturile, catre: catre, pornesteText: pornesteText, pornitPrin: pornitPrin, sfarsitulDupa: sfarsitulDupa, sfarsitulCazului: sfarsitulCazului, folosesteZona: folosesteZona, drumulProcesului: drumulProcesului,
    cereri: cereri, taskDeProcesFounderos: taskDeProcesFounderos, placi: placi, proceseOperational: proceseOperational, ultimaRulare: ultimaRulare, schimbarileElementului: schimbarileElementului,
    progresProiect: progresProiect, observatiaTaskului: observatiaTaskului, rolDespreFounderos: rolDespreFounderos, ziRelativa: ziRelativa,
    responsabiliOameni: responsabiliOameni, elementeDeModel: elementeDeModel,
    esteFluxulDeValoare: esteFluxulDeValoare, aiciInProces: aiciInProces, sistemOperational: sistemOperational, frazaEstiAici: frazaEstiAici, ordineaOperational: ordineaOperational, cereriObservatiei: cereriObservatiei,
    teAsteapta: teAsteapta, inlocuiriNevazute: inlocuiriNevazute, cauta: cauta, rularileRolului: rularileRolului, amprenta: amprenta, instantaneuLaFel: instantaneuLaFel, deRedesenat: deRedesenat, dupaCheiaVeche: dupaCheiaVeche, markdown: markdown, inline: inline,
    ritmRecitire: ritmRecitire, pasulRecitirii: pasulRecitirii, deRecitit: deRecitit, deRecititLaRevenire: deRecititLaRevenire, recititAcum: recititAcum,
  };
}));
