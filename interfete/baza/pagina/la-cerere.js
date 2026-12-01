// Rândurile la cerere (§13, „Puțin în față, restul la cerere”; hotărârea lui Liviu, 19 nov., §19, 58): piesa comună a
// aplicației founderOS. O pagină se deschide cu puține rânduri; fiecare bucată e un rând închis care spune ce e, în ce
// stare e și ce așteaptă de la om, cu numere („Activitățile rolului · 2, din care una cu agentul”). La apăsare se
// desface pe loc, în aceeași pagină; pot sta mai multe deschise. Un rând care așteaptă ceva poartă un semn, dar rămâne
// închis. În rând nu sunt legături: ele stau înăuntru. Ce e deschis rămâne deschis cât omul stă pe pagină, și la o
// redesenare (recitirea de la 30 de secunde, o scriere); la altă pagină, rândurile pornesc iar închise.
// Acum o folosesc pagina agentului și plăcile Paginii omului; Rolurile, pagina omului în organizație și Jurnalul
// Operațional o primesc la nivelul 2. Doar în aplicația founderOS (Zona de lucru nu o are).
(function (radacina) {
  'use strict';

  radacina.LaCerere = function (P) {
    const { h, ic } = P;
    // rândurile deschise ale paginii de acum (cheia e pagina și rândul), doar în memorie, nu în browser
    const deschise = new Set();
    window.addEventListener('hashchange', () => deschise.clear());
    const cheia = (k) => `${location.hash}|${k}`;

    // Un rând: `cheie` (stabilă pe pagină), `titlu`, `rezumat` (ce e, în ce stare, ce așteaptă), `corp` (elementele
    // dinăuntru, sau o funcție care le dă), `iconita` și `semn` (un element: „așteaptă răspuns”, „una blocată”).
    function rand({ cheie, titlu, rezumat, corp, iconita, semn }) {
      const k = cheia(cheie);
      return h('details', { clasa: 'desface', 'data-cheie': cheie, open: deschise.has(k), latoggle: (ev) => { if (ev.currentTarget.open) deschise.add(k); else deschise.delete(k); } },
        h('summary', {},
          iconita ? h('span', { clasa: 'tip-element' }, ic(iconita)) : null,
          h('span', { clasa: 'desface-t' }, h('span', { clasa: 't' }, titlu), rezumat ? h('span', { clasa: 'c' }, rezumat) : null),
          semn || null,
          ic('chevron-right', 'sageata')),
        h('div', { clasa: 'desface-in' }, typeof corp === 'function' ? corp() : corp));
    }
    // Mai multe rânduri, pe o foaie; cele goale (null) nu se arată.
    const randuri = (lista, clasa) => h('div', { clasa: `desfaceri${clasa ? ` ${clasa}` : ''}` }, (lista || []).filter(Boolean));
    const deschis = (k) => deschise.has(cheia(k));
    // 2.23.0: un rând deschis de la început, când adresa o cere (din altă aplicație: „În <organizație>” pe pagina
    // asistentului); după aceea, omul îl închide ca pe oricare
    const deschide = (k) => { deschise.add(cheia(k)); };
    return { rand, randuri, deschis, deschide };
  };
}(typeof self !== 'undefined' ? self : this));
