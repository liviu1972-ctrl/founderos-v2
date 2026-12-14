'use strict';
// Un loc personal inventat pentru panoul de onboarding: Ilinca Marin, asistenta Ada, organizația Atelier Nord. Trei
// trepte: gol (doar șabloanele), pe jumătate (sursele, cine e, o parte din oameni), complet (tot minimul). Folosit de
// `profil.test.js` și de exemplele contractului (`panou` din `contract/exemple.json`).
const fs = require('fs');
const path = require('path');
const temp = require('./temp');
const cifre = require('../nucleu/cifre');

const PROGRAM = path.resolve(__dirname, '..');
const SABLON_OM = path.join(PROGRAM, 'sabloane', 'om', 'loc');

function copiaza(sursa, tinta, valori) {
  fs.mkdirSync(tinta, { recursive: true });
  for (const e of fs.readdirSync(sursa, { withFileTypes: true })) {
    const s = path.join(sursa, e.name);
    const t = path.join(tinta, e.name);
    if (e.isDirectory()) { copiaza(s, t, valori); continue; }
    fs.writeFileSync(t, fs.readFileSync(s, 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m)));
  }
}

const scrie = (personal, rel, text) => { fs.mkdirSync(path.dirname(path.join(personal, rel)), { recursive: true }); fs.writeFileSync(path.join(personal, rel), text); };
const adauga = (personal, rel, text) => fs.appendFileSync(path.join(personal, rel), text);

// Locul personal, doar cu șabloanele (cum îl face loc-nou.js), fără Git.
function gol() {
  const r = temp('founderos-profil-');
  const personal = path.join(r, 'personal');
  copiaza(SABLON_OM, personal, { asistent: 'Ada', nume_om: 'Ilinca Marin' });
  scrie(personal, 'loc.yaml', 'id: personal\nnume: "Ilinca Marin"\nfel: personal\nlimba: ro\n');
  scrie(personal, 'membri.yaml', 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n');
  return personal;
}

// Pe jumătate: uneltele încercate, emailurile citite și numărate, cine e și o parte din oameni, sursele bifate.
function jumatate(personal = gol()) {
  scrie(personal, 'memorie/instalare.yaml', 'email: { merge: true, la: "2026-11-20", de: "Ada" }\ncalendar: { merge: true, la: "2026-11-20", de: "Ada" }\ndrive: { merge: false, la: "2026-11-20", de: "Ada", text: "nu văd unealta" }\nonboarding: { merge: true, la: "2026-11-20", de: "Ada" }\n');
  cifre.scrie(personal, {
    emailuri: { la: '2026-11-20', adrese: 2, citite: 312, nu_se_citesc: 4, citite_pe_ani: { 2007: 1, 2025: 54, 2026: 96 }, primul_an: 2007 },
    calendar: { la: '2026-11-20', intalniri: 148, zile: 90, de_la: '2026-08-18', pana_la: '2026-11-19' },
    cost: { inceput: { la: '2026-11-20T09:00:00.000Z', sesiune: 's1', tokeni: 1000, surse: 'emailuri' } },
  });
  adauga(personal, 'cunoastere/profil/surse.md', '\n- N-am deschis: familia și sănătatea (spus de om, 2026-11-20)\n');
  adauga(personal, 'cunoastere/profil/profil.md', '\n## Organizațiile și proiectele\n- Atelier Nord · organizație · o conduci: vânzări, oameni (dedus; sursa: semnătura a 1 240 de emailuri trimise)\n- Showroomul nou · proiect, Atelier Nord · chiria, mobilierul de expoziție (dedus; sursa: 58 de emailuri și 21 de întâlniri)\n');
  adauga(personal, 'cunoastere/profil/oameni.md', '\n- Categoriile: echipa · clienții · furnizorii · partenerii (dedus; sursa: inventarul pe toți anii)\n- Oana, comenzi și documente · Atelier Nord · categoria: echipa · 380 de emailuri, 2017–2026 · vă scrieți: ofertele, comenzile, facturile (dedus; sursa: 380 de emailuri)\n');
  bifeaza(personal, 'Sursele');
  return personal;
}

function bifeaza(personal, inceput) {
  const f = path.join(personal, 'cunoastere/profil/de-confirmat.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(`- [ ] ${inceput}`, `- [x] ${inceput}`));
}

// Complet: tot minimul, cu fiecare stare a unei afirmații, WhatsApp și testul vocii.
function complet(personal = jumatate()) {
  fs.appendFileSync(path.join(personal, 'memorie/instalare.yaml'), 'whatsapp: { merge: true, la: "2026-11-20", de: "Ada" }\n');
  cifre.scrie(personal, {
    emailuri: { trimise: 2600, trimise_pe_ani: { 2007: 60, 2025: 2300, 2026: 240 } },
    timp: { la: '2026-11-20', zile: 90, ore: 190, parti: [{ nume: 'Clienți și oferte', procent: 32 }, { nume: 'Mobilier pentru hotel', procent: 12 }] },
    cost: { tokeni: 3100000, minute: 14, sursa: 'sesiune', pe_surse: { emailuri: 2400000, whatsapp: 700000 }, inceput: null },
    voce: { la: '2026-11-20', texte: 312, cuvinte: 20000, cuvinte_pe_text: 64, cuvinte_pe_fraza: 11, fraze: [18, 34, 27, 13, 8], diacritice_texte_procent: 38, diacritice_cuvinte_procent: 9.5, litera_mica_procent: 30, formal_la_1000: 2, informal_la_1000: 4, exclamari_la_100: 0.5, intrebari_la_100: 1, emoji_la_100: 0.1, engleza_procent: 0.4, incepe: [{ text: 'Bună ziua', procent: 41 }, { text: null, procent: 31 }], incheie: [{ text: 'Mulțumesc, Ilinca', procent: 46 }], expresii: [{ text: 'facem așa', de: 41 }], ore: [0, 0, 0, 0, 0, 0, 4, 18, 22, 12, 9, 8, 6, 7, 8, 9, 7, 6, 5, 6, 9, 16, 19, 8], pe_categorii: [{ categorie: 'echipa', texte: 120, cuvinte_pe_fraza: 7, diacritice_texte_procent: 12, litera_mica_procent: 70, formal_la_1000: 0, informal_la_1000: 9, incepe: null }] },
    whatsapp: {
      la: '2026-11-20', de_la: '2025-03-02', conversatii_total: 15, grupuri_total: 2, mesaje: 11970, ale_tale: 2420,
      grupuri: [{ nume: 'Atelier Nord, echipa', mesaje: 4000, ale_tale: 900, mesaje_90: 600, ale_tale_90: 140, ultima: '2026-11-20', fel: 'scrii-des', tacut_de_luni: null }, { nume: 'Vecinii', mesaje: 30, ale_tale: 0, mesaje_90: 0, ale_tale_90: 0, ultima: '2026-08-01', fel: 'tacut', tacut_de_luni: 3 }],
      conversatii: [{ nume: 'Oana Pop', mesaje: 800, ale_tale: 400, ultima: '2026-11-20' }],
      ore: Array(24).fill(1), praguri: { zile: 90, tacut_sub: 10, scrii_des_mesaje: 10, scrii_des_procent: 10 }, scoase: [{ nume: 'Familia', fel: 'grup' }],
      importat: { la: '2026-11-20', mesaje: 2420, conversatii: 12, scoase: 1 },
      voce: { la: '2026-11-20', texte: 2420, cuvinte: 17000, cuvinte_pe_text: 7, cuvinte_pe_fraza: 6, fraze: [60, 30, 8, 2, 0], diacritice_texte_procent: 6, diacritice_cuvinte_procent: 1, litera_mica_procent: 80, formal_la_1000: 0, informal_la_1000: 12, exclamari_la_100: 2, intrebari_la_100: 3, emoji_la_100: 22, engleza_procent: 1, incepe: [], incheie: [{ text: null, procent: 100 }], expresii: [], ore: null, pe_categorii: [] },
    },
    test_vocii: { calupuri: 1, pacalit: 86.4, titlu: 'Dubla de încredere', media_ta: 4.4, media_asistent: 3.8, note: [{ nr: 1, nota: 5, autor: 'tu', categorie: 'furnizorii' }, { nr: 2, nota: 4, autor: 'asistent', categorie: 'clienții' }], tradari: 1 },
  });
  // 1.24: Miza și Misiunea, în secțiunea lor din șablon (spusă de om; corectată de om)
  const pf = path.join(personal, 'cunoastere/profil/profil.md');
  fs.writeFileSync(pf, fs.readFileSync(pf, 'utf8').replace('## Miza și Misiunea\n', '## Miza și Misiunea\n- Miza: meșteșugul și oamenii cu care lucrez (spus de om, 2026-11-20)\n- Misiunea: fac mobilier care ține o viață și un atelier în care oamenii cresc (corectat, 2026-11-20; era: „fac mobilier frumos”)\n'));
  adauga(personal, 'cunoastere/profil/profil.md', '- Brutăria Sud · organizație · asociată, marketingul (corectat, 2026-11-20; era: „asociată, contabilitatea”)\n\n## Fundația\n- Limba: îți scriu în română, pe „tu” (confirmat, 2026-11-20)\n- Tonul: direct și cald (confirmat, 2026-11-20)\n- Nu fac niciodată: nu trimit nimic fără să vezi (confirmat, 2026-11-20)\n- Nu fac niciodată: nu vorbesc cu clienții despre prețuri fără tine (spus de om, 2026-11-20)\n- Doar pe calculator: emailurile citite pentru voce; se șterg după test (confirmat, 2026-11-20)\n');
  adauga(personal, 'cunoastere/profil/oameni.md', '- Ioana, arhitecta · categoria: partenerii · 140 de emailuri, 2020–2026 · vă scrieți: clienții mari (corectat, 2026-11-20; era: „categoria: clienții”)\n');
  adauga(personal, 'cunoastere/profil/stil-de-lucru.md', '\n- Scrii dimineața, între 7 și 9, și seara, după 21 (corectat, 2026-11-20; era: „Scrii dimineața și seara; așa îți place.”)\n\n## Ce ai promis\n- Oferta pentru recepția hotelului · cui: Sorin, Hotelul Brădet Sus · până la: 2026-11-22 (confirmat, 2026-11-20)\n- Mostrele de culoare · cui: un client · până la: 2026-11-25 (făcut, 2026-11-20)\n\n## Unde îți merge timpul\n- Hotelul e pe primul loc și a primit 12% din timp (dedus; sursa: calendarul pe 90 de zile)\n');
  adauga(personal, 'cunoastere/profil/obiective.md', '\n## În 1–3 luni\n2. Showroomul nou, deschis în februarie (confirmat, 2026-11-20)\n1. Mobilierul pentru hotel, livrat în ianuarie (corectat, 2026-11-20; era: „pe locul 2”)\n\n## În anul ce vine\n- Seri libere: fără emailuri după 20 (spus de om, 2026-11-20)\n- ~~Un al doilea atelier~~ (respins, 2026-11-20)\n');
  const vd = path.join(personal, 'cunoastere/profil/voce-detaliat.md');
  fs.writeFileSync(vd, fs.readFileSync(vd, 'utf8')
    .replace('## Persoanele-cheie', '- echipa · litere mici, liste cu liniuță, fără salut (confirmat, 2026-11-20)\n- furnizorii · scurt și sec, fără „vă rog frumos” (corectat, 2026-11-20; era: „politicos, fără diacritice”)\n\n## Persoanele-cheie')
    .replace('## Pe WhatsApp', '- email · ok, atunci luam 40 de placi de 18, alb mat. pana joi se poate?\n- whatsapp · vin la 5, pregatiti voi cantul?\n\n## Pe WhatsApp')
    .replace('<!-- - Pe WhatsApp', '- Pe WhatsApp scrii mesaje de 7 cuvinte, pe email de 64 (dedus; sursa: 2 420 de mesaje ale tale)\n<!-- - Pe WhatsApp')
    .replace('Niciun calup dezvăluit încă.', '### Ce a trădat-o\n- prea politicoasă cu furnizorii (calupul 1; confirmat de om)'));
  const wa = path.join(personal, 'cunoastere/profil/whatsapp.md');
  fs.writeFileSync(wa, fs.readFileSync(wa, 'utf8')
    .replace('## Grupurile\n', '## Grupurile\n- Atelier Nord, echipa · comenzile zilei și cine vine la montaj (confirmat, 2026-11-20)\n')
    .replace('## Conversațiile în doi\n', '## Conversațiile în doi\n- Oana Pop · comenzile urgente, din drum (dedus; sursa: ultimele 50 de mesaje)\n')
    .replace('## Nu se citesc\n', '## Nu se citesc\n- Familia (spus de om, 2026-11-20)\n- Carmen (spus de om, 2026-11-20)\n'));
  const dc = path.join(personal, 'cunoastere/profil/de-confirmat.md');
  fs.writeFileSync(dc, fs.readFileSync(dc, 'utf8').replace('## Primul câștig\n', '## Primul câștig\n- Propus: Răspunsul pentru Radu, plăcile se scumpesc · așteaptă de ieri\n- Propus: Planul săptămânii · 5 minute\n- Ales: Răspunsul pentru Radu (spus de om, 2026-11-20)\n- Făcut: ciorna e în chat, în vocea ta; o trimiți tu (făcut, 2026-11-20)\n'));
  for (const p of ['Cine ești', 'Cum decizi', 'Prioritățile', 'Testul vocii', 'Fundația', 'Primul câștig']) bifeaza(personal, p);
  return personal;
}

module.exports = { gol, jumatate, complet };
