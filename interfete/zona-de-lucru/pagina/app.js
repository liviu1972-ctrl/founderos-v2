// Zona de lucru (§13, tranșa A): aplicația oamenilor care lucrează cazurile în sistemul de lucru de bază. Taskurile
// mele din cazuri, taskul cu checklistul din model și procedura, comentarii, fișiere, „Gata” cu rezultat, ajutorul
// agentului, procesele cu cazurile lor, deschiderea unui caz, drumul cazului (ca listă sau pe diagramă, cu locul lui) și
// „Scrie o observație”. Scrie doar prin operațiile pe task, caz și `observatie.adauga`; modelul, proiectele și
// strategiile nu sunt ale ei: diagrama e doar de citit, iar schimbarea ei se face în founderOS.
// Din aceeași suită cu aplicația founderOS (raportul 35a): rama, piesele, diagrama și cuvintele vin din fișierele comune
// (`comun.js`, `diagrama-vedere.js`, `logica.js`, `comun.css`); aici e doar ce face Zona.
(function () {
  'use strict';
  const P = window.Pagina({ deseneaza: () => randeaza() });
  const { L, stare, h, adauga, goleste, camp, valori, deschizator, ic, avatar, semn, felul, agentulMeu, anunta, scrie, deCopiat, semnFel, pornirea } = P;
  const app = document.getElementById('app');
  const cuIc = (nume, text) => [ic(nume), h('span', { text })];
  const ultima = { pagina: null };
  const ZI = 86400000;
  // diagrama procesului, aceeași ca în founderOS, doar de citit (fără pagina rolului: Zona n-o are)
  const VS = window.VedereDiagrama ? window.VedereDiagrama(P, { randeaza: () => randeaza(), hrefRol: null, aplicatie: 'zona' }) : null;
  // trimiterile în founderOS, aplicația soră de pe același server
  const inFounderos = (hash) => `/${hash}`;

  // „azi”, „mâine”, „până joi, 20 nov.”, „întârziat din 12 nov.”
  function cand(termen) {
    if (!termen) return { text: '', azi: false };
    const [y, m, d] = termen.split('-').map(Number);
    const azi = new Date(); azi.setHours(0, 0, 0, 0);
    const n = Math.round((new Date(y, m - 1, d) - azi) / ZI);
    if (n < 0) return { text: `întârziat din ${L.zi(termen)}`, azi: true };
    if (n === 0) return { text: 'azi', azi: true };
    if (n === 1) return { text: 'mâine', azi: false };
    return { text: `până ${L.zi(termen)}`, azi: false };
  }
  const prenume = (nume) => String(nume || '').split(/\s+/)[0];
  const salut = () => { const o = new Date().getHours(); return o < 11 ? 'Bună dimineața' : o < 18 ? 'Bună ziua' : 'Bună seara'; };
  const titluTask = (t) => { const a = L.activitateaTaskului(stare.idx, t); return a ? a.titlu : t.titlu; };
  const cazul = (t) => (t.campuri.caz ? stare.idx.element(`caz:${t.campuri.caz}`) : null);
  const inapoi = (href, text) => h('a', { clasa: 'inapoi', href }, ic('arrow-left'), text);
  const rolulTaskului = (t, a) => (a && a.campuri.rol ? a.campuri.rol : (/^rol:/.test(String(t.responsabil)) ? t.responsabil.slice(4) : null));

  // ---------- Taskurile mele ----------

  function randTask(t) {
    const c = cazul(t);
    const k = cand(t.campuri.termen);
    return h('li', { clasa: 'cu-legatura' }, h('a', { clasa: 'rand-legatura', href: `#/task/${t.id}` }, h('span', { clasa: 'bulina' }),
      h('div', {}, h('span', { clasa: 't', text: titluTask(t) }), h('span', { clasa: 'c' }, c ? [felul('caz'), c.titlu] : L.contextTask(stare.idx, t))),
      h('span', { clasa: `cand${k.azi ? ' azi' : ''}`, text: k.text }), ic('chevron-right')));
  }

  // Un task al rolului aflat la un coleg titular, cu „Îl iau eu” (task.modifica: responsabilul devine omul).
  function randColeg(t) {
    const c = cazul(t);
    const ia = h('button', { clasa: 'buton linie', type: 'button', laclick: () => scrie('task.modifica', { id: t.id, versiune: t.versiune, responsabil: `om:${stare.inst.om.id}` }, { citit: t, mesaj: `„${titluTask(t)}” e acum la tine.` }) }, cuIc('hand', 'Îl iau eu'));
    return h('li', { clasa: 'cu-legatura' }, h('div', { clasa: 'rand-legatura' }, h('span', { clasa: 'bulina' }),
      h('div', {}, h('a', { clasa: 't', href: `#/task/${t.id}`, text: titluTask(t) }), h('span', { clasa: 'c' }, c ? [felul('caz'), c.titlu] : L.contextTask(stare.idx, t), ` · la ${L.numeActor(stare.idx, t.responsabil)}`)), ia));
  }

  // Cazurile fără ștafetă (contractul 1.26: niciun task al unei activități) nu sunt ale Zonei de lucru: ele și taskurile
  // lor se lucrează în founderOS, din „Activitatea mea” (arhitectura cazului fără activități, punctul 9; `L.alZonei`).
  const taskAlZonei = (t) => !t.campuri.caz || L.alZonei(stare.idx.element(`caz:${t.campuri.caz}`));

  function taskurile() {
    const idx = stare.idx;
    const mele = L.taskurileMeleDinCazuri(idx, stare.inst.om.id);
    // restul echipei: câte taskuri de caz deschise are fiecare om
    const altii = {};
    idx.toate('task').filter((t) => L.deschis(t) && t.campuri.caz && taskAlZonei(t) && /^om:/.test(String(t.responsabil)) && t.responsabil !== `om:${stare.inst.om.id}`)
      .forEach((t) => { altii[t.responsabil] = (altii[t.responsabil] || 0) + 1; });
    const echipa = Object.keys(altii).map((r) => `${prenume(L.numeActor(idx, r))} are ${altii[r] === 1 ? 'un task' : `${altii[r]} taskuri`}`);
    // la un rol cu mai mulți titulari (17 nov.), taskurile rolului aflate la un coleg: le vezi și le poți lua
    const colegi = L.taskurileColegilorDeRol(idx, stare.inst.om.id);
    return [
      // salutul de sus, ca prima pagină din founderOS
      h('div', { clasa: 'unde' }, `${salut()}, `, h('b', { text: prenume(stare.inst.om.nume) }), `. ${mele.length ? `Ai ${mele.length === 1 ? 'un task' : `${mele.length} taskuri`}.` : 'Nu ai niciun task deschis.'}`),
      mele.length ? h('ul', { clasa: 'randuri' }, mele.map(randTask)) : h('p', { clasa: 'gol' }, ic('circle-check'), h('b', { text: 'Nimic de făcut acum.' }), 'Taskurile noi din cazuri apar aici.'),
      colegi.length ? [h('h2', { text: 'Ale rolului tău, la colegi' }), h('p', { clasa: 'mic', text: 'Rolul are mai mulți titulari. Taskurile acestea sunt la un coleg; le poți lua tu.' }),
        h('ul', { clasa: 'randuri' }, colegi.map(randColeg))] : null,
      h('p', { clasa: 'mic', style: 'margin-top:calc(1.75rem * var(--k-rand))' }, echipa.length ? `Restul echipei: ${echipa.join(', ')}. ` : '', h('a', { href: '#/procese', text: 'Vezi cazurile' })),
    ];
  }

  // ---------- Taskul ----------

  function task(id) {
    const idx = stare.idx;
    const t = idx.element(`task:${id}`);
    if (!t) return [inapoi('#/', 'Taskurile mele'), h('h1', { text: 'Taskul nu mai e aici' }), h('p', { clasa: 'mic', text: 'Poate s-a închis de mult sau a fost mutat.' })];
    const c = t.campuri;
    const a = L.activitateaTaskului(idx, t);
    const caz = cazul(t);
    const fel = L.felulTaskului(idx, t);
    const deschisT = L.deschis(t);
    const k = cand(c.termen);
    const rolId = rolulTaskului(t, a);

    const pasi = c.pasi.length ? h('ul', { clasa: 'checklist' }, c.pasi.map((p) => {
      const bifa = h('input', { type: 'checkbox', checked: p.gata, disabled: !deschisT });
      bifa.addEventListener('change', () => {
        const ciorna = { id: t.id, versiune: t.versiune, pas: p.id, gata: bifa.checked };
        scrie('task.bifeaza', ciorna, { citit: t, mesaj: bifa.checked ? 'Pas bifat.' : 'Pas debifat.' }).then((r) => { if (r.eroare) bifa.checked = !bifa.checked; });
      });
      return h('li', {}, h('label', {}, bifa, h('span', { text: p.text })));
    })) : L.chemareaTaskului(idx, t) ? null : h('p', { clasa: 'mic', text: 'Activitatea nu are pași: taskul se închide cu un rezultat.' });

    // „Gata”: rezultatul, subprocesele care se pot cere de aici și unde merge cazul
    const urm = L.activitateaUrmatoare(idx, t);
    const sub = L.subproceseLaInchidere(idx, t);
    // contractul 1.30: procesele chemate (de fiecare dată sau la cerere) și taskul care îl urmărește pe unul din alt sistem
    const chemat = a ? L.chematulDupa(idx, a) : null;
    const deChemat = L.chemateLaInchidere(idx, t);
    const chemare = L.chemareaTaskului(idx, t);
    const urmarire = chemare && !chemare.hotarare ? chemare : null;
    // 1.5: la o activitate cu decizie, ieșirile sunt butoane; fiecare închide taskul cu reușită și cu ieșirea ei
    const decizie = L.deciziaTaskului(idx, t);
    const procesCaz = caz ? idx.element(`proces:${caz.campuri.proces}`) : null;
    const dinAfara = decizie && decizie.iaDinAfara && procesCaz ? (procesCaz.campuri.dinAfara || []).filter((x) => x.id === decizie.ia)[0] : null;
    const gesturi = (e) => L.gesturile(e, procesCaz ? procesCaz.campuri.dinAfara : []);
    const cineIa = !decizie || !decizie.ia ? null : dinAfara ? dinAfara.titlu : L.numeRol(idx.element(`rol:${decizie.ia}`)) || decizie.ia;
    const formGata = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(formGata);
      const apasat = ev.submitter || null;
      const iesire = apasat && apasat.name === 'iesire' ? apasat.value : null;
      const reusit = decizie ? !!iesire : v.cum !== 'nereusita';
      if (!reusit && !v.rezultat) { anunta('Spune ce nu s-a putut: explicația e cerută.'); return; }
      const ciorna = { id: t.id, versiune: t.versiune, rezultat: reusit ? 'reusita' : 'nereusita' };
      if (v.rezultat) ciorna.explicatie = v.rezultat;
      if (reusit && iesire) ciorna.iesire = iesire;
      if (reusit && v.subprocese && v.subprocese.length) ciorna.subprocese = v.subprocese;
      if (reusit && v.cheama && v.cheama.length > 1) { anunta('Alege un singur proces de chemat odată.'); return; }
      if (reusit && v.cheama && v.cheama.length) ciorna.cheama = v.cheama[0];
      // după „Închide taskul”, pagina cazului se deschide sus (raportul 30a: se deschidea derulată în jos, părea goală)
      scrie('task.incheie', ciorna, { citit: t, dupa: (r) => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); stare.deAmintit = r.deTrimis || null; location.hash = caz ? `#/caz/${caz.id}` : '#/'; return false; },
        mesaj: (r) => (r.mesaj && (r.chemat || r.urmator) ? `Gata. ${r.mesaj}` : r.urmator ? `Gata. Cazul merge mai departe: „${titluTask(r.urmator)}”, la ${L.numeResponsabil(stare.idx, r.urmator.responsabil)}.`
          : r.cazNou ? `Gata. Cazul s-a încheiat aici și continuă în procesul „${(stare.idx.element(`proces:${r.cazNou.campuri.proces}`) || { titlu: r.cazNou.campuri.proces }).titlu}”.${r.mesaj ? ` ${r.mesaj}` : ''}`
            : r.mesaj ? `Gata. ${r.mesaj}` : r.cazInchis ? 'Gata. Cazul s-a închis.' : 'Taskul e închis.') });
    } },
    camp('Rezultatul', h('textarea', { name: 'rezultat', placeholder: decizie ? 'de exemplu: ce a spus clientul, pe scurt' : 'de exemplu: clientul a confirmat, avansul vine vineri' })),
    decizie ? [
      // contractul 1.28: cu decizii una după alta, întrebările lor, iar butoanele sunt drumurile întregi („da › nu”)
      h('p', { clasa: 'intrebare-decizie' }, h('b', { text: L.deciziile(decizie).map((d) => d.intrebare).filter(Boolean).join(' · ') || 'Încotro merge cazul?' }),
        cineIa ? h('span', { clasa: 'mic', text: ` · hotărăște: ${cineIa}` }) : null),
      h('div', { clasa: 'iesiri-gata' }, L.iesiriFinale(decizie).map((e) => h('button', { clasa: `buton iesire-gata${e.duce === 'mai-departe' ? '' : ' linie'}`, type: 'submit', name: 'iesire', value: e.eticheta },
        h('b', { text: e.eticheta }), h('span', { clasa: 'duce', text: L.undeDuce(idx, a, e) }),
        // contractul 1.29: gestul de pe răspunsul acesta, ce ai de trimis și cui
        gesturi(e).length ? h('span', { clasa: 'duce gest', text: `ai de trimis: ${gesturi(e).join('; ')}` }) : null))),
      chemare && chemare.hotarare ? null : h('button', { clasa: 'buton text', type: 'submit', name: 'cum', value: 'nereusita' }, 'Nu s-a putut (cazul rămâne pe loc; spune de ce)'),
    ] : [
      h('label', { clasa: 'bifa' }, h('input', { type: 'radio', name: 'cum', value: 'reusita', checked: true }), urmarire ? 'A venit rezultatul (cazul merge mai departe)' : 'S-a făcut'),
      h('label', { clasa: 'bifa' }, h('input', { type: 'radio', name: 'cum', value: 'nereusita' }), urmarire ? 'S-a încheiat fără rezultat (apoi hotărăști ce urmează; spune de ce)' : 'Nu s-a putut (cazul rămâne pe loc; spune de ce)'),
    ],
    sub.length ? [h('p', { clasa: 'mic', text: 'Se aplică o ramură? O alegi tu; programul nu ghicește.' }),
      // subprocesul se cere cu id-ul lui; omul îl vede cu numele (raportul 30a) sau, fără nume, cu condiția
      sub.map((s) => h('label', { clasa: 'bifa' }, h('input', { type: 'checkbox', name: 'subprocese', value: s.id.split('/').slice(-1)[0] }), felul('subproces'),
        L.numeSubproces(s) ? `„${L.numeSubproces(s)}”${s.campuri.cand ? `: ${s.campuri.cand}` : ''}` : (s.campuri.cand ? `când ${s.campuri.cand}` : 'fără condiție scrisă')))] : null,
    deChemat.length ? [h('p', { clasa: 'mic', text: 'Chemăm alt proces? Cazul de aici îi așteaptă rezultatul.' }),
      deChemat.map((x) => h('label', { clasa: 'bifa' }, h('input', { type: 'checkbox', name: 'cheama', value: x.id }), `„${x.titlu}”: când ${x.cand}`))] : null,
    decizie || urmarire ? null : chemat ? h('p', { clasa: 'mic', text: `Apoi: ${L.chematText(idx, chemat)}.` }) : urm ? h('p', { clasa: 'mic', text: `Apoi cazul trece la „${urm.titlu}”: ${L.cineFace(idx, urm)}.` }) : caz ? h('p', { clasa: 'mic', text: L.sfarsitulDupa(idx, t) ? `E ultima activitate de aici: cazul se închide la „${L.sfarsitulDupa(idx, t).titlu}”, cu rezultatul tău.` : 'E ultima activitate: cazul se închide cu rezultatul tău.' }) : null,
    decizie ? null : h('button', { clasa: 'buton', type: 'submit' }, cuIc('check', 'Închide taskul')));

    // „Scrie o observație”: pentru ce se repetă sau nu merge în felul de lucru; ajunge în Jurnalul din founderOS
    const despre = a ? `activitate:${a.id}` : caz ? `caz:${caz.id}` : null;
    const proces = caz ? idx.element(`proces:${caz.campuri.proces}`) : null;
    const formObs = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(formObs);
      if (!v.text) { anunta('Scrie ce ai observat.'); return; }
      scrie('observatie.adauga', Object.assign({ text: v.text, fel: 'problema' }, despre ? { despre } : {}), { mesaj: 'Observația a plecat în Jurnalul Operațional din founderOS.' });
    } },
    h('p', { style: 'margin-top:0', text: 'O observație e pentru ce se repetă sau nu merge în felul de lucru, nu pentru o problemă a acestui caz.' }),
    camp('Ce ai observat?', h('textarea', { name: 'text', placeholder: 'de exemplu: clienții nu știu de avans până la confirmare' })),
    h('div', { clasa: 'completat' }, ic('workflow'), h('span', {}, proces ? `Procesul: ${proces.titlu}` : '', proces ? h('br') : null, a ? `Activitatea: ${a.titlu}` : caz ? `Cazul: ${caz.titlu}` : '')),
    h('p', { clasa: 'mic', text: 'Ajunge la cei care conduc organizația, în Jurnalul Operațional din founderOS.' }),
    h('button', { clasa: 'buton', type: 'submit' }, cuIc('send', 'Trimite observația')),
    // o observație de scris e a omului: o poate scrie cu agentul lui personal (17 nov.)
    (() => { const x = agentulMeu({ element: t.cheie, verb: 'Scrie-o cu', placeholder: 'de exemplu: clienții nu știu de avans; cred că e de la confirmare',
      textInPlus: `Omul vrea să scrie o observație în Jurnalul Operațional, despre ${despre || 'acest task'}. Ajută-l s-o spună limpede, cu un subiect scurt; scrie-o cu jurnal.js adauga (cu subiect și despre) doar după ce o acceptă.` }); return x ? [x.buton, x.zona] : null; })());

    const formComentariu = h('form', { lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(formComentariu);
      if (!v.text) return;
      scrie('task.comenteaza', { id: t.id, text: v.text }, { mesaj: 'Comentariul e scris.' });
    } }, h('textarea', { name: 'text', 'aria-label': 'Comentariu nou', placeholder: 'Scrie un comentariu' }), h('button', { clasa: 'buton linie', type: 'submit' }, cuIc('message-circle', 'Adaugă comentariul')));
    formComentariu.className = 'comentariu-nou';

    const gata = deschizator('Gata', formGata, 'buton', 'check');
    // Treaba e ancora (17 nov.): același buton ca în founderOS (comun.js), cu agentul întâi și al cui e:
    // „Lucrează cu agentul Uhura (agentul rolului Manager de cont)”; pe un task fără rol, agentul tău personal.
    const ajutor = P.ajutorPeTask({ element: t.cheie, rolId, placeholder: 'de exemplu: scrie-mi ce să-i spun clientului despre avans' });
    const obs = deschizator('Scrie o observație', formObs, 'buton text', 'lightbulb');
    const fisiere = caz ? caz.campuri.fisiere || [] : [];

    return [
      inapoi('#/', 'Taskurile mele'),
      h('div', { id: 'conflict', hidden: true }),
      felul('task', true),
      h('h1', { text: titluTask(t) }),
      h('div', { clasa: 'rand-info' },
        semnFel(fel),
        caz ? h('a', { href: `#/caz/${caz.id}` }, felul('caz'), caz.titlu) : h('span', { text: L.contextTask(idx, t) || 'task liber' }),
        k.text ? h('span', { clasa: `termen${k.azi ? ' atentie-text' : ''}` }, ic('calendar'), k.text) : null,
        !deschisT ? h('span', { clasa: 'stare', text: L.stare(t) }) : null,
        t.responsabil !== `om:${stare.inst.om.id}` ? h('span', { text: `· ${L.numeResponsabil(idx, t.responsabil)}` }) : null),
      // cine face, cu omul întâi (17 nov.), ca în founderOS
      a ? h('div', { clasa: 'cazuri' }, P.cineFaceEl(a)) : null,
      // excepția: agentul n-a terminat singur, iar taskul a trecut la un om (36a)
      L.exceptiaAgentului(idx, t) ? h('p', { clasa: 'mic atentie-text', text: `Excepție: asistentul n-a putut termina singur, iar taskul a trecut la ${t.responsabil === `om:${stare.inst.om.id}` ? 'tine' : L.numeResponsabil(idx, t.responsabil)}. Ce a făcut și ce a rămas e în comentarii.` }) : null,
      // descrierea: la primul task, ce e activitatea; la cele de după, și rezultatul pasului dinainte (§8, punctul 2)
      c.descriere ? h('details', { clasa: 'lacerere', open: !!L.chemareaTaskului(idx, t) }, h('summary', { text: 'Descrierea și ce vine de la pasul dinainte' }), h('div', { style: 'white-space:pre-wrap', text: c.descriere })) : null,
      pasi && h('h2', {}, 'Pașii ', a ? semn('din model', 'Pașii vin din modelul procesului, scris în founderOS. Dacă se schimbă acolo, se schimbă și aici.', 'sistem', 'workflow') : null),
      pasi,
      a && a.campuri.procedura ? h('details', { clasa: 'lacerere' }, h('summary', { text: 'Cum se face' }), h('div', { style: 'white-space:pre-wrap', text: a.campuri.procedura })) : null,
      deschisT ? [h('div', { clasa: 'actiuni' }, gata.buton, ajutor.buton, obs.buton), gata.zona, ajutor.zona, obs.zona]
        : h('p', { clasa: 'mic', text: `${L.stare(t).replace(/^./, (x) => x.toUpperCase())}${c.explicatie ? `: ${c.explicatie}` : '.'}` }),
      h('h2', { text: 'Comentarii' }),
      h('ul', { clasa: 'comentarii' }, c.comentarii.length ? c.comentarii.map((x) => h('li', {}, avatar(x.de), h('div', {}, h('p', { text: x.text }), h('span', { clasa: 'mic', text: `${L.numeActor(idx, x.de)} · ${L.zi(x.la)}` })))) : h('li', { clasa: 'mic', text: 'Niciun comentariu.' })),
      deschisT ? formComentariu : null,
      h('h2', { text: 'Fișiere' }),
      listaFisiere(fisiere),
      h('details', { clasa: 'lacerere' }, h('summary', { text: 'Lucrează în chat' }), h('div', {}, deCopiat(stare.despre.comandaChat), deCopiat(L.textPentruChat(t)))),
    ];
  }

  // Fișierele din folderul cazului (1.2): cele text se deschid în pagină, celelalte sunt doar numite.
  function listaFisiere(fisiere) {
    if (!fisiere.length) return h('p', { clasa: 'mic', text: 'Niciun fișier. Fișierele cazului stau în folderul lui; le pune asistentul sau sesiunea din chat.' });
    return h('ul', { clasa: 'fisiere' }, fisiere.map((x) => h('li', {}, ic('file'), x.text === null
      ? h('span', { title: x.cale, text: `${x.nume} (${Math.max(1, Math.round(x.marime / 1024))} KB)` })
      : h('details', {}, h('summary', { text: x.nume }), h('pre', { text: x.text })))));
  }

  // ---------- Procesele, cazurile ----------

  // Procesele, ca în Sistemul Operațional din founderOS: rânduri pe o foaie, cu iconița, titlul, rezultatul și cazurile.
  function procese() {
    const l = L.proceseleZonei(stare.idx);
    return [
      h('h1', { text: 'Procesele' }),
      h('p', { clasa: 'fraza', text: `Procesele ${stare.inst.loc.nume} care se lucrează aici, cu cazurile lor.` }),
      l.length ? h('ul', { clasa: 'randuri' }, l.map((x) => h('li', {}, h('div', { clasa: 'rand rand-sus' }, h('span', { clasa: 'tip-element' }, ic('workflow')), h('div', {},
        felul('proces'), h('a', { clasa: 'titlu', href: `#/proces/${x.proces.id}`, text: x.proces.titlu }),
        x.proces.campuri.rezultat ? h('span', { clasa: 'sub', text: x.proces.campuri.rezultat }) : null,
        h('span', { clasa: 'cazuri' }, h('span', { text: x.deschise === 1 ? 'un caz deschis' : `${x.deschise} cazuri deschise` }),
          !x.inBaza ? h('span', { text: `· cazurile noi se deschid în ${x.proces.campuri.sistemDeLucru.nume}` }) : null))))))
        : h('p', { clasa: 'gol' }, ic('workflow'), h('b', { text: 'Niciun proces nu se lucrează aici încă.' }), 'Procesele se scriu în founderOS.'),
    ];
  }

  function randCaz(c) {
    const idx = stare.idx;
    const pasi = L.drumulCazului(idx, c);
    const acum = pasi.filter((x) => x.stare === 'acum');
    const unde = acum.length ? acum.map((x) => {
      const t = idx.copii(c.cheie, 'task').filter((y) => L.deschis(y) && y.campuri.activitate === x.activitate.id.split('/')[1])[0];
      return `la „${x.activitate.titlu}”${t ? `, ${prenume(L.numeActor(idx, t.responsabil))}` : ''}`;
    }).join('; ') : L.asteaptaProcesul(c) ? `așteaptă „${L.asteaptaProcesul(c)}”` : L.deHotarat(c) ? `„${L.deHotarat(c)}” fără rezultat: de hotărât ce urmează` : L.stare(c);
    return h('li', { clasa: 'cu-legatura' }, h('a', { clasa: 'rand-legatura', href: `#/caz/${c.id}` }, ic('folder-open'), h('div', {}, h('span', { clasa: 't', text: c.titlu }), h('span', { clasa: 'c', text: unde })), h('span', { clasa: 'cand', text: L.zi(c.campuri.deschisLa) }), ic('chevron-right')));
  }

  // Vederea modelului, aleasă de om și ținută în locul lui personal, ca în founderOS: „Listă” sau „Diagramă”.
  const vederea = () => (stare.inst.om.vedereProces === 'diagrama' && VS ? 'diagrama' : 'lista');

  // Diagrama procesului, doar de citit; la un caz, cu locul lui și drumul parcurs până acolo (raportul 35a).
  function desenulDiagramei(p, c) {
    const idx = stare.idx;
    let caz = null;
    if (c) {
      const stari = {};
      L.drumulCazului(idx, c).forEach((x) => { stari[String(x.activitate.id).split('/').slice(-1)[0]] = x.stare; });
      const trimis = c.campuri.trimisIn && idx.element(`caz:${c.campuri.trimisIn}`) ? idx.element(`caz:${c.campuri.trimisIn}`).campuri.proces
        : c.campuri.continuaIn && c.campuri.continuaIn.proces ? String(c.campuri.continuaIn.proces).replace(/^proces:/, '') : null;
      caz = { stari, chemate: L.stariChemate(c), sfarsit: c.campuri.sfarsit || null, trimis, inchis: c.stare !== 'deschis', pornitPrin: c.campuri.pornitPrin || null };
    }
    return VS.desenul(p, VS.tel() ? 'vert' : 'oriz', { caz });
  }
  // schimbarea modelului rămâne în founderOS: de aici, doar trimiterea acolo
  // 1.7: cine lucrează doar în Zona de lucru n-are founderOS, deci nici trimiterea
  const vezi = (hash) => (L.areFounderos(stare.inst) ? h('a', { clasa: 'buton linie', href: inFounderos(hash) }, ic('workflow'), h('span', { text: 'Vezi în founderOS' })) : null);
  const subsolSertar = (p) => (fel, titlu, a) => (a ? vezi(`#/activitate/${a.cheie.slice('activitate:'.length)}`) : fel === 'gol' ? null : vezi(`#/proces/${p.id}`));
  // diagrama paginii de acum, pentru legătura cu fila ei separată (1.6.0): cât fila e deschisă, aici diagrama stă strânsă
  let deUrmarit = null;
  const cheiaSeparata = (p, c) => (c ? VS.cheiaDiagramei('caz', c.id) : VS.cheiaDiagramei('proces', p.id));
  function diagrama(p, c) {
    const d = desenulDiagramei(p, c);
    const lam = VS.lamurit(p, d, 'Le lămurește cine poate schimba procesul, în founderOS.');
    const cheie = cheiaSeparata(p, c);
    deUrmarit = cheie;
    const strans = VS.eSeparata(cheie);
    return [
      h('div', { clasa: 'sch-unelte' }, lam.buton, vezi(`#/proces/${p.id}`), strans ? null : VS.butonSeparat(cheie, c ? `#/diagrama/caz/${c.id}` : `#/diagrama/proces/${p.id}`)),
      lam.zona,
      VS.randGoluri(d),
      strans ? VS.stransa(cheie) : h('div', { style: 'margin-top:var(--s-3)' }, VS.panza(p, d, { legenda: c ? 'caz' : null, cheie: c ? c.id : null })),
      strans ? null : VS.sertar(p, d, { subsol: subsolSertar(p) }),
    ];
  }
  // Diagrama în fila ei („Deschide separat”, 1.6.0): pe toată fereastra, fără meniu; la un caz, cu locul lui, ținut la zi
  // de recitirea paginii.
  function diagramaSeparata(fel, id) {
    const c = fel === 'caz' ? stare.idx.element(`caz:${id}`) : null;
    const p = stare.idx.element(`proces:${c ? c.campuri.proces : id}`);
    if (!p || !VS || (fel === 'caz' && !c)) return [h('h1', { text: fel === 'caz' ? 'Cazul nu e aici' : 'Procesul nu e aici' }), h('p', {}, h('a', { href: '#/procese', text: 'Procesele' }))];
    return VS.separat(p, desenulDiagramei(p, c), {
      cheie: cheiaSeparata(p, c),
      fel: c ? 'caz' : 'proces', titlu: c ? c.titlu : p.titlu, sub: c ? `în „${p.titlu}”` : stare.inst.loc.nume,
      inapoi: { href: c ? `#/caz/${c.id}` : `#/proces/${p.id}`, text: 'Înapoi în Zona de lucru' },
      panza: { legenda: c ? 'caz' : null, cheie: c ? c.id : null },
      sertar: { subsol: subsolSertar(p) },
    });
  }

  // Drumul cazului ca listă: activitățile în ordine, cu starea lor în caz.
  function drumulCaLista(c) {
    const idx = stare.idx;
    const taskuri = idx.copii(c.cheie, 'task');
    let n = 0;
    let ramura = null;
    const drum = [];
    L.drumulCazului(idx, c).forEach((x) => {
      // subprocesul, cu numele lui (raportul 30a: se vedea id-ul); fără nume, doar condiția
      if (x.ramura && x.ramura.id !== ramura) { ramura = x.ramura.id; drum.push(h('li', { clasa: 'daca' }, felul('subproces'), `${x.ramura.titlu ? `„${x.ramura.titlu}”` : ''}${x.ramura.titlu && x.ramura.daca ? ': ' : ''}${x.ramura.daca ? `când ${x.ramura.daca}` : ''}`)); }
      if (!x.ramura) ramura = null;
      n++;
      const t = taskuri.filter((y) => y.campuri.activitate === x.activitate.id.split('/')[1]).slice(-1)[0];
      // cine: omul taskului, când există; altfel cine face activitatea, cu omul întâi (17 nov.)
      const cine = t ? L.numeResponsabil(idx, t.responsabil) : L.cineFace(idx, x.activitate);
      const sub = `${cine}${x.stare === 'acum' ? ', acum' : ''}${x.stare === 'sarit' ? ' · nu e cazul' : x.stare === 'poate' ? ' · doar dacă se cere' : ''}`;
      drum.push(h('li', { clasa: `${x.stare}${x.ramura ? ' ramura' : ''}` }, h('span', { clasa: 'p' }, x.stare === 'gata' ? (ic('check') || '✓') : String(n)),
        h('div', {}, t ? h('a', { href: `#/task/${t.id}` }, h('b', { text: x.activitate.titlu })) : h('b', { text: x.activitate.titlu }), h('span', { clasa: 'cine', text: sub }))));
    });
    return h('ol', { clasa: 'drum' }, drum);
  }

  function proces(id) {
    const idx = stare.idx;
    const p = idx.element(`proces:${id}`);
    if (!p) return [inapoi('#/procese', 'Procesele'), h('h1', { text: 'Procesul nu e aici' })];
    const cazuri = L.cazurileProcesului(idx, p).filter(L.alZonei);
    const s = p.campuri.sistemDeLucru || { id: 'baza' };
    const prima = idx.copii(p.cheie, 'activitate')[0];
    const porn = pornirea(p);
    const form = h('form', { clasa: 'formular', lasubmit: (ev) => {
      ev.preventDefault();
      const v = valori(form);
      if (!v.titlu) { anunta('Cazul are nevoie de un nume.'); return; }
      scrie('caz.deschide', Object.assign({ proces: p.id, titlu: v.titlu }, v.context ? { context: v.context } : {}, porn.ales() ? { prin: porn.ales() } : {}), {
        dupa: (r) => { location.hash = `#/caz/${r.element.id}`; return false; },
        mesaj: (r) => (r.task ? `Cazul e deschis. Primul task, „${titluTask(r.task)}”, e la ${L.numeResponsabil(stare.idx, r.task.responsabil)}.` : 'Cazul e deschis.'),
      });
    } },
    camp('Numele cazului', h('input', { type: 'text', name: 'titlu', placeholder: 'de exemplu: Nunta Georgescu, 12 dec.' })),
    porn.el,
    camp('Ce se cere', h('textarea', { name: 'context', placeholder: 'de exemplu: 100 de invitați, tort fără gluten' })),
    prima ? h('p', { clasa: 'mic', text: `Primul task, „${prima.titlu}”: ${L.cineFace(idx, prima)}.` }) : null,
    h('button', { clasa: 'buton', type: 'submit' }, cuIc('plus', 'Deschide cazul')));
    const nou = deschizator('Deschide un caz', form, 'buton', 'plus');
    const rez = (p.campuri.sfarsituri || []).find((x) => x.fel === 'rezultat');
    const urmator = rez && rez.proces ? idx.element(rez.proces) : null;
    const v = vederea();
    return [
      inapoi('#/procese', 'Procesele'),
      felul('proces', true),
      h('h1', { text: p.titlu }),
      // aceeași frază ca pe pagina procesului din founderOS
      h('p', { clasa: 'fraza' }, `${L.pornesteText(idx, p)}.${p.campuri.rezultat ? ` Se termină cu: ${p.campuri.rezultat}.` : ''}`,
        urmator ? [' Apoi cazul trece în ', h('a', { href: `#/proces/${urmator.id}`, text: urmator.titlu }), '.'] : null),
      s.id !== 'baza' ? h('div', { clasa: 'nota' }, ic('info'), h('span', {}, `Cazurile noi ale acestui proces se deschid în ${s.nume}. Cele începute aici se termină aici. `, s.adresa ? h('a', { href: s.adresa, target: '_blank', rel: 'noopener noreferrer' }, `Deschide în ${s.nume} `, ic('external-link')) : null))
        : [h('div', { clasa: 'actiuni' }, nou.buton), nou.zona],
      h('h2', { text: 'Deschise' }),
      cazuri.filter((c) => c.stare === 'deschis').length ? h('ul', { clasa: 'randuri' }, cazuri.filter((c) => c.stare === 'deschis').map(randCaz)) : h('p', { clasa: 'gol' }, ic('folder-open'), h('b', { text: 'Niciun caz deschis.' }), s.id === 'baza' ? 'Un caz nou se deschide de aici, cu „Deschide un caz”.' : ''),
      cazuri.some((c) => c.stare !== 'deschis') ? [h('h2', { text: 'Încheiate, în ultimele 30 de zile' }), h('ul', { clasa: 'randuri' }, cazuri.filter((c) => c.stare !== 'deschis').map(randCaz))] : null,
      // cum merge procesul: aceeași vedere ca în founderOS, doar de citit
      h('h2', { text: 'Cum merge procesul' }),
      VS ? VS.vederi(v, null) : null,
      v === 'diagrama' ? diagrama(p, null) : P.fluxul(p),
    ];
  }

  function caz(id) {
    const idx = stare.idx;
    const c = idx.element(`caz:${id}`);
    if (!c) return [inapoi('#/procese', 'Procesele'), h('h1', { text: 'Cazul nu e aici' })];
    const p = idx.element(`proces:${c.campuri.proces}`);
    const taskuri = idx.copii(c.cheie, 'task');
    const alMeu = taskuri.filter((t) => L.deschis(t) && t.responsabil === `om:${stare.inst.om.id}`)[0];
    const comentarii = [].concat(...taskuri.map((t) => t.campuri.comentarii.map((x) => Object.assign({ task: t }, x)))).sort((a, b) => String(a.la).localeCompare(String(b.la)));
    const v = vederea();
    return [
      inapoi(p ? `#/proces/${p.id}` : '#/procese', p ? p.titlu : 'Procesele'),
      felul('caz', true),
      h('h1', { text: c.titlu }),
      c.campuri.context ? h('p', { clasa: 'fraza', text: c.campuri.context }) : null,
      h('p', { clasa: 'mic', text: `Deschis pe ${L.zi(c.campuri.deschisLa)}${L.pornitPrin(idx, c) ? `, prin „${L.pornitPrin(idx, c)}”` : ''}${c.stare !== 'deschis' ? ` · ${L.stare(c)}${c.campuri.rezultat ? `: ${c.campuri.rezultat}` : ''}` : ''}`.replace(/\.?$/, '.') }),
      // 1.5: sfârșitul la care a ajuns și trimiterea între procese
      L.sfarsitulCazului(idx, c) ? h('div', { clasa: 'nota' }, ic(L.sfarsitulCazului(idx, c).rezultat ? 'circle-check' : 'flag'), h('span', { text: `S-a încheiat la sfârșitul „${L.sfarsitulCazului(idx, c).titlu}”.` })) : null,
      c.campuri.trimisIn ? h('div', { clasa: 'nota' }, ic('external-link'), h('span', {}, 'Continuă în ', idx.element(`caz:${c.campuri.trimisIn}`) ? h('a', { href: `#/caz/${c.campuri.trimisIn}`, text: `cazul din „${(idx.element(`proces:${idx.element(`caz:${c.campuri.trimisIn}`).campuri.proces}`) || {}).titlu || 'alt proces'}”` }) : 'alt proces', '.')) : null,
      // 1.6 (34a): trimis la un proces din alt sistem de lucru: unde continuă, și după închidere
      c.campuri.continuaIn ? h('div', { clasa: 'nota' }, ic('external-link'), h('span', {}, `Continuă în procesul „${c.campuri.continuaIn.titlu}”${c.campuri.continuaIn.sistem ? `, care se lucrează în ${c.campuri.continuaIn.sistem}` : ''}`,
        c.campuri.continuaIn.adresa ? [': ', h('a', { href: c.campuri.continuaIn.adresa, target: '_blank', rel: 'noopener noreferrer', text: c.campuri.continuaIn.adresa })] : null, '.')) : null,
      c.campuri.dinCaz ? h('div', { clasa: 'nota' }, ic('info'), h('span', {}, 'Vine din ', idx.element(`caz:${c.campuri.dinCaz}`) ? h('a', { href: `#/caz/${c.campuri.dinCaz}`, text: `cazul din „${(idx.element(`proces:${idx.element(`caz:${c.campuri.dinCaz}`).campuri.proces}`) || {}).titlu || 'alt proces'}”` }) : 'alt caz', '.')) : null,
      // 1.30 (procesul chemat): ce așteaptă cazul și ce a venit, cu legătura la celălalt caz; și invers
      L.chemarileCazului(idx, c).map((x) => h('div', { clasa: 'nota' }, ic(x.asteapta ? 'hourglass' : x.chemare.stare === 'venit' ? 'circle-check' : 'info'), h('span', {}, x.inainte,
        x.caz ? h('a', { href: `#/caz/${x.caz.id}`, text: `„${x.titlu}”` }) : `„${x.titlu}”`, x.dupa, x.adresa ? [': ', h('a', { href: x.adresa, target: '_blank', rel: 'noopener noreferrer', text: x.adresa })] : null, '.'))),
      c.campuri.chematDin ? h('div', { clasa: 'nota' }, ic('info'), h('span', {}, 'Chemat din ', idx.element(`caz:${c.campuri.chematDin}`) ? h('a', { href: `#/caz/${c.campuri.chematDin}`, text: `cazul „${idx.element(`caz:${c.campuri.chematDin}`).titlu}” (${(idx.element(`proces:${idx.element(`caz:${c.campuri.chematDin}`).campuri.proces}`) || {}).titlu || 'alt proces'})` }) : 'alt caz', c.stare === 'deschis' ? ', care îi așteaptă rezultatul.' : '.')) : null,
      alMeu ? h('div', { clasa: 'actiuni' }, h('a', { clasa: 'buton', href: `#/task/${alMeu.id}` }, h('span', { text: `Taskul tău: ${titluTask(alMeu)}` }), ic('chevron-right'))) : null,
      h('h2', { text: 'Drumul cazului' }),
      p && VS ? VS.vederi(v, null) : null,
      p && v === 'diagrama' ? diagrama(p, c) : drumulCaLista(c),
      h('h2', { text: 'Comentarii' }),
      h('ul', { clasa: 'comentarii' }, comentarii.length ? comentarii.map((x) => h('li', {}, avatar(x.de), h('div', {}, h('p', { text: x.text }), h('span', { clasa: 'mic', text: `${L.numeActor(idx, x.de)} · ${L.zi(x.la)} · la „${titluTask(x.task)}”` })))) : h('li', { clasa: 'mic', text: 'Niciun comentariu.' })),
      h('h2', { text: 'Fișiere' }),
      listaFisiere(c.campuri.fisiere || []),
    ];
  }

  // ---------- Pagina ----------

  // unde duce un rezultat al căutării în Zonă: taskurile din cazuri, cazurile, procesele Zonei; restul e al founderOS
  function hrefCautare(e) {
    if (e.tip === 'task' && e.campuri.caz) return `#/task/${e.id}`;
    if (e.tip === 'caz') return `#/caz/${e.id}`;
    if (e.tip === 'proces' && L.proceseleZonei(stare.idx).some((x) => x.proces === e)) return `#/proces/${e.id}`;
    return null;
  }

  function randeaza() {
    if (!stare.inst) return;
    const p = (location.hash.slice(1) || '/').split('/').filter(Boolean);
    const q = P.cautarea.text;
    let continut;
    deUrmarit = null;
    try {
      if (q) continut = P.rezultate(q, hrefCautare);
      else {
        switch (p[0]) {
          case 'task': continut = task(p[1]); break;
          case 'procese': continut = procese(); break;
          case 'proces': continut = proces(p[1]); break;
          case 'caz': continut = caz(p[1]); break;
          case 'diagrama': continut = diagramaSeparata(p[1], p[2]); break;
          // 1.15.0 (§22): din panoul versiunii, jos în meniu (comun.js)
          // 1.24.0: pagina unui pas mare (`#/versiuni/2.1`), din panou și din capul jurnalului
          case 'versiuni': continut = p[1] ? P.paginaPasului(p[1]) : P.paginaVersiunilor(); break;
          case 'contract': continut = P.paginaContractului(); break;
          default: continut = taskurile();
        }
      }
    } catch (e) { continut = h('p', { clasa: 'atentie-text', text: `Pagina nu s-a putut arăta: ${e.message}` }); }
    if (VS) VS.urmareste(deUrmarit, null);
    goleste(app);
    // lățimea paginii (comun.css): lista proceselor e mai lată decât paginile de citit
    // (și paginile procesului și cazului, ca titlul să nu se mute când omul trece de la „Listă” la „Diagramă”)
    app.dataset.lat = !q && ['procese', 'proces', 'caz'].includes(p[0]) ? 'lista' : 'citit';
    // diagrama în fila ei: fără meniu, pe toată fereastra
    document.body.classList.toggle('dezlipit', !q && p[0] === 'diagrama');
    // o trecere scurtă doar când se schimbă pagina, nu la recitirea de la 30 de secunde
    const noua = ultima.pagina !== location.hash + q;
    ultima.pagina = location.hash + q;
    adauga(app, h('div', { clasa: `pagina${noua ? ' intra' : ''}` }, continut));
    if (stare.inst.erori.length) app.appendChild(h('details', { clasa: 'lacerere' }, h('summary', { clasa: 'mic', text: `Fișiere pe care programul nu le-a putut citi: ${stare.inst.erori.length}` }), h('ul', {}, stare.inst.erori.map((x) => h('li', { clasa: 'mic', text: `${x.cale}: ${x.mesaj}` })))));
    // rama (comun.js): capitolul de acum, omul jos, comutatorul spre founderOS (la un proces sau caz, pe procesul lui)
    P.meniul(q ? null : ['procese', 'proces', 'caz', 'diagrama'].includes(p[0]) ? 'procese' : 'taskuri');
    P.omulJos([]);
    const pid = p[0] === 'proces' ? p[1] : p[0] === 'caz' && stare.idx.element(`caz:${p[1]}`) ? stare.idx.element(`caz:${p[1]}`).campuri.proces : null;
    P.comutator('zona', pid && stare.idx.element(`proces:${pid}`) ? `#/proces/${pid}` : null);
  }

  // o pagină nouă începe sus; și după ce s-a așezat (raportul 30a: după „Închide taskul”, cazul rămânea derulat)
  const sus = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  window.addEventListener('hashchange', () => { stare.ciorna = false; anunta(stare.deAmintit ? `${stare.deAmintit}.` : null, 'info'); stare.deAmintit = null; randeaza(); sus(); requestAnimationFrame(sus); });
  // fila diagramei n-are meniu nici cât se încarcă
  if (/^#\/diagrama\//.test(location.hash)) document.body.classList.add('dezlipit');
  P.porneste('Zona de lucru');
}());
