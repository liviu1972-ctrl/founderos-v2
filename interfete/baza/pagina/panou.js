// Logica panoului de onboarding (2.8.0, contractul 1.9; macheta aprobată `lucru/machete/i-panoul-de-onboarding.html`):
// funcțiile care transformă modelul `Panou` (`GET /server/profil`) în ce se desenează, fără pagină. Numerele pe
// limba omului („11 970”, „3,1 mil. tokeni”, „90 de zile”), zilele, mărimea bulelor, barele pe ani, inelul timpului,
// zonele care se arată și, mai ales, ce s-a schimbat între două citiri ale modelului: doar acolo se mișcă pagina.
// Doar a aplicației founderOS (nu e piesă comună a suitei). Merge în browser (`window.LogicaPanou`) și în Node (testele).
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.LogicaPanou = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SP = ' '; // spațiul dintre grupele de cifre nu se rupe pe două rânduri
  var LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  var LUNI_SCURT = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.'];
  var ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];

  // ---------- numerele ----------

  var areNumar = function (n) { return typeof n === 'number' && isFinite(n); };
  // „11 970”, „2 420”, „312”; fără număr, o liniuță
  function numar(n) {
    if (!areNumar(n)) return '–';
    var s = String(Math.round(Math.abs(n)));
    if (s.length >= 4) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, SP);
    return (n < 0 ? '−' : '') + s;
  }
  // „3,1”, „4,4”; zecimala zero nu se scrie („3”)
  function zecimal(x, cate) {
    if (!areNumar(x)) return '–';
    var t = x.toFixed(cate == null ? 1 : cate).replace(/\.?0+$/, '');
    return t.replace('.', ',');
  }
  // În română, de la 20 încolo vine „de”: „20 de zile”, „101 emailuri”, „312 emailuri”, „380 de emailuri”.
  function cuDe(n) {
    if (!areNumar(n)) return false;
    var r = Math.abs(Math.round(n)) % 100;
    return Math.abs(n) >= 20 && (r === 0 || r >= 20);
  }
  function cate(n, unu, multe) {
    if (!areNumar(n)) return multe;
    if (n === 1) return '1 ' + unu;
    return numar(n) + (cuDe(n) ? ' de ' : ' ') + multe;
  }
  // Costul citirii, un număr mare: { valoare: '3,1', unitate: 'mil. tokeni', text: '3,1 mil. tokeni', lung: '3,1 milioane de tokeni' }
  function tokeni(n) {
    if (!areNumar(n)) return { valoare: '–', unitate: 'tokeni', text: '–', lung: '–' };
    if (n >= 1e9) { var g = zecimal(n / 1e9, 1); return { valoare: g, unitate: 'mld. tokeni', text: g + ' mld. tokeni', lung: g + ' miliarde de tokeni' }; }
    if (n >= 1e6) { var m = zecimal(n / 1e6, 1); return { valoare: m, unitate: 'mil. tokeni', text: m + ' mil. tokeni', lung: m + (m === '1' ? ' milion de tokeni' : ' milioane de tokeni') }; }
    if (n >= 1000) { var k = Math.round(n / 1000); var u = (k === 1 ? 'mie' : cuDe(k) ? 'de mii' : 'mii') + ' de tokeni'; return { valoare: numar(k), unitate: u, text: numar(k) + ' ' + u, lung: numar(k) + ' ' + u }; }
    var t = cate(n, 'token', 'tokeni');
    return { valoare: numar(n), unitate: cuDe(n) ? 'de tokeni' : 'tokeni', text: t, lung: t };
  }
  var procent = function (p) { return areNumar(p) ? zecimal(p, p < 10 && p % 1 ? 1 : 0) + '%' : '–'; };

  // ---------- zilele ----------

  function zi(z) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(z || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }
  // „vineri, 22 nov.”; anul doar când nu e cel de acum
  function ziScurta(z, acum) {
    var d = zi(z);
    if (!d) return '';
    var an = (acum || new Date()).getFullYear();
    return ZILE[d.getDay()] + ', ' + d.getDate() + ' ' + LUNI_SCURT[d.getMonth()] + (d.getFullYear() === an ? '' : ' ' + d.getFullYear());
  }
  // „20 nov.”
  function ziFara(z, acum) {
    var d = zi(z);
    if (!d) return '';
    var an = (acum || new Date()).getFullYear();
    return d.getDate() + ' ' + LUNI_SCURT[d.getMonth()] + (d.getFullYear() === an ? '' : ' ' + d.getFullYear());
  }
  // „martie 2025”
  function lunaAn(z) { var d = zi(z); return d ? LUNI[d.getMonth()] + ' ' + d.getFullYear() : ''; }
  // „august”
  function luna(z) { var d = zi(z); return d ? LUNI[d.getMonth()] : ''; }
  // Lunile întregi dintre două zile (arhiva WhatsApp: „20 de luni, din martie 2025”).
  function luniIntre(de, pana) {
    var a = zi(de);
    var b = zi(pana) || new Date();
    if (!a) return null;
    var n = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    if (b.getDate() < a.getDate()) n -= 1;
    return Math.max(0, n);
  }

  // ---------- desenele ----------

  // Raza bulei unui om, după câte emailuri v-ați scris: aria crește cu numărul (raza cu rădăcina lui).
  function razaBula(n, max, mic, mare) {
    mic = mic == null ? 10 : mic;
    mare = mare == null ? 36 : mare;
    if (!areNumar(n) || n <= 0 || !areNumar(max) || max <= 0) return mic;
    return Math.round((mic + (mare - mic) * Math.sqrt(Math.min(n, max) / max)) * 10) / 10;
  }

  // Barele „câte am citit din fiecare an”: fiecare an, de la primul până la cel de acum, cu cei lipsă goi.
  // Înălțimea e în procente din anul cu cele mai multe; un an gol are o liniuță de 4%.
  function bareAni(emailuri, anAcum) {
    var pe = (emailuri && emailuri.peAni) || [];
    if (!pe.length) return { bare: [], axa: [] };
    var ani = pe.map(function (x) { return x.an; });
    var de = Math.min.apply(null, ani.concat(areNumar(emailuri.primulAn) ? [emailuri.primulAn] : []));
    var pana = Math.max.apply(null, ani.concat(areNumar(anAcum) ? [anAcum] : []));
    var max = Math.max.apply(null, pe.map(function (x) { return x.citite || 0; }).concat([0]));
    var bare = [];
    for (var an = de; an <= pana; an++) {
      var x = pe.find(function (y) { return y.an === an; }) || { an: an, citite: null, trimise: null };
      var c = x.citite || 0;
      bare.push({ an: an, citite: x.citite, trimise: x.trimise, goala: !c, inaltime: c && max ? Math.max(4, Math.round(c / max * 100)) : 4 });
    }
    return { bare: bare, axa: axaAni(bare.map(function (b) { return b.an; })) };
  }
  // Anii scriși sub bare: primul, ultimul și din cinci în cinci (fără unul prea aproape de ultimul).
  function axaAni(ani) {
    if (!ani.length) return [];
    var de = ani[0];
    var pana = ani[ani.length - 1];
    return ani.filter(function (a) { return a === de || a === pana || ((a - de) % 5 === 0 && pana - a >= 3); });
  }

  // Inelul „unde îți merge timpul”: fiecare parte, cu începutul și lungimea ei pe cerc (`cerc` = circumferința).
  // Ce nu ajunge la 100% devine „restul”; peste 100% se taie.
  function inelTimp(parti, cerc) {
    var l = (parti || []).filter(function (p) { return areNumar(p.procent) && p.procent > 0; });
    var tot = 0;
    var segm = [];
    l.forEach(function (p, i) {
      var pr = Math.min(p.procent, 100 - tot);
      if (pr <= 0) return;
      segm.push({ nume: p.nume, procent: p.procent, nuanta: i % 6, start: cerc * tot / 100, lungime: cerc * pr / 100, rest: false });
      tot += pr;
    });
    if (segm.length && tot < 100) segm.push({ nume: 'restul', procent: 100 - tot, nuanta: null, start: cerc * tot / 100, lungime: cerc * (100 - tot) / 100, rest: true });
    return segm;
  }

  // Bara unui grup de WhatsApp: lungă cât grupul (față de cel mai mare), cu partea omului.
  function grupBara(g, max) {
    var m = g && areNumar(g.mesaje) ? g.mesaje : 0;
    var eu = g && areNumar(g.aleTale) ? g.aleTale : 0;
    return { lat: max > 0 && m ? Math.max(2, Math.round(m / max * 1000) / 10) : 2, eu: m ? Math.round(Math.min(eu, m) / m * 1000) / 10 : 0 };
  }
  // Felul unui grup, în cuvinte.
  function felGrup(g) {
    if (!g || !g.fel) return null;
    if (g.fel === 'scrii-des') return 'scrii des';
    if (g.fel === 'citesti') return 'mai mult citești';
    if (g.fel === 'tacut') return areNumar(g.tacutDeLuni) && g.tacutDeLuni > 0 ? 'tăcut de ' + cate(g.tacutDeLuni, 'lună', 'luni') : 'tăcut';
    return null;
  }

  // ---------- stările ----------

  // Clasa și eticheta fiecărei stări a unei afirmații (contractul 1.9, `StareAfirmatie`).
  var CLASA = { dedus: 'prop', confirmat: 'conf', corectat: 'corect', spus: 'spus', respins: 'respins', facut: 'facut' };
  var ETICHETA = { dedus: 'de confirmat', confirmat: 'confirmat', corectat: 'corectat de tine', spus: 'spus de tine', respins: 'respins de tine', facut: 'făcut' };
  var fara = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); };

  // ---------- zonele ----------

  var ORDINE = ['unelte', 'citit', 'cine', 'oameni', 'timp', 'lucru', 'prioritati', 'voce', 'whatsapp', 'test', 'fundatie', 'castig'];
  var lung = function (l) { return Array.isArray(l) && l.length > 0; };
  var oreCu = function (o) { return Array.isArray(o) && o.some(function (x) { return x > 0; }); };
  // WhatsApp citit: mesajele omului au fost citite (până atunci, doar inventarul, în „Ce am citit”).
  var waCitit = function (p) { return !!(p && p.citit && p.citit.whatsapp && p.citit.whatsapp.citit); };
  // Ce zone se arată, în ordinea machetei. Panoul e gol cât nimic n-a fost învățat și nicio unealtă n-a fost încercată.
  function zone(p) {
    if (!p) return [];
    var incercate = (p.unelte || []).some(function (u) { return u.stare === 'merge' || u.stare === 'nu-merge'; });
    if (p.gol && !incercate) return [];
    var are = {
      unelte: true,
      citit: !!p.citit,
      // 1.24: și cu Miza sau Misiunea singure
      cine: !!p.cine && (lung(p.cine.organizatii) || lung(p.cine.afirmatii) || !!p.cine.miza || !!p.cine.misiunea),
      oameni: !!p.oameni && (lung(p.oameni.oameni) || !!p.oameni.categorii),
      timp: !!p.timp && (lung(p.timp.parti) || lung(p.timp.observatii) || lung(p.timp.promisiuni)),
      lucru: !!p.lucru && (lung(p.lucru.afirmatii) || oreCu(p.lucru.ore)),
      prioritati: !!p.prioritati && (lung(p.prioritati.luni) || lung(p.prioritati.an)),
      voce: !!p.voce && (!!p.voce.masurat || lung(p.voce.categorii) || lung(p.voce.mostre) || lung(p.voce.forma)),
      whatsapp: !!p.whatsapp && (waCitit(p) || lung(p.whatsapp.afirmatii) || (p.whatsapp.grupuri || []).concat(p.whatsapp.conversatii || []).some(function (g) { return g.folosire; })),
      test: !!p.test && (lung(p.test.texte) || areNumar(p.test.pacalit)),
      fundatie: !!p.fundatie && (!!p.fundatie.limba || !!p.fundatie.ton || lung(p.fundatie.nuFac) || lung(p.fundatie.local)),
      castig: !!p.castig && (lung(p.castig.propuse) || !!p.castig.ales || !!p.castig.facut),
    };
    return ORDINE.filter(function (z) { return are[z]; });
  }

  // ---------- ce s-a schimbat ----------

  // Toate lucrurile panoului care au o stare sau se pot schimba, fiecare cu o cheie stabilă: numele, unde există
  // (un om, o organizație, un grup), altfel textul. `zona` ține lucrurile pe grupe: o corectură se caută în grupa ei.
  function elemente(p) {
    var l = [];
    if (!p) return l;
    var pune = function (cheie, zona, a, extra) {
      if (!a) return;
      l.push({ cheie: cheie, zona: zona, stare: a.stare == null ? null : a.stare, text: a.text == null ? null : a.text, vechi: a.vechi || null, loc: extra && extra.loc != null ? extra.loc : null, semn: extra && extra.semn != null ? extra.semn : null });
    };
    ((p.minim && p.minim.pasi) || []).forEach(function (x) { pune('pas:' + x.id, 'pasi', { stare: x.stare, text: x.titlu }); });
    (p.unelte || []).forEach(function (u) { pune('unealta:' + u.id, 'unelte', { stare: u.stare, text: u.text }); });
    var c = p.citit;
    if (c) {
      (c.limite || []).forEach(function (a) { pune('limita:' + a.text, 'limite', a); });
      if (c.cost) pune('cost', 'cost', { stare: c.cost.inCurs ? 'citeste' : 'gata', text: String(c.cost.tokeni) });
    }
    if (p.cine) {
      // 1.24: Miza și Misiunea, câte una: cheia e eticheta, ca o corectură să fie văzută ca schimbare, nu ca rând nou
      pune('miza', 'miza', p.cine.miza);
      pune('misiunea', 'misiunea', p.cine.misiunea);
      (p.cine.organizatii || []).forEach(function (o) { pune('org:' + o.nume, 'org', o); });
      (p.cine.afirmatii || []).forEach(function (a) { pune('cine:' + a.text, 'cine', a); });
    }
    if (p.oameni) {
      if (p.oameni.categorii) pune('categorii', 'categorii', p.oameni.categorii);
      (p.oameni.oameni || []).forEach(function (o) { pune('om:' + o.nume, 'om', o, { semn: (o.categorie || '') + (o.whatsapp ? '|wa' : '') }); });
    }
    if (p.timp) {
      (p.timp.observatii || []).forEach(function (a) { pune('obs:' + a.text, 'obs', a); });
      (p.timp.promisiuni || []).forEach(function (a) { pune('promis:' + a.text, 'promis', a); });
    }
    if (p.lucru) (p.lucru.afirmatii || []).forEach(function (a) { pune('lucru:' + a.text, 'lucru', a); });
    if (p.voce) {
      (p.voce.categorii || []).forEach(function (a) { pune('voce:' + (a.categorie || a.text), 'voce', a); });
      (p.voce.forma || []).forEach(function (a) { pune('forma:' + a.text, 'forma', a); });
    }
    if (p.whatsapp) {
      (p.whatsapp.grupuri || []).forEach(function (g) { if (g.folosire) pune('grup:' + g.nume, 'grup', g.folosire); });
      (p.whatsapp.conversatii || []).forEach(function (g) { if (g.folosire) pune('doi:' + g.nume, 'doi', g.folosire); });
      (p.whatsapp.scoase || []).forEach(function (s) { pune('scos:' + s.nume, 'scos', { stare: 'scos', text: s.nume }); });
      (p.whatsapp.afirmatii || []).forEach(function (a) { pune('wa:' + a.text, 'wa', a); });
    }
    if (p.prioritati) {
      (p.prioritati.luni || []).forEach(function (a) { pune('prio:' + a.text, 'prio', a, { loc: a.loc }); });
      (p.prioritati.an || []).forEach(function (a) { pune('an:' + a.text, 'an', a); });
    }
    if (p.test) {
      (p.test.texte || []).forEach(function (t) { pune('text:' + t.nr, 'text', { stare: t.nota == null ? null : 'notat', text: String(t.nota) }, { semn: t.autor }); });
      if (areNumar(p.test.pacalit)) pune('scor', 'scor', { stare: 'gata', text: String(p.test.pacalit) });
      (p.test.tradari || []).forEach(function (t) { pune('tradare:' + t, 'tradare', { stare: 'spus', text: t }); });
    }
    if (p.fundatie) {
      pune('fund:limba', 'fund', p.fundatie.limba);
      pune('fund:ton', 'fund', p.fundatie.ton);
      (p.fundatie.nuFac || []).forEach(function (a) { pune('nufac:' + a.text, 'nufac', a); });
      (p.fundatie.local || []).forEach(function (a) { pune('local:' + a.text, 'local', a); });
    }
    if (p.castig) {
      pune('castig:ales', 'castig', p.castig.ales);
      pune('castig:facut', 'castig', p.castig.facut);
      (p.castig.propuse || []).forEach(function (x) { pune('propus:' + x.text, 'propus', { stare: null, text: x.text }); });
    }
    if (p.final) pune('final', 'final', { stare: 'gata', text: 'final' });
    return l;
  }

  // Felul schimbării unui lucru care exista, după starea lui nouă.
  var DUPA_STARE = { confirmat: 'confirmat', merge: 'confirmat', gata: 'confirmat', corectat: 'corectat', spus: 'corectat', facut: 'facut', respins: 'respins', notat: 'nou' };

  // Ce s-a schimbat între două citiri ale modelului: { zone: [zonele noi], elemente: { cheie: fel } }, cu `fel`
  // „nou”, „confirmat” (a trecut în confirmat; și unealta care a început să meargă, pasul gata), „corectat” (corectat
  // sau spus de om), „facut”, „respins”, „mutat” (o prioritate pe alt loc), „schimbat” (alt text, altă cifră).
  // Un lucru corectat își schimbă textul, deci și cheia: se caută în grupa lui un lucru vechi rămas fără pereche, întâi
  // cel cu textul de dinainte (`vechi`). Prima citire (fără model vechi) nu schimbă nimic: pagina apare liniștit.
  function schimbari(vechi, nou) {
    var r = { zone: [], elemente: {} };
    if (!vechi || !nou) return r;
    var zv = zone(vechi);
    r.zone = zone(nou).filter(function (z) { return zv.indexOf(z) < 0; });
    var ev = elemente(vechi);
    var en = elemente(nou);
    var dupaCheie = {};
    ev.forEach(function (x) { dupaCheie[x.cheie] = x; });
    var chei = {};
    en.forEach(function (x) { chei[x.cheie] = true; });
    var orfani = ev.filter(function (x) { return !chei[x.cheie]; });
    en.forEach(function (n) {
      var v = dupaCheie[n.cheie];
      var corectat = false;
      if (!v && (n.stare === 'corectat' || n.stare === 'spus')) {
        var dinGrupa = orfani.filter(function (o) { return o.zona === n.zona; });
        v = dinGrupa.find(function (o) { return n.vechi && fara(o.text) === fara(n.vechi); }) || (dinGrupa.length === 1 ? dinGrupa[0] : null);
        if (v) { orfani.splice(orfani.indexOf(v), 1); corectat = true; }
      }
      var fel = null;
      if (!v) fel = 'nou';
      else if (corectat) fel = 'corectat';
      else if (v.stare !== n.stare) fel = DUPA_STARE[n.stare] || 'schimbat';
      else if (v.loc !== n.loc) fel = 'mutat';
      else if (v.text !== n.text || v.semn !== n.semn || v.vechi !== n.vechi) fel = 'schimbat';
      if (fel) r.elemente[n.cheie] = fel;
    });
    return r;
  }

  return {
    numar: numar, zecimal: zecimal, cuDe: cuDe, cate: cate, tokeni: tokeni, procent: procent,
    zi: zi, ziScurta: ziScurta, ziFara: ziFara, lunaAn: lunaAn, luna: luna, luniIntre: luniIntre,
    razaBula: razaBula, bareAni: bareAni, axaAni: axaAni, inelTimp: inelTimp, grupBara: grupBara, felGrup: felGrup,
    CLASA: CLASA, ETICHETA: ETICHETA, fara: fara, ORDINE: ORDINE, zone: zone, waCitit: waCitit, elemente: elemente, schimbari: schimbari,
  };
}));
