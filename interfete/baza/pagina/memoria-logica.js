// Logica paginii memoriei agentului (2.11.0, contractul 1.12; memoria-agentilor.md §9; macheta aleasă de Liviu, varianta
// B, `lucru/machete/f-memoria-agentului-b.html`): funcțiile care fac din memoria dată de program (`GET /server/memorie`)
// și din rezumatul de la rol (`campuri.memorie`) ce se desenează, fără pagină: ordinea și filtrul notelor, grupele după
// proveniență, nopțile, rezumatele rândurilor, semnul somnului sărit, zilele pe limba omului. Nimic nu se scrie.
// Doar a aplicației founderOS. Merge în browser (`window.LogicaMemoriei`) și în Node (testele).
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.LogicaMemoriei = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LUNI = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sep.', 'oct.', 'nov.', 'dec.'];
  // De la câte nopți fără somn se arată semnul: o noapte sărită se face singură în aceeași zi, la prima bătaie liniștită
  // a ceasului (memoria-agentilor.md §6), deci abia a doua spune ceva.
  var NOPTI_SEMN = 2;

  // ---------- zilele și numerele ----------

  // „2 oct.”; alt an decât cel de azi: „2 oct. 2025”
  function zi(d, azi) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ''));
    if (!m) return '';
    var an = String(azi || '').slice(0, 4);
    return Number(m[3]) + ' ' + LUNI[Number(m[2]) - 1] + (an && m[1] !== an ? ' ' + m[1] : '');
  }
  // „o notă”, „3 note”, „20 de note”
  function cate(n, unu, multe, una) {
    if (n === 1) return una || ('un ' + unu);
    return n + ' ' + (n % 100 >= 20 || (n >= 20 && n % 100 === 0) ? 'de ' : '') + multe;
  }
  var note = function (n) { return cate(n, '', 'note', 'o notă'); };
  // punctul de la sfârșitul frazei, fără să-l dubleze pe cel al lunii („2 oct.”)
  var fp = function (s) { return /[.!?]$/.test(s) ? s : s + '.'; };
  var numeTema = function (id) { var s = String(id || '').replace(/-/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };

  // ---------- proveniența ----------

  function provenienta(n, personal) {
    if (n.provenienta === 'om') return personal ? 'spus de tine' : 'spus de om';
    if (n.provenienta === 'sursa') return 'verificat';
    return 'dedus';
  }
  var NUME_GRUP = { om: ['Spuse de tine', 'Spuse de oameni'], sursa: ['Verificate', 'Verificate'], dedus: ['Deduse', 'Deduse'] };

  // ---------- ordinea și filtrul ----------

  var ORDINI = [['intarite', 'Cele mai întărite'], ['noi', 'Cele mai noi'], ['sursa', 'De unde vin']];
  var cmp = function (a, b) { return a < b ? -1 : a > b ? 1 : 0; };
  // Cele mai întărite: de câte ori a fost întărită, apoi cea întărită mai de curând. Cele mai noi: ziua aflării.
  function ordoneaza(lista, ordine) {
    var l = (lista || []).slice();
    if (ordine === 'noi') l.sort(function (a, b) { return cmp(b.data, a.data) || cmp(b.ultima, a.ultima); });
    else l.sort(function (a, b) { return (b.intariri - a.intariri) || cmp(b.ultima, a.ultima) || cmp(b.data, a.data); });
    return l;
  }
  // „Doar deduse”: ce a tras agentul singur concluzia, fără vorbele cuiva și fără sursă.
  function filtreaza(lista, doarDeduse) {
    return doarDeduse ? (lista || []).filter(function (n) { return n.provenienta !== 'om' && n.provenienta !== 'sursa'; }) : (lista || []).slice();
  }
  // Grupele „de unde vin”: spuse de om, verificate, deduse, fiecare cu cele mai întărite întâi; cele goale lipsesc.
  function peProvenienta(lista, personal) {
    return ['om', 'sursa', 'dedus'].map(function (p) {
      var l = ordoneaza((lista || []).filter(function (n) { return (n.provenienta || 'dedus') === p; }), 'intarite');
      return { provenienta: p, titlu: NUME_GRUP[p][personal ? 0 : 1] + ' · ' + l.length, note: l };
    }).filter(function (g) { return g.note.length; });
  }
  // Lista de arătat: întâi filtrul, apoi ordinea; „de unde vin” dă grupe. → { grupe: [{ titlu, note }] }
  function lista(note_, ordine, doarDeduse, personal) {
    var l = filtreaza(note_, doarDeduse);
    if (ordine === 'sursa') return peProvenienta(l, personal);
    return l.length ? [{ provenienta: null, titlu: null, note: ordoneaza(l, ordine) }] : [];
  }
  // Ultima zi atinsă dintre notele unei teme (aflarea sau ultima întărire).
  function ultimaZi(lista_) {
    return (lista_ || []).reduce(function (m, n) { return [m, n.data || '', n.ultima || ''].sort().pop(); }, '') || null;
  }

  // ---------- nopțile și somnul ----------

  function etichetaNoapte(data, azi) { return data === azi ? 'Azi-noapte' : 'Noaptea spre ' + zi(data, azi); }
  // „2 noi, o schimbare”, „un lucru nou”, „3 schimbări”
  function ceAdus(u) {
    if (!u) return null;
    return [u.noi ? (u.noi === 1 ? 'un lucru nou' : u.noi + ' noi') : null, u.schimbari ? (u.schimbari === 1 ? 'o schimbare' : cate(u.schimbari, '', 'schimbări')) : null].filter(Boolean).join(', ') || null;
  }
  // Ce a adus ultimul somn, pentru rezumate: „azi-noapte: 2 noi, o schimbare”; „în noaptea spre 21 nov.: …”.
  function ultimulSomn(rez, azi) {
    var u = rez && rez.somn && rez.somn.ultimaNoapte;
    if (!u) return null;
    var ce = ceAdus(u);
    return (u.data === azi ? 'azi-noapte' : 'în noaptea spre ' + zi(u.data, azi)) + (ce ? ': ' + ce : '');
  }
  // Semnul somnului sărit: de la două nopți fără somn. Un agent fără nimic învățat nu-l are: rândurile lui spun ce va
  // fi acolo (agentul nou al machetei). → { n, text, ultima } sau null.
  function somnSarit(rez, azi) {
    var s = rez && rez.somn;
    if (!s || !s.ultima || !(s.noptiFara >= NOPTI_SEMN) || gol(rez)) return null;
    return { n: s.noptiFara, text: s.noptiFara + ' nopți fără somn', ultima: zi(s.ultima, azi) };
  }
  // Rândurile unei nopți: „3 lucruri”, „un lucru”.
  var lucruri = function (n) { return n === 1 ? 'un lucru' : cate(n, '', 'lucruri'); };

  // ---------- rezumatele rândurilor ----------

  var gol = function (rez) { return !rez || (!rez.peDeRost && !rez.noteInTeme && !rez.istoric && !rez.carti && !rez.noteleZilei && !(rez.despre && (rez.despre.preferinte || rez.despre.aflat || rez.despre.randuri || rez.despre.peScurt)) && !(rez.somn && rez.somn.ultimaNoapte)); };
  function rezumatCeStie(rez, azi, pachet) {
    if (gol(rez)) return 'nimic învățat încă · învață din ce lucrați împreună';
    var vechi = rez.cartiVechi;
    return [pachet ? 'meseria, din pachet' : null, rez.peDeRost + ' pe de rost', rez.teme === 1 ? 'o temă' : rez.teme + ' teme',
      rez.carti ? (rez.carti === 1 ? 'o carte' : cate(rez.carti, '', 'cărți')) + (vechi ? ', ' + (vechi === 1 ? 'una veche' : vechi + ' vechi') : '') : 'nicio carte',
      ultimulSomn(rez, azi)].filter(Boolean).join(' · ');
  }
  // Fraza de deasupra, în „Ce știe”: „18 note pe de rost din 20, alte 12 în 6 teme. Nicio carte încă.”
  function frazaCeStie(rez) {
    var cartiT = rez.carti ? (rez.carti === 1 ? 'O carte' : rez.carti + ' cărți') + ', cu ' + (rez.semne === 1 ? 'un semn' : cate(rez.semne, '', 'semne')) + '.' : 'Nicio carte încă.';
    var peDeRost = rez.peDeRost === 1 ? 'O notă pe de rost din ' + rez.margini.peDeRost : rez.peDeRost + ' note pe de rost din ' + rez.margini.peDeRost;
    var teme = rez.noteInTeme ? ', alte ' + rez.noteInTeme + (rez.teme === 1 ? ' într-o temă' : ' în ' + rez.teme + ' teme') : '';
    return peDeRost + teme + '. ' + cartiT;
  }
  function rezumatInvatat(rez, azi) {
    var s = somnSarit(rez, azi);
    if (s) return 'ultima oară în noaptea spre ' + s.ultima;
    return ultimulSomn(rez, azi) || 'nimic încă';
  }
  function rezumatPeDeRost(rez, personal) {
    if (!rez.peDeRost) return 'nimic încă · încap ' + rez.margini.peDeRost;
    return rez.peDeRost + ' din ' + rez.margini.peDeRost + ' · întâi îndreptările ' + (personal ? 'tale' : 'oamenilor');
  }
  function rezumatTeme(rez) {
    if (!rez.teme) return 'nicio temă încă';
    return (rez.teme === 1 ? 'o temă' : rez.teme + ' teme') + ' · ' + note(rez.noteInTeme) + ' · le deschide când treaba o cere';
  }
  function rezumatDespre(rez, numeOrg) {
    var d = rez.despre;
    if (d.fel === 'profil') {
      if (!d.peScurt && !d.preferinte && !d.aflat) return 'nimic încă';
      return [d.peScurt ? 'pe scurt' : null, d.preferinte ? (d.preferinte === 1 ? 'o preferință' : cate(d.preferinte, '', 'preferințe')) : null, d.aflat ? (d.aflat === 1 ? 'un lucru aflat' : lucruri(d.aflat) + ' aflate') : null].filter(Boolean).join(' · ');
    }
    if (!d.randuri) return 'nimic încă';
    return lucruri(d.randuri) + ' despre ' + (numeOrg || 'organizație');
  }
  function rezumatCarti(rez) {
    if (!rez.carti) return 'nicio carte încă';
    return (rez.carti === 1 ? 'o carte' : cate(rez.carti, '', 'cărți')) + (rez.cartiVechi ? ', ' + (rez.cartiVechi === 1 ? 'una veche' : rez.cartiVechi + ' vechi') : '')
      + ' · ' + (rez.semne === 1 ? 'un semn' : cate(rez.semne, '', 'semne')) + (rez.deReverificat ? ', ' + rez.deReverificat + ' de reverificat' : '');
  }
  function rezumatIstoric(rez) { return rez.istoric ? note(rez.istoric) + (rez.istoric === 1 ? ' ieșită' : ' ieșite') + ' din față · caută în ele' : 'gol'; }

  // ---------- felurile mișcărilor (semnele de pe rândurile nopților) ----------

  var MISCARI = {
    adaugat: ['adăugat', 'plus'], intarit: ['întărit', 'check'], urcat: ['urcat pe de rost', 'arrow-up'], coborat: ['coborât', 'arrow-down'],
    inlocuit: ['înlocuit', 'repeat'], inlocuita: ['înlocuită', 'repeat'], retras: ['retras', 'clock'], contopit: ['strâns din mai multe', 'list-checks'], contopita: ['strânsă cu altele', 'list-checks'],
  };
  var IESIT = { inlocuita: 'înlocuită', contopita: 'strânsă cu altele', retras: 'retrasă: termenul ei a trecut', coborat: 'ieșită din față: nu mai încăpea' };
  function iesitText(n, azi) {
    if (!n.iesita || !n.iesita.fel) return null;
    return (IESIT[n.iesita.fel] || 'ieșită din față') + (n.iesita.la ? ' pe ' + zi(n.iesita.la, azi) : '');
  }
  // Partea în care stă nota, pentru „Pentru verificare”.
  function undeE(n) {
    // 2.12.0: o notă de pe o pagină a cunoașterii organizației
    if (n.pagina) return 'cunoastere/' + n.pagina + '.md' + (n.parte === 'istoric' ? ' (acum în istoric)' : '');
    if (n.parte === 'pe-de-rost') return 'pe de rost' + (n.tema ? ' (tema ' + n.tema + ')' : '');
    if (n.parte === 'tema') return 'tema ' + n.tema;
    if (n.parte === 'preferinta') return 'preferințe';
    if (n.parte === 'profil') return 'profil' + (n.tema ? ' (' + n.tema + ')' : '');
    if (n.parte === 'istoric') return 'istoric';
    return 'nu mai e în memorie';
  }
  var PROV_TEHNIC = { om: 'spus de om', sursa: 'verificat în sursă', dedus: 'dedus de model' };
  function pentruVerificare(n) {
    return ['numele notei: ' + (n.nume || 'fără nume (scrisă fără coadă)'), undeE(n), PROV_TEHNIC[n.provenienta] || 'fără proveniență']
      .concat((n.carti || []).map(function (c) { return 'carte: ' + c; })).join(' · ');
  }
  // Textul cu care pleacă „Nu e așa” la agent: nota citată, ca să știe despre ce e vorba.
  function nuEAsa(n, azi) {
    return 'Omul îți spune, din pagina memoriei tale, despre nota „' + n.text + '” (' + (n.nume || 'fără nume') + ', ' + undeE(n) + ', ' + (PROV_TEHNIC[n.provenienta] || 'dedus de model') + ', aflată pe ' + zi(n.data, azi) + '): nu e așa. Ce e de fapt, îți spune mai jos.';
  }

  // ---------- somnul locului (24 nov.) ----------

  // Somnul e al locului, al programului, niciodată al unui agent: nu apare la „Ce face” și nici în costul vreunui agent,
  // ci într-un singur rând liniștit al locului (pagina organizației; în locul personal, la instalare). Din instantaneu:
  // procesul somnului (`consolidare`, al programului) și ultima lui rulare, cu costul ei.
  // → { text, ultima, rau } sau null, când locul n-are somnul.
  var PROCES_SOMN = 'consolidare';
  function ziSiOra(la, acum) {
    var d = new Date(la);
    if (isNaN(d.getTime())) return '';
    var a = acum ? new Date(acum) : new Date();
    var z = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    var n = Math.round((z(a) - z(d)) / 86400000);
    var cand = n === 0 ? (d.getHours() < 6 ? 'azi-noapte' : 'azi') : n === 1 ? 'ieri' : d.getDate() + ' ' + LUNI[d.getMonth()] + (d.getFullYear() !== a.getFullYear() ? ' ' + d.getFullYear() : '');
    return cand + ', la ' + d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function somnulLocului(inst, acum) {
    var p = ((inst && inst.elemente) || []).filter(function (e) { return e.tip === 'proces' && e.id === PROCES_SOMN && e.campuri && e.campuri.grup === 'founderos'; })[0];
    if (!p) return null;
    var cand = (p.campuri.declansator && p.campuri.declansator.cand) || 'în fiecare noapte';
    var text = 'founderOS pune memoria în ordine ' + cand + '.';
    var u = (inst.rulari || []).filter(function (r) { return r.proces === PROCES_SOMN; })[0];
    if (!u) return { text: text, ultima: 'n-a rulat încă', rau: false };
    var rez = String(u.rezumat || '');
    var cum = u.rezultat === 'esuata' ? 'a căzut' : u.rezultat === 'asteapta' ? 'așteaptă limita abonamentului'
      : u.rezultat === 'sarita' ? (/limita/.test(rez) ? 'oprit la limita abonamentului' : 'nimic nou, fără model') : null;
    var cost = typeof u.cost === 'number' && isFinite(u.cost) ? u.cost.toFixed(2).replace('.', ',') + ' $' : null;
    return { text: text, ultima: ['ultima dată: ' + ziSiOra(u.la, acum), cum, cost].filter(Boolean).join(' · '), rau: u.rezultat === 'esuata' };
  }

  return {
    LUNI: LUNI, NOPTI_SEMN: NOPTI_SEMN, ORDINI: ORDINI, MISCARI: MISCARI, somnulLocului: somnulLocului,
    zi: zi, cate: cate, note: note, fp: fp, numeTema: numeTema, provenienta: provenienta,
    ordoneaza: ordoneaza, filtreaza: filtreaza, peProvenienta: peProvenienta, lista: lista, ultimaZi: ultimaZi,
    etichetaNoapte: etichetaNoapte, ceAdus: ceAdus, ultimulSomn: ultimulSomn, somnSarit: somnSarit, lucruri: lucruri, gol: gol,
    rezumatCeStie: rezumatCeStie, frazaCeStie: frazaCeStie, rezumatInvatat: rezumatInvatat, rezumatPeDeRost: rezumatPeDeRost, rezumatTeme: rezumatTeme,
    rezumatDespre: rezumatDespre, rezumatCarti: rezumatCarti, rezumatIstoric: rezumatIstoric,
    iesitText: iesitText, undeE: undeE, pentruVerificare: pentruVerificare, nuEAsa: nuEAsa,
  };
}));
