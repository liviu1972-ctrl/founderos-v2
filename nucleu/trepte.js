'use strict';
// Treapta de memorie a unui agent (docs/memoria-agentilor.md §8) și marginile memoriei, într-un singur loc: nicio altă
// parte a programului nu le scrie de mână, ci le citește de aici. Fișa rolului spune treapta (`memorie: mica | medie |
// mare`); fără rând sau cu o valoare necunoscută, treapta e „medie” (o valoare necunoscută o spune `model.js verifica`).

const IMPLICITA = 'medie';

// Ce diferă între trepte: cât ține „pe de rost”, câte teme, ritmul somnului, clasa modelului somnului și căutarea în
// istoricul caietului la un răspuns cu urmări (`nu`, `la-cerere`: când cere omul, `singur`).
const TREPTE = Object.freeze({
  mica: Object.freeze({ peDeRost: 10, teme: 8, ritm: 'saptamanal', zileIntreSomnuri: 7, trecereDupaTipare: false, model: 'ieftin', cautaInIstoric: 'nu' }),
  medie: Object.freeze({ peDeRost: 20, teme: 12, ritm: 'zilnic', zileIntreSomnuri: 1, trecereDupaTipare: false, model: 'ieftin', cautaInIstoric: 'la-cerere' }),
  mare: Object.freeze({ peDeRost: 40, teme: 20, ritm: 'zilnic', zileIntreSomnuri: 1, trecereDupaTipare: true, model: 'bun', cautaInIstoric: 'singur' }),
});
const ORDINE = ['mica', 'medie', 'mare'];

// Marginile la fel pe orice treaptă, în caractere sau rânduri.
const MARGINI = Object.freeze({
  nota: 240, // textul unei note (D §4)
  sursa: 80, // sursa unei note
  paginaTemei: 4000, // o temă a caietului (D §3)
  noteleZilei: 20, // rândurile din `caiet.md` încărcate (D §3)
  // memoria organizației: o pagină de cunoaștere are marginea unei teme (§7, „o pagină pe subiect”); nota discuției
  // scrisă de somn, cel mult 5 rânduri (§5: 3–5); în lotul somnului, cel mult 40 de hotărâri valabile, cele mai noi
  paginaCunoasterii: 4000,
  randuriNotaDiscutiei: 5,
  hotarariInLot: 40,
  extras: 800, // `cunoastere/profil/pe-scurt.md` (D §5)
  // extrasul din profil și „pe de rost” al asistentului, împreună, la pornirea oricărei sesiuni, în locul personal (D §6);
  // 2.200, ca pornirea să nu crească (hotărârea arhitectului, raportul 77); restul vine când se deschide rolul
  peDeRostLaPornire: 2200,
  // Contextul adăugat de hook-ul de pornire: platforma ține 10.000 de caractere (din v1, `PLAFON_CONTEXT`, cu marjă);
  // peste, hook-ul taie cu o notă. Pornirea întreagă (cu `CLAUDE.md` și importurile lui) o păzește testul marginii.
  contextPornire: 9000,
  // memoria organizației (§10, §11): „o pagină” (§18, ca `AGENTS.md`) e marginea regulamentului încărcat la pornire; mai
  // lung, se încarcă tăiat, cu notă, iar fișierul rămâne întreg. Starea, făcută de program, ține cât ținea scrisă de mână
  // (3.000); „ale tale” (ce e al omului de la calculator, pus de pornire înaintea stării) are rândul ei, scurt. Un fir al
  // unei discuții fără mișcare de 14 zile iese din stare și rămâne în nota discuției.
  pagina: 4500,
  // Contextul treburii (29 nov., hotărârea lui Liviu): ce dă programul agentului despre procesul sau proiectul la care
  // lucrează, cu strategia lui, pe lângă standard: cel mult o jumătate de pagină. Standardul are marginea unei pagini.
  contextTreburii: 2200,
  stare: 3000,
  aleTale: 1200,
  zileFir: 14,
  // Pornirea întreagă (`CLAUDE.md` cu importurile lui, plus contextul hook-ului): în locul personal, cât era înainte de
  // memoria agenților (raportul 77, măsurată cu o stare de 516 caractere: 10.911; starea făcută de program crește peste
  // ea până la pagina ei); în organizație, pe Delta inventată, cu regulamentul tăiat la pagină și starea plină după șase
  // luni: 15.781 măsurate (raportul 89). Le păzește `teste/pornire.test.js`.
  pornirePersonal: 10911,
  pornireOrganizatie: 16000,
  // verificarea săptămânală a memoriei (memoria organizației §6, §9): partea hook-ului din pornirea unei organizații,
  // pentru măsurarea fără sesiune (măsurată 1.167–1.889, raportul 89); o observație e „veche” după 30 de zile; ce are
  // omul de aflat (o observație a lui închisă, vorba lui care n-a rămas) se arată 30 de zile; modelul primește cel mult
  // 20 de pagini pe săptămână, prin rotație (ca revizia din v1), și cel mult 12.000 de caractere de note
  hookOrganizatie: 2000,
  zileObservatieVeche: 30,
  zileDeAflat: 30,
  paginiLaVerificare: 20,
  noteLaVerificare: 12000,
});

const fara = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Treapta scrisă în fișă, dacă e una cunoscută („Mică” e „mica”), altfel null.
function cunoscuta(v) {
  const t = fara(v);
  return Object.hasOwn(TREPTE, t) ? t : null;
}

// Treapta de lucru: cea scrisă, sau „medie” când lipsește ori nu e cunoscută.
const treapta = (v) => cunoscuta(v) || IMPLICITA;

// Tot ce spune treapta, cu marginile comune: { treapta, peDeRost, teme, ritm, …, nota, paginaTemei, … }.
const margini = (v) => ({ treapta: treapta(v), ...TREPTE[treapta(v)], ...MARGINI });

// Clasa modelului unui apel al somnului: `ieftin` sau `bun`; adaptorul o traduce în modelul platformei.
const clasaModelului = (v) => TREPTE[treapta(v)].model;

// Treapta cea mai mare dintr-o listă (lotul fără agent ia treapta cea mai mare a agenților locului); lista goală: „medie”.
const ceaMaiMare = (lista) => (lista && lista.length ? lista.map(treapta).reduce((a, b) => (ORDINE.indexOf(b) > ORDINE.indexOf(a) ? b : a)) : IMPLICITA);

module.exports = { IMPLICITA, TREPTE, ORDINE, MARGINI, cunoscuta, treapta, margini, clasaModelului, ceaMaiMare };
