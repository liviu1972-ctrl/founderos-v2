// Diagrama procesului (docs/diagrama-procesului.md; raportul 31a): același model, desenat de program. Nimeni nu desenează
// și nimeni nu aranjează: nu există coordonate salvate; aceeași intrare dă același desen.
// Funcția de așezare e cea din macheta aprobată (`lucru/machete/f-schema-procesului.html`, făcută când se numea „schema procesului”): `grafDin` → `aseaza` →
// `deseneaza`. Rescrise pentru aplicație doar: modelul vine din instantaneul contractului 1.5 (`modelDin`), rolurile
// și procesele dintr-un context, nu din constante; fazele (hotărârea lui Liviu, 10.3) se strâng într-o cutie și se
// desfac; desenul e un arbore de noduri (`{ t, a, k }`) pe care pagina îl pune cu createElementNS, cu textele ca
// text, nu ca HTML, iar scoaterea ca imagine îl scrie ca SVG. Măsurarea textului se dă din afară (canvasul paginii);
// fără ea, o estimare, ca testele din Node să meargă la fel.
(function (radacina, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else radacina.Diagrama = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const f1 = (n) => Math.round(n * 10) / 10;
  const scurt = (s, n) => (!s ? '' : s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);
  const idDin = (cheie) => String(cheie || '').split(':').slice(1).join(':').split('/').slice(-1)[0];

  // ---------- 1. Modelul, din instantaneul contractului ----------

  // Procesul `procesId`, în forma pe care o desenează funcția (aceea din machetă): activitățile principale, subprocesele,
  // sfârșiturile, fazele, cei din afară, golurile, și un context cu rolurile și procesele (nume, titulari, agent).
  function modelDin(idx, procesId) {
    const p = idx.element(`proces:${procesId}`);
    if (!p) return null;
    const A = {};
    // 2.22.0 (contractul 1.19; metodologia 1.4, §3a): obiectul predat (primul rezultat al activității), cu titlul lui și
    // al stării; „necunoscut” când obiectul nu e scris sau starea nu e printre ale lui
    const obiectul = (r) => {
      if (!r) return null;
      const el = r.cheie && idx.element ? idx.element(r.cheie) : null;
      const st = el && r.stare ? ((el.campuri && el.campuri.stari) || []).find((s) => s.id === r.stare) : null;
      return { id: el ? el.id : r.obiect, cheie: el ? el.cheie : null, titlu: el ? el.titlu : r.obiect, stare: st ? st.titlu : r.stare || null, necunoscut: !el || (!!r.stare && !st) };
    };
    // 2.48.0 (contractul 1.29; granița cu cei din afară, §19, 163): ce pleacă la cineva din afară, de la o activitate sau,
    // ca gest mic, de pe ieșirea unei decizii
    const trimiterea = (x) => (x && x.cui ? { cui: x.cui, ce: x.ce || '?', obiect: !!x.obiect } : null);
    // 2.46.0 (contractul 1.28): o ieșire poate duce la altă decizie, scrisă întreagă în ea
    const dz = (d) => (!d ? null : { intrebare: d.intrebare || '', ia: d.ia, iaDinAfara: d.iaDinAfara, iesiri: d.iesiri.map((e) => ({ eticheta: e.eticheta, duce: { fel: e.duce, id: e.duce === 'subproces' ? idDin(e.subproces) : e.duce === 'sfarsit' ? e.sfarsit : e.duce === 'proces' ? idDin(e.proces) : e.duce === 'cheama' ? e.cheama : null }, decizie: e.duce === 'decizie' ? dz(e.decizie) : null, trimite: trimiterea(e.trimite) })) });
    const pune = (a) => {
      const c = a.campuri;
      const d = c.decizie;
      A[idDin(a.cheie)] = {
        predaObiect: obiectul((c.rezultate || [])[0]), maiMulte: Math.max(0, (c.rezultate || []).length - 1), criteriuPredare: c.criteriuPredare || null,
        cheie: a.cheie, titlu: a.titlu, rol: c.rol, fel_de_lucru: c.felDeLucru, asteapta: c.asteapta || null, unelte: c.unelte || [], pasi: c.pasi || [],
        procedura: c.procedura || '', pasiProcedurii: c.pasiProcedurii || [], termen_zile: c.termenZile, intrare: c.intrare, rezultat: c.rezultat,
        decizie: dz(d), trimite: trimiterea(c.trimite),
      };
    };
    const activitati = [];
    const subprocese = [];
    for (const x of idx.copii(p.cheie, ['activitate', 'subproces'])) {
      if (x.tip === 'activitate') { pune(x); activitati.push(idDin(x.cheie)); continue; }
      const acts = idx.copii(x.cheie, 'activitate');
      acts.forEach(pune);
      subprocese.push({
        id: idDin(x.cheie), cheie: x.cheie, titlu: x.titlu !== idDin(x.cheie) ? x.titlu : null, responsabil: /^rol:/.test(String(x.responsabil)) ? x.responsabil.slice(4) : null,
        cand: x.campuri.cand, rezultat: x.campuri.rezultat || null, eticheta: x.campuri.eticheta || null,
        dupa: x.campuri.dupa ? idDin(x.campuri.dupa) : null, apoi: x.campuri.apoi ? idDin(x.campuri.apoi) : null, sfarsit: x.campuri.sfarsit || null, activitati: acts.map((a) => idDin(a.cheie)),
      });
    }
    const c = p.campuri;
    // golurile din contract, cu ținta în forma desenului: „a:<id>”, „d:<id>”, „s:<id>”, „banda:rol:<id>”, „sf:rezultat”
    const goluri = (c.goluri || []).map((g) => {
      const [tip] = String(g.element).split(':');
      const id = idDin(g.element);
      const tinta = tip === 'activitate' ? (g.parte === 'decizie' ? `d:${id}` : `a:${id}`) : tip === 'subproces' ? `s:${id}` : tip === 'rol' ? `banda:rol:${id}` : 'sf:rezultat';
      return { tinta, intrebare: g.intrebare, grav: g.grav, parte: g.parte || null };
    });
    return {
      id: p.id, cheie: p.cheie, titlu: p.titlu, rezultat: c.rezultat, declansator: c.declansator, sistemDeLucru: c.sistemDeLucru,
      din_afara: (c.dinAfara || []).map((x) => ({ id: x.id, titlu: x.titlu })),
      sfarsituri: (c.sfarsituri || []).map((s) => ({ id: s.id, titlu: s.titlu, fel: s.fel, proces: s.proces ? idDin(s.proces) : null })),
      faze: (c.faze || []).map((f) => ({ id: f.id, titlu: f.titlu, activitati: f.activitati.map(idDin) })),
      // 2.42.0 (contractul 1.27): ordinea benzilor rolurilor, ca ele să nu se mute singure
      benzi: c.benzi || [],
      declansatoare: (c.declansatoare || []).map((x) => ({ id: x.id, titlu: x.titlu, cine: x.cine || null })),
      // 2.49.0 (contractul 1.30; procesul chemat, cu întoarcere, §19, 164): cu cine răspunde de el, gata de arătat
      chemate: (c.proceseChemate || []).map((x) => ({
        id: x.id, proces: x.proces ? idDin(x.proces) : null, titlu: x.titlu, raspunde: raspunde(idx, x.responsabil), sistem: x.sistem, cand: x.cand, eticheta: x.eticheta,
        dupa: x.dupa ? idDin(x.dupa) : null, apoi: x.apoi ? idDin(x.apoi) : null, sfarsit: x.sfarsit || null, trimite: trimiterea(x.trimite),
      })),
      activitati, subprocese, activitate: A, goluri,
    };
  }

  // Cine răspunde de un proces chemat: omul sau, la un rol, titularii lui (fără titular, funcția); null când nu e scris.
  function raspunde(idx, ref) {
    if (!ref) return null;
    const r = /^rol:/.test(ref) ? idx.element(ref) : null;
    if (!r) { const a = idx.actor(ref); return a ? a.nume : String(ref).replace(/^[a-z]+:/, ''); }
    const t = (r.campuri.titulari && r.campuri.titulari.length ? r.campuri.titulari : r.campuri.titular ? [r.campuri.titular] : []).map((x) => { const a = idx.actor(`om:${x}`); return a ? a.nume : x; });
    return t.join(', ') || r.campuri.functie || r.titlu;
  }

  // Contextul desenului: numele rolurilor (funcția), titularii (numele oamenilor) și agentul; titlurile proceselor.
  function contextDin(idx) {
    const nume = (ref) => { const a = idx.actor(ref); return a ? a.nume : String(ref).replace(/^[a-z]+:/, ''); };
    return {
      rol(id) {
        const r = id ? idx.element(`rol:${id}`) : null;
        if (!r) return null;
        const c = r.campuri;
        const t = (c.titulari && c.titulari.length ? c.titulari : c.titular ? [c.titular] : []).map((x) => nume(`om:${x}`));
        return { titlu: c.functie || r.titlu, titulari: t, agent: c.areAgent ? (c.personaj || r.titlu) : null };
      },
      proces(id) { const q = idx.element(`proces:${id}`); return q ? q.titlu : id; },
    };
  }

  // ---------- 2. Din model în graf: nodurile, legăturile, ramurile, benzile, fazele ----------

  // 2.46.0 (decizie după decizie, §19, 157): deciziile unei activități, prima și cele de după ea; dacă drumul spre
  // „mai departe” trece printr-o decizie; ieșirile de la capăt, cu drumul de răspunsuri („da › nu”). Merg și pe forma
  // din contract (`duce` e text), și pe cea a desenului (`duce.fel`).
  const felIesire = (e) => (e && e.duce && typeof e.duce === 'object' ? e.duce.fel : e && e.duce);
  const deciziile = (d) => (!d ? [] : [d, ...d.iesiri.flatMap((e) => (felIesire(e) === 'decizie' && e.decizie ? deciziile(e.decizie) : []))]);
  const spreDrum = (d) => d.iesiri.some((e) => felIesire(e) === 'mai-departe' || (felIesire(e) === 'decizie' && e.decizie && spreDrum(e.decizie)));
  function iesiriFinale(d, drum = []) {
    if (!d) return [];
    return d.iesiri.flatMap((e) => (felIesire(e) === 'decizie' && e.decizie ? iesiriFinale(e.decizie, [...drum, e.eticheta])
      : [Object.assign({}, e, { eticheta: [...drum, e.eticheta].join(' › '), drum: [...drum, e.eticheta] })]));
  }

  function textDeclansator(m) {
    const d = m.declansator || {};
    if (d.fel === 'om' || !d.fel) return 'pornește un om';
    return d.text || d.fel;
  }

  // opt: { desfacute: Set(id subproces), strante: Set(id fază), unSir: true pe telefon (o singură bandă),
  //        pastrate: Set(id bandă) benzile care rămân chiar goale (la propunere: cele de dinainte, ca să nu se mute nimic) }
  function grafDin(m, ctx, opt = {}) {
    const A = m.activitate || {};
    const desf = opt.desfacute || new Set();
    const strante = opt.strante || new Set();
    const unSir = !!opt.unSir;
    const pastrate = unSir ? new Set() : opt.pastrate || new Set();
    const afara = new Set((m.din_afara || []).map((x) => x.id));
    const bandaCui = (c) => (unSir ? 'tot' : c && afara.has(c) ? `afara:${c}` : `rol:${c || '?'}`);
    // Ordinea benzilor: cei din afară, apoi rolurile în ordinea scrisă în proces (`benzi`, 2.42.0: benzile nu se mută
    // singure când o activitate trece pe altă bandă), apoi cele nescrise, în ordinea în care apar (stabilă la desfacere).
    const ordine = [];
    const vezi = (b) => { if (!ordine.includes(b)) ordine.push(b); };
    (m.din_afara || []).forEach((x) => vezi(bandaCui(x.id)));
    (m.benzi || []).forEach((r) => { if (!afara.has(r)) vezi(bandaCui(r)); });
    m.activitati.forEach((id) => { const a = A[id]; if (!a) return; vezi(bandaCui(a.rol)); deciziile(a.decizie).forEach((d) => vezi(bandaCui(d.ia || a.rol))); });
    (m.subprocese || []).forEach((s) => { if (s.responsabil) vezi(bandaCui(s.responsabil)); s.activitati.forEach((id) => A[id] && vezi(bandaCui(A[id].rol))); });

    // fazele: o fază strânsă ține locul activităților ei (și al deciziilor lor) într-o singură cutie
    const fazaLui = {};
    (m.faze || []).forEach((f) => f.activitati.forEach((a) => { fazaLui[a] = f; }));
    const loc = (id) => { const f = fazaLui[id]; return f && strante.has(f.id) ? `f:${f.id}` : null; };

    const noduri = [];
    const muchii = [];
    const ramuri = [];
    const jos = [];
    const P = [];
    const N = {};
    const nod = (n) => { noduri.push(n); N[n.id] = n; return n; };
    const NOD = new Map();
    const vii = m.activitati.filter((id) => A[id]);
    // 2.48.0 (granița cu cei din afară, §19, 163): câte un cerc pe declanșator, pe banda celui care pornește; toate duc la
    // aceeași primă activitate. Primul e `start`, ca până acum; cel automat (al ceasului), dacă e, stă înaintea celorlalte.
    const numeAfara = (c) => { const x = (m.din_afara || []).find((q) => q.id === c); return x ? x.titlu : null; };
    const numite = m.declansatoare || [];
    const automat = m.declansator && m.declansator.fel && m.declansator.fel !== 'om';
    const porniri = [...(!numite.length || automat ? [{ id: null, titlu: textDeclansator(m), cine: null }] : []), ...numite];
    const cineP = (c) => numeAfara(c) || (unSir && c && ctx.rol(c) ? ctx.rol(c).titlu : null);
    const starturi = porniri.map((d, i) => nod({ id: i ? `start:${d.id}` : 'start', cheie: d.id ? `start:${d.id}` : 'start', fel: 'start', start: true, pornire: d.id, cine: d.cine, banda: bandaCui(d.cine || (vii[0] && A[vii[0]].rol)), titlu: d.titlu, cui: cineP(d.cine), principal: i === 0 }).id);
    P.push('start');
    // ce se așază după șirul principal și ramuri: primirile și sfârșiturile de după ele
    const mesaje = [];
    const laAfaraDe = (tr) => !!tr && afara.has(tr.cui);
    // ce primește cineva din afară: un plic (sau un obiect) pe banda lui, cu săgeată punctată de la cine trimite.
    // `sursa`: activitatea din care pleacă (pentru locul cazului); `gest`: de pe ieșirea unei decizii.
    // Pe telefon, un gest de alături nu lățește diagrama: e un plic mic pe cel care trimite; ce și cui, la clic.
    const primire = (de, tr, id, sursa, x = {}) => {
      if (unSir && x.alaturi) { N[de].plic = [...(N[de].plic || []), tr]; return de; }
      if (N[id]) { const mu = muchii.find((q) => q.de === de && q.la === id); if (mu && x.eticheta) mu.eticheta = mu.eticheta ? `${mu.eticheta} / ${x.eticheta}` : x.eticheta; return id; }
      nod({ id, cheie: id, fel: 'primit', banda: bandaCui(tr.cui), titlu: tr.ce, obiect: !!tr.obiect, cui: numeAfara(tr.cui), sursa, gest: !!x.gest });
      mesaje.push({ id, dep: de, alaturi: !!x.alaturi });
      muchii.push({ de, la: id, eticheta: x.eticheta || null, mesaj: true, plecare: true });
      return id;
    };
    // un sfârșit de după `de` (o primire, o activitate, o decizie dintr-un subproces, un subproces): pe banda unde s-a
    // petrecut ultimul lucru
    const sfarsitDupa = (de, sid, cu, sursa, eticheta, sub) => {
      const sf = (m.sfarsituri || []).find((s) => s.id === sid);
      if (N[de].fel === 'primit') N[de].spre = sid;
      if (sf && sf.fel === 'rezultat') { muchii.push({ de, la: 'sf:rezultat', eticheta: eticheta || null }); return; }
      const nid = `sf:${sid}@${cu}`;
      if (!N[nid]) {
        nod({ id: nid, cheie: `sf:${sid}`, fel: 'pierdut', banda: N[de].dinBanda || N[de].banda, titlu: (sf && sf.titlu) || sid, ref: sid, sursa, dinSub: sub || null });
        mesaje.push({ id: nid, dep: de, dupa: true });
      }
      muchii.push({ de, la: nid, spreSfarsit: true, eticheta: eticheta || null });
    };
    // 2.49.0 (§19, 164): procesul chemat e o cutie cu margine groasă pe banda „Alte procese”, care apare doar când e nevoie.
    // Cel chemat de fiecare dată după o activitate stă pe drumul principal; cel cu „cand” sau de pe un răspuns, pe o ramură.
    const chemate = m.chemate || [];
    const bChemate = unSir ? 'tot' : 'chemate';
    const cutie = (c, x = {}) => nod({ id: `c:${c.id}`, cheie: `c:${c.id}`, fel: 'chemat', chemat: c.id, banda: bChemate, titlu: c.titlu, raspunde: c.raspunde, sistem: c.sistem, proces: c.proces, scos: !!c.scos, ...x });
    const dinIesiri = new Set(vii.flatMap((id) => iesiriFinale(A[id].decizie)).filter((e) => felIesire(e) === 'cheama').map((e) => e.duce.id));
    const mereu = chemate.filter((c) => c.dupa && !c.cand && !dinIesiri.has(c.id) && m.activitati.includes(c.dupa) && A[c.dupa]);
    const puneMereu = (id) => mereu.filter((c) => c.dupa === id).forEach((c) => { cutie(c, { principal: true, dinBanda: N[P[P.length - 1]].banda }); P.push(`c:${c.id}`); });
    // 2.49.0: la ultima activitate, și ieșirea spre sfârșitul cu rezultat ține de drumul principal, ca „mai departe”
    const eRezultat = (e) => felIesire(e) === 'sfarsit' && (m.sfarsituri || []).some((s) => s.id === e.duce.id && s.fel === 'rezultat');
    const spreRezultat = (d) => d.iesiri.some((e) => eRezultat(e) || (felIesire(e) === 'decizie' && e.decizie && spreRezultat(e.decizie)));
    m.activitati.forEach((id) => {
      const a = A[id];
      if (!a) return;
      const f = loc(id);
      if (f) {
        if (!N[f]) { const fz = fazaLui[id]; nod({ id: f, cheie: f, fel: 'faza', faza: fz.id, banda: bandaCui(a.rol), titlu: fz.titlu, nr: fz.activitati.length, principal: true }); P.push(f); }
        puneMereu(id);
        return;
      }
      nod({ id: `a:${id}`, cheie: `a:${id}`, fel: 'activitate', ref: id, banda: bandaCui(a.rol), titlu: a.titlu, principal: true, scos: !!a.scos });
      P.push(`a:${id}`);
      // 2.46.0: după decizie, pe drumul principal, deciziile la care duce ieșirea spre „mai departe”, una după alta;
      // fiecare romb stă în banda celui care îl ia. `cale` sunt indicii ieșirilor de la prima decizie până la el.
      let d = a.decizie;
      let did = `d:${id}`;
      const cale = [];
      while (d) {
        nod({ id: did, cheie: did, fel: 'decizie', ref: id, dz: d, cale: [...cale], banda: bandaCui(d.ia || a.rol), titlu: d.intrebare || '?', principal: true });
        NOD.set(d, did);
        P.push(did);
        let k = d.iesiri.findIndex((e) => felIesire(e) === 'decizie' && e.decizie && spreDrum(e.decizie));
        if (k < 0 && id === vii[vii.length - 1] && !mereu.some((c) => c.dupa === id) && !d.iesiri.some((e) => felIesire(e) === 'mai-departe' || eRezultat(e))) k = d.iesiri.findIndex((e) => felIesire(e) === 'decizie' && e.decizie && spreRezultat(e.decizie));
        if (k < 0) break;
        d = d.iesiri[k].decizie;
        did = `${did}.${k}`;
        cale.push(k);
      }
      puneMereu(id);
    });
    const sfs = m.sfarsituri || [];
    const sfRez = sfs.find((s) => s.fel === 'rezultat');
    // 2.48.0: sfârșitul cu rezultat stă pe banda unde s-a petrecut ultimul lucru: la cel din afară, după o decizie a lui sau
    // după ce a primit ceva de la ultima activitate; altfel la rol
    const ultima = vii.length ? A[vii[vii.length - 1]] : null;
    const bRol = bandaCui(ultima && ultima.rol);
    const dinaintea = N[P[P.length - 1]];
    const prinPrimire = !unSir && dinaintea && dinaintea.fel === 'activitate' && laAfaraDe(ultima.trimite) && (ultima.trimite.obiect || !ultima.predaObiect);
    const bFinal = prinPrimire ? bandaCui(ultima.trimite.cui) : dinaintea && dinaintea.fel === 'decizie' && afara.has(dinaintea.dz.ia) ? dinaintea.banda : bRol;
    nod({ id: 'sf:rezultat', cheie: 'sf:rezultat', fel: 'sfarsit', banda: bFinal, titlu: (sfRez && sfRez.titlu) || (m.rezultat ? scurt(m.rezultat, 40) : 'Sfârșitul'), principal: true });
    P.push('sf:rezultat');
    if (sfRez && sfRez.proces) { const pid = `p:${sfRez.proces}`; nod({ id: pid, cheie: pid, fel: 'proces', banda: bRol, titlu: ctx.proces(sfRez.proces), proces: sfRez.proces, principal: true }); P.push(pid); }

    // Șirul principal: fiecare nod cu următorul.
    for (let i = 0; i < P.length - 1; i++) {
      const de = P[i];
      let et = null;
      // de pe o decizie, eticheta ieșirii care duce la nodul următor: la decizia de după ea, sau „mai departe”
      if (N[de].fel === 'decizie' && N[de].dz) {
        const urm = N[P[i + 1]];
        const e = N[de].dz.iesiri.find((x) => urm && urm.dz && x.decizie === urm.dz) || N[de].dz.iesiri.find((x) => felIesire(x) === 'mai-departe') || (P[i + 1] === 'sf:rezultat' && N[de].dz.iesiri.find(eRezultat));
        et = e ? e.eticheta : null;
      }
      const nu = N[P[i + 1]];
      // procesul chemat care se întoarce în altă parte (`apoi`): săgeata lui merge acolo, nu la cutia de alături
      const cc = N[de].fel === 'chemat' ? chemate.find((c) => c.id === N[de].chemat) : null;
      if (cc && cc.sfarsit) { sfarsitDupa(de, cc.sfarsit, de, null, null); continue; }
      if (cc && cc.apoi && A[cc.apoi] && (loc(cc.apoi) || `a:${cc.apoi}`) !== nu.id) { const la = loc(cc.apoi) || `a:${cc.apoi}`; muchii.push({ de, la, intoarcere: true, eticheta: P.indexOf(la) <= i ? 'înapoi' : null }); continue; }
      if (prinPrimire && N[de] === dinaintea && nu.fel === 'sfarsit') {
        muchii.push({ de: primire(de, ultima.trimite, `m:${N[de].ref}`, N[de].ref), la: nu.id, principal: true });
        continue;
      }
      // și ce ajunge la cineva din afară ca să hotărască tot pleacă la el: aceeași săgeată punctată
      const laAfara = nu.fel === 'decizie' && afara.has(nu.dz.ia) && !(N[de].dz && afara.has(N[de].dz.ia));
      muchii.push({ de, la: P[i + 1], eticheta: et, principal: true, mesaj: laAfara });
    }
    starturi.slice(1).forEach((id) => muchii.push({ de: id, la: P[1] }));
    // nodul de după `id` pe drumul principal, trecând peste decizia (sau deciziile) activității lui
    const urmatorul = (id) => {
      // o decizie care atârnă (nu e pe drumul principal) se socotește de la prima decizie a activității ei
      let k = P.indexOf(id) >= 0 ? P.indexOf(id) : N[id] && N[id].fel === 'decizie' ? P.indexOf(`d:${N[id].ref}`) : -1;
      if (k < 0) return null;
      const ref = N[P[k]].ref;
      while (ref && P[k + 1] && N[P[k + 1]].fel === 'decizie' && N[P[k + 1]].ref === ref) k++;
      return P[k + 1] || null;
    };

    // Ieșirile deciziilor (o decizie dintr-o fază strânsă pleacă din cutia fazei, cu ieșirile de la capăt).
    const plecari = {};
    const iesirea = (e, d, id) => {
      const t = e.duce || {};
      const cu = d === `d:${id}` || d.startsWith('f:') ? id : d.slice(2);
      // 2.48.0: gestul de pe ieșire. Spre un sfârșit, săgeata de mesaj pleacă din romb, iar sfârșitul vine după ce a primit
      // omul din afară. Altfel (sau când chiar cel din afară a hotărât: nu-și trimite singur mesajul), plicul stă alături,
      // iar la decizia lui săgeata pleacă de la activitatea noastră.
      const alLui = N[d].fel === 'decizie' && afara.has(N[d].dz.ia);
      if (laAfaraDe(e.trimite)) {
        if (t.fel === 'sfarsit' && !alLui) { sfarsitDupa(primire(d, e.trimite, `m:${cu}:${t.id}`, id, { eticheta: e.eticheta, gest: true }), t.id, cu, id); return; }
        primire(alLui ? `a:${id}` : d, e.trimite, `m:${cu}:${t.id || t.fel}`, id, { eticheta: e.eticheta, gest: true, alaturi: true });
      }
      if (t.fel === 'sfarsit') {
        const sf = sfs.find((s) => s.id === t.id);
        if (sf && sf.fel === 'rezultat') {
          // drumul principal duce deja acolo: aceeași săgeată, cu răspunsul pe ea
          const mu = N[d].fel === 'decizie' && muchii.find((q) => q.de === d && q.la === 'sf:rezultat');
          if (!mu) muchii.push({ de: d, la: 'sf:rezultat', eticheta: e.eticheta });
          else if (mu.eticheta !== e.eticheta) mu.eticheta = mu.eticheta ? `${mu.eticheta} / ${e.eticheta}` : e.eticheta;
          return;
        }
        const nid = `sf:${t.id}@${cu}`;
        // două răspunsuri spre același sfârșit: un singur cerc, cu amândouă pe săgeată
        if (N[nid]) { const mu = muchii.find((q) => q.la === nid); if (mu.de === d) { mu.eticheta = `${mu.eticheta} / ${e.eticheta}`; return; } }
        nod({ id: nid, cheie: `sf:${t.id}`, fel: 'pierdut', banda: N[d].banda, titlu: (sf && sf.titlu) || t.id, ref: t.id, sursa: id });
        jos.push({ id: nid, dep: d });
        muchii.push({ de: d, la: nid, eticheta: e.eticheta, fel: 'V' });
      } else if (t.fel === 'proces') {
        const nid = `p:${t.id}@${cu}`;
        nod({ id: nid, cheie: `p:${t.id}`, fel: 'proces', banda: N[d].banda, titlu: ctx.proces(t.id), proces: t.id });
        jos.push({ id: nid, dep: d });
        muchii.push({ de: d, la: nid, eticheta: e.eticheta, fel: 'V' });
      } else if (t.fel === 'subproces') plecari[t.id] = { dep: d, eticheta: e.eticheta };
      else if (t.fel === 'cheama') plecari[`c:${t.id}`] = { dep: d, eticheta: e.eticheta };
    };
    m.activitati.forEach((id) => {
      const a = A[id];
      if (!a || !a.decizie) return;
      if (loc(id)) { iesiriFinale(a.decizie).forEach((e) => iesirea(e, loc(id), id)); return; }
      // 2.46.0: o decizie de după alta care nu e pe drumul principal atârnă sub cea dinaintea ei, cu ieșirile ei
      const toate = (dz, dep) => dz.iesiri.forEach((e, k) => {
        if (felIesire(e) !== 'decizie' || !e.decizie) { iesirea(e, dep, id); return; }
        if (laAfaraDe(e.trimite)) iesirea({ eticheta: e.eticheta, duce: { fel: 'decizie', id: null }, trimite: e.trimite }, dep, id);
        let nid = NOD.get(e.decizie);
        if (!nid) {
          nid = `${dep}.${k}`;
          nod({ id: nid, cheie: nid, fel: 'decizie', ref: id, dz: e.decizie, cale: [...N[dep].cale, k], banda: bandaCui(e.decizie.ia || a.rol), titlu: e.decizie.intrebare || '?' });
          NOD.set(e.decizie, nid);
          jos.push({ id: nid, dep });
          muchii.push({ de: dep, la: nid, eticheta: e.eticheta, fel: 'V' });
        }
        toate(e.decizie, nid);
      });
      toate(a.decizie, `d:${id}`);
    });

    // benzile celor din afară care primesc ceva dintr-un subproces sau dintr-o fază strânsă: rămân pe diagramă
    const inAfaraStrans = new Set();
    // Subprocesele: ramuri care pleacă dintr-o ieșire, de sub o activitate (`dupa`) sau de oriunde.
    (m.subprocese || []).forEach((s) => {
      let pl = plecari[s.id];
      if (!pl) {
        if (s.dupa && A[s.dupa]) {
          const dep = loc(s.dupa) || (A[s.dupa].decizie ? `d:${s.dupa}` : `a:${s.dupa}`);
          pl = { dep, eticheta: s.eticheta || scurt(s.cand, 24), dinJos: !A[s.dupa].decizie || !!loc(s.dupa) };
        } else pl = { dep: 'start', eticheta: 'oricând', dinJos: true };
      }
      if (!N[pl.dep]) return;
      let tinta = null;
      // 2.48.0: unde se încheie subprocesul. La un sfârșit (`sfarsit`), fără săgeată înapoi; la fel cu o decizie de
      // umplutură la ultima activitate (o singură ieșire, spre un sfârșit). O decizie adevărată a unei activități din el își
      // are rombul, iar ieșirile ei spre un sfârșit se văd; înapoi în flux duce doar „mai departe”.
      const ale = s.activitati.filter((aid) => A[aid]);
      const ultId = ale[ale.length - 1];
      const ultA = A[ultId];
      const fin = ultA && ultA.decizie ? iesiriFinale(ultA.decizie) : [];
      const umplutura = fin.length === 1 && felIesire(fin[0]) === 'sfarsit' ? fin[0] : null;
      const laSf = s.sfarsit && (!fin.length || umplutura || fin.some((e) => felIesire(e) === 'mai-departe')) ? s.sfarsit : umplutura ? umplutura.duce.id : null;
      const faraIntoarcere = !!laSf || (fin.length > 0 && !fin.some((e) => felIesire(e) === 'mai-departe'));
      if (faraIntoarcere) tinta = null;
      else if (s.apoi && A[s.apoi]) tinta = loc(s.apoi) || `a:${s.apoi}`;
      else if (pl.dep !== 'start') tinta = urmatorul(pl.dep);
      const items = [];
      if (desf.has(s.id)) {
        s.activitati.forEach((aid) => {
          const a = A[aid];
          if (!a) return;
          const nid = `a:${aid}@${s.id}`;
          nod({ id: nid, cheie: `a:${aid}`, fel: 'activitate', ref: aid, sub: s.id, banda: bandaCui(a.rol), titlu: a.titlu, scos: !!a.scos });
          items.push(nid);
          if (a.decizie && a.decizie.iesiri.length && !(aid === ultId && umplutura)) {
            const did = `d:${aid}@${s.id}`;
            nod({ id: did, cheie: `d:${aid}`, fel: 'decizie', ref: aid, sub: s.id, dz: a.decizie, cale: [], banda: bandaCui(a.decizie.ia || a.rol), titlu: a.decizie.intrebare || '?' });
            items.push(did);
          }
        });
        if (items.length) N[items[0]].primulDin = s.id;
      } else {
        nod({ id: `s:${s.id}`, cheie: `s:${s.id}`, fel: 'subproces', sub: s.id, banda: bandaCui(s.responsabil || (A[s.activitati[0]] && A[s.activitati[0]].rol)), titlu: s.titlu || s.cand || s.id });
        items.push(`s:${s.id}`);
      }
      if (!items.length) return;
      const inline = !!tinta && tinta === urmatorul(pl.dep);
      ramuri.push({ id: s.id, dep: pl.dep, items, tinta, inline, laSf });
      muchii.push({ de: pl.dep, la: items[0], eticheta: pl.eticheta, plecare: true, dinJos: pl.dinJos });
      // de pe un romb din subproces, eticheta răspunsului care merge mai departe; fără un asemenea răspuns, nicio săgeată
      const inainte = (id) => { const e = N[id].fel === 'decizie' ? iesiriFinale(N[id].dz).find((x) => felIesire(x) === 'mai-departe') : null; return { are: N[id].fel !== 'decizie' || !!e, eticheta: e ? e.eticheta : null }; };
      const capat = items[items.length - 1];
      const deschis = desf.has(s.id);
      for (let i = 0; i < items.length - 1; i++) { const x = inainte(items[i]); const n2 = N[items[i + 1]]; if (x.are) muchii.push({ de: items[i], la: items[i + 1], eticheta: x.eticheta, mesaj: n2.fel === 'decizie' && afara.has(n2.dz.ia) }); }
      // ce trimite o activitate din subproces: desfăcut, primirea pe banda celui din afară; strâns, un plic mic pe cutie
      const deLa = {};
      ale.forEach((aid) => {
        const a = A[aid];
        const romb = N[`d:${aid}@${s.id}`];
        if (deschis && laAfaraDe(a.trimite) && !(romb && romb.dz.ia === a.trimite.cui)) deLa[aid] = primire(`a:${aid}@${s.id}`, a.trimite, `m:${aid}`, aid);
        // ieșirile rombului spre un sfârșit sau spre alt proces, cu gestul lor; subprocesul strâns le arată de la cutia lui
        if (!a.decizie || (aid === ultId && umplutura)) return;
        iesiriFinale(a.decizie).forEach((e) => {
          const cu = `${s.id}:${aid}`;
          const t = e.duce || {};
          let de = romb ? romb.id : capat;
          const et = romb ? e.eticheta : null;
          if (romb && laAfaraDe(e.trimite)) {
            const alLui = afara.has(romb.dz.ia);
            const mid = primire(alLui ? `a:${aid}@${s.id}` : de, e.trimite, `m:${cu}:${t.id || t.fel}`, aid, { eticheta: et, gest: true, alaturi: t.fel !== 'sfarsit' || alLui });
            if (t.fel === 'sfarsit' && !alLui) { sfarsitDupa(mid, t.id, cu, aid, null, s.id); return; }
          }
          if (t.fel === 'sfarsit') sfarsitDupa(de, t.id, romb ? cu : s.id, aid, et, s.id);
          else if (t.fel === 'proces') {
            const nid = `p:${t.id}@${cu}`;
            if (!N[nid]) { nod({ id: nid, cheie: `p:${t.id}`, fel: 'proces', banda: N[de].banda, titlu: ctx.proces(t.id), proces: t.id }); mesaje.push({ id: nid, dep: de, dupa: true }); }
            muchii.push({ de, la: nid, eticheta: et, spreSfarsit: true });
          }
        });
      });
      if (!deschis) {
        const primite = ale.flatMap((aid) => [A[aid].trimite, ...iesiriFinale(A[aid].decizie).map((e) => e.trimite)]).filter(laAfaraDe);
        if (primite.length) { N[capat].plic = primite; primite.forEach((x) => inAfaraStrans.add(bandaCui(x.cui))); }
      }
      if (laSf && inainte(capat).are) sfarsitDupa(deLa[ultId] && N[capat].fel === 'activitate' ? deLa[ultId] : capat, laSf, s.id, ultId, inainte(capat).eticheta, s.id);
      if (tinta) muchii.push({ de: capat, la: tinta, intoarcere: true, eticheta: P.indexOf(tinta) <= P.indexOf(pl.dep) ? 'înapoi' : inainte(capat).eticheta });
    });

    // Procesele chemate la cerere sau de pe un răspuns: o ramură cu o singură cutie, care se întoarce în flux.
    chemate.filter((c) => !mereu.includes(c)).forEach((c) => {
      const pl = plecari[`c:${c.id}`] || (c.dupa && A[c.dupa]
        ? { dep: loc(c.dupa) || (A[c.dupa].decizie ? `d:${c.dupa}` : `a:${c.dupa}`), eticheta: c.eticheta || scurt(c.cand, 24), dinJos: !A[c.dupa].decizie || !!loc(c.dupa) }
        : { dep: 'start', eticheta: 'oricând', dinJos: true });
      if (!N[pl.dep]) return;
      const id = cutie(c, { dinBanda: N[pl.dep].banda }).id;
      const urm = urmatorul(pl.dep);
      const tinta = c.sfarsit ? null : c.apoi && A[c.apoi] ? loc(c.apoi) || `a:${c.apoi}` : pl.dep !== 'start' ? urm : null;
      ramuri.push({ id, dep: pl.dep, items: [id], tinta, inline: !!tinta && tinta === urm, laSf: c.sfarsit || null });
      muchii.push({ de: pl.dep, la: id, eticheta: pl.eticheta, plecare: true, dinJos: pl.dinJos });
      if (c.sfarsit) sfarsitDupa(id, c.sfarsit, id, null, null);
      else if (tinta) muchii.push({ de: id, la: tinta, intoarcere: true, eticheta: P.indexOf(tinta) <= P.indexOf(pl.dep) ? 'înapoi' : null });
    });
    // ce primește cineva din afară de la un proces chemat: săgeata punctată pleacă de la cutia lui
    chemate.filter((c) => laAfaraDe(c.trimite) && N[`c:${c.id}`]).forEach((c) => { const id = `c:${c.id}`; primire(id, c.trimite, `m:${id}`, null, unSir ? { alaturi: true } : {}); });

    // ce trimit activitățile principale (când chiar cel care primește hotărăște după ele, decizia lui o arată deja)
    vii.forEach((id) => {
      const a = A[id];
      if (!laAfaraDe(a.trimite)) return;
      if (loc(id)) { const f = N[loc(id)]; f.plic = [...(f.plic || []), a.trimite]; inAfaraStrans.add(bandaCui(a.trimite.cui)); return; }
      if (!(a.decizie && a.decizie.ia === a.trimite.cui)) primire(`a:${id}`, a.trimite, `m:${id}`, id);
    });
    noduri.filter((n) => n.plic).forEach((n) => { n.plic = n.plic.map((x) => `${numeAfara(x.cui)} primește: ${x.ce}`).join('; '); });

    const folosite = new Set([...noduri.map((n) => n.banda), ...inAfaraStrans]);
    const benzi = [...ordine, ...[...folosite, ...pastrate].filter((b) => !ordine.includes(b) && b !== 'chemate'), 'chemate'].filter((b, i, l) => (folosite.has(b) || pastrate.has(b)) && l.indexOf(b) === i).map((id) => {
      if (id === 'tot') return { id, titlu: '' };
      if (id === 'chemate') return { id, altele: true, titlu: 'Alte procese', cine: 'le așteptăm rezultatul' };
      if (id.startsWith('afara:')) { const x = (m.din_afara || []).find((o) => `afara:${o.id}` === id); return { id, afara: true, titlu: (x && x.titlu) || id.slice(6) }; }
      const r = id.slice(4);
      const R = ctx.rol(r);
      return { id, rol: r, titlu: r === '?' ? 'Fără rol' : (R ? R.titlu : r), titulari: R ? R.titulari : [], agent: R ? R.agent : null };
    });
    // fazele desfăcute, cu nodurile lor (activitățile și deciziile), ca desenul să le pună o acoladă deasupra
    const faze = (m.faze || []).filter((f) => !strante.has(f.id)).map((f) => ({ id: f.id, titlu: f.titlu, noduri: f.activitati.flatMap((a) => [`a:${a}`, ...noduri.filter((n) => n.fel === 'decizie' && n.ref === a && n.principal).map((n) => n.id)]).filter((x) => N[x]) })).filter((f) => f.noduri.length);
    // 2.22.0: săgeata care pleacă dintr-o activitate (nu spre un subproces) poartă ce predă: obiectul, în starea lui, și
    // predarea, când rezultatul trece la alt rol; textul obiectului îi spune așezării cât loc îi trebuie
    muchii.forEach((mu) => {
      const n = N[mu.de];
      if (!n || n.fel !== 'activitate' || mu.plecare || mu.spreSfarsit || !A[n.ref]) return;
      // un obiect care pleacă în afară se desenează o singură dată, la cel care îl primește
      const p = A[n.ref].trimite && A[n.ref].trimite.obiect ? null : A[n.ref].predaObiect;
      const t2 = p ? `${p.stare || ''}${A[n.ref].maiMulte ? ` +${A[n.ref].maiMulte}` : ''}`.trim() : '';
      mu.preda = { act: n.ref, text: p ? `${p.titlu}${p.stare ? ` · ${p.stare}` : ''}${A[n.ref].maiMulte ? ` +${A[n.ref].maiMulte}` : ''}` : null, t1: p ? p.titlu : null, t2 };
    });
    // 2.50.0 (§19, 165): banda rolului principal, cel cu cele mai multe activități pe șirul principal al procesului (din
    // proces, nu din ce se vede: o fază strânsă nu mută înălțimea); la egalitate, sau cu un singur rol, niciuna
    const cate = {};
    vii.forEach((id) => { const b = bandaCui(A[id].rol); cate[b] = (cate[b] || 0) + 1; });
    const max = Math.max(0, ...Object.values(cate));
    const cele = Object.keys(cate).filter((b) => cate[b] === max);
    const bandaPrincipala = cele.length === 1 && Object.keys(cate).length > 1 ? cele[0] : null;
    return { noduri, muchii, ramuri, jos, P, benzi, N, faze, mesaje, starturi, bandaPrincipala };
  }

  // ---------- 2b. Diferența dintre două modele: ce apare, ce dispare, ce se schimbă (din machetă, 31a) ----------
  // Pentru propunere (modelul de acum → cel propus) și pentru „cum a fost” (modelul de atunci → cel de acum). Modelul
  // desenat e unirea celor două: ce dispare rămâne pe locul lui, tăiat. `dif` are cheile nodurilor („a:<id>”, „d:<id>”,
  // „s:<id>”, „sf:<id>”) cu „apare”, „dispare” sau „schimbat”; `noi` sunt subprocesele noi (se arată desfăcute).

  const clona = (x) => JSON.parse(JSON.stringify(x));
  const semnA = (a) => JSON.stringify(a ? { t: a.titlu, r: a.rol, f: a.fel_de_lucru, p: a.pasi, z: a.termen_zile, q: a.procedura, w: a.asteapta, u: a.unelte, tr: a.trimite || null } : null);
  const semnD = (d) => JSON.stringify(d ? { q: d.intrebare, ia: d.ia, e: d.iesiri } : null);
  const semnS = (s) => JSON.stringify(s ? { t: s.titlu, r: s.responsabil, c: s.cand, z: s.rezultat, d: s.dupa, a: s.apoi, sf: s.sfarsit || null, l: s.activitati } : null);
  const semnC = (c) => JSON.stringify(c ? { p: c.proces, d: c.dupa, c: c.cand, e: c.eticheta, a: c.apoi, sf: c.sfarsit, tr: c.trimite } : null);
  function uneste(vechi, nou) {
    const res = [...nou];
    vechi.forEach((x, k) => {
      if (res.includes(x)) return;
      const prev = vechi.slice(0, k).reverse().find((y) => res.includes(y));
      res.splice(prev ? res.indexOf(prev) + 1 : 0, 0, x);
    });
    return res;
  }
  function diferenta(vechi, nou) {
    const dif = {};
    const noi = new Set();
    const toateDin = (m) => [...m.activitati, ...(m.subprocese || []).flatMap((s) => s.activitati)];
    if (!vechi) {
      toateDin(nou).forEach((id) => { dif[`a:${id}`] = 'apare'; if (nou.activitate[id] && nou.activitate[id].decizie) dif[`d:${id}`] = 'apare'; });
      (nou.subprocese || []).forEach((s) => { dif[`s:${s.id}`] = 'apare'; });
      (nou.chemate || []).forEach((c) => { dif[`c:${c.id}`] = 'apare'; });
      return { model: nou, dif, noi, numar: numara(dif) };
    }
    const A0 = vechi.activitate || {};
    const A1 = nou.activitate || {};
    const u = clona(nou);
    u.activitati = uneste(vechi.activitati, nou.activitati);
    u.activitati.forEach((id) => { if (!A1[id] && A0[id]) { u.activitate[id] = { ...clona(A0[id]), decizie: null, scos: true }; dif[`a:${id}`] = 'dispare'; } });
    toateDin(nou).forEach((id) => {
      if (!A0[id]) dif[`a:${id}`] = 'apare';
      else if (semnA(A0[id]) !== semnA(A1[id])) dif[`a:${id}`] = 'schimbat';
      const d0 = A0[id] && A0[id].decizie;
      const d1 = A1[id] && A1[id].decizie;
      if (d1 && !d0) dif[`d:${id}`] = 'apare';
      else if (d1 && semnD(d0) !== semnD(d1)) dif[`d:${id}`] = 'schimbat';
    });
    (nou.subprocese || []).forEach((s) => {
      const s0 = (vechi.subprocese || []).find((x) => x.id === s.id);
      if (!s0) { dif[`s:${s.id}`] = 'apare'; noi.add(s.id); } else if (semnS(s0) !== semnS(s)) dif[`s:${s.id}`] = 'schimbat';
    });
    (vechi.subprocese || []).forEach((s0) => {
      if ((nou.subprocese || []).some((x) => x.id === s0.id)) return;
      u.subprocese.push({ ...clona(s0), scos: true });
      dif[`s:${s0.id}`] = 'dispare';
      s0.activitati.forEach((id) => { if (!A1[id] && A0[id]) { u.activitate[id] = { ...clona(A0[id]), decizie: null, scos: true }; dif[`a:${id}`] = 'dispare'; } });
    });
    (nou.sfarsituri || []).forEach((s) => { if (!(vechi.sfarsituri || []).some((x) => x.id === s.id)) dif[`sf:${s.fel === 'rezultat' ? 'rezultat' : s.id}`] = 'apare'; });
    // 2.49.0: procesele chemate
    (nou.chemate || []).forEach((c) => { const c0 = (vechi.chemate || []).find((x) => x.id === c.id); if (!c0) dif[`c:${c.id}`] = 'apare'; else if (semnC(c0) !== semnC(c)) dif[`c:${c.id}`] = 'schimbat'; });
    (vechi.chemate || []).filter((c0) => !(nou.chemate || []).some((c) => c.id === c0.id)).forEach((c0) => { u.chemate = [...(u.chemate || []), { ...clona(c0), scos: true, ...(c0.dupa ? { cand: c0.cand || 'scos' } : {}) }]; dif[`c:${c0.id}`] = 'dispare'; });
    // 2.48.0: declanșatoarele noi
    (nou.declansatoare || []).forEach((d) => { const d0 = (vechi.declansatoare || []).find((x) => x.id === d.id); if (!d0) dif[`start:${d.id}`] = 'apare'; else if (d0.titlu !== d.titlu || d0.cine !== d.cine) dif[`start:${d.id}`] = 'schimbat'; });
    return { model: u, dif, noi, numar: numara(dif) };
  }
  // Câte apar, dispar și se schimbă (activități, decizii, subprocese), pentru rândul în cuvinte.
  function numara(dif) {
    const n = { apare: 0, dispare: 0, schimbat: 0 };
    Object.keys(dif).forEach((k) => { if (/^(a|d|s|c):/.test(k)) n[dif[k]]++; });
    return n;
  }
  // Graful modelului unit, cu legăturile diferenței: cele noi verzi, cele scoase tăiate.
  // 2.42.0: benzile modelului de dinainte rămân pe diagramă, chiar golite, ca la o activitate trasă pe altă bandă să nu se
  // mute niciuna.
  function grafCuDif(v, ctx, opt = {}) {
    const g0 = v.vechi ? grafDin(v.vechi, ctx, opt) : null;
    const g = grafDin(v.model, ctx, g0 ? Object.assign({}, opt, { pastrate: new Set(g0.benzi.map((b) => b.id)) }) : opt);
    if (g0) {
      const cheie = (m) => `${m.de}>${m.la}`;
      const chei0 = new Set(g0.muchii.map(cheie));
      const chei1 = new Set(g.muchii.map(cheie));
      g.muchii.forEach((m) => { if (!chei0.has(cheie(m))) m.dif = 'apare'; });
      g0.muchii.forEach((m) => { if (!chei1.has(cheie(m)) && g.N[m.de] && g.N[m.la]) g.muchii.push({ ...m, fel: m.fel === 'V' ? 'V' : undefined, principal: false, dif: 'dispare', plecare: false, dinJos: false }); });
    }
    return g;
  }

  // ---------- 3. Așezarea: coloane pe pași, benzi pe roluri, rânduri pentru ramuri, trasee ortogonale ----------
  // Totul se calculează din graf; aceeași intrare dă același desen. Coordonatele se lucrează în (u = de-a lungul,
  // v = de-a curmezișul) și abia la sfârșit devin (x, y): pe ecran lat, u e orizontal; pe telefon, u e vertical și
  // diagrama curge de sus în jos.

  const DIM = {
    // 2.43.0: `proces-flx`, procesul pe diagrama fluxului de valoare (mai lat ca subprocesul de sub el, ca linia lor să
    // treacă pe lângă subprocese)
    // 2.44.0 (Liviu, 20 dec.: „Activitățile să fie pătrate, nu dreptunghiulare”): activitatea și subprocesul, pătrate
    oriz: { activitate: [120, 120], subproces: [120, 120], faza: [164, 70], decizie: [138, 82], start: [112, 96], sfarsit: [112, 96], pierdut: [112, 96], primit: [124, 104], proces: [156, 66], chemat: [168, 78], 'proces-flx': [192, 72] },
    vert: { activitate: [120, 120], subproces: [120, 120], faza: [178, 62], decizie: [158, 78], start: [130, 108], sfarsit: [178, 44], pierdut: [130, 96], primit: [130, 116], proces: [178, 58], chemat: [124, 100], 'proces-flx': [192, 64] },
  };
  const K = {
    gap: { oriz: 44, vert: 30 }, pista: 9, u0: { oriz: 206, vert: 22 }, v0: { oriz: 0, vert: 16 }, capat: { oriz: 30, vert: 30 }, tag: { oriz: 18, vert: 0 },
    cor: { oriz: 22, vert: 24 }, corSus: { oriz: 14, vert: 4 }, bandaMin: { oriz: 108, vert: 0 }, cap: 182, faza: { oriz: 34, vert: 30 },
    // 2.22.0: pe telefon, între două cutii cu un obiect predat, loc pentru cilindru și numele lui
    obiect: { vert: 70 },
    // 2.50.0: cu cât e mai înaltă banda rolului principal
    principala: 24,
  };
  const FONT_OB = '650 12.5px Inter, "Segoe UI", sans-serif'; // px: geometria diagramei
  // Literele cu care se măsoară textele: în unitățile diagramei (contractul 1.10: geometria unui desen rămâne în pixeli;
  // pe ecran, toată diagrama se înmulțește cu scara literei omului, în diagrama-vedere.js).
  const FONT_ET = '600 12px Inter, "Segoe UI", sans-serif'; // px: geometria diagramei
  const FT = '600 15px Inter, "Segoe UI", sans-serif'; // px: geometria diagramei
  const FD = '600 13px Inter, "Segoe UI", sans-serif'; // px: geometria diagramei
  const FS13 = '400 13px Inter, "Segoe UI", sans-serif'; // px: geometria diagramei

  // Măsurarea textului: cea a paginii (canvas), sau o estimare din mărimea literelor, la fel de fiecare dată.
  function estimare(text, font) {
    const m = /(\d+(?:\.\d+)?)px/.exec(font || '');
    const px = m ? Number(m[1]) : 13;
    const gros = /^\s*[6-9]00/.test(font || '') ? 0.6 : 0.55;
    return String(text).length * px * gros;
  }
  function rupe(lat, text, font, w, max = 3) {
    const cuv = String(text).split(/\s+/);
    const r = [];
    let cur = '';
    cuv.forEach((c) => { const t = cur ? `${cur} ${c}` : c; if (lat(t, font) <= w || !cur) cur = t; else { r.push(cur); cur = c; } });
    if (cur) r.push(cur);
    if (r.length > max) {
      r.length = max;
      let l = r[max - 1];
      while (l.length > 1 && lat(`${l}…`, font) > w) l = l.slice(0, -1);
      r[max - 1] = `${l.replace(/\s+$/, '')}…`;
    }
    return r;
  }
  function curata(p) { const r = [p[0]]; for (let i = 1; i < p.length; i++) { const l = r[r.length - 1]; if (Math.abs(l[0] - p[i][0]) > 0.01 || Math.abs(l[1] - p[i][1]) > 0.01) r.push(p[i]); } return r; }

  // 2.50.0 (§19, 165; Liviu, 30 dec.: „benzile sa fie cat mai slim”): declanșatoarele unei benzi stau toate pe rândul ei
  // dintâi, unul lângă altul, înaintea primei activități; diagrama crește în lungime, nu în înălțime. Când sunt mai multe pe
  // o bandă de deasupra, ultimul stă chiar deasupra primei activități, cu săgeata dreaptă în jos (W), dacă locul e liber și
  // din activitate nu urcă nimic. Celelalte merg pe culoarul lor până în dreptul activității (A); dacă drumul e ocupat de
  // declanșatoarele rolului ei, pe coridorul de deasupra lor (E, iar cele de pe banda ei, I).
  function asazaPornirile(g, bi) {
    const N = g.N;
    const a = N[g.P[1]];
    const peB = {};
    g.starturi.forEach((id) => (peB[N[id].banda] = peB[N[id].banda] || []).push(id));
    const alui = (peB[a.banda] || []).length;
    // ce pleacă din activitate în sus: un mesaj sau o decizie a cuiva de deasupra
    const urca = g.muchii.some((m) => m.de === a.id && N[m.la] && bi[N[m.la].banda] < bi[a.banda]);
    const deasupra = Object.keys(peB).filter((b) => bi[b] < bi[a.banda] && peB[b].length > 1).sort((x, y) => bi[y] - bi[x])[0];
    // și un subproces pornit „oricând” pe o bandă dintre ele îi poate sta în drum
    const intre = g.ramuri.some((r) => r.dep === 'start' && r.items.some((id) => bi[N[id].banda] > bi[deasupra] && bi[N[id].banda] < bi[a.banda]));
    const drept = deasupra && !urca && !intre ? deasupra : null;
    const tinta = Math.max(...Object.keys(peB).map((b) => peB[b].length - (b === drept ? 1 : 0)));
    const col = {};
    const fel = {};
    Object.keys(peB).forEach((b) => peB[b].forEach((id, i) => {
      col[id] = tinta - peB[b].length + i + (b === drept ? 1 : 0);
      const lipit = col[id] === tinta - 1;
      fel[id] = col[id] === tinta ? 'W' : lipit || !alui ? 'A' : b === a.banda ? 'I' : 'E';
    }));
    return { tinta, col, fel, sus: drept ? { [drept]: true } : {} };
  }

  // opt: { orient: 'oriz' | 'vert', masoara(text, font) }
  function aseaza(g, opt = {}) {
    const o = opt.orient === 'vert' ? 'vert' : 'oriz';
    const lat = opt.masoara || estimare;
    const D = DIM[o];
    const N = g.N;
    // harta și fluxul de valoare n-au declanșatoare și primiri
    if (!g.mesaje) { g.mesaje = []; g.starturi = []; }
    // 2.43.0: un nod își poate da mărimea (`dim`, [lățime, înălțime] pe ecran): subprocesele fluxului sunt mai joase
    const marime = (n) => n.dim || D[n.fel];
    const along = (n) => (o === 'oriz' ? marime(n)[0] : marime(n)[1]);
    const across = (n) => (o === 'oriz' ? marime(n)[1] : marime(n)[0]);

    // 1. coloanele: ramurile aceluiași loc stau una după alta (diagrama crește în lungime, nu în înălțime, 10.1)
    const ramDe = {};
    g.ramuri.forEach((r) => (ramDe[r.dep] = ramDe[r.dep] || []).push(r));
    // o decizie luată în altă bandă (de client) stă în coloana activității ei, deasupra sau dedesubt
    const bi = Object.fromEntries(g.benzi.map((b, i) => [b.id, i]));
    let c = 0;
    const porniri = o === 'oriz' && g.starturi.length > 1 ? asazaPornirile(g, bi) : null;
    g.P.forEach((id) => {
      const n = N[id];
      if (id === 'start' && porniri) c = porniri.col[id];
      if (id === g.P[1] && porniri) c = porniri.tinta;
      const act = id.startsWith('d:') ? N[`a:${id.slice(2)}`] : null;
      n.col = act && act.banda !== n.banda ? act.col : c;
      let rez = 0;
      let off = 0;
      const rs = ramDe[id] || [];
      const dec = id.startsWith('d:') && !(act && act.banda !== n.banda);
      // 2.46.0 (decizie după decizie): după romb urmează alt romb al aceleiași activități; ramurile primului nu se pun
      // între ele: stau dedesubt și pleacă din vârful de jos, iar al doilea romb vine imediat după primul
      const kP = g.P.indexOf(id);
      const lant = id.startsWith('d:') && N[g.P[kP + 1]] && N[g.P[kP + 1]].fel === 'decizie' && N[g.P[kP + 1]].ref === n.ref;
      if (lant) rs.forEach((r) => { r.subLant = true; });
      // 2.45.0 (varianta A, Liviu, 20 dec.: „pe aceeași bandă activitățile, să nu treacă și dedesubt”): ramura care se
      // întoarce în șir și începe în banda deciziei stă imediat după ea, pe rândul șirului; drumul principal o ocolește pe sus
      const r0 = dec && !lant && o === 'oriz' ? rs.find((r) => r.inline && r.items.length && N[r.items[0]].banda === n.banda) || null : null;
      if (r0) r0.rand0 = true;
      // 2.44.0 (Liviu, 20 dec.: săgeata de după decizie „prea lungă”): ramura care se întoarce în șir și începe în altă
      // bandă stă în coloana deciziei, dedesubt sau deasupra, cu o săgeată dreaptă (W); altfel împingea șirul cu o coloană.
      // 2.45.0: oricare dintre ramuri (nu doar prima); deasupra doar când vârful de sus nu e al drumului principal
      const colDec = dec && !g.jos.some((b) => b.dep === id)
        // 2.49.0: nu și un proces chemat care dă ceva cuiva din afară: săgeata lui urcă dreaptă, deci nu stă sub romb
        ? rs.find((r) => (r.inline || r.laSf) && !(N[r.items[0]].fel === 'chemat' && g.mesaje.some((b) => b.dep === r.items[0])) && r.items.length && N[r.items[0]].banda !== n.banda && (!r0 || bi[N[r.items[0]].banda] > bi[n.banda])) || null : null;
      // în lanț, ramura din banda romburilor stă chiar sub primul romb (ca în macheta „decizie după decizie”)
      const subRomb = lant ? rs.find((r) => r.items.length && N[r.items[0]].banda === n.banda) || null : null;
      [colDec, subRomb, r0, ...rs.filter((r) => r !== colDec && r !== r0 && r !== subRomb)].filter(Boolean).forEach((r) => {
        const sus = r === colDec || r === subRomb;
        r.col0 = n.col + (sus ? 0 : 1) + off;
        off += r.items.length - (sus ? 1 : 0);
        if ((r.inline || r.laSf) && !lant) rez = off;
      });
      // 2.48.0: o coloană liberă după o decizie cu un gest alături de drum, pentru plicul lui; și după decizia cuiva din afară
      // urmată de sfârșit în banda lui, ca sfârșitul fără rezultat să stea lângă ea, nu sub ea, în drumul săgeții care urcă
      // 2.50.0: și când activitatea următoare îi trimite ceva sau îi lasă lui o decizie: altfel ce primește ar coborî pe
      // rândul al doilea
      const inAlta = act && act.banda !== n.banda;
      const urmA = N[g.P[kP + 1]];
      const urmD = N[g.P[kP + 2]];
      const ocupat = !!urmA && (urmA.banda === n.banda || g.mesaje.some((b) => b.dep === urmA.id && !b.alaturi && N[b.id].banda === n.banda)
        || (!!urmD && urmD.fel === 'decizie' && urmD.ref === urmA.ref && urmD.banda === n.banda));
      if (o === 'oriz' && (g.mesaje.some((b) => b.alaturi && (b.dep === id || (inAlta && b.dep === act.id)))
        || (inAlta && g.jos.some((b) => b.dep === id) && ocupat))) rez = Math.max(rez, 1);
      // 2.50.0: câte un loc pe rândul 0 pentru fiecare gest de alături, după sfârșitul de acolo
      const gesturi = o === 'oriz' ? g.mesaje.filter((b) => b.alaturi && (b.dep === id || (inAlta && b.dep === act.id)) && bi[N[b.id].banda] < bi[N[b.dep].banda]) : [];
      if (gesturi.length) {
        const b0 = N[gesturi[0].id].banda;
        const sfarsite = inAlta && b0 === n.banda ? g.jos.filter((b) => b.dep === id).length : g.mesaje.filter((b) => b.dupa && N[b.id].banda === b0 && g.mesaje.some((x) => x.id === b.dep && x.dep === id && !x.alaturi)).length;
        const sus = !!urmA && (urmA.banda === b0 || (!!urmD && urmD.fel === 'decizie' && urmD.ref === urmA.ref && urmD.banda === b0) || g.mesaje.some((b) => b.dep === urmA.id && N[b.id].banda === b0));
        rez = Math.max(rez, gesturi.length + sfarsite - (sus ? 0 : 1));
      }
      // pe telefon, sub o cutie dintr-o ramură care trimite ceva, loc pentru plic
      if (o === 'vert' && rs.some((r) => r.items.some((x) => g.mesaje.some((b) => b.dep === x)))) rez += 1;
      c = n.col + 1 + rez;
    });
    g.ramuri.forEach((r) => r.items.forEach((id, k) => { N[id].col = r.col0 + k; }));
    g.jos.forEach((b) => { N[b.id].col = N[b.dep].col; });
    g.starturi.slice(1).forEach((id) => { N[id].col = porniri ? porniri.col[id] : 0; });
    // 2.46.0: ramurile unei decizii care atârnă (decizie după decizie, în afara drumului principal) încep lângă ea
    g.ramuri.filter((r) => r.col0 === undefined && N[r.dep]).forEach((r) => { r.col0 = N[r.dep].col + 1; r.items.forEach((id, k) => { N[id].col = r.col0 + k; }); });
    // 2.43.0: subprocesele fluxului de valoare stau în coloana procesului lor
    (g.sub || []).forEach((b) => { N[b.id].col = N[b.dep].col; });

    // 2. rândurile din fiecare bandă: 0 pentru șirul principal, apoi ce atârnă și ramurile
    const ocup = {};
    const are = {};
    const liber = (b, r, cols) => cols.every((cc) => !(ocup[b] && ocup[b][r] && ocup[b][r].has(cc)));
    const intre = (a, z) => [...Array(Math.max(0, z - a - 1))].map((_, i) => a + 1 + i);
    const pune = (b, r, cc) => { ocup[b] = ocup[b] || {}; ocup[b][r] = ocup[b][r] || new Set(); ocup[b][r].add(cc); };
    g.noduri.forEach((n) => { if (n.principal) { n.rand = 0; pune(n.banda, 0, n.col); are[n.banda] = true; } });
    // 2.50.0: declanșatoarele, pe rândul 0 al benzii lor, înaintea ramurilor
    if (porniri) g.starturi.forEach((id) => {
      const n = N[id];
      n.rand = 0;
      pune(n.banda, 0, n.col);
      n.numeSus = !!porniri.sus[n.banda];
      const mu = g.muchii.find((x) => x.de === id && x.la === g.P[1]);
      if (mu) mu.fel = porniri.fel[id];
    });
    // ce atârnă de o decizie (un sfârșit fără rezultat): lângă ea, dacă locul e liber în banda ei; altfel dedesubt
    g.jos.forEach((b) => {
      const n = N[b.id];
      const d = N[b.dep];
      const mu = g.muchii.find((x) => x.de === b.dep && x.la === b.id);
      const lateral = d.ref && N[`a:${d.ref}`] && N[`a:${d.ref}`].banda !== d.banda;
      if (lateral && liber(n.banda, 0, [d.col + 1])) { n.col = d.col + 1; n.rand = 0; pune(n.banda, 0, n.col); if (mu) mu.fel = 'A'; return; }
      let r = 1;
      while (!liber(n.banda, r, [n.col])) r++;
      n.rand = r;
      pune(n.banda, r, n.col);
    });
    g.ramuri.forEach((r) => {
      const peB = {};
      r.items.forEach((id) => (peB[N[id].banda] = peB[N[id].banda] || []).push(N[id]));
      Object.keys(peB).forEach((b) => {
        const ns = peB[b];
        // 2.45.0: ramura unei decizii care se întoarce în șir are coloanele ei; stă pe rândul șirului, banda nu crește
        let rr = are[b] && !(o === 'oriz' && r.inline && !r.subLant && r.dep.startsWith('d:')) ? 1 : 0;
        while (!liber(b, rr, ns.map((n) => n.col))) rr++;
        ns.forEach((n) => { n.rand = rr; pune(b, rr, n.col); });
      });
    });
    // 2.48.0: celelalte declanșatoare (pe telefon), sub primul; primirile, în dreptul celui care trimite; sfârșitul, după ele
    // Locul din coloană prin care trece o săgeată dreaptă (W, de la o bandă la alta, sau U, a unui gest) nu primește nimic.
    const poz = (b, rr) => bi[b] * 1000 + rr;
    const asezat = (n) => n && n.rand !== undefined && n.col !== undefined;
    const taiat = (b, rr, cc) => g.muchii.some((mu) => {
      const s = N[mu.de];
      const z = N[mu.la];
      if (!asezat(s) || !asezat(z) || s.col !== cc || (mu.fel !== 'U' && (mu.fel || 'W') !== 'W') || (mu.fel !== 'U' && (z.col !== cc || s.banda === z.banda))) return false;
      const [a, y] = [poz(s.banda, s.rand), poz(z.banda, z.rand)];
      const p = poz(b, rr);
      return (p > Math.min(a, y) && p < Math.max(a, y)) || (mu.fel === 'U' && p === y);
    });
    const langa = (n, c0, r0) => {
      for (let cc = c0; ; cc++) {
        for (let rr = r0; !taiat(n.banda, rr, cc); rr++) if (liber(n.banda, rr, [cc])) { n.col = cc; n.rand = rr; pune(n.banda, rr, cc); return; }
      }
    };
    // drumul drept din `d` în sus, până în rândul `rr` al benzii `b`, nu trece prin nimic (cu capătul, când săgeata cotește)
    const susLiber = (d, b, rr, cuCapat) => !g.noduri.some((x) => x !== d && asezat(x) && x.col === d.col && poz(x.banda, x.rand) < poz(d.banda, d.rand) && poz(x.banda, x.rand) >= poz(b, rr) + (cuCapat ? 0 : 1));
    if (!porniri) g.starturi.slice(1).forEach((id) => langa(N[id], 0, 0));
    // 2.50.0: gesturile de alături la urmă: întâi ce are un singur loc bun
    (o === 'oriz' ? [...g.mesaje.filter((b) => !b.alaturi), ...g.mesaje.filter((b) => b.alaturi)] : g.mesaje).forEach((b) => {
      const n = N[b.id];
      const d = N[b.dep];
      const mu = g.muchii.find((x) => x.de === b.dep && x.la === b.id);
      if (b.dupa) {
        langa(n, d.col + 1, n.banda === d.banda ? d.rand : 0);
        if (d.etJos) n.subEl = true;
        if (n.col > d.col + 1) mu.fel = n.banda === d.banda && n.rand === d.rand && liber(n.banda, n.rand, intre(d.col, n.col)) ? 'A' : 'E';
        return;
      }
      if (o === 'vert') {
        if (d.rand > 0) { langa(n, d.col + 1, d.rand); mu.fel = 'P'; n.etJos = true; } else { langa(n, d.col, 1); mu.fel = 'V'; }
        return;
      }
      // în dreptul celui care trimite, cu o săgeată dreaptă, când drumul e liber; un gest de alături de drum, sau unul fără
      // drum liber, în coloana următoare
      const maxR = Math.max(0, ...g.noduri.filter((x) => asezat(x) && x.banda === n.banda).map((x) => x.rand)) + 1;
      if (!b.alaturi && n.banda !== d.banda) for (let rr = 0; rr <= maxR; rr++) if (liber(n.banda, rr, [d.col]) && susLiber(d, n.banda, rr)) { n.col = d.col; n.rand = rr; pune(n.banda, rr, d.col); mu.fel = 'W'; return; }
      // 2.50.0: tot pe rândul 0, puțin mai încolo, cu săgeata pe coridorul de sub el și în sus, în plic (G); altfel dedesubt
      if (bi[n.banda] < bi[d.banda]) for (let cc = d.col + 2; cc <= d.col + 4 && !liber(n.banda, 0, [d.col + 1]); cc++) if (liber(n.banda, 0, [cc]) && !taiat(n.banda, 0, cc)) { n.col = cc; n.rand = 0; pune(n.banda, 0, cc); mu.fel = 'G'; return; }
      langa(n, d.col + 1, 0);
      if (n.col === d.col + 1 && bi[n.banda] < bi[d.banda] && susLiber(d, n.banda, n.rand, true) && !g.muchii.some((x) => x.de === d.id && (x.fel === 'W' || (x.preda && x.preda.text && N[x.la] && N[x.la].col === d.col)))) mu.fel = 'U';
    });
    // 2.43.0: în banda subproceselor, unul sub altul, în ordinea din proces
    const kSub = {};
    (g.sub || []).forEach((b) => { const n = N[b.id]; n.rand = kSub[b.dep] || 0; kSub[b.dep] = n.rand + 1; pune(n.banda, n.rand, n.col); });

    // 3. felul fiecărui traseu și pistele lui (pe culoarul dintre coloane și pe coridorul de sub rând)
    const deasupra = (a, b) => bi[a.banda] < bi[b.banda] || (a.banda === b.banda && a.rand < b.rand);
    const piste = {};
    const ia = (k) => { piste[k] = (piste[k] || 0) + 1; return piste[k] - 1; };
    const latEt = {};
    const corEt = {};
    const unC = {};
    const pistaS = {};
    g.muchii.forEach((m) => {
      const s = N[m.de];
      const t = N[m.la];
      if (!s || !t) { m.ascunsa = true; return; }
      const lang = t.col === s.col + 1;
      let k = m.fel;
      if (!k) {
        if (t.col === s.col && s.banda !== t.banda) k = 'W';
        // 2.46.0: ramura de sub romb, în aceeași bandă: drept în jos, din vârful de jos
        else if (t.col === s.col && s.banda === t.banda && t.rand > s.rand && m.plecare) k = 'V';
        // 2.45.0: S, drumul principal care ar trece prin ramura așezată pe rândul lui: din vârful de sus, pe coridorul
        // de deasupra rândului, apoi în jos, în cutia următoare
        else if (o === 'oriz' && s.principal && t.principal && s.banda === t.banda && s.rand === t.rand && t.col > s.col + 1
          && !liber(s.banda, s.rand, intre(s.col, t.col))) k = 'S';
        else if (s.principal && t.principal && t.col > s.col) k = 'A';
        else if (m.dinJos) {
          // 2.49.0: și locul din colț, unde săgeata cotește, e liber (altfel trecea prin sfârșitul de acolo)
          const libera = s.banda === t.banda && t.rand > s.rand && lang && [...Array(t.rand - s.rand)].every((_, i) => liber(s.banda, s.rand + 1 + i, [s.col]));
          k = libera ? 'D' : 'B';
        } else if (lang) k = 'A';
        else if (m.plecare && t.col > s.col) k = 'E';
        // 2.45.0: R, întoarcerea înainte, când drumul pe rândul ei e liber: drept până la culoarul dinaintea țintei, apoi
        // pe el până în dreptul ei; toate întoarcerile spre aceeași cutie folosesc același culoar și intră prin stânga
        else if (o === 'oriz' && m.intoarcere && t.col > s.col + 1 && liber(s.banda, s.rand, intre(s.col, t.col))) k = 'R';
        else k = 'C';
      }
      m.k = k;
      // eticheta drumului stă pe coridor; deasupra unui subproces desfăcut, coridorul lasă loc și titlului lui
      if (k === 'S') {
        const ck = `${s.banda}:-1`;
        m.c = [ck, ia(`c${ck}`)];
        if (m.eticheta) corEt[ck] = g.noduri.some((x) => x.primulDin && x.banda === s.banda && x.rand === 0) ? 40 : 30;
      }
      const drept = s.banda === t.banda && s.rand === t.rand;
      // pornirile merg pe aceeași pistă și se unesc înaintea primei activități (2.50.0: pe fiecare culoar și coridor, una)
      const comuna = (kk) => { pistaS[kk] = pistaS[kk] || [kk, ia(kk)]; return pistaS[kk]; };
      if (s.start && t.id === g.P[1] && (k === 'I' || k === 'E')) {
        const ck = `${t.banda}:${t.rand - 1}`;
        pistaS[ck] = pistaS[ck] || [ck, ia(`c${ck}`)];
        m.c = pistaS[ck];
        m.g2 = comuna(`g${t.col - 1}`);
        if (k === 'E') m.g = comuna(`g${s.col}`);
        return;
      }
      if (k === 'A' && !drept) m.g = s.start ? comuna(`g${s.col}`) : [`g${s.col}`, ia(`g${s.col}`)];
      if (k === 'C') {
        m.g = [`g${s.col}`, ia(`g${s.col}`)];
        m.sus = deasupra(s, t);
        // 2.45.0: întoarcerile spre aceeași cutie, din aceeași parte, merg pe aceeași pistă a coridorului și intră prin
        // același loc (se unesc pe coridor)
        m.uk = m.intoarcere ? `${t.id}:${m.sus}` : null;
        if (m.uk && unC[m.uk]) { m.c = unC[m.uk].c; m.i = unC[m.uk].i; }
        else {
          const ck = `${t.banda}:${m.sus ? t.rand - 1 : t.rand}`;
          m.c = [ck, ia(`c${ck}`)];
          const ik = `i${t.id}${m.sus ? 's' : 'j'}`;
          m.i = [ik, ia(ik)];
          if (m.uk) unC[m.uk] = { c: m.c, i: m.i };
        }
      }
      if (k === 'B') { const ck = `${s.banda}:${s.rand}`; m.c = [ck, ia(`c${ck}`)]; m.g = [`g${t.col - 1}`, ia(`g${t.col - 1}`)]; }
      if (k === 'G') { m.g = [`g${s.col}`, ia(`g${s.col}`)]; const ck = `${t.banda}:${t.rand}`; m.c = [ck, ia(`c${ck}`)]; }
      // E: din dreapta deciziei, pe culoarul ei, pe coridorul de deasupra țintei, apoi pe culoarul dinaintea țintei
      if (k === 'E') { m.g = [`g${s.col}`, ia(`g${s.col}`)]; const ck = `${t.banda}:${t.rand - 1}`; m.c = [ck, ia(`c${ck}`)]; m.g2 = [`g${t.col - 1}`, ia(`g${t.col - 1}`)]; }
      if (m.eticheta && k === 'E') { const w = o === 'oriz' ? lat(m.eticheta, FONT_ET) + 26 : 34; latEt[t.col - 1] = Math.max(latEt[t.col - 1] || 0, w); }
      if (m.eticheta && k === 'A') { const w = o === 'oriz' ? lat(m.eticheta, FONT_ET) + 26 : 34; latEt[s.col] = Math.max(latEt[s.col] || 0, w); }
      // 2.22.0 (macheta 3A): obiectul scris pe săgeată, sub ea; diagrama devine mai lungă doar unde e un obiect
      // 2.44.0 (Liviu, 20 dec.: săgețile cu obiect „prea lungi”): numele deasupra stării, cât cere cel mai lung rând
      if (m.preda && m.preda.text && k === 'A' && !m.dif) {
        const w = o === 'oriz' ? (drept ? liniiObiect(lat, m.preda.t1 || m.preda.text, m.preda.t2).w + 20 : 0) : K.obiect.vert;
        // pe telefon, locul e înaintea țintei (2.43.0: pe flux, între ele stau subprocesele; în proces e același culoar)
        const cc = o === 'oriz' ? s.col : t.col - 1;
        latEt[cc] = Math.max(latEt[cc] || 0, w);
      }
      // drept în sus sau în jos (spre decizia luată de cineva din afară): numele stă în dreapta săgeții, deci culoarul de
      // după coloană trebuie să-l cuprindă, ca săgețile deciziei să treacă pe lângă el
      if (m.preda && m.preda.text && k === 'W' && !m.dif && o === 'oriz') {
        const w = lat(m.preda.text, FONT_OB) + 14;
        latEt[s.col] = Math.max(latEt[s.col] || 0, 2 * (w + 16 - DIM.oriz.activitate[0] / 2) + 28);
      }
    });
    // 2.45.0: întoarcerile spre aceeași cutie au o singură pistă, a săgeții care coboară sau urcă deja spre ea, dacă e una
    const pistaR = {};
    g.muchii.forEach((m) => {
      if (m.k !== 'R') return;
      const t = N[m.la];
      if (!pistaR[t.id]) {
        const a = g.muchii.find((x) => x.la === t.id && x.k === 'A' && x.g && N[x.de].col === t.col - 1);
        pistaR[t.id] = a ? a.g : [`g${t.col - 1}`, ia(`g${t.col - 1}`)];
      }
      m.g = pistaR[t.id];
    });

    // 4. mărimile coloanelor, culoarelor, rândurilor și coridoarelor
    const maxCol = Math.max(...g.noduri.map((n) => n.col));
    const colW = {};
    g.noduri.forEach((n) => { colW[n.col] = Math.max(colW[n.col] || 0, along(n)); });
    // 2.48.0: pe telefon, ieșirile unei decizii care pleacă în același culoar au fiecare rândul ei, cu loc de răspuns
    const etIes = {};
    if (o === 'vert') g.muchii.forEach((m) => { const s = N[m.de]; if (m.eticheta && s.fel === 'decizie' && ((m.g && m.g[0] === `g${s.col}`) || m.k === 'A')) (etIes[s.col] = etIes[s.col] || { n: 0, drept: 0 })[m.g ? 'n' : 'drept'] += 1; });
    const pasG = (cc) => (etIes[cc] && etIes[cc].n + etIes[cc].drept > 1 && etIes[cc].n ? 25 : K.pista);
    const gapW = (cc) => Math.max(K.gap[o], 16 + (piste[`g${cc}`] || 0) * pasG(cc) + (pasG(cc) > K.pista && etIes[cc].drept ? 48 : 0), latEt[cc] || 0);
    const faraCap = g.benzi.length === 1 && g.benzi[0].id === 'tot';
    const colL = [];
    let u = faraCap ? 24 : K.u0[o];
    for (let cc = 0; cc <= maxCol; cc++) { colL[cc] = u; u += (colW[cc] || 24) + (cc < maxCol ? gapW(cc) : 0); }
    const totU = u + K.capat[o];
    const randH = {};
    g.noduri.forEach((n) => { const k = `${n.banda}:${n.rand}`; randH[k] = Math.max(randH[k] || 0, across(n)); });
    // 2.43.0: o bandă strânsă (`strans`, subprocesele fluxului) n-are loc de etichete deasupra rândurilor
    const strans = new Set(g.benzi.filter((b) => b.strans).map((b) => b.id));
    const corH = (b, r) => Math.max(strans.has(b) ? 10 : r < 0 ? K.corSus[o] : K.cor[o], 12 + (piste[`c${b}:${r}`] || 0) * K.pista, corEt[`${b}:${r}`] || 0);
    const randC = {};
    const cor = {};
    // fazele desfăcute au o fâșie a lor deasupra (pe telefon, la stânga)
    const fasie = g.faze.length ? K.faza[o] : 0;
    let v = K.v0[o] + fasie;
    g.benzi.forEach((b) => {
      const nr = Math.max(0, ...g.noduri.filter((n) => n.banda === b.id).map((n) => n.rand + 1));
      let vv = 0;
      const locR = {};
      const locCor = {};
      locCor[-1] = [vv, vv + corH(b.id, -1)];
      vv += corH(b.id, -1);
      for (let r = 0; r < nr; r++) { vv += strans.has(b.id) ? 2 : K.tag[o]; const h = randH[`${b.id}:${r}`] || 60; locR[r] = vv + h / 2; vv += h; locCor[r] = [vv, vv + corH(b.id, r)]; vv += corH(b.id, r); }
      // 2.50.0: banda rolului principal, puțin mai înaltă, cât stă pe un singur rând (cu două, e deja cea mai înaltă)
      const h = Math.max(vv, b.altele ? 0 : K.bandaMin[o]) + (o === 'oriz' && b.id === g.bandaPrincipala && nr < 2 ? K.principala : 0);
      const dv = (h - vv) / 2;
      Object.keys(locR).forEach((r) => { randC[`${b.id}:${r}`] = v + dv + locR[r]; });
      Object.keys(locCor).forEach((r) => { cor[`${b.id}:${r}`] = [v + dv + locCor[r][0], v + dv + locCor[r][1]]; });
      b.v0 = v;
      b.v1 = v + h;
      v += h;
    });
    const totV = v + (o === 'vert' ? 16 : 0);

    // 5. locul fiecărui nod
    g.noduri.forEach((n) => {
      n.u = colL[n.col] + colW[n.col] / 2;
      n.v = randC[`${n.banda}:${n.rand}`];
      n.a = along(n);
      n.b = across(n);
      // 2.43.0: subprocesul fluxului, lipit de dreapta coloanei, ca linia din procesul lui să coboare pe lângă el
      if (n.dreapta && o === 'oriz') n.u = colL[n.col] + colW[n.col] - n.a / 2;
      const rot = n.fel === 'start' || n.fel === 'sfarsit' || n.fel === 'pierdut';
      n.ha = rot ? 18 : n.fel === 'primit' ? (o === 'oriz' ? (n.obiect ? 17 : 23) : 16) : n.a / 2;
      n.hb = rot ? 18 : n.fel === 'primit' ? (o === 'oriz' ? 16 : 23) : n.b / 2;
      if (n.etJos || n.subEl) n.v += 26;
    });
    const gx = (cc, t) => { const n = piste[`g${cc}`] || 1; return colL[cc] + colW[cc] + gapW(cc) / 2 + (t - (n - 1) / 2) * pasG(cc); };
    const cy = (ck, t) => { const n = piste[`c${ck}`] || 1; const [a, z] = cor[ck] || [0, 0]; return (a + z) / 2 + (t - (n - 1) / 2) * K.pista; };
    const off = (ik, t) => { const n = piste[ik] || 1; return (t - (n - 1) / 2) * 16; };
    const port = (n, p) => (p === 'f' ? [n.u + n.ha, n.v] : p === 's' ? [n.u - n.ha, n.v] : p === 'j' ? [n.u, n.v + n.hb] : [n.u, n.v - n.hb]);

    // 6. traseele
    g.muchii.forEach((m) => {
      if (m.ascunsa) return;
      const s = N[m.de];
      const t = N[m.la];
      let p;
      if (m.k === 'A') { const a = port(s, 'f'); const z = port(t, 's'); if (m.g) { const x = gx(s.col, m.g[1]); p = [a, [x, a[1]], [x, z[1]], z]; } else p = [a, z]; }
      else if (m.k === 'S') { const a = port(s, 'u'); const z = port(t, 'u'); const y = cy(m.c[0], m.c[1]); p = [a, [a[0], y], [z[0], y], z]; }
      // 2.50.0: G, un gest de alături, pe rândul dintâi al celui care primește: pe culoar în sus, pe sub rând, apoi în plic
      else if (m.k === 'G') { const a = port(s, 'f'); const z = port(t, 'j'); const x = gx(s.col, m.g[1]); const y = cy(m.c[0], m.c[1]); p = [a, [x, a[1]], [x, y], [z[0], y], z]; }
      // 2.50.0: I, un declanșator de pe banda primei activități, peste cele de după el: pe coridorul de deasupra, apoi în ea
      else if (m.k === 'I') { const a = port(s, 'u'); const z = port(t, 's'); const y = cy(m.c[0], m.c[1]); const x = gx(t.col - 1, m.g2[1]); p = [a, [a[0], y], [x, y], [x, z[1]], z]; }
      else if (m.k === 'R') { const a = port(s, 'f'); const z = port(t, 's'); const x = gx(t.col - 1, m.g[1]); p = [a, [x, a[1]], [x, z[1]], z]; }
      // 2.48.0: U, un gest de alături: din vârful de sus al rombului, apoi spre plic; P, pe telefon, din cutie spre plicul ei
      else if (m.k === 'U') { const a = port(s, 'u'); const z = port(t, 's'); p = [a, [a[0], z[1]], z]; }
      else if (m.k === 'P') { const a = port(s, 'f'); const z = port(t, 's'); p = [[a[0], z[1]], z]; }
      else if (m.k === 'V') p = t.v < s.v ? [port(s, 'u'), port(t, 'j')] : [port(s, 'j'), port(t, 'u')];
      // 2.43.0: T, procesul și subprocesul lui, ca un arbore: pe orizontală, în jos pe lângă subprocese, apoi spre el;
      // pe telefon, din dreapta procesului, în jos, apoi spre subprocesul din coloana de alături
      else if (m.k === 'T') p = o === 'oriz' ? [[s.u - s.ha + 14, s.v + s.hb], [s.u - s.ha + 14, t.v], [t.u - t.ha, t.v]] : [[s.u + s.ha, s.v + s.hb - 16], [t.u, s.v + s.hb - 16], [t.u, t.v - t.hb]];
      else if (m.k === 'E') { const a = port(s, 'f'); const z = port(t, 's'); const x1 = gx(s.col, m.g[1]); const y = cy(m.c[0], m.c[1]); const x2 = gx(t.col - 1, m.g2[1]); p = [a, [x1, a[1]], [x1, y], [x2, y], [x2, z[1]], z]; }
      else if (m.k === 'W') p = t.v < s.v ? [port(s, 'u'), port(t, 'j')] : [port(s, 'j'), port(t, 'u')];
      else if (m.k === 'D') { const a = port(s, 'j'); const z = port(t, 's'); p = [a, [a[0], z[1]], z]; }
      else if (m.k === 'B') { const a = port(s, 'j'); const z = port(t, 's'); const y = cy(m.c[0], m.c[1]); const x = gx(t.col - 1, m.g[1]); p = [a, [a[0], y], [x, y], [x, z[1]], z]; }
      else { const a = port(s, 'f'); const x = gx(s.col, m.g[1]); const y = cy(m.c[0], m.c[1]); const tu = t.u + off(m.i[0], m.i[1]); const zv = m.sus ? t.v - t.hb : t.v + t.hb; p = [a, [x, a[1]], [x, y], [tu, y], [tu, zv]]; }
      // pe telefon, de sub numele scris sub plic, nu prin el
      if (s.etJos && t.subEl) p[0] = [s.u + 40 + rupe(lat, s.titlu, FD, across(s) - 4, 2).length * 16, s.v];
      m.uv = p;
    });
    // 2.45.0: punctul de unire, unde o întoarcere ajunge pe drumul altei săgeți spre aceeași cutie
    const unire = [];
    // prin stânga: o săgeată frântă (A pe culoar, R) ajunge în dreptul cutiei și se unește cu cele care vin de mai departe
    g.noduri.forEach((t) => {
      const vin = g.muchii.filter((m) => m.uv && m.la === t.id && m.uv.length && Math.abs(m.uv[m.uv.length - 1][0] - (t.u - t.ha)) < 0.5
        && Math.abs(m.uv[m.uv.length - 1][1] - t.v) < 0.5);
      if (vin.length < 2 || !vin.some((m) => m.intoarcere)) return;
      const frant = (m) => Math.abs(m.uv[0][1] - t.v) > 0.5 && (m.k === 'R' || m.k === 'A');
      const xs = [...new Set(vin.filter(frant).map((m) => Math.round(m.uv[m.uv.length - 2][0] * 10) / 10))];
      xs.forEach((x) => {
        const prin = vin.filter((m) => (frant(m) ? m.uv[m.uv.length - 2][0] <= x + 0.5 : m.uv[0][0] < x - 0.5));
        if (prin.length >= 2) unire.push([x, t.v]);
      });
    });
    // pe coridor: unde o întoarcere ajunge pe linia alteia, venită de mai departe, spre aceeași cutie
    const grupC = {};
    g.muchii.forEach((m) => { if (m.uv && m.k === 'C' && m.uk) (grupC[m.uk] = grupC[m.uk] || []).push(m); });
    Object.values(grupC).filter((ms) => ms.length >= 2).forEach((ms) => {
      const tu = ms[0].uv[3][0];
      const y = ms[0].uv[2][1];
      const xs = ms.map((m) => m.uv[1][0]);
      xs.forEach((x) => { if (xs.some((x2) => Math.sign(x2 - tu) === Math.sign(x - tu) && Math.abs(x2 - tu) > Math.abs(x - tu) + 0.5)) unire.push([x, y]); });
      if (xs.some((x) => x < tu - 0.5) && xs.some((x) => x > tu + 0.5)) unire.push([tu, y]);
    });

    // 7. din (u, v) în (x, y)
    const xy = ([uu, vv]) => (o === 'oriz' ? [uu, vv] : [vv, uu]);
    g.noduri.forEach((n) => { [n.x, n.y] = xy([n.u, n.v]); [n.w, n.h] = marime(n); });
    g.muchii.forEach((m) => { if (m.uv) m.pts = curata(m.uv.map(xy)); });
    // acolada fiecărei faze desfăcute: de la începutul primei cutii la sfârșitul ultimei, de-a lungul
    const faze = g.faze.map((f) => {
      const ns = f.noduri.map((id) => N[id]);
      return { id: f.id, titlu: f.titlu, u0: Math.min(...ns.map((n) => n.u - n.a / 2)), u1: Math.max(...ns.map((n) => n.u + n.a / 2)), v0: K.v0[o], v1: K.v0[o] + fasie };
    });
    // locurile dintre două cutii ale șirului principal, pentru „arătând” (din machetă): pe segmentul dintre ele
    // 2.42.0: și pe săgețile unei propuneri (nu pe cele tăiate și nu lângă o cutie scoasă), în subprocesele desfăcute și
    // nu între o activitate și decizia ei (acolo nu încape nimic)
    const inSub = (id) => /@/.test(id);
    const locuri = g.muchii.filter((m) => (m.principal || inSub(m.de) || inSub(m.la)) && m.pts && m.dif !== 'dispare' && m.de !== 'sf:rezultat'
      // 2.48.0: nici pe săgeata unui mesaj și nici înaintea unui sfârșit fără rezultat
      && !m.spreSfarsit && !(m.mesaj && !m.principal && N[m.la] && N[m.la].fel === 'primit')
      // 2.49.0: nici lângă un proces chemat: acolo se spune, vorbind, înainte sau după întoarcere
      && !(N[m.de] && N[m.de].fel === 'chemat') && !(N[m.la] && N[m.la].fel === 'chemat')
      && !(N[m.de] && N[m.de].scos) && !(N[m.la] && N[m.la].scos) && !(m.de.startsWith('a:') && m.la === `d:${m.de.slice(2)}`)
      // 2.46.0: nici între două decizii ale aceleiași activități
      && !(N[m.de] && N[m.la] && N[m.de].fel === 'decizie' && N[m.la].fel === 'decizie' && N[m.de].ref === N[m.la].ref)).map((m) => {
      const [a, b] = m.pts.length > 2 ? [m.pts[1], m.pts[2]] : [m.pts[0], m.pts[1]];
      const p = m.pts.length > 2 ? (o === 'oriz' ? [a[0], (a[1] + b[1]) / 2] : [(a[0] + b[0]) / 2, a[1]]) : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return { de: m.de, la: m.la, x: p[0], y: p[1] };
    });
    return { g, orient: o, W: o === 'oriz' ? totU : totV, H: o === 'oriz' ? totV : totU, benzi: g.benzi, cap: o === 'oriz' && !faraCap ? K.cap : 0, faze, masoara: lat, locuri, unire: unire.map(xy) };
  }

  // ---------- 4. Desenul: un arbore de noduri SVG, din așezare ----------
  // Un nod e { t: tag, a: atribute, k: copii } sau un text. Pagina îl pune cu createElementNS; `text()` îl scrie ca
  // SVG (scoaterea ca imagine, amprenta stabilității). Clasele sunt ale lui `stil.css` (`.sc …`), cu culorile temei.

  const E = (t, a, ...k) => ({ t, a: a || {}, k: k.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false) });

  function textLinii(linii, x, yMijloc, lh, cls, anchor = 'start') {
    const y0 = yMijloc - ((linii.length - 1) * lh) / 2;
    return linii.map((l, i) => E('text', { class: cls, x: f1(x), y: f1(y0 + i * lh), 'dominant-baseline': 'central', 'text-anchor': anchor }, l));
  }
  function cale(pts, r = 8) {
    let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const d1 = Math.hypot(x1 - x0, y1 - y0);
      const d2 = Math.hypot(x2 - x1, y2 - y1);
      const rr = Math.min(r, d1 / 2, d2 / 2);
      if (rr < 0.6) { d += ` L${f1(x1)} ${f1(y1)}`; continue; }
      d += ` L${f1(x1 - ((x1 - x0) / d1) * rr)} ${f1(y1 - ((y1 - y0) / d1) * rr)} Q${f1(x1)} ${f1(y1)} ${f1(x1 + ((x2 - x1) / d2) * rr)} ${f1(y1 + ((y2 - y1) / d2) * rr)}`;
    }
    const l = pts[pts.length - 1];
    return `${d} L${f1(l[0])} ${f1(l[1])}`;
  }
  function locEticheta(m) {
    const p = m.pts;
    if (!p || p.length < 2) return null;
    if (m.k === 'A' && p.length === 4) {
      const [a, b] = [p[1], p[2]];
      const lv = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (lv >= 50) { const dx = Math.sign(a[0] - b[0]); const dy = Math.sign(a[1] - b[1]); return [b[0] + dx * 22, b[1] + dy * 22]; }
      return [(p[2][0] + p[3][0]) / 2, (p[2][1] + p[3][1]) / 2 - 12];
    }
    if (m.k === 'E' && p.length === 6) return [(p[3][0] + p[4][0]) / 2, (p[3][1] + p[4][1]) / 2];
    if (p.length === 2) { const x = (p[0][0] + p[1][0]) / 2; const y = (p[0][1] + p[1][1]) / 2; return p[0][1] === p[1][1] ? [x, y - 12] : [x, y]; }
    let best = 0;
    let bi = 1;
    for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (l > best) { best = l; bi = i; } }
    return [(p[bi][0] + p[bi - 1][0]) / 2, (p[bi][1] + p[bi - 1][1]) / 2];
  }

  // numele cuiva, în mijlocul unui rând: „Clientul” → „clientul”; o prescurtare („ANAF”) rămâne cum e
  const mic = (s) => (/^\p{Lu}\p{Ll}/u.test(String(s || '')) ? s[0].toLowerCase() + s.slice(1) : String(s || ''));

  const golPe = (G, cheie) => (G || []).filter((x) => x.tinta === cheie);

  // Locul unui caz pe diagramă (Zona de lucru, raportul 35a), doar de citit. `caz`: { stari: { <id activitate>:
  // 'gata'|'acum'|'sarit'|… } (drumul cazului), chemate: { <id chemare>: 'asteapta'|'hotarare'|'gata' }, sfarsit (id-ul sfârșitului la care s-a închis), trimis (id-ul
  // procesului în care a trecut), inchis }. Întoarce starea nodurilor („gata”, „acum”, „sarit”) și muchiile drumului
  // parcurs: o muchie e parcursă când pleacă dintr-un nod făcut și ajunge într-unul făcut sau în locul de acum.
  function cazPeGraf(g, m, caz) {
    const st = (caz && caz.stari) || {};
    const chemari = (caz && caz.chemate) || {};
    const subA = {};
    (m.subprocese || []).forEach((s) => { subA[s.id] = s.activitati; });
    const fazaA = {};
    (m.faze || []).forEach((f) => { fazaA[f.id] = f.activitati; });
    const dinLista = (ids) => {
      const s = ids.map((x) => st[x]).filter(Boolean);
      if (s.includes('acum')) return 'acum';
      if (s.includes('gata') && s.every((x) => x === 'gata' || x === 'sarit')) return 'gata';
      return s.length && s.every((x) => x === 'sarit') ? 'sarit' : null;
    };
    const atins = Object.keys(st).some((k) => st[k] === 'gata' || st[k] === 'acum');
    const rez = (m.sfarsituri || []).find((s) => s.fel === 'rezultat');
    // închis fără sfârșit scris și fără trimitere: s-a terminat la sfârșitul cu rezultat (ultima activitate)
    const laRezultat = !!caz && ((caz.sfarsit && rez && caz.sfarsit === rez.id) || (caz.inchis && !caz.sfarsit && !caz.trimis));
    const noduri = {};
    // 2.48.0: același sfârșit fără rezultat poate fi desenat de mai multe ori; cazul e la cel din drumul lui: la capătul
    // subprocesului făcut, altfel după ultima activitate făcută din șir
    const scor = (n) => (st[n.sursa] !== 'gata' ? -1 : n.dinSub ? m.activitati.length : m.activitati.indexOf(n.sursa));
    const alCazului = caz && caz.sfarsit ? g.noduri.filter((n) => n.fel === 'pierdut' && n.ref === caz.sfarsit).sort((a, b) => scor(b) - scor(a))[0] : null;
    const porniri = g.noduri.filter((n) => n.fel === 'start').length;
    g.noduri.forEach((n) => {
      let s = null;
      if (n.fel === 'activitate') s = st[n.ref] || null;
      else if (n.fel === 'decizie') s = st[n.ref] === 'gata' ? 'gata' : null;
      else if (n.fel === 'subproces') s = dinLista(subA[n.sub] || []);
      // 2.49.0: procesul chemat: cazul îl așteaptă sau, fără rezultat, omul hotărăște ce urmează
      else if (n.fel === 'chemat') s = chemari[n.chemat] ? (chemari[n.chemat] === 'gata' ? 'gata' : 'acum') : null;
      else if (n.fel === 'faza') s = dinLista(fazaA[n.faza] || []);
      // cu mai multe declanșatoare, doar cel ales la deschiderea cazului; sărit la deschidere, niciunul nu se ghicește
      else if (n.fel === 'start' && porniri > 1) s = caz && caz.pornitPrin && n.pornire === caz.pornitPrin ? 'gata' : null;
      else if (n.fel === 'start') s = atins || (caz && (caz.sfarsit || caz.trimis || caz.inchis)) ? 'gata' : 'acum';
      else if (n.fel === 'sfarsit') s = laRezultat ? (caz.trimis ? 'gata' : 'acum') : null;
      else if (n.fel === 'pierdut') s = n === alCazului ? 'acum' : null;
      // ce a primit cel din afară: de la o activitate făcută; un gest, doar când cazul a mers pe ieșirea lui, la sfârșit
      else if (n.fel === 'primit' && String(n.id).startsWith('m:c:')) s = chemari[n.id.slice(4)] === 'gata' ? 'gata' : null;
      else if (n.fel === 'primit') s = n.gest ? (n.spre && caz && caz.sfarsit === n.spre && st[n.sursa] === 'gata' && (!alCazului || g.muchii.some((mu) => mu.de === n.id && mu.la === alCazului.id)) ? 'gata' : null) : st[n.sursa] === 'gata' ? 'gata' : null;
      else if (n.fel === 'proces') s = caz && caz.trimis && n.proces === caz.trimis ? 'acum' : null;
      if (s) noduri[n.id] = s;
    });
    const muchii = new Set(g.muchii.filter((mu) => noduri[mu.de] === 'gata' && (noduri[mu.la] === 'gata' || noduri[mu.la] === 'acum')).map((mu) => `${mu.de}>${mu.la}`));
    return { noduri, muchii };
  }

  // Locul cazului pe graf, ca text (nodurile „acum”, în ordine): se schimbă doar când cazul s-a mutat. Pânza ține
  // derularea omului cât locul rămâne același și merge la noul loc după o mutare (36a).
  function loculCazului(c) {
    return c && c.noduri ? Object.keys(c.noduri).filter((k) => c.noduri[k] === 'acum').sort().join('|') : '';
  }

  // o: { model, ctx, titlu, G (golurile care opresc lucrul, cu „?”), marci ({ cheie: { fel: 'nou'|'schimbat' } }),
  //      obs ({ id activitate: număr }), ales (id-ul nodului ales), zoom, forme(nume) → formele iconiței, stil (text CSS, la scoatere),
  //      caz (`cazPeGraf`: locul unui caz și drumul parcurs, în Zona de lucru) }
  function deseneaza(L, o) {
    const g = L.g;
    const lat = L.masoara;
    const vert = L.orient === 'vert';
    const forme = o.forme || (() => []);
    const ic = (n, x, y, s) => E('g', { class: 'ic', transform: `translate(${f1(x)} ${f1(y)}) scale(${f1((s / 24) * 100) / 100})`, fill: 'none', stroke: 'currentColor', 'stroke-width': '2.1', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      forme(n).map(([t, a]) => E(t, a)));
    const z = o.zoom || 1;
    const kids = [];
    if (o.stil) kids.push(E('style', {}, o.stil));
    kids.push(E('defs', {}, ['', 'bun', 'rau', 'mesaj'].map((c) => E('marker', { id: `vf${c}`, viewBox: '0 0 10 10', refX: '9.5', refY: '5', markerWidth: '9', markerHeight: '9', markerUnits: 'userSpaceOnUse', orient: 'auto' }, E('path', { class: `vf ${c}`, d: 'M0,0 L10,5 L0,10 z' })))));
    kids.push(E('rect', { class: 'banda', x: 0, y: 0, width: f1(L.W), height: f1(L.H) }));
    // benzile, cu capul lor (pe ecran, capul îl ține și o coloană lipicioasă, în pagină)
    if (!vert && L.cap) g.benzi.forEach((b, i) => {
      kids.push(E('rect', { class: `banda${b.afara ? ' afara' : i % 2 ? ' alt' : ''}`, x: 0, y: f1(b.v0), width: f1(L.W), height: f1(b.v1 - b.v0) }));
      kids.push(E('line', { class: 'hotar', x1: 0, x2: f1(L.W), y1: f1(b.v1), y2: f1(b.v1) }));
      const cap = [E('rect', { class: `cap-fond${b.afara ? ' afara' : ''}`, x: 0, y: f1(b.v0), width: L.cap, height: f1(b.v1 - b.v0) }), E('line', { class: 'hotar', x1: L.cap, x2: L.cap, y1: f1(b.v0), y2: f1(b.v1) })];
      let y = b.v0 + 28;
      rupe(lat, b.titlu, '650 15px Inter', L.cap - 32, 2).forEach((l) => { cap.push(E('text', { class: 't1', x: 18, y: f1(y) }, l)); y += 19; }); // px: geometria diagramei
      if (b.afara) cap.push(E('text', { class: 't2', x: 18, y: f1(y + 2) }, 'din afară'));
      // 2.43.0: benzile fluxului de valoare spun ce stă pe ele, nu cine
      else if (b.cine) cap.push(E('text', { class: 't2', x: 18, y: f1(y + 2) }, b.cine));
      else {
        cap.push(E('text', { class: 't2', x: 18, y: f1(y + 2) }, b.titulari && b.titulari.length ? b.titulari.join(', ') : 'fără titular'));
        if (b.agent) cap.push(E('text', { class: 't3', x: 18, y: f1(y + 22) }, `cu asistentul ${b.agent}`));
      }
      kids.push(E('g', { class: 'cap-banda' }, cap));
    });
    // fazele desfăcute: o acoladă cu numele, deasupra (pe telefon, la stânga); un clic o strânge
    L.faze.forEach((f) => {
      if (!vert) {
        kids.push(E('g', { class: 'faza-acolada', 'data-faza': f.id, tabindex: '0', role: 'button', 'aria-label': `Faza ${f.titlu}: strânge` },
          E('path', { class: 'acolada', d: `M${f1(f.u0)} ${f1(f.v1 - 6)} L${f1(f.u0)} ${f1(f.v0 + 12)} L${f1(f.u1)} ${f1(f.v0 + 12)} L${f1(f.u1)} ${f1(f.v1 - 6)}` }),
          E('rect', { class: 'faza-et', x: f1(f.u0 + 10), y: f1(f.v0 + 2), width: f1(lat(f.titlu, FONT_ET) + 40), height: 20, rx: 10 }),
          ic('chevron-down', f.u0 + 14, f.v0 + 5, 14),
          E('text', { class: 'faza-t', x: f1(f.u0 + 32), y: f1(f.v0 + 12.5), 'dominant-baseline': 'central' }, f.titlu)));
      } else {
        kids.push(E('g', { class: 'faza-acolada', 'data-faza': f.id, tabindex: '0', role: 'button', 'aria-label': `Faza ${f.titlu}: strânge` },
          E('path', { class: 'acolada', d: `M${f1(f.v1 - 4)} ${f1(f.u0)} L${f1(f.v0 + 8)} ${f1(f.u0)} L${f1(f.v0 + 8)} ${f1(f.u1)} L${f1(f.v1 - 4)} ${f1(f.u1)}` }),
          E('text', { class: 'faza-t', x: f1(f.v0 + 22), y: f1((f.u0 + f.u1) / 2), transform: `rotate(-90 ${f1(f.v0 + 22)} ${f1((f.u0 + f.u1) / 2)})`, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, f.titlu)));
      }
    });
    // traseele
    const etichete = [];
    g.muchii.forEach((mu) => {
      if (!mu.pts) return;
      const cheie = `${mu.de}>${mu.la}`;
      const parcurs = !!(o.caz && o.caz.muchii.has(cheie));
      const vf = mu.mesaj && !parcurs && !mu.dif ? 'vfmesaj' : mu.dif === 'apare' || parcurs ? 'vfbun' : mu.dif === 'dispare' ? 'vfrau' : 'vf';
      kids.push(E('path', { class: `m${mu.mesaj ? ' mesaj' : ''}${mu.punctat ? ' punctat' : ''}${mu.dif ? ` dif-${mu.dif}` : ''}${parcurs ? ' parcurs' : ''}${o.locAles === cheie ? ' ales' : ''}`, d: cale(mu.pts), 'marker-end': `url(#${vf})` }));
      // „arătând”: o fâșie nevăzută, mai lată, pe care se poate da clic (o săgeată de 1,6 px nu se nimerește)
      if (o.arata && !mu.dif) kids.push(E('path', { class: 'm-loc', d: cale(mu.pts), 'data-muchie': cheie }));
      if (mu.eticheta) {
        const p = locEticheta(mu);
        // 2.46.0: drept în jos sau în sus dintr-un romb: eticheta stă lângă vârf, în dreapta liniei, ca să nu cadă pe o
        // linie care trece pe acolo sau pe titlul unui subproces desfăcut
        const s = (g.N || {})[mu.de];
        if (p && !vert && (mu.k === 'W' || mu.k === 'V') && s && s.fel === 'decizie' && mu.pts.length === 2 && mu.pts[0][0] === mu.pts[1][0]) {
          const jos = mu.pts[1][1] > mu.pts[0][1] ? 1 : -1;
          p[0] = mu.pts[0][0] + (lat(mu.eticheta, FONT_ET) + 16) / 2 + 5;
          p[1] = mu.pts[0][1] + jos * 16;
        }
        // pe o săgeată lungă, răspunsul stă lângă romb, nu la mijloc, unde o pot tăia săgețile de mesaj
        if (p && !vert && mu.k === 'A' && s && s.fel === 'decizie' && mu.pts.length === 2 && mu.pts[1][0] - mu.pts[0][0] > 160) p[0] = mu.pts[0][0] + 44;
        // pe telefon, răspunsul spre un subproces stă între romb și cutie, nu sub titlul subprocesului
        const spre = (g.N || {})[mu.la];
        if (p && vert && mu.plecare && !mu.mesaj && s && s.fel === 'decizie' && spre && mu.pts.length > 2) { p[0] = (mu.pts[0][0] + spre.x - spre.w / 2) / 2; p[1] = mu.pts[1][1]; }
        if (p) etichete.push({ p, t: mu.eticheta, dif: mu.dif, pts: mu.pts });
      }
    });
    // 2.48.0: pe telefon, două răspunsuri nu se acoperă: al doilea trece pe alt tronson al săgeții lui, unde e liber
    if (vert) {
      const cutia = (p, t) => { const w = lat(t, FONT_ET) + 16; return [p[0] - w / 2, p[1] - 11, p[0] + w / 2, p[1] + 11]; };
      const seAting = (a, b) => a[0] < b[2] + 2 && b[0] < a[2] + 2 && a[1] < b[3] + 2 && b[1] < a[3] + 2;
      const puse = [];
      // întâi cele de pe o săgeată scurtă, fără alt loc; apoi cele care cotesc spre cutia lor; la urmă, cele de pe o
      // săgeată dreaptă și lungă, care se pot muta în lungul ei
      const loc = ({ pts }) => (pts.length > 2 ? 1 : Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) < 110 ? 0 : 2);
      etichete.slice().sort((a, b) => loc(a) - loc(b)).forEach((e) => {
        const liber = (p) => { const c = cutia(p, e.t); return c[0] >= 2 && c[2] <= L.W - 2 && !puse.some((q) => seAting(c, q)) && !g.noduri.some((n) => seAting(c, [n.x - n.w / 2, n.y - n.h / 2 + (n.primulDin ? -24 : 0), n.x + n.w / 2, n.y + n.h / 2])); };
        const lovit = puse.some((q) => seAting(cutia(e.p, e.t), q));
        if (lovit) {
          // nu pe primul tronson, când săgeata cotește: acolo merg mai multe ieșiri la un loc
          const alt = e.pts.slice(1).flatMap((b, i) => { const a = e.pts[i]; return (i === 0 && e.pts.length > 2 ? [] : [0.5, 0.35, 0.65, 0.2, 0.8, 0.12, 0.88]).map((f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }).find(liber);
          if (alt) e.p = alt;
        }
        puse.push(cutia(e.p, e.t));
      });
    }
    (L.unire || []).forEach(([x, y]) => kids.push(E('circle', { class: 'unire', cx: f1(x), cy: f1(y), r: 4 })));
    etichete.forEach(({ p, t, dif }) => { const w = lat(t, FONT_ET) + 16; kids.push(E('g', { class: `et${dif ? ` dif-${dif}` : ''}` }, E('rect', { x: f1(p[0] - w / 2), y: f1(p[1] - 11), width: f1(w), height: 22, rx: 11 }), E('text', { x: f1(p[0]), y: f1(p[1] + 0.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, t))); });
    // nodurile; 2.45.0: titlul unui subproces desfăcut are loc până la cutia de după el, pe același rând
    g.noduri.forEach((n) => {
      if (!n.primulDin) return;
      const x0 = n.x - n.w / 2;
      if (vert) { n.latSub = L.W - x0 - 8; return; }
      // 2.46.0: pe orice rând al benzii (sub un romb, linia lui coboară pe lângă titlu)
      const dupa = g.noduri.filter((x) => x.banda === n.banda && x.sub !== n.sub && x.x - x.w / 2 > x0).map((x) => x.x - x.w / 2);
      n.latSub = dupa.length ? Math.min(...dupa) - x0 - 10 : null;
    });
    g.noduri.forEach((n) => kids.push(nod(n, o, vert, lat, ic)));
    // 2.22.0: obiectele predate, pe săgeți, și predările dintre roluri, pe hotarul benzilor
    if (o.obiecte !== false) { const peste = obiecteSiPredari(L, o, lat); if (peste) kids.push(peste); }
    // locurile dintre cutii, pentru „arătând”: un „+” pe săgeata dintre două cutii
    // eticheta spune locul (36a: toate cele 17 de pe Contractare spuneau „Aici, între cele două”)
    const numeNod = (id) => { const n = (g.N || {})[id]; if (!n) return 'cele două'; return n.fel === 'start' ? 'început' : n.fel === 'decizie' ? `decizia „${n.titlu}”` : `„${n.titlu}”`; };
    // 2.22.0: pe o săgeată care poartă un obiect sau o predare, „+” se mută lângă capătul ei, ca să nu le acopere
    const langaCapat = (l) => {
      const mu = o.obiecte === false ? null : g.muchii.find((x) => x.de === l.de && x.la === l.la);
      if (!mu || !mu.preda || !mu.pts || mu.pts.length < 2 || (!mu.preda.text && mu.pts.length <= 2)) return l;
      // ultimul segment, dacă e destul de lung; altfel cel dinaintea lui (o săgeată care coboară în altă bandă)
      const n = mu.pts.length;
      const lung = (i) => Math.hypot(mu.pts[i][0] - mu.pts[i - 1][0], mu.pts[i][1] - mu.pts[i - 1][1]);
      const i = lung(n - 1) >= 60 ? n - 1 : n >= 3 && lung(n - 2) >= 60 ? n - 2 : -1;
      if (i < 0) return l;
      const [a, z] = [mu.pts[i - 1], mu.pts[i]];
      const t = (lung(i) - 24) / lung(i);
      return { ...l, x: a[0] + (z[0] - a[0]) * t, y: a[1] + (z[1] - a[1]) * t };
    };
    if (o.manere) (L.locuri || []).map(langaCapat).forEach((l, i) => kids.push(E('g', { class: `maner${o.locAles === `${l.de}>${l.la}` ? ' ales' : ''}`, 'data-maner': String(i), tabindex: '0', role: 'button', 'aria-label': `Aici, între ${numeNod(l.de)} și ${numeNod(l.la)}` },
      E('circle', { cx: f1(l.x), cy: f1(l.y), r: 10 }), ic('plus', l.x - 7, l.y - 7, 14))));
    return E('svg', { xmlns: 'http://www.w3.org/2000/svg', class: `sc ${L.orient}${o.arata ? ' arata' : ''}`, viewBox: `0 0 ${f1(L.W)} ${f1(L.H)}`, width: f1(L.W * z), height: f1(L.H * z), role: 'img', 'aria-label': o.model.id === 'flux' ? `Diagrama: ${o.titlu || o.model.titlu}` : `Diagrama procesului ${o.titlu || o.model.titlu}` }, kids);
  }

  // ---------- 4b. Obiectele și predările (2.22.0; metodologia 1.4, §3a; macheta 3A, aleasă de Liviu) ----------
  // Pe săgeata care pleacă dintr-o activitate: cilindrul din carte, cu obiectul predat și starea lui scrise alături.
  // Unde rezultatul trece la alt rol (activitatea următoare e a altui rol, niciunul din afară), pe hotarul dintre benzi:
  // „✓ predare” (criteriul la clic) sau „? predare fără criteriu”. Un clic deschide sertarul (`data-obiect`, `data-predare`).
  function cilindru(x, y, s, cls, act, titlu) {
    const ry = s * 0.36;
    const hh = s * 1.15;
    return E('g', Object.assign({ class: `obiect${cls ? ` ${cls}` : ''}` }, act ? { 'data-obiect': act, tabindex: '0', role: 'button', 'aria-label': titlu } : {}),
      titlu ? E('title', {}, titlu) : null,
      E('path', { class: 'ob-corp', d: `M${f1(x - s)} ${f1(y - hh / 2)} L${f1(x - s)} ${f1(y + hh / 2)} A${f1(s)} ${f1(ry)} 0 0 0 ${f1(x + s)} ${f1(y + hh / 2)} L${f1(x + s)} ${f1(y - hh / 2)}` }),
      E('ellipse', { class: 'ob-cap', cx: f1(x), cy: f1(y - hh / 2), rx: f1(s), ry: f1(ry) }));
  }
  function pilula(x, y, t1, t2, cls, lat) {
    const w = lat(t1, FONT_OB) + (t2 ? lat(` · ${t2}`, '500 12.5px Inter, "Segoe UI", sans-serif') : 0) + 14; // px: geometria diagramei
    return E('g', { class: `ob-et${cls ? ` ${cls}` : ''}` }, E('rect', { x: f1(x), y: f1(y - 11), width: f1(w), height: 22, rx: 11 }),
      E('text', { x: f1(x + 7), y: f1(y + 0.5), 'dominant-baseline': 'central' }, E('tspan', { class: 'o' }, t1), t2 ? E('tspan', { class: 's' }, ` · ${t2}`) : null));
  }
  // 2.44.0: eticheta obiectului de sub cilindru, pe o săgeată dreaptă: numele (cel mult două rânduri), apoi starea
  const FONT_OBS = '500 12.5px Inter, "Segoe UI", sans-serif'; // px: geometria diagramei
  function liniiObiect(lat, t1, t2) {
    const l1 = rupe(lat, t1, FONT_OB, 104, 2);
    const l2 = t2 ? rupe(lat, t2, FONT_OBS, 104, 1) : [];
    const w = Math.max(...l1.map((l) => lat(l, FONT_OB)), ...l2.map((l) => lat(l, FONT_OBS))) + 16;
    return { l1, l2, w, h: (l1.length + l2.length) * 15 + 8 };
  }
  function etichetaObiect(x, y, t1, t2, cls, lat) {
    const L = liniiObiect(lat, t1, t2);
    const linii = [...L.l1.map((t) => ({ t, c: 'o' })), ...L.l2.map((t) => ({ t, c: 's' }))];
    return E('g', { class: `ob-et${cls ? ` ${cls}` : ''}` }, E('rect', { x: f1(x - L.w / 2), y: f1(y), width: f1(L.w), height: f1(L.h), rx: 8 }),
      linii.map((l, i) => E('text', { x: f1(x), y: f1(y + 4 + 7.5 + i * 15), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, E('tspan', { class: l.c }, l.t))));
  }
  const latPredare = (lat) => lat('predare fără criteriu', FONT_ET) + 34;
  function predare(x, y, act, lipsa, lat) {
    const t = lipsa ? 'predare fără criteriu' : 'predare';
    const w = lat(t, FONT_ET) + 34;
    return E('g', { class: `predare${lipsa ? ' lipsa' : ''}`, 'data-predare': act, tabindex: '0', role: 'button', 'aria-label': lipsa ? 'Predarea n-are criteriu' : 'Criteriul de predare' },
      E('rect', { x: f1(x - w / 2), y: f1(y - 11), width: f1(w), height: 22, rx: 11 }),
      E('text', { class: 'semn-p', x: f1(x - w / 2 + 14), y: f1(y + 0.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, lipsa ? '?' : '✓'),
      E('text', { x: f1(x - w / 2 + 26), y: f1(y + 0.5), 'dominant-baseline': 'central' }, t));
  }
  function obiecteSiPredari(L, o, lat) {
    const g = L.g;
    const vert = L.orient === 'vert';
    const A = (o.model && o.model.activitate) || {};
    const afara = new Set(((o.model && o.model.din_afara) || []).map((x) => x.id));
    const k = [];
    g.muchii.forEach((mu) => {
      // 2.43.0: pe săgeata dintre două procese ale fluxului, obiectul predat (dedus de program, contractul 1.23); un clic
      // deschide sertarul lui (`data-obiect` = „flx:<de>><la>”)
      if (mu.obiectFlx && mu.pts && mu.pts.length >= 2) { k.push(...obiectFlx(mu, vert, lat)); return; }
      if (!mu.preda || !mu.pts || mu.dif || mu.pts.length < 2) return;
      const id = mu.preda.act;
      const a = A[id];
      if (!a || a.scos) return;
      const p = a.trimite && a.trimite.obiect ? null : a.predaObiect;
      const urm = g.N[mu.la];
      const laRol = urm && urm.fel === 'activitate' && A[urm.ref] ? A[urm.ref].rol : null;
      const trece = !!laRol && !!a.rol && laRol !== a.rol && !afara.has(laRol) && !afara.has(a.rol);
      if (!p && !trece) return;
      const lipsa = trece && !a.criteriuPredare;
      const cls = p && p.necunoscut ? 'necunoscut' : '';
      const titlu = p ? `${p.titlu}${p.stare ? `, ${p.stare}` : ''}` : '';
      const stare = p ? `${p.stare || ''}${a.maiMulte ? ` +${a.maiMulte}` : ''}`.trim() : '';
      const pts = mu.pts;
      if (vert) {
        const [x0, z] = [pts[0], pts[pts.length - 1]];
        const x = x0[0];
        const y = (x0[1] + z[1]) / 2;
        // sub cutia care trimite stă plicul: predarea merge lângă capătul întoarcerii
        if (a.trimite && trece && pts.length > 3) { const q = pts[pts.length - 2]; k.push(predare(q[0] + 40, q[1] - 34, id, lipsa, lat)); return; }
        // eticheta care ar ieși din ecran se scrie pe două rânduri
        if (p && x + 24 + lat(`${p.titlu} · ${stare}`, FONT_OB) + 14 > L.W) { const e2 = liniiObiect(lat, p.titlu, stare); k.push(cilindru(x, y, 10, cls, id, titlu)); k.push(etichetaObiect(x + 16 + e2.w / 2, y - e2.h / 2, p.titlu, stare, cls, lat)); if (trece) k.push(predare(x - 60, y, id, lipsa, lat)); return; }
        if (p) { k.push(cilindru(x, y - (trece ? 12 : 0), 10, cls, id, titlu)); k.push(pilula(x + 16, y - (trece ? 12 : 0), p.titlu, stare, cls, lat)); }
        if (trece) k.push(predare(x + 16 + latPredare(lat) / 2, y + (p ? 14 : 0), id, lipsa, lat));
        return;
      }
      if (pts.length === 2 && pts[0][0] === pts[1][0]) {
        // drept în sus sau în jos (spre o decizie luată de cineva din afară): cilindrul la mijloc, numele în dreapta
        if (!p) return;
        const y = (pts[0][1] + pts[1][1]) / 2;
        k.push(cilindru(pts[0][0], y, 10, cls, id, titlu));
        k.push(pilula(pts[0][0] + 16, y, p.titlu, stare, cls, lat));
        return;
      }
      if (pts.length === 2) {
        // drept, în aceeași bandă: cilindrul pe săgeată, numele dedesubt
        if (!p) return;
        const x = (pts[0][0] + pts[1][0]) / 2;
        const y = pts[0][1];
        k.push(cilindru(x, y, 10, cls, id, titlu));
        k.push(etichetaObiect(x, y + 16, p.titlu, stare, cls, lat));
        return;
      }
      // o săgeată care coboară sau urcă într-altă bandă: cilindrul pe porțiunea din banda de plecare, predarea pe hotar
      const [a0, b, c] = [pts[0], pts[1], pts[2]];
      const x = b[0];
      const banda = L.benzi.find((bb) => a0[1] >= bb.v0 && a0[1] <= bb.v1);
      const hotar = banda ? (c[1] > b[1] ? banda.v1 : banda.v0) : (b[1] + c[1]) / 2;
      const yc = (b[1] + hotar) / 2;
      // 2.45.0 (regula „obiectul lângă cine îl predă”): pe o întoarcere care pleacă drept pe rândul ei, cilindrul stă
      // imediat după cutia care îl predă, cu numele dedesubt, ca pe o săgeată dreaptă
      const lo = mu.k === 'R' && a0[1] === b[1] ? b[0] - a0[0] : 0;
      const lw = p ? liniiObiect(lat, p.titlu, stare).w : 0;
      if (p && lo >= lw + 24) {
        const xo = a0[0] + Math.max(30, lw / 2 + 10);
        k.push(cilindru(xo, a0[1], 10, cls, id, titlu));
        k.push(etichetaObiect(xo, a0[1] + 16, p.titlu, stare, cls, lat));
      } else if (p) { k.push(cilindru(x, yc, 10, cls, id, titlu)); k.push(pilula(x + 16, yc, p.titlu, stare, cls, lat)); }
      if (trece) k.push(predare(x, hotar, id, lipsa, lat));
    });
    return k.length ? E('g', { class: 'peste' }, k) : null;
  }
  function obiectFlx(mu, vert, lat) {
    const ob = mu.obiectFlx;
    const pts = mu.pts;
    const cls = ob.necunoscut ? 'necunoscut' : '';
    const act = `flx:${ob.de}>${ob.la}`;
    const titlu = `${ob.titlu}${ob.stare ? `, ${ob.stare}` : ''}`;
    const stare = ob.stare || '';
    const cu = (k) => (ob.tip ? [E('g', { class: 'ob-tip', 'data-tip': ob.tip }, k)] : k);
    if (vert || (pts.length === 2 && pts[0][0] === pts[1][0])) {
      const x = pts[0][0];
      // pe telefon, la capătul săgeții, înaintea procesului următor (pe lângă restul ei stau subprocesele)
      const y = vert ? pts[pts.length - 1][1] - K.obiect.vert / 2 : (pts[0][1] + pts[pts.length - 1][1]) / 2;
      return cu([cilindru(x, y, 10, cls, act, titlu), pilula(x + 16, y, ob.titlu, stare, cls, lat)]);
    }
    // pe segmentul cel mai lung: cilindrul pe săgeată, numele dedesubt
    let bi = 1;
    let best = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (l > best) { best = l; bi = i; } }
    const x = (pts[bi][0] + pts[bi - 1][0]) / 2;
    const y = (pts[bi][1] + pts[bi - 1][1]) / 2;
    return cu([cilindru(x, y, 10, cls, act, titlu), etichetaObiect(x, y + 16, ob.titlu, stare, cls, lat)]);
  }

  function nod(n, o, vert, lat, ic) {
    const m = o.model;
    const A = m.activitate || {};
    const x0 = n.x - n.w / 2;
    const y0 = n.y - n.h / 2;
    const x1 = n.x + n.w / 2;
    const a = n.ref ? A[n.ref] : null;
    const sub = n.sub ? (m.subprocese || []).find((s) => s.id === n.sub) : null;
    const fel = n.fel === 'activitate' ? ((a && a.fel_de_lucru) || 'asistat') : n.fel === 'subproces' ? ((A[sub && sub.activitati[0]] || {}).fel_de_lucru || 'asistat') : null;
    const cls = ['nod', `n-${n.fel}`];
    if (fel) cls.push(`fel-${fel}`);
    if (o.ales === n.id) cls.push('ales');
    // diferența (propunerea, „cum a fost”): ce apare, ce dispare, ce se schimbă
    const dif = (o.dif && (o.dif[n.cheie] || (n.fel === 'subproces' && o.dif[`s:${n.sub}`]))) || null;
    if (dif) cls.push(`dif-${dif}`);
    // locul cazului (Zona de lucru): ce s-a făcut, unde e acum, ce s-a sărit
    const laCaz = o.caz ? o.caz.noduri[n.id] || null : null;
    if (laCaz) cls.push(`caz-${laCaz}`);
    const k = [];
    const etRol = (id) => { const r = o.ctx.rol(id); return r ? r.titlu : null; };
    if (n.fel === 'activitate' || n.fel === 'subproces' || n.fel === 'faza') {
      // 2.42.0 (Liviu, 19 dec.): activitatea e un dreptunghi cu colțuri drepte; faza rămâne rotunjită. 2.43.2 (Liviu,
      // 19 dec.: „un dreptunghi ca și activitățile dar cu 2 linii paralele pe laturile din stânga și din dreapta … colțuri
      // drepte”): subprocesul e dreptunghiul activității, cu câte o a doua linie, verticală, lângă laturile din stânga și dreapta
      k.push(E('rect', { class: 'corp', x: f1(x0), y: f1(y0), width: n.w, height: n.h, rx: n.fel === 'faza' ? 12 : 0 }));
      if (n.fel === 'subproces') k.push(E('path', { class: 'corp2', d: `M${f1(x0 + 6)} ${f1(y0)}V${f1(y0 + n.h)}M${f1(x0 + n.w - 6)} ${f1(y0)}V${f1(y0 + n.h)}` }));
      if (n.fel === 'faza') k.push(E('rect', { class: 'corp2 faza2', x: f1(x0 + 4), y: f1(y0 + 4), width: n.w - 8, height: n.h - 8, rx: 9 }));
      // 2.44.0 (Liviu, 20 dec.: „iconul cu o mână de pe ele să nu mai apară, ocupă loc important”): activitatea și
      // subprocesul n-au iconiță; felul lucrului se vede din culoare. Textul stă la mijlocul pătratului.
      let jos = null;
      let josGol = false;
      if (n.fel === 'subproces') { const r = sub && sub.responsabil && o.ctx.rol(sub.responsabil); jos = r ? `răspunde ${r.titulari.join(', ') || r.titlu}` : 'cine răspunde?'; josGol = !r; }
      else if (n.fel === 'faza') jos = `fază · ${n.nr} ${n.nr === 1 ? 'activitate' : 'activități'}`;
      else if (vert) { const r = a && a.rol && etRol(a.rol); jos = r || 'fără rol'; josGol = !r; }
      const lh = 18.5;
      if (n.fel === 'faza') {
        k.push(ic('list-checks', x0 + 13, n.y - 9, 18));
        const linii = rupe(lat, n.titlu, FT, n.w - 52, 2);
        const tot = linii.length * lh + 16;
        k.push(textLinii(linii, x0 + 40, n.y - tot / 2 + (linii.length * lh) / 2, lh, 'tt'));
        k.push(E('text', { class: 'ts', x: f1(x0 + 40), y: f1(n.y + tot / 2 - 7), 'dominant-baseline': 'central' }, scurt(jos, 26)));
      } else {
        const tw = n.w - (n.fel === 'subproces' ? 30 : 18);
        const lj = 15;
        // pe cutiile joase (subprocesele fluxului), rolul pe un rând, ca numele să aibă două
        const josL = jos ? rupe(lat, jos, '400 12.5px Inter, "Segoe UI", sans-serif', tw, n.h >= 100 ? 2 : 1) : []; // px: geometria diagramei
        const maxT = Math.min(4, Math.max(1, Math.floor((n.h - 4 - josL.length * lj - (jos ? 4 : 0)) / lh)));
        const linii = rupe(lat, n.titlu, FT, tw, maxT);
        const tot = linii.length * lh + (jos ? 4 + josL.length * lj : 0);
        const yt = n.y - tot / 2;
        k.push(textLinii(linii, n.x, yt + (linii.length * lh) / 2, lh, 'tt', 'middle'));
        if (jos) k.push(textLinii(josL, n.x, yt + linii.length * lh + 4 + (josL.length * lj) / 2, lj, `ts${josGol ? ' gol' : ''}`, 'middle'));
      }
      if (a && a.asteapta) k.push(E('g', { class: 'asteapta' }, ic('hourglass', x1 - 20, n.y + n.h / 2 - 20, 13)));
    } else if (n.fel === 'decizie') {
      k.push(E('polygon', { class: 'corp', points: `${f1(n.x)},${f1(y0)} ${f1(x1)},${f1(n.y)} ${f1(n.x)},${f1(y0 + n.h)} ${f1(x0)},${f1(n.y)}` }));
      k.push(textLinii(rupe(lat, n.titlu, FD, n.w * 0.6, 3), n.x, n.y, 15.5, 'tt', 'middle'));
    } else if (n.fel === 'primit') {
      // plicul (un mesaj) sau obiectul primit; textul deasupra, ca săgeata care vine de jos să nu treacă prin el
      if (n.obiect) k.push(cilindru(n.x, n.y, 15, '', '', ''));
      else k.push(E('rect', { class: 'plic', x: f1(n.x - 22), y: f1(n.y - 15), width: 44, height: 30, rx: 3 }), E('path', { class: 'plic-clapa', d: `M${f1(n.x - 21)} ${f1(n.y - 13)} L${f1(n.x)} ${f1(n.y + 3)} L${f1(n.x + 21)} ${f1(n.y - 13)}` }));
      const l = rupe(lat, n.titlu, FD, n.w - 4, 2);
      const toate = vert ? [...l.map((t) => [t, 'tt']), [`primește: ${mic(n.cui)}`, 'cine']] : l.map((t) => [t, 'tt']);
      const ye = n.etJos ? n.y + 30 : n.y - 27 - (toate.length - 1) * 16;
      toate.forEach(([t, c], i) => k.push(textLinii([t], n.x, ye + i * 16, 16, c, 'middle')));
    } else if (n.fel === 'start' || n.fel === 'sfarsit' || n.fel === 'pierdut') {
      k.push(E('circle', { class: 'corp', cx: f1(n.x), cy: f1(n.y), r: n.fel === 'start' ? 17 : 15.5 }));
      const cl = n.fel === 'start' ? 'ts' : 'ts tare';
      // 2.50.0: numele deasupra, când un declanșator de pe bandă are săgeata în jos (ca la ce primește cel din afară)
      if (!vert && n.fel === 'start' && n.numeSus) { const l = rupe(lat, n.titlu, FS13, n.w + 18, 2); k.push(textLinii(l, n.x, n.y - 28 - (l.length - 1) * 8, 16, cl, 'middle')); }
      else if (vert && n.fel === 'start') { const l = rupe(lat, n.titlu, FS13, n.w, 2); const t = [...l.map((x) => [x, 'ts tare']), ...(n.cui ? [[`pornește: ${mic(n.cui)}`, 'cine']] : [])]; t.forEach(([x, c], i) => k.push(textLinii([x], n.x, n.y - 28 - (t.length - 1 - i) * 16, 16, c, 'middle'))); }
      else if (vert && n.fel === 'sfarsit') k.push(textLinii(rupe(lat, n.titlu, FS13, n.w / 2 + 40, 2), n.x + 26, n.y, 16, cl));
      else { const l = rupe(lat, n.titlu, FS13, n.fel === 'sfarsit' ? n.w - 24 : n.w + 18, 3); k.push(textLinii(l, n.x, n.y + 30 + (l.length - 1) * 8, 16, cl, 'middle')); }
    } else if (n.fel === 'proces') {
      k.push(E('rect', { class: 'corp', x: f1(x0), y: f1(y0), width: n.w, height: n.h, rx: 12 }));
      k.push(ic('external-link', x0 + 13, n.y - 9, 18));
      k.push(E('text', { class: 'ts', x: f1(x0 + 40), y: f1(n.y - 10), 'dominant-baseline': 'central' }, 'procesul'));
      k.push(E('text', { class: 'tt', x: f1(x0 + 40), y: f1(n.y + 10), 'dominant-baseline': 'central' }, scurt(n.titlu, 18)));
    } else if (n.fel === 'chemat') {
      // 2.49.0: procesul chemat, cu margine groasă, numele lui și cine răspunde de el
      k.push(E('rect', { class: 'corp', x: f1(x0), y: f1(y0), width: n.w, height: n.h, rx: 0 }));
      const linii = rupe(lat, n.titlu, FT, n.w - 18, vert ? 3 : 2);
      const jos = n.raspunde ? `răspunde ${n.raspunde}` : 'cine răspunde?';
      const lh = 18.5;
      const tot = linii.length * lh + 19;
      k.push(textLinii(linii, n.x, n.y - tot / 2 + (linii.length * lh) / 2, lh, 'tt', 'middle'));
      k.push(textLinii(rupe(lat, jos, FS13, n.w - 14, 1), n.x, n.y + tot / 2 - 7, 15, `ts${n.raspunde ? '' : ' gol'}`, 'middle'));
      if (n.sistem) k.push(E('title', {}, `Se lucrează în ${n.sistem.nume}`));
    } else if (n.fel === 'proces-flx') {
      // 2.43.0: procesul pe diagrama fluxului de valoare: cutia lui, cu câte activități are sau „cutie goală”
      const p = n.flx || {};
      if (p.goala) cls.push('goala');
      if (p.eu) cls.push('eu');
      k.push(E('rect', { class: 'corp', x: f1(x0), y: f1(y0), width: n.w, height: n.h, rx: 12 }));
      k.push(ic(p.goala ? 'circle-dashed' : 'workflow', x0 + 13, n.y - 9, 18));
      const jos = p.goala ? 'cutie goală' : p.activitati === 1 ? 'o activitate' : `${p.activitati || 0} activități`;
      const linii = rupe(lat, n.titlu, FT, n.w - 52, vert ? 1 : 2);
      const lh = 18.5;
      const tot = linii.length * lh + 16;
      k.push(textLinii(linii, x0 + 40, n.y - tot / 2 + (linii.length * lh) / 2, lh, 'tt'));
      k.push(E('text', { class: 'ts', x: f1(x0 + 40), y: f1(n.y + tot / 2 - 7), 'dominant-baseline': 'central' }, jos));
    }
    // 2.48.0: pe un subproces sau o fază strânsă din care pleacă ceva în afară (pe telefon, și pe cel care face un gest), un plic mic, în colțul de jos (sus stă „?”)
    if (n.plic) { const romb = n.fel === 'decizie'; const px = romb ? n.x + n.w / 4 : x1 - 4; const py = romb ? n.y + n.h / 4 + 4 : y0 + n.h - 4; k.push(E('g', { class: 'plic-mic' }, E('title', {}, n.plic), E('circle', { cx: f1(px), cy: f1(py), r: 13 }), E('rect', { class: 'plic', x: f1(px - 8), y: f1(py - 5.5), width: 16, height: 11, rx: 1.5 }), E('path', { class: 'plic-clapa', d: `M${f1(px - 8)} ${f1(py - 4.5)} L${f1(px)} ${f1(py + 1.5)} L${f1(px + 8)} ${f1(py - 4.5)}` }))); }
    // semnele: „nou”/„schimbat”/„scos”, „?” (golurile care opresc lucrul și ce a ghicit agentul), observațiile deschise
    const marca = dif ? { fel: { apare: 'nou', dispare: 'scos', schimbat: 'schimbat' }[dif], dif: true } : o.marci && o.marci[n.cheie];
    const G = [...golPe(o.G, n.cheie), ...(n.primulDin ? golPe(o.G, `s:${n.primulDin}`) : [])];
    let dreapta = x1 - 4;
    if (G.length) {
      k.push(E('g', { class: 'gol-semn', 'data-gol': n.cheie }, E('circle', { cx: f1(x1 - 4), cy: f1(y0 + 2), r: 12 }), E('text', { x: f1(x1 - 4), y: f1(y0 + 2.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, '?')));
      dreapta = x1 - 22;
    }
    if (marca) {
      const w = lat(marca.fel, '650 11.5px Inter') + 16; // px: geometria diagramei
      k.push(E('g', { class: `pastila ${marca.fel}`, ...(marca.dif ? {} : { 'data-marca': n.cheie }) }, E('rect', { x: f1(dreapta - w), y: f1(y0 - 9), width: f1(w), height: 20, rx: 10 }), E('text', { x: f1(dreapta - w / 2), y: f1(y0 + 1.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, marca.fel)));
    }
    const nObs = n.fel === 'activitate' ? (o.obs && o.obs[n.ref]) || 0 : 0;
    if (nObs) k.push(E('g', { class: 'obs-semn', 'data-obs': n.ref }, E('circle', { cx: f1(x0 + 2), cy: f1(y0 + 2), r: 11 }), E('text', { x: f1(x0 + 2), y: f1(y0 + 2.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, String(nObs))));
    const cutie = ['activitate', 'subproces', 'faza', 'pierdut', 'proces', 'chemat'].includes(n.fel);
    if (laCaz === 'gata' && cutie) k.push(E('g', { class: 'facut' }, E('circle', { cx: f1(x0 + 2), cy: f1(y0 + 2), r: 11 }), ic('check', x0 - 5, y0 - 5, 14)));
    if (laCaz === 'acum') {
      const t = n.fel === 'chemat' ? 'cazul așteaptă aici' : 'aici e cazul';
      const w = lat(t, '700 11.5px Inter') + 16; // px: geometria diagramei
      const xa = cutie ? x0 + 8 : n.x - w / 2;
      const ya = cutie ? y0 - 22 : n.y - 17 - 26;
      k.push(E('g', { class: 'aici' }, E('rect', { x: f1(xa), y: f1(ya), width: f1(w), height: 20, rx: 10 }), E('text', { x: f1(xa + w / 2), y: f1(ya + 10.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, t)));
    }
    if (n.primulDin) {
      const rs = sub && sub.responsabil && o.ctx.rol(sub.responsabil);
      const titluSub = (sub && (sub.titlu || sub.cand)) || n.sub;
      const plin = `${titluSub} · ${rs ? `răspunde ${rs.titulari.join(', ') || rs.titlu}` : 'cine răspunde?'}`;
      const FSUB = '600 12px Inter'; // px: geometria diagramei
      // 2.45.0: titlul nu trece de subprocesul lui (pe acolo trec săgețile vecinilor); ce nu încape se vede la trecerea mouse-ului
      const t = n.latSub && lat(plin, FSUB) + 28 > n.latSub ? rupe(lat, titluSub, FSUB, n.latSub - 28, 1)[0] : plin;
      const w = lat(t, FSUB) + 28;
      const ys = y0 - (laCaz === 'acum' ? 46 : marca || G.length ? 36 : 25);
      k.push(E('g', { class: 'eticheta-sub', 'data-sub': n.primulDin, tabindex: '0', role: 'button', 'aria-label': `Strânge subprocesul ${plin}` }, t !== plin ? E('title', {}, plin) : null, E('rect', { x: f1(x0), y: f1(ys), width: f1(w), height: 20, rx: 10 }), ic('chevron-down', x0 + 6, ys + 3, 14), E('text', { x: f1(x0 + 22), y: f1(ys + 10.5), 'dominant-baseline': 'central' }, t)));
    }
    if (n.fel === 'proces-flx') return E('g', Object.assign({ class: cls.join(' '), 'data-nod': n.id, tabindex: '0', role: 'button', 'aria-label': etichetaFlx(n) }, n.flx && n.flx.tip ? { 'data-tip': n.flx.tip } : {}), k, semneFlx(n, x0, y0, x1, lat, o));
    return E('g', { class: cls.join(' '), 'data-nod': n.id, tabindex: '0', role: 'button', 'aria-label': n.titlu }, k);
  }
  // 2.43.0 (din desenul fluxului de până acum, 2.37.0–2.41.0): pe colțurile procesului, „!” (modelul spune altceva,
  // explicația la trecere), „în probă”, câte cazuri are o cutie goală și litera omului de la calculator („Ești aici”).
  const FONT_PAST = '650 11.5px Inter, "Segoe UI", sans-serif'; // px: geometria diagramei
  const nrCaz = (n) => (n === 1 ? 'un caz' : `${n}${n % 100 === 0 || n % 100 >= 20 ? ' de' : ''} cazuri`);
  function etichetaFlx(n) {
    const p = n.flx || {};
    return `${n.titlu}${p.eu ? ', ești aici' : ''}${p.goala && p.cazuri > 0 ? `, ${p.cazuri === 1 ? 'un caz deschis' : `${nrCaz(p.cazuri)} deschise`}` : ''}`;
  }
  function semneFlx(n, x0, y0, x1, lat, o) {
    const p = n.flx || {};
    const k = [];
    let dreapta = x1 - 4;
    if (p.marca) {
      k.push(E('g', { class: 'gol-semn marca', 'data-marca': n.proces, tabindex: '0', role: 'button', 'aria-label': 'Ce spune modelul', 'data-tip': p.marca },
        E('circle', { cx: f1(dreapta), cy: f1(y0 + 2), r: 11 }), E('text', { x: f1(dreapta), y: f1(y0 + 2.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, '!')));
      dreapta -= 20;
    }
    const pastila = (cls, t, tip) => {
      const w = lat(t, FONT_PAST) + 16;
      k.push(E('g', { class: `pastila ${cls}`, 'data-tip': tip }, E('rect', { x: f1(dreapta - w), y: f1(y0 - 9), width: f1(w), height: 20, rx: 10 }), E('text', { x: f1(dreapta - w / 2), y: f1(y0 + 1.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, t)));
      dreapta -= w + 6;
    };
    if (p.proba) pastila('proba', 'în probă', 'Procesul e în probă: scris, dar încă nefolosit pe cazuri adevărate.');
    // 2.41.0 (contractul 1.26): pe cutia goală, câte cazuri deschise are (cazurile ei se lucrează cu taskuri)
    if (p.goala && p.cazuri > 0) pastila('cazuri-flx', nrCaz(p.cazuri), `${p.cazuri === 1 ? 'Un caz deschis' : `${nrCaz(p.cazuri)} deschise`}. Procesul nu are încă activități: cazurile lui se lucrează cu taskuri.`);
    if (p.eu && o.litera) k.push(E('g', { class: 'eu-semn' }, E('circle', { cx: f1(x0 + 2), cy: f1(y0 + 2), r: 11 }), E('text', { x: f1(x0 + 2), y: f1(y0 + 2.5), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, o.litera)));
    return k;
  }

  // Stilul desenului (din machetă), cu variabilele temei: pe pagină, culorile temei de acum (lumină sau întuneric); la
  // scoaterea ca imagine, paleta luminoasă (`CULORI`), pe fond alb, ca imaginea să arate la fel oricui.
  // Literele sunt în unitățile diagramei (SVG cu viewBox): cresc cu toată diagrama, nu singure (contractul 1.10).
  const STIL = `
.sc { font-family: Inter, "Segoe UI", system-ui, sans-serif; }
.sc .banda { fill: var(--foaie); } .sc .banda.alt { fill: var(--fond); } .sc .banda.afara { fill: var(--zona); }
.sc .hotar { stroke: var(--linie); stroke-width: 1; }
.sc .cap-fond { fill: var(--zona); } .sc .cap-fond.afara { fill: var(--zona-tare); }
.sc .t1 { font-size: 15px; font-weight: 650; fill: var(--text); } .sc .t2 { font-size: 13.5px; fill: var(--text2); } .sc .t3 { font-size: 13px; font-weight: 550; fill: var(--agent); } /* px: în diagramă */
.sc .m { fill: none; stroke: var(--sageata); stroke-width: 1.6; stroke-linejoin: round; } .sc .m.punctat { stroke-dasharray: 5 4; }
.sc .vf { fill: var(--sageata); } .sc .unire { fill: var(--sageata); }
.sc .nod { cursor: pointer; outline: none; }
.sc .corp { fill: var(--foaie); stroke: var(--linie-tare); stroke-width: 1.3; } .sc .corp2 { fill: none; stroke: var(--linie-tare); stroke-width: 1.2; }
.sc .fel-asistat .corp { fill: var(--asistat-fond); stroke: var(--asistat-linie); } .sc .fel-asistat .corp2 { stroke: var(--asistat-linie); }
.sc .fel-autonom .corp { fill: var(--agent-fond); stroke: var(--agent-linie); } .sc .fel-autonom .corp2 { stroke: var(--agent-linie); }
.sc .n-faza .corp { fill: var(--zona); stroke: var(--text2); stroke-width: 1.4; } .sc .faza2 { stroke: var(--text2); stroke-dasharray: 4 3; }
.sc .ic { color: var(--sters); } .sc .fel-asistat .ic { color: var(--asistat); } .sc .fel-autonom .ic { color: var(--agent); }
.sc .tt { font-size: 15px; font-weight: 600; fill: var(--text); } /* px: în diagramă */
.sc .ts { font-size: 12.5px; fill: var(--sters); } .sc .ts.gol { fill: var(--atentie); font-weight: 600; } /* px: în diagramă */
.sc .n-decizie .corp { fill: var(--foaie); stroke: var(--text2); stroke-width: 1.4; } .sc .n-decizie .tt { font-size: 13px; } /* px: în diagramă */
.sc .n-start .corp { fill: var(--accent-fond); stroke: var(--accent); stroke-width: 2; }
.sc .n-sfarsit .corp { fill: var(--foaie); stroke: var(--text); stroke-width: 3; } .sc .miez { fill: var(--text); }
.sc .n-start .ts, .sc .n-sfarsit .ts { font-size: 13px; fill: var(--text2); } .sc .n-sfarsit .ts.tare { font-weight: 650; fill: var(--text); } /* px: în diagramă */
.sc .n-pierdut .corp { fill: var(--rau-fond); stroke: var(--rau-linie); } .sc .n-pierdut .tt { fill: var(--rau); font-size: 13.5px; } /* px: în diagramă */
.sc .n-chemat .corp { fill: var(--foaie); stroke: var(--text2); stroke-width: 3.6; } /* px: în diagramă */
.sc .n-proces .corp { fill: var(--foaie); stroke: var(--text2); stroke-width: 1.4; stroke-dasharray: 6 3; } .sc .n-proces .ic { color: var(--accent); }
.sc .nod:hover .corp, .sc .nod:focus-visible .corp { stroke: var(--accent); }
.sc .nod.ales .corp { stroke: var(--accent); stroke-width: 2.8; }
.sc .pastila { cursor: pointer; } .sc .pastila rect { fill: var(--bun); } .sc .pastila.schimbat rect { fill: var(--atentie-semn); }
.sc .pastila text { font-size: 11.5px; font-weight: 650; fill: var(--pe-semn); } /* px: în diagramă */
.sc .gol-semn { cursor: pointer; } .sc .gol-semn circle { fill: var(--atentie-semn); stroke: var(--foaie); stroke-width: 2; } .sc .gol-semn text { font-size: 13px; font-weight: 750; fill: var(--pe-semn); } /* px: în diagramă */
.sc .obs-semn { cursor: pointer; } .sc .obs-semn circle { fill: var(--rau); stroke: var(--foaie); stroke-width: 2; } .sc .obs-semn text { font-size: 11.5px; font-weight: 700; fill: var(--pe-semn); } /* px: în diagramă */
.sc .et rect { fill: var(--foaie); stroke: var(--linie-tare); } .sc .et text { font-size: 12px; font-weight: 600; fill: var(--text2); } /* px: în diagramă */
.sc .eticheta-sub { cursor: pointer; } .sc .eticheta-sub rect { fill: var(--text2); } .sc .eticheta-sub text { font-size: 12px; font-weight: 600; fill: var(--foaie); } .sc .eticheta-sub .ic { color: var(--foaie); } /* px: în diagramă */
.sc .faza-acolada { cursor: pointer; } .sc .acolada { fill: none; stroke: var(--text2); stroke-width: 1.4; }
.sc .faza-et { fill: var(--zona-tare); stroke: var(--linie-tare); } .sc .faza-t { font-size: 12.5px; font-weight: 650; fill: var(--text); } .sc .faza-acolada .ic { color: var(--text2); } /* px: în diagramă */
.sc .asteapta .ic { color: var(--sters); }
.sc .vf.bun { fill: var(--bun); } .sc .vf.rau { fill: var(--rau); }
.sc .m.dif-apare { stroke: var(--bun); stroke-width: 2.4; } .sc .m.dif-dispare { stroke: var(--rau); stroke-dasharray: 6 4; stroke-width: 1.8; }
.sc .m.ales { stroke: var(--accent); stroke-width: 3; }
.sc .m-loc { fill: none; stroke: transparent; stroke-width: 14; cursor: pointer; pointer-events: stroke; } .sc .m-loc:hover { stroke: var(--accent-fond); }
.sc .nod.dif-apare .corp { stroke: var(--bun); stroke-width: 2.8; } .sc .nod.dif-schimbat .corp { stroke: var(--atentie-semn); stroke-width: 2.6; }
.sc .nod.dif-dispare { opacity: .75; } .sc .nod.dif-dispare .corp { stroke: var(--rau); stroke-dasharray: 6 4; fill: var(--foaie); } .sc .nod.dif-dispare .tt { text-decoration: line-through; fill: var(--sters); }
.sc .pastila.scos rect { fill: var(--rau); }
.sc .et.dif-apare rect { stroke: var(--bun); } .sc .et.dif-apare text { fill: var(--bun); } .sc .et.dif-dispare text { fill: var(--rau); text-decoration: line-through; }
.sc .maner { cursor: pointer; opacity: .55; } .sc .maner circle { fill: var(--foaie); stroke: var(--accent); stroke-width: 1.6; } .sc .maner .ic { color: var(--accent); }
.sc .maner:hover, .sc .maner:focus-visible, .sc .maner.ales { opacity: 1; } .sc .maner.ales circle { fill: var(--accent); } .sc .maner.ales .ic { color: var(--foaie); }
.sc .m.parcurs { stroke: var(--bun); stroke-width: 3; }
.sc .nod.caz-gata .corp { stroke: var(--bun); stroke-width: 2.2; }
.sc .nod.caz-acum .corp { stroke: var(--atentie-semn); stroke-width: 3.2; }
.sc .nod.caz-sarit { opacity: .5; }
.sc .facut circle { fill: var(--bun); stroke: var(--foaie); stroke-width: 2; } .sc .facut .ic { color: var(--pe-semn); }
.sc .aici rect { fill: var(--atentie-semn); } .sc .aici text { font-size: 11.5px; font-weight: 700; fill: var(--pe-semn); } /* px: în diagramă */
.sc .obiect { cursor: pointer; outline: none; } .sc .obiect .ob-corp { fill: var(--nuanta-4); stroke: var(--nuanta-4t); stroke-width: 1.5; } .sc .obiect .ob-cap { fill: var(--foaie); stroke: var(--nuanta-4t); stroke-width: 1.5; }
.sc .obiect.necunoscut .ob-corp { fill: var(--atentie-fond); stroke: var(--atentie-semn); stroke-dasharray: 3 2; } .sc .obiect.necunoscut .ob-cap { stroke: var(--atentie-semn); }
.sc .obiect:hover .ob-corp, .sc .obiect:focus-visible .ob-corp { stroke: var(--accent); stroke-width: 2.2; }
.sc .ob-et { pointer-events: none; } .sc .ob-et rect { fill: var(--foaie); stroke: var(--linie); } .sc .ob-et text { font-size: 12.5px; fill: var(--text2); } .sc .ob-et .o { font-weight: 650; fill: var(--text); } /* px: în diagramă */
.sc .ob-et.necunoscut rect { stroke: var(--atentie-semn); stroke-dasharray: 3 2; } .sc .ob-et.necunoscut .s { fill: var(--atentie); font-weight: 650; }
.sc .predare { cursor: pointer; outline: none; } .sc .predare rect { fill: var(--accent-fond); stroke: var(--accent-linie); } .sc .predare text { font-size: 12px; font-weight: 650; fill: var(--accent); } /* px: în diagramă */
.sc .predare .semn-p { font-weight: 800; }
.sc .predare.lipsa rect { fill: var(--atentie-semn); stroke: var(--foaie); stroke-width: 2; } .sc .predare.lipsa text { fill: var(--pe-semn); }
.sc .predare:hover rect, .sc .predare:focus-visible rect { stroke: var(--accent); stroke-width: 2; }
.sc .n-proces-flx .ic { color: var(--sters); }
.sc .n-proces-flx.goala .corp { fill: var(--zona); stroke: var(--linie-tare); stroke-dasharray: 6 4; } .sc .n-proces-flx.goala .tt { fill: var(--text2); } .sc .n-proces-flx.goala .ts { font-style: italic; }
.sc .n-proces-flx.eu .corp { stroke: var(--accent); stroke-width: 2.2; } .sc .n-proces-flx.eu .ic { color: var(--accent); }
.sc .eu-semn circle { fill: var(--accent-plin); stroke: var(--foaie); stroke-width: 2; } .sc .eu-semn text { font-size: 11.5px; font-weight: 700; fill: var(--pe-accent); } /* px: în diagramă */
.sc .pastila.proba rect { fill: var(--zona-tare); stroke: var(--linie-tare); } .sc .pastila.proba text { fill: var(--text2); }
.sc .pastila.cazuri-flx { cursor: inherit; } .sc .pastila.cazuri-flx rect { fill: var(--accent-fond); stroke: var(--accent-linie); } .sc .pastila.cazuri-flx text { fill: var(--accent); }
.sc .marca { outline: none; } .sc .marca:focus-visible circle, .sc .marca:hover circle { stroke: var(--text); }
.sc .n-proces-flx .corp { fill: var(--foaie); stroke: var(--text2); stroke-width: 1.4; }
.sc .m.mesaj { stroke: var(--nuanta-4t); stroke-dasharray: 6 5; stroke-width: 1.8; } .sc .vf.mesaj { fill: var(--nuanta-4t); }
.sc .m.mesaj.parcurs { stroke: var(--bun); stroke-width: 3; } .sc .m.mesaj.dif-apare { stroke: var(--bun); } .sc .m.mesaj.dif-dispare { stroke: var(--rau); }
.sc .plic { fill: var(--nuanta-4); stroke: var(--nuanta-4t); stroke-width: 1.6; } .sc .plic-clapa { fill: none; stroke: var(--nuanta-4t); stroke-width: 1.6; stroke-linejoin: round; }
.sc .plic-mic circle { fill: var(--foaie); stroke: var(--nuanta-4t); stroke-width: 1.4; }
.sc .n-primit .tt { font-size: 13px; } .sc .cine { font-size: 12px; font-weight: 600; fill: var(--nuanta-4t); } /* px: în diagramă */
.sc .n-sfarsit .corp { stroke: var(--accent); stroke-width: 5; } .sc .n-pierdut .corp { fill: var(--foaie); stroke: var(--rau); stroke-width: 5; }
.sc .n-pierdut .ts { font-size: 13px; font-weight: 650; fill: var(--rau); } .sc .n-start .ts.tare { font-weight: 650; fill: var(--text); } /* px: în diagramă */
`;
  const CULORI = {
    fond: '#f6f6f2', foaie: '#ffffff', zona: '#f0f0ea', 'zona-tare': '#e7e7e0', text: '#191d1b', text2: '#3d4541', sters: '#636b67', linie: '#e4e4dd', 'linie-tare': '#d0d1c8',
    accent: '#17654f', 'accent-fond': '#e4f1eb', 'accent-linie': '#b9dccb', asistat: '#17654f', 'asistat-fond': '#e4f1eb', 'asistat-linie': '#b9dccb', atentie: '#925400', 'atentie-semn': '#c27a10', bun: '#1d6b40', rau: '#b23a30', 'rau-fond': '#fbecea', 'rau-linie': '#efc6c1',
    agent: '#6646ad', 'agent-fond': '#f0ebfa', 'agent-linie': '#d5c9f0', sageata: '#7d8681', 'pe-semn': '#ffffff',
    'nuanta-4': '#ebf3f4', 'nuanta-4t': '#2f6a72', 'atentie-fond': '#fcf0db', 'accent-plin': '#17654f', 'pe-accent': '#ffffff',
  };
  const stilDeScos = () => STIL.replace(/var\(--([a-z0-9-]+)\)/g, (_, v) => CULORI[v] || '#000000');

  // ---------- 5. Arborele, ca text SVG și ca amprentă ----------

  const escXml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function text(nodul) {
    if (typeof nodul === 'string') return escXml(nodul);
    const a = Object.keys(nodul.a).map((k) => ` ${k}="${escXml(nodul.a[k])}"`).join('');
    return `<${nodul.t}${a}>${nodul.k.map(text).join('')}</${nodul.t}>`;
  }
  function amprenta(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(16); }

  // ---------- 6. Harta proceselor: așezată și desenată cu aceleași funcții ----------
  // Procesele unui macroproces sunt cutiile, într-o singură bandă; o trimitere (sfârșitul cu „proces”, o ieșire spre
  // alt proces) e săgeata dintre ele. Fără început și sfârșit: harta nu e un proces. Întoarce { g, model }.
  function hartaGraf(idx, procese, titlu) {
    const A = {};
    const ids = procese.map((p) => p.id);
    const trimite = {};
    procese.forEach((p) => {
      const rez = (p.campuri.sfarsituri || []).find((s) => s.fel === 'rezultat');
      const spre = [rez && rez.proces, ...idx.copii(p.cheie, 'activitate').flatMap((a) => iesiriFinale(a.campuri.decizie).map((e) => e.proces))].filter(Boolean).map(idDin);
      trimite[p.id] = [...new Set(spre)].filter((x) => x !== p.id);
      A[p.id] = { titlu: p.titlu, rol: null, fel_de_lucru: 'asistat', iconita: 'workflow', cheie: p.cheie };
    });
    // ordinea: întâi cele la care nu trimite nimeni, apoi, după fiecare, cele la care trimite (lanțul stă alăturat)
    const ordonate = [];
    const pune = (id) => { if (ordonate.includes(id) || !ids.includes(id)) return; ordonate.push(id); trimite[id].forEach(pune); };
    ids.filter((id) => !ids.some((x) => trimite[x].includes(id))).forEach(pune);
    ids.forEach(pune);
    const N = {};
    const noduri = ordonate.map((id) => (N[`a:${id}`] = { id: `a:${id}`, cheie: `a:${id}`, fel: 'activitate', ref: id, banda: 'tot', titlu: A[id].titlu, principal: true, proces: id }));
    const muchii = [];
    ordonate.forEach((id, i) => trimite[id].filter((x) => ordonate.includes(x)).forEach((x) => {
      const j = ordonate.indexOf(x);
      muchii.push({ de: `a:${id}`, la: `a:${x}`, principal: j === i + 1, plecare: j !== i + 1 });
    }));
    const g = { noduri, muchii, ramuri: [], jos: [], P: noduri.map((n) => n.id), benzi: [{ id: 'tot', titlu: '' }], N, faze: [] };
    return { g, model: { id: 'harta', titlu, activitati: ordonate, subprocese: [], sfarsituri: [], faze: [], din_afara: [], activitate: A, goluri: [] } };
  }

  // ---------- 7. Fluxul de valoare al unui macroproces (2.43.0; hotărârea lui Liviu, 19 dec.: „asemănătoare cu cea pentru procese”) ----------
  // Același motor ca diagrama procesului (`aseaza`, `deseneaza`), cu un graf făcut din flux. Două benzi: „Procese”, în
  // ordinea scrisă de om (`procese:` în macroproces), și „Subprocese”, fiecare sub procesul lui, legat de el ca un arbore.
  // Pe săgeata dintre două procese, cilindrul cu obiectul predat, doar unde l-a dedus programul (contractul 1.23). Un romb
  // apare singur, după un proces care trimite cazuri spre două sau mai multe procese (sfârșiturile cu „proces” și ieșirile
  // deciziilor): ramura spre procesul următor merge mai departe, spre un alt proces al fluxului e o săgeată până la el,
  // spre unul din afara fluxului, cutia „procesul …” sub romb. Nimic nu se scrie în plus în model.
  // `cfg`: { titlu, procese: [{ id, titlu, goala, activitati, proba, eu, marca, cazuri, tip }], predari: [{ de, la, titlu,
  // stare, necunoscut, tip }] }; `opt.unSir`: pe telefon, o singură bandă, cu subprocesele după procesul lor.
  function fluxGraf(idx, cfg, opt = {}) {
    const unSir = !!opt.unSir;
    const ctx = contextDin(idx);
    const noduri = [];
    const muchii = [];
    const jos = [];
    const sub = [];
    const ramuri = [];
    const P = [];
    const N = {};
    const A = {};
    const subprocese = [];
    const nod = (n) => { noduri.push(n); N[n.id] = n; return n; };
    const bP = unSir ? 'tot' : 'procese';
    const bS = unSir ? 'tot' : 'subprocese';
    // unde trimite cazul un proces: sfârșiturile cu proces și ieșirile deciziilor spre alt proces, cu numele lor
    const trimiteri = (el) => {
      const r = [];
      (el.campuri.sfarsituri || []).forEach((s) => { if (s.proces) r.push({ proces: idDin(s.proces), eticheta: s.titlu, de: null }); });
      idx.copii(el.cheie, 'activitate').forEach((a) => {
        const d = a.campuri.decizie;
        iesiriFinale(d).forEach((e) => { if (e.proces) r.push({ proces: idDin(e.proces), eticheta: e.eticheta, de: a.cheie, intrebare: d.intrebare }); });
      });
      const vazute = new Set();
      return r.filter((x) => x.proces && x.proces !== el.id && !vazute.has(x.proces) && vazute.add(x.proces));
    };
    cfg.procese.forEach((p) => {
      const pid = `p:${p.id}`;
      nod({ id: pid, cheie: pid, fel: 'proces-flx', proces: p.id, banda: bP, titlu: p.titlu, principal: true, flx: p });
      P.push(pid);
      const el = idx.element(`proces:${p.id}`);
      if (!el) return;
      const t = trimiteri(el);
      if (t.length >= 2) {
        const dinAceeasi = t.every((x) => x.de && x.de === t[0].de);
        nod({ id: `d:${p.id}`, cheie: `d:${p.id}`, fel: 'decizie', proces: p.id, banda: bP, titlu: (dinAceeasi && t[0].intrebare) || 'Unde merge cazul?', principal: true, iesiri: t });
        P.push(`d:${p.id}`);
      }
      const items = idx.copii(el.cheie, 'subproces').map((s) => {
        const sid = idDin(s.cheie);
        const cheie = `${p.id}/${sid}`;
        const acts = idx.copii(s.cheie, 'activitate');
        // felul de lucru al subprocesului e al primei lui activități, ca pe diagrama procesului
        A[`sub:${cheie}`] = { titlu: s.titlu, fel_de_lucru: acts[0] ? acts[0].campuri.felDeLucru : null };
        subprocese.push({ id: cheie, titlu: s.titlu !== sid ? s.titlu : null, cand: s.campuri.cand, responsabil: /^rol:/.test(String(s.responsabil)) ? s.responsabil.slice(4) : null, activitati: [`sub:${cheie}`] });
        const n = nod({ id: `s:${cheie}`, cheie: `s:${cheie}`, fel: 'subproces', sub: cheie, proces: p.id, subproces: sid, banda: bS, titlu: s.titlu !== sid ? s.titlu : s.campuri.cand || sid, dreapta: !unSir, dim: unSir ? [178, 60] : [164, 62] });
        muchii.push({ de: pid, la: n.id, fel: 'T' });
        return n.id;
      });
      if (!items.length) return;
      if (unSir) ramuri.push({ id: `sub:${p.id}`, dep: pid, items, tinta: null, inline: true });
      else items.forEach((id) => sub.push({ id, dep: pid }));
    });
    // șirul fluxului; după un romb, ramura spre procesul următor își poartă numele
    for (let i = 0; i < P.length - 1; i++) {
      const de = P[i];
      const x = de.startsWith('d:') ? N[de].iesiri.find((y) => `p:${y.proces}` === P[i + 1]) : null;
      muchii.push({ de, la: P[i + 1], eticheta: x ? x.eticheta : null, principal: true });
    }
    // celelalte ramuri ale rombului
    noduri.filter((n) => n.fel === 'decizie').forEach((d) => {
      const urm = P[P.indexOf(d.id) + 1];
      d.iesiri.forEach((x) => {
        const tinta = `p:${x.proces}`;
        if (tinta === urm) return;
        if (N[tinta]) { muchii.push({ de: d.id, la: tinta, eticheta: x.eticheta, plecare: true }); return; }
        const nid = `pa:${x.proces}@${d.proces}`;
        nod({ id: nid, cheie: nid, fel: 'proces', proces: x.proces, banda: bP, titlu: ctx.proces(x.proces) });
        jos.push({ id: nid, dep: d.id });
        muchii.push({ de: d.id, la: nid, eticheta: x.eticheta, fel: 'V' });
      });
    });
    // obiectul predat: pe săgeata care pleacă din proces (la un romb, pe cea spre el)
    (cfg.predari || []).forEach((x) => {
      const mu = muchii.find((y) => y.principal && y.de === `p:${x.de}`);
      if (!mu) return;
      mu.obiectFlx = { de: x.de, la: x.la, titlu: x.titlu, stare: x.stare || null, necunoscut: !!x.necunoscut, tip: x.tip || null };
      mu.preda = { act: null, text: `${x.titlu}${x.stare ? ` · ${x.stare}` : ''}`, t1: x.titlu, t2: x.stare || '' };
    });
    const benzi = unSir ? [{ id: 'tot', titlu: '' }]
      : [{ id: 'procese', titlu: 'Procese', cine: 'în ordinea fluxului' }, ...(sub.length ? [{ id: 'subprocese', titlu: 'Subprocese', cine: 'sub procesul lor', strans: true }] : [])];
    const g = { noduri, muchii, ramuri, jos, sub, P, benzi, N, faze: [] };
    return { g, model: { id: 'flux', titlu: cfg.titlu || 'Fluxul de valoare', activitati: [], subprocese, sfarsituri: [], faze: [], din_afara: [], activitate: A, goluri: [] } };
  }

  // ---------- 6. Gesturile (2.42.0): unde intră o activitate adăugată la un „+” și pe ce bandă cade una trasă ----------

  // Locul „+” dintre `de` și `la`, în forma gestului: { sub: id subproces | null, dupa: id activitate | null }; null unde
  // nu se poate adăuga cu mouse-ul (lângă o fază strânsă, un subproces strâns, un sfârșit) și se spune vorbind.
  function loculAdaugarii(g, de, la) {
    const a = g.N[de];
    const b = g.N[la];
    if (!a || !b) return null;
    const sub = (n) => ((n.fel === 'activitate' || n.fel === 'decizie') && n.sub ? n.sub : null);
    if (sub(b) && sub(a) !== sub(b)) return { sub: sub(b), dupa: null };
    if (sub(a)) return { sub: sub(a), dupa: a.ref };
    const mu = g.muchii.find((x) => x.de === de && x.la === la);
    if (!mu || !mu.principal) return null;
    if (a.fel === 'start') return { sub: null, dupa: null };
    if (a.fel === 'activitate' || a.fel === 'decizie') return { sub: null, dupa: a.ref };
    // 2.48.0: între ce a primit cel din afară și sfârșitul cu rezultat: după activitatea care a trimis
    if (a.fel === 'primit') return { sub: null, dupa: a.sursa };
    return null;
  }

  // Banda de sub punctul `y` (în unitățile diagramei, de-a curmezișul, pe orizontală), sau null.
  const bandaLa = (L, y) => (L.orient === 'oriz' ? L.benzi.find((b) => y >= b.v0 && y <= b.v1) || null : null);

  // Ordinea benzilor rolurilor pe care o vede omul (id-urile rolurilor, fără cei din afară), de trimis cu gestul.
  const benzileVazute = (L) => L.benzi.filter((b) => b.rol && b.rol !== '?').map((b) => b.rol);

  return { iesiriFinale, deciziile, modelDin, contextDin, grafDin, aseaza, deseneaza, text, amprenta, estimare, rupe, hartaGraf, golPe, STIL, CULORI, stilDeScos, DIM, K, diferenta, grafCuDif, cazPeGraf, loculCazului, cilindru, fluxGraf, loculAdaugarii, bandaLa, benzileVazute };
}));
