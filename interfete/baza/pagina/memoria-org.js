// Memoria organizației în aplicație (2.12.0, contractul 1.13; docs/memoria-organizatiei.md §3, §4, §6, §7, §12; macheta
// aprobată de Liviu pe 24 nov., „rămâne așa”, `lucru/machete/m-memoria-organizatiei.html`). Patru locuri:
//   - pagina organizației (`#/organizatia`, la care duce numele organizației): „Ce știe organizația” scurt (ce a reținut
//     ultima noapte, „Vezi tot ce știe <organizația>”), „Oamenii” și „Nivelul”;
//   - pagina memoriei (`#/organizatia/memorie`): cinci rânduri închise („Învățat de curând”, „Regulamentul”,
//     „Hotărârile”, „Cunoașterea”, cu proprietarul, termenul și „veche”, „Standardele proceselor”). Notele sunt cele ale
//     memoriei agentului (`memoria.js`), cu prenumele omului pe semn. Nimic nu se editează din pagină;
//   - rândurile care se închid cu un cuvânt: în „Activitatea mea” (două vorbe diferite ca cerere mare când sunt primul
//     lucru, altfel ca rând; constatările verificării, „E tot așa” / „Nu mai e așa”; ce are omul de aflat) și în
//     Jurnalul Operațional, sus;
//   - „Țin de <organizație>”, pe Pagina omului, în placa asistentului: „Du-l” / „Închide” pe fiecare și pe toate; ce a
//     rămas din zilele trecute, un singur rând.
// Datele: rezumatele din instantaneu (`memorieOrganizatie`, `dimineata`); memoria întreagă și rândurile, la cerere
// (`GET /server/memoria-organizatiei`, `GET /server/dimineata`). Scrierea, doar prin operațiile contractului
// (`observatie.alege`, `dimineata.raspunde`, `tinde.du`, `tinde.inchide`). Un clic închide; „Anulează” (ca în machetă)
// ține câteva secunde, cât operația n-a plecat încă: după ea, nimic nu se mai poate desface din pagină.
(function (radacina) {
  'use strict';

  radacina.PaginaMemorieiOrganizatiei = function (P, A) {
    const { h, ic, cere, stare, L, avatar, operatie, spune, anunta, incarca } = P;
    const LO = radacina.LogicaMemorieiOrganizatiei;
    const LC = radacina.LaCerere(P);
    const PM = () => A.memoria();
    // Cât stă „Anulează” înainte să plece operația (macheta: rândul „Închis”, cu „Anulează”).
    const ANULEAZA_MS = 6000;

    const azi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const zi = (d) => LO.zi(d, azi());
    const org = () => stare.inst.elemente[0];
    const numeOrg = () => stare.inst.loc.nume;
    const membri = () => stare.inst.actori.filter((a) => a.tip === 'om');
    const numeOm = (ref) => { const a = stare.idx.actor(String(ref || '').startsWith('om:') ? ref : `om:${ref}`); return a ? a.nume : null; };
    const prenume = LO.prenume;
    const golMic = (text, iconita) => h('p', { clasa: 'gol-mic' }, ic(iconita || 'circle-dashed'), h('span', { text }));
    const intro = (text) => h('p', { clasa: 'intro', text });
    const citesc = () => h('p', { clasa: 'mic', text: 'Citesc memoria…' });
    const strat = (iconita, titlu) => h('h3', { clasa: 'strat' }, ic(iconita), titlu);
    const inapoi = (href, text) => h('a', { clasa: 'inapoi', href }, ic('arrow-left'), text);
    const sigla = (clasa) => h('span', { clasa: `avatar org-sigla${clasa ? ` ${clasa}` : ''}`, 'aria-hidden': 'true', text: L.initiale(numeOrg()) });

    // ---------- datele, la cerere (ca la memoria agentului: la un instantaneu nou, cel mult o dată la 15 secunde) ----------

    const cache = {};
    function cerut(cale) {
      const x = cache[cale] || (cache[cale] = { date: null, eroare: null, cerut: false, pentru: null, la: 0 });
      if (!x.cerut && x.pentru !== stare.inst.la && Date.now() - x.la > 15000) {
        x.cerut = true;
        cere('GET', cale).then((r) => {
          x.cerut = false; x.pentru = stare.inst.la; x.la = Date.now();
          const inainte = JSON.stringify([x.date, x.eroare]);
          if (!r.json || r.json.eroare) x.eroare = (r.json && r.json.eroare && r.json.eroare.mesaj) || 'Nu s-a putut citi.';
          else { x.date = r.json; x.eroare = null; }
          if (JSON.stringify([x.date, x.eroare]) !== inainte && !stare.ciorna) A.randeaza();
        }).catch(() => { x.cerut = false; x.pentru = stare.inst.la; x.la = Date.now(); x.eroare = 'Nu s-a putut citi.'; A.randeaza(); });
      }
      return x;
    }
    const memoria = () => cerut('/server/memoria-organizatiei');
    const dimineata = () => cerut('/server/dimineata');
    // după o scriere a mea, rândurile se recitesc pe loc
    const proaspat = () => { Object.values(cache).forEach((x) => { x.la = 0; x.pentru = null; }); };

    // ---------- „Anulează”: operația pleacă după câteva secunde, dacă omul nu se răzgândește ----------

    // `ui.amanate`: cheie → { text, timp }; `ui.facute`: cheie → textul de după (rămâne cât omul stă pe pagină);
    // `ui.titluri`: cheie → titlul rândului închis (după recitire, rândul nu mai vine: rămâne linia „Închis”);
    // `ui.alese`: la „Țin de”, nume → „du” | „inchide”, cu lucrul în `ui.aleseInfo`
    const ui = { amanate: new Map(), facute: new Map(), titluri: new Map(), alese: {}, aleseInfo: {} };
    window.addEventListener('hashchange', () => { trimiteAcum(); ui.facute.clear(); ui.titluri.clear(); });
    window.addEventListener('pagehide', () => trimiteAcum(true));
    function amana(cheie, text, fa, dupa, titlu) {
      if (ui.amanate.has(cheie)) return;
      if (titlu) ui.titluri.set(cheie, titlu);
      const x = { text, fa, dupa, timp: setTimeout(() => pleaca(cheie), ANULEAZA_MS) };
      ui.amanate.set(cheie, x);
      A.randeaza();
    }
    function anuleaza(cheie) {
      const x = ui.amanate.get(cheie);
      if (!x) return;
      clearTimeout(x.timp);
      ui.amanate.delete(cheie);
      if (x.dupa) x.dupa(false);
      A.randeaza();
    }
    function pleaca(cheie, laPlecare) {
      const x = ui.amanate.get(cheie);
      if (!x) return Promise.resolve();
      clearTimeout(x.timp);
      ui.amanate.delete(cheie);
      ui.facute.set(cheie, x.text);
      return x.fa(laPlecare).then((r) => {
        if (r && r.eroare) { ui.facute.delete(cheie); if (x.dupa) x.dupa(false); anunta(r.eroare.mesaj); A.randeaza(); return; }
        if (x.dupa) x.dupa(true, r);
        proaspat();
        return incarca().then(() => A.randeaza());
      }).catch((e) => { ui.facute.delete(cheie); anunta(`Nu s-a putut închide: ${e.message}`); A.randeaza(); });
    }
    function trimiteAcum(laPlecare) { [...ui.amanate.keys()].forEach((k) => pleaca(k, laPlecare)); }
    // O operație a contractului; la plecarea din pagină (fila închisă), pe un drum care nu se taie odată cu ea.
    function scrieOp(nume, intrare, laPlecare) {
      if (!laPlecare) return operatie(nume, intrare);
      const cheie = (document.querySelector('meta[name="founderos-cheie"]') || {}).content || '';
      return fetch(`/contract/operatie/${nume}`, { method: 'POST', keepalive: true, headers: { 'x-cheie': cheie, 'Content-Type': 'application/json' }, body: JSON.stringify(intrare) }).then((r) => r.json());
    }
    const anulare = (cheie) => (ui.amanate.has(cheie) ? h('button', { clasa: 'buton text mic', type: 'button', text: 'Anulează', laclick: () => anuleaza(cheie) }) : null);
    const stareaRandului = (cheie) => (ui.amanate.has(cheie) ? ui.amanate.get(cheie).text : ui.facute.get(cheie) || null);

    // ---------- notele: aceleași ca la agent, pe un „rol” al organizației ----------

    // Agentul cu care se deschide „Nu e așa” pe o notă: al rolului proprietar al paginii, când rolul are agent;
    // altfel o sesiune pe organizație.
    function rolOrg(pagini) {
      return {
        id: '@organizatie', titlu: 'un asistent', campuri: { personaj: 'un asistent', gen: 'masculin' }, alOrganizatiei: true,
        nuEAsa: (n) => {
          const p = (pagini || []).find((x) => x.subiect === n.pagina);
          const rol = p && /^rol:/.test(String(p.proprietar)) ? p.proprietar.slice(4) : null;
          const r = rol ? stare.idx.element(`rol:${rol}`) : null;
          return r && r.campuri.areAgent ? { element: r.cheie, rol, nume: r.campuri.personaj || r.titlu } : { element: org().cheie, rol: null, nume: 'Sesiunea' };
        },
      };
    }

    // O hotărâre: textul, cine și ziua; la apăsare, vorbele, discuția și ce a schimbat.
    const deschiseHot = new Set();
    window.addEventListener('hashchange', () => deschiseHot.clear());
    function hotarare(x, cheie, fel, toate) {
      const li = h('li', {});
      const pre = prenume(x.numeOm) || null;
      const inlDe = x.inlocuitaDe ? (toate || []).find((y) => y.id === x.inlocuitaDe) : null;
      const inl = x.inlocuieste ? (toate || []).find((y) => y.id === x.inlocuieste) : null;
      const btn = h('button', { clasa: 'nota', type: 'button', 'aria-expanded': String(deschiseHot.has(cheie)) },
        fel ? h('span', { clasa: 'ce urcat' }, ic('flag'), 'hotărâre') : null,
        h('span', { clasa: 'text' }, x.titlu, x.inlocuitaDe ? h('span', { clasa: 'iesit', text: `înlocuită${inlDe && inlDe.data ? ` pe ${zi(inlDe.data)}` : ''}` }) : x.retrasa ? h('span', { clasa: 'iesit', text: 'retrasă' }) : null),
        h('span', { clasa: 'semne' },
          h('span', { clasa: 'ps om', tabindex: '0', 'data-tip': `Hotărâtă de ${pre || 'un om'}: vorbele sunt în discuție.`, 'aria-label': `hotărâtă de ${pre || 'un om'}` }, ic('user'), pre ? h('span', { clasa: 'nume-om', text: pre }) : null),
          x.data ? h('span', { clasa: 'ps data', tabindex: '0', 'data-tip': `Hotărâtă pe ${zi(x.data)}.`, text: zi(x.data) }) : null));
      const corp = () => h('div', { clasa: 'nota-in' },
        x.discutia && (x.discutia.titlu || x.discutia.zi) ? h('p', { clasa: 'de-unde' }, ic('message-circle'), h('span', { text: radacina.LogicaMemoriei.fp(LO.mare(`din discuția ${x.discutia.titlu ? `„${x.discutia.titlu}”` : ''}${x.discutia.zi ? `, ${zi(x.discutia.zi)}` : ''}`)) })) : null,
        x.vorbe ? h('p', { clasa: 'vorbe' }, h('span', { clasa: 'cine', text: `${pre || 'Omul'} a spus:` }), h('q', { text: x.vorbe })) : null,
        x.ceASchimbat ? h('p', { clasa: 'de-unde' }, ic('workflow'), h('span', { text: `Ce a schimbat: ${x.ceASchimbat}` })) : null,
        inl ? h('p', { clasa: 'inlocuit' }, 'A înlocuit: ', h('q', { text: inl.titlu }), `${inl.numeOm || inl.data ? ` (${[prenume(inl.numeOm), inl.data ? zi(inl.data) : null].filter(Boolean).join(', ')})` : ''}.`) : null,
        inlDe ? h('p', { clasa: 'inlocuit' }, 'Înlocuită de: ', h('q', { text: inlDe.titlu }), '.') : null,
        h('details', { clasa: 'lacerere' }, h('summary', { text: 'Pentru verificare' }), h('div', { text: `memorie/decizii/${x.id}.md${x.hotaratDe ? ` · ${x.hotaratDe}` : ''}` })));
      btn.addEventListener('click', () => { const a = deschiseHot.has(cheie); if (a) { deschiseHot.delete(cheie); const c = li.querySelector('.nota-in'); if (c) c.remove(); } else { deschiseHot.add(cheie); li.appendChild(corp()); } btn.setAttribute('aria-expanded', String(!a)); });
      li.appendChild(btn);
      if (deschiseHot.has(cheie)) li.appendChild(corp());
      return li;
    }

    // ---------- 1. pagina organizației ----------

    function rezumat() { return stare.inst.memorieOrganizatie; }
    function ceStie() {
      const rez = rezumat();
      if (!rez) return null;
      const x = memoria();
      const noapte = x.date && x.date.nopti[0];
      return LC.rand({ cheie: 'ce-stie', titlu: 'Ce știe organizația', iconita: 'lightbulb', rezumat: LO.rezumatCeStie(rez, azi()),
        corp: () => (LO.gol(rez) ? [h('p', { text: `Nimic învățat încă. ${numeOrg()} învață din discuțiile voastre: ce se hotărăște, ce se află despre clienți, produse, cine ce face. founderOS le pune în ordine în fiecare noapte.` }),
          h('a', { clasa: 'deschide mare', href: '#/organizatia/memorie' }, 'Vezi ce va ști aici', ic('chevron-right'))]
          : [h('p', { text: LO.frazaCeStie(rez) }),
            noapte ? [strat('moon', `${LO.mare(LO.eticheta(noapte.data, azi()))} a reținut`),
              h('ul', { clasa: 'titluri scurt' }, noapte.miscari.slice(0, 3).map((m) => h('li', {}, h('span', { clasa: `ce ${m.fel[0] === 'adaugat' ? 'adaugat' : m.ce === 'observatie' ? 'inlocuit' : ''}`, text: CE_SCURT(m) }), h('span', { text: textMiscare(m) }))))] : null,
            h('a', { clasa: 'deschide mare', href: '#/organizatia/memorie' }, `Vezi tot ce știe ${numeOrg()}`, ic('chevron-right'))]) });
    }
    const CE_SCURT = (m) => (m.ce === 'hotarare' ? 'hotărâre' : m.ce === 'observatie' ? 'observație' : m.ce === 'nota-discutiei' ? 'nota discuției' : ((radacina.LogicaMemoriei.MISCARI[m.fel[0]] || [m.fel[0]])[0]));
    function textMiscare(m) {
      if (m.ce === 'observatie' && m.fel.includes('contrazicere')) {
        const o = stare.idx.element(`observatie:${m.observatie}`);
        const v = o ? o.campuri.vorbe : [];
        return v.length ? `${LO.cineASpus(v)} au spus altceva despre „${m.subiect}”.` : m.text;
      }
      return m.ce === 'fapt' && m.nota ? m.nota.text : m.text;
    }

    function oamenii() {
      const l = membri();
      const resp = rezumat() && rezumat().responsabil;
      const roluri = stare.idx.toate('rol');
      const ce = (id) => {
        if (resp === `om:${id}`) return 'răspunde de organizație';
        const r = roluri.filter((x) => (x.campuri.titulari || []).includes(id));
        return r.length ? `rolul ${r.map((x) => x.campuri.functie || x.titlu).join(', ')}` : 'membru';
      };
      return LC.rand({ cheie: 'oameni', titlu: 'Oamenii', iconita: 'users',
        rezumat: [LO.cate(l.length, 'un om', 'oameni'), resp && numeOm(resp) ? `${prenume(numeOm(resp))} răspunde de organizație` : null].filter(Boolean).join(' · '),
        corp: () => h('ul', { clasa: 'titluri' }, l.map((a) => h('li', {}, h('span', { clasa: 'org-cap-mic' }, avatar(a.ref), h('span', { text: a.nume })), h('span', { clasa: 'cand-mic', text: ce(a.id) })))) });
    }
    function nivelul() {
      const n = stare.inst.loc.nivel;
      return LC.rand({ cheie: 'nivel', titlu: 'Nivelul', iconita: 'list-checks', rezumat: `Nivelul ${n.numar}, ${n.nume}`,
        corp: () => h('p', { clasa: 'mic', text: 'Nivelul îl socotește programul din ce există în organizație; nu se scrie nicăieri.' }) });
    }
    // Somnul locului (2.13.0): al programului, nu al unui agent; un rând liniștit, sub rânduri.
    function randulSomnului() {
      const s = radacina.LogicaMemoriei.somnulLocului(stare.inst);
      return s ? h('p', { clasa: 'linie-linistita somnul-locului' }, ic('moon'), h('span', {}, `${s.text} `, h('span', { clasa: s.rau ? 'stare rau' : 'cand-mic', text: s.ultima }))) : null;
    }
    // 2.22.0 (nivelul 2, macheta 1B): `x.dupaCap` (promisiunea de valoare, mare, sus), `x.inainte` (rândurile de dinaintea
    // celor ale memoriei: profilurile clienților) și `x.nivel` (rândul „Nivelul”, cu pașii instalării), din `nivelul-2.js`
    function paginaOrganizatiei(x = {}) {
      return [
        h('span', { clasa: 'fel-element sus', text: 'organizația' }),
        h('div', { clasa: 'cap-cu-avatar' }, sigla('mare'), h('h1', { text: numeOrg() })),
        x.dupaCap || null,
        LC.randuri([...(x.inainte || []), ceStie(), oamenii(), x.nivel || nivelul()]),
        randulSomnului(),
      ];
    }

    // ---------- 2. pagina memoriei organizației ----------

    // `subiect`: o pagină a cunoașterii de deschis (din rândul „pagina e veche”, „Deschide-o”), o dată la intrare
    const odata = new Set();
    window.addEventListener('hashchange', () => odata.clear());
    function paginaMemoriei(subiect) {
      if (subiect && !odata.has(location.hash)) deschisePagini.add(`pagina|${subiect}`);
      const rez = rezumat();
      const x = memoria();
      const m = x.date;
      const nou = LO.gol(rez);
      const corp = (f) => () => (m ? f(m) : x.eroare ? h('p', { clasa: 'atentie-text', text: x.eroare }) : citesc());
      const r = rolOrg(m ? m.cunoastere : []);
      const resp = rez && rez.responsabil ? numeOm(rez.responsabil) : null;
      const respT = resp ? `${prenume(resp)}, ${/a$/i.test(prenume(resp)) ? 'responsabila' : 'responsabilul'} organizației` : 'responsabilul organizației';

      const deCurand = LC.rand({ cheie: 'de-curand', titlu: 'Învățat de curând', iconita: 'moon', rezumat: LO.rezumatInvatat(rez, azi()),
        corp: corp((mm) => (!mm.nopti.length ? golMic(`Nimic încă. După prima noapte în care ați lucrat în ${numeOrg()}, aici vezi ce a reținut organizația din ziua de dinainte: fapte noi, hotărâri, observații.`, 'moon')
          : [mm.nopti.map((n) => [h('div', { clasa: 'noapte-t' }, LO.mare(LO.eticheta(n.data, azi())), h('span', { clasa: 'cand-mic', text: LO.cate(n.miscari.length, 'un lucru', 'lucruri') })),
            h('ul', { clasa: 'note' }, n.miscari.map((y, i) => miscare(r, y, n.data, i, mm)))]),
          intro('Ce e mai vechi stă pe paginile de mai jos.')])) });
      const regulament = LC.rand({ cheie: 'regulament', titlu: 'Regulamentul', iconita: 'shield-check',
        rezumat: LO.rezumatRegulament(rez && rez.regulament, azi(), rez && rez.regulament.schimbatDe ? numeOm(rez.regulament.schimbatDe) : null, resp),
        corp: corp((mm) => (!mm.regulament.text || !mm.regulament.text.trim() ? golMic(`Gol. Regulamentul e o pagină cu regulile care obligă pe toți. Îl scrie ${respT}, vorbind cu asistentul; până atunci nu obligă nimic.`, 'shield-check')
          : [intro(`Obligă pe toți, oameni și asistenți. Îl schimbă doar ${respT}, în discuție; somnul nu scrie aici.`),
            mm.regulament.peste ? h('p', { clasa: 'linie-linistita sus' }, ic('triangle-alert'), h('span', { text: `Trece de o pagină (${LO.mii(mm.regulament.caractere)} de caractere): la pornire se încarcă tăiat. Se scurtează doar cu vorba responsabilului.` })) : null,
            h('div', { clasa: 'regulament formatat' }, P.formatat(mm.regulament.text))])) });
      const hotararile = LC.rand({ cheie: 'hotarari', titlu: 'Hotărârile', iconita: 'flag',
        rezumat: LO.rezumatHotarari(rez && rez.hotarari, azi(), rez && rez.hotarari.ultima && rez.hotarari.ultima.de ? numeOm(rez.hotarari.ultima.de) : null),
        corp: corp((mm) => (!mm.hotarari.length ? golMic('Niciuna încă. Când cineva hotărăște ceva într-o discuție, aici rămân vorbele lui, cu data și ce a schimbat.', 'flag')
          : [intro('Istoria: cine ce a hotărât, cu vorbele lui. Nu se rescriu; regula de azi stă în regulament și în standarde.'),
            h('ul', { clasa: 'note' }, mm.hotarari.map((y) => hotarare(y, `hot|${y.id}`, null, mm.hotarari)))])) });
      const vechi = rez ? rez.cunoastere.vechi : 0;
      const cunoasterea = LC.rand({ cheie: 'cunoastere', titlu: 'Cunoașterea', iconita: 'book-open', rezumat: LO.rezumatCunoastere(rez && rez.cunoastere),
        semn: vechi ? h('span', { clasa: 'stare cere', tabindex: '0', 'data-tip': vechi === 1 ? 'O pagină are termenul trecut: proprietarul ei a primit un rând dimineața.' : `${vechi} pagini au termenul trecut: proprietarii lor au primit un rând dimineața.`, text: vechi === 1 ? 'una veche' : `${vechi} vechi` }) : null,
        corp: corp((mm) => (!mm.cunoastere.length ? golMic(`Nicio pagină încă. Ce află asistenții despre ${numeOrg()} (clienții, produsele, cine ce face) se așază aici pe subiecte. Fiecare pagină are un proprietar și un termen până la care se verifică.`, 'book-open')
          : [h('p', { clasa: 'intro' }, 'Fapte despre organizație, o pagină pe subiect. Le scriu asistenții și somnul, fiecare cu sursa lui; nu obligă pe nimeni. Fiecare pagină are un proprietar, care o ține la zi. ', PM().legenda({ personal: false })),
            h('div', { clasa: 'teme' }, mm.cunoastere.map((p) => paginaCunoasterii(r, p)))])) });
      const standarde = LC.rand({ cheie: 'standarde', titlu: 'Standardele proceselor', iconita: 'workflow', rezumat: LO.rezumatStandarde(rez && rez.standarde, azi()),
        corp: corp((mm) => (!mm.standarde.length ? golMic('Niciun proces încă. Standardele apar odată cu procesele din Sistemul Operațional: ce e propriu fiecăruia, ținut de responsabilul lui.', 'workflow')
          : [intro('Ce e propriu fiecărui proces. Le schimbă responsabilul procesului, de față cu asistentul; restul oamenilor scriu observații.'),
            h('ul', { clasa: 'titluri carti' }, mm.standarde.map((s) => {
              const obs = stare.idx.toate('observatie').filter((o) => o.stare !== 'inchisa' && o.campuri.despre === `proces:${s.proces}`);
              return h('li', {},
                h('span', { clasa: 'st' }, h('b', { text: s.titlu }), h('span', { clasa: 'sub', text: [s.areStandard ? LO.cate(s.reguli, 'o regulă', 'reguli') : 'fără standard încă', s.numeResponsabil ? `răspunde ${prenume(s.numeResponsabil)}` : null].filter(Boolean).join(' · ') })),
                h('span', { clasa: 'dr' }, obs.length ? h('span', { clasa: 'stare cere', tabindex: '0', 'data-tip': obs.length === 1 ? `O observație deschisă: „${obs[0].titlu}”.` : `${obs.length} observații deschise despre proces.`, text: obs.length === 1 ? 'o observație' : `${obs.length} observații` }) : null,
                  s.schimbatLa ? h('span', { clasa: 'cand-mic', text: `schimbat pe ${zi(s.schimbatLa)}` }) : null,
                  stare.idx.element(`proces:${s.proces}`) ? h('a', { href: `#/proces/${s.proces}`, text: 'Deschide' }) : null));
            }))])) });
      // deschisă la o pagină anume: rândul „Cunoașterea” desfăcut, cu pagina în ecran
      if (subiect && !cunoasterea.open && !odata.has(location.hash) && m) {
        odata.add(location.hash);
        cunoasterea.open = true;
        setTimeout(() => { const t = document.querySelector(`details.tema[data-pagina="${subiect}"]`); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' }); }, 50);
      }
      return [
        inapoi('#/organizatia', numeOrg()),
        h('span', { clasa: 'fel-element sus', text: 'memoria organizației' }),
        h('div', { clasa: 'cap-cu-avatar' }, sigla(), h('h1', { text: `Ce știe ${numeOrg()}` })),
        h('p', { clasa: 'fraza', text: nou ? `Aici va fi tot ce învață ${numeOrg()} din lucrul vostru. Faptele le pune în ordine somnul, noaptea; regulile le schimbă doar oamenii.` : 'Ce a învățat organizația din lucrul oamenilor și al asistenților. Faptele le pune în ordine somnul, în fiecare noapte; regulile le schimbă doar oamenii, în discuție.' }),
        LC.randuri([deCurand, regulament, hotararile, cunoasterea, standarde]),
        h('p', { clasa: 'linie-linistita' }, ic('notebook-pen'), h('span', {}, 'Ce ar trebui schimbat stă în ', h('a', { href: '#/jurnal', text: 'Jurnalul Operațional' }), '.')),
      ];
    }

    // Un rând din „Învățat de curând”: un fapt (nota, cu semnele), o hotărâre, o observație, nota unei discuții.
    function miscare(r, m, data, i, mm) {
      if (m.ce === 'fapt' && m.nota) {
        const p = mm.cunoastere.find((x) => x.subiect === (m.pagina || m.nota.pagina));
        const li = PM().nota(r, { ...m.nota }, `noapte|${data}|${m.nota.nume || i}`, { fel: m.fel, data });
        const t = li.querySelector('.nota > .text');
        if (t && p) t.appendChild(h('span', { clasa: 'iesit', text: `pe pagina „${p.titlu}”` }));
        return li;
      }
      if (m.ce === 'hotarare') { const x = mm.hotarari.find((y) => y.id === m.hotarare); if (x) return hotarare(x, `noapte|${data}|h|${x.id}`, 'hotarare', mm.hotarari); }
      if (m.ce === 'observatie') {
        const o = stare.idx.element(`observatie:${m.observatie}`);
        const resp = o && o.campuri.seOcupa.length ? prenume(numeOm(o.campuri.seOcupa[0])) : null;
        const iesit = !o ? null : o.stare === 'inchisa' ? `Închisă de ${prenume(L.numeActor(stare.idx, o.campuri.inchisaDe))}${o.campuri.alegere ? `: „${o.campuri.alegere}”` : ''}.`
          : m.fel.includes('contrazicere') ? `Rămân amândouă; observația e la ${resp || 'responsabil'}, să o închidă cu un cuvânt.` : null;
        return h('li', {}, h('div', { clasa: 'nota' }, h('span', { clasa: 'ce inlocuit' }, ic('lightbulb'), 'observație'),
          h('span', { clasa: 'text' }, textMiscare(m), iesit ? h('span', { clasa: 'iesit', text: iesit }) : null),
          o ? h('a', { href: `#/observatie/${o.id}`, clasa: 'cand-mic' }, 'În Jurnal') : null));
      }
      return h('li', {}, h('div', { clasa: 'nota' }, h('span', { clasa: 'ce' }, ic('message-square'), 'nota discuției'),
        h('span', { clasa: 'text' }, m.text, h('span', { clasa: 'iesit', text: 'Discuția n-avea notă; a scris-o somnul.' }))));
    }

    // O pagină a cunoașterii: un rând cu titlul, proprietarul, câte fapte și „veche”; desfăcută, antetul și notele.
    const deschisePagini = new Set();
    window.addEventListener('hashchange', () => { if (!/^#\/organizatia\/memorie/.test(location.hash)) deschisePagini.clear(); });
    function paginaCunoasterii(r, p) {
      const cheie = `pagina|${p.subiect}`;
      const rol = p.proprietar && /^rol:/.test(p.proprietar) ? stare.idx.element(p.proprietar) : null;
      const numeRol = rol ? rol.campuri.functie || rol.titlu : null;
      const cine = rol ? `rolul ${numeRol}` : p.numeProprietar || 'nescris';
      const lista = radacina.LogicaMemoriei.ordoneaza(p.note, 'intarite');
      return h('details', { clasa: 'tema', 'data-pagina': p.subiect, open: deschisePagini.has(cheie), latoggle: (ev) => { if (ev.currentTarget.open) deschisePagini.add(cheie); else deschisePagini.delete(cheie); } },
        h('summary', {},
          h('span', { clasa: 'st' }, h('b', { text: p.titlu }), h('span', { clasa: 'sub', text: LO.subPagina(p, numeRol, azi()) })),
          h('span', { clasa: 'dr' }, p.veche ? h('span', { clasa: 'stare rau', tabindex: '0', 'data-tip': `Trebuia verificată${p.termen ? ` până pe ${zi(p.termen)}` : ''}: proprietarul ei, ${cine}, a primit un rând dimineața. Faptele ei se folosesc mai departe, cu grijă.`, text: 'veche' })
            : p.verificatLa ? h('span', { clasa: 'c', text: `verificată pe ${zi(p.verificatLa)}` }) : null),
          ic('chevron-right', 'sageata')),
        h('div', { clasa: 'antet-pagina' },
          h('span', {}, 'Proprietar: ', h('b', { text: cine }), rol && p.numeProprietar ? ` (${prenume(p.numeProprietar)})` : ''),
          h('span', {}, 'Se verifică ', h('b', { text: LO.seVerifica(p.seVerifica) })),
          p.veche ? h('span', { clasa: 'veche-t', text: radacina.LogicaMemoriei.fp(`Verificată pe ${zi(p.verificatLa)}; termenul a trecut${p.termen ? ` pe ${zi(p.termen)}` : ''}`) })
            : p.verificatLa ? h('span', { text: `verificată pe ${zi(p.verificatLa)}${p.verificatDe ? `, de ${prenume(numeOm(p.verificatDe))}` : ''}` }) : null),
        lista.length ? h('ul', { clasa: 'note' }, lista.map((n) => PM().nota(r, n, `pag|${n.nume || n.text}`))) : golMic('Nicio notă pe pagină.', 'book-open'));
    }

    // ---------- 3. două vorbe diferite: o cerere mare sau un rând ----------

    const amandoua = (alegeri) => (alegeri || []).find((a) => /^amândouă/i.test(a)) || null;
    // De la cine vine: agentul care le-a auzit (al rolului), altfel somnul locului (al programului).
    function deLa(o) {
      const de = o ? String(o.campuri.de || '') : '';
      const r = /^rol:/.test(de) ? stare.idx.element(de) : null;
      return r ? { nume: r.campuri.personaj || r.titlu, rol: r.campuri.functie || r.titlu, ref: de } : { nume: 'Somnul locului', rol: null, ref: null };
    }
    // Despre ce e, pe limba omului: „procesul „Producția””.
    const ARTICULAT = { proces: 'procesul', subproces: 'subprocesul', activitate: 'activitatea', macroproces: 'macroprocesul', caz: 'cazul', proiect: 'proiectul', livrabil: 'livrabilul', strategie: 'strategia', rol: 'rolul' };
    function despre(o) {
      const d = o && o.campuri.despre ? stare.idx.element(o.campuri.despre) : null;
      return d ? `${ARTICULAT[d.tip] || L.TIPURI[d.tip]} „${d.tip === 'rol' ? d.campuri.functie || d.titlu : d.titlu}”` : o && o.campuri.despre ? o.campuri.despre : 'organizația';
    }
    // Vorbele și recomandarea: din rândul de dimineață (`r`) sau din observație (`o`), aceleași.
    function vorbeDoua(vorbe, ales) {
      const am = ales && /^amândouă/i.test(ales);
      return h('div', { clasa: 'vorbe-doua' }, vorbe.map((v) => {
        const disc = null;
        const ref = String(v.om).startsWith('om:') ? v.om : `om:${v.om}`;
        return h('p', { clasa: `vorba-om${ales && (am || String(ales).includes(prenume(v.nume))) ? ' aleasa' : ''}` },
          h('span', { clasa: 'cine' }, avatarMic(ref), h('b', { text: prenume(v.nume) }), disc),
          h('q', { text: v.text }));
      }));
    }
    const avatarMic = (ref) => { const a = avatar(ref); if (a) { a.classList.add('mic-a'); a.removeAttribute('tabindex'); } return a; };
    function recomandare(de, rec, motiv) {
      if (!rec) return null;
      const m = LO.motivul(motiv);
      return h('p', { clasa: 'recomanda' }, ic('sparkles'), h('span', {}, `${LO.mare(de.nume)} recomandă: `, h('b', { text: rec }), m ? `. ${LO.mare(m)}${/[.!?]$/.test(m) ? '' : '.'}` : '.'));
    }
    // Alegerile, cu recomandarea întâi; după un clic, rândul „Închis”, cu „Anulează” cât operația n-a plecat.
    // `inchide(alegere, laPlecare)` → promisiunea operației.
    function alegeriContra({ cheie, alegeri, rec, vorbe, mare: eMare, maiTarziu, inchide, titlu }) {
      const st = stareaRandului(cheie);
      if (st) return h('p', { clasa: 'inchis-linie' }, ic('circle-check'), h('b', { text: 'Închis.' }), h('span', { text: st }), anulare(cheie));
      const alege = (a) => () => amana(cheie, LO.textInchis(a, vorbe, amandoua(alegeri)), (laPlecare) => inchide(a, laPlecare), (ok) => { if (ok) spune(`Închis: „${a}”.`); }, titlu);
      return h('div', { clasa: 'alegeri-contra' },
        LO.alegeri(alegeri, rec).map((x) => h('button', { clasa: `buton${x.recomandata ? '' : ' linie'}${eMare ? ' mare' : ''}`, type: 'button', 'data-tip': x.recomandata ? 'Recomandarea asistentului.' : null, laclick: alege(x.alegere) },
          x.recomandata ? ic('check') : null, h('span', { text: x.text }))),
        maiTarziu ? h('button', { clasa: 'buton text', type: 'button', text: 'Mai târziu', laclick: maiTarziu }) : null);
    }
    // Rândul de dimineață al unei contraziceri (`dimineata.raspunde`), ca cerere mare sau ca rând.
    function inchideRand(r) { return (a, laPlecare) => scrieOp('dimineata.raspunde', { cheie: r.cheie, alegere: a }, laPlecare); }
    function contraCerere(r, { maiTarziu } = {}) {
      const o = stare.idx.element(`observatie:${r.observatie}`);
      const de = deLa(o);
      const ales = stareaRandului(r.cheie) ? null : null;
      return h('section', { clasa: 'cerere', 'data-rand': '' },
        h('div', { clasa: 'de-la' }, de.ref ? avatar(de.ref) : h('span', { clasa: 'avatar agent', 'aria-hidden': 'true', text: 'S' }), h('span', {}, h('b', { text: de.nume }), de.rol ? ` · asistentul rolului ${de.rol} · două vorbe diferite` : ' · două vorbe diferite')),
        h('h1', { clasa: 'contra-h', text: LO.mare(r.titlu || (o && o.titlu) || 'Două vorbe diferite') }),
        vorbeDoua(r.vorbe, ales), stareaRandului(r.cheie) ? null : recomandare(de, r.recomandare, r.motiv),
        alegeriContra({ cheie: r.cheie, alegeri: r.alegeri, rec: r.recomandare, vorbe: r.vorbe, mare: true, maiTarziu, inchide: inchideRand(r), titlu: LO.mare(r.titlu || 'Două vorbe diferite') }));
    }
    function contraRandUI({ cheie, titlu, o, vorbe, alegeri, rec, motiv, inchide, al }) {
      const de = deLa(o);
      const inchis = stareaRandului(cheie);
      return h('div', { clasa: 'contra', 'data-rand': '' },
        h('div', { clasa: 'contra-cap' }, h('span', { clasa: 'tip-element' }, ic('git-branch')),
          h('div', {}, h('b', { text: LO.mare(titlu) }), h('span', { clasa: 'sub', text: [`Două vorbe diferite${de.ref ? `, spuse lui ${de.nume}` : ''}`, `${despre(o)}${al ? `, de care ${al}` : ''}`, o && o.campuri.la ? `din ${zi(o.campuri.la)}` : null].filter(Boolean).join(' · ') })),
          inchis ? h('span', { clasa: 'stare ok', text: 'închisă' }) : null),
        vorbeDoua(vorbe, null), inchis ? null : recomandare(de, rec, motiv),
        alegeriContra({ cheie, alegeri, rec, vorbe, mare: false, inchide, titlu: LO.mare(titlu) }));
    }
    const contraRand = (r) => contraRandUI({ cheie: r.cheie, titlu: r.titlu || 'Două vorbe diferite', o: stare.idx.element(`observatie:${r.observatie}`), vorbe: r.vorbe, alegeri: r.alegeri, rec: r.recomandare, motiv: r.motiv, inchide: inchideRand(r), al: 'răspunzi tu' });

    // ---------- rândurile verificării și ce are omul de aflat ----------

    const ICONITA_RAND = { 'pagina-veche': 'book-open', 'nota-de-reverificat': 'refresh-cw', 'regulament-si-hotarare': 'shield-check', 'regulament-lung': 'shield-check', 'note-care-se-contrazic': 'git-branch', 'pagina-negasita': 'search', 'observatie-veche': 'clock', 'pornire-peste-margine': 'triangle-alert' };
    function randUnCuvant(r) {
      const st = stareaRandului(r.cheie);
      const titlu = r.fel === 'pagina-veche' ? `Pagina „${r.titluPagina || r.pagina}” e veche.` : r.text;
      const fa = (a) => () => amana(r.cheie, a === 'E tot așa' && r.fel === 'pagina-veche' ? 'Termenul paginii se reînnoiește, cu vorba ta.' : a === 'E tot așa' ? 'Nota e întărită, cu vorba ta.' : a === 'Nu mai e așa' ? 'Nota e retrasă; ce e acum spui într-o discuție.' : 'Văzut.',
        (laPlecare) => scrieOp('dimineata.raspunde', { cheie: r.cheie, alegere: a }, laPlecare), null, titlu);
      // al cui e: rolul proprietar, cu numele lui din model (rândul programului îl numește cu id-ul)
      const rol = r.proprietar && /^rol:/.test(r.proprietar) ? stare.idx.element(r.proprietar) : null;
      const alCui = rol ? ` E a rolului tău, ${rol.campuri.functie || rol.titlu}.` : r.proprietar ? ' E a ta.' : '';
      const sub = r.fel === 'pagina-veche' ? `${radacina.LogicaMemoriei.fp(`Trebuia verificată${r.termen ? ` până pe ${zi(r.termen)}` : ''}`)}${alCui}` : String(r.detaliu || '').replace(/ E a ta, prin rolul [a-z0-9-]+\.$/, alCui);
      return h('li', { 'data-rand': '' },
        h('div', { clasa: 'rand' }, h('span', { clasa: `tip-element ${st ? 'bun' : 'atentie'}` }, ic(st ? 'check' : ICONITA_RAND[r.fel] || 'lightbulb')),
          h('div', {}, h('span', { clasa: 't', text: titlu }), h('span', { clasa: 'sub', text: st || sub || '' }))),
        st ? anulare(r.cheie)
          : h('span', { clasa: 'alegeri-mici' }, r.alegeri.map((a, i) => {
            if (r.fel === 'pagina-veche' && a === 'Nu mai e așa') return h('a', { clasa: 'buton text mic', href: `#/organizatia/memorie/${r.pagina}` }, 'Deschide-o');
            return h('button', { clasa: i === 0 ? 'buton linie mic' : 'buton text mic', type: 'button', laclick: fa(a) }, i === 0 && a !== 'am văzut' ? ic('check') : null, h('span', { text: LO.mare(a) }));
          })));
    }
    // „Se închid cu un cuvânt”: contrazicerile care nu sunt cererea mare și constatările verificării.
    function sectiuneUnCuvant({ contraziceri = [], randuri = [], adunate = [], cuCererea = null } = {}) {
      // închise acum, din pagină, care nu mai vin după recitire: rămâne linia „Închis”, cât omul stă aici
      const sunt = new Set([...contraziceri, ...randuri, ...(cuCererea ? [cuCererea] : [])].map((r) => r.cheie));
      const facute = [...ui.facute.keys()].filter((k) => !sunt.has(k) && !/^(jurnal|tin|adunat)\|/.test(k) && ui.titluri.has(k));
      if (!contraziceri.length && !randuri.length && !adunate.length && !facute.length) return null;
      return h('section', { clasa: 'sect-mem' },
        h('h2', {}, ic('lightbulb'), 'Se închid cu un cuvânt'),
        h('p', { clasa: 'mic', text: 'Din memoria organizației și din verificarea ei săptămânală. Ce nu închizi azi rămâne aici, tot un rând.' }),
        facute.map((k) => h('p', { clasa: 'inchis-linie' }, ic('circle-check'), h('b', { text: 'Închis.' }), h('span', { text: `${radacina.LogicaMemoriei.fp(ui.titluri.get(k))} ${ui.facute.get(k)}` }))),
        contraziceri.map(contraRand),
        randuri.length ? h('ul', { clasa: 'randuri un-cuvant', style: contraziceri.length ? 'margin-top:var(--s-3)' : null }, randuri.map(randUnCuvant)) : null,
        adunate.map(randAdunat));
    }
    const deschiseAdunate = new Set();
    function randAdunat(a) {
      const k = `adunat|${a.organizatie}`;
      const vazut = a.randuri.filter((r) => r.alegeri.length === 1);
      return h('div', { clasa: 'adunat', 'data-rand': '' },
        h('div', {}, h('b', { text: a.text }), h('span', { clasa: 'sub', text: 'Nu se mai arată rând cu rând.' })),
        h('span', { clasa: 'alegeri-mici' },
          vazut.length === a.randuri.length && !stareaRandului(k) ? h('button', { clasa: 'buton text mic', type: 'button', text: 'Am văzut toate', laclick: () => amana(k, 'Văzute.', (lp) => scrieOp('dimineata.raspunde', { cheie: 'toate', alegere: 'am văzut' }, lp)) }) : anulare(k),
          h('button', { clasa: 'buton text mic', type: 'button', 'aria-expanded': String(deschiseAdunate.has(k)), text: deschiseAdunate.has(k) ? 'Ascunde-le' : 'Vezi-le', laclick: () => { if (deschiseAdunate.has(k)) deschiseAdunate.delete(k); else deschiseAdunate.add(k); A.randeaza(); } })),
        deschiseAdunate.has(k) ? h('ul', { clasa: 'randuri un-cuvant', style: 'flex-basis:100%' }, a.randuri.filter((r) => r.fel !== 'contrazicere').map(randUnCuvant)) : null,
        deschiseAdunate.has(k) ? a.randuri.filter((r) => r.fel === 'contrazicere').map(contraRand) : null);
    }
    // Ce are omul de aflat: o linie liniștită, cu „Am văzut”.
    function deAflat(randuri) {
      return (randuri || []).map((r) => {
        const st = stareaRandului(r.cheie);
        return h('p', { clasa: 'linie-linistita', 'data-rand': '' }, ic('history'), h('span', {}, r.text, ' ',
          st ? [h('span', { clasa: 'mic', text: st }), ' ', anulare(r.cheie)] : h('button', { clasa: 'buton text mic', type: 'button', text: 'Am văzut', laclick: () => amana(r.cheie, 'Văzut.', (lp) => scrieOp('dimineata.raspunde', { cheie: r.cheie, alegere: 'am văzut' }, lp)) })));
      });
    }

    // ---------- 4. Jurnalul Operațional: „Se închid cu un cuvânt”, sus ----------

    // Observațiile deschise cu alegeri, din instantaneu; se închid cu `observatie.alege` (oricine le vede; de regulă
    // responsabilul, dimineața sau la sesiunea de Jurnal). → { sectiune, chei }
    function grupJurnal(deschise) {
      const cuAlegeri = deschise.filter((o) => (o.campuri.alegeri || []).length >= 2);
      const inchiseAcum = [...ui.facute.keys(), ...ui.amanate.keys()].filter((k) => /^jurnal\|/.test(k));
      if (!cuAlegeri.length && !inchiseAcum.length) return { sectiune: null, chei: [] };
      const eu = `om:${stare.inst.om.id}`;
      const randuri = cuAlegeri.map((o) => {
        const c = o.campuri;
        const resp = c.seOcupa.includes(eu) ? 'răspunzi tu' : c.seOcupa.length ? `răspunde ${prenume(numeOm(c.seOcupa[0]))}` : null;
        return contraRandUI({ cheie: `jurnal|${o.id}`, titlu: o.titlu, o, vorbe: c.vorbe, alegeri: c.alegeri, rec: c.recomandare, motiv: c.motiv, al: resp,
          inchide: (a, lp) => scrieOp('observatie.alege', { id: o.id, versiune: o.versiune, alegere: a }, lp) });
      });
      // închise acum, din pagină: rândul „Închis”, cât omul stă aici
      const facute = inchiseAcum.filter((k) => !cuAlegeri.some((o) => `jurnal|${o.id}` === k)).map((k) => h('p', { clasa: 'inchis-linie' }, ic('circle-check'), h('b', { text: 'Închis.' }), h('span', { text: `${ui.titluri.has(k) ? `${radacina.LogicaMemoriei.fp(ui.titluri.get(k))} ` : ''}${stareaRandului(k) || ''}` })));
      return {
        chei: cuAlegeri.map((o) => o.cheie),
        sectiune: [h('div', { clasa: 'subgrup-t' }, 'Se închid cu un cuvânt', h('span', { clasa: 'cand-mic', text: cuAlegeri.length ? `${cuAlegeri.length === 1 ? 'una' : cuAlegeri.length} · întâi la sesiunea de Jurnal` : 'nimic' })), randuri, facute],
      };
    }

    // ---------- 5. „Țin de <organizație>”, în locul personal ----------

    function tinDe(asistent) {
      const x = dimineata();
      const d = x.date;
      if (!d || !d.tinDe) return null;
      const orgs = LO.tinDe(d.tinDe, ui.alese);
      // ce s-a ales acum, din pagină, nu mai vine după recitire: rămâne rândul „Dus” sau „Închis”, cât omul stă aici
      const alese = Object.values(ui.aleseInfo);
      for (const i of alese) if (!orgs.some((o) => o.id === i.o.id)) orgs.push({ id: i.o.id, nume: i.o.nume, peCalculator: i.o.peCalculator, noi: [], deAles: [], vechi: [], vechiNehotarate: [], adunat: null });
      if (!orgs.length) return null;
      return orgs.map((o) => sectiuneTinDe({ ...o, facute: alese.filter((i) => i.o.id === o.id && !o.noi.some((y) => y.nume === i.x.nume) && !o.vechi.some((y) => y.nume === i.x.nume)).map((i) => i.x) }, asistent));
    }
    function alegeTinDe(lucruri, ce, intrare, o) {
      const k = `tin|${ce}|${lucruri.map((x) => x.nume).join(',')}`;
      lucruri.forEach((x) => { ui.alese[x.nume] = ce; ui.aleseInfo[x.nume] = { x, o: { id: o.id, nume: o.nume, peCalculator: o.peCalculator } }; });
      amana(k, ce === 'du' ? `Dus în ${o.nume}.` : 'Închis: rămâne doar al tău.', (lp) => scrieOp(ce === 'du' ? 'tinde.du' : 'tinde.inchide', intrare, lp), (ok) => {
        if (!ok) lucruri.forEach((x) => { delete ui.alese[x.nume]; delete ui.aleseInfo[x.nume]; });
        else spune(ce === 'du' ? `${lucruri.length === 1 ? 'Un lucru e' : `${lucruri.length} lucruri sunt`} în ${o.nume}, ca spuse de tine.` : 'Închise: rămân doar ale tale.');
      });
      return k;
    }
    const cheiaLucrului = (x) => [...ui.amanate.keys(), ...ui.facute.keys()].find((k) => /^tin\|/.test(k) && k.split('|')[2].split(',').includes(x.nume)) || null;
    function randTin(x, o, asistent) {
      const ales = ui.alese[x.nume];
      if (ales) {
        const k = cheiaLucrului(x);
        return h('li', { 'data-rand': '' }, h('p', { clasa: `facut${ales === 'inchis' ? ' inchis' : ''}` }, ic(ales === 'du' ? 'circle-check' : 'x'),
          h('span', {}, ales === 'du' ? `Dus în ${o.nume}: „${x.text}” merge în notele zilei, ca spus de tine; somnul îl pune pe pagina potrivită. Discuția rămâne a ta. ` : `Închis: „${x.text}” rămâne doar al tău. `, k ? anulare(k) : null)));
      }
      const n = { nume: x.nume, text: x.text, data: x.data, ultima: x.data, sursa: x.sursa, provenienta: /dedus/.test(x.provenienta) ? 'dedus' : /sursă/.test(x.provenienta) ? 'sursa' : 'om', intariri: 1 };
      const li = h('li', { 'data-rand': '' },
        h('div', { clasa: 'nota' }, h('span', { clasa: 'text' }, x.text, h('span', { clasa: 'iesit', text: LO.deUndeTinDe(x, asistent) })),
          h('span', { clasa: 'semne' }, n.provenienta === 'om' ? h('span', { clasa: 'ps om', tabindex: '0', 'data-tip': 'Spus de tine: vorbele tale sunt în discuție.', 'aria-label': 'spus de tine' }, ic('user'))
            : n.provenienta === 'sursa' ? h('span', { clasa: 'ps sursa', tabindex: '0', 'data-tip': `Verificat: ${asistent || 'asistentul'} a văzut-o în ${x.sursa}.`, 'aria-label': 'verificat' }, ic('circle-check'))
              : h('span', { clasa: 'ps dedus', tabindex: '0', 'data-tip': `Dedus: ${asistent || 'asistentul'} a tras singur concluzia, din ce a văzut.`, 'aria-label': 'dedus' }, ic('sparkles')),
          h('span', { clasa: 'ps data', tabindex: '0', 'data-tip': `Aflat pe ${zi(x.data)}.`, text: zi(x.data) }))),
        o.peCalculator ? h('div', { clasa: 'alegeri-mici' },
          h('button', { clasa: 'buton linie mic', type: 'button', 'data-tip': `Merge în ${o.nume} doar textul notei, cu numele tău. Discuția rămâne a ta.`, laclick: () => alegeTinDe([x], 'du', { nume: x.nume }, o) }, ic('briefcase-business'), h('span', { text: `Du-l în ${o.nume}` })),
          h('button', { clasa: 'buton text mic', type: 'button', 'data-tip': 'Rămâne doar al tău și nu-l mai vezi aici.', text: 'Închide', laclick: () => alegeTinDe([x], 'inchide', { nume: x.nume }, o) }))
          : h('p', { clasa: 'mic', style: 'padding:0 var(--s-4) var(--s-3)', text: `${o.nume} nu e pe acest calculator: rămâne aici până se poate duce.` }));
      return li;
    }
    const deschiseTin = new Set();
    function sectiuneTinDe(o, asistent) {
      const k = `tin-adunat|${o.id}`;
      const toate = (ce, l, din) => alegeTinDe(l, ce, { toate: true, organizatie: o.id, din }, o);
      return h('section', { clasa: 'tin-de' },
        h('h3', {}, h('span', { clasa: 'sigla-mica', 'aria-hidden': 'true', text: L.initiale(o.nume) }), `Țin de ${o.nume}`),
        h('p', { clasa: 'intro', text: `Le-ai spus în discuțiile tale cu ${asistent || 'asistentul tău'}, aici, în locul tău. Sunt despre ${o.nume}, deci le-ar folosi și colegilor. Rămân ale tale până alegi: „Du-l în ${o.nume}” duce doar textul notei, nu discuția; „Închide” îl lasă doar al tău.` }),
        o.noi.length || o.facute.length ? [o.deAles.length > 1 && o.peCalculator ? h('div', { clasa: 'alegeri-toate' }, h('span', { text: `Toate ${o.deAles.length}:` }),
          h('button', { clasa: 'buton mic', type: 'button', laclick: () => toate('du', o.deAles, 'noi') }, ic('briefcase-business'), h('span', { text: `Du-le pe toate în ${o.nume}` })),
          h('button', { clasa: 'buton text mic', type: 'button', text: 'Închide-le pe toate', laclick: () => toate('inchide', o.deAles, 'noi') })) : null,
        h('ul', { clasa: 'tin' }, o.facute.map((x) => randTin(x, o, asistent)), o.noi.map((x) => randTin(x, o, asistent)))] : null,
        o.vechi.length && (o.vechiNehotarate.length || deschiseTin.has(k)) ? h('div', { clasa: 'adunat', 'data-rand': '' },
          h('div', {}, h('b', { text: o.adunat || `${o.vechi.length} lucruri din zilele trecute` }), h('span', { clasa: 'sub', text: 'Din zilele trecute. Nu se mai arată rând cu rând.' })),
          h('span', { clasa: 'alegeri-mici' },
            o.peCalculator && o.vechiNehotarate.length ? h('button', { clasa: 'buton linie mic', type: 'button', laclick: () => toate('du', o.vechiNehotarate, 'vechi') }, h('span', { text: `Du-le în ${o.nume}` })) : null,
            o.vechiNehotarate.length ? h('button', { clasa: 'buton text mic', type: 'button', text: 'Închide-le', laclick: () => toate('inchide', o.vechiNehotarate, 'vechi') }) : null,
            h('button', { clasa: 'buton text mic', type: 'button', 'aria-expanded': String(deschiseTin.has(k)), text: deschiseTin.has(k) ? 'Ascunde-le' : 'Vezi-le', laclick: () => { if (deschiseTin.has(k)) deschiseTin.delete(k); else deschiseTin.add(k); A.randeaza(); } })),
          deschiseTin.has(k) ? h('ul', { clasa: 'tin' }, o.vechi.map((x) => randTin(x, o, asistent))) : null) : null,
        !o.deAles.length && !o.vechiNehotarate.length ? h('p', { clasa: 'gol-mic' }, ic('circle-check'), h('span', { text: 'Nimic de ales. Ce afli despre organizație într-o discuție a ta apare aici, a doua zi.' })) : null);
    }
    // Câte țin de organizații, nehotărâte, pentru placa asistentului (din instantaneu, fără cerere).
    const tinDeNumar = () => (stare.inst.dimineata && stare.inst.dimineata.tinDe) || 0;
    // placa asistentului stă deschisă cât e ceva de ales și cât omul vede ce a ales acum
    const tinDeDeschis = () => tinDeNumar() > 0 || Object.keys(ui.aleseInfo).length > 0;
    const etichetaTinDe = () => {
      const x = dimineata();
      const t = x.date && x.date.tinDe ? LO.etichetaTinDe({ organizatii: LO.tinDe(x.date.tinDe, ui.alese).map((o) => ({ ...o, noi: o.deAles, vechi: o.vechiNehotarate })) }) : null;
      return t || (tinDeNumar() ? `${tinDeNumar()} țin de organizațiile tale` : 'nimic de ales');
    };

    return { paginaOrganizatiei, paginaMemoriei, dimineata, memoria, contraCerere, contraRand, sectiuneUnCuvant, deAflat, grupJurnal, tinDe, tinDeNumar, tinDeDeschis, etichetaTinDe, trimiteAcum };
  };
}(typeof self !== 'undefined' ? self : this));
