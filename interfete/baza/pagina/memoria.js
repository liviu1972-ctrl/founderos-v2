// Memoria agentului în aplicație (2.11.0, contractul 1.12; memoria-agentilor.md §9; macheta aleasă de Liviu pe 24 nov.,
// varianta B, `lucru/machete/f-memoria-agentului-b.html`). Pe pagina agentului, rândul „Ce știe” rămâne scurt: rezumatul,
// ce a reținut ultima noapte și „Vezi tot ce știe <agentul>”. Memoria are pagina ei, cu drum înapoi, aceeași la orice
// agent: șase rânduri închise, mereu în aceeași ordine („Învățat de curând”, „Pe de rost”, „Temele caietului”, „Despre
// tine” sau „Despre organizație”, „Cărțile și semnele”, „Istoricul”). O notă e un rând, cu trei semne (proveniența, de
// câte ori a fost întărită, ziua); la apăsare se desface pe loc: din ce discuție vine, cu vorbele omului, drumul ei și ce
// a înlocuit. Pagina nu scrie nimic în memorie: „Nu e așa” deschide discuția cu agentul, cu nota citată.
// Datele: rezumatul vine din instantaneu (`campuri.memorie`); memoria întreagă, la cerere, din `GET /server/memorie`,
// iar istoricul abia când i se deschide rândul sau se caută în el. Nimic nu se ține în browser.
(function (radacina) {
  'use strict';

  radacina.PaginaMemoriei = function (P, A) {
    const { h, ic, cere, stare, L } = P;
    const LM = radacina.LogicaMemoriei;
    const LC = radacina.LaCerere(P);
    // ce e deschis și cum e ordonat, doar cât omul stă pe pagină
    const ui = { note: new Set(), ordine: {}, deduse: new Set(), nuEAsa: null };
    window.addEventListener('hashchange', () => { ui.note.clear(); ui.nuEAsa = null; });
    const mem = {};
    const ist = {};

    // ---------- cuvintele agentului ----------

    const azi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const zi = (d) => LM.zi(d, azi());
    function cine(r) {
      const nume = r.campuri.personaj || r.titlu;
      const prenume = String(nume).split(/\s+/)[0];
      const fem = r.campuri.gen ? r.campuri.gen === 'feminin' : /a$/i.test(prenume);
      const personal = /^personal-/.test(r.id);
      return {
        nume, fem, personal,
        al: /^(asistentul|agentul)\s/i.test(String(nume)) ? String(nume).replace(/^(asistentul|agentul)/i, 'asistentului') : fem && /a$/i.test(String(nume)) ? `${String(nume).slice(0, -1)}ei` : `lui ${nume}`,
        singur: fem ? 'singură' : 'singur', o: fem ? 'o' : 'îl', ei: fem ? 'ei' : 'lui',
        org: stare.inst.loc.nume,
        // 2.12.0: memoria organizației folosește aceleași note, pe un „rol” al ei (`alOrganizatiei`), fără agent anume
        alOrg: !!r.alOrganizatiei,
      };
    }
    const prov = (n, a) => LM.provenienta(n, a.personal);

    // ---------- datele, la cerere ----------

    // Memoria întreagă se cere când se deschide pagina (sau „Ce știe”), apoi doar la un instantaneu nou, cel mult o dată
    // la 15 secunde; un răspuns la fel nu redesenează.
    function memoria(rol) {
      const x = mem[rol] || (mem[rol] = { date: null, eroare: null, cerut: false, pentru: null, la: 0 });
      if (!x.cerut && x.pentru !== stare.inst.la && Date.now() - x.la > 15000) {
        x.cerut = true;
        cere('GET', `/server/memorie?rol=${encodeURIComponent(rol)}`).then((r) => {
          x.cerut = false; x.pentru = stare.inst.la; x.la = Date.now();
          const inainte = JSON.stringify([x.date, x.eroare]);
          if (!r.json || r.json.eroare) x.eroare = (r.json && r.json.eroare && r.json.eroare.mesaj) || 'Memoria nu s-a putut citi.';
          else { x.date = r.json; x.eroare = null; }
          if (JSON.stringify([x.date, x.eroare]) !== inainte && !stare.ciorna) A.randeaza();
        }).catch(() => { x.cerut = false; x.pentru = stare.inst.la; x.la = Date.now(); x.eroare = 'Memoria nu s-a putut citi.'; A.randeaza(); });
      }
      return x;
    }
    // Istoricul: când i se deschide rândul și la fiecare căutare; rezultatul se pune doar în locul lui, fără redesen,
    // ca omul să poată scrie mai departe în căutare.
    function istoricul(rol, umple) {
      const x = ist[rol] || (ist[rol] = { cauta: '', date: null, pentru: null, ceas: null });
      const cheie = `${x.cauta}|${stare.inst.la}`;
      if (x.date && x.pentru === cheie) { umple(x); return; }
      const cerut = x.cauta;
      cere('GET', `/server/memorie?rol=${encodeURIComponent(rol)}&istoric=1&cauta=${encodeURIComponent(cerut)}`).then((r) => {
        if (cerut !== x.cauta) return;
        x.date = r.json && !r.json.eroare ? r.json.istoric : { eroare: (r.json && r.json.eroare && r.json.eroare.mesaj) || 'Istoricul nu s-a putut citi.' };
        x.pentru = cheie;
        umple(x);
      }).catch(() => { x.date = { eroare: 'Istoricul nu s-a putut citi.' }; umple(x); });
    }

    // ---------- piesele ----------

    const golMic = (text, iconita) => h('p', { clasa: 'gol-mic' }, ic(iconita || 'circle-dashed'), h('span', { text }));
    const intro = (text) => h('p', { clasa: 'intro', text });
    const micT = (text) => h('div', { clasa: 'mic-t', text });
    const citesc = () => h('p', { clasa: 'mic', text: 'Citesc memoria…' });
    function semnTreapta(r) {
      const m = r.campuri.memorie;
      if (!m) return null;
      const a = cine(r);
      return h('span', { clasa: 'semn treapta', tabindex: '0', 'data-tip': `Treapta memoriei: ${m.treapta === 'mica' ? 'mică' : m.treapta}. Ține pe de rost cel mult ${m.margini.peDeRost} de note și cel mult ${m.margini.teme} teme; founderOS îi pune memoria în ordine ${m.treapta === 'mica' ? 'o dată pe săptămână' : 'în fiecare noapte'}. ${a.personal ? 'Toți asistenții pornesc' : 'Asistenții pornesc'} pe „medie”.`, text: `memorie ${m.treapta === 'mica' ? 'mică' : m.treapta}` });
    }
    function semnSarit(r) {
      const s = LM.somnSarit(r.campuri.memorie, azi());
      return s ? h('span', { clasa: 'stare cere', tabindex: '0', 'data-tip': `În fiecare noapte, founderOS pune în ordine ce a învățat ${cine(r).nume} ziua (îi spunem „somnul locului”). ${LM.fp(`N-a mai făcut-o din noaptea spre ${s.ultima}`)}`, text: s.text }) : null;
    }
    function avertismentSarit(r) {
      const s = LM.somnSarit(r.campuri.memorie, azi());
      if (!s) return null;
      const a = cine(r);
      return h('div', { clasa: 'avertisment mic-av' }, ic('triangle-alert'), h('div', {},
        h('b', { text: `Memoria n-a mai fost pusă în ordine de ${s.n} nopți.` }),
        ` ${LM.fp(`Ultima oară, în noaptea spre ${s.ultima}`)} Se face noaptea, când calculatorul pe care rulează e deschis, sau a doua zi, la prima pornire. Ce a notat între timp nu se pierde. Dacă ${a.personal ? 'calculatorul tău' : 'calculatorul'} a fost deschis, spune-i ${a.fem && /a$/i.test(a.nume) ? a.al : `lui ${a.nume}`} să vadă de ce.`));
    }
    function linieCopie(r) {
      const m = r.campuri.memorie;
      if (!m || m.copie !== false) return null;
      const a = cine(r);
      return h('p', { clasa: 'linie-linistita sus' }, ic('triangle-alert'), a.personal
        ? h('span', {}, `Memoria ${a.al} stă doar pe acest calculator. Spune-i `, h('q', { text: 'fă copia memoriei' }), '.')
        : h('span', { text: `Memoria ${a.al} stă doar pe acest calculator: locul n-are copie pe GitHub.` }));
    }

    // cele trei semne ale unei note
    // 2.12.0: în memoria organizației (`a.org`), la mai mulți oameni, semnul poartă și prenumele omului (macheta m)
    const omulNotei = (n) => n.numeOm || (n.deUnde && n.deUnde.discutia && n.deUnde.discutia.om ? L.numeActor(stare.idx, `om:${n.deUnde.discutia.om}`) : null);
    function semnProv(n, a) {
      if (n.provenienta === 'om') {
        const omul = omulNotei(n);
        const pre = omul ? String(omul).split(/\s+/)[0] : null;
        const t = a.personal ? `Spus de tine: vorbele tale sunt în discuție. Ce spui tu stă deasupra a ce deduce ${a.nume}.`
          : a.alOrg ? `Spus de ${pre || 'un om'}: vorbele sunt în discuție. Ce spune un om stă deasupra a ce deduce un asistent.` : `Spus de ${omul || 'om'}: vorbele lui sunt în discuție. Stau deasupra a ce deduce ${a.nume}.`;
        return h('span', { clasa: 'ps om', tabindex: '0', 'data-tip': t, 'aria-label': a.alOrg && pre ? `spus de ${pre}` : prov(n, a) }, ic('user'), a.alOrg && pre ? h('span', { clasa: 'nume-om', text: pre }) : null);
      }
      if (n.provenienta === 'sursa') return h('span', { clasa: 'ps sursa', tabindex: '0', 'data-tip': `Verificat: ${a.nume} a văzut-o în ${n.sursa || 'sursă'}.`, 'aria-label': 'verificat' }, ic('circle-check'));
      return h('span', { clasa: 'ps dedus', tabindex: '0', 'data-tip': `Dedus: ${a.nume} a tras ${a.singur} concluzia. Nu înlocuiește ce ${a.personal ? 'ai spus tu' : 'a spus omul'} și nu urcă pe de rost.`, 'aria-label': 'dedus' }, ic('sparkles'));
    }
    const semnOri = (n) => h('span', { clasa: 'ps ori', tabindex: '0', text: n.intariri > 1 ? `×${n.intariri}` : 'o dată',
      'data-tip': n.intariri > 1 ? `Întărită: a reieșit din ${n.intariri} discuții; ultima oară pe ${zi(n.ultima)}.` : 'Aflată o singură dată; nu a mai reieșit din altă discuție.' });
    const semnData = (n) => h('span', { clasa: 'ps data', tabindex: '0', text: zi(n.data), 'data-tip': LM.fp(`Aflată pe ${zi(n.data)}${n.ultima && n.ultima !== n.data ? `; întărită ultima oară pe ${zi(n.ultima)}` : ''}`) });
    const legenda = (a) => h('span', { clasa: 'legenda' },
      h('span', {}, h('span', { clasa: 'ps om' }, ic('user')), a.personal ? 'spus de tine' : 'spus de om'),
      h('span', {}, h('span', { clasa: 'ps sursa' }, ic('circle-check')), 'verificat'),
      h('span', {}, h('span', { clasa: 'ps dedus' }, ic('sparkles')), 'dedus'));

    // ---------- o notă ----------

    function nota(r, n, cheie, noapte) {
      const a = cine(r);
      const k = `${r.id}|${cheie}`;
      const li = h('li', {});
      const ce = noapte ? noapte.fel.map((f) => (LM.MISCARI[f] ? h('span', { clasa: `ce ${f}` }, ic(LM.MISCARI[f][1]), LM.MISCARI[f][0]) : null)) : null;
      const iesit = n.parte === 'istoric' && !noapte ? LM.iesitText(n, azi()) : null;
      const btn = h('button', { clasa: 'nota', type: 'button', 'aria-expanded': String(ui.note.has(k)) }, ce,
        h('span', { clasa: 'text' }, n.text, iesit ? h('span', { clasa: 'iesit', text: iesit }) : null),
        n.deReverificat ? h('span', { clasa: 'stare cere', tabindex: '0', 'data-tip': `Cartea pe care stă nota s-a schimbat chiar în partea aceasta. ${a.nume} o recitește la următoarea deschidere.`, text: 'de reverificat' }) : null,
        h('span', { clasa: 'semne' }, semnProv(n, a), semnOri(n), semnData(n)));
      const deschide = () => li.appendChild(h('div', { clasa: 'nota-in' }, corpNota(r, n, noapte, k)));
      btn.addEventListener('click', () => {
        const acum = ui.note.has(k);
        if (acum) { ui.note.delete(k); const c = li.querySelector('.nota-in'); if (c) c.remove(); if (ui.nuEAsa === k) ui.nuEAsa = null; } else { ui.note.add(k); deschide(); }
        btn.setAttribute('aria-expanded', String(!acum));
      });
      li.appendChild(btn);
      if (ui.note.has(k)) deschide();
      return li;
    }

    function corpNota(r, n, noapte, k) {
      const a = cine(r);
      const d = n.deUnde || {};
      const disc = d.discutia;
      const dinDiscutie = disc && (disc.titlu || disc.zi) ? LM.fp(`Din discuția ${disc.titlu ? `„${disc.titlu}”` : ''}${disc.zi ? `${disc.titlu ? ', ' : 'din '}${zi(disc.zi)}` : ''}`) : null;
      const omul = a.alOrg && n.numeOm ? String(n.numeOm).split(/\s+/)[0] : disc && disc.om && !a.personal ? L.numeActor(stare.idx, `om:${disc.om}`) : null;
      const cartea = (c) => { const [carte, ...loc] = String(c).split('#'); const x = (mem[r.id] && mem[r.id].date && mem[r.id].date.carti || []).find((y) => y.carte === carte); return `„${x ? x.titlu : carte}”${loc.length ? `, la „${loc.join('#')}”` : ''}`; };
      const vii = mem[r.id] && mem[r.id].date ? [...mem[r.id].date.peDeRost, ...mem[r.id].date.teme.flatMap((t) => t.note)] : [];
      const noua = n.iesita && n.iesita.inlocuitaDe ? vii.find((x) => x.nume === n.iesita.inlocuitaDe) : null;
      const azinoapte = noapte ? n.drum.filter((p) => p.la === noapte.data) : [];
      let felul;
      if (n.provenienta === 'om') felul = dinDiscutie ? h('p', { clasa: 'de-unde' }, ic('message-circle'), h('span', { text: dinDiscutie })) : null;
      else if (n.provenienta === 'sursa') felul = h('p', { clasa: 'de-unde' }, ic(n.carti && n.carti.length ? 'book-open' : 'circle-check'), h('span', { text: LM.fp(`Verificată de ${a.nume} în ${n.sursa || 'sursă'}, pe ${zi(n.data)}`) }));
      else felul = h('p', { clasa: 'de-unde' }, ic('sparkles'), h('span', { text: `${LM.fp(`Dedusă de ${a.nume}${n.sursa ? ` din ${n.sursa}` : ''}, pe ${zi(n.data)}`)} Nu sunt vorbele cuiva: e concluzia ${a.ei}. Rămâne o presupunere până ${a.personal ? 'o spui tu' : 'o spune omul'} sau se adeverește.` }));
      const discutieInPlus = n.provenienta !== 'om' && dinDiscutie && !(disc.titlu && String(n.sursa || '').includes(disc.titlu)) ? h('p', { clasa: 'de-unde' }, ic('message-circle'), h('span', { text: dinDiscutie })) : null;
      return [
        azinoapte.length ? h('p', { clasa: 'miscare', text: `${LM.etichetaNoapte(noapte.data, azi())}: ${azinoapte.map((p, i) => (i ? p.text : p.text.replace(/^./, (c) => c.toLowerCase()))).join(' ')}` }) : null,
        felul, discutieInPlus,
        d.vorbe ? h('p', { clasa: 'vorbe' }, h('span', { clasa: 'cine', text: a.personal ? 'Ai spus:' : `${omul || 'Omul'} a spus:` }), h('q', { text: d.vorbe })) : null,
        (n.carti || []).map((c) => h('p', { clasa: 'de-unde' }, ic('book-open'), h('span', { text: `Se sprijină pe cartea ${cartea(c)}.` }))),
        n.deReverificat ? h('p', { clasa: 'de-unde' }, ic('refresh-cw'), h('span', { text: `De reverificat: cartea s-a schimbat chiar în partea aceasta. ${a.nume} o recitește la următoarea deschidere.` })) : null,
        n.panaLa ? h('p', { clasa: 'de-unde' }, ic('clock'), h('span', { text: `Ține până pe ${zi(n.panaLa)}; apoi iese singură în istoric.` })) : null,
        micT('Drumul ei'),
        n.drum.length ? h('ol', { clasa: 'drum' }, n.drum.map((p) => h('li', {}, h('span', { clasa: 'cand-mic', text: zi(p.la) }), h('span', { text: p.text }))))
          : h('p', { clasa: 'mic', text: 'Nu e în notele somnului: a fost scrisă înainte de primul somn sau de mână.' }),
        n.inlocuieste.map((v) => h('p', { clasa: 'inlocuit' }, 'A înlocuit: ', h('q', { text: v.text }), v.provenienta || v.data ? ` (${[v.provenienta ? LM.provenienta(v, a.personal) : null, v.data ? zi(v.data) : null].filter(Boolean).join(', ')}).` : '.')),
        noua ? h('p', { clasa: 'inlocuit' }, n.iesita.fel === 'contopita' ? 'Strânsă în: ' : 'Înlocuită de: ', h('q', { text: noua.text }), '.') : null,
        h('div', { clasa: 'actiuni-nota' },
          n.parte === 'istoric' || n.parte === 'necunoscut' ? null : h('button', { clasa: 'buton linie mic', type: 'button', 'aria-expanded': String(ui.nuEAsa === k), laclick: (ev) => {
            ui.nuEAsa = ui.nuEAsa === k ? null : k;
            const loc = ev.currentTarget.closest('.nota-in');
            const vechi = loc.querySelector('.nu-e-asa');
            if (vechi) vechi.remove();
            ev.currentTarget.setAttribute('aria-expanded', String(ui.nuEAsa === k));
            if (ui.nuEAsa === k) { loc.appendChild(zonaNuEAsa(r, n)); const t = loc.querySelector('.nu-e-asa textarea'); if (t) t.focus(); }
          } }, ic('message-circle'), 'Nu e așa'),
          h('details', { clasa: 'lacerere' }, h('summary', { text: 'Pentru verificare' }), h('div', { text: LM.pentruVerificare(n) }))),
        ui.nuEAsa === k ? zonaNuEAsa(r, n) : null,
      ];
    }

    // „Nu e așa”: discuția cu agentul, pe mecanismul cu care pagina pornește deja sesiuni (sesiunea rolului pe un element),
    // cu nota citată; îndreptarea o spune omul și merge pe drumul oricărei îndreptări. Pagina nu schimbă nota.
    function zonaNuEAsa(r, n) {
      const a = cine(r);
      // 2.12.0: în memoria organizației, discuția e o sesiune pe organizație (cu agentul rolului proprietar, când are)
      if (r.alOrganizatiei) {
        const x = r.nuEAsa(n);
        return h('div', { clasa: 'nu-e-asa' },
          h('p', { clasa: 'mic' }, `Spui ce e de fapt; vorba ta se scrie cu numele tău, iar la noapte somnul o pune în locul celei vechi, care nu se pierde. Pleacă împreună cu nota: `, h('q', { text: n.text })),
          P.agentul({ element: x.element, rol: x.rol, numeRol: x.nume, titlu: `${x.nume}, despre această notă`, placeholder: 'Ce e de fapt? De exemplu: nu mai e așa de luna trecută; acum…', textInPlus: `${LM.nuEAsa(n, azi()).replace('din pagina memoriei tale', 'din pagina memoriei organizației')} Faptul nou îl scrii în cunoastere/notele-zilei.md, ca spus de om.` }));
      }
      return h('div', { clasa: 'nu-e-asa' },
        h('p', { clasa: 'mic' }, `Îi spui lui ${a.nume} ce e de fapt; ${a.ei === 'ei' ? 'ea' : 'el'} notează îndreptarea, ca pe oricare, iar la noapte nota veche trece în istoric. Pleacă împreună cu nota: `, h('q', { text: n.text })),
        P.agentul({ element: `rol:${r.id}`, rol: r.id, numeRol: a.nume, titlu: `${a.nume}, despre această notă`, placeholder: 'Ce e de fapt? De exemplu: nu mai e așa de luna trecută; acum…', textInPlus: LM.nuEAsa(n, azi()) }));
    }

    // ordinea și filtrul unei liste
    function ordine(cheie, cuDeduse) {
      const ord = ui.ordine[cheie] || 'intarite';
      const b = (id, text) => h('button', { type: 'button', 'aria-pressed': String(ord === id), laclick: () => { ui.ordine[cheie] = id; A.randeaza(); } }, text);
      return h('div', { clasa: 'ordine' },
        h('div', { clasa: 'seg', role: 'group', 'aria-label': 'Ordinea' }, LM.ORDINI.map(([id, text]) => b(id, text))),
        cuDeduse ? h('button', { clasa: 'filtru', type: 'button', 'aria-pressed': String(ui.deduse.has(cheie)), 'data-tip': 'Doar ce a tras asistentul singur concluzia, fără vorbele cuiva.', laclick: () => { if (ui.deduse.has(cheie)) ui.deduse.delete(cheie); else ui.deduse.add(cheie); A.randeaza(); } }, ic('sparkles'), 'Doar deduse') : null);
    }
    function listaNote(r, l, cheie, cheieNota) {
      const g = LM.lista(l, ui.ordine[cheie] || 'intarite', ui.deduse.has(cheie), cine(r).personal);
      if (!g.length) return null;
      return g.map((x) => [x.titlu ? h('div', { clasa: 'grup-t', text: x.titlu }) : null, h('ul', { clasa: 'note' }, x.note.map((n) => nota(r, n, `${cheieNota}|${n.nume || n.text}`)))]);
    }

    // ---------- cele șase rânduri ----------

    function randuri(r) {
      const a = cine(r);
      const rez = r.campuri.memorie;
      const x = memoria(r.id);
      const m = x.date;
      const corp = (f) => () => (m ? f(m) : x.eroare ? h('p', { clasa: 'atentie-text', text: x.eroare }) : citesc());
      const A_ = a.nume;
      const deCurand = LC.rand({ cheie: 'de-curand', titlu: 'Învățat de curând', iconita: 'moon', semn: semnSarit(r), rezumat: LM.rezumatInvatat(rez, azi()),
        corp: corp((mm) => {
          const zilei = rez.noteleZilei ? h('p', { clasa: 'linie-linistita sus' }, ic('notebook-pen'), h('span', { text: `Azi a notat ${LM.lucruri(rez.noteleZilei)}; la noapte ${rez.noteleZilei === 1 ? 'îl' : 'le'} așază.` })) : null;
          if (!mm.nopti.length) return [avertismentSarit(r), zilei, golMic(`Nimic încă. După prima noapte în care ${a.personal ? 'ați lucrat împreună' : `${A_} a lucrat`}, aici vezi ce a reținut ${A_} din ziua de dinainte.`, 'moon')];
          return [avertismentSarit(r), zilei,
            mm.nopti.map((n) => [h('div', { clasa: 'noapte-t' }, LM.etichetaNoapte(n.data, azi()), h('span', { clasa: 'cand-mic', text: LM.lucruri(n.miscari.length) })),
              h('ul', { clasa: 'note' }, n.miscari.map((y) => nota(r, y.nota, `noapte|${n.data}|${y.nota.nume}`, { fel: y.fel, data: n.data })))]),
            intro('Ce e mai vechi stă în Istoricul.')];
        }) });
      const peDeRost = LC.rand({ cheie: 'pe-de-rost', titlu: 'Pe de rost', iconita: 'list-checks', rezumat: LM.rezumatPeDeRost(rez, a.personal),
        corp: corp((mm) => (!mm.peDeRost.length ? golMic(`Gol. Aici ajunge întâi ce ${a.personal ? 'îndrepți tu: când îi spui „nu așa”' : 'îndreaptă oamenii: când îi spun „nu așa”'}, ${A_} ține minte de la prima. Ce află ${a.singur} ajunge aici abia după ce se adeverește de trei ori.`)
          : [h('p', { clasa: 'intro' }, `Ce are ${A_} în minte la orice discuție. Când se umple, iese întâi ce nu s-a mai întărit; ${a.personal ? 'ce ai spus tu' : 'ce au spus oamenii'} iese ultimul. `, legenda(a)),
            ordine('pe-de-rost', true),
            listaNote(r, mm.peDeRost, 'pe-de-rost', 'rost') || golMic(`Nicio notă dedusă: ce deduce ${A_} ${a.singur} nu ajunge pe de rost.`, 'sparkles')])) });
      const teme = LC.rand({ cheie: 'teme', titlu: 'Temele caietului', iconita: 'folder-open', rezumat: LM.rezumatTeme(rez),
        corp: corp((mm) => {
          if (!mm.teme.length) return golMic(`Nicio temă încă. Noaptea, ${A_} așază ce a aflat pe teme: emailul, calendarul, facturile. Le deschide doar când treaba o cere.`, 'folder-open');
          const lista = mm.teme.map((t) => {
            const l = listaNote(r, t.note, 'teme', `tema-${t.tema}`);
            if (!l) return null;
            const k = `tema-${t.tema}`;
            return h('details', { clasa: 'tema', open: ui.note.has(`${r.id}|${k}`), latoggle: (ev) => { if (ev.currentTarget.open) ui.note.add(`${r.id}|${k}`); else ui.note.delete(`${r.id}|${k}`); } },
              h('summary', {}, h('b', { text: LM.numeTema(t.tema) }), h('span', { clasa: 'c', text: `${LM.note(t.note.length)} · ${zi(LM.ultimaZi(t.note))}` }), ic('chevron-right', 'sageata')), l);
          }).filter(Boolean);
          return [intro(`Ce a aflat ${A_} lucrând, pe teme. Nu le are mereu în minte: o deschide pe cea de care e nevoie.`), ordine('teme', true),
            lista.length ? h('div', { clasa: 'teme' }, lista) : golMic('Nicio notă dedusă în teme.', 'sparkles')];
        }) });
      const despre = a.personal
        ? LC.rand({ cheie: 'despre', titlu: 'Despre tine', iconita: 'user', rezumat: LM.rezumatDespre(rez),
          corp: corp((mm) => {
            const d = mm.despre;
            if (!d.peScurt && !d.preferinte.length && !d.faraForma.length && !d.aflat.length) return [golMic(`Încă nimic. Se umple din onboarding și din ce îi spui. E al tău, nu ${a.al}: orice asistent cu care lucrezi îl citește.`, 'user'), A.sprePanou ? A.sprePanou() : null];
            return [intro(`E al tău, nu ${a.al}: orice asistent cu care lucrezi îl citește.`),
              d.peScurt ? [micT('Pe scurt'), h('p', { clasa: 'pe-scurt', text: d.peScurt })] : null,
              d.preferinte.length || d.faraForma.length ? [micT('Cum vrei să se lucreze cu tine'), listaNote(r, d.preferinte, 'pref', 'pref'),
                d.faraForma.length ? h('ul', { clasa: 'titluri' }, d.faraForma.map((y) => h('li', {}, h('span', { text: y.titlu && y.text ? `${y.titlu}: ${y.text}` : y.titlu || y.text })))) : null] : null,
              d.aflat.length ? [micT('Aflat în lucru'), listaNote(r, d.aflat, 'aflat', 'aflat')] : null,
              A.sprePanou ? A.sprePanou() : null];
          }) })
        : LC.rand({ cheie: 'despre', titlu: 'Despre organizație', iconita: 'briefcase-business', rezumat: LM.rezumatDespre(rez, a.org),
          corp: corp((mm) => {
            const l = mm.despre.randuri;
            if (!l.length) return golMic(`Încă nimic. Aici ajunge ce află ${A_} despre ${a.org}, la onboarding și în lucru.`, 'briefcase-business');
            const sectiuni = [...new Set(l.map((y) => y.sectiune))];
            return [intro(`Le scrie doar ${A_}, la onboarding și în lucru. Ce nu e așa îi spui în discuție.`),
              sectiuni.map((s) => [s ? micT(s) : null, h('ul', { clasa: 'titluri' }, l.filter((y) => y.sectiune === s).map((y) => h('li', {}, h('span', { text: y.text }), y.data ? h('span', { clasa: 'cand-mic', text: zi(y.data) }) : null)))])];
          }) });
      const carti = LC.rand({ cheie: 'carti', titlu: 'Cărțile și semnele', iconita: 'book-open', rezumat: LM.rezumatCarti(rez), corp: corp((mm) => cartileSiSemnele(r, mm)) });
      const istoric = LC.rand({ cheie: 'istoric', titlu: 'Istoricul', iconita: 'history', rezumat: LM.rezumatIstoric(rez),
        corp: () => (!rez.istoric ? golMic(`Gol. Aici ajunge ce nu mai stă în față: ce a fost înlocuit sau nu s-a mai întărit. Nu se pierde nimic; ${A_} caută aici când are nevoie.`, 'history') : corpIstoric(r)) });
      // istoricul se cere abia la deschiderea rândului
      istoric.addEventListener('toggle', () => { if (istoric.open) { const c = istoric.querySelector('.rez-istoric'); if (c) c.dispatchEvent(new Event('umple')); } });
      return [deCurand, peDeRost, teme, despre, carti, istoric];
    }

    const PUTERE = { obliga: 'obligă', sfatuieste: 'sfătuiește', descrie: 'descrie' };
    const SE_VERIFICA = { lunar: 'se verifică lunar', trimestrial: 'se verifică la 3 luni', anual: 'se verifică anual', niciodata: 'carte stabilă' };
    function cartileSiSemnele(r, mm) {
      const a = cine(r);
      const loc = a.personal ? 'tu' : a.org;
      if (!mm.carti.length && !mm.semne.length) return golMic(`Biblioteca ${a.al} nu are încă nicio carte. Cărțile vin cu un pachet sau le adaugi tu; ${a.nume} nu le ține minte, le deschide când are nevoie.`, 'book-open');
      const tipPutere = { obliga: `Obligă: e lege sau regula casei. Când cartea și ${a.personal ? 'tu' : a.org} spuneți altceva, are dreptate cartea.`, sfatuieste: `Sfătuiește: e o metodă sau spețe. Când spune altceva decât a hotărât ${a.personal ? 'omul' : a.org}, rămâne hotărârea; ${a.nume} notează abaterea.`, descrie: 'Descrie: e documentația unei unelte. Are dreptate unealta, cum e azi.' };
      return [intro(`Cărțile nu le ține minte: le deschide când are nevoie. Semnele arată ce folosește${a.personal ? '' : ` ${loc}`} din ele și la ce.`),
        mm.carti.length ? [micT('Cărțile'), h('ul', { clasa: 'titluri carti' }, mm.carti.map((c) => h('li', {},
          h('span', { clasa: 'st' }, h('b', { text: c.titlu }), h('span', { clasa: 'sub', text: [c.dinPachet === true ? 'din pachet' : c.dinPachet === false ? `adăugată ${a.personal ? 'de tine' : `de ${a.org}`}` : null, SE_VERIFICA[c.seVerifica] || `se verifică: ${c.seVerifica}`, c.formaDin ? `forma din ${zi(c.formaDin)}` : null].filter(Boolean).join(' · ') })),
          h('span', { clasa: 'dr' }, h('span', { clasa: `putere ${c.putere}`, tabindex: '0', 'data-tip': tipPutere[c.putere], text: PUTERE[c.putere] || c.putere }),
            c.veche ? h('span', { clasa: 'stare rau', tabindex: '0', 'data-tip': `Verificarea a trecut de termen${c.verificatLa ? `: ultima, pe ${zi(c.verificatLa)}` : ''}. La un răspuns cu urmări, ${a.nume} spune din ce dată e cartea.`, text: 'veche' })
              : c.deReverificat ? h('span', { clasa: 'stare cere', tabindex: '0', 'data-tip': `Cartea s-a schimbat; ce stătea pe partea schimbată e „de reverificat”. ${a.nume} recitește la următoarea deschidere.`, text: `${c.deReverificat === 1 ? 'un semn' : `${c.deReverificat} semne`} de reverificat` })
                : c.verificatLa ? h('span', { clasa: 'cand-mic', text: `verificată pe ${zi(c.verificatLa)}` }) : null))))] : null,
        mm.semne.length ? [micT('Semnele'), h('ul', { clasa: 'titluri semne' }, mm.semne.map((s) => h('li', {},
          h('span', { clasa: 'st' }, h('b', { text: `${s.titluCarte} › ${s.loc}` }), h('span', { clasa: 'sub', text: `folosit la ${s.text}` })),
          h('span', { clasa: 'dr' }, s.deReverificat ? h('span', { clasa: 'stare cere', tabindex: '0', 'data-tip': `Cartea s-a schimbat chiar aici. ${a.nume} recitește locul la următoarea deschidere.`, text: 'de reverificat' }) : null,
            h('span', { clasa: 'ps ori', tabindex: '0', 'data-tip': `Deschis de ${s.intariri === 1 ? 'o dată' : `${s.intariri} ori`}${s.ultima ? `; ultima oară pe ${zi(s.ultima)}` : ''}.`, text: s.intariri > 1 ? `×${s.intariri}` : 'o dată' }),
            s.ultima ? h('span', { clasa: 'cand-mic', text: zi(s.ultima) }) : null))))] : null,
        mm.nuNePrivesc.length ? [micT(a.personal ? 'Ce nu te privește' : `Ce nu privește ${a.org}`), h('ul', { clasa: 'titluri' }, mm.nuNePrivesc.map((s) => h('li', {}, h('span', { text: `${s.titluCarte}${s.loc ? ` › ${s.loc}` : ''}: ${s.text}` }))))] : null];
    }

    function corpIstoric(r) {
      const a = cine(r);
      const x = ist[r.id] || (ist[r.id] = { cauta: '', date: null, pentru: null, ceas: null });
      const rez = h('div', { clasa: 'rez-istoric' }, citesc());
      const umple = (y) => {
        P.goleste(rez);
        const d = y.date;
        if (!d) { rez.appendChild(citesc()); return; }
        if (d.eroare) { rez.appendChild(h('p', { clasa: 'atentie-text', text: d.eroare })); return; }
        if (!d.note.length) { rez.appendChild(golMic(d.cauta.trim() ? `Nimic cu „${d.cauta.trim()}”.` : 'Gol.', 'search')); return; }
        P.adauga(rez, [h('ul', { clasa: 'note' }, d.note.map((n) => nota(r, n, `ist|${n.nume || n.text}`))),
          d.gasite > d.note.length ? h('p', { clasa: 'mic', text: `Arăt ${d.note.length} din ${d.gasite}; caută mai precis ca să le vezi pe celelalte.` }) : null]);
      };
      rez.addEventListener('umple', () => istoricul(r.id, umple));
      const camp = h('input', { type: 'search', placeholder: 'Caută în istoric', 'aria-label': 'Caută în istoric', value: x.cauta, autocomplete: 'off' });
      camp.addEventListener('input', () => {
        x.cauta = camp.value;
        clearTimeout(x.ceas);
        x.ceas = setTimeout(() => istoricul(r.id, umple), 250);
      });
      // deschis deja (o redesenare): se umple pe loc
      setTimeout(() => { if (rez.isConnected && rez.closest('details[open]')) istoricul(r.id, umple); }, 0);
      return [intro(`Ce a ieșit din față: înlocuit, strâns cu altele sau neîntărit multă vreme. Nu se pierde nimic; ${a.nume} caută aici când are nevoie.`),
        h('label', { clasa: 'cauta in-istoric' }, ic('search'), camp), rez];
    }

    // ---------- pagina memoriei ----------

    function pagina(r, { inapoi }) {
      const a = cine(r);
      if (!r.campuri.memorie) return [h('a', { clasa: 'inapoi', href: inapoi.href }, ic('arrow-left'), inapoi.text), h('h1', { text: 'Asistentul nu are memorie aici' })];
      const avatar = A.avatar ? A.avatar(r) : h('span', { clasa: 'avatar agent', 'aria-hidden': 'true', text: L.initiale(a.nume) });
      return [
        h('a', { clasa: 'inapoi', href: inapoi.href }, ic('arrow-left'), inapoi.text),
        h('span', { clasa: 'fel-element sus', text: a.personal ? 'memoria asistentului tău personal' : `memoria asistentului · al rolului ${r.campuri.functie || r.titlu}` }),
        h('div', { clasa: 'cap-cu-avatar' }, avatar, h('h1', { text: `Memoria ${a.al}` }), semnTreapta(r)),
        h('p', { clasa: 'fraza', text: a.personal ? `Ce a învățat ${a.nume} lucrând cu tine. Pune ordine ${a.singur}, în fiecare noapte; tu doar ${a.o} îndrepți, în discuție.`
          : `Ce a învățat ${a.nume} lucrând în ${a.org}. Pune ordine ${a.singur}, în fiecare noapte; oamenii ${a.o} îndreaptă în discuție.` }),
        // rândul copiei stă sub cele șase rânduri: lângă chat (640×584) trebuie să se vadă toate șase la deschidere
        LC.randuri(randuri(r)),
        linieCopie(r),
      ];
    }

    // ---------- „Ce știe”, pe pagina agentului ----------

    function ceStie(r, { href, panou } = {}) {
      const a = cine(r);
      const rez = r.campuri.memorie;
      if (!rez) return null;
      const x = memoria(r.id);
      const noapte = x.date && x.date.nopti[0];
      return LC.rand({ cheie: 'ce-stie', titlu: 'Ce știe', iconita: 'lightbulb', semn: semnSarit(r), rezumat: LM.rezumatCeStie(rez, azi(), r.campuri.pachet),
        corp: () => [linieCopie(r), avertismentSarit(r),
          LM.gol(rez) ? h('p', { text: `Nimic învățat încă. ${a.nume} învață din ce lucrați împreună: ce îi spui, ce îndrepți, ce află în lucru.` }) : h('p', { text: LM.frazaCeStie(rez) }),
          noapte ? [h('h3', { clasa: 'strat' }, ic('moon'), `${LM.etichetaNoapte(noapte.data, azi())} a reținut`),
            h('ul', { clasa: 'titluri scurt' }, noapte.miscari.slice(0, 3).map((y) => h('li', {}, h('span', { clasa: `ce ${y.fel[0]}`, text: (LM.MISCARI[y.fel[0]] || [y.fel[0]])[0] }), h('span', { text: y.nota.text }))))] : null,
          h('a', { clasa: 'deschide mare', href }, `Vezi tot ce știe ${a.nume}`, ic('chevron-right')),
          panou || null] });
    }

    // 2.12.0: nota cu cele trei semne și legenda, pentru memoria organizației (`memoria-org.js`), fără a le scrie a doua oară
    return { ceStie, pagina, semnTreapta, memoria, cine, nota, legenda };
  };
}(typeof self !== 'undefined' ? self : this));
