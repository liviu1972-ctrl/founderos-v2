// Cercul vieții (2.39.0; §13, „Cercul vieții, capul paginii „Proiectele mele””; arhitectura coach-ului, punctul 8;
// varianta B a machetei `lucru/machete/r-cercul-vietii.html`): Miza în centru, ariile vieții pe un inel în jur, fiecare
// cu trei semne (ce cuprinde, obiectivul anului, proiectul trimestrului), și un singur card lângă cerc: „Urmează” sau,
// la clic pe o arie, detaliul ei. Stă în capul paginii „Proiectele mele” a locului personal (`bloc`, chemat din
// `crestere()` în app.js) și, singur, lângă chat, la `#/cercul` (`pagina`), fără meniu, ca panoul „Ce a învățat …”:
// acolo se recitește la câteva secunde (instantaneul și profilul), iar desenul mișcă doar ariile schimbate.
// Ariile și proiectele vin din instantaneu; Miza și Misiunea, din profil (`GET /server/profil`, contractul 1.24).
// Modelul îl face `LogicaCercului` (cercul-logica.js), fără pagină. Nu ține date și nu scrie nimic; textele se pun cu
// textContent, desenul cu createElementNS. Doar al aplicației founderOS: îl încarcă app.js.
(function (radacina) {
  'use strict';

  radacina.CerculVietii = function (P, A) {
    const { h, ic, cere, stare, L } = P;
    const LC = radacina.LogicaCercului;
    const NS = 'http://www.w3.org/2000/svg';
    const ADRESA = '#/cercul';
    const G = LC.G;
    const MISCARE_MS = 1200; // cât ține mișcarea unei arii schimbate (cercul.css, „cerc-atins”)
    const intarziere = () => `animation-delay:-${Math.min(MISCARE_MS, Date.now() - (st.schLa || 0))}ms`;
    const st = { profil: null, json: '', la: 0, cerut: false, instCerut: false, instLa: 0, ales: null, misiune: false, desenat: null, sch: { arii: [], miza: false }, abiaAles: false };

    // ---------- piesele ----------

    function s(tag, atr) {
      const e = document.createElementNS(NS, tag);
      Object.keys(atr || {}).forEach((k) => {
        const v = atr[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'text') e.textContent = v;
        else if (k === 'clasa') e.setAttribute('class', v);
        else if (k.slice(0, 2) === 'la') e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : String(v));
      });
      for (let i = 2; i < arguments.length; i++) P.adauga(e, arguments[i]);
      return e;
    }
    const cls = (...l) => l.filter(Boolean).join(' ');
    const scrie = (x, y, linii, marime, clasa, pas) => s('text', { x, y, 'font-size': marime, clasa, 'text-anchor': 'middle' },
      linii.map((l, i) => s('tspan', { x, dy: i ? pas || marime * 1.15 : 0, text: l })));
    function iconitaSvg(nume, x, y, latura) {
      const i = radacina.Iconita ? radacina.Iconita(nume) : null;
      if (!i) return null;
      i.removeAttribute('class');
      i.setAttribute('x', x); i.setAttribute('y', y); i.setAttribute('width', latura); i.setAttribute('height', latura);
      return i;
    }
    const tastaDeschide = (f) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } };
    const azi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

    // ---------- datele: din instantaneu și din profil ----------

    function date() {
      const idx = stare.idx;
      const ordine = (stare.inst.vederi.crestere || []).map(idx.element).filter((e) => e && e.tip === 'strategie');
      const restul = idx.toate('strategie').filter((x) => !ordine.includes(x));
      const arii = ordine.concat(restul).map((x) => ({ id: x.id, cheie: x.cheie, titlu: x.titlu, stare: x.stare, descriere: x.campuri.descriere, directia: x.campuri.directia, obiectiv: x.campuri.obiectiv, orizont: x.campuri.orizont }));
      const proiecte = idx.toate('proiect').map((p) => {
        const pr = L.progresProiect(idx, p);
        return { id: p.id, cheie: p.cheie, titlu: p.titlu, stare: p.stare, strategie: /^strategie:/.test(p.parinte || '') ? p.parinte.slice(10) : null,
          inceput: p.campuri.inceput, termen: p.campuri.termen, acceptate: pr.acceptate, total: pr.total, livrabile: pr.livrabile.map((l) => ({ titlu: l.titlu, stare: l.stare })) };
      });
      const cine = st.profil && st.profil.cine;
      const afirmat = (a) => (a && a.stare !== 'respins' ? a.text : null);
      const om = stare.inst.om || {};
      return { azi: azi(), arii, proiecte, miza: afirmat(cine && cine.miza), misiunea: afirmat(cine && cine.misiunea), agenti: om.agentiPersonali || (om.agentPersonal ? [om.agentPersonal] : []) };
    }
    function model() {
      const m = LC.model(date());
      // ce s-a schimbat față de desenul de dinainte: doar acolo se mișcă. O redesenare în timpul mișcării (alt rând al
      // paginii s-a recitit) o continuă de unde era, nu o ia de la capăt și nu o oprește.
      const ch = st.desenat ? LC.schimbari(st.desenat, m) : { arii: [], miza: false };
      if (ch.arii.length || ch.miza) { st.sch = ch; st.schLa = Date.now(); } else if (Date.now() - (st.schLa || 0) > MISCARE_MS) st.sch = { arii: [], miza: false };
      st.desenat = m;
      if (st.ales && !m.arii.some((a) => a.id === st.ales)) st.ales = null;
      return m;
    }

    // „Discut cu <coach>”, altfel „Discut cu <asistent>”: discuția din pagină, cu numele agentului în față
    function discut(m, element, subiect, plin) {
      if (!m.cuCine || !P.discutCu) return null;
      const d = P.discutCu({ rol: m.cuCine.rol, element: element || `rol:${m.cuCine.rol}`, textInPlus: subiect, placeholder: 'de exemplu: hai să continuăm' });
      if (d && plin) d.buton.className = 'buton';
      return d;
    }

    // ---------- desenul ----------

    function desen(m) {
      const L0 = G.latura;
      const svg = s('svg', { viewBox: `0 0 ${L0} ${L0}`, clasa: 'cerc-svg', role: 'group', 'aria-label': 'Cercul vieții: ariile vieții tale, cu Miza în mijloc' });
      const n = m.arii.length;
      svg.appendChild(s('circle', { cx: G.cx, cy: G.cy, r: G.R, clasa: cls('cerc-inel', !n && 'gol') }));
      const centruGol = (cu) => s('g', { clasa: cls('cerc-centru gol', st.sch.miza && 'c-schimbat') }, s('title', { text: 'Miza ta: încă nescrisă. Ce contează pentru tine în toate ariile vieții.' }),
        s('circle', { cx: G.cx, cy: G.cy, r: G.centru }), scrie(G.cx, G.cy + 8, ['Miza ta'], 24, 'c-miza-gol'), cu);
      if (!n) {
        // gol: locurile ariilor, abia schițate, și centrul punctat
        LC.asezare(7).forEach((p) => svg.appendChild(s('circle', { cx: p.x, cy: p.y, r: 34, clasa: 'cerc-loc' })));
        svg.appendChild(m.miza ? centru(m) : centruGol());
        return svg;
      }
      const poz = LC.asezare(n);
      const rc = st.misiune && m.miza && m.misiunea ? G.centruDeschis : G.centru;
      // spițele, de la mijloc la fiecare arie; cele alese, în accent
      m.arii.forEach((a, i) => {
        const p = poz[i];
        const r = LC.raza(n, a.aleasa ? G.aleasa : G.obisnuita);
        const u = (p.unghi * Math.PI) / 180;
        svg.appendChild(s('line', { x1: G.cx + (rc + 6) * Math.cos(u), y1: G.cy + (rc + 6) * Math.sin(u), x2: p.x - (r + 6) * Math.cos(u), y2: p.y - (r + 6) * Math.sin(u), clasa: cls('cerc-spita', a.aleasa && 'aleasa') }));
      });
      m.arii.forEach((a, i) => svg.appendChild(arie(m, a, poz[i], LC.raza(n, a.aleasa ? G.aleasa : G.obisnuita))));
      svg.appendChild(m.miza ? centru(m) : centruGol());
      return svg;
    }
    function arie(m, a, p, r) {
      const mare = a.aleasa ? 25 : 22;
      const deschide = () => { st.ales = st.ales === a.id ? null : a.id; st.abiaAles = true; A.randeaza(); };
      const descriere = [a.nume, a.aleasa ? `aleasă pentru ${m.an}` : null, ...a.semne.map((x) => x.text)].filter(Boolean).join('. ');
      const g = s('g', { clasa: cls('cerc-arie', a.aleasa && 'aleasa', !a.definita && 'nedefinita', st.ales === a.id && 'deschisa', st.sch.arii.includes(a.id) && 'c-schimbat'),
        style: st.sch.arii.includes(a.id) ? intarziere() : null,
        role: 'button', tabindex: '0', 'aria-label': descriere, 'aria-pressed': String(st.ales === a.id), 'data-arie': a.id, laclick: deschide, lakeydown: tastaDeschide(deschide) });
      if (a.urmeaza) g.appendChild(s('circle', { cx: p.x, cy: p.y, r: r + 9, clasa: 'cerc-urmeaza' }));
      if (st.ales === a.id) g.appendChild(s('circle', { cx: p.x, cy: p.y, r: r + 5, clasa: 'cerc-ales' }));
      g.appendChild(s('circle', { cx: p.x, cy: p.y, r, clasa: 'cerc-disc' }));
      const linii = LC.randuri(a.nume, 10).slice(0, 3);
      g.appendChild(scrie(p.x, p.y - (a.definita ? 4 : 2) - (linii.length - 1) * mare * 0.55, linii, mare, 'c-nume'));
      if (!a.definita) g.appendChild(scrie(p.x, p.y + 24, ['de definit'], 15, 'c-de-definit'));
      else {
        // cele trei semne: forma iconiței spune care e, plinătatea spune dacă e făcut; explicația, la hover și la focus
        a.semne.forEach((x, k) => {
          const sx = p.x - 30 + k * 30 - 10;
          const sy = p.y + 14;
          g.appendChild(s('g', { clasa: cls('c-semn', x.da && 'da'), 'data-tip': x.text }, s('title', { text: x.text }),
            s('rect', { x: sx - 4, y: sy - 4, width: 28, height: 28, rx: 6, clasa: 'c-semn-loc' }), iconitaSvg(x.iconita, sx, sy, 20)));
        });
      }
      return g;
    }
    function centru(m) {
      const comuta = () => { st.misiune = !st.misiune; A.randeaza(); };
      const miza = LC.randuri(m.miza, 12, 3);
      const deschis = st.misiune && !!m.misiunea;
      const rc = deschis ? G.centruDeschis : G.centru;
      const sus = deschis ? G.cy - 52 : G.cy - 26 - (miza.length - 2) * 15;
      return s('g', { clasa: cls('cerc-centru', deschis && 'deschis', st.sch.miza && 'c-schimbat'), style: st.sch.miza ? intarziere() : null, role: m.misiunea ? 'button' : null, tabindex: m.misiunea ? '0' : null,
        'aria-expanded': m.misiunea ? String(deschis) : null, 'aria-label': `Miza: ${m.miza}.${m.misiunea ? ` ${deschis ? 'Ascunde' : 'Arată'} misiunea.` : ''}`,
        laclick: m.misiunea ? comuta : null, lakeydown: m.misiunea ? tastaDeschide(comuta) : null },
      s('circle', { cx: G.cx, cy: G.cy, r: rc }),
      scrie(G.cx, sus - 6, ['Miza'], 16, 'c-miza-et'),
      scrie(G.cx, sus + 26, miza, 27, 'c-miza', 31),
      !m.misiunea ? null : deschis ? scrie(G.cx, sus + 26 + miza.length * 31 + 8, LC.randuri(m.misiunea, 19, 4), 16, 'c-misiune', 20)
        : scrie(G.cx, sus + 26 + miza.length * 31 + 2, ['misiunea ▾'], 15, 'c-misiune-leg'));
    }

    // ---------- lângă cerc: „Urmează” sau detaliul ariei deschise ----------

    function anProiect(m) {
      const p = m.proiectulAnului;
      if (!p) return null;
      return h('details', { clasa: 'an-proiect' },
        h('summary', { 'data-tip': `Proiectul anului: ${p.total === 1 ? 'un livrabil' : `${p.total} livrabile`}. Clic pentru listă.` },
          ic('folder-kanban'), h('span', { clasa: 'an-t' }, h('b', { text: p.titlu }), h('span', { clasa: 'an-nr', text: ` · ${p.acceptate} din ${p.total}` })),
          h('span', { clasa: 'bara-progres an-bara' }, h('i', { style: `width:${p.total ? Math.round((100 * p.acceptate) / p.total) : 0}%` })), ic('chevron-down', 'sageata')),
        h('ol', { clasa: 'an-livrabile' }, p.livrabile.map((l) => h('li', { clasa: l.fel }, ic(l.fel === 'gata' ? 'circle-check' : 'circle-dashed'), h('span', { text: l.titlu }),
          l.fel === 'gata' ? null : h('span', { clasa: 'mic', text: l.fel === 'lucru' ? 'în lucru' : 'neînceput' })))),
        h('a', { clasa: 'an-deschide mic', href: `#/proiect/${p.id}` }, 'Deschide proiectul', ic('chevron-right')));
    }
    function urmeaza(m, o) {
      const u = m.urmeaza;
      const d = discut(m, u.element, u.subiect, true);
      return h('section', { clasa: 'urmeaza', 'aria-label': u.eticheta },
        h('p', { clasa: 'urmeaza-et' }, ic(u.iconita), u.eticheta),
        h('p', { clasa: 'urmeaza-text', text: u.text }),
        u.sub ? h('p', { clasa: 'urmeaza-sub', text: u.sub }) : null,
        d || u.deMana || u.proiect ? h('div', { clasa: 'urmeaza-act' }, d ? d.buton : null,
          u.proiect ? h('a', { clasa: d ? 'buton text' : 'buton', href: `#/proiect/${u.proiect}` }, ic('folder-kanban'), h('span', { text: 'Deschide proiectul' })) : null,
          u.deMana && o.arieNoua ? h('button', { clasa: d ? 'buton text' : 'buton linie', type: 'button', laclick: o.arieNoua }, d ? 'sau fă o arie de mână' : 'Arie nouă') : null) : null,
        d ? d.zona : null,
        anProiect(m));
    }
    function detaliu(m, a) {
      const inchide = h('button', { clasa: 'ad-inchide', type: 'button', 'aria-label': 'Închide aria', 'data-tip': 'Închide', laclick: () => { st.ales = null; A.randeaza(); } }, ic('x'));
      const rand = (et, ...c) => [h('dt', { text: et }), h('dd', {}, c)];
      const nescris = (t) => h('span', { clasa: 'nescris', text: t });
      const p = a.proiect;
      const proiect = p ? h('a', { clasa: 'ad-proiect', href: `#/proiect/${p.id}` },
        h('b', { text: p.titlu }), p.stare === 'propus' ? h('span', { clasa: 'stare', text: ' propus' }) : null,
        h('div', { clasa: 'bara-progres' }, h('i', { style: `width:${p.total ? Math.round((100 * p.acceptate) / p.total) : 0}%` })),
        h('span', { clasa: 'mic', text: `${p.total ? `${p.acceptate} din ${p.total} livrabile acceptate` : 'Fără livrabile încă'} · până la ${LC.ziText(p.termen, m.an)}` }))
        : nescris(m.cuCine ? `Încă neales. Îl alegi cu ${m.cuCine.personaj}.` : 'Încă neales.');
      const d = discut(m, a.cheie, `Cercul vieții: aria „${a.nume}”.`, true);
      return h('section', { clasa: cls('arie-detaliu', a.aleasa && 'aleasa'), 'aria-label': `Aria ${a.nume}` },
        h('div', { clasa: 'ad-cap' }, h('h2', { text: a.nume }), a.aleasa ? h('span', { clasa: 'stare ok', text: `aleasă pentru ${m.an}` }) : null, inchide),
        h('dl', { clasa: 'ad-campuri' },
          rand('Ce cuprinde', a.cuprinde || nescris('Încă nescris.')),
          a.directia ? rand(a.aleasa ? `Direcția ${m.an}` : 'Direcția', a.directia) : a.aleasa ? rand(`Direcția ${m.an}`, nescris('Încă nescrisă.')) : null,
          a.aleasa ? rand('Obiectivul anului', a.obiectiv, h('span', { clasa: 'ad-termen' }, ic('calendar'), `până la ${LC.ziText(a.termen, m.an)}`)) : null,
          a.aleasa || p ? rand(`Proiectul trimestrului ${m.trimestru}`, proiect) : null),
        !a.aleasa && a.definita && m.stare !== 'harta' ? h('p', { clasa: 'mic ad-nota', text: `Nu e printre ariile alese pentru ${m.an}.${m.cuCine && m.cuCine.coach ? ` O alegi, dacă vrei, vorbind cu ${m.cuCine.personaj}.` : ''}` }) : null,
        d ? h('div', { clasa: 'urmeaza-act' }, d.buton) : null,
        d ? d.zona : null);
    }

    // ---------- blocul: desenul și ce stă lângă el ----------

    // `o`: { arieNoua } (gestul „Arie nouă” al paginii, pentru „sau fă o arie de mână”)
    function bloc(o = {}) {
      citesteDacaTrebuie();
      const m = model();
      const a = st.ales ? m.arii.find((x) => x.id === st.ales) : null;
      const corp = h('div', { clasa: 'cerc-corp', 'data-stare': m.stare },
        h('div', { clasa: 'cerc-desen' }, desen(m)),
        h('div', { clasa: 'cerc-lateral' }, a ? detaliu(m, a) : urmeaza(m, o)));
      if (st.abiaAles) {
        st.abiaAles = false;
        // pe îngust, detaliul stă sub cerc: îl aduce în fereastră după clic
        requestAnimationFrame(() => {
          const det = corp.querySelector('.arie-detaliu');
          if (det && getComputedStyle(corp).flexDirection === 'column') det.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      }
      return corp;
    }
    // „2027 · trimestrul 1”, lângă titlu
    function anul() {
      const m = st.desenat || LC.model(date());
      return h('span', { clasa: 'cerc-an', tabindex: '0', 'data-tip': m.viitor ? `Anul pe care îl pregătești și primul lui trimestru.` : 'Anul și trimestrul în care ești.' }, ic('calendar'), `${m.an} · trimestrul ${m.trimestru}`);
    }
    // Lângă chat: doar cercul, cu detaliul și „Urmează”; fără meniu și fără lista proiectelor
    function pagina() {
      const corp = bloc({});
      return h('div', { clasa: 'cerc-pagina', 'data-v': 'chat' },
        h('div', { clasa: 'cerc-cap-chat' }, h('b', { text: 'Cercul vieții' }), anul()),
        corp);
    }

    // ---------- recitirea ----------

    const peCerc = () => location.hash.split('?')[0] === ADRESA;
    const peProiecte = () => /^#\/crestere(\?|$)/.test(location.hash);
    // nu se redesenează cât omul scrie (în „Discut cu …” sau într-un formular)
    const scrie0 = () => P.stare.ciorna || (document.activeElement && /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement.tagName));
    function citesteProfil() {
      if (st.cerut) return Promise.resolve();
      st.cerut = true;
      return cere('GET', '/server/profil').then((r) => {
        st.cerut = false; st.la = Date.now();
        if (!r.json || r.json.eroare) return;
        const j = JSON.stringify(r.json && r.json.cine ? { miza: r.json.cine.miza, misiunea: r.json.cine.misiunea } : null);
        if (j === st.json) return;
        st.json = j; st.profil = r.json;
        if ((peCerc() || peProiecte()) && !scrie0()) A.randeaza();
      }).catch(() => { st.cerut = false; });
    }
    function citesteDacaTrebuie() { if (!st.la || Date.now() - st.la > 60000) citesteProfil(); }
    // Instantaneul, la câteva secunde, doar lângă chat: coach-ul scrie ariile cât omul vorbește cu el. Fără sincronizare
    // (ce scrie sesiunea e pe același calculator); ceasul obișnuit al aplicației rămâne pentru restul.
    function citesteInstantaneul() {
      if (st.instCerut || !stare.inst) return;
      st.instCerut = true;
      cere('GET', '/contract/instantaneu').then((r) => {
        st.instCerut = false; st.instLa = Date.now();
        if (!r.json || r.json.eroare || L.verificaContract(r.json)) return;
        if (L.instantaneuLaFel(r.json, stare.inst) || scrie0()) return;
        stare.inst = r.json;
        stare.idx = L.indexeaza(r.json);
        A.randeaza();
      }).catch(() => { st.instCerut = false; });
    }
    setInterval(() => {
      if (document.hidden || !(stare.inst && stare.inst.loc.fel === 'personal')) return;
      if (peCerc()) { citesteProfil(); citesteInstantaneul(); } else if (peProiecte() && Date.now() - st.la > 60000) citesteProfil();
    }, 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && peCerc()) { citesteProfil(); citesteInstantaneul(); } });
    window.addEventListener('hashchange', () => { st.ales = null; st.misiune = false; });

    return { bloc, pagina, anul, ADRESA, model: () => st.desenat };
  };
}(typeof self !== 'undefined' ? self : this));
