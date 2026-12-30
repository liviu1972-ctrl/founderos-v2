// Gesturile pe lucrul pregătit (raportul 105, §5; machetele din lucru/machete/gesturi/, „Piesa comună”): același
// răspuns al omului pe orice lucru pregătit de un agent. Rândul „Păstrează · Altceva ▾ · Nu e cazul · [În chat ✕]”
// (varianta `mare`, cu butoane pline, pentru o pagină întreagă, ca proiectul pregătit), meniul „Altceva” peste pagină
// (foaie de jos pe telefon; Esc, clic în afară, săgeți), corectarea pe loc, bagheta cu exemple și cu diferența
// arătată, „de ce” după „Nu e cazul”, „când” la „Nu acum” (când felul are mai multe zile), „Mă răzgândesc” după
// alegere și „Ce ține minte <personaj>”.
// Lista gesturilor nu e scrisă aici: vine din program (`GET /contract/gesturi`, din `nucleu/pregatite.js`), o dată la
// încărcare; meniul „Altceva” și operațiile se fac din ea. Pagina nu compune text pentru chat: la „Discut în chat”
// trimite doar felul și cheia. Textele se pun cu textContent.
// O singură componentă: Pagina omului o cheamă pentru taskurile propuse (tranșa 1); pagina proiectului, pentru
// proiectul pregătit (tranșa 2). Merge în browser (`window.Gesturi`) și în Node (testul listei încarcă ETICHETE și ACTIUNI).
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.Gesturi = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Ce stă în „Altceva”, în ordinea machetei; „Păstrează” e butonul principal, „Nu e cazul” ultimul, „Corectează” și
  // „Scoate” sunt pe loc, „Mă răzgândesc” vine după alegere.
  const MENIU = ['nu-acum', 'facut', 'bagheta', 'in-chat'];
  // Textele de pe ecran, pe gest; `{personaj}` și `{cui}` („Adei”, „lui Tudor”) se pun la desen. Un text pe fel, unde
  // diferă („Păstrează” / „Pornește proiectul”).
  const ETICHETE = {
    pastreaza: { text: { 'task-propus': 'Păstrează', 'proiect-pregatit': 'Pornește proiectul', 'iesire-propusa': 'Hotărăște' }, ic: { 'proiect-pregatit': 'play', 'iesire-propusa': 'check' } },
    corecteaza: { text: 'Corectează', sub: 'un clic pe ce vrei să schimbi' },
    scoate: { text: 'Scoate', inapoi: 'Pune la loc' },
    'nu-acum': { text: 'Nu acum', ic: 'clock', sub: 'revine mâine dimineață', subCand: 'alegi când ți-l aduce iar {personaj}' },
    'nu-e-cazul': { text: 'Nu e cazul' },
    facut: { text: 'Am făcut deja', ic: 'circle-check', sub: 'nu se creează niciun task' },
    bagheta: { text: 'Bagheta', ic: 'wand-sparkles', sub: { 'task-propus': 'spune-i {cui} într-un rând ce să schimbe', 'proiect-pregatit': 'spune-i {cui} într-un rând ce să schimbe în tot proiectul' }, ag: true },
    'in-chat': { text: 'Discut în chat', ic: 'message-circle', sub: 'următorul tău mesaj către {personaj} pornește de aici', ag: true },
    razgandire: { text: 'Mă răzgândesc', ic: 'history' },
  };
  // Exemplele baghetei, pe id-urile din listă (`exemple`); `x`: lucrul, ca exemplul să nu ceară ce e deja așa.
  const EXEMPLE = {
    ziua: (x) => (x && x.ziSaptamanii === 'vineri' ? 'mută-l pe mâine' : 'mută-l pe vineri'),
    durata: (x) => (x && x.durataMin === 10 ? 'fă-l de 30 de minute' : 'fă-l de 10 minute'),
    'mai-precis': () => 'spune mai precis ce am de făcut',
    termenele: () => 'mută toate termenele cu o săptămână',
    imparte: () => 'împarte un livrabil în două',
    'alt-om': () => 'dă taskurile altui om',
    'task-nou': () => 'adaugă un task de pregătire',
  };
  // „Nu acum”: zilele din listă (`pana`), cu butonul lor și ziua socotită de azi.
  const CAND = {
    maine: { text: 'Mâine', spus: 'mâine dimineață', zi: (d) => plus(d, 1) },
    luni: { text: 'Luni', spus: 'luni', zi: (d) => plus(d, ((8 - d.getDay()) % 7) || 7) },
    saptamana: { text: 'Peste o săptămână', spus: 'peste o săptămână', zi: (d) => plus(d, 7) },
  };
  const NUME_CAMP = { titlu: 'Titlul', ziLucru: 'Ziua', durataMin: 'Durata', termen: 'Termenul', responsabil: 'Răspunde', obiectiv: 'Obiectivul', conditiiFinalizare: 'Se termină când' };
  const doi = (n) => String(n).padStart(2, '0');
  const ziIso = (d) => `${d.getFullYear()}-${doi(d.getMonth() + 1)}-${doi(d.getDate())}`;
  function plus(d, n) { return ziIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }
  const pune = (t, o) => String(t || '').replace(/\{personaj\}/g, o.personaj || 'asistentul').replace(/\{cui\}/g, o.cui || o.personaj || 'asistentului');
  const peFel = (v, fel) => (v && typeof v === 'object' ? v[fel] || null : v || null);
  const drumul = (cale) => String(cale || '').split(' ')[1] || '';

  // Ce face fiecare gest. `g`: componenta (operațiile, starea); `o`: lucrul ({ fel, cheie, titlu, … }); `x`: în plus.
  const ACTIUNI = {
    // 2.22.0: `x`, ce mai trimite felul la păstrare (în sesiunea de Jurnal: ieșirea aleasă, hotărârea, cine a venit)
    // 2.41.0: `o.laPastrare`, ce trimite rândul însuși (la taskul propus, locul de pe pastilă: `destinatie`)
    pastreaza: (g, o, x) => g.op(o, 'pastreaza', x || o.laPastrare || {}, { ales: true }),
    corecteaza: (g, o, campuri) => g.op(o, 'corecteaza', { schimbari: [{ parte: o.parte || g.parteaPrincipala(o.fel), campuri }] }),
    scoate: (g, o, x) => g.op(o, 'scoate', { schimbari: [x && x.inapoi ? { punelaloc: x.parte } : { scoate: x.parte }] }),
    'nu-acum': (g, o, cand) => {
      const d = g.def(o.fel, 'nu-acum');
      // 2.22.0: în sesiunea de Jurnal, „Rămâne de discutat” e până la sesiunea următoare, nu până la o zi; `cand` e ce
      // mai trimite pagina (hotărârea, cine a venit)
      if (d && d.text === 'ramane') return g.op(o, 'nu-acum', Object.assign({ alegere: d.alegere }, cand && typeof cand === 'object' ? cand : {}), { ales: true });
      const zile = (d && d.pana) || ['maine'];
      if (!cand && zile.length > 1) { g.st.cand[o.cheie] = true; g.redeseneaza(); return null; }
      const c = CAND[cand || zile[0]] || CAND.maine;
      g.st.cand[o.cheie] = false;
      return g.op(o, 'nu-acum', { alegere: d.alegere, pana: c.zi(new Date()) }, { ales: true, spus: c.spus });
    },
    'nu-e-cazul': (g, o) => {
      const d = g.def(o.fel, 'nu-e-cazul');
      return g.op(o, 'nu-e-cazul', { alegere: d.alegere }, { ales: true }).then((r) => { if (r && !r.eroare && d.motiv) { g.st.deCe[o.cheie] = true; g.redeseneaza(); } return r; });
    },
    facut: (g, o) => g.op(o, 'facut', { alegere: g.def(o.fel, 'facut').alegere }, { ales: true }),
    bagheta: (g, o) => { g.st.bagheta[o.cheie] = { faza: 'scrie', text: '', focus: true }; g.redeseneaza(); return null; },
    'in-chat': (g, o) => g.subiect.pune(o),
    razgandire: (g, o) => g.op(o, 'razgandire', {}),
  };
  // Mesajele de jos, după gest; `o.mesaje` le poate înlocui pe fel (de pildă, unde apare taskul păstrat).
  const MESAJE = {
    pastreaza: 'Păstrat.',
    'nu-acum': 'Rămâne propus: {personaj} ți-l aduce {cand}.',
    'nu-e-cazul': 'Notat: nu e cazul. Nu s-a creat niciun task.',
    facut: 'Notat: făcut deja. Nu s-a creat niciun task.',
    razgandire: 'Propunerea e iar de ales.',
  };

  // 2.20.0: diferența baghetei pe părțile unui lucru (proiectul pregătit), ca pagina s-o deseneze pe listă: câmpurile
  // schimbate, pe cheia părții; cheile părților scoase; părțile noi (cu `tip`, `titlu`, `responsabil`, `termen`, `al`, `in`).
  function peParti(diferente) {
    const D = { campuri: {}, scoase: new Set(), noi: [] };
    (diferente || []).forEach((d) => {
      if (d.fel === 'scos') D.scoase.add(d.parte);
      else if (d.fel === 'nou') D.noi.push(d);
      else { D.campuri[d.parte] = D.campuri[d.parte] || {}; D.campuri[d.parte][d.camp] = d; }
    });
    return D;
  }
  // „1 termen”, „9 termene”, „20 de termene”
  const cate = (n, unu, multe) => (n === 1 ? unu : `${n}${n % 100 >= 20 || (n >= 20 && n % 100 === 0) ? ' de' : ''} ${multe}`);
  // Rezumatul baghetei pe părți, pentru om (fără cheile părților): ce se schimbă, ce apare, ce iese.
  function rezumatParti(diferente) {
    const d = diferente || [];
    const n = (f) => d.filter(f).length;
    const sch = [];
    const t = n((x) => x.camp === 'termen'); if (t) sch.push(cate(t, 'un termen', 'termene'));
    const o = n((x) => x.camp === 'responsabil'); if (o) sch.push(cate(o, 'un om', 'oameni'));
    const ti = n((x) => x.camp === 'titlu'); if (ti) sch.push(cate(ti, 'un titlu', 'titluri'));
    const alt = n((x) => x.camp && !['termen', 'responsabil', 'titlu'].includes(x.camp)); if (alt) sch.push(cate(alt, 'un câmp al proiectului', 'câmpuri ale proiectului'));
    const noi = n((x) => x.fel === 'nou');
    const scoase = n((x) => x.fel === 'scos');
    const f = [];
    if (sch.length) f.push(`Se schimbă ${sch.length > 1 ? `${sch.slice(0, -1).join(', ')} și ${sch[sch.length - 1]}` : sch[0]}.`);
    if (noi) f.push(noi === 1 ? 'Apare o parte nouă.' : `Apar ${cate(noi, '', 'părți noi')}.`);
    if (scoase) f.push(scoase === 1 ? 'Iese o parte.' : `Ies ${cate(scoase, '', 'părți')}.`);
    return f.length ? f.join(' ') : 'Nimic de schimbat.';
  }

  let unic = null;
  function creeaza(P, optiuni) {
    if (unic && unic.P === P) return unic.api;
    const { h, ic, cere, spune, anunta, scrie, L } = P;
    // la început de propoziție, numele cu literă mare („Asistentul de sistem reface…”; „Ada” rămâne „Ada”)
    const mare = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
    const st = { lista: null, subiect: null, subiectLa: 0, explicat: false, deschis: null, edit: null, bagheta: {}, deCe: {}, cand: {}, alesAcum: new Set() };
    const redeseneaza = () => { if (optiuni && optiuni.randeaza) optiuni.randeaza(); };
    const def = (fel, gest) => (st.lista && st.lista[fel] && st.lista[fel].gesturi[gest]) || null;
    const parteaPrincipala = (fel) => { const c = def(fel, 'corecteaza'); return c && c.campuri ? Object.keys(c.campuri)[0] : null; };
    let contor = 0;

    // Lista, o dată la încărcare; fără ea rândul nu are gesturi (un server mai vechi decât 1.16).
    cere('GET', '/contract/gesturi').then((r) => { if (r && r.json && r.json.feluri) { st.lista = r.json.feluri; redeseneaza(); } }).catch(() => null);

    // ---------- operațiile ----------

    // Un gest care scrie: operația din listă, cu cheia (și versiunea, unde lucrul o are). `ales`: gestul hotărăște
    // lucrul (rândul rămâne pe loc, în starea lui, cât e deschisă pagina; subiectul pentru chat pleacă de pe el).
    function op(o, gest, intrare, { ales, spus } = {}) {
      const d = def(o.fel, gest);
      if (!d) return Promise.resolve(null);
      const nume = d.operatie || d.apoi;
      const corp = Object.assign({ cheie: o.cheie }, intrare, o.versiune != null ? { versiune: o.versiune } : {});
      const m = (o.mesaje && o.mesaje[gest]) || MESAJE[gest] || null;
      const mesaj = typeof m === 'function' ? m : m ? pune(m, o).replace('{cand}', spus || 'mâine dimineață') : null;
      if (ales) st.alesAcum.add(o.cheie);
      st.edit = null;
      st.bagheta[o.cheie] = null;
      return scrie(nume, corp, { mesaj, dupa: (r) => {
        if (ales && st.subiect && st.subiect.cheie === o.cheie) subiectScoate(true);
        if (o.dupa) o.dupa(gest, r);
      } });
    }
    function actiune(gest, o, x) { return ACTIUNI[gest] ? ACTIUNI[gest](api.intern, o, x) : null; }

    // ---------- mesajul de jos ----------

    const elSpune = () => document.getElementById('spune');
    // un mesaj mai lung stă mai mult (5,2 s, ca în machetă); `spune` din comun.js îl ține 3,6 s
    function spuneLung(text, ms) {
      spune(text);
      const t = elSpune();
      if (t) { clearTimeout(t.ceas); t.ceas = setTimeout(() => t.classList.remove('vizibil'), ms); }
    }
    // cât e deschisă foaia de telefon, mesajul stă deasupra ei
    function asezaSpune() {
      const t = elSpune();
      if (!t) return;
      const d = st.deschis;
      const foaie = d && d.m.classList.contains('foaie');
      t.style.bottom = foaie ? `calc(${d.m.offsetHeight}px + .75rem)` : ''; // px: înălțimea foii, măsurată în pagină
      t.style.zIndex = foaie ? '75' : '';
    }

    // ---------- subiectul pentru chat ----------

    const hhmm = (s) => { const d = new Date(s); return Number.isNaN(d.getTime()) ? '' : `${doi(d.getHours())}:${doi(d.getMinutes())}`; };
    function subiectCiteste() {
      st.subiectLa = Date.now();
      return cere('GET', '/server/subiect').then((r) => {
        const nou = r && r.json && !r.json.eroare ? r.json.subiect || null : null;
        const schimbat = JSON.stringify(nou) !== JSON.stringify(st.subiect);
        st.subiect = nou;
        if (schimbat) redeseneaza();
        return nou;
      }).catch(() => st.subiect);
    }
    function subiectPune(o) {
      const d = def(o.fel, 'in-chat');
      if (!d) return Promise.resolve(null);
      if (st.subiect && st.subiect.cheie === o.cheie) { spune(`E deja subiectul. Scrie-i ${o.cui || o.personaj} în chat.`); return Promise.resolve(st.subiect); }
      const mutat = !!st.subiect;
      return cere('POST', drumul(d.cale), { fel: o.fel, cheie: o.cheie }).then((r) => {
        if (!r.json || r.json.eroare) { anunta(r.json && r.json.eroare ? r.json.eroare.mesaj : 'Subiectul nu s-a putut pune.'); return null; }
        st.subiect = r.json.subiect;
        st.subiectLa = Date.now();
        redeseneaza();
        if (!st.explicat) { st.explicat = true; spuneLung(`Scrie-i ${o.cui || o.personaj} în chat, cum scrii de obicei. Pornește de la ${o.despre || 'acest lucru'}.`, 5200); }
        else spune(mutat ? 'Subiectul pentru chat s-a mutat aici.' : 'Subiectul pentru chat e acum aici.');
        return st.subiect;
      });
    }
    // `tacut`: după o alegere pe lucrul care era subiect (fără mesaj)
    function subiectScoate(tacut) {
      const d = st.lista && Object.values(st.lista).map((f) => f.gesturi['in-chat']).find(Boolean);
      if (!d) return Promise.resolve(null);
      return cere('POST', `${drumul(d.cale)}/scoate`, {}).then((r) => {
        if (!r.json || r.json.eroare) { anunta(r.json && r.json.eroare ? r.json.eroare.mesaj : 'Subiectul nu s-a putut scoate.'); return null; }
        st.subiect = null;
        redeseneaza();
        if (!tacut) spune('Subiectul s-a scos din chat.');
        return null;
      });
    }
    subiectCiteste();
    // recitit cel mult o dată pe minut, la desen: primul mesaj din chat îl ia, iar semnul pleacă
    const subiectLaZi = () => { if (Date.now() - st.subiectLa > 60000) subiectCiteste(); };

    // Semnul „În chat ✕” (gri; ✕ roșu sub cursor): subiectul e pe acest lucru.
    function semnChat(o) {
      if (!st.subiect || st.subiect.cheie !== o.cheie) return null;
      const tip = `Următorul tău mesaj către ${o.personaj} pornește de aici. Ține până atunci sau până la ${hhmm(st.subiect.expira)}.`;
      return h('span', { clasa: 'semn-chat', tabindex: '0', 'data-tip': tip }, ic('message-circle'), h('span', { text: 'În chat' }),
        h('button', { clasa: 'semn-chat-scoate', type: 'button', 'aria-label': 'Scoate subiectul din chat', 'data-tip': 'Scoate subiectul din chat', laclick: (ev) => { ev.stopPropagation(); subiectScoate(false); } }, ic('x')));
    }

    // ---------- meniul „Altceva” ----------

    let fundal = null;
    function fundalul() {
      if (!fundal) { fundal = h('div', { clasa: 'fundal-foaie', hidden: true }); document.body.appendChild(fundal); }
      return fundal;
    }
    function meniuDeschide(b, m) {
      meniuInchide(false);
      m.hidden = false;
      b.setAttribute('aria-expanded', 'true');
      st.deschis = { b, m };
      meniuAseaza();
      const r = m.querySelector('[role="menuitem"]');
      if (r) r.focus({ preventScroll: true });
    }
    function meniuInchide(intoarce) {
      const d = st.deschis;
      if (fundal) fundal.hidden = true;
      if (!d) return;
      st.deschis = null;
      d.m.hidden = true;
      d.m.classList.remove('foaie');
      asezaSpune();
      d.b.setAttribute('aria-expanded', 'false');
      if (intoarce && document.contains(d.b)) d.b.focus({ preventScroll: true });
    }
    // lângă buton, întors în sus când nu încape; la lățimea de telefon, foaie de jos
    function meniuAseaza() {
      const { b, m } = st.deschis;
      if (!document.contains(b)) { meniuInchide(false); return; }
      const foaie = innerWidth < 600;
      m.classList.toggle('foaie', foaie);
      fundalul().hidden = !foaie;
      if (foaie) { m.style.left = '0'; m.style.right = '0'; m.style.top = 'auto'; m.style.bottom = '0'; asezaSpune(); return; }
      m.style.right = ''; m.style.bottom = 'auto';
      const r = b.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) { meniuInchide(false); return; }
      const hm = m.offsetHeight;
      const lm = m.offsetWidth;
      let sus = r.bottom + 6;
      if (sus + hm > innerHeight - 8) sus = r.top - hm - 6 >= 8 ? r.top - hm - 6 : Math.max(8, innerHeight - hm - 8);
      m.style.top = `${sus}px`; // px: poziția măsurată în pagină
      m.style.left = `${Math.max(8, Math.min(r.right - lm, innerWidth - lm - 8))}px`; // px: poziția măsurată în pagină
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('click', (e) => {
        const d = st.deschis;
        if (!d || d.m.contains(e.target) || d.b.contains(e.target)) return;
        meniuInchide(false);
      }, true);
      document.addEventListener('keydown', (e) => {
        const d = st.deschis;
        if (d && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); meniuInchide(true); return; }
        if (d && d.m.contains(e.target)) {
          const r = Array.prototype.slice.call(d.m.querySelectorAll('[role="menuitem"]'));
          const i = r.indexOf(e.target);
          const du = (k) => { e.preventDefault(); r[(k + r.length) % r.length].focus(); };
          if (e.key === 'ArrowDown') du(i + 1); else if (e.key === 'ArrowUp') du(i - 1);
          else if (e.key === 'Home') du(0); else if (e.key === 'End') du(r.length - 1);
          else if (e.key === 'Tab') { e.preventDefault(); meniuInchide(true); }
          return;
        }
        const b = e.target && e.target.closest && e.target.closest('[data-altceva]');
        if (b && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const m = document.getElementById(b.getAttribute('aria-controls')); if (m) meniuDeschide(b, m); }
      }, true);
    }
    if (typeof addEventListener === 'function') {
      addEventListener('scroll', () => { if (st.deschis && !st.deschis.m.classList.contains('foaie')) meniuAseaza(); }, { passive: true, capture: true });
      addEventListener('resize', () => meniuInchide(false));
    }
    // după un gest din meniu, focusul revine pe „Altceva” al aceluiași lucru, dacă rândul mai e acolo; după o alegere,
    // pe „Mă răzgândesc”
    function focusInapoi(cheie) {
      setTimeout(() => {
        const a = document.activeElement;
        if (a && a !== document.body) return;
        const al = (atr) => Array.prototype.find.call(document.querySelectorAll(`[${atr}]`), (x) => x.getAttribute(atr) === cheie);
        const b = al('data-altceva') || al('data-razgandire');
        if (b) b.focus({ preventScroll: true });
      }, 0);
    }

    // ---------- rândul ----------

    // Rândul cu cele trei acțiuni. o = { fel, cheie, titlu, personaj, cui, mare, versiune, parte, mesaje, despre,
    // exemplu, dupa }. Fără lista din program (încă necitită), nimic.
    function rand(o) {
      subiectLaZi();
      const lista = st.lista && st.lista[o.fel];
      if (!lista) return null;
      const g = lista.gesturi;
      const mic = o.mare ? '' : ' mic';
      const et = ETICHETE.pastreaza;
      const principal = g.pastreaza ? h('button', { clasa: `buton${o.mare ? '' : ' linie'}${mic}`, type: 'button', laclick: () => actiune('pastreaza', o) },
        peFel(et.ic, o.fel) ? ic(peFel(et.ic, o.fel)) : null, h('span', { text: peFel(et.text, o.fel) || 'Păstrează' })) : null;
      const din = MENIU.filter((x) => g[x]);
      const id = `gest-meniu-${(contor += 1)}`;
      const meniu = din.length ? h('div', { clasa: 'meniu-altceva', id, role: 'menu', 'aria-label': `Alte răspunsuri pentru „${o.titlu}”`, hidden: true },
        h('span', { clasa: 'meniu-cap', 'aria-hidden': 'true', text: `„${o.titlu}”` }),
        din.map((x) => {
          const e = ETICHETE[x];
          const sub = x === 'nu-acum' && (g[x].pana || []).length > 1 ? e.subCand : peFel(e.sub, o.fel);
          return h('button', { clasa: `meniu-rand${e.ag ? ' ag' : ''}`, type: 'button', role: 'menuitem', tabindex: '-1', 'data-gest': x, laclick: () => {
            meniuInchide(false);
            const p = actiune(x, o);
            focusInapoi(o.cheie);
            if (p && p.then) p.then(() => focusInapoi(o.cheie));
          } },
            ic(e.ic), h('span', {}, e.text, h('small', { text: pune(sub, o) })));
        })) : null;
      const altceva = meniu ? h('button', { clasa: `buton text${mic} altceva`, type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': id, 'data-altceva': o.cheie,
        laclick: (ev) => { const b = ev.currentTarget; if (st.deschis && st.deschis.b === b) meniuInchide(true); else meniuDeschide(b, meniu); } }, h('span', { text: 'Altceva' }), ic('chevron-down')) : null;
      const nu = g['nu-e-cazul'] ? h('button', { clasa: `buton text${mic}`, type: 'button', text: ETICHETE['nu-e-cazul'].text, laclick: () => actiune('nu-e-cazul', o) }) : null;
      return h('div', { clasa: `gesturi${o.mare ? ' mare' : ''}` }, principal, altceva, meniu, nu, semnChat(o));
    }

    // Corectarea pe loc: textul arată ca text, cu o linie punctată; la clic devine câmp. Enter sau ieșirea din câmp
    // scrie (`propus.schimba`), Esc renunță. o = lucrul, plus { camp, valoare, text, schimbat, optiuni, eticheta, tip,
    // clasa }. `optiuni` ([{ valoare, text }]): o listă de ales (ziua), în locul unui câmp de scris.
    // 2.20.0 (proiectul pregătit): `parte` deosebește câmpurile cu același nume ale părților aceluiași lucru (titlul
    // proiectului, al unui livrabil, al unui task); `data`: un câmp de dată (termenul); `text` poate fi și un nod (omul,
    // cu avatarul), iar atunci `spus` e textul pentru cititorul de ecran.
    function peLoc(o) {
      if (!def(o.fel, 'corecteaza')) return h('span', { clasa: o.clasa || '' }, o.text);
      const parte = o.parte || null;
      const aici = st.edit && st.edit.cheie === o.cheie && st.edit.camp === o.camp && (st.edit.parte || null) === parte;
      const spus = typeof o.text === 'string' ? o.text : o.spus || '';
      if (!aici) {
        return h('button', { type: 'button', clasa: `pe-loc${o.clasa ? ` ${o.clasa}` : ''}${o.schimbat ? ' schimbat' : ''}`, 'data-tip': o.tip || 'Clic: îl schimbi aici', 'aria-label': `${o.eticheta}: ${spus.replace(/\.$/, '')}. Un clic, ca să schimbi`,
          laclick: () => { st.edit = { cheie: o.cheie, camp: o.camp, parte }; redeseneaza(); } }, o.text);
      }
      let gata = false;
      const salveaza = (el) => {
        if (gata) return;
        gata = true;
        st.edit = null;
        const v = o.optiuni ? el.value : el.value.replace(/\s+/g, ' ').trim();
        // o dată se scrie doar întreagă (AAAA-LL-ZZ), o singură dată, la Enter sau la ieșirea din câmp
        if (!v || v === String(o.valoare == null ? '' : o.valoare) || (o.data && !/^\d{4}-\d{2}-\d{2}$/.test(v))) { redeseneaza(); return; }
        actiune('corecteaza', o, { [o.camp]: o.camp === 'durataMin' ? Number(v) : v });
      };
      const renunta = () => { gata = true; st.edit = null; redeseneaza(); };
      const camp = o.optiuni
        ? h('select', { clasa: 'pe-loc-input', 'aria-label': o.eticheta, lachange: (ev) => salveaza(ev.target) }, o.optiuni.map((x) => h('option', { value: x.valoare, text: x.text, selected: x.valoare === o.valoare })))
        : o.data
          ? h('input', { clasa: 'pe-loc-input', type: 'date', value: o.valoare == null ? '' : String(o.valoare), 'aria-label': o.eticheta })
          : h('input', { clasa: 'pe-loc-input', type: 'text', value: o.valoare == null ? '' : String(o.valoare), maxlength: String(o.max || 200), 'aria-label': o.eticheta, autocomplete: 'off' });
      camp.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); salveaza(camp); }
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); renunta(); }
      });
      camp.addEventListener('blur', () => setTimeout(() => { if (document.contains(camp)) salveaza(camp); }, 0));
      setTimeout(() => { if (document.contains(camp)) { camp.focus(); if (camp.select && camp.tagName === 'INPUT') camp.select(); } }, 0);
      return camp;
    }

    // ---------- bagheta ----------

    // Panoul baghetei, sub rând: un rând de scris, cu exemple puse în câmp (nu trimise); apoi „<personaj> reface
    // propunerea…”; apoi diferența, cu „Păstrează schimbarea” (scrie, prin `propus.schimba`) și „Renunță” (nu scrie
    // nimic). o = lucrul, plus { intrebare, exemplu (lucrul pentru exemple), arata(camp, valoare), cuRezumat }.
    function panouBagheta(o) {
      const b = st.bagheta[o.cheie];
      const d = def(o.fel, 'bagheta');
      if (!b || !d) return null;
      if (b.faza === 'lucreaza') return h('div', { clasa: 'bagheta-pregatit' }, h('span', { clasa: 'lucreaza' }, ic('wand-sparkles'), ` ${mare(o.personaj)} reface propunerea…`));
      if (b.faza === 'arata') return baghetaArata(o, b, d);
      const camp = h('input', { type: 'text', value: b.text || '', maxlength: '300', placeholder: o.intrebare || `Ce să schimbe ${o.personaj}? Un rând.`, 'aria-label': `Ce să schimbe ${o.personaj}`, autocomplete: 'off',
        lainput: (ev) => { b.text = ev.target.value; },
        lakeydown: (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); baghetaTrimite(o, d, camp.value); } if (ev.key === 'Escape') { ev.preventDefault(); st.bagheta[o.cheie] = null; redeseneaza(); } } });
      const panou = h('div', { clasa: 'bagheta-pregatit' },
        h('div', { clasa: 'linie-b' }, ic('wand-sparkles'), camp,
          h('button', { clasa: 'buton linie mic', type: 'button', text: 'Refă', laclick: () => baghetaTrimite(o, d, camp.value) }),
          h('button', { clasa: 'buton text mic', type: 'button', text: 'Lasă', laclick: () => { st.bagheta[o.cheie] = null; redeseneaza(); } })),
        b.eroare ? h('p', { clasa: 'atentie-text mic', text: b.eroare }) : null,
        (d.exemple || []).length ? h('div', { clasa: 'exemple' }, h('span', { text: 'De exemplu:' }), d.exemple.map((x) => {
          const t = EXEMPLE[x] ? EXEMPLE[x](o.exemplu) : x;
          return h('button', { type: 'button', text: t, laclick: () => { camp.value = t; b.text = t; camp.focus(); camp.setSelectionRange(t.length, t.length); } });
        })) : null);
      if (b.focus) {
        // pornită din „Altceva” (poate de jos): focus fără salt, apoi derulare lină până la panou, dacă nu se vede
        b.focus = false;
        setTimeout(() => {
          if (!document.contains(camp)) return;
          camp.focus({ preventScroll: true });
          const r = panou.getBoundingClientRect();
          if (r.top < 64 || r.bottom > innerHeight) panou.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 0);
      }
      return panou;
    }
    function baghetaTrimite(o, d, text) {
      const v = String(text || '').replace(/\s+/g, ' ').trim();
      if (!v) { spune(`Scrie într-un rând ce să schimbe ${o.personaj}.`); return null; }
      st.bagheta[o.cheie] = { faza: 'lucreaza', text: v };
      redeseneaza();
      return cere('POST', drumul(d.cale), { cerere: d.cerere, fel: o.fel, cheie: o.cheie, rand: v }).then((r) => {
        if (!st.bagheta[o.cheie]) return null;
        if (!r.json || r.json.eroare) { st.bagheta[o.cheie] = { faza: 'scrie', text: v, eroare: r.json && r.json.eroare ? r.json.eroare.mesaj : 'Bagheta n-a răspuns.' }; redeseneaza(); return null; }
        st.bagheta[o.cheie] = { faza: 'arata', text: v, r: r.json };
        redeseneaza();
        return r.json;
      }).catch(() => { st.bagheta[o.cheie] = { faza: 'scrie', text: v, eroare: 'Bagheta n-a răspuns. Încearcă din nou.' }; redeseneaza(); });
    }
    function baghetaArata(o, b, d) {
      const r = b.r;
      const arata = (c, v) => (o.arata ? o.arata(c, v) : v == null ? '—' : String(v));
      const randuri = (r.diferente || []).map((x) => {
        if (x.fel === 'nou') return h('li', {}, h('ins', { text: 'o parte nouă' }));
        if (x.fel === 'scos') return h('li', {}, h('del', { text: x.parte }));
        const cheie = h('span', { clasa: 'cheie', text: NUME_CAMP[x.camp] || x.camp });
        if (x.camp === 'titlu') return h('li', {}, cheie, ' ', h('del', { text: arata(x.camp, x.vechi) }), h('br'), h('span', { clasa: 'cheie' }), ' ', h('ins', { text: arata(x.camp, x.nou) }));
        return h('li', {}, cheie, ' ', h('del', { text: arata(x.camp, x.vechi) }), ' → ', h('ins', { text: arata(x.camp, x.nou) }));
      });
      const are = (r.schimbari || []).length > 0;
      // 2.20.0: `peLista` (proiectul): diferența o desenează pagina pe listă, aici doar rezumatul; `rezumatDin(r)`, un
      // rezumat făcut de pagină în locul celui din răspuns
      const rezumat = o.rezumatDin ? o.rezumatDin(r) : o.cuRezumat && r.rezumat ? r.rezumat : '';
      const jos = o.peLista && are ? ' Mai jos: verde ce apare, tăiat ce dispare, marcat ce se schimbă.' : '';
      return h('div', { clasa: 'bagheta-pregatit' },
        h('b', { clasa: 'bagheta-cap', text: `${mare(o.personaj)} a refăcut propunerea` }),
        h('p', { clasa: 'cerut', text: `Ai cerut: „${b.text}”.${rezumat ? ` ${rezumat}` : ''}${jos}` }),
        o.peLista && are ? null : h('ul', { clasa: 'dif' }, randuri.length ? randuri : h('li', { text: 'Nicio schimbare.' })),
        h('div', { clasa: 'bagheta-jos' },
          are ? h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => {
            st.bagheta[o.cheie] = null;
            const corp = Object.assign({ cheie: o.cheie, schimbari: r.schimbari, prin: 'bagheta', rand: b.text }, o.versiune != null ? { versiune: o.versiune } : {});
            scrie(d.apoi, corp, { mesaj: (o.mesaje && o.mesaje.bagheta) || 'Propunerea e schimbată. O păstrezi sau o lași, ca pe oricare.', dupa: (x) => { if (o.dupa) o.dupa('bagheta', x); } });
          } }, ic('check'), h('span', { text: 'Păstrează schimbarea' })) : null,
          h('button', { clasa: 'buton text mic', type: 'button', text: are ? 'Renunță' : 'Închide', laclick: () => { st.bagheta[o.cheie] = null; redeseneaza(); } })));
    }

    // ---------- după alegere ----------

    // Starea aleasă, liniștită: `fel` e `pastrat`, `nu-acum`, `facut` sau `nu-e-cazul`; `text`, ce scrie.
    const IC_ALES = { pastrat: 'check', 'nu-acum': 'clock', facut: 'circle-check', 'nu-e-cazul': 'minus' };
    function semnAles(o) {
      const clasa = o.ales === 'pastrat' ? 'ales' : o.ales === 'nu-acum' ? 'ales amanat' : 'ales lasat';
      return h('span', { clasa }, ic(IC_ALES[o.ales] || 'check'), h('span', { text: o.text }));
    }
    // „Mă răzgândesc”, lângă starea aleasă (doar dacă felul are gestul și lucrul îl mai îngăduie: `o.razgandire !== false`).
    function dupaAlegere(o) {
      if (!def(o.fel, 'razgandire') || o.razgandire === false) return null;
      return h('span', { clasa: 'alegeri-ales' }, h('button', { clasa: 'buton text mic', type: 'button', 'data-razgandire': o.cheie, laclick: () => {
        st.deCe[o.cheie] = false;
        actiune('razgandire', o);
      } }, ic(ETICHETE.razgandire.ic), h('span', { text: ETICHETE.razgandire.text })));
    }
    // „De ce?” după „Nu e cazul”: un rând, dacă vrea; „Gata” îl scrie (aceeași alegere, cu motivul), „Fără motiv” nu.
    function deCe(o) {
      const d = def(o.fel, 'nu-e-cazul');
      if (!st.deCe[o.cheie] || !d || !d.motiv) return null;
      let trimis = false;
      const gata = () => {
        if (trimis) return;
        trimis = true;
        const v = camp.value.replace(/\s+/g, ' ').trim();
        st.deCe[o.cheie] = false;
        if (!v) { redeseneaza(); return; }
        const corp = Object.assign({ cheie: o.cheie, alegere: d.alegere, motiv: v }, o.versiune != null ? { versiune: o.versiune } : {});
        scrie(d.operatie, corp, { mesaj: `Motivul e notat. ${mare(o.personaj)} îl ține minte.`, dupa: (x) => { if (o.dupa) o.dupa('nu-e-cazul', x); } });
      };
      const camp = h('input', { type: 'text', maxlength: '300', autocomplete: 'off', 'aria-label': 'De ce nu e cazul', placeholder: o.exempluDeCe ? `De ce? Un rând, dacă vrei (de exemplu: „${o.exempluDeCe}”)` : 'De ce? Un rând, dacă vrei',
        lakeydown: (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); gata(); } } });
      setTimeout(() => { if (document.contains(camp) && !document.activeElement.matches('input, select, textarea')) camp.focus({ preventScroll: true }); }, 0);
      return h('div', { clasa: 'de-ce' }, camp,
        h('button', { clasa: 'buton linie mic', type: 'button', text: 'Gata', laclick: gata }),
        h('button', { clasa: 'buton text mic', type: 'button', text: 'Fără motiv', laclick: () => { st.deCe[o.cheie] = false; redeseneaza(); } }));
    }
    // „Când?” la „Nu acum”, unde felul are mai multe zile (proiectul): Mâine, Luni, Peste o săptămână, Lasă.
    function cand(o) {
      const d = def(o.fel, 'nu-acum');
      if (!st.cand[o.cheie] || !d) return null;
      return h('div', { clasa: 'banner-cand' }, h('div', {}, h('b', { text: `Când să ți-l aducă iar ${o.personaj}?` }), h('span', { clasa: 'sub', text: 'Rămâne propus până atunci.' })),
        h('div', { clasa: 'alegeri-cand' }, (d.pana || []).filter((x) => CAND[x]).map((x) => h('button', { clasa: 'buton linie mic', type: 'button', text: CAND[x].text, laclick: () => actiune('nu-acum', o, x) })),
          h('button', { clasa: 'buton text mic', type: 'button', text: 'Lasă', laclick: () => { st.cand[o.cheie] = false; redeseneaza(); } })));
    }

    // „Ce ține minte <personaj> din alegerile tale”: alegerile scrise de program (`AlegereGest`, cele mai noi întâi), la
    // cerere; deschis doar după o alegere făcută acum. o = { personaj, alegeri, titlu, gol }.
    function tineMinte(o) {
      const l = o.alegeri || [];
      const cand = (s) => { const z = L.ziRelativa(s); return `${z}, ${hhmm(s)}`; };
      return h('details', { clasa: 'lacerere tine-minte', open: st.alesAcum.size > 0 && l.length > 0 },
        h('summary', {}, ic('sparkles'), h('span', { text: o.titlu || `Ce ține minte ${o.personaj} din alegerile tale` })),
        h('div', {}, l.length ? h('ul', { clasa: 'jurnal-ales' }, l.map((x) => h('li', {}, h('span', { clasa: 'cand-ales', text: cand(x.la) }), `„${x.titlu}”: ${x.text}`)))
          : h('span', { clasa: 'sub', text: o.gol || `Încă nimic. Fiecare alegere se ține aici: ce s-a propus, ce ai păstrat, ce ai schimbat și de ce. Din asta învață ${o.personaj} ce să-ți propună mâine.` })));
    }

    const api = {
      rand, peLoc, panouBagheta, semnChat, semnAles, dupaAlegere, deCe, cand, tineMinte, actiune,
      subiect: { citeste: subiectCiteste, pune: subiectPune, scoate: () => subiectScoate(false), al: () => st.subiect },
      // ce a ales omul cât e deschisă pagina: rândul rămâne pe loc, în starea lui
      alesAcum: (cheie) => st.alesAcum.has(cheie),
      // 2.20.0: bagheta pe un lucru (faza și, la „arata”, răspunsul serverului), ca pagina să deseneze diferența pe listă
      baghetaAcum: (cheie) => st.bagheta[cheie] || null,
      areLista: (fel) => !!(st.lista && st.lista[fel]),
      intern: null,
    };
    api.intern = { st, def, op, redeseneaza, parteaPrincipala, subiect: api.subiect };
    unic = { P, api };
    return api;
  }

  return { creeaza, ETICHETE, ACTIUNI, MENIU, EXEMPLE, CAND, peParti, rezumatParti };
}));
