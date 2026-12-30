// Aplicația founderOS (interfața de bază 2.0, §13, tranșa A): locul din care fondatorii și managerii conduc
// organizația. „Activitatea mea” (doar conducere, în două vederi: o cerere mare sau patru plăci), Sistemul
// Operațional (doar modelul, cu unde se lucrează cazurile), Sistemul de Creștere întreg, Rolurile (costul la cerere),
// Jurnalul Operațional (cu cele patru ieșiri). Modelul se schimbă cu agentul, de pe proces sau activitate. Nu ține
// date: citește instantaneul și scrie prin operațiile contractului; textele se pun cu textContent.
(function () {
  'use strict';
  const P = window.Pagina({ deseneaza: () => randeaza(), reciteste: () => recitesteAplicatia() });
  const { L, stare, h, adauga, goleste, camp, alege, valori, faraGoale, deschizator, ic, avatar, semn, felul, agentulMeu, cere, operatie, incarca, spune, anunta, scrie, deCopiat, agentul, FEL, semnFel } = P;
  const app = document.getElementById('app');
  const pagina = { placa: null, amanate: [], iesiri: {} };
  // 2.7.0 (nivelul 1): pe locul personal, aplicația e Pagina omului (`omul.js`), cu pagina asistentului; rândurile la
  // cerere (`la-cerere.js`) sunt piesa comună a aplicației founderOS. Fiind doar ale ei, nu ale suitei, le încarcă
  // app.js la pornire: `index.html` rămâne același în founderOS și în Zona de lucru (testul pieselor comune al Zonei).
  // 2.8.0: panoul de onboarding („Ce a învățat <asistentul> despre tine”, `#/despre-tine`), tot doar al aplicației:
  // logica lui (`panou.js`), vederea (`despre-tine.js`) și stilul (`despre-tine.css`), încărcate la fel.
  // 2.11.0: memoria agentului (contractul 1.12; memoria-agentilor.md §9): logica (`memoria-logica.js`), vederea
  // (`memoria.js`) și stilul (`memoria.css`), la fel: pagina memoriei, a oricărui agent, și rândul „Ce știe”.
  // 2.12.0: memoria organizației (contractul 1.13; memoria-organizatiei.md §12): logica (`memoria-org-logica.js`) și
  // vederea (`memoria-org.js`), la fel: pagina organizației, pagina memoriei ei, rândurile care se închid cu un cuvânt
  // (în „Activitatea mea” și în Jurnal) și „Țin de <organizație>” pe Pagina omului; stilul, în `memoria.css`.
  let PO = null;
  let PT = null;
  let PM = null;
  let MO = null;
  let N2 = null;
  let GZ = null;
  let CV = null;
  const personal =() => !!(PO && stare.inst && stare.inst.loc.fel === 'personal');
  // Numele afișate (hotărârea lui Liviu, 24 nov.): pe locul personal, „Rutinele mele”, „rutină” (din 10 dec., doar la
  // procesul pornit de ceas), „Ariile vieții”, „propunere de schimbare”; într-o organizație, cele canonice. Harta e
  // una singură, în logica.js.
  const felLoc = () => (stare.inst && stare.inst.loc ? stare.inst.loc.fel : null);
  const cap = (c) => L.capitolAfisat(c, felLoc());
  const tipText = (tip, element) => L.felulAfisat(tip, felLoc(), element);
  const incarcaScript = (src) => new Promise((gata) => { const s = document.createElement('script'); s.src = src; s.onload = gata; s.onerror = gata; document.head.appendChild(s); });
  const incarcaStil = (href) => new Promise((gata) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = gata; l.onerror = gata; document.head.appendChild(l); });
  // 2.19.0: gesturile pe lucrul pregătit (`gesturi.js`, raportul 105), tot doar ale aplicației, încărcate la fel.
  // 2.39.0: cercul vieții (capul „Proiectelor mele” pe locul personal și `#/cercul`, lângă chat): logica
  // (`cercul-logica.js`), vederea (`cercul.js`) și stilul (`cercul.css`), la fel.
  const pieseleAplicatiei = () => Promise.all([incarcaScript('la-cerere.js'), incarcaScript('gesturi.js'), incarcaScript('panou.js'), incarcaScript('memoria-logica.js'), incarcaScript('memoria-org-logica.js'), incarcaScript('cercul-logica.js'), incarcaStil('despre-tine.css'), incarcaStil('memoria.css'), incarcaStil('cercul.css')])
    .then(() => Promise.all([incarcaScript('despre-tine.js'), incarcaScript('memoria.js'), incarcaScript('memoria-org.js'), incarcaScript('nivelul-2.js'), incarcaScript('cercul.js')])).then(() => incarcaScript('omul.js'))
    .then(() => {
      if (window.CerculVietii && window.LogicaCercului) CV = window.CerculVietii(P, { randeaza: () => randeaza() });
      // 2.22.0: paginile nivelului 2 (`nivelul-2.js`): promisiunea, obiectele, sesiunea de Jurnal, instalarea, asistentul de sistem
      if (window.LaCerere) LC = window.LaCerere(P);
      if (window.PaginileNivelului2 && window.LaCerere) {
        GZ = window.Gesturi ? window.Gesturi.creeaza(P, { randeaza: () => randeaza() }) : null;
        N2 = window.PaginileNivelului2(P, { randeaza: () => randeaza(), gesturi: () => GZ, memorie: () => PM });
      }
      if (window.PanouDespreTine && window.LogicaPanou) PT = window.PanouDespreTine(P, { randeaza: () => randeaza(), omul: () => PO });
      if (window.PaginaMemoriei && window.LogicaMemoriei && window.LaCerere) {
        PM = window.PaginaMemoriei(P, { randeaza: () => randeaza(), avatar: (r) => (PO && personal() ? PO.avatarAgent(r.campuri.personaj || r.titlu) : avatar(`rol:${r.id}`)), sprePanou: () => (PO && personal() ? PO.sprePanou('dt-mic') : null) });
      }
      if (PM && window.PaginaMemorieiOrganizatiei && window.LogicaMemorieiOrganizatiei) MO = window.PaginaMemorieiOrganizatiei(P, { randeaza: () => randeaza(), memoria: () => PM });
      if (window.PaginaOmului && window.LaCerere) PO = window.PaginaOmului(P, { randeaza: () => randeaza(), panou: () => PT, memoria: () => PM, memoriaOrg: () => MO });
    });
  // Pagina memoriei unui agent al organizației (§13: aceeași la orice agent), cu drumul înapoi la pagina agentului.
  function memoriaAgentului(id) {
    const r = stare.idx.element(`rol:${id}`);
    if (!r || !PM) return [inapoi('#/roluri', 'Rolurile'), h('h1', { text: 'Asistentul nu e aici' })];
    return PM.pagina(r, { inapoi: { href: `#/agent/${id}`, text: r.campuri.personaj || L.numeRol(r) } });
  }
  // 2.23.0: rândurile la cerere (`la-cerere.js`) ale paginilor din app.js: Rolurile, pagina omului în organizație
  let LC = null;
  const panoul = (p) => personal() && PT && p[0] === 'despre-tine';
  // 2.39.0: cercul vieții lângă chat, la fel: fără meniu, pe toată fereastra
  const cercul = (p) => personal() && CV && p[0] === 'cercul';
  const IESIRI = {
    lamurire: ['O lămurire', 'Un răspuns scris, și observația se închide.'],
    task: ['Un task', 'Cineva face un lucru o dată.'],
    proiect: ['Un proiect', 'Ceva mai mare, cu livrabile, în Sistemul de Creștere.'],
    model: ['Schimbarea modelului', 'Procesul sau activitatea se schimbă, cu asistentul.'],
  };
  // Ieșirile unei propuneri de schimbare, pe locul personal (hotărârea lui Liviu, 24 nov.): fără proiect, fără sesiune de Jurnal.
  const IESIRI_PERSONAL = (nume) => ({
    model: ['Schimbă așa', `Rutina sau felul de lucru se schimbă, cu ${nume}.`],
    task: ['Fă un task', 'Un lucru de făcut o dată, în Activitatea mea.'],
    lamurire: ['Nu e cazul', 'Se închide; un rând de lămurire, dacă vrei.'],
  });
  const URMARE = { nimic: 'O lămurire', task: 'Un task', proiect: 'Un proiect', ajustare: 'Schimbarea modelului', strategie: 'O informație pentru strategie' };
  const STARE_CLASA = { activ: 'ok', acceptat: 'ok', de_acceptat: 'cere', propus: '', incheiat: 'ok', oprit: '' };

  const eu = () => `om:${stare.inst.om.id}`;
  const prenume = (n) => String(n || '').split(/\s+/)[0];
  const salut = () => { const o = new Date().getHours(); return o < 11 ? 'Bună dimineața' : o < 18 ? 'Bună ziua' : 'Bună seara'; };
  const inapoi = (href, text) => h('a', { clasa: 'inapoi', href }, ic('arrow-left'), text);
  const stareEl = (e) => h('span', { clasa: `stare ${STARE_CLASA[e.stare] || ''}`, text: L.stare(e) });
  // butoanele și legăturile cu iconiță: iconița, apoi textul
  const cuIc = (nume, text) => [ic(nume), h('span', { text })];
  const ICONITA_PLACA = { observatii: 'lightbulb', taskuri: 'square-check-big', livrabile: 'package', proiecte: 'folder-kanban' };
  const TITLU_PLACA = { observatii: 'Observații', taskuri: 'Taskuri', livrabile: 'Livrabile', proiecte: 'Proiecte' };
  const ICONITA_IESIRE = { lamurire: 'message-circle', task: 'square-check-big', proiect: 'folder-kanban', model: 'workflow' };
  const conflictul = () => h('div', { id: 'conflict', hidden: true });
  const azi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const oameni = () => L.responsabiliOameni(stare.idx).map((r) => ({ valoare: r.ref, text: r.text }));
  const agentulRolului = (rolId) => (rolId && L.rolCuAgent(stare.idx, rolId) ? rolId : null);
  const textDin = (o) => `Vine din observația lui ${L.numeActor(stare.idx, o.campuri.de)} (${o.cheie}): „${o.campuri.text}”`;

  // ---------- Activitatea mea ----------

  function acasa() {
    const idx = stare.idx;
    if (!idx.toate('proces').length && !idx.toate('proiect').length && !idx.toate('strategie').length && !idx.toate('observatie').length) return primaZi();
    let lista = L.cereri(idx, stare.inst.om.id);
    // „Mai târziu” mută o cerere la coadă, cât e deschisă pagina (nimic nu se ține în browser)
    lista = lista.filter((x) => !pagina.amanate.includes(x.element.cheie)).concat(pagina.amanate.map((k) => lista.find((x) => x.element.cheie === k)).filter(Boolean));
    // 2.12.0 (memoria organizației §1, principiul 8; §6): rândurile care se închid cu un cuvânt. Două vorbe diferite
    // sunt o cerere mare când sunt primul lucru; altfel, un rând sub „Se închid cu un cuvânt”, cu constatările
    // verificării. Observația lor nu se mai arată a doua oară, ca cerere de analizat.
    const LO = window.LogicaMemorieiOrganizatiei;
    const dm = MO && LO ? LO.despartite(MO.dimineata().date) : null;
    const ord = dm ? LO.ordinea(lista, dm.contraziceri) : { mare: null, contraziceriRand: [], cereri: lista };
    const amanata = ord.mare && pagina.amanate.includes(`observatie:${ord.mare.observatie}`);
    const contraMare = amanata ? null : ord.mare;
    const contraRanduri = amanata ? [ord.mare, ...ord.contraziceriRand] : ord.contraziceriRand;
    lista = ord.cereri;
    const unCuvant = dm ? MO.sectiuneUnCuvant({ contraziceri: contraRanduri, randuri: dm.unCuvant, adunate: dm.adunate, cuCererea: contraMare }) : null;
    const deAflat = dm ? MO.deAflat(dm.deAflat) : null;
    const nrMemorie = dm ? (ord.mare ? 1 : 0) + ord.contraziceriRand.length + dm.unCuvant.length : 0;
    const vedere = stare.inst.om.primaPagina === 'placi' ? 'placi' : 'cerere';
    const schimbat = (stare.inst.schimbari || [])[0];
    const linie = schimbat ? h('p', { clasa: 'linie-linistita' }, ic('history'), h('span', {}, 'S-a schimbat în model: ', legaturaElement(schimbat.elemente[0], schimbat.subiect), ` (${schimbat.cine}, ${L.ziRelativa(schimbat.la)}).`)) : null;
    const comuta = h('p', { clasa: 'comuta' }, h('button', { clasa: 'buton text', type: 'button', laclick: () => alegePrimaPagina(vedere === 'cerere' ? 'placi' : 'cerere') },
      cuIc('layout-grid', vedere === 'cerere' ? 'Vezi ca plăci' : 'Vezi ca o singură cerere')));
    // 2.22.0: sub numele organizației, promisiunea ei de valoare, într-un rând mic (hotărârea lui Liviu, 1 dec.)
    // 2.23.0 (§19, 63): sub salut, „<Personaj> e cu tine și aici”, când omul are asistent
    const salutul = (rest) => [N2 ? N2.promisiuneaMica() : null, h('div', { clasa: 'unde' }, `${salut()}, `, h('b', { text: prenume(stare.inst.om.nume) }), `.${rest || ''}`), cuTineSiAici()];
    // 2.22.0 (macheta 5A): placa „Instalarea”, cu lista nivelului 2, cât nu e complet; în vederea „o cerere”, un rând la cerere
    const placaIns = N2 ? N2.placaInstalare() : null;
    const randIns = placaIns ? h('details', { clasa: 'lacerere instalare-n2' }, h('summary', {}, `Instalarea nivelului 2 · ${placaIns.eticheta.replace(/^instalarea · /, '')}`), h('div', { clasa: 'lista-placa' }, N2.continutInstalare(false))) : null;
    // „Activitatea mea” e a omului: aici ajută agentul lui personal, dacă are unul (treaba e ancora, 17 nov.)
    const ap = agentulMeu({ element: stare.inst.elemente[0].cheie, placeholder: 'de exemplu: ce am de hotărât azi și ce poate aștepta?',
      textInPlus: 'Omul e în „Activitatea mea” din aplicația founderOS: observațiile de analizat, livrabilele, taskurile și proiectele lui. Ajută-l pe treaba lui, ca asistentul lui personal.' });
    const ajutor = ap ? [h('div', { clasa: 'actiuni' }, ap.buton), ap.zona] : null;
    // 2.41.0: „Lucrate în afara <Sistem>”, primul lucru (cine răspunde de proces află imediat)
    const inAfara = grupeleInAfara();
    const nAfara = inAfara.length ? nrInAfara() : 0;
    if (vedere === 'placi') {
      const placi = (placaIns ? [placaIns] : []).concat(L.placi(lista));
      const deschisa = placi.find((p) => p.id === pagina.placa);
      return [
        salutul(),
        inAfara,
        h('div', { clasa: `placi${placi.length === 5 ? ' n-5' : ''}` }, placi.map((p) => h('button', { clasa: 'placa', type: 'button', 'aria-expanded': String(pagina.placa === p.id), laclick: () => { pagina.placa = pagina.placa === p.id ? null : p.id; randeaza(); } },
          // 2.22.0 (macheta 5A): fiecare placă cu numele ei, ca pe Pagina omului
          h('span', { clasa: 'sus' }, h('span', { clasa: `nr${p.alarma ? ' alarma' : ''}`, text: String(p.numar) }), ic(p.iconita || ICONITA_PLACA[p.id])),
          h('span', {}, h('span', { clasa: 'titlu-placa', text: p.titlu || TITLU_PLACA[p.id] || p.eticheta }), h('span', { clasa: 'et', text: p.id === 'instalare' ? p.eticheta.replace(/^instalarea · /, 'nivelul 2 · ') : p.eticheta }))))),
        h('div', { clasa: 'lista-placa' }, deschisa ? (deschisa.id === 'instalare' ? N2.continutInstalare() : deschisa.cereri.length ? h('ul', { clasa: 'randuri' }, deschisa.cereri.map(randCerere)) : h('p', { clasa: 'mic', text: 'Nimic aici.' })) : null),
        contraMare ? MO.contraCerere(contraMare) : null, unCuvant, deAflat,
        ajutor, linie, comuta,
      ];
    }
    const total = lista.length + nrMemorie + nAfara;
    if (!lista.length && !contraMare) {
      return [salutul(nrMemorie ? ` Ai ${nrMemorie === 1 ? 'un lucru' : `${nrMemorie} lucruri`} de închis cu un cuvânt.` : nAfara ? ` Ai ${nAfara === 1 ? 'un lucru' : `${nAfara} lucruri`} de conducere.` : ''),
        inAfara,
        nrMemorie || nAfara ? null : h('section', { clasa: 'cerere' }, h('div', { clasa: 'de-la' }, ic('circle-check'), h('span', { text: 'Totul e la zi' })), h('h1', { text: 'Nimic nu așteaptă o hotărâre de-a ta.' }), h('p', { clasa: 'mic', text: 'Observațiile noi, livrabilele de acceptat și taskurile tale apar aici.' })),
        randIns, unCuvant, deAflat, ajutor, linie, comuta];
    }
    const c = contraMare ? null : lista[0];
    const nume = c && c.cine ? L.numeActor(idx, c.cine) : 'founderOS';
    const apoi = contraMare ? lista : lista.slice(1);
    return [
      salutul(` Ai ${total === 1 ? 'un lucru' : `${total} lucruri`} de conducere.`),
      inAfara,
      contraMare ? MO.contraCerere(contraMare, { maiTarziu: total > 1 ? () => { pagina.amanate = pagina.amanate.concat([`observatie:${contraMare.observatie}`]); randeaza(); spune('Rămâne aici, tot un rând, sub „Se închid cu un cuvânt”.'); } : null })
        : h('section', { clasa: 'cerere' },
          h('div', { clasa: 'de-la' }, avatar(c.cine), h('span', {}, h('b', { text: /^rol:/.test(String(c.cine)) ? L.numeResponsabil(idx, c.cine) : nume }), ' · ', felCuCaz(c))),
          h('h1', { text: c.titlu }),
          c.vorba ? h('p', { clasa: 'vorba', text: c.vorba.length > 240 ? `${c.vorba.slice(0, 239)}…` : c.vorba }) : null,
          h('div', { clasa: 'actiuni' },
            c.inlocuire ? h('button', { clasa: 'buton mare', type: 'button', laclick: () => scrie('inlocuire.vazuta', { cheie: c.element.cheie, id: c.inlocuire.id }, { mesaj: 'Notat.' }) }, cuIc('check', 'Am văzut'))
              : h('a', { clasa: 'buton mare', href: c.href }, h('span', { text: c.buton }), ic('chevron-right')),
            lista.length > 1 ? h('button', { clasa: 'buton text', type: 'button', text: 'Mai târziu', laclick: () => { pagina.amanate = pagina.amanate.filter((k) => k !== c.element.cheie).concat([c.element.cheie]); randeaza(); spune('Cererea s-a mutat la coadă.'); } }) : null)),
      unCuvant, randIns,
      apoi.length ? h('section', { clasa: 'apoi' }, h('h2', { text: 'Apoi' }), h('ul', {}, apoi.map((x) => h('li', {}, h('a', { href: x.href }, avatar(x.cine), h('span', { clasa: 't' }, felul(x.element.tip, false, null, x.element), x.titlu), h('span', { clasa: 'cand', text: x.cand }), ic('chevron-right')))))) : null,
      deAflat, ajutor, linie, comuta,
    ];
  }
  // 2.23.0 (§13, „Agentul personal, lângă om”; §19, 63): asistentul vine cu omul în organizație, și se vede. Un rând
  // mic, apăsabil: „<Personaj> e cu tine și aici”, care duce la pagina lui, în locul personal, cu rândul „În
  // <organizație>” deschis. Adresa o dă `GET /server/activitate` (locul personal, cu adresa aplicației lui când
  // merge); fără ea, rândul se desface pe loc, cu ce face asistentul aici și comanda care îi deschide pagina.
  const apAici = { date: null, cerut: false, la: 0 };
  function loculPersonal() {
    if (!apAici.cerut && (!apAici.date || Date.now() - apAici.la > 60000)) {
      apAici.cerut = true;
      cere('GET', '/server/activitate').then((r) => {
        apAici.cerut = false; apAici.la = Date.now();
        const l = r.json && !r.json.eroare ? (r.json.locuri || []).find((x) => x.fel === 'personal') : null;
        const nou = l ? { adresa: l.adresa || null, comanda: l.comanda || null } : {};
        const schimbat = JSON.stringify(nou) !== JSON.stringify(apAici.date);
        apAici.date = nou;
        if (schimbat && /^(#\/?)?$/.test(location.hash)) randeaza();
      }).catch(() => { apAici.cerut = false; });
    }
    return apAici.date;
  }
  function cuTineSiAici() {
    const ap = stare.inst.om.agentPersonal;
    if (!ap || personal()) return null;
    const l = loculPersonal();
    const org = stare.inst.loc.nume;
    const idOrg = stare.despre && stare.despre.loc ? stare.despre.loc.id : stare.inst.loc.id;
    const fata = P.cuPoza(h('span', { clasa: 'avatar agent', 'aria-hidden': 'true', text: L.initiale(ap.personaj) }), ap.imagine);
    const cap1 = [fata, h('span', {}, h('b', { text: `${ap.personaj} e cu tine și aici` }), h('small', {}, 'asistentul tău personal · o chemi pe nume: ', h('q', { text: `${ap.personaj}, …` })))];
    if (l && l.adresa) return h('a', { clasa: 'ap-aici', href: `${l.adresa}#/agent/${ap.rol}/in-${idOrg}`, target: '_blank', rel: 'noopener', title: 'Se deschide pagina lui, în locul tău personal, în fila ei.' }, cap1, ic('chevron-right'));
    return h('details', { clasa: 'ap-aici' }, h('summary', {}, cap1, ic('chevron-right', 'sageata')),
      h('ul', { clasa: 'pasi-onb' },
        h('li', {}, ic('message-circle'), h('span', {}, 'O chemi pe nume în orice discuție: ', h('q', { text: `${ap.personaj}, …` }), '.')),
        h('li', {}, ic('square-check-big'), h('span', { text: `Te ajută cu ale tale: taskurile tale din ${org}, pe pagina ta, emailul și calendarul tău. Semnează răspunsul și se retrage.` })),
        h('li', {}, ic('users'), h('span', { text: 'Ce ține de organizație rămâne la asistenții rolurilor (asistentul de sistem, asistenții de rol), iar discuția rămâne a lor.' })),
        h('li', {}, ic('shield-check'), h('span', { text: 'Ce învață despre tine rămâne al tău, nu al organizației.' }))),
      l && l.comanda ? [h('p', { clasa: 'mic', text: 'Pagina lui e în locul tău personal; aplicația lui nu e pornită acum. O deschizi cu:' }), deCopiat(l.comanda)] : null);
  }

  function randCerere(x) {
    return h('li', {}, h('div', { clasa: 'rand' }, avatar(x.cine), h('div', {}, h('a', { clasa: 'titlu', href: x.href, text: x.titlu }), h('span', { clasa: 'sub' }, felCuCaz(x), x.cand ? ` · ${x.cand}` : ''))));
  }
  // Alegerea primei pagini se ține în locul personal al omului, prin server (§5), nu în browser.
  function alegePrimaPagina(v) {
    cere('POST', '/server/setari', { prima_pagina: v }).then((r) => {
      if (r.json.eroare) { anunta(r.json.eroare.mesaj); return null; }
      return incarca().then(() => { randeaza(); spune(v === 'placi' ? 'Prima pagină: patru plăci. O vezi așa pe orice calculator.' : 'Prima pagină: o cerere mare.'); });
    });
  }

  // Prima zi: organizația goală. Tranșa A: doar „scrie primele procese cu agentul” (ciorna din CRM e tranșa B).
  function primaZi() {
    const org = stare.inst.elemente[0];
    return [
      h('section', { clasa: 'cerere', style: 'margin-top:var(--s-5)' },
        h('div', { clasa: 'de-la' }, h('span', {}, h('b', { text: 'Bun venit' }), ` · ${stare.inst.loc.nume}`)),
        h('h1', { text: 'Aici vei conduce organizația.' }),
        h('p', { clasa: 'vorba', text: 'Întâi scriem împreună primele procese: cum lucrați, pas cu pas.' }),
        agentul({ element: org.cheie, rol: null, numeRol: 'Sesiunea', titlu: 'Scrie primele procese cu asistentul', placeholder: 'de exemplu: primim comenzi pentru torturi de nuntă; le preia Ana, le face Radu, le livrează Ilie', textInPlus: 'Organizația e abia instalată și nu are procese. Scrie cu omul primele procese ale Sistemului Operațional (operational/procese/<id>/proces.md și activitățile lor), după cunoastere/formate.md, cu sistemul de lucru de bază. Arată-i-le înainte să le scrii.' })),
      // 2.22.0 (macheta 5A): pașii instalării nivelului 2, cât nu sunt toți făcuți
      N2 && N2.placaInstalare() ? h('div', { clasa: 'lista-placa' }, N2.continutInstalare()) : null,
      h('h2', { text: 'Ce va fi aici' }),
      h('ul', { clasa: 'randuri' }, [
        ['workflow', 'Sistemul Operațional', 'Gol. Procesele apar aici după ce le scrii cu asistentul. Oamenii le lucrează cazurile în Zona de lucru.', null],
        ['trending-up', 'Sistemul de Creștere', 'Gol. Primul proiect îl creezi când știi ce vrei să schimbi.', '#/crestere'],
        ['users', 'Rolurile', 'Apar odată cu procesele.', null],
        ['notebook-pen', 'Jurnalul Operațional', 'Gol. Aici vin observațiile oamenilor și ale asistenților.', '#/jurnal'],
      ].map(([i, t, s, href]) => h('li', {}, h('div', { clasa: 'rand' }, h('span', { clasa: 'tip-element' }, ic(i)), h('div', {}, h('b', { text: t }), h('span', { clasa: 'sub', text: s })), href ? h('a', { href, text: 'Deschide' }) : null)))),
    ];
  }

  // Legătura spre pagina unui element, după cheie (un element care nu mai e în instantaneu rămâne text).
  function hrefElement(cheie) {
    const [tip, id] = [String(cheie).split(':')[0], String(cheie).slice(String(cheie).indexOf(':') + 1)];
    if (!stare.idx.element(cheie)) return null;
    // pe locul personal, un rol e un asistent: pagina agentului lui
    if (tip === 'rol' && personal()) return `#/agent/${id}`;
    return { proces: `#/proces/${id}`, activitate: `#/activitate/${id}`, proiect: `#/proiect/${id}`, livrabil: `#/livrabil/${id}`, task: `#/task/${id}`, observatie: `#/observatie/${id}`, rol: `#/rol/${id}`, strategie: personal() ? '#/crestere' : `#/strategie/${id}`, etapa: `#/proiect/${id.split('/')[0]}`, macroproces: '#/operational', caz: `#/caz/${id}` }[tip] || null;
  }
  function legaturaElement(cheie, text) {
    const e = stare.idx.element(cheie);
    const href = hrefElement(cheie);
    const t = text || (e ? e.titlu : cheie);
    return href ? h('a', { href, text: t }) : h('span', { text: t });
  }

  // ---------- Sistemul Operațional: doar modelul ----------

  function undeCazuri(p) {
    const s = p.campuri.sistemDeLucru || { id: 'baza', nume: 'Zona de lucru' };
    if (p.campuri.grup === 'founderos') {
      const r = L.ultimaRulare(stare.inst, p.id);
      const oprit = stare.idx.toate('observatie').find((o) => o.stare !== 'inchisa' && o.campuri.fel === 'blocaj' && /^caz:/.test(String(o.campuri.despre)) && String(o.campuri.despre).slice(4).indexOf(`${p.id}-`) === 0);
      return h('span', { clasa: 'cazuri' }, semn('rulează singur', 'Un proces despre founderOS însuși: rulează singur, nevăzut, în sistemul de lucru de bază. Afli de el doar când se oprește.', 'fel-autonom', 'repeat'),
        h('span', { text: `${p.campuri.declansator.text}${r ? ` · ultima dată ${L.ziRelativa(r.la)}: ${L.STARI.task[r.rezultat] || ({ reusita: 'reușită', blocata: 'blocată', esuata: 'eșuată', sarita: 'sărită', asteapta: 'așteaptă', recuperata: 'recuperată' })[r.rezultat] || r.rezultat}` : ''}` }),
        oprit ? h('a', { clasa: 'atentie-text', href: `#/observatie/${oprit.id}`, text: 'oprit, vezi de ce' }) : null);
    }
    if (s.id === 'baza' && procesGol(p)) {
      // 2.41.0: procesul fără activități își lucrează cazurile aici, cu taskuri (Zona de lucru nu le arată)
      const n = (p.campuri.cazuri || {}).deschise || 0;
      return h('span', { clasa: 'cazuri' }, semnFaraActivitati(),
        h('span', { text: n ? `${L.nrCazuri(n)} ${n === 1 ? 'deschis' : 'deschise'}, lucrate aici` : 'Cazurile lui se deschid aici' }));
    }
    if (s.id === 'baza') {
      const zona = stare.despre.zona;
      // Zona de lucru e aplicația soră, pe același server: se deschide în aceeași fereastră, ca la comutatorul de sus
      return h('span', { clasa: 'cazuri' }, semn('Zona de lucru', 'Zona de lucru e aplicația pentru procesele care nu au alt sistem de lucru; acolo lucrează oamenii cazurile. Comutatorul de sus te duce între cele două.', 'sistem', 'briefcase-business'),
        h('span', { text: `Cazurile se lucrează în Zona de lucru · ${(() => { const n = L.cazurileProcesului(stare.idx, p).filter((c) => c.stare === 'deschis' && L.alZonei(c)).length; return n === 1 ? 'un caz deschis' : `${n} deschise`; })()}` }),
        zona ? h('a', { href: `${zona.adresa}#/proces/${p.id}` }, 'Deschide în Zona de lucru ', ic('chevron-right')) : h('span', { text: 'Zona de lucru nu e pornită: cazurile se lucrează din chat' }));
    }
    return h('span', { clasa: 'cazuri' }, semn(s.nume, `${s.nume} e sistemul de lucru al acestui proces: acolo se deschid și se lucrează cazurile. founderOS nu le copiază.`, 'sistem', 'external-link'),
      h('span', { text: `Cazurile se lucrează în ${s.nume}` }),
      s.adresa ? h('a', { href: s.adresa, target: '_blank', rel: 'noopener noreferrer' }, `Deschide în ${s.nume} `, ic('external-link')) : h('span', { text: 'adresa nu e spusă (loc.yaml, la sisteme_de_lucru)' }));
  }

  // Rândurile de azi ale unui grup de procese (felul, titlul, starea, rezultatul, unde se lucrează cazurile).
  const randuriProcese = (procese, founderos) => h('ul', { clasa: 'randuri' }, procese.map((p) => h('li', {}, h('div', { clasa: 'rand rand-sus' }, h('span', { clasa: 'tip-element' }, ic(founderos ? 'shield-check' : 'workflow')), h('div', {},
    felul('proces', false, null, p), h('a', { clasa: 'titlu', href: `#/proces/${p.id}`, text: p.titlu }), p.stare !== 'activ' ? [' ', h('span', { clasa: 'stare', text: L.stare(p) })] : null,
    p.campuri.rezultat ? h('span', { clasa: 'sub', text: p.campuri.rezultat }) : null, undeCazuri(p))))));
  // Un grup ca azi: titlul, harta proceselor (cu trimiterile) și rândurile.
  const grupDeAzi = (g, inPlus) => [
    h('h2', { title: g.scop || '' }, g.macroproces ? felul('macroproces') : null, g.titlu),
    g.founderos ? h('p', { clasa: 'mic', text: g.scop }) : null,
    inPlus || null,
    // harta proceselor (2.2.0): procesele grupului, cu săgeată unde unul trimite cazurile în altul
    !g.founderos && g.procese.length > 1 && window.Diagrama ? hartaProceselor(g) : null,
    g.procese.length ? randuriProcese(g.procese, g.founderos) : h('p', { clasa: 'mic', text: 'Niciun proces.' }),
  ];
  const procesGol = (p) => stare.idx.copii(p.cheie, 'activitate').length === 0;
  const nActivitati = (p) => stare.idx.copii(p.cheie, 'activitate').length;

  // ---------- Cazurile fără ștafetă (2.41.0, contractul 1.26; arhitectura cazului fără activități, punctele 4, 5, 8) ----------
  // Cazul unui proces care n-are încă activități (sau lucrat în afara sistemului echipei) se lucrează aici, cu taskuri:
  // pagina procesului îi arată cazurile și „Caz nou”, pagina cazului (`#/caz/<id>`) taskurile lui, „Activitatea mea”
  // de unde vine fiecare task și, la cine răspunde de proces, cazurile deschise în afara sistemului. Macheta u-3.
  const semnFaraActivitati = () => semn('Fără activități încă', 'Procesul are deocamdată doar nume. Cazurile lui se lucrează cu taskuri, până îl scrieți pas cu pas.', 'sistem', 'circle-dashed');
  // ce e deschis acum: formularul de un rând al cazului („task”, „inchide”, „anuleaza”, „rezultat”), cazul care întreabă
  // „Închizi și cazul?”, procesul cu „Caz nou” deschis; `focus`: câmpul formularului abia deschis primește cursorul
  const cz = { forma: null, intreaba: null, nou: null, pastreaza: false, focus: false };
  // Un formular de un rând: eticheta, câmpul (cu ce mai cere: omul, ziua), butonul, „Renunță”.
  function unRand({ eticheta, nume, placeholder, buton, iconita, la, renunta, inPlus }) {
    const inp = h('input', { type: 'text', name: nume || 'text', 'aria-label': eticheta, placeholder: placeholder || '' });
    const f = h('form', { clasa: 'un-rand', lasubmit: (ev) => { ev.preventDefault(); la(valori(f)); } },
      h('label', { clasa: 'camp', text: eticheta }),
      h('div', { clasa: 'un-rand-c' }, inp, inPlus || null, h('button', { clasa: 'buton', type: 'submit' }, cuIc(iconita || 'check', buton)),
        renunta ? h('button', { clasa: 'buton text', type: 'button', text: 'Renunță', laclick: renunta }) : null));
    if (cz.focus) { cz.focus = false; requestAnimationFrame(() => { if (inp.isConnected) inp.focus(); }); }
    return f;
  }
  const deschideForma = (forma) => { cz.forma = forma; cz.focus = true; randeaza(); };
  // Un caz pe un rând, ca rândurile de task: iconița, titlul, sub el câte taskuri și cine (închis: rezultatul și ziua).
  function randCaz(r) {
    const c = r.caz;
    return h('li', { clasa: `cu-legatura${c.stare !== 'deschis' ? ' inchis' : ''}` }, h('a', { clasa: 'rand-legatura', href: `#/caz/${c.id}` },
      ic(c.stare === 'deschis' ? 'folder-open' : r.anulat ? 'x' : 'circle-check'),
      // 2.41.0: cel anulat stă în lista închiselor, marcat „anulat”, cu explicația, dacă are una
      h('div', {}, h('span', { clasa: 't', text: c.titlu }), h('span', { clasa: 'c', text: r.anulat && r.sub !== 'anulat' ? `anulat · ${r.sub}` : r.sub })),
      r.cand ? h('span', { clasa: 'cand', text: r.cand }) : null, ic('chevron-right')));
  }
  // „Caz nou”: butonul mare, apoi un rând pe loc („Pentru ce e cazul?”). La un proces ținut în alt sistem de lucru,
  // limpede „în afara <Sistem>”, iar cazul pleacă cu `inAfara`. După deschidere, pagina cazului, cu „Task nou în caz”.
  function cazNou(p, sistem) {
    const eticheta = sistem ? `Caz nou · în afara ${sistem}` : 'Caz nou';
    if (cz.nou !== p.id) {
      return h('div', { clasa: 'actiuni actiuni-caz' }, h('button', { clasa: sistem ? 'buton linie' : 'buton mare', type: 'button', laclick: () => { cz.nou = p.id; cz.focus = true; randeaza(); } }, cuIc('plus', eticheta)));
    }
    const porn = P.pornirea(p);
    return h('div', { clasa: 'formular formular-rand' }, porn.el,
      unRand({ eticheta: sistem ? `Pentru ce e cazul? Se lucrează aici, în afara ${sistem}.` : 'Pentru ce e cazul?', nume: 'titlu', placeholder: 'de exemplu: Comanda Cofetăria Est', buton: 'Deschide cazul', iconita: 'plus',
        la: (v) => {
          if (!v.titlu) { anunta('Cazul are nevoie de un nume.'); return; }
          scrie('caz.deschide', Object.assign({ proces: p.id, titlu: v.titlu }, sistem ? { inAfara: true } : {}, porn.ales() ? { prin: porn.ales() } : {}), {
            dupa: (r) => { cz.nou = null; cz.forma = 'task'; cz.focus = true; cz.pastreaza = true; location.hash = `#/caz/${r.element.id}`; return false; },
            mesaj: sistem ? `Cazul e deschis aici, în afara ${sistem}. Cine răspunde de proces află.` : 'Cazul e deschis. Pune-i primul task.',
          });
        },
        renunta: () => { cz.nou = null; randeaza(); } }));
  }
  // „Scrie procesul din ele, cu asistentul de sistem”: rândul liniștit, doar când programul a pus golul la proces.
  function scrieDinCazuri(p) {
    const n = (p.campuri.cazuri || {}).inchise || 0;
    const y = N2 ? N2.cuAsistentulDeSistem(`Scrie procesul din ele, cu ${N2.numele()}`, p.cheie,
      `Procesul „${p.titlu}” n-are încă activități, dar are ${L.nrCazuri(n)} închise. Citește cazurile închise, cu taskurile lor în ordine, cine le-a făcut și cât au durat, și propune traseul principal, activitățile și rolurile; ce nu se vede din cazuri, întreabă-mă.`,
      'de exemplu: comenzile mari trec și pe la Ilinca, pentru preț') : null;
    if (!y) return null;
    y.buton.className = 'buton text';
    return [h('p', { clasa: 'linie-linistita din-cazuri' }, h('span', { text: `Ai ${L.nrCazuri(n)} închise.` }), y.buton), y.zona];
  }
  // Cazurile închise ale procesului, la cerere. 2.41.0: titlul le numără doar pe cele închise, ca „Ai N cazuri închise”
  // (golul programului); cele anulate stau în aceeași listă, marcate, fără să fie numărate.
  const titluInchise = (C) => { const n = C.inchise.filter((r) => !r.anulat).length; return n ? `Închise · ${n}` : `Anulate · ${C.inchise.length}`; };
  const inchiseLaCerere = (C) => (C.inchise.length ? h('details', { clasa: 'lacerere' }, h('summary', { text: titluInchise(C) }), h('ul', { clasa: 'randuri' }, C.inchise.map(randCaz))) : null);
  // Pagina procesului fără activități, în sistemul de lucru de bază: cazurile lui sunt lucrul principal.
  function procesFaraActivitati(p, primulRol, banner) {
    const C = L.cazurileFaraStafeta(stare.idx, p);
    const resp = p.responsabil ? L.numeResponsabil(stare.idx, p.responsabil) : null;
    // „Schimbă cu agentul” și „Scrie o observație” rămân, dar liniștite: lucrul principal sunt cazurile
    const so = schimbaSiObserva(p, primulRol, 'de exemplu: scrie activitățile: preia comanda, pregătește, predă');
    if (so[0] && so[0].querySelectorAll) so[0].querySelectorAll('button').forEach((b) => { b.className = 'buton text'; });
    return [
      inapoi('#/operational', cap('operational')),
      felul('proces', true, null, p),
      h('h1', { text: p.titlu }),
      h('div', { clasa: 'cazuri proces-meta' }, semnFaraActivitati(), resp ? h('span', { text: `răspunde ${resp}` }) : null),
      banner,
      h('h2', { clasa: 'h-cazuri', text: C.deschise.length ? `Cazuri deschise · ${C.deschise.length}` : 'Niciun caz deschis' }),
      C.deschise.length ? h('ul', { clasa: 'randuri' }, C.deschise.map(randCaz)) : null,
      cazNou(p, null),
      L.golulDinCazuri(p) ? scrieDinCazuri(p) : null,
      inchiseLaCerere(C),
      so,
      ceSaSchimbat(p.cheie),
    ];
  }
  // La un proces ținut în alt sistem de lucru: cazurile deschise aici, în afara lui, și „Caz nou · în afara <Sistem>”.
  function cazurileInAfara(p) {
    const s = p.campuri.sistemDeLucru.nume;
    const C = L.cazurileFaraStafeta(stare.idx, p);
    return [
      C.deschise.length ? [h('h2', { clasa: 'h-cazuri', text: `Lucrate aici, în afara ${s} · ${C.deschise.length}` }), h('ul', { clasa: 'randuri' }, C.deschise.map(randCaz))] : null,
      cazNou(p, s),
    ];
  }
  // La un proces care are acum activități: cazurile deschise înainte, care se termină cum au început, sub diagramă.
  function cazurileVechi(p) {
    const C = L.cazurileFaraStafeta(stare.idx, p);
    if (!C.deschise.length && !C.inchise.length) return null;
    return [
      C.deschise.length ? [h('h2', { clasa: 'h-cazuri h-info' }, h('span', { text: `Început înainte de activități · ${C.deschise.length}` }),
        h('span', { clasa: 'q-info', tabindex: '0', 'data-tip': 'Cazurile s-au deschis cât procesul nu avea activități. Se termină cum au început, cu taskuri, aici. Cazurile noi merg pe activități, în Zona de lucru.' }, ic('info'))),
      h('ul', { clasa: 'randuri' }, C.deschise.map(randCaz))] : null,
      C.inchise.length ? h('details', { clasa: 'lacerere' }, h('summary', { text: `Închise înainte de activități · ${C.inchise.length}` }), h('ul', { clasa: 'randuri' }, C.inchise.map(randCaz))) : null,
    ];
  }

  // Taskul închis cu bulina; la ultimul task deschis al unui caz fără ștafetă, pagina cazului întreabă „Închizi și cazul?”.
  function inchideTaskul(t) {
    return scrie('task.incheie', { id: t.id, versiune: t.versiune, rezultat: 'reusita' }, { citit: t, dupa: (r) => { const k = L.cazulDeIntrebat(r); if (k) cz.intreaba = k; }, mesaj: 'Taskul e închis.' });
  }
  // „Task nou în caz”: titlul, omul (dintre membri), ziua.
  function taskNouInCaz(c) {
    const membri = stare.inst.actori.filter((a) => a.tip === 'om').map((a) => ({ valoare: a.ref, text: a.nume }));
    const cine = alege('responsabil', membri, eu());
    cine.setAttribute('aria-label', 'Cine îl face');
    const ziua = h('input', { type: 'date', name: 'termen', value: azi(), 'aria-label': 'Până când' });
    return h('div', { clasa: 'formular formular-rand' }, unRand({ eticheta: 'Ce e de făcut? Cine îl face și până când', nume: 'titlu', placeholder: 'de exemplu: Sună clientul pentru adresa de livrare', buton: 'Pune taskul', iconita: 'plus', inPlus: [cine, ziua],
      la: (v) => {
        if (!v.titlu) { anunta('Scrie ce e de făcut.'); return; }
        scrie('task.creeaza', faraGoale({ titlu: v.titlu, responsabil: v.responsabil || eu(), termen: v.termen, caz: c.id, solicitant: eu() }), { dupa: () => { cz.forma = null; }, mesaj: `Taskul „${v.titlu}” e în caz, la ${prenume(L.numeActor(stare.idx, v.responsabil || eu()))}.` });
      },
      renunta: () => { cz.forma = null; randeaza(); } }));
  }
  // Pagina cazului (nouă în aplicația founderOS): titlul, procesul, cine l-a deschis și când; taskurile deschise (bulina
  // le închide) și, la cerere, cele închise; „Task nou în caz”; jos, „Închide cazul” și, mic, „Anulează cazul”. Cazul cu
  // ștafetă arată la fel, dar taskurile lui se lucrează în Zona de lucru.
  function cazPagina(id) {
    const idx = stare.idx;
    const c = idx.element(`caz:${id}`);
    if (!c) return [inapoi('#/operational', cap('operational')), h('h1', { text: 'Cazul nu e aici' })];
    const D = L.paginaCazului(idx, c);
    const p = D.proces;
    const forma = cz.forma;
    const intreaba = cz.intreaba === c.id && D.deschis && !D.deschise.length;
    const inchideCazul = (v) => scrie('caz.inchide', faraGoale({ id: c.id, rezultat: v.text }), { dupa: () => { cz.forma = null; cz.intreaba = null; }, mesaj: 'Cazul e închis.' });
    const randTask = (t, gata) => {
      const cand = !gata && t.campuri.termen ? L.ziRelativa(t.campuri.termen, true) : '';
      return h('li', { clasa: `cu-legatura cu-bulina${gata ? ' inchis' : ''}` },
        !gata && D.aici ? h('button', { clasa: 'bifa-task', type: 'button', title: 'Gata', 'aria-label': `Gata: ${t.titlu}`, laclick: () => inchideTaskul(t) }, ic('check'))
          : h('span', { clasa: gata ? 'bifa-gata' : 'bifa-loc', 'aria-hidden': 'true' }, gata ? ic(t.stare === 'anulata' ? 'x' : 'check') : null),
        h('a', { clasa: 'rand-legatura', href: `#/task/${t.id}` },
          h('div', {}, h('span', { clasa: 't', text: t.titlu }), h('span', { clasa: 'c', text: gata ? `${L.numeResponsabil(idx, t.responsabil)} · ${L.stare(t)}` : L.numeResponsabil(idx, t.responsabil) })),
          cand ? h('span', { clasa: `cand${/^(până azi|întârziat)$/.test(cand) ? ' azi' : ''}`, text: cand }) : null, ic('chevron-right')));
    };
    const ia = D.inAfara;
    const semnAfara = !ia ? null : ia.fel === 'trecut' && ia.adresa
      ? h('a', { clasa: 'semn sistem e-si', href: ia.adresa, target: '_blank', rel: 'noopener noreferrer', 'data-tip': ia.tip }, `${ia.text} ↗`)
      : semn(ia.text, ia.tip, 'sistem', ia.fel === 'trecut' ? 'external-link' : 'circle-dashed');
    const zona = stare.despre.zona;
    const inchise = D.inchise.length ? h('details', { clasa: 'lacerere', open: intreaba || !D.deschis }, h('summary', { text: `Taskuri închise · ${D.inchise.length}` }), h('ul', { clasa: 'randuri' }, D.inchise.map((t) => randTask(t, true)))) : null;
    return [
      inapoi(p ? `#/proces/${p.id}` : '#/operational', p ? p.titlu : cap('operational')),
      conflictul(),
      felul('caz', true),
      h('h1', { text: c.titlu }),
      h('div', { clasa: 'cazuri proces-meta' },
        p ? h('span', {}, 'din procesul ', h('a', { href: `#/proces/${p.id}`, text: p.titlu })) : null,
        h('span', { text: `· deschis de ${D.deschisDe}${D.cand ? `, ${D.cand}` : ''}` }),
        semnAfara,
        D.inainteDeActivitati ? semn('început înainte de activități', 'Cazul s-a deschis cât procesul nu avea activități. Se termină cum a început, cu taskuri, aici; cazurile noi merg pe activități, în Zona de lucru.', 'sistem', 'circle-dashed') : null),
      // cazul cu ștafetă: taskurile activităților se lucrează în Zona de lucru
      !D.aici && D.deschis ? h('p', { clasa: 'cazuri' }, semn('Zona de lucru', 'Zona de lucru e aplicația pentru procesele care nu au alt sistem de lucru; acolo lucrează oamenii cazurile. Comutatorul de sus te duce între cele două.', 'sistem', 'briefcase-business'),
        h('span', { text: 'Taskurile lui se lucrează în Zona de lucru' }), zona ? h('a', { href: `${zona.adresa}#/caz/${c.id}` }, 'Deschide în Zona de lucru ', ic('chevron-right')) : null) : null,
      // închis: rezultatul
      !D.deschis ? h('p', { clasa: 'caz-inchis' }, ic(c.stare === 'anulat' ? 'x' : 'circle-check'), h('span', {}, h('b', { text: `${c.stare === 'anulat' ? 'Anulat' : 'Închis'} ${L.ziRelativa(c.campuri.inchisLa) || ''}`.trim() }), c.campuri.rezultat ? `, cu ${c.stare === 'anulat' ? 'explicația' : 'rezultatul'}: ${c.campuri.rezultat}.` : '.')) : null,
      // întrebarea de la ultimul task: o alegere pe pagină, nu o oprire
      intreaba ? h('section', { clasa: 'intrebare-caz' },
        h('p', { clasa: 'iq-t' }, ic('circle-check'), h('b', { text: 'A fost ultimul task. Închizi și cazul?' })),
        forma === 'rezultat'
          ? unRand({ eticheta: 'Rezultatul, într-un rând', placeholder: 'de exemplu: comanda livrată și plătită', buton: 'Închide cazul', la: inchideCazul, renunta: () => { cz.forma = null; randeaza(); } })
          : h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'button', laclick: () => deschideForma('rezultat') }, cuIc('check', 'Închide cazul')),
            h('button', { clasa: 'buton text', type: 'button', text: 'Mai are de lucru', laclick: () => { cz.intreaba = null; deschideForma('task'); } }))) : null,
      D.deschis && !intreaba ? [
        h('h2', { clasa: 'h-cazuri', text: D.deschise.length ? `Taskuri deschise · ${D.deschise.length}` : 'Niciun task deschis' }),
        D.deschise.length ? h('ul', { clasa: 'randuri' }, D.deschise.map((t) => randTask(t, false))) : null,
        !D.aici ? null : forma === 'task' ? taskNouInCaz(c)
          : h('div', { clasa: 'actiuni actiuni-caz' }, h('button', { clasa: 'buton linie', type: 'button', laclick: () => deschideForma('task') }, cuIc('plus', 'Task nou în caz'))),
      ] : null,
      inchise,
      // închiderea și anularea, oricând: jos, liniștit
      D.deschis && !intreaba ? h('div', { clasa: 'caz-jos' },
        forma === 'inchide' ? unRand({ eticheta: 'Rezultatul, într-un rând', placeholder: 'de exemplu: comanda livrată și plătită', buton: 'Închide cazul', la: inchideCazul, renunta: () => { cz.forma = null; randeaza(); } })
          : forma === 'anuleaza' ? unRand({ eticheta: 'De ce se anulează?', placeholder: 'de exemplu: clientul a renunțat', buton: 'Anulează cazul', iconita: 'x',
            la: (v) => { if (!v.text) { anunta('Spune de ce se anulează.'); return; } scrie('caz.anuleaza', { id: c.id, explicatie: v.text }, { dupa: () => { cz.forma = null; }, mesaj: 'Cazul e anulat.' }); },
            renunta: () => { cz.forma = null; randeaza(); } })
            : [h('button', { clasa: 'buton linie', type: 'button', laclick: () => deschideForma('inchide') }, cuIc('circle-check', 'Închide cazul')),
              h('button', { clasa: 'buton text mic anuleaza', type: 'button', text: 'Anulează cazul', laclick: () => deschideForma('anuleaza') })]) : null,
    ];
  }

  // „Lucrate în afara <Sistem>” (1.26), sus în „Activitatea mea” a celui care răspunde de proces: cazurile deschise aici
  // deși procesul stă în alt sistem al echipei, cu două gesturi. După răspuns, „Notat · Anulează” câteva secunde, apoi
  // operația `caz.inAfara` pleacă și rândul dispare. Programul nu face niciun task pentru asta.
  const ANULEAZA_MS = 6000;
  const afara = { amanate: new Map(), plecate: new Set(), adresa: null };
  function pleacaInAfara(id) {
    const x = afara.amanate.get(id);
    if (!x) return Promise.resolve();
    clearTimeout(x.timp);
    afara.amanate.delete(id);
    afara.plecate.add(id);
    return operatie('caz.inAfara', x.intrare).then((r) => {
      if (r && r.eroare) { afara.plecate.delete(id); anunta(r.eroare.mesaj); }
      return incarca().then(() => { afara.plecate.delete(id); randeaza(); });
    }).catch((e) => { afara.plecate.delete(id); anunta(`Nu s-a putut nota: ${e.message}`); randeaza(); });
  }
  function trimiteInAfaraAcum() { [...afara.amanate.keys()].forEach(pleacaInAfara); }
  function raspundeInAfara(c, raspuns, adresa, s) {
    if (afara.amanate.has(c.id)) return;
    afara.adresa = null;
    afara.amanate.set(c.id, { text: raspuns === 'trecut' ? `Notat: „${c.titlu}” e și în ${s}.` : `Notat: „${c.titlu}” rămâne aici.`, intrare: faraGoale({ id: c.id, raspuns, adresa: adresa || undefined }), timp: setTimeout(() => pleacaInAfara(c.id), ANULEAZA_MS) });
    randeaza();
  }
  function anuleazaInAfara(id) {
    const x = afara.amanate.get(id);
    if (!x) return;
    clearTimeout(x.timp);
    afara.amanate.delete(id);
    randeaza();
  }
  // câte rânduri „în afara” așteaptă un răspuns, pentru numărul lucrurilor din salut
  const nrInAfara = () => L.grupeleInAfara(stare.idx).reduce((n, g) => n + g.randuri.filter((r) => !afara.plecate.has(r.caz.id)).length, 0);
  function grupeleInAfara() {
    return L.grupeleInAfara(stare.idx).map((g) => {
      const s = g.sistem;
      const randuri = g.randuri.filter((r) => !afara.plecate.has(r.caz.id));
      if (!randuri.length) return null;
      return h('section', { clasa: 'grupa-afara', 'aria-label': `Lucrate în afara ${s}` },
        h('h2', {}, ic('circle-dashed'), h('span', { text: `Lucrate în afara ${s} · ${randuri.length}` }),
          h('span', { clasa: 'q-info', tabindex: '0', 'data-tip': `Procesele acestor cazuri se lucrează în ${s}, iar tu răspunzi de ele. Cazurile s-au deschis aici, în founderOS. Spune dacă le treci în ${s} sau rămân aici.` }, ic('info'))),
        randuri.map((r) => {
          const c = r.caz;
          const am = afara.amanate.get(c.id);
          if (am) return h('div', { clasa: 'rand-afara anulat' }, h('span', { clasa: 'mic', text: am.text }), h('button', { clasa: 'buton text', type: 'button', text: 'Anulează', laclick: () => anuleazaInAfara(c.id) }));
          return h('div', { clasa: 'rand-afara' },
            h('div', { clasa: 'ra-cap' }, ic('folder-open'), h('div', {}, h('a', { clasa: 't', href: `#/caz/${c.id}`, text: c.titlu }), h('span', { clasa: 'c', text: `${r.sub}${r.proces ? ` · ${r.proces.titlu}` : ''}` }))),
            afara.adresa === c.id
              ? unRand({ eticheta: `Adresa din ${s}, dacă vrei`, nume: 'adresa', placeholder: 'lipește adresa cazului', buton: 'Gata', la: (v) => raspundeInAfara(c, 'trecut', v.adresa, s), renunta: () => { afara.adresa = null; randeaza(); } })
              : h('div', { clasa: 'ra-gesturi' },
                h('button', { clasa: 'buton linie', type: 'button', laclick: () => { afara.adresa = c.id; cz.focus = true; randeaza(); } }, cuIc('external-link', `L-am trecut în ${s}`)),
                h('button', { clasa: 'buton text', type: 'button', text: 'Rămâne aici', laclick: () => raspundeInAfara(c, 'ramane', null, s) })));
        }));
    }).filter(Boolean);
  }
  // De unde vine un task din „Activitatea mea”: „din cazul „…” · <proces>”, cu legătura spre caz; altfel felul lui.
  const felCuCaz = (x) => (x.din ? ['din cazul ', h('a', { href: `#/caz/${x.din.caz.id}`, text: `„${x.din.caz.titlu}”` }), ` · ${x.din.proces.titlu}`] : x.fel);

  // ---------- Fluxul de valoare (2.37.0; hotărârea lui Liviu, 13 dec., macheta s, „Aleasă”; contractul 1.23) ----------
  // Ce a deschis omul pe pagină (nepotrivirile, „!”-ul ales), ținut între desenări.
  // 2.43.0: `sertar`, cilindrul deschis ({ mp, de, la })
  const flx = { deschis: {}, ales: {}, sertar: null };
  function cutieMica(p, f) {
    const goala = procesGol(p);
    const n = nActivitati(p);
    const mine = f && f.esti.procese.includes(p.id);
    const marca = f && f.marci[p.id];
    const act = n === 1 ? 'o activitate' : `${n} activități`;
    const nCaz = goala ? (p.campuri.cazuri || {}).deschise || 0 : 0;
    const sub = goala ? `cutie goală${nCaz ? ` · ${L.nrCazuri(nCaz)}` : ''}` : p.stare === 'proba' ? `în probă · ${act}` : act;
    return h('a', { clasa: `cutie-mica${goala ? ' goala' : ''}${mine ? ' eu' : ''}`, href: `#/proces/${p.id}`, 'aria-label': `${p.titlu}${mine ? ', ești aici' : ''}` },
      mine ? h('span', { clasa: 'eu-mini', 'aria-hidden': 'true', text: literaMea() }) : null,
      ic(goala ? 'circle-dashed' : 'workflow'),
      h('span', { clasa: 'cm-t' }, h('b', { text: p.titlu }), h('small', { text: sub })),
      marca ? h('span', { clasa: 'cm-marca', tabindex: '0', 'data-tip': marca, text: '!' }) : null);
  }
  const literaMea = () => String(prenume(stare.inst.om.nume) || '?').charAt(0).toUpperCase();
  // fața omului, mică, cu nuanța lui (ca peste tot), dar cu o singură literă, ca semnul din desen
  const avatarMic = () => {
    const a = avatar(eu());
    if (!a) return null;
    a.classList.add('mini');
    a.setAttribute('aria-hidden', 'true');
    a.removeAttribute('tabindex');
    if (!a.querySelector('img')) a.textContent = literaMea();
    return a;
  };
  // 2.43.0 (Liviu, 19 dec.: „asemănătoare cu cea pentru procese”): desenul fluxului, cu motorul diagramei procesului
  // (`Diagrama.fluxGraf`): benzile „Procese” și „Subprocese”, mărirea, capetele benzilor; pe telefon, în jos.
  function desenulFluxului(f) {
    const S = window.Diagrama;
    const orient = tel() ? 'vert' : 'oriz';
    // obiectul predat, cu starea lui pe numele ei și semnul obiectului necunoscut, ca pe diagrama procesului
    const predari = f.predari.map((x) => {
      const ob = x.obiect && x.obiect.cheie ? stare.idx.element(x.obiect.cheie) : null;
      const st = ob && x.obiect.stare ? ((ob.campuri && ob.campuri.stari) || []).find((s) => s.id === x.obiect.stare) : null;
      return { de: x.de, la: x.la, titlu: x.titlu, stare: st ? st.titlu : (x.obiect && x.obiect.stare) || null, necunoscut: !ob || (!!(x.obiect && x.obiect.stare) && !st), tip: x.tip, obiect: ob ? ob.id : null };
    });
    const cfg = {
      titlu: f.grup.titlu, predari,
      // 2.41.0 (contractul 1.26): pe cutia goală, câte cazuri deschise are
      procese: f.procese.map((p) => ({ id: p.id, titlu: p.titlu, goala: procesGol(p), activitati: nActivitati(p), proba: p.stare === 'proba', eu: f.esti.procese.includes(p.id), marca: f.marci[p.id] || null, cazuri: (p.campuri.cazuri || {}).deschise || 0 })),
    };
    const { g, model } = S.fluxGraf(stare.idx, cfg, { unSir: orient === 'vert' });
    const Lz = S.aseaza(g, { orient, masoara });
    const sv = flx.sertar && flx.sertar.mp === f.grup.element.id ? flx.sertar : null;
    const arbore = S.deseneaza(Lz, { model, ctx: S.contextDin(stare.idx), G: [], zoom: 1, forme: window.Iconita ? window.Iconita.forme : null, stil: S.STIL, titlu: f.grup.titlu, litera: literaMea(), ales: null });
    return { m: model, g, L: Lz, G: [], arbore, v: { idx: stare.idx }, caz: null, predari, ales: sv };
  }
  // Clicul pe flux: procesul își deschide pagina; subprocesul, pagina procesului cu el desfăcut și sertarul lui; cilindrul,
  // sertarul obiectului predat; „!”, nepotrivirea, sub desen; rombul, procesul din care pleacă.
  function clicPeFlux(t, f, d) {
    const id = f.grup.element.id;
    if (t.dataset.marca) { flx.ales[id] = t.dataset.marca; flx.deschis[id] = true; randeaza(); return true; }
    if (t.dataset.obiect && /^flx:/.test(t.dataset.obiect)) { const [de, la] = t.dataset.obiect.slice(4).split('>'); flx.sertar = { mp: id, de, la }; randeaza(); return true; }
    const n = t.dataset.nod ? d.g.N[t.dataset.nod] : null;
    if (!n) return true;
    if (n.fel === 'subproces' && VS) { multime(sch.desfacute, n.proces).add(n.subproces); sch.sertar = { fel: 'sub', id: n.subproces }; sch.ales = null; sch.pas = null; }
    if (n.proces) location.hash = `#/proces/${n.proces}`;
    return true;
  }
  // Sertarul cilindrului: ce predă un proces celui următor, în ce stare, cine îl predă și cine îl primește.
  function sertarFlux(f, d) {
    const sv = d.ales;
    if (!sv) return null;
    const S = window.Diagrama;
    const x = d.predari.find((y) => y.de === sv.de && y.la === sv.la);
    const pDe = stare.idx.element(`proces:${sv.de}`);
    const pLa = stare.idx.element(`proces:${sv.la}`);
    if (!x || !pDe || !pLa) return null;
    const inchide = () => { flx.sertar = null; randeaza(); };
    const ctx = S.contextDin(stare.idx);
    const mDe = S.modelDin(stare.idx, sv.de);
    const mLa = S.modelDin(stare.idx, sv.la);
    const ultima = mDe && mDe.activitati.length ? mDe.activitate[mDe.activitati[mDe.activitati.length - 1]] : null;
    const prima = mLa && mLa.activitati.length ? mLa.activitate[mLa.activitati[0]] : null;
    const cuRol = (a) => { const r = a && a.rol ? ctx.rol(a.rol) : null; return a ? `„${a.titlu}”${r ? ` (${r.titlu})` : ''}` : ''; };
    // 2.43.1: cel care primește poate să nu spună din ce pornește; atunci cilindrul e doar ce predă cel dinainte
    const ePrima = prima ? stare.idx.element(`activitate:${sv.la}/${mLa.activitati[0]}`) : null;
    const spunePrima = !!(ePrima && ePrima.campuri && (ePrima.campuri.intrari || []).length);
    const deUnde = spunePrima ? 'Programul l-a găsit singur: ce dă ultima activitate a primului proces e chiar ce primește prima activitate a celuilalt.'
      : !prima ? `Programul arată ce dă ultima activitate a „${pDe.titlu}”: „${pLa.titlu}” e încă o cutie goală și nu spune din ce pornește.`
        : `Programul arată ce dă ultima activitate a „${pDe.titlu}”: prima activitate a „${pLa.titlu}” nu spune din ce pornește.`;
    const href = x.obiect && stare.idx.element(`obiect:${x.obiect}`) ? `#/obiect/${x.obiect}` : null;
    return h('aside', { id: 'sch-sertar', role: 'dialog', 'aria-label': 'Obiectul predat', lakeydown: (ev) => { if (ev.key === 'Escape') inchide(); } },
      h('div', { clasa: 'sch-sertar-cap' }, h('div', { style: 'flex:1' }, h('div', { clasa: 'supra', text: `Obiect, de la „${pDe.titlu}” la „${pLa.titlu}”` }), h('h3', { text: `${x.titlu}${x.stare ? ` · ${x.stare}` : ''}` })),
        h('button', { clasa: 'inchide', type: 'button', 'aria-label': 'Închide', laclick: inchide }, ic('x'))),
      h('div', { clasa: 'sch-sertar-corp' },
        h('dl', { clasa: 'sch-fisa' },
          h('dt', { text: 'Îl predă' }), h('dd', { text: `${pDe.titlu}${ultima ? `, la sfârșit: ${cuRol(ultima)}` : ''}` }),
          h('dt', { text: 'Îl primește' }), h('dd', { text: `${pLa.titlu}${prima ? `, la început: ${cuRol(prima)}` : ', cutie goală încă'}` }),
          h('dt', { text: 'Starea' }), h('dd', { text: !x.obiect ? `„${x.titlu}” nu e încă printre obiectele organizației` : x.necunoscut ? `„${x.stare}”: obiectul n-are starea asta` : `„${x.stare || 'nespusă'}”` })),
        h('p', { clasa: 'mic', text: deUnde }),
        href ? h('p', { clasa: 'mic' }, 'Ce înseamnă, celelalte nume, toate stările și unde se ține: ', h('a', { href, text: `pagina obiectului „${x.titlu}”` }), '.') : null),
      h('div', { clasa: 'sch-sertar-subsol' },
        h('a', { clasa: 'buton linie', href: `#/proces/${sv.de}` }, h('span', { text: `Deschide „${pDe.titlu}”` })),
        h('a', { clasa: 'buton linie', href: `#/proces/${sv.la}` }, h('span', { text: `Deschide „${pLa.titlu}”` }))));
  }
  function fluxul(f, areSprijin) {
    const m = f.grup.element;
    const id = m.id;
    const resp = m.responsabil ? L.numeResponsabil(stare.idx, m.responsabil) : '';
    const nep = f.nepotriviri;
    const deschis = !!flx.deschis[id];
    const fraza = L.frazaEstiAici(f.esti, prenume(stare.inst.om.nume), areSprijin);
    const d = window.Diagrama && VS ? desenulFluxului(f) : null;
    const cuEl = deschis && nep.length && N2 ? N2.cuAsistentulDeSistem(`Lămurește cu ${N2.numele()}`, m.cheie, `În ${m.titlu}, lista proceselor și modelul spun altceva în ${nep.length === 1 ? 'un loc' : `${nep.length} locuri`}: ${nep.map((n) => n.text).join(' ')} Se schimbă lista sau se schimbă procesul?`) : null;
    return [
      h('div', { clasa: 'mp-cap' },
        h('h2', { title: m.campuri.scop || '' }, felul('macroproces'), m.titlu),
        resp ? h('span', { clasa: 'mp-resp', text: `răspunde ${resp}` }) : null,
        nep.length ? h('button', { clasa: `semn atentie marci-buton${deschis ? ' deschis' : ''}`, type: 'button', 'aria-expanded': String(deschis), laclick: () => { flx.deschis[id] = !deschis; if (deschis) flx.ales[id] = null; randeaza(); } },
          ic('info'), `Modelul spune altceva în ${nep.length === 1 ? 'un loc' : `${nep.length} locuri`}`) : null),
      h('p', { clasa: 'esti-aici' }, avatarMic(), h('span', {}, h('b', { text: fraza.tare }), fraza.rest)),
      d ? h('div', { clasa: 'flx-diagrama' }, VS.panza({ id: `flux:${id}` }, d, { legenda: 'flux', cuMarci: Object.keys(f.marci).length > 0, alteClicuri: (t) => clicPeFlux(t, f, d) })) : null,
      d ? sertarFlux(f, d) : null,
      // nepotrivirile, la cerere, sub desen: desenul rămâne pe loc
      deschis && nep.length ? h('div', { clasa: 'marci-panou' },
        h('ul', {}, nep.map((n) => h('li', { clasa: n.proces && flx.ales[id] === n.proces.id ? 'ales' : null }, h('b', { text: n.titlu }), h('span', { text: n.text })))),
        h('p', { clasa: 'mic', text: 'Desenul urmează lista ta. Le lămurește responsabilul fluxului, cu asistentul de sistem: se schimbă lista sau se schimbă procesul.' }),
        cuEl ? [cuEl.buton, cuEl.zona] : null) : null,
      f.deoparte.length ? h('div', { clasa: 'flx-deoparte' }, h('span', { clasa: 'mic', text: 'Nu e în lista fluxului:' }), f.deoparte.map((p) => cutieMica(p, f))) : null,
      // lista de azi, la cerere, sub desen
      h('details', { clasa: 'flx-lista' }, h('summary', {}, ic('chevron-right', 'sageata'), h('span', { text: `Lista proceselor · ${f.procese.length + f.deoparte.length}` })),
        randuriProcese(f.procese.concat(f.deoparte), false)),
    ];
  }
  // Fluxul de valoare fără ordine scrisă: harta de azi, cu un rând liniștit și discuția cu asistentul de sistem care o scrie.
  function faraOrdine(g) {
    const y = N2 && g.procese.length > 1 ? N2.cuAsistentulDeSistem(`Scrie ordinea cu ${N2.numele()}`, g.element.cheie, `Hai să scriem ordinea proceselor din ${g.titlu}: prin ce procese trece clientul, de la primul contact până la livrare (procese: în fișierul macroprocesului).`, 'de exemplu: întâi ne găsesc clienții, apoi facem oferta, apoi comanda') : null;
    return g.procese.length > 1 ? h('div', { clasa: 'flx-fara-ordine' }, h('p', { clasa: 'mic' }, ic('info'), h('span', { text: 'Ordinea fluxului nu e scrisă încă: harta arată doar unde se trimit cazurile.' })), y ? y.buton : null, y ? y.zona : null) : null;
  }
  function banda(g) {
    const m = g.element;
    const resp = m.responsabil ? L.numeResponsabil(stare.idx, m.responsabil) : '';
    return h('div', { clasa: 'banda-mp' },
      h('div', { clasa: 'bm-cap', tabindex: '0', 'data-tip': `Macroprocesul ${m.titlu}${m.campuri.scop ? `: ${m.campuri.scop}` : ''}${resp ? ` Răspunde ${resp}.` : ''}` }, felul('macroproces'), h('b', { text: m.titlu })),
      h('div', { clasa: 'bm-cutii' }, g.procese.length ? g.procese.map((p) => cutieMica(p, null)) : h('span', { clasa: 'cutie-mica nimic' }, ic('circle-dashed'), h('span', { clasa: 'cm-t' }, h('small', { text: 'niciun proces încă' })))));
  }

  function operational() {
    const S = L.sistemOperational(stare.idx, stare.inst.om.id);
    const grupuri = L.proceseOperational(stare.idx);
    // bucățile paginii; ordinea lor o dă logica (cu flux, desenul sus, ca în macheta s; fără flux, ca înainte)
    const parti = {
      cap: [h('h1', { text: 'Sistemul Operațional' }),
        h('p', { clasa: 'fraza', text: S.cuFlux ? `Cum lucrează ${stare.inst.loc.nume}: fluxul de valoare și ce îl sprijină. Un clic pe o cutie deschide procesul.` : `Cum lucrează ${stare.inst.loc.nume}: procesele și activitățile lor. Cazurile nu stau aici, ci acolo unde lucrează oamenii.` })],
      // ciornele omului care lucrează sau îi așteaptă hotărârea: mereu sus, sub frază
      ciorne: pr.lista.filter((x) => x.aOmului && (x.nou || !x.proces)).map((x) => h('div', { clasa: 'sch-banner propunere ciorna' }, h('div', { style: 'flex:1' },
        h('b', { text: x.stare === 'lucreaza' ? 'Asistentul citește imaginea și scrie ciorna…' : x.proces ? `Ciornă: ${x.titlu}` : 'Ciorna nu s-a putut scrie' }), h('span', { clasa: 'sub', text: x.stare === 'eroare' ? x.mesaj : x.rezumat || '' })),
        x.proces && x.stare !== 'lucreaza' ? h('a', { clasa: 'buton linie mic', href: `#/proces/${x.proces}` }, 'Deschide ciorna') : null,
        x.stare !== 'lucreaza' ? h('button', { clasa: 'buton text mic', type: 'button', laclick: () => hotaraste(x, 'renunta') }, 'Renunță') : null)),
      // 2.22.0: obiectele organizației se deschid de aici (n-au rând în meniu)
      obiecte: N2 ? N2.spreObiecte() : null,
      // 2.3.0: o diagramă pe care organizația o are deja devine ciorna unui proces nou
      diagrama: window.Diagrama ? h('div', { clasa: 'sch-unelte' }, aduDiagrama(null), h('span', { clasa: 'mic', text: 'O diagramă veche sau o poză cu o tablă devine ciorna unui proces nou, pe diagramă.' })) : null,
      // fluxurile întâi (fluxul de valoare primul): cu ordinea scrisă, desenul; fără ea, harta de azi
      fluxuri: grupuri.length ? S.fluxuri.map((f) => (f.flux ? fluxul(f, S.sprijin.length > 0) : grupDeAzi(f.grup, L.esteFluxulDeValoare(f.grup.element) ? faraOrdine(f.grup) : null)))
        : h('p', { clasa: 'gol' }, ic('workflow'), h('b', { text: 'Niciun macroproces și niciun proces încă.' })),
      sprijin: S.sprijin.length ? [h('h2', { clasa: 'sprijin-t' }, 'Ce sprijină fluxul'), h('div', { clasa: 'sprijin' }, S.sprijin.map(banda))] : null,
      restul: grupuri.length ? S.restul.map((g) => grupDeAzi(g)) : null,
    };
    return L.ordineaOperational(S.cuFlux).map((p) => parti[p]);
  }

  // Harta proceselor unui macroproces, desenată de aceeași funcție ca diagrama; un clic pe un proces îi deschide pagina.
  // (2.3.0) Sub hartă, „Adu o diagramă”: o diagramă veche devine ciorna unui proces nou.
  function hartaProceselor(g) {
    const { g: graf, model } = window.Diagrama.hartaGraf(stare.idx, g.procese, g.titlu);
    const orient = tel() ? 'vert' : 'oriz';
    const Lz = window.Diagrama.aseaza(graf, { orient, masoara });
    // la scara literei omului (contractul 1.10), ca diagrama procesului
    const k = VS && VS.scara ? VS.scara() : 1;
    const svg = inPagina(window.Diagrama.deseneaza(Lz, { model, ctx: window.Diagrama.contextDin(stare.idx), forme: window.Iconita ? window.Iconita.forme : null, stil: window.Diagrama.STIL, titlu: `Harta proceselor: ${g.titlu}`, zoom: k }));
    const deschide = (ev) => { const t = ev.target.closest('[data-nod]'); const n = t && graf.N[t.dataset.nod]; if (n && n.proces) location.hash = `#/proces/${n.proces}`; };
    svg.addEventListener('click', deschide);
    svg.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); deschide(ev); } });
    return h('div', { clasa: 'sch-panza sch-harta' }, h('div', { clasa: 'sch-derulare' }, h('div', { clasa: 'sch-foaie', style: `width:${Math.round(Lz.W * k)}px;height:${Math.round(Lz.H * k)}px` }, svg))); // px: geometria diagramei
  }

  // Cine face o activitate, cu omul întâi, și activitățile procesului în ordine: piesele comune (comun.js), cu
  // legăturile spre paginile founderOS (rolul, activitatea).
  const hrefRol = (id) => `#/rol/${id}`;
  const cineFaceEl = (a) => P.cineFaceEl(a, hrefRol);
  const flux = (p) => P.fluxul(p, { hrefActivitate: (a) => `#/activitate/${a.id}`, hrefRol });

  // „Schimbă cu agentul” (sesiunea rolului pe proces sau activitate) și „Scrie o observație”, pe un element al modelului.
  function schimbaSiObserva(e, rolId, placeholder) {
    const r = agentulRolului(rolId);
    const nume = r ? L.numeActor(stare.idx, `rol:${r}`) : null;
    const ag = deschizator('Schimbă cu asistentul', agentul({ element: e.cheie, rol: r, numeRol: nume || 'Sesiunea', titlu: nume ? L.numeResponsabil(stare.idx, `rol:${r}`) : 'Într-o sesiune', placeholder,
      textInPlus: `Omul vrea să schimbe modelul (${e.cheie}). Arată-i schimbarea înainte s-o scrii în fișierele modelului; scrie-o doar după ce o acceptă, iar în nota sesiunii spune din ce observație sau proiect vine, dacă ți-o spune.` }), 'buton', 'sparkles');
    const form = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(form);
      if (!v.text) { anunta('Scrie ce ai observat.'); return; }
      scrie('observatie.adauga', { text: v.text, fel: v.fel || 'problema', despre: e.cheie }, { mesaj: 'Observația e în Jurnalul Operațional.' });
    } }, camp('Ce ai observat?', h('textarea', { name: 'text', placeholder: 'de exemplu: clienții întreabă de două ori de termen' })),
    camp('Felul', alege('fel', Object.keys(L.FEL_OBSERVATIE).map((k) => ({ valoare: k, text: L.FEL_OBSERVATIE[k] })), 'problema')),
    h('p', { clasa: 'mic', text: `Pleacă în Jurnal cu ${L.TIPURI[e.tip]} „${e.titlu}”, deja completat.` }), h('button', { clasa: 'buton', type: 'submit' }, cuIc('send', 'Trimite în Jurnal')));
    // pe locul personal nu e Jurnal de scris (24 nov.): propunerile de schimbare le face asistentul
    if (personal()) return [h('div', { clasa: 'actiuni' }, ag.buton), ag.zona];
    const obs = deschizator('Scrie o observație', form, 'buton linie', 'lightbulb');
    return [h('div', { clasa: 'actiuni' }, ag.buton, obs.buton), ag.zona, obs.zona];
  }

  // Ce s-a schimbat la un element: din istoricul Git, și observațiile închise cu „schimbarea modelului”.
  function ceSaSchimbat(cheie) {
    const sch = L.schimbarileElementului(stare.inst, cheie);
    const din = L.cereriObservatiei(stare.idx, cheie);
    if (!sch.length && !din.length) return null;
    return [h('h2', { text: 'Ce s-a schimbat' }), h('ul', { clasa: 'randuri' },
      sch.map((s) => h('li', {}, h('div', {}, h('span', { text: s.subiect }), h('span', { clasa: 'sub', text: `${L.ziRelativa(s.la)} · ${s.cine}${s.autonom ? ' (o rulare autonomă)' : ''} · ${s.elemente.map((k) => (stare.idx.element(k) || { titlu: k }).titlu).join(', ')}` })))),
      din.map((o) => h('li', {}, h('div', {}, h('span', {}, 'Cerută de ', h('a', { href: `#/observatie/${o.id}`, text: `observația din ${L.ziRelativa(o.campuri.la)}` }), `: „${o.titlu}”`), h('span', { clasa: 'sub', text: `${L.numeActor(stare.idx, o.campuri.de)} · închisă de ${L.numeActor(stare.idx, o.campuri.inchisaDe)}` })))))];
  }

  function proces(id) {
    // 2.3.0: un proces nou, încă doar în propunerea omului (ciorna dintr-o imagine), se arată din propunere
    const real = stare.idx.element(`proces:${id}`);
    const ciorna = !real ? propunereaMea(id) : null;
    const idx = ciorna ? idxCu(ciorna.elemente, [id]) : stare.idx;
    const p = idx.element(`proces:${id}`);
    if (!p) return [inapoi('#/operational', cap('operational')), h('h1', { text: 'Procesul nu e aici' })];
    if (ciorna) {
      const img = pr.imagineNoua;
      return [inapoi('#/operational', cap('operational')), felul('proces', true, null, p), h('h1', { text: `Ciornă: ${p.titlu}` }),
        h('p', { clasa: 'fraza', text: 'Asistentul a citit imaginea și a scris ciorna procesului. Unde imaginea nu spune destul, a pus „?”. Ciorna nu e încă în modelul organizației.' }),
        img ? h('figure', { clasa: 'sch-imagine' }, h('img', { src: img.url, alt: 'Imaginea adusă' }), h('figcaption', { text: `Imaginea adusă: ${img.nume}` })) : null,
        window.Diagrama ? diagramaProcesului(p) : null];
    }
    const primulRol = (idx.toate('activitate').find((a) => a.id.split('/')[0] === id && agentulRolului(a.campuri.rol)) || { campuri: {} }).campuri.rol || null;
    // 1.5: „Listă” sau „Diagramă”, alegerea omului, ținută în locul lui personal
    const vedere = stare.inst.om.vedereProces === 'diagrama' && window.Diagrama ? 'diagrama' : 'lista';
    const mea = propunereaMea(id);
    const rez = (p.campuri.sfarsituri || []).find((s) => s.fel === 'rezultat');
    const urmator = rez && rez.proces ? idx.element(rez.proces) : null;
    const areActivitati = idx.copii(p.cheie, ['activitate', 'subproces']).length > 0;
    // 2.41.0: cazurile fără ștafetă se lucrează aici; nu pe locul personal și nu la procesele despre founderOS
    const cuCazuri = !personal() && p.campuri.grup !== 'founderos';
    const inAlt = !L.inBaza(p);
    const bannerMea = vedere === 'lista' && mea ? h('div', { clasa: 'sch-banner propunere' }, h('div', { style: 'flex:1' }, h('b', { text: 'Ai o propunere deschisă pe acest proces' }), h('span', { clasa: 'sub', text: mea.rezumat || 'Se vede desenată pe „Diagramă”.' })), butoanePropunere(mea)) : null;
    // (cu o propunere deschisă, desenată pe „Diagramă”, pagina rămâne a diagramei)
    if (cuCazuri && !areActivitati && !inAlt && !(vedere === 'diagrama' && mea)) return procesFaraActivitati(p, primulRol, bannerMea);
    return [
      inapoi('#/operational', cap('operational')),
      felul('proces', true, null, p),
      h('h1', { text: p.titlu }),
      h('p', { clasa: 'fraza' }, `${L.pornesteText(idx, p)}.${p.campuri.rezultat ? ` Se termină cu: ${p.campuri.rezultat}.` : ''}`,
        urmator ? [' Apoi cazul trece în ', h('a', { href: `#/proces/${urmator.id}`, text: urmator.titlu }), '.'] : null),
      // pe locul personal, rutina e a omului: fără unde se lucrează cazurile
      personal() ? null : undeCazuri(p),
      cuCazuri && inAlt ? cazurileInAfara(p) : null,
      p.campuri.grup !== 'founderos' && p.campuri.sistemDeLucru && p.campuri.sistemDeLucru.id !== 'baza' && idx.toate('activitate').some((a) => a.id.split('/')[0] === id && a.campuri.felDeLucru === 'autonom')
        ? h('div', { clasa: 'avertisment', text: 'O activitate autonomă a acestui proces nu rulează încă: asistentul lucrează în alt sistem de lucru abia cu legătura care lucrează (tranșa B). Până atunci, o face titularul rolului.' }) : null,
      areActivitati ? vederiProces(vedere) : h('h2', { text: 'Activitățile, în ordine' }),
      // în „Listă”, o propunere deschisă se spune: se vede pe „Diagramă”
      vedere === 'lista' && mea ? h('div', { clasa: 'sch-banner propunere' }, h('div', { style: 'flex:1' }, h('b', { text: 'Ai o propunere deschisă pe acest proces' }), h('span', { clasa: 'sub', text: mea.rezumat || 'Se vede desenată pe „Diagramă”.' })), butoanePropunere(mea)) : null,
      vedere === 'lista' ? atasatele(id).map((x) => h('div', { clasa: 'sch-banner atasata' }, h('div', { style: 'flex:1' }, h('b', { text: `${L.numeActor(stare.idx, x.de)} propune o schimbare` }), h('span', { clasa: 'sub', text: `${x.rezumat || ''} Se vede desenată pe „Diagramă”.` })))) : null,
      !areActivitati && vedere !== 'diagrama' ? h('p', { clasa: 'mic', text: 'Procesul nu are încă activități.' }) : vedere === 'diagrama' ? diagramaProcesului(p) : flux(p),
      cuCazuri && !inAlt && areActivitati ? cazurileVechi(p) : null,
      // în „Diagramă”, schimbarea se cere lângă desen; „Listă” păstrează sesiunea rolului pe proces
      vedere === 'lista' ? schimbaSiObserva(p, primulRol, 'de exemplu: mută verificarea datelor înainte de ofertă') : null,
      ceSaSchimbat(p.cheie),
    ];
  }

  // ---------- Diagrama procesului (2.2.0, contractul 1.5; docs/diagrama-procesului.md, raportul 33a) ----------
  // Desenul îl face `diagrama.js`, din model, de fiecare dată; pânza, clicul și sertarul sunt ale `diagrama-vedere.js`,
  // aceleași ca în Zona de lucru (raportul 35a). Aici: ce are în plus founderOS (propunerea, „cum a fost”,
  // „Schimbă vorbind”, observațiile, scoaterea ca imagine), pus prin cârligele sertarului și ale clicului.

  const VS = window.VedereDiagrama ? window.VedereDiagrama(P, { randeaza: () => randeaza(), hrefRol, hrefObiect: (id) => (stare.idx.element(`obiect:${id}`) ? `#/obiect/${id}` : null) }) : null;
  const sch = VS ? VS.sch : {};
  const { tel, masoara, multime, inPagina } = VS || {};

  // ---------- Propunerea (2.3.0, contractul 1.6; docs/diagrama-procesului.md, punctul 3; raportul 34a) ----------
  // O schimbare a modelului cerută din pagină e o propunere a omului până la „Păstrează”: o citim din server
  // (`GET /contract/propuneri`), o desenăm cu aceleași funcții, peste modelul de acum, cu diferența. În pagină se țin
  // doar alegerile de acum: locul arătat pe diagramă, propunerea din Jurnal deschisă pe diagramă, ziua din „Cum a fost”.
  // 2.42.0: `adauga` (locul „+” ales pentru o activitate nouă) și `unealta` (Redenumește, Mută, Șterge, deschisă în sertar)
  const pr = { lista: [], urmarite: new Set(), context: {}, arata: {}, istoric: {}, imagine: {}, nou: null, adauga: {}, unealta: {} };
  const alProceselor = (ids) => (e) => ids.some((x) => e.cheie === `proces:${x}` || e.cheie.startsWith(`activitate:${x}/`) || e.cheie.startsWith(`subproces:${x}/`));
  // Indexul instantaneului, cu elementele unui proces înlocuite (propunerea, procesul de la o dată).
  function idxCu(elemente, ids) {
    return L.indexeaza(Object.assign({}, stare.inst, { elemente: stare.inst.elemente.filter((e) => !alProceselor(ids)(e)).concat(elemente) }));
  }
  const propunereaMea = (pid) => pr.lista.find((x) => x.aOmului && x.proces === pid) || null;
  const atasatele = (pid) => pr.lista.filter((x) => x.observatie && x.proces === pid);
  function incarcaPropuneri() {
    return cere('GET', '/contract/propuneri').then((r) => {
      if (r.json.eroare) return;
      pr.lista = r.json.propuneri || [];
      pr.lista.filter((x) => x.stare === 'lucreaza' && x.lucrare).forEach((x) => urmaresteLucrarea(x.lucrare));
      // o ciornă dintr-o imagine, pentru un proces nou: când agentul a scris procesul, pagina lui se deschide
      const n = pr.nou && pr.lista.find((x) => x.id === pr.nou);
      if (n && n.stare !== 'lucreaza' && n.proces) { pr.nou = null; location.hash = `#/proces/${n.proces}`; }
    }).catch(() => {});
  }
  // Reîmprospătarea (comun.js; hotărârea lui Liviu, 24 nov.): ce mai citește aplicația pe lângă instantaneu, propunerile
  // și, pe Pagina omului, „Activitatea mea” adunată și destinatarii. Întoarce dacă s-a schimbat ceva; nu desenează.
  function recitesteAplicatia() {
    const inainte = JSON.stringify(pr.lista);
    return Promise.all([incarcaPropuneri().then(() => JSON.stringify(pr.lista) !== inainte), personal() && PO.reimprospateaza ? PO.reimprospateaza() : false])
      .then((l) => l.some(Boolean));
  }
  function urmaresteLucrarea(id) {
    if (pr.urmarite.has(id)) return;
    pr.urmarite.add(id);
    const o = setInterval(() => {
      cere('GET', `/server/sesiune/${id}`).then((r) => {
        if (!r.json.eroare && r.json.stare === 'lucreaza') return;
        clearInterval(o);
        pr.urmarite.delete(id);
        incarcaPropuneri().then(() => { pr.lista.forEach((x) => anuntaSeparat(x.proces)); randeaza(); spune(r.json.stare === 'gata' ? 'Propunerea e pe diagramă.' : 'Asistentul n-a putut termina; vezi mesajul de sub diagramă.'); });
      }).catch(() => {});
    }, 3000);
  }
  // Numele agentului care lucrează pe proces (ca serverul: primul rol cu agent al activităților, apoi agentul personal).
  function agentulProcesului(pid) {
    const r = stare.idx.toate('activitate').filter((a) => a.id.split('/')[0] === pid).map((a) => a.campuri.rol).find((x) => x && agentulRolului(x) && stare.idx.element(`rol:${x}`));
    if (r) { const e = stare.idx.element(`rol:${r}`); return { nume: e.campuri.personaj || e.titlu, ref: `rol:${r}`, cine: `${e.campuri.personaj || e.titlu} (asistentul rolului ${e.campuri.functie || e.titlu})` }; }
    const ap = stare.inst.om.agentPersonal;
    return ap ? { nume: ap.personaj, ref: `asistent:${stare.inst.om.id}`, cine: `${ap.personaj}, asistentul tău personal` } : { nume: 'Asistentul', ref: null, cine: 'asistentul' };
  }
  // Cererea omului: pe propunerea lui deschisă sau pe una nouă; cu locul arătat; cu o imagine.
  function trimiteCererea(pid, text, extra) {
    const mea = pid ? propunereaMea(pid) : null;
    const ctx = pid ? pr.context[pid] : null;
    const corp = Object.assign({ text }, mea ? { propunere: mea.id } : pid && stare.idx.element(`proces:${pid}`) ? { proces: pid } : {}, ctx ? { loc: ctx.text } : {}, extra || {});
    return cere('POST', '/server/propunere', corp).then((r) => {
      if (r.json.eroare) { anunta(r.json.eroare.mesaj); return null; }
      if (pid) { pr.context[pid] = null; anuntaSeparat(pid, true); }
      stare.ciorna = false;
      if (!pid) pr.nou = r.json.propunere;
      urmaresteLucrarea(r.json.lucrare);
      return incarcaPropuneri().then(() => { randeaza(); return r.json; });
    });
  }
  function hotaraste(prop, ce) {
    const corp = prop.observatie ? { observatie: prop.observatie } : {};
    return cere('POST', `/server/propunere/${prop.id}/${ce}`, corp).then((r) => {
      if (r.json.eroare) { anunta(r.json.eroare.mesaj); return; }
      if (prop.proces) { pr.context[prop.proces] = null; pr.arata[prop.proces] = null; anuntaSeparat(prop.proces, true); }
      sch.sertar = null; sch.ales = null;
      const nou = prop.nou;
      return incarca().then(incarcaPropuneri).then(() => {
        if (ce === 'renunta' && nou) location.hash = '#/operational';
        randeaza();
        spune(ce === 'pastreaza' ? 'Am păstrat schimbarea: e în model, pentru toți, și e salvată.' : ce === 'trimite' ? 'Propunerea e în Jurnal, ca observație; un administrator o păstrează de acolo.' : 'Am renunțat; procesul a rămas cum era.');
      });
    });
  }
  // Ce se desenează pentru procesul `pid`: modelul de acum, propunerea (cu diferența) sau procesul de la o dată.
  function vedereaDiagramei(pid) {
    const S = window.Diagrama;
    const ist = pr.istoric[pid];
    if (ist && ist.date) {
      const idxV = idxCu(ist.date.elemente, [pid]);
      const vechi = S.modelDin(idxV, pid);
      if (!ist.dif) return { fel: 'istoric', idx: idxV, model: vechi, dif: null };
      const d = S.diferenta(vechi, S.modelDin(stare.idx, pid));
      return { fel: 'istoric', idx: stare.idx, model: d.model, vechi, dif: d.dif, noi: d.noi, numar: d.numar };
    }
    const prop = propunereaMea(pid) || (pr.arata[pid] ? pr.lista.find((x) => x.id === pr.arata[pid]) : null);
    if (prop && prop.elemente.some((e) => e.cheie === `proces:${pid}`)) {
      const idxP = idxCu(prop.elemente, [pid]);
      const acum = stare.idx.element(`proces:${pid}`) ? S.modelDin(stare.idx, pid) : null;
      const d = S.diferenta(acum, S.modelDin(idxP, pid));
      return { fel: 'propunere', prop, idx: idxP, model: d.model, vechi: acum, dif: d.dif, noi: d.noi, numar: d.numar };
    }
    return { fel: 'acum', prop, idx: stare.idx, model: S.modelDin(stare.idx, pid), dif: null };
  }
  // ---------- Gesturile cu mouse-ul (2.42.0, contractul 1.27; docs/diagrama-procesului.md, punctul 3) ----------
  // Trasă pe altă bandă, redenumită (dublu clic sau din sertar), adăugată la un „+”, ștearsă: fiecare gest scrie în
  // propunerea omului, prin server (`nucleu/gesturi-diagrama.js`), ca schimbarea vorbind. Nu pe telefon, nu pe un proces
  // nou (ciorna), nu pe „Cum a fost” și nu cât agentul lucrează la propunere.
  const gesturiPermise = (p, v) => !!window.Diagrama && !tel() && v.fel !== 'istoric' && !(v.prop && (v.prop.observatie || v.prop.stare === 'lucreaza' || v.prop.nou)) && !!stare.idx.element(`proces:${p.id}`);
  function gest(p, d, corp) {
    const mea = propunereaMea(p.id);
    return cere('POST', '/server/propunere/gest', Object.assign({ proces: p.id, propunere: mea ? mea.id : null, benzi: window.Diagrama.benzileVazute(d.L) }, corp)).then((r) => {
      if (r.json.eroare) { anunta(r.json.eroare.mesaj); return null; }
      pr.unealta[p.id] = null; pr.adauga[p.id] = null; stare.ciorna = false;
      if (corp.fel === 'sterge') { sch.sertar = null; sch.ales = null; }
      anuntaSeparat(p.id, true);
      return incarcaPropuneri().then(() => { randeaza(); spune(`${r.json.rezumat} Se vede ca propunere, până o păstrezi sau renunți la ea.`); return r.json; });
    });
  }
  function inapoiUnPas(prop) {
    return cere('POST', `/server/propunere/${prop.id}/inapoi`, {}).then((r) => {
      if (r.json.eroare) { anunta(r.json.eroare.mesaj); return; }
      if (prop.proces) anuntaSeparat(prop.proces, true);
      return incarcaPropuneri().then(() => { randeaza(); spune('Am dat înapoi ultimul gest.'); });
    });
  }
  // Rolurile organizației, pentru „cine o face” și „mută pe altă bandă”: funcția, cu titularii.
  function rolurileOrganizatiei() {
    const ctx = window.Diagrama.contextDin(stare.idx);
    return stare.idx.toate('rol').map((r) => { const x = ctx.rol(r.id); return { valoare: r.id, text: x ? `${x.titlu}${x.titulari.length ? ` · ${x.titulari.join(', ')}` : ''}` : r.id }; })
      .sort((a, b) => a.text.localeCompare(b.text, 'ro'));
  }
  // Locul arătat, în cuvinte, pentru „Schimbă vorbind”.
  const numeNodului = (N, id) => { const n = N[id]; if (!n) return id; return n.fel === 'decizie' ? `decizia „${n.titlu}”` : n.fel === 'start' ? 'început' : n.fel === 'sfarsit' ? `sfârșitul „${n.titlu}”` : `„${n.titlu}”`; };
  const spreVorbind = (p, c) => { pr.context[p.id] = c; pr.adauga[p.id] = null; pr.unealta[p.id] = null; sch.sertar = null; randeaza(); setTimeout(() => { const x = document.querySelector('.sch-vorbeste textarea'); if (x) { x.focus(); x.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, 30); };
  // „+”: activitatea nouă, cu numele și cine o face; unde nu se poate cu mouse-ul, doar „Spune agentului”.
  function dialogAdauga(p, d) {
    const a = pr.adauga[p.id];
    const N = d.g.N;
    if (!a || !N[a.de] || !N[a.la] || !gesturiPermise(p, d.v)) return null;
    const unde = window.Diagrama.loculAdaugarii(d.g, a.de, a.la);
    const intre = `între ${numeNodului(N, a.de)} și ${numeNodului(N, a.la)}`;
    const inchide = () => { pr.adauga[p.id] = null; randeaza(); };
    const rolAl = (n) => (n && n.ref && d.m.activitate[n.ref] ? d.m.activitate[n.ref].rol : null);
    const roluri = rolurileOrganizatiei();
    const implicit = rolAl(N[a.de]) || rolAl(N[a.la]) || (roluri[0] || {}).valoare;
    const form = unde ? h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(form);
      if (!String(v.titlu || '').trim()) { anunta('Scrie numele activității.'); return; }
      gest(p, d, { fel: 'adauga', titlu: v.titlu, rol: v.rol, unde });
    } }, camp('Numele activității', h('input', { type: 'text', name: 'titlu', maxlength: '120', autocomplete: 'off', placeholder: 'de exemplu: Verificarea stocului de cutii' })),
    camp('Cine o face', alege('rol', roluri, implicit)),
    h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'submit' }, ic('plus'), h('span', { text: 'Adaugă' })))) : null;
    setTimeout(() => { const x = document.querySelector('#sch-sertar input[name="titlu"]'); if (x && !x.value) x.focus(); }, 30);
    return h('aside', { id: 'sch-sertar', role: 'dialog', 'aria-label': 'Activitate nouă', lakeydown: (ev) => { if (ev.key === 'Escape') inchide(); } },
      h('div', { clasa: 'sch-sertar-cap' }, h('div', { style: 'flex:1' }, h('div', { clasa: 'supra', text: 'Activitate nouă' }), h('h3', { text: intre.replace(/^./, (c) => c.toUpperCase()) })),
        h('button', { clasa: 'inchide', type: 'button', 'aria-label': 'Închide', laclick: inchide }, ic('x'))),
      h('div', { clasa: 'sch-sertar-corp' }, form || h('p', { clasa: 'mic', text: 'Aici activitatea nouă se pune vorbind: spune-i asistentului ce vrei, iar el o așază.' }),
        form ? h('p', { clasa: 'mic', text: 'Apare pe diagramă ca propunere. Pașii, procedura și ce primește și ce dă mai departe le scrii apoi, cu asistentul.' }) : null),
      h('div', { clasa: 'sch-sertar-subsol' }, h('button', { clasa: form ? 'buton linie' : 'buton', type: 'button', laclick: () => spreVorbind(p, { text: intre, muchie: `${a.de}>${a.la}` }) }, ic('message-circle'), h('span', { text: 'Spune asistentului ce vrei aici' }))));
  }
  // Sertarul activității: „Redenumește”, „Mută pe altă bandă”, „Șterge”, cu ce cere fiecare.
  function unelteActivitate(p, d, a) {
    if (!a || a.scos || !gesturiPermise(p, d.v)) return null;
    const id = idDin(a.cheie);
    const u = pr.unealta[p.id] && pr.unealta[p.id].id === id ? pr.unealta[p.id] : null;
    const deschide = (fel) => { pr.unealta[p.id] = u && u.fel === fel ? null : { fel, id }; randeaza(); };
    const buton = (fel, iconita, text) => h('button', { clasa: 'buton linie', type: 'button', 'aria-pressed': String(!!u && u.fel === fel), laclick: () => deschide(fel) }, ic(iconita), h('span', { text }));
    return [buton('redenumeste', 'pencil', 'Redenumește'), buton('muta', 'users', 'Mută pe altă bandă'), buton('sterge', 'x', 'Șterge'), u ? zonaUneltei(p, d, a, id, u) : null];
  }
  const idDin = (cheie) => String(cheie).split('/').slice(-1)[0];
  function zonaUneltei(p, d, a, id, u) {
    const zona = (...k) => h('div', { clasa: 'sch-unealta' }, k);
    const vorbind = () => h('button', { clasa: 'buton', type: 'button', laclick: () => spreVorbind(p, { text: `cutia „${a.titlu}”`, muchie: null }) }, ic('message-circle'), h('span', { text: 'Spune asistentului' }));
    if (u.fel === 'redenumeste') {
      const form = h('form', { clasa: 'formular', lasubmit: (ev) => { ev.preventDefault(); const t = String(valori(form).titlu || '').trim(); if (!t) { anunta('Scrie numele.'); return; } gest(p, d, { fel: 'redenumeste', activitate: id, titlu: t }); } },
        camp('Numele nou', h('input', { type: 'text', name: 'titlu', value: a.titlu, maxlength: '120', autocomplete: 'off' })),
        h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'submit' }, ic('check'), h('span', { text: 'Salvează' })), h('span', { clasa: 'mic', text: 'sau dublu clic pe cutie' })));
      setTimeout(() => { const x = form.querySelector('input'); if (x) { x.focus(); x.select(); } }, 30);
      return zona(form);
    }
    if (u.fel === 'muta') {
      const roluri = rolurileOrganizatiei().filter((r) => r.valoare !== a.rol);
      const form = h('form', { clasa: 'formular', lasubmit: (ev) => { ev.preventDefault(); gest(p, d, { fel: 'muta', activitate: id, rol: valori(form).rol }); } },
        camp('Pe banda cui', alege('rol', roluri, null)),
        h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'submit' }, ic('check'), h('span', { text: 'Mută' })), h('span', { clasa: 'mic', text: 'sau trage cutia pe altă bandă' })));
      return zona(form);
    }
    // Șterge: ce s-ar strica se spune înainte, din modelul propus (cum ar fi după gesturile de până acum)
    const m = window.Diagrama.modelDin(d.v.idx, p.id) || d.m;
    const subAl = (m.subprocese || []).find((s) => s.activitati.includes(id));
    const titluSub = (s) => s.titlu || s.cand || s.id;
    const pleaca = (m.subprocese || []).find((s) => s.dupa === id);
    if (a.decizie) return zona(h('p', { clasa: 'mic', text: `Pe „${a.titlu}” stă decizia „${a.decizie.intrebare || '?'}”. O ștergi vorbind, ca asistentul să știe unde duc de acum ieșirile ei.` }), vorbind());
    if (subAl && subAl.activitati.length === 1) return zona(h('p', { clasa: 'mic', text: `„${a.titlu}” e singura activitate a subprocesului „${titluSub(subAl)}”. Subprocesul se scoate vorbind.` }), vorbind());
    if (pleaca) return zona(h('p', { clasa: 'mic', text: `Subprocesul „${titluSub(pleaca)}” pornește după „${a.titlu}”. O ștergi vorbind, ca asistentul să știe de unde pornește de acum.` }), vorbind());
    const chemat = (m.chemate || []).find((c) => c.dupa === id || c.apoi === id);
    if (chemat) return zona(h('p', { clasa: 'mic', text: `Procesul „${chemat.titlu}” ${chemat.dupa === id ? `se cheamă după „${a.titlu}”` : `se întoarce la „${a.titlu}”`}. O ștergi vorbind, ca asistentul să știe de unde se cheamă și unde se întoarce de acum.` }), vorbind());
    const intorc = (m.subprocese || []).filter((s) => s.apoi === id);
    const unde = intorc.length ? alege('intoarcere', m.activitati.filter((x) => x !== id && m.activitate[x]).map((x) => ({ valoare: x, text: `la „${m.activitate[x].titlu}”` })), null, 'mai departe, de unde a plecat') : null;
    const form = h('form', { clasa: 'formular', lasubmit: (ev) => { ev.preventDefault(); gest(p, d, Object.assign({ fel: 'sterge', activitate: id }, unde ? { intoarcere: valori(form).intoarcere || '' } : {})); } },
      h('p', { clasa: 'mic', text: `„${a.titlu}” iese din proces, cu pașii și procedura ei. Pe diagramă se vede tăiată, până la „Păstrează”; „Renunță” o aduce înapoi.` }),
      unde ? camp(`Subprocesul „${titluSub(intorc[0])}” se întoarce aici. De acum se întoarce:`, unde) : null,
      h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton rau', type: 'submit' }, ic('x'), h('span', { text: 'Șterge' }))));
    return zona(form);
  }

  // Rândul în cuvinte: ce a spus agentul că s-a schimbat, plus câte apar, dispar și se schimbă.
  function randulSchimbarii(v) {
    const n = v.numar || { apare: 0, dispare: 0, schimbat: 0 };
    const bucati = [n.apare ? `${n.apare} ${n.apare === 1 ? 'apare' : 'apar'}` : null, n.dispare ? `${n.dispare} ${n.dispare === 1 ? 'dispare' : 'dispar'}` : null, n.schimbat ? `${n.schimbat} ${n.schimbat === 1 ? 'se schimbă' : 'se schimbă'}` : null].filter(Boolean);
    return bucati.length ? `Pe diagramă: ${bucati.join(', ')}.` : 'Pe diagramă nu se schimbă nimic încă.';
  }

  const vederiProces = (vedere) => VS.vederi(vedere, 'Activitățile, în ordine');

  // Ce se desenează acum pentru procesul `p` (2.3.0: `v`, din vedereaDiagramei: modelul de acum, propunerea sau procesul
  // de la o dată); „?” stă pe golurile care opresc lucrul și pe ce a ghicit agentul.
  function desenul(p, orient, pentruScoatere, v = vedereaDiagramei(p.id)) {
    const acum = v.fel === 'acum';
    const arata = !pentruScoatere && v.fel !== 'istoric' && !(v.prop && v.prop.observatie);
    const ctxAles = pr.context[p.id];
    return VS.desenul(p, orient, {
      v, pentruScoatere, arata, manere: arata, locAles: ctxAles && ctxAles.muchie ? ctxAles.muchie : null,
      marci: pentruScoatere || !acum ? {} : L.marciProcesului(stare.inst, p.id), obs: pentruScoatere || !acum ? {} : L.observatiiPeActivitati(stare.idx, p.id),
    });
  }

  // Diagrama deschisă separat (2.6.0): cât fila ei e deschisă, aici diagrama stă strânsă; locul arătat acolo („+”, o
  // săgeată, „Schimbă aici”) ajunge în „Schimbă vorbind”. `deUrmarit` e diagrama paginii de acum, spusă la desenare.
  let deUrmarit = null;
  const cheiaSeparata = (pid) => VS.cheiaDiagramei('proces', pid);
  const anuntaSeparat = (pid, faraLoc) => { if (VS && pid) VS.spuneSchimbat(cheiaSeparata(pid), faraLoc); };
  function loculAratatSeparat(pid, a) {
    const x = document.querySelector('.sch-vorbeste textarea');
    const scris = x ? x.value : '';
    pr.context[pid] = { text: a.text, muchie: a.muchie || null };
    randeaza();
    const y = document.querySelector('.sch-vorbeste textarea');
    if (y) { y.value = scris; y.focus(); y.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }

  function diagramaProcesului(p) {
    const d = desenul(p, tel() ? 'vert' : 'oriz');
    const v = d.v;
    const ist = pr.istoric[p.id];
    const real = !!stare.idx.element(`proces:${p.id}`);
    const cheie = cheiaSeparata(p.id);
    const poateCere = v.fel !== 'istoric' && !(v.prop && v.prop.observatie);
    deUrmarit = { cheie, laArata: poateCere ? (a) => loculAratatSeparat(p.id, a) : null };
    const strans = VS.eSeparata(cheie);
    const lam = VS.lamurit(p, d, 'Le lămurește cine poate schimba procesul, cu asistentul („Schimbă vorbind”, sub diagramă).');
    return [
      h('div', { clasa: 'sch-unelte' },
        lam.buton,
        real ? h('button', { clasa: 'buton linie', type: 'button', 'aria-pressed': String(!!ist), laclick: () => { pr.istoric[p.id] = ist ? null : { la: laInceputIstoric(p.id), date: null, dif: false }; sch.sertar = null; sch.ales = null; if (!ist) cereIstoricul(p.id); else randeaza(); } }, ic('history'), h('span', { text: 'Cum a fost' })) : null,
        v.fel !== 'istoric' ? aduDiagrama(p.id) : null,
        h('button', { clasa: 'buton linie', type: 'button', laclick: () => scoateImaginea(p) }, ic('download'), h('span', { text: 'Scoate ca imagine' })),
        strans ? null : VS.butonSeparat(cheie, `#/diagrama/${p.id}`)),
      lam.zona,
      ist ? bannerIstoric(p, v, ist) : null,
      v.fel === 'propunere' ? bannerPropunere(p, v) : null,
      v.fel !== 'istoric' ? atasatele(p.id).filter((x) => x !== v.prop).map((x) => bannerAtasata(p, x)) : null,
      v.fel !== 'istoric' ? VS.randGoluri(d) : null,
      strans ? VS.stransa(cheie, poateCere ? 'Aici rămân propunerea și „Schimbă vorbind”. În fereastra ei, un clic pe un „+”, pe o săgeată sau pe „Schimbă aici” alege locul despre care vorbești. Când o închizi, diagrama se întoarce aici.' : null)
        : h('div', { style: 'margin-top:var(--s-3)' }, VS.panza(p, d, { legenda: 'model', alteClicuri: clicPeDiagrama,
          // 2.42.0: trasă pe altă bandă și redenumită pe loc (dublu clic)
          gesturi: gesturiPermise(p, v) ? { muta: (n, b) => gest(p, d, { fel: 'muta', activitate: n.ref, rol: b.rol }), redenumeste: (n, t) => gest(p, d, { fel: 'redenumeste', activitate: n.ref, titlu: t }), refuz: (t) => anunta(t) } : null })),
      dialogScoate(p) || (strans ? null : dialogAdauga(p, d) || sertarul(p, d)),
      ist && ist.dif ? listaSchimbarilor(p, ist) : null,
      v.fel !== 'istoric' && !(v.prop && v.prop.observatie) ? casetaVorbeste(p, v) : null,
    ];
  }

  // Diagrama în fila ei („Deschide separat”, 2.6.0): pe toată fereastra, fără meniu, doar de văzut. Arată ce arată și
  // pagina procesului (modelul de acum sau propunerea omului, cu diferența) și se ține la zi cu recitirea; schimbarea
  // („Schimbă vorbind”, „Păstrează”, „Renunță”) rămâne în pagina procesului, ca modelul să se schimbe dintr-un singur loc.
  function diagramaSeparata(id) {
    const real = stare.idx.element(`proces:${id}`);
    const ciorna = !real ? propunereaMea(id) : null;
    const p = (ciorna ? idxCu(ciorna.elemente, [id]) : stare.idx).element(`proces:${id}`);
    const inapoiLa = { href: `#/proces/${id}`, text: 'Înapoi în founderOS' };
    if (!p || !VS) return [h('h1', { text: 'Procesul nu e aici' }), h('p', {}, h('a', { href: '#/operational', text: 'Sistemul Operațional' }))];
    const v = vedereaDiagramei(id);
    const acum = v.fel === 'acum';
    // locul se arată aici („+”, o săgeată, „Schimbă aici”) și ajunge în „Schimbă vorbind” din pagina procesului
    const poateCere = !(v.prop && v.prop.observatie);
    const ctxAles = pr.context[id];
    const alege = (c) => {
      pr.context[id] = c; sch.sertar = null; sch.ales = null;
      VS.semnul({ text: c.text, muchie: c.muchie || null });
      randeaza();
      spune('Locul e ales. Scrie ce vrei acolo la „Schimbă vorbind”, în founderOS.');
    };
    const d = VS.desenul(p, tel() ? 'vert' : 'oriz', { v, arata: poateCere, manere: poateCere, locAles: ctxAles && ctxAles.muchie ? ctxAles.muchie : null,
      marci: acum ? L.marciProcesului(stare.inst, id) : {}, obs: acum ? L.observatiiPeActivitati(stare.idx, id) : {} });
    const prop = v.fel === 'propunere' ? v.prop : null;
    const schimbaAici = (titlu) => (poateCere ? h('button', { clasa: 'buton', type: 'button', laclick: () => alege({ text: `cutia „${titlu}”`, muchie: null }) }, ic('message-circle'), h('span', { text: 'Schimbă aici' })) : null);
    return VS.separat(p, d, {
      cheie: cheiaSeparata(id),
      // pagina procesului a schimbat ceva (o cerere trimisă, o propunere scrisă, păstrată sau lăsată)
      laSchimbat: () => { pr.context[id] = null; incarcaPropuneri().then(() => incarca()).then(() => randeaza()); },
      titlu: ciorna ? `Ciornă: ${p.titlu}` : p.titlu, sub: stare.inst.loc.nume, inapoi: inapoiLa,
      nota: prop ? [h('b', { text: prop.stare === 'lucreaza' ? 'Asistentul lucrează la propunere… ' : prop.observatie ? `Se vede propunerea lui ${L.numeActor(stare.idx, prop.de)}. ` : 'Se vede propunerea ta. ' }), `${randulSchimbarii(v)} Ce apare e verde, ce dispare e tăiat. O păstrezi sau renunți la ea în founderOS.`] : null,
      unelte: h('button', { clasa: 'buton linie', type: 'button', laclick: () => scoateImaginea(p) }, ic('download'), h('span', { text: 'Scoate ca imagine' })),
      inPlus: dialogScoate(p),
      nota2: ctxAles ? [h('b', { text: 'Loc ales: ' }), `${ctxAles.text}. Scrie ce vrei acolo la „Schimbă vorbind”, în founderOS.`] : null,
      panza: { legenda: 'model', alteClicuri: (t, pp, dd) => (poateCere && (t.dataset.maner || t.dataset.muchie) ? clicPeDiagrama(t, pp, dd, alege) : false) },
      sertar: { subsol: (fel, titlu) => (fel === 'gol' ? null : schimbaAici(titlu)) },
    });
  }

  // ---------- „Cum a fost” ----------
  // momentul, în ora calculatorului: „AAAA-LL-ZZTHH:MM” (cu ora, „Cum a fost” vede și o zi cu mai multe schimbări)
  const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const ziInUrma = (zile) => `${local(new Date(Date.now() - zile * 86400000)).slice(0, 10)}T23:59`;
  const cand = (la) => `${L.zi(la)}${/T\d{2}:\d{2}/.test(la) ? `, ora ${la.slice(11, 16)}` : ''}`;
  // de unde pornește „Cum a fost”: chiar înainte de ultima schimbare a procesului, când pagina o știe (36a: deschidea
  // pe o zi de acum 90 de zile, fără istoric, cu „Alege altă zi”); altfel acum 90 de zile
  function laInceputIstoric(pid) {
    const s = (stare.inst.schimbari || []).find((x) => x.elemente.some((k) => alProceselor([pid])({ cheie: k })));
    return s ? local(new Date(Date.parse(s.la) - 60000)) : ziInUrma(90);
  }
  function cereIstoricul(pid) {
    const ist = pr.istoric[pid];
    if (!ist) return;
    ist.eroare = null;
    cere('GET', `/contract/proces-la?proces=${encodeURIComponent(pid)}&la=${encodeURIComponent(ist.la)}`).then((r) => {
      if (pr.istoric[pid] !== ist) return;
      if (r.json.eroare) { ist.date = null; ist.eroare = r.json.eroare.mesaj; } else ist.date = r.json;
      randeaza();
    });
    randeaza();
  }
  function bannerIstoric(p, v, ist) {
    const data = h('input', { type: 'datetime-local', value: ist.la, max: local(new Date()), 'aria-label': 'Ziua și ora', lachange: (ev) => { if (ev.target.value) { ist.la = ev.target.value.slice(0, 16); ist.date = null; cereIstoricul(p.id); } } });
    // scurtături: chiar înainte de fiecare schimbare a procesului din istoricul pe care îl are pagina (ultimele 30 de zile)
    const inainte = (stare.inst.schimbari || []).filter((s) => s.elemente.some((k) => alProceselor([p.id])({ cheie: k }))).slice(0, 4)
      .map((s) => ({ la: local(new Date(Date.parse(s.la) - 60000)), text: `înainte de ${L.zi(s.la)}, ${local(new Date(s.la)).slice(11)}`, subiect: s.subiect }));
    const titlu = ist.eroare ? ist.eroare : !ist.date ? 'Caut procesul în istoricul locului…' : ist.dif ? `Ce s-a schimbat de pe ${cand(ist.la)} până acum` : `Așa era procesul pe ${cand(ist.la)}`;
    const sub = ist.eroare ? 'Alege altă zi.' : ist.dif ? 'Ce a apărut de atunci e verde, ce a dispărut e tăiat, ce s-a schimbat e marcat.' : ist.date ? `Desenat din modelul de atunci, din istoricul locului (ultima schimbare de până atunci: ${L.ziRelativa(ist.date.din)}).` : '';
    return h('div', { clasa: 'sch-banner trecut' },
      h('div', { style: 'flex:1;min-width:13.75rem' }, h('b', { text: titlu }), h('span', { clasa: 'sub', text: sub })),
      h('label', { clasa: 'sch-zi' }, h('span', { text: 'Ziua' }), data),
      inainte.map((z) => h('button', { clasa: 'buton text mic', type: 'button', title: z.subiect, laclick: () => { ist.la = z.la; ist.date = null; cereIstoricul(p.id); } }, z.text)),
      ist.date ? h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => { ist.dif = !ist.dif; randeaza(); } }, ist.dif ? 'Arată diagrama de atunci' : 'Arată ce s-a schimbat de atunci') : null,
      h('button', { clasa: 'buton mic', type: 'button', laclick: () => { pr.istoric[p.id] = null; randeaza(); } }, 'Înapoi la azi'));
  }
  function listaSchimbarilor(p, ist) {
    const dela = Date.parse(ist.la.length > 10 ? `${ist.la}:59` : `${ist.la}T23:59:59`);
    const sch_ = (stare.inst.schimbari || []).filter((s) => Date.parse(s.la) > dela && s.elemente.some((k) => alProceselor([p.id])({ cheie: k })));
    return [h('h2', { text: 'Schimbările de atunci, cele mai noi întâi' }), sch_.length ? h('ul', { clasa: 'randuri' }, sch_.map((s) => h('li', {}, h('div', {}, h('span', { text: s.subiect }), h('span', { clasa: 'sub', text: `${L.ziRelativa(s.la)} · ${s.cine}` })))))
      : h('p', { clasa: 'mic', text: 'Pagina are istoricul ultimelor 30 de zile; schimbările mai vechi se văd pe diagramă, nu și în listă.' })];
  }

  // ---------- Propunerea pe diagramă ----------
  function bannerPropunere(p, v) {
    const prop = v.prop;
    const din = !!prop.observatie;
    const cine = din ? L.numeActor(stare.idx, prop.de) : null;
    const lucreaza = prop.stare === 'lucreaza';
    const actiuni = lucreaza ? null : [butoanePropunere(prop), din ? h('button', { clasa: 'buton text mic', type: 'button', laclick: () => { pr.arata[p.id] = null; randeaza(); } }, 'Ascunde') : null];
    return h('div', { clasa: `sch-banner propunere${prop.nou ? ' ciorna' : ''}` },
      h('div', { style: 'flex:1;min-width:15rem' },
        h('b', { text: prop.nou ? `Ciornă: ${prop.titlu}${prop.imagine ? ', dintr-o imagine' : ''}` : din ? `Propunerea lui ${cine}, din Jurnal` : 'Propunerea ta' }),
        h('span', { clasa: 'sub', text: prop.rezumat || (lucreaza ? 'Asistentul lucrează la ea…' : '') }),
        h('span', { clasa: 'sub', text: `${randulSchimbarii(v)} ${prop.nou ? 'Procesul nu e încă în model: păstrat, intră ca proces în probă.' : 'Ce apare e verde, ce dispare e tăiat, ce se schimbă e marcat. Până la „Păstrează”, procesul nu se schimbă pentru ceilalți.'}` }),
        prop.erori.length ? h('span', { clasa: 'sub atentie-text', text: `De reparat înainte de păstrare: ${prop.erori.map((x) => x.mesaj).join('; ')}` }) : null),
      actiuni);
  }
  function butoanePropunere(prop) {
    // 2.42.0: „Înapoi un pas”, cât sunt gesturi cu mouse-ul de dat înapoi
    const inapoi = prop.aOmului && prop.pasiInapoi ? h('button', { clasa: 'buton linie mic', type: 'button', 'data-tip': 'Dă înapoi ultimul lucru făcut cu mouse-ul pe diagramă.', laclick: () => inapoiUnPas(prop) }, ic('history'), h('span', { text: 'Înapoi un pas' })) : null;
    if (!prop.schimbate.length && !prop.observatie) return [h('span', { clasa: 'mic', text: 'Nu schimbă nimic încă.' }), inapoi, prop.pasiInapoi ? h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => hotaraste(prop, 'renunta') }, h('span', { text: 'Renunță' })) : null];
    if (inapoi) return [inapoi, butoanePropunere(Object.assign({}, prop, { pasiInapoi: 0 }))];
    if (prop.observatie) {
      return prop.poatePastra ? [h('button', { clasa: 'buton mic', type: 'button', laclick: () => hotaraste(prop, 'pastreaza') }, ic('check'), h('span', { text: 'Păstrează' })),
        h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => hotaraste(prop, 'renunta') }, h('span', { text: 'Nu o păstrez' }))]
        : h('span', { clasa: 'mic', text: 'O păstrează un administrator.' });
    }
    return prop.poatePastra
      ? [h('button', { clasa: 'buton mic', type: 'button', laclick: () => hotaraste(prop, 'pastreaza') }, ic('check'), h('span', { text: 'Păstrează' })), h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => hotaraste(prop, 'renunta') }, h('span', { text: 'Renunță' }))]
      : [h('button', { clasa: 'buton mic', type: 'button', 'data-tip': 'Schimbarea o păstrează un administrator al organizației. Pleacă în Jurnal ca observație, cu schimbarea atașată.', laclick: () => hotaraste(prop, 'trimite') }, ic('send'), h('span', { text: 'Trimite ca observație' })),
        h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => hotaraste(prop, 'renunta') }, h('span', { text: 'Renunță' }))];
  }
  function bannerAtasata(p, prop) {
    return h('div', { clasa: 'sch-banner atasata' },
      h('div', { style: 'flex:1;min-width:15rem' }, h('b', { text: `${L.numeActor(stare.idx, prop.de)} propune o schimbare` }), h('span', { clasa: 'sub', text: prop.rezumat || '' }),
        h('span', { clasa: 'sub' }, 'Din ', h('a', { href: `#/observatie/${prop.observatie.slice('observatie:'.length)}`, text: 'observația ei din Jurnal' }), '.')),
      h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => { pr.arata[p.id] = prop.id; sch.sertar = null; randeaza(); } }, ic('eye'), h('span', { text: 'Arată pe diagramă' })));
  }
  // „Adu o diagramă”: omul alege o imagine; agentul o citește și scrie ciorna (a procesului deschis sau a unuia nou).
  function aduDiagrama(pid) {
    const fisier = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: true, lachange: (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      if (f.size > 8 * 1024 * 1024) { anunta('Imaginea are peste 8 MB; micșoreaz-o sau fă o poză mai mică.'); return; }
      const r = new FileReader();
      r.onload = () => {
        const url = String(r.result);
        if (pid) pr.imagine[pid] = { url, nume: f.name };
        else pr.imagineNoua = { url, nume: f.name };
        trimiteCererea(pid, pid ? `Am adus o imagine cu procesul („${f.name}”): scrie procesul din ea.` : `Am adus o diagramă („${f.name}”): scrie din ea un proces nou.`, { imagine: { tip: f.type, date: url.slice(url.indexOf(',') + 1) } })
          .then((x) => { if (x) spune('Asistentul citește imaginea; ciorna apare pe diagramă.'); });
      };
      r.readAsDataURL(f);
    } });
    return h('span', {}, fisier, h('button', { clasa: 'buton linie', type: 'button', laclick: () => fisier.click() }, ic('upload'), h('span', { text: 'Adu o diagramă' })));
  }
  // Caseta de lângă diagramă: omul spune ce vrea; conversația pe propunere; locul arătat.
  function casetaVorbeste(p, v) {
    const prop = propunereaMea(p.id);
    const ag = agentulProcesului(p.id);
    const ctxAles = pr.context[p.id];
    const lucreaza = prop && prop.stare === 'lucreaza';
    const ce = h('textarea', { rows: 2, 'aria-label': 'Ce vrei să schimbi', placeholder: ctxAles ? 'Ce vrei aici?' : 'Ce vrei să schimbi? De exemplu: după ofertă, dacă clientul vrea reducere mai mare de 10%, aprobă Mădălina.' });
    ce.addEventListener('input', () => { stare.ciorna = true; });
    const trimite = () => { const t = ce.value.trim(); if (!t) { anunta('Scrie ce vrei să schimbi.'); return; } buton.disabled = true; trimiteCererea(p.id, t).then((x) => { if (!x) buton.disabled = false; }); };
    ce.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) trimite(); });
    const buton = h('button', { clasa: 'buton', type: 'button', disabled: lucreaza, 'aria-label': 'Trimite', laclick: trimite }, ic('send'), h('span', { text: 'Trimite' }));
    const fir = prop ? prop.conversatie.map((x) => (x.de === 'om'
      ? h('div', { clasa: 'msg eu' }, x.loc ? h('span', { clasa: 'loc-ales' }, ic('eye'), x.loc) : null, h('span', { text: x.text }))
      : h('div', { clasa: 'msg agent' }, h('span', { clasa: 'cine', text: ag.cine }), h('div', { clasa: 'formatat' }, P.formatat ? P.formatat(x.text) : x.text), x.cost != null ? h('small', { clasa: 'cost', text: `${x.cost.toFixed(2)} $` }) : null))) : [];
    return h('section', { clasa: 'sch-vorbeste' },
      h('div', { clasa: 'cap-v' }, ic('message-circle'), h('div', {}, h('b', { text: 'Schimbă vorbind' }),
        h('small', { text: `Spune ce vrei, în cuvintele tale. ${ag.nume} schimbă modelul și îți arată propunerea pe diagramă. Poți și să arăți: apasă pe o săgeată sau pe o cutie („Schimbă aici”).${gesturiPermise(p, v) ? ' Sau schimbi cu mouse-ul: tragi o cutie pe altă bandă, dublu clic pe ea o redenumește, „+” adaugă una.' : ''}` }))),
      fir.length ? h('div', { clasa: 'fir' }, fir) : null,
      lucreaza ? h('p', { clasa: 'lucreaza', text: `${ag.nume} schimbă modelul… Poți merge prin alte pagini; propunerea apare pe diagramă.` }) : null,
      prop && prop.stare === 'eroare' ? h('p', { clasa: 'atentie-text', text: prop.mesaj }) : null,
      prop && !lucreaza && prop.conversatie.length ? h('div', { clasa: 'actiuni' }, butoanePropunere(prop), h('span', { clasa: 'mic', text: 'sau spune mai departe ce nu e bine' })) : null,
      ctxAles ? h('div', { clasa: 'context' }, ic('eye'), h('span', { text: ctxAles.text }), h('button', { type: 'button', clasa: 'buton text', 'aria-label': 'Fără loc ales', laclick: () => { pr.context[p.id] = null; randeaza(); } }, ic('x'))) : null,
      h('div', { clasa: 'scrie' }, ce, buton));
  }

  // Clicurile de pe diagramă care țin de schimbarea modelului (restul le ia `diagrama-vedere.js`): „arătând” (2.3.0, locul
  // dintre două cutii sau o săgeată; cererea omului pleacă la agent cu el), semnul „nou”/„schimbat”, observațiile.
  function clicPeDiagrama(t, p, d, alegeAltfel) {
    const N = d.g.N;
    const nume = (id) => { const n = N[id]; if (!n) return id; return n.fel === 'decizie' ? `decizia „${n.titlu}”` : n.fel === 'start' ? 'început' : n.fel === 'sfarsit' ? `sfârșitul „${n.titlu}”` : `„${n.titlu}”`; };
    // un clic în altă parte a diagramei închide activitatea nouă începută la un „+”
    if (!t.dataset.maner) pr.adauga[p.id] = null;
    const alege = alegeAltfel || ((c) => { pr.context[p.id] = c; sch.sertar = null; randeaza(); setTimeout(() => { const x = document.querySelector('.sch-vorbeste textarea'); if (x) { x.focus(); x.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, 30); });
    if (t.dataset.maner) {
      const l = d.L.locuri[Number(t.dataset.maner)];
      // 2.42.0: în pagina procesului, „+” deschide activitatea nouă (cu „Spune agentului ce vrei aici” alături)
      if (l && !alegeAltfel && gesturiPermise(p, d.v)) { pr.adauga[p.id] = { de: l.de, la: l.la }; pr.unealta[p.id] = null; sch.sertar = null; sch.ales = null; randeaza(); return true; }
      if (l) alege({ text: `între ${nume(l.de)} și ${nume(l.la)}`, muchie: `${l.de}>${l.la}` });
      return true;
    }
    if (t.dataset.muchie) {
      const [de, la] = t.dataset.muchie.split('>');
      const mu = d.g.muchii.find((x) => x.de === de && x.la === la);
      alege({ text: `săgeata de la ${nume(de)} la ${nume(la)}${mu && mu.eticheta ? ` („${mu.eticheta}”)` : ''}`, muchie: t.dataset.muchie });
      return true;
    }
    if (t.dataset.marca) { sch.sertar = { fel: 'marca', cheie: t.dataset.marca }; randeaza(); return true; }
    if (t.dataset.obs) { sch.ales = `a:${t.dataset.obs}`; sch.sertar = { fel: 'nod', id: Object.keys(N).find((k) => N[k].ref === t.dataset.obs && N[k].fel === 'activitate') }; randeaza(); return true; }
    return false;
  }

  // Sertarul de lângă diagramă (`diagrama-vedere.js`), cu ce are în plus founderOS: răspunsul la un gol, trimis agentului;
  // semnul „nou”/„schimbat”; observațiile deschise ale activității; „Schimbă aici”, „Scrie o observație”, „Pagina
  // activității”.
  function sertarul(p, d) {
    const poateCere = d.v.fel !== 'istoric' && !(d.v.prop && d.v.prop.observatie);
    // „Schimbă aici”: cutia aleasă devine locul cererii de sub diagramă
    // 2.22.0: și pe obiectul predat și pe predare (`ce`: locul spus întreg; `text`: „Scrie criteriul aici” la o predare fără criteriu)
    const schimbaAici = (titlu, ce, text) => (poateCere ? h('button', { clasa: 'buton', type: 'button', laclick: () => {
      pr.context[p.id] = { text: ce || `cutia „${titlu}”`, muchie: null };
      sch.sertar = null; randeaza();
      setTimeout(() => { const x = document.querySelector('.sch-vorbeste textarea'); if (x) { x.focus(); x.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, 30);
    } }, ic('message-circle'), h('span', { text: text || 'Schimbă aici' })) : null);
    const acum = d.v.fel === 'acum';
    return VS.sertar(p, d, {
      // răspunsul la un gol pleacă la agent, pe propunerea omului
      gol: (q) => {
        if (!poateCere) return null;
        const r = h('textarea', { rows: 2, 'aria-label': 'Răspunsul tău', placeholder: 'Răspunsul tău, în cuvintele tale' });
        r.addEventListener('input', () => { stare.ciorna = true; });
        return [camp('Răspunsul tău', r), h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'button', laclick: () => {
          const t = r.value.trim();
          if (!t) { anunta('Scrie răspunsul.'); return; }
          pr.context[p.id] = { text: `răspunsul la întrebarea „${q.intrebare}”`, muchie: null };
          sch.sertar = null;
          trimiteCererea(p.id, t).then((x) => { if (x) spune('Răspunsul a plecat la asistent, pe aceeași propunere.'); });
        } }, ic('send'), h('span', { text: 'Trimite asistentului' })))];
      },
      marca: (sv, { panou, cap, corp }) => {
        const mk = acum ? L.marciProcesului(stare.inst, p.id)[sv.cheie] : null;
        if (!mk) return null;
        return panou(cap(mk.fel === 'nou' ? 'Nou' : 'Schimbat', 'De unde vine schimbarea'), corp(h('p', {}, h('b', { text: mk.subiect })), h('p', { clasa: 'mic', text: `${L.ziRelativa(mk.la)} · ${mk.cine} · ${mk.commit}` }),
          h('p', { clasa: 'mic', text: 'Semnul stă pe ce a atins ultima schimbare a procesului, până la următoarea. Istoricul întreg e la „Ce s-a schimbat”, sub diagramă.' })));
      },
      marcaActivitatii: (a, n) => {
        const marca = acum ? L.marciProcesului(stare.inst, p.id)[n.cheie] : null;
        return marca ? semn(marca.fel, `${marca.subiect} (${L.ziRelativa(marca.la)}, ${marca.cine})`, marca.fel === 'nou' ? 'bun' : 'atentie', 'history') : null;
      },
      inPlusActivitate: (a, el, idx) => {
        const obs = idx.toate('observatie').filter((o) => o.stare !== 'inchisa' && o.campuri.despre === a.cheie);
        return obs.length ? [h('h4', { text: 'Observații deschise' }), h('ul', { clasa: 'sch-obs' }, obs.map((o) => h('li', {}, h('a', { href: `#/observatie/${o.id}`, text: o.titlu }), h('small', { text: `${L.numeActor(idx, o.campuri.de)} · ${L.ziRelativa(o.campuri.la)}` }))))] : null;
      },
      subsol: (fel, titlu, a) => {
        if (fel === 'obiect' || fel === 'predare') return schimbaAici(titlu, titlu, fel === 'predare' && !a.criteriuPredare ? 'Scrie criteriul aici' : null);
        if (fel !== 'activitate') return fel === 'gol' ? null : schimbaAici(titlu);
        const form = h('form', { clasa: 'formular', lasubmit: (ev) => {
          ev.preventDefault();
          const v = valori(form);
          if (!v.text) { anunta('Scrie ce ai observat.'); return; }
          scrie('observatie.adauga', { text: v.text, fel: 'problema', despre: a.cheie }, { mesaj: 'Observația e în Jurnalul Operațional. Pe diagramă apare punctul ei.' });
        } }, camp(`Ce ai văzut la „${a.titlu}”?`, h('textarea', { name: 'text', placeholder: 'de exemplu: clienții nu înțeleg prețul pe trei cantități' })), h('button', { clasa: 'buton', type: 'submit' }, ic('send'), h('span', { text: 'Trimite în Jurnal' })));
        const obsCaseta = deschizator('Scrie o observație', form, 'buton linie', 'lightbulb');
        // 2.42.0: „Redenumește”, „Mută pe altă bandă”, „Șterge”, întâi
        return [unelteActivitate(p, d, a), schimbaAici(a.titlu), acum ? obsCaseta.buton : null,
          acum ? h('a', { clasa: 'buton linie', href: `#/activitate/${a.cheie.slice('activitate:'.length)}` }, h('span', { text: 'Pagina activității' })) : null, acum ? obsCaseta.zona : null];
      },
    });
  }
  // Scoaterea ca imagine: aceeași diagramă, pe fond alb, cu benzile și numele lor, fără semnele de lucru; PNG sau SVG.
  function scoateImaginea(p) {
    const d = desenul(p, 'oriz', true);
    const text = window.Diagrama.text(d.arbore);
    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(d.L.W * 2);
      c.height = Math.round(d.L.H * 2);
      const x = c.getContext('2d');
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, c.width, c.height);
      x.scale(2, 2);
      x.drawImage(img, 0, 0);
      sch.scoate = { proces: p.id, png: c.toDataURL('image/png'), svg: svgUrl };
      randeaza();
    };
    img.onerror = () => anunta('Imaginea nu s-a putut face în acest browser; descarcă SVG-ul.');
    sch.scoate = { proces: p.id, png: null, svg: svgUrl };
    img.src = svgUrl;
    randeaza();
  }
  function dialogScoate(p) {
    if (!sch.scoate || sch.scoate.proces !== p.id) return null;
    const s = sch.scoate;
    const nume = `diagrama-${p.id}`;
    return h('aside', { id: 'sch-sertar', role: 'dialog', 'aria-label': 'Scoate ca imagine' },
      h('div', { clasa: 'sch-sertar-cap' }, h('div', { style: 'flex:1' }, h('div', { clasa: 'supra', text: 'Scoate ca imagine' }), h('h3', { text: p.titlu })),
        h('button', { clasa: 'inchide', type: 'button', 'aria-label': 'Închide', laclick: () => { sch.scoate = null; randeaza(); } }, ic('x'))),
      h('div', { clasa: 'sch-sertar-corp' }, h('p', { clasa: 'mic', text: 'Pentru un coleg nou sau pentru cine nu are founderOS: pe fond alb, cu benzile și numele lor, desenată din același model. Subprocesele și fazele ies cum le vezi acum.' }),
        s.png ? h('img', { clasa: 'sch-previzualizare', src: s.png, alt: `Diagrama procesului ${p.titlu}` }) : h('p', { clasa: 'mic', text: 'Se face imaginea…' })),
      h('div', { clasa: 'sch-sertar-subsol' },
        s.png ? h('a', { clasa: 'buton', href: s.png, download: `${nume}.png` }, ic('download'), h('span', { text: 'Descarcă PNG' })) : null,
        h('a', { clasa: 'buton linie', href: s.svg, download: `${nume}.svg` }, ic('download'), h('span', { text: 'Descarcă SVG' }))));
  }

  function activitate(pid, aid) {
    const idx = stare.idx;
    const a = idx.element(`activitate:${pid}/${aid}`);
    const p = idx.element(`proces:${pid}`);
    if (!a) return [inapoi('#/operational', cap('operational')), h('h1', { text: 'Activitatea nu e aici' })];
    const sub = idx.element(a.parinte);
    return [
      inapoi(`#/proces/${pid}`, p ? p.titlu : 'Procesul'),
      felul('activitate', true),
      h('h1', { text: a.titlu }),
      h('div', { clasa: 'cazuri' }, semnFel(a.campuri.felDeLucru), cineFaceEl(a)),
      sub && sub.tip === 'subproces' ? h('p', { clasa: 'mic', text: `Pe subprocesul ${L.numeSubproces(sub) ? `„${L.numeSubproces(sub)}”` : 'procesului'}${sub.campuri.cand ? `: când ${sub.campuri.cand}` : ''}.` }) : null,
      h('dl', { clasa: 'io' }, h('dt', { text: 'Primește' }), h('dd', { text: a.campuri.intrare || '—' }), h('dt', { text: 'Dă mai departe' }), h('dd', { text: a.campuri.rezultat || '—' }),
        a.campuri.felDeLucru === 'autonom' ? [h('dt', { text: 'Uneltele asistentului' }), h('dd', { text: a.campuri.unelte.join(', ') || 'doar citirea locului' })] : null),
      h('h2', { text: 'Pașii' }),
      a.campuri.pasi.length ? h('ol', { clasa: 'pasi-model' }, a.campuri.pasi.map((x) => h('li', { text: x }))) : h('p', { clasa: 'mic', text: 'Fără pași: taskul se închide cu un rezultat.' }),
      a.campuri.procedura ? h('details', { clasa: 'lacerere' }, h('summary', { text: 'Procedura' }), h('div', { text: a.campuri.procedura })) : null,
      schimbaSiObserva(a, a.campuri.rol, 'de exemplu: adaugă un pas: verifică și datoriile la ANAF'),
      ceSaSchimbat(a.cheie),
    ];
  }

  // ---------- Sistemul de Creștere: întreg ----------

  function cartela(p) {
    const pr = L.progresProiect(stare.idx, p);
    return h('a', { clasa: 'cartela', href: `#/proiect/${p.id}` }, felul('proiect'), h('b', { text: p.titlu }), ' ', stareEl(p),
      p.campuri.obiectiv ? h('span', { clasa: 'sub mic', text: p.campuri.obiectiv }) : null,
      pr.total ? [h('div', { clasa: 'bara-progres' }, h('i', { style: `width:${Math.round(100 * pr.acceptate / pr.total)}%` })), h('span', { clasa: 'mic', text: `${pr.acceptate} din ${pr.total} livrabile acceptate` })] : h('span', { clasa: 'mic', text: 'Fără livrabile încă.' }));
  }

  // 2.39.0: „ce cuprinde” o arie a vieții e descrierea ei (arhitectura coach-ului, punctul 6): primul semn din cerc
  const CUPRINDE = 'Ce ține de aria asta, în câteva cuvinte. De exemplu: somnul, mișcarea, mâncarea; controlul anual.';
  // O strategie (pe locul personal, o arie a vieții) în lista paginii, cu „Schimbă” și proiectele ei.
  function arieInLista(s, T) {
    const idx = stare.idx;
    const pe = personal();
    // rândul de sub nume (29 nov., varianta 2, aleasă de Liviu): direcția strategiei; fără ea, descrierea de dinainte
    const randul = s.campuri.directia || s.campuri.descriere || '';
    const f = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(f);
      const ciorna = { id: s.id, versiune: s.versiune };
      if (v.titlu && v.titlu !== s.titlu) ciorna.titlu = v.titlu;
      if (pe) {
        // 2.39.0, pe locul personal: „ce cuprinde” (descrierea) și direcția, fiecare în câmpul ei; golit, câmpul pleacă
        if (v.descriere !== (s.campuri.descriere || '')) ciorna.descriere = v.descriere;
        if (v.directia !== (s.campuri.directia || '')) ciorna.directia = v.directia;
      } else if (v.directia !== randul) {
        // un singur câmp, cel de sub nume: direcția; la o strategie fără direcție, arată descrierea de dinainte, iar ce
        // scrie omul acolo devine direcția. Golit, pleacă și descrierea: ce dispare de pe ecran dispare și din fișier.
        ciorna.directia = v.directia;
        if (!v.directia && s.campuri.descriere) ciorna.descriere = '';
      }
      if (Object.keys(ciorna).length === 2) { anunta('N-ai schimbat nimic.'); return; }
      scrie('strategie.modifica', ciorna, { citit: s, mesaj: T.schimbata });
    } }, camp('Numele', h('input', { type: 'text', name: 'titlu', value: s.titlu })),
    pe ? camp('Ce cuprinde', h('textarea', { name: 'descriere', placeholder: CUPRINDE }, s.campuri.descriere || '')) : null,
    camp('Direcția', h('textarea', { name: 'directia', placeholder: T.directia }, pe ? s.campuri.directia || '' : randul)), h('button', { clasa: 'buton', type: 'submit', text: 'Salvează' }));
    const sch = deschizator('Schimbă', f, 'buton text');
    const proiecte = idx.copii(s.cheie, 'proiect');
    return h('section', { clasa: 'strategie' }, T.una ? h('h2', { text: T.una }) : null, h('div', { clasa: 'strategie-cap' }, h('span', { clasa: 'tinta' }, ic('target')), h('b', { text: s.titlu }), sch.buton),
      randul ? h('p', { clasa: 'mic', style: 'margin:calc(.375rem * var(--k-rand)) 0 var(--s-2)', text: randul }) : null, sch.zona,
      proiecte.length ? proiecte.map(cartela) : h('p', { clasa: 'mic', text: T.niciun }));
  }

  function crestere() {
    // 2.23.0: într-o organizație, strategiile cu elementele lor și grupele „Fără …” (raportul 120); pe locul personal,
    // ariile vieții, ca până acum
    if (!personal()) return crestereOrg();
    const idx = stare.idx;
    const radacini = stare.inst.vederi.crestere.map(idx.element).filter(Boolean);
    // pe locul personal (24 nov.): „Proiectele mele”, cu strategiile numite „Ariile vieții”, sus, și proiectele lor
    const pe = personal();
    const T = pe ? { lipsa: 'Aria are nevoie de un nume.', creata: (t) => `Aria „${t}” e creată.`, nume: 'Numele ariei', exemplu: 'de exemplu: sănătate', directia: 'Ce faci și ce nu faci aici, într-o propoziție. De exemplu: alerg de trei ori pe săptămână; nu sar peste somn.', creeaza: 'Creează aria', noua: 'Arie nouă', schimbata: 'Aria e schimbată.', una: null, fara: 'Fără arie', niciun: 'Niciun proiect în această arie.', gol: 'Nicio arie și niciun proiect.' }
      : { lipsa: 'Strategia are nevoie de un nume.', creata: (t) => `Strategia „${t}” e creată.`, nume: 'Numele strategiei', exemplu: 'de exemplu: Clienți care revin', directia: 'Ce alege organizația să facă și ce nu face, într-o propoziție.', creeaza: 'Creează strategia', noua: 'Strategie nouă', schimbata: 'Strategia e schimbată.', una: 'Strategia', fara: 'Fără strategie', niciun: 'Niciun proiect sub această strategie.', gol: 'Nicio strategie și niciun proiect.' };
    const form = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(form);
      if (!v.titlu) { anunta(T.lipsa); return; }
      scrie('strategie.creeaza', faraGoale({ titlu: v.titlu, descriere: pe ? v.descriere : undefined, directia: v.directia }), { mesaj: T.creata(v.titlu) });
    } }, camp(T.nume, h('input', { type: 'text', name: 'titlu', placeholder: T.exemplu })), pe ? camp('Ce cuprinde', h('textarea', { name: 'descriere', placeholder: CUPRINDE })) : null,
    camp('Direcția', h('textarea', { name: 'directia', placeholder: T.directia })), h('button', { clasa: 'buton', type: 'submit', text: T.creeaza }));
    const strategieNoua = deschizator(T.noua, form, 'buton linie', 'target');
    const faraStrategie = radacini.filter((r) => r.tip === 'proiect');
    // 2.39.0 (§13, „Cercul vieții”; varianta B a machetei r): pe locul personal, cercul e capul paginii, în locul listei
    // „Ariile vieții”; proiectele rămân dedesubt, pe arii, ca până acum, cu „Schimbă” la fiecare arie
    if (pe && CV) {
      const corp = CV.bloc({ arieNoua: () => { if (strategieNoua.zona.hidden) strategieNoua.buton.click(); strategieNoua.zona.scrollIntoView({ block: 'nearest' }); } });
      const ordine = (CV.model() ? CV.model().arii : []).map((a) => a.id);
      const strategii = radacini.filter((r) => r.tip === 'strategie').sort((a, b) => (ordine.indexOf(a.id) + 1 || 1e6) - (ordine.indexOf(b.id) + 1 || 1e6));
      const proiectNou = h('a', { clasa: 'buton linie', href: '#/proiect-nou' }, cuIc('plus', 'Proiect nou'));
      return [
        h('div', { clasa: 'cerc-pagina', 'data-v': 'b' },
          h('div', { clasa: 'cerc-titlu' }, h('h1', { text: cap('crestere') }), CV.anul(), h('div', { clasa: 'actiuni' }, proiectNou, strategieNoua.buton)),
          strategieNoua.zona, corp),
        h('div', { clasa: 'cerc-proiecte' },
          strategii.length || faraStrategie.length ? h('h2', { text: 'Proiectele, pe arii' }) : null,
          strategii.map((s) => arieInLista(s, T)),
          faraStrategie.length ? h('section', { clasa: 'strategie' }, h('h2', { text: T.fara }), faraStrategie.map(cartela)) : null,
          !radacini.length ? h('p', { clasa: 'gol' }, ic('trending-up'), h('b', { text: T.gol }), 'Un proiect sau o arie nouă le faci de aici sau vorbind cu asistentul personal, în chat.') : null),
      ];
    }
    return [
      h('h1', { text: cap('crestere') }),
      h('p', { clasa: 'fraza', text: pe ? 'Ariile vieții tale (familie, business, sănătate, financiar) și proiectele din fiecare.' : `Ce schimbă ${stare.inst.loc.nume}: strategiile și proiectele lor. Aici se lucrează proiectele, cu asistenții.` }),
      h('div', { clasa: 'actiuni' }, h('a', { clasa: 'buton', href: '#/proiect-nou' }, cuIc('plus', 'Proiect nou')), strategieNoua.buton), strategieNoua.zona,
      pe && radacini.some((r) => r.tip === 'strategie') ? h('h2', { text: cap('strategii') }) : null,
      radacini.filter((r) => r.tip === 'strategie').map((s) => arieInLista(s, T)),
      faraStrategie.length ? h('section', { clasa: 'strategie' }, h('h2', { text: T.fara }), faraStrategie.map(cartela)) : null,
      !radacini.length ? h('p', { clasa: 'gol' }, ic('trending-up'), h('b', { text: T.gol }), pe ? 'Un proiect sau o arie nouă le faci de aici sau vorbind cu asistentul personal, în chat.' : 'Primul proiect îl creezi când știi ce vrei să schimbi.') : null,
    ];
  }

  // 2.23.0 (§13, F9; §19, 45; S55, S64; macheta h, 19 nov.): Sistemul de Creștere al organizației. Sus, „De lămurit”
  // (proiectele deschise fără strategie, fiecare cu întrebarea ei); apoi strategiile, fiecare cu obiectivul, cine
  // răspunde și drumul spre pagina ei, cu proiectele din legătura lor; „Fără strategie”, cu semnul „de lămurit”; „Fără
  // proiect”, taskurile deschise din afara proiectelor și a cazurilor, la cerere. Nimic de aici nu oprește lucrul.
  function crestereOrg() {
    const idx = stare.idx;
    const g = L.grupeleCresterii(idx);
    const form = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(form);
      if (!v.titlu) { anunta('Strategia are nevoie de un nume.'); return; }
      scrie('strategie.creeaza', faraGoale({ titlu: v.titlu, directia: v.directia }), { mesaj: `Strategia „${v.titlu}” e creată. Celelalte elemente le scrii pe pagina ei.` });
    } }, camp('Numele strategiei', h('input', { type: 'text', name: 'titlu', placeholder: 'de exemplu: Clienți care revin' })),
    camp('Direcția, dacă o știi', h('textarea', { name: 'directia', placeholder: 'Ce alege organizația să facă și ce nu face, într-o propoziție.' })), h('button', { clasa: 'buton', type: 'submit', text: 'Creează strategia' }));
    const strategieNoua = deschizator('Strategie nouă', form, 'buton linie', 'target');
    const resp = (e) => (e.responsabil ? L.numeResponsabil(idx, e.responsabil) : 'fără responsabil');
    const DE_LAMURIT = 'Un proiect fără strategie e îngăduit; se vede aici, ca să se lămurească de ce strategie ține. Nu oprește nimic.';
    const gol = !g.strategii.length && !g.faraStrategie.length;
    return [
      h('h1', { text: cap('crestere') }),
      h('p', { clasa: 'fraza', text: `Ce schimbă ${stare.inst.loc.nume}: strategiile, proiectele lor și livrabilele. Aici se lucrează proiectele, cu asistenții.` }),
      h('div', { clasa: 'actiuni' }, h('a', { clasa: 'buton', href: '#/proiect-nou' }, cuIc('plus', 'Proiect nou')), strategieNoua.buton), strategieNoua.zona,
      g.deLamurit.length ? h('section', { clasa: 'de-lamurit-cr' },
        h('h2', {}, ic('circle-dashed'), 'De lămurit', h('span', { clasa: 'cand-mic', text: String(g.deLamurit.length) })),
        h('ul', { clasa: 'randuri' }, g.deLamurit.map((p) => h('li', {}, h('div', { clasa: 'rand' }, h('span', { clasa: 'tip-element' }, ic('folder-kanban')),
          h('div', {}, h('a', { clasa: 'titlu', href: `#/proiect/${p.id}`, text: p.titlu }), h('span', { clasa: 'sub', text: `${resp(p)} · de ce strategie ține?` })))))),
        h('p', { clasa: 'mic', text: 'Nu oprește nimic: livrabilele și taskurile merg ca la orice proiect. Strategia o pui pe pagina proiectului, una de acum sau una nouă.' })) : null,
      g.strategii.map(({ strategie: s, proiecte }) => {
        const c = s.campuri;
        const scrise = L.elementeleStrategiei(idx, s).filter((x) => x.text).length;
        const sub = [c.obiectiv ? `Obiectivul: ${c.obiectiv}${c.orizont ? `, până la ${L.zi(c.orizont)}` : ''}` : null, s.responsabil ? `responsabil: ${resp(s)}` : null].filter(Boolean);
        return h('section', { clasa: 'strategie' },
          h('div', { clasa: 'strategie-cap' }, h('span', { clasa: 'tinta' }, ic('target')),
            h('div', { clasa: 'strategie-t' }, h('span', {}, felul('strategie'), h('a', { clasa: 'titlu', href: `#/strategie/${s.id}` }, h('b', { text: s.titlu })), s.stare && s.stare !== 'activa' ? [' ', stareEl(s)] : null),
              h('span', { clasa: 'sub' }, sub.length ? `${sub.join(' · ')} · ` : '', h('a', { href: `#/strategie/${s.id}`, text: scrise >= 6 ? 'toată strategia: de ce, direcția, revizuirea' : `toată strategia: ${scrise} din 6 elemente scrise` })))),
          proiecte.length ? proiecte.map(cartela) : h('p', { clasa: 'mic', text: 'Niciun proiect sub această strategie.' }));
      }),
      g.faraStrategie.length ? h('section', { clasa: 'strategie' },
        h('div', { clasa: 'strategie-cap' }, h('span', { clasa: 'tinta stinsa' }, ic('target')), h('b', { text: 'Fără strategie' }), g.deLamurit.length ? semn('de lămurit', DE_LAMURIT, 'atentie') : null),
        g.faraStrategie.map(cartela)) : null,
      g.faraProiect.length ? h('details', { clasa: 'lacerere fara-proiect' }, h('summary', { text: `Fără proiect · ${g.faraProiect.length === 1 ? 'un task' : `${g.faraProiect.length} taskuri`}` }),
        h('p', { clasa: 'mic', text: 'Taskurile deschise care nu țin nici de un proiect, nici de un caz: cele născute din Jurnal și cele libere.' }),
        h('ul', { clasa: 'randuri' }, g.faraProiect.map(randTask))) : null,
      gol ? h('p', { clasa: 'gol' }, ic('trending-up'), h('b', { text: 'Nicio strategie și niciun proiect.' }), 'Primul proiect îl creezi când știi ce vrei să schimbi; la creare, aplicația te întreabă de ce strategie ține.') : null,
    ];
  }

  // 2.23.0: pagina strategiei (§13, F9; metodologia 1.4, §7; macheta h): cele șase elemente (responsabilul, „De ce”,
  // direcția, obiectivul cu măsura, ținta și orizontul, revizuirea, starea), cele lipsă spuse „nescris încă”, cu
  // „Schimbă” pe toate; dedesubt, proiectele ei, din legătura lor.
  const REVIZUIRI = [['lunar', 'o dată pe lună'], ['trimestrial', 'la trei luni'], ['semestrial', 'la șase luni'], ['anual', 'o dată pe an']];
  const STARI_STRATEGIE = [['activa', 'activă'], ['pauza', 'în pauză'], ['incheiata', 'încheiată']];
  function strategiePagina(id) {
    const idx = stare.idx;
    const s = idx.element(`strategie:${id}`);
    if (!s) return [inapoi('#/crestere', cap('crestere')), h('h1', { text: 'Strategia nu e aici' })];
    const c = s.campuri;
    const proiecte = idx.copii(s.cheie, 'proiect');
    const CAMPURI = ['deCe', 'directia', 'obiectiv', 'masura', 'tinta', 'orizont', 'revizuire'];
    const f = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(f);
      const ciorna = { id: s.id, versiune: s.versiune };
      if (v.titlu && v.titlu !== s.titlu) ciorna.titlu = v.titlu;
      if ((v.responsabil || '') !== (s.responsabil || '')) ciorna.responsabil = v.responsabil || '';
      // un câmp golit pleacă din fișier: ce dispare de pe ecran dispare și din strategie
      for (const k of CAMPURI) if ((v[k] || '') !== (k === 'directia' ? c.directia || c.descriere || '' : c[k] || '')) ciorna[k] = v[k] || '';
      if (v.directia !== undefined && !v.directia && c.descriere) ciorna.descriere = '';
      if (v.stare && v.stare !== (s.stare || 'activa')) ciorna.stare = v.stare;
      if (Object.keys(ciorna).length === 2) { anunta('N-ai schimbat nimic.'); return; }
      scrie('strategie.modifica', ciorna, { citit: s, mesaj: 'Strategia e schimbată.' });
    } },
    camp('Numele', h('input', { type: 'text', name: 'titlu', value: s.titlu })),
    camp('Responsabilul', alege('responsabil', oameni().filter((o) => /^om:/.test(o.valoare)), s.responsabil || '', '— nespus încă —')),
    camp('De ce: presupunerile și analizele care le verifică', h('textarea', { name: 'deCe', placeholder: 'de exemplu: clienții ne aleg pentru finisaj; o revenire ne costă cât o comandă nouă' }, c.deCe || '')),
    camp('Direcția: ce facem și ce nu facem', h('textarea', { name: 'directia', placeholder: 'de exemplu: verificăm fiecare comandă înainte să plece; nu mai livrăm direct din atelier' }, c.directia || c.descriere || '')),
    camp('Obiectivul', h('input', { type: 'text', name: 'obiectiv', value: c.obiectiv || '', placeholder: 'de exemplu: revenirile sub 2% din comenzi' })),
    h('div', { clasa: 'campuri-rand' },
      camp('Măsura', h('input', { type: 'text', name: 'masura', value: c.masura || '', placeholder: 'de exemplu: revenirile din comenzi' })),
      camp('Ținta', h('input', { type: 'text', name: 'tinta', value: c.tinta || '', placeholder: 'de exemplu: sub 2%' })),
      camp('Orizontul', h('input', { type: 'date', name: 'orizont', value: c.orizont || '' }))),
    h('div', { clasa: 'campuri-rand' },
      camp('Revizuirea', alege('revizuire', REVIZUIRI.map(([valoare, text]) => ({ valoare, text })), c.revizuire || '', '— nespusă —')),
      camp('Starea', alege('stare', STARI_STRATEGIE.map(([valoare, text]) => ({ valoare, text })), s.stare || 'activa'))),
    h('button', { clasa: 'buton', type: 'submit', text: 'Salvează' }));
    const sch = deschizator('Schimbă', f, 'buton linie', 'pencil');
    const elemente = L.elementeleStrategiei(idx, s);
    const lipsa = elemente.filter((x) => !x.text).length;
    return [
      inapoi('#/crestere', cap('crestere')),
      conflictul(),
      felul('strategie', true),
      h('h1', { text: s.titlu }),
      h('p', { clasa: 'fraza', text: 'Strategia unei ținte: se încheie când ținta e atinsă. Proiectele nu se scriu în ea; se văd din legătura lor.' }),
      h('dl', { clasa: 'io strategie-el' }, elemente.map((x) => [h('dt', { text: x.titlu }), x.text ? h('dd', { text: x.text }) : h('dd', { clasa: 'nescris', text: 'nescris încă' })])),
      lipsa ? h('p', { clasa: 'mic', text: `${lipsa === 1 ? 'Un element lipsește' : `Lipsesc ${lipsa} elemente`}: nu oprește nimic. Drumul până la ele îl faceți cu asistentul de sistem, în chat, sau le scrii aici.` }) : null,
      h('div', { clasa: 'actiuni' }, sch.buton), sch.zona,
      h('h2', { text: 'Proiectele ei' }),
      proiecte.length ? proiecte.map(cartela) : h('p', { clasa: 'mic', text: 'Niciun proiect încă. Un proiect nou îl legi de ea la creare.' }),
    ];
  }

  // 2.23.0 (§7, „Proiectul și strategia”; §19, 45; S55, S64): întrebarea strategiei, la crearea unui proiect și pe
  // proiectul rămas fără ea: una de acum, una nouă făcută pe loc (doar titlul) sau „Deocamdată fără”. `rezolva()` →
  // { strategie: id | null } sau { lipsa: textul de arătat }; strategia nouă se creează abia atunci.
  function alegereaStrategiei({ cuFara = true } = {}) {
    const idx = stare.idx;
    const lista = idx.toate('strategie').filter((s) => s.stare !== 'incheiata');
    const titluNou = h('input', { type: 'text', maxlength: '120', placeholder: 'de exemplu: Clienți care revin' });
    const campNou = h('label', { clasa: 'camp strategie-noua', hidden: true }, h('span', { text: 'Titlul strategiei noi' }), titluNou);
    const info = h('p', { clasa: 'mic', hidden: true }, ic('info'), ' Proiectul apare la „Fără strategie”, de lămurit. Nu oprește nimic.');
    const optiuni = [];
    let ales = null;
    const optiune = (val, titlu, expl) => {
      const l = h('label', { clasa: 'iesire' }, h('input', { type: 'radio', name: 'strategia-proiectului', value: val, lachange: () => {
        ales = val;
        optiuni.forEach((x) => x.classList.toggle('aleasa', x === l));
        campNou.hidden = val !== 'noua';
        info.hidden = val !== 'fara';
        if (val === 'noua') titluNou.focus();
      } }), h('span', { clasa: 'iesire-cap' }, ic(val === 'noua' ? 'plus' : val === 'fara' ? 'circle-dashed' : 'target'), h('b', { text: titlu })), expl ? h('span', { clasa: 'iesire-expl', text: expl }) : null);
      optiuni.push(l);
      return l;
    };
    const el = h('fieldset', { clasa: 'iesiri strategia-proiectului' }, h('legend', { clasa: 'camp', text: 'De ce strategie ține?' }),
      lista.map((s) => optiune(s.id, s.titlu, s.responsabil ? `strategia de acum, responsabil: ${L.numeResponsabil(idx, s.responsabil)}` : 'strategia de acum')),
      optiune('noua', 'O strategie nouă, acum', 'doar cu un titlu; celelalte elemente le completezi mai târziu, pe pagina ei'),
      cuFara ? optiune('fara', 'Deocamdată fără', null) : null, campNou, info);
    function rezolva() {
      if (!ales) return Promise.resolve({ lipsa: cuFara ? 'Spune de ce strategie ține proiectul: una de acum, una nouă sau „Deocamdată fără”.' : 'Alege strategia: una de acum sau una nouă.' });
      if (ales === 'fara') return Promise.resolve({ strategie: null });
      if (ales !== 'noua') return Promise.resolve({ strategie: ales });
      const t = titluNou.value.trim();
      if (!t) return Promise.resolve({ lipsa: 'Strategia nouă are nevoie de un titlu.' });
      return operatie('strategie.creeaza', { titlu: t }).then((r) => (r.eroare ? { lipsa: r.eroare.mesaj } : { strategie: r.element.id, noua: r.element.titlu }));
    }
    return { el, rezolva };
  }

  function proiectNou(dinObs) {
    const idx = stare.idx;
    const obs = dinObs ? idx.element(`observatie:${dinObs}`) : null;
    const deschise = idx.toate('observatie').filter((o) => o.stare !== 'inchisa');
    const mai = h('div', { hidden: true },
      camp('Responsabilul', alege('responsabil', oameni().filter((o) => /^om:/.test(o.valoare)), eu())),
      camp('Începe pe', h('input', { type: 'date', name: 'inceput', value: azi() })),
      camp('Se termină când', h('input', { type: 'text', name: 'conditiiFinalizare', placeholder: 'de exemplu: o lună la rând sub două zile' })),
      camp('Vine din observația', alege('dinObs', deschise.map((o) => ({ valoare: o.id, text: `${o.titlu} (${L.numeActor(idx, o.campuri.de)}, ${L.ziRelativa(o.campuri.la)})` })), obs ? obs.id : '', '— niciuna —')));
    // 2.23.0: într-o organizație, întrebarea strategiei (S55, S64): una de acum, una nouă pe loc sau „Deocamdată fără”
    const alegerea = personal() ? null : alegereaStrategiei();
    const form = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(form);
      if (!v.titlu) { anunta('Proiectul are nevoie de un nume.'); return; }
      (alegerea ? alegerea.rezolva() : Promise.resolve({ strategie: v.strategie || null })).then((st) => {
      if (st.lipsa) { anunta(st.lipsa); return null; }
      const intrare = faraGoale({ titlu: v.titlu, responsabil: v.responsabil || eu(), strategie: st.strategie, obiectiv: v.obiectiv, conditiiFinalizare: v.conditiiFinalizare, inceput: v.inceput, stare: 'propus' });
      return operatie('proiect.creeaza', intrare).then((r) => {
        if (r.eroare) { anunta(r.eroare.mesaj); return null; }
        const o = v.dinObs ? stare.idx.element(`observatie:${v.dinObs}`) : null;
        const leaga = o ? operatie('observatie.inchide', { id: o.id, versiune: o.versiune, urmare: 'proiect', legatura: r.element.id }) : Promise.resolve({});
        return leaga.then((r2) => {
          if (r2.eroare) anunta(`Proiectul e creat, dar observația n-a putut fi închisă: ${r2.eroare.mesaj}`);
          stare.ciorna = false;
          return incarca().then(() => { location.hash = `#/proiect/${r.element.id}`; spune(`Proiectul „${r.element.titlu}” e creat, propus${st.noua ? `, sub strategia nouă „${st.noua}”` : ''}.${o ? ' Observația s-a închis cu el.' : ''} Etapele și livrabilele le adaugi aici.`); });
        });
      });
      });
    } },
    camp('Numele', h('input', { type: 'text', name: 'titlu', placeholder: 'de exemplu: Bunul de tipar în două zile' })),
    alegerea ? alegerea.el : camp('Aria vieții', alege('strategie', idx.toate('strategie').map((s) => ({ valoare: s.id, text: s.titlu })), '', '— fără arie —')),
    camp('Ce vrei să obții?', h('input', { type: 'text', name: 'obiectiv', placeholder: 'de exemplu: niciun logo nu stă peste două zile la client' })),
    h('button', { clasa: 'buton text', type: 'button', text: 'Mai multe câmpuri', hidden: !!obs, laclick: (ev) => { mai.hidden = !mai.hidden; ev.target.hidden = true; } }),
    mai,
    h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'submit' }, cuIc('plus', 'Creează proiectul'))));
    if (obs) mai.hidden = false;
    const cuAgent = deschizator('Scrie-l cu asistentul', agentul({ element: obs ? obs.cheie : stare.inst.elemente[0].cheie, rol: null, numeRol: 'Sesiunea', titlu: 'Într-o sesiune',
      placeholder: 'de exemplu: fă-mi un proiect din observația cu logourile, cu două livrabile', textInPlus: 'Omul vrea un proiect nou în Sistemul de Creștere. Pregătește-l întreg cu proiect.js pregateste (cu livrabilele, taskurile și vorbele omului); omul îl pornește pe pagină.' }), 'buton linie', 'sparkles');
    return [
      inapoi('#/crestere', cap('crestere')),
      h('h1', { text: 'Proiect nou' }),
      obs ? h('p', { clasa: 'mic' }, 'Din observația ', h('a', { href: `#/observatie/${obs.id}`, text: `„${obs.titlu}”` }), '. La creare, observația se închide cu proiectul.') : null,
      form, h('div', { clasa: 'actiuni' }, cuAgent.buton), cuAgent.zona,
    ];
  }

  function randLivrabil(l) {
    return h('li', {}, h('div', { clasa: 'rand' }, avatar(l.responsabil), h('div', {}, felul('livrabil'), h('a', { clasa: 'titlu', href: `#/livrabil/${l.id}`, text: l.titlu }),
      h('span', { clasa: 'sub', text: `${L.numeResponsabil(stare.idx, l.responsabil) || 'fără responsabil'}${l.campuri.termen ? ` · până pe ${L.zi(l.campuri.termen)}` : ''}` })), stareEl(l)));
  }
  function formLivrabil(p, etapa) {
    const f = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(f);
      if (!v.titlu) { anunta('Livrabilul are nevoie de un nume.'); return; }
      scrie('livrabil.creeaza', faraGoale({ proiect: p.id, titlu: v.titlu, etapa: etapa || '', responsabil: v.responsabil, termen: v.termen, criteriiAcceptare: v.criteriiAcceptare }), { mesaj: `Livrabilul „${v.titlu}” e adăugat.` });
    } }, camp('Numele livrabilului', h('input', { type: 'text', name: 'titlu', placeholder: 'de exemplu: Grila de reduceri' })),
    camp('Responsabilul', alege('responsabil', oameni(), p.responsabil)), camp('Termenul', h('input', { type: 'date', name: 'termen' })),
    camp('Criteriile de acceptare: gata când', h('textarea', { name: 'criteriiAcceptare', placeholder: 'de exemplu: încercată pe trei oferte reale' })),
    h('button', { clasa: 'buton', type: 'submit', text: 'Adaugă livrabilul' }));
    return deschizator('Livrabil', f, 'buton text', 'plus');
  }

  function proiect(id) {
    const idx = stare.idx;
    const p = idx.element(`proiect:${id}`);
    if (!p) return [inapoi('#/crestere', cap('crestere')), h('h1', { text: 'Proiectul nu e aici' })];
    // 2.20.0: proiectul pregătit de agent, încă propus sau lăsat cu „Nu e cazul”, are pagina lui (macheta)
    if (p.campuri.pregatit && (p.stare === 'propus' || (p.stare === 'oprit' && p.campuri.lasat))) return proiectPregatit(p);
    const s = p.parinte && /^strategie:/.test(p.parinte) ? idx.element(p.parinte) : null;
    const deschis = ['propus', 'activ'].includes(p.stare);
    const pornit = p.campuri.pregatit && p.stare === 'activ' ? bannerPornit(p) : null;
    const dinObs = idx.toate('observatie').find((o) => o.campuri.urmare === 'proiect' && o.campuri.legatura === p.id);
    const etape = idx.copii(p.cheie, 'etapa');
    const etapeHtml = etape.map((e, i) => {
      const f = h('form', { clasa: 'formular', lasubmit: (ev) => {
        ev.preventDefault();
        const v = valori(f);
        const ciorna = { id: e.id, versiune: p.versiune };
        if (v.titlu && v.titlu !== e.titlu) ciorna.titlu = v.titlu;
        if (Object.keys(ciorna).length === 2) { anunta('N-ai schimbat nimic.'); return; }
        scrie('etapa.modifica', ciorna, { citit: p, mesaj: 'Etapa e redenumită.' });
      } }, camp('Numele etapei', h('input', { type: 'text', name: 'titlu', value: e.titlu })), h('button', { clasa: 'buton', type: 'submit', text: 'Salvează' }));
      const redenumeste = deschizator('Redenumește', f, 'buton text');
      const livr = formLivrabil(p, e.id.split('/')[1]);
      return h('section', { clasa: 'etapa' }, h('h3', {}, h('span', { clasa: 'nr-etapa', text: `Etapa ${i + 1}` }), h('span', { text: e.titlu })),
        deschis ? h('span', {}, redenumeste.buton, i > 0 ? h('button', { clasa: 'buton text', type: 'button', text: 'Mută mai sus', laclick: () => scrie('etapa.modifica', { id: e.id, versiune: p.versiune, ordine: i }, { citit: p, mesaj: 'Etapa s-a mutat.' }) }) : null) : null,
        redenumeste.zona,
        idx.copii(e.cheie, 'livrabil').length ? h('ul', { clasa: 'randuri' }, idx.copii(e.cheie, 'livrabil').map(randLivrabil)) : h('p', { clasa: 'mic', text: 'Niciun livrabil în etapă.' }),
        deschis ? [livr.buton, livr.zona] : null);
    });
    const faraEtapa = idx.copii(p.cheie, 'livrabil');
    const taskuriDirecte = idx.copii(p.cheie, 'task');
    const fEtapa = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fEtapa);
      if (!v.titlu) { anunta('Etapa are nevoie de un nume.'); return; }
      scrie('etapa.adauga', { proiect: p.id, titlu: v.titlu, versiune: p.versiune }, { citit: p, mesaj: `Etapa „${v.titlu}” e adăugată.` });
    } }, camp('Numele etapei', h('input', { type: 'text', name: 'titlu', placeholder: 'de exemplu: Analiza marjelor' })), h('button', { clasa: 'buton', type: 'submit', text: 'Adaugă etapa' }));
    const etapaNoua = deschizator('Etapă', fEtapa, 'buton linie', 'plus');
    const livrNou = formLivrabil(p, null);
    const fSchimba = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fSchimba);
      const ciorna = { id: p.id, versiune: p.versiune };
      if (v.titlu && v.titlu !== p.titlu) ciorna.titlu = v.titlu;
      if (v.obiectiv !== (p.campuri.obiectiv || '')) ciorna.obiectiv = v.obiectiv;
      if (v.conditiiFinalizare !== (p.campuri.conditiiFinalizare || '')) ciorna.conditiiFinalizare = v.conditiiFinalizare || null;
      if (v.responsabil && v.responsabil !== p.responsabil) ciorna.responsabil = v.responsabil;
      if ((v.strategie || null) !== (s ? s.id : null)) ciorna.strategie = v.strategie || null;
      if (Object.keys(ciorna).length === 2) { anunta('N-ai schimbat nimic.'); return; }
      scrie('proiect.modifica', ciorna, { citit: p, mesaj: 'Proiectul e schimbat.' });
    } }, camp('Numele', h('input', { type: 'text', name: 'titlu', value: p.titlu })), camp('Obiectivul', h('textarea', { name: 'obiectiv' }, p.campuri.obiectiv || '')),
    camp('Se termină când', h('input', { type: 'text', name: 'conditiiFinalizare', value: p.campuri.conditiiFinalizare || '' })),
    camp('Responsabilul', alege('responsabil', oameni().filter((o) => /^om:/.test(o.valoare)), p.responsabil)),
    camp(personal() ? 'Aria vieții' : 'Strategia', alege('strategie', idx.toate('strategie').map((x) => ({ valoare: x.id, text: x.titlu })), s ? s.id : '', personal() ? '— fără arie —' : '— fără strategie —')),
    h('button', { clasa: 'buton', type: 'submit', text: 'Salvează' }));
    const schimba = deschizator('Schimbă proiectul', fSchimba, 'buton text', 'pencil');
    // 2.23.0 (S64): un proiect deschis fără strategie, într-o organizație: „De lămurit”, cu întrebarea strategiei; o
    // strategie de acum sau una nouă, făcută pe loc, îl scot din „Fără strategie” și din „De lămurit”
    const faraS = !s && deschis && !personal() ? alegereaStrategiei({ cuFara: false }) : null;
    const lamureste = faraS ? h('section', { clasa: 'de-lamurit-proiect' },
      h('div', { clasa: 'de-la' }, semn('de lămurit', 'Un proiect fără strategie e îngăduit și nu oprește nimic; se vede la „Fără strategie”, ca să se lămurească de ce strategie ține.', 'atentie'), h('b', { text: 'De ce strategie ține?' })),
      faraS.el,
      h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'button', laclick: () => faraS.rezolva().then((st) => {
        if (st.lipsa) { anunta(st.lipsa); return null; }
        return scrie('proiect.modifica', { id: p.id, versiune: p.versiune, strategie: st.strategie }, { citit: p, mesaj: st.noua ? `Proiectul ține acum de strategia nouă „${st.noua}”.` : 'Proiectul ține acum de strategie.' });
      }) }, cuIc('target', 'Pune strategia')))) : null;
    return [
      inapoi('#/crestere', cap('crestere')),
      conflictul(),
      s ? h('p', { clasa: 'mic', style: 'margin:calc(.875rem * var(--k-rand)) 0 0' }, `${personal() ? 'Aria vieții' : 'Strategia'} `, personal() ? `„${s.titlu}”` : h('a', { href: `#/strategie/${s.id}`, text: `„${s.titlu}”` })) : null,
      felul('proiect', true),
      h('h1', { text: p.titlu }),
      h('div', { clasa: 'cazuri' }, stareEl(p), avatar(p.responsabil), h('span', { text: `${L.numeResponsabil(idx, p.responsabil)}${p.campuri.inceput ? ` · din ${L.zi(p.campuri.inceput)}` : ''}` })),
      lamureste,
      pornit ? pornit.banner : null,
      h('dl', { clasa: 'io' },
        h('dt', { text: 'Obiectivul' }), h('dd', { text: p.campuri.obiectiv || '—' }),
        h('dt', { text: 'Se termină când' }), h('dd', { text: p.campuri.conditiiFinalizare || '—' }),
        dinObs ? [h('dt', { text: 'A pornit din' }), h('dd', {}, h('a', { href: `#/observatie/${dinObs.id}`, text: `observația lui ${L.numeActor(idx, dinObs.campuri.de)} din ${L.ziRelativa(dinObs.campuri.la)}` }))] : null,
        p.campuri.decizie ? [h('dt', { text: 'Decizia' }), h('dd', { text: p.campuri.decizie })] : null),
      etapeHtml,
      faraEtapa.length || !etape.length ? h('section', { clasa: 'etapa' }, etape.length ? h('h3', { text: 'Fără etapă' }) : null,
        faraEtapa.length ? h('ul', { clasa: 'randuri' }, faraEtapa.map(randLivrabil)) : h('p', { clasa: 'mic', text: 'Proiectul nu are încă livrabile.' }),
        deschis ? [livrNou.buton, livrNou.zona] : null) : null,
      taskuriDirecte.length ? [h('h2', { text: 'Taskurile proiectului' }), h('ul', { clasa: 'randuri' }, taskuriDirecte.map(randTask))] : null,
      h('div', { clasa: 'actiuni' },
        deschis ? etapaNoua.buton : null,
        // un proiect propus făcut din formular (fără `pregatit`) pornește ca până acum; cel pregătit, prin gest (pagina lui)
        p.stare === 'propus' && !p.campuri.pregatit ? h('button', { clasa: 'buton', type: 'button', laclick: () => scrie('proiect.modifica', { id: p.id, versiune: p.versiune, stare: 'activ' }, { citit: p, mesaj: 'Proiectul e activ de azi.' }) }, cuIc('play', 'Pornește proiectul')) : null,
        deschis ? h('a', { clasa: 'buton linie', href: `#/inchide/${p.id}` }, cuIc('flag', 'Închide proiectul')) : null,
        deschis ? schimba.buton : null),
      etapaNoua.zona, schimba.zona,
      pornit ? pornit.tine : null,
    ];
  }

  // ---------- 2.20.0: proiectul pregătit de agent (raportul 105, §5; macheta lucru/machete/gesturi/proiect-pregatit.html) ----------
  // Sus, cine l-a pregătit și din ce (vorbele omului); câmpurile, livrabilele și taskurile, corectabile pe loc, cu
  // „Scoate” / „Pune la loc”; bagheta, cu diferența arătată pe listă; jos, „Pornește proiectul · Altceva ▾ · Nu e
  // cazul”; după alegere, starea și „Mă răzgândesc”. Gesturile sunt ale componentei comune (`gesturi.js`): aici nu se
  // scrie nicio operație. Ce a scris agentul (titluri, vorbele omului) se pune doar ca text.
  const gesturile = () => (window.Gesturi ? window.Gesturi.creeaza(P, { randeaza: () => randeaza() }) : null);
  const faraParanteza = (n) => String(n || '').replace(/\s*\(.*\)$/, '').replace(/^(asistentul|agentul) /, '');
  // Numele scurt al unui actor: prenumele unui om, numele agentului unui rol („Ada”, fără „(asistent personal, …)”);
  // 2.23.0: al unui rol, personajul așa cum îl dă indexul („asistentul de sistem” rămâne întreg)
  const numeScurt = (ref) => {
    if (!ref) return 'nimeni';
    if (/^om:/.test(ref)) return prenume(L.numeActor(stare.idx, ref));
    const r = /^rol:/.test(ref) ? stare.idx.element(ref) : null;
    return r && r.campuri.areAgent ? r.campuri.personaj || r.titlu : faraParanteza(L.numeResponsabil(stare.idx, ref));
  };
  function personajul(ref) {
    const ap = stare.inst.om.agentPersonal;
    if (ref === `asistent:${stare.inst.om.id}` && ap && ap.personaj) return ap.personaj;
    return numeScurt(ref) || 'asistentul';
  }
  const alCuiPersonaj = (n) => (PO && PO.alCui ? PO.alCui(n) : `lui ${n}`);
  const doiC = (n) => String(n).padStart(2, '0');
  const oraDin = (s) => { const d = new Date(s); return Number.isNaN(d.getTime()) ? '' : `${doiC(d.getHours())}:${doiC(d.getMinutes())}`; };
  const ZILE_SAPT = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
  // „mâine dimineață”, „luni, 7 dec.”: ziua în care revine un proiect lăsat cu „Nu acum”
  function ziuaRevenirii(z) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(z || ''));
    if (!m) return 'curând';
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (L.ziRelativa(z) === 'azi') return 'azi';
    const maine = new Date(); maine.setHours(0, 0, 0, 0); maine.setDate(maine.getDate() + 1);
    return d.getTime() === maine.getTime() ? 'mâine dimineață' : `${ZILE_SAPT[d.getDay()]}, ${L.zi(z)}`;
  }
  // „1 livrabil”, „7 taskuri”, „20 de taskuri”
  const cate = (n, unu, multe) => (n === 1 ? unu : `${n}${n % 100 >= 20 || (n >= 20 && n % 100 === 0) ? ' de' : ''} ${multe}`);
  const textCamp = (camp, v) => (camp === 'termen' ? (v ? L.zi(v) : 'fără termen') : camp === 'responsabil' ? numeScurt(v) : v == null || v === '' ? '—' : String(v));
  const cineEl = (ref) => h('span', { clasa: 'cine-om' }, ref ? avatar(ref) : null, h('span', { text: numeScurt(ref) }));
  const ETICHETA_CAMP = { titlu: 'Titlul', obiectiv: 'Obiectivul', conditiiFinalizare: 'Se termină când', responsabil: 'Cine răspunde', termen: 'Termenul' };
  const NUME_CAMP_PE_LOC = { titlu: 'numele', obiectiv: 'obiectivul', conditiiFinalizare: '„se termină când”', responsabil: 'cine răspunde', termen: 'termenul' };

  // Un câmp al proiectului sau al unei părți: în timpul baghetei, valoarea veche tăiată și cea nouă marcată; cât
  // proiectul e propus, corectabil pe loc (`propus.schimba`, prin componentă); altfel, text.
  function campPregatit(ctx, parte, camp, valoare, { clasa = '', simplu = false } = {}) {
    const arata = (v) => (camp === 'responsabil' ? cineEl(v) : h('span', { text: textCamp(camp, v) }));
    const d = ctx.D && ctx.D.campuri[parte] && ctx.D.campuri[parte][camp];
    if (d) return h('span', { clasa }, h('del', {}, arata(d.vechi)), ' ', h('ins', {}, arata(d.nou)));
    if (!ctx.editabil || simplu) return h('span', { clasa }, arata(valoare));
    const oameniDeAles = camp === 'responsabil' ? (parte === ctx.o.cheie ? oameni().filter((x) => /^om:/.test(x.valoare)) : oameni()) : null;
    if (oameniDeAles && valoare && !oameniDeAles.some((x) => x.valoare === valoare)) oameniDeAles.unshift({ valoare, text: numeScurt(valoare) });
    return ctx.G.peLoc(Object.assign({}, ctx.o, {
      parte, camp, valoare, clasa, eticheta: ETICHETA_CAMP[camp],
      text: camp === 'responsabil' ? cineEl(valoare) : textCamp(camp, valoare), spus: textCamp(camp, valoare),
      optiuni: oameniDeAles ? oameniDeAles.map((x) => ({ valoare: x.valoare, text: faraParanteza(x.text) })) : null,
      data: camp === 'termen', max: ['obiectiv', 'conditiiFinalizare'].includes(camp) ? 1000 : 200,
      tip: `Clic: schimbi ${NUME_CAMP_PE_LOC[camp]} aici`,
    }));
  }
  const etichetaDif = (fel) => (fel ? h('span', { clasa: `eticheta-dif ${fel}`, text: fel === 'nou' ? 'nou' : fel === 'scos' ? 'scos' : 'schimbat' }) : null);
  // „Scoate” / „Pune la loc” pe o parte (livrabil, cu taskurile lui, sau task)
  function butonScoate(ctx, el, felParte) {
    const scos = ['anulat', 'anulata'].includes(el.stare);
    const pe = felParte === 'livrabil' ? 'livrabilul' : 'taskul';
    const tip = scos ? `Pune ${pe} la loc` : felParte === 'livrabil' ? 'Scoate livrabilul, cu taskurile lui, din proiect' : 'Scoate taskul din proiect';
    return h('button', { clasa: 'ic-buton', type: 'button', 'data-tip': tip, 'aria-label': `${tip}: „${el.titlu}”`, laclick: () => ctx.G.actiune('scoate',
      Object.assign({}, ctx.o, { mesaje: { scoate: scos ? `„${el.titlu}” e iar în propunere.` : `„${el.titlu}” e scos. Îl pui la loc cu butonul de lângă el.` } }), { parte: el.cheie, inapoi: scos }) },
    ic(scos ? 'history' : felParte === 'livrabil' ? 'minus' : 'x'));
  }
  // Un task al propunerii (sau unul nou, din baghetă: `nou` = diferența lui)
  function randTaskPregatit(ctx, t, { livrabilScos = false, nou = null } = {}) {
    if (nou) {
      return h('li', { clasa: 'm-nou' }, h('span', { clasa: 'bulina' }), h('div', {}, h('span', { clasa: 't', text: nou.titlu }), ' ', etichetaDif('nou'),
        h('div', { clasa: 'meta' }, cineEl(nou.responsabil), h('span', { text: `până pe ${textCamp('termen', nou.termen)}` }))));
    }
    const scos = t.stare === 'anulata' || livrabilScos;
    const fel = ctx.D ? (ctx.D.scoase.has(t.cheie) ? 'scos' : ctx.D.campuri[t.cheie] ? 'schimbat' : '') : '';
    const clasa = scos ? 'scos-de-tine' : fel ? `m-${fel}` : '';
    const intreg = scos || fel === 'scos';
    const c = (camp, v, o) => campPregatit(ctx, t.cheie, camp, v, Object.assign({ simplu: intreg }, o));
    return h('li', { clasa }, h('span', { clasa: 'bulina' }),
      h('div', {}, c('titlu', t.titlu, { clasa: 't' }), ' ', etichetaDif(fel),
        h('div', { clasa: 'meta' }, c('responsabil', t.responsabil), h('span', {}, 'până pe ', c('termen', t.campuri.termen)))),
      ctx.editabil && !ctx.D && !livrabilScos ? butonScoate(ctx, t, 'task') : null);
  }
  function cardLivrabil(ctx, l) {
    const scos = l.stare === 'anulat';
    const fel = ctx.D ? (ctx.D.scoase.has(l.cheie) ? 'scos' : ctx.D.campuri[l.cheie] ? 'schimbat' : '') : '';
    const clasa = scos ? 'scos-de-tine' : fel ? `m-${fel}` : '';
    const intreg = scos || fel === 'scos';
    const c = (camp, v, o) => campPregatit(ctx, l.cheie, camp, v, Object.assign({ simplu: intreg }, o));
    const taskuri = stare.idx.copii(l.cheie, 'task').filter((t) => ['propus', 'anulata'].includes(t.stare));
    const noi = ctx.D ? ctx.D.noi.filter((d) => d.tip === 'task' && d.in === l.cheie) : [];
    return h('section', { clasa: `livrabil-pregatit ${clasa}` },
      h('div', { clasa: 'livrabil-cap' }, h('div', {}, felul('livrabil'), etichetaDif(fel), h('br'), c('titlu', l.titlu, { clasa: 't' }),
        h('div', { clasa: 'meta' }, c('responsabil', l.responsabil), h('span', {}, 'până pe ', c('termen', l.campuri.termen)), scos && !ctx.D ? h('span', { text: 'scos de tine' }) : null)),
      ctx.editabil && !ctx.D ? butonScoate(ctx, l, 'livrabil') : null),
      taskuri.length || noi.length ? h('ul', { clasa: 'taskuri-pregatite' }, taskuri.map((t) => randTaskPregatit(ctx, t, { livrabilScos: scos || fel === 'scos' })), noi.map((d) => randTaskPregatit(ctx, null, { nou: d }))) : null);
  }
  // Un livrabil nou, din baghetă, cu taskurile lui noi
  function cardLivrabilNou(ctx, d) {
    const taskuri = ctx.D.noi.filter((x) => x.tip === 'task' && x.in === d.al);
    return h('section', { clasa: 'livrabil-pregatit m-nou' },
      h('div', { clasa: 'livrabil-cap' }, h('div', {}, felul('livrabil'), etichetaDif('nou'), h('br'), h('span', { clasa: 't', text: d.titlu }),
        h('div', { clasa: 'meta' }, cineEl(d.responsabil), h('span', { text: `până pe ${textCamp('termen', d.termen)}` })))),
      taskuri.length ? h('ul', { clasa: 'taskuri-pregatite' }, taskuri.map((x) => randTaskPregatit(ctx, null, { nou: x }))) : null);
  }

  function proiectPregatit(p) {
    const idx = stare.idx;
    const G = gesturile();
    const c = p.campuri;
    const s = p.parinte && /^strategie:/.test(p.parinte) ? idx.element(p.parinte) : null;
    const personaj = personajul(c.pregatit.de);
    const lasat = p.stare === 'oprit' && c.lasat;
    const amanat = p.stare === 'propus' && !!c.revine;
    const cuGesturi = !!(G && G.areLista('proiect-pregatit'));
    const o = {
      fel: 'proiect-pregatit', cheie: p.cheie, titlu: p.titlu, personaj, cui: alCuiPersonaj(personaj), versiune: p.versiune, mare: true, despre: 'acest proiect propus',
      arata: (camp, v) => textCamp(camp, v),
      mesaje: { pastreaza: 'Proiectul e activ de azi.', razgandire: 'Proiectul e iar propus.', 'nu-e-cazul': 'Notat: nu e cazul. Nu s-a creat nimic.', bagheta: 'Propunerea e schimbată. Încă nu e pornită.' },
    };
    const bag = cuGesturi ? G.baghetaAcum(p.cheie) : null;
    const D = bag && bag.faza === 'arata' && bag.r ? window.Gesturi.peParti(bag.r.diferente) : null;
    const ctx = { G, o, D, editabil: cuGesturi && p.stare === 'propus' && !amanat };
    const etape = idx.copii(p.cheie, 'etapa');
    const livrabile = idx.copii(p.cheie, 'livrabil').concat(...etape.map((e) => idx.copii(e.cheie, 'livrabil'))).filter((l) => ['propus', 'anulat'].includes(l.stare));
    const directe = idx.copii(p.cheie, 'task').filter((t) => ['propus', 'anulata'].includes(t.stare));
    const nrL = livrabile.filter((l) => l.stare !== 'anulat').length;
    const nrT = livrabile.filter((l) => l.stare !== 'anulat').reduce((n, l) => n + idx.copii(l.cheie, 'task').filter((t) => t.stare === 'propus').length, 0) + directe.filter((t) => t.stare === 'propus').length;
    const deCand = c.pregatit.la ? `, ${L.ziRelativa(c.pregatit.la)} la ${oraDin(c.pregatit.la)}` : '';
    const dupa = cuGesturi ? G.dupaAlegere(Object.assign({}, o, { razgandire: c.razgandire })) : null;
    const banner = amanat
      ? h('div', { clasa: 'banner-pregatit amanat' }, h('div', {}, h('b', { text: 'Nu acum.' }), h('span', { clasa: 'sub', text: `Rămâne propus, cu ce ai schimbat până aici. ${L.mare(personaj)} ți-l aduce iar ${ziuaRevenirii(c.revine)}`.replace(/\.?$/, '.') })), dupa)
      : lasat
        ? h('div', { clasa: 'banner-pregatit lasat' }, h('div', {}, h('b', { text: 'Lăsat: nu e cazul.' }), h('span', { clasa: 'sub', text: `${c.lasat.motiv ? `De ce: „${c.lasat.motiv}”.` : 'Fără motiv spus.'} Nu s-a creat nimic.` }),
          cuGesturi ? G.deCe(o) : null), dupa)
        : null;
    const candEl = ctx.editabil && !D ? G.cand(o) : null;
    const noiLivrabile = D ? D.noi.filter((d) => d.tip === 'livrabil') : [];
    const noiDirecte = D ? D.noi.filter((d) => d.tip === 'task' && !d.in) : [];
    return h('div', { clasa: 'proiect-pregatit' },
      inapoi('#/crestere', cap('crestere')),
      conflictul(),
      s ? h('p', { clasa: 'mic', style: 'margin:calc(.875rem * var(--k-rand)) 0 0', text: `${personal() ? 'Aria vieții' : 'Strategia'} „${s.titlu}”` }) : null,
      felul('proiect', true),
      h('h1', {}, campPregatit(ctx, p.cheie, 'titlu', p.titlu)),
      h('div', { clasa: 'cazuri' }, h('span', { clasa: 'stare pregatit', text: lasat ? 'lăsat' : 'propus' }),
        h('span', { text: `pregătit de ${personaj}${c.pregatit.din === 'chat' ? ' din ce ai spus în chat' : c.pregatit.din === 'sesiune-jurnal' ? ', hotărât în sesiunea de Jurnal' : ''}${deCand}` })),
      banner,
      // 2.24.0: proiectul din ieșirea „Un proiect” a sesiunii de Jurnal poartă textul observației
      c.din ? h('div', { clasa: 'citat-pregatit' }, h('span', { clasa: 'din', text: c.pregatit.din === 'sesiune-jurnal' ? 'Din observația hotărâtă în sesiunea de Jurnal' : `Ai spus, în chatul cu ${personaj}` }), h('q', { text: c.din })) : null,
      h('dl', { clasa: 'io' },
        h('dt', { text: 'Obiectivul' }), h('dd', {}, campPregatit(ctx, p.cheie, 'obiectiv', c.obiectiv || null)),
        h('dt', { text: 'Se termină când' }), h('dd', {}, campPregatit(ctx, p.cheie, 'conditiiFinalizare', c.conditiiFinalizare || null)),
        h('dt', { text: 'Răspunde' }), h('dd', {}, campPregatit(ctx, p.cheie, 'responsabil', p.responsabil)),
        h('dt', { text: 'Termenul promis' }), h('dd', {}, campPregatit(ctx, p.cheie, 'termen', c.termen || null))),
      ctx.editabil && !bag ? h('div', { clasa: 'actiuni', style: 'margin-top:0' }, h('button', { clasa: 'buton linie ag', type: 'button', laclick: () => G.actiune('bagheta', o) }, cuIc('wand-sparkles', 'Schimbă cu bagheta'))) : null,
      cuGesturi && p.stare === 'propus' ? G.panouBagheta(Object.assign({}, o, { intrebare: `Ce să schimbe ${personaj} în tot proiectul? Un rând.`, peLista: true, rezumatDin: (r) => window.Gesturi.rezumatParti(r.diferente) })) : null,
      h('h2', { text: `${cate(nrL, 'un livrabil', 'livrabile')}, ${cate(nrT, 'un task', 'taskuri')}${ctx.editabil && !D ? ' · clic pe un nume, pe o zi sau pe un om ca să-l schimbi' : ''}` }),
      livrabile.map((l) => cardLivrabil(ctx, l)),
      noiLivrabile.map((d) => cardLivrabilNou(ctx, d)),
      directe.length || noiDirecte.length ? h('section', { clasa: 'livrabil-pregatit' },
        h('div', { clasa: 'livrabil-cap' }, h('div', {}, h('span', { clasa: 't', text: 'Taskurile proiectului' }), h('div', { clasa: 'meta', text: 'fără livrabil' }))),
        h('ul', { clasa: 'taskuri-pregatite' }, directe.map((t) => randTaskPregatit(ctx, t)), noiDirecte.map((d) => randTaskPregatit(ctx, null, { nou: d })))) : null,
      ctx.editabil && !D && !candEl ? h('div', { clasa: 'actiuni' }, G.rand(o)) : null,
      candEl,
      !cuGesturi ? h('p', { clasa: 'mic', text: 'Gesturile se încarcă…' }) : null,
      cuGesturi ? G.tineMinte({ personaj, alegeri: c.alegeri || [], titlu: `Ce ține minte ${personaj} din ce ai ales aici`,
        gol: `Încă nimic. Se ține ce s-a propus, ce ai păstrat, ce ai schimbat și de ce. Data viitoare, ${personaj} pregătește proiectul mai aproape de felul tău.` }) : null);
  }
  // Proiectul pregătit, pornit: bannerul „activ” (cu „Mă răzgândesc” cât nimic n-a fost lucrat) și „Ce ține minte”.
  function bannerPornit(p) {
    const G = gesturile();
    const c = p.campuri;
    if (!G || !G.areLista('proiect-pregatit')) return null;
    const personaj = personajul(c.pregatit.de);
    const o = { fel: 'proiect-pregatit', cheie: p.cheie, titlu: p.titlu, personaj, cui: alCuiPersonaj(personaj), versiune: p.versiune, razgandire: c.razgandire,
      mesaje: { razgandire: 'Proiectul e iar propus.' } };
    const deAzi = !c.inceput || c.inceput === azi();
    const banner = c.razgandire || G.alesAcum(p.cheie)
      ? h('div', { clasa: 'banner-pregatit' }, h('div', {}, h('b', { text: `Proiectul e activ ${deAzi ? 'de azi' : `din ${L.zi(c.inceput)}`}.` }),
        h('span', { clasa: 'sub', text: 'Livrabilele și taskurile au trecut în lucru; fiecare om își vede taskurile la el. Ce ai scos nu s-a creat.' })), G.dupaAlegere(o))
      : null;
    const tine = (c.alegeri || []).length ? G.tineMinte({ personaj, alegeri: c.alegeri, titlu: `Ce ține minte ${personaj} din ce ai ales aici` }) : null;
    return { banner, tine };
  }

  function randTask(t) {
    return h('li', {}, h('div', { clasa: 'rand' }, avatar(t.responsabil), h('div', {}, h('a', { clasa: 'titlu', href: `#/task/${t.id}`, text: t.titlu }),
      h('span', { clasa: 'sub', text: `${L.numeResponsabil(stare.idx, t.responsabil)} · ${L.stare(t)}${t.campuri.termen ? ` · ${L.ziRelativa(t.campuri.termen, true)}` : ''}` }))));
  }

  function livrabil(pid, lid) {
    const idx = stare.idx;
    const l = idx.element(`livrabil:${pid}/${lid}`);
    const p = idx.element(`proiect:${pid}`);
    if (!l) return [inapoi('#/crestere', cap('crestere')), h('h1', { text: 'Livrabilul nu e aici' })];
    const taskuri = idx.copii(l.cheie, 'task');
    const fTask = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fTask);
      if (!v.titlu) { anunta('Spune ce e de făcut.'); return; }
      scrie('task.creeaza', faraGoale({ titlu: v.titlu, responsabil: v.responsabil, termen: v.termen, proiect: pid, livrabil: lid, solicitant: eu() }), { mesaj: `Taskul „${v.titlu}” e creat.` });
    } }, camp('Ce e de făcut?', h('input', { type: 'text', name: 'titlu', placeholder: 'de exemplu: cere ofertele vechi' })),
    camp('Cine îl face?', alege('responsabil', oameni(), eu())), camp('Până când?', h('input', { type: 'date', name: 'termen' })),
    h('p', { clasa: 'mic', text: 'Un task pentru cineva care nu e membru founderOS (trimis în sistemul lui de lucru) e tranșa B; azi îl primesc membrii și asistenții.' }),
    h('button', { clasa: 'buton', type: 'submit', text: 'Adaugă taskul' }));
    const taskNou = deschizator('Task', fTask, 'buton text', 'plus');
    const fRefa = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fRefa);
      if (!v.ce) { anunta('Spune ce lipsește.'); return; }
      operatie('livrabil.modifica', { id: l.id, versiune: l.versiune, stare: 'in_lucru' }).then((r) => {
        if (r.eroare) { anunta(r.eroare.mesaj); return null; }
        return scrie('task.creeaza', { titlu: `Refacere: ${l.titlu}`, responsabil: l.responsabil || eu(), proiect: pid, livrabil: lid, descriere: v.ce, solicitant: eu() }, { mesaj: 'Livrabilul s-a întors în lucru, cu un task de refacere.' });
      });
    } }, camp('Ce lipsește?', h('textarea', { name: 'ce' })), h('button', { clasa: 'buton', type: 'submit', text: 'Întoarce-l în lucru' }));
    const refa = deschizator('Cere o refacere', fRefa, 'buton linie');
    const fSchimba = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fSchimba);
      const ciorna = { id: l.id, versiune: l.versiune };
      if (v.titlu && v.titlu !== l.titlu) ciorna.titlu = v.titlu;
      if (v.responsabil && v.responsabil !== l.responsabil) ciorna.responsabil = v.responsabil;
      if ((v.termen || null) !== (l.campuri.termen || null)) ciorna.termen = v.termen || null;
      if (v.criteriiAcceptare !== (l.campuri.criteriiAcceptare || '')) ciorna.criteriiAcceptare = v.criteriiAcceptare || null;
      const etapaAcum = /^etapa:/.test(l.parinte) ? l.parinte.split('/')[1] : '';
      if (v.etapa !== etapaAcum) ciorna.etapa = v.etapa || null;
      if (v.stare && v.stare !== l.stare) ciorna.stare = v.stare;
      if (Object.keys(ciorna).length === 2) { anunta('N-ai schimbat nimic.'); return; }
      scrie('livrabil.modifica', ciorna, { citit: l, mesaj: 'Livrabilul e salvat.' });
    } }, camp('Numele', h('input', { type: 'text', name: 'titlu', value: l.titlu })), camp('Responsabilul', alege('responsabil', oameni(), l.responsabil)),
    camp('Termenul', h('input', { type: 'date', name: 'termen', value: l.campuri.termen || '' })), camp('Criteriile de acceptare', h('textarea', { name: 'criteriiAcceptare' }, l.campuri.criteriiAcceptare || '')),
    camp('Etapa', alege('etapa', p ? idx.copii(p.cheie, 'etapa').map((e) => ({ valoare: e.id.split('/')[1], text: e.titlu })) : [], /^etapa:/.test(l.parinte) ? l.parinte.split('/')[1] : '', '— fără etapă —')),
    camp('Starea', alege('stare', ['de_facut', 'in_lucru', 'de_acceptat', 'anulat'].map((k) => ({ valoare: k, text: L.STARI.livrabil[k] })), l.stare)),
    h('button', { clasa: 'buton', type: 'submit', text: 'Salvează' }));
    const schimba = deschizator('Schimbă livrabilul', fSchimba, 'buton text', 'pencil');
    // 2.20.0: un livrabil propus pornește odată cu proiectul pregătit: aici doar se vede, fără butoanele de lucru
    const propus = l.stare === 'propus';
    return [
      inapoi(`#/proiect/${pid}`, p ? p.titlu : 'Proiectul'),
      conflictul(),
      felul('livrabil', true),
      h('h1', { text: l.titlu }),
      h('div', { clasa: 'cazuri' }, stareEl(l), avatar(l.responsabil), h('span', { text: `${L.numeResponsabil(idx, l.responsabil)}${l.campuri.termen ? ` · până pe ${L.zi(l.campuri.termen)}` : ''}` })),
      propus ? randPropusInProiect(p, pid) : null,
      h('h2', { text: 'Criteriile de acceptare' }),
      h('p', { text: l.campuri.criteriiAcceptare || 'Nespuse.' }),
      l.campuri.pasi.length ? h('details', { clasa: 'lacerere' }, h('summary', { text: 'Pașii livrabilului' }), h('div', {}, h('ol', { clasa: 'pasi-model' }, l.campuri.pasi.map((x) => h('li', { text: x }))))) : null,
      l.campuri.text ? h('p', { clasa: 'mic', text: l.campuri.text }) : null,
      h('h2', { text: 'Taskurile' }),
      taskuri.length ? h('ul', { clasa: 'randuri' }, taskuri.map(randTask)) : h('p', { clasa: 'mic', text: 'Niciun task.' }),
      ['de_facut', 'in_lucru', 'de_acceptat'].includes(l.stare) ? [taskNou.buton, taskNou.zona] : null,
      l.stare === 'de_acceptat' ? h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton mare', type: 'button', laclick: () => scrie('livrabil.modifica', { id: l.id, versiune: l.versiune, stare: 'acceptat' }, { citit: l, mesaj: () => { const pr = p ? L.progresProiect(stare.idx, stare.idx.element(p.cheie)) : null; return `Livrabilul e acceptat.${pr ? ` Proiectul are ${pr.acceptate} din ${pr.total} livrabile acceptate.` : ''}`; } }) }, cuIc('check', 'Acceptă')), refa.buton) : null,
      ['de_facut', 'in_lucru'].includes(l.stare) ? h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'button', laclick: () => scrie('livrabil.modifica', { id: l.id, versiune: l.versiune, stare: 'de_acceptat' }, { citit: l, mesaj: 'Livrabilul așteaptă acceptarea responsabilului de proiect.' }) }, cuIc('check', 'E gata: de acceptat'))) : null,
      refa.zona, propus ? null : [schimba.buton, schimba.zona],
    ];
  }
  // „Propus, în proiectul „…”: răspunzi pe pagina proiectului.” (livrabilul și taskul unui proiect pregătit, încă propus)
  function randPropusInProiect(p, pid) {
    return h('p', { clasa: 'linie-linistita' }, ic('info'), h('span', {}, 'Propus, în proiectul ', h('a', { href: `#/proiect/${pid}`, text: `„${p ? p.titlu : pid}”` }), ': răspunzi pe pagina proiectului.'));
  }

  // ---------- Taskul (din livrabile, din observații, liber; și al proceselor despre founderOS) ----------

  function task(id) {
    const idx = stare.idx;
    const t = idx.element(`task:${id}`);
    if (!t) return [inapoi('#/', 'Activitatea mea'), h('h1', { text: 'Taskul nu e aici' }), h('p', { clasa: 'mic', text: 'Poate s-a închis de mult.' })];
    const c = t.campuri;
    const o = L.observatiaTaskului(idx, t);
    const liv = c.livrabil && c.proiect ? idx.element(`livrabil:${c.proiect}/${c.livrabil}`) : null;
    const caz = c.caz ? idx.element(`caz:${c.caz}`) : null;
    const proc = caz ? idx.element(caz.parinte) : null;
    const deschisT = L.deschis(t);
    const a = L.activitateaTaskului(idx, t);
    const rolId = agentulRolului(a && a.campuri.rol ? a.campuri.rol : (/^rol:/.test(String(t.responsabil)) ? t.responsabil.slice(4) : null));
    const numeAgent = rolId ? L.numeActor(idx, `rol:${rolId}`) : null;
    const fos = L.taskDeProcesFounderos(idx, t);
    const din = fos ? h('a', { href: `#/proces/${fos.proces.id}`, text: fos.din }) : o ? h('a',{ href: `#/observatie/${o.id}`, text: `Din observația lui ${L.numeActor(idx, o.campuri.de)}` }) : liv ? h('a', { href: `#/livrabil/${liv.id}`, text: `Din livrabilul „${liv.titlu}”` })
      // 2.41.0: cazul are pagina lui
      : proc ? h('span', {}, h('a', { href: `#/proces/${proc.id}`, text: `Din procesul „${proc.titlu}”` }), ', cazul ', h('a', { href: `#/caz/${caz.id}`, text: `„${caz.titlu}”` })) : c.proiect ? h('a', { href: `#/proiect/${c.proiect}`, text: 'Din proiect' }) : h('span', { text: 'Task liber' });
    const inapoiLa = o ? [`#/observatie/${o.id}`, 'Observația'] : liv ? [`#/livrabil/${liv.id}`, liv.titlu] : c.proiect ? [`#/proiect/${c.proiect}`, 'Proiectul'] : caz && !fos ? [`#/caz/${caz.id}`, caz.titlu] : ['#/', 'Activitatea mea'];
    const pasi = c.pasi.length ? h('ul', { clasa: 'checklist' }, c.pasi.map((x) => {
      const bifa = h('input', { type: 'checkbox', checked: x.gata, disabled: !deschisT });
      bifa.addEventListener('change', () => scrie('task.bifeaza', { id: t.id, versiune: t.versiune, pas: x.id, gata: bifa.checked }, { citit: t }).then((r) => { if (r.eroare) bifa.checked = !bifa.checked; }));
      return h('li', {}, h('label', {}, bifa, h('span', { text: x.text })));
    })) : null;
    const fGata = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fGata);
      if (v.cum === 'nereusita' && !v.rezultat) { anunta('Spune de ce nu s-a putut.'); return; }
      // 2.41.0: la ultimul task deschis al unui caz fără ștafetă, pagina cazului întreabă „Închizi și cazul?”
      scrie('task.incheie', faraGoale({ id: t.id, versiune: t.versiune, rezultat: v.cum || 'reusita', explicatie: v.rezultat }), { citit: t,
        dupa: (r) => { const k = L.cazulDeIntrebat(r); if (!k) return undefined; cz.intreaba = k; cz.pastreaza = true; location.hash = `#/caz/${k}`; return false; },
        mesaj: (r) => (r.cazInchis ? 'Taskul e închis, iar cazul s-a închis.' : 'Taskul e închis.') });
    } }, camp('Rezultatul', h('textarea', { name: 'rezultat', placeholder: 'de exemplu: grila e în livrabil, pe trei trepte' })),
    h('label', { clasa: 'bifa' }, h('input', { type: 'radio', name: 'cum', value: 'reusita', checked: true }), 'S-a făcut'),
    h('label', { clasa: 'bifa' }, h('input', { type: 'radio', name: 'cum', value: 'nereusita' }), 'Nu s-a putut (spune de ce)'),
    h('button', { clasa: 'buton', type: 'submit' }, cuIc('check', 'Închide taskul')));
    // același buton ca în Zona de lucru (36a: „Gata, cu rezultat” aici, „Gata” acolo)
    const gata = deschizator('Gata', fGata, 'buton', 'check');
    // Treaba e ancora (17 nov.): pe taskul unui rol ajută agentul rolului; pe un task fără rol, al omului, agentul lui
    // personal, dacă are unul; altfel o sesiune fără rol.
    const exemplu = 'de exemplu: propune cine aprobă reducerile peste 10%';
    // același buton ca în Zona de lucru (comun.js): „Lucrează cu agentul Uhura (agentul rolului Manager de cont)”
    const ag = P.ajutorPeTask({ element: t.cheie, rolId: a && a.campuri.rol ? a.campuri.rol : (/^rol:/.test(String(t.responsabil)) ? t.responsabil.slice(4) : null), placeholder: exemplu, clasa: 'buton' });
    const fObs = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fObs);
      if (!v.text) { anunta('Scrie ce ai observat.'); return; }
      const despre = liv ? liv.cheie : c.proiect ? `proiect:${c.proiect}` : a ? `activitate:${a.id}` : caz ? `caz:${caz.id}` : null;
      scrie('observatie.adauga', faraGoale({ text: v.text, fel: 'problema', despre }), { mesaj: 'Observația e în Jurnalul Operațional.' });
    } }, camp('Ce ai observat?', h('textarea', { name: 'text' })), h('button', { clasa: 'buton', type: 'submit', text: 'Trimite în Jurnal' }));
    const obs = deschizator('Scrie o observație', fObs, 'buton text', 'lightbulb');
    const fMod = h('form', { clasa: 'formular', id: 'modifica', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fMod);
      const ciorna = { id: t.id, versiune: t.versiune };
      if (v.titlu && v.titlu !== t.titlu) ciorna.titlu = v.titlu;
      if ((v.termen || null) !== (c.termen || null)) ciorna.termen = v.termen || null;
      if (v.descriere !== (c.descriere || '')) ciorna.descriere = v.descriere;
      if (v.criteriu !== (c.criteriu || '')) ciorna.criteriu = v.criteriu || null;
      if (v.responsabil && v.responsabil !== t.responsabil) ciorna.responsabil = v.responsabil;
      if (v.stare && v.stare !== t.stare) ciorna.stare = v.stare;
      if (Object.keys(ciorna).length === 2) { anunta('N-ai schimbat nimic.'); return; }
      scrie('task.modifica', ciorna, { citit: t, mesaj: 'Taskul e salvat.' });
    } }, camp('Titlul', h('input', { type: 'text', name: 'titlu', value: t.titlu })), camp('Cine îl face', alege('responsabil', oameni(), t.responsabil)),
    camp('Termenul', h('input', { type: 'date', name: 'termen', value: c.termen || '' })),
    camp('Starea', alege('stare', ['de_facut', 'in_lucru', 'de_verificat'].map((k) => ({ valoare: k, text: L.STARI.task[k] })), deschisT ? t.stare : '', deschisT ? null : `${L.stare(t)} (alege o stare ca să-l redeschizi)`)),
    camp('Descrierea', h('textarea', { name: 'descriere' }, c.descriere || '')), camp('Gata când', h('input', { type: 'text', name: 'criteriu', value: c.criteriu || '' })),
    bagheta(t), h('button', { clasa: 'buton', type: 'submit', text: 'Salvează' }));
    const mod = deschizator('Schimbă taskul', fMod, 'buton text', 'pencil');
    const fCom = h('form', { lasubmit: (ev) => { ev.preventDefault(); const v = valori(fCom); if (v.text) scrie('task.comenteaza', { id: t.id, text: v.text }, { mesaj: 'Comentariul e scris.' }); } },
      h('textarea', { name: 'text', 'aria-label': 'Comentariu nou', placeholder: 'Un comentariu' }), h('button', { clasa: 'buton linie', type: 'submit' }, cuIc('message-circle', 'Adaugă comentariul')));
    return [
      inapoi(inapoiLa[0], inapoiLa[1]),
      conflictul(),
      felul('task', true),
      h('h1', { text: fos ? fos.titlu : t.titlu }),
      h('div', { clasa: 'cazuri' }, avatar(t.responsabil), h('span', { text: `${L.numeResponsabil(idx, t.responsabil)} · ${L.stare(t)}${c.termen ? ` · ${L.ziRelativa(c.termen, true)}` : ''}` })),
      h('p', { clasa: 'mic' }, din, '.'),
      // la taskul unui proces despre founderOS, descrierea e cea scrisă de program, cu data ca un cod: nu se arată
      // (fișierul rămâne cum e; titlul și „Din procesul …” spun tot ce trebuie, raportul 27a)
      c.descriere && !fos ? h('p', { style: 'white-space:pre-wrap', text: c.descriere }) : null,
      c.criteriu ? h('p', { clasa: 'mic', text: `Gata când: ${c.criteriu}` }) : null,
      pasi ? [h('h2', { text: 'Checklistul' }), pasi] : null,
      // 2.41.0: pe locul personal, „Mută în organizație” (taskul deschis, fără caz), mereu la vedere; după, unde e
      ((m) => (m ? h('div', { clasa: 'actiuni muta-task' }, m) : null))(personal() && PO && PO.pePaginaTaskului ? PO.pePaginaTaskului(t) : null),
      // 2.20.0: un task propus pornește odată cu proiectul pregătit: aici doar se vede, fără butoanele de lucru
      t.stare === 'propus' ? randPropusInProiect(c.proiect ? idx.element(`proiect:${c.proiect}`) : null, c.proiect)
        : deschisT ? [h('div', { clasa: 'actiuni' }, ag.buton, gata.buton, obs.buton), ag.zona, gata.zona, obs.zona] : h('p', { clasa: 'mic', text: `${L.stare(t).replace(/^./, (x) => x.toUpperCase())}${c.explicatie ? `: ${c.explicatie}` : '.'}` }),
      t.stare === 'propus' ? null : [mod.buton, mod.zona],
      h('h2', { text: 'Comentariile' }),
      c.comentarii.length ? h('ul', { clasa: 'randuri' }, c.comentarii.map((x) => h('li', {}, h('div', { clasa: 'rand' }, avatar(x.de), h('div', {}, h('span', { text: x.text }), h('span', { clasa: 'sub', text: `${L.numeActor(idx, x.de)} · ${L.zi(x.la)}` })))))) : h('p', { clasa: 'mic', text: 'Niciun comentariu.' }),
      fCom,
      h('details', { clasa: 'lacerere' }, h('summary', { text: 'Istoricul' }), h('div', {}, h('ul', {}, c.istoric.map((x) => h('li', { clasa: 'mic', text: `${L.zi(x.la)} · ${L.numeActor(idx, x.de)}: ${x.ce}` }))))),
      h('details', { clasa: 'lacerere' }, h('summary', { text: 'Lucrează în chat' }), h('div', {}, deCopiat(stare.despre.comandaChat), deCopiat(L.textPentruChat(t)))),
    ];
  }

  // Bagheta (din v1): o propunere de text pe care omul o folosește sau nu: „mai clar”, „pașii din text”, „gata când”.
  function bagheta(t) {
    const zona = h('div', { clasa: 'propunere' });
    const cerere = (fel) => {
      const f = document.getElementById('modifica');
      goleste(zona);
      adauga(zona, h('p', { clasa: 'mic', text: 'Bagheta lucrează…' }));
      cere('POST', '/server/bagheta', { cerere: fel, text: f ? f.elements.descriere.value : (t.campuri.descriere || ''), titlu: f ? f.elements.titlu.value : t.titlu }).then((r) => {
        goleste(zona);
        if (r.json.eroare) { adauga(zona, h('p', { clasa: 'atentie-text', text: r.json.eroare.mesaj })); return; }
        const p = r.json;
        const pret = h('span', { clasa: 'mic', text: `${p.cost != null ? `${p.cost.toFixed(4)} $` : 'cost necunoscut'} · ${p.model}` });
        const renunta = h('button', { clasa: 'buton text', type: 'button', text: 'Renunță', laclick: () => goleste(zona) });
        if (p.cerere === 'pasi') {
          adauga(zona, [h('b', { text: 'Pașii propuși' }), h('ol', {}, p.pasi.map((x) => h('li', { text: x }))), pret, h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'button', text: 'Adaugă-i în checklist', laclick: () => adaugaPasi(t, p.pasi) }), renunta)]);
        } else {
          adauga(zona, [h('b', { text: p.cerere === 'clar' ? 'Descrierea, mai clar' : 'Gata când' }), h('div', { clasa: 'detaliu', text: p.text }), pret,
            h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'button', text: 'Folosește', laclick: () => {
              const f = document.getElementById('modifica');
              f.elements[p.cerere === 'clar' ? 'descriere' : 'criteriu'].value = p.text;
              stare.ciorna = true;
              goleste(zona);
              spune('Propunerea e în formular; se scrie când apeși „Salvează”.');
            } }), renunta)]);
        }
      });
    };
    return h('div', { clasa: 'mic' }, 'Bagheta: ',
      h('button', { clasa: 'buton text', type: 'button', text: 'Mai clar', laclick: () => cerere('clar') }),
      h('button', { clasa: 'buton text', type: 'button', text: 'Pașii din text', laclick: () => cerere('pasi') }),
      h('button', { clasa: 'buton text', type: 'button', text: 'Gata când', laclick: () => cerere('criteriu') }), zona);
  }
  // Pașii acceptați intră în checklist pe rând, prin `task.pas`, fiecare cu versiunea dată de cel dinainte.
  function adaugaPasi(t, pasi) {
    let versiune = t.versiune;
    let reluat = false;
    const urmatorul = (i) => {
      if (i >= pasi.length) return incarca().then(() => { stare.ciorna = false; randeaza(); spune(`${pasi.length} pași au intrat în checklist.`); });
      return operatie('task.pas', { id: t.id, versiune, text: pasi[i] }).then((r) => {
        if (r.eroare && r.eroare.cod === 'conflict' && r.eroare.actual && !reluat) { reluat = true; versiune = r.eroare.actual.versiune; return urmatorul(i); }
        if (r.eroare) { anunta(r.eroare.mesaj); return incarca().then(randeaza); }
        versiune = r.element.versiune;
        return urmatorul(i + 1);
      });
    };
    return urmatorul(0);
  }

  // ---------- Închiderea proiectului: decizia și „Ce se schimbă în model?” (principiul 8) ----------

  function inchide(id) {
    const idx = stare.idx;
    const p = idx.element(`proiect:${id}`);
    if (!p) return [inapoi('#/crestere', cap('crestere')), h('h1', { text: 'Proiectul nu e aici' })];
    const pr = L.progresProiect(idx, p);
    const neacceptate = pr.livrabile.filter((l) => l.stare !== 'acceptat');
    const model = L.elementeDeModel(idx);
    const rand = () => h('div', { clasa: 'schimbare' }, alege('element', model.map((x) => ({ valoare: x.cheie, text: x.text })), '', '— alege procesul sau activitatea —'),
      h('input', { type: 'text', name: 'ce', placeholder: 'ce anume se schimbă, de exemplu: procedura ia prețul din grilă' }));
    const randuri = h('div', {}, rand());
    const form = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const fel = form.elements.fel.value;
      const decizie = form.elements.decizie.value.trim();
      if (!decizie) { anunta('Un proiect se închide doar cu decizia scrisă.'); return; }
      const nimic = form.elements.nimic.checked;
      const schimbari = nimic ? [] : Array.prototype.map.call(randuri.querySelectorAll('.schimbare'), (d) => ({ element: d.querySelector('select').value, ce: d.querySelector('input').value.trim() })).filter((x) => x.element || x.ce);
      if (!nimic && !schimbari.length) { anunta('Spune ce se schimbă în model sau bifează „Nimic nu se schimbă în model”.'); return; }
      // schimbările devin taskuri ale omului, legate de proiect, făcute apoi cu agentul (§13); proiectul se închide la urmă
      const pas = (i) => (i >= schimbari.length ? Promise.resolve() : (() => {
        const x = schimbari[i];
        const e = x.element ? stare.idx.element(x.element) : null;
        return operatie('task.creeaza', faraGoale({ titlu: `Schimbă în model: ${e ? e.titlu : x.ce}`, responsabil: eu(), proiect: p.id, solicitant: eu(),
          descriere: `${x.ce || 'Schimbarea cerută la închiderea proiectului.'}\n\nDin proiectul „${p.titlu}”, la închidere.${e ? ` Elementul: ${e.cheie} (${L.TIPURI[e.tip]} „${e.titlu}”).` : ''} Se face cu asistentul, de pe ${e ? L.TIPURI[e.tip] : 'proces sau activitate'}, în aplicație.` })).then((r) => { if (r.eroare) throw new Error(r.eroare.mesaj); return pas(i + 1); });
      })());
      pas(0).then(() => operatie('proiect.modifica', { id: p.id, versiune: p.versiune, stare: fel, decizie })).then((r) => {
        if (r.eroare) throw new Error(r.eroare.mesaj);
        stare.ciorna = false;
        return incarca().then(() => { location.hash = `#/proiect/${p.id}`; spune(`Proiectul e ${fel === 'incheiat' ? 'încheiat' : 'oprit'}.${schimbari.length ? ` ${schimbari.length === 1 ? 'Schimbarea în model e' : `Cele ${schimbari.length} schimbări în model sunt`} în „Activitatea mea”.` : ''}`); });
      }).catch((e) => { anunta(e.message); incarca().then(randeaza); });
    } },
    h('p', { style: 'margin-top:0' }, h('b', { text: 'Cum se închide?' })),
    h('label', { clasa: 'bifa' }, h('input', { type: 'radio', name: 'fel', value: 'incheiat', checked: true }), 'Finalizat: și-a atins obiectivul'),
    h('label', { clasa: 'bifa' }, h('input', { type: 'radio', name: 'fel', value: 'oprit' }), 'Oprit: nu mai merită continuat'),
    camp('Decizia, în cuvintele tale', h('textarea', { name: 'decizie', placeholder: 'de exemplu: avem grila și procedura; prețurile se iau de acum din grilă' })),
    h('p', { style: 'margin-bottom:var(--s-1)' }, h('b', { text: 'Ce se schimbă în model?' })),
    h('p', { clasa: 'mic', text: 'Fiecare schimbare devine un task al tău, legat de proiect; o faci apoi cu asistentul, de pe proces sau activitate.' }),
    randuri,
    h('button', { clasa: 'buton text', type: 'button', laclick: () => randuri.appendChild(rand()) }, cuIc('plus', 'Altă schimbare')),
    h('label', { clasa: 'bifa' }, h('input', { type: 'checkbox', name: 'nimic' }), 'Nimic nu se schimbă în model'),
    h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'submit' }, cuIc('flag', 'Închide proiectul'))));
    return [
      inapoi(`#/proiect/${id}`, p.titlu),
      h('h1', { text: 'Închide proiectul' }),
      neacceptate.length ? h('div', { clasa: 'avertisment', text: `${neacceptate.length === 1 ? 'Un livrabil nu e' : `${neacceptate.length} livrabile nu sunt`} încă ${neacceptate.length === 1 ? 'acceptat' : 'acceptate'}: ${neacceptate.map((l) => `„${l.titlu}”`).join(', ')}. Poți închide oricum, cu decizia de oprire.` }) : null,
      form,
    ];
  }

  // ---------- Rolurile ----------

  // 2.23.0 (§13, F9; §19, 59; S68; macheta h, 19 nov.): două vederi, „Pe roluri” (trei coloane fixe: rolul și de ce
  // se ocupă, titularii, agentul sau „fără agent”) și „Pe oameni” (omul și rolurile în care e titular). Omul are poza
  // rotundă; agentul, poza pătrată, cu eticheta „agent”; starea agentului, discret, când așteaptă ceva. Agenții
  // personali nu apar aici. Vederea aleasă ține cât stă pagina deschisă.
  function vederiRoluri(v) {
    return h('nav', { clasa: 'vederi', 'aria-label': 'Vederile Rolurilor' }, [['roluri', 'briefcase-business', 'Pe roluri'], ['oameni', 'users', 'Pe oameni']].map(([k, i, t]) =>
      h('a', { href: '#/roluri', 'aria-current': v === k ? 'page' : 'false', laclick: (ev) => { ev.preventDefault(); pagina.vedereRoluri = k; randeaza(); } }, ic(i), h('span', { text: t }))));
  }
  const omMic = (id) => h('a', { clasa: 'cine', href: `#/om/${id}` }, avatar(`om:${id}`), h('span', { text: L.numeActor(stare.idx, `om:${id}`) }));
  const agentMic = (r) => h('a', { clasa: 'cine', href: `#/agent/${r.id}` }, avatar(`rol:${r.id}`), h('span', { text: r.campuri.personaj || r.titlu }), h('span', { clasa: 'eticheta-agent', text: 'asistent' }));
  // Starea agentului, doar când așteaptă ceva: o rulare blocată azi, nepornit, onboardingul de făcut.
  function stareaAgentului(r) {
    const blocata = L.rularileRolului(stare.inst, r.id).find((x) => ['blocata', 'esuata'].includes(x.rezultat) && L.ziLocala(x.la) === azi());
    if (blocata) return h('span', { clasa: 'stare rau', text: 'una blocată azi' });
    if (r.stare === 'pregatit') return h('span', { clasa: 'stare', text: 'pregătit, nepornit' });
    if (r.campuri.onboarding === 'de-facut') return h('span', { clasa: 'stare cere', text: 'onboarding de făcut' });
    return null;
  }
  const semnulRolului = (r) => (N2 && N2.esteDeSistem(r) ? semn('vine cu organizația', 'Asistentul de sistem vine cu orice organizație, cum asistentul personal vine cu omul.', 'sistem', 'shield-check')
    : L.rolDespreFounderos(stare.idx, r.id) ? semn('founderOS', 'Rol al lui founderOS însuși: lucrează pe procesele care țin programul în regulă.', 'sistem', 'shield-check') : null);
  const titulariEt = (n) => (n > 1 ? 'Titularii' : 'Titularul');

  function roluri() {
    const idx = stare.idx;
    const l = stare.inst.vederi.roluri.map(idx.element).filter((r) => r && !/^personal-/.test(r.id));
    const v = pagina.vedereRoluri === 'oameni' ? 'oameni' : 'roluri';
    const cap0 = [
      h('h1', { text: 'Rolurile' }),
      h('p', { clasa: 'fraza', text: 'Cine răspunde de ce. Un rol are unul sau mai mulți titulari, oamenii lui; asistentul, când îl are, e al rolului: același pentru toți titularii, și rămâne când pleacă un om.' }),
      vederiRoluri(v),
    ];
    if (v === 'oameni') {
      return [...cap0, h('ul', { clasa: 'randuri' }, L.rolurilePeOameni(idx).map(({ om, roluri: rl }) => h('li', {}, h('div', { clasa: 'rand' }, avatar(om.ref, true),
        h('div', {}, h('a', { clasa: 'titlu', href: `#/om/${om.id}`, text: om.nume }), om.id === stare.inst.om.id ? h('span', { clasa: 'mic', text: ' (tu)' }) : null,
          h('span', { clasa: 'sub', text: `membru în ${stare.inst.loc.nume}` }),
          h('div', { clasa: 'etichete-rol' }, rl.length ? [h('span', { clasa: 'mic', text: 'titular în' }), rl.map((r) => h('a', { clasa: 'eticheta-rol', href: `#/rol/${r.id}`, text: L.numeRol(r) }))]
            : h('span', { clasa: 'mic', text: 'nu e titular în niciun rol' })))))))];
    }
    if (!l.length) return [...cap0, h('p', { clasa: 'gol' }, ic('users'), h('b', { text: 'Niciun rol încă.' }), 'Rolurile apar odată cu procesele.')];
    const rand = (r) => {
      const t = L.titulariRolului(r);
      return h('li', {},
        h('div', { clasa: 'col-rol' }, h('a', { clasa: 'titlu', href: `#/rol/${r.id}`, text: L.numeRol(r) }), semnulRolului(r), r.campuri.seOcupaDe ? h('span', { clasa: 'sub', text: r.campuri.seOcupaDe }) : null),
        h('div', { clasa: 'col' }, h('span', { clasa: 'et', text: titulariEt(t.length) }), t.length ? h('div', { clasa: 'cine-lista' }, t.map(omMic)) : h('p', { clasa: 'fara-agent', text: 'fără titular' })),
        h('div', { clasa: 'col' }, h('span', { clasa: 'et', text: 'Asistentul' }), r.campuri.areAgent ? h('div', { clasa: 'cine-lista' }, agentMic(r), stareaAgentului(r)) : h('p', { clasa: 'fara-agent', text: 'fără asistent' })));
    };
    return [...cap0, h('ul', { clasa: 'randuri tabel-roluri' }, h('li', { clasa: 'cap-tabel', 'aria-hidden': 'true' }, h('span', { text: 'Rolul' }), h('span', { text: 'Titularii' }), h('span', { text: 'Asistentul' })), l.map(rand))];
  }

  // 2.23.0 (§13, F9; S68): pagina rolului e despre rol: titlul, fraza, apoi două plăci, „Titularul” sau „Titularii”
  // (fiecare om, spre pagina lui în organizație) și „Agentul rolului” (spre pagina agentului; fără el, „fără agent:
  // rolul e doar al oamenilor lui”); dedesubt, la cerere, activitățile rolului și procesele de care răspunde. Ce e al
  // agentului (onboardingul, mandatul, rulările, pachetul, costul) stă pe pagina agentului.
  function rol(id) {
    const idx = stare.idx;
    const r = idx.element(`rol:${id}`);
    if (!r) return [inapoi('#/roluri', 'Rolurile'), h('h1', { text: 'Rolul nu e aici' })];
    // 2.22.0 (macheta 6B): asistentul de sistem are pagina lui de agent, cu ultima verificare
    if (N2 && N2.esteDeSistem(r)) return N2.paginaDeSistem(r);
    const c = r.campuri;
    const t = L.titulariRolului(r);
    const alte = (om) => L.rolurileOrganizatiei(idx).filter((x) => x.id !== id && L.titulariRolului(x).includes(om)).map(L.numeRol);
    const placaTitulari = h('div', { clasa: 'placa-rol' }, h('span', { clasa: 'et', text: titulariEt(t.length) }),
      t.length ? t.map((om) => h('a', { clasa: 'om-placa', href: `#/om/${om}` }, avatar(`om:${om}`), h('span', {}, h('b', { text: L.numeActor(idx, `om:${om}`) }), h('small', { text: alte(om).length ? `titular și în ${alte(om).join(', ')}` : 'titular doar aici' })), ic('chevron-right')))
        : h('p', { clasa: 'fara-agent', text: 'fără titular: activitățile lui le face cine deschide cazul' }));
    const placaAgent = c.areAgent ? h('a', { clasa: 'placa-rol', href: `#/agent/${id}` }, h('span', { clasa: 'et', text: 'Asistentul rolului' }),
      h('span', { clasa: 'om-placa' }, avatar(`rol:${id}`), h('span', {}, h('b', {}, c.personaj || r.titlu, ' ', h('span', { clasa: 'eticheta-agent', text: 'asistent' })),
        stareaAgentului(r) || h('small', { text: c.onboarding === 'incheiat' ? `onboarding încheiat · ${L.deUndeRol(r)}` : L.deUndeRol(r) })), ic('chevron-right')))
      : h('div', { clasa: 'placa-rol' }, h('span', { clasa: 'et', text: 'Asistentul rolului' }), h('p', { clasa: 'fara-agent', text: 'fără asistent: rolul e doar al oamenilor lui' }));
    const acts = idx.toate('activitate').filter((a) => a.campuri.rol === id);
    const peFel = ['autonom', 'asistat', 'manual'].map((f) => [f, acts.filter((a) => a.campuri.felDeLucru === f)]).filter((x) => x[1].length);
    const NUM = { 1: 'una', 2: 'două' };
    const FEL_REZ = { manual: ['manuală', 'manuale'], asistat: ['cu asistentul', 'cu asistentul'], autonom: ['făcută de asistent singur', 'făcute de asistent singur'] };
    const rezAct = peFel.length === 1 ? `${acts.length}, ${acts.length === 1 ? '' : acts.length === 2 ? 'amândouă ' : 'toate '}${FEL_REZ[peFel[0][0]][acts.length === 1 ? 0 : 1]}`
      : `${acts.length}, din care ${peFel.map(([f, l]) => `${NUM[l.length] || l.length} ${FEL_REZ[f][l.length === 1 ? 0 : 1]}`).join(', ')}`;
    const proc = L.proceseleDeCareRaspunde(idx, `rol:${id}`);
    const randuri = LC ? [
      acts.length ? LC.rand({ cheie: 'activitati', titlu: 'Activitățile rolului', iconita: 'square-check-big', rezumat: rezAct, corp: () => peFel.map(([f, l]) => [h('p', { clasa: 'fel-cap' }, semnFel(f), h('span', { text: FEL[f][1] })),
        h('ul', { clasa: 'randuri' }, l.map((a) => { const p = idx.element(`proces:${a.id.split('/')[0]}`); return h('li', {}, h('a', { clasa: 'titlu', href: `#/activitate/${a.id}`, text: a.titlu }), h('span', { clasa: 'sub', text: `în procesul „${p ? p.titlu : a.id.split('/')[0]}”` })); }))]) }) : null,
      proc.length ? LC.rand({ cheie: 'procese', titlu: 'Procesele de care răspunde', iconita: 'workflow', rezumat: `${proc.length === 1 ? 'unul' : proc.length}: ${proc.map((p) => `„${p.titlu}”`).join(', ')}`,
        corp: () => h('ul', { clasa: 'randuri' }, proc.map((p) => h('li', {}, felul('proces', false, null, p), h('a', { clasa: 'titlu', href: `#/proces/${p.id}`, text: p.titlu }), p.stare !== 'activ' ? [' ', stareEl(p)] : null,
          h('span', { clasa: 'sub', text: `responsabilul procesului: ${t.length ? t.map((x) => L.numeActor(idx, `om:${x}`)).join(', ') : 'nimeni încă'}, ${t.length > 1 ? 'titularii rolului' : 'titularul rolului'}` })))) }) : null,
    ].filter(Boolean) : [];
    return [
      inapoi('#/roluri', 'Rolurile'),
      felul('rol', true),
      h('h1', {}, L.numeRol(r), semnulRolului(r) ? [' ', semnulRolului(r)] : null),
      c.seOcupaDe ? h('p', { clasa: 'fraza', text: c.seOcupaDe }) : null,
      h('div', { clasa: 'placi-rol' }, placaTitulari, placaAgent),
      randuri.length ? LC.randuri(randuri) : h('p', { clasa: 'mic', text: 'Nu are activități în procese și nu răspunde de niciun proces.' }),
      h('p', { clasa: 'mic', text: `Rolul e ${L.deUndeRol(r)}.${c.areAgent ? ` Asistentul e al rolului, nu al unui om: același pentru ${t.length > 1 ? 'toți titularii' : 'oricine ocupă rolul'}, și rămâne când pleacă un om.` : ''}${L.gazdaRolului(idx, r) ? ` ${L.gazdaRolului(idx, r)}` : ''}` }),
      c.text ? h('details', { clasa: 'lacerere' }, h('summary', { text: 'Fișa întreagă' }), h('pre', { text: c.text })) : null,
    ];
  }

  // 2.23.0 (§13; §19, 60; S67): pagina agentului unui rol al organizației, aceeași ca a oricărui agent (cele patru
  // rânduri, din `omul.js`), cu drumul înapoi la rol; dedesubt, rulările lui, fiecare cu taskul și costul.
  // 2.23.0 (§13, F9; S68; macheta h): pagina omului în organizație: numele, „membru în <organizație>”, rolurile în
  // care e titular și, la cerere, de ce răspunde (organizația, macroprocesele, procesele, strategiile, proiectele,
  // livrabilele; ale lui sau ale unui rol al lui) și ce îl așteaptă (observațiile de care se ocupă, taskurile lui). Doar
  // ce e al omului în toată organizația, nu „omul în rolul X”.
  function omulInOrg(id) {
    const idx = stare.idx;
    const a = idx.actor(`om:${id}`);
    if (!a || a.tip !== 'om') return [inapoi('#/roluri', 'Rolurile'), h('h1', { text: 'Omul nu e aici' })];
    const org = stare.inst.loc.nume;
    const respOrg = (stare.inst.memorieOrganizatie && stare.inst.memorieOrganizatie.responsabil) || stare.inst.elemente[0].responsabil || null;
    const o = L.omulInOrganizatie(idx, id, respOrg);
    const euSunt = id === stare.inst.om.id;
    const fem = /a$/i.test(prenume(a.nume));
    const NUM = { macroproces: ['un macroproces', 'macroprocese'], proces: ['un proces', 'procese'], strategie: ['o strategie', 'strategii'], proiect: ['un proiect', 'proiecte'], livrabil: ['un livrabil', 'livrabile'] };
    const rez = [o.raspunde.some((x) => x.element.tip === 'organizatie') ? 'organizația' : null,
      ...Object.keys(NUM).map((t) => { const n = o.raspunde.filter((x) => x.element.tip === t).length; return n ? (n === 1 ? NUM[t][0] : `${n} ${NUM[t][1]}`) : null; })].filter(Boolean).join(', ');
    const href = (e) => (e.tip === 'organizatie' ? '#/organizatia' : e.tip === 'macroproces' ? '#/operational' : hrefElement(e.cheie));
    const randRasp = o.raspunde.length && LC ? LC.rand({ cheie: 'raspunde', titlu: 'De ce răspunde', iconita: 'flag', rezumat: rez,
      corp: () => h('ul', { clasa: 'randuri' }, o.raspunde.map((x) => h('li', {}, felul(x.element.tip, false, null, x.element), h('a', { clasa: 'titlu', href: href(x.element), text: x.element.tip === 'organizatie' ? org : x.element.titlu }),
        x.element.stare && x.element.tip !== 'proces' ? [' ', stareEl(x.element)] : null, x.prin ? h('span', { clasa: 'sub', text: `ca titular al rolului ${L.numeRol(x.prin)}` }) : null))) }) : null;
    const parti = [o.observatii.length ? (o.observatii.length === 1 ? 'o observație' : `${o.observatii.length} observații`) : null, o.taskuri.length ? (o.taskuri.length === 1 ? 'un task' : `${o.taskuri.length} taskuri`) : null].filter(Boolean);
    const randAst = !LC ? null : euSunt ? LC.rand({ cheie: 'asteapta', titlu: 'Ce te așteaptă', iconita: 'square-check-big', rezumat: parti.length ? `${parti.join(', ')} · în Activitatea mea` : 'nimic acum',
      corp: () => h('p', {}, `Ce te așteaptă pe tine în ${org} e în `, h('a', { href: '#/', text: 'Activitatea mea' }), '.') })
      : parti.length ? LC.rand({ cheie: 'asteapta', titlu: `Ce ${fem ? 'o' : 'îl'} așteaptă`, iconita: 'square-check-big', rezumat: parti.join(', '),
        corp: () => h('ul', { clasa: 'randuri' }, o.observatii.map((x) => h('li', {}, felul('observatie'), h('a', { clasa: 'titlu', href: `#/observatie/${x.id}`, text: x.titlu }), ' ', h('span', { clasa: `stare${x.stare === 'de_discutat' ? ' cere' : ''}`, text: L.stare(x) }))),
          o.taskuri.map((t) => h('li', {}, felul('task'), h('a', { clasa: 'titlu', href: `#/task/${t.id}`, text: t.titlu }), ' ', stareEl(t), t.campuri.termen ? h('span', { clasa: 'sub', text: `până pe ${L.zi(t.campuri.termen)}` }) : null))) }) : null;
    return [
      inapoi('#/roluri', 'Rolurile'),
      felul('membru', true),
      h('div', { clasa: 'cap-cu-avatar' }, avatar(`om:${id}`, true), h('div', {}, h('h1', {}, a.nume, euSunt ? h('span', { clasa: 'mic', text: ' (tu)' }) : null), h('span', { clasa: 'sub', text: `membru în ${org}` }))),
      h('div', { clasa: 'etichete-rol' }, o.roluri.length ? [h('span', { clasa: 'mic', text: 'titular în' }), o.roluri.map((r) => h('a', { clasa: 'eticheta-rol', href: `#/rol/${r.id}`, text: L.numeRol(r) }))]
        : h('span', { clasa: 'mic', text: 'nu e titular în niciun rol' })),
      [randRasp, randAst].some(Boolean) ? LC.randuri([randRasp, randAst]) : null,
      o.raspunde.length ? null : h('p', { clasa: 'mic', text: 'Nu răspunde de niciun proces, strategie sau proiect.' }),
    ];
  }

  function paginaAgentuluiRolului(id) {
    const idx = stare.idx;
    const r = idx.element(`rol:${id}`);
    if (!r) return [inapoi('#/roluri', 'Rolurile'), h('h1', { text: 'Asistentul nu e aici' })];
    if (N2 && N2.esteDeSistem(r)) return N2.paginaDeSistem(r);
    if (!r.campuri.areAgent || !PO) return rol(id);
    const pagina0 = PO.paginaAgentului(id);
    const rulari = L.rularileRolului(stare.inst, id);
    // ceasul în cloud (9 dec.; macheta, starea f): ce a sărit cloudul fiindcă cere calculatorul stă la vedere, fără task
    // nou, cu motivul în cuvinte, înaintea rulărilor; din legăturile serverului
    const asteapta = L.asteaptaCalculatorul ? L.asteaptaCalculatorul(stare.legaturi, id) : [];
    // la ștafetă (10 dec.) taskul există deja: se deschide de aici, ca la rulări
    const taskAsteapta = (x) => {
      const t = x.task ? idx.element(`task:${x.task}`) : null;
      if (!t) return null;
      const p = idx.element(`proces:${x.proces}`);
      const z = stare.despre.zona;
      return z && p && p.campuri.grup !== 'founderos' ? h('a', { href: `${z.adresa}#/task/${t.id}` }, 'Deschide taskul în Zona de lucru ', ic('chevron-right')) : h('a', { href: `#/task/${t.id}`, text: 'Deschide taskul' });
    };
    const randAsteapta = (x) => h('li', {}, h('div', {}, h('span', { text: x.titlu }), h('span', { clasa: 'sub', text: x.sub }),
      h('span', { clasa: 'cazuri' }, h('span', { clasa: 'semn', tabindex: '0', 'data-tip': x.tip }, ic('hourglass'), x.semn), h('span', { text: x.dupa }), taskAsteapta(x))));
    if (!rulari.length) return asteapta.length ? [pagina0, [h('h2', { text: 'Ultimele rulări, cu taskul și costul' }), h('ul', { clasa: 'randuri' }, asteapta.map(randAsteapta))]] : pagina0;
    const total = rulari.reduce((s, x) => s + (x.cost || 0), 0);
    const cuCost = rulari.filter((x) => x.cost != null).length;
    const costTot = deschizator('Costul asistentului', h('p', { clasa: 'detaliu', text: rulari.length ? `${rulari.length === 1 ? 'O rulare' : `${rulari.length} rulări`} în ultimele 30 de zile: ${total.toFixed(2)} $${cuCost < rulari.length ? ` (${rulari.length - cuCost} fără cost știut)` : ''}.` : 'Nicio rulare autonomă în ultimele 30 de zile.' }), 'buton text', 'chevron-down');
    const zona = stare.despre.zona;
    return [pagina0,
      [h('h2', { text: 'Ultimele rulări, cu taskul și costul' }),
        h('ul', { clasa: 'randuri' }, asteapta.map(randAsteapta), rulari.slice(0, 20).map((x) => {
          const p = idx.element(`proces:${x.proces}`);
          const a = x.activitate ? idx.element(`activitate:${x.proces}/${x.activitate}`) : null;
          const t = x.task ? idx.element(x.task) : null;
          const tCaz = t && t.campuri.caz ? idx.element(`caz:${t.campuri.caz}`) : null;
          const inZona = t && tCaz && p && p.campuri.grup !== 'founderos';
          const cost = deschizator('Costul', h('span', { clasa: 'mic', text: x.cost != null ? `${x.cost.toFixed(2)} $` : 'nu se știe' }), 'buton text mic');
          return h('li', {}, h('div', {}, h('span', { text: `${a ? `„${a.titlu}”` : (p ? p.titlu : x.proces)}${tCaz ? `, cazul „${tCaz.titlu}”` : ''}` }),
            h('span', { clasa: 'sub', text: `${L.ziRelativa(x.la)} ${x.la.slice(11, 16)} · ${({ reusita: 'reușită', blocata: 'blocată', esuata: 'eșuată', sarita: 'sărită', asteapta: 'așteaptă', recuperata: 'recuperată' })[x.rezultat] || x.rezultat}${x.rezumat ? ` · ${x.rezumat}` : ''}` }),
            h('span', { clasa: 'cazuri' }, t ? (inZona && zona ? h('a', { href: `${zona.adresa}#/task/${t.id}` }, 'Deschide taskul în Zona de lucru ', ic('chevron-right')) : h('a', { href: `#/task/${t.id}`, text: 'Deschide taskul' })) : null, cost.buton, cost.zona)));
        })), costTot.buton, costTot.zona]];
  }

  // ---------- Jurnalul Operațional ----------

  // Despre ce e o observație, cu felul elementului: „activitatea „Proforma și avansul””.
  function despreText(cheie) {
    const e = stare.idx.element(cheie);
    return e ? `${tipText(e.tip, e)} „${e.titlu}”` : cheie;
  }
  // Ce a ieșit dintr-o propunere de schimbare, pe locul personal (24 nov.)
  const URMARE_PERSONAL = { nimic: 'Nu e cazul', task: 'Un task', ajustare: 'Schimbată așa' };
  const urmarea = (u) => (personal() && URMARE_PERSONAL[u]) || URMARE[u] || u;
  // Pe locul personal, drumul înapoi de la propunerile de schimbare: pagina asistentului.
  const inapoiJurnal = () => (personal() ? inapoi('#/placa/asistent', stare.inst.om.agentPersonal ? stare.inst.om.agentPersonal.personaj : 'Pagina ta') : inapoi('#/jurnal', 'Jurnalul Operațional'));
  function randObservatie(o) {
    return h('li', {}, h('div', { clasa: 'rand' }, avatar(o.campuri.de), h('div', {}, h('a', { clasa: 'titlu', href: `#/observatie/${o.id}`, text: o.titlu }),
      h('span', { clasa: 'sub', text: `${L.numeResponsabil(stare.idx, o.campuri.de)}${o.campuri.despre ? ` · ${despreText(o.campuri.despre)}` : ''} · ${L.ziRelativa(o.campuri.la)}` }),
      o.campuri.urmare ? h('span', { clasa: 'sub', text: `→ ${urmarea(o.campuri.urmare)}${o.campuri.alegere ? `: ${o.campuri.alegere}` : ''}` }) : null),
      // 2.12.0: starea „de discutat” (pusă pentru sesiunea de Jurnal) se vede pe rând
      o.stare === 'de_discutat' ? h('span', { clasa: 'stare cere', text: L.stare(o) }) : null));
  }

  // „: 8 nu e cazul, 1 schimbată așa”, din urmările propunerilor alese, cele mai dese întâi
  const URMARE_NUMAR = { nimic: ['nu e cazul', 'nu e cazul'], task: ['făcută task', 'făcute task'], ajustare: ['schimbată așa', 'schimbate așa'] };
  function rezumatUrmari(l) {
    const n = new Map();
    for (const o of l) { const u = o.campuri.urmare || 'altfel'; n.set(u, (n.get(u) || 0) + 1); }
    const parti = [...n.entries()].sort((a, b) => b[1] - a[1]).map(([u, k]) => `${k} ${(URMARE_NUMAR[u] || ['închisă altfel', 'închise altfel'])[k === 1 ? 0 : 1]}`);
    return parti.length ? `: ${parti.join(', ')}` : '';
  }

  function jurnal() {
    const idx = stare.idx;
    const toate = stare.inst.vederi.jurnal.map(idx.element).filter(Boolean);
    // pe locul personal (24 nov.): „Propuneri de schimbare”, toate, fără sesiune de Jurnal și fără „Scrie o observație”; se aleg
    // pe pagina asistentului, cu un clic, sau pe pagina fiecăreia
    if (personal()) {
      const ap = stare.inst.om.agentPersonal;
      const deschiseP = toate.filter((o) => o.stare !== 'inchisa');
      const inchiseP = toate.filter((o) => o.stare === 'inchisa');
      return [
        inapoiJurnal(),
        h('h1', { text: cap('jurnal') }),
        h('p', { clasa: 'fraza', text: `Ce ${ap ? ap.personaj : 'asistentul'} propune să schimbi la rutinele tale și la felul de lucru. Le alegi pe pagina asistentului personal, cu un clic, sau pe pagina fiecăreia.` }),
        h('h2', { text: 'De ales' }),
        deschiseP.length ? h('ul', { clasa: 'randuri' }, deschiseP.map(randObservatie)) : h('p', { clasa: 'gol' }, ic('circle-check'), h('b', { text: 'Nimic de ales.' })),
        // 2.17.0 (Liviu, 26 nov.): ce e deja ales stă strâns, într-un rând cu număr; lista, la un clic
        inchiseP.length ? h('details', { clasa: 'lacerere alese-strans' }, h('summary', { text: `Alese, în ultimele 30 de zile · ${inchiseP.length}${rezumatUrmari(inchiseP)}` }), h('ul', { clasa: 'randuri' }, inchiseP.map(randObservatie))) : null,
      ];
    }
    const form = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(form);
      if (!v.text) { anunta('Scrie ce ai observat.'); return; }
      scrie('observatie.adauga', faraGoale({ text: v.text, fel: v.fel, despre: v.despre }), { mesaj: 'Observația e în Jurnalul Operațional.' });
    } }, camp('Ce ai observat?', h('textarea', { name: 'text', placeholder: 'de exemplu: clienții întreabă de două ori de termen' })),
    camp('Felul', alege('fel', Object.keys(L.FEL_OBSERVATIE).map((k) => ({ valoare: k, text: L.FEL_OBSERVATIE[k] })), 'problema')),
    camp('Despre', alege('despre', L.despreCe(idx).map((d) => ({ valoare: d.cheie, text: d.text })), '', '(nimic anume)')),
    h('button', { clasa: 'buton', type: 'submit' }, cuIc('send', 'Trimite în Jurnal')));
    const scrieO = deschizator('Scrie o observație', form, 'buton', 'lightbulb');
    // o observație de scris e a omului: o poate scrie cu agentul lui personal (17 nov.)
    const cuAp = agentulMeu({ element: stare.inst.elemente[0].cheie, verb: 'Scrie-o cu', placeholder: 'de exemplu: clienții întreabă de două ori de termen; cred că e de la confirmare',
      textInPlus: 'Omul vrea să scrie o observație în Jurnalul Operațional. Ajută-l s-o spună limpede, cu un subiect scurt și despre ce proces, activitate sau proiect e; scrie-o cu jurnal.js adauga (cu subiect) doar după ce o acceptă.' });
    const deschise = toate.filter((o) => o.stare !== 'inchisa');
    const inchise = toate.filter((o) => o.stare === 'inchisa');
    // 2.12.0 (memoria organizației §4, §9): sus, ce se închide cu un cuvânt (două vorbe diferite), apoi celelalte
    const g = MO ? MO.grupJurnal(deschise) : { sectiune: null, chei: [] };
    const celelalte = deschise.filter((o) => !g.chei.includes(o.cheie));
    return [
      h('h1', { text: 'Jurnalul Operațional' }),
      h('p', { clasa: 'fraza', text: 'Ce a observat cineva, om sau asistent, și merită schimbat. Problemele obișnuite ale unui caz rămân în caz; aici vin doar cele de sistem.' }),
      h('div', { clasa: 'actiuni' }, scrieO.buton, cuAp ? cuAp.buton : null), scrieO.zona, cuAp ? cuAp.zona : null,
      // 2.22.0: sesiunea de Jurnal, cu observațiile de discutat și pregătirea asistentului de sistem
      N2 ? N2.spreSesiune() : null,
      h('h2', { text: 'De analizat' }),
      g.sectiune,
      g.sectiune && celelalte.length ? h('div', { clasa: 'subgrup-t' }, 'Celelalte', h('span', { clasa: 'cand-mic', text: String(celelalte.length) })) : null,
      celelalte.length ? h('ul', { clasa: 'randuri' }, celelalte.map(randObservatie)) : g.sectiune ? null : h('p', { clasa: 'gol' }, ic('circle-check'), h('b', { text: 'Nimic de analizat.' })),
      inchise.length ? [h('h2', { text: 'Închise, în ultimele 30 de zile' }), h('ul', { clasa: 'randuri' }, inchise.map(randObservatie))] : null,
    ];
  }

  function observatie(id, sub) {
    const idx = stare.idx;
    const o = idx.element(`observatie:${id}`);
    if (!o) return [inapoiJurnal(), h('h1', { text: 'Observația nu e aici' })];
    const c = o.campuri;
    const despre = c.despre ? idx.element(c.despre) : null;
    const autor = L.numeResponsabil(idx, c.de);
    const deschisa = o.stare !== 'inchisa';
    const panouri = {};
    // pe locul personal (24 nov.): o „propunere de schimbare”, cu trei ieșiri: „Schimbă așa”, „Fă un task”, „Nu e cazul”
    const pe0 = personal();
    const ap = stare.inst.om.agentPersonal;
    // 1. o lămurire (pe locul personal, „Nu e cazul”, cu lămurirea doar dacă omul vrea)
    const fL = h('form', { lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fL);
      if (!v.lamurire && !pe0) { anunta('Scrie lămurirea.'); return; }
      scrie('observatie.inchide', { id: o.id, versiune: o.versiune, urmare: 'nimic', lamurire: v.lamurire || 'Nu e cazul.' }, { citit: o, mesaj: pe0 ? 'Lăsată: nu e cazul.' : 'Observația s-a închis cu lămurirea ta.' });
    } }, pe0 ? camp('De ce, dacă vrei', h('textarea', { name: 'lamurire', placeholder: 'de exemplu: rezumatul de seară e bine așa' }))
      : camp('Răspunsul', h('textarea', { name: 'lamurire', placeholder: 'de exemplu: până la 10%, managerul de vânzări; peste, fondatorul' })), h('button', { clasa: 'buton', type: 'submit', text: pe0 ? 'Nu e cazul' : 'Închide cu lămurirea' }));
    // 2. un task (pe locul personal, al omului, de azi, în „Activitatea mea”)
    const fT = h('form', { lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(fT);
      if (!v.titlu) { anunta('Spune ce e de făcut.'); return; }
      const legat = despre && despre.tip === 'proiect' ? { proiect: despre.id } : despre && despre.tip === 'livrabil' ? { proiect: despre.id.split('/')[0], livrabil: despre.id.split('/')[1] } : {};
      const intrare = pe0 ? Object.assign({ titlu: v.titlu, responsabil: eu(), ziLucru: azi(), descriere: c.text }, legat)
        : faraGoale(Object.assign({ titlu: v.titlu, responsabil: v.responsabil, termen: v.termen, solicitant: eu(), descriere: textDin(o) }, legat));
      operatie('task.creeaza', intrare).then((r) => {
        if (r.eroare) { anunta(r.eroare.mesaj); return null; }
        return scrie('observatie.inchide', { id: o.id, versiune: o.versiune, urmare: 'task', legatura: r.element.id }, { citit: o, mesaj: pe0 ? `„${r.element.titlu}” apare azi în Activitatea mea.` : `Taskul „${r.element.titlu}” e creat, la ${L.numeActor(stare.idx, r.element.responsabil)}; observația s-a închis cu el.` });
      });
    } }, pe0 ? [camp('Ce e de făcut?', h('input', { type: 'text', name: 'titlu', value: o.titlu })), h('p', { clasa: 'mic', text: 'Apare azi în Activitatea mea.' })]
      : [camp('Ce e de făcut?', h('input', { type: 'text', name: 'titlu' })), camp('Cine?', alege('responsabil', oameni(), eu())), camp('Până când?', h('input', { type: 'date', name: 'termen' })),
        h('p', { clasa: 'mic', text: 'Pentru cineva care nu e membru, taskul trimis în sistemul lui de lucru e tranșa B; azi îl primesc membrii și asistenții.' })],
    h('button', { clasa: 'buton', type: 'submit', text: pe0 ? 'Fă taskul' : 'Creează taskul' }));
    // 3. un proiect
    const pP = h('div', {}, h('p', { style: 'margin-top:0', text: 'Se deschide formularul de proiect, cu observația deja legată; la creare, observația se închide cu el.' }), h('a', { clasa: 'buton', href: `#/proiect-nou/${o.id}`, text: 'Proiect nou din observație' }));
    // 4. schimbarea modelului: cu agentul, pe procesul sau activitatea despre care e, apoi închiderea
    const pe = despre && ['proces', 'activitate'].includes(despre.tip) ? despre : despre && despre.tip === 'caz' ? idx.element(despre.parinte) : null;
    // pe locul personal, schimbarea o face asistentul omului, cu aceeași sesiune pornită din pagină
    const cuAsistentul = pe0 && ap;
    const pM = h('div', {},
      pe ? [h('p', { style: 'margin-top:0', text: cuAsistentul ? `Pornești ${ap.personaj} pe ${pe.tip === 'proces' ? (L.eRutina(pe) ? 'rutina' : 'procesul') : 'pasul'} „${pe.titlu}”, cu propunerea ca punct de plecare. Îți arată schimbarea înainte s-o scrie.`
        : `Pornești asistentul pe ${L.TIPURI[pe.tip]} „${pe.titlu}”, cu observația ca punct de plecare. Schimbarea apare apoi la ${L.TIPURI[pe.tip]}, cu observația ca motiv.` }),
        agentul({ element: pe.cheie, rol: cuAsistentul ? ap.rol : agentulRolului(pe.tip === 'activitate' ? pe.campuri.rol : null), numeRol: cuAsistentul ? ap.personaj : 'Asistentul', titlu: cuAsistentul ? `Schimbă cu ${ap.personaj}` : 'Schimbă cu asistentul', semnul: cuAsistentul ? `asistent:${stare.inst.om.id}` : undefined,
          placeholder: cuAsistentul ? 'ce schimbi, de exemplu: mută rezumatul de seară la 21:00' : 'ce schimbi, de exemplu: procesul primește activitatea „Aprobare reducere”, a rolului Conducere', textInPlus: `${textDin(o)}. Omul vrea să schimbe modelul din cauza ei. Arată-i schimbarea înainte s-o scrii; scrie-o doar după ce o acceptă.` })]
        : h('p', { style: 'margin-top:0' }, pe0 ? 'Propunerea nu e despre o rutină. Deschide rutina de schimbat din ' : 'Observația nu e despre un proces sau o activitate. Deschide procesul de schimbat din ', h('a', { href: '#/operational', text: cap('operational') }), ' și pornește asistentul de acolo.'),
      h('button', { clasa: 'buton linie', type: 'button', text: pe0 ? 'Închide: s-a schimbat așa' : 'Închide: modelul s-a schimbat', laclick: () => scrie('observatie.inchide', { id: o.id, versiune: o.versiune, urmare: 'ajustare' }, { citit: o, mesaj: pe0 ? 'Propunerea s-a închis cu schimbarea.' : 'Observația s-a închis cu schimbarea modelului.' }) }));
    Object.assign(panouri, { lamurire: fL, task: fT, proiect: pP, model: pM });
    // pe locul personal: trei ieșiri, fără proiect și fără sesiune de Jurnal
    const iesiri = { ...(pe0 ? IESIRI_PERSONAL(ap ? ap.personaj : 'asistentul') : IESIRI) };
    // o observație despre programul founderOS (30 nov.) nu schimbă modelul locului: se rezolvă în dezvoltare
    if (c.despre === 'founderos') delete iesiri.model;
    // „Schimbă așa” de pe pagina asistentului deschide propunerea pe această ieșire (`#/observatie/<id>/schimba`)
    if (sub === 'schimba' && !pagina.iesiri[o.id]) pagina.iesiri[o.id] = 'model';
    // ieșirea aleasă rămâne aleasă la o redesenare (proba 26: sesiunea agentului o închidea)
    const aleasa = pagina.iesiri[o.id] || null;
    const zone = Object.keys(panouri).filter((k) => iesiri[k]).map((k) => h('div', { clasa: 'formular', 'data-panou': k, hidden: k !== aleasa }, panouri[k]));
    const butoane = Object.keys(iesiri).map((k) => h('button', { clasa: 'iesire', type: 'button', 'aria-pressed': String(k === aleasa), laclick: (ev) => {
      pagina.iesiri[o.id] = k;
      butoane.forEach((b) => b.setAttribute('aria-pressed', String(b === ev.currentTarget)));
      zone.forEach((z) => { z.hidden = z.getAttribute('data-panou') !== k; });
    } }, ic(ICONITA_IESIRE[k]), h('span', {}, h('b', { text: iesiri[k][0] }), h('small', { text: iesiri[k][1] }))));
    // legătura e un task (și la taskul blocat rezolvat, S49) sau un proiect
    const leg = c.legatura ? legaturaElement(/^t-\d{8}-/.test(c.legatura) ? `task:${c.legatura}` : `proiect:${c.legatura}`) : null;
    // analiza unei observații e treaba omului: o poate face cu agentul lui personal (17 nov.)
    const cuAp = deschisa ? agentulMeu({ element: o.cheie, verb: 'Analizeaz-o cu', placeholder: 'de exemplu: ce s-ar schimba dacă o rezolvăm cu un task?' }) : null;
    return [
      inapoiJurnal(),
      conflictul(),
      felul('observatie', true),
      // titlul e subiectul ei, când are unul (raportul 30a); textul întreg urmează
      c.subiect ? h('h1', { text: c.subiect }) : null,
      h('div', { clasa: 'cazuri', style: c.subiect ? null : 'margin-top:var(--s-3)' }, avatar(c.de), h('span', { text: `${autor} · ${L.ziRelativa(c.la)} · ${L.FEL_OBSERVATIE[c.fel] || c.fel} · ${L.stare(o)}` })),
      h('p', { clasa: 'citat', text: c.text }),
      // 2.3.0: schimbarea propusă de un membru fără dreptul de a o păstra, atașată observației
      pr.lista.filter((x) => x.observatie === o.cheie).map((x) => h('div', { clasa: 'sch-banner atasata' },
        h('div', { style: 'flex:1;min-width:13.75rem' }, h('b', { text: 'Schimbarea propusă' }), h('span', { clasa: 'sub', text: x.rezumat || `O schimbare a procesului „${x.titlu}”.` }),
          h('span', { clasa: 'sub', text: x.poatePastra ? 'O vezi desenată pe diagramă, cu ce apare, ce dispare și ce se schimbă; o păstrezi sau nu de acolo.' : 'O păstrează un administrator al organizației.' })),
        x.proces ? h('button', { clasa: 'buton mic', type: 'button', laclick: () => { pr.arata[x.proces] = x.id; if (stare.inst.om.vedereProces !== 'diagrama') cere('POST', '/server/setari', { vedere_proces: 'diagrama' }).then(() => incarca()).then(() => { location.hash = `#/proces/${x.proces}`; }); else location.hash = `#/proces/${x.proces}`; } }, ic('workflow'), h('span', { text: 'Vezi-o pe diagramă' })) : null)),
      cuAp ? [h('div', { clasa: 'actiuni' }, cuAp.buton), cuAp.zona] : null,
      despre ? h('p', { clasa: 'mic' }, `Despre ${tipText(despre.tip, despre)} `, legaturaElement(despre.cheie), '.') : c.despre ? h('p', { clasa: 'mic', text: c.despre === 'founderos' ? 'Despre programul founderOS.' : `Despre ${c.despre}.` }) : null,
      deschisa ? [
        !pe0 ? h('p', { clasa: 'actiuni-mici' },
          o.stare === 'noua' ? h('button', { clasa: 'buton text', type: 'button', laclick: () => scrie('observatie.analizeaza', { id: o.id, versiune: o.versiune }, { citit: o, mesaj: 'Observația e analizată.' }) }, cuIc('eye', 'Am citit-o: analizată')) : null,
          // 2.23.0 (contractul 1.21): oricine o pune de discutat; hotărăște apoi cine ține sesiunea de Jurnal
          o.stare !== 'de_discutat' ? h('button', { clasa: 'buton text', type: 'button', laclick: () => scrie('observatie.deDiscutat', { id: o.id, versiune: o.versiune }, { citit: o, mesaj: 'E de discutat: apare în sesiunea de Jurnal.' }) }, cuIc('users', 'Pune-o de discutat')) : null) : null,
        h('h2', { text: pe0 ? 'Ce alegi?' : 'Ce iese din ea?' }), h('div', { clasa: 'iesiri' }, butoane), zone]
        : [h('h2', { text: pe0 ? 'Ce ai ales' : 'Ce a ieșit' }), h('div', { clasa: 'detaliu' }, h('b', { text: `${urmarea(c.urmare)}. ` }), leg, c.lamurire ? h('p', { text: c.lamurire }) : null,
          h('p', { clasa: 'mic', text: `Închisă de ${L.numeActor(idx, c.inchisaDe)}, ${L.ziRelativa(c.inchisaLa)}.` }))],
    ];
  }

  // ---------- Căutarea în pagină ----------

  // căutarea din meniu (comun.js): un rezultat duce la pagina lui din founderOS
  const cautare = (q) => P.rezultate(q, (e) => hrefElement(e.cheie));

  // ---------- Pagina ----------

  function randeaza() {
    if (!stare.inst) return;
    const pePersonal = personal();
    // pe locul personal (hotărârea lui Liviu, 24 nov.): rolurile sunt asistenții, iar rolul personal are pagina agentului
    const p = pePersonal ? PO.drum((location.hash.slice(1) || '/').split('/').filter(Boolean)) : (location.hash.slice(1) || '/').split('/').filter(Boolean);
    const q = P.cautarea.text;
    if (!pePersonal) P.meniul(q ? null : CAPITOL[p[0]] || 'acasa');
    let continut;
    deUrmarit = null;
    try {
      if (q) continut = cautare(q);
      else if (panoul(p)) continut = PT.pagina();
      else if (cercul(p)) continut = CV.pagina();
      else if (pePersonal && (!p[0] || ['placa', 'agent', 'instalare', 'operational'].includes(p[0]))) {
        continut = p[0] === 'agent' ? PO.paginaAgentului(p[1], p[2]) : p[0] === 'operational' ? PO.rutinele() : PO.acasa(p[0] === 'instalare' ? 'instalare' : p[1] || null);
      } else {
        switch (p[0]) {
          case 'operational': continut = operational(); break;
          case 'proces': continut = proces(p[1]); break;
          case 'diagrama': continut = diagramaSeparata(p[1]); break;
          case 'activitate': continut = activitate(p[1], p[2]); break;
          case 'crestere': continut = crestere(); break;
          case 'proiect': continut = proiect(p[1]); break;
          case 'proiect-nou': continut = proiectNou(p[1]); break;
          // 2.23.0: pagina strategiei, cu cele șase elemente; pagina omului în organizație
          case 'strategie': continut = personal() ? crestere() : strategiePagina(p[1]); break;
          case 'om': continut = omulInOrg(p[1]); break;
          case 'livrabil': continut = livrabil(p[1], p[2]); break;
          case 'task': continut = task(p[1]); break;
          case 'caz': continut = cazPagina(p[1]); break;
          case 'inchide': continut = inchide(p[1]); break;
          case 'roluri': continut = roluri(); break;
          case 'rol': continut = rol(p[1]); break;
          case 'agent': continut = p[2] === 'memorie' ? memoriaAgentului(p[1]) : paginaAgentuluiRolului(p[1]); break;
          case 'jurnal': continut = jurnal(); break;
          case 'observatie': continut = observatie(p[1], p[2]); break;
          // 2.27.0 (§22): din panoul versiunii, jos în meniu; în comun.js, la fel în Zona de lucru
          // 2.36.0: pagina unui pas mare (`#/versiuni/2.1`), din panou și din capul jurnalului
          case 'versiuni': continut = p[1] ? P.paginaPasului(p[1]) : P.paginaVersiunilor(); break;
          case 'contract': continut = P.paginaContractului(); break;
          // 2.22.0: obiectele organizației (din Sistemul Operațional) și sesiunea de Jurnal (din Jurnalul Operațional)
          case 'obiecte': continut = N2 ? N2.obiecte() : operational(); break;
          case 'obiect': continut = N2 ? N2.obiect(p[1]) : operational(); break;
          case 'sesiune-jurnal': continut = N2 ? N2.sesiune() : jurnal(); break;
          // 2.12.0: pagina organizației și pagina memoriei ei (cu o pagină a cunoașterii deschisă, din „Deschide-o”)
          // 2.22.0: cu promisiunea de valoare sus, profilurile clienților și pașii instalării la „Nivelul”
          case 'organizatia': continut = !MO ? acasa() : p[1] === 'memorie' ? MO.paginaMemoriei(p[2] || null)
            : MO.paginaOrganizatiei(N2 ? { dupaCap: N2.blocPromisiune(), inainte: [N2.randProfiluri()], nivel: N2.randNivel() } : {}); break;
          default: continut = acasa();
        }
      }
    } catch (e) { continut = h('p', { clasa: 'atentie-text', text: `Pagina nu s-a putut arăta: ${e.message}` }); }
    // diagrama paginii de acum, pentru legătura cu fila ei separată (sau niciuna)
    if (VS) VS.urmareste(deUrmarit ? deUrmarit.cheie : null, deUrmarit ? deUrmarit.laArata : null);
    goleste(app);
    // lățimea paginii (comun.css): listele capitolelor sunt mai late decât paginile de citit
    // (și pagina procesului, ca titlul să nu se mute când omul trece de la „Listă” la „Diagramă”)
    app.dataset.lat = !q && ['operational', 'proces', 'crestere', 'roluri', 'jurnal'].includes(p[0]) ? 'lista' : 'citit';
    // diagrama în fila ei și panoul de onboarding (deschis lângă chat, adesea îngust): fără meniu, pe toată fereastra
    document.body.classList.toggle('dezlipit', !q && (p[0] === 'diagrama' || panoul(p) || cercul(p)));
    // o trecere scurtă doar când se schimbă pagina, nu la recitirea de la 30 de secunde
    const noua = pagina.ultima !== location.hash + q;
    pagina.ultima = location.hash + q;
    app.appendChild(h('div', { clasa: `pagina${noua ? ' intra' : ''}` }, continut));
    if (stare.inst.erori.length) app.appendChild(h('details', { clasa: 'lacerere' }, h('summary', { clasa: 'mic', text: `Fișiere pe care programul nu le-a putut citi: ${stare.inst.erori.length}` }), h('ul', {}, stare.inst.erori.map((x) => h('li', { clasa: 'mic', text: `${x.cale}: ${x.mesaj}` })))));
    // rama (comun.js): omul jos cu setările lui, comutatorul spre Zona de lucru (la un proces lucrat acolo, pe același proces)
    const v = stare.inst.om.primaPagina;
    // pe locul personal, Pagina omului are doar vederea „plăci” (macheta aprobată); meniul și omul jos sunt ai ei
    if (pePersonal) { P.omulJos(PO.setari()); P.meniul(q ? null : PO.rama(p)); return; }
    // 2.12.0: numele organizației, sus în meniu, duce la pagina ei (index.html rămâne cel comun cu Zona de lucru)
    const sus = document.querySelector('.lateral a.org');
    if (sus && MO) sus.setAttribute('href', '#/organizatia');
    // 2.23.0 (§13, „Nivelul, arătat discret”; S66): sub numele organizației, mic și gri, nivelul socotit de program
    // („Nivelul 2 · Organizația”), în locul numelui aplicației; se schimbă singur, cu instantaneul
    const prog = document.getElementById('program');
    const niv = stare.inst.loc.nivel;
    if (prog && niv && stare.inst.loc.fel === 'organizatie') prog.textContent = `Nivelul ${niv.numar} · ${niv.nume}${stare.inst.loc.proba ? ' · probă' : ''}`;
    P.omulJos([{ iconita: 'layout-grid', text: 'Prima pagină', atr: { laclick: () => alegePrimaPagina(v === 'placi' ? 'cerere' : 'placi') }, dreapta: v === 'placi' ? 'patru plăci' : 'o cerere mare' }]);
    const pr0 = p[0] === 'proces' ? stare.idx.element(`proces:${p[1]}`) : null;
    P.comutator('founderos', pr0 && L.proceseleZonei(stare.idx).some((x) => x.proces === pr0) ? `#/proces/${pr0.id}` : null);
  }

  // Capitolul din meniu al fiecărei pagini (o pagină dinăuntru ține de capitolul ei).
  // 2.12.0: pagina organizației nu e un capitol din meniu: nimic marcat
  const CAPITOL = { operational: 'operational', proces: 'operational', diagrama: 'operational', activitate: 'operational', obiecte: 'operational', obiect: 'operational', crestere: 'crestere', proiect: 'crestere', strategie: 'crestere', om: 'roluri', 'proiect-nou': 'crestere', livrabil: 'crestere', inchide: 'crestere', caz: 'operational', roluri: 'roluri', rol: 'roluri', agent: 'roluri', jurnal: 'jurnal', observatie: 'jurnal', 'sesiune-jurnal': 'jurnal', organizatia: 'organizatia' };

  window.addEventListener('hashchange', () => {
    // 2.41.0: formularele de un rând se închid la plecarea din pagină (în afară de cel deschis chiar de drum: cazul nou
    // cu „Task nou în caz”, întrebarea de la ultimul task), iar răspunsurile „în afara” amânate pleacă acum
    if (cz.pastreaza) cz.pastreaza = false; else { cz.forma = null; cz.intreaba = null; }
    cz.nou = null; afara.adresa = null;
    trimiteInAfaraAcum();
    stare.ciorna = false; anunta(null); randeaza(); window.scrollTo(0, 0);
    // propunerile se recitesc la intrarea pe un proces, pe o observație sau în Sistemul Operațional (2.3.0)
    if (/^#\/(proces|diagrama|observatie|operational)/.test(location.hash)) incarcaPropuneri().then(() => randeaza());
  });
  // fila diagramei n-are meniu nici cât se încarcă
  if (/^#\/(diagrama\/|despre-tine$|cercul$)/.test(location.hash)) document.body.classList.add('dezlipit');
  // Fila diagramei se ține la zi și cu propunerea: omul vorbește cu agentul în altă filă, iar aici apare ce s-a schimbat.
  // Când propunerea s-a schimbat (scrisă, păstrată, lăsată), se recitește și modelul.
  setInterval(() => {
    if (!/^#\/diagrama\//.test(location.hash) || document.hidden || !stare.inst) return;
    const inainte = JSON.stringify(pr.lista);
    incarcaPropuneri().then(() => { if (JSON.stringify(pr.lista) !== inainte) incarca().then(() => randeaza()); });
  }, 5000);
  // 1.7: cine lucrează doar în Zona de lucru (`om.aplicatie`) ajunge acolo, nu în founderOS (36a: Luciana, cu `/`
  // tastat, vedea toată aplicația founderOS)
  P.porneste('founderOS', () => {
    if (!L.areFounderos(stare.inst) && stare.despre && stare.despre.zona) { location.replace(`${stare.despre.zona.adresa}#/`); return new Promise(() => null); }
    return Promise.all([incarcaPropuneri(), pieseleAplicatiei()]);
  });
}());
