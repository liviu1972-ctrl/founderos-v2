// Ce au la fel cele două aplicații (founderOS și Zona de lucru), din aceeași suită: rama (meniul din stânga,
// organizația sus, comutatorul dintre aplicații, omul jos cu setările lui, căutarea), drumul la serverul contractului,
// scrierea cu recitire, conflictul de versiune arătat omului, sesiunea rolului pe un element, recitirea la 30 de
// secunde fără să deseneze peste o ciornă, reîmprospătarea (butonul de lângă căutare și ceasul de 5 minute), butonul „copiază”, răspunsul agentului formatat, felul de lucru și cine face.
// Nu ține date: după fiecare scriere recitește instantaneul. Textele se pun cu textContent, niciodată ca HTML din date.
// Un singur fișier pentru amândouă (raportul 35a): sursa e în interfața de bază; Zona de lucru are o copie întocmai,
// adusă cu `node interfata.js comune` (un pachet de interfață e întreg în `pagina/`), iar un test prinde depărtarea.
(function (radacina) {
  'use strict';

  radacina.Pagina = function (optiuni) {
    const L = radacina.Logica;
    const CHEIE = (document.querySelector('meta[name="founderos-cheie"]') || {}).content || '';
    const stare = { despre: null, inst: null, idx: null, ciorna: false, agent: {}, mele: {} };
    const deseneaza = () => optiuni.deseneaza();

    // ---------- Elementele paginii ----------

    function h(tag, atr) {
      const e = document.createElement(tag);
      Object.keys(atr || {}).forEach((k) => {
        const v = atr[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'text') e.textContent = v;
        else if (k === 'clasa') e.className = v;
        else if (k.slice(0, 2) === 'la') e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      });
      for (let i = 2; i < arguments.length; i++) adauga(e, arguments[i]);
      return e;
    }
    function adauga(e, c) {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) { c.forEach((x) => adauga(e, x)); return; }
      e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    const goleste = (e) => { while (e.firstChild) e.removeChild(e.firstChild); return e; };
    const camp = (eticheta, control) => h('label', { clasa: 'camp' }, h('span', { text: eticheta }), control);
    function alege(nume, optiuniLista, ales, cuGol) {
      const s = h('select', { name: nume });
      if (cuGol) s.appendChild(h('option', { value: '', text: cuGol }));
      optiuniLista.forEach((o) => s.appendChild(h('option', { value: o.valoare, text: o.text, selected: o.valoare === ales })));
      return s;
    }
    function valori(form) {
      const v = {};
      Array.prototype.forEach.call(form.elements, (x) => {
        if (!x.name) return;
        if (x.type === 'checkbox') { if (x.checked) (v[x.name] = v[x.name] || []).push(x.value); return; }
        if (x.type === 'radio') { if (x.checked) v[x.name] = x.value; return; }
        v[x.name] = x.value.trim();
      });
      return v;
    }
    const faraGoale = (o) => { const r = {}; Object.keys(o).forEach((k) => { if (o[k] !== '' && o[k] !== undefined) r[k] = o[k]; }); return r; };
    // Un panou care se deschide și se închide dintr-un buton (formularele scurte ale paginii). Rămâne deschis la o
    // redesenare a aceleiași pagini (proba 26: răspunsul agentului apărea într-un panou închis între timp).
    const deschise = new Set();
    // O iconiță din setul pachetului (`iconite.js`); fără el, nimic (pagina merge și fără iconițe).
    const ic = (nume, clasa) => (radacina.Iconita ? radacina.Iconita(nume, clasa) : null);
    function deschizator(text, continut, clasa, iconita) {
      const cheie = `${location.hash}|${text}`;
      const zona = h('div', { clasa: 'deschis', hidden: !deschise.has(cheie) }, continut);
      const b = h('button', { clasa: clasa || 'buton linie', type: 'button', 'aria-expanded': String(deschise.has(cheie)), laclick: () => {
        zona.hidden = !zona.hidden;
        if (zona.hidden) deschise.delete(cheie); else deschise.add(cheie);
        b.setAttribute('aria-expanded', String(!zona.hidden));
        if (!zona.hidden) { const f = zona.querySelector('textarea,input[type=text],input:not([type])'); if (f) f.focus(); }
      } }, iconita ? ic(iconita) : null, h('span', { text }));
      return { buton: b, zona };
    }
    window.addEventListener('hashchange', () => deschise.clear());

    // Inițialele unui om sau ale unui agent, cu explicația la hover și la atingere (machetele din 24a).
    function avatar(ref, mare) {
      if (!ref) return null;
      const a = stare.idx ? stare.idx.actor(ref) : null;
      const nume = a ? a.nume : String(ref).replace(/^[a-z]+:/, '');
      const rol = /^rol:/.test(ref);
      // rolul în față (17 nov.): agentul e al rolului, nu al omului
      const tip = rol ? `${a && a.titlu ? `${L.cuAgentul(nume)} (asistentul rolului ${a.titlu})` : nume}. Lucrează în mandatul rolului.` : /^asistent:/.test(ref) ? `${nume}. Asistentul personal: al omului, nu al organizației.` : nume;
      // o nuanță a omului, aceeași de fiecare dată (din nume), ca oamenii să se deosebească dintr-o privire
      let n = 0;
      for (const c of String(nume)) n = (n * 31 + c.charCodeAt(0)) % 997;
      const el = rol && stare.idx ? stare.idx.element(ref) : null;
      return cuPoza(h('span', { clasa: `avatar${rol ? ' agent' : ` n${n % 6}`}${mare ? ' mare' : ''}`, tabindex: '0', 'data-tip': tip, text: L.initiale(nume) }), el && el.campuri ? el.campuri.imagine : null);
    }
    // Fața agentului (22 nov., §13): poza de lângă fișa rolului (`campuri.imagine`), în locul literei, în același chenar;
    // dacă nu se încarcă, revine litera. `alt` gol: numele e alături, iar explicația rămâne la hover.
    function cuPoza(span, adresa) {
      if (!span || !adresa) return span;
      const litere = span.textContent;
      const img = h('img', { src: adresa, alt: '', loading: 'lazy', decoding: 'async' });
      img.addEventListener('error', () => { goleste(span).textContent = litere; span.classList.remove('cu-poza'); });
      goleste(span).appendChild(img);
      span.classList.add('cu-poza');
      return span;
    }
    // Felul unui element, cu numele canonic, mic și gri, la fel peste tot (17 nov.): lângă titlu, unde felul nu reiese
    // din pagină. `sus`: deasupra unui titlu mare de pagină. Eticheta e a felului locului (`L.felulAfisat`: pe locul
    // personal, „rutină” la procesul pornit de ceas, „arie a vieții”, „propunere de schimbare”); `felLoc` o alege
    // altfel (un rând din organizație); `element` spune, la un proces, dacă e rutină (10 dec.).
    const felul = (tip, sus, felLoc, element) => (tip ? h('span', { clasa: `fel-element${sus ? ' sus' : ''}`, text: L.felulAfisat(tip, felLoc || (stare.inst && stare.inst.loc ? stare.inst.loc.fel : null), element) }) : null);
    const semn = (text, explicatie, fel, iconita) => h('span', { clasa: `semn${fel ? ` ${fel}` : ''}`, tabindex: '0', 'data-tip': explicatie }, iconita ? ic(iconita) : null, text);

    // ---------- Serverul contractului ----------

    function cere(metoda, cale, corp) {
      return fetch(cale, { method: metoda, headers: { 'x-cheie': CHEIE, 'Content-Type': 'application/json' }, body: corp === undefined ? undefined : JSON.stringify(corp) })
        .then((r) => r.json().then((j) => { cheiaVeche(r.status, j); return { cod: r.status, json: j }; }));
    }
    // Serverul a fost repornit după aducerea la zi a programului (13 dec.): cheia paginii e veche. Pagina se reîncarcă
    // singură, o dată, dacă nu se pierde nimic; altfel spune omului (L.dupaCheiaVeche).
    // Împotriva unui cerc, fără nimic ținut în browser (o interfață nu ține date, `nucleu/interfete.js`): de cât timp a
    // fost reîncărcată pagina aceasta (ms), din felul în care s-a deschis; null dacă n-a fost o reîncărcare.
    let cheiaTratata = false;
    function reincarcataAcum() {
      try {
        const n = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
        return n && n.type === 'reload' ? performance.now() : null;
      } catch (x) { return null; }
    }
    function cheiaVeche(cod, j) {
      const ce = L.dupaCheiaVeche({ cod, eroare: j && j.eroare, dejaTratat: cheiaTratata, scrisNetrimis: scrisNetrimis(), lucreazaAgentul: lucreazaAgentul(), reincarcataAcumMs: reincarcataAcum() });
      if (!ce) return;
      cheiaTratata = true;
      if (ce === 'reincarca') { location.reload(); return; }
      anunta('Programul a fost adus la zi. Reîncarcă pagina când termini ce scrii.', 'info');
    }
    const operatie = (nume, intrare) => cere('POST', `/contract/operatie/${nume}`, intrare).then((r) => r.json);
    function incarca() {
      return cere('GET', '/contract/instantaneu').then((r) => {
        if (r.json.eroare) throw new Error(r.json.eroare.mesaj);
        const gresit = L.verificaContract(r.json);
        if (gresit) throw new Error(gresit);
        stare.inst = r.json;
        stare.idx = L.indexeaza(r.json);
      });
    }

    // ---------- Anunțurile ----------

    // Un rând jos, care pleacă singur (ce a mers); o eroare stă sus, până o închide omul.
    function spune(text) {
      let t = document.getElementById('spune');
      if (!t) { t = h('div', { id: 'spune', role: 'status' }); document.body.appendChild(t); }
      t.textContent = text;
      t.classList.add('vizibil');
      clearTimeout(t.ceas);
      t.ceas = setTimeout(() => t.classList.remove('vizibil'), 3600);
    }
    function anunta(text, fel) {
      const a = document.getElementById('anunt');
      goleste(a);
      if (!text) { a.hidden = true; return; }
      a.hidden = false;
      a.className = `anunt ${fel || 'rau'}`;
      a.appendChild(h('span', { text }));
      a.appendChild(h('button', { clasa: 'buton text', type: 'button', 'aria-label': 'Închide', title: 'Închide', laclick: () => anunta(null) }, ic('x') || 'Închide'));
      if (a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
    }

    // O scriere: trimite, iar la reușită recitește instantaneul și desenează din nou. La „conflict”, ciorna omului
    // rămâne, cu diferența față de ce e acum și cu alegerea lui. `dupa(r)` primește răspunsul reușit.
    // Scrierile pe același element pleacă una după alta (36a: a doua bifă, trimisă cât prima era pe drum, se pierdea);
    // o versiune pe care am depășit-o chiar eu (bife la rând, înainte de recitire) pleacă la zi.
    const coada = {};
    function scrie(nume, intrare, o = {}) {
      const cheie = o.citit && o.citit.cheie;
      if (!cheie) return scrieAcum(nume, intrare, o, null);
      const rand = (coada[cheie] || Promise.resolve()).then(() => scrieAcum(nume, intrare, o, cheie));
      coada[cheie] = rand.catch(() => null);
      return rand;
    }
    function scrieAcum(nume, intrare, { citit, mesaj, dupa, faraDesen } = {}, cheie) {
      if (cheie && intrare && typeof intrare.versiune === 'number') intrare = Object.assign({}, intrare, { versiune: L.versiuneaDeTrimis(stare.mele, cheie, intrare.versiune) });
      return operatie(nume, intrare).then((r) => {
        if (!r.eroare && cheie && r.element && r.element.cheie === cheie) L.tineMinteScrierea(stare.mele, cheie, intrare.versiune, r.element.versiune);
        if (r.eroare && r.eroare.cod === 'conflict' && r.eroare.actual && citit) { conflict(r.eroare, intrare, citit, nume); return r; }
        if (r.eroare) { anunta(r.eroare.mesaj); return r; }
        stare.ciorna = false;
        return incarca().then(() => {
          const urmeaza = dupa ? dupa(r) : null;
          if (!faraDesen && urmeaza !== false) deseneaza();
          if (mesaj) spune(typeof mesaj === 'function' ? mesaj(r) : mesaj);
          return r;
        });
      });
    }

    // Conflictul de versiune: altcineva a schimbat elementul între timp. Ciorna rămâne; omul vede diferența și alege.
    function conflict(e, ciorna, citit, nume) {
      const loc = document.getElementById('conflict');
      const dif = L.diferente(ciorna, e.actual, citit);
      goleste(loc);
      loc.hidden = false;
      const arata = (d, v) => (v == null ? '' : d.camp === 'stare' ? L.stare({ tip: e.actual.tip, stare: v }) : typeof v === 'object' ? JSON.stringify(v) : String(v));
      const istoric = (e.actual.campuri && e.actual.campuri.istoric) || [];
      const ultim = istoric[istoric.length - 1];
      adauga(loc, [
        h('h3', { text: `„${e.actual.titlu}” s-a schimbat între timp` }),
        h('p', { text: `Tu ai citit versiunea ${citit.versiune}, acum e ${e.actual.versiune}. Ce ai scris n-a plecat nicăieri:` }),
        dif.length ? h('div', { clasa: 'tabel' }, h('table', {}, h('tr', {}, h('th', { text: 'Câmpul' }), h('th', { text: 'Ce ai scris tu' }), h('th', { text: 'Ce e acum' })),
          dif.map((d) => h('tr', {}, h('td', { text: d.camp }), h('td', { text: arata(d, d.ciorna) }), h('td', { text: arata(d, d.acum) }))))) : null,
        ultim ? h('p', { clasa: 'mic', text: `Ultima schimbare: ${L.numeActor(stare.idx, ultim.de)}, ${ultim.ce}` }) : null,
        h('div', { clasa: 'actiuni' },
          h('button', { clasa: 'buton', type: 'button', text: 'Scrie-o pe a mea peste versiunea de acum', laclick: () => {
            const din = Object.assign({}, ciorna, { versiune: e.actual.versiune });
            loc.hidden = true;
            scrie(nume, din, { citit: e.actual, mesaj: `Am scris peste versiunea ${e.actual.versiune}.` });
          } }),
          h('button', { clasa: 'buton linie', type: 'button', text: 'Renunț la ce am scris', laclick: () => { loc.hidden = true; incarca().then(() => { stare.ciorna = false; deseneaza(); spune('Ai renunțat; vezi versiunea de acum.'); }); } })),
      ]);
      setTimeout(() => { if (loc.scrollIntoView) loc.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 0);
    }

    // ---------- Texte ----------

    // Un text de copiat (o comandă, un rând pentru agent), cu butonul „Copiază”; fără clipboard, textul se selectează.
    function deCopiat(text) {
      const pre = h('pre', { text });
      const buton = h('button', { clasa: 'buton text copiaza', type: 'button', text: 'Copiază', laclick: () => {
        const gata = () => { buton.textContent = 'Copiat'; setTimeout(() => { buton.textContent = 'Copiază'; }, 1500); };
        const selecteaza = () => {
          const r = document.createRange();
          r.selectNodeContents(pre);
          const s = window.getSelection();
          s.removeAllRanges();
          s.addRange(r);
          let ok = false;
          try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
          if (ok) gata(); else buton.textContent = 'Selectat: apasă Ctrl+C';
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(gata, selecteaza);
        else selecteaza();
      } });
      return h('div', { clasa: 'decopiat' }, pre, buton);
    }
    const rand = (bucati) => bucati.map((b) => (b.fel === 'tare' ? h('strong', { text: b.text }) : b.fel === 'cursiv' ? h('em', { text: b.text }) : b.fel === 'cod' ? h('code', { text: b.text }) : b.text));
    function formatat(text) {
      return L.markdown(text).map((b) => {
        if (b.fel === 'titlu') return h(b.nivel <= 2 ? 'h4' : 'h5', {}, rand(b.rand));
        if (b.fel === 'cod') return h('pre', { clasa: 'continut', text: b.text });
        if (b.fel === 'linie') return h('hr');
        if (b.fel === 'lista') return h(b.ordonata ? 'ol' : 'ul', {}, b.elemente.map((x) => h('li', {}, x.bifa === null ? null : (x.bifa ? '☑ ' : '☐ '), rand(x.rand))));
        if (b.fel === 'tabel') return h('div', { clasa: 'tabel' }, h('table', {}, b.randuri.map((r, i) => h('tr', {}, r.map((c) => h(i ? 'td' : 'th', {}, rand(c)))))));
        return h('p', {}, b.randuri.map((r, i) => [i ? h('br') : null, rand(r)]));
      });
    }

    // ---------- Sesiunea rolului pe un element (pachetul 17) ----------
    // Omul scrie ce vrea; rolul pornește în loc, pe element, cu drepturile unei sesiuni a omului. Pagina îi cere
    // starea la câteva secunde; la sfârșit arată răspunsul, costul și comanda cu care sesiunea continuă în chat.
    // `rol` null: o sesiune fără agent (un rol fără agent, un element fără rol). Agentul personal al omului (17 nov.)
    // pornește la fel, cu `rol: personal-asistent`; `semnul` e actorul arătat lângă titlu (`asistent:<om>`).
    function agentul({ element, rol, numeRol, placeholder, textInPlus, titlu, semnul }) {
      const a = stare.agent[element] || null;
      const ce = h('textarea', { 'aria-label': 'Ce îi ceri', placeholder: placeholder || 'Ce vrei să facă' });
      ce.addEventListener('input', () => { stare.ciorna = true; });
      const raspuns = h('div', { clasa: 'raspuns' });
      const buton = h('button', { clasa: 'buton', type: 'button', laclick: () => {
        buton.disabled = true;
        const text = [textInPlus || '', ce.value.trim()].filter(Boolean).join('\n\n');
        cere('POST', '/server/sesiune', { element, rol: rol || null, text }).then((r) => {
          if (r.json.eroare) { buton.disabled = false; anunta(r.json.eroare.mesaj); return; }
          stare.agent[element] = { l: r.json, cerere: ce.value.trim() };
          stare.ciorna = false;
          urmareste(element, r.json.id);
          deseneaza();
        });
      } }, ic('send'), h('span', { text: 'Trimite' }));
      if (a && a.l.stare === 'lucreaza') {
        buton.disabled = true;
        adauga(raspuns, h('p', { clasa: 'lucreaza', text: `${numeRol || 'Sesiunea'} lucrează… (pornită la ${new Date(a.l.inceput).toTimeString().slice(0, 5)}). Poți merge prin alte pagini; răspunsul apare aici.` }));
      } else if (a && a.l.stare === 'gata') {
        const asteapta = a.l.asteapta || [];
        adauga(raspuns, [
          a.cerere ? h('p', { clasa: 'eu', text: `Tu: „${a.cerere}”` }) : null,
          h('div', { clasa: 'formatat' }, formatat(a.l.text)),
          asteapta.length ? h('div', { clasa: 'avertisment' }, h('div', {},
            h('b', { text: `Așteaptă acordul tău (${asteapta.length})` }),
            h('p', { text: 'Drepturile tale cer acordul pentru acestea, iar din pagină nu ți-l poate cere nimeni: n-au trecut. Continuă sesiunea în chat; acolo aplicația îți cere acordul.' }),
            h('ul', {}, asteapta.map((x) => h('li', {}, h('code', { text: x.unealta }), x.ce ? ` · ${x.ce}` : ''))))) : null,
          h('p', { clasa: 'cost', text: `${a.l.cost != null ? `A costat ${a.l.cost.toFixed(2)} $.` : 'Costul nu se știe.'}${a.l.refuzate && a.l.refuzate.length ? ` Uneltele refuzate: ${a.l.refuzate.join(', ')}.` : ''}` }),
          a.l.continua ? h('details', { clasa: 'lacerere' }, h('summary', { text: 'Continuă în chat' }), deCopiat(a.l.continua)) : null,
        ]);
      } else if (a && a.l.stare === 'eroare') adauga(raspuns, h('p', { clasa: 'atentie-text', text: a.l.mesaj }));
      return h('div', { clasa: 'cu-agentul' },
        titlu ? h('div', { clasa: 'cap' }, semnul ? avatar(semnul) : rol ? avatar(`rol:${rol}`) : null, h('b', { text: titlu })) : null,
        ce, buton, raspuns);
    }
    function urmareste(element, id) {
      const o = setInterval(() => {
        cere('GET', `/server/sesiune/${id}`).then((r) => {
          const a = stare.agent[element];
          if (!a || a.l.id !== id) { clearInterval(o); return; }
          if (r.json.eroare) { clearInterval(o); a.l = { id, stare: 'eroare', mesaj: r.json.eroare.mesaj }; deseneaza(); return; }
          if (r.json.stare === 'lucreaza') return;
          clearInterval(o);
          a.l = r.json;
          incarca().then(() => { deseneaza(); spune(r.json.stare === 'gata' ? 'Asistentul a terminat.' : 'Sesiunea n-a mers.'); });
        });
      }, 3000);
    }
    const lucreazaAgentul = () => Object.keys(stare.agent).some((k) => stare.agent[k].l.stare === 'lucreaza');

    // ---------- Recitirea: un singur ceas (hotărârea lui Liviu, 2 dec.) ----------
    // Ce au trimis colegii și ce scrie o sesiune de chat în loc (un task, o rutină, o observație) apar fără reîncărcarea
    // paginii. Ritmul îl alege omul în setări (`recitire`: 40 de secunde, 2 minute, implicit, sau 5 minute), cât lucrează
    // în pagină; după 10 minute fără mouse și tastatură, la 10 minute; când revine și ce vede e mai vechi decât ritmul ales,
    // pe loc (L.pasulRecitirii, L.deRecitit). O recitire: serverul aduce ce au trimis colegii, apoi pagina citește
    // instantaneul și îl compară întreg (L.instantaneuLaFel); ce mai citește aplicația (`optiuni.reciteste()`: o promisiune
    // cu „s-a schimbat ceva”, de pildă „Activitatea mea” adunată și propunerile) se citește cel mult o dată la 5 minute.
    // Ceasul desenează doar cât omul nu scrie (L.deRedesenat), altfel încearcă la bătaia următoare; butonul, lângă
    // căutare, desenează pe loc și reface și verificarea instalării. Adresa și derularea rămân. Până pe 2 dec.: o recitire
    // la 30 de secunde și una întreagă la 5 minute (24 nov.); zeci de procese git la fiecare, prea des.
    document.addEventListener('input', (ev) => { if (ev.target && ev.target.form) stare.ciorna = true; });
    const EXTRA_MS = 5 * 60 * 1000;
    const reimp = { la: Date.now(), reusitLa: Date.now(), extraLa: Date.now(), omLa: Date.now(), merge: false, restanta: false, anuntat: false, buton: null };
    const recitireAleasa = () => stare.despre && stare.despre.recitire;
    const CAMP = 'textarea, select, [contenteditable]:not([contenteditable="false"]), input:not([type=button]):not([type=submit]):not([type=reset]):not([type=checkbox]):not([type=radio]):not([type=hidden])';
    const focusInCamp = () => { const a = document.activeElement; return !!(a && a.matches && a.matches(CAMP)); };
    // Un câmp al paginii schimbat de om față de cum l-a desenat pagina (o redesenare l-ar pierde).
    function scrisNetrimis() {
      const app = document.getElementById('app');
      if (!app || !app.querySelectorAll) return false;
      return Array.prototype.some.call(app.querySelectorAll('input, textarea, select'), (x) => {
        if (x.type === 'checkbox' || x.type === 'radio') return x.checked !== x.defaultChecked;
        if (x.tagName === 'SELECT') {
          const o = Array.prototype.slice.call(x.options);
          if (x.multiple) return o.some((p) => p.selected !== p.defaultSelected);
          const i = o.findIndex((p) => p.defaultSelected);
          return o.length > 0 && x.selectedIndex !== (i < 0 ? 0 : i);
        }
        if (/^(button|submit|reset|hidden)$/.test(x.type)) return false;
        return x.value !== x.defaultValue;
      });
    }
    const dialogDeschis = () => lucreazaAgentul() || !!document.querySelector('#conflict:not([hidden]), dialog[open], [role="dialog"], details.setarile[open], details.versiune-program[open], .deschis:not([hidden]) .cu-agentul');
    function semnButon(fel) {
      const b = reimp.buton;
      if (!b) return;
      b.disabled = fel === 'lucreaza';
      b.classList[fel === 'lucreaza' ? 'add' : 'remove']('lucreaza');
      b.classList[fel === 'n-a-mers' ? 'add' : 'remove']('n-a-mers');
      b.setAttribute('title', fel === 'n-a-mers' ? 'Nu s-a putut reciti locul: serverul aplicației nu răspunde. Apasă ca să încerci din nou.' : titluButon());
    }
    // „Reîmprospătează (recitit acum 2 minute)”: cât de proaspăt e ce se vede, la hover; refăcut la fiecare hover.
    const titluButon = () => { const t = L.recititAcum(reimp.reusitLa ? Date.now() - reimp.reusitLa : NaN); return t ? `Reîmprospătează (${t})` : 'Reîmprospătează'; };
    // `laCerere`: butonul (desenează oricum, spune „La zi.” și reface și verificarea instalării); altfel, ceasul.
    function reimprospateaza(laCerere) {
      if (reimp.merge || !stare.inst) return Promise.resolve(false);
      reimp.merge = true;
      reimp.la = Date.now();
      semnButon('lucreaza');
      const cuExtra = laCerere || Date.now() - reimp.extraLa >= EXTRA_MS;
      return cere('POST', laCerere ? '/server/sincronizare?tot=1' : '/server/sincronizare').catch(() => null).then(() => cere('GET', '/contract/instantaneu')).then((r) => {
        if (r.json.eroare) throw new Error(r.json.eroare.mesaj);
        if (L.verificaContract(r.json)) throw new Error(L.verificaContract(r.json));
        const extra = cuExtra && optiuni.reciteste ? Promise.resolve().then(optiuni.reciteste).catch(() => false) : Promise.resolve(false);
        return extra.then((altceva) => {
          if (cuExtra) reimp.extraLa = Date.now();
          reimp.reusitLa = Date.now();
          // de la colegi sau de la o sesiune: un element nou, cu altă versiune sau altă stare
          const deAltcineva = L.amprenta(r.json) !== L.amprenta(stare.inst);
          const schimbat = !L.instantaneuLaFel(r.json, stare.inst) || !!altceva || reimp.restanta;
          const da = laCerere || L.deRedesenat({ ascunsa: document.hidden, focusInCamp: focusInCamp(), scrisNetrimis: scrisNetrimis(), dialogDeschis: dialogDeschis(), schimbat });
          semnButon(null);
          // sărită cât omul scrie: ce s-a citit se desenează la bătaia următoare; o schimbare de la altcineva se spune o dată
          if (!da) {
            reimp.restanta = schimbat;
            if (deAltcineva && !reimp.anuntat && !document.hidden) { reimp.anuntat = true; anunta('S-a schimbat ceva în loc între timp. Ce scrii acum poate da conflict; vei putea alege. Apasă „Reîmprospătează”, lângă căutare, când termini.', 'info'); }
            return false;
          }
          reimp.restanta = false;
          reimp.anuntat = false;
          stare.inst = r.json;
          stare.idx = L.indexeaza(r.json);
          if (laCerere) stare.ciorna = false;
          const sus = window.scrollY;
          deseneaza();
          window.scrollTo(0, sus);
          if (laCerere) spune('La zi.');
          else if (deAltcineva) spune(`Am adus schimbările (${new Date().toTimeString().slice(0, 5)}).`);
          return true;
        });
      }).catch(() => { semnButon('n-a-mers'); return false; }).then((x) => { reimp.merge = false; if (stare.legaturi) citesteLegaturile(); return x; });
    }
    // Ceasul bate des, dar recitește doar când e timpul (L.deRecitit); o bătaie costă doar o comparație.
    setInterval(() => { if (L.deRecitit({ recitire: recitireAleasa(), acum: Date.now(), la: reimp.la, omLa: reimp.omLa, ascunsa: document.hidden })) reimprospateaza(false); }, 5000);
    // Omul revine: după odihnă (mișcă mouse-ul, apasă o tastă) sau în filă; ce vede e mai vechi decât ritmul ales: pe loc.
    const revine = () => { if (!document.hidden && L.deRecititLaRevenire({ recitire: recitireAleasa(), acum: Date.now(), la: reimp.la })) reimprospateaza(false); };
    const laOm = () => {
      const seOdihnea = L.pasulRecitirii({ recitire: recitireAleasa(), acum: Date.now(), omLa: reimp.omLa }) !== L.ritmRecitire(recitireAleasa());
      reimp.omLa = Date.now();
      if (seOdihnea) revine();
    };
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((e) => document.addEventListener(e, laOm, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { reimp.omLa = Date.now(); revine(); } });
    // Pentru ceasurile proprii ale aplicațiilor (de pildă „Activitatea mea”): cât trece între două citiri acum.
    const pasulRecitirii = () => L.pasulRecitirii({ recitire: recitireAleasa(), acum: Date.now(), omLa: reimp.omLa });
    // Butonul, în rama din `index.html`, lângă căutare: căutarea și el stau pe un rând (`.cauta-rand`).
    (function () {
      const cauta = document.querySelector('.lateral .cauta');
      if (!cauta || !cauta.parentNode) return;
      const rand = h('div', { clasa: 'cauta-rand' });
      cauta.parentNode.insertBefore(rand, cauta);
      rand.appendChild(cauta);
      reimp.buton = h('button', { clasa: 'reimprospateaza', type: 'button', title: 'Reîmprospătează', 'aria-label': 'Reîmprospătează', laclick: () => reimprospateaza(true) }, ic('refresh-cw') || '↻');
      const proaspat = () => { if (!reimp.buton.classList.contains('n-a-mers')) reimp.buton.setAttribute('title', titluButon()); };
      reimp.buton.addEventListener('mouseenter', proaspat);
      reimp.buton.addEventListener('focus', proaspat);
      rand.appendChild(reimp.buton);
    }());

    // ---------- Explicațiile semnelor: la hover, la atingere și din tastatură (machetele din 24a) ----------
    (function () {
      const tip = h('div', { id: 'tip', role: 'tooltip' });
      document.body.appendChild(tip);
      let cur = null;
      const arata = (t) => {
        if (t.matches('details[open] > summary')) return; // panoul deschis spune deja ce spunea explicația
        cur = t;
        tip.textContent = t.getAttribute('data-tip');
        tip.classList.add('vizibil');
        const r = t.getBoundingClientRect();
        // lățimea cea mai mare e în foaie (`#tip`, în rem); aici doar locul, măsurat în pagină
        const x = Math.max(12, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 12));
        let y = r.top - tip.offsetHeight - 8;
        if (y < 8) y = r.bottom + 8;
        tip.style.left = `${x}px`; // px: poziția măsurată în pagină
        tip.style.top = `${y + scrollY}px`; // px: poziția măsurată în pagină
      };
      const ascunde = () => { cur = null; tip.classList.remove('vizibil'); };
      document.addEventListener('mouseover', (e) => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t && t !== cur) arata(t); else if (!t && cur) ascunde(); });
      document.addEventListener('focusin', (e) => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) arata(t); });
      document.addEventListener('focusout', ascunde);
      addEventListener('scroll', ascunde, { passive: true });
      document.addEventListener('toggle', (e) => { if (e.target.open && cur && e.target.contains(cur)) ascunde(); }, true);
    }());

    // Agentul personal al omului de la calculator (contractul 1.4, 17 nov.): pe ce e al omului (un task fără rol, o
    // observație, „Activitatea mea”). Un om fără agent personal nu vede nimic în plus: null.
    // Butonul spune întâi numele agentului, apoi al cui e (raportul 35a, la fel ca „cine face”): „Lucrează cu Janice
    // Rand (agentul tău personal)”, „Scrie-o cu Janice Rand (agentul tău personal)”. `verb`: începutul butonului.
    // `rol` (contractul 1.24, 14 dec.): alt agent personal al omului, din `om.agentiPersonali` (de pildă coach-ul);
    // fără el, asistentul. Un rol care nu e printre agenții personali porniți: null. Serverul pune numele agentului în
    // fața primului mesaj, ca discuția să ajungă în memoria lui.
    function agentulMeu({ element, placeholder, textInPlus, verb = 'Lucrează cu', rol = null }) {
      const om = stare.inst && stare.inst.om;
      if (!om) return null;
      const ap = rol ? (om.agentiPersonali || []).find((a) => a.rol === rol) || null : om.agentPersonal;
      if (!ap) return null;
      const asistent = ap.rol === 'personal-asistent';
      // „Discut cu Ada”, fără paranteză: butonul numește agentul cu care vorbești (cercul vieții, 2.39.0)
      return deschizator(`${verb} ${ap.personaj}${verb !== 'Discut cu' && (asistent || !rol) ? ' (asistentul tău personal)' : ''}`, agentul({ element, rol: ap.rol, numeRol: ap.personaj, semnul: asistent ? `asistent:${om.id}` : `rol:${ap.rol}`, titlu: `${ap.personaj}, ${asistent ? 'asistentul tău personal' : String(ap.functie || 'asistent al omului').toLowerCase()}`, placeholder, textInPlus }), 'buton linie', 'sparkles');
    }
    // „Discut cu <agent>” (arhitectura coach-ului, punctul 9): discuția din pagină cu oricare agent personal pornit al
    // omului, pe un element (o arie, un proiect, pagina agentului). Fără agentul cerut, null.
    function discutCu({ rol, element, placeholder, textInPlus }) {
      return agentulMeu({ element, placeholder, textInPlus, rol, verb: 'Discut cu' });
    }
    // Ajutorul pe un task, același în amândouă aplicațiile (treaba e ancora, 17 nov.): pe taskul unui rol cu agent,
    // agentul rolului („Lucrează cu agentul Uhura (agentul rolului Manager de cont)”); pe un task fără rol, agentul
    // personal al omului, dacă are unul; altfel o sesiune fără agent.
    function ajutorPeTask({ element, rolId, placeholder, clasa }) {
      if (!rolId) { const m = agentulMeu({ element, placeholder }); if (m) return m; }
      const cuAgent = rolId && L.rolCuAgent(stare.idx, rolId) ? rolId : null;
      const cine = cuAgent ? L.numeResponsabil(stare.idx, `rol:${cuAgent}`) : null;
      return deschizator(cine ? `Lucrează cu ${cine}` : 'Lucrează într-o sesiune', agentul({ element, rol: cuAgent, numeRol: cuAgent ? L.numeActor(stare.idx, `rol:${cuAgent}`) : 'Sesiunea', titlu: cine || 'Într-o sesiune', placeholder }), clasa || 'buton linie', 'sparkles');
    }

    // ---------- Felul de lucru și cine face: aceleași cuvinte în amândouă aplicațiile ----------

    const FEL = {
      manual: ['manual', 'O face titularul rolului, de mână.'], asistat: ['cu asistentul', 'O face titularul rolului, cu asistentul rolului lângă el.'], autonom: ['singur', 'O face asistentul rolului singur, în mandatul lui; excepțiile merg la titular.'],
    };
    const ICONITA_FEL = { manual: 'hand', asistat: 'sparkles', autonom: 'bot' };
    const semnFel = (f) => (FEL[f] ? semn(FEL[f][0], FEL[f][1], `fel-${f}`, ICONITA_FEL[f]) : null);
    // Cine face o activitate, cu omul întâi (hotărârea lui Liviu, 17 nov.): oamenii, agentul, apoi rolul în paranteză,
    // ca legătură acolo unde aplicația are pagina rolului (`hrefRol`).
    function cineFaceEl(a, hrefRol) {
      const c = L.cineFaceParti(stare.idx, a);
      const href = c.rol && hrefRol ? hrefRol(c.rol.id) : null;
      return h('span', {}, c.inainte, c.rol ? (href ? h('a', { href, text: L.numeRol(c.rol) }) : L.numeRol(c.rol)) : null, c.dupa);
    }
    // 1.29 (§19, 163): „Prin ce a pornit?”, la deschiderea unui caz, când procesul are mai multe declanșatoare. O apăsare
    // alege, a doua ia alegerea înapoi; se poate sări. `ales()`: id-ul declanșatorului sau null.
    function pornirea(p) {
      const lista = p.campuri.declansatoare || [];
      if (lista.length < 2) return { el: null, ales: () => null };
      let ales = null;
      const butoane = lista.map((x) => h('button', { type: 'button', 'aria-pressed': 'false', text: x.titlu, laclick: () => {
        ales = ales === x.id ? null : x.id;
        butoane.forEach((b, i) => b.setAttribute('aria-pressed', String(lista[i].id === ales)));
      } }));
      return { el: h('div', { clasa: 'camp' }, h('span', { text: 'Prin ce a pornit? (poți sări)' }), h('div', { clasa: 'alege-v pornirea', role: 'group', 'aria-label': 'Prin ce a pornit cazul' }, butoane)), ales: () => ales };
    }
    // Activitățile unui proces, în ordine, cu subprocesele la locul lor (vederea „Listă”). `hrefActivitate`: pagina
    // activității, unde aplicația o are; altfel titlul e doar text.
    // 2.49.0 (contractul 1.30): un proces chemat, în listă: „Cheamă procesul „Livrarea mostrelor” …”.
    const randChemat = (p, y, raspuns) => {
      const apoi = y.apoi ? stare.idx.element(y.apoi) : null;
      const sf = y.sfarsit ? (p.campuri.sfarsituri || []).find((s) => s.id === y.sfarsit) : null;
      return h('li', {}, h('span', { clasa: 'mic' }, 'Alt proces'), h('ul', { clasa: 'ramura' }, h('li', { clasa: 'daca' }, raspuns ? `Dacă răspunsul e „${raspuns}”, cheamă ` : y.cand ? `Când ${y.cand}, cheamă ` : 'Cheamă ',
        y.proces ? h('a', { href: `#/proces/${String(y.proces).replace(/^proces:/, '')}`, text: `„${y.titlu}”` }) : `„${y.titlu}”`,
        `${y.responsabil ? `, de care răspunde ${L.numeResponsabil(stare.idx, y.responsabil)}` : ''}${y.sistem ? ` (se lucrează în ${y.sistem.nume})` : ''}, și îi așteaptă rezultatul${sf ? `; apoi cazul se închide: ${sf.titlu}` : apoi ? `; apoi se întoarce la „${apoi.titlu}”` : ''}.`)));
    };
    function fluxul(p, { hrefActivitate, hrefRol } = {}) {
      const idx = stare.idx;
      const rand = (a) => [hrefActivitate ? h('a', { clasa: 'titlu', href: hrefActivitate(a), text: a.titlu }) : h('b', { clasa: 'titlu', text: a.titlu }),
        h('div', { clasa: 'cine' }, semnFel(a.campuri.felDeLucru), cineFaceEl(a, hrefRol))];
      return h('ol', { clasa: 'flux' }, idx.copii(p.cheie, ['activitate', 'subproces']).map((x) => {
        // 1.30: după activitate, procesul chemat, cu legătura la el
        if (x.tip === 'activitate') { const ch = (p.campuri.proceseChemate || []).filter((y) => y.dupa === x.cheie || (!y.dupa && L.iesiriFinale(x.campuri.decizie).some((e) => e.cheama === y.id))); return [h('li', { clasa: 'act' }, rand(x)), ...ch.map((y) => randChemat(p, y, y.dupa ? null : L.iesiriFinale(x.campuri.decizie).filter((e) => e.cheama === y.id).map((e) => e.eticheta).join('” sau „')))]; }
        // subprocesul, cu numele lui pentru om; fără nume scris în proces, doar condiția (raportul 30a: se vedea id-ul)
        const nume = L.numeSubproces(x);
        return h('li', {}, h('span', { clasa: 'mic' }, felul('subproces'), nume ? `„${nume}”` : null), h('ul', { clasa: 'ramura' },
          h('li', { clasa: 'daca', text: `${x.campuri.cand ? `Când ${x.campuri.cand}` : 'Când o cere cine închide taskul'}${x.campuri.sfarsit ? `; apoi cazul se închide: ${((p.campuri.sfarsituri || []).find((s) => s.id === x.campuri.sfarsit) || { titlu: x.campuri.sfarsit }).titlu}` : x.campuri.apoi ? `; apoi se întoarce la „${(idx.element(x.campuri.apoi) || {}).titlu || ''}”` : ''}.` }),
          idx.copii(x.cheie, 'activitate').map((a) => h('li', { clasa: 'act' }, rand(a)))));
      }));
    }

    // ---------- Rama: aceeași în amândouă aplicațiile (raportul 35a) ----------

    // Meniul din stânga, mereu vizibil: capitolul paginii de acum e marcat (o pagină dinăuntru ține de capitolul ei).
    function meniul(capitol) {
      const nav = document.getElementById('meniu');
      nav.querySelectorAll('a').forEach((a) => {
        if (a.getAttribute('data-capitol') !== capitol) { a.removeAttribute('aria-current'); return; }
        a.setAttribute('aria-current', 'page');
        // la telefon meniul e un rând care alunecă: capitolul de acum se aduce în ecran
        if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, a.offsetLeft - nav.offsetLeft - 12);
      });
    }

    // Comutatorul dintre cele două aplicații, sus, sub organizație, în același loc în amândouă. Același server, deci
    // același om de la calculator. Se arată doar când organizația folosește Zona de lucru (un proces al ei în sistemul
    // de lucru de bază) și Zona e pornită. `aici`: 'founderos' | 'zona'; `alta`: pagina potrivită din cealaltă
    // aplicație („#/proces/contractare”), dacă există, altfel prima ei pagină.
    function comutator(aici, alta) {
      const c = document.getElementById('comutator');
      if (!c) return;
      goleste(c);
      const zona = stare.despre && stare.despre.zona;
      // 1.7: cine lucrează doar în Zona de lucru (`aplicatie: zona-de-lucru`) n-are spre ce comuta
      c.hidden = !(zona && L.folosesteZona(stare.idx) && L.areFounderos(stare.inst));
      if (c.hidden) return;
      // `scurt`: numele de pe telefon, unde comutatorul stă în bara de sus, lângă organizație
      const leg = (care, href, text, scurt) => h('a', { clasa: `app-${care}`, href: care === aici ? (care === 'zona' ? `${zona.adresa}#/` : '/#/') : href, 'aria-current': care === aici ? 'page' : null,
        'aria-label': care === aici ? `Ești în ${text}` : `Mergi în ${text}`, 'data-scurt': scurt }, h('i', { 'aria-hidden': 'true' }), h('span', { text }));
      adauga(c, [leg('founderos', `/${alta || '#/'}`, 'founderOS', 'founderOS'), leg('zona', `${zona.adresa}${alta || '#/'}`, 'Zona de lucru', 'Zona')]);
    }

    // Omul de la calculator, jos în meniu, cu setările lui la un clic. `randuri`: setările aplicației (founderOS: prima
    // pagină); afișarea, recitirea paginii (2 dec.) și chatul sunt în amândouă (reîmprospătarea stă lângă căutare, 24 nov.).
    // Panoul rămâne deschis la o redesenare (recitirea nu-l închide).
    function omulJos(randuri) {
      const s = document.getElementById('subsol');
      const ap = stare.inst.om.agentPersonal;
      const deschis = !!(s.querySelector('details.setarile') || {}).open;
      const legDeschis = !!(s.querySelector('details.legaturile') || {}).open;
      // și panoul versiunii (7 dec.) rămâne deschis la o redesenare; se închide la mersul pe altă pagină
      const versDeschis = !!(s.querySelector('details.versiune-program') || {}).open && vers.adresa === location.hash;
      const versInPanou = !!(s.querySelector('details.versiune-in-panou') || {}).open && vers.adresa === location.hash;
      vers.adresa = location.hash;
      goleste(s);
      adauga(s, [h('details', { clasa: 'setarile', open: deschis },
        h('summary', { 'aria-label': 'Setările tale' }, avatar(`om:${stare.inst.om.id}`), h('span', { clasa: 'cine-sunt' }, h('b', { text: stare.inst.om.nume }), h('small', { text: `${stare.inst.loc.nume}${stare.inst.loc.proba ? ' · probă' : ''}` }),
          // agentul personal, lângă om (17 nov.): al omului, vine cu el în orice organizație; fără el, nimic în plus
          // 1.21 (§19, 63): cu fața lui de agent, mică, și într-o organizație (`agentPersonal.imagine`; fără poză, inițialele)
          ap ? h('small', { clasa: 'agent-personal', 'data-tip': `${ap.personaj}, ${ap.functie.toLowerCase()}: asistentul tău personal. E al tău, nu al organizației; te ajută pe ce e al tău.` },
            cuPoza(h('span', { clasa: 'avatar agent mini', 'aria-hidden': 'true', text: L.initiale(ap.personaj) }), ap.imagine), h('span', { text: `asistentul tău personal: ${ap.personaj}` })) : null), ic('settings')),
        h('div', { clasa: 'panou-eu' },
          // la telefon numele nu se vede în bară: agentul personal se spune și în panou
          ap ? h('div', { clasa: 'rand-setare agent-in-panou' }, ic('sparkles'), h('span', { text: 'Asistentul tău personal' }), h('small', { text: ap.personaj })) : null,
          h('div', { clasa: 'eticheta-setari', text: 'Setările tale' }),
          blocAfisare(),
          blocRecitire(),
          blocDeschidere(),
          (randuri || []).map((r) => randSetare(r.iconita, r.text, r.atr, r.dreapta)),
          h('hr'),
          h('details', {}, h('summary', { clasa: 'rand-setare' }, ic('terminal'), h('span', { text: 'Lucrează în chat' })), deCopiat(stare.despre.comandaChat)),
          // la telefon rândul de sub om nu se vede: versiunea stă la capătul panoului
          versiuneaProgramului('versiune-in-panou', versInPanou))),
        blocLegaturi(legDeschis),
        versiuneaProgramului('versiune-program', versDeschis)]);
      if (!legaturi.la) citesteLegaturile();
    }

    // Legăturile (7 dec.; macheta o, varianta A, aleasă de Liviu): un rând mic sub om, gri cât merg toate, portocaliu cu
    // ce s-a oprit (ușa Slack a lui Liviu a stat moartă două zile, din noaptea de 4 spre 5 dec., fără să o vadă nimeni).
    // La clic, panoul „Legăturile”. Se citesc de la server (`GET /server/legaturi`) la deschidere și la fiecare recitire;
    // un server vechi, fără ele, nu desenează nimic. Panoul rămâne deschis la o redesenare.
    const legaturi = { la: 0 };
    function citesteLegaturile() {
      legaturi.la = Date.now();
      // o eroare pe loc (o pagină fără `fetch`) se prinde ca una pe drum: legăturile nu opresc desenarea subsolului
      return Promise.resolve().then(() => cere('GET', '/server/legaturi')).then((r) => {
        if (!r.json || r.json.eroare || !r.json.canale) return;
        // ce așteaptă calculatorul (ceasul în cloud) se vede și pe pagina agentului și la procesele asistentului: la o
        // schimbare (rară: o dată pe bătaie), pagina se redesenează
        const asteapta = (j) => JSON.stringify(L.asteaptaCalculatorul ? L.asteaptaCalculatorul(j) : []);
        const altaAsteptare = asteapta(stare.legaturi) !== asteapta(r.json);
        stare.legaturi = r.json;
        if (altaAsteptare && !focusInCamp() && !dialogDeschis()) { deseneaza(); return; }
        const v = document.querySelector('#subsol .legaturile');
        const nou = blocLegaturi();
        if (v && nou) v.parentNode.replaceChild(nou, v);
        else if (!v && nou) { const s = document.getElementById('subsol'); const ver = s && s.querySelector('.versiune-program'); if (s) s.insertBefore(nou, ver || null); }
      }).catch(() => {});
    }
    // Ceasul în cloud (9 dec.): ce e desfăcut sub rândul „Ceasul” (rezumatul, un loc, „Și cu calculatorul închis?”)
    // rămâne desfăcut la o redesenare; cheile: `rezumat`, `la-cerere`, `loc:<id>`.
    const ceasDeschis = new Set();
    const tineDeschis = (cheie) => (ev) => { if (ev.currentTarget.open) ceasDeschis.add(cheie); else ceasDeschis.delete(cheie); };
    const spuneInChat = (s) => h('p', { clasa: 'spune' }, ic('message-circle'), h('span', {}, `Spune-i ${s.cui}, în chat: `, h('q', { text: s.ce }), '.'));
    function locCeas(y) {
      const cheie = `loc:${y.id}`;
      return h('li', { clasa: y.rau ? 'rau' : '' },
        h('details', { open: y.deschis || ceasDeschis.has(cheie), latoggle: tineDeschis(cheie) },
          h('summary', {},
            h('span', { clasa: 'ceas-loc' }, h('span', { clasa: `loc${y.personal ? ' personal' : ''}`, text: y.nume }), h('span', { clasa: 'ceas-unde', text: ` · ${y.unde}` })),
            ic('chevron-right'),
            h('span', { clasa: 'ceas-cand' }, y.cand, y.asteapta ? [h('br'), h('span', { clasa: 'asteapta-calc' }, ic('hourglass'), y.asteapta)] : null)),
          h('div', { clasa: 'in-loc' },
            y.texte.map((t) => h('p', { text: t })),
            y.spune ? spuneInChat(y.spune) : null,
            // oprirea, ca pornirea: ce-i spui agentului tău, în chat (§19, 129; butonul de până la 2.34.4 e scos)
            y.opreste ? spuneInChat(y.opreste) : null,
            y.opreste && y.opreste.langa ? h('p', { clasa: 'langa', text: y.opreste.langa }) : null)));
    }
    function blocLegaturi(eraDeschis) {
      const ap = stare.inst && stare.inst.om ? stare.inst.om.agentPersonal : null;
      const l = L.legaturi(stare.legaturi, Date.now(), { asistent: ap ? ap.personaj : null });
      if (!l) return null;
      const deschis = eraDeschis !== undefined ? eraDeschis : !!(document.querySelector('#subsol details.legaturile') || {}).open;
      const rand = (x) => h('li', { clasa: x.rau ? 'rau' : '' },
        h('span', { clasa: `punct${x.rau ? ' rau' : ''}`, 'aria-hidden': 'true' }),
        h('div', {},
          h('span', { clasa: 'nume-leg' }, x.nume, x.rol ? h('small', { text: ` · ${x.rol}` }) : null),
          // ceasul în cloud: rezumatul se desface, la clic, în locurile omului; desfăcut singur când ceasul din cloud a tăcut
          x.locuri ? h('details', { clasa: 'ceas-pe-locuri', open: x.locuriDeschise || ceasDeschis.has('rezumat'), latoggle: tineDeschis('rezumat') },
            h('summary', { 'aria-label': `${x.cum} Clic: pe fiecare loc` }, h('span', { clasa: 'cum', text: x.cum }), ic('chevron-right')),
            h('ul', { clasa: 'ceas-locuri' }, x.locuri.map(locCeas)))
            : h('span', { clasa: 'cum', text: x.cum }),
          x.deCe ? h('span', { clasa: 'de-ce', text: x.deCe }) : null,
          x.actiune ? h('div', { clasa: 'fa' }, x.actiune.fel === 'porneste'
            ? h('button', { clasa: 'buton mic', type: 'button', laclick: (ev) => pornesteUsa(ev.currentTarget, x.actiune.id) }, ic('play'), h('span', { text: x.actiune.text }))
            : x.actiune.fel === 'reconecteaza'
              ? h('button', { clasa: 'buton mic', type: 'button', laclick: (ev) => reconecteaza(ev.currentTarget, x.actiune) }, ic('refresh-cw'), h('span', { text: x.actiune.text }))
              : deCopiat(x.actiune.comanda)) : null,
          x.laCerere ? h('details', { clasa: 'la-cerere', open: ceasDeschis.has('la-cerere'), latoggle: tineDeschis('la-cerere') },
            h('summary', {}, h('span', { text: x.laCerere.titlu }), ic('chevron-right')),
            h('div', { clasa: 'in-loc' }, h('p', { text: x.laCerere.text }), x.laCerere.spune.map(spuneInChat))) : null));
      return h('details', { clasa: `legaturile${l.semn.rau ? ' rau' : ''}`, open: deschis },
        h('summary', { clasa: 'legaturi-semn', 'data-tip': l.tip, 'aria-label': `Legăturile: ${l.semn.text}` },
          h('span', { clasa: `punct${l.semn.rau ? ' rau' : ''}`, 'aria-hidden': 'true' }), h('span', { clasa: 't', text: l.semn.text })),
        // fără role="dialog": stă în pagină și închis, iar recitirea nu desenează cât e un dialog deschis
        h('div', { clasa: 'panou-legaturi', 'aria-label': 'Legăturile' },
          h('h2', {}, 'Legăturile', h('button', { clasa: 'inchide', type: 'button', 'aria-label': 'Închide', title: 'Închide', laclick: (ev) => { ev.currentTarget.closest('details').open = false; } }, ic('x') || '×')),
          // antetul urmează ceasul: „pe acest calculator”, cât niciun loc nu bate în cloud (10 dec.)
          h('p', { clasa: 'mic', text: l.antet || 'Ce ține founderOS legat de lumea ta, pe acest calculator. Programul le verifică singur, fără model.' }),
          l.canale.length ? [h('h3', { text: 'Canalele tale' }), h('ul', { clasa: 'leg-lista' }, l.canale.map(rand))] : null,
          h('h3', { text: 'Programul' }), h('ul', { clasa: 'leg-lista' }, l.programul.map(rand)),
          h('p', { clasa: 'jos', text: l.cuCont ? 'Conectorii din contul Claude se verifică cel mult o dată pe oră: o schimbare făcută acum în aplicația Claude se vede aici mai târziu.' : null })));
    }
    function pornesteUsa(buton, id) {
      buton.disabled = true;
      cere('POST', '/server/legaturi/porneste', { id }).then((r) => {
        if (!r.json || r.json.eroare) { anunta(r.json && r.json.eroare ? r.json.eroare.mesaj : 'Ușa n-a pornit.'); buton.disabled = false; return; }
        spune('Ușa merge și ia mesajele care au așteptat.');
        citesteLegaturile();
      }).catch(() => { buton.disabled = false; anunta('Ușa n-a pornit: serverul aplicației nu răspunde.'); });
    }
    // „Reconectează” (Gmail secundar) și „Asociază” (WhatsApp), 7 dec.: serverul pornește pe calculator comanda
    // conectorului, care deschide pagina Google sau Chrome cu codul; una singură odată (al doilea clic: `deja`). Rândul
    // se face verde la recitire: după câteva secunde (WhatsApp arată „fereastra e deschisă”) și după un minut.
    function reconecteaza(buton, actiune) {
      buton.disabled = true;
      cere('POST', '/server/legaturi/reconecteaza', { id: actiune.id }).then((r) => {
        if (!r.json || r.json.eroare) { anunta(r.json && r.json.eroare ? r.json.eroare.mesaj : 'Reconectarea n-a pornit.'); buton.disabled = false; return; }
        spune(r.json.deja ? actiune.deja : actiune.spune);
        setTimeout(citesteLegaturile, 5000);
        setTimeout(() => { buton.disabled = false; citesteLegaturile(); }, 60000);
      }).catch(() => { buton.disabled = false; anunta('Reconectarea n-a pornit: serverul aplicației nu răspunde.'); });
    }
    // Versiunea programului (26 nov., hotărârea lui Liviu): un rând mic, gri, jos în meniu, „founderOS 2.0.276”. Din
    // 7 dec. (§22, „Jurnalul versiunilor”; macheta p), cu un punct verde cât sunt noutăți necitite; un clic deschide
    // panoul: cele trei numere, fiecare cu numele lui (Programul, Contractul, Ecranul; înainte, aplicația se citea ca a
    // doua versiune a programului), ultimele două schimbări și drumul spre „Ce s-a schimbat” și „Contractul, pe scurt”.
    // Un server vechi, fără versiune, nu desenează nimic.
    const peZona = () => /^\/zona\//.test(location.pathname);
    const felSchimbare = (f) => h('span', { clasa: `fel-schimbare ${f}`, text: L.FEL_SCHIMBARE[f] || f });
    const textSchimbare = (s) => h('span', { clasa: s.fel === 'scos' ? 'text-scos' : null, text: s.text });
    const dinZiua = (z) => (z ? ` Din ${L.zi(z)}`.replace(/\.?$/, '.') : '');
    function versiuneaProgramului(clasa, deschis) {
      const p = stare.despre && stare.despre.program;
      if (!p || !p.versiune) return null;
      const d = stare.despre;
      const vz = d.versiuni || {};
      const zile = vz.ecranZi || {};
      const ecran = peZona() && d.zona ? { versiune: d.zona.versiune, zi: zile.zona } : d.interfata ? { versiune: d.interfata.versiune, zi: zile.aplicatie } : null;
      const spre = (href, text) => h('a', { clasa: 'spre', href }, h('span', { text }), ic('chevron-right'));
      const rand = (cine, nr, ce, leg) => h('li', {}, h('span', { clasa: 'cine-e', text: cine }), h('span', { clasa: 'nr-v', text: nr }), h('span', { clasa: 'ce-e', text: ce }), leg || null);
      const noi = p.noutati || 0;
      const pas = p.pas || null;
      return h('details', { clasa, open: !!deschis },
        h('summary', { 'data-tip': noi ? `${pas && pas.nou ? `Versiune nouă, ${pas.id}. ` : ''}${noi === 1 ? 'O schimbare necitită' : `${noi} schimbări necitite`}: un clic, ca să vezi ce s-a schimbat` : 'Versiunea programului: un clic, pentru detalii' },
          h('span', { clasa: 't', text: `founderOS ${p.versiune}` }), noi ? h('span', { clasa: 'nou-punct', role: 'img', 'aria-label': 'are schimbări necitite' }) : null),
        h('div', { clasa: 'panou-versiune' },
          h('p', { clasa: 'mic', text: `${p.data ? `Adus la zi pe ${L.zi(p.data)}`.replace(/\.?$/, '. ') : ''}${pas ? 'Cifra din mijloc se schimbă rar, la un pas mare al programului. Ultima crește cu unu la fiecare schimbare.' : 'Ultimul număr crește cu unu la fiecare schimbare a programului.'}` }),
          // pasul mare de acum (12 dec., §22, „Pașii mari”; macheta q): „Versiune nouă, 2.0 → 2.1” cât omul abia a
          // trecut la el; altfel, liniștit, doar numele
          pas ? blocPas(pas) : null,
          h('ul', { clasa: 'trei-numere' },
            rand('Programul', p.versiune, 'Tot founderOS: ce fac asistentul personal și asistenții, ceasul și ecranul.', spre('#/versiuni', noi ? `Ce s-a schimbat (${noi} ${noi === 1 ? 'nouă' : 'noi'})` : 'Ce s-a schimbat')),
            d.contract ? rand('Contractul', d.contract, `Regula dintre program și ecran: ce poate vedea aplicația și ce poate face.${dinZiua(vz.contractZi)}`, spre('#/contract', 'Contractul, pe scurt')) : null,
            ecran ? rand('Ecranul', ecran.versiune, `Aplicația pe care o vezi. Are numărul ei, care crește doar când se schimbă ecranul.${dinZiua(ecran.zi)}`) : null),
          (p.ultimele || []).length ? [h('div', { clasa: 'eticheta-setari', text: 'Ultimele schimbări' }),
            h('ul', { clasa: 'ultimele' }, p.ultimele.map((s) => h('li', {}, felSchimbare(s.fel), textSchimbare(s))))] : null));
    }

    // ---------- Pașii mari (12 dec., §22, „Pașii mari”; macheta q) ----------
    // Cifra din mijloc e un pas mare, cu nume și pagină (`docs/pasi-mari.md`). „Nou” (`pas.nou`, socotit de server): omul
    // a citit jurnalul cândva, dar înainte de commitul care a adus pasul. Atunci: pastila „Versiune nouă” și „2.0 → 2.1”;
    // altfel forma liniștită, doar „founderOS 2.1 · numele”. Nimic nu sare în față: punctul verde, panoul, capul
    // jurnalului și pagina pasului.
    const marePrima = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
    const trecere = (pas) => h('span', { clasa: 'trecere', 'aria-label': `de la ${pas.inainte.id} la ${pas.id}` },
      h('span', { clasa: 'v-veche', text: pas.inainte.id }), h('span', { clasa: 'sageata-t', 'aria-hidden': 'true', text: '→' }), h('span', { clasa: 'v-noua', text: pas.id }));
    const eticheta = (text) => h('span', { clasa: 'eticheta-pas' }, ic('sparkles'), text);
    const sprePas = (pas, text) => (pas.pagina !== false ? h('a', { clasa: 'spre-pas', href: `#/versiuni/${pas.id}` }, h('span', { text: text || `Ce aduce ${pas.id}` }), ic('chevron-right')) : null);
    const nouCuTrecere = (pas) => !!(pas.nou && pas.inainte);
    function blocPas(pas) {
      if (nouCuTrecere(pas)) {
        return h('div', { clasa: 'pas-nou' },
          h('div', { clasa: 'pas-sus' }, eticheta('Versiune nouă'), trecere(pas)),
          h('p', { clasa: 'pas-nume', text: marePrima(pas.nume) }),
          pas.peScurt ? h('p', { clasa: 'pas-ce', text: pas.peScurt }) : null,
          sprePas(pas));
      }
      return h('div', { clasa: 'pas-nou linistit' },
        h('p', { clasa: 'pas-nume' }, h('span', { clasa: 'nr', text: `founderOS ${pas.id}` }), h('span', { clasa: 'punct-mijloc', 'aria-hidden': 'true', text: ' · ' }), h('span', { text: pas.nume })),
        sprePas(pas));
    }
    // Capul pasului, deasupra jurnalului: `pas` (de la server, cu `nou`) și pasul întreg din `pasi` (`inJurnal`, ziua).
    function capulPasului(pas, intreg, program) {
      const nou = nouCuTrecere(pas);
      const ziua = program && program.data ? L.ziScurta(program.data) : '';
      return h('section', { clasa: `cap-pas${nou ? '' : ' linistit'}`, 'aria-label': `founderOS ${pas.id}` },
        nou ? h('div', { clasa: 'pas-sus' }, eticheta(`Versiune nouă${ziua ? ` · ${ziua}` : ''}`), trecere(pas)) : null,
        h('h2', {}, h('span', { clasa: 'nr', text: `founderOS ${pas.id}` }), h('span', { clasa: 'punct-mijloc', 'aria-hidden': 'true', text: ' · ' }), h('span', { text: marePrima(pas.nume) })),
        nou ? h('p', { clasa: 'pas-ce', text: `Ai trecut de la ${pas.inainte.id} la ${pas.id}.${intreg && intreg.inJurnal ? ` ${intreg.inJurnal}` : ''}` })
          : pas.peScurt ? h('p', { clasa: 'pas-ce', text: pas.peScurt }) : null,
        sprePas(pas));
    }
    // Pragul dintre doi pași, pe toată lățimea jurnalului: `sus`, pasul de deasupra (cel nou); `jos`, cel dinainte.
    function pragulPasului(sus, jos) {
      return h('div', { clasa: 'prag-pas', role: 'separator', 'aria-label': `Aici începe founderOS ${sus.id}` },
        h('div', { clasa: 'prag-sus' }, ic('arrow-up'), h('span', {}, 'De aici în sus, ', h('b', { text: `founderOS ${sus.id}` }), sus.nume ? ` · ${sus.nume}` : ''),
          sus.zi ? h('span', { clasa: 'prag-zi', text: `din ${L.ziScurta(sus.zi)}` }) : null),
        h('div', { clasa: 'prag-linie' }),
        h('div', { clasa: 'prag-jos' }, ic('arrow-down'), h('span', {}, 'Până aici, ', h('b', { text: `founderOS ${jos.id}` }), jos.nume ? ` · ${jos.nume}` : '')));
    }

    // „Ce s-a schimbat” (#/versiuni) și „Contractul, pe scurt” (#/contract), în amândouă aplicațiile. Datele vin la
    // cerere (`GET /server/versiuni`) și se țin cât e aceeași versiune a programului. Jurnalul deschis scrie versiunea
    // citită (`versiune_vazuta`, în setările omului): punctul verde se stinge, iar data viitoare versiunile venite între
    // timp au semnul „necitită”.
    const vers = { date: null, pentru: null, cerut: false, eroare: null, vazutLa: null, tot: false, deLa: null };
    function dateleVersiunilor() {
      const cheie = stare.despre && stare.despre.program ? stare.despre.program.versiune : '';
      if (vers.date && vers.pentru === cheie) return vers.date;
      if (!vers.cerut) {
        vers.cerut = true;
        vers.eroare = null;
        cere('GET', '/server/versiuni').then((r) => {
          vers.cerut = false;
          if (!r.json || r.json.eroare) vers.eroare = r.json && r.json.eroare ? r.json.eroare.mesaj : 'Jurnalul versiunilor nu s-a putut citi.';
          else { vers.date = r.json; vers.pentru = cheie; }
          deseneaza();
        }).catch(() => { vers.cerut = false; vers.eroare = 'Jurnalul versiunilor nu s-a putut citi: serverul aplicației nu răspunde.'; deseneaza(); });
      }
      return null;
    }
    function citesteVersiunea(d) {
      const p = stare.despre && stare.despre.program;
      const numar = d.program && d.program.numar;
      if (!numar || vers.vazutLa === numar || (d.vazuta || 0) >= numar) return;
      vers.vazutLa = numar;
      cere('POST', '/server/setari', { versiune_vazuta: numar }).then((r) => {
        if (!r.json || r.json.eroare || !p || !p.noutati) return;
        p.noutati = 0;
        deseneaza();
      }).catch(() => { vers.vazutLa = null; });
    }
    const inapoiDinVersiuni = () => h('a', { clasa: 'inapoi', href: '#/', laclick: (e) => { if (history.length > 1) { e.preventDefault(); history.back(); } } }, ic('arrow-left'), 'Înapoi');
    const alegeDin = (eticheta, lista, ales, la) => h('div', { clasa: 'alege-v', role: 'group', 'aria-label': eticheta },
      lista.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(ales === v), text: t, laclick: () => la(v) })));
    function asteptVersiunile(titlu) {
      return [inapoiDinVersiuni(), h('h1', { text: titlu }), h('p', { clasa: 'mic', text: vers.eroare || 'Se citește istoria programului…' })];
    }

    function paginaVersiunilor() {
      const d = dateleVersiunilor();
      if (!d) return asteptVersiunile('Ce s-a schimbat în founderOS');
      citesteVersiunea(d);
      const pr = d.program;
      const necitita = (x) => d.vazuta > 0 && x.numar > d.vazuta && x.numar !== pr.numar;
      const bloc = (x) => h('div', { clasa: `versiune-bloc${x.numar === pr.numar ? ' ultima' : ''}` },
        h('div', { clasa: 'v-cap' }, h('b', { text: x.versiune }),
          x.numar === pr.numar ? h('span', { clasa: 'eticheta-v ultima', text: 'versiunea ta' }) : necitita(x) ? h('span', { clasa: 'eticheta-v', text: 'necitită' }) : null),
        x.schimbari.length ? h('ul', { clasa: 'schimbari' }, x.schimbari.map((s) => h('li', {}, felSchimbare(s.fel), textSchimbare(s))))
          : h('p', { clasa: 'mic', text: `Intern: ${x.subiect}` }));
      const pasi = d.pasi || [];
      const pasul = (id) => pasi.find((x) => x.id === id) || { id, nume: null, zi: null };
      const zile = L.jurnalPeZile(d.jurnal);
      return [
        inapoiDinVersiuni(),
        h('h1', { text: 'Ce s-a schimbat în founderOS' }),
        d.pas ? capulPasului(d.pas, pasul(d.pas.id), pr) : null,
        h('div', { clasa: 'cap-versiuni' },
          h('p', { clasa: 'mic', text: `${`Ai versiunea ${pr.versiune}${pr.data ? `, de pe ${L.zi(pr.data)}` : ''}`.replace(/\.?$/, '.')} Cea mai nouă e sus.` }),
          alegeDin('Ce arată', [[false, 'Ce vezi tu'], [true, 'Tot, și ce e intern']], vers.tot, (v) => { vers.tot = v; deseneaza(); })),
        // pragul dintre doi pași stă între ultima versiune a celui vechi și prima a celui nou, doar când jurnalul le are pe amândouă
        d.jurnal.length ? zile.map((z, k) => [k && z.pas && zile[k - 1].pas && z.pas !== zile[k - 1].pas ? pragulPasului(pasul(zile[k - 1].pas), pasul(z.pas)) : null, h('section', { clasa: 'zi-jurnal' },
          h('h2', { text: L.ziLunga(z.zi) }),
          (vers.tot ? z.toate : z.pentruOm).map(bloc),
          !vers.tot && z.interne.length ? h('details', { clasa: 'interne' },
            h('summary', {}, ic('chevron-right'), z.interne.length === 1 ? 'și o schimbare internă' : `și ${z.interne.length} schimbări interne`),
            h('ul', {}, z.interne.map((x) => h('li', { text: `${x.versiune}: ${x.subiect}` })))) : null)])
          : h('p', { clasa: 'mic', text: 'Istoria programului nu se poate citi aici: programul nu e instalat cu Git.' }),
        d.jurnal.length ? h('p', { clasa: 'mic', text: `Sunt aici ultimele ${d.jurnal.length} schimbări ale programului.` }) : null,
      ];
    }

    // Pagina pasului (`#/versiuni/2.1`, 12 dec.; macheta q): titlul, subtitlul, desenul pasului (după numele lui din
    // `docs/pasi-mari.md`), grupele („Ce merge cu calculatorul închis”, „Ce așteaptă calculatorul”, „Ce ai de făcut”),
    // pașii mari și drumul spre toate schimbările. Deschiderea ei scrie versiunea citită, ca jurnalul.
    const ICONITA_FELULUI = { merge: 'circle-check', asteapta: 'hourglass', faci: 'hand' };
    function paginaPasului(id) {
      const d = dateleVersiunilor();
      if (!d) return asteptVersiunile(`Ce aduce ${id}`);
      citesteVersiunea(d);
      const pasi = d.pasi || [];
      const p = pasi.find((x) => x.id === id);
      const lista = L.pasiiMari(pasi, d.program && d.program.numar);
      const pasiiMari = h('section', { clasa: 'pasii-mari' },
        h('h3', { text: 'Pașii mari ai programului' }),
        h('ul', {}, lista.map((x) => h('li', { clasa: x.alTau ? 'acum' : null },
          x.pagina && x.id !== id ? h('a', { href: `#/versiuni/${x.id}` }, h('b', { text: x.id })) : h('b', { text: x.id }),
          h('span', { text: ` · ${x.nume} · ${x.cand}` }), x.alTau ? h('span', { clasa: 'eticheta-v ultima', text: 'pasul tău' }) : null))),
        h('a', { clasa: 'spre', href: '#/versiuni' }, h('span', { text: 'Toate schimbările' }), ic('chevron-right')));
      if (!p || !p.grupe || !p.grupe.length) {
        return [inapoiDinVersiuni(), h('h1', { text: p ? `founderOS ${p.id}: ${p.nume}` : `founderOS ${id}` }),
          h('p', { clasa: 'mic', text: p ? (p.peScurt || 'Pasul acesta n-are o pagină a lui.') : 'Programul nu are un pas mare cu aceste cifre.' }), pasiiMari];
      }
      const acum = d.pas && d.pas.id === p.id ? d.pas : null;
      const vechi = pasi[pasi.indexOf(p) + 1] || null;
      const nou = !!(acum && nouCuTrecere(acum));
      const desen = DESENE[p.desen];
      return [
        inapoiDinVersiuni(),
        h('header', { clasa: 'pas-erou' },
          nou ? h('div', { clasa: 'pas-sus' }, eticheta('Versiune nouă'), trecere(acum)) : null,
          h('h1', { text: `founderOS ${p.id}: ${p.nume}` }),
          p.subtitlu ? h('p', { clasa: 'pas-sub', text: p.subtitlu }) : null),
        desen && vechi ? desen(p, vechi) : null,
        p.grupe.map((g) => h('section', { clasa: `pas-grupa ${g.fel || ''}` },
          h('h2', {}, ic(ICONITA_FELULUI[g.fel] || 'info'), g.titlu),
          h('ul', {}, g.randuri.map((r) => h('li', {}, L.bucatiDeSpus(r).map((b) => (b.deSpus ? h('span', { clasa: 'de-spus', text: b.text }) : b.text))))))),
        pasiiMari,
      ];
    }

    // Desenul pasului 2.1 („cloud”): de unde lucrezi, unde se lucrează, unde stau lucrurile, cu comutatorul „2.0 · până
    // acum” / „2.1 · de acum” (pornit pe pasul nou; butoane, deci merge de la tastatură). Asistentul omului, pe nume,
    // când îl are; organizația, pe nume, doar într-un loc de organizație; agenții organizației, fără nume inventate.
    const desenAles = { stare: null };
    const DESENE = { cloud: desenulCloud };
    function desenulCloud(pas, vechi) {
      const ales = desenAles.stare === vechi.id ? vechi.id : pas.id;
      const nou = ales === pas.id;
      const ap = stare.inst && stare.inst.om ? stare.inst.om.agentPersonal : null;
      const asistent = ap && ap.personaj ? ap.personaj : null;
      const org = stare.inst && stare.inst.loc && stare.inst.loc.fel === 'organizatie' ? stare.inst.loc.nume : null;
      const locOrg = org ? `Locul organizației · ${org}` : 'Locul organizației';
      const calc = nou ? 'cât e pornit' : 'trebuia lăsat pornit';
      const sageata = (doua) => h('span', { clasa: `sag${doua ? ' doua' : ''}`, 'aria-hidden': 'true' });
      const cercAsistent = () => (asistent ? h('span', { clasa: 'arh-cerc', 'aria-hidden': 'true', text: L.initiale(asistent) }) : h('span', { clasa: 'arh-cerc', 'aria-hidden': 'true' }, ic('sparkles')));
      const cercAgenti = () => h('span', { clasa: 'arh-cerc', 'aria-hidden': 'true' }, ic('users'));
      const pastile = () => h('div', { clasa: 'arh-pastile' },
        h('span', { clasa: 'arh-pastila asistent' }, cercAsistent(), h('span', { text: asistent ? `${asistent} · asistentul tău` : 'asistentul tău' })),
        h('span', { clasa: 'arh-pastila agenti' }, cercAgenti(), h('span', { text: 'asistenții organizației' })));
      const rand = (t, mic) => h('li', {}, h('span', { text: t }), mic ? h('small', { text: mic }) : null);
      const nouIn = () => h('span', { clasa: 'arh-nou', text: `nou în ${pas.id}` });
      const lipsa = (clasa, continut) => h('div', { clasa: `${clasa} lipsa` }, continut, h('span', { clasa: 'arh-nu', text: 'nu exista' }));
      const cutie = (fel, aparat, titlu, et, randuri, cuNou) => h('div', { clasa: `arh-cutie ${fel}` },
        h('div', { clasa: 'arh-cap' }, aparat ? ic(aparat) : null, h('b', { text: titlu }), cuNou ? nouIn() : null),
        h('span', { clasa: 'arh-et', text: et }),
        h('ul', {}, randuri),
        pastile());
      const strat = (t) => h('div', { clasa: 'arh-strat', text: t });
      const desktop = nou
        ? [rand('Discuția cu asistentul personal'), rand('WhatsApp, Slack, Gmail-ul secundar', 'doar aici, unde sunt instalate'), rand('Ce a rămas de făcut de la ceas')]
        : [rand('Ceasul locului tău personal'), rand('Ceasul organizației'), rand('Discuția cu asistentul personal'), rand('Email, calendar, Drive'), rand('WhatsApp, Slack, Gmail-ul secundar', 'doar aici, unde sunt instalate')];
      const cine = `${asistent ? `${asistent}, asistentul tău,` : 'asistentul tău'} și asistenții organizației`;
      const orgText = org ? `locul organizației ${org}` : 'locul organizației';
      const descriere = nou
        ? `Desen, founderOS ${pas.id}. De unde lucrezi: de pe telefon sau web, de pe desktop și de pe laptop. Unde se lucrează: în cloud, în contul tău Claude, care merge mereu: ceasul locului tău personal, ceasul organizației, discuția cu asistentul personal, emailul, calendarul și Drive-ul. Pe desktop, cât e pornit: discuția cu asistentul personal, WhatsApp, Slack și Gmail-ul secundar, și ce a rămas de făcut de la ceas. Pe laptop, cât e pornit: discuția cu asistentul personal. Peste tot sunt aceiași: ${cine}. Toate se aduc la zi prin GitHub, unde stau locul tău personal, cu ${asistent || 'asistentul tău'}, taskurile și paginile tale, și ${orgText}, cu asistenții organizației, procesele, cazurile și memoria organizației; colegii tăi vin la el de pe calculatoarele lor. Cloudul și calculatoarele nu vorbesc între ele: se întâlnesc în locurile tale, pe GitHub.`
        : `Desen, founderOS ${vechi.id}. Nu exista lucru de pe telefon sau web și nu exista nimic în cloud. Pe desktop, care trebuia lăsat pornit, rulau ceasul locului tău personal, ceasul organizației, discuția cu asistentul personal, emailul, calendarul și Drive-ul, WhatsApp, Slack și Gmail-ul secundar. Pe laptop, discuția cu asistentul personal. Peste tot erau ${asistent ? `${asistent}, asistentul tău,` : 'asistentul tău'} și asistenții organizației. GitHub ținea locul tău personal și ${orgText} și aducea la zi desktopul cu laptopul.`;
      const alege = (v) => { desenAles.stare = v; deseneaza(); const b = document.querySelector(`.arh-comutator button[data-v="${v}"]`); if (b) b.focus(); };
      return h('figure', { clasa: `arhitectura stare-${nou ? 'noua' : 'veche'}` },
        h('div', { clasa: 'arh-comutator' },
          h('div', { clasa: 'alege-v', role: 'group', 'aria-label': 'Ce arată desenul' },
            [[vechi.id, `${vechi.id} · până acum`], [pas.id, `${pas.id} · de acum`]].map(([v, t]) => h('button', { type: 'button', 'data-v': v, 'aria-pressed': String(ales === v), text: t, laclick: () => alege(v) })))),
        h('div', { clasa: 'arh-desen', role: 'img', 'aria-label': descriere },
          strat('De unde lucrezi'),
          h('div', { clasa: 'arh-r3' },
            nou ? h('span', { clasa: 'arh-aparat' }, ic('smartphone'), h('span', { text: 'Telefonul sau webul' }), nouIn())
              : lipsa('arh-aparat', [ic('smartphone'), h('span', { text: 'Telefonul sau webul' })]),
            h('span', { clasa: 'arh-aparat' }, ic('monitor'), h('span', { text: 'Desktopul' })),
            h('span', { clasa: 'arh-aparat' }, ic('laptop'), h('span', { text: 'Laptopul' }))),
          h('div', { clasa: 'arh-r3 arh-fire' }, nou ? sageata() : h('span'), sageata(), sageata()),
          strat('Unde se lucrează'),
          h('div', { clasa: 'arh-r3' },
            nou ? cutie('cloud', null, 'În cloud · contul tău Claude', 'merge mereu', [
              rand('Ceasul locului tău personal'), rand('Ceasul organizației', 'din contul comun sau din contul organizației'), rand('Discuția cu asistentul personal'), rand('Email, calendar, Drive')], true)
              : lipsa('arh-cutie cloud', h('div', { clasa: 'arh-cap' }, h('b', { text: 'În cloud · contul tău Claude' }))),
            cutie('calc', 'monitor', 'Desktopul', calc, desktop),
            cutie('calc', 'laptop', 'Laptopul', calc, [rand('Discuția cu asistentul personal')])),
          h('div', { clasa: 'arh-r3 arh-fire' }, nou ? sageata(true) : h('span'), sageata(true), sageata(true)),
          h('div', { clasa: 'arh-banda', text: nou ? 'se aduc la zi prin GitHub' : 'GitHub aducea la zi desktopul cu laptopul' }),
          h('div', { clasa: 'arh-r2 arh-fire' }, sageata(true), sageata(true), h('span')),
          strat('Unde stau lucrurile · GitHub'),
          h('div', { clasa: 'arh-r2' },
            h('div', { clasa: 'arh-loc personal' },
              h('div', { clasa: 'arh-cap' }, cercAsistent(), h('b', { text: 'Locul tău personal' })),
              h('ul', {}, rand(asistent ? `Fișa și memoria asistentului tău, ${asistent}` : 'Fișa și memoria asistentului tău'), rand('Taskurile și paginile tale')),
              h('p', { clasa: 'arh-jos', text: 'Asistentul tău vine de aici, oriunde lucrezi.' })),
            h('div', { clasa: 'arh-loc organizatie' },
              h('div', { clasa: 'arh-cap' }, cercAgenti(), h('b', { text: locOrg })),
              h('ul', {}, rand('Asistenții organizației, cu fișa și memoria lor'), rand('Procesele, cazurile și memoria organizației')),
              h('p', { clasa: 'arh-jos', text: 'Asistenții organizației vin de aici, la oricine lucrează în ea.' })),
            h('div', { clasa: 'arh-colegi' }, h('span', { clasa: 'sag-o', 'aria-hidden': 'true' }), h('span', { clasa: 'arh-coleg' }, ic('users'), h('span', { text: 'Colegii tăi, de pe calculatoarele lor' }))))),
        h('figcaption', { text: nou ? 'Cloudul și calculatoarele nu vorbesc între ele. Se întâlnesc în locurile tale, pe GitHub.' : 'Totul rula pe calculatorul tău. GitHub ținea copia și aducea la zi desktopul cu laptopul.' }));
    }

    const ICONITA_GRUPEI = ['eye', 'pencil', 'shield-check'];
    function paginaContractului() {
      const d = dateleVersiunilor();
      if (!d) return asteptVersiunile('Contractul, pe scurt');
      const c = d.contract;
      const deLa = vers.deLa === null ? c.versiune : vers.deLa;
      const randuri = c.grupe.flatMap((g) => g.randuri);
      const cate = randuri.filter((r) => L.culoareaInContract(r, deLa)).length;
      const colorat = !deLa ? 'Fără culori: tot contractul, la fel.'
        : `Colorat: ${cate === 1 ? 'un lucru schimbat' : `${cate} lucruri schimbate`} ${deLa === c.versiune ? `în ${c.versiune}${c.zi ? `, de pe ${L.zi(c.zi)}` : ''}` : `de la ${deLa} încoace`}`.replace(/\.?$/, '.');
      const randul = (r) => {
        const fel = L.culoareaInContract(r, deLa);
        return h('li', { clasa: fel ? `e-${fel}` : null },
          h('span', { clasa: 'rand-t' }, fel ? felSchimbare(fel) : null,
            h('span', {}, textSchimbare({ fel: r.fel === 'scos' ? 'scos' : null, text: r.text }), fel && r.inainte ? h('span', { clasa: 'inainte', text: `Înainte: ${r.inainte}.`.replace(/\.\.$/, '.') }) : null)),
          h('span', { clasa: 'din', text: `din ${r.din}` }));
      };
      return [
        inapoiDinVersiuni(),
        h('h1', { text: `Contractul ${c.versiune}, pe scurt` }),
        c.intro ? h('p', { clasa: 'contract-ce', text: c.intro }) : null,
        h('div', { clasa: 'cap-versiuni' }, h('p', { clasa: 'mic', text: colorat }),
          alegeDin('Ce se colorează', L.alegerileContractului(c.versiune), deLa, (v) => { vers.deLa = v; deseneaza(); })),
        c.grupe.length ? c.grupe.map((g, i) => h('section', { clasa: 'grupa-contract' }, h('h2', {}, ic(ICONITA_GRUPEI[i] || 'info'), g.titlu), h('ul', { clasa: 'reguli-contract' }, g.randuri.map(randul))))
          : h('p', { clasa: 'mic', text: 'Contractul pe scurt lipsește din program.' }),
        h('p', { clasa: 'mic', text: `Contractul ${c.versiune.split('.')[0]}.x doar adaugă: un ecran făcut pentru o versiune mai veche merge și pe aceasta. Când ceva se scoate sau se schimbă de tot, contractul trece la ${Number(c.versiune.split('.')[0]) + 1}.0, iar ecranele vechi se opresc în loc să ghicească.` }),
      ];
    }
    const randSetare = (iconita, text, atr, dreapta) => h(atr.href ? 'a' : 'button', Object.assign({ clasa: 'rand-setare' }, atr.href ? {} : { type: 'button' }, atr), ic(iconita), h('span', { text }), dreapta ? h('small', {}, dreapta) : null);

    // Afișarea (contractul 1.10): tema, mărimea textului și rândurile, aceleași în toate interfețele de pe calculator.
    // Unealta e a serverului (`window.Afisare`, din /server/afisare.js): pune alegerea pe pagină pe loc și o scrie pe
    // calculator. Lângă fiecare, mic, ce e ales; ce n-a ales omul, l-a ales programul, „potrivit ecranului”.
    const ICONITA_TEMA = { aparat: 'monitor', zi: 'sun', noapte: 'moon' };
    function blocAfisare() {
      const A = radacina.Afisare;
      if (!A) return null;
      const s = A.stare();
      const mic = (t) => t.charAt(0).toLowerCase() + t.slice(1);
      const rand = (fel, titlu, iconita, continut) => {
        const x = s[fel];
        // ce e ales; dedesubt, când l-a ales programul, de ce
        const nota = h('small', {}, mic(x.nume), x.deOm || fel === 'tema' ? null : [', ', h('span', { clasa: 'de-cine', text: 'potrivit ecranului' })]);
        return [
          h('div', { clasa: 'rand-setare rand-afisare', id: `afisare-${fel}` }, ic(iconita), h('span', { text: titlu }), nota),
          h('div', { clasa: `alegeri-afisare alegeri-${fel}`, role: 'group', 'aria-labelledby': `afisare-${fel}` }, x.trepte.map((t) => h('button', {
            type: 'button', clasa: `a-${t.id}`, 'data-afisare': `${fel}:${t.id}`, 'aria-pressed': String(x.valoare === t.id), 'aria-label': t.nume, title: t.nume,
            laclick: (ev) => { ev.stopPropagation(); alegeAfisare(fel, t.id); },
          }, continut(t)))),
        ];
      };
      const ales = s.tema.deOm || s.marime.deOm || s.randuri.deOm;
      return h('div', { clasa: 'afisare' },
        rand('tema', 'Tema', ICONITA_TEMA[s.tema.acum === 'noapte' ? 'noapte' : 'zi'], (t) => ic(ICONITA_TEMA[t.id]) || t.nume),
        rand('marime', 'Mărimea textului', 'type', () => 'A'),
        rand('randuri', 'Rândurile', 'menu', (t) => t.nume),
        ales ? h('div', { clasa: 'afisare-nota' }, h('button', { type: 'button', 'data-afisare': 'inapoi', title: 'Tema, mărimea și rândurile, cum le alege programul pentru ecranul acesta', laclick: (ev) => { ev.stopPropagation(); alegeAfisare(null); } }, 'Ca la început')) : null,
        h('hr'));
    }
    // O alegere (fel null: toate, „ca la început”): se vede pe loc; pagina se desenează din nou (diagrama își ia scara din
    // litera nouă), cu panoul deschis și cu locul tastaturii păstrat.
    function alegeAfisare(fel, valoare) {
      const A = radacina.Afisare;
      const p = fel ? A.alege(fel, valoare) : A.inapoi();
      p.catch((e) => anunta(`Alegerea se vede aici, dar nu s-a putut ține minte pe calculator: ${e.message}`));
      const sus = window.scrollY;
      deseneaza();
      window.scrollTo(0, sus);
      const b = document.querySelector(fel ? `[data-afisare="${fel}:${valoare}"]` : '[data-afisare^="tema:"][aria-pressed="true"]');
      if (b) b.focus();
    }
    // Recitirea paginii (2 dec., hotărârea lui Liviu): cât de des recitește pagina locul cât omul lucrează în ea. Ținută
    // în locul lui personal (`recitire`, prin `POST /server/setari`), deci aceeași în toate locurile și pe orice calculator
    // al lui; se vede pe loc. Un server vechi, care nu o trimite, nu desenează nimic.
    const RECITIRE = [['40-secunde', '40 s', '40 de secunde'], ['2-minute', '2 min', '2 minute'], ['5-minute', '5 min', '5 minute']];
    function blocRecitire() {
      const ales = stare.despre && stare.despre.recitire;
      if (!ales) return null;
      const acum = RECITIRE.find((x) => x[0] === ales) || RECITIRE[1];
      return h('div', { clasa: 'recitire' },
        h('div', { clasa: 'rand-setare rand-afisare', id: 'recitirea', 'data-tip': 'Cât de des aduce pagina ce s-a schimbat, cât lucrezi în ea. După 10 minute fără mouse și tastatură, la 10 minute; când revii, pe loc. Butonul de lângă căutare aduce tot oricând.' },
          ic('refresh-cw'), h('span', { text: 'Recitirea paginii' }), h('small', { text: `la ${acum[2]}` })),
        h('div', { clasa: 'alegeri-afisare alegeri-recitire', role: 'group', 'aria-labelledby': 'recitirea' }, RECITIRE.map(([v, scurt, lung]) => h('button', {
          type: 'button', 'data-recitire': v, 'aria-pressed': String(ales === v), 'aria-label': `La ${lung}`, title: `La ${lung}`,
          laclick: (ev) => { ev.stopPropagation(); alegeRecitirea(v); },
        }, scurt))),
        h('hr'));
    }
    function alegeRecitirea(v) {
      const vechi = stare.despre.recitire;
      if (v === vechi) return;
      stare.despre.recitire = v;
      const deseneazaPanoul = () => { const sus = window.scrollY; deseneaza(); window.scrollTo(0, sus); const b = document.querySelector(`[data-recitire="${stare.despre.recitire}"]`); if (b) b.focus(); };
      deseneazaPanoul();
      cere('POST', '/server/setari', { recitire: v }).then((r) => {
        if (!r.json || r.json.eroare) { stare.despre.recitire = vechi; deseneazaPanoul(); anunta(r.json && r.json.eroare ? r.json.eroare.mesaj : 'Alegerea nu s-a putut ține minte.'); return; }
        stare.despre.recitire = r.json.recitire || v;
      }).catch(() => { stare.despre.recitire = vechi; deseneazaPanoul(); anunta('Alegerea nu s-a putut ține minte: serverul aplicației nu răspunde.'); });
    }
    // Unde se deschide aplicația la chatul nou (7 dec., hotărârea lui Liviu): lângă chat, în aplicația Claude (implicit),
    // sau în browserul calculatorului (Chrome). Ținută în locul personal (`deschidere`, prin `POST /server/setari`), ca
    // recitirea; o folosește hook-ul de pornire, deci se vede la chatul următor. Un server vechi, care nu o trimite, nu
    // desenează nimic.
    const DESCHIDERE = [['claude', 'Lângă chat', 'Lângă chat, în aplicația Claude'], ['browser', 'În browser', 'În browserul calculatorului (Chrome)']];
    function blocDeschidere() {
      const ales = stare.despre && stare.despre.deschidere;
      if (!ales) return null;
      const acum = DESCHIDERE.find((x) => x[0] === ales) || DESCHIDERE[0];
      return h('div', { clasa: 'deschidere' },
        h('div', { clasa: 'rand-setare rand-afisare', id: 'deschiderea', 'data-tip': 'Unde se deschide aplicația când pornești un chat nou. Lângă chat: în panoul din dreapta al aplicației Claude, după primul tău mesaj; e mai comod pe un laptop sau pe un singur ecran. În browser: în Chrome, sau în browserul tău obișnuit.' },
          ic('monitor'), h('span', { text: 'Aplicația se deschide' }), h('small', { text: acum[1].toLowerCase() })),
        h('div', { clasa: 'alegeri-afisare alegeri-deschidere', role: 'group', 'aria-labelledby': 'deschiderea' }, DESCHIDERE.map(([v, scurt, lung]) => h('button', {
          type: 'button', 'data-deschidere': v, 'aria-pressed': String(ales === v), 'aria-label': lung, title: lung,
          laclick: (ev) => { ev.stopPropagation(); alegeDeschiderea(v); },
        }, scurt))),
        h('hr'));
    }
    function alegeDeschiderea(v) {
      const vechi = stare.despre.deschidere;
      if (v === vechi) return;
      stare.despre.deschidere = v;
      const deseneazaPanoul = () => { const sus = window.scrollY; deseneaza(); window.scrollTo(0, sus); const b = document.querySelector(`[data-deschidere="${stare.despre.deschidere}"]`); if (b) b.focus(); };
      deseneazaPanoul();
      cere('POST', '/server/setari', { deschidere: v }).then((r) => {
        if (!r.json || r.json.eroare) { stare.despre.deschidere = vechi; deseneazaPanoul(); anunta(r.json && r.json.eroare ? r.json.eroare.mesaj : 'Alegerea nu s-a putut ține minte.'); return; }
        stare.despre.deschidere = r.json.deschidere || v;
      }).catch(() => { stare.despre.deschidere = vechi; deseneazaPanoul(); anunta('Alegerea nu s-a putut ține minte: serverul aplicației nu răspunde.'); });
    }
    // Închiderea panoului de setări la un clic în afara lui sau la Escape.
    // La fel panoul legăturilor și panoul versiunii (7 dec.), jos în meniu.
    const PANOURI_JOS = 'details.setarile[open], details.legaturile[open], details.versiune-program[open]';
    document.addEventListener('click', (ev) => { document.querySelectorAll(PANOURI_JOS).forEach((d) => { if (!d.contains(ev.target)) d.open = false; }); });
    document.addEventListener('keydown', (ev) => { if (ev.key !== 'Escape') return; document.querySelectorAll(PANOURI_JOS).forEach((d) => { d.open = false; d.querySelector('summary').focus(); }); });

    // Căutarea din meniu: caută în ce arată pagina; rezultatele, ca rânduri, fiecare cu felul lui. `href(e)`: unde
    // duce un rezultat în aplicația de acum (null: nu se arată).
    const cautarea = { text: '' };
    const campCautare = document.getElementById('cauta');
    if (campCautare) campCautare.addEventListener('input', (ev) => { cautarea.text = ev.target.value.trim(); deseneaza(); });
    window.addEventListener('hashchange', () => { cautarea.text = ''; if (campCautare) campCautare.value = ''; });
    function rezultate(q, href) {
      const l = L.cauta(stare.idx, q, 60).map((e) => ({ e, href: href(e) })).filter((x) => x.href).slice(0, 30);
      return [h('h1', { style: 'font-size:1.75rem', text: `Caut „${q}”` }), l.length ? h('ul', { clasa: 'randuri' }, l.map((x) => h('li', {}, felul(x.e.tip, false, null, x.e), h('a', { href: x.href, text: x.e.titlu }),
        x.e.stare ? [' ', h('span', { clasa: 'mic', text: L.stare(x.e) })] : null))) : h('p', { clasa: 'mic', text: 'Nimic în ce arată pagina (deschise și închise în ultimele 30 de zile).' })];
    }

    // Pornirea: cine e omul și ce Zonă are locul (`/server/despre`), instantaneul, apoi rama și pagina. `nume`: numele
    // aplicației, sub organizație; `inainte`: ce mai citește aplicația înainte de prima desenare.
    function porneste(nume, inainte) {
      const app = document.getElementById('app');
      return cere('GET', '/server/despre').then((r) => {
        if (r.json.eroare) throw new Error(r.json.eroare.mesaj);
        stare.despre = r.json;
        return incarca().then(inainte || (() => null));
      }).then(() => {
        document.getElementById('organizatia').textContent = stare.inst.loc.nume;
        document.getElementById('program').textContent = stare.inst.loc.proba ? `${nume} · probă` : nume;
        document.getElementById('sigla').textContent = L.initiale(stare.inst.loc.nume);
        document.title = `${stare.inst.loc.nume} · ${nume}`;
        deseneaza();
      }).catch((e) => { goleste(app); app.appendChild(h('p', { clasa: 'atentie-text', text: e.message })); });
    }

    return { L, stare, h, adauga, goleste, camp, alege, valori, faraGoale, deschizator, ic, avatar, cuPoza, semn, felul, agentulMeu, discutCu, cere, operatie, incarca, spune, anunta, scrie, conflict, deCopiat, formatat, agentul, reimprospateaza,
      FEL, semnFel, cineFaceEl, pornirea, fluxul, meniul, comutator, omulJos, cautarea, rezultate, porneste, ajutorPeTask, pasulRecitirii,
      paginaVersiunilor, paginaContractului, paginaPasului };
  };
}(typeof self !== 'undefined' ? self : this));
