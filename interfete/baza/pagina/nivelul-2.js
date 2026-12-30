// Paginile nivelului 2 (2.22.0; raportul 118), după machetele alese de Liviu pe 1 dec. (`lucru/machete/n-*.html`,
// raportul 115): promisiunea de valoare pe pagina organizației (1B: câte o fișă pe profil) și într-un rând mic pe prima
// pagină; obiectele organizației (2A: lista pe rânduri, cu „De lămurit” sus, și pagina unui obiect); sesiunea de Jurnal
// (4A: observațiile câte una, cu pregătirea asistentului de sistem și ieșirea propusă; „Hotărăște” pe lucrul pregătit, contractul
// 1.20); instalarea nivelului 2 (5A: placa „Instalarea”, 10 pași la fondator, 4 la coleg); pagina asistentului de sistem (6B:
// cele patru rânduri ale oricărui agent, apoi ultima verificare, cu fiecare lucru găsit lângă propunerea lui).
// Diagrama cu obiectele (3A) e în piesele comune (`diagrama.js`, `diagrama-vedere.js`).
// Nimic nu se editează din pagină: ce e model se schimbă cu asistentul de sistem. Scrie doar sesiunea de Jurnal, prin
// gesturile lucrului pregătit (`gesturi.js`) și `sesiuneJurnal.incheie`. Textele se pun cu textContent.
// Doar al aplicației founderOS: îl încarcă app.js, ca `index.html` să rămână cel comun cu Zona de lucru.
(function (radacina) {
  'use strict';

  // P: piesele paginii (`window.Pagina`); A: { randeaza(), gesturi() → componenta gesturilor, memorie() → pagina
  // memoriei agentului (`memoria.js`), sau null }
  radacina.PaginileNivelului2 = function (P, A) {
    const { L, stare, h, ic, avatar, cere, scrie, spune, anunta, agentul, deschizator } = P;
    const LC = radacina.LaCerere(P);
    const randeaza = () => A.randeaza();

    // ---------- ce știe pagina ----------

    const org = () => stare.inst.elemente[0];
    const numeOrg = () => stare.inst.loc.nume;
    const eu = () => `om:${stare.inst.om.id}`;
    const prenume = (n) => String(n || '').split(/\s+/)[0];
    const numeOm = (ref) => (ref ? L.numeActor(stare.idx, ref) : '');
    const respOrg = () => (stare.inst.memorieOrganizatie && stare.inst.memorieOrganizatie.responsabil) || (org().campuri.promisiune && org().campuri.promisiune.responsabil) || null;
    const golMic = (text, iconita) => h('p', { clasa: 'gol-mic' }, ic(iconita || 'circle-dashed'), h('span', { text }));
    const strat = (iconita, titlu) => h('h3', { clasa: 'strat' }, ic(iconita), titlu);
    const inapoi = (href, text) => h('a', { clasa: 'inapoi', href }, ic('arrow-left'), text);
    const susFel = (text) => h('span', { clasa: 'fel-element sus', text });
    const inChat = (cui, ce) => h('p', { clasa: 'linie-linistita' }, ic('message-circle'), h('span', {}, `${cui}, în chat: `, h('q', { text: ce }), '.'));
    const doi = (n) => String(n).padStart(2, '0');
    const azi = () => { const d = new Date(); return `${d.getFullYear()}-${doi(d.getMonth() + 1)}-${doi(d.getDate())}`; };
    const ora = (m) => { const d = new Date(m); return Number.isNaN(d.getTime()) ? '' : `${d.getHours()}:${doi(d.getMinutes())}`; };
    const cate = (n, unu, multe) => (n === 1 ? unu : `${n}${n % 100 >= 20 || (n >= 20 && n % 100 === 0) ? ' de' : ''} ${multe}`);
    const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];

    // Asistentul de sistem: rolul `sistem-organizational` (până la pachetul lui, în program,
    // `metoda`), sau rolul venit din pachetul lui.
    const ID_DE_SISTEM = ['sistem-organizational', 'metoda'];
    const esteDeSistem = (r) => !!r && r.tip === 'rol' && (ID_DE_SISTEM.includes(r.id) || ID_DE_SISTEM.includes(String(r.campuri.pachet || '').split(/[@\s]/)[0]));
    const rolDeSistem = () => stare.idx.toate('rol').find(esteDeSistem) || null;
    // Numele cu care îl cheamă oamenii (30 dec.; §19, 167): personajul ales de organizație, altfel „asistentul de sistem”.
    const numele = () => { const r = rolDeSistem(); return (r && r.campuri.personaj) || L.NUME_DE_SISTEM; };
    const Numele = () => L.mare(numele());
    const alLui = () => L.alCui(numele());
    const avatarDeSistem = (mare) => {
      const r = rolDeSistem();
      const span = h('span', { clasa: `avatar agent de-sistem${mare ? ' mare' : ''}`, 'aria-hidden': 'true', text: L.initiale(numele()) });
      return r && P.cuPoza ? P.cuPoza(span, r.campuri.imagine) : span;
    };
    // O discuție cu asistentul de sistem, pornită din pagină, pe un element (sesiunea rolului, ca „Schimbă cu agentul”).
    function cuAsistentulDeSistem(text, element, intrebare, placeholder) {
      const r = rolDeSistem();
      return deschizator(text, agentul({ element, rol: r && r.campuri.areAgent ? r.id : null, numeRol: Numele(), titlu: Numele(), placeholder: placeholder || 'Ce știi deja despre asta, în cuvintele tale',
        textInPlus: `Omul vrea să lămurească, cu tine, ${numele()}: „${intrebare}”. Întreabă-l ce lipsește, propune schimbarea modelului și scrie-o doar după ce o acceptă.` }), 'buton linie mic', 'sparkles');
    }

    // ---------- 1. Promisiunea de valoare (1B) ----------

    const REVIZUIRE = { lunar: 'o dată pe lună', trimestrial: 'o dată pe trimestru', semestrial: 'la șase luni', anual: 'o dată pe an' };
    const promisiunea = () => (org().campuri.fel === 'organizatie' ? org().campuri.promisiune : null);
    function blocPromisiune() {
      const p = promisiunea();
      const resp = (p && p.responsabil) || respOrg();
      const eu0 = resp === eu();
      if (!p || !p.promisiunea) {
        const ag = eu0 ? cuAsistentulDeSistem(`Scrie-o cu ${numele()}`, org().cheie, 'Ce rezultat obține clientul de la noi? Hai să scriem promisiunea de valoare, apoi profilurile clienților.', 'de exemplu: clienții noștri sunt mai ales firme mici din oraș') : null;
        return h('section', { clasa: 'cerere promisiune lipsa' },
          h('div', { clasa: 'de-la' }, h('span', { clasa: 'fel-cerere' }, ic('target'), 'Promisiunea de valoare'), h('span', { clasa: 'stare cere', text: 'lipsește' })),
          h('h1', { text: 'Ce rezultat obține clientul?' }),
          h('p', { clasa: 'explica', text: `Ce câștigă cine lucrează cu ${numeOrg()}, în una sau două propoziții. E reperul comun: oamenii văd pentru cine lucrează, iar marketingul pornește de aici.` }),
          h('p', { clasa: 'cine-scrie' }, avatarDeSistem(), h('span', {}, eu0
            ? [h('b', { text: `O scrii tu, cu ${numele()}.` }), ' Te întreabă de ea la onboarding, înaintea proceselor; apoi, de fiecare profil de client.']
            : [h('b', { text: `O scrie ${resp ? `${prenume(numeOm(resp))}, cine răspunde de organizație,` : 'cine răspunde de organizație'} cu ${numele()}.` }), ' Dacă ai ceva de spus despre clienți, scrie o observație.'])),
          h('div', { clasa: 'actiuni' }, ag ? ag.buton : h('a', { clasa: 'buton linie', href: '#/jurnal' }, ic('lightbulb'), h('span', { text: 'Scrie o observație' }))),
          ag ? ag.zona : null);
      }
      return h('section', { clasa: 'promisiune' },
        h('div', { clasa: 'eticheta-p' }, ic('target'), 'Promisiunea de valoare'),
        h('p', { clasa: 'text-p', text: p.promisiunea }),
        h('p', { clasa: 'sub-p' }, resp ? avatar(resp) : null, h('span', { text: [resp ? `Răspunde ${prenume(numeOm(resp))}` : null, p.revizuire ? `se revede ${REVIZUIRE[p.revizuire] || p.revizuire}` : null].filter(Boolean).join(' · ') })));
    }
    const CAMPURI_PROFIL = [['nevoia', 'Nevoia'], ['produsul', 'Produsul'], ['unicitatea', 'Unicitatea'], ['beneficiul', 'Beneficiul']];
    function randProfiluri() {
      const p = promisiunea();
      if (!p || !p.promisiunea) return null;
      const l = p.profiluri.filter((x) => x.cui || x.nevoia || x.produsul);
      return LC.rand({ cheie: 'profiluri', titlu: 'Cui ne adresăm, cu matricea', iconita: 'users',
        rezumat: l.length ? `${cate(l.length, 'un profil', 'profiluri')}: ${l.map((x) => String(x.cui || '?').toLowerCase()).join(', ')}` : 'niciun profil de client încă',
        semn: l.length ? null : h('span', { clasa: 'stare cere', text: 'de lămurit' }),
        corp: () => (l.length ? [h('p', { clasa: 'mic', text: 'Matricea de marketing, pe fiecare profil de client: de la caracteristica produsului, la avantajul ei, la beneficiul clientului.' }),
          h('div', { clasa: 'fise-profil' }, l.map((x, i) => h('section', { clasa: 'fisa-profil' },
            h('h3', {}, h('span', { clasa: 'nr-profil', text: String(i + 1) }), x.cui || 'Fără nume'),
            h('dl', {}, CAMPURI_PROFIL.filter(([k]) => x[k]).map(([k, t]) => [h('dt', { text: t }), h('dd', { text: x[k] })])))))]
          : [h('p', { text: 'Promisiunea e scrisă, dar nu spune încă pentru cine. Pentru fiecare fel de client: cine e, ce încearcă să facă, ce îi oferiți, ce faceți altfel decât ceilalți și ce câștigă.' }),
            h('p', { clasa: 'cine-scrie mic-c' }, avatarDeSistem(), h('span', { text: `${Numele()} întreabă de profiluri după promisiune, la onboarding, câte unul.` }))]) });
    }
    // Pe prima pagină a organizației, sub numele ei: promisiunea, într-un rând mic (la cerere, pagina organizației).
    function promisiuneaMica() {
      const p = promisiunea();
      if (!p || !p.promisiunea) return null;
      return h('p', { clasa: 'promisiune-mica' }, h('b', { text: numeOrg() }), h('a', { href: '#/organizatia', 'data-tip': 'Promisiunea de valoare: ce rezultat obține clientul. Pagina organizației.', text: `„${p.promisiunea}”` }));
    }

    // ---------- 5. Instalarea nivelului 2 (5A) ----------

    const instalarea = () => { const i = stare.inst.instalare; return i && i.nivel === 2 ? i : null; };
    const numarPasi = (i) => { const l = i.pasi.filter((x) => !x.optional || x.stare === 'facut'); return { facuti: l.filter((x) => x.stare === 'facut').length, din: l.length }; };
    // Comanda de PowerShell din „ce faci acum”, ca text de copiat, cu restul propoziției alături.
    function cuComanda(t) {
      const s = String(t || '');
      const k = s.indexOf('PowerShell: ');
      if (k < 0) return s;
      const rest = s.slice(k + 12);
      const m = /^(.*?)(\.\s+[A-ZĂÂÎȘȚ][^]*|\.?)$/.exec(rest);
      const cmd = (m ? m[1] : rest).replace(/\.$/, '');
      const dupa = m && m[2] && m[2] !== '.' ? m[2].replace(/^\.\s+/, '') : '';
      const copiaza = h('button', { clasa: 'copiaza-cmd', type: 'button', 'aria-label': 'Copiază comanda', 'data-tip': 'Copiază comanda', laclick: () => {
        const gata = () => spune('Comanda e copiată. O lipești în PowerShell.');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cmd).then(gata, () => anunta('Comanda nu s-a putut copia: selecteaz-o și apasă Ctrl+C.'));
      } }, ic('copy'));
      return [s.slice(0, k + 12), h('code', { clasa: 'comanda', text: cmd }), copiaza, dupa ? h('span', { clasa: 'dupa-cmd', text: ` ${dupa}` }) : null];
    }
    function listaPasi(i) {
      const primul = i.pasi.find((x) => x.stare !== 'facut' && !x.optional) || i.pasi.find((x) => x.stare !== 'facut');
      return h('ul', { clasa: 'randuri pasi-instalare' }, i.pasi.map((x) => h('li', { clasa: x.stare === 'facut' ? 'facut' : x === primul ? 'acum' : '' },
        h('div', { clasa: 'rand' }, ic(x.stare === 'facut' ? 'circle-check' : 'circle-dashed'), h('div', {},
          h('span', { clasa: 't', text: x.titlu }), x.optional && x.stare !== 'facut' ? [' ', h('span', { clasa: 'stare tip', text: 'dacă vrei' })] : null,
          x === primul && x.cum ? h('span', { clasa: 'sub acum' }, h('b', { text: 'Ce faci acum: ' }), cuComanda(x.cum)) : x.stare !== 'facut' && x.cum ? h('span', { clasa: 'sub' }, cuComanda(x.cum)) : null,
          x.stare === 'facut' && x.urma ? h('span', { clasa: 'sub', text: String(x.urma).replace(/^pe disc: |^din Git: /, '') }) : null)))));
    }
    function randDeSistem(i) {
      if (i.rol === 'coleg') {
        const ap = stare.inst.om.agentPersonal;
        const r = respOrg();
        // „ai Lucianei, pe calculatorul ei”, „ai lui Sergiu, pe calculatorul lui” (genul, din prenume, ca pe Pagina omului)
        const p = r ? prenume(numeOm(r)) : null;
        const fem = !!p && /a$/i.test(p);
        const alCui = p ? (fem ? `${p.slice(0, -1)}ei` : `lui ${p}`) : 'fondatorului';
        return h('p', { clasa: 'linie-linistita' }, ic('message-circle'), h('span', {}, `Ceilalți pași sunt ai ${alCui}, pe calculatorul ${p ? (fem ? 'ei' : 'lui') : 'său'}.${ap ? ` ${ap.personaj} te ajută cu ai tăi: ` : ''}`, ap ? h('q', { text: `${ap.personaj}, ce mai am de făcut în ${numeOrg()}?` }) : null, ap ? '.' : null));
      }
      return h('p', { clasa: 'linie-linistita' }, ic('message-circle'), h('span', {}, `${Numele()} te duce prin pașii rămași, în chat: `, h('q', { text: `${numele()}, ce mai am de făcut la instalare?` })));
    }
    // Placa „Instalarea”, pentru plăcile primei pagini, cât nivelul 2 nu e complet; null altfel.
    function placaInstalare() {
      const i = instalarea();
      if (!i || i.complet) return null;
      const { facuti, din } = numarPasi(i);
      return { id: 'instalare', numar: din - facuti, eticheta: `instalarea · ${facuti} din ${din} pași`, titlu: 'Instalarea', iconita: 'list-checks', alarma: false };
    }
    // Lista, sub placă (sau ca secțiune, în prima zi a organizației): titlul, pașii, rândul spre agent.
    function continutInstalare(cuTitlu = true) {
      const i = instalarea();
      if (!i) return null;
      const { facuti, din } = numarPasi(i);
      if (i.complet) return h('p', { clasa: 'linie-linistita' }, ic('circle-check'), h('span', { text: `Nivelul 2, complet${i.rol === 'coleg' ? ' pentru tine' : ''}. Pașii rămân pe pagina organizației, la „Nivelul”.` }));
      return [cuTitlu ? h('h2', {}, ic('list-checks'), ` Instalarea nivelului 2 · ${facuti} din ${din} pași`) : null, listaPasi(i), randDeSistem(i)];
    }
    // Rândul „Nivelul” de pe pagina organizației: nivelul socotit și, la cerere, pașii instalării.
    function randNivel() {
      const n = stare.inst.loc.nivel;
      const i = instalarea();
      const ni = i ? numarPasi(i) : null;
      return LC.rand({ cheie: 'nivel', titlu: 'Nivelul', iconita: 'list-checks', rezumat: [`Nivelul ${n.numar}, ${n.nume}`, i ? (i.complet ? 'instalarea, completă' : `instalarea, ${ni.facuti} din ${ni.din} pași`) : null].filter(Boolean).join(' · '),
        corp: () => [h('p', { clasa: 'mic', text: 'Nivelul îl socotește programul din ce există în organizație; nu se scrie nicăieri.' }), i ? [h('h3', { clasa: 'strat' }, ic('list-checks'), i.complet ? 'Instalarea nivelului 2, completă' : `Instalarea nivelului 2 · ${ni.facuti} din ${ni.din} pași`), listaPasi(i)] : null] });
    }

    // ---------- 2. Obiectele organizației (2A) ----------

    const obiectele = () => stare.idx.toate('obiect');
    // Ordinea fluxului de valoare: după prima activitate care face obiectul (ordinea proceselor și a activităților din
    // instantaneu); cele pe care nu le face nimeni, la urmă.
    function inOrdine(l) {
      const poz = new Map(stare.inst.elemente.map((e, i) => [e.cheie, i]));
      const unde = (o) => Math.min(...[...o.campuri.fac, ...o.campuri.primesc].map((x) => (poz.has(x.activitate) ? poz.get(x.activitate) : 1e9)), 1e9);
      return l.slice().sort((a, b) => unde(a) - unde(b) || a.titlu.localeCompare(b.titlu));
    }
    // Cine face o activitate: rolul ei, cu titularii („Vânzări (Luciana)”).
    function rolulActivitatii(cheie) {
      const a = stare.idx.element(cheie);
      const r = a && a.campuri.rol ? stare.idx.element(`rol:${a.campuri.rol}`) : null;
      if (!r) return a && a.campuri.rol ? a.campuri.rol : null;
      const t = L.titulariRolului(r).map((x) => prenume(numeOm(`om:${x}`)));
      return `${L.numeRol(r)}${t.length ? ` (${t.join(', ')})` : ''}`;
    }
    const titluStare = (o, id) => ((o.campuri.stari || []).find((s) => s.id === id) || { titlu: id }).titlu;
    // Golurile despre obiecte, din toată organizația: ale organizației (nu-l face nimeni, două nume) și ale proceselor
    // (obiect nescris, stare necunoscută), fiecare cu cine răspunde și de unde vine.
    function goluriObiecte() {
      const G = [];
      for (const g of org().campuri.goluri || []) if (g.parte === 'obiect') G.push({ ...g, sursa: g.element });
      for (const p of stare.idx.toate('proces')) for (const g of p.campuri.goluri || []) if (g.parte === 'obiect') G.push({ ...g, sursa: p.cheie });
      return G;
    }
    // Ce om răspunde de un gol: al obiectului (socotit de program), al procesului (rolul lui, cu titularul) sau al organizației.
    function cineRaspunde(g) {
      const e = stare.idx.element(g.sursa);
      let ref = e ? e.responsabil : null;
      if (ref && /^rol:/.test(ref)) { const r = stare.idx.element(ref); const t = r ? L.titulariRolului(r)[0] : null; ref = t ? `om:${t}` : null; }
      return ref || respOrg();
    }
    const undeGol = (g) => { const e = stare.idx.element(g.sursa); return e ? (e.tip === 'proces' ? `procesul „${e.titlu}”` : e.tip === 'obiect' ? `obiectul „${e.titlu}”` : 'numele comune ale organizației') : 'organizația'; };
    const golurileLui = (o, G) => G.filter((g) => g.element === o.cheie || (g.sursa !== o.cheie && [o.titlu, ...(o.campuri.alteNume || [])].some((n) => String(g.intrebare).includes(`„${n}”`))));
    function blocLamurit(G, mic) {
      if (!G.length) return null;
      return h('section', { clasa: `de-lamurit${mic ? ' mic' : ''}` },
        h('h2', {}, ic('lightbulb'), `De lămurit · ${G.length}`),
        mic ? null : h('p', { clasa: 'mic', text: `Ce nu spune încă modelul. Nu oprește lucrul; ${numele()} le aduce în discuție, una câte una.` }),
        LC.randuri(G.map((g, i) => {
          const cine = cineRaspunde(g);
          return LC.rand({ cheie: `gol-${i}-${g.element}`, titlu: g.intrebare,
            rezumat: h('span', { clasa: 'cine-r' }, cine ? avatar(cine) : null, h('span', { text: [cine ? `răspunde ${prenume(numeOm(cine))}` : null, undeGol(g)].filter(Boolean).join(' · ') })),
            corp: () => { const y = cuAsistentulDeSistem(`Lămurește cu ${numele()}`, g.sursa, g.intrebare); return [h('p', { text: `Ține de ${undeGol(g)}. Nu oprește lucrul.` }), y.buton, y.zona]; } });
        })));
    }
    const pastile = (o) => h('span', { clasa: 'pastile-s' }, (o.campuri.stari || []).map((s, i) => [i ? h('span', { clasa: 'spre', 'aria-hidden': 'true', text: '›' }) : null, h('span', { clasa: 'pastila-s', text: s.titlu })]));
    // Rândul spre obiecte, în Sistemul Operațional (obiectele n-au rând în meniu; hotărârea lui Liviu, 1 dec.).
    function spreObiecte() {
      if (org().campuri.fel !== 'organizatie') return null;
      const l = inOrdine(obiectele());
      const G = goluriObiecte();
      return h('ul', { clasa: 'randuri obiecte spre-obiecte' }, h('li', { clasa: 'cu-legatura' }, h('a', { clasa: 'rand-legatura', href: '#/obiecte' },
        h('span', { clasa: 'tip-element ob' }, ic('database')),
        h('div', {}, h('span', { clasa: 't' }, 'Obiectele organizației', G.length ? h('span', { clasa: 'stare cere', text: `de lămurit · ${G.length}` }) : null),
          h('span', { clasa: 'c', text: l.length ? `${cate(l.length, 'un obiect', 'obiecte')}: ${l.slice(0, 6).map((o) => o.titlu).join(', ')}${l.length > 6 ? ', …' : ''}` : `niciunul încă: cresc din procese, cu ${numele()}` })),
        ic('chevron-right'))));
    }
    function obiecte() {
      const l = inOrdine(obiectele());
      const G = goluriObiecte();
      return [
        inapoi('#/operational', 'Sistemul Operațional'),
        h('h1', { text: 'Obiectele organizației' }),
        h('p', { clasa: 'fraza', text: `Lucrurile pe care ${numeOrg()} le primește, le transformă și le predă: același cuvânt pentru același lucru, pentru voi și pentru asistenți. Cresc din procese; nu se scriu dinainte.` }),
        blocLamurit(G),
        l.length ? [h('h2', { clasa: 'h-lista' }, `Toate · ${l.length}`, h('span', { clasa: 'cand-mic', text: 'în ordinea fluxului de valoare' })),
          h('ul', { clasa: 'randuri obiecte' }, l.map((o) => {
            const face = o.campuri.fac[0] ? rolulActivitatii(o.campuri.fac[0].activitate) : null;
            const prim = o.campuri.primesc[0] ? rolulActivitatii(o.campuri.primesc[0].activitate) : null;
            return h('li', { clasa: 'cu-legatura' }, h('a', { clasa: 'rand-legatura', href: `#/obiect/${o.id}` },
              h('span', { clasa: 'tip-element ob' }, ic('database')),
              h('div', {}, h('span', { clasa: 't' }, o.titlu, golurileLui(o, G).length ? h('span', { clasa: 'stare cere', text: 'de lămurit' }) : null), pastile(o),
                h('span', { clasa: 'c', text: [face ? `îl face ${face}` : 'nu-l face nimeni', prim ? `îl primește ${prim}` : null, o.campuri.unde ? String(o.campuri.unde).split(';')[0] : null].filter(Boolean).join(' · ') })),
              ic('chevron-right')));
          }))]
          : golMic(`Niciun obiect încă. Apar când ${numele()} scrie procesele cu voi: ce primește și ce predă fiecare activitate.`, 'database'),
        inChat(`Un obiect nou sau un nume schimbat? Spune-i ${alLui()}`, `${numele()}, oferta are și o stare „verificată”`),
      ];
    }
    function obiect(id) {
      const o = stare.idx.element(`obiect:${id}`);
      if (!o) return [inapoi('#/obiecte', 'Obiectele organizației'), h('h1', { text: 'Obiectul nu e aici' })];
      const c = o.campuri;
      const G = golurileLui(o, goluriObiecte());
      // stările scrise în procese pe care obiectul nu le are: cu „?”, în șirul stărilor
      const necunoscute = G.map((g) => (new RegExp(`„${o.titlu.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}” în starea „([^”]+)”`).exec(g.intrebare) || [])[1]).filter(Boolean);
      const leg = (x) => { const a = stare.idx.element(x.activitate); const p = a ? stare.idx.element(`proces:${a.id.split('/')[0]}`) : null;
        return h('li', {}, a ? h('a', { href: `#/activitate/${a.id}`, text: a.titlu }) : h('span', { text: x.activitate }), h('span', { clasa: 'cand-mic', text: [p ? p.titlu : null, x.stare ? titluStare(o, x.stare) : null].filter(Boolean).join(' · ') })); };
      const resp = o.responsabil;
      const facut = c.fac.length;
      return [
        inapoi('#/obiecte', 'Obiectele organizației'),
        susFel('obiect'),
        h('div', { clasa: 'cap-cu-avatar' }, h('span', { clasa: 'avatar mare ob-mare', 'aria-hidden': 'true' }, ic('database')), h('h1', { text: o.titlu })),
        c.text ? h('p', { clasa: 'fraza', text: c.text }) : null,
        c.alteNume.length ? h('p', { clasa: 'alte-nume' }, h('span', { clasa: 'et-mic', text: 'Îi mai spunem' }), c.alteNume.map((a) => h('span', { clasa: 'nume-alt', text: a }))) : null,
        c.stari.length || necunoscute.length ? h('div', { clasa: 'stari-mari' }, c.stari.map((s, i) => [i ? h('span', { clasa: 'spre', 'aria-hidden': 'true' }, ic('chevron-right')) : null,
          h('span', { clasa: 'stare-m', tabindex: '0', 'data-tip': s.criteriu ? `Ajunge „${s.titlu}” când ${s.criteriu}.` : `„${s.titlu}” n-are încă un criteriu.` }, s.titlu)]),
          necunoscute.map((t) => [h('span', { clasa: 'spre', 'aria-hidden': 'true' }, ic('chevron-right')), h('span', { clasa: 'stare-m necunoscuta', tabindex: '0', 'data-tip': `„${t}” e scrisă într-un proces, dar ${o.titlu.toLowerCase()} n-are starea asta.` }, t, h('b', { text: '?' }))])) : null,
        blocLamurit(G, true),
        LC.randuri([
          LC.rand({ cheie: 'stari', titlu: 'Stările, cu criteriile', iconita: 'list-checks', rezumat: c.stari.length ? `${cate(c.stari.length, 'o stare', 'stări')} · fiecare cu criteriul după care ajunge în ea` : 'nicio stare scrisă',
            corp: () => (c.stari.length ? h('dl', { clasa: 'io' }, c.stari.map((s) => [h('dt', { text: s.titlu }), h('dd', { text: s.criteriu ? `când ${s.criteriu}` : 'fără criteriu încă' })])) : golMic(`Stările spun prin ce trece obiectul, fiecare cu criteriul ei. Le scrieți cu ${numele()}.`)) }),
          LC.rand({ cheie: 'activitati', titlu: 'Activitățile', iconita: 'workflow',
            rezumat: [facut ? `îl face „${(stare.idx.element(c.fac[0].activitate) || { titlu: '?' }).titlu}”` : 'nu-l face nimeni', c.primesc.length ? `îl ${c.primesc.length === 1 ? 'primește o activitate' : `primesc ${c.primesc.length}`}` : null].filter(Boolean).join(' · '),
            semn: facut ? null : h('span', { clasa: 'stare cere', text: 'nu-l face nimeni' }),
            corp: () => [strat('plus', 'Îl fac'), facut ? h('ul', { clasa: 'titluri' }, c.fac.map(leg)) : golMic('Nicio activitate nu-l face încă.'),
              strat('inbox', 'Îl primesc'), c.primesc.length ? h('ul', { clasa: 'titluri' }, c.primesc.map(leg)) : golMic('Nicio activitate nu-l primește încă.')] }),
          LC.rand({ cheie: 'unde', titlu: 'Unde se ține', iconita: 'folder-open', rezumat: c.unde || 'nespus încă',
            corp: () => h('p', { clasa: 'mic', text: `Exemplarele lui, cu starea fiecăruia, stau în sistemul de lucru, ca și cazurile. Aici e doar ce înseamnă ${o.titlu.toLowerCase()}.` }) }),
          LC.rand({ cheie: 'repere', titlu: 'Reperele', iconita: 'book-open', rezumat: c.repere.length ? c.repere.join(' · ') : 'niciunul încă',
            corp: () => (c.repere.length ? h('ul', { clasa: 'titluri' }, c.repere.map((x) => h('li', {}, h('span', { text: x })))) : golMic('Niciun reper încă: o politică, un standard, o listă care îl descrie.')) }),
          LC.rand({ cheie: 'raspunde', titlu: 'Al cui e sensul', iconita: 'user', rezumat: resp ? `${prenume(numeOm(resp))}, ${facut ? 'cine răspunde de procesul care îl face' : 'cine răspunde de organizație'}` : 'nespus',
            corp: () => h('p', { clasa: 'mic', text: `Ce înseamnă ${o.titlu.toLowerCase()} hotărăște cine răspunde de procesul care îl face. Numele comune ale organizației sunt ale celui care răspunde de organizație.` }) }),
        ]),
      ];
    }

    // ---------- 4. Sesiunea de Jurnal (4A) ----------

    const IESIRI = [
      ['lamurire', 'O lămurire', 'message-circle', 'Observația se închide cu explicația voastră. Nimic nu se schimbă.'],
      ['task', 'Un task', 'square-check-big', 'Un task de îmbunătățire, pentru cineva anume. Modelul rămâne la fel.'],
      ['proiect', 'Un proiect', 'folder-kanban', 'Un proiect nou, în Sistemul de Creștere: explorează o soluție nouă.'],
      ['model', 'Schimbarea modelului', 'workflow', 'Se schimbă un proces, o activitate, o decizie, un rol sau un obiect.'],
    ];
    const numeIesire = (id) => (id ? (IESIRI.find((x) => x[0] === id) || [id, id])[1].toLowerCase() : 'rămâne de discutat');
    const sj = { date: null, la: 0, cerut: false, eroare: null, curent: null, ales: {}, text: {}, task: {}, auFost: null, inca: false };
    function sesiunile(proaspat) {
      if (!proaspat && (sj.cerut || (sj.date && Date.now() - sj.la < 20000))) return sj.date;
      sj.cerut = true;
      cere('GET', '/contract/sesiuni-jurnal').then((r) => {
        sj.cerut = false;
        if (r.json.eroare) { sj.eroare = r.json.eroare.mesaj; } else { sj.date = r.json; sj.la = Date.now(); sj.eroare = null; }
        if (/^#\/sesiune-jurnal/.test(location.hash)) randeaza();
      }).catch(() => { sj.cerut = false; sj.eroare = 'Serverul nu răspunde.'; });
      return sj.date;
    }
    window.addEventListener('hashchange', () => { if (/^#\/sesiune-jurnal/.test(location.hash)) { sj.curent = null; sj.inca = false; sesiunile(true); } });
    const deDiscutat = () => stare.idx.toate('observatie').filter((o) => o.stare === 'de_discutat').sort((a, b) => String(a.campuri.la).localeCompare(String(b.campuri.la)) || a.id.localeCompare(b.id));
    // Rândul din Jurnalul Operațional spre sesiunea de Jurnal: câte sunt de discutat, cât e deschisă.
    function spreSesiune() {
      if (org().campuri.fel !== 'organizatie') return null;
      const n = deDiscutat().length;
      const d = sesiunile();
      const deschisa = d && d.deschisa;
      if (!n && !deschisa) return d && d.trecute.length ? h('p', { clasa: 'mic' }, h('a', { href: '#/sesiune-jurnal', text: `Sesiunile de Jurnal trecute · ${d.trecute.length}` })) : null;
      const cuPregatire = deDiscutat().filter((o) => o.campuri.pregatire).length;
      return h('div', { clasa: 'spre-sesiune' }, h('div', {}, h('b', { text: deschisa ? 'Sesiunea de Jurnal e deschisă' : 'Sesiunea de Jurnal' }),
        h('span', { clasa: 'sub', text: [n ? `${cate(n, 'o observație', 'observații')} de discutat, din toată organizația` : 'toate hotărâte; rămâne s-o încheiați', cuPregatire ? `${cuPregatire === n ? 'toate pregătite' : `${cuPregatire} pregătite`} de ${numele()}` : null].filter(Boolean).join(' · ') })),
      h('a', { clasa: 'buton', href: '#/sesiune-jurnal' }, ic('notebook-pen'), h('span', { text: !tine(d) ? 'Vezi sesiunea de Jurnal' : deschisa ? 'Continuă sesiunea de Jurnal' : 'Ține sesiunea de Jurnal' })));
    }
    const G = () => (A.gesturi ? A.gesturi() : null);
    // Lucrul pregătit al unei observații, pentru componenta gesturilor (contractul 1.20, `iesire-propusa`).
    const lucrul = (o) => ({
      fel: 'iesire-propusa', cheie: `iesire:${o.id}`, titlu: o.titlu, personaj: numele(), cui: alLui(),
      mesaje: {
        // 2.24.0: la „Un proiect”, proiectul propus din Sistemul de Creștere; la „Schimbarea modelului”, taskul
        pastreaza: (r) => { const ies = sj.alesAcum; const c = r && r.creat; return `Hotărât: ${numeIesire(ies)}.${c ? (c.tip === 'proiect' ? ` Proiectul „${c.titlu}” e propus, în Sistemul de Creștere: îl pornești de acolo.` : ` Taskul „${c.titlu}” e la ${numeOm(c.responsabil)}.`) : ''} ${o.campuri.de && /^(om|asistent):/.test(o.campuri.de) && o.campuri.de.replace(/^asistent:/, 'om:') !== eu() ? `${prenume(numeOm(o.campuri.de.replace(/^asistent:/, 'om:')))} vede hotărârea la observația lui.` : ''}`.trim(); },
        'nu-acum': 'Rămâne de discutat, pentru sesiunea de Jurnal următoare.',
        razgandire: 'Hotărârea e luată înapoi: observația e iar de discutat.',
      },
      dupa: () => { sj.curent = null; sesiunile(true); },
    });
    function pregatirea(o) {
      const p = o.campuri.pregatire;
      if (!p) {
        return h('div', { clasa: 'pregatire goala' }, avatarDeSistem(), h('p', {}, h('b', { text: `${Numele()} n-a pregătit această observație.` }),
          ' Pregătirea rulează înainte de sesiunea de Jurnal, cu procesul lui periodic. Hotărâți fără ea, sau cereți-o în chat: ', h('q', { text: `${numele()}, pregătește sesiunea de Jurnal` }), '.'));
      }
      return h('div', { clasa: 'pregatire' },
        h('div', { clasa: 'pregatire-cap' }, avatarDeSistem(), h('span', {}, h('b', { text: `Pregătirea ${alLui()}` }), p.la ? h('span', { clasa: 'cand-mic', text: ` · ${L.ziRelativa(p.la)}, ${ora(p.la)}` }) : null)),
        p.gasit.length ? h('ul', { clasa: 'gasit' }, p.gasit.map((g) => h('li', { text: g }))) : null,
        p.propune ? h('p', { clasa: 'recomanda' }, ic('sparkles'), h('span', {}, 'Propune ', h('b', { text: numeIesire(p.propune) }), p.motiv ? `: ${p.motiv}` : '.'))
          : h('p', { clasa: 'recomanda' }, ic('sparkles'), h('span', { text: `Nu propune nimic${p.motiv ? `: ${p.motiv}` : '.'}` })));
    }
    function alegeri(o, oameni) {
      const p = o.campuri.pregatire || { ce: {}, propune: null, task: null };
      const a = sj.ales[o.id] || null;
      const lista = IESIRI.map(([id, t, iconita, expl]) => h('label', { clasa: `iesire${a === id ? ' aleasa' : ''}${p.propune === id ? ' propusa' : ''}` },
        h('input', { type: 'radio', name: `iesire-${o.id}`, value: id, checked: a === id || null, lachange: () => { sj.ales[o.id] = id; sj.text[o.id] = undefined; randeaza(); } }),
        h('span', { clasa: 'iesire-cap' }, ic(iconita), h('b', { text: t }), p.propune === id ? h('span', { clasa: 'stare pregatit', text: `propune ${numele()}` }) : null),
        p.ce[id] ? h('span', { clasa: 'iesire-ce', text: p.ce[id] }) : h('span', { clasa: 'iesire-expl', text: expl })));
      const text = sj.text[o.id] !== undefined ? sj.text[o.id] : a ? p.ce[a] || '' : '';
      const camp = a ? h('label', { clasa: 'camp hotarare-camp' }, h('span', { text: a === 'lamurire' ? 'Lămurirea, în cuvintele voastre' : 'Ce s-a hotărât, în cuvinte (dacă vreți)' }),
        h('textarea', { rows: '2', maxlength: '300', placeholder: a === 'lamurire' ? 'de exemplu: regula există deja, în standardul ofertei' : `de exemplu: îl scrie Sergiu cu ${numele()}, până vineri`, lainput: (ev) => { sj.text[o.id] = ev.target.value; } }, text)) : null;
      if (camp) camp.querySelector('textarea').value = text;
      const t0 = sj.task[o.id] || {};
      const taskul = a === 'task' ? h('div', { clasa: 'task-sesiune' },
        h('label', { clasa: 'camp' }, h('span', { text: 'Ce e de făcut?' }), h('input', { type: 'text', maxlength: '200', value: t0.titlu !== undefined ? t0.titlu : (p.task && p.task.titlu) || o.titlu, lainput: (ev) => { sj.task[o.id] = Object.assign({}, sj.task[o.id], { titlu: ev.target.value }); } })),
        h('label', { clasa: 'camp' }, h('span', { text: 'Cine?' }), h('select', { lachange: (ev) => { sj.task[o.id] = Object.assign({}, sj.task[o.id], { responsabil: ev.target.value }); } },
          oameni.map((x) => h('option', { value: x.ref, text: x.nume, selected: x.ref === (t0.responsabil || (p.task && p.task.responsabil) || eu()) }))))) : null;
      const hot = () => {
        const intrare = { iesire: a, auFost: [...sj.auFost] };
        const t = String(sj.text[o.id] !== undefined ? sj.text[o.id] : p.ce[a] || '').trim();
        if (t) intrare.hotarare = t;
        if (a === 'lamurire' && !t) { anunta('Scrie lămurirea: e răspunsul pe care îl vede cine a scris observația.'); return; }
        if (a === 'task') {
          const tt = sj.task[o.id] || {};
          intrare.task = { titlu: (tt.titlu !== undefined ? tt.titlu : (p.task && p.task.titlu) || o.titlu).trim() || o.titlu, responsabil: tt.responsabil || (p.task && p.task.responsabil) || eu() };
        }
        sj.alesAcum = a;
        G().actiune('pastreaza', lucrul(o), intrare);
      };
      return [h('fieldset', { clasa: 'iesiri' }, h('legend', { clasa: 'camp' }, 'Ce hotărâți?', o.campuri.pregatire ? h('span', { clasa: 'mic', text: ` Sub fiecare, ce s-ar întâmpla, din pregătirea ${alLui()}.` }) : null), lista),
        camp, taskul,
        h('div', { clasa: 'actiuni hotaraste' },
          h('button', { clasa: 'buton', type: 'button', disabled: a && G() && G().areLista('iesire-propusa') ? null : true, laclick: hot }, ic('check'), h('span', { text: 'Hotărăște' })),
          h('button', { clasa: 'buton linie', type: 'button', disabled: G() && G().areLista('iesire-propusa') ? null : true, laclick: () => { G().actiune('nu-acum', lucrul(o), Object.assign({ auFost: [...sj.auFost] }, String(sj.text[o.id] || '').trim() ? { hotarare: String(sj.text[o.id]).trim() } : {})); } }, h('span', { text: 'Rămâne de discutat' })),
          a === 'model' ? h('span', { clasa: 'mic', text: `Schimbarea se face apoi cu ${numele()}, pe procesul despre care e.` }) : null)];
    }
    // Despre ce e o observație, cu articol: „activitatea „Pregătire tipar” din procesul „Comanda de tipar””.
    const CU_ARTICOL = { proces: 'procesul', activitate: 'activitatea', subproces: 'subprocesul', macroproces: 'macroprocesul', proiect: 'proiectul', livrabil: 'livrabilul', strategie: 'strategia', rol: 'rolul', caz: 'cazul' };
    function despreObs(e) {
      if (!e) return null;
      const p = e.tip === 'activitate' ? stare.idx.element(`proces:${e.id.split('/')[0]}`) : null;
      return `${CU_ARTICOL[e.tip] || e.tip} „${e.tip === 'rol' ? L.numeRol(e) : e.titlu}”${p ? ` din procesul „${p.titlu}”` : ''}`;
    }
    // 2.23.0 (hotărârea arhitectului, 1 dec.; metodologia 1.4, §9: „un responsabil, cu echipa lui, hotărăște”): sesiunea
    // de Jurnal a organizației o ține responsabilul ei (`tin`, contractul 1.21). Doar el hotărăște, schimbă și încheie;
    // ceilalți membri o văd, cu pregătirea asistentului de sistem, și pun observații de discutat. Operația îi refuză oricum.
    const tine = (d) => !d || !Array.isArray(d.tin) || !d.tin.length || d.tin.includes(eu());
    const cineTine = (d) => (d && Array.isArray(d.tin) && d.tin.length ? d.tin.map((x) => prenume(numeOm(x))).join(', ') : 'cine răspunde de organizație');
    function doarVede(d) {
      return h('p', { clasa: 'linie-linistita doar-vede' }, ic('eye'), h('span', { text: `Hotărăște ${cineTine(d)}, care ține sesiunea de Jurnal: răspunde de organizație. Tu o vezi; dacă ai ceva de spus, pune o observație de discutat, mai jos.` }));
    }
    // Pentru cine nu ține sesiunea: o observație nouă, pusă direct de discutat (`observatie.adauga`, apoi `observatie.deDiscutat`).
    function puneDeDiscutat() {
      const camp = h('textarea', { rows: '3', maxlength: '2000', placeholder: 'de exemplu: clienții întreabă de două ori de termen; cred că e de la confirmare' });
      const subiect = h('input', { type: 'text', maxlength: '80', placeholder: 'de exemplu: termenul spus de două ori' });
      const trimite = () => {
        const text = camp.value.trim();
        if (!text) { anunta('Scrie ce vrei să discutați.'); return; }
        P.operatie('observatie.adauga', Object.assign({ text }, subiect.value.trim() ? { subiect: subiect.value.trim() } : {})).then((r) => {
          if (r.eroare) { anunta(r.eroare.mesaj); return null; }
          return P.operatie('observatie.deDiscutat', { id: r.element.id }).then((r2) => {
            if (r2.eroare) { anunta(`Observația e în Jurnal, dar n-a putut fi pusă de discutat: ${r2.eroare.mesaj}`); return null; }
            camp.value = ''; subiect.value = '';
            return P.incarca().then(() => { sesiunile(true); randeaza(); spune('Observația e de discutat: apare în sesiunea de Jurnal.'); });
          });
        });
      };
      return h('section', { clasa: 'pune-de-discutat' }, h('h2', {}, ic('lightbulb'), 'Ai ceva de discutat?'),
        h('label', { clasa: 'camp' }, h('span', { text: 'Ce vrei să discutați' }), camp),
        h('label', { clasa: 'camp' }, h('span', { text: 'Pe scurt, dacă vrei' }), subiect),
        h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'button', laclick: trimite }, ic('send'), h('span', { text: 'Pune-o de discutat' }))));
    }
    function corpObs(o, rand, deschisa, oameni, poate, d) {
      const c = o.campuri;
      const despre = c.despre ? stare.idx.element(c.despre) : null;
      return [
        h('p', { clasa: 'de-unde-obs' }, avatar(c.de), h('span', { text: [prenume(L.numeResponsabil(stare.idx, c.de)), L.zi(c.la), despreObs(despre)].filter(Boolean).join(' · ') })),
        h('blockquote', { clasa: 'vorba-obs', text: c.text }),
        rand ? h('p', { clasa: 'inchis-linie' }, ic('circle-check'), h('b', { text: rand.iesire ? `Hotărât: ${numeIesire(rand.iesire)}.` : 'Rămâne de discutat.' }), /^rămâne de discutat\.?$/i.test(rand.hotarare) ? null : h('span', { text: rand.hotarare }),
          rand.legatura && stare.idx.element(`task:${rand.legatura}`) ? h('a', { href: `#/task/${rand.legatura}`, text: 'taskul' }) : null,
          rand.legatura && rand.iesire === 'proiect' && stare.idx.element(`proiect:${rand.legatura}`) ? h('a', { href: `#/proiect/${rand.legatura}`, text: 'proiectul' }) : null,
          poate && deschisa && G() && G().areLista('iesire-propusa') ? h('button', { clasa: 'buton text mic', type: 'button', laclick: () => G().actiune('razgandire', lucrul(o)) }, ic('history'), h('span', { text: 'Schimbă' })) : null)
          : [pregatirea(o), poate ? alegeri(o, oameni) : doarVede(d)],
      ];
    }
    // „→ Un task: …”; la una rămasă fără alt cuvânt, doar „→ Rămâne de discutat”
    const textRand = (x) => { const t = numeIesire(x.iesire).replace(/^./, (k) => k.toUpperCase()); return !x.iesire && /^rămâne de discutat\.?$/i.test(x.hotarare) ? `→ ${t}` : `→ ${t}: ${x.hotarare}`; };
    function urma(s, incheiata) {
      if (!s || !s.observatii.length) return null;
      return h('section', { clasa: 'urma-sesiune' },
        h('h2', {}, ic('flag'), incheiata ? 'Urma sesiunii de Jurnal' : 'Ce s-a hotărât până acum'),
        h('ul', { clasa: 'randuri' }, s.observatii.map((x) => { const o = stare.idx.element(`observatie:${x.id}`); return h('li', {}, h('div', { clasa: 'rand' }, o ? avatar(o.campuri.de) : null,
          h('div', {}, o ? h('a', { clasa: 'titlu', href: `#/observatie/${x.id}`, text: x.titlu }) : h('b', { text: x.titlu }), h('span', { clasa: 'sub', text: textRand(x) })))); })),
        incheiata ? h('p', { clasa: 'mic', text: `Păstrată în memoria organizației, la hotărâri (memorie/decizii/${s.id}.md). Nu se mai rescrie.` }) : null);
    }
    function trecute(d, faraPrima) {
      const l = (d ? d.trecute : []).slice(faraPrima ? 1 : 0);
      if (!l.length) return null;
      return LC.randuri([LC.rand({ cheie: 'trecute', titlu: 'Sesiunile de Jurnal trecute', iconita: 'history', rezumat: `${l.length} · ultima pe ${L.zi(l[0].data || l[0].la)}`,
        corp: () => LC.randuri(l.map((s, i) => LC.rand({ cheie: `trecuta-${i}`, titlu: `${L.zi(s.data || s.la)} · ${s.observatii.length === 1 ? 'o hotărâre' : cate(s.observatii.length, 'o hotărâre', 'hotărâri')}`,
          rezumat: `au fost ${s.auFost.map((x) => prenume(numeOm(x))).join(', ') || '—'}`,
          corp: () => h('ul', { clasa: 'titluri' }, s.observatii.map((x) => h('li', {}, h('span', { clasa: 'st' }, h('b', { text: x.titlu }), h('span', { clasa: 'sub', text: textRand(x) }))))) })), 'in-rand') })]);
    }
    function sesiune() {
      if (org().campuri.fel !== 'organizatie') return [inapoi('#/jurnal', 'Jurnalul Operațional'), h('h1', { text: 'Sesiunea de Jurnal e a unei organizații' })];
      const d = sesiunile();
      const cap0 = [inapoi('#/jurnal', 'Jurnalul Operațional'), susFel('sesiunea de Jurnal')];
      if (!d) return [...cap0, h('h1', { text: 'Sesiunea de Jurnal a organizației' }), h('p', { clasa: 'mic', text: sj.eroare || 'Citesc sesiunile de Jurnal…' })];
      const deschisa = d.deschisa;
      const poate = tine(d);
      const pentruCeilalti = poate ? null : puneDeDiscutat();
      const hotarate = deschisa ? deschisa.observatii : [];
      const ramase = deDiscutat().filter((o) => !hotarate.some((x) => x.id === o.id && x.iesire));
      // observațiile sesiunii: cele hotărâte aici (în ordinea hotărârii), apoi cele încă de discutat
      const lista = [...hotarate.map((x) => stare.idx.element(`observatie:${x.id}`)).filter(Boolean), ...ramase.filter((o) => !hotarate.some((x) => x.id === o.id))];
      const resp = respOrg();
      const oameni = stare.inst.actori.filter((x) => x.tip === 'om').map((x) => ({ ref: x.ref, nume: x.nume }));
      // 2.24.0 (proba 122): „Au venit” pornește cu toți membrii bifați, ca urma să aibă pe cine arată pagina; cine n-a
      // venit se debifează
      if (!sj.auFost) sj.auFost = new Set(deschisa ? deschisa.auFost : [eu(), ...oameni.map((x) => x.ref)]);
      // încheiată: ultima sesiune s-a încheiat azi; ce e încă de discutat (rămas din ea sau venit între timp) se spune
      // dedesubt, cu „Discutați acum”
      const ultima = d.trecute[0];
      if (!deschisa && ultima && ultima.data === azi() && !sj.inca) {
        const ram = ultima.observatii.filter((x) => !x.iesire).length;
        return [...cap0,
          h('h1', { text: `Sesiunea de Jurnal a organizației, ${ZILE[new Date().getDay()]} ${L.zi(ultima.data)}` }),
          h('p', { clasa: 'fraza', text: `Încheiată${ultima.incheiataLa ? ` la ${ora(ultima.incheiataLa)}` : ''}. A ținut-o ${prenume(numeOm(ultima.tinutaDe))}; au fost ${ultima.auFost.map((x) => prenume(numeOm(x))).join(', ')}. Fiecare om care a scris o observație vede ce s-a hotărât la ea.` }),
          h('section', { clasa: 'cerere sesiune' }, h('div', { clasa: 'de-la' }, h('span', { clasa: 'fel-cerere' }, ic('circle-check'), 'Încheiată')),
            h('h1', { text: `${cate(ultima.observatii.length, 'O observație', 'observații')}: ${ram ? `${ultima.observatii.length - ram === 1 ? 'una hotărâtă' : cate(ultima.observatii.length - ram, 'una hotărâtă', 'hotărâte')}, ${ram === 1 ? 'una rămâne' : `${ram} rămân`}` : 'toate hotărâte'}` }),
            lista.length ? h('p', { clasa: 'explica' }, `De discutat la sesiunea de Jurnal următoare: ${lista.map((o) => `„${o.titlu}”`).join(', ')}. `,
              poate ? h('button', { clasa: 'buton text', type: 'button', laclick: () => { sj.inca = true; sj.curent = null; randeaza(); } }, 'Discutați acum') : null) : null),
          urma(ultima, true), pentruCeilalti, trecute(d, true)];
      }
      if (!deschisa && !lista.length) {
        return [...cap0, h('h1', { text: 'Nimic de discutat' }),
          h('p', { clasa: 'fraza', text: 'Nicio observație nu e pusă de discutat, în toată organizația. Cine răspunde le-a închis singur, cu o lămurire sau cu un task. Sesiunea de Jurnal se poate sări.' }),
          pentruCeilalti, trecute(d)];
      }
      const n = lista.length;
      const nHot = hotarate.filter((x) => lista.some((o) => o.id === x.id)).length;
      const auVenit = h('div', { clasa: 'au-venit' }, h('span', { clasa: 'et-mic', text: 'Au venit' }),
        oameni.map((x) => h('label', { clasa: 'om-bifa' }, h('input', { type: 'checkbox', checked: sj.auFost.has(x.ref) || null, disabled: poate ? null : true, lachange: (ev) => { if (ev.target.checked) sj.auFost.add(x.ref); else sj.auFost.delete(x.ref); } }), avatar(x.ref), prenume(x.nume))),
        h('span', { clasa: 'progres' }, h('span', { clasa: 'bara-p' }, h('i', { style: `width:${n ? Math.round((nHot / n) * 100) : 0}%` })), `${nHot} din ${n} hotărâte`));
      const cap = [...cap0, h('h1', { text: 'Sesiunea de Jurnal a organizației' }),
        h('p', { clasa: 'fraza', text: [deschisa ? `Deschisă ${L.ziRelativa(deschisa.la)}, la ${ora(deschisa.la)}` : `${ZILE[new Date().getDay()].replace(/^./, (k) => k.toUpperCase())}, ${L.zi(azi())}`, `ține ${deschisa ? prenume(numeOm(deschisa.tinutaDe)) : resp ? prenume(numeOm(resp)) : 'cine răspunde de organizație'}`, `${cate(n, 'o observație', 'observații')} de discutat, din toată organizația`].join(' · ') + '.' }),
        auVenit];
      // câte una (4A): prima nehotărâtă, sau cea aleasă cu „Înapoi” / „Sari peste”
      const primaNehot = lista.findIndex((o) => !hotarate.some((x) => x.id === o.id));
      let i = sj.curent != null && sj.curent < n ? sj.curent : primaNehot;
      if (i < 0) {
        return [...cap,
          h('section', { clasa: 'cerere sesiune' }, h('div', { clasa: 'de-la' }, h('span', { clasa: 'fel-cerere' }, ic('circle-check'), 'Toate hotărâte'),
            h('span', { clasa: 'sari' }, n ? h('button', { clasa: 'buton text mic', type: 'button', laclick: () => { sj.curent = n - 1; randeaza(); }, text: '‹ Înapoi' }) : null)),
            h('h1', { text: 'Ați trecut prin toate' }),
            h('p', { clasa: 'explica', text: poate ? 'La încheiere, urma sesiunii de Jurnal rămâne în memoria organizației, la hotărâri, și nu se mai rescrie.' : `O încheie ${cineTine(d)}; urma ei rămâne apoi în memoria organizației, la hotărâri.` }),
            poate ? h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton mare', type: 'button', laclick: () => {
              scrie('sesiuneJurnal.incheie', { id: deschisa.id, auFost: [...sj.auFost] }, { mesaj: 'Sesiunea de Jurnal e încheiată; urma ei e în memoria organizației.', dupa: () => { sj.auFost = null; sesiunile(true); } });
            } }, ic('flag'), h('span', { text: 'Încheie sesiunea de Jurnal' }))) : null),
          urma(deschisa, false), pentruCeilalti, trecute(d)];
      }
      const o = lista[i];
      const rand = hotarate.find((x) => x.id === o.id) || null;
      return [...cap,
        h('section', { clasa: 'cerere sesiune' },
          h('div', { clasa: 'de-la' }, h('span', { clasa: 'fel-cerere' }, ic('lightbulb'), `Observația ${i + 1} din ${n}`),
            h('span', { clasa: 'sari' }, i > 0 ? h('button', { clasa: 'buton text mic', type: 'button', laclick: () => { sj.curent = i - 1; randeaza(); }, text: '‹ Înapoi' }) : null,
              i < n - 1 ? h('button', { clasa: 'buton text mic', type: 'button', laclick: () => { sj.curent = i + 1; randeaza(); }, text: rand ? 'Următoarea ›' : 'Sari peste ›' }) : null)),
          h('h1', { text: o.titlu }), corpObs(o, rand, !!deschisa, oameni, poate, d)),
        urma(deschisa, false), pentruCeilalti, trecute(d)];
    }

    // ---------- 6. Pagina asistentului de sistem (6B) ----------

    const REZ = { reusita: 'reușită', blocata: 'blocată', esuata: 'eșuată', sarita: 'sărită', asteapta: 'așteaptă', recuperata: 'recuperată' };
    const LUNA = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
    const dolari = (n) => `${Number(n).toFixed(2).replace('.', ',')} $`;
    const VORBE_MANDAT = { citeste: 'citește', cauta: 'caută', 'scrie-observatii': 'scrie observații în Jurnal', 'redacteaza-ciorne': 'redactează ciorne', 'trimite-in-afara': 'trimite în afară' };
    const vorbaMandat = (x) => VORBE_MANDAT[x] || String(x).replace(/-/g, ' ');
    // Procesele periodice ale asistentului de sistem: ale organizației, cu o activitate autonomă a rolului lui (excepția de la
    // „nimic singur până la nivelul 5”, ca somnul: întreținerea frameworkului; mandatul din planul nivelului 2).
    // 2.24.0: procesele lui sunt despre founderOS (`grup: founderos`), deci nu se mai scot după grup (se arăta „nimic
    // singur deocamdată” și după onboarding); cele „în probă” se spun, fiindcă ceasul nu le rulează singur.
    function periodice(r) {
      const ale = new Set(stare.idx.toate('activitate').filter((a) => a.campuri.rol === r.id && a.campuri.felDeLucru === 'autonom').map((a) => a.id.split('/')[0]));
      return stare.idx.toate('proces').filter((p) => ale.has(p.id));
    }
    function ceFace(r) {
      const l = periodice(r);
      const rulari = (stare.inst.rulari || []).filter((x) => x.rol === r.id);
      const ultima = rulari[0] || null;
      const oprite = l.filter((p) => p.campuri.declansator.cadenta === 'niciodata' || p.stare === 'pauza');
      const inProba = l.filter((p) => p.stare === 'proba' && !oprite.includes(p));
      const merg = l.length - oprite.length - inProba.length;
      const rez = !l.length ? 'nimic singur deocamdată · întâi onboardingul'
        : !merg && inProba.length ? `nimic singur încă: ${inProba.length === 1 ? 'procesul lui periodic e' : 'procesele lui periodice sunt'} în probă, până la sfârșitul onboardingului`
          : `${cate(merg, 'un proces periodic', 'procese periodice')}, singur${oprite.length ? ` (${cate(oprite.length, 'unul oprit', 'oprite')})` : ''}${inProba.length ? ` (${cate(inProba.length, 'unul în probă', 'în probă')})` : ''}${ultima ? ` · ultima ${L.ziRelativa(ultima.la)} la ${ora(ultima.la)}` : ''}`;
      return LC.rand({ cheie: 'ce-face', titlu: 'Ce face', iconita: 'bot', rezumat: rez,
        corp: () => [strat('repeat', 'Singur, procesele lui periodice'),
          l.length ? h('ul', { clasa: 'titluri' }, l.map((p) => {
            const oprit = oprite.includes(p);
            const u = p.campuri.ultimulRezultat;
            const proba = !oprit && inProba.includes(p);
            return h('li', {}, h('span', { clasa: 'st' }, h('a', { href: `#/proces/${p.id}` }, h('b', { text: p.titlu })), h('span', { clasa: 'sub', text: oprit ? (p.campuri.declansator.text || 'oprit') : proba ? `în probă: nu rulează singur până nu-l pornește ${numele()}, la sfârșitul onboardingului` : u ? `ultima: ${L.ziRelativa(u.la)}, la ${ora(u.la)}${u.rezumat ? ` · ${u.rezumat}` : ''}` : 'n-a rulat încă' })),
              h('span', { clasa: `cand-mic${oprit || proba ? ' oprit' : ''}`, text: oprit ? 'niciodată' : proba ? 'în probă' : p.campuri.declansator.cand || p.campuri.declansator.text }));
          })) : golMic('Procesele lui periodice (verificarea din când în când, pregătirea sesiunii de Jurnal) se pun la sfârșitul onboardingului, cu „Ce verific și când”.', 'repeat'),
          strat('users', 'Cu oamenii'), h('p', { clasa: 'strat-text', text: 'Scrie procesele cu voi, până când un proces are asistentul rolului lui; apoi doar verifică forma. Ține obiectele organizației, promisiunea de valoare și numele lor. Pregătește sesiunea de Jurnal și propune o ieșire la fiecare observație.' })] });
    }
    function ceStie(r) {
      const pm = A.memorie ? A.memorie() : null;
      if (pm && r.campuri.memorie) return pm.ceStie(r, { href: `#/agent/${r.id}/memorie` });
      const c = r.campuri.caiet || { numar: null, note: [] };
      return LC.rand({ cheie: 'ce-stie', titlu: 'Ce știe', iconita: 'book-open', rezumat: [r.campuri.pachet ? 'Metodologia Organizația adaptivă, din pachet' : 'Metodologia Organizația adaptivă', c.numar ? cate(c.numar, `o notă despre ${numeOrg()}`, `note despre ${numeOrg()}`) : `nimic despre ${numeOrg()} încă`].join(' · '),
        corp: () => h('p', { clasa: 'mic', text: 'Nu știe meseria organizației: o știu oamenii și, la nivelul 3, asistenții rolurilor. Unde nu știe încă felul vostru, spune: „aici nu știu încă”.' }) });
    }
    function ceAreVoie(r) {
      const m = r.campuri.mandat || { faceSingur: [], intreabaOmul: [], nuFace: [] };
      const l = (x) => (x.length ? x.map(vorbaMandat).join(', ') : '—');
      return LC.rand({ cheie: 'ce-are-voie', titlu: 'Ce are voie', iconita: 'shield-check', rezumat: 'citește tot modelul și propune; nu schimbă singur modelul',
        corp: () => h('dl', { clasa: 'io' },
          h('dt', { text: 'Face singur' }), h('dd', { text: m.faceSingur.length ? l(m.faceSingur) : 'citește modelul, Jurnalul și memoria; scrie observații în Jurnal; pregătește sesiunea de Jurnal' }),
          h('dt', { text: 'Doar cu acordul omului' }), h('dd', { text: m.intreabaOmul.length ? l(m.intreabaOmul) : 'orice schimbare a modelului: procese, activități, obiecte, promisiunea, strategia, fișele rolurilor' }),
          h('dt', { text: 'Nu face' }), h('dd', { text: m.nuFace.length ? l(m.nuFace) : 'nu hotărăște în sesiunea de Jurnal; nu trimite nimic în afara organizației' })) });
    }
    function catCosta(r) {
      const c = r.campuri.cost;
      const luna = c ? LUNA[Number(c.luna.slice(5, 7)) - 1] : LUNA[new Date().getMonth()];
      const total = !c || (!c.rulari.numar && !c.sesiuni.numar) ? 'nimic încă' : c.total != null ? dolari(c.total) : 'costul nu se știe';
      // 2.23.0 (contractul 1.21; Liviu, 1 dec.: „la fiecare agent modelul”): pe ce model rulează singur
      const m = L.modelulRularii(r);
      return LC.rand({ cheie: 'cat-costa', titlu: 'Cât costă', iconita: 'trending-up', rezumat: `${luna}: ${total}${c && c.rulari.numar ? ` · ${cate(c.rulari.numar, 'o rulare', 'rulări')}` : ''}${m ? ` · rulează singur pe ${m.nume}` : ''}`,
        corp: () => [m ? h('dl', { clasa: 'io' }, h('dt', { text: 'Rulează singur pe' }), h('dd', { text: `${m.nume}, ${m.din}` })) : null,
          m ? h('p', { clasa: 'mic', text: m.cum }) : null,
          h('p', { clasa: 'mic', text: 'Verificările lui și pregătirile sesiunii de Jurnal. Fără discuțiile din chat: aplicația nu le vede.' })] });
    }
    // Locul unui lucru găsit, din ce privește observația („Procesul „Comanda de tipar””).
    function locul(o) {
      const d = o.campuri.despre;
      const e = d ? stare.idx.element(d) : null;
      if (e) return [{ proces: 'workflow', activitate: 'workflow', subproces: 'workflow', macroproces: 'workflow', rol: 'users', proiect: 'folder-kanban', strategie: 'trending-up' }[e.tip] || 'lightbulb', despreObs(e)];
      return ['notebook-pen', d === 'founderos' ? 'programul founderOS' : 'organizația'];
    }
    function propunerea(o) {
      const c = o.campuri;
      const cine = (c.seOcupa || []).find((x) => /^om:/.test(x));
      const fel = c.alegeri.length ? `întrebare pentru ${cine ? prenume(numeOm(cine)) : 'cine răspunde'}` : o.stare === 'de_discutat' ? 'în sesiunea de Jurnal' : 'observație în Jurnal';
      const st = o.stare === 'inchisa' ? ['ok', c.alegere ? `ales: „${c.alegere}”` : `închisă${c.urmare ? `: ${({ nimic: 'o lămurire', task: 'un task', proiect: 'un proiect', ajustare: 'schimbarea modelului', strategie: 'pentru strategie' })[c.urmare] || c.urmare}` : ''}`]
        : c.alegeri.length ? ['cere', 'așteaptă răspuns'] : o.stare === 'de_discutat' ? ['', c.pregatire ? 'de discutat, pregătită' : 'de discutat'] : o.stare === 'noua' ? ['cere', 'de analizat'] : ['', 'analizată'];
      return h('span', { clasa: 'propus-r' }, ic('arrow-down'), h('span', {}, h('span', { clasa: 'fel-element', text: fel }), h('a', { href: `#/observatie/${o.id}`, text: c.recomandare ? `propune „${c.recomandare}”` : 'deschide observația' })), h('span', { clasa: `stare ${st[0]}`, text: st[1] }));
    }
    function gasitSiPropus(r) {
      const rulari = (stare.inst.rulari || []).filter((x) => x.rol === r.id);
      const ultima = rulari[0] || null;
      const ale = stare.idx.toate('observatie').filter((o) => o.campuri.de === `rol:${r.id}`);
      if (!ultima && !ale.length) {
        return LC.rand({ cheie: 'gasit', titlu: 'Ultima verificare', iconita: 'list-checks', rezumat: 'niciuna încă · prima, după onboarding',
          corp: () => golMic('Prima verificare rulează după onboarding, cu procesul lui periodic. Aici vei vedea ce a găsit, fiecare lucru cu propunerea lui: o întrebare, o observație în Jurnal sau un rând în sesiunea de Jurnal.', 'list-checks') });
      }
      // ce a scris asistentul de sistem de la ultima lui rulare (cu un minut înainte, cât pornește); fără rulare, ce a scris în 7 zile
      const prag = ultima ? Date.parse(ultima.la) - 60000 : Date.now() - 7 * 864e5;
      const gasite = ale.filter((o) => Date.parse(o.campuri.la) >= prag).sort((a, b) => String(a.campuri.la).localeCompare(String(b.campuri.la)));
      const asteapta = gasite.filter((o) => o.stare !== 'inchisa' && (o.campuri.alegeri.length || o.stare === 'noua')).length;
      const cand = ultima ? `${L.ziRelativa(ultima.la)}, ${L.zi(ultima.la)}` : 'în ultimele 7 zile';
      return LC.rand({ cheie: 'gasit', titlu: 'Ce a găsit și ce a propus', iconita: 'list-checks',
        rezumat: `${cand} · ${gasite.length ? `${cate(gasite.length, 'un lucru', 'lucruri')}, fiecare cu propunerea lui` : 'nimic de spus'}${asteapta ? ` · ${asteapta === 1 ? 'unul așteaptă răspuns' : `${asteapta} așteaptă răspuns`}` : ''}`,
        semn: asteapta ? h('span', { clasa: 'stare cere', text: 'așteaptă răspuns' }) : null,
        corp: () => [
          ultima ? h('p', { clasa: 'mic', text: `Rularea: ${L.ziRelativa(ultima.la)}, la ${ora(ultima.la)} · ${REZ[ultima.rezultat] || ultima.rezultat}${ultima.rezumat ? ` · ${ultima.rezumat}` : ''}.` }) : null,
          gasite.length ? h('ul', { clasa: 'perechi' }, gasite.map((o) => {
            const [i, t] = locul(o);
            const judecata = String(o.campuri.text || '').replace(/\s+/g, ' ').trim();
            return h('li', {}, h('span', { clasa: 'loc-v' }, ic(i), t), h('b', { text: o.titlu }),
              judecata && judecata !== o.titlu ? h('span', { clasa: 'sub judecata', text: judecata.length > 260 ? `${judecata.slice(0, 259)}…` : judecata }) : null,
              c0(o), propunerea(o));
          })) : golMic('Ultima verificare n-a găsit nimic de spus.', 'circle-check'),
          h('p', { clasa: 'mic', text: `${Numele()} nu schimbă singur modelul: propune, iar omul hotărăște.` })] });
    }
    const c0 = (o) => (o.campuri.motiv && o.campuri.recomandare ? h('span', { clasa: 'sub', text: `De ce: ${o.campuri.motiv}` }) : null);
    function pachetul(r) {
      const p = r.campuri.onboardingPasi;
      const f = p ? p.filter((x) => x.facut).length : 0;
      const onb = r.campuri.onboarding === 'incheiat' ? 'onboardingul, încheiat' : p ? `onboardingul, ${f} din ${p.length}` : r.campuri.onboarding === 'de-facut' ? 'onboardingul, de făcut' : null;
      return LC.rand({ cheie: 'pachet', titlu: 'Pachetul și onboardingul', iconita: 'package', rezumat: [r.campuri.pachet || 'scris în organizație', onb].filter(Boolean).join(' · '),
        semn: r.campuri.onboarding === 'de-facut' ? h('span', { clasa: 'stare cere', text: 'de făcut' }) : null,
        corp: () => [h('p', { clasa: 'mic', text: `Vine cu orice organizație, cum asistentul personal vine cu omul. Meseria lui se aduce la zi de la autorul pachetului; ce a învățat în ${numeOrg()} nu se atinge.` }),
          r.campuri.onboarding === 'de-facut' ? inChat('Spune-i', `${numele()}, hai să facem onboardingul`) : null] });
    }
    // Numele la care vine: personajul, celelalte și numele canonic; fără personaj, cum i se dă unul.
    function chemat(r) {
      const alte = r.campuri.raspundeLa || [];
      if (r.campuri.numePropriu) return ` Vine la „${r.campuri.numePropriu}”, dar și la ${alte.map((x) => `„${x}”`).join(', ')}${alte.length ? ' sau ' : ''}„${L.NUME_DE_SISTEM}”.`;
      return ' Dacă vreți, îi dați un personaj: administratorul organizației îi spune, în chat, cum îl cheamă.';
    }
    function paginaDeSistem(r) {
      return [
        inapoi('#/roluri', 'Rolurile'),
        susFel('asistent · al organizației'),
        h('div', { clasa: 'cap-cu-avatar' }, avatarDeSistem(true), h('h1', { text: Numele() }), h('span', { clasa: 'eticheta-agent', text: r.campuri.numePropriu ? 'asistentul de sistem' : 'asistent' })),
        h('p', { clasa: 'fraza', text: `Ține ontologia ${numeOrg()} și felul în care lucrați după Metodologia Organizația adaptivă. Verifică din când în când, judecă și propune; voi hotărâți.` }),
        h('p', { clasa: 'mic', text: `Vine cu organizația, cum asistentul personal vine cu omul. Același pentru toți: oricine din ${numeOrg()} îi poate vorbi.${chemat(r)}${r.stare === 'pregatit' ? ' E pus, dar nepornit.' : ''}` }),
        LC.randuri([ceFace(r), ceStie(r), ceAreVoie(r), catCosta(r), gasitSiPropus(r), pachetul(r)]),
        r.campuri.text ? h('details', { clasa: 'lacerere' }, h('summary', { text: 'Fișa întreagă' }), h('pre', { text: r.campuri.text })) : null,
      ];
    }

    return {
      esteDeSistem, rolDeSistem, numele, Numele, alLui, blocPromisiune, randProfiluri, promisiuneaMica, placaInstalare, continutInstalare, randNivel,
      spreObiecte, obiecte, obiect, spreSesiune, sesiune, paginaDeSistem, sesiunile,
      // 2.37.0: și pagina Sistemului Operațional pornește discuții cu asistentul de sistem (ordinea fluxului, nepotrivirile)
      cuAsistentulDeSistem,
    };
  };
}(typeof self !== 'undefined' ? self : this));
