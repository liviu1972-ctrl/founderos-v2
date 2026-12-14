// Logica cercului vieții (2.39.0; §13, „Cercul vieții, capul paginii „Proiectele mele””; arhitectura coach-ului,
// punctele 6 și 8; varianta B a machetei `lucru/machete/r-cercul-vietii.html`): din ariile vieții (strategiile locului
// personal), din proiecte și din Miza omului (profilul), modelul a ce se desenează: centrul, ariile cu cele trei semne
// ale lor, starea paginii (gol, harta în lucru, anul ales, în trimestru), proiectul anului și cardul „Urmează”. Totul se
// citește din date, fără câmp nou: aria aleasă e aria cu obiectiv și orizontul în anul cercului; proiectul trimestrului
// e proiectul de sub arie cu termenul în trimestrul cercului; proiectul anului e proiectul fără arie „Obiectivele <an>”.
// Plus așezarea pe cerc (unghiuri, funcție pură) și ce s-a schimbat între două citiri (doar acolo se mișcă desenul).
// Doar a aplicației founderOS. Merge în browser (`window.LogicaCercului`) și în Node (testele).
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.LogicaCercului = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  var INCHIS = ['incheiat', 'oprit'];
  var ROL_ASISTENT = 'personal-asistent';
  var ROL_COACH = 'personal-coach';

  // ---------- zilele și trimestrele ----------

  var text = function (x) { return typeof x === 'string' ? x.trim() : ''; };
  var ziValida = function (s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); };
  var anul = function (s) { return ziValida(s) ? Number(s.slice(0, 4)) : null; };
  var luna = function (s) { return Number(s.slice(5, 7)); };
  function trimestrulZilei(s) { return ziValida(s) ? Math.floor((luna(s) - 1) / 3) + 1 : null; }
  var doua = function (n) { return (n < 10 ? '0' : '') + n; };
  function inceputTrimestru(an, t) { return an + '-' + doua((t - 1) * 3 + 1) + '-01'; }
  function sfarsitTrimestru(an, t) { return an + '-' + doua(t * 3) + '-' + (t === 1 || t === 4 ? '31' : '30'); }
  // „31 martie”; în alt an decât cel al cercului, cu anul: „31 martie 2028”
  function ziText(s, an) {
    if (!ziValida(s)) return '';
    var t = Number(s.slice(8, 10)) + ' ' + LUNI[luna(s) - 1];
    return an && anul(s) !== an ? t + ' ' + anul(s) : t;
  }
  var zileIntre = function (a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); };
  // „o arie”, „3 arii”, „20 de arii”
  function cate(n, unu, multe) {
    if (n === 1) return 'o ' + unu;
    var r = n % 100;
    return n + (n >= 20 && (r === 0 || r >= 20) ? ' de ' : ' ') + multe;
  }
  // „„Familie””, „„Familie” și „Atelierul””, „„A”, „B” și „C””
  function insirate(nume) {
    var q = nume.map(function (n) { return '„' + n + '”'; });
    return q.length < 2 ? q.join('') : q.slice(0, -1).join(', ') + ' și ' + q[q.length - 1];
  }

  // ---------- anul cercului și proiectul anului ----------

  var RE_AN = /^Obiectivele (\d{4})$/;
  // Proiectul anului: „Obiectivele <an>”, fără arie, din anul în curs sau din cel următor (pregătit în decembrie, cum
  // spune arhitectura, punctul 7.4). Un proiect deschis al anului următor mută cercul pe acel an, în trimestrul 1;
  // altfel cercul e în anul și trimestrul de azi.
  function perioada(azi, proiecte) {
    var an = anul(azi);
    var t = trimestrulZilei(azi);
    var ale = (proiecte || []).filter(function (p) { return !p.strategie && RE_AN.test(text(p.titlu)); })
      .map(function (p) { return { p: p, an: Number(RE_AN.exec(text(p.titlu))[1]) }; })
      .filter(function (x) { return x.an === an || x.an === an + 1; });
    var urmator = ale.filter(function (x) { return x.an === an + 1 && INCHIS.indexOf(x.p.stare) < 0; })[0];
    if (urmator) return { an: an + 1, trimestru: 1, viitor: true, proiect: urmator.p };
    var acum = ale.filter(function (x) { return x.an === an; });
    var deschis = acum.filter(function (x) { return INCHIS.indexOf(x.p.stare) < 0; })[0] || acum.filter(function (x) { return x.p.stare !== 'oprit'; })[0] || null;
    return { an: an, trimestru: t, viitor: false, proiect: deschis ? deschis.p : null };
  }
  var FEL_LIVRABIL = function (st) { return st === 'acceptat' ? 'gata' : st === 'in_lucru' || st === 'de_acceptat' ? 'lucru' : 'neinceput'; };
  function proiectulAnului(p, an) {
    if (!p) return null;
    var liv = (p.livrabile || []).filter(function (l) { return l.stare !== 'anulat'; });
    return {
      id: p.id, cheie: p.cheie, titlu: text(p.titlu), an: an, stare: p.stare,
      acceptate: p.acceptate || 0, total: p.total || 0,
      livrabile: liv.map(function (l) { return { titlu: text(l.titlu), fel: FEL_LIVRABIL(l.stare) }; }),
    };
  }

  // ---------- proiectul trimestrului al unei arii ----------

  var ORDINE_STARE = { activ: 0, propus: 1, incheiat: 2 };
  function proiectulTrimestrului(aria, proiecte, an, t) {
    var de = inceputTrimestru(an, t);
    var pana = sfarsitTrimestru(an, t);
    var ale = (proiecte || []).filter(function (p) { return p.strategie === aria && p.stare !== 'oprit' && ziValida(p.termen) && p.termen >= de && p.termen <= pana; });
    ale.sort(function (a, b) { return (ORDINE_STARE[a.stare] || 0) - (ORDINE_STARE[b.stare] || 0) || (a.termen < b.termen ? -1 : a.termen > b.termen ? 1 : 0); });
    var p = ale[0];
    return p ? { id: p.id, cheie: p.cheie, titlu: text(p.titlu), stare: p.stare, termen: p.termen, inceput: p.inceput || null, acceptate: p.acceptate || 0, total: p.total || 0 } : null;
  }

  // ---------- cele trei semne ----------

  function semne(a, an, t) {
    var p = a.proiect;
    return [
      { fel: 'definita', iconita: 'circle-check', da: a.definita, eticheta: 'ce cuprinde',
        text: a.definita ? 'Ce cuprinde: scris.' : 'Ce cuprinde: încă nescris.' },
      { fel: 'obiectiv', iconita: 'target', da: a.aleasa, eticheta: 'obiectivul anului',
        text: a.aleasa ? 'Obiectivul anului: scris, până la ' + ziText(a.termen, an) + '.' : 'Fără obiectiv pe ' + an + ': aria nu e printre cele alese anul acesta.' },
      { fel: 'proiect', iconita: 'flag', da: !!p, eticheta: 'proiectul trimestrului',
        text: p ? 'Proiectul trimestrului ' + t + ': „' + p.titlu + '”, ' + p.acceptate + ' din ' + p.total + ' livrabile acceptate.'
          : a.aleasa ? 'Proiectul trimestrului ' + t + ': încă neales.' : 'Fără proiect în trimestrul ' + t + '.' },
    ];
  }

  // ---------- cine conduce: coach-ul, dacă e pornit; altfel asistentul ----------

  function cuCine(agenti) {
    var l = (agenti || []).filter(function (a) { return a && a.rol && a.personaj; });
    var coach = l.filter(function (a) { return a.rol === ROL_COACH; })[0] || l.filter(function (a) { return a.rol !== ROL_ASISTENT; })[0];
    if (coach) return { rol: coach.rol, personaj: coach.personaj, coach: true };
    var as = l.filter(function (a) { return a.rol === ROL_ASISTENT; })[0];
    return as ? { rol: as.rol, personaj: as.personaj, coach: false } : null;
  }

  // ---------- „Urmează”: pasul următor, într-o propoziție ----------

  // Cât a trecut din trimestru, între 0 și 1 (0 pentru un trimestru care n-a început).
  function trecut(azi, an, t) {
    var de = inceputTrimestru(an, t);
    var pana = sfarsitTrimestru(an, t);
    if (azi < de) return 0;
    if (azi > pana) return 1;
    return zileIntre(de, azi) / Math.max(1, zileIntre(de, pana));
  }
  // un proiect a rămas în urmă când livrabilele acceptate sunt cu mai mult de un sfert sub cât a trecut din trimestru
  var RAMAS = 0.25;
  function urmeaza(m, azi, cine) {
    var C = cine ? cine.personaj : null;
    var cu = function (verb, rest) { return C ? verb + ' cu ' + C + ' ' + rest : verb + ' ' + rest; };
    var subiect = function (t) { return 'Cercul vieții: ' + t; };
    if (m.stare === 'gol') {
      return { eticheta: 'Începe de aici', iconita: 'sparkles', arie: null, element: null, deMana: true,
        text: cine && cine.coach ? C + ' te ajută să-ți desenezi cercul: ariile vieții tale și ce contează în mijlocul lor.' : 'Desenează-ți cercul: ariile vieții tale și ce contează în mijlocul lor.',
        sub: cine && cine.coach ? 'O discuție de vreo jumătate de oră, în chat. Poți s-o lași oricând și s-o reiei.' : C ? 'Le faci de mână, cu „Arie nouă”, sau vorbind cu ' + C + '.' : 'Le faci de mână, cu „Arie nouă”.',
        subiect: subiect('începem.') };
    }
    var arii = m.arii;
    var nedef = arii.filter(function (a) { return !a.definita; });
    if (nedef.length) {
      var a0 = nedef[0];
      return { eticheta: 'Urmează', iconita: 'route', arie: a0.id, element: a0.cheie,
        text: cu('Scrie', 'ce cuprinde „' + a0.nume + '”.'),
        sub: (nedef.length === 1 ? 'O arie are' : cate(nedef.length, 'arie', 'arii') + ' au') + ' doar nume. Nu trebuie să fie perfect: se poate schimba oricând.',
        subiect: subiect('ce cuprinde „' + a0.nume + '”.') };
    }
    var alese = arii.filter(function (a) { return a.aleasa; });
    if (!alese.length) {
      return { eticheta: 'Urmează', iconita: 'route', arie: null, element: m.proiectulAnului ? m.proiectulAnului.cheie : null,
        text: cu('Alege', 'ariile pentru ' + m.an + ': direcția și obiectivul anului.'),
        sub: m.miza ? 'Două-trei arii ajung. Celelalte rămân cu numele și ce cuprind.' : 'Miza ta, în mijlocul cercului, încă lipsește: o poți spune oricând.',
        subiect: subiect('ariile alese pentru ' + m.an + '.') };
    }
    var faraProiect = alese.filter(function (a) { return !a.proiect; });
    if (faraProiect.length) {
      var a1 = faraProiect[0];
      var cu1 = alese.filter(function (a) { return a.proiect; }).map(function (a) { return a.nume; });
      return { eticheta: 'Urmează', iconita: 'route', arie: a1.id, element: a1.cheie,
        text: cu('Alege', 'proiectul trimestrului ' + m.trimestru + ' pentru „' + a1.nume + '”.'),
        sub: cu1.length ? insirate(cu1) + (cu1.length === 1 ? ' are deja unul.' : ' au deja câte unul.') : 'Un proiect pe trimestru, cu termenul la ' + ziText(sfarsitTrimestru(m.an, m.trimestru), m.an) + '.',
        subiect: subiect('proiectul trimestrului ' + m.trimestru + ' pentru „' + a1.nume + '”.') };
    }
    // în trimestru: proiectul cel mai rămas în urmă, apoi unul încă propus, altfel totul merge
    var cat = trecut(azi, m.an, m.trimestru);
    var urma = alese.filter(function (a) { return a.proiect.stare === 'activ' && a.proiect.total > 0; })
      .map(function (a) { return { a: a, lipsa: cat - a.proiect.acceptate / a.proiect.total }; })
      .filter(function (x) { return x.lipsa > RAMAS; })
      .sort(function (x, y) { return y.lipsa - x.lipsa; })[0];
    if (urma) {
      return { eticheta: 'Urmează', iconita: 'route', arie: urma.a.id, element: urma.a.proiect.cheie,
        text: 'La „' + urma.a.nume + '”, proiectul a rămas în urmă: ' + (C ? 'vezi cu ' + C + ' ce schimbi' : 'vezi ce schimbi') + ' până la ' + ziText(urma.a.proiect.termen, m.an) + '.',
        sub: 'Are ' + urma.a.proiect.acceptate + ' din ' + urma.a.proiect.total + ' livrabile acceptate.',
        subiect: subiect('„' + urma.a.proiect.titlu + '” a rămas în urmă.') };
    }
    var propus = alese.filter(function (a) { return a.proiect.stare === 'propus'; })[0];
    if (propus) {
      return { eticheta: 'Urmează', iconita: 'route', arie: propus.id, element: propus.proiect.cheie, proiect: propus.proiect.id,
        text: 'Pornește proiectul „' + propus.proiect.titlu + '”, la „' + propus.nume + '”: e încă o propunere.',
        sub: 'Îl deschizi, schimbi ce vrei și apeși „Pornește proiectul”.',
        subiect: subiect('proiectul „' + propus.proiect.titlu + '”.') };
    }
    return { eticheta: 'Urmează', iconita: 'route', arie: null, element: m.proiectulAnului ? m.proiectulAnului.cheie : null,
      text: 'Proiectele trimestrului merg. Le închizi la sfârșitul lui, pe ' + ziText(sfarsitTrimestru(m.an, m.trimestru), m.an) + '.',
      sub: null, subiect: subiect('trimestrul ' + m.trimestru + '.') };
  }

  // ---------- modelul ----------

  // `d`: { azi: 'AAAA-LL-ZZ', arii: [{ id, cheie, titlu, descriere, directia, obiectiv, orizont, stare }] (în ordinea
  // paginii), proiecte: [{ id, cheie, titlu, strategie, stare, inceput, termen, acceptate, total, livrabile }],
  // miza, misiunea (texte sau null), agenti: `om.agentiPersonali` }.
  function model(d) {
    var azi = d.azi;
    var per = perioada(azi, d.proiecte);
    var an = per.an;
    var t = per.trimestru;
    var arii = (d.arii || []).filter(function (a) { return a.stare !== 'incheiata'; }).map(function (a) {
      var x = {
        id: a.id, cheie: a.cheie, nume: text(a.titlu) || a.id,
        cuprinde: text(a.descriere), directia: text(a.directia), obiectiv: text(a.obiectiv), termen: ziValida(a.orizont) ? a.orizont : null,
      };
      x.definita = !!x.cuprinde;
      x.aleasa = !!x.obiectiv && anul(x.termen) === an;
      x.proiect = proiectulTrimestrului(a.id, d.proiecte, an, t);
      x.semne = semne(x, an, t);
      return x;
    });
    // ariile alese ies în față: întâi ele, în ordinea paginii, apoi celelalte
    arii = arii.filter(function (a) { return a.aleasa; }).concat(arii.filter(function (a) { return !a.aleasa; }));
    var stare = !arii.length ? 'gol'
      : !arii.some(function (a) { return a.aleasa; }) ? 'harta'
        : arii.some(function (a) { return a.aleasa && !a.proiect; }) ? 'an' : 'trimestru';
    var m = {
      an: an, trimestru: t, viitor: per.viitor, stare: stare,
      miza: text(d.miza) || null, misiunea: text(d.misiunea) || null,
      arii: arii, proiectulAnului: proiectulAnului(per.proiect, an),
      sfarsitTrimestru: sfarsitTrimestru(an, t),
    };
    m.cuCine = cuCine(d.agenti);
    m.urmeaza = urmeaza(m, azi, m.cuCine);
    arii.forEach(function (a) { a.urmeaza = m.urmeaza.arie === a.id; });
    return m;
  }

  // ---------- desenul: așezarea pe cerc ----------

  var G = { latura: 640, cx: 320, cy: 320, R: 218, centru: 96, centruDeschis: 124, aleasa: 74, obisnuita: 66 };
  // `n` puncte pe cercul de rază R, de la -90° (sus), în sensul acelor de ceas
  function asezare(n, o) {
    var c = Object.assign({ cx: G.cx, cy: G.cy, R: G.R, start: -90 }, o || {});
    var r = [];
    for (var i = 0; i < n; i++) {
      var unghi = c.start + (360 * i) / n;
      var u = (unghi * Math.PI) / 180;
      r.push({ x: c.cx + c.R * Math.cos(u), y: c.cy + c.R * Math.sin(u), unghi: unghi });
    }
    return r;
  }
  // raza unei arii: cât încape între vecini (cu multe arii, mai mici), cel mult cea dorită
  function raza(n, dorita) { return Math.min(dorita, G.R * Math.sin(Math.PI / Math.max(n, 3)) * 0.9); }
  // rândurile unui text, după numărul de litere; cu `cate`, cel mult atâtea, iar un text tăiat se încheie cu „…”, ca
  // omul să vadă că Miza lui e mai lungă decât ce încape (proba 169: „să am timp pentru ai mei și” părea o frază întreagă)
  function randuri(t, max, cate) {
    var r = [];
    String(t || '').split(/\s+/).filter(Boolean).forEach(function (c) {
      if (r.length && (r[r.length - 1] + ' ' + c).length <= max) r[r.length - 1] += ' ' + c;
      else r.push(c);
    });
    if (cate && r.length > cate) { r = r.slice(0, cate); r[cate - 1] += '…'; }
    return r;
  }

  // ---------- ce s-a schimbat între două citiri ----------

  // Semnătura a ce se vede pentru o arie; o arie nouă sau cu altă semnătură se mișcă, celelalte stau.
  var semnatura = function (a) { return [a.nume, a.definita, a.aleasa, a.proiect ? a.proiect.titlu + a.proiect.acceptate + '/' + a.proiect.total : ''].join('|'); };
  function schimbari(vechi, nou) {
    if (!vechi || !nou) return { arii: [], miza: false };
    var inainte = {};
    vechi.arii.forEach(function (a) { inainte[a.id] = semnatura(a); });
    return {
      arii: nou.arii.filter(function (a) { return inainte[a.id] !== semnatura(a); }).map(function (a) { return a.id; }),
      miza: (vechi.miza || '') !== (nou.miza || ''),
    };
  }

  return {
    model: model, perioada: perioada, trimestrulZilei: trimestrulZilei, inceputTrimestru: inceputTrimestru, sfarsitTrimestru: sfarsitTrimestru,
    ziText: ziText, cate: cate, insirate: insirate, cuCine: cuCine, trecut: trecut,
    G: G, asezare: asezare, raza: raza, randuri: randuri, schimbari: schimbari,
  };
}));
