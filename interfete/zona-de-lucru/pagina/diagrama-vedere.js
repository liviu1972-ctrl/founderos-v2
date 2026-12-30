// Diagrama unui proces, în pagină (raportul 35a): aceeași în founderOS și în Zona de lucru. Desenul îl face `diagrama.js`,
// din model, de fiecare dată; aici sunt pânza (mărirea, „potrivește”, capetele benzilor, legenda), clicul pe diagramă și
// sertarul de lângă ea (activitatea cu pașii și procedura, omul și agentul în casete separate, decizia, subprocesul,
// golul, începutul și sfârșiturile). Doar de citit: ce schimbă modelul (propunerea, „Schimbă aici”, observațiile)
// pune aplicația founderOS prin cârlige (`x.…`); Zona de lucru le lasă goale și trimite în founderOS.
// În pagină se țin doar alegerile de acum (ce e desfăcut sau strâns, mărirea, cutia aleasă, sertarul); nimic în browser.
// Un singur fișier pentru amândouă: sursa e în interfața de bază, Zona de lucru are o copie întocmai.
(function (radacina) {
  'use strict';

  // P: piesele paginii (`window.Pagina`); o: { randeaza(), hrefRol(id) → adresa paginii rolului sau null,
  //    hrefObiect(id) → adresa paginii unui obiect al organizației sau null (2.22.0; Zona de lucru n-o are) }
  radacina.VedereDiagrama = function (P, o) {
    const { L, stare, h, ic, semn, cere, incarca, anunta, spune } = P;
    const S = radacina.Diagrama;
    const SVG = 'http://www.w3.org/2000/svg';
    const sch = { desfacute: {}, strante: {}, zoom: {}, ales: null, sertar: null, pas: null, lamurit: false, derulare: {} };
    // fereastra îngustă, ca în foi: pragul de 640 la litera normală, pus de server pe <html> (contractul 1.10)
    const ingust = (prag) => (document.documentElement.getAttribute('data-ingust') || '').split(' ').includes(String(prag));
    const tel = () => ingust(640);
    // Scara de bază a diagramei: litera rădăcinii față de 16 px (contractul 1.10, „Mărimea textului”). Geometria diagramei
    // e în unitățile ei (măsurate cu fontul de 15 px); pe ecran se înmulțește cu scara, deci crește cu litera omului.
    const scara = () => (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
    // Cât ocupă pe lățime, lângă diagramă, meniul și spațiile paginii: luate din pagină, nu scrise aici.
    function ocupatLateral() {
      const cont = document.querySelector('.continut');
      const cs = cont ? getComputedStyle(cont) : null;
      const pad = cs ? parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) : 0;
      const lat = document.querySelector('.lateral');
      const lateral = !ingust(900) && lat ? lat.getBoundingClientRect().width : 2;
      return lateral + pad;
    }
    let canvas = null;
    const masoara = (t, f) => { canvas = canvas || document.createElement('canvas').getContext('2d'); canvas.font = f; return canvas.measureText(String(t)).width; };
    // la încărcarea fontului, măsurătorile se schimbă: diagrama se desenează o dată din nou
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

    // ---------- Gesturile cu mouse-ul (2.42.0; docs/diagrama-procesului.md, punctul 3) ----------
    // Doar în founderOS și doar pe orizontală: aplicația dă cârligele `g`: { muta(n, banda), redenumeste(n, titlu),
    // refuz(text) }. Se trage doar o activitate (nu o decizie, un subproces sau un sfârșit), doar pe banda unui rol;
    // benzile nu se mișcă, se mișcă doar cutia. Clicul simplu deschide sertarul, ca până acum.
    function gesturiPe(svg, p, d, Z, g) {
      svg.classList.add('trage');
      svg.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        const t = ev.target.closest('[data-nod]');
        const n = t ? d.g.N[t.dataset.nod] : null;
        if (!n || n.fel !== 'activitate' || n.scos) return;
        const start = { x: ev.clientX, y: ev.clientY };
        const deLa = d.L.benzi.find((b) => b.id === n.banda) || null;
        let tras = false;
        let tinta = null;
        let eticheta = null;
        let fond = null;
        const curata = () => {
          window.removeEventListener('pointermove', misca);
          window.removeEventListener('pointerup', lasa);
          window.removeEventListener('keydown', tasta);
          t.removeAttribute('transform'); t.classList.remove('tras');
          if (fond) fond.remove();
          if (eticheta) eticheta.remove();
          document.body.classList.remove('sch-trage');
        };
        const misca = (e) => {
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (!tras && Math.hypot(dx, dy) < 6) return;
          if (!tras) {
            tras = true;
            t.classList.add('tras');
            t.parentNode.appendChild(t);
            document.body.classList.add('sch-trage');
            fond = document.createElementNS(SVG, 'rect');
            fond.setAttribute('class', 'tinta-banda');
            fond.setAttribute('x', '0');
            fond.setAttribute('width', String(d.L.W));
            svg.insertBefore(fond, t);
            eticheta = h('div', { clasa: 'sch-eticheta-tras' });
            document.body.appendChild(eticheta);
          }
          t.setAttribute('transform', `translate(${(dx / Z).toFixed(1)} ${(dy / Z).toFixed(1)})`);
          const r = svg.getBoundingClientRect();
          tinta = S.bandaLa(d.L, (e.clientY - r.top) / Z);
          const nu = !tinta || tinta.afara || tinta.altele || tinta.rol === '?';
          const aceeasi = tinta && deLa && tinta.id === deLa.id;
          if (tinta) { fond.setAttribute('y', String(tinta.v0)); fond.setAttribute('height', String(tinta.v1 - tinta.v0)); }
          fond.setAttribute('class', `tinta-banda${nu ? ' nu' : ''}${!tinta || aceeasi ? ' ascunsa' : ''}`);
          eticheta.textContent = !tinta ? '' : aceeasi ? 'Rămâne pe banda ei' : nu ? `Aici nu: ${tinta.afara ? 'banda celor din afară' : tinta.altele ? 'banda altor procese' : 'banda fără rol'}` : `Pe banda ${tinta.titlu}${tinta.titulari && tinta.titulari.length ? ` · ${tinta.titulari.join(', ')}` : ''}`;
          eticheta.style.left = `${e.clientX + 14}px`; // px: lângă cursor
          eticheta.style.top = `${e.clientY + 16}px`; // px: lângă cursor
          eticheta.hidden = !eticheta.textContent;
        };
        const lasa = () => {
          curata();
          if (!tras) return;
          sch.dupaTras = true;
          setTimeout(() => { sch.dupaTras = false; }, 0);
          if (!tinta || (deLa && tinta.id === deLa.id)) return;
          if (tinta.afara || tinta.rol === '?') { g.refuz(tinta.afara ? `Pe banda „${tinta.titlu}” nu se pune o activitate: acolo stă doar ce se așteaptă de la cei din afară.` : 'Alege banda unui rol.'); return; }
          g.muta(n, tinta);
        };
        const tasta = (e) => { if (e.key === 'Escape') { tras = false; curata(); } };
        window.addEventListener('pointermove', misca);
        window.addEventListener('pointerup', lasa);
        window.addEventListener('keydown', tasta);
      });
    }
    // Câmpul de redenumire, pus peste cutie: Enter sau clic alături păstrează, Escape lasă numele cum era.
    function redenumirePeLoc(n, Z, g) {
      let gata = false;
      const termina = (pastreaza) => {
        if (gata) return;
        gata = true;
        sch.redenumire = null;
        stare.ciorna = false;
        const t = camp.value.replace(/\s+/g, ' ').trim();
        if (pastreaza && t && t !== n.titlu) g.redenumeste(n, t);
        else o.randeaza();
      };
      const camp = h('input', { type: 'text', clasa: 'sch-redenumeste', value: n.titlu, maxlength: '120', 'aria-label': `Numele nou pentru „${n.titlu}”`,
        style: `left:${Math.round((n.x - n.w / 2) * Z)}px;top:${Math.round((n.y - n.h / 2) * Z)}px;width:${Math.round(n.w * Z)}px;height:${Math.round(n.h * Z)}px`, // px: geometria diagramei
        lakeydown: (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); termina(true); } else if (ev.key === 'Escape') { ev.preventDefault(); termina(false); } } });
      camp.addEventListener('blur', () => termina(true));
      // cât scrie omul, pagina nu se desenează din nou (recitirea de fundal ar șterge câmpul)
      stare.ciorna = true;
      requestAnimationFrame(() => { camp.focus(); camp.select(); });
      return camp;
    }

    // „Listă” sau „Diagramă”: alegerea omului, ținută în locul lui personal (`vedere_proces`, prin server), aceeași în
    // amândouă aplicațiile.
    function vederi(vedere, titluLista) {
      const alege = (v) => {
        if (v === vedere) return;
        cere('POST', '/server/setari', { vedere_proces: v }).then((r) => {
          if (r.json.eroare) { anunta(r.json.eroare.mesaj); return null; }
          return incarca().then(() => { o.randeaza(); spune(v === 'diagrama' ? 'Procesele se deschid ca diagramă. O vezi așa pe orice calculator.' : 'Procesele se deschid ca listă.'); });
        });
      };
      return h('div', { clasa: 'sch-vederi' },
        h('div', { clasa: 'sch-comutator', role: 'group', 'aria-label': 'Vederea procesului' },
          h('button', { type: 'button', 'aria-pressed': String(vedere === 'lista'), laclick: () => alege('lista') }, ic('list-checks'), 'Listă'),
          h('button', { type: 'button', 'aria-pressed': String(vedere === 'diagrama'), laclick: () => alege('diagrama') }, ic('workflow'), 'Diagramă')),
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
      const kz = `${p.id}:${orient}${d.caz && x.cheie ? `:${x.cheie}` : ''}${x.plin ? ':plin' : ''}`;
      // în pagină, diagrama stă în coloana ei (cel mult 1150 px la litera normală, lângă meniu); în fila ei („Deschide
      // separat”, x.plin), ia toată fereastra. Lățimea meniului și spațiile paginii se iau din pagină (contractul 1.10:
      // cresc cu litera), nu se scriu aici.
      const k = scara();
      const lateDisp = x.plin ? window.innerWidth - (tel() ? 18 : 34) * k : Math.min(window.innerWidth - ocupatLateral(), 1150 * k);
      const inaltDisp = x.plin ? Math.max(300, window.innerHeight - (x.plin.ocupat || 170 * k)) : Math.max(360, window.innerHeight - (tel() ? 160 : 250) * k);
      // mărirea `z` e față de mărimea firească a diagramei la litera omului (100% = diagrama la litera aleasă); pe ecran,
      // diagrama are `z * k`
      const potrivit = Math.max(0.2, Math.min(1, (lateDisp - 2) / (Lz.W * k), inaltDisp / (Lz.H * k)));
      // în fila ei, diagrama pornește cât încape pe înălțime (fără plafonul de 76% al paginii)
      if (sch.zoom[kz] == null) sch.zoom[kz] = orient === 'vert' ? Math.min(1, (lateDisp - 2) / (Lz.W * k)) : Math.min(1, Math.max(0.6, Math.min(Lz.W > 2400 && !x.plin ? 0.76 : 1, (inaltDisp - (x.plin ? 16 : 0)) / (Lz.H * k))));
      const z = Math.round(sch.zoom[kz] * 100) / 100;
      const Z = z * k;
      const svg = inPagina(d.arbore);
      svg.setAttribute('width', String(Math.round(Lz.W * Z)));
      svg.setAttribute('height', String(Math.round(Lz.H * Z)));
      const G2 = x.gesturi && orient === 'oriz' ? x.gesturi : null;
      svg.addEventListener('click', (ev) => {
        // după o tragere, clicul de la sfârșit nu deschide sertarul; al doilea clic pe aceeași cutie o redenumește
        if (sch.dupaTras) { sch.dupaTras = false; return; }
        // doar clicul pe cutie, nu pe un semn de pe ea („?”, observațiile), ca în `clic`
        const t = G2 ? ev.target.closest('[data-gol],[data-marca],[data-obs],[data-obiect],[data-predare],[data-sub],[data-faza],[data-maner],[data-muchie],[data-nod]') : null;
        const n = t && t.dataset.nod ? d.g.N[t.dataset.nod] : null;
        // sertarul se deschide după o clipă (250 ms): deschis pe loc, pagina se desenează din nou și al doilea clic
        // ar cădea pe sertar, nu pe cutie (proba pe viu, 19 dec.)
        if (n && n.fel === 'activitate' && !n.scos) {
          if (sch.ultimClic && sch.ultimClic.id === n.id) { clearTimeout(sch.ultimClic.ceas); sch.ultimClic = null; sch.redenumire = n.id; o.randeaza(); return; }
          if (sch.ultimClic) clearTimeout(sch.ultimClic.ceas);
          sch.ultimClic = { id: n.id, ceas: setTimeout(() => { sch.ultimClic = null; clic(ev, p, d, x.alteClicuri); }, 250) };
          return;
        }
        clic(ev, p, d, x.alteClicuri);
      });
      if (G2) gesturiPe(svg, p, d, Z, G2);
      svg.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); clic(ev, p, d, x.alteClicuri); } });
      // capetele benzilor: o coloană lipicioasă, ca numele rolului să rămână în vedere la derulare
      const capete = orient === 'oriz' && Lz.cap ? h('div', { clasa: 'sch-capete', style: `width:${Math.round(Lz.cap * Z)}px;height:${Math.round(Lz.H * Z)}px` }, // px: geometria diagramei
        h('div', { clasa: 'sch-capete-in', style: `width:${Lz.cap}px;height:${Lz.H}px;transform:scale(${Z})` }, Lz.benzi.map((b, i) => { // px: geometria diagramei
          const golB = S.golPe(G, `banda:${b.id}`);
          return h('div', { clasa: `sch-cap${b.afara ? ' afara' : ''}`, style: `top:${b.v0}px;height:${b.v1 - b.v0}px;width:${Lz.cap}px;${i % 2 && !b.afara ? 'background:var(--zona)' : ''}` }, // px: geometria diagramei
            h('b', { text: b.titlu }),
            // 2.43.0: benzile fluxului de valoare spun ce stă pe ele (`cine`), nu titularii
            b.afara ? h('span', { clasa: 'cine', text: 'din afară' }) : h('span', { clasa: 'cine', text: b.cine || (b.titulari && b.titulari.length ? b.titulari.join(', ') : 'fără titular') }),
            golB.length ? h('span', { clasa: 'gol' }, h('button', { clasa: 'sch-semn-gol', type: 'button', 'aria-label': 'Întrebarea', laclick: () => { sch.sertar = { fel: 'gol', tinta: `banda:${b.id}`, G: golB }; o.randeaza(); } }, '?'), 'de lămurit')
              : !b.afara && b.agent ? h('span', { clasa: 'ag' }, ic('bot'), `cu asistentul ${b.agent}`) : null);
        }))) : null;
      const foaie = h('div', { clasa: 'sch-foaie', style: `width:${Math.round(Lz.W * Z)}px;height:${Math.round(Lz.H * Z)}px` }, capete, svg); // px: geometria diagramei
      // 2.42.0: redenumirea pe loc, peste cutie (dublu clic)
      if (G2 && sch.redenumire && d.g.N[sch.redenumire]) foaie.appendChild(redenumirePeLoc(d.g.N[sch.redenumire], Z, G2));
      const mh = x.plin ? inaltDisp : orient === 'vert' ? Math.min(Lz.H * Z + 2, window.innerHeight * 0.72) : Math.min(Lz.H * Z + 2, inaltDisp + 40 * k);
      const derulare = h('div', { clasa: 'sch-derulare', style: `height:${Math.round(mh)}px` }, foaie); // px: înălțimea măsurată a ferestrei
      // derularea rămâne unde a lăsat-o omul când pagina se desenează din nou (desfacere, recitire); la un caz, doar cât
      // cazul stă pe loc: după ce s-a mutat (un task închis, o ieșire aleasă), diagrama merge la noul loc (36a)
      const semnCaz = S.loculCazului(d.caz);
      const unde = sch.derulare[kz] && sch.derulare[kz].semn === semnCaz ? sch.derulare[kz].xy : null;
      derulare.addEventListener('scroll', () => { sch.derulare[kz] = { xy: [derulare.scrollLeft, derulare.scrollTop], semn: semnCaz }; });
      if (unde) requestAnimationFrame(() => { derulare.scrollLeft = unde[0]; derulare.scrollTop = unde[1]; });
      // la un caz, prima dată și după fiecare mutare, diagrama se derulează până la locul lui („aici e cazul”), cu drumul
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
      // 2.22.0: obiectul predat și predarea, în legendă, doar pe o diagramă care le are
      const cuObiecte = d.g.muchii.some((mu) => mu.preda && mu.preda.text);
      const cuPredari = d.arbore.k.some((n) => n && n.a && n.a.class === 'peste' && n.k.some((x) => x && x.a && /^predare/.test(x.a.class)));
      const legSc = (n) => { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'sc leg-sc'); s.setAttribute('aria-hidden', 'true'); s.appendChild(inPagina(n)); return s; };
      // 2.43.0: pe fluxul de valoare, procesele, cutiile goale, subprocesele și obiectele predate
      const felurile = x.legenda === 'flux' ? [h('span', {}, ic('workflow'), 'proces'),
        d.g.noduri.some((n) => n.flx && n.flx.goala) ? h('span', {}, ic('circle-dashed'), 'cutie goală: fără activități încă') : null,
        d.g.noduri.some((n) => n.fel === 'subproces') ? h('span', {}, h('i', { clasa: 'sub' }), 'subproces, sub procesul lui') : null,
        cuObiecte && S.cilindru ? h('span', { clasa: 'leg-nou' }, legSc(S.cilindru(12, 12, 8, '', '', '')), 'obiectul predat, la clic') : null,
        x.cuMarci ? h('span', {}, h('b', { clasa: 'q', text: '!' }), 'modelul spune altceva') : null,
        h('span', { clasa: 'sp' })] : [h('span', {}, h('i'), 'manual'), h('span', {}, h('i', { clasa: 'asistat' }), 'cu asistentul'), h('span', {}, h('i', { clasa: 'autonom' }), 'autonom'),
        d.g.noduri.some((n) => n.fel === 'subproces') ? h('span', {}, h('i', { clasa: 'sub' }), 'subproces') : null,
        d.g.noduri.some((n) => n.fel === 'chemat') ? h('span', { clasa: 'leg-nou' }, h('i', { clasa: 'chemat' }), 'alt proces, îi așteptăm rezultatul') : null,
        h('span', {}, ic('hourglass'), 'așteaptă pe cineva din afară'),
        cuObiecte && S.cilindru ? h('span', { clasa: 'leg-nou' }, legSc(S.cilindru(12, 12, 8, '', '', '')), 'obiectul predat, cu starea') : null,
        cuPredari ? h('span', { clasa: 'leg-nou' }, h('b', { clasa: 'f', text: '✓' }), 'criteriul de predare, la clic') : null,
        // 2.48.0: săgeata punctată are un singur înțeles, ce pleacă la cineva din afară
        d.g.muchii.some((mu) => mu.mesaj) ? h('span', { clasa: 'leg-nou' }, h('i', { clasa: 'mesaj' }), 'pleacă la cineva din afară') : null,
        h('span', { clasa: 'sp' })];
      const opreste = h('span', {}, h('b', { clasa: 'q', text: '?' }), 'oprește lucrul');
      const semne = x.legenda === 'flux' ? [] : x.legenda === 'caz'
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
          h('p', { clasa: 'mic', style: 'margin:calc(.375rem * var(--k-rand)) 0 0', text: cine })) : null,
      };
    }
    function randGoluri(d) {
      const G = d.G;
      if (!G.length) return null;
      const nesigure = G.filter((q) => q.grav === 'nesigur').length;
      const opresc = G.length - nesigure;
      return h('p', { clasa: 'mic', style: 'margin:var(--s-2) 0' }, h('b', { clasa: 'sch-semn-gol', style: 'display:inline-grid;margin-right:calc(.375rem * var(--k-rand))', text: '?' }),
        [opresc ? `${opresc === 1 ? 'un gol oprește' : `${opresc} goluri opresc`} lucrul cazurilor` : null, nesigure ? `${nesigure === 1 ? 'un lucru e ghicit' : `${nesigure} lucruri sunt ghicite`} de asistent` : null].filter(Boolean).join('; ').replace(/^./, (c) => c.toUpperCase()), ': apasă pe „?” ca să vezi întrebarea.');
    }

    // Un clic pe diagramă: pe cutie, pe „?”, pe eticheta unui subproces desfăcut, pe acolada unei faze. `alte(t)` primește
    // întâi clicurile pe semnele care țin de schimbarea modelului (founderOS) și spune dacă le-a luat.
    function clic(ev, p, d, alte) {
      const t = ev.target.closest('[data-gol],[data-marca],[data-obs],[data-obiect],[data-predare],[data-sub],[data-faza],[data-maner],[data-muchie],[data-nod]');
      if (!t) return;
      if (alte && alte(t, p, d)) return;
      const N = d.g.N;
      if (t.dataset.gol) { sch.sertar = { fel: 'gol', tinta: t.dataset.gol }; o.randeaza(); return; }
      // 2.22.0: obiectul predat și predarea dintre roluri, cu sertarul lor
      if (t.dataset.obiect || t.dataset.predare) { sch.ales = null; sch.pas = null; sch.sertar = { fel: t.dataset.obiect ? 'obiect' : 'predare', id: t.dataset.obiect || t.dataset.predare }; o.randeaza(); return; }
      if (t.dataset.sub) { multime(sch.desfacute, p.id).delete(t.dataset.sub); multime(sch.strante, `caz:${p.id}`).add(t.dataset.sub); o.randeaza(); return; }
      if (t.dataset.faza) { multime(sch.strante, p.id).add(t.dataset.faza); o.randeaza(); return; }
      if (!t.dataset.nod) return;
      const n = N[t.dataset.nod];
      if (!n) return;
      // 2.49.0: la fel și procesul chemat: clicul deschide diagrama lui
      if (n.fel === 'proces' || n.fel === 'chemat') { if (n.proces) location.hash = `#/proces/${n.proces}`; return; }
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

    // Sertarul de lângă diagramă. x: cârligele aplicației, toate opționale:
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
      const panou = (...k) => h('aside', { id: 'sch-sertar', role: 'dialog', 'aria-label': 'Detaliile din diagramă', lakeydown: (ev) => { if (ev.key === 'Escape') inchide(); } }, k);
      const subsol = (fel, titlu, a) => { const b = x.subsol ? x.subsol(fel, titlu, a) : null; return b && [].concat(b).filter(Boolean).length ? h('div', { clasa: 'sch-sertar-subsol' }, b) : null; };
      if (sv.fel === 'gol') {
        // o singură întrebare odată (docs/diagrama-procesului.md, punctul 4); întâi cele cu „?” pe diagramă
        const gs = (sv.G || gol(sv.tinta)).slice().sort((a, b) => (a.grav === 'lamurit') - (b.grav === 'lamurit'));
        const q = gs[Math.min(sv.nr || 0, gs.length - 1)];
        if (!q) return null;
        const ghicit = q.grav === 'nesigur';
        return panou(cap(ghicit ? 'Ce a ghicit asistentul' : 'De lămurit', q.intrebare),
          corp(h('p', { clasa: 'mic', text: ghicit ? 'Asistentul a scris aici ceva ce nu i s-a spus și te întreabă dacă e bine.' : q.grav === 'opreste' ? 'Modelul nu spune asta, iar cazurile se opresc aici până se lămurește.' : 'Modelul nu spune asta; lucrul nu se oprește.' }),
            x.gol ? x.gol(q, gs, sv) : null,
            gs.length > 1 ? h('p', { clasa: 'mic' }, `Încă ${gs.length - 1 === 1 ? 'o întrebare' : `${gs.length - 1} întrebări`} aici. `, h('button', { clasa: 'buton text mic', type: 'button', laclick: () => { sch.sertar = Object.assign({}, sv, { nr: ((sv.nr || 0) + 1) % gs.length }); o.randeaza(); } }, 'Următoarea')) : null),
          subsol('gol', q.intrebare, null));
      }
      if (sv.fel === 'marca') return x.marca ? x.marca(sv, { panou, cap, corp }) : null;
      // 2.22.0 (macheta 3A): obiectul predat de o activitate și predarea dintre roluri, cu criteriul ei sau cu „?”
      if (sv.fel === 'obiect' || sv.fel === 'predare') {
        const A0 = m.activitate;
        const a = A0[sv.id];
        if (!a) return null;
        // activitatea următoare, pe șirul în care stă (cel principal sau al unui subproces)
        const sir = [m.activitati, ...(m.subprocese || []).map((s) => s.activitati)].find((l) => l.includes(sv.id)) || [];
        const urm = A0[sir[sir.indexOf(sv.id) + 1]] || null;
        const rDe = ctx.rol(a.rol);
        const rLa = urm ? ctx.rol(urm.rol) : null;
        const numeR = (r, id) => (r ? r.titlu : id || 'fără rol');
        const cine = (r) => (r && r.titulari.length ? r.titulari.join(', ') : 'fără titular');
        const p = a.predaObiect;
        const pe = p ? `${p.titlu}${p.stare ? ` · ${p.stare}` : ''}` : null;
        const gs = gol(`a:${sv.id}`);
        if (sv.fel === 'obiect') {
          if (!p) return null;
          const href = p.cheie && o.hrefObiect ? o.hrefObiect(p.id) : null;
          return panou(cap(`Obiect, după „${a.titlu}”`, pe), corp(
            h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'Îl predă' }), h('dd', { text: `„${a.titlu}” (${numeR(rDe, a.rol)})` }),
              urm ? [h('dt', { text: 'Îl primește' }), h('dd', { text: `„${urm.titlu}” (${numeR(rLa, urm.rol)})` })] : null,
              h('dt', { text: 'Starea' }), h('dd', { text: !p.cheie ? `„${p.titlu}” nu e încă printre obiectele organizației` : p.necunoscut ? `„${p.stare}”: obiectul n-are starea asta` : `„${p.stare || 'nespusă'}”` })),
            a.maiMulte ? h('p', { clasa: 'mic', text: `Mai predă ${a.maiMulte === 1 ? 'un obiect' : `${a.maiMulte} obiecte`}: ${a.rezultat || ''}` }) : null,
            listaGol(gs.filter((q) => q.parte === 'obiect')),
            href ? h('p', { clasa: 'mic' }, 'Ce înseamnă, celelalte nume, toate stările și unde se ține: ', h('a', { href, text: `pagina obiectului „${p.titlu}”` }), '.') : null),
          subsol('obiect', `obiectul „${p.titlu}” de după „${a.titlu}”`, a));
        }
        const lipsa = !a.criteriuPredare;
        const q = gs.find((x) => x.parte !== 'obiect' && /predă/.test(x.intrebare));
        const ceva = 'ce a primit';
        return panou(cap(`Predare, de la ${numeR(rDe, a.rol)} la ${numeR(rLa, urm && urm.rol)}`, pe || `După „${a.titlu}”`), corp(
          h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'Predă' }), h('dd', { text: `${cine(rDe)}, după „${a.titlu}”` }),
            urm ? [h('dt', { text: 'Preia' }), h('dd', { text: `${cine(rLa)}, la „${urm.titlu}”` })] : null),
          h('h4', { text: 'Criteriul de predare' }),
          lipsa ? [h('ul', { clasa: 'sch-obs' }, h('li', { style: 'background:var(--atentie-fond)' }, q ? q.intrebare : 'Predarea n-are criteriu: când poate prelua rolul următor?', h('small', { text: 'nu oprește lucrul' }))),
            h('p', { clasa: 'mic', text: 'Calitatea predărilor dintre oameni hotărăște o mare parte din rezultatul procesului. Criteriul îl scrie cine răspunde de proces, cu asistentul de sistem.' })]
            : h('p', { clasa: 'criteriu-p', text: a.criteriuPredare }),
          urm ? h('p', { clasa: 'mic', text: lipsa ? `Fără criteriu, ${cine(rLa)} preia ce vine, cum vine.` : `Până nu e îndeplinit, ${cine(rLa)} poate întoarce ${ceva}, cu motivul.` }) : null),
        subsol('predare', `predarea de după „${a.titlu}”`, a));
      }
      const n = sv.fel === 'sub' ? { fel: 'subproces', sub: sv.id } : g.N[sv.id];
      if (!n) return null;
      const A = m.activitate;
      // 2.48.0: cel din afară, cu numele lui; ce se trimite pe o ieșire a deciziei
      const numeAfara = (id) => (m.din_afara.find((q) => q.id === id) || { titlu: id }).titlu;
      const micSus = (x) => (/^[A-ZĂÂÎȘȚ][a-zăâîșț]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x);
      const gestul = (e) => (L.gesturile(e, m.din_afara).length ? h('small', { clasa: 'gest', text: `de trimis: ${L.gesturile(e, m.din_afara).join('; ')}` }) : null);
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
          h('p', { style: 'display:flex;flex-wrap:wrap;gap:var(--s-2);margin:0' }, semnFel(fel), a.asteapta ? semn(`așteaptă ${((m.din_afara.find((q) => q.id === a.asteapta) || { titlu: a.asteapta }).titlu).toLowerCase()}`, 'Activitatea așteaptă pe cineva din afara organizației.', '', 'hourglass') : null,
            laCaz === 'acum' ? semn('aici e cazul', 'Cazul are acum un task deschis la această activitate.', 'atentie', 'flag') : laCaz === 'gata' ? semn('făcut', 'Taskul acestei activități s-a încheiat în caz.', 'bun', 'check') : null,
            marca),
          // omul și agentul, în casete separate (hotărârea lui Liviu, 10.4)
          h('div', { clasa: 'sch-casete' },
            h('div', { clasa: 'sch-caseta' }, h('small', { text: fel === 'autonom' ? 'Excepțiile ajung la' : 'Omul' }), r ? (r.titulari.join(', ') || 'fără titular') : 'fără rol'),
            h('div', { clasa: 'sch-caseta agent' }, h('small', { text: 'Asistentul' }), r && r.agent ? (fel === 'manual' ? `${r.agent} (nu lucrează aici: activitatea e manuală)` : r.agent) : 'fără asistent')),
          h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'Rolul' }), h('dd', {}, a.rol ? (hrefRol ? h('a', { href: hrefRol, text: r ? r.titlu : a.rol }) : (r ? r.titlu : a.rol)) : 'fără rol'),
            a.termen_zile != null ? [h('dt', { text: 'Termen' }), h('dd', { text: `${a.termen_zile} ${a.termen_zile === 1 ? 'zi' : 'zile'}` })] : null,
            fel === 'autonom' ? [h('dt', { text: 'Unelte' }), h('dd', { text: a.unelte.join(', ') || 'doar citirea locului' })] : null,
            a.intrare ? [h('dt', { text: 'Primește' }), h('dd', { text: a.intrare })] : null, a.rezultat ? [h('dt', { text: 'Dă mai departe' }), h('dd', { text: a.rezultat })] : null,
            a.trimite ? [h('dt', { text: 'Trimite' }), h('dd', { text: `${a.trimite.ce}, către ${L.catre(numeAfara(a.trimite.cui))}` })] : null),
          listaGol(gol(`a:${n.ref}`)),
          a.pasi.length ? [h('h4', { text: 'Pașii' }), h('ol', { clasa: 'sch-pasi' }, a.pasi.map((t, i) => h('li', {}, h('button', { type: 'button', 'aria-pressed': String(sch.pas === i), laclick: () => { sch.pas = sch.pas === i ? null : i; o.randeaza(); const s = document.getElementById(`sch-parte-${i}`); if (s) s.scrollIntoView({ block: 'nearest' }); } }, t))))] : null,
          a.procedura ? [h('h4', { text: 'Procedura' }), h('div', { clasa: 'sch-procedura' }, intro ? h('p', { text: intro }) : null,
            parti.map((q) => h('section', { id: `sch-parte-${q.numar - 1}`, clasa: sch.pas === q.numar - 1 ? 'activ' : '' }, h('b', { text: `${q.numar}. ${q.titlu}` }), h('p', { text: q.text }))),
            sch.pas !== null && parti.length && !parti.some((q) => q.numar - 1 === sch.pas) ? h('p', { clasa: 'mic', text: 'Pasul acesta nu are partea lui în procedură.' }) : null)]
            : a.pasi.length ? h('p', { clasa: 'mic', text: 'Activitatea nu are procedură scrisă; are doar pașii.' }) : null,
          // 2.46.0: cu decizii una după alta, întrebările lor și ieșirile de la capăt, cu drumul („da › nu”)
          a.decizie && el ? [h('h4', { text: S.deciziile(a.decizie).length > 1 ? 'La sfârșit, deciziile' : 'La sfârșit, decizia' }), h('p', {}, h('b', { text: S.deciziile(a.decizie).map((d) => d.intrebare).join(' · ') })), h('ul', { clasa: 'sch-iesiri' }, S.iesiriFinale(el.campuri.decizie).map((e) => h('li', {}, h('span', { clasa: 'et', text: `„${e.eticheta}”` }), h('span', {}, `→ ${L.undeDuce(idx, el, e)}`, gestul(e)))))] : null,
          x.inPlusActivitate ? x.inPlusActivitate(a, el, idx) : null),
          subsol('activitate', a.titlu, a));
      }
      if (n.fel === 'decizie') {
        const a = A[n.ref];
        const el = idx.element(a.cheie);
        // 2.46.0: o decizie de după alta: a ei, găsită pe drumul ieșirilor (`cale`), și în contract
        const dz = n.dz || a.decizie;
        const dzC = (n.cale || []).reduce((d, k) => (d && d.iesiri[k] ? d.iesiri[k].decizie : null), el ? el.campuri.decizie : null);
        const inainte = (n.cale || []).length ? (n.cale || []).reduce((acc, k) => { const d = acc.d; return { d: d && d.iesiri[k] ? d.iesiri[k].decizie : null, t: d ? [...acc.t, `${d.intrebare || '?'} „${d.iesiri[k].eticheta}”`] : acc.t }; }, { d: el ? el.campuri.decizie : null, t: [] }).t : [];
        const cine = dz.ia ? (dz.iaDinAfara ? `${(m.din_afara.find((q) => q.id === dz.ia) || { titlu: dz.ia }).titlu} (din afară)` : (ctx.rol(dz.ia) || { titlu: dz.ia }).titlu) : `rolul activității (${(ctx.rol(a.rol) || { titlu: a.rol || '?' }).titlu})`;
        return panou(cap(inainte.length ? `Decizie, după „${a.titlu}” și ${inainte.join(', ')}` : `Decizie, după „${a.titlu}”`, dz.intrebare || '?'), corp(h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'O ia' }), h('dd', { text: cine })),
          h('h4', { text: 'Ieșirile' }), h('ul', { clasa: 'sch-iesiri' }, (dzC ? dzC.iesiri : []).map((e) => h('li', {}, h('span', { clasa: 'et', text: `„${e.eticheta}”` }), h('span', {}, `→ ${L.undeDuce(idx, el, e)}`, gestul(e))))),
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
          h('dt', { text: 'Apoi' }), h('dd', { text: s.sfarsit ? `cazul se închide: ${(m.sfarsituri.find((q) => q.id === s.sfarsit) || { titlu: s.sfarsit }).titlu}` : s.apoi ? `înapoi la „${(A[s.apoi] || { titlu: s.apoi }).titlu}”` : 'mai departe, de unde a plecat' })),
          h('h4', { text: 'Activitățile lui' }), h('ol', { clasa: 'sch-pasi' }, s.activitati.map((q) => h('li', {}, h('button', { type: 'button', laclick: () => { sch.ales = `a:${q}@${s.id}`; sch.sertar = { fel: 'nod', id: `a:${q}@${s.id}` }; o.randeaza(); } }, (A[q] || { titlu: q }).titlu)))),
          listaGol(gol(`s:${s.id}`)), h('p', { clasa: 'mic', text: 'Pe diagramă, subprocesul e desfăcut; eticheta lui de deasupra îl strânge la loc.' })),
          subsol('subproces', s.titlu || s.cand || s.id, null));
      }
      if (n.fel === 'start') {
        const r = n.cine && !m.din_afara.some((q) => q.id === n.cine) ? ctx.rol(n.cine) : null;
        const prima = A[m.activitati[0]];
        return panou(cap(n.pornire ? 'Declanșator' : 'Începutul', n.pornire ? n.titlu : 'Ce pornește procesul'), corp(!n.pornire ? h('p', { text: n.titlu })
          : [h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'Pornește' }), h('dd', { text: !n.cine ? 'nescris' : r ? `${r.titlu} (${r.titulari.join(', ') || 'fără titular'})` : `${numeAfara(n.cine)} (din afară)` }),
            prima ? [h('dt', { text: 'Duce la' }), h('dd', { text: `„${prima.titlu}”` })] : null),
          m.declansatoare.length > 1 ? h('p', { clasa: 'mic', text: 'Procesul poate porni în mai multe feluri; toate duc la aceeași primă activitate.' }) : null]));
      }
      // 2.48.0: ce primește cineva din afară
      if (n.fel === 'primit') {
        const a = A[n.sursa];
        return panou(cap(`Primește ${micSus(numeAfara(String(n.banda).startsWith('afara:') ? n.banda.slice(6) : (n.cui || '')))}`, n.titlu), corp(
          h('dl', { clasa: 'sch-fisa' }, h('dt', { text: 'Vine de la' }), h('dd', { text: a ? `„${a.titlu}” (${(ctx.rol(a.rol) || { titlu: a.rol || 'fără rol' }).titlu})` : '?' })),
          h('p', { clasa: 'mic', text: n.gest ? 'Îl trimite cine încheie activitatea, când alege răspunsul acesta. Aplicația îi amintește; nu trimite nimic singură.' : 'Trimiterea e munca activității; aplicația nu trimite nimic singură.' })));
      }
      if (n.fel === 'sfarsit') {
        const R = m.sfarsituri.find((s) => s.fel === 'rezultat');
        return panou(cap('Sfârșitul cu rezultat', n.titlu), corp(h('p', { text: m.rezultat || 'Procesul nu-și spune încă rezultatul.' }),
          R && R.proces ? h('p', {}, 'Cazul se încheie aici și se deschide unul în procesul ', h('a', { href: `#/proces/${R.proces}`, text: ctx.proces(R.proces) }), '.') : null, listaGol(gol('sf:rezultat'))));
      }
      if (n.fel === 'pierdut') return panou(cap('Sfârșit fără rezultat', n.titlu), corp(h('p', { text: 'Cazul se închide aici, cu motivul scris de cine închide taskul.' })));
      return null;
    }

    // „Deschide separat” (18 nov.): diagrama într-o filă a ei, pe toată fereastra, fără meniu. Doar de văzut: se ține la
    // zi cu recitirea paginii, deci poate sta lângă fila în care omul vorbește cu agentul; modelul se schimbă acolo.
    // Fila se deschide în browserul calculatorului (serverul o deschide), nu în cel în care stă aplicația, ca omul s-o
    // mute pe alt ecran. Fiind browsere diferite, cele două își vorbesc prin server (`/server/diagrama-separata`), cu
    // cheia „aplicația:felul:id”: fila dă semn la 2 secunde, pagina întreabă la 2 secunde dacă fila e deschisă.
    // Cât e deschisă, în pagină diagrama stă strânsă într-un rând, cu „Arat-o și aici”.
    const sep = { stare: {}, aici: {}, asteptata: {}, urmarit: null, rol: null, schimbat: null, arataNr: {} };
    const cheiaDiagramei = (fel, id) => `${o.aplicatie || 'founderos'}:${fel}:${id}`;
    const eSeparata = (cheie) => !sep.aici[cheie] && ((sep.stare[cheie] && sep.stare[cheie].deschisa) || Date.now() - (sep.asteptata[cheie] || 0) < 20000);
    function deschideSeparat(cheie, hash) {
      const inFilaNoua = () => window.open(hash, '_blank', 'noopener');
      sep.aici[cheie] = false;
      cere('POST', '/server/diagrama-separata/deschide', { cheie, adresa: `${location.pathname}${hash}` }).then((r) => {
        if (r.json.eroare) inFilaNoua();
        sep.asteptata[cheie] = Date.now();
        sch.sertar = null; sch.ales = null;
        o.randeaza();
        spune(r.json.eroare ? 'Diagrama e într-o filă nouă.' : 'Diagrama s-a deschis în browserul calculatorului. O poți muta pe alt ecran.');
      }).catch(inFilaNoua);
    }
    const butonSeparat = (cheie, hash) => h('button', { clasa: 'buton linie', type: 'button', 'data-tip': 'Diagrama într-o fereastră a ei, în browserul calculatorului, pe toată fereastra. Se ține singură la zi.', laclick: () => deschideSeparat(cheie, hash) }, ic('external-link'), h('span', { text: 'Deschide separat' }));
    // rândul din locul diagramei, cât e deschisă separat
    const stransa = (cheie, text) => h('div', { clasa: 'sch-stransa' }, ic('external-link'),
      h('div', { style: 'flex:1;min-width:12.5rem' }, h('b', { text: 'Diagrama e deschisă separat' }), h('span', { clasa: 'sub', text: text || 'O vezi în fereastra ei. Când o închizi, diagrama se întoarce aici.' })),
      h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => { sep.aici[cheie] = true; o.randeaza(); } }, ic('eye'), h('span', { text: 'Arat-o și aici' })));
    // Pagina spune, la fiecare desenare, ce diagramă urmărește (sau niciuna); `laArata(loc)` primește locul arătat în fila separată.
    function urmareste(cheie, laArata) {
      const noua = !sep.urmarit || sep.urmarit.cheie !== cheie;
      sep.urmarit = cheie ? { cheie, laArata } : null;
      if (cheie && noua) intreaba();
    }
    function intreaba() {
      const u = sep.urmarit;
      if (!u) return;
      cere('GET', `/server/diagrama-separata?cheie=${encodeURIComponent(u.cheie)}`).then((r) => {
        if (r.json.eroare || sep.urmarit !== u && (!sep.urmarit || sep.urmarit.cheie !== u.cheie)) return;
        const era = eSeparata(u.cheie);
        sep.stare[u.cheie] = { deschisa: !!r.json.deschisa };
        if (r.json.deschisa) sep.asteptata[u.cheie] = 0;
        const a = r.json.arata;
        const locNou = a && a.nr !== sep.arataNr[u.cheie];
        if (a) sep.arataNr[u.cheie] = a.nr;
        if (locNou && sep.urmarit.laArata) sep.urmarit.laArata(a);
        else if (era !== eSeparata(u.cheie) && !stare.ciorna) o.randeaza();
      }).catch(() => {});
    }
    // Fila separată: semnul ei, cu locul arătat când e cazul; răspunsul spune dacă s-a schimbat ceva în pagina procesului.
    function semnul(arata, inchisa) {
      if (!sep.rol) return Promise.resolve();
      return cere('POST', '/server/diagrama-separata/semn', Object.assign({ cheie: sep.rol.cheie }, arata ? { arata } : {}, inchisa ? { inchisa: true } : {})).then((r) => {
        if (r.json.eroare) return;
        const s = r.json.schimbat;
        if (sep.schimbat !== null && s !== sep.schimbat && sep.rol.laSchimbat) sep.rol.laSchimbat();
        sep.schimbat = s;
      }).catch(() => {});
    }
    const spuneSchimbat = (cheie, faraLoc) => cere('POST', '/server/diagrama-separata/schimbat', { cheie, faraLoc: !!faraLoc }).catch(() => {});
    setInterval(() => { if (sep.rol) semnul(); else intreaba(); }, 2000);
    window.addEventListener('pagehide', () => { if (sep.rol) semnul(null, true); });
    // x: { fel ('proces' | 'caz'), titlu, sub (un rând mic, lângă titlu), inapoi: { href, text }, nota (ce se vede în plus,
    //      de exemplu propunerea), unelte (butoane), inPlus (un dialog), panza: {…}, sertar: {…} }
    //      cheie (a diagramei, pentru legătura cu pagina), laSchimbat() (pagina procesului a schimbat ceva) }
    function separat(p, d, x = {}) {
      if (x.cheie && (!sep.rol || sep.rol.cheie !== x.cheie)) { sep.rol = { cheie: x.cheie, laSchimbat: x.laSchimbat }; sep.schimbat = null; semnul(); }
      const nota = x.nota || x.nota2 ? h('p', { clasa: 'sch-nota-separat' }, x.nota2 || x.nota) : null;
      const gol = randGoluri(d);
      return [
        h('header', { clasa: 'sch-bara-separat' },
          h('div', { clasa: 'cine' }, h('span', { clasa: 'fel-element', text: x.fel || 'proces' }), h('b', { text: x.titlu || p.titlu }), x.sub ? h('span', { clasa: 'mic', text: x.sub }) : null),
          h('div', { clasa: 'sch-unelte' }, x.unelte || null, x.inapoi ? h('a', { clasa: 'buton linie', href: x.inapoi.href }, ic('arrow-left'), h('span', { text: x.inapoi.text })) : null)),
        nota, gol,
        panza(p, d, Object.assign({}, x.panza, { plin: { ocupat: (tel() ? 168 : 152) +(nota ? 34 : 0) + (gol ? 34 : 0) } })),
        x.inPlus || sertar(p, d, x.sertar || {}),
      ];
    }

    return { sch, tel, scara, masoara, multime, inPagina, vederi, desenul, panza, lamurit, randGoluri, clic, sertar, butonSeparat, separat, cheiaDiagramei, eSeparata, stransa, urmareste, semnul, spuneSchimbat };
  };
}(typeof self !== 'undefined' ? self : this));
