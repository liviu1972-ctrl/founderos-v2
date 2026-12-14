// Panoul de onboarding (2.8.0, contractul 1.9; macheta aprobată `lucru/machete/i-panoul-de-onboarding.html`, raportul
// 46a): „Ce a învățat <asistentul> despre tine”, la `#/despre-tine`, pe locul personal. Omul vorbește cu asistentul în
// chat, în aplicația Claude; panoul stă deschis alături, îngust sau lat, și se umple singur din modelul programului
// (`GET /server/profil`, recitit la 4 secunde cât fila se vede). Omul nu scrie nimic aici: se uită și apasă ca să vadă
// de unde știe asistentul. Doar ce s-a schimbat între două citiri se mișcă (`LogicaPanou.schimbari`); la prima
// încărcare, nimic. După minim, același panou rămâne: „Ce știe <asistentul> despre tine”.
// Nu ține date și nu scrie nimic; textele se pun cu textContent, desenele cu createElementNS. Doar al aplicației
// founderOS: îl încarcă `app.js`, ca `index.html` să rămână același cu al Zonei de lucru.
(function (radacina) {
  'use strict';

  radacina.PanouDespreTine = function (P, A) {
    const { h, ic, cere } = P;
    const LP = radacina.LogicaPanou;
    const NS = 'http://www.w3.org/2000/svg';
    const ADRESA = '#/despre-tine';
    const MISCARE = () => !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const st = { model: null, json: '', desenat: null, cerut: false, la: 0, eroare: null, deschise: new Set(), nod: null, sch: null, atins: 0 };

    // ---------- piesele ----------

    // Un element SVG: aceleași atribute ca h() (clasa, text, la…), cu createElementNS.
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
    const mare = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
    const scurtat = (t, n) => { t = String(t || ''); return t.length > n ? `${t.slice(0, n - 1).trim()}…` : t; };
    const nume = () => (st.model && st.model.asistent && st.model.asistent.personaj) || (pom() && pom().ap && pom().ap() && pom().ap().personaj) || null;
    const pom = () => (A.omul ? A.omul() : null);
    const alCui = (n) => (pom() && pom().alCui ? pom().alCui(n) : `lui ${n}`);
    const vorbe = (n) => (pom() && pom().vorbe ? pom().vorbe(n) : { singur: 'singur', asistent: 'asistentul tău' });
    const numeSau = () => nume() || 'asistentul';
    const initiala = () => (nume() ? nume().trim()[0].toUpperCase() : 'A');
    const azi = () => new Date();

    const BIFA = () => s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('path', { d: 'M3.5 8.5l3 3 6-7' }));
    const LACAT = (clasa) => s('svg', { clasa: clasa || 'dt-lacat', viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('rect', { x: 3, y: 7, width: 10, height: 7, rx: 1.5 }), s('path', { d: 'M5.5 7V5a2.5 2.5 0 0 1 5 0v2' }));
    const PLIC = () => s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('rect', { x: 2, y: 4, width: 12, height: 9, rx: 1.5 }), s('path', { d: 'M2.5 5l5.5 4 5.5-4' }));
    const INFO = () => s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('circle', { cx: 8, cy: 8, r: 6 }), s('path', { d: 'M8 7v4M8 5v.01' }));
    const I_GRUP = () => s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('circle', { cx: 6, cy: 6, r: 2.4 }), s('circle', { cx: 11, cy: 7, r: 1.9 }), s('path', { d: 'M1.8 13.5c.5-2.4 2.2-3.6 4.2-3.6s3.7 1.2 4.2 3.6M10.5 10c1.8 0 3.1 1 3.6 3' }));
    const I_OM = () => s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('circle', { cx: 8, cy: 5.5, r: 2.6 }), s('path', { d: 'M3 14c.6-2.8 2.6-4.2 5-4.2s4.4 1.4 5 4.2' }));
    const WA_CALE = 'M-3.6 3.6l.7-2.1A3.9 3.9 0 1 1-1.6 3.1z';
    const ICON = {
      email: () => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('rect', { x: 3, y: 5, width: 18, height: 14, rx: 2 }), s('path', { d: 'M3.5 6.5l8.5 6.5 8.5-6.5' })),
      calendar: () => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('rect', { x: 3, y: 5, width: 18, height: 16, rx: 2 }), s('path', { d: 'M3 10h18M8 3v4M16 3v4' })),
      drive: () => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' })),
      whatsapp: () => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M4 20l1.3-3.9A8 8 0 1 1 8 19z' }), s('path', { d: 'M9 9.5c.3 2 2 3.8 4.5 4.5' })),
    };
    const chev = () => ic('chevron-right', 'dt-chev');

    // ---------- starea desenului: ce s-a schimbat, ce e desfăcut ----------

    let SCH = { zone: [], elemente: {} };
    let PREV = null; // modelul de dinainte, doar cât se desenează o schimbare
    const fel = (cheie) => SCH.elemente[cheie] || null;
    // clasa mișcării unui lucru, după felul schimbării lui
    function anim(cheie) {
      const f = fel(cheie);
      if (!f) return null;
      return { nou: 'dt-intra', confirmat: 'dt-abia-conf', corectat: 'dt-abia-corect', facut: 'dt-abia-corect', respins: 'dt-abia-corect', mutat: 'dt-mutat', schimbat: 'dt-atins' }[f] || null;
    }
    const deschis = (k) => st.deschise.has(k);

    function eticheta(stare, text) {
      if (!stare || !LP.ETICHETA[stare]) return null;
      return h('span', { clasa: `dt-eticheta dt-e-${LP.CLASA[stare]}` }, stare === 'confirmat' ? BIFA() : null, text || LP.ETICHETA[stare]);
    }
    const subtitlu = (t, extra) => h('div', { clasa: 'dt-subtitlu' }, t, extra || null);
    const indemn = (t) => h('p', { clasa: 'dt-indemn' }, INFO(), h('span', { text: t }));
    // „pe 20 nov.” la capăt de frază: un singur punct
    const sursa = (t) => h('span', { clasa: 'dt-sursa', text: String(t).replace(/\.\./g, '.') });
    // „De unde știu”: sursa, ziua și felul răspunsului omului, plus ce mai are lucrul (anii, numărul de emailuri)
    function deUnde(a, extra) {
      const l = [];
      if (a && a.sursa) l.push(`De unde știu: ${a.sursa}.`.replace(/\.\.$/, '.'));
      else if (a && a.stare === 'dedus') l.push('Am dedus-o din ce am citit. Îmi spui în chat dacă e corect.');
      const cand = a && a.la ? `, pe ${LP.ziFara(a.la)}` : '';
      if (a && a.stare === 'confirmat') l.push(`Confirmat de tine${cand}.`);
      if (a && a.stare === 'corectat') l.push(`Corectat de tine${cand}.${a.vechi ? ` Înainte: „${a.vechi}”.` : ''}`);
      if (a && a.stare === 'spus') l.push(`Spus de tine${cand}.`);
      if (a && a.stare === 'respins') l.push(`Respins de tine${cand}: nu-l mai folosesc.`);
      if (a && a.stare === 'facut') l.push(`Făcut${cand}.`);
      (extra || []).filter(Boolean).forEach((x) => l.push(x));
      if (!l.length) l.push('Scris de mine în profilul tău, fără o sursă anume.');
      return l.map(sursa);
    }
    // Un rând cu stare: textul (cel nou, cu cel vechi tăiat dedesubt la „corectat”), eticheta stării, săgeata; la apăsare
    // se desface pe loc și spune de unde știe asistentul.
    function rand(cheie, a, o = {}) {
      const stare = a ? a.stare : null;
      const c = stare ? LP.CLASA[stare] : 'simplu';
      const d = deschis(cheie);
      return h('div', { clasa: cls('dt-rand', `dt-st-${c}`, anim(cheie), o.clasa), 'data-d': cheie, role: 'button', tabindex: '0', 'aria-expanded': String(d) },
        h('div', { clasa: 'dt-rand-sus' }, o.stanga || null,
          h('div', { clasa: 'dt-rand-text' }, h('span', { clasa: stare === 'corectat' || stare === 'spus' ? 'dt-nou' : '', text: o.text != null ? o.text : mare(a.text) }),
            o.mic ? h('small', {}, o.mic) : null,
            stare === 'corectat' && a.vechi && o.vechi !== false ? h('s', { clasa: 'dt-vechi', text: o.vechi || a.vechi }) : null),
          o.dreapta || null, o.faraEticheta ? null : eticheta(stare, o.eticheta), chev()),
        d ? h('div', { clasa: 'dt-mai' }, o.mai || deUnde(a, o.extra)) : null);
    }
    function zona(id, titlu, sub, corp, lata) {
      return h('section', { clasa: cls('dt-zona', lata && 'dt-lata', SCH.zone.includes(id) && 'dt-intra'), 'data-zona': id },
        h('div', { clasa: 'dt-zona-cap' }, h('h2', { text: titlu }), sub ? h('span', { clasa: 'dt-sub', text: sub }) : null), corp);
    }
    // un număr care urcă de la valoarea de dinainte (doar la o schimbare, doar cu mișcare)
    const cifraVie = (val, de, fmt) => h('span', { 'data-numar': areN(val) ? String(val) : null, 'data-de': areN(de) && de !== val ? String(de) : null, 'data-fmt': fmt || 'numar', text: fmt === 'zec' ? LP.zecimal(val, 1) : LP.numar(val) });
    const areN = (n) => typeof n === 'number' && isFinite(n);
    const dinPrev = (f) => { try { return PREV ? f(PREV) : null; } catch (e) { return null; } };

    // ---------- capul: cei șapte pași și inelul ----------

    function zCap(m) {
      const gata = m.minim ? m.minim.gata : 0;
      const total = (m.minim && m.minim.total) || 7;
      const C = 2 * Math.PI * 16;
      const deDinainte = dinPrev((p) => p.minim.gata);
      const n = numeSau();
      const titlu = m.final ? `Ce știe ${n} despre tine` : `Ce a învățat ${n} despre tine`;
      const sub = m.final ? 'Îl deschizi oricând din pagina ta. Se schimbă când îi corectezi ceva în chat.' : `Tu vorbești cu ${nume() || 'asistentul'} în chat. Aici se adună ce a înțeles.`;
      const pasi = ((m.minim && m.minim.pasi) || []).map((p) => h('li', { clasa: cls(`dt-${p.stare}`, fel(`pas:${p.id}`) === 'confirmat' && 'dt-abia') },
        h('span', { clasa: 'dt-punct' }, p.stare === 'gata' ? BIFA() : null), h('span', { text: p.titlu })));
      const inel = s('circle', { cx: 20, cy: 20, r: 16, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 5, 'stroke-linecap': 'round', transform: 'rotate(-90 20 20)', 'stroke-dasharray': C.toFixed(2), 'stroke-dashoffset': (C * (1 - gata / total)).toFixed(2), clasa: 'dt-inel', 'data-dash-de': areN(deDinainte) && deDinainte !== gata ? (C * (1 - deDinainte / total)).toFixed(2) : null });
      return h('header', { clasa: 'dt-cap' },
        h('div', { clasa: 'dt-cap-sus' }, h('span', { clasa: 'dt-ada', 'aria-hidden': 'true', text: initiala() }),
          h('div', { clasa: 'dt-cap-t' }, h('h1', { text: titlu }), h('div', { clasa: 'dt-sub', text: sub })),
          h('div', { clasa: 'dt-cat-e', 'aria-label': `${gata} din ${total} pași gata` },
            s('svg', { viewBox: '0 0 40 40', style: 'width:2.5rem;height:2.5rem', 'aria-hidden': 'true' }, s('circle', { cx: 20, cy: 20, r: 16, fill: 'none', stroke: 'var(--zona-tare)', 'stroke-width': 5 }), inel),
            h('div', {}, h('b', { text: `${gata} din ${total}` }), 'gata'))),
        h('ol', { clasa: 'dt-pasi' }, pasi));
    }

    // ---------- uneltele ----------

    function zUnelte(m) {
      const w = m.citit && m.citit.whatsapp;
      const wa = m.whatsapp;
      const MERGE = {
        email: 'am citit un email', calendar: 'am văzut agenda', drive: 'am deschis un document',
        whatsapp: LP.waCitit(m) && wa ? `am citit ${LP.cate((wa.grupuri || []).length, 'grup', 'grupuri')} și ${LP.cate((wa.conversatii || []).length, 'conversație', 'conversații')}` : w ? 'văd lista, n-am deschis nimic' : 'merge',
      };
      const u = m.unelte || [];
      const unelte = u.map((x) => {
        const merge = x.stare === 'merge';
        // la email, al doilea cont (Gmail secundar) se spune scurt pe placă și întreg în sertar
        const t = merge ? MERGE[x.id] + (x.id === 'email' && x.text && /^și /.test(x.text) ? '; legat și al doilea cont' : '') : x.stare === 'nu-merge' ? 'n-a mers încă' : (x.text || (x.id === 'whatsapp' ? 'scanezi codul din pagina ta' : 'nelegat'));
        return h('div', { clasa: cls('dt-unealta', merge && 'dt-merge', x.stare === 'nu-merge' && 'dt-nu-merge', fel(`unealta:${x.id}`) === 'confirmat' && 'dt-aprinsa', deschis(`u:${x.id}`) && 'dt-deschisa'), 'data-d': `u:${x.id}`, role: 'button', tabindex: '0', 'aria-expanded': String(deschis(`u:${x.id}`)) },
          (ICON[x.id] || ICON.drive)(), h('b', { text: x.titlu }), h('span', { text: t }));
      });
      const ales = u.find((x) => deschis(`u:${x.id}`));
      const n = u.filter((x) => x.stare === 'merge').length;
      return zona('unelte', 'Uneltele legate', `${n} din ${u.length || 4} merg`, [h('div', { clasa: 'dt-unelte' }, unelte),
        ales ? h('div', { clasa: 'dt-sertar' }, h('b', { text: ales.titlu }), ' ',
          ales.stare === 'merge' ? `merge: am încercat-o${ales.la ? ` pe ${LP.ziFara(ales.la)}` : ''}.${ales.text ? ` ${ales.text.charAt(0).toUpperCase()}${ales.text.slice(1)}.` : ''}` : ales.stare === 'nu-merge' ? `n-a mers${ales.la ? ` pe ${LP.ziFara(ales.la)}` : ''}: ${ales.text || 'fără alt semn'}. Îmi spui în chat când o legi din nou.` : `nu e legată încă${ales.text ? `: ${ales.text}` : ''}.`) : null], false);
    }

    // ---------- ce am citit ----------

    function zCitit(m) {
      const c = m.citit;
      const e = c.emailuri;
      const cal = c.calendar;
      const cost = c.cost;
      const corp = [];
      if (!e && !cal && !cost) corp.push(h('p', { clasa: 'dt-gol-zona', text: 'Încă n-am citit nimic. Aștept să-mi spui „pornește”.' }));
      else {
        const cifre = [];
        if (e && areN(e.citite)) {
          const de = e.trimise != null ? `din ${LP.numar(e.trimise)} trimise${e.primulAn ? ` din ${e.primulAn} încoace` : ''}` : e.primulAn ? `din ${e.primulAn} încoace` : null;
          cifre.push(h('div', { clasa: 'dt-cifra dt-mare' }, h('div', { clasa: 'dt-nr' }, cifraVie(e.citite, dinPrev((p) => p.citit.emailuri.citite))),
            h('div', { clasa: 'dt-et' }, 'emailuri scrise de tine, citite cu atenție', de ? h('small', { text: de }) : null)));
        }
        if (cal && areN(cal.intalniri)) {
          cifre.push(h('div', { clasa: 'dt-cifra' }, h('div', { clasa: 'dt-nr' }, cifraVie(cal.intalniri, dinPrev((p) => p.citit.calendar.intalniri))),
            h('div', { clasa: 'dt-et' }, 'întâlniri în calendar', cal.zile ? h('small', { text: `ultimele ${LP.cate(cal.zile, 'zi', 'zile')}` }) : null)));
        }
        if (cost) {
          const t = LP.tokeni(cost.tokeni);
          const d = deschis('c-cost');
          cifre.push(h('div', { clasa: cls('dt-cifra dt-cost', d && 'dt-deschisa'), 'data-d': 'c-cost', role: 'button', tabindex: '0', 'aria-expanded': String(d) },
            h('div', { clasa: 'dt-nr' }, areN(cost.tokeni) ? [h('b', { text: t.valoare }), h('span', { text: t.unitate })] : h('b', { text: '…' })),
            h('div', { clasa: 'dt-et' }, cost.inCurs && !areN(cost.tokeni) ? 'citesc acum; aici apare cât a costat' : 'cât a costat citirea', h('small', { text: 'din abonamentul tău, nimic în plus' }))));
        }
        corp.push(h('div', { clasa: 'dt-citit-sus', style: `--n:${cifre.length}` }, cifre));
        if (cost && deschis('c-cost')) {
          const ps = cost.peSurse || {};
          const parti = [areN(ps.emailuri) ? `${LP.tokeni(ps.emailuri).text} pentru emailuri, calendar și documente` : null, areN(ps.whatsapp) ? `${LP.tokeni(ps.whatsapp).text} pentru WhatsApp` : null].filter(Boolean);
          corp.push(h('div', { clasa: 'dt-sertar' }, h('b', { text: areN(cost.tokeni) ? `Cât a costat: ${LP.tokeni(cost.tokeni).lung}.` : 'Citesc acum.' }), ' ',
            parti.length ? `${mare(parti.join('; '))}. ` : '', 'Intră în abonamentul tău: nu plătești nimic în plus.', areN(cost.minute) ? ` Am citit în ${LP.cate(cost.minute, 'minut', 'minute')}.` : '',
            h('div', { clasa: 'dt-sursa', text: cost.sursa === 'sesiune' ? 'Măsurat din sesiunea în care am citit.' : cost.sursa === 'asistent' ? 'Spus de mine, nemăsurat.' : '' })));
        }
        const b = LP.bareAni(e, azi().getFullYear());
        if (b.bare.length) {
          const pb = dinPrev((p) => p.citit.emailuri.peAni) || null;
          const avea = (an) => !!(pb && pb.some((x) => x.an === an && x.citite));
          const ultime = b.bare.filter((x) => !x.goala).slice(-2).map((x) => x.an);
          const d = deschis('c-ani');
          corp.push(h('div', { clasa: cls('dt-ani', d && 'dt-deschisa'), 'data-d': 'c-ani', role: 'button', tabindex: '0', 'aria-expanded': String(d) },
            h('div', { clasa: 'dt-subtitlu dt-prim', text: 'Câte am citit din fiecare an' }),
            h('div', { clasa: 'dt-ani-bare', style: `--ani:${b.bare.length}` }, b.bare.map((x, i) => h('div', { clasa: cls('dt-bara', x.goala && 'dt-goala', PREV && !x.goala && !avea(x.an) && 'dt-creste'), style: PREV && !x.goala && !avea(x.an) ? `--i:${b.bare.length - i}` : null, title: `${x.an}: ${x.citite == null ? 'niciunul citit' : LP.cate(x.citite, 'citit', 'citite')}` },
              ultime.includes(x.an) ? h('span', { clasa: 'dt-n', text: String(x.citite) }) : null, h('i', { style: `height:${x.inaltime}%` })))),
            h('div', { clasa: 'dt-ani-ax', style: `--ani:${b.bare.length}` }, b.bare.map((x) => h('span', { text: b.axa.includes(x.an) ? String(x.an) : '' })))));
          if (d) {
            corp.push(h('div', { clasa: 'dt-sertar' }, h('b', { text: 'Pe ani: trimise / citite de mine.' }), ' Din fiecare an am ales câteva, mai multe din ultimele luni. Așa văd și cum scriai acum zece ani, nu doar azi.',
              h('div', { clasa: 'dt-inventar' }, b.bare.slice().reverse().map((x) => h('div', {}, `${x.an} `, h('span', { text: x.trimise == null ? '–' : LP.numar(x.trimise) }), ' / ', h('b', { text: x.citite == null ? '–' : LP.numar(x.citite) })))),
              e.la ? h('div', { clasa: 'dt-sursa', text: `Citite până pe ${LP.ziFara(e.la)}.` }) : null));
          }
        }
        if (cost && cost.inCurs) corp.push(h('div', { clasa: 'dt-acum-citesc' }, h('i'), 'Citesc acum…'));
      }
      (c.limite || []).forEach((a) => corp.push(linieLacat(`limita:${a.text}`, a)));
      if (e && areN(e.adrese)) {
        corp.push(h('div', { clasa: 'dt-necitit' }, PLIC(), h('span', { text: `${e.adrese === 1 ? 'Am citit de la o adresă a ta' : `Am citit de la ${e.adrese} adrese ale tale`}.${areN(e.nuSeCitesc) && e.nuSeCitesc > 0 ? ` ${mare(LP.cate(e.nuSeCitesc, 'email', 'emailuri'))} n-am deschis: sunt cu adresele pe care le-ai scos.` : ''}` })));
      }
      waInventar(m).forEach((x) => corp.push(x));
      const ani = b0(e);
      const sub = cost && cost.inCurs ? 'citesc acum…' : [ani ? `emailuri ${ani}` : null, LP.waCitit(m) && c.whatsapp.deLa ? `WhatsApp din ${LP.lunaAn(c.whatsapp.deLa)}` : null].filter(Boolean).join(' · ');
      return zona('citit', 'Ce am citit', sub, corp, true);
    }
    const b0 = (e) => { const b = LP.bareAni(e, azi().getFullYear()).bare; return b.length ? `${b[0].an}–${b[b.length - 1].an}` : null; };
    function linieLacat(cheie, a) {
      const d = deschis(cheie);
      return h('div', { clasa: cls('dt-necitit dt-apasa', anim(cheie)), 'data-d': cheie, role: 'button', tabindex: '0', 'aria-expanded': String(d) },
        LACAT('dt-ic'), h('span', { clasa: 'dt-crestere', text: mare(a.text) }), eticheta(a.stare),
        d ? h('div', { clasa: 'dt-mai dt-pe-rand' }, deUnde(a)) : null);
    }

    // inventarul WhatsApp, în „Ce am citit”: întâi doar nume și cifre, apoi ce s-a citit
    function waInventar(m) {
      const c = m.citit.whatsapp;
      const w = m.whatsapp;
      if (!c && !w) return [];
      const l = [h('div', { clasa: 'dt-subtitlu', text: 'Pe WhatsApp' })];
      const citit = LP.waCitit(m);
      const scoase = (w && w.scoase) || [];
      if (c && citit) {
        l.push(h('p', { clasa: 'dt-wa-nota' }, 'Am citit ', h('b', { text: LP.cate(c.mesaje, 'mesaj', 'mesaje') }), c.deLa ? [', din ', h('b', { text: LP.lunaAn(c.deLa) }), ': atât a dat telefonul la legare; de acum le am pe toate.'] : '.',
          areN(c.aleTale) ? [' ', h('b', { text: LP.numar(c.aleTale) }), ` ${c.aleTale === 1 ? 'e scris' : 'sunt scrise'} de tine.`] : ''));
      } else if (m.citit.cost && m.citit.cost.inCurs && scoase.length) {
        l.push(h('p', { clasa: 'dt-wa-nota' }, h('span', { clasa: 'dt-acum-citesc dt-in-rand' }, h('i'), `Citesc acum${w ? `: ${LP.cate((w.grupuri || []).length, 'grup', 'grupuri')} și ${LP.cate((w.conversatii || []).length, 'conversație', 'conversații')}` : ''}…`)));
      } else {
        l.push(h('p', { clasa: 'dt-wa-nota', text: 'Deocamdată văd doar numele și câte mesaje sunt. N-am deschis nimic. Spune-mi în chat ce să nu citesc.' }));
      }
      const lista = !citit || deschis('c-wa');
      if (lista && w) {
        const nume = (x) => x.nume || 'un contact fără nume';
        const it = (icon, x, scos) => (scos
          ? h('div', { clasa: cls('dt-scos', fel(`scos:${x.nume}`) === 'nou' && 'dt-stinge') }, LACAT('dt-ic'), h('span', { clasa: 'dt-nm', text: nume(x) }), h('span', { clasa: 'dt-eticheta dt-e-scos' }, LACAT(''), 'nu o citesc'))
          : h('div', {}, icon(), h('span', { clasa: 'dt-nm', text: nume(x) }), h('b', { text: LP.numar(x.mesaje) })));
        const grupuri = (w.grupuri || []).slice().sort((a, b) => (b.mesaje || 0) - (a.mesaje || 0));
        const doi = (w.conversatii || []).slice().sort((a, b) => (b.mesaje || 0) - (a.mesaje || 0));
        l.push(h('div', { clasa: 'dt-wa-inv' }, grupuri.map((g) => it(I_GRUP, g)), scoase.filter((x) => x.fel === 'grup').map((x) => it(I_GRUP, x, true)),
          doi.map((g) => it(I_OM, g)), scoase.filter((x) => x.fel !== 'grup').map((x) => it(I_OM, x, true))));
      }
      if (citit && w) l.push(h('span', { clasa: 'dt-lista-wa', 'data-d': 'c-wa', role: 'button', tabindex: '0', 'aria-expanded': String(deschis('c-wa')), text: lista ? 'Ascunde lista' : 'Lista întreagă, cu cifre' }));
      if (scoase.length && (citit || (m.citit.cost && m.citit.cost.inCurs))) {
        const t = scoase.map((x) => (x.fel === 'grup' ? `grupul „${x.nume}”` : x.fel === 'in-doi' ? `conversația cu ${x.nume}` : `„${x.nume}”`));
        l.push(h('div', { clasa: 'dt-necitit' }, LACAT('dt-ic'), h('span', { text: `Pe WhatsApp n-am deschis: ${t.length > 1 ? `${t.slice(0, -1).join(', ')} și ${t[t.length - 1]}` : t[0]}, cum ai cerut.` })));
      }
      return l;
    }

    // ---------- cine ești ----------

    // Așezarea organizațiilor și a proiectelor în jurul omului: până la patru, în colțuri (ca în machetă), fiecare
    // proiect sub organizația lui; mai multe, pe două coloane, cu omul deasupra.
    function asazaCine(l) {
      const org = l.filter((x) => x.fel !== 'proiect');
      const pr = l.filter((x) => x.fel === 'proiect');
      if (l.length <= 4) {
        const sloturi = { TS: [8, 14], TD: [276, 14], JS: [8, 222], JD: [276, 222] };
        const ocupat = {};
        const loc = new Map();
        const pune = (x, pref) => { const k = pref.find((p) => !ocupat[p]); if (k) { ocupat[k] = true; loc.set(x, sloturi[k]); } };
        org.slice(0, 2).forEach((x, i) => pune(x, i === 0 ? ['TS', 'TD', 'JS', 'JD'] : ['TD', 'TS', 'JD', 'JS']));
        pr.forEach((x) => {
          const o = org.find((y) => LP.fara(y.nume) === LP.fara(x.alCui));
          const sus = o && loc.get(o);
          pune(x, sus ? (sus[0] === 8 ? ['JS', 'JD', 'TS', 'TD'] : ['JD', 'JS', 'TD', 'TS']) : ['JS', 'JD', 'TS', 'TD']);
        });
        org.slice(2).forEach((x) => pune(x, ['TS', 'TD', 'JS', 'JD']));
        const jos = [...loc.values()].some((p) => p[1] === 222);
        return { pozitii: loc, centru: [240, jos ? 150 : 150], inaltime: jos ? 300 : 200, sus: false };
      }
      const loc = new Map();
      [...org, ...pr].forEach((x, i) => loc.set(x, [i % 2 ? 276 : 8, 110 + Math.floor(i / 2) * 96]));
      return { pozitii: loc, centru: [240, 50], inaltime: 110 + Math.ceil(l.length / 2) * 96, sus: true };
    }
    function zCine(m) {
      const l = m.cine.organizatii || [];
      const corp = [];
      // 1.24 (metodologia 1.6): Miza și Misiunea, cu numele lor în față, primele; lipsă, nimic
      const cuNume = (cheie, nume, a) => (a ? rand(cheie, a, { stanga: h('span', { clasa: 'dt-numele', text: nume }) }) : null);
      corp.push(cuNume('miza', 'Miza', m.cine.miza), cuNume('misiunea', 'Misiunea', m.cine.misiunea));
      if (l.length) {
        const A_ = asazaCine(l);
        const [cx, cy] = A_.centru;
        const linii = [];
        const noduri = [];
        for (const [x, [px, py]] of A_.pozitii) {
          const k = `org:${x.nume}`;
          linii.push(s('line', { clasa: cls('dt-legatura', x.stare === 'dedus' ? 'dt-l-prop' : 'dt-l-conf'), x1: px + 98, y1: A_.sus ? py : py + 32, x2: cx, y2: cy }));
          if (x.fel === 'proiect') {
            const o = l.find((y) => y.fel !== 'proiect' && LP.fara(y.nume) === LP.fara(x.alCui));
            const po = o && A_.pozitii.get(o);
            if (po) linii.push(s('line', { clasa: 'dt-legatura', x1: po[0] + 98, y1: po[1] + 64, x2: px + 98, y2: py, 'stroke-dasharray': '2 4' }));
          }
          const c = x.stare ? LP.CLASA[x.stare] : 'simplu';
          const t2 = x.fel === 'proiect' ? (x.alCui ? `proiect, ${x.alCui}` : 'proiect') : (x.ce || (x.fel === 'organizatie' ? 'organizație' : ''));
          const semn = x.stare === 'dedus' ? s('text', { x: 0, y: 4, 'text-anchor': 'middle', text: '?' }) : x.stare ? s('path', { d: 'M-4 0.5l2.5 2.5 5-5.5' }) : null;
          noduri.push(s('g', { clasa: cls('dt-nod', `dt-st-${c}`, anim(k), deschis(k) && 'dt-deschis'), 'data-d': k, tabindex: '0', role: 'button', 'aria-label': `${x.nume}: ${t2}` },
            s('rect', { x: px, y: py, width: 196, height: 64, rx: 14 }),
            s('text', { clasa: 'dt-t1', x: px + 14, y: py + 27, text: scurtat(x.nume, 20) }),
            s('text', { clasa: 'dt-t2', x: px + 14, y: py + 48, text: scurtat(t2, 25) }),
            // mișcarea pe grupul dinăuntru: o animație CSS de transformare ar înlocui `translate` și ar muta semnul
            semn ? s('g', { transform: `translate(${px + 180} ${py + 16})` }, s('g', { clasa: 'dt-semn' }, s('circle', { r: 9 }), semn)) : null,
            x.stare === 'corectat' || x.stare === 'spus' ? s('text', { clasa: 'dt-t3', x: px + 14, y: py + 82, text: LP.ETICHETA[x.stare] }) : null));
        }
        const prenume = String((m.om && m.om.nume) || 'tu').split(/\s+/)[0];
        corp.push(s('svg', { clasa: 'dt-harta', viewBox: `0 0 480 ${A_.inaltime}`, role: 'img', 'aria-label': 'Tu, organizațiile și proiectele tale' }, linii,
          s('g', { clasa: 'dt-eu' }, s('circle', { cx, cy, r: 40 }), s('text', { x: cx, y: cy, 'text-anchor': 'middle', text: scurtat(prenume, 10) }), s('text', { clasa: 'dt-mic', x: cx, y: cy + 17, 'text-anchor': 'middle', text: 'tu' })), noduri));
        const ales = l.find((x) => deschis(`org:${x.nume}`));
        corp.push(ales ? h('div', { clasa: 'dt-sertar' }, h('b', { text: ales.nume }), ales.fel ? ` · ${ales.fel === 'proiect' ? `proiect${ales.alCui ? `, ${ales.alCui}` : ''}` : 'organizație'}` : '',
          ales.ce ? h('div', { text: mare(ales.ce) }) : null, ales.stare === 'corectat' && ales.vechi ? h('s', { clasa: 'dt-vechi', text: ales.vechi }) : null, deUnde(ales))
          : indemn('Apasă pe o organizație sau pe un proiect ca să vezi de unde știu.'));
      }
      (m.cine.afirmatii || []).forEach((a) => corp.push(rand(`cine:${a.text}`, a)));
      return zona('cine', 'Cine ești', l.length ? 'organizațiile și proiectele tale' : null, corp.filter(Boolean), false);
    }

    // ---------- oamenii ----------

    // Locurile bulelor, din machetă, în ordinea mărimii: cei cu cele mai multe emailuri, aproape de tine.
    const SLOTURI = [[150, 150], [370, 150], [140, 300], [260, 66], [260, 330], [366, 298], [455, 360], [46, 360], [466, 222], [58, 58], [462, 58], [50, 226]];
    function culori(m) {
      const lista = ((m.oameni && m.oameni.categorii && m.oameni.categorii.lista) || []).slice();
      ((m.oameni && m.oameni.oameni) || []).forEach((o) => { if (o.categorie && !lista.some((c) => LP.fara(c) === LP.fara(o.categorie))) lista.push(o.categorie); });
      return { lista, nuanta: (c) => { const i = lista.findIndex((x) => LP.fara(x) === LP.fara(c)); return i < 0 ? 5 : i % 6; } };
    }
    function zOameni(m) {
      const O = m.oameni;
      const toti = (O.oameni || []).slice().sort((a, b) => (b.emailuri || 0) - (a.emailuri || 0));
      const pe = toti.slice(0, SLOTURI.length);
      const restul = toti.slice(SLOTURI.length);
      const max = Math.max(1, ...toti.map((o) => o.emailuri || 0));
      const K = culori(m);
      const corp = [];
      if (pe.length) {
        const cx = 260;
        const cy = 212;
        const fire = [];
        const bule = [];
        let jos = cy + 30;
        let sus = cy - 30;
        pe.forEach((o, i) => {
          const [x, y] = SLOTURI[i];
          const r = LP.razaBula(o.emailuri, max);
          const k = `om:${o.nume}`;
          const n = K.nuanta(o.categorie);
          const lx = Math.min(Math.max(x, 66), 454);
          const c = o.stare ? LP.CLASA[o.stare] : 'simplu';
          const f = fel(k);
          // la o corectură de categorie, bula pleacă din culoarea de dinainte; semnul WhatsApp nou apare cu un salt
          const vechi = f === 'corectat' || f === 'schimbat' ? dinPrev((p) => p.oameni.oameni.find((q) => q.nume === o.nume)) : null;
          const deCul = vechi && vechi.categorie && LP.fara(vechi.categorie) !== LP.fara(o.categorie) ? K.nuanta(vechi.categorie) : null;
          fire.push(s('line', { clasa: 'dt-fir-om', x1: cx, y1: cy, x2: x, y2: y }));
          const waNou = !!(o.whatsapp && vechi && !vechi.whatsapp);
          bule.push(s('g', { clasa: cls('dt-om', `dt-st-${c}`, anim(k), deschis(k) && 'dt-deschis', deCul != null && 'dt-schimba-cul', waNou && 'dt-intra-wa'), 'data-d': k, tabindex: '0', role: 'button', 'aria-label': `${o.nume}${o.rol ? `, ${o.rol}` : ''}${o.emailuri ? `, ${LP.cate(o.emailuri, 'email', 'emailuri')}` : ''}`, style: deCul != null ? `--de-plin: var(--nuanta-${deCul}); --de-linie: var(--nuanta-${deCul}t)` : null },
            s('circle', { clasa: 'dt-halou', cx: x, cy: y, r }),
            s('circle', { clasa: 'dt-b', cx: x, cy: y, r, fill: `var(--nuanta-${n})`, stroke: `var(--nuanta-${n}t)` }),
            s('text', { clasa: 'dt-nume', x: lx, y: y + r + 15, text: scurtat(o.nume, 18) }),
            o.rol ? s('text', { x: lx, y: y + r + 30, text: scurtat(o.rol, 24) }) : null,
            o.stare === 'corectat' || o.stare === 'spus' ? s('text', { clasa: 'dt-cor', x: lx, y: y + r + (o.rol ? 45 : 30), text: LP.ETICHETA[o.stare] }) : null,
            o.whatsapp ? s('g', { transform: `translate(${(x + r * 0.74).toFixed(1)} ${(y - r * 0.74).toFixed(1)})` }, s('g', { clasa: 'dt-wa-semn' }, s('circle', { r: 8.5 }), s('path', { d: WA_CALE }))) : null));
          jos = Math.max(jos, y + r + (o.stare === 'corectat' || o.stare === 'spus' ? 50 : 36));
          sus = Math.min(sus, y - r - 12);
        });
        // cu puțini oameni, desenul se strânge în jurul lor (fără loc gol deasupra)
        const top = Math.max(0, Math.floor(sus));
        const H = Math.ceil(jos) + 4 - top;
        corp.push(s('svg', { clasa: 'dt-harta', viewBox: `0 ${top} 520 ${H}`, role: 'img', 'aria-label': 'Oamenii cu care lucrezi' }, fire,
          s('g', { clasa: 'dt-eu' }, s('circle', { cx, cy, r: 22 }), s('text', { x: cx, y: cy + 5, 'text-anchor': 'middle', style: 'font-size:13px', text: 'tu' })), bule)); // px: în desen (SVG cu viewBox)
      }
      if (restul.length) corp.push(h('p', { clasa: 'dt-restul' }, h('b', { text: `Încă ${restul.length}: ` }), restul.map((o, i) => [i ? ', ' : '', h('span', { clasa: 'dt-apasa-text', 'data-d': `om:${o.nume}`, role: 'button', tabindex: '0', text: o.emailuri ? `${o.nume} (${LP.numar(o.emailuri)})` : o.nume })])));
      // legenda: categoriile folosite, cu câți oameni; semnul WhatsApp; starea categoriilor
      const cats = K.lista.filter((c) => toti.some((o) => LP.fara(o.categorie) === LP.fara(c)) || !toti.length);
      const cs = O.categorii;
      const legenda = h('div', { clasa: 'dt-legenda' },
        cats.map((c) => { const n = toti.filter((o) => LP.fara(o.categorie) === LP.fara(c)).length; return h('span', { clasa: 'dt-cat' }, h('i', { style: `background:var(--nuanta-${K.nuanta(c)}t)` }), n ? `${c} · ${n}` : c); }),
        toti.some((o) => o.whatsapp) ? h('span', { clasa: 'dt-cat' }, s('svg', { viewBox: '-9 -9 18 18', style: 'width:1.125rem;height:1.125rem;margin:-.1875rem -.125rem -.1875rem -.1875rem', 'aria-hidden': 'true' }, s('g', { clasa: 'dt-wa-semn' }, s('circle', { r: 8 }), s('path', { d: WA_CALE }))), 'și pe WhatsApp') : null,
        h('span', { style: 'margin-left:auto' }),
        cs && cs.stare ? h('span', { clasa: cls('dt-apasa', anim('categorii')), 'data-d': 'categorii', role: 'button', tabindex: '0', 'aria-expanded': String(deschis('categorii')), title: 'Categoriile' }, eticheta(cs.stare, cs.stare === 'dedus' ? 'categoriile: de confirmat' : null)) : null);
      corp.push(legenda);
      if (cs && deschis('categorii')) corp.push(h('div', { clasa: 'dt-sertar' }, h('b', { text: 'Categoriile: ' }), (cs.lista || []).join(', ') || cs.text, cs.stare === 'corectat' && cs.vechi ? h('s', { clasa: 'dt-vechi', text: cs.vechi }) : null, deUnde(cs)));
      const o = toti.find((x) => deschis(`om:${x.nume}`));
      if (o) {
        const sus = [o.categorie, o.emailuri ? `${LP.cate(o.emailuri, 'email', 'emailuri')}${o.ani ? `, ${o.ani.de === o.ani.pana ? o.ani.de : `${o.ani.de}–${o.ani.pana}`}` : ''}` : null,
          o.whatsapp && areN(o.whatsapp.mesaje) ? `${LP.cate(o.whatsapp.mesaje, 'mesaj', 'mesaje')} pe WhatsApp, în doi` : null, o.organizatie].filter(Boolean).join(' · ');
        corp.push(h('div', { clasa: 'dt-sertar' }, h('b', { text: `${o.nume}${o.rol ? `, ${o.rol}` : ''}` }), sus ? ` · ${sus}` : '',
          o.ce ? h('div', {}, h('span', { clasa: 'dt-et-mica', text: 'Vă scrieți: ' }), o.ce) : null,
          o.cum ? h('div', {}, h('span', { clasa: 'dt-et-mica', text: 'Cum îi scrii: ' }), o.cum) : null,
          o.stare === 'corectat' && o.vechi ? h('s', { clasa: 'dt-vechi', text: o.vechi }) : null, deUnde(o)));
      } else if (pe.length) corp.push(indemn('Mărimea arată câte emailuri v-ați scris. Apasă pe un om ca să vezi pentru ce vă scrieți.'));
      const ani = toti.filter((x) => x.ani);
      const sub = ani.length ? `după emailuri, ${Math.min(...ani.map((x) => x.ani.de))}–${Math.max(...ani.map((x) => x.ani.pana))}` : toti.length ? 'după emailuri' : null;
      return zona('oameni', 'Oamenii cu care lucrezi', sub, corp, false);
    }

    // ---------- timpul și promisiunile ----------

    function zTimp(m) {
      const T = m.timp;
      const corp = [];
      if ((T.parti || []).length) {
        const C = 2 * Math.PI * 52;
        const seg = LP.inelTimp(T.parti, C);
        const d = deschis('timp');
        const cal = m.citit && m.citit.calendar;
        corp.push(h('div', { clasa: cls('dt-timp', d && 'dt-deschisa', SCH.zone.includes('timp') && 'dt-intra'), 'data-d': 'timp', role: 'button', tabindex: '0', 'aria-expanded': String(d) },
          s('svg', { viewBox: '0 0 150 150', role: 'img', 'aria-label': 'Unde îți merge timpul' }, s('g', { clasa: 'dt-gogoasa' }, seg.map((x) => s('circle', { clasa: 'dt-seg', cx: 75, cy: 75, r: 52, stroke: x.rest ? 'var(--zona-tare)' : `var(--nuanta-${x.nuanta}t)`, 'stroke-dasharray': `${Math.max(0.5, x.lungime - 2).toFixed(2)} ${(C - x.lungime + 2).toFixed(2)}`, 'stroke-dashoffset': (-x.start).toFixed(2), transform: 'rotate(-90 75 75)' }))),
            areN(T.ore) ? [s('text', { clasa: 'dt-mijloc', x: 75, y: 78, text: `${LP.numar(T.ore)} h` }), T.zile ? s('text', { clasa: 'dt-mijloc-sub', x: 75, y: 95, text: `în ${LP.cate(T.zile, 'zi', 'zile')}` }) : null] : null),
          h('ul', {}, seg.map((x) => h('li', {}, h('i', { style: `background:${x.rest ? 'var(--zona-tare)' : `var(--nuanta-${x.nuanta}t)`}` }), h('span', { text: x.rest ? 'restul' : x.nume }), h('b', { text: `${Math.round(x.procent)}%` }))))));
        if (d) corp.push(h('div', { clasa: 'dt-sertar' }, cal && areN(cal.intalniri) ? `Din ${LP.cate(cal.intalniri, 'întâlnire', 'întâlniri')}${cal.deLa && cal.panaLa ? `, ${LP.ziFara(cal.deLa)} – ${LP.ziFara(cal.panaLa)}` : ''}, și din emailurile trimise atunci.` : `Din calendarul pe ${LP.cate(T.zile || 90, 'zi', 'zile')} și din emailurile trimise atunci.`));
      }
      (T.observatii || []).forEach((a) => {
        const k = `obs:${a.text}`;
        const intrebare = /\?\s*$/.test(a.text) || (a.stare && a.stare !== 'dedus') ? null : ' Așa vrei să fie?';
        corp.push(h('div', { clasa: cls('dt-observatie dt-apasa', anim(k)), 'data-d': k, role: 'button', tabindex: '0', 'aria-expanded': String(deschis(k)) },
          h('span', { clasa: 'dt-ada', 'aria-hidden': 'true', text: initiala() }),
          h('div', { clasa: 'dt-obs-t' }, h('span', { text: `${mare(a.text)}${/[.?!]$/.test(a.text) ? '' : '.'}${intrebare || ''}` }), a.stare && a.stare !== 'dedus' ? [' ', eticheta(a.stare)] : null,
            deschis(k) ? h('div', { clasa: 'dt-mai' }, deUnde(a)) : null)));
      });
      if ((T.promisiuni || []).length) {
        corp.push(subtitlu('Ce ai promis și încă așteaptă'));
        const z = new Date(); const aziZ = `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`;
        T.promisiuni.forEach((a) => corp.push(rand(`promis:${a.text}`, a, {
          mic: [a.cui ? `pentru ${a.cui}` : null, a.stare === 'facut' ? 'făcut' : null].filter(Boolean).join(' · ') || null,
          dreapta: a.panaLa ? h('span', { clasa: cls('dt-termen', a.stare !== 'facut' && a.panaLa < aziZ && 'dt-trecut'), text: LP.ziScurta(a.panaLa) }) : null,
          extra: [a.panaLa ? `Termenul: ${LP.ziScurta(a.panaLa)}.` : null],
        })));
      }
      const sub = T.zile ? `calendarul pe ${LP.cate(T.zile, 'zi', 'zile')}` : null;
      return zona('timp', 'Unde îți merge timpul', sub, corp, false);
    }

    function zLucru(m) {
      const L = m.lucru;
      const corp = [];
      const ore = L.ore;
      if (ore && ore.some((x) => x > 0)) {
        const mx = Math.max(...ore);
        const d = deschis('ore');
        const texte = m.voce && m.voce.masurat && m.voce.masurat.texte;
        corp.push(h('div', { clasa: cls('dt-ore-bloc', d && 'dt-deschisa'), 'data-d': 'ore', role: 'button', tabindex: '0', 'aria-expanded': String(d) },
          h('div', { clasa: 'dt-subtitlu dt-prim', text: 'Când scrii emailuri, pe ore' }),
          h('div', { clasa: 'dt-ore' }, ore.map((v, i) => h('i', { clasa: v < mx * 0.45 ? 'dt-slab' : '', style: `height:${Math.max(3, v / mx * 100)}%`, title: `${i}:00 · ${v}` }))),
          h('div', { clasa: 'dt-ore-ax' }, ['0', '6', '12', '18', '24'].map((t) => h('span', { text: t })))));
        if (d) corp.push(h('div', { clasa: 'dt-sertar', text: texte ? `Din orele celor ${LP.cate(texte, 'email', 'emailuri')} scrise de tine.` : 'Din orele emailurilor scrise de tine.' }));
      }
      (L.afirmatii || []).forEach((a) => corp.push(rand(`lucru:${a.text}`, a)));
      return zona('lucru', 'Cum lucrezi', 'din ritmul tău', corp, false);
    }

    // ---------- prioritățile ----------

    function zPrio(m) {
      const Pr = m.prioritati;
      const luni = (Pr.luni || []).slice().sort((a, b) => a.loc - b.loc);
      const l = luni.map((a, i) => rand(`prio:${a.text}`, a, { stanga: h('span', { clasa: 'dt-loc', text: String(a.loc || i + 1) }) }));
      const an = (Pr.an || []).map((a) => rand(`an:${a.text}`, a));
      return zona('prioritati', 'Prioritățile', 'în ordinea ta', h('div', { clasa: 'dt-prio' },
        luni.length ? h('div', {}, subtitlu('În 1–3 luni'), h('div', {}, l)) : null,
        an.length ? h('div', {}, subtitlu('În anul ce vine'), an) : null), false);
    }

    // ---------- cum scrii ----------

    const forma = (x, gol) => (x.text ? `„${x.text}”` : gol);
    function teanc(et, l, gol) {
      const p = l.filter((x) => areN(x.procent) && x.procent > 0);
      if (!p.length) return null;
      const NUANTE = [1, 0, 5, 2, 3, 4];
      return h('div', { clasa: 'dt-teanc' }, h('div', { clasa: 'dt-teanc-et', text: et }),
        h('div', { clasa: 'dt-teanc-bara' }, p.map((x, i) => h('span', { style: `flex:${x.procent};background:var(--nuanta-${NUANTE[i % 6]});color:var(--nuanta-${NUANTE[i % 6]}t)`, title: `${forma(x, gol)} ${x.procent}%`, text: `${forma(x, gol)} ${Math.round(x.procent)}%` }))));
    }
    function zVoce(m) {
      const V = m.voce;
      const M = V.masurat;
      const K = culori(m);
      const corp = [];
      if (M) {
        const cifre = [];
        if (areN(M.cuvintePeFraza)) {
          const f = M.fraze || [];
          const mx = Math.max(1, ...f);
          cifre.push(h('div', { clasa: cls('dt-cifra', deschis('v-fraze') && 'dt-deschisa'), 'data-d': 'v-fraze', role: 'button', tabindex: '0', 'aria-expanded': String(deschis('v-fraze')) },
            h('div', { clasa: 'dt-nr', text: LP.zecimal(M.cuvintePeFraza, 0) }), h('div', { clasa: 'dt-et', text: 'cuvinte într-o frază, de obicei' }),
            f.length ? h('div', { clasa: 'dt-mini' }, f.map((v) => h('i', { style: `height:${Math.max(4, v / mx * 100)}%` }))) : null));
        }
        if (areN(M.diacriticeTexte)) {
          const C = 2 * Math.PI * 17;
          cifre.push(h('div', { clasa: cls('dt-cifra', deschis('v-dia') && 'dt-deschisa'), 'data-d': 'v-dia', role: 'button', tabindex: '0', 'aria-expanded': String(deschis('v-dia')) },
            s('svg', { clasa: 'dt-inel-mic', viewBox: '0 0 44 44', 'aria-hidden': 'true' }, s('circle', { cx: 22, cy: 22, r: 17, fill: 'none', stroke: 'var(--zona-tare)', 'stroke-width': 6 }), s('circle', { cx: 22, cy: 22, r: 17, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 6, 'stroke-dasharray': `${(C * M.diacriticeTexte / 100).toFixed(2)} ${C.toFixed(2)}`, transform: 'rotate(-90 22 22)' })),
            h('div', { clasa: 'dt-nr', text: `${Math.round(M.diacriticeTexte)}%` }), h('div', { clasa: 'dt-et', text: 'din texte au diacritice; depinde de cui scrii' })));
        }
        const ex = (M.expresii || []).slice().sort((a, b) => (b.de || 0) - (a.de || 0));
        if (ex.length && areN(ex[0].de)) {
          cifre.push(h('div', { clasa: cls('dt-cifra', deschis('v-vorbe') && 'dt-deschisa'), 'data-d': 'v-vorbe', role: 'button', tabindex: '0', 'aria-expanded': String(deschis('v-vorbe')) },
            h('div', { clasa: 'dt-nr', text: `${ex[0].de}×` }), h('div', { clasa: 'dt-et', text: `„${ex[0].text}”, expresia ta cea mai deasă` })));
        }
        if (cifre.length) corp.push(h('div', { clasa: 'dt-voce-sus', style: `--n:${cifre.length}` }, cifre));
        const din = M.texte ? `Măsurat pe ${LP.cate(M.texte, 'email scris', 'emailuri scrise')} de tine.` : null;
        if (deschis('v-fraze') && M.fraze && M.fraze.length) {
          const f = M.fraze;
          const et = ['până la 5 cuvinte', 'între 6 și 10', 'între 11 și 15', 'între 16 și 20', 'peste 20'];
          corp.push(h('div', { clasa: 'dt-sertar' }, `Frazele tale: ${f.map((v, i) => `${Math.round(v)}% ${et[i] || ''}`.trim()).join(', ')}.`, areN(M.cuvintePeText) ? ` Un email are, de obicei, ${LP.cate(M.cuvintePeText, 'cuvânt', 'cuvinte')}.` : '', din ? h('div', { clasa: 'dt-sursa', text: din }) : null));
        }
        if (deschis('v-dia')) {
          const pc = (M.peCategorii || []).filter((x) => areN(x.diacriticeTexte));
          corp.push(h('div', { clasa: 'dt-sertar' }, pc.length ? `Cu diacritice, pe categorii: ${pc.map((x) => `${x.categorie} ${Math.round(x.diacriticeTexte)}%`).join(', ')}.` : 'Cât la sută din textele care le-ar cere au diacritice.',
            areN(M.diacriticeCuvinte) ? ` Din cuvinte, ${LP.zecimal(M.diacriticeCuvinte, 1)}% au diacritice.` : '', din ? h('div', { clasa: 'dt-sursa', text: din }) : null));
        }
        if (deschis('v-vorbe') && ex.length) corp.push(h('div', { clasa: 'dt-sertar' }, `${ex.map((x) => `„${x.text}” în ${LP.cate(x.de, 'text', 'texte')}`).join(', ')}.`, din ? h('div', { clasa: 'dt-sursa', text: din }) : null));
        const tInc = teanc('Cum începi', M.incepe || [], 'direct, fără salut');
        const tInch = teanc('Cum închei', M.incheie || [], 'fără încheiere');
        if (tInc) corp.push(tInc);
        if (tInch) corp.push(tInch);
        if (ex.length) corp.push(h('div', { clasa: 'dt-vorbe' }, ex.slice(0, 6).map((x) => h('span', { clasa: 'dt-vorba' }, `„${x.text}”`, areN(x.de) ? h('small', { text: `${x.de}×` }) : null))));
      }
      if ((V.categorii || []).length) {
        corp.push(subtitlu('Diferă după cui scrii'));
        V.categorii.forEach((a) => {
          const pc = M && (M.peCategorii || []).find((x) => LP.fara(x.categorie) === LP.fara(a.categorie));
          const n = K.nuanta(a.categorie);
          corp.push(rand(`voce:${a.categorie || a.text}`, a, {
            text: a.categorie ? `${mare(a.categorie)}: ${a.text}` : mare(a.text),
            vechi: a.vechi ? (a.categorie ? `${mare(a.categorie)}: ${a.vechi}` : a.vechi) : null,
            stanga: h('i', { clasa: 'dt-punct-cat', style: `background:var(--nuanta-${n}t)` }),
            mic: pc && areN(pc.diacriticeTexte) ? h('span', { clasa: 'dt-dia' }, 'cu diacritice ', h('span', { clasa: 'dt-pista' }, h('i', { style: `width:${Math.round(pc.diacriticeTexte)}%` })), ` ${Math.round(pc.diacriticeTexte)}%`) : null,
            extra: [pc && areN(pc.texte) ? `Măsurat pe ${LP.cate(pc.texte, 'text', 'texte')} către ${a.categorie}.` : null],
          }));
        });
      }
      (V.forma || []).forEach((a, i) => { if (!i) corp.push(subtitlu('Forma')); corp.push(rand(`forma:${a.text}`, a)); });
      const mostra = (V.mostre || []).find((x) => x.registru === 'email');
      if (mostra) corp.push(h('div', { clasa: 'dt-mostra' }, h('small', { text: 'O frază de-a ta, pe email' }), mostra.text));
      if (LP.zone(m).includes('whatsapp')) corp.push(indemn('Pe WhatsApp scrii altfel. Vezi mai jos, „Pe WhatsApp”.'));
      return zona('voce', 'Cum scrii', M && M.texte ? `măsurat pe ${LP.cate(M.texte, 'email', 'emailuri')}` : null, corp, true);
    }

    // ---------- pe WhatsApp ----------

    function zWhatsapp(m) {
      const W = m.whatsapp;
      const corp = [];
      const luni = LP.luniIntre(W.deLa, W.la);
      const cifre = [];
      if (areN(W.mesaje)) cifre.push(h('div', { clasa: 'dt-cifra' }, h('div', { clasa: 'dt-nr' }, cifraVie(W.mesaje, dinPrev((p) => p.whatsapp.mesaje))), h('div', { clasa: 'dt-et' }, 'mesaje citite', h('small', { text: `în ${LP.cate((W.grupuri || []).length, 'grup', 'grupuri')} și ${LP.cate((W.conversatii || []).length, 'conversație', 'conversații')}` }))));
      if (areN(W.aleTale)) cifre.push(h('div', { clasa: 'dt-cifra' }, h('div', { clasa: 'dt-nr dt-verde' }, cifraVie(W.aleTale, dinPrev((p) => p.whatsapp.aleTale))), h('div', { clasa: 'dt-et' }, 'scrise de tine', h('small', { text: 'din ele învăț cum scrii' }))));
      if (areN(luni) && W.deLa) cifre.push(h('div', { clasa: 'dt-cifra' }, h('div', { clasa: 'dt-nr' }, String(luni), h('span', { clasa: 'dt-unit', text: luni === 1 ? 'lună' : 'luni' })), h('div', { clasa: 'dt-et' }, `din ${LP.lunaAn(W.deLa)}`, h('small', { text: 'cât a dat telefonul; de acum, toate' }))));
      if (cifre.length) corp.push(h('div', { clasa: 'dt-wa-sus', style: `--n:${cifre.length}` }, cifre));

      const g = W.grupuri || [];
      const max = Math.max(1, ...g.map((x) => x.mesaje || 0));
      const zile = (W.praguri && W.praguri.zile) || 90;
      const grupuri = g.map((x) => {
        const k = `grup:${x.nume}`;
        const kd = `g:${x.nume}`;
        const a = x.folosire;
        const b = LP.grupBara(x, max);
        const fg = LP.felGrup(x);
        const d = deschis(kd);
        const sa = a && a.stare ? LP.CLASA[a.stare] : 'simplu';
        return h('div', { clasa: cls('dt-rand dt-grup', `dt-st-${a ? sa : 'simplu'}`, a && anim(k)), 'data-d': kd, role: 'button', tabindex: '0', 'aria-expanded': String(d) },
          h('div', { clasa: 'dt-rand-sus' }, h('div', { clasa: 'dt-rand-text' },
            h('div', { clasa: 'dt-grup-sus' }, h('span', { clasa: 'dt-grup-nume', text: x.nume || 'un grup fără nume' }), fg ? h('span', { clasa: `dt-fel dt-fel-${x.fel}`, text: fg }) : null),
            h('div', { clasa: 'dt-grup-bara', style: `width:${b.lat}%` }, h('i', { clasa: 'dt-eu-p', style: `width:${b.eu}%` }), h('i', { clasa: 'dt-altii' })),
            h('div', { clasa: 'dt-grup-cifre' }, `${LP.cate(x.mesaje, 'mesaj', 'mesaje')} · `, h('b', { text: `${LP.numar(x.aleTale)} ${x.aleTale === 1 ? 'al tău' : 'ale tale'}` }), x.fel === 'tacut' && x.ultima ? ` · ultimul în ${LP.luna(x.ultima)}` : '')), chev()),
          a ? h('div', { clasa: 'dt-grup-uz' }, h('div', { clasa: 'dt-rand-text' }, h('span', { clasa: a.stare === 'corectat' || a.stare === 'spus' ? 'dt-nou' : '', text: mare(a.text) }), a.stare === 'corectat' && a.vechi ? h('s', { clasa: 'dt-vechi', text: mare(a.vechi) }) : null), eticheta(a.stare)) : null,
          d ? h('div', { clasa: 'dt-mai' }, deUnde(a, [
            `${mare(LP.cate(x.aleTale, 'mesaj al tău', 'mesaje ale tale'))} din ${LP.cate(x.mesaje, 'mesaj', 'mesaje')}${W.deLa ? `, din ${LP.lunaAn(W.deLa)}` : ''}.`,
            areN(x.mesaje90) ? `În ultimele ${LP.cate(zile, 'zi', 'zile')}: ${LP.cate(x.mesaje90, 'mesaj', 'mesaje')}, ${LP.numar(x.aleTale90)} ale tale.` : null,
            x.ultima ? `Ultimul mesaj: ${LP.ziFara(x.ultima)}.` : null,
          ])) : null);
      });
      const scoase = W.scoase || [];
      const stinse = scoase.filter((x) => x.fel === 'grup').map((x) => h('div', { clasa: cls('dt-rand dt-grup dt-stins', fel(`scos:${x.nume}`) === 'nou' && 'dt-stinge') },
        h('div', { clasa: 'dt-rand-sus' }, h('div', { clasa: 'dt-rand-text' }, h('div', { clasa: 'dt-grup-sus' }, LACAT(), h('span', { clasa: 'dt-grup-nume', text: x.nume }))), h('span', { clasa: 'dt-eticheta dt-e-scos' }, LACAT(''), 'nu o citesc'))));
      const stanga = [];
      if (g.length || stinse.length) {
        stanga.push(subtitlu('Grupurile: cât se scrie și cât scrii tu'),
          h('div', { clasa: 'dt-cheie' }, h('span', {}, h('i', { style: 'background:var(--accent)' }), 'scris de tine'), h('span', {}, h('i', { style: 'background:var(--zona-tare)' }), 'scris de ceilalți'), h('span', { text: 'lungimea: câte mesaje are grupul' })),
          grupuri, stinse, g.length ? indemn('Apasă pe un grup ca să vezi de unde știu.') : null);
      }

      const conv = W.conversatii || [];
      const K = culori(m);
      const dreapta = [];
      const doiScosi = scoase.filter((x) => x.fel !== 'grup');
      if (conv.length || doiScosi.length) {
        const mxd = Math.max(1, ...conv.map((x) => x.mesaje || 0));
        const randuri = [];
        conv.forEach((x) => {
          const n = x.categorie ? K.nuanta(x.categorie) : 4;
          const k = `doi:${x.nume}`;
          const a = x.folosire;
          randuri.push(h('i', { clasa: 'dt-pc', style: `background:var(--nuanta-${n}t)` }),
            h('div', { clasa: 'dt-cn' }, h('b', { text: x.nume || 'un contact fără nume' }), x.rol ? h('small', { text: x.rol }) : null),
            h('div', { clasa: 'dt-pista' }, h('i', { style: `width:${Math.max(2, (x.mesaje || 0) / mxd * 100)}%;background:var(--nuanta-${n}t)` })),
            h('div', { clasa: 'dt-n', text: LP.numar(x.mesaje) }));
          if (a) {
            randuri.push(h('div', { clasa: cls('dt-doi-uz dt-apasa', anim(k)), 'data-d': k, role: 'button', tabindex: '0', 'aria-expanded': String(deschis(k)) },
              h('span', { clasa: a.stare === 'corectat' ? 'dt-nou' : '', text: mare(a.text) }), a.stare === 'corectat' && a.vechi ? h('s', { clasa: 'dt-vechi', text: a.vechi }) : null, ' ', eticheta(a.stare),
              deschis(k) ? h('div', { clasa: 'dt-mai dt-pe-rand' }, deUnde(a)) : null));
          }
        });
        doiScosi.forEach((x) => randuri.push(h('span', { clasa: 'dt-stins' }, LACAT()), h('div', { clasa: 'dt-cn dt-stins' }, h('b', { text: x.nume })), h('div', { clasa: 'dt-doi-scos' }, h('span', { clasa: 'dt-eticheta dt-e-scos' }, LACAT(''), 'nu o citesc'))));
        dreapta.push(subtitlu('Cu cine vorbești cel mai des, în doi'), h('div', { clasa: 'dt-doi' }, randuri),
          h('p', { clasa: 'dt-indemn' }, h('span', { text: `Mesaje în doi${W.deLa ? `, din ${LP.lunaAn(W.deLa)}` : ''}.${areN(W.conversatiiTotal) && W.conversatiiTotal > conv.length ? ` Aici, cele mai dese ${conv.length} din ${W.conversatiiTotal}.` : ''}` })));
      }

      // cele două registre: email și WhatsApp
      const E = m.voce && m.voce.masurat;
      const Wm = W.masurat;
      if (E && Wm) {
        const rd = deschis('wa-registre');
        const bare = (et, em, wa, emT, waT) => h('div', { clasa: 'dt-reg-rand' }, h('div', { clasa: 'dt-reg-et', text: et }), h('div', { clasa: 'dt-reg-bare' },
          h('div', { clasa: 'dt-p' }, h('i', { clasa: 'dt-c-em', style: `width:${em}%` })), h('b', { text: emT }), h('div', { clasa: 'dt-p' }, h('i', { clasa: 'dt-c-wa', style: `width:${wa}%` })), h('b', { text: waT })));
        const lung = (a, b) => { const mx = Math.max(a || 0, b || 0, 1); return [Math.round((a || 0) / mx * 100), Math.round((b || 0) / mx * 100)]; };
        const reg = [];
        if (areN(E.cuvintePeText) && areN(Wm.cuvintePeText)) { const [a, b] = lung(E.cuvintePeText, Wm.cuvintePeText); reg.push(bare('Un mesaj', a, b, LP.cate(Math.round(E.cuvintePeText), 'cuvânt', 'cuvinte'), LP.cate(Math.round(Wm.cuvintePeText), 'cuvânt', 'cuvinte'))); }
        if (areN(E.diacriticeTexte) && areN(Wm.diacriticeTexte)) reg.push(bare('Diacritice', Math.round(E.diacriticeTexte), Math.round(Wm.diacriticeTexte), `${Math.round(E.diacriticeTexte)}%`, `${Math.round(Wm.diacriticeTexte)}%`));
        if (areN(E.emojiLa100) && areN(Wm.emojiLa100)) { const [a, b] = lung(E.emojiLa100, Wm.emojiLa100); const t = (v) => (v < 0.5 ? 'aproape deloc' : `${LP.zecimal(v, 0)} la 100`); reg.push(bare('Emoji', a, b, t(E.emojiLa100), t(Wm.emojiLa100))); }
        const oreE = E.ore || (m.lucru && m.lucru.ore);
        const oreW = W.ore || Wm.ore;
        const fasie = (et, v, cul) => { const mx = Math.max(1, ...v); return h('div', { clasa: 'dt-reg-ore' }, h('span', { text: et }), v.map((x) => h('i', { style: `background:${cul};opacity:${(0.08 + 0.92 * x / mx).toFixed(2)}` }))); };
        if (oreE && oreW) {
          reg.push(h('div', { clasa: 'dt-reg-rand dt-unu' }, h('div', {}, h('div', { clasa: 'dt-reg-et', style: 'margin-bottom:calc(.3125rem * var(--k-rand))', text: 'La ce ore' }),
            fasie('email', oreE, 'var(--tu)'), h('div', { style: 'height:calc(.1875rem * var(--k-rand))' }), fasie('WhatsApp', oreW, 'var(--accent)'),
            h('div', { clasa: 'dt-reg-ore-ax' }, ['0', '6', '12', '18', '24'].map((t) => h('span', { text: t }))))));
        }
        const mE = ((m.voce && m.voce.mostre) || []).find((x) => x.registru === 'email');
        const mW = ((m.voce && m.voce.mostre) || []).find((x) => x.registru === 'whatsapp');
        const af = W.afirmatii || [];
        dreapta.push(subtitlu('Cum scrii aici, față de email'), h('div', { clasa: cls('dt-registre', rd && 'dt-deschisa'), 'data-d': 'wa-registre', role: 'button', tabindex: '0', 'aria-expanded': String(rd) },
          h('div', { clasa: 'dt-reg-cap' }, h('div', { clasa: 'dt-cheie' }, h('span', {}, h('i', { clasa: 'dt-c-em' }), 'email'), h('span', {}, h('i', { clasa: 'dt-c-wa' }), 'WhatsApp'))),
          reg,
          mE || mW ? h('div', { clasa: 'dt-reg-mostre' },
            mE ? h('div', { clasa: 'dt-reg-mostra' }, h('small', { text: 'Tu, pe email' }), h('div', { clasa: 'dt-m-em', text: mE.text })) : null,
            mW ? h('div', { clasa: 'dt-reg-mostra' }, h('small', { text: 'Tu, pe WhatsApp' }), h('div', { clasa: 'dt-m-wa', text: mW.text })) : null) : null,
          rd ? h('div', { clasa: 'dt-mai' }, sursa(`De unde știu: din ${LP.cate(E.texte, 'email scris', 'emailuri scrise')} de tine și din ${LP.cate(Wm.texte, 'mesaj WhatsApp scris', 'mesaje WhatsApp scrise')} de tine.`)) : null),
        af.map((a) => rand(`wa:${a.text}`, a, { clasa: 'dt-concluzie' })));
      } else (W.afirmatii || []).forEach((a, i) => { if (!i) dreapta.push(subtitlu('Cum scrii aici')); dreapta.push(rand(`wa:${a.text}`, a)); });

      corp.push(h('div', { clasa: 'dt-wa-corp' }, h('div', {}, stanga), h('div', {}, dreapta)));
      return zona('whatsapp', 'Pe WhatsApp', W.deLa ? `din ${LP.lunaAn(W.deLa)} încoace` : null, corp, true);
    }

    // ---------- testul vocii ----------

    function zTest(m) {
      const T = m.test;
      const n = numeSau();
      const texte = (T.texte || []).slice().sort((a, b) => a.nr - b.nr);
      const dezv = texte.some((t) => t.autor);
      const corp = [];
      if (texte.length) {
        corp.push(h('div', { clasa: 'dt-texte' }, texte.map((t) => {
          const k = `t${t.nr}`;
          const nou = fel(`text:${t.nr}`) === 'nou';
          const stele = [1, 2, 3, 4, 5].map((i) => h('span', { clasa: cls(t.nota != null && i <= t.nota && 'dt-p', nou && t.nota != null && i <= t.nota && 'dt-noua'), style: nou ? `animation-delay:${i * 60}ms` : null, text: '★' }));
          return h('div', { clasa: cls('dt-text-t', deschis(k) && 'dt-deschis'), 'data-d': k, role: 'button', tabindex: '0', 'aria-expanded': String(deschis(k)), 'aria-label': `Textul ${t.nr}${t.nota != null ? `, ${t.nota} stele` : ''}` },
            h('div', { clasa: 'dt-nrt', text: String(t.nr) }), h('div', { clasa: 'dt-stele', 'aria-hidden': 'true' }, stele),
            t.autor ? h('span', { clasa: cls('dt-autor', t.autor === 'tu' ? 'dt-a-tu' : 'dt-a-ada', fel(`text:${t.nr}`) === 'schimbat' && 'dt-rasuceste'), text: t.autor === 'tu' ? 'tu' : n }) : null);
        })));
        const t = texte.find((x) => deschis(`t${x.nr}`));
        if (t) {
          corp.push(h('div', { clasa: 'dt-sertar' }, h('b', { text: `Textul ${t.nr}.` }), t.primit ? ` Răspuns la: ${scurtat(t.primit, 160)}` : t.categorie ? ` Către ${t.categorie}.` : '',
            t.text ? h('div', { clasa: 'dt-text-citat', text: t.text }) : h('div', { clasa: 'dt-sursa', text: 'Textul s-a șters de pe calculator după test; au rămas nota și autorul.' }),
            h('div', { clasa: 'dt-sursa', text: [t.autor ? `L-a scris: ${t.autor === 'tu' ? 'tu' : n}.` : null, t.nota != null ? `Nota ta: ${LP.cate(t.nota, 'stea', 'stele')}.` : 'Încă fără notă.'].filter(Boolean).join(' ') })));
        } else corp.push(indemn(T.inCurs ? 'Dă-i fiecărui text 1–5 stele, în chat: cât sună a tine. Apasă pe un text ca să-l citești din nou.' : 'Apasă pe un text ca să-l citești din nou.'));
      }
      if (!T.inCurs && areN(T.pacalit)) {
        const C = 2 * Math.PI * 48;
        const p = Math.round(T.pacalit);
        const nou = fel('scor') === 'nou' || fel('scor') === 'schimbat';
        corp.push(h('div', { clasa: cls('dt-scor', nou && 'dt-intra') },
          s('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, s('circle', { clasa: 'dt-pista', cx: 60, cy: 60, r: 48 }), s('circle', { clasa: 'dt-arc', cx: 60, cy: 60, r: 48, transform: 'rotate(-90 60 60)', 'stroke-dasharray': C.toFixed(2), 'stroke-dashoffset': (C * (1 - Math.min(p, 100) / 100)).toFixed(2), 'data-dash-de': nou ? C.toFixed(2) : null }), s('text', { clasa: 'dt-pr', x: 60, y: 70, text: `${p}%` })),
          h('div', {}, h('p', {}, h('b', { text: `${n} a primit ${p}% din notele tale.` })),
            areN(T.mediaTa) && areN(T.mediaAsistent) ? h('p', { text: `Textelor tale le-ai dat în medie ${LP.zecimal(T.mediaTa, 1)} stele, celor ale ${alCui(n)} ${LP.zecimal(T.mediaAsistent, 1)}.` }) : null,
            T.titlu || (T.calupuri > 1) ? h('p', {}, T.titlu ? h('span', { clasa: 'dt-titlu-test', text: T.titlu }) : null, T.calupuri > 1 ? ` ${LP.cate(T.calupuri, 'test', 'teste')} până acum.` : '') : null)));
      }
      (T.tradari || []).forEach((t) => corp.push(h('div', { clasa: cls('dt-observatie', fel(`tradare:${t}`) === 'nou' && 'dt-intra') }, h('span', { clasa: 'dt-ada', 'aria-hidden': 'true', text: initiala() }), h('div', { text: `M-a dat de gol: ${t.replace(/[.]$/, '')}. Am schimbat la „Cum scrii”.` }))));
      const tu = texte.filter((x) => x.autor === 'tu').length;
      const sub = dezv ? `${LP.cate(texte.length, 'text', 'texte')}: ${tu} ale tale, ${texte.length - tu} ale ${alCui(n)}` : texte.length ? LP.cate(texte.length, 'text', 'texte') : null;
      return zona('test', 'Testul vocii', sub, corp, false);
    }

    // ---------- fundația ----------

    function zFundatie(m) {
      const F = m.fundatie;
      const corp = [];
      if (F.limba) corp.push(rand('fund:limba', F.limba));
      if (F.ton) corp.push(rand('fund:ton', F.ton));
      if ((F.nuFac || []).length) corp.push(subtitlu('Ce nu fac niciodată în numele tău'), F.nuFac.map((a) => rand(`nufac:${a.text}`, a)));
      if ((F.local || []).length) corp.push(subtitlu('Rămâne doar pe calculatorul tău'), F.local.map((a) => rand(`local:${a.text}`, a)));
      return zona('fundatie', 'Fundația', 'limba, tonul, liniile roșii', corp, false);
    }

    // ---------- primul câștig ----------

    function zCastig(m) {
      const K = m.castig;
      const facut = !!K.facut;
      const potriveste = (p) => K.ales && (LP.fara(p.text).startsWith(LP.fara(K.ales.text)) || LP.fara(K.ales.text).startsWith(LP.fara(p.text)));
      const corp = [];
      let gasit = false;
      (K.propuse || []).forEach((p) => {
        const ales = potriveste(p);
        if (ales) gasit = true;
        corp.push(h('div', { clasa: cls('dt-rand dt-fix', ales && 'dt-st-conf', ales && (fel('castig:ales') === 'nou' || fel('castig:facut') === 'nou') && 'dt-abia-conf', facut && !ales && 'dt-stins-mult') },
          h('div', { clasa: 'dt-rand-sus' }, h('div', { clasa: 'dt-rand-text' }, h('span', { text: mare(p.text) }), p.nota ? h('small', { text: p.nota }) : null),
            ales ? h('span', { clasa: 'dt-eticheta dt-e-conf' }, BIFA(), 'ales de tine') : null)));
      });
      if (K.ales && !gasit) corp.push(rand('castig:ales', K.ales, { eticheta: 'ales de tine' }));
      if (K.facut) {
        corp.push(h('div', { clasa: cls('dt-castig-facut dt-apasa', fel('castig:facut') === 'nou' && 'dt-intra'), 'data-d': 'castig:facut', role: 'button', tabindex: '0', 'aria-expanded': String(deschis('castig:facut')) },
          h('b', { text: 'Făcut. ' }), mare(K.facut.text), /[.!]$/.test(K.facut.text) ? '' : '.', deschis('castig:facut') ? h('div', { clasa: 'dt-mai dt-pe-rand' }, deUnde(K.facut)) : null));
      }
      if ((K.singur || []).length) {
        const v = vorbe(numeSau());
        corp.push(h('div', { clasa: 'dt-singur' }, h('i'), h('span', { text: `De acum, ${numeSau()} face ${v.singur}: ${K.singur.join(', ')}.` })));
      }
      return zona('castig', 'Primul câștig', 'un lucru mic, făcut pe loc', corp, false);
    }

    // ---------- golul, sfârșitul ----------

    function golul() {
      return h('div', { clasa: 'dt-inceput' }, h('div', {},
        s('svg', { viewBox: '0 0 150 150', 'aria-hidden': 'true' }, s('circle', { cx: 75, cy: 75, r: 62, fill: 'none', stroke: 'var(--linie-tare)', 'stroke-dasharray': '3 6' }),
          s('circle', { cx: 75, cy: 75, r: 40, fill: 'none', stroke: 'var(--linie)' }),
          s('g', { clasa: 'dt-orbita' }, s('circle', { cx: 75, cy: 13, r: 6, fill: 'var(--nuanta-1t)', opacity: '.6' }), s('circle', { cx: 137, cy: 75, r: 4, fill: 'var(--nuanta-2t)', opacity: '.6' }), s('circle', { cx: 31, cy: 119, r: 5, fill: 'var(--nuanta-3t)', opacity: '.6' })),
          s('circle', { cx: 75, cy: 75, r: 22, fill: 'var(--agent-fond)', stroke: 'var(--agent-linie)' }), s('text', { x: 75, y: 81, 'text-anchor': 'middle', 'font-weight': 700, 'font-size': 17, fill: 'var(--agent)', text: initiala() })),
        h('h1', { text: 'Aici apare ce învăț despre tine.' }),
        h('p', {}, 'Tu vorbești cu mine în chat.', h('br'), 'Eu adun aici ce am înțeles, ca să vezi și să-mi spui dacă e corect.')));
    }
    function sfarsitul(m) {
      const n = numeSau();
      const nou = fel('final') === 'nou';
      return [
        h('div', { clasa: cls('dt-final', nou && 'dt-intra') }, s('svg', { viewBox: '0 0 46 46', 'aria-hidden': 'true' }, s('circle', { cx: 23, cy: 23, r: 21, fill: 'var(--accent)' }), s('path', { d: 'M14 23.5l6 6 12-13', stroke: 'var(--pe-accent)', 'stroke-width': 3.2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
          h('div', {}, h('b', { text: `Minimul e gata: ${m.minim.gata} din ${m.minim.total}.` }), h('span', { text: 'Ce urmează: valorile tale, după 2–3 săptămâni de lucru împreună. Orice corectezi în chat se schimbă și aici.' }))),
        h('div', { clasa: cls('dt-ramane', nou && 'dt-intra') },
          s('svg', { viewBox: '0 0 132 92', 'aria-hidden': 'true' }, s('rect', { x: 1, y: 1, width: 130, height: 90, rx: 10, fill: 'var(--fond)', stroke: 'var(--linie-tare)' }),
            s('rect', { x: 10, y: 10, width: 54, height: 7, rx: 3.5, fill: 'var(--linie-tare)' }), s('rect', { x: 10, y: 23, width: 80, height: 5, rx: 2.5, fill: 'var(--linie)' }), s('rect', { x: 10, y: 33, width: 66, height: 5, rx: 2.5, fill: 'var(--linie)' }),
            s('rect', { x: 10, y: 50, width: 112, height: 30, rx: 8, fill: 'var(--agent-fond)', stroke: 'var(--agent)', 'stroke-width': 1.5 }),
            s('rect', { x: 17, y: 57, width: 16, height: 16, rx: 5, fill: 'var(--foaie)', stroke: 'var(--agent-linie)' }), s('text', { x: 25, y: 69, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: 'var(--agent)', text: initiala() }),
            s('text', { x: 39, y: 63, 'font-size': 8.5, 'font-weight': 700, fill: 'var(--text)', text: `Ce știe ${scurtat(n, 10)}` }), s('text', { x: 39, y: 73, 'font-size': 8.5, 'font-weight': 700, fill: 'var(--text)', text: 'despre tine' })),
          h('div', {}, h('b', { text: `Panoul rămâne: „Ce știe ${n} despre tine”.` }), h('span', { text: `Îl deschizi oricând din pagina ta. Când îi corectezi ${alCui(n)} ceva în chat, se schimbă și aici, cu „corectat de tine”.` }))),
      ];
    }

    const ZONE = { unelte: zUnelte, citit: zCitit, cine: zCine, oameni: zOameni, timp: zTimp, lucru: zLucru, prioritati: zPrio, voce: zVoce, whatsapp: zWhatsapp, test: zTest, fundatie: zFundatie, castig: zCastig };

    // ---------- desenul ----------

    function continut() {
      const m = st.model;
      const sus = h('div', { clasa: 'dt-bara-sus' }, h('a', { clasa: 'inapoi', href: '#/' }, ic('arrow-left'), 'Pagina ta'));
      if (!m) {
        return [sus, st.eroare ? h('p', { clasa: 'dt-gol-zona', text: `Panoul nu se poate citi acum: ${st.eroare}` }) : h('p', { clasa: 'mic incarca', text: 'Citesc ce știu despre tine…' })];
      }
      const z = LP.zone(m);
      if (!z.length) return [sus, golul()];
      const zone = [];
      for (const id of z) {
        try { zone.push(ZONE[id](m)); } catch (e) { zone.push(h('section', { clasa: 'dt-zona' }, h('p', { clasa: 'dt-gol-zona', text: `Zona aceasta nu s-a putut arăta: ${e.message}` }))); }
      }
      return [sus, zCap(m), h('div', { clasa: 'dt-zone' }, zone), m.final ? sfarsitul(m) : null];
    }
    // Desenează din nou în rădăcina panoului. Cu `schimbat`, doar ce s-a schimbat față de ultimul desen se mișcă.
    function deseneaza(cuSchimbari) {
      if (!st.nod) st.nod = h('div', { clasa: 'dt', lakeydown: (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('[data-d]')) { ev.preventDefault(); ev.target.click(); } }, laclick: clic });
      PREV = cuSchimbari ? st.desenat : null;
      SCH = cuSchimbari && MISCARE() ? LP.schimbari(st.desenat, st.model) : { zone: [], elemente: {} };
      P.goleste(st.nod);
      P.adauga(st.nod, continut());
      const animat = !!(SCH.zone.length || Object.keys(SCH.elemente).length);
      if (animat) porneste(st.nod);
      st.desenat = st.model;
      PREV = null;
      SCH = { zone: [], elemente: {} };
      if (animat) {
        // după mișcare, clasele pleacă: la o redesenare a aplicației (la 30 de secunde) nu se mai mișcă nimic
        clearTimeout(st.curata);
        st.curata = setTimeout(() => { if (st.nod) st.nod.querySelectorAll('[class*="dt-intra"],[class*="dt-abia"],.dt-mutat,.dt-atins,.dt-aprinsa,.dt-stinge,.dt-creste,.dt-noua,.dt-rasuceste,.dt-schimba-cul').forEach((e) => ['dt-intra', 'dt-intra-wa', 'dt-abia-conf', 'dt-abia-corect', 'dt-abia', 'dt-mutat', 'dt-atins', 'dt-aprinsa', 'dt-stinge', 'dt-creste', 'dt-noua', 'dt-rasuceste', 'dt-schimba-cul'].forEach((c) => e.classList.remove(c))); }, 2600);
        // primul lucru schimbat ajunge în vedere, dacă omul nu derulează chiar acum
        if (Date.now() - st.atins > 8000) {
          const e = st.nod.querySelector('.dt-intra, .dt-abia-conf, .dt-abia-corect, .dt-mutat, .dt-aprinsa');
          if (e && e.getBoundingClientRect) { const r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > window.innerHeight) e.scrollIntoView({ behavior: MISCARE() ? 'smooth' : 'auto', block: 'center' }); }
        }
      }
    }
    // numerele urcă, inelele se umplu (doar la o schimbare)
    function porneste(nod) {
      if (!MISCARE()) return;
      nod.querySelectorAll('[data-numar][data-de]').forEach((el) => {
        const la = Number(el.dataset.numar); const de = Number(el.dataset.de); const zec = el.dataset.fmt === 'zec';
        const t0 = performance.now(); const dur = 1200;
        const f = (t) => { const k = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - k, 3); const v = de + (la - de) * e; el.textContent = zec ? LP.zecimal(v, 1) : LP.numar(Math.round(v)); if (k < 1) requestAnimationFrame(f); };
        el.textContent = zec ? LP.zecimal(de, 1) : LP.numar(de); requestAnimationFrame(f);
      });
      nod.querySelectorAll('[data-dash-de]').forEach((el) => {
        const tinta = el.getAttribute('stroke-dashoffset');
        el.style.transition = 'none'; el.setAttribute('stroke-dashoffset', el.dataset.dashDe);
        requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; el.setAttribute('stroke-dashoffset', tinta); }));
      });
    }
    // Un clic pe un lucru îl desface pe loc (sau îl strânge); în desene (organizațiile, oamenii, uneltele, cifrele
    // vocii, textele testului), unul singur deodată, fiindcă sertarul lor stă sub desen.
    const GRUPE = [/^org:/, /^om:/, /^u:/, /^v-/, /^t\d+$/];
    function clic(ev) {
      const el = ev.target.closest('[data-d]');
      if (!el || !st.nod.contains(el)) return;
      const id = el.dataset.d;
      if (st.deschise.has(id)) st.deschise.delete(id);
      else {
        const g = GRUPE.find((re) => re.test(id));
        if (g) [...st.deschise].forEach((x) => { if (g.test(x)) st.deschise.delete(x); });
        st.deschise.add(id);
      }
      deseneaza(false);
    }

    // ---------- citirea modelului ----------

    const pePanou = () => location.hash.split('?')[0] === ADRESA;
    function citeste() {
      if (st.cerut) return Promise.resolve();
      st.cerut = true;
      return cere('GET', '/server/profil').then((r) => {
        st.cerut = false; st.la = Date.now();
        if (!r.json || r.json.eroare) { st.eroare = r.json && r.json.eroare ? r.json.eroare.mesaj : 'serverul nu răspunde'; if (pePanou() && !st.model) deseneaza(false); return; }
        st.eroare = null;
        const j = JSON.stringify(r.json);
        if (j === st.json) return;
        const intaia = !st.model;
        st.json = j; st.model = r.json;
        if (pePanou()) deseneaza(!intaia);
        // pe alte pagini se schimbă doar rândul spre panou („3 din 7”)
        else if (A.randeaza && !P.stare.ciorna) A.randeaza();
      }).catch((e) => { st.cerut = false; st.eroare = e.message; });
    }
    // Cât fila se vede: la 4 secunde pe panou; altfel, la un minut (pentru rândul din pagina omului).
    setInterval(() => {
      if (document.hidden || !(P.stare.inst && P.stare.inst.loc.fel === 'personal')) return;
      if (pePanou() || Date.now() - st.la > 60000) citeste();
    }, 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && pePanou()) citeste(); });
    ['wheel', 'touchmove', 'keydown'].forEach((e) => window.addEventListener(e, () => { st.atins = Date.now(); }, { passive: true }));

    // Pagina panoului, pentru `app.js`: același nod la fiecare redesenare a aplicației; se desenează din nou doar când
    // s-a schimbat modelul sau omul a desfăcut ceva.
    function pagina() {
      if (!st.nod) deseneaza(false);
      else if (st.desenat !== st.model) deseneaza(!!st.desenat);
      if (Date.now() - st.la > 3000) citeste();
      return st.nod;
    }
    // Rândul spre panou, pentru pagina omului și pentru pagina asistentului.
    function intrare(clasa) {
      if (!st.model && Date.now() - st.la > 3000) citeste();
      const m = st.model;
      const n = (m && m.asistent && m.asistent.personaj) || nume() || 'asistentul';
      const text = m && m.final ? `Ce știe ${n} despre tine` : `Ce învață ${n} despre tine`;
      const cat = m && !m.final && m.minim ? `${m.minim.gata} din ${m.minim.total}` : null;
      return h('a', { clasa: cls('dt-intrare', clasa), href: ADRESA },
        h('span', { clasa: 'dt-intrare-ic', 'aria-hidden': 'true' }, ic('lightbulb')),
        h('span', { clasa: 'dt-intrare-t' }, h('b', { text }), cat ? h('span', { clasa: 'dt-intrare-c', text: ` · ${cat}` }) : null),
        ic('chevron-right'));
    }

    // Asistentul a învățat ceva despre om (panoul nu e gol): pagina agentului nu mai spune „gol deocamdată” la „Ce știe”.
    const invatat = () => !!(st.model && !st.model.gol);

    return { pagina, intrare, citeste, invatat, ADRESA };
  };
}(typeof self !== 'undefined' ? self : this));
