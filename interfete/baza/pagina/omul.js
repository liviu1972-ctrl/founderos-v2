// Pagina omului (§13, nivelul 1; macheta aprobată, lucru/machete/h-drumul-pe-niveluri.html): aplicația founderOS
// pornită pe locul personal. Chatul stă în stânga, în aplicația Claude; aici, puține plăci mari, iar omul intră în cea
// care îl interesează: „Instalarea” (cât nivelul are pași rămași), „Activitatea mea” adunată din organizațiile lui,
// doar de citit, asistentul („<Personaj>, asistenta ta”, cu ce face singură), calendarul (din rezultatul de dimineață)
// și „Organizațiile mele”. Pagina agentului e aceeași pentru orice agent (§13): aici o primește asistentul.
// Nu ține date: citește instantaneul locului personal, `GET /server/activitate` și `GET /server/destinatari` (cui scrie
// asistentul fără acord, 22 nov., §11); scrie prin operațiile contractului
// (un task legat de proiectul unei organizații se scrie acolo, prin serverul ei: `POST /server/task-organizatie`).
(function (radacina) {
  'use strict';

  radacina.PaginaOmului = function (P, A) {
    const { L, stare, h, ic, felul, cere, operatie, scrie, spune, anunta, deCopiat, formatat, valori } = P;
    const LC = radacina.LaCerere(P);
    // 2.19.0: gesturile pe lucrul pregătit (`gesturi.js`); fără componentă, rândurile propuse se arată fără gesturi
    const G = radacina.Gesturi ? radacina.Gesturi.creeaza(P, { randeaza: () => A.randeaza() }) : null;
    const pg = { formular: false, act: null, actPentru: null, actLa: 0, cerut: false, orgDeschisa: null };
    const ROL_ASISTENT = 'personal-asistent';

    // ---------- ce știe pagina ----------

    const idx = () => stare.idx;
    const ap = () => stare.inst.om.agentPersonal;
    const prenume = (n) => String(n || '').split(/\s+/)[0];
    const salut = () => { const o = new Date().getHours(); return o < 11 ? 'Bună dimineața' : o < 18 ? 'Bună ziua' : 'Bună seara'; };
    const doi = (n) => String(n).padStart(2, '0');
    const zi = (d) => `${d.getFullYear()}-${doi(d.getMonth() + 1)}-${doi(d.getDate())}`;
    const azi = () => zi(new Date());
    const ora = (moment) => { const d = new Date(moment); return Number.isNaN(d.getTime()) ? '' : `${d.getHours()}:${doi(d.getMinutes())}`; };
    const minute = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
    const LUNA = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
    const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
    // Genul personajului, pentru cuvintele plăcii („asistenta ta”, „singură”): întâi `gen:` din fișa rolului cu acest
    // personaj (22 nov., §13); doar în lipsa lui, din prenume („Ada” feminin, „Tudor” masculin; „Janice” are nevoie de fișă).
    // Un câmp al rolului cu acest personaj, din instantaneu (`gen`, `imagine`); null fără el.
    const dinFisa = (nume, camp) => {
      const n = String(nume || '').trim();
      if (!n || !stare.idx) return null;
      const r = idx().toate('rol').find((x) => x.campuri[camp] && String(x.campuri.personaj || '').trim() === n);
      return r ? r.campuri[camp] : null;
    };
    const genDinFisa = (nume) => dinFisa(nume, 'gen');
    const feminin = (nume) => { const g = genDinFisa(nume); return g ? g === 'feminin' : /a$/i.test(prenume(nume)); };
    const vorbe = (nume) => (feminin(nume)
      ? { asistent: 'asistenta ta', singur: 'singură', ea: 'ea', ei: 'ei', pagina: 'Pagina ei' }
      : { asistent: 'asistentul tău', singur: 'singur', ea: 'el', ei: 'lui', pagina: 'Pagina lui' });
    // „Adei”, „lui Tudor”: dativul și genitivul personajului, ca să nu iasă „lui Ada”.
    // „Adei”, „lui Tudor”; „agentului Yobi” (numele de afișat al agentului sistemului organizațional, logica.js)
    const alCui = (nume) => (/^(asistentul|agentul)\s/i.test(String(nume)) ? String(nume).replace(/^(asistentul|agentul)/i, 'asistentului') : feminin(nume) && /a$/i.test(String(nume)) ? `${String(nume).slice(0, -1)}ei` : `lui ${nume}`);
    // fața asistentului: poza de lângă fișa lui (`campuri.imagine`, 22 nov.), altfel litera
    const avatarAgent = (nume, mare) => P.cuPoza(h('span', { clasa: `avatar agent${mare ? ' mare' : ''}`, 'aria-hidden': 'true', text: L.initiale(nume) }), dinFisa(nume, 'imagine'));
    const eticheta = () => h('span', { clasa: 'eticheta-agent', text: 'asistent' });
    const inapoi = (href, text) => h('a', { clasa: 'inapoi', href }, ic('arrow-left'), text);
    // 2.8.0: rândul spre panoul de onboarding („Ce învață Ada despre tine · 3 din 7”; după minim, „Ce știe Ada despre
    // tine”), din `despre-tine.js`; fără el, nimic
    const sprePanou = (clasa) => { const pt = A.panou && A.panou(); return pt && ap() ? pt.intrare(clasa) : null; };

    // Procesele cu declanșator automat ale locului personal: ce face asistentul singur (§8). Cele despre founderOS nu.
    const proceseAuto = () => idx().toate('proces').filter((p) => ['timp', 'email'].includes(p.campuri.declansator.fel) && p.campuri.grup !== 'founderos');
    // Procesul de dimineață: cel numit așa sau primul care rulează înainte de prânz.
    const procesulDeDimineata = () => { const l = proceseAuto(); return l.find((p) => p.id === 'dimineata') || l.find((p) => /^\s*\d+/.test(p.campuri.declansator.ore || '') && parseInt(p.campuri.declansator.ore, 10) < 12) || null; };
    // „Ale tale” (hotărârea lui Liviu, 24 nov.): „Rutinele mele” de la prima rutină (și cele pe care asistentul le face
    // singur se numără; somnul locului, din grupul founderos, nu), „Proiectele mele” de la primul proiect sau prima arie.
    const areRutine = () => idx().toate('proces').some((p) => p.campuri.grup !== 'founderos');
    const areProiecte = () => idx().toate('proiect').length > 0 || idx().toate('strategie').length > 0;
    // Asistenții omului: rolurile lui personale cu agent; asistentul principal întâi. Din 27 dec. (§7, „Asistentul nou,
    // făcut în loc”), și cei care lucrează doar în locul personal (fără `personal-` în id): sunt tot ai lui.
    const asistentii = () => idx().toate('rol').filter((r) => (/^personal-/.test(r.id) || stare.inst.loc.fel === 'personal') && r.campuri.areAgent)
      .sort((x, y) => (x.id === ROL_ASISTENT ? -1 : y.id === ROL_ASISTENT ? 1 : 0));
    // Drumul unei adrese pe locul personal: ce n-are capitol aici duce la pagina asistentului. Rolurile sunt asistenții.
    function drum(p) {
      if (p[0] === 'roluri') return ['agent', ROL_ASISTENT];
      if (p[0] === 'rol') return ['agent', asistentii().some((r) => r.id === p[1]) || /^personal-/.test(p[1] || '') ? p[1] : ROL_ASISTENT];
      return p;
    }

    // „Activitatea mea” adunată (`GET /server/activitate`): se cere la un instantaneu nou (cel mult o dată pe minut) și,
    // singură, la ritmul recitirii paginii (2 dec.: ales de om, implicit 2 minute; la 10 minute fără mouse și tastatură).
    function activitatea(fortat) {
      if (pg.cerut || (!fortat && pg.actPentru === stare.inst.la && Date.now() - pg.actLa < 60000)) return;
      pg.cerut = true;
      cere('GET', '/server/activitate').then((r) => {
        pg.cerut = false;
        if (!r.json || r.json.eroare) return;
        const schimbat = JSON.stringify(r.json) !== JSON.stringify(pg.act);
        pg.act = r.json; pg.actPentru = stare.inst.la; pg.actLa = Date.now();
        if (schimbat && !stare.ciorna) A.randeaza();
      }).catch(() => { pg.cerut = false; });
    }
    const pasul = () => (P.pasulRecitirii ? P.pasulRecitirii() : 60000);
    setInterval(() => { if (!document.hidden && stare.inst && stare.inst.loc.fel === 'personal' && Date.now() - pg.actLa >= pasul()) activitatea(true); }, 15000);
    // Destinatarii omului (22 nov., §11; `GET /server/destinatari`, în afara contractului): cui scrie asistentul fără acord
    // și ce a plecat așa în ultimele 30 de zile. Se cere ca activitatea: la un instantaneu nou, cel mult o dată pe minut.
    const dg = { date: null, pentru: null, la: 0, cerut: false };
    function destinatarii() {
      if (stare.inst.loc.fel !== 'personal' || dg.cerut || (dg.pentru === stare.inst.la && Date.now() - dg.la < 60000)) return dg.date;
      dg.cerut = true;
      cere('GET', '/server/destinatari').then((r) => {
        dg.cerut = false;
        if (!r.json || r.json.eroare) return;
        const schimbat = JSON.stringify(r.json) !== JSON.stringify(dg.date);
        dg.date = r.json; dg.pentru = stare.inst.la; dg.la = Date.now();
        if (schimbat && !stare.ciorna) A.randeaza();
      }).catch(() => { dg.cerut = false; });
      return dg.date;
    }
    // Reîmprospătarea (comun.js; hotărârea lui Liviu, 24 nov.): activitatea adunată și destinatarii, forțat, fără desen;
    // desenează cine cheamă. Întoarce dacă s-a schimbat ceva; o cerere nereușită lasă ce era.
    function reimprospateaza() {
      const ia = (cale, vechi, pune) => cere('GET', cale).then((r) => {
        if (!r.json || r.json.eroare) return false;
        const schimbat = JSON.stringify(r.json) !== JSON.stringify(vechi());
        pune(r.json);
        return schimbat;
      }).catch(() => false);
      return Promise.all([
        ia('/server/activitate', () => pg.act, (j) => { pg.act = j; pg.actPentru = stare.inst.la; pg.actLa = Date.now(); }),
        ia('/server/destinatari', () => dg.date, (j) => { dg.date = j; dg.pentru = stare.inst.la; dg.la = Date.now(); }),
      ]).then((l) => l.some(Boolean));
    }
    const trimiseAzi = (d) => ((d && d.trimise) || []).filter((x) => L.ziLocala(x.la) === azi());
    const locuri = () => ((pg.act && pg.act.locuri) || []).filter((x) => !x.eroare);
    const aici = () => locuri().find((x) => x.curent) || null;
    // Celelalte locuri ale omului dau rânduri în „Activitatea mea”; la organizații nu se numără atelierul
    // (`atelier: true` în loc.yaml, §13): cu el singur, omul rămâne la pagina lui de nivelul 1.
    const altele = () => locuri().filter((x) => !x.curent && x.fel === 'organizatie');
    // Omul care are un atelier poate alege să-l vadă ca pe orice organizație (setarea `ateliere`, jos, la „Setările tale”).
    const atelierele = () => altele().filter((x) => x.atelier);
    const aratAtelierele = () => !!pg.act && pg.act.ateliere === 'aratate';
    const organizatii = () => altele().filter((x) => !x.atelier || aratAtelierele());
    // Rândul din „Setările tale”: doar la omul care are un atelier.
    function setari() {
      if (!atelierele().length) return [];
      const arat = aratAtelierele();
      return [{ iconita: 'package', text: 'Atelierele', dreapta: arat ? 'arătate' : 'ascunse', atr: {
        title: arat ? 'Ascunde atelierele: pagina ta arată ca a unui om fără organizații.' : `Arată ${atelierele().map((x) => x.nume).join(', ')} la „Organizațiile mele”.`,
        laclick: () => cere('POST', '/server/setari', { ateliere: arat ? 'ascunse' : 'aratate' }).then((r) => { if (r.json && r.json.eroare) { anunta(r.json.eroare.mesaj); return; } activitatea(true); }) } }];
    }

    // ---------- „Task nou” ----------

    function capOm() {
      return [
        h('div', { clasa: 'cap-pagina' },
          h('p', { clasa: 'unde' }, `${salut()}, `, h('b', { text: prenume(stare.inst.om.nume) }), '.'),
          h('button', { clasa: 'buton linie', type: 'button', 'aria-expanded': String(pg.formular), laclick: () => { pg.formular = !pg.formular; A.randeaza(); if (pg.formular) { const t = document.getElementById('tn-titlu'); if (t) t.focus(); } } }, ic('plus'), h('span', { text: 'Task nou' }))),
        pg.formular ? formularTask() : null,
      ];
    }
    // Proiectele omului (al lui sunt cele de care răspunde), pe locuri: cel personal și organizațiile lui.
    const proiecte = () => locuri().map((l) => ({ l, p: (l.randuri || []).filter((x) => x.tip === 'proiect') })).filter((x) => x.p.length);
    const dictare = () => {
      const a = ap();
      return a ? `pune-mi un task: sun la bancă, joi, un sfert de oră` : null;
    };
    function formularTask() {
      const pastila = (nume, val, text, ales) => h('label', {}, h('input', { type: 'radio', name: nume, value: val, checked: ales }), h('span', { text }));
      const poimaine = new Date(); poimaine.setDate(poimaine.getDate() + 2);
      const altaZi = h('input', { type: 'date', name: 'ziAlta', 'aria-label': 'Ziua', hidden: true });
      const altaDurata = h('input', { type: 'number', name: 'durataAlta', min: '5', step: '5', 'aria-label': 'Durata, în minute', placeholder: 'minute', hidden: true });
      const pr = proiecte();
      const form = h('form', { clasa: 'formular task-nou', novalidate: true, lachange: (ev) => {
        if (ev.target.name === 'zi') altaZi.hidden = ev.target.value !== 'alta';
        if (ev.target.name === 'durata') altaDurata.hidden = ev.target.value !== 'alta';
      }, lasubmit: (ev) => { ev.preventDefault(); puneTaskul(form); } },
      h('h3', { text: 'Task nou' }),
      h('label', { clasa: 'camp', for: 'tn-titlu' }, h('span', { text: 'Titlul' })),
      h('input', { type: 'text', id: 'tn-titlu', name: 'titlu', placeholder: 'de exemplu: sun la bancă pentru extras', autocomplete: 'off' }),
      h('fieldset', {}, h('legend', { clasa: 'camp', text: 'Ziua în care apare' }), h('div', { clasa: 'alegeri' },
        pastila('zi', 'azi', 'Azi', true), pastila('zi', 'maine', 'Mâine'), pastila('zi', 'poimaine', ZILE[poimaine.getDay()].replace(/^./, (c) => c.toUpperCase())), pastila('zi', 'alta', 'Altă zi')), altaZi),
      h('fieldset', {}, h('legend', { clasa: 'camp', text: 'Durata' }), h('div', { clasa: 'alegeri' },
        pastila('durata', '15', '15 min'), pastila('durata', '30', '30 min', true), pastila('durata', '60', '1 oră'), pastila('durata', '120', '2 ore'), pastila('durata', 'alta', 'Altă durată')), altaDurata),
      // doar dacă omul are proiecte; altfel alegerea lipsește (S52)
      pr.length ? [h('label', { clasa: 'camp', for: 'tn-proiect' }, h('span', { text: 'Proiectul' })),
        h('select', { id: 'tn-proiect', name: 'proiect' }, h('option', { value: '', text: 'Fără proiect' }),
          // `label` nu trece prin h(), care ia „la…” drept ascultător: se pune pe element
          pr.map(({ l, p }) => Object.assign(h('optgroup', {}, p.map((x) => h('option', { value: `${l.id}|${x.id}`, text: x.titlu }))), { label: l.curent ? 'Ale tale' : l.nume })))] : null,
      h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton', type: 'submit', text: 'Pune taskul' }), h('button', { clasa: 'buton text', type: 'button', text: 'Renunță', laclick: () => { pg.formular = false; stare.ciorna = false; A.randeaza(); } })),
      dictare() ? h('p', { clasa: 'mic dictat' }, `Sau spune-i ${alCui(ap().personaj)} în chat: `, h('q', { text: dictare() }), '.') : null);
      return form;
    }
    function puneTaskul(form) {
      const v = valori(form);
      if (!v.titlu) { anunta('Scrie titlul taskului.'); return; }
      const d = new Date();
      const ziLucru = v.zi === 'alta' ? v.ziAlta : zi(new Date(d.getFullYear(), d.getMonth(), d.getDate() + ({ azi: 0, maine: 1, poimaine: 2 }[v.zi] || 0)));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ziLucru || '')) { anunta('Alege ziua în care apare taskul.'); return; }
      const durataMin = v.durata === 'alta' ? Number(v.durataAlta) : Number(v.durata);
      if (!Number.isInteger(durataMin) || durataMin <= 0) { anunta('Spune cât durează, în minute.'); return; }
      const [locId, proiect] = (v.proiect || '').split('|');
      const cand = ziLucru === azi() ? 'azi' : `pe ${L.zi(ziLucru)}`;
      const gata = () => { pg.formular = false; stare.ciorna = false; };
      if (proiect && aici() && locId !== aici().id) {
        // legat de proiectul unei organizații: se scrie acolo, prin operația ei (§7)
        const org = altele().find((x) => x.id === locId);
        cere('POST', '/server/task-organizatie', { loc: locId, titlu: v.titlu, proiect, ziLucru, durataMin }).then((r) => {
          if (r.json.eroare) { anunta(r.json.eroare.mesaj); return; }
          gata(); activitatea(true); A.randeaza();
          spune(`„${v.titlu}” e scris în ${org ? org.nume : locId}, la proiectul lui; apare ${cand} în Activitatea mea.`);
        });
        return;
      }
      scrie('task.creeaza', Object.assign({ titlu: v.titlu, responsabil: `om:${stare.inst.om.id}`, ziLucru, durataMin }, proiect ? { proiect } : {}),
        { dupa: () => { gata(); activitatea(true); }, mesaj: `„${v.titlu}” apare ${cand} în Activitatea mea.` });
    }

    // ---------- plăcile ----------

    // Rândurile de azi: întâi ce vine din organizații, apoi taskurile personale.
    function randurileZilei() {
      const din = altele().flatMap((l) => (l.randuri || []).map((x) => ({ ...x, loc: l })));
      const ale = aici() ? (aici().randuri || []).filter((x) => x.tip !== 'proiect').map((x) => ({ ...x, loc: aici() })) : [];
      return { din, ale };
    }
    const durataTotala = ({ din, ale }) => [...din, ...ale].reduce((s, x) => s + (x.durataMin || 0), 0);
    const propuseRamase = () => proceseAuto().reduce((s, p) => s + ((p.campuri.ultimulRezultat && p.campuri.ultimulRezultat.propuse) || []).filter((x) => !x.pastrat && !x.lasat).length, 0);
    // Propunerile de schimbare (hotărârea lui Liviu, 24 nov.): observațiile deschise ale locului personal, de ales pe
    // pagina asistentului.
    const propuneriDeschise = () => idx().toate('observatie').filter((o) => o.stare !== 'inchisa');
    // Eticheta plăcii pentru ce e de ales: taskuri propuse, propuneri de schimbare sau amândouă.
    function etDeAles(taskuri, propuneri) {
      if (taskuri && propuneri) return `${taskuri + propuneri} propuneri`;
      if (propuneri) return propuneri === 1 ? 'o propunere de schimbare' : `${propuneri} propuneri de schimbare`;
      return taskuri === 1 ? 'un task propus' : 'taskuri propuse';
    }

    // Pașii instalării se numără fără cei „dacă vrei” (§13, §22): ca în `instaleaza.js stare`.
    const numarPasi = (ins) => { const t = ins.pasi.filter((x) => !x.optional); return { facuti: t.filter((x) => x.stare === 'facut').length, din: t.length }; };

    function placile() {
      const inst = stare.inst;
      const lista = [];
      const ins = inst.instalare;
      if (ins && !ins.complet) {
        const { facuti, din } = numarPasi(ins);
        lista.push({ id: 'instalare', nr: din - facuti, titlu: 'Instalarea', et: `${facuti} din ${din} pași`, iconita: 'list-checks' });
      }
      const r = randurileZilei();
      const orgs = organizatii();
      const total = durataTotala(r);
      lista.push({ id: 'activitate', nr: r.din.length + r.ale.length, titlu: 'Activitatea mea',
        et: orgs.length ? `azi · ${r.din.length} din ${orgs.length === 1 ? orgs[0].nume : 'organizații'}` : `de făcut azi${total ? ` · ${minute(total)}` : ''}`, iconita: 'square-check-big' });
      const a = ap();
      if (a) {
        const ramase = propuseRamase();
        const schimbari = propuneriDeschise().length;
        // o rulare care n-a mers se vede de pe placă (S67): altfel omul nu află că dimineața a încercat și de ce
        const nereusite = proceseAuto().filter((p) => p.campuri.ultimulRezultat && ['blocata', 'esuata'].includes(p.campuri.ultimulRezultat.rezultat)).length;
        const deAprobat = (stare.inst.operatiiPregatite || []).length;
        // 2.12.0 (memoria organizației §3): ce ține de organizațiile omului, nehotărât, e tot de ales, la asistent
        const mo = A.memoriaOrg && A.memoriaOrg();
        const tin = mo ? mo.tinDeNumar() : 0;
        const et = nereusite ? (nereusite === 1 ? 'o rulare n-a mers: vezi de ce' : `${nereusite} rulări n-au mers: vezi de ce`)
          : deAprobat ? (deAprobat === 1 ? 'o operație de aprobat' : `${deAprobat} operații de aprobat`) : tin ? mo.etichetaTinDe() : ramase || schimbari ? etDeAles(ramase, schimbari) : 'nimic de ales';
        lista.push({ id: 'asistent', nr: ramase + schimbari + deAprobat + tin, titlu: `${a.personaj}, ${vorbe(a.personaj).asistent}`, et: `asistent al omului · ${et}`, avatar: a.personaj, alarma: ramase > 0 || schimbari > 0 || nereusite > 0 || deAprobat > 0 || tin > 0 });
      }
      const dim = procesulDeDimineata();
      const rez = dim && dim.campuri.ultimulRezultat;
      const ag = rez && rez.agenda && L.ziLocala(rez.la) === azi() ? rez.agenda : null;
      lista.push({ id: 'calendar', nr: ag ? ag.length : '–', titlu: 'Calendarul', et: ag ? (ag.length ? `${ag.length === 1 ? 'întâlnire' : 'întâlniri'} · prima la ${ag[0].ora.split('–')[0]}` : 'nicio întâlnire azi') : 'în calendarul tău', iconita: 'calendar' });
      if (orgs.length) {
        const n = orgs.reduce((s, l) => s + (l.randuri || []).length, 0);
        lista.push({ id: 'organizatii', nr: orgs.length, titlu: 'Organizațiile mele', et: `${orgs.length === 1 ? orgs[0].nume : `${orgs.length} organizații`} · ${n === 1 ? 'un lucru te așteaptă' : `${n} lucruri te așteaptă`}`, iconita: 'briefcase-business' });
      }
      return lista;
    }

    function acasa(placa) {
      activitatea();
      if (!placa && primaZi()) return paginaPrimaZi();
      const lista = placile();
      // 2.12.0: cât ceva ține de o organizație, nehotărât, placa asistentului stă deschisă de la început (macheta m)
      const mo = A.memoriaOrg && A.memoriaOrg();
      if (!placa && mo && mo.tinDeDeschis() && lista.some((x) => x.id === 'asistent')) placa = 'asistent';
      // lista instalării rămâne la îndemână și după ce nivelul e complet (din setări), fără placă
      const deschisa = lista.find((x) => x.id === placa) || (placa === 'instalare' && stare.inst.instalare) ? placa : null;
      const CONTINUT = { instalare: continutInstalare, activitate: continutActivitate, asistent: continutAsistent, calendar: continutCalendar, organizatii: continutOrganizatii };
      const ins = stare.inst.instalare;
      return [
        capOm(),
        // cel mult patru plăci pe rând; cinci se așază trei și două, ca să rămână mari
        h('div', { clasa: 'placi ale-omului', style: `--n-placi:${lista.length > 4 ? 3 : lista.length}` }, lista.map((x) => h('button', { clasa: 'placa', type: 'button', 'aria-expanded': String(deschisa === x.id),
          laclick: () => { location.hash = deschisa === x.id ? '#/' : `#/placa/${x.id}`; } },
        h('span', { clasa: 'sus' }, h('span', { clasa: `nr${x.alarma ? ' alarma' : ''}`, text: String(x.nr) }), x.avatar ? avatarAgent(x.avatar) : ic(x.iconita)),
        h('span', {}, h('span', { clasa: 'titlu-placa', text: x.titlu }), h('span', { clasa: 'et', text: x.et }))))),
        h('div', { clasa: 'lista-placa' }, deschisa ? CONTINUT[deschisa]() : null),
        deschisa === 'asistent' ? null : dictat(),
      ];
    }
    const dictat = () => (dictare() ? h('p', { clasa: 'linie-linistita' }, ic('message-circle'), h('span', {}, `Poți să-i spui și ${alCui(ap().personaj)}, în chat: `, h('q', { text: dictare() }), '.')) : null);

    // Prima zi: nimic lucrat încă (niciun task, nicio rulare, nicio organizație). Fără comutatorul dintre vederi.
    function primaZi() {
      return !idx().toate('task').length && !(stare.inst.rulari || []).length && !organizatii().length && !proceseAuto().some((p) => p.campuri.ultimulRezultat);
    }
    // Pașii primei zile (macheta): cei pe care îi face omul, cu asistentul; restul instalării (programul, ceasul,
    // locul deschis, onboardingul) stă în lista întreagă, la un clic. Starea fiecăruia vine din verificarea instalării.
    function paginaPrimaZi() {
      const a = ap();
      const v = a ? vorbe(a.personaj) : vorbe('');
      const ins = stare.inst.instalare;
      const pasul = (id) => (ins ? ins.pasi.find((x) => x.id === id) : null);
      const facut = (...ids) => ins && ids.every((id) => (pasul(id) || {}).stare === 'facut');
      const legat = (id, nume) => { const x = pasul(id); return x ? h('span', { clasa: `stare ${x.stare === 'facut' ? 'ok' : ''}`, text: `${nume}: ${x.stare === 'facut' ? 'legat' : x.optional ? 'dacă vrei' : 'de legat'}` }) : null; };
      const pas = (titlu, sub, extra, gata) => h('li', { clasa: gata ? 'facut' : '' }, h('h3', {}, titlu, gata ? [' ', h('span', { clasa: 'stare ok', text: 'făcut' })] : null), sub ? h('span', { clasa: 'sub', text: sub }) : null, extra || null);
      const spune = (ce) => (a ? h('p', { clasa: 'mic spune' }, `Spune-i ${alCui(a.personaj)}, în chat: `, h('q', { text: ce }), '.') : null);
      const pasi = [
        pas('Leagă emailul și calendarul', `Ca ${a ? a.personaj : 'asistentul'} să le poată citi. Nu trimite nimic fără tine. Google Drive și WhatsApp, dacă vrei.`,
          [ins ? h('div', { clasa: 'legaturi' }, legat('email', 'Emailul'), legat('calendar', 'Calendarul'), legat('drive', 'Google Drive'), legat('whatsapp', 'WhatsApp')) : null, facut('email', 'calendar') ? null : spune(`${a ? `${a.personaj}, ` : ''}hai să legăm emailul`)], facut('email', 'calendar')),
        pas('Alege prima rutină', `Alegi o rutină din exemple (dimineața, tot ce a venit: emailul, WhatsApp-ul, agenda, cu taskuri propuse; seara, rezumatul zilei), o schimbi sau îi spui ${a ? alCui(a.personaj) : 'asistentului'} ce vrei. Rezultatul îl vezi aici.`,
          facut('procese') ? null : spune(`${a ? `${a.personaj}, ` : ''}ce poți face ${v.singur} pentru mine?`), facut('procese')),
      ];
      const { facuti, din } = ins ? numarPasi(ins) : { facuti: 0, din: 0 };
      return [
        capOm(),
        h('section', { clasa: 'cerere' },
          h('div', { clasa: 'de-la' }, a ? avatarAgent(a.personaj, true) : null, h('span', {}, h('b', { text: a ? a.personaj : 'founderOS' }), a ? ' · asistentul tău personal ' : '', a ? eticheta() : null)),
          h('h1', { text: 'Ce putem face de azi' }),
          h('p', { clasa: 'vorba', text: 'Sunt aici pentru ce e al tău: emailul, calendarul, taskurile. Câțiva pași, în ordinea care îți convine.' }),
          sprePanou()),
        h('ol', { clasa: 'pasi-zi' }, pasi,
          pas('Scrie primul tău task', 'Un titlu, ziua în care să apară și cât durează. Atât.', h('div', { clasa: 'actiuni' }, h('button', { clasa: 'buton linie', type: 'button', laclick: () => { pg.formular = true; A.randeaza(); window.scrollTo(0, 0); } }, ic('plus'), h('span', { text: 'Task nou' }))))),
        dictat(),
        ins ? h('p', { clasa: 'mic' }, h('a', { href: '#/placa/instalare', text: `Toți pașii instalării · ${facuti} din ${din}` })) : null,
        h('p', { clasa: 'mic' }, h('a', { href: '#/placa/activitate', text: 'Vezi cum arată pagina într-o zi obișnuită' })),
      ];
    }

    // ---------- conținutul plăcilor ----------

    // Somnul locului (2.13.0): al programului, nu al asistentei; un rând liniștit, sub pașii instalării. Fără logica
    // memoriei (o pagină mai veche a programului), lipsește.
    function randulSomnului() {
      const s = radacina.LogicaMemoriei ? radacina.LogicaMemoriei.somnulLocului(stare.inst) : null;
      return s ? h('p', { clasa: 'linie-linistita somnul-locului' }, ic('moon'), h('span', {}, `${s.text} `, h('span', { clasa: s.rau ? 'stare rau' : 'cand-mic', text: s.ultima }))) : null;
    }
    function continutInstalare() {
      const ins = stare.inst.instalare;
      if (!ins) return [h('p', { clasa: 'mic', text: 'Verificarea instalării nu e în program încă.' }), randulSomnului()];
      const { facuti, din } = numarPasi(ins);
      const primul = ins.pasi.find((x) => x.stare !== 'facut' && !x.optional) || ins.pasi.find((x) => x.stare !== 'facut');
      return [
        h('h2', {}, ic('list-checks'), ins.complet ? `Nivelul ${ins.nivel}, complet` : `Instalarea · ${facuti} din ${din} pași`),
        h('ul', { clasa: 'randuri pasi-instalare' }, ins.pasi.map((x) => h('li', { clasa: x.stare === 'facut' ? 'facut' : x === primul ? 'acum' : '' },
          h('div', { clasa: 'rand' }, ic(x.stare === 'facut' ? 'circle-check' : 'circle-dashed'), h('div', {},
            h('span', { clasa: 't', text: x.titlu }), x.optional && x.stare !== 'facut' ? [' ', h('span', { clasa: 'stare tip', text: 'dacă vrei' })] : null,
            x === primul && x.cum ? h('span', { clasa: 'sub acum' }, h('b', { text: 'Ce faci acum: ' }), x.cum) : x.stare !== 'facut' && x.cum ? h('span', { clasa: 'sub', text: x.cum }) : null,
            x.stare === 'facut' && x.urma ? h('span', { clasa: 'sub', text: x.urma }) : null))))),
        ap() ? h('p', { clasa: 'linie-linistita' }, ic('message-circle'), h('span', {}, `${ap().personaj} te duce prin pașii rămași, în chat: `, h('q', { text: 'ce mai am de făcut la instalare?' }))) : null,
        randulSomnului(),
      ];
    }

    function continutActivitate() {
      const r = randurileZilei();
      const total = durataTotala(r);
      const orgs = organizatii();
      const maine = aici() ? aici().maine || 0 : 0;
      const nimic = !r.din.length && !r.ale.length;
      return [
        h('h2', {}, ic('square-check-big'), `Activitatea mea, azi${total ? ` · ${minute(total)}` : ''}`),
        orgs.length ? h('p', { clasa: 'mic sub-titlu', text: `Ce vine din ${orgs.length === 1 ? orgs[0].nume : 'organizațiile tale'} se lucrează acolo: un clic îl deschide în aplicația organizației.` }) : null,
        nimic && !pg.mutat ? h('p', { clasa: 'gol' }, ic('circle-check'), h('b', { text: 'Nimic pentru azi.' }), 'Taskurile tale apar aici din ziua lor.')
          : h('ul', { clasa: 'randuri' }, r.din.map(randDinOrg), randuriInAfara(), linieMutat(), r.ale.map(randPersonal)),
        pg.orgDeschisa ? panouOrg(altele().find((x) => x.id === pg.orgDeschisa)) : null,
        !pg.act ? h('p', { clasa: 'mic', text: 'Citesc organizațiile tale…' }) : null,
        maine ? h('p', { clasa: 'mic', text: `Mâine: ${maine === 1 ? 'un task personal' : `${maine} taskuri personale`}.` }) : null,
      ];
    }
    // Un rând al locului personal: taskul, cu bifa „Gata”; observația și livrabilul, pe pagina lor, cu starea în
    // dreapta și fără bifă (o observație se închide din pagina ei, cu o urmare aleasă). Hotărârea e în `L.randulPersonal`.
    function randPersonal(x) {
      const el = idx().element(x.cheie);
      const r = L.randulPersonal(x, azi());
      const dreapta = r.stare ? h('span', { clasa: `stare ${r.stare.cere ? 'cere' : ''}`, text: r.stare.text }) : r.durataMin ? h('span', { clasa: 'cand', text: minute(r.durataMin) }) : null;
      // 2.41.0: păstrat la tine fiindcă organizația nu era la îndemână (S256): „ține de Atelier Nord · Mută”; un task
      // personal deschis, fără caz: „Mută în organizație”, la trecerea cu mouse-ul și la focus
      const td = x.tineDe;
      const cheie = `muta:${x.id}`;
      const poateMuta = r.fel === 'task' && deMutat(x);
      const tdMuta = td && td.id && poateMuta && altele().some((l) => l.id === td.id);
      const tine = td ? h('span', { clasa: 'tine-de', 'data-tip': tdMuta ? `L-ai păstrat când ${td.nume} nu era la îndemână. „Mută” îl duce acolo.` : `L-ai păstrat când ${td.nume} nu era la îndemână. Îl muți de pe calculatorul pe care e ${td.nume}.` },
        'ține de ', h('b', { text: td.nume }), tdMuta ? [' · ', h('button', { type: 'button', clasa: 'muta-leg', 'data-alege': cheie, 'aria-expanded': String(!!(pg.alege && pg.alege.cheie === cheie)), 'aria-haspopup': 'dialog',
          laclick: (ev) => { ev.preventDefault(); ev.stopPropagation(); deschideAlegerea(cheie, 'pentru', td.id); } }, 'Mută')] : null) : null;
      const sub = [h('span', { clasa: 'loc personal', text: x.din === 'personal' ? 'personal' : x.din }), x.sursa ? ` · ${x.sursa}` : '', r.intarziat ? ` · de ${L.ziRelativa(x.ziLucru)}` : ''];
      return h('li', { clasa: `cu-legatura cu-bulina rand-personal${pg.alege && pg.alege.cheie === cheie ? ' cu-alegere' : ''}` },
        r.bifa && el && el.versiune != null ? h('button', { clasa: 'bifa-task', type: 'button', title: 'Gata', 'aria-label': `Gata: ${x.titlu}`, laclick: () => scrie('task.incheie', { id: x.id, versiune: el.versiune, rezultat: 'reusita' }, { citit: el, mesaj: 'Bifat: gata.', dupa: () => activitatea(true) }) }, ic('check'))
          : h('span', { clasa: 'bifa-loc', 'aria-hidden': 'true' }),
        // cu „ține de … · Mută”, rândul e un bloc (un buton nu stă într-o legătură); titlul rămâne legătura spre task
        tine ? h('div', { clasa: 'rand-legatura' },
          h('div', {}, h('a', { clasa: 't', href: r.pagina }, felul(r.fel), x.titlu), h('span', { clasa: 'c' }, sub, ' ', tine)),
          dreapta, ic('chevron-right'))
          : h('a', { clasa: 'rand-legatura', href: r.pagina },
            h('div', {}, h('span', { clasa: 't' }, felul(r.fel), x.titlu), h('span', { clasa: 'c' }, sub)),
            dreapta, ic('chevron-right')),
        poateMuta && !td ? gestMuta(x, cheie, 'muta-gest') : null,
        poateMuta ? fereastraMuta(x, cheie, td ? td.id : null, td ? td.pentruCe : null) : null);
    }
    // 1.26: cazurile lucrate în afara sistemului echipei, ale procesului de care răspunde omul: un rând liniștit, de
    // citit; „L-am trecut” și „Rămâne aici” stau în aplicația organizației, unde duce clicul.
    function randuriInAfara() {
      return altele().flatMap((l) => (l.in_afara || []).map((c) => h('li', { clasa: 'cu-legatura in-afara' },
        sprOrg(l.id, `#/caz/${c.id}`, [h('span', { clasa: 'sigla-mica', 'aria-hidden': 'true', text: L.initiale(l.nume) }),
          h('div', {}, h('span', { clasa: 't' }, felul('caz', false, 'organizatie'), c.titlu), h('span', { clasa: 'c' }, h('span', { clasa: 'loc', text: l.nume }), ` · lucrat în afara ${c.sistemNume || c.sistem} · ${c.procesTitlu}`)),
          h('span', { clasa: 'stare cere', text: 'de văzut' }), ic('external-link')], 'rand-legatura afara'))));
    }
    // Un rând din organizație: doar de citit aici; un clic îl deschide în aplicația organizației, la acel element.
    function randDinOrg(x) {
      const l = x.loc;
      const dreapta = x.eticheta && x.tip !== 'task' ? h('span', { clasa: `stare ${['de acceptat', 'de analizat'].includes(x.eticheta) ? 'cere' : ''}`, text: x.eticheta }) : x.durataMin ? h('span', { clasa: 'cand', text: minute(x.durataMin) }) : null;
      const continut = [h('span', { clasa: 'sigla-mica', 'aria-hidden': 'true', text: L.initiale(l.nume) }),
        // eticheta organizației: acolo o observație e observație, nu propunere de schimbare; 2.41.0: și sursa, citită din
        // propunerea omului („email de la Brutăria Sud”), care nu pleacă în organizație
        h('div', {}, h('span', { clasa: 't' }, felul(x.tip, false, 'organizatie'), x.titlu), h('span', { clasa: 'c' }, h('span', { clasa: 'loc', text: l.nume }), ` · ${x.din}`, x.sursa ? ` · ${x.sursa}` : '')),
        dreapta, ic('external-link')];
      const tip = `Doar de citit aici. Un clic îl deschide în ${l.nume}.`;
      return h('li', { clasa: 'cu-legatura' }, l.adresa
        ? h('a', { clasa: 'rand-legatura afara', href: `${l.adresa}${x.pagina}`, target: '_blank', rel: 'noopener', 'data-tip': tip }, continut)
        : h('a', { clasa: 'rand-legatura afara', href: '#', 'data-tip': tip, laclick: (ev) => { ev.preventDefault(); pg.orgDeschisa = pg.orgDeschisa === l.id ? null : l.id; A.randeaza(); } }, continut));
    }
    // Aplicația unei organizații care nu e pornită: comanda cu care se pornește (serverul ei, pe portul lui).
    function panouOrg(l) {
      if (!l) return null;
      return h('div', { clasa: 'formular' },
        h('p', { style: 'margin-top:0', text: `Aplicația ${l.nume} nu e pornită pe acest calculator. O pornești cu comanda de mai jos, într-un terminal; apoi rândurile ei se deschid dintr-un clic.` }),
        l.comanda ? deCopiat(l.comanda) : null,
        h('button', { clasa: 'buton text', type: 'button', text: 'Închide', laclick: () => { pg.orgDeschisa = null; A.randeaza(); } }));
    }

    function continutAsistent() {
      const a = ap();
      if (!a) return h('p', { clasa: 'mic', text: 'Nu ai încă un asistent personal.' });
      const v = vorbe(a.personaj);
      const procese = proceseAuto();
      const citesteDoar = procese.length && procese.every((p) => idx().copii(p.cheie, ['activitate']).every((x) => x.campuri.citesteDinAfara));
      // un rând liniștit, doar când azi a plecat ceva fără acord (destinatarii la „permite”); detaliile, pe pagina ei
      const n = trimiseAzi(destinatarii()).length;
      const spre = `#/agent/${ROL_ASISTENT}`;
      return [
        // poza și numele duc la pagina asistentului (22 nov.); poza e doar pentru mouse, numele e legătura din tastatură
        h('div', { clasa: 'cap-agent-placa' }, h('a', { clasa: 'spre-agent poza', href: spre, tabindex: '-1', 'aria-hidden': 'true' }, avatarAgent(a.personaj, true)),
          h('div', {}, h('a', { clasa: 'spre-agent', href: spre }, h('b', { text: `${a.personaj}, ${v.asistent}` })), ' ', eticheta(), h('span', { clasa: 'sub', text: `Ce face ${v.singur}, pentru tine` })),
          h('a', { clasa: 'deschide', href: spre }, 'Vezi tot', ic('chevron-right'))),
        sprePanou(),
        operatiiDeAprobat(a),
        propunerileDeSchimbare(a),
        // 2.12.0 (memoria organizației §3): „Țin de <organizație>”, de ales cu un clic
        A.memoriaOrg && A.memoriaOrg() ? A.memoriaOrg().tinDe(a.personaj) : null,
        procese.length ? h('ul', { clasa: 'randuri' }, procese.map((p) => randProcesAuto(p, a))) : h('p', { clasa: 'gol' }, ic('bot'), h('b', { text: `${a.personaj} nu face încă nimic ${v.singur}.` }), `Alegi ce face vorbind cu ${v.ea} în chat.`),
        n ? h('p', { clasa: 'linie-linistita' }, ic('send'), h('span', {}, `A trimis azi ${n === 1 ? 'un mesaj cuiva căruia i-ai dat voie' : `${n} mesaje celor cărora le-ai dat voie`}. `, h('a', { href: spre, text: 'Ce și cui' }))) : null,
        h('p', { clasa: 'linie-linistita' }, ic('message-circle'), h('span', {},
          // pe ceas; în chat poate trimite fără să întrebe celor puși de om la „permite” (rândul de mai sus, când a trimis azi)
          citesteDoar ? `Pe ceas, ${a.personaj} doar citește: nu trimite nimic nimănui. ` : '', `Ce face ${v.singur} schimbi vorbind cu ${v.ea} în chat: `, h('q', { text: 'mută rezumatul de seară la 21:00' }), '.')),
      ];
    }
    // 2.10.0 (contractul 1.11; §10, §11; S84): operațiile pregătite de conectorii omului (un răspuns pe WhatsApp), ca pe
    // cardul din Slack (macheta k): blocul întocmai, „Trimite” (pleacă exact el, fără model), „Schimbă” (în chat, la
    // asistent) și „Nu”. Operația e a conectorului: aprobată aici, pe card sau în chat, pleacă o singură dată.
    const pregatite = () => stare.inst.operatiiPregatite || [];
    function operatiiDeAprobat(a) {
      const l = pregatite();
      if (!l.length) return null;
      return h('div', { clasa: 'rezultat operatii-pregatite' },
        h('p', {}, h('b', { text: `${a.personaj} a pregătit ${l.length === 1 ? 'o operație' : `${l.length} operații`}` }), '. Pleacă doar ce aprobi, exact cum scrie aici.'),
        l.map((o) => randOperatie(o, a)));
    }
    function randOperatie(o, a) {
      const schimba = () => { o.cereSchimbare = !o.cereSchimbare; A.randeaza(); };
      return h('div', { clasa: 'propus operatie' },
        h('pre', { clasa: 'prezentare', text: o.prezentare }),
        h('div', { clasa: 'butoane' },
          h('button', { clasa: 'buton mic', type: 'button', text: 'Trimite', laclick: () => scrie('operatie.executa', { conector: o.conector, id: o.id, amprenta: o.amprenta }, { mesaj: (r) => (r.operatie && r.operatie.deja ? 'Plecase deja; nu s-a trimis a doua oară.' : 'A plecat, exact cum scria.') }) }),
          h('button', { clasa: 'buton linie mic', type: 'button', text: 'Schimbă', 'aria-expanded': String(Boolean(o.cereSchimbare)), laclick: schimba }),
          h('button', { clasa: 'buton text mic', type: 'button', text: 'Nu', laclick: () => scrie('operatie.anuleaza', { conector: o.conector, id: o.id }, { mesaj: 'Nu pleacă: operația e anulată.' }) })),
        o.cereSchimbare ? h('p', { clasa: 'linie-linistita' }, ic('message-circle'), h('span', {}, `Spune-i ${alCui(a.personaj)} în chat ce să schimbe; pregătește o operație nouă, iar pe aceasta o anulezi cu „Nu”.`)) : null);
    }
    const REZ = { reusita: 'reușită', blocata: 'blocată', esuata: 'eșuată', sarita: 'sărită', asteapta: 'așteaptă', recuperata: 'recuperată' };
    // Un proces pe care asistentul îl face singur, strâns (Liviu, 26 nov.: „inițial puțin, apoi la clic mai mult”): un rând
    // cu numele, când a rulat și rezultatul pe un rând; la un clic, cadența, următoarea rulare, rezultatul întreg și
    // taskurile propuse deja alese. Ce așteaptă o alegere (taskurile propuse nealese) rămâne deschis, sub rând, cu
    // gesturile lucrului pregătit (2.19.0). Rândul deschis rămâne deschis la recitire (`pg.deschise`).
    function randProcesAuto(p, a) {
      const r = p.campuri.ultimulRezultat;
      const dec = p.campuri.declansator;
      const cand = r ? `${L.ziRelativa(r.la)}, ${ora(r.la)}` : 'n-a rulat încă';
      const cadenta = [dec.cand || dec.text, p.campuri.urmatoareaRulare ? `următoarea: ${L.ziRelativa(p.campuri.urmatoareaRulare) === 'azi' ? 'azi' : L.zi(p.campuri.urmatoareaRulare)}` : null].filter(Boolean).join(' · ');
      const rau = r && ['blocata', 'esuata'].includes(r.rezultat);
      // pe scurt: rândul rezultatului; întreg (pagina din folderul cazului), la un clic
      const scurt = r && r.rezumat ? r.rezumat : r && r.text ? String(r.text).split(/\r?\n/).map((x) => x.replace(/^[#>*\-\s]+|\*\*/g, '').trim()).filter(Boolean)[0] || '' : '';
      const propuse = r ? r.propuse || [] : [];
      // 2.19.0: un rând ales acum rămâne pe loc, în starea lui, cu „Mă răzgândesc” (și „de ce” după „Nu e cazul”), cât
      // e deschisă pagina; la recitire trece la cele alese, în rândul strâns
      const deschisa = (x) => !x.pastrat && !x.lasat;
      const deAles = propuse.filter((x) => deschisa(x) || (G && G.alesAcum(x.creare)));
      const alese = propuse.filter((x) => !deAles.includes(x));
      const nDeschise = deAles.filter(deschisa).length;
      const alegeri = (r && r.alegeri) || [];
      const cheie = `proces:${p.id}`;
      pg.deschise = pg.deschise || {};
      // ceasul în cloud (9 dec.; macheta, starea f): sărit de cloud fiindcă cere calculatorul, la vedere, fără task încă
      // (scadența întâi; altfel un task de ștafetă al procesului, 10 dec.)
      const ale = (L.asteaptaCalculatorul ? L.asteaptaCalculatorul(stare.legaturi) : []).filter((x) => x.proces === p.id);
      const asteapta = ale.find((x) => !x.stafeta) || ale[0];
      return h('li', {}, h('details', { clasa: 'rand-strans', open: !!pg.deschise[cheie], latoggle: (ev) => { pg.deschise[cheie] = ev.target.open; } },
        h('summary', { clasa: 'rand sus' }, h('span', { clasa: 'tip-element' }, ic('repeat')), h('div', {},
          h('span', { clasa: 't' }, felul('proces', false, null, p), h('b', { text: p.titlu }), h('span', { clasa: 'cand-rulat', text: ` · ${cand}` }), rau ? [' ', h('span', { clasa: 'stare rau', text: REZ[r.rezultat] })] : null),
          asteapta ? h('span', { clasa: 'sub' }, h('span', { clasa: 'semn', tabindex: '0', 'data-tip': asteapta.tip }, ic('hourglass'), asteapta.semn), ` ${asteapta.sub}; ${asteapta.dupa}`) : null,
          scurt ? h('span', { clasa: 'sub scurt', text: scurt }) : null),
          alese.length ? h('span', { clasa: 'stare tip', text: `${alese.length === 1 ? 'un task propus, ales' : `${alese.length} taskuri propuse, alese`}` }) : null,
          ic('chevron-right')),
        h('div', { clasa: 'mai-mult' },
          h('p', { clasa: 'sub', text: cadenta }),
          r && r.text && r.text !== r.rezumat ? h('details', { clasa: 'lacerere' }, h('summary', { text: 'Rezultatul întreg' }), h('div', { clasa: 'formatat' }, formatat(r.text))) : null,
          alese.length ? h('div', { clasa: 'rezultat' }, alese.map((x) => randPropus(x, a))) : null,
          // ce ține minte asistentul, când nimic nu mai e de ales aici
          !deAles.length && alegeri.length && G ? G.tineMinte({ personaj: a.personaj, alegeri }) : null)),
        deAles.length ? h('div', { clasa: 'rezultat de-ales' },
          h('p', {}, nDeschise ? [h('b', { text: `${a.personaj} propune ${nDeschise === 1 ? 'un task' : `${nDeschise} taskuri`}` }), '. Ce păstrezi apare în Activitatea mea.'] : h('b', { text: `Ai ales tot ce ți-a propus ${a.personaj}.` })),
          deAles.map((x) => randPropus(x, a)),
          G && nDeschise && G.areLista('task-propus') ? h('p', { clasa: 'nota-pe-loc', text: 'Titlul, ziua și locul se schimbă cu un clic pe ele.' }) : null,
          G ? G.tineMinte({ personaj: a.personaj, alegeri }) : null) : null);
    }
    // 2.19.0 (raportul 105; machetele din lucru/machete/gesturi/): gesturile lucrului pregătit, din componenta comună
    // (`gesturi.js`). Titlul și ziua se corectează pe loc; „Păstrează · Altceva ▾ (Nu acum, Am făcut deja, Bagheta,
    // Discut în chat) · Nu e cazul”; un rând ales arată starea, cu „Mă răzgândesc”. Operațiile, din contractul 1.16
    // (`propus.pastreaza`, `propus.schimba`, `propus.lasa`, `propus.razgandeste`); din pagină nu mai pleacă `task.creeaza`.
    const ZILE_SCURT = (z) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(z || ''));
      if (!m) return null;
      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      const acum = new Date(); acum.setHours(0, 0, 0, 0);
      return { n: Math.round((d - acum) / 86400000), zi: ZILE[d.getDay()] };
    };
    // „azi”, „mâine”, „joi” (în săptămâna asta), „luni, 8 dec.” (mai încolo)
    function ziPropusa(z) {
      const x = ZILE_SCURT(z || azi());
      if (!x) return String(z);
      if (x.n === 0) return 'azi';
      if (x.n === 1) return 'mâine';
      if (x.n > 1 && x.n < 7) return x.zi;
      return `${x.zi}, ${L.zi(z)}`;
    }
    // zilele de ales pe loc: azi și următoarele șapte; ziua de acum, dacă e alta
    function zileDeAles(z) {
      const d = new Date();
      const l = [];
      for (let i = 0; i < 8; i += 1) { const v = zi(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)); l.push({ valoare: v, text: ziPropusa(v) }); }
      if (z && !l.some((x) => x.valoare === z)) l.unshift({ valoare: z, text: ziPropusa(z) });
      return l;
    }
    function randPropus(x, a) {
      const z = x.ziLucru || azi();
      const cand = z === azi() ? 'azi' : ziPropusa(z);
      if (!G) return h('div', { clasa: 'propus' }, h('div', {}, h('span', { clasa: 't' }, felul('task propus'), x.titlu), h('span', { clasa: 'c', text: [x.unde, x.nota, cand, x.durataMin ? minute(x.durataMin) : null].filter(Boolean).join(' · ') })));
      // 1.25: locul muncii, scris de agent, întâi pe rândul mic (după alegere, doar la cele lăsate: la cele păstrate,
      // rândul spune el unde a ajuns taskul)
      const unde = x.unde ? [h('span', { clasa: 'unde-propus', text: x.unde }), ' · '] : null;
      // 2.41.0 (contractul 1.26): unde ajunge taskul la „Păstrează”: cel corectat de om, altfel cel ales de program
      const d = destinatiaPropusa(x);
      const inOrg = d.loc !== 'personal';
      const u = x.pastratIn;
      const o = { fel: 'task-propus', cheie: x.creare, titlu: x.titlu, personaj: a.personaj, cui: alCui(a.personaj), parte: 'propunere', despre: 'acest task propus',
        exemplu: { ziSaptamanii: (ZILE_SCURT(z) || {}).zi, durataMin: x.durataMin }, exempluDeCe: 'am plătit-o ieri din aplicație',
        arata: (c, v) => (c === 'ziLucru' ? ziPropusa(v) : c === 'durataMin' ? (v ? minute(v) : '—') : v == null ? '—' : String(v)),
        mesaje: {
          pastreaza: inOrg ? mesajPastrat(x, d) : `„${x.titlu}” a trecut în Activitatea mea, ${z === azi() ? 'azi' : `pe ${cand}`}.`,
          razgandire: u && u.loc !== 'personal' ? `Taskul e anulat în ${u.nume || u.loc}; propunerea e iar de ales.` : x.pastrat ? 'Taskul a ieșit din Activitatea mea; propunerea e iar de ales.' : 'Propunerea e iar de ales.',
        },
        // un task mutat apoi în organizație rămâne acolo: fără „Mă răzgândesc”
        razgandire: u && u.mutat ? false : undefined,
        dupa: (gest) => {
          if (gest === 'pastreaza' || gest === 'razgandire') { activitatea(true); dz.date = null; dz.cerut = false; }
        } };
      // ales: starea, liniștită, cu „Mă răzgândesc”
      if (x.pastrat || x.lasat) {
        const l = x.lasat || {};
        const ales = x.pastrat ? 'pastrat' : l.alegere;
        const text = x.pastrat ? `Păstrat: apare ${cand} în Activitatea mea`
          : l.alegere === 'nu-acum' ? `Nu acum: revine ${l.pana && ZILE_SCURT(l.pana) && ZILE_SCURT(l.pana).n === 1 ? 'mâine dimineață' : `pe ${ziPropusa(l.pana)}`}`
            : l.alegere === 'facut' ? 'Făcut deja. Nu s-a creat niciun task.' : `Nu e cazul${l.motiv ? `: „${l.motiv}”` : ''}`;
        const semn = x.pastrat && u && (u.loc !== 'personal' || u.dorit) ? semnPastratIn(u) : G.semnAles({ ales, text });
        return h('div', { clasa: 'propus cu-gesturi' },
          h('div', { clasa: 'cap-propus' }, h('div', { clasa: 'corp' }, h('span', { clasa: 't stins', text: x.titlu }), h('span', { clasa: 'c' }, x.pastrat ? null : unde, semn)), G.dupaAlegere(o)),
          G.deCe(o));
      }
      const schimbat = !!x.propus0;
      const p0 = x.propus0 || {};
      const veche = x.amanat ? (L.ziRelativa(x.amanat.la) === 'ieri' ? 'din ziua de ieri' : `din ${L.zi(x.amanat.la)}`) : null;
      const deUnde = [x.nota, veche].filter(Boolean).join(' · ');
      const cheie = x.creare;
      return h('div', { clasa: `propus cu-gesturi${pg.alege && pg.alege.cheie === cheie ? ' cu-alegere' : ''}` },
        h('div', { clasa: 'cap-propus' },
          h('div', { clasa: 'corp' },
            G.peLoc(Object.assign({}, o, { camp: 'titlu', valoare: x.titlu, text: x.titlu, clasa: 't', eticheta: 'Titlul taskului', schimbat: schimbat && p0.titlu !== x.titlu, tip: 'Clic: schimbi titlul aici, înainte să-l păstrezi' })),
            // rândul mic, pe bucăți întregi: locul (pastila), ziua și durata, de unde vine (se scurtează primul)
            h('span', { clasa: 'c meta-propus' },
              pastila(x, d, cheie),
              h('span', { clasa: 'm' }, G.peLoc(Object.assign({}, o, { camp: 'ziLucru', valoare: z, text: ziPropusa(z), optiuni: zileDeAles(z), eticheta: 'Ziua', schimbat: schimbat && (p0.ziLucru || azi()) !== z, tip: 'Clic: alegi altă zi' })),
                x.durataMin ? ` · ${minute(x.durataMin)}` : ''),
              deUnde ? h('span', { clasa: 'm nota', title: deUnde, text: deUnde }) : null,
              schimbat ? h('span', { clasa: 'm' }, h('span', { clasa: 'semn-schimbat', text: x.schimbatPrin === 'bagheta' ? 'refăcut cu bagheta' : 'schimbat de tine' })) : null)),
          // „Păstrează” pleacă exact cu ce arată pastila
          G.rand(Object.assign({}, o, { laPastrare: { destinatie: d } }))),
        pg.alege && pg.alege.cheie === cheie ? fereastra({ cheie, titlu: x.titlu, pentruCe: x.pentruCe, d, oficiu: x.dinOficiu, alege: (nd) => corecteazaLocul(o, x.creare, nd) }) : null,
        G.panouBagheta(Object.assign({}, o, { intrebare: `Ce să schimbe ${a.personaj} la acest task? Un rând.` })));
    }

    // ---------- unde ajunge taskul (2.41.0; arhitectura cazului fără activități, punctele 6 și 7; macheta u-2, varianta A) ----------
    // Pastila de pe rândul propunerii („Personal”, „Atelier Nord · comanda Brutăria Sud · caz nou”) și fereastra mică de
    // lângă ea, în doi pași: „Unde?” (Personal și organizațiile omului de pe acest calculator) și „Pentru ce?” (cazul
    // care se potrivește, celelalte cazuri deschise la un clic, „Caz nou în <proces>”, „La un proiect”, „Fără caz și fără
    // proiect”). Aceeași fereastră servește „Mută în organizație” (fără „Personal”), pe rândul unui task personal, pe
    // pagina lui și la „ține de … · Mută”. Ce poate primi fiecare organizație vine din `GET /server/destinatii`, cerut o
    // dată (la prima fereastră sau când pastila n-are altfel titlul cazului corectat).
    const dz = { date: null, cerut: false };
    function destinatiile() {
      if (dz.date || dz.cerut) return dz.date;
      dz.cerut = true;
      cere('GET', '/server/destinatii').then((r) => {
        dz.date = r.json && !r.json.eroare && Array.isArray(r.json.organizatii) ? r.json : { organizatii: [], eroare: true };
        A.randeaza();
      }).catch(() => { dz.date = { organizatii: [], eroare: true }; dz.cerut = false; A.randeaza(); });
      return null;
    }
    const orgDest = (id) => ((dz.date && dz.date.organizatii) || []).find((o) => o.id === id) || null;
    const numeOrg = (id, unde) => (orgDest(id) || {}).nume || (altele().find((l) => l.id === id) || {}).nume || unde || id;
    const LOC_GOL = { caz: null, cazNou: null, proiect: null, livrabil: null };
    const destinatie = (loc, rest) => Object.assign({ loc }, LOC_GOL, rest || {});
    const PERSONAL = destinatie('personal');
    // Alegerea din fereastră se vede pe pastilă pe loc și pleacă la „Păstrează” chiar dacă pagina n-a recitit încă
    // propunerea (proba din raportul 178: „Păstrează” apăsat imediat după alegere trimitea locul de dinainte); se uită
    // când propunerea citită o are, sau la refuz.
    const alese = {};
    const laFel = (a, b) => JSON.stringify(destinatie(a.loc, a)) === JSON.stringify(destinatie(b.loc, b));
    const destinatiaPropusa = (x) => {
      const citita = x.destinatie || x.dinOficiu || PERSONAL;
      const a = alese[x.creare];
      if (a && (x.pastrat || x.lasat || (x.destinatie && laFel(x.destinatie, a)))) delete alese[x.creare];
      return alese[x.creare] || citita;
    };
    function corecteazaLocul(o, cheie, nd) {
      alese[cheie] = nd;
      A.randeaza();
      return Promise.resolve(G.actiune('corecteaza', o, { destinatie: nd })).then((r) => { if (!r || r.eroare) { delete alese[cheie]; A.randeaza(); } return r; });
    }
    // „comanda Brutăria Sud” din „Comanda Brutăria Sud”; „MiniCRM” rămâne
    const mic1 = (s) => (/^\p{Lu}\p{Ll}/u.test(String(s || '')) ? s.charAt(0).toLocaleLowerCase('ro') + s.slice(1) : String(s || ''));
    const unRand = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    const primaMare = (s) => { const t = unRand(s); return t ? t.charAt(0).toLocaleUpperCase('ro') + t.slice(1) : t; };
    // Potrivirea simplă pe titlu, fără model (punctul 6), ca alegerea din oficiu a programului (`nucleu/destinatii.js`):
    // cuvintele de cel puțin 3 litere; un caz „seamănă” de la 0,6 din cuvintele titlului și cel puțin două comune.
    const fara = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const cuvinte = (s) => fara(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    function seamana(pentruCe, titlu) {
      const a = new Set(cuvinte(pentruCe));
      const b = [...new Set(cuvinte(titlu))];
      if (!a.size || !b.length) return 0;
      const comune = b.filter((w) => a.has(w)).length;
      if (comune < Math.min(2, b.length)) return 0;
      return comune / b.length >= 0.6 ? comune / b.length : 0;
    }
    const acelasi = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k += 1; return a === b || (k >= 4 && k >= Math.min(a.length, b.length) - 1); };
    const procesInText = (pentruCe, titlu) => { const a = cuvinte(pentruCe); const b = cuvinte(titlu); return b.length > 0 && b.every((w) => a.some((x) => acelasi(w, x))); };
    function cazPotrivit(o, pentruCe) {
      if (!o || !unRand(pentruCe)) return null;
      const l = (o.cazuri || []).map((c) => [c, seamana(pentruCe, c.titlu)]).filter(([, s]) => s > 0).sort((x, y) => y[1] - x[1]);
      return l.length ? l[0][0] : null;
    }
    const procesGhicit = (o, pentruCe) => (o.procese || []).filter((p) => procesInText(pentruCe, p.titlu)).sort((x, y) => cuvinte(y.titlu).length - cuvinte(x.titlu).length)[0] || null;
    // La alegerea unei organizații: cazul potrivit; altfel un caz nou, dacă „pentru ce” numește un proces al ei; altfel liber.
    function implicitIn(o, pentruCe) {
      const c = cazPotrivit(o, pentruCe);
      if (c) return destinatie(o.id, { caz: c.id });
      const p = unRand(pentruCe) ? procesGhicit(o, pentruCe) : null;
      return p ? destinatie(o.id, { cazNou: { proces: p.id, titlu: primaMare(pentruCe), inAfara: !!p.inAfara } }) : destinatie(o.id);
    }
    const titluProces = (o, id) => ((o && (o.procese || []).find((p) => p.id === id)) || {}).titlu || id;
    const sistemProces = (o, id) => ((o && (o.procese || []).find((p) => p.id === id)) || {}).inAfara || null;
    // Ce scrie pe pastilă: { org, ce, nou, proces, inAfara }. Titlul cazului vine din organizație; până la citirea ei, al
    // cazului ales de program e chiar „pentru ce”.
    function textDest(d, x) {
      if (!d || d.loc === 'personal') return { org: 'Personal' };
      const o = orgDest(d.loc);
      const org = numeOrg(d.loc, x && x.unde);
      if (d.caz) {
        const c = o && (o.cazuri || []).find((y) => y.id === d.caz);
        const oficiu = x && x.dinOficiu && x.dinOficiu.caz === d.caz ? x.pentruCe : null;
        if (!c && !oficiu) destinatiile();
        return { org, ce: c ? mic1(c.titlu) : oficiu };
      }
      if (d.cazNou) return { org, ce: mic1(d.cazNou.titlu), nou: true, proces: o ? titluProces(o, d.cazNou.proces) : null, inAfara: d.cazNou.inAfara ? sistemProces(o, d.cazNou.proces) || 'sistemul echipei' : null };
      if (d.proiect) {
        const p = o && (o.proiecte || []).find((y) => y.id === d.proiect);
        if (!p) destinatiile();
        return { org, ce: p ? p.titlu : null };
      }
      return { org };
    }
    function pastila(x, d, cheie) {
      const t = textDest(d, x);
      const personal = d.loc === 'personal';
      const deschis = !!(pg.alege && pg.alege.cheie === cheie);
      const tip = personal ? 'Ajunge la tine, în locul personal. Clic: alegi o organizație.'
        : t.nou ? `Nu e încă un caz cu acest nume: la „Păstrează” se deschide unul nou${t.proces ? ` în ${t.proces}` : ''}${t.inAfara ? `, lucrat aici, în afara ${t.inAfara}` : ''}. Clic: alegi altceva.`
          : 'Clic: alegi alt loc sau alt caz.';
      return h('button', { type: 'button', clasa: `pastila-loc${personal ? ' personal' : ''}`, 'aria-expanded': String(deschis), 'aria-haspopup': 'dialog', 'data-alege': cheie, 'data-tip': tip,
        'aria-label': `Unde ajunge: ${t.org}${t.ce ? `, ${t.ce}` : ''}${t.nou ? ', caz nou' : ''}. Clic, ca să alegi altul`,
        laclick: (ev) => { ev.stopPropagation(); deschideAlegerea(cheie, personal ? 'unde' : 'pentru', personal ? null : d.loc); } },
      personal ? null : h('span', { clasa: 'sigla-p', 'aria-hidden': 'true' }),
      h('b', { text: t.org }), t.ce ? h('span', { clasa: 'ce', text: ` · ${t.ce}` }) : null, t.nou ? h('span', { clasa: 'nou', text: 'caz nou' }) : null, ic('chevron-down'));
    }
    // Unde a ajuns, spus omului („cazul „Comanda Brutăria Sud””, „s-a deschis cazul „…” în Comandă”).
    function undeInOrg(d, x) {
      const t = textDest(d, x);
      if (d.caz) return t.ce ? `cazul „${primaMare(t.ce)}”` : 'cazul ales';
      if (d.cazNou) return `cazul nou „${d.cazNou.titlu}”${t.proces ? `, în ${t.proces}` : ''}`;
      if (d.proiect) return t.ce ? `proiectul „${t.ce}”` : 'proiectul ales';
      return 'fără caz și fără proiect';
    }
    const mesajPastrat = (x, d) => `„${x.titlu}” e în ${numeOrg(d.loc, x.unde)}, ${d.cazNou || d.caz || d.proiect ? `în ${undeInOrg(d, x)}` : 'fără caz și fără proiect'}.`;
    // Adresa unui element în aplicația organizației, dacă serverul ei merge; altfel null (atunci, comanda de pornire).
    const adresaIn = (loc, pagina) => { const l = altele().find((y) => y.id === loc); return l && l.adresa ? `${l.adresa}${pagina}` : null; };
    // O legătură spre aplicația organizației: la adresa ei, în fila ei; fără server pornit, comanda (ca rândurile ei).
    function sprOrg(loc, pagina, continut, clasa) {
      const href = adresaIn(loc, pagina);
      return href ? h('a', { clasa, href, target: '_blank', rel: 'noopener' }, continut)
        : h('a', { clasa, href: '#', laclick: (ev) => { ev.preventDefault(); pg.orgDeschisa = pg.orgDeschisa === loc ? null : loc; location.hash = '#/placa/activitate'; A.randeaza(); } }, continut);
    }
    // Rândul unei propuneri păstrate în organizație (sau la tine, cu organizația dorită lipsă de pe calculator).
    function semnPastratIn(u) {
      if (u.loc === 'personal') return h('span', { clasa: 'ales' }, ic('check'), h('span', { text: `Păstrat la tine · ține de ${u.dorit.unde}` }));
      const nume = u.nume || u.loc;
      const unde = u.mutat ? '' : u.cazNou ? ` · s-a deschis cazul „${u.cazTitlu}”${u.procesTitlu ? ` în ${u.procesTitlu}` : ''}` : u.caz ? ` · cazul „${u.cazTitlu || u.caz}”`
        : u.proiect ? ` · proiectul „${u.proiectTitlu || u.proiect}”` : ' · fără caz și fără proiect';
      return sprOrg(u.loc, `#/task/${u.task}`, [ic('check'), h('span', { text: `${u.mutat ? 'Mutat' : 'Păstrat'} în ${nume}${unde}` }), ic('external-link')], 'ales spre-org');
    }

    // ---------- fereastra: „Unde?”, apoi „Pentru ce?” ----------
    // pg.alege = { cheie, pas: 'unde' | 'pentru', org, desfacut, altProces, titluNou, livrabilDe, focus }
    function deschideAlegerea(cheie, pas, org) {
      if (pg.alege && pg.alege.cheie === cheie) { inchideAlegerea(true); return; }
      pg.alege = { cheie, pas, org: org || null, desfacut: {}, altProces: false, titluNou: null, livrabilDe: null, focus: true };
      destinatiile();
      A.randeaza();
    }
    function inchideAlegerea(intoarce) {
      const c = pg.alege && pg.alege.cheie;
      pg.alege = null;
      A.randeaza();
      if (intoarce && c) setTimeout(() => { const b = ancora(c); if (b) b.focus({ preventScroll: true }); }, 0);
    }
    const ancora = (cheie) => Array.prototype.find.call(document.querySelectorAll('[data-alege]'), (x) => x.getAttribute('data-alege') === cheie) || null;
    // Lângă ancoră (pastila sau „Mută”), întoarsă în sus când jos nu e loc; la lățimea de telefon, foaie de jos, ca „Altceva”.
    function aseaza() {
      if (!pg.alege || typeof document === 'undefined' || !document.querySelector) return;
      const f = document.querySelector('.alege-loc.fereastra');
      const a = ancora(pg.alege.cheie);
      if (!f || !a || !f.getBoundingClientRect) return;
      const foaie = innerWidth < 600;
      f.classList.toggle('foaie', foaie);
      if (foaie) { f.style.left = '0'; f.style.right = '0'; f.style.top = 'auto'; f.style.bottom = '0'; return; }
      f.style.right = ''; f.style.bottom = 'auto';
      const r = a.getBoundingClientRect();
      const lat = f.offsetWidth;
      const inalt = f.offsetHeight;
      let sus = r.bottom + 6;
      if (sus + inalt > innerHeight - 8) sus = r.top - inalt - 6 >= 8 ? r.top - inalt - 6 : Math.max(8, innerHeight - inalt - 8);
      f.style.top = `${sus}px`; // px: poziția măsurată în pagină
      // ancora din dreapta rândului („Mută în organizație”): fereastra se aliniază la marginea ei dreaptă
      const stanga = r.left + r.width / 2 > innerWidth * 0.6 ? r.right - lat : r.left;
      f.style.left = `${Math.max(8, Math.min(stanga, innerWidth - lat - 8))}px`; // px: poziția măsurată în pagină
      if (pg.alege.focus) {
        pg.alege.focus = false;
        const b = f.querySelector('.alege-rand.ales') || f.querySelector('.alege-rand') || f.querySelector('button');
        if (b) b.focus({ preventScroll: true });
      }
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
      // în faza de captură: clicul dinăuntru se vede înainte ca fereastra să se redeseneze
      document.addEventListener('click', (e) => {
        if (!pg.alege || !e.target || !e.target.closest) return;
        if (e.target.closest('.alege-loc') || e.target.closest('[data-alege]')) return;
        inchideAlegerea(false);
      }, true);
      document.addEventListener('keydown', (e) => {
        if (!pg.alege) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); inchideAlegerea(true); return; }
        const f = e.target && e.target.closest ? e.target.closest('.alege-loc') : null;
        if (!f || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
        const l = Array.prototype.slice.call(f.querySelectorAll('button, [role="button"]'));
        const i = l.indexOf(e.target);
        const k = e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1);
        e.preventDefault();
        if (l.length) l[(k + l.length) % l.length].focus();
      }, true);
    }
    if (typeof addEventListener === 'function') {
      addEventListener('resize', aseaza);
      addEventListener('scroll', aseaza, { passive: true, capture: true });
    }
    // Un rând al ferestrei: iconița (sau sigla organizației), titlul (cu „se potrivește”), dedesubt ce e, bifa la cel ales.
    function randAlege(r) {
      return [h('button', { type: 'button', clasa: `alege-rand${r.ales ? ' ales' : ''}`, role: 'menuitemradio', 'aria-checked': String(!!r.ales), 'aria-expanded': r.desface ? String(!!r.deschis) : null, disabled: r.inactiv || null, laclick: r.la },
        r.sigla ? h('span', { clasa: 'sigla-mica', 'aria-hidden': 'true', text: r.sigla }) : ic(r.ic),
        h('span', { clasa: 'alege-text' }, h('span', { clasa: 'alege-t' }, h('span', { text: r.titlu }), r.tag ? h('span', { clasa: 'potriveste', text: r.tag }) : null),
          r.sub ? h('small', { text: r.sub }) : null),
        r.ales ? ic('check') : r.desface || r.mai ? ic(r.deschis ? 'chevron-down' : 'chevron-right') : null),
      r.legaturi && r.legaturi.length ? h('span', { clasa: 'alege-leg' }, r.legaturi.map((x) => h('button', { type: 'button', clasa: 'alege-mic', 'aria-pressed': x.apasat == null ? null : String(!!x.apasat), laclick: x.la, text: x.text }))) : null,
      r.dedesubt || null];
    }
    const redeseneaza = () => A.randeaza();
    // o = { cheie, titlu, pentruCe, d (destinația de acum), oficiu, muta, alege(d) }
    function fereastra(o) {
      const s = pg.alege;
      const orgs = (dz.date && dz.date.organizatii) || [];
      const alege = (nd) => { pg.alege = null; const p = o.alege(nd); A.randeaza(); return p; };
      let cap; let corp;
      if (s.pas === 'unde' || !s.org) {
        cap = h('b', { text: 'Unde?' });
        const sub = (x) => (x.eroare ? 'nu se poate citi acum' : !(x.cazuri || []).length ? 'niciun caz deschis' : x.cazuri.length === 1 ? 'un caz deschis' : `${x.cazuri.length} cazuri deschise`);
        corp = [
          o.muta ? null : randAlege({ titlu: 'Personal', sub: 'la tine, în locul personal', ic: 'user', ales: o.d.loc === 'personal', la: () => { if (o.d.loc === 'personal') inchideAlegerea(true); else alege(PERSONAL); } }),
          !dz.date ? h('p', { clasa: 'alege-nota', text: 'Citesc organizațiile tale…' })
            : !orgs.length ? h('p', { clasa: 'alege-nota', text: 'Nicio organizație a ta nu e pe acest calculator.' })
              : orgs.map((x) => randAlege({ titlu: x.nume, sub: sub(x), sigla: L.initiale(x.nume), ales: !o.muta && o.d.loc === x.id, mai: true,
                la: () => {
                  s.pas = 'pentru'; s.org = x.id; s.focus = true; s.desfacut = {}; s.altProces = false; s.titluNou = null;
                  // la propunere, organizația aleasă pleacă pe loc, cu ce i se potrivește; la mutare, abia la alegerea de jos
                  if (!o.muta && o.d.loc !== x.id && !x.eroare) { o.alege(implicitIn(x, o.pentruCe)); return; }
                  redeseneaza();
                } })),
        ];
      } else {
        const x = orgDest(s.org) || { id: s.org, nume: numeOrg(s.org), cazuri: [], procese: [], proiecte: [], eroare: dz.date ? true : null };
        cap = h('button', { type: 'button', clasa: 'alege-inapoi', 'data-tip': 'Clic: alegi alt loc', laclick: () => { s.pas = 'unde'; s.focus = true; redeseneaza(); } },
          ic('arrow-left'), h('span', { clasa: 'pas-1', text: 'Unde?' }), h('span', { clasa: 'sigla-mica', 'aria-hidden': 'true', text: L.initiale(x.nume) }), h('span', { text: x.nume }));
        corp = [h('p', { clasa: 'alege-intrebare', text: 'Pentru ce?' }), optiuniPentru(o, x, alege)];
      }
      setTimeout(aseaza, 0);
      return h('div', { clasa: 'meniu-altceva alege-loc fereastra', role: 'dialog', 'aria-label': s.pas === 'unde' ? 'Unde ajunge taskul' : 'Pentru ce e taskul' },
        h('div', { clasa: 'alege-cap' }, cap, h('button', { type: 'button', clasa: 'alege-x', 'aria-label': 'Închide', laclick: () => inchideAlegerea(true) }, ic('x'))),
        h('div', { clasa: 'alege-lista', role: 'menu' }, corp));
    }
    function optiuniPentru(o, x, alege) {
      const s = pg.alege;
      // destinația de acum, dacă e în această organizație; altfel, ce i s-ar potrivi
      const d = o.d.loc === x.id ? o.d : implicitIn(x, o.pentruCe);
      const liber = randAlege({ titlu: 'Fără caz și fără proiect', sub: `un task al tău în ${x.nume}`, ic: 'square-check-big', ales: o.d.loc === x.id && !d.caz && !d.cazNou && !d.proiect, la: () => alege(destinatie(x.id)) });
      if (!dz.date) return [h('p', { clasa: 'alege-nota', text: 'Citesc organizația…' }), liber];
      if (x.eroare) return [h('p', { clasa: 'alege-nota', text: `${x.nume} nu se poate citi acum. Taskul poate merge acolo fără caz; cazul îl alegi apoi, în aplicația ei.` }), liber];
      if (!(x.cazuri || []).length && !(x.procese || []).length && !(x.proiecte || []).length) return [h('p', { clasa: 'alege-nota', text: `${x.nume} n-are încă un caz deschis sau un proiect.` }), liber];
      const p = cazPotrivit(x, o.pentruCe);
      const randCaz = (c) => randAlege({ titlu: c.titlu, sub: `${c.procesTitlu} · ${!c.taskuri ? 'niciun task deschis' : c.taskuri === 1 ? 'un task' : `${c.taskuri} taskuri`}`, ic: 'folder-open',
        tag: c === p ? 'se potrivește' : null, ales: o.d.loc === x.id && d.caz === c.id, la: () => alege(destinatie(x.id, { caz: c.id })) });
      // puțin pe ecran: cazul potrivit (și cel ales) la vedere; celelalte cazuri deschise, la un clic
      const vazute = (x.cazuri || []).filter((c) => c === p || d.caz === c.id).sort((a) => (a === p ? -1 : 1));
      const restul = (x.cazuri || []).filter((c) => !vazute.includes(c));
      const cazuri = vazute.map(randCaz);
      if (restul.length) {
        const deschis = !!s.desfacut.cazuri;
        cazuri.push(randAlege({ titlu: vazute.length ? (restul.length === 1 ? 'Alt caz deschis' : `Alte ${restul.length} cazuri deschise`) : (restul.length === 1 ? 'Cazul deschis' : `Cazurile deschise · ${restul.length}`),
          sub: [...new Set(restul.map((c) => c.procesTitlu))].join(', '), ic: 'folder-open', desface: true, deschis,
          la: () => { s.desfacut.cazuri = !deschis; redeseneaza(); },
          dedesubt: deschis ? h('div', { clasa: 'alege-copii' }, restul.map(randCaz)) : null }));
      }
      // „Caz nou în <proces>”: procesul ghicit din „pentru ce” (altfel cel ales sau primul), titlul din „pentru ce”
      let nou = null;
      if ((x.procese || []).length) {
        const titluNou = s.titluNou || (d.cazNou ? d.cazNou.titlu : primaMare(o.pentruCe) || o.titlu);
        const proc = (x.procese || []).find((q) => q.id === (s.procesNou || (d.cazNou && d.cazNou.proces))) || procesGhicit(x, o.pentruCe || '') || x.procese[0];
        const cuProces = (q, titlu) => destinatie(x.id, { cazNou: { proces: q.id, titlu: titlu || titluNou, inAfara: !!q.inAfara } });
        const editeaza = s.editTitlu ? h('form', { clasa: 'alege-titlu', lasubmit: (ev) => { ev.preventDefault(); const v = unRand(ev.target.elements && ev.target.elements.titlu ? ev.target.elements.titlu.value : ''); if (!v) return; s.editTitlu = false; s.titluNou = v; alege(cuProces(proc, v)); } },
          h('input', { type: 'text', name: 'titlu', value: titluNou, maxlength: '200', 'aria-label': 'Titlul cazului nou', autocomplete: 'off',
            lakeydown: (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); s.editTitlu = false; redeseneaza(); } } }),
          h('button', { type: 'submit', clasa: 'buton linie mic', text: 'Gata' })) : null;
        if (editeaza) setTimeout(() => { const i = editeaza.querySelector && editeaza.querySelector('input'); if (i && i.isConnected) { i.focus(); i.select(); } }, 0);
        nou = randAlege({ titlu: `Caz nou în ${proc.titlu}${proc.inAfara ? ` · în afara ${proc.inAfara}` : ''}`, sub: p && !d.cazNou ? 'altul, separat de cel de sus' : `„${titluNou}”`, ic: 'plus',
          ales: o.d.loc === x.id && !!d.cazNou, la: () => alege(cuProces(proc)),
          legaturi: [{ text: 'schimbă titlul', la: () => { s.editTitlu = !s.editTitlu; redeseneaza(); } }].concat(x.procese.length > 1 ? [{ text: 'alt proces', apasat: s.altProces, la: () => { s.altProces = !s.altProces; redeseneaza(); } }] : []),
          dedesubt: [editeaza, s.altProces ? h('div', { clasa: 'alege-procese' }, x.procese.map((q) => h('button', { type: 'button', 'aria-pressed': String(q === proc), text: q.inAfara ? `${q.titlu} · în afara ${q.inAfara}` : q.titlu,
            laclick: () => { s.procesNou = q.id; s.altProces = false; alege(cuProces(q)); } }))) : null] });
      }
      // „La un proiect”: proiectele active, cu livrabilul la cerere
      let proiect = null;
      if ((x.proiecte || []).length) {
        const deschis = !!s.desfacut.proiecte || !!d.proiect;
        proiect = randAlege({ titlu: 'La un proiect', sub: x.proiecte.length === 1 ? 'un proiect' : `${x.proiecte.length} proiecte`, ic: 'folder-kanban', desface: true, deschis, ales: false,
          la: () => { s.desfacut.proiecte = !deschis; redeseneaza(); },
          dedesubt: deschis ? h('div', { clasa: 'alege-copii' }, x.proiecte.map((r) => randAlege({ titlu: r.titlu,
            sub: d.proiect === r.id && d.livrabil ? `livrabilul „${(r.livrabile.find((l) => l.id === d.livrabil) || {}).titlu || d.livrabil}”` : (r.livrabile || []).length ? 'fără livrabil anume' : null,
            ic: 'folder-kanban', ales: o.d.loc === x.id && d.proiect === r.id, la: () => alege(destinatie(x.id, { proiect: r.id })),
            legaturi: (r.livrabile || []).length ? [{ text: 'livrabilul', apasat: s.livrabilDe === r.id, la: () => { s.livrabilDe = s.livrabilDe === r.id ? null : r.id; redeseneaza(); } }] : [],
            dedesubt: s.livrabilDe === r.id ? h('div', { clasa: 'alege-procese' }, r.livrabile.map((l) => h('button', { type: 'button', 'aria-pressed': String(d.livrabil === l.id), text: l.titlu,
              laclick: () => alege(destinatie(x.id, { proiect: r.id, livrabil: l.id })) }))) : null }))) : null });
      }
      // cazul potrivit întâi; fără potrivire, „Caz nou” întâi, cu titlul gata scris
      return (p ? [cazuri, nou] : [nou, cazuri]).concat([proiect, liber]);
    }

    // ---------- „Mută în organizație” (punctul 7) ----------
    const deMutat = (x) => {
      const el = idx().element(x.cheie || `task:${x.id}`);
      return !!(el && el.tip === 'task' && L.deschis(el) && !el.campuri.caz && altele().length);
    };
    // Mută: `task.muta`; după, „Mutat în Atelier Nord · Deschide”, iar rândul vechi pleacă la citirea următoare.
    function muta(x, nd) {
      const nume = numeOrg(nd.loc);
      const unde = undeInOrg(nd, null);
      return scrie('task.muta', { id: x.id, destinatie: nd }, {
        mesaj: `„${x.titlu}” e acum în ${nume}.`,
        dupa: (r) => {
          const m = r && r.element && r.element.campuri ? r.element.campuri.mutatIn : null;
          pg.mutat = { text: `Mutat în ${nume} · ${unde}`, loc: nd.loc, task: m ? m.task : null };
          dz.date = null; dz.cerut = false;
          activitatea(true);
          setTimeout(() => { pg.mutat = null; A.randeaza(); }, 10000);
        },
      });
    }
    function fereastraMuta(x, cheie, org, pentruCe) {
      return pg.alege && pg.alege.cheie === cheie ? fereastra({ cheie, titlu: x.titlu, pentruCe, d: org ? implicitIn(orgDest(org) || { id: org }, pentruCe) : PERSONAL, muta: true, alege: (nd) => muta(x, nd) }) : null;
    }
    function gestMuta(x, cheie, clasa) {
      return h('button', { type: 'button', clasa, 'data-alege': cheie, 'aria-expanded': String(!!(pg.alege && pg.alege.cheie === cheie)), 'aria-haspopup': 'dialog',
        // o singură organizație pe calculator: direct „Pentru ce?” în ea („← Unde?” rămâne)
        laclick: (ev) => { ev.stopPropagation(); const o = altele(); deschideAlegerea(cheie, o.length === 1 ? 'pentru' : 'unde', o.length === 1 ? o[0].id : null); } }, ic('briefcase-business'), h('span', { text: 'Mută în organizație' }));
    }
    const linieMutat = () => (pg.mutat ? h('li', { clasa: 'mutat-linie', role: 'status' }, ic('check'), h('span', { text: pg.mutat.text }),
      pg.mutat.task ? sprOrg(pg.mutat.loc, `#/task/${pg.mutat.task}`, [h('span', { text: 'Deschide' }), ic('external-link')], 'deschide-org') : null) : null);
    // Pe pagina taskului personal: gestul, mereu la vedere (pe telefon nu există trecerea cu mouse-ul); după mutare, unde e.
    function pePaginaTaskului(t) {
      if (stare.inst.loc.fel !== 'personal') return null;
      activitatea();
      const m = t.campuri.mutatIn;
      if (m) return h('p', { clasa: 'mutat-linie pe-pagina' }, ic('check'), h('span', { text: `Mutat în ${numeOrg(m.loc)}.` }), ' ', sprOrg(m.loc, `#/task/${m.task}`, [h('span', { text: 'Deschide' }), ic('external-link')], 'deschide-org'));
      if (!deMutat({ cheie: t.cheie })) return null;
      const cheie = `muta:${t.id}`;
      return [gestMuta(t, cheie, 'buton linie muta-pe-pagina'), fereastraMuta({ id: t.id, titlu: t.titlu }, cheie, null, null)];
    }

    // ---------- propunerile de schimbare (hotărârea lui Liviu, 24 nov.) ----------
    // Pe locul personal, o observație (din Jurnal, cu numele canonic) se arată ca „propunere de schimbare”: ce propune
    // asistentul să se schimbe la o rutină sau la felul lui de lucru. Trei alegeri, cu un clic: „Schimbă așa” (pagina
    // propunerii, pe schimbarea cu agentul, ca în Jurnalul unei organizații), „Fă un task” (`task.creeaza`, apoi
    // `observatie.inchide` cu `urmare: task`) și „Nu e cazul” (`observatie.inchide` cu `urmare: nimic`).
    // „rutina” doar la procesul pornit de ceas (10 dec.); cel pornit de om e „procesul”
    const articulat = (e) => (e.tip === 'proces' ? (L.eRutina(e) ? 'rutina' : 'procesul') : ARTICULAT[e.tip]);
    const ARTICULAT = { activitate: 'pasul', strategie: 'aria', proiect: 'proiectul', livrabil: 'livrabilul', task: 'taskul', caz: 'rularea' };
    // Blocajul somnului (sau al altui proces al programului, nucleu/ceas.js): procesul din grupul founderos, din cazul lui.
    function procesOprit(o) {
      if (o.campuri.fel !== 'blocaj' || !/^caz:/.test(String(o.campuri.despre || ''))) return null;
      const caz = String(o.campuri.despre).slice(4);
      return idx().toate('proces').find((p) => p.campuri.grup === 'founderos' && caz.indexOf(`${p.id}-`) === 0) || null;
    }
    const titluPropunere = (o) => { const p = procesOprit(o); return p ? (p.id === 'consolidare' ? 'Somnul locului s-a oprit' : `„${p.titlu}” s-a oprit`) : o.titlu; };
    // Rutina (procesul) sau pasul (activitatea) pe care l-ar schimba „Schimbă așa”; null: nu e despre o rutină.
    function deSchimbat(o) {
      const d = o.campuri.despre ? idx().element(o.campuri.despre) : null;
      if (!d || procesOprit(o)) return null;
      if (['proces', 'activitate'].includes(d.tip)) return d;
      return d.tip === 'caz' ? idx().element(d.parinte) : null;
    }
    function despreRutina(o) {
      const d = o.campuri.despre ? idx().element(o.campuri.despre) : null;
      if (!d) return null;
      if (d.tip === 'activitate') { const p = idx().element(`proces:${d.id.split('/')[0]}`); return `la ${p ? articulat(p) : 'procesul'} „${p ? p.titlu : d.id.split('/')[0]}”, pasul „${d.titlu}”`; }
      if (d.tip === 'caz') { const p = idx().element(d.parinte); return p ? `la ${articulat(p)} „${p.titlu}”` : null; }
      if (d.tip === 'rol') return `la ${d.campuri.personaj || d.titlu}`;
      return `la ${articulat(d) || L.felulAfisat(d.tip, 'personal')} „${d.titlu}”`;
    }
    function alegePropunerea(o, ce) {
      if (ce === 'schimba') { location.hash = `#/observatie/${o.id}/schimba`; return Promise.resolve(null); }
      if (ce === 'nimic') return scrie('observatie.inchide', { id: o.id, versiune: o.versiune, urmare: 'nimic', lamurire: 'Nu e cazul.' }, { citit: o, mesaj: 'Lăsată: nu e cazul.', dupa: () => activitatea(true) });
      return operatie('task.creeaza', { titlu: titluPropunere(o), responsabil: `om:${stare.inst.om.id}`, ziLucru: azi(), descriere: o.campuri.text }).then((r) => {
        if (r.eroare) { anunta(r.eroare.mesaj); return r; }
        return scrie('observatie.inchide', { id: o.id, versiune: o.versiune, urmare: 'task', legatura: r.element.id }, { citit: o, mesaj: `„${r.element.titlu}” apare azi în Activitatea mea.`, dupa: () => activitatea(true) });
      });
    }
    function randPropunere(o, a) {
      const oprit = procesOprit(o);
      const scurt = (t) => (t.length > 160 ? `${t.slice(0, 159)}…` : t);
      return h('div', { clasa: 'propus' },
        h('div', {}, h('a', { clasa: 't', href: `#/observatie/${o.id}` }, felul('observatie'), titluPropunere(o)),
          h('span', { clasa: 'c', text: oprit ? scurt(String(o.campuri.text || '')) : [despreRutina(o), `de la ${L.numeActor(idx(), o.campuri.de) || a.personaj}`, L.ziRelativa(o.campuri.la)].filter(Boolean).join(' · ') })),
        h('span', { clasa: 'alegeri-propus' },
          deSchimbat(o) ? h('button', { clasa: 'buton linie mic', type: 'button', text: 'Schimbă așa', laclick: () => alegePropunerea(o, 'schimba') }) : null,
          h('button', { clasa: `buton ${deSchimbat(o) ? 'text' : 'linie'} mic`, type: 'button', text: 'Fă un task', laclick: () => alegePropunerea(o, 'task') }),
          h('button', { clasa: 'buton text mic', type: 'button', text: 'Nu e cazul', laclick: () => alegePropunerea(o, 'nimic') })));
    }
    // Strânse într-un rând (Liviu, 26 nov.): „<Personaj> propune N schimbări”, cu „de ales”; la un clic, fiecare, cu
    // alegerile ei. Fără nimic de ales, doar legătura spre toate.
    function propunerileDeSchimbare(a) {
      const l = propuneriDeschise();
      const toate = idx().toate('observatie').length;
      if (!toate) return null;
      const legatura = h('p', { clasa: 'mic' }, h('a', { href: '#/jurnal', text: 'Toate propunerile' }));
      if (!l.length) return h('div', { clasa: 'rezultat propuneri-schimbare' }, legatura);
      pg.deschise = pg.deschise || {};
      return h('details', { clasa: 'rezultat propuneri-schimbare rand-strans', open: !!pg.deschise.propuneri, latoggle: (ev) => { pg.deschise.propuneri = ev.target.open; } },
        h('summary', { clasa: 'rand' }, h('span', { clasa: 'tip-element' }, ic('lightbulb')),
          h('div', {}, h('span', { clasa: 't' }, h('b', { text: `${a.personaj} propune ${l.length === 1 ? 'o schimbare' : `${l.length} schimbări`}` }))),
          h('span', { clasa: 'stare cere', text: 'de ales' }), ic('chevron-right')),
        h('div', { clasa: 'mai-mult' }, l.map((o) => randPropunere(o, a)), legatura));
    }

    // ---------- „Rutinele mele” (`#/operational` pe locul personal) ----------
    // Două grupuri, după cine pornește (titlurile din 10 dec., §19, 131): „Le pornesc eu” (procesele fără declanșator
    // automat) și „Pornesc singure” (rutinele, `proceseAuto`). Somnul locului (grupul founderos) nu apare.
    function rutinele() {
      const a = ap();
      const auto = proceseAuto();
      const aleMele = idx().toate('proces').filter((p) => p.campuri.grup !== 'founderos' && !auto.includes(p));
      const nume = a ? a.personaj : 'Asistentul';
      return [
        h('h1', { text: L.capitolAfisat('operational', 'personal') }),
        h('p', { clasa: 'fraza', text: `Procesele pe care le pornești tu și rutinele, care pornesc singure; ${nume} le face cu tine.` }),
        h('h2', { text: 'Le pornesc eu' }),
        aleMele.length ? h('ul', { clasa: 'randuri' }, aleMele.map((p) => h('li', {}, h('a', { clasa: 'rand-legatura', href: `#/proces/${p.id}` },
          h('span', { clasa: 'tip-element' }, ic('workflow')), h('div', {}, h('span', { clasa: 't' }, felul('proces', false, null, p), p.titlu), p.campuri.rezultat ? h('span', { clasa: 'sub', text: p.campuri.rezultat }) : null), ic('chevron-right')))))
          : h('p', { clasa: 'linie-linistita' }, ic('message-circle'), h('span', {}, `Un proces nou, pe care îl pornești tu, îl faci vorbind cu ${nume}, în chat: `, h('q', { text: 'fă-mi un proces pentru o ofertă nouă' }), '.')),
        h('h2', { text: 'Pornesc singure' }),
        auto.length ? h('ul', { clasa: 'randuri' }, auto.map((p) => {
          const r = p.campuri.ultimulRezultat;
          const dec = p.campuri.declansator;
          return h('li', {}, h('a', { clasa: 'rand-legatura', href: '#/placa/asistent' },
            h('span', { clasa: 'tip-element' }, ic('repeat')), h('div', {}, h('span', { clasa: 't' }, felul('proces', false, null, p), p.titlu),
              h('span', { clasa: 'sub', text: [dec.cand || dec.text, r ? `a rulat ${L.ziRelativa(r.la)}, la ${ora(r.la)}` : 'n-a rulat încă'].filter(Boolean).join(' · ') })), ic('chevron-right')));
        })) : h('p', { clasa: 'linie-linistita' }, ic('bot'), h('span', {}, `Nicio rutină încă: una pornește singură, la ora ei. O faci vorbind cu ${nume}, în chat: `, h('q', { text: 'fă-mi o rutină pentru plata facturilor, la începutul lunii' }), '.')),
      ];
    }

    function continutCalendar() {
      const dim = procesulDeDimineata();
      const r = dim && dim.campuri.ultimulRezultat;
      const a = ap();
      if (!r || !r.agenda) {
        return [h('h2', {}, ic('calendar'), 'Calendarul'),
          h('p', { clasa: 'gol' }, ic('calendar'), h('b', { text: 'Pagina nu citește calendarul tău.' }), dim ? `Agenda zilei apare aici după prima rulare a rutinei „${dim.titlu}”.` : `Agenda zilei apare aici după ce alegi rutina de dimineață${a ? `, vorbind cu ${a.personaj}` : ''}.`)];
      }
      const deAzi = L.ziLocala(r.la) === azi();
      return [
        h('h2', {}, ic('calendar'), deAzi ? 'Calendarul, azi' : `Calendarul, ${L.ziRelativa(r.la)}`),
        r.agenda.length ? h('ul', { clasa: 'randuri' }, r.agenda.map((x) => h('li', {}, h('div', { clasa: 'rand calendar' }, h('span', { clasa: 'ora', text: x.ora }), h('div', {}, h('span', { clasa: 't', text: x.titlu }))))))
          : h('p', { clasa: 'gol' }, ic('circle-check'), h('b', { text: 'Nicio întâlnire.' })),
        h('p', { clasa: 'mic', text: `Din rezultatul procesului „${dim.titlu}”, ${L.ziRelativa(r.la)}, la ${ora(r.la)}. Pagina nu citește calendarul: ce adaugi, adaugi în calendarul tău${a ? ` sau îi spui ${alCui(a.personaj)}` : ''}.` }),
      ];
    }

    function continutOrganizatii() {
      return [
        h('h2', {}, ic('briefcase-business'), 'Organizațiile mele'),
        h('ul', { clasa: 'randuri' }, organizatii().map((l) => {
          const n = (l.randuri || []).length;
          return h('li', {}, h('div', { clasa: 'org-rand' }, h('span', { clasa: 'sigla-mica', 'aria-hidden': 'true', text: L.initiale(l.nume) }),
            h('div', {}, h('b', { text: l.nume }), h('span', { clasa: 'sub', text: n ? `Te ${n === 1 ? 'așteaptă un lucru' : `așteaptă ${n} lucruri`}.` : 'Nimic nu te așteaptă acolo.' }),
              l.nivel ? h('span', { clasa: 'sub nivel', text: `Nivelul ${l.nivel.numar} · ${l.nivel.nume}` }) : null),
            l.adresa ? h('a', { clasa: 'buton linie', href: l.adresa, target: '_blank', rel: 'noopener' }, ic('external-link'), h('span', { text: 'Deschide' }))
              : h('button', { clasa: 'buton linie', type: 'button', laclick: () => { pg.orgDeschisa = l.id; location.hash = '#/placa/activitate'; } }, ic('external-link'), h('span', { text: 'Deschide' }))));
        })),
      ];
    }

    // ---------- pagina agentului (§13: aceeași pentru orice agent; acum, a asistentului) ----------

    // Procesele în care lucrează agentul rolului și ce face în ele singur sau cu omul.
    function treburile(r) {
      const acts = idx().toate('activitate').filter((a) => a.campuri.rol === r.id);
      const procesul = (a) => idx().element(`proces:${a.id.split('/')[0]}`);
      const personal = /^personal-/.test(r.id);
      // asistentul: procesele locului personal cu declanșator automat (§8); un rol: activitățile lui autonome
      let singur = personal ? proceseAuto() : [...new Set(acts.filter((a) => a.campuri.felDeLucru === 'autonom').map(procesul).filter(Boolean))];
      // la o organizație, lucrul singur vine cu nivelul 5 (§13)
      if (!personal && stare.inst.loc.nivel && stare.inst.loc.nivel.numar < 5) singur = [];
      const cuOmul = acts.filter((a) => a.campuri.felDeLucru === 'asistat');
      return { singur, cuOmul, procese: personal ? idx().toate('proces').filter((p) => p.campuri.grup !== 'founderos') : [...new Set(acts.map(procesul).filter(Boolean))] };
    }
    function ceFace(r, v) {
      const t = treburile(r);
      const rulari = (stare.inst.rulari || []).filter((x) => x.rol === r.id);
      const asteapta = L.asteaptaCalculatorul ? L.asteaptaCalculatorul(stare.legaturi, r.id) : [];
      const ultima = rulari[0] || null;
      const cadente = [...new Set(t.singur.map((p) => cadentaScurt(p.campuri.declansator)).filter(Boolean))];
      const n = t.singur.length;
      const rez = n ? `${n === 1 ? 'o treabă' : `${n} treburi`} ${v.singur}${cadente.length === 1 ? `, ${cadente[0]}` : ''}${ultima ? ` · ultima ${L.ziRelativa(ultima.la)} la ${ora(ultima.la)}` : ''}` : `nimic ${v.singur} deocamdată`;
      const rau = ultima && ['blocata', 'esuata'].includes(ultima.rezultat);
      const treaba = (titlu, sub) => h('li', {}, h('div', { clasa: 'rand' }, h('span', { clasa: 'tip-element' }, ic('bot')), h('div', {}, h('span', { text: titlu }), h('span', { clasa: 'sub', text: sub }))));
      const strat = (iconita, titlu) => h('h3', { clasa: 'strat' }, ic(iconita), titlu);
      return LC.rand({ cheie: 'ce-face', titlu: 'Ce face', rezumat: rez, iconita: 'bot', semn: rau ? h('span', { clasa: 'stare rau', text: 'una blocată' }) : null, corp: () => [
        strat('bot', v.singur.replace(/^./, (c) => c.toUpperCase())),
        n ? h('ul', { clasa: 'randuri' }, t.singur.map((p) => {
          const u = p.campuri.ultimulRezultat;
          const scurt = u ? u.rezumat || (u.text ? String(u.text).split(/\r?\n/).map((x) => x.replace(/^[#>*\-\s]+|\*\*/g, '').trim()).find(Boolean) : null) : null;
          return treaba(p.titlu, [p.campuri.declansator.cand || p.campuri.declansator.text, u ? `ultima: ${L.ziRelativa(u.la)}, la ${ora(u.la)}` : 'n-a rulat încă', scurt ? (scurt.length > 90 ? `${scurt.slice(0, 89)}…` : scurt) : null].filter(Boolean).join(' · '));
        })) : h('p', { clasa: 'mic', text: /^personal-/.test(r.id) ? `Nimic deocamdată. Alegi ce face ${v.singur} vorbind cu ${v.ea} în chat.` : 'Nimic deocamdată. La o organizație, lucrul singur e o activitate autonomă; vine la nivelul 5.' }),
        t.cuOmul.length ? [strat('sparkles', /^personal-/.test(r.id) ? 'Cu tine' : 'Cu titularul'), h('ul', { clasa: 'randuri' }, t.cuOmul.map((a) => h('li', {}, h('div', { clasa: 'rand' }, h('span', { clasa: 'tip-element' }, ic('sparkles')), h('div', {}, h('span', { text: `„${a.titlu}”` }), h('span', { clasa: 'sub', text: ((p) => `${L.eRutina(p) ? 'în rutina' : 'în procesul'} „${(p || {}).titlu || ''}”`)(idx().element(`proces:${a.id.split('/')[0]}`)) }))))))] : null,
        // ceasul în cloud (9 dec.; macheta, starea f): ce a sărit cloudul fiindcă cere calculatorul, înaintea rulărilor
        rulari.length || asteapta.length ? [strat('history', 'Ultimele rulări'), h('ul', { clasa: 'randuri' }, asteapta.map((x) => h('li', {}, h('div', { clasa: 'rand' }, h('span', { clasa: 'tip-element' }, ic('hourglass')),
          h('div', {}, h('span', { text: x.titlu }), h('span', { clasa: 'sub' }, `${x.sub} · `, h('span', { clasa: 'semn', tabindex: '0', 'data-tip': x.tip }, x.semn), ` · ${x.dupa}`)),
          // la ștafetă (10 dec.) taskul există deja: se deschide de aici, ca la rulări
          x.task && idx().element(`task:${x.task}`) ? h('a', { clasa: 'deschide', href: `#/task/${x.task}` }, 'Deschide taskul ', ic('chevron-right')) : null))), rulari.slice(0, 5).map((x) => {
          const p = idx().element(`proces:${x.proces}`);
          const tk = x.task ? idx().element(x.task) : null;
          return h('li', {}, h('div', { clasa: 'rand' }, h('span', { clasa: 'tip-element' }, ic('bot')), h('div', {}, h('span', { text: p ? p.titlu : x.proces }),
            h('span', { clasa: 'sub' }, `${L.ziRelativa(x.la)}, ${ora(x.la)} · `, h('span', { clasa: `stare ${x.rezultat === 'reusita' ? 'ok' : ['blocata', 'esuata'].includes(x.rezultat) ? 'rau' : ''}`, text: REZ[x.rezultat] || x.rezultat }), x.rezumat ? ` · ${x.rezumat}` : ''),
            tk ? h('a', { clasa: 'deschide', href: `#/task/${tk.id}` }, 'Deschide taskul ', ic('chevron-right')) : null)));
        }))] : null,
      ] });
    }
    function cadentaScurt(dec) {
      if (!dec || dec.fel === 'om') return null;
      if (dec.fel === 'email') return 'la email';
      return { zilnic: 'în fiecare zi', saptamanal: 'în fiecare săptămână', lunar: 'în fiecare lună', trimestrial: 'în fiecare trimestru', semestrial: 'la șase luni', anual: 'în fiecare an', niciodata: 'nu rulează' }[dec.cadenta] || (/^la-(\d+)-zile$/.exec(dec.cadenta || '') ? `la ${/^la-(\d+)-zile$/.exec(dec.cadenta)[1]} zile` : null);
    }
    // 2.11.0 (contractul 1.12; memoria-agentilor.md §9, varianta B): „Ce știe” rămâne scurt, cu drumul spre pagina
    // memoriei (`memoria.js`); fără ea (o pagină mai veche a programului), rândul de dinainte.
    const PM = () => (A.memoria ? A.memoria() : null);
    function ceStie(r) {
      const pm = PM();
      if (pm && r.campuri.memorie) return pm.ceStie(r, { href: `#/agent/${r.id}/memorie`, panou: /^personal-/.test(r.id) ? sprePanou('dt-mic') : null });
      const personal = /^personal-/.test(r.id);
      const c = r.campuri.caiet || { numar: null, note: [] };
      const t = treburile(r);
      const titluri = (l) => h('ul', { clasa: 'titluri' }, l.map(([titlu, data]) => h('li', {}, h('span', { text: titlu }), data ? h('span', { clasa: 'cand-mic', text: data }) : null)));
      const strat = (iconita, titlu) => h('h3', { clasa: 'strat' }, ic(iconita), titlu);
      const despre = personal ? 'despre tine' : `despre ${stare.inst.loc.nume}`;
      // profilul plin și caietul gol: asistentul știe deja multe despre om, doar că stau în panou (proba paginii, 48a)
      const dinPanou = personal && A.panou && A.panou() && ap() && A.panou().invatat();
      const note = c.numar != null ? `${c.numar === 1 ? 'o notă' : `${c.numar} note`} ${despre}` : c.note.length ? `caietul ${despre}` : dinPanou ? 'ce a învățat despre tine' : 'caietul, gol deocamdată';
      const np = t.procese.length;
      return LC.rand({ cheie: 'ce-stie', titlu: 'Ce știe', iconita: 'lightbulb',
        rezumat: [r.campuri.pachet ? 'meseria, din pachet' : null, note, np ? (personal ? `${np === 1 ? 'o rutină' : `${np} rutine`}` : `${np === 1 ? 'un proces' : `${np} procese`}`) : null].filter(Boolean).join(' · '),
        corp: () => [
          personal ? sprePanou('dt-mic') : null,
          strat('package', 'Meseria'),
          // asistentul nu are bibliotecă (§7; §19, 66): fără cărți
          h('p', { clasa: 'mic strat-text', text: r.campuri.pachet ? `Cunoașterea rolului · din pachetul ${r.campuri.pachet}` : personal ? `${r.campuri.functie || 'Asistent personal'} · vine cu founderOS, fără bibliotecă` : 'Scris în organizație, fără bibliotecă' }),
          strat('notebook-pen', personal ? 'Despre tine' : 'Locul'),
          c.note.length ? [h('p', { clasa: 'mic strat-text', text: c.numar != null ? `caietul: ${c.numar === 1 ? 'o notă' : `${c.numar} note`}; cele mai noi` : 'caietul: ultimele titluri, fără date' }), titluri(c.note.map((x) => [x.titlu, x.data ? L.zi(x.data) : null]))]
            : h('p', { clasa: 'mic strat-text', text: dinPanou ? 'Ce a învățat despre tine e în panoul de mai sus. Caietul, unde își notează ce învață din lucru, e gol deocamdată.' : personal ? 'Caietul e gol deocamdată: se umple din onboarding și din ce îi spui.' : 'Caietul e gol deocamdată.' }),
          strat('workflow', personal ? 'Rutinele tale' : 'Procesele'),
          np ? titluri(t.procese.map((p) => [p.titlu, personal ? (L.eRutina(p) ? 'rutina ta' : 'procesul tău') : null])) : h('p', { clasa: 'mic strat-text', text: personal ? 'Nicio rutină încă.' : 'Niciun proces încă.' }),
        ] });
    }
    // „Unelte legate”: la asistent, ce a notat verificarea instalării (§19, 66); altfel, uneltele cerute de fișă.
    function uneltele(r) {
      const ins = stare.inst.instalare;
      if (/^personal-/.test(r.id) && ins) {
        const NUME = { email: 'emailul', calendar: 'calendarul', drive: 'Google Drive', whatsapp: 'WhatsApp' };
        const legate = ins.pasi.filter((x) => x.stare === 'facut' && NUME[x.id]).map((x) => `${NUME[x.id]} (${x.urma || 'verificat'})`);
        return legate.length ? legate.join('; ') : 'nimic legat încă, după verificarea instalării';
      }
      return r.campuri.unelte.length ? `${r.campuri.unelte.join(', ')} (cerute de fișă)` : 'niciuna cerută de fișă';
    }
    // Mandatul din fișă e scris cu nume tehnice; cele cunoscute se spun pe limba omului, restul, cu spații.
    const VORBE_MANDAT = {
      citeste: 'citește', cauta: 'caută', 'redacteaza-ciorne': 'redactează ciorne', 'organizeaza-email': 'organizează emailul', 'trimite-in-afara': 'trimite în afară',
      'scrie-calendar': 'scrie în calendar', sterge: 'șterge', plateste: 'plătește', 'semneaza-in-numele-omului': 'semnează în numele tău', 'semneaza-in-numele-organizatiei': 'semnează în numele organizației',
      // agentul Yobi, agentul sistemului organizațional (raportul 119)
      'verifica-sistemul-saptamanal': 'verifică sistemul o dată pe săptămână', 'pregateste-sesiunea-de-jurnal': 'pregătește sesiunea de Jurnal',
      'scrie-observatii-si-intrebari': 'scrie observații și întrebări', 'propune-schimbari-si-taskuri': 'propune schimbări și taskuri',
      'schimba-procesele': 'schimbă procesele', 'schimba-obiectele': 'schimbă obiectele', 'schimba-promisiunea': 'schimbă promisiunea de valoare',
      'schimba-strategia': 'schimbă strategia', 'schimba-fisele-rolurilor': 'schimbă fișele rolurilor', 'da-taskuri-oamenilor': 'dă taskuri oamenilor',
      'schimba-regulamentul': 'schimbă regulamentul', 'schimba-drepturile': 'schimbă drepturile', 'hotaraste-membrii': 'hotărăște cine e membru',
      'schimba-mandatele-altor-agenti': 'schimbă mandatele altor asistenți', 'lucreaza-cazuri': 'lucrează cazuri', 'face-meseria-organizatiei': 'face meseria organizației',
      'schimba-programul': 'schimbă programul',
    };
    // Cui trimite asistentul fără să întrebe, pe canale (22 nov.): „email: Mădălina (ofertele Sales One); WhatsApp: Ana”.
    // Un destinatar cu amândouă canalele apare la amândouă; un canal fără nimeni nu se spune; lista goală: „doar ție”.
    function peCanale(permite) {
      const cine = (x) => (x.pentru ? `${x.nume} (${x.pentru})` : x.nume);
      const parti = [['email', 'email'], ['whatsapp', 'WhatsApp']].map(([canal, nume]) => {
        const l = (permite || []).filter((x) => x[canal]);
        return l.length ? `${nume}: ${l.map(cine).join(', ')}` : null;
      }).filter(Boolean);
      return parti.length ? parti.join('; ') : 'doar ție';
    }
    function ceAreVoie(r, v) {
      const m = r.campuri.mandat;
      const personal = /^personal-/.test(r.id);
      // la asistent (§11, „Destinatarii omului”): cui trimite fără să întrebe, din lista omului, și la cerere ce a plecat așa
      const d = r.id === ROL_ASISTENT ? destinatarii() : null;
      // cu cineva la „permite”, „trimite în afară” cu acord înseamnă: altcuiva decât celor din rândul de mai jos
      const vorba = (x) => (x === 'trimite-in-afara' && d && d.permite.length ? 'trimite altcuiva decât celor de mai jos' : VORBE_MANDAT[x] || x.replace(/-/g, ' '));
      const lista = (l) => (l.length ? l.map(vorba).join(', ') : '—');
      return LC.rand({ cheie: 'ce-are-voie', titlu: 'Ce are voie', iconita: 'shield-check', rezumat: `ce face ${v.singur} și ce doar cu acordul ${personal ? 'tău' : 'omului'}`,
        corp: () => [h('dl', { clasa: 'io' },
          h('dt', { text: `Face ${v.singur}` }), h('dd', { text: lista(m.faceSingur) }),
          // pe pagina unui agent personal, pagina îi vorbește omului; la agenții unei organizații rămâne „omului”
          h('dt', { text: personal ? 'Doar cu acordul tău' : 'Doar cu acordul omului' }), h('dd', { text: lista(m.intreabaOmul) }),
          h('dt', { text: 'Nu face' }), h('dd', { text: lista(m.nuFace) }),
          d ? [h('dt', { text: 'Trimite fără să te mai întrebe' }), h('dd', { text: peCanale(d.permite) })] : null,
          h('dt', { text: 'Unelte legate' }), h('dd', { text: uneltele(r) })),
        d && d.trimise.length ? h('details', { clasa: 'lacerere' }, h('summary', { text: `Ce a trimis fără să te întrebe · ${d.trimise.length === 1 ? 'un mesaj' : `${d.trimise.length} mesaje`} în 30 de zile` }),
          h('ul', { clasa: 'titluri' }, d.trimise.map((x) => h('li', {}, h('span', { text: `${x.cui.join(', ')}${x.despre ? `: ${x.despre}` : ''}` }), h('span', { clasa: 'cand-mic', text: `${L.ziRelativa(x.la)}, ${ora(x.la)} · ${x.canal === 'whatsapp' ? 'WhatsApp' : 'email'}` }))))) : null] });
    }
    const dolari = (n) => `${Number(n).toFixed(2).replace('.', ',')} $`;
    function catCosta(r, v) {
      const c = r.campuri.cost;
      const luna = c ? LUNA[Number(c.luna.slice(5, 7)) - 1] : LUNA[new Date().getMonth()];
      const total = !c || (!c.rulari.numar && !c.sesiuni.numar) ? 'nimic încă' : c.total != null ? dolari(c.total) : 'costul nu se știe';
      const parte = (p, nume) => (p.numar ? `${nume}: ${p.cost != null ? dolari(p.cost) : 'cost neștiut'} (${p.numar})` : null);
      // 2.23.0 (contractul 1.21; Liviu, 1 dec.: „la fiecare agent modelul”): pe ce model rulează singur, și la cerere
      // de unde vine alegerea; fără control de schimbat aici
      const m = L.modelulRularii(r);
      return LC.rand({ cheie: 'cat-costa', titlu: 'Cât costă', iconita: 'trending-up', rezumat: `${luna}: ${total}${m ? ` · rulează ${v.singur} pe ${m.nume}` : ''}`,
        corp: () => [h('dl', { clasa: 'io' },
          h('dt', { text: `${luna.replace(/^./, (x) => x.toUpperCase())}, până azi` }), h('dd', { text: total }),
          h('dt', { text: 'Pe ce' }), h('dd', { text: c ? [parte(c.rulari, `rulările ${v.singur === 'singură' ? 'singure' : 'singure'}`), parte(c.sesiuni, 'sesiunile pornite din pagină')].filter(Boolean).join('; ') || 'nicio rulare și nicio sesiune din pagină' : '—' }),
          m ? [h('dt', { text: `Rulează ${v.singur} pe` }), h('dd', { text: `${m.nume}, ${m.din}` })] : null),
        m ? h('p', { clasa: 'mic', text: m.cum }) : null,
        h('p', { clasa: 'mic', text: 'Fără discuțiile din chat: aplicația nu le vede. Se vede aici, la cerere; nu oprește nimic.' })] });
    }
    function onboardingul(r, v) {
      const pasi = r.campuri.onboardingPasi;
      const facuti = pasi ? pasi.filter((x) => x.facut).length : 0;
      if (!pasi && !r.campuri.onboarding) return null;
      const incheiat = r.campuri.onboarding === 'incheiat' || (pasi && facuti === pasi.length);
      const rez = incheiat ? `încheiat${pasi ? `, ${pasi.length} din ${pasi.length}` : ''}` : pasi ? `${facuti ? 'în curs' : 'de făcut'}, ${facuti} din ${pasi.length}` : 'de făcut';
      const nume = r.campuri.personaj || r.titlu;
      // „Onboardingul Adei”, „Onboardingul lui Tudor”
      const al = alCui(nume);
      return LC.rand({ cheie: 'onboarding', titlu: `Onboardingul ${al}`, rezumat: rez, iconita: 'sparkles',
        corp: () => [pasi ? h('ul', { clasa: 'pasi-onb' }, pasi.map((x) => h('li', { clasa: x.facut ? 'facut' : '' }, ic(x.facut ? 'circle-check' : 'circle-dashed'), h('span', { text: x.titlu }))))
          : h('p', { text: incheiat ? 'Încheiat.' : 'De făcut: pașii lui nu sunt încă în fișierele locului.' }),
        incheiat ? null : h('p', { clasa: 'mic', text: `Îl faci vorbind cu ${nume} în chat, în reprize scurte; ${v.ea} te întreabă doar ce n-a putut afla singur${v.singur === 'singură' ? 'ă' : ''}.` })] });
    }
    // Asistentul vine cu omul în organizație (§19, 63): un rând pe organizație, doar cu ce spune §7.
    function inOrganizatie(l, nume) {
      return LC.rand({ cheie: `in-${l.id}`, titlu: `În ${l.nume}`, rezumat: 'vine cu tine; se ocupă de ale tale', iconita: 'briefcase-business',
        corp: () => h('ul', { clasa: 'pasi-onb' },
          h('li', {}, ic('message-circle'), h('span', {}, `O chemi pe nume în orice discuție: `, h('q', { text: `${nume}, …` }), '.')),
          h('li', {}, ic('square-check-big'), h('span', { text: `Te ajută cu ale tale: taskurile tale din ${l.nume}, pe pagina ta, emailul și calendarul tău. Semnează răspunsul și se retrage.` })),
          h('li', {}, ic('users'), h('span', { text: 'Ce ține de organizație rămâne la asistenții rolurilor (asistentul Yobi, asistenții de rol), iar discuția rămâne a lor.' })),
          h('li', {}, ic('shield-check'), h('span', { text: 'Ce învață despre tine rămâne al tău, nu al organizației.' }))) });
    }
    function paginaAgentului(rolId, sub) {
      const r = idx().element(`rol:${rolId}`);
      if (!r || !r.campuri.areAgent) return [inapoi('#/', 'Pagina ta'), h('h1', { text: 'Asistentul nu e aici' })];
      const personal = /^personal-/.test(r.id);
      const doarAici = !personal && stare.inst.loc.fel === 'personal'; // al omului, dar nu merge cu el în organizații
      const nume = r.campuri.personaj || r.titlu;
      // 2.11.0: pagina memoriei agentului, cu drum înapoi la pagina lui
      if (sub === 'memorie' && PM()) return PM().pagina(r, { inapoi: { href: `#/agent/${rolId}`, text: nume } });
      // 2.23.0 (§19, 63): din „<Personaj> e cu tine și aici” al unei organizații: rândul „În <organizație>” deschis
      if (sub && /^in-/.test(sub) && pg.deschisIn !== location.hash) { pg.deschisIn = location.hash; LC.deschide(sub); }
      const v = vorbe(nume);
      const orgs = organizatii();
      // la asistent, fraza machetei (fișa lui vorbește despre om la persoana a treia); la un rol, din fișă
      // 2.39.0: un alt agent personal (coach-ul) nu e „asistenta ta”: funcția și de ce se ocupă, din fișa lui
      const fraza = r.id === ROL_ASISTENT ? `${feminin(nume) ? 'Asistenta ta' : 'Asistentul tău'}: se ocupă de ce e al tău, emailul, calendarul, fișierele și taskurile.` : `${r.campuri.functie || r.titlu}: se ocupă de ${r.campuri.seOcupaDe || (personal ? 'ce e al tău' : 'treburile rolului')}.`;
      // „Discut cu <agent>” (contractul 1.24): pe pagina unui agent personal care nu e asistentul (acela are placa lui)
      const discut = personal && r.id !== ROL_ASISTENT && P.discutCu ? P.discutCu({ rol: r.id, element: r.cheie, placeholder: 'de exemplu: hai să începem' }) : null;
      const despre = personal ? `Merge cu tine oriunde lucrezi${orgs.length ? `, și în ${orgs.map((x) => x.nume).join(', ')}` : ''}; ce învață despre tine rămâne al tău.`
        : doarAici ? 'Lucrează doar aici, în locul tău personal, nu și în organizațiile tale. Ce învață rămâne al tău.'
        : `Orice membru îi poate vorbi. E același pentru ${L.titulariRolului(r).length > 1 ? 'toți titularii rolului' : 'titularul rolului'} și rămâne când pleacă un om.`;
      return [
        // 2.23.0: agentul unui rol al organizației se întoarce la pagina rolului lui
        inapoi(personal ? '#/placa/asistent' : doarAici ? '#/' : `#/rol/${r.id}`, personal || doarAici ? 'Pagina ta' : L.numeRol(r)),
        felul(personal ? 'asistent al omului · al tău' : doarAici ? 'asistent al omului · doar aici' : `asistent · al rolului ${r.campuri.functie || r.titlu}`, true),
        h('div', { clasa: 'cap-cu-avatar' }, avatarAgent(nume, true), h('h1', { text: nume }), eticheta(), PM() ? PM().semnTreapta(r) : null),
        h('p', { clasa: 'fraza', text: fraza }),
        h('p', { clasa: 'mic', text: despre }),
        discut ? h('div', { clasa: 'actiuni' }, discut.buton) : null,
        discut ? discut.zona : null,
        // propunerile de schimbare (24 nov.): pe pagina asistentului principal, ca pe placa lui
        r.id === ROL_ASISTENT && ap() ? propunerileDeSchimbare(ap()) : null,
        LC.randuri([ceFace(r, v), ceStie(r), ceAreVoie(r, v), catCosta(r, v), onboardingul(r, v), ...(personal ? orgs.map((l) => inOrganizatie(l, nume)) : [])]),
      ];
    }

    // ---------- rama, pe locul personal ----------

    // Meniul: Acasă, „Activitatea mea”, calendarul, asistenții, „Ale tale” (rutinele și proiectele, cât are) și
    // organizațiile (fiecare se deschide în aplicația ei). Sus: founderOS, locul tău personal. Jos, sub om: „Nivelul 1 · Asistentul”, cât n-are nicio organizație.
    function rama(p) {
      activitatea();
      const a = ap();
      const sus = (id, text) => { const e = document.getElementById(id); if (e) e.textContent = text; };
      sus('organizatia', 'founderOS'); sus('program', stare.inst.loc.proba ? 'locul tău personal · probă' : 'locul tău personal'); sus('sigla', 'fO');
      const nav = document.getElementById('meniu');
      const orgs = organizatii();
      const leg = (href, capitol, iconita, text, extra) => h('a', Object.assign({ href, 'data-capitol': capitol }, extra || {}), ic(iconita), h('span', { text }));
      P.goleste(nav);
      // Asistenții (hotărârea lui Liviu, 24 nov.): câte un rând pentru fiecare rol personal cu agent; cel principal duce
      // la placa lui, ceilalți la pagina agentului. Fără „Rolurile” și fără „Jurnalul Operațional” pe locul personal.
      const ai = asistentii();
      const randAsistent = (r) => {
        const principal = r.id === ROL_ASISTENT;
        const nume = principal && a ? a.personaj : r.campuri.personaj || r.titlu;
        const ce = principal ? vorbe(nume).asistent : String(r.campuri.functie || 'asistent').toLowerCase();
        return leg(principal ? '#/placa/asistent' : `#/agent/${r.id}`, principal ? 'asistent' : `agent-${r.id}`, 'bot', `${nume}, ${ce}`);
      };
      const ale = [areRutine() ? leg('#/operational', 'operational', 'workflow', L.capitolAfisat('operational', 'personal')) : null,
        // „Proiectele mele” e în meniu de la început, și gol (hotărârea lui Liviu, 25 nov.): de aici se face primul proiect
        leg('#/crestere', 'crestere', 'trending-up', L.capitolAfisat('crestere', 'personal'))].filter(Boolean);
      P.adauga(nav, [
        leg('#/', 'acasa', 'house', 'Acasă'),
        leg('#/placa/activitate', 'activitate', 'square-check-big', 'Activitatea mea'),
        leg('#/placa/calendar', 'calendar', 'calendar', 'Calendarul'),
        ai.length || a ? [h('span', { clasa: 'meniu-titlu', 'aria-hidden': 'true', text: 'Asistenții tăi' }),
          ai.length ? ai.map(randAsistent) : leg('#/placa/asistent', 'asistent', 'bot', `${a.personaj}, ${vorbe(a.personaj).asistent}`)] : null,
        ale.length ? [h('span', { clasa: 'meniu-titlu', 'aria-hidden': 'true', text: 'Ale tale' }), ale] : null,
        orgs.length ? [h('span', { clasa: 'meniu-titlu', 'aria-hidden': 'true', text: 'Organizațiile mele' }), orgs.map((l) => h('a', l.adresa ? { href: l.adresa, target: '_blank', rel: 'noopener', title: `Se deschide aplicația ${l.nume}, în fila ei.` } : { href: '#/placa/organizatii' },
          h('span', { clasa: 'sigla-mica', 'aria-hidden': 'true', text: L.initiale(l.nume) }), h('span', { text: l.nume }), (l.randuri || []).length ? h('span', { clasa: 'numar', text: String(l.randuri.length) }) : null))] : null,
      ]);
      // omul jos: numele locului personal e chiar numele omului; în locul lui, nivelul, discret
      const cine = document.querySelector('#subsol .cine-sunt');
      if (cine) {
        const loc = cine.querySelector('small:not(.agent-personal)');
        if (loc) loc.hidden = true;
        if (!orgs.length && stare.inst.loc.nivel) P.adauga(cine, h('small', { clasa: 'nivel-om', text: `Nivelul ${stare.inst.loc.nivel.numar} · ${stare.inst.loc.nivel.nume}` }));
      }
      const panou = document.querySelector('#subsol .panou-eu');
      if (panou) {
        const primul = panou.querySelector('.eticheta-setari');
        const randuri = [
          a ? h('a', { clasa: 'rand-setare', href: `#/agent/${ROL_ASISTENT}` }, avatarAgent(a.personaj), h('span', { text: a.personaj }), h('small', { text: `asistentul tău personal · ${vorbe(a.personaj).pagina.toLowerCase()}` })) : null,
          stare.inst.instalare ? h('a', { clasa: 'rand-setare', href: '#/placa/instalare' }, ic('list-checks'), h('span', { text: `Nivelul ${stare.inst.loc.nivel.numar} · ${stare.inst.loc.nivel.nume}` }), h('small', { text: stare.inst.instalare.complet ? 'complet' : 'instalarea' })) : null,
        ].filter(Boolean);
        const vechi = panou.querySelector('.agent-in-panou');
        if (vechi && a) vechi.hidden = true;
        randuri.forEach((x) => panou.insertBefore(x, primul));
        if (randuri.length) panou.insertBefore(h('hr'), primul);
      }
      return capitol(p);
    }
    function capitol(p) {
      if (!p[0]) return 'acasa';
      if (p[0] === 'placa') return p[1] === 'instalare' || p[1] === 'organizatii' ? 'acasa' : p[1];
      if (p[0] === 'agent') return !p[1] || p[1] === ROL_ASISTENT ? 'asistent' : `agent-${p[1]}`;
      if (p[0] === 'task') return 'activitate';
      // propunerile de schimbare țin de asistent
      return { operational: 'operational', proces: 'operational', diagrama: 'operational', schema: 'operational', activitate: 'operational', crestere: 'crestere', cercul: 'crestere', proiect: 'crestere', 'proiect-nou': 'crestere', livrabil: 'crestere', inchide: 'crestere', roluri: 'asistent', rol: 'asistent', jurnal: 'asistent', observatie: 'asistent' }[p[0]] || 'acasa';
    }

    return { acasa, paginaAgentului, rama, drum, rutinele, alegePropunerea, propuneriDeschise, areRutine, areProiecte, activitatea, reimprospateaza, alCui, vorbe, ap, setari, peCanale, avatarAgent, sprePanou, pePaginaTaskului };
  };
}(typeof self !== 'undefined' ? self : this));
