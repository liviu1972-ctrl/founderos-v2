// Schema unui proces, în pagină (raportul 35a): aceeași în founderOS și în Zona de lucru. Desenul îl face `schema.js`,
// din model, de fiecare dată; aici sunt pânza (mărirea, „potrivește”, capetele benzilor, legenda), clicul pe schemă și
// sertarul de lângă ea (activitatea cu pașii și procedura, omul și agentul în casete separate, decizia, subprocesul,
// golul, începutul și sfârșiturile). Doar de citit: ce schimbă modelul (propunerea, „Schimbă aici”, observațiile)
// pune aplicația founderOS prin cârlige (`x.…`); Zona de lucru le lasă goale și trimite în founderOS.
// În pagină se țin doar alegerile de acum (ce e desfăcut sau strâns, mărirea, cutia aleasă, sertarul); nimic în browser.
// Un singur fișier pentru amândouă: sursa e în interfața de bază, Zona de lucru are o copie întocmai.
(function (radacina) {
  'use strict';

  // P: piesele paginii (`window.Pagina`); o: { randeaza(), hrefRol(id) → adresa paginii rolului sau null }
  radacina.VedereSchema = function (P, o) {
    const { L, stare, h, ic, semn, cere, incarca, anunta, spune } = P;
    const S = radacina.Schema;
    const SVG = 'http://www.w3.org/2000/svg';
    const sch = { desfacute: {}, strante: {}, zoom: {}, ales: null, sertar: null, pas: null, lamurit: false, derulare: {} };
    const tel = () => window.matchMedia('(max-width: 640px)').matches;
    let canvas = null;
    const masoara = (t, f) => { canvas = canvas || document.createElement('canvas').getContext('2d'); canvas.font = f; return canvas.measureText(String(t)).width; };
    // la încărcarea fontului, măsurătorile se schimbă: schema se desenează o dată din nou
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (document.querySelector('.sch-panza')) o.randeaza(); });
    const multime = (ob, k) => (ob[k] = ob[k] || new Set());
    // Arborele desenului, pus în pagină element cu element; textele ca text.
    function inPagina(n) {
      if (typeof n === 'string') return document.createTextNode(n);
      const e = document.createElementNS(SVG, n.t);
      Object.keys(n.a).forEach((k) => { if (k !== 'xmlns') e.setAttribute(k, String(n.a[k])); });
      n.k.forEach((c) => e.appendChild(inPagina(c)));
      return e;
    }

    // „Listă” sau „Schemă”: alegerea omului, ținută în locul lui personal (`vedere_proces`, prin server), aceeași în
    // amândouă aplicațiile.
    function vederi(vedere, titluLista) {
      const alege = (v) => {
        if (v === vedere) return;
        cere('POST', '/server/setari', { vedere_proces: v }).then((r) => {
          if (r.json.eroare) { anunta(r.json.eroare.mesaj); return null; }
          return incarca().then(() => { o.randeaza(); spune(v === 'schema' ? 'Procesele se deschid ca schemă. O vezi așa pe orice calculator.' : 'Procesele se deschid ca listă.'); });
        });
      };
      return h('div', { clasa: 'sch-vederi' },
        h('div', { clasa: 'sch-comutator', role: 'group', 'aria-label': 'Vederea procesului' },
          h('button', { type: 'button', 'aria-pressed': String(vedere === 'lista'), laclick: () => alege('lista') }, ic('list-checks'), 'Listă'),
          h('button', { type: 'button', 'aria-pressed': String(vedere === 'schema'), laclick: () => alege('schema') }, ic('workflow'), 'Schemă')),
        vedere === 'lista' && titluLista ? h('h2', { clasa: 'mic', style: 'margin:0', text: titluLista }) : null);
    }

    // Ce se desenează acum pentru procesul `p`: modelul, graful, așezarea, golurile, semnele.
    // x: { v (ce se desenează: { fel, idx, model, vechi, dif, noi, prop }; implicit modelul de acum), pentruScoatere,
    //      marci, obs, arata, manere, locAles (founderOS), caz (Zona: { stari, sfarsit, trimis, inchis }) }
    function desenul(p, orient, x = {}) {
      const v = x.v || { fel: 'acum', idx: stare.idx, model: S.modelDin(stare.idx, p.id), dif: null };
      const m = v.model;
      const ctx = S.contextDin(stare.idx);
      const desf = new Set([...multime(sch.desfacute, p.id), ...(v.noi || [])]);
      // la un caz, subprocesul în care a lucrat sau lucrează se vede desfăcut
      if (x.caz) (m.subprocese || []).forEach((s) => { if (s.activitati.some((a) => ['gata', 'acum'].includes(x.caz.stari[a])) && !(sch.strante[`caz:${p.id}`] || new Set()).has(s.id)) desf.add(s.id); });
      const g = S.grafCuDif({ model: m, vechi: v.dif ? v.vechi : null }, ctx, { desfacute: desf, strante: multime(sch.strante, p.id), unSir: orient === 'vert' });
      const Lz = S.aseaza(g, { orient, masoara });
      const G = (m.goluri || []).filter((q) => q.grav === 'opreste' || q.grav === 'nesigur');
      const caz = x.caz && !x.pentruScoatere ? S.cazPeGraf(g, m, x.caz) : null;
      const arbore = S.deseneaza(Lz, {
        model: m, ctx, G, zoom: 1, forme: radacina.Iconita ? radacina.Iconita.forme : null, dif: v.dif,
        marci: x.marci || {}, obs: x.obs || {}, caz,
        ales: x.pentruScoatere ? null : sch.ales, stil: x.pentruScoatere ? S.stilDeScos() : S.STIL,
        arata: !!x.arata, manere: !!x.manere, locAles: x.locAles || null,
      });
      return { m, ctx, g, L: Lz, G, arbore, v, caz };
    }

    // Pânza: desenul cu mărirea, „potrivește”, capetele benzilor lipicioase și legenda.
    // x: { cheie (la un caz: id-ul lui), legenda: 'model' (nou, schimbat, observații) | 'caz' (făcut, aici e cazul, drumul parcurs) | nimic (doar „?”),
    //      alteClicuri(t, p, d) → true când aplicația a luat ea clicul (founderOS: „arătând”, semnele) }
    function panza(p, d, x = {}) {
      const orient = d.L.orient;
      const { L: Lz, G } = d;
      // mărirea și derularea se țin pe proces; la un caz, pe caz (fiecare caz se deschide la locul lui)
      const kz = `${p.id}:${orient}${d.caz && x.cheie ? `:${x.cheie}` : ''}`;
      const lateDisp = Math.min(window.innerWidth - (tel() ? 34 : window.innerWidth > 900 ? 264 + 80 : 42), 2400);
      const inaltDisp = Math.max(360, window.innerHeight - (tel() ? 160 : 250));
      const potrivit = Math.max(0.2, Math.min(1, (lateDisp - 2) / Lz.W, inaltDisp / Lz.H));
      if (sch.zoom[kz] == null) sch.zoom[kz] = orient === 'vert' ? Math.min(1, (lateDisp - 2) / Lz.W) : Math.min(1, Math.max(0.6, Math.min(Lz.W > 2400 ? 0.76 : 1, inaltDisp / Lz.H)));
      const z = Math.round(sch.zoom[kz] * 100) / 100;
      const svg = inPagina(d.arbore);
      svg.setAttribute('width', String(Math.round(Lz.W * z)));
      svg.setAttribute('height', String(Math.round(Lz.H * z)));
      svg.addEventListener('click', (ev) => clic(ev, p, d, x.alteClicuri));
      svg.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); clic(ev, p, d, x.alteClicuri); } });
      // capetele benzilor: o coloană lipicioasă, ca numele rolului să rămână în vedere la derulare
      const capete = orient === 'oriz' && Lz.cap ? h('div', { clasa: 'sch-capete', style: `width:${Math.round(Lz.cap * z)}px;height:${Math.round(Lz.H * z)}px` },
        h('div', { clasa: 'sch-capete-in', style: `width:${Lz.cap}px;height:${Lz.H}px;transform:scale(${z})` }, Lz.benzi.map((b, i) => {
          const golB = S.golPe(G, `banda:${b.id}`);
          return h('div', { clasa: `sch-cap${b.afara ? ' afara' : ''}`, style: `top:${b.v0}px;height:${b.v1 - b.v0}px;width:${Lz.cap}px;${i % 2 && !b.afara ? 'background:var(--zona)' : ''}` },
            h('b', { text: b.titlu }),
            b.afara ? h('span', { clasa: 'cine', text: 'din afară' }) : h('span', { clasa: 'cine', text: b.titulari && b.titulari.length ? b.titulari.join(', ') : 'fără titular' }),
            golB.length ? h('span', { clasa: 'gol' }, h('button', { clasa: 'sch-semn-gol', type: 'button', 'aria-label': 'Întrebarea', laclick: () => { sch.sertar = { fel: 'gol', tinta: `banda:${b.id}`, G: golB }; o.randeaza(); } }, '?'), 'de lămurit')
              : !b.afara && b.agent ? h('span', { clasa: 'ag' }, ic('bot'), `cu agentul ${b.agent}`) : null);
        }))) : null;
      const foaie = h('div', { clasa: 'sch-foaie', style: `width:${Math.round(Lz.W * z)}px;height:${Math.round(Lz.H * z)}px` }, capete, svg);
      const mh = orient === 'vert' ? Math.min(Lz.H * z + 2, window.innerHeight * 0.72) : Math.min(Lz.H * z + 2, inaltDisp + 40);
      const derulare = h('div', { clasa: 'sch-derulare', style: `height:${Math.round(mh)}px` }, foaie);
      // derularea rămâne unde a lăsat-o omul când pagina se desenează din nou (desfacere, recitire); la un caz, doar cât
      // cazul stă pe loc: după ce s-a mutat (un task închis, o ieșire aleasă), schema merge la noul loc (36a)
      const semnCaz = S.loculCazului(d.caz);
      const unde = sch.derulare[kz] && sch.derulare[kz].semn === semnCaz ? sch.derulare[kz].xy : null;
      derulare.addEventListener('scroll', () => { sch.derulare[kz] = { xy: [derulare.scrollLeft, derulare.scrollTop], semn: semnCaz }; });
      if (unde) requestAnimationFrame(() => { derulare.scrollLeft = unde[0]; derulare.scrollTop = unde[1]; });
      // la un caz, prima dată și după fiecare mutare, schema se derulează până la locul lui („aici e cazul”), cu drumul
      // de dinainte în vedere
      else if (d.caz) requestAnimationFrame(() => {
        const t = foaie.querySelector('.aici');
        if (!t) return;
        const r = t.getBoundingClientRect();
        const dr = derulare.getBoundingClientRect();
        derulare.scrollLeft += r.left - dr.left - dr.width * 0.55;
        derulare.scrollTop += r.top - dr.top - dr.height * 0.35;
      });
      const zoom = (nou) => { sch.zoom[kz] = Math.max(0.2, Math.min(2, nou)); o.randeaza(); };
      const felurile = [h('span', {}, h('i'), ic('hand'), 'manual'), h('span', {}, h('i', { clasa: 'asistat' }), ic('sparkles'), 'cu agentul'), h('span', {}, h('i', { clasa: 'autonom' }), ic('bot'), 'autonom'),
        h('span', {}, ic('hourglass'), 'așteaptă pe cineva din afară'), h('span', { clasa: 'sp' })];
      const opreste = h('span', {}, h('b', { clasa: 'q', text: '?' }), 'oprește lucrul');
      const semne = x.legenda === 'caz'
        ? [h('span', {}, h('b', { clasa: 'f', text: '✓' }), 'făcut'), h('span', {}, h('b', { clasa: 'p aici', text: 'aici e cazul' })), h('span', {}, h('i', { clasa: 'parcurs' }), 'drumul parcurs'), opreste]
        : x.legenda === 'model' ? [h('span', {}, h('b', { clasa: 'p nou', text: 'nou' })), h('span', {}, h('b', { clasa: 'p sch', text: 'schimbat' })), opreste, h('span', {}, h('b', { clasa: 'o', text: '1' }), 'observații deschise')]
          : [opreste];
      return h('div', { clasa: 'sch-panza' },
        h('div', { clasa: 'sch-zoom' },
          h('button', { type: 'button', 'aria-label': 'Micșorează', title: 'Micșorează', laclick: () => zoom(z - 0.1) }, ic('minus')),
          h('button', { clasa: 'procent', type: 'button', title: 'Mărimea reală', laclick: () => zoom(1) }, `${Math.round(z * 100)}%`),
          h('button', { type: 'button', 'aria-label': 'Mărește', title: 'Mărește', laclick: () => zoom(z + 0.1) }, ic('plus')),
          h('button', { type: 'button', 'aria-label': 'Potrivește în ecran', title: 'Potrivește în ecran', laclick: () => zoom(potrivit) }, ic('maximize'))),
        derulare,
        h('div', { clasa: 'sch-legenda' }, felurile, semne));
    }

    // „De lămurit”: ce nu spune încă modelul, fără să oprească lucrul; și rândul cu golurile care opresc lucrul.
    function lamurit(p, d, cine) {
      const l = d.m.goluri.filter((q) => q.grav === 'lamurit');
      return {
        buton: h('button', { clasa: 'buton linie', type: 'button', 'aria-expanded': String(sch.lamurit), laclick: () => { sch.lamurit = !sch.lamurit; o.randeaza(); } }, ic('lightbulb'), h('span', { text: `De lămurit (${l.length})` })),
        zona: sch.lamurit ? h('div', { clasa: 'sch-lamurit' }, h('b', { text: l.length ? 'Ce nu spune încă modelul, fără să oprească lucrul:' : 'Nimic de lămurit.' }),
          l.length ? h('ul', {}, l.map((q) => h('li', { text: q.intrebare }))) : null,
          h('p', { clasa: 'mic', style: 'margin:6px 0 0', text: cine })) : null,
      };
    }
    function randGoluri(d) {
      const G = d.G;
      if (!G.length) return null;
      const nesigure = G.filter((q) => q.grav === 'nesigur').length;
      const opresc = G.length - nesigure;
      return h('p', { clasa: 'mic', style: 'margin:var(--s-2) 0' }, h('b', { clasa: 'sch-semn-gol', style: 'display:inline-grid;margin-right:6px', text: '?' }),
        [opresc ? `${opresc === 1 ? 'un gol oprește' : `${opresc} goluri opresc`} lucrul cazurilor` : null, nesigure ? `${nesigure === 1 ? 'un lucru e ghicit' : `${nesigure} lucruri sunt ghicite`} de agent` : null].filter(Boolean).join('; ').replace(/^./, (c) => c.toUpperCase()), ': apasă pe „?” ca să vezi întrebarea.');
    }

    // Un clic pe schemă: pe cutie, pe „?”, pe eticheta unui subproces desfăcut, pe acolada unei faze. `alte(t)` primește
    // întâi clicurile pe semnele care țin de schimbarea modelului (founderOS) și spune dacă le-a luat.
    function clic(ev, p, d, alte) {
      const t = ev.target.closest('[data-gol],[data-marca],[data-obs],[data-sub],[data-faza],[data-maner],[data-muchie],[data-nod]');
      if (!t) return;
      if (alte && alte(t, p, d)) return;
      const N = d.g.N;
      if (t.dataset.gol) { sch.sertar = { fel: 'gol', tinta: t.dataset.gol }; o.randeaza(); return; }
      if (t.dataset.sub) { multime(sch.desfacute, p.id).delete(t.dataset.sub); multime(sch.strante, `caz:${p.id}`).add(t.dataset.sub); o.randeaza(); return; }
      if (t.dataset.faza) { multime(sch.strante, p.id).add(t.dataset.faza); o.randeaza(); return; }
      if (!t.dataset.nod) return;
      const n = N[t.dataset.nod];
      if (!n) return;
      if (n.fel === 'proces') { location.hash = `#/proces/${n.proces}`; return; }
      if (n.fel === 'faza') { multime(sch.strante, p.id).delete(n.faza); o.randeaza(); return; }
      // subprocesul se desface pe loc; sertarul îi spune responsabilul, condiția, rezultatul și întoarcerea
      if (n.fel === 'subproces') { multime(sch.desfacute, p.id).add(n.sub); multime(sch.strante, `caz:${p.id}`).delete(n.sub); sch.ales = null; sch.pas = null; sch.sertar = { fel: 'sub', id: n.sub }; o.randeaza(); return; }
      sch.ales = n.id;
      sch.pas = null;
      sch.sertar = { fel: 'nod', id: n.id };
      o.randeaza();
    }

    // Felul de lucru, ca semn: aceleași cuvinte în amândouă aplicațiile.
    const semnFel = (f) => P.semnFel(f);

    // Sertarul de lângă schemă. x: cârligele aplicației, toate opționale:
    //   gol(q, gs, sv) → ce se mai pune sub întrebare (founderOS: răspunsul, trimis agentului)
    //   marca(sv, { panou, cap, corp }) → panoul semnului „nou”/„schimbat” (founderOS)
    //   marcaActivitatii(a, n) → semnul „nou”/„schimbat” de pe activitate
    //   inPlusActivitate(a, el, idx) → ce se adaugă în corp (founderOS: observațiile deschise)
    //   subsol(fel, titlu, a) → butoanele de jos (founderOS: „Schimbă aici”, „Scrie o observație”, „Pagina activității”;
    //   Zona: „Vezi în founderOS”)
    function sertar(p, d, x = {}) {
      const sv = sch.sertar;
      if (!sv) return null;
      const idx = d.v.idx;
      const { m, ctx, g } = d;
      const inchide = () => { sch.sertar = null; sch.ales = null; sch.pas = null; o.randeaza(); };
      const cap = (supra, titlu) => h('div', { clasa: 'sch-sertar-cap' }, h('div', { style: 'flex:1' }, h('div', { clasa: 'supra', text: supra }), h('h3', { text: titlu })),
        h('button', { clasa: 'inchide', type: 'button', 'aria-label': 'Închide', laclick: inchide }, ic('x')));
      const corp = (...k) => h('div', { clasa: 'sch-sertar-corp' }, k);
      const gol = (tinta) => m.goluri.filter((q) => q.tinta === tinta);
      const listaGol = (gs) => (gs.length ? [h('h4', { text: 'De lămurit' }), h('ul', { clasa: 'sch-obs' }, gs.map((q) => h('li', { style: 'background:var(--atentie-fond)' }, q.intrebare, h('small', { text: q.grav === 'opreste' ? 'oprește lucrul cazurilor' : 'nu oprește lucrul' }))))] : null);
      const panou = (...k) => h('aside', { id: 'sch-sertar', role: 'dialog', 'aria-label': 'Detaliile din schemă', lakeydown: (ev) => { if (ev.key === 'Escape') inchide(); } }, k);
      const subsol = (fel, titlu, a) => { const b = x.subsol ? x.subsol(fel, titlu, a) : null; return b && [].concat(b).filter(Boolean).length ? h('div', { clasa: 'sch-sertar-subsol' }, b) : null; };
      if (sv.fel === 'gol') {
        // o singură întrebare odată (docs/schema-procesului.md, punctul 4); întâi cele cu „?” pe schemă
        const gs = (sv.G || gol(sv.tinta)).slice().sort((a, b) => (a.grav === 'lamurit') - (b.grav === 'lamurit'));
        const q = gs[Math.min(sv.nr || 0, gs.length - 1)];
        if (!q) return null;
        const ghicit = q.grav === 'nesigur';
        return panou(cap(ghicit ? 'Ce a ghicit agentul' : 'De lămurit', q.intrebare),
          corp(h('p', { clasa: 'mic', text: ghicit ? 'Agentul a scris aici ceva ce nu i s-a spus și te întreabă dacă e bine.' : q.grav === 'opreste' ? 'Modelul nu spune asta, iar cazurile se opresc aici până se lămurește.' : 'Modelul nu spune asta; lucrul nu se oprește.' }),
            x.gol ? x.gol(q, gs, sv) : null,
            gs.length > 1 ? h('p', { clasa: 'mic' }, `Încă ${gs.length - 1 === 1 ? 'o întrebare' : `${gs.length - 1} întrebări`} aici. `, h('button', { clasa: 'buton text mic', type: 'button', laclick: () => { sch.sertar = Object.assign({}, sv, { nr: ((sv.nr || 0) + 1) % gs.length }); o.randeaza(); } }, 'Următoarea')) : null),
          subsol('gol', q.intrebare, null));
      }
      if (sv.fel === 'marca') return x.marca ? x.marca(sv, { panou, cap, corp }) : null;
      const n = sv.fel === 'sub' ? { fel: 'subproces', sub: sv.id } : g.N[sv.id];
      if (!n) return null;
      const A = m.activitate;
      if (n.fel === 'activitate') {
        const a = A[n.ref];
        const el = idx.element(a.cheie);
        const r = ctx.rol(a.rol);
        const fel = a.fel_de_lucru || 'asistat';
        const sub = n.sub ? m.subprocese.find((s) => s.id === n.sub) : null;
        const marca = x.marcaActivitatii ? x.marcaActivitatii(a, n) : null;
        const parti = a.pasiProcedurii || [];
        const intro = parti.length ? String(a.procedura).split(/\n?###[ \t]/)[0].trim() : a.procedura;
        const hrefRol = a.rol && o.hrefRol ? o.hrefRol(a.rol) : null;
        const laCaz = d.caz ? d.caz.noduri[n.id] : null;
        return panou(cap(sub ? `Activitate în subprocesul „${sub.titlu || sub.cand || sub.id}”` : 'Activitate', a.titlu), corp(
          h('p', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin:0' }, semnFel(fel), a.asteapta ? semn(`așteaptă ${((m.din_afara.find((q) => q.id === a.asteapta) || { titlu: a.asteapta }).titlu).toLowerCase()}`, 'Activitatea așteaptă pe cineva din afara organizației.', '', 'hourglass') : null,
            laCaz === 'acum' ? semn('aici e cazul', 'Cazul are acum un task deschis la această activitate.', 'atentie', 'flag') : laCaz === 'gata' ? semn('făcut', 'Taskul acestei activități s-a încheiat în caz.', 'bun', 'check') : null,
            marca),
          // omul și agentul, în casete separate (hotărârea lui Liviu, 10.4)
          h('div', { clasa: 'sch-casete' },
            h('div', { clasa: 'sch-caseta' }, h('small', { text: fel === 'autonom' ? 'Excepțiile ajung la' : 'Omul' }), r ? (r.titulari.join(', ') || 'fără titular') : 'fără rol'),
            h('div', { clasa: 'sch-caseta agent' }, h('small', { text: 'Agentul' }), r && r.agent ? (fel === 'manual' ? `${r.agent} (nu lucrează aici: activitatea e manuală)` : r.agent) : 'fără agent')),
          h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'Rolul' }), h('dd', {}, a.rol ? (hrefRol ? h('a', { href: hrefRol, text: r ? r.titlu : a.rol }) : (r ? r.titlu : a.rol)) : 'fără rol'),
            a.termen_zile != null ? [h('dt', { text: 'Termen' }), h('dd', { text: `${a.termen_zile} ${a.termen_zile === 1 ? 'zi' : 'zile'}` })] : null,
            fel === 'autonom' ? [h('dt', { text: 'Unelte' }), h('dd', { text: a.unelte.join(', ') || 'doar citirea locului' })] : null,
            a.intrare ? [h('dt', { text: 'Primește' }), h('dd', { text: a.intrare })] : null, a.rezultat ? [h('dt', { text: 'Dă mai departe' }), h('dd', { text: a.rezultat })] : null),
          listaGol(gol(`a:${n.ref}`)),
          a.pasi.length ? [h('h4', { text: 'Pașii' }), h('ol', { clasa: 'sch-pasi' }, a.pasi.map((t, i) => h('li', {}, h('button', { type: 'button', 'aria-pressed': String(sch.pas === i), laclick: () => { sch.pas = sch.pas === i ? null : i; o.randeaza(); const s = document.getElementById(`sch-parte-${i}`); if (s) s.scrollIntoView({ block: 'nearest' }); } }, t))))] : null,
          a.procedura ? [h('h4', { text: 'Procedura' }), h('div', { clasa: 'sch-procedura' }, intro ? h('p', { text: intro }) : null,
            parti.map((q) => h('section', { id: `sch-parte-${q.numar - 1}`, clasa: sch.pas === q.numar - 1 ? 'activ' : '' }, h('b', { text: `${q.numar}. ${q.titlu}` }), h('p', { text: q.text }))),
            sch.pas !== null && parti.length && !parti.some((q) => q.numar - 1 === sch.pas) ? h('p', { clasa: 'mic', text: 'Pasul acesta nu are partea lui în procedură.' }) : null)]
            : a.pasi.length ? h('p', { clasa: 'mic', text: 'Activitatea nu are procedură scrisă; are doar pașii.' }) : null,
          a.decizie && el ? [h('h4', { text: 'La sfârșit, decizia' }), h('p', {}, h('b', { text: a.decizie.intrebare })), h('ul', { clasa: 'sch-iesiri' }, el.campuri.decizie.iesiri.map((e) => h('li', {}, h('span', { clasa: 'et', text: `„${e.eticheta}”` }), h('span', { text: `→ ${L.undeDuce(idx, el, e)}` }))))] : null,
          x.inPlusActivitate ? x.inPlusActivitate(a, el, idx) : null),
          subsol('activitate', a.titlu, a));
      }
      if (n.fel === 'decizie') {
        const a = A[n.ref];
        const el = idx.element(a.cheie);
        const dz = a.decizie;
        const cine = dz.ia ? (dz.iaDinAfara ? `${(m.din_afara.find((q) => q.id === dz.ia) || { titlu: dz.ia }).titlu} (din afară)` : (ctx.rol(dz.ia) || { titlu: dz.ia }).titlu) : `rolul activității (${(ctx.rol(a.rol) || { titlu: a.rol || '?' }).titlu})`;
        return panou(cap(`Decizie, după „${a.titlu}”`, dz.intrebare || '?'), corp(h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'O ia' }), h('dd', { text: cine })),
          h('h4', { text: 'Ieșirile' }), h('ul', { clasa: 'sch-iesiri' }, (el && el.campuri.decizie ? el.campuri.decizie.iesiri : []).map((e) => h('li', {}, h('span', { clasa: 'et', text: `„${e.eticheta}”` }), h('span', { text: `→ ${L.undeDuce(idx, el, e)}` })))),
          h('p', { clasa: 'mic', text: 'Programul nu evaluează condiția: la închiderea taskului, în Zona de lucru, cine îl închide alege ieșirea dintre cele scrise.' }), listaGol(gol(`d:${n.ref}`))),
          subsol('decizie', dz.intrebare || a.titlu, a));
      }
      if (n.fel === 'subproces') {
        const s = m.subprocese.find((q) => q.id === n.sub);
        if (!s) return null;
        const r = s && s.responsabil ? ctx.rol(s.responsabil) : null;
        return panou(cap('Subproces', s.titlu || s.cand || s.id), corp(h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'Când' }), h('dd', { text: s.cand || '?' }),
          h('dt', { text: 'Răspunde' }), h('dd', { text: r ? `${r.titulari.join(', ') || 'fără titular'} (${r.titlu})` : 'nescris' }),
          s.rezultat ? [h('dt', { text: 'Rezultatul' }), h('dd', { text: s.rezultat })] : null,
          h('dt', { text: 'Apoi' }), h('dd', { text: s.apoi ? `înapoi la „${(A[s.apoi] || { titlu: s.apoi }).titlu}”` : 'mai departe, de unde a plecat' })),
          h('h4', { text: 'Activitățile lui' }), h('ol', { clasa: 'sch-pasi' }, s.activitati.map((q) => h('li', {}, h('button', { type: 'button', laclick: () => { sch.ales = `a:${q}@${s.id}`; sch.sertar = { fel: 'nod', id: `a:${q}@${s.id}` }; o.randeaza(); } }, (A[q] || { titlu: q }).titlu)))),
          listaGol(gol(`s:${s.id}`)), h('p', { clasa: 'mic', text: 'Pe schemă, subprocesul e desfăcut; eticheta lui de deasupra îl strânge la loc.' })),
          subsol('subproces', s.titlu || s.cand || s.id, null));
      }
      if (n.fel === 'start') return panou(cap('Începutul', 'Ce pornește procesul'), corp(h('p', { text: n.titlu })));
      if (n.fel === 'sfarsit') {
        const R = m.sfarsituri.find((s) => s.fel === 'rezultat');
        return panou(cap('Sfârșitul cu rezultat', n.titlu), corp(h('p', { text: m.rezultat || 'Procesul nu-și spune încă rezultatul.' }),
          R && R.proces ? h('p', {}, 'Cazul se încheie aici și se deschide unul în procesul ', h('a', { href: `#/proces/${R.proces}`, text: ctx.proces(R.proces) }), '.') : null, listaGol(gol('sf:rezultat'))));
      }
      if (n.fel === 'pierdut') return panou(cap('Sfârșit fără rezultat', n.titlu), corp(h('p', { text: 'Cazul se închide aici, cu motivul scris de cine închide taskul.' })));
      return null;
    }

    return { sch, tel, masoara, multime, inPagina, vederi, desenul, panza, lamurit, randGoluri, clic, sertar };
  };
}(typeof self !== 'undefined' ? self : this));
