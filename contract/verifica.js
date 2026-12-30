'use strict';
// Forma contractului founderOS pentru interfețe, ca date, și verificarea ei. `founderos.d.ts` e sursa de adevăr; aici
// e aceeași formă într-un fel pe care programul îl rulează fără compilator: tipurile de element, cheile fiecărui tip,
// valorile închise și intrările operațiilor. De aici citesc `nucleu/contract.js` (ce primește o operație) și testul
// (exemplele și instantaneul adevărat au forma din contract; tipurile și tabelele de aici spun același lucru).
// În v1 verificarea se făcea cu compilatorul TypeScript al interfeței; v2 nu are dependențe, deci lista se ține aici.
// Fișierul nu cere nimic din program: folderul `contract/` se poate lua întreg într-o interfață.
// Rulare: node contract/verifica.js   (verifică exemple.json)

// 1.5 (17 nov., diagrama procesului): doar adăugiri la proces, subproces, activitate, caz, la schimbările modelului și
// la `task.incheie` (ieșirea deciziei și trimiterea la alt proces).
// 1.6 (diagrama, partea a doua): golul „nesigur” (ce a ghicit agentul), propunerile (`GET /contract/propuneri`) și
// procesul la o dată din trecut (`GET /contract/proces-la`).
// 1.7 (proba cap-coadă, 36a): `om.aplicatie`, aplicația omului de la calculator (`founderos` sau `zona-de-lucru`, din
// `membri.yaml`): cine lucrează doar în Zona de lucru nu primește comutatorul și trimiterile spre founderOS.
// 1.8 (19 nov., nivelul 1: Pagina omului și pagina agentului, întâi pentru asistent): `loc.nivel`, socotit de program;
// `instalare`, verificarea nivelului 1 în locul personal; la rol, `unelte`, `onboarding`, `onboardingPasi`, `caiet`
// și `cost`; la proces, `declansator.cand` (ora ca fereastră), `ultimulRezultat` (cu taskurile propuse și agenda zilei)
// și `urmatoareaRulare`; la `task.creeaza`, `durataMin`.
// 1.9 (20 nov., panoul de onboarding): o citire nouă a serverului, `GET /server/profil`, în locul personal: modelul
// panoului „Ce a învățat <asistentul> despre tine” (`PANOU`, din `nucleu/profil.js`). Instantaneul nu se schimbă.
// 1.10 (21 nov., afișarea): tema, mărimea textului și rândurile, ale calculatorului, aceleași în toate interfețele;
// citirea `GET /server/afisare` și scrierea `POST /server/afisare` (`AFISARE`); foaia și scriptul puse de server în
// fiecare pagină. Treptele vin în răspuns (din `nucleu/afisare.js`); aici doar forma. Instantaneul nu se schimbă.
// 1.11 (21 nov., operațiile pregătite; §10, §11, §13; §19, 73): în instantaneul locului personal, `operatiiPregatite`,
// operațiile conectorilor proprii ai omului care așteaptă acordul lui, fiecare cu blocul de prezentare și amprenta
// (`OPERATIE_PREGATITA`); în celelalte locuri, null. Operațiile `operatie.executa` (o singură dată, legată de bloc prin
// amprentă) și `operatie.anuleaza`, care nu întorc un element, ci operația (`faraElement`).
// 1.12 (24 nov., memoria agenților, memoria-agentilor.md §9): la rol, `memorie`, rezumatul memoriei agentului (numerele
// pe părți, treapta și marginile ei, ultimul somn și starea lui, copia), sau null la un rol fără agent; o citire nouă a
// serverului, `GET /server/memorie?rol=<id>`, memoria întreagă, la cerere (`MEMORIE`), și, cu `istoric=1&cauta=…`,
// istoricul caietului (`ISTORIC_MEMORIE`). Pagina nu scrie nimic în memorie.
// 1.13 (24 nov., memoria organizației, docs/memoria-organizatiei.md §3, §4, §6, §7, §9, §12): în instantaneu,
// `memorieOrganizatie` (rezumatul memoriei unei organizații; null în locul personal) și `dimineata` (câte rânduri are
// omul de la calculator de închis cu un cuvânt și de aflat; în locul personal, câte lucruri țin de organizațiile lui);
// la observație, `vorbe`, `alegeri`, `recomandare`, `motiv`, `alegere`, `sedinta` (din 1.18, `sesiuneJurnal`) și `seOcupa`. Două citiri noi ale
// serverului, la cerere: `GET /server/memoria-organizatiei` (`MEMORIE_ORGANIZATIE`) și `GET /server/dimineata`
// (`DIMINEATA`). Patru operații: `observatie.alege`, `dimineata.raspunde`, `tinde.du`, `tinde.inchide`.
// 1.14 (24 nov., hotărârea lui Liviu): la o propunere de task din ultimul rezultat al unui proces automat, `lasat`
// (null sau `{ alegere: facut | nu-e-cazul, la }`); operația `propus.lasa`, care o lasă fără task sau, fără alegere, o
// readuce. Se scrie pe taskul rulării, ca eveniment „propus” în istoric.
// 1.15 (29 nov., hotărârea lui Liviu): strategia cu elementele din metodologia 1.3, §7. Elementul are `stare` (activa,
// pauza, incheiata) și `responsabil`, ca proiectul; în câmpuri, `directia`, `deCe`, `obiectiv`, `masura`, `tinta`,
// `orizont`, `revizuire`. `strategie.creeaza` și `strategie.modifica` le primesc pe toate.
// 1.16 (1 dec., lucrul pregătit, raportul 105): la o propunere de task, valorile de acum (după corectare), `propus0`
// (ce scrisese agentul, doar când s-a schimbat), `schimbatPrin`, `amanat` (a revenit după „Nu acum”); `lasat` primește
// `nu-acum`, `motiv` și `pana`; la rezultat, `alegeri` (`AlegereGest`). Operațiile `propus.pastreaza`,
// `propus.schimba`, `propus.razgandeste`; `propus.lasa` primește `nu-acum`, `motiv` și `pana`. Citirile serverului
// `GET /contract/gesturi`, `GET|POST /server/subiect`, `POST /server/subiect/scoate` și bagheta (`POST /server/bagheta`,
// cu cererea `refa`), în README.
// 1.17 (1 dec., lucrul pregătit, tranșa 2): proiectul pregătit de un agent. Livrabilul și taskul primesc starea
// `propus` (doar într-un proiect propus pregătit; nu e deschisă); la proiect, `termen`, `pregatit`, `din`, `revine`,
// `lasat`, `razgandire`, `alegeri`. Operațiile `propus.*` primesc și cheia unui proiect (`proiect:<id>`), cu `versiune`;
// răspunsul e atunci proiectul. `proiect.creeaza` și `proiect.modifica` primesc `termen`.
// 1.18 (1 dec., numele din metodologia 1.4, hotărârea lui Liviu): două nume tehnice urmează numele canonice noi. La
// observație, `sesiuneJurnal` (sesiunea de Jurnal în care s-a hotărât) în locul lui `sedinta`; la om, `vedereProces`
// e `lista` sau `diagrama` (diagrama procesului) în loc de `schema`. Altceva nu se schimbă.
// 1.19 (1 dec., obiectele organizației și promisiunea de valoare, metodologia 1.4, §3 și §3a), doar adăugiri: tipul
// `obiect` (la organizație, cu responsabilul socotit, stările și activitățile care îl fac și îl primesc); la organizație,
// `promisiune` și `goluri`; la activitate, `intrari`, `rezultate` (obiectele în stările lor) și `criteriuPredare`; la
// decizie, `criteriu`; golul are și `parte: obiect`.
// 1.20 (1 dec., paginile nivelului 2, raportul 118), doar adăugiri: la observație, `pregatire` (pregătirea sesiunii de
// Jurnal a asistentului de sistem: ce a găsit, ce s-ar întâmpla la fiecare ieșire, ieșirea propusă, cu motivul); al treilea fel
// de lucru pregătit, `iesire-propusa` (cheia `iesire:<observație>`): `propus.pastreaza` („Hotărăște”, cu `iesire`,
// `hotarare`, `task`, `auFost`), `propus.lasa` („Rămâne de discutat”, `nu-acum`, cu `hotarare`, `auFost`) și
// `propus.razgandeste` răspund cu observația; operația `sesiuneJurnal.incheie`; citirea serverului
// `GET /contract/sesiuni-jurnal` (`SESIUNI_JURNAL`); într-o organizație, `instalare` e verificarea nivelului 2, cu `rol`.
// 1.21 (1 dec., restul nivelului 2, raportul 120), doar adăugiri: operația `observatie.deDiscutat` (o observație pusă de
// discutat, de un om); `tin` la `GET /contract/sesiuni-jurnal` (cine ține sesiunea de Jurnal a organizației: doar ei
// hotărăsc, schimbă și încheie; altcineva primește `interzis`); `responsabil` scris și la organizație (din `loc.yaml`),
// la macroproces și la proces; la `om.agentPersonal`, `imagine` (fața asistentului, și în organizație); la rol,
// `modelRulare` (pe ce model rulează singur agentul și de unde vine alegerea: fișa, organizația sau programul).
// 1.22 (1 dec., reparațiile după proba 122, raportul 123), doar adăugiri: în sesiunea de Jurnal, „Hotărăște” cu ieșirea
// „proiect” face un proiect pregătit, propus (`pregatit.din`: `sesiune-jurnal`), iar cu ieșirea „model” un task al celui
// care ține sesiunea, amândouă la `creat` și în `legatura` observației; la pregătire, `proiect` ({ titlu, strategie });
// la observație, `semnatura` (numele asistentului care a scris-o).
// 1.23 (13 dec., fluxul de valoare desenat la nivel de macroproces, macheta s; raportul 162), doar adăugiri: la
// macroproces, `flux` (null fără `procese:` în fișierul lui): procesele în ordinea scrisă de om, cele ale macroprocesului
// rămase deoparte, obiectele predate între vecini (când rezultatul unuia e intrarea următorului) și nepotrivirile dintre
// listă și model, toate socotite de program (`nucleu/flux.js`).
// 1.24 (14 dec., coach-ul și obiectivele omului; docs/arhitectura-coach-obiective.md, punctele 6, 9 și 11), doar
// adăugiri: la panou, în „Cine ești”, `miza` și `misiunea` (afirmații din „## Miza și Misiunea” a lui `profil.md`, sau
// null); la `om`, `agentiPersonali`: toți agenții personali porniți ai omului, asistentul întâi, fiecare cu forma lui
// `agentPersonal`, ca o interfață să poată porni discuția cu oricare („Discut cu <agent>”).
// 1.25 (17 dec., rutinele asistentului; §19, 147), doar o adăugire: la o propunere de task, `unde`, locul muncii scris
// de agent („Personal” sau numele unei organizații a omului), sau null.
// 1.26 (19 dec., cazul fără activități; docs/arhitectura-cazul-fara-activitati.md, punctele 4, 8 și 9), doar adăugiri: la
// caz, `inAfara` (lucrat în afara sistemului echipei, cu răspunsul responsabilului procesului), `sfarsitAles` (sfârșitul
// ales care așteaptă celelalte taskuri) și `faraStafeta` (socotit: niciun task al unei activități); la proces, `cazuri`
// (câte deschise și câte închise, din toate); vederea `inAfara`; la `caz.deschide`, `inAfara`, iar cazul unui proces fără
// activități se naște fără task; la `task.incheie`, `ultimulTask` și `caz`; operația `caz.inAfara`. Punctele 6 și 7:
// la propunerea de task, `pentruCe`, `destinatie`, `dinOficiu` și `pastratIn`; la `propus.pastreaza`, `destinatie`;
// la `propus.schimba`, câmpul `destinatie`; la task, `mutatIn`; operația `task.muta`.
// 1.27 (19 dec., gesturile pe diagramă; docs/diagrama-procesului.md, punctul 3), doar o adăugire: la proces, `benzi`,
// ordinea benzilor rolurilor pe diagramă, ca benzile să nu se mute singure când omul trage o activitate pe altă bandă.
// 1.28 (20 dec., decizie după decizie; §19, 157), doar o adăugire: o ieșire a deciziei poate duce la altă decizie
// (`duce: decizie`), pe care o are întreagă în `decizie`; celelalte ieșiri au `decizie: null`.
// 1.29 (30 dec., granița cu cei din afară; §19, 163), doar adăugiri: la proces, `declansatoare` (prin ce poate porni și
// cine îl pornește); la activitate și la ieșirea unei decizii, `trimite` (ce pleacă și cui); la subproces, `sfarsit` (unde se
// încheie singur); la caz, `pornitPrin`; la `caz.deschide`, `prin`; la `task.incheie`, `deTrimis`.
// 1.30 (30 dec., procesul chemat, cu întoarcere; §19, 164), doar adăugiri: la proces, `proceseChemate`; la ieșirea unei
// decizii, `duce: cheama` și `cheama`; la caz, `chemate` (cu starea și, fără rezultat, hotărârea) și `chematDin`; la
// `task.incheie`, `cheama` la cerere și `chemat` la răspuns.
// 1.31 (30 dec., numele la care vine un asistent; §19, 167), doar o adăugire: la rol, `raspundeLa`.
const VERSIUNE = '1.31';
// 1.16: gesturile pe lucrul pregătit; lista lor e a programului (`nucleu/pregatite.js`), aici doar valorile.
const GESTURI = ['pastreaza', 'corecteaza', 'scoate', 'nu-acum', 'nu-e-cazul', 'facut', 'bagheta', 'in-chat', 'razgandire'];
const APLICATII_OM = ['founderos', 'zona-de-lucru'];
// O interfață făcută pentru 1.x merge pe orice 1.y cu y ≥ x: o zecimală e o adăugire (README, „Schimbarea
// contractului”). Altă cifră mare, sau o zecimală mai mare decât a programului, o oprește.
function compatibil(cerut, dat = VERSIUNE) {
  const a = /^(\d+)\.(\d+)$/.exec(String(cerut || ''));
  const b = /^(\d+)\.(\d+)$/.exec(String(dat || ''));
  return !!(a && b && a[1] === b[1] && Number(a[2]) <= Number(b[2]));
}
// 1.19: `obiect`, la sfârșit (o adăugire)
const TIPURI = ['organizatie', 'divizie', 'macroproces', 'proces', 'subproces', 'activitate', 'caz', 'strategie', 'proiect', 'etapa', 'livrabil', 'task', 'observatie', 'rol', 'obiect'];
const CODURI = ['validare', 'conflict', 'interzis', 'inexistent', 'indisponibil'];
// Vederile și tipurile care pot fi rădăcini în fiecare.
// 1.4: `activitateaMea`, ce ține de conducere pentru omul de la calculator (§13): observațiile de analizat, taskurile lui
// din afara cazurilor (și cele ale proceselor despre founderOS), livrabilele lui și cele de acceptat, proiectele lui.
// 1.26: `inAfara`, cazurile deschise lucrate în afara sistemului, fără răspuns, ale proceselor omului
const VEDERI = { operational: ['macroproces', 'proces', 'caz'], crestere: ['strategie', 'proiect'], jurnal: ['observatie'], roluri: ['rol'], taskurileMele: ['task'], activitateaMea: ['observatie', 'task', 'livrabil', 'proiect'], inAfara: ['caz'] };
const PRIMA_PAGINA = ['cerere', 'placi'];
const VEDERE_PROCES = ['lista', 'diagrama'];
const GRUPURI = ['founderos'];
// 1.23: felurile nepotrivirilor dintre ordinea scrisă a fluxului și model (aceleași ca în nucleu/flux.js)
const FELURI_NEPOTRIVIRE = ['paralel', 'ordine', 'nu-se-leaga', 'nepreluat', 'trimitere-inapoi', 'lipsa-din-lista', 'alt-macroproces', 'de-doua-ori', 'necunoscut'];

const FELURI_DE_LUCRU = ['manual', 'asistat', 'autonom'];
const DECLANSATOARE = ['om', 'timp', 'email'];
const STARI_TASK_DESCHISE = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
const PRIORITATI = ['normala', 'ridicata', 'urgenta'];
const FELURI_OBSERVATIE = ['problema', 'blocaj', 'neconformitate', 'oportunitate'];
const URMARI = ['ajustare', 'task', 'proiect', 'strategie', 'nimic'];
// 1.20: cele patru ieșiri ale unei observații în sesiunea de Jurnal, cu numele din aplicație (urmarea lor: nimic, task,
// proiect, ajustare)
const IESIRI_SESIUNE = ['lamurire', 'task', 'proiect', 'model'];
// Stările, pe tip. Tipurile care lipsesc de aici nu au stare: la ele `stare` e null.
const STARI = {
  proces: ['activ', 'pauza', 'proba'],
  caz: ['deschis', 'inchis', 'anulat'],
  // 1.15: strategia (metodologia 1.3, §7)
  strategie: ['activa', 'pauza', 'incheiata'],
  proiect: ['propus', 'activ', 'incheiat', 'oprit'],
  // 1.17: `propus`, doar într-un proiect pregătit, până la „Pornește proiectul”; nu e o stare deschisă
  livrabil: ['de_facut', 'in_lucru', 'de_acceptat', 'acceptat', 'anulat', 'propus'],
  task: [...STARI_TASK_DESCHISE, 'incheiata', 'anulata', 'propus'],
  // 24 nov. (memoria organizației, P1; fără versiune nouă): `de_discutat`, pusă pentru sesiunea de Jurnal
  observatie: ['noua', 'analizata', 'de_discutat', 'inchisa'],
  rol: ['pornit', 'pregatit'],
};

// Notația valorilor: 's' text, 'n' număr, 'b' adevărat sau fals, 'o' obiect, 'k' cheia unui element, 'a' actor,
// '[s]' listă de texte, '[k]' listă de chei, '[o]' listă de obiecte, '[*]' listă, '*' orice; cu „?” la sfârșit poate
// fi și null. O listă de valori e o mulțime închisă. { o: 'parte' } e un obiect cu forma din PARTI, iar
// { l: 'parte' } o listă de asemenea obiecte.
const COMUNE = { tip: TIPURI, cheie: 'k', id: 's', titlu: 's', parinte: 'k?', stare: 's?', responsabil: 'a?', divizie: 's?', versiune: 'n?', cale: 's?', campuri: 'o' };

// 1.9: panoul de onboarding. Starea unei afirmații din profil (adnotarea rândului), a unui pas al minimului, a unei
// unelte legate, felul unui grup de WhatsApp.
const STARI_AFIRMATIE = ['dedus', 'confirmat', 'corectat', 'spus', 'respins', 'facut'];
const AFIRMATIE = { text: 's', stare: [...STARI_AFIRMATIE, null], sursa: 's?', la: 's?', vechi: 's?' };
const STARI_PAS_MINIM = ['gata', 'acum', 'nu'];
const STARI_UNEALTA = ['merge', 'nu-merge', 'nelegat'];
const FELURI_GRUP = ['scrii-des', 'citesti', 'tacut'];

// 1.12: memoria agentului. Treapta (memoria-agentilor.md §8); proveniența unei note (§4: spus de om, verificat în sursă,
// dedus de model); partea în care stă nota acum; felul unei mișcări din drumul ei (din notele somnului, §6).
const T_MEMORIE = ['mica', 'medie', 'mare'];
const PROVENIENTE_NOTA = ['om', 'sursa', 'dedus'];
const PARTI_MEMORIE = ['pe-de-rost', 'tema', 'preferinta', 'profil', 'istoric', 'necunoscut'];
const MISCARI_NOTA = ['adaugat', 'intarit', 'inlocuit', 'inlocuita', 'urcat', 'coborat', 'retras', 'contopit', 'contopita'];

// 1.13: ce a atins somnul în memoria organizației (un fapt de pe o pagină, o hotărâre, o observație, nota unei discuții)
// și felurile rândurilor de dimineață (`nucleu/dimineata.js`, `nucleu/verificare-memorie.js`)
const CE_ORGANIZATIE = ['fapt', 'hotarare', 'observatie', 'nota-discutiei'];
const FELURI_RAND = ['contrazicere', 'regulament-si-hotarare', 'note-care-se-contrazic', 'pagina-negasita', 'pagina-veche', 'nota-de-reverificat', 'observatie-veche', 'regulament-lung', 'pornire-peste-margine', 'observatie-inchisa', 'de-anuntat'];

// 1.2: rezultatele unei rulări autonome (`memorie/rulari/`)
const REZULTATE_RULARE = ['reusita', 'esuata', 'sarita', 'blocata', 'asteapta', 'recuperata'];

// Bucățile din interiorul câmpurilor. La ele se verifică doar cheile de aici; un task adus din v1 poate avea și altele.
const PARTI = {
  // 1.4: unde se lucrează cazurile procesului (treapta „știe unde”); la baza, `nume` e „Zona de lucru”, fără adresă
  sistem: { id: 's', nume: 's', adresa: 's?' },
  declansator: { fel: DECLANSATOARE, text: 's', cand: 's?', cadenta: 's?', fereastra: 's?', ore: 's?', ziua: 'n?', deLa: 's?', subiectContine: 's?', verificaLa: 's?', casuta: 's?' },
  mandat: { faceSingur: '[s]', intreabaOmul: '[s]', nuFace: '[s]' },
  lista: { id: 's', titlu: 's' },
  pas: { id: 's', lista: 's', text: 's', executant: 's?', gata: 'b', bifatDe: 's?', bifatLa: 's?', zi: 's?', promovat: 's?' },
  comentariu: { id: 's', la: 's', de: 's', text: 's', mentiuni: '[s]' },
  contributie: { id: 's', la: 's', actor: 's', executie: 'o', dovada: 's', rezumat: 's', stare: ['gata', 'partiala', 'blocata'], pas: 's?', materiale: '[*]', amprentaCerere: 's' },
  eveniment: { la: 's', de: 's', tip: 's', ce: 's', client: 's?' },
  // 1.2: un fișier din folderul cazului; `text` doar la fișierele text mici, altfel null
  fisier: { cale: 's', nume: 's', marime: 'n', text: 's?' },
  // 1.3: schimbarea unui om înlocuită la unirea a două calculatoare (pachetul 22); `text` e gata scris pentru el
  inlocuire: { id: 's', la: 's', camp: 's', valoare: 's', pentru: 'a?', inlocuitDe: 'a?', vazuta: 's?', text: 's' },
  // 1.5 (diagrama procesului, 17 nov.): cei din afară, sfârșiturile, fazele, golurile, decizia cu ieșirile ei, procedura pe pași
  dinAfara: { id: 's', titlu: 's' },
  sfarsit: { id: 's', titlu: 's', fel: ['rezultat', 'fara-rezultat'], proces: 'k?' },
  faza: { id: 's', titlu: 's', activitati: '[k]' },
  // 1.6: `nesigur`, ce a scris agentul ghicind, cu întrebarea lui (pe diagramă, tot „?”)
  // 1.19: `parte: obiect`, un gol al obiectelor (obiect nescris, stare necunoscută, dublură, obiect pe care nu-l face nimeni)
  gol: { grav: ['opreste', 'lamurit', 'nesigur'], element: 'k?', parte: ['decizie', 'rol', 'obiect', null], intrebare: 's' },
  // 1.19: `criteriu`, după care se alege
  decizie: { intrebare: 's?', ia: 's?', iaDinAfara: 'b', criteriu: 's?', iesiri: { l: 'iesire' } },
  iesire: { eticheta: 's', duce: ['mai-departe', 'subproces', 'sfarsit', 'proces', 'decizie', 'cheama', null], subproces: 'k?', sfarsit: 's?', proces: 'k?', decizie: { o: 'decizie', nul: true }, trimite: { o: 'trimitere', nul: true }, cheama: 's?' },
  pasProcedura: { numar: 'n', titlu: 's', text: 's' },
  // 1.6: un rând din conversația omului cu agentul pe o propunere; ce n-ar merge în procesul propus
  replica: { de: ['om', 'agent'], text: 's', la: 's', loc: 's?', cost: 'n?' },
  eroareModel: { cale: 's', mesaj: 's' },
  // 1.6: unde continuă un caz trimis la un proces din alt sistem de lucru
  continuare: { proces: 'k?', titlu: 's', sistem: 's?', adresa: 's?' },
  // 1.8: caietul agentului (numărat și datat doar unde notele au titluri cu dată), costul lunii, pașii onboardingului
  caiet: { numar: 'n?', note: { l: 'nota' } },
  nota: { titlu: 's', data: 's?' },
  cost: { luna: 's', total: 'n?', faraCost: 'n', rulari: { o: 'costParte' }, sesiuni: { o: 'costParte' } },
  costParte: { numar: 'n', cost: 'n?' },
  pasOnboarding: { titlu: 's', facut: 'b' },
  // 1.8: rezultatul ultimului caz al unui proces cu declanșator automat, cu taskurile propuse și agenda zilei
  // 1.16: și `alegeri`, alegerile omului la propunerile procesului, cele mai noi întâi
  rezultatAutomat: { la: 's', rezultat: [...REZULTATE_RULARE, null], rezumat: 's?', text: 's?', agenda: { l: 'intalnire' }, task: 'k?', propuse: { l: 'propus' }, alegeri: { l: 'alegereGest' } },
  // 1.16: valorile sunt cele de acum; `propus0`, `schimbatPrin`, `amanat`
  propus: {
    titlu: 's', nota: 's?', ziLucru: 's?', durataMin: 'n?', unde: 's?', creare: 's', pastrat: 'k?', lasat: { o: 'lasat', nul: true }, propus0: { o: 'propus0', nul: true }, schimbatPrin: ['om', 'bagheta', null], amanat: { o: 'amanat', nul: true },
    // 1.26: „pentru ce”, destinația corectată și cea din oficiu, unde a ajuns taskul
    pentruCe: 's?', destinatie: { o: 'destinatie', nul: true }, dinOficiu: { o: 'destinatie', nul: true }, pastratIn: { o: 'pastratIn', nul: true },
  },
  destinatie: { loc: 's', caz: 's?', cazNou: { o: 'cazNou', nul: true }, proiect: 's?', livrabil: 's?' },
  cazNou: { proces: 's', titlu: 's', inAfara: 'b' },
  pastratIn: {
    loc: 's', task: 's', nume: 's?', caz: 's?', cazTitlu: 's?', proces: 's?', procesTitlu: 's?', proiect: 's?', proiectTitlu: 's?', livrabil: 's?',
    cazNou: 'b', mutat: 'b', dorit: { o: 'dorit', nul: true },
  },
  dorit: { unde: 's', pentruCe: 's?' },
  mutatIn: { loc: 's', task: 's' },
  // 1.14: propunerea lăsată fără task de om, și când; 1.16: și „Nu acum”, cu motivul și ziua
  lasat: { alegere: ['facut', 'nu-e-cazul', 'nu-acum'], la: 's', motiv: 's?', pana: 's?' },
  propus0: { titlu: 's', ziLucru: 's?', durataMin: 'n?' },
  amanat: { la: 's', pana: 's' },
  alegereGest: { la: 's', de: 's', gest: GESTURI, tinta: 's', titlu: 's', text: 's', motiv: 's?', rand: 's?' },
  // 1.17: cine a pregătit un proiect, când și din ce („chat”)
  pregatit: { de: 's', la: 's', din: 's' },
  intalnire: { ora: 's', titlu: 's' },
  // 1.12: memoria agentului. Rezumatul, la rol, în instantaneu; restul, în răspunsul lui `GET /server/memorie`.
  memorieRezumat: {
    treapta: T_MEMORIE, margini: { o: 'marginiMemorie' }, peDeRost: 'n', teme: 'n', noteInTeme: 'n', noteleZilei: 'n', istoric: 'n',
    despre: { o: 'despreRezumat' }, carti: 'n', cartiVechi: 'n', semne: 'n', deReverificat: 'n', somn: { o: 'somnRezumat' }, copie: 'b?',
  },
  marginiMemorie: { peDeRost: 'n', teme: 'n' },
  despreRezumat: { fel: ['profil', 'organizatie'], peScurt: 'b', preferinte: 'n', aflat: 'n', randuri: 'n' },
  somnRezumat: { ultima: 's?', noptiFara: 'n?', ultimaNoapte: { o: 'noapteAdusa', nul: true } },
  noapteAdusa: { data: 's', noi: 'n', schimbari: 'n' },
  notaMemorie: {
    nume: 's?', text: 's', data: 's', sursa: 's', provenienta: [...PROVENIENTE_NOTA, null], intariri: 'n', ultima: 's', panaLa: 's?', carti: '[s]', deReverificat: 'b', dinCitit: 'b',
    parte: PARTI_MEMORIE, tema: 's?', deUnde: { o: 'deUndeNota' }, drum: { l: 'pasDrum' }, inlocuieste: { l: 'notaVeche' }, iesita: { o: 'iesitaNota', nul: true },
  },
  deUndeNota: { discutia: { o: 'discutiaNota', nul: true }, vorbe: 's?' },
  discutiaNota: { titlu: 's?', zi: 's?', om: 's?' },
  pasDrum: { la: 's', fel: MISCARI_NOTA, text: 's' },
  notaVeche: { nume: 's', text: 's', provenienta: [...PROVENIENTE_NOTA, null], data: 's?' },
  iesitaNota: { fel: [...MISCARI_NOTA, null], la: 's?', inlocuitaDe: 's?' },
  noapte: { data: 's', miscari: { l: 'miscareNoapte' } },
  miscareNoapte: { fel: '[s]', nota: { o: 'notaMemorie' } },
  temaMemorie: { tema: 's', note: { l: 'notaMemorie' } },
  despreMemorie: { fel: ['profil', 'organizatie'], peScurt: 's?', preferinte: { l: 'notaMemorie' }, faraForma: { l: 'faraForma' }, aflat: { l: 'notaMemorie' }, randuri: { l: 'randOrganizatie' } },
  faraForma: { titlu: 's?', text: 's' },
  randOrganizatie: { text: 's', data: 's?', sectiune: 's?' },
  carteMemorie: { carte: 's', titlu: 's', putere: ['obliga', 'sfatuieste', 'descrie'], dinPachet: 'b?', seVerifica: 's', verificatLa: 's?', formaDin: 's?', veche: 'b', deReverificat: 'n' },
  semnMemorie: { carte: 's', titluCarte: 's', loc: 's', text: 's', intariri: 'n', ultima: 's?', deReverificat: 'b' },
  nuNePriveste: { carte: 's', titluCarte: 's', loc: 's?', text: 's' },
  istoricMemorie: { total: 'n', gasite: 'n', note: { l: 'notaMemorie' }, cauta: 's' },
  // 1.13: memoria organizației. Rezumatul, în instantaneu; restul, în răspunsul lui `GET /server/memoria-organizatiei`.
  memorieOrganizatieRezumat: {
    responsabil: 's?', regulament: { o: 'regulamentRezumat' }, hotarari: { o: 'hotarariRezumat' }, cunoastere: { o: 'cunoastereRezumat' }, standarde: { o: 'standardeRezumat' },
    somn: { o: 'somnOrganizatie' },
  },
  regulamentRezumat: { reguli: 'n', caractere: 'n', peste: 'b', schimbatLa: 's?', schimbatDe: 's?' },
  hotarariRezumat: { numar: 'n', valabile: 'n', ultima: { o: 'hotarareUltima', nul: true } },
  hotarareUltima: { data: 's?', de: 's?' },
  cunoastereRezumat: { pagini: 'n', note: 'n', vechi: 'n' },
  standardeRezumat: { procese: 'n', cuStandard: 'n', schimbatLa: 's?' },
  somnOrganizatie: { ultima: 's?', noptiFara: 'n?', ultimaNoapte: { o: 'noapteOrganizatie', nul: true } },
  noapteOrganizatie: { data: 's', fapte: 'n', schimbari: 'n', hotarari: 'n', observatii: 'n', note: 'n' },
  // o notă de pe o pagină a cunoașterii: forma notei agentului, plus omul care a spus-o și pagina ei
  notaOrganizatie: { nume: 's?', text: 's', data: 's', sursa: 's', provenienta: [...PROVENIENTE_NOTA, null], intariri: 'n', ultima: 's', deReverificat: 'b', parte: PARTI_MEMORIE, deUnde: { o: 'deUndeNota' }, drum: { l: 'pasDrum' }, inlocuieste: { l: 'notaVeche' }, iesita: { o: 'iesitaNota', nul: true }, om: 's?', numeOm: 's?', pagina: 's?' },
  noapteMemorieOrg: { data: 's', miscari: { l: 'miscareOrganizatie' } },
  miscareOrganizatie: { fel: '[s]', ce: CE_ORGANIZATIE, text: 's', subiect: 's?', pagina: 's?', hotarare: 's?', observatie: 's?', cale: 's?', nota: { o: 'notaOrganizatie', nul: true } },
  regulament: { reguli: 'n', caractere: 'n', peste: 'b', schimbatLa: 's?', schimbatDe: 's?', text: 's?' },
  hotarare: { id: 's', titlu: 's', data: 's?', hotaratDe: 's?', numeOm: 's?', vorbe: 's?', ceASchimbat: 's?', discutia: { o: 'discutiaNota', nul: true }, inlocuieste: 's?', inlocuitaDe: 's?', retrasa: 's?' },
  paginaCunoastere: { subiect: 's', titlu: 's', proprietar: 's?', numeProprietar: 's?', seVerifica: 's?', verificatLa: 's?', verificatDe: 's?', termen: 's?', veche: 'b', numarNote: 'n', ultima: 's?', note: { l: 'notaOrganizatie' } },
  standard: { proces: 's', titlu: 's', areStandard: 'b', reguli: 'n', responsabil: 's?', numeResponsabil: 's?', schimbatLa: 's?' },
  // 1.13: o vorbă dintr-o observație cu două vorbe diferite
  vorba: { om: 's', nume: 's', text: 's' },
  // 1.13: rândurile de dimineață (`dimineata.js`), cu felul lor; după fel, rândul mai are câmpurile lui (vorbele
  // contrazicerii, pagina veche, nota de reverificat…), în forma lui `consolidare.js dimineata --json`
  dimineataRezumat: { deInchis: 'n?', deAflat: 'n?', adunate: 'n?', tinDe: 'n?' },
  dimineataNumar: { deInchis: 'n', deAflat: 'n', adunate: 'n', tinDe: 'n' },
  randDimineata: { cheie: 's', cheieLocala: 's', fel: FELURI_RAND, felul: ['de-inchis', 'de-aflat'], organizatie: 's', numeOrganizatie: 's', subiect: 's', titlu: 's?', text: 's', detaliu: 's?', din: 's?', nou: 'b', alegeri: '[s]', recomandare: 's?', motiv: 's?' },
  grupDimineata: { organizatie: 's', numeOrganizatie: 's', subiect: 's', titlu: 's', randuri: { l: 'randDimineata' } },
  adunatDimineata: { organizatie: 's', numeOrganizatie: 's', n: 'n', text: 's', chei: '[s]', randuri: { l: 'randDimineata' } },
  tinDeLista: { organizatii: { l: 'tinDeOrganizatie' }, nehotarate: 'n' },
  tinDeOrganizatie: { id: 's', nume: 's', peCalculator: 'b', noi: { l: 'tinDeLucru' }, vechi: { l: 'tinDeLucru' }, adunat: 's?' },
  tinDeLucru: { nume: 's', text: 's', sursa: 's', provenienta: 's', data: 's', aflat: 's?', conversatia: 's?' },
  // răspunsurile operațiilor: `dimineata.raspunde` și `tinde.du`/`tinde.inchide`
  raspunsDimineata: { cheie: 's', facute: { l: 'facutDimineata' }, organizatii: '[o]' },
  facutDimineata: { cheie: 's', fel: 's', alegere: 's', text: 's' },
  alesTinDe: { ce: ['du', 'inchide'], alese: '[o]', sarite: '[o]', organizatii: '[o]', personal: 'o?' },
  // 1.8: un pas din verificarea instalării (§22)
  pasInstalare: { id: 's', titlu: 's', stare: ['facut', 'de_facut'], cum: 's?', optional: 'b', urma: 's?' },
  // 1.9: panoul de onboarding (`GET /server/profil`), zonele și bucățile lor
  ...{
    afirmatie: AFIRMATIE,
    pasMinim: { id: 's', titlu: 's', stare: STARI_PAS_MINIM },
    minim: { gata: 'n', total: 'n', pasi: { l: 'pasMinim' } },
    unealta: { id: 's', titlu: 's', stare: STARI_UNEALTA, la: 's?', text: 's?' },
    citit: { emailuri: { o: 'emailuriCitite', nul: true }, calendar: { o: 'calendarCitit', nul: true }, cost: { o: 'costCitire', nul: true }, whatsapp: { o: 'whatsappCitit', nul: true }, limite: { l: 'afirmatie' } },
    emailuriCitite: { citite: 'n?', adrese: 'n?', nuSeCitesc: 'n?', primulAn: 'n?', trimise: 'n?', la: 's?', peAni: { l: 'anCitit' } },
    anCitit: { an: 'n', citite: 'n?', trimise: 'n?' },
    calendarCitit: { intalniri: 'n?', zile: 'n?', deLa: 's?', panaLa: 's?' },
    costCitire: { tokeni: 'n?', minute: 'n?', sursa: ['sesiune', 'asistent', null], inCurs: 'b', peSurse: 'o' },
    whatsappCitit: { deLa: 's?', mesaje: 'n?', aleTale: 'n?', grupuri: 'n?', conversatii: 'n?', citit: 'b' },
    // 1.24: Miza și Misiunea omului, din profil, sau null
    cine: { afirmatii: { l: 'afirmatie' }, organizatii: { l: 'organizatieOm' }, miza: { o: 'afirmatie', nul: true }, misiunea: { o: 'afirmatie', nul: true } },
    organizatieOm: { ...AFIRMATIE, nume: 's', fel: ['organizatie', 'proiect', null], alCui: 's?', ce: 's?' },
    oameni: { categorii: { o: 'categoriiOameni', nul: true }, oameni: { l: 'omProfil' } },
    categoriiOameni: { ...AFIRMATIE, lista: '[s]' },
    omProfil: { ...AFIRMATIE, nume: 's', rol: 's?', organizatie: 's?', categorie: 's?', emailuri: 'n?', ani: 'o?', ce: 's?', cum: 's?', whatsapp: 'o?' },
    timp: { zile: 'n?', ore: 'n?', parti: { l: 'parteTimp' }, observatii: { l: 'afirmatie' }, promisiuni: { l: 'promisiune' } },
    parteTimp: { nume: 's', procent: 'n?' },
    promisiune: { ...AFIRMATIE, cui: 's?', panaLa: 's?' },
    lucru: { afirmatii: { l: 'afirmatie' }, ore: '[*]?' },
    voce: { masurat: { o: 'masurat', nul: true }, categorii: { l: 'voceCategorie' }, mostre: { l: 'mostra' }, forma: { l: 'afirmatie' } },
    masurat: {
      la: 's?', texte: 'n?', cuvinte: 'n?', cuvintePeText: 'n?', cuvintePeFraza: 'n?', fraze: '[*]', diacriticeTexte: 'n?', diacriticeCuvinte: 'n?', literaMica: 'n?',
      formalLa1000: 'n?', informalLa1000: 'n?', exclamariLa100: 'n?', intrebariLa100: 'n?', emojiLa100: 'n?', englezaProcent: 'n?',
      incepe: { l: 'formaScrisa' }, incheie: { l: 'formaScrisa' }, expresii: { l: 'expresie' }, ore: '[*]?', peCategorii: { l: 'masuratCategorie' },
    },
    formaScrisa: { text: 's?', procent: 'n?' },
    expresie: { text: 's', de: 'n?' },
    masuratCategorie: { categorie: 's', texte: 'n?', cuvintePeFraza: 'n?', diacriticeTexte: 'n?', literaMica: 'n?', incepe: 's?' },
    voceCategorie: { ...AFIRMATIE, categorie: 's?' },
    mostra: { registru: ['email', 'whatsapp'], text: 's' },
    whatsapp: {
      la: 's?', deLa: 's?', mesaje: 'n?', aleTale: 'n?', conversatiiTotal: 'n?', grupuriTotal: 'n?', grupuri: { l: 'grupWhatsapp' }, conversatii: { l: 'conversatieWhatsapp' },
      ore: '[*]?', praguri: 'o?', scoase: { l: 'scoasaWhatsapp' }, importat: 'o?', masurat: { o: 'masurat', nul: true }, afirmatii: { l: 'afirmatie' },
    },
    grupWhatsapp: { nume: 's?', mesaje: 'n?', aleTale: 'n?', mesaje90: 'n?', aleTale90: 'n?', ultima: 's?', fel: [...FELURI_GRUP, null], tacutDeLuni: 'n?', folosire: { o: 'afirmatie', nul: true } },
    conversatieWhatsapp: { nume: 's?', rol: 's?', categorie: 's?', mesaje: 'n?', aleTale: 'n?', ultima: 's?', folosire: { o: 'afirmatie', nul: true } },
    scoasaWhatsapp: { nume: 's', fel: ['grup', 'in-doi', null] },
    prioritati: { luni: { l: 'prioritateProfil' }, an: { l: 'afirmatie' } },
    prioritateProfil: { ...AFIRMATIE, loc: 'n' },
    test: { inCurs: 'b', calupuri: 'n?', pacalit: 'n?', titlu: 's?', mediaTa: 'n?', mediaAsistent: 'n?', texte: { l: 'textTest' }, tradari: '[s]' },
    textTest: { nr: 'n', nota: 'n?', autor: ['tu', 'asistent', null], categorie: 's?', primit: 's?', text: 's?' },
    fundatie: { limba: { o: 'afirmatie', nul: true }, ton: { o: 'afirmatie', nul: true }, nuFac: { l: 'afirmatie' }, local: { l: 'afirmatie' } },
    castig: { propuse: { l: 'propunereCastig' }, ales: { o: 'afirmatie', nul: true }, facut: { o: 'afirmatie', nul: true }, singur: '[s]' },
    propunereCastig: { text: 's', nota: 's?' },
  },
  // 1.19 (metodologia 1.4, §3a): un obiect numit de o activitate, în starea lui: `obiect` e id-ul (sau numele scris, la
  // unul nescris), `cheie` cheia obiectului scris (null la unul nescris), `stare` id-ul stării (sau cum e scrisă), `text`
  // gata de arătat („Ofertă (ciornă)”)
  obiectInStare: { obiect: 's', cheie: 'k?', stare: 's?', text: 's' },
  stareObiect: { id: 's', titlu: 's', criteriu: 's?' },
  folosireObiect: { activitate: 'k', stare: 's?' },
  // 1.19 (metodologia 1.4, §3): promisiunea de valoare a organizației și profilurile clientului
  promisiuneValoare: { promisiunea: 's?', responsabil: 'a?', revizuire: 's?', profiluri: { l: 'profilClient' }, text: 's', cale: 's' },
  profilClient: { cui: 's?', nevoia: 's?', produsul: 's?', unicitatea: 's?', beneficiul: 's?' },
  // 1.20: pregătirea sesiunii de Jurnal la o observație (`ce`: textul pe ieșire, doar cele spuse; `task`: { titlu,
  // responsabil }, taskul de la ieșirea „task”, sau null) și sesiunea de Jurnal, cu rândurile ei
  // 1.22: `proiect`: { titlu, strategie }, proiectul de la ieșirea „proiect” (strategia, id-ul ei sau null), sau null
  pregatire: { de: 's?', la: 's?', gasit: '[s]', ce: 'o', propune: [...IESIRI_SESIUNE, null], motiv: 's?', task: 'o?', proiect: 'o?' },
  sesiuneJurnal: { id: 's', titlu: 's?', zona: 's', tinutaDe: 's?', auFost: '[s]', data: 's?', stare: ['deschisa', 'incheiata'], observatii: { l: 'randSesiune' }, note: 's?', la: 's?', incheiataLa: 's?' },
  randSesiune: { id: 's', titlu: 's', iesire: [...IESIRI_SESIUNE, null], urmare: [...URMARI, null], legatura: 's?', alegere: 's?', hotarare: 's' },
  // 1.21: modelul pe care rulează singur un agent („sonnet”), numele lui pentru om („Sonnet”) și de unde vine alegerea
  modelRulare: { model: 's', nume: 's', din: ['fisa', 'organizatie', 'program'] },
  // 1.23: fluxul unui macroproces (ordinea scrisă de om, verificată de program); `titlu` e numele obiectului, de pus pe
  // săgeată; `fel` al nepotrivirii, din FELURI_NEPOTRIVIRE
  fluxValoare: { procese: '[k]', deoparte: '[k]', predari: { l: 'predareFlux' }, nepotriviri: { l: 'nepotrivireFlux' } },
  predareFlux: { de: 'k', la: 'k', obiect: { o: 'obiectInStare' }, titlu: 's' },
  nepotrivireFlux: { proces: 'k?', fel: FELURI_NEPOTRIVIRE, text: 's' },
  // 1.26: cazul lucrat în afara sistemului echipei (`sistem`, id-ul; `nume`, gata de arătat) și răspunsul responsabilului
  // procesului; sfârșitul ales care așteaptă; câte cazuri are procesul în founderOS
  inAfara: { sistem: 's', nume: 's', raspuns: ['trecut', 'ramane', null], adresa: 's?', la: 's?', de: 's?' },
  sfarsitAles: { id: 's?', rezultat: 's?', trimite: 's?' },
  cazuriProces: { deschise: 'n', inchise: 'n' },
  // 1.29: ce pleacă la cineva din afară: textul de arătat și obiectul, când e unul; prin ce poate porni un proces
  trimitere: { cui: 's?', ce: 's?', obiect: { o: 'obiectInStare', nul: true } },
  pornire: { id: 's', titlu: 's', cine: 's?', dinAfara: 'b' },
  // 1.30: un proces chemat (la proces: de unde se cheamă și unde se întoarce) și o chemare a unui caz
  procesChemat: { id: 's', proces: 'k?', titlu: 's', responsabil: 'a?', sistem: { o: 'sistem', nul: true }, dupa: 'k?', cand: 's?', eticheta: 's?', apoi: 'k?', sfarsit: 's?', trimite: { o: 'trimitere', nul: true } },
  chemare: { id: 's', proces: 's', titlu: 's', caz: 's?', stare: ['asteapta', 'venit', 'fara-rezultat'], task: 'k?', continua: { o: 'continuare', nul: true }, hotarare: { o: 'hotarareChemare', nul: true } },
  hotarareChemare: { intrebare: 's', iesiri: '[s]' },
};
// 1.9: modelul panoului de onboarding, `GET /server/profil` (doar în locul personal). O zonă fără date e null.
const PANOU = {
  contract: 's', asistent: 'o', om: 'o', gol: 'b', final: 'b', minim: { o: 'minim' }, unelte: { l: 'unealta' },
  citit: { o: 'citit', nul: true }, cine: { o: 'cine', nul: true }, oameni: { o: 'oameni', nul: true }, timp: { o: 'timp', nul: true }, lucru: { o: 'lucru', nul: true },
  voce: { o: 'voce', nul: true }, whatsapp: { o: 'whatsapp', nul: true }, prioritati: { o: 'prioritati', nul: true }, test: { o: 'test', nul: true },
  fundatie: { o: 'fundatie', nul: true }, castig: { o: 'castig', nul: true },
};
// 1.10: afișarea, `GET /server/afisare` (și răspunsul scrierii): alegerile omului (null = alege programul), treptele
// fiecărei alegeri cu numele lor pentru om și regula pornirii după lățimea ecranului.
const AFISARE = { contract: 's', alese: 'o', trepte: 'o', pornire: 'o' };
const ALEGERI_AFISARE = ['tema', 'marime', 'randuri'];
// 1.8: verificarea instalării nivelului, în locul personal (§22); nivelul locului (§13)
// 1.20: într-o organizație, verificarea nivelului 2, cu `rol` (fondator: toți pașii; coleg: doar ai lui); null la nivelul 1
const INSTALARE = { nivel: 'n', complet: 'b', pasi: { l: 'pasInstalare' }, rol: ['fondator', 'coleg', null] };
// 1.20: `GET /contract/sesiuni-jurnal`: sesiunea de Jurnal deschisă a organizației (sau null) și cele încheiate, cele
// mai noi întâi (cel mult 12); 1.21: `tin`, cine o ține („om:<id>”, responsabilul organizației)
const SESIUNI_JURNAL = { contract: 's', deschisa: { o: 'sesiuneJurnal', nul: true }, trecute: { l: 'sesiuneJurnal' }, tin: '[s]' };
// 1.11: o operație pregătită a unui conector propriu al omului; `prezentare` e blocul arătat omului întocmai (text
// simplu, pe rânduri), `amprenta` îl leagă de operație: executarea cere amprenta văzută.
const OPERATIE_PREGATITA = { conector: 's', id: 's', amprenta: 's', prezentare: 's', creata: 's?', expira: 's?' };
// Răspunsul lui `operatie.executa` și `operatie.anuleaza`, la `operatie`.
const OPERATIE_FACUTA = { conector: 's', id: 's', stare: ['executata', 'anulata'], deja: 'b' };
const NIVEL = { numar: 'n', nume: 's' };

// 1.2: o rulare autonomă a unui agent, din `memorie/rulari/` (cele mai noi întâi)
const RULARE = { la: 's', proces: 's', activitate: 's?', rol: 's?', rezultat: REZULTATE_RULARE, task: 'k?', cost: 'n?', rezumat: 's?' };

// 1.4: o schimbare a Sistemului Operațional (procese, activități, macroprocese), din istoricul Git, ca în raportul lunar:
// cine (actorul interfeței, ceasul unui proces sau omul care a comis), cum, elementele atinse și subiectul commitului.
// 1.5: `noi`, elementele al căror fișier a apărut în acea schimbare (semnul „nou” pe diagramă; celelalte sunt „schimbat”).
const SCHIMBARE = { la: 's', cine: 's', cum: ['interfață', 'rulare autonomă', 'sesiune'], autonom: 'b', elemente: '[k]', noi: '[k]', subiect: 's', commit: 's' };

// 1.6: o propunere de schimbare a modelului, făcută de agent din aplicație: procesul (id-ul; `nou` când nu e încă în
// loc), cine a cerut-o, starea agentului, rândul cu ce s-a schimbat, conversația, elementele procesului așa cum ar fi
// (proces, activități, subprocese), ce n-ar merge, căile schimbate, observația la care e atașată (trimisă de un membru
// fără drept) și dacă omul de la calculator o poate păstra.
const PROPUNERE = {
  id: 's', proces: 's?', titlu: 's', nou: 'b', de: 'a', la: 's', din: 'k?', stare: ['lucreaza', 'gata', 'eroare'], lucrare: 's?', mesaj: 's?', rezumat: 's?',
  conversatie: { l: 'replica' }, imagine: 'b', elemente: '[o]', erori: { l: 'eroareModel' }, schimbate: '[s]', observatie: 'k?', poatePastra: 'b', aOmului: 'b',
  // 1.27: câte gesturi cu mouse-ul se pot da înapoi („Înapoi un pas”)
  pasiInapoi: 'n',
};
// 1.6: procesul la o dată din trecut, din istoricul locului: commitul de atunci și elementele procesului
const PROCES_LA = { contract: 's', proces: 's', la: 's', commit: 's', din: 's?', elemente: '[o]' };

// Câmpurile proprii fiecărui tip: exact acestea, nici mai multe, nici mai puține.
const CAMPURI = {
  // 1.19: promisiunea de valoare (null în locul personal și când lipsește) și golurile organizației (obiectele pe care
  // nu le face nimeni, dublurile, promisiunea lipsă)
  organizatie: { fel: ['personal', 'organizatie'], limba: 's', promisiune: { o: 'promisiuneValoare', nul: true }, goluri: { l: 'gol' } },
  divizie: {},
  // 1.23: fluxul, la un macroproces cu ordinea scrisă (`procese:`); altfel null
  macroproces: { cod: 's?', scop: 's', flux: { o: 'fluxValoare', nul: true } },
  // 1.4: sistemDeLucru, grup și, la baza, cazurile deschise (la alt sistem, null: numărul îl citește legătura, tranșa B)
  // 1.5: cei din afară, sfârșiturile, fazele și golurile calculate din model
  proces: {
    rezultat: 's?', declansator: { o: 'declansator' }, gazda: 's?', sistemDeLucru: { o: 'sistem' }, grup: [...GRUPURI, null], cazuriDeschise: 'n?',
    // 1.26: cazurile din founderOS, din toate, și cele închise demult
    cazuri: { o: 'cazuriProces' },
    dinAfara: { l: 'dinAfara' }, sfarsituri: { l: 'sfarsit' }, faze: { l: 'faza' }, goluri: { l: 'gol' },
    // 1.27: ordinea benzilor rolurilor pe diagramă
    benzi: '[s]',
    // 1.29: prin ce poate porni, fiecare cu cel care pornește
    declansatoare: { l: 'pornire' },
    // 1.30: procesele chemate, al căror rezultat e așteptat aici
    proceseChemate: { l: 'procesChemat' },
    // 1.8: la un proces cu declanșator automat (altfel null)
    ultimulRezultat: { o: 'rezultatAutomat', nul: true }, urmatoareaRulare: 's?',
  },
  // 1.5: rezultatul și eticheta; responsabilul (un rol) e în `responsabil`, al formei comune
  // 1.29: `sfarsit`, sfârșitul la care se încheie cazul după ultima lui activitate (atunci `apoi` e null)
  subproces: { cand: 's?', dupa: 'k?', apoi: 'k?', sfarsit: 's?', rezultat: 's?', eticheta: 's?' },
  // 1.5: pe cine din afară așteaptă, decizia ei (sau null) și procedura împărțită pe pași
  activitate: {
    rol: 's?', felDeLucru: FELURI_DE_LUCRU, intrare: 's?', rezultat: 's?', pasi: '[s]', procedura: 's', unelte: '[s]', citesteDinAfara: 'b', termenZile: 'n?',
    asteapta: 's?', decizie: { o: 'decizie', nul: true }, pasiProcedurii: { l: 'pasProcedura' },
    // 1.19: obiectele primite și predate, în stările lor (`intrare` și `rezultat` rămân textul lor gata scris)
    intrari: { l: 'obiectInStare' }, rezultate: { l: 'obiectInStare' }, criteriuPredare: 's?',
    // 1.29: ce primește cineva din afară de la ea
    trimite: { o: 'trimitere', nul: true },
  },
  // 1.5: sfârșitul la care a ajuns, cazul în care a fost trimis și cel din care vine (id-uri)
  // 1.6: `continuaIn`, procesul din alt sistem de lucru în care continuă cazul închis (sau null)
  // 1.26: `inAfara`, `sfarsitAles` (sau null) și `faraStafeta`, socotit
  // 1.29: `pornitPrin`, id-ul declanșatorului ales la deschidere
  caz: { proces: 's', declansator: DECLANSATOARE, pornitPrin: 's?', deschisDe: 's', deschisLa: 's', inchisLa: 's?', rezultat: 's?', subprocese: '[s]', taskuri: '[k]', context: 's', fisiere: { l: 'fisier' }, sfarsit: 's?', trimisIn: 's?', dinCaz: 's?', chemate: { l: 'chemare' }, chematDin: 's?', continuaIn: { o: 'continuare', nul: true }, inAfara: { o: 'inAfara', nul: true }, sfarsitAles: { o: 'sfarsitAles', nul: true }, faraStafeta: 'b' },
  // 1.15: elementele din metodologia 1.3, §7; `orizont` e o dată AAAA-LL-ZZ, `revizuire` una din REVIZUIRI
  strategie: { descriere: 's', directia: 's', deCe: 's', obiectiv: 's?', masura: 's?', tinta: 's?', orizont: 's?', revizuire: 's?' },
  // 1.17: termenul promis; la unul pregătit de un agent, cine și din ce, vorbele omului, „Nu acum” (`revine`), „Nu e
  // cazul” (`lasat`), dacă „Mă răzgândesc” mai merge și alegerile omului
  proiect: {
    obiectiv: 's', inceput: 's?', conditiiFinalizare: 's?', inchisLa: 's?', decizie: 's?', inlocuiri: { l: 'inlocuire' },
    termen: 's?', pregatit: { o: 'pregatit', nul: true }, din: 's?', revine: 's?', lasat: { o: 'lasat', nul: true }, razgandire: 'b', alegeri: { l: 'alegereGest' },
  },
  etapa: {},
  livrabil: { termen: 's?', criteriiAcceptare: 's?', pasi: '[s]', text: 's', inlocuiri: { l: 'inlocuire' } },
  task: {
    contract: ['task-v1'], caz: 's?', activitate: 's?', proiect: 's?', livrabil: 's?', felDeLucru: ['autonom', 'om'],
    participanti: '[s]', solicitant: 's?', continua: 's?', continuaMotiv: 's?', inceput: 's?', ziLucru: 's?', termen: 's?', durataMin: 'n?',
    prioritate: PRIORITATI, fel: 's?', motiv: 's?', verificator: 's?', rezultat: ['reusita', 'nereusita', null], explicatie: 's?', criteriu: 's?',
    cerinte: '[s]', cerere: '*', blocataDe: 's?', ordine: 'n?', recurenta: '*',
    liste: { l: 'lista' }, pasi: { l: 'pas' }, legaturi: '[o]', contributii: { l: 'contributie' }, verificari: '[o]', predare: '*', actiuni: '[o]',
    comentarii: { l: 'comentariu' }, cos: 'o?', creataDe: 's', creataLa: 's', creataPrin: 'o?', creare: 's?', actualizata: 's', modificataDe: 's',
    istoric: { l: 'eveniment' }, descriere: 's', editataInAfara: 'b', inlocuiri: { l: 'inlocuire' },
    mutatIn: { o: 'mutatIn', nul: true },   // 1.26: taskul personal mutat într-o organizație, cu taskul nou de acolo
  },
  // 1.13: vorbele diferite (cu oamenii lor), alegerile, recomandarea și motivul ei, alegerea de la închidere, sesiunea
  // de Jurnal (din 1.18, `sesiuneJurnal`) și cine se ocupă de ea (`om:<id>`, cel mai apropiat responsabil, socotit; la una închisă, nimeni)
  // 1.22: `semnatura`, numele asistentului care a scris-o („Tudor”), sau null
  observatie: {
    subiect: 's?', de: 's?', semnatura: 's?', despre: 's?', fel: FELURI_OBSERVATIE, urmare: [...URMARI, null], legatura: 's?', la: 's?', analizataDe: 's?', analizataLa: 's?', inchisaDe: 's?', inchisaLa: 's?', text: 's', inlocuiri: { l: 'inlocuire' }, lamurire: 's?',
    vorbe: { l: 'vorba' }, alegeri: '[s]', recomandare: 's?', motiv: 's?', alegere: 's?', sesiuneJurnal: 's?', seOcupa: '[s]',
    // 1.20: pregătirea sesiunii de Jurnal, a asistentului de sistem, sau null
    pregatire: { o: 'pregatire', nul: true },
  },
  // 1.8: uneltele din fișă, onboardingul (pașii doar la asistentul din locul personal), caietul și costul lunii
  // 1.11 (22 nov., fără versiune nouă): `gen`, genul personajului din fișă, sau null; `imagine`, adresa pozei
  // agentului (`roluri/<rol>/poza.png` pe serverul locului), sau null
  rol: {
    personaj: 's?', raspundeLa: '[s]', gen: ['feminin', 'masculin', null], imagine: 's?', functie: 's?', seOcupaDe: 's?', titular: 's?', titulari: '[s]', pachet: 's?', areAgent: 'b', mandat: { o: 'mandat' }, text: 's',
    unelte: '[s]', onboarding: ['de-facut', 'incheiat', null], onboardingPasi: { l: 'pasOnboarding', nul: true }, caiet: { o: 'caiet' }, cost: { o: 'cost', nul: true },
    // 1.12: rezumatul memoriei agentului; null la un rol fără agent și într-o propunere de model
    memorie: { o: 'memorieRezumat', nul: true },
    // 1.21: pe ce model rulează singur agentul și de unde vine alegerea; null la un rol fără agent
    modelRulare: { o: 'modelRulare', nul: true },
    // 1.22 (10 dec., fără versiune nouă, ca la 1.11): gazda agentului, din fișă (`gazda: <id om>`), sau null (organizația)
    gazda: 's?',
  },
  // 1.19 (metodologia 1.4, §3a): celelalte nume, ce înseamnă, stările, unde se ține, reperele și activitățile care îl fac
  // și îl primesc (cu starea); responsabilul, socotit, e în `responsabil`, al formei comune
  obiect: { alteNume: '[s]', text: 's', stari: { l: 'stareObiect' }, unde: 's?', repere: '[s]', fac: { l: 'folosireObiect' }, primesc: { l: 'folosireObiect' } },
};

// 1.12: memoria întreagă a agentului unui rol, `GET /server/memorie?rol=<id>`, și istoricul caietului, cu `istoric=1`
const MEMORIE = {
  contract: 's', rol: 's', rezumat: { o: 'memorieRezumat' }, nopti: { l: 'noapte' }, peDeRost: { l: 'notaMemorie' }, teme: { l: 'temaMemorie' },
  despre: { o: 'despreMemorie' }, carti: { l: 'carteMemorie' }, semne: { l: 'semnMemorie' }, nuNePrivesc: { l: 'nuNePriveste' },
};
const ISTORIC_MEMORIE = { contract: 's', rol: 's', istoric: { o: 'istoricMemorie' } };
// 1.13: memoria întreagă a unei organizații, `GET /server/memoria-organizatiei`: nopțile somnului, regulamentul cum e
// scris, hotărârile, paginile cunoașterii cu notele lor și standardele proceselor
const MEMORIE_ORGANIZATIE = {
  contract: 's', rezumat: { o: 'memorieOrganizatieRezumat' }, nopti: { l: 'noapteMemorieOrg' }, regulament: { o: 'regulament' }, hotarari: { l: 'hotarare' },
  cunoastere: { l: 'paginaCunoastere' }, standarde: { l: 'standard' },
};
// 1.13: rândurile de dimineață ale omului de la calculator, `GET /server/dimineata`: de închis (adunate pe subiect), de
// aflat, cele din zilele trecute (un rând adunat pe organizație) și, în locul personal, „Țin de”
const DIMINEATA = {
  contract: 's', om: 'o', zi: 's', deInchis: { l: 'grupDimineata' }, deAflat: { l: 'randDimineata' }, adunate: { l: 'adunatDimineata' }, tinDe: { o: 'tinDeLista', nul: true },
  n: { o: 'dimineataNumar' },
};

// ---------- Operațiile ----------

// Lista e fixă. `tip` e tipul elementului din răspuns; `cere` sunt câmpurile obligatorii ale intrării, `poate` cele
// opționale (la ele, null înseamnă „nimic”); `inPlus` e ce mai are răspunsul pe lângă `element`, `atinse` și `sterse`
// ('e' = un element sau null, 'b' = adevărat sau fals).
// 1.8: `durataMin` și la creare (taskul personal, §7: ziua și durata, din „Task nou”)
const TASK_NOU = {
  caz: 's', activitate: 's', proiect: 's', livrabil: 's', descriere: 's', pasi: '[*]', termen: 's', ziLucru: 's', durataMin: 'n', solicitant: 's', continua: 's',
  verificator: 's', participanti: '[s]', prioritate: PRIORITATI, fel: 's', criteriu: 's', creare: 's',
};
const TASK_SCHIMBAT = {
  titlu: 's', descriere: 's', caz: 's', activitate: 's', proiect: 's', livrabil: 's', responsabil: 's', participanti: '[s]', solicitant: 's', continua: 's',
  inceput: 's', ziLucru: 's', termen: 's', durataMin: 'n', prioritate: PRIORITATI, fel: 's', stare: STARI_TASK_DESCHISE, motiv: 's', verificator: 's',
  criteriu: 's', cerinte: '[s]', cerere: 'o', blocataDe: 's', ordine: 'n', recurenta: 'o',
};
const PROIECT_SCRIS = { strategie: 's', divizie: 's', stare: STARI.proiect, inceput: 's', termen: 's', conditiiFinalizare: 's', etape: '[s]', obiectiv: 's', decizie: 's' };
const REVIZUIRI = ['lunar', 'trimestrial', 'semestrial', 'anual'];
const STRATEGIE_SCRISA = { descriere: 's', responsabil: 's', obiectiv: 's', masura: 's', tinta: 's', orizont: 's', revizuire: 's', stare: STARI.strategie, directia: 's', deCe: 's' };
const LIVRABIL_SCRIS = { etapa: 's', responsabil: 's', termen: 's', stare: STARI.livrabil, criteriiAcceptare: 's', pasi: '[s]', text: 's' };

const OPERATII = {
  'task.creeaza': { descriere: 'Creează un task: liber, într-un caz (cu „activitate”) sau într-un proiect (cu „livrabil”).', tip: 'task', cere: { titlu: 's', responsabil: 's' }, poate: TASK_NOU },
  'task.modifica': { descriere: 'Schimbă câmpurile unui task: starea, termenul, responsabilul, legăturile. Un task închis se redeschide cu o stare deschisă.', tip: 'task', cere: { id: 's', versiune: 'n' }, poate: TASK_SCHIMBAT },
  'task.pas': { descriere: 'Adaugă un pas în checklist (text, executant); cu „pas”, îl corectează sau, cu „sterge”, îl scoate.', tip: 'task', cere: { id: 's', versiune: 'n' }, poate: { text: 's', executant: 's', zi: 's', lista: 's', pas: 's', sterge: 'b' } },
  'task.bifeaza': { descriere: 'Bifează un pas din checklist sau, cu „gata”: false, îl debifează.', tip: 'task', cere: { id: 's', versiune: 'n', pas: 's' }, poate: { gata: 'b' } },
  'task.comenteaza': { descriere: 'Adaugă un comentariu la task.', tip: 'task', cere: { id: 's', text: 's' }, poate: { mentiuni: '[s]' } },
  // 1.26: mutarea unui task personal (deschis, fără caz) într-o organizație a omului, doar în locul personal
  'task.muta': { descriere: 'Mută un task personal deschis, fără caz, într-o organizație a omului („destinatie”: { loc, caz?, cazNou?, proiect?, livrabil? }): acolo se face un task nou, cu titlul, descrierea, termenul, ziua, durata și checklistul; aici taskul se anulează, cu „Mutat în <organizație>.” și „mutatIn”.', tip: 'task', cere: { id: 's', destinatie: 'o' }, poate: {} },
  'task.contribuie': { descriere: 'Scrie o contribuție în task: ce a adus cineva (un rezultat, o ciornă, o verificare).', tip: 'task', cere: { id: 's', rezumat: 's' }, poate: { stare: ['gata', 'partiala', 'blocata'], pas: 's', materiale: '[o]', agent: 's' } },
  // 1.5: `iesire`, ieșirea aleasă la o activitate cu decizie; `cazNou` (cazul deschis în alt proces) și `mesaj` (unde se lucrează)
  // 1.26: `ultimulTask` și `caz`, la ultimul task închis al unui caz fără ștafetă
  'task.incheie': { descriere: 'Încheie taskul cu un rezultat; la taskul unui caz, încheiat cu reușită, apare taskul activității următoare sau se închide cazul.', tip: 'task', cere: { id: 's', versiune: 'n', rezultat: ['reusita', 'nereusita', 'anulata'] }, poate: { explicatie: 's', subprocese: '[s]', iesire: 's', cheama: 's' }, inPlus: { urmator: 'e', cazInchis: 'b', cazNou: 'e', chemat: 'e', mesaj: 's?', ultimulTask: 'b', caz: 'e', deTrimis: 's?' } },
  'caz.deschide': { descriere: 'Deschide un caz al unui proces: cu taskul primei activități sau, la un proces fără activități ori lucrat în afara sistemului, fără task.', tip: 'caz', cere: { proces: 's', titlu: 's' }, poate: { context: 's', inAfara: 'b', prin: 's' }, inPlus: { task: 'e' } },
  'caz.inchide': { descriere: 'Închide un caz înainte de capăt, cu rezultatul lui.', tip: 'caz', cere: { id: 's', rezultat: 's' }, poate: {} },
  'caz.anuleaza': { descriere: 'Anulează un caz; taskurile lui deschise se anulează cu aceeași explicație.', tip: 'caz', cere: { id: 's', explicatie: 's' }, poate: {} },
  'caz.inAfara': { descriere: 'Răspunsul responsabilului procesului la un caz lucrat în afara sistemului: „trecut” (cu adresa, dacă vrea) sau „ramane”; null îl anulează.', tip: 'caz', cere: { id: 's' }, poate: { raspuns: ['trecut', 'ramane'], adresa: 's' } },
  'proiect.creeaza': { descriere: 'Creează un proiect în Sistemul de Creștere.', tip: 'proiect', cere: { titlu: 's', responsabil: 's' }, poate: { id: 's', ...PROIECT_SCRIS } },
  'proiect.modifica': { descriere: 'Schimbă un proiect; închiderea (incheiat sau oprit) cere „decizie”.', tip: 'proiect', cere: { id: 's', versiune: 'n' }, poate: { titlu: 's', responsabil: 's', ...PROIECT_SCRIS } },
  'livrabil.creeaza': { descriere: 'Creează un livrabil într-un proiect.', tip: 'livrabil', cere: { proiect: 's', titlu: 's' }, poate: { id: 's', ...LIVRABIL_SCRIS } },
  'livrabil.modifica': { descriere: 'Schimbă un livrabil: starea, termenul, responsabilul, etapa, pașii.', tip: 'livrabil', cere: { id: 's', versiune: 'n' }, poate: { titlu: 's', ...LIVRABIL_SCRIS } },
  'observatie.adauga': { descriere: 'Scrie o observație în Jurnalul Operațional.', tip: 'observatie', cere: { text: 's' }, poate: { fel: FELURI_OBSERVATIE, despre: 's', subiect: 's' } },
  'observatie.analizeaza': { descriere: 'Trece o observație nouă la „analizata”: cineva a citit-o și a cântărit-o.', tip: 'observatie', cere: { id: 's', versiune: 'n' }, poate: {} },
  'observatie.inchide': { descriere: 'Închide o observație cu ce a ieșit din ea.', tip: 'observatie', cere: { id: 's', versiune: 'n', urmare: URMARI }, poate: { legatura: 's', lamurire: 's' } },
  // 1.3
  'inlocuire.vazuta': { descriere: 'Omul înlocuit la o unire a văzut rândul: nu mai apare la „Te așteaptă” și la pornirea sesiunii lui.', tip: ['task', 'proiect', 'livrabil', 'observatie'], cere: { cheie: 'k', id: 's' }, poate: {} },
  // 1.4: Sistemul de Creștere întreg, din aplicație (§13): strategia și etapa
  // 1.15: și elementele strategiei; un text gol scoate câmpul
  'strategie.creeaza': { descriere: 'Creează o strategie în Sistemul de Creștere.', tip: 'strategie', cere: { titlu: 's' }, poate: { id: 's', ...STRATEGIE_SCRISA } },
  'strategie.modifica': { descriere: 'Schimbă titlul sau elementele unei strategii.', tip: 'strategie', cere: { id: 's', versiune: 'n' }, poate: { titlu: 's', ...STRATEGIE_SCRISA } },
  'etapa.adauga': { descriere: 'Adaugă o etapă la sfârșitul etapelor unui proiect; „versiune” e a proiectului.', tip: 'etapa', cere: { proiect: 's', titlu: 's' }, poate: { id: 's', versiune: 'n' } },
  'etapa.modifica': { descriere: 'Schimbă titlul unei etape sau locul ei în ordine (1 = prima); „versiune” e a proiectului.', tip: 'etapa', cere: { id: 's', versiune: 'n' }, poate: { titlu: 's', ordine: 'n' } },
  // 1.11: operațiile pregătite ale omului, doar în locul lui personal și doar de omul de la calculator
  'operatie.executa': { descriere: 'Execută o operație pregătită a unui conector al omului (un mesaj WhatsApp…), o singură dată, exact cum a văzut-o: „amprenta” e cea din listă.', tip: 'operatie', faraElement: true, cere: { conector: 's', id: 's', amprenta: 's' }, poate: {}, inPlus: { operatie: 'o' } },
  'operatie.anuleaza': { descriere: 'Anulează o operație pregătită: nu mai pleacă.', tip: 'operatie', faraElement: true, cere: { conector: 's', id: 's' }, poate: {}, inPlus: { operatie: 'o' } },
  // 1.13: memoria organizației. O observație cu alegeri (două vorbe diferite) se închide cu una; un rând de dimineață se
  // închide cu un cuvânt; „Țin de” se duce în organizație sau se închide, doar în locul personal, doar de omul lui.
  'observatie.alege': { descriere: 'Închide o observație care are alegeri (două vorbe diferite) cu una din ele: textul sau numărul ei; somnul o aplică noaptea.', tip: 'observatie', cere: { id: 's', versiune: 'n', alegere: 's' }, poate: {} },
  'dimineata.raspunde': { descriere: 'Închide un rând de dimineață al omului cu un cuvânt (una din alegerile rândului; „toate” cu „am văzut”), în organizația lui.', tip: 'operatie', faraElement: true, cere: { cheie: 's', alegere: 's' }, poate: {}, inPlus: { raspuns: { o: 'raspunsDimineata' } } },
  'tinde.du': { descriere: 'Duce în organizație ce ține de ea, din locul personal: doar textul notei, cu omul în sursă. „nume” (unul sau o listă) sau „toate”.', tip: 'operatie', faraElement: true, cere: {}, poate: { nume: '*', toate: 'b', organizatie: 's', din: ['noi', 'vechi'] }, inPlus: { tinDe: { o: 'alesTinDe' } } },
  'tinde.inchide': { descriere: 'Lasă doar al omului ce ține de o organizație: nu se mai arată. „nume” (unul sau o listă) sau „toate”.', tip: 'operatie', faraElement: true, cere: {}, poate: { nume: '*', toate: 'b', organizatie: 's', din: ['noi', 'vechi'] }, inPlus: { tinDe: { o: 'alesTinDe' } } },
  // 1.14: o propunere de task a unei rulări, lăsată fără task; răspunsul e taskul rulării, care o poartă
  // 1.16: și „Nu acum” (`nu-acum`, cu `pana`), motivul lui „Nu e cazul”
  // 1.17: și proiectul pregătit („cheie”: proiect:<id>, cu „versiune”), lăsat „nu-acum” sau „nu-e-cazul”
  // 1.20: și ieșirea propusă de asistentul de sistem („cheie”: iesire:<observație>): „nu-acum” e „Rămâne de discutat”, cu
  // „hotarare” (în cuvinte) și „auFost”; răspunsul e observația
  'propus.lasa': { descriere: 'Lasă un lucru pregătit: „facut” (făcut deja, doar la o propunere de task), „nu-e-cazul” (cu „motiv”) sau „nu-acum” (până la „pana”, implicit mâine; la o observație din sesiunea de Jurnal, până la sesiunea următoare); fără „alegere”, îl readuce.', tip: ['task', 'proiect', 'observatie'], cere: { cheie: 's' }, poate: { alegere: ['facut', 'nu-e-cazul', 'nu-acum'], motiv: 's', pana: 's', versiune: 'n', hotarare: 's', auFost: '[s]' } },
  // 1.16: lucrul pregătit (raportul 105): păstrarea, schimbarea (pe loc sau cu bagheta), răzgândirea
  // 1.17: la proiectul pregătit, „Pornește proiectul”, corectarea și scoaterea părților, răzgândirea și după pornire
  // 1.20: la ieșirea propusă de asistentul de sistem, „Hotărăște”: ieșirea aleasă („iesire”, implicit cea propusă), hotărârea în
  // cuvinte, taskul (la ieșirea „task”, la „creat”) și cine a venit; răspunsul e observația
  // 1.26: la o propunere de task, „destinatie”: locul personal sau o organizație a omului (cu caz, caz nou sau proiect)
  'propus.pastreaza': { descriere: 'Păstrează un lucru pregătit: la o propunere de task, taskul se face din valorile ei de acum, la „destinatie” (răspunsul e taskul rulării, cu taskul nou la „creat”; într-o organizație, „creat” e null, iar locul e în „pastratIn” al propunerii); la un proiect, „Pornește proiectul”, cu părțile lui; la o observație din sesiunea de Jurnal, „Hotărăște”, cu ieșirea aleasă.', tip: ['task', 'proiect', 'observatie'], cere: { cheie: 's' }, poate: { versiune: 'n', iesire: IESIRI_SESIUNE, hotarare: 's', task: 'o', auFost: '[s]', destinatie: 'o' }, inPlus: { creat: 'e' } },
  'propus.schimba': { descriere: 'Schimbă un lucru pregătit, care rămâne propus: „schimbari” (câmpurile unei părți, o parte scoasă sau pusă la loc, din baghetă și una nouă); „prin”: om sau bagheta, cu „rand”.', tip: ['task', 'proiect'], cere: { cheie: 's', schimbari: '[o]' }, poate: { prin: ['om', 'bagheta'], rand: 's', versiune: 'n' } },
  'propus.razgandeste': { descriere: 'Mă răzgândesc: o alegere pe un lucru pregătit se anulează; un task păstrat și neatins se șterge; un proiect pornit și neatins e iar propus; o hotărâre din sesiunea de Jurnal încă deschisă se ia înapoi.', tip: ['task', 'proiect', 'observatie'], cere: { cheie: 's' }, poate: { versiune: 'n' } },
  // 1.20: încheierea sesiunii de Jurnal (urma ei nu se mai rescrie), cu notițele și cine a mai fost
  'sesiuneJurnal.incheie': { descriere: 'Încheie sesiunea de Jurnal: urma ei, din memorie/decizii/, nu se mai rescrie; „note”, notițele, și „auFost”, cine a mai venit.', tip: 'operatie', faraElement: true, cere: { id: 's' }, poate: { note: 's', auFost: '[s]' }, inPlus: { sesiuneJurnal: { o: 'sesiuneJurnal' } } },
  // 1.21: o observație pusă de discutat, pentru sesiunea de Jurnal (o pune orice om; hotărăște cine ține sesiunea)
  'observatie.deDiscutat': { descriere: 'Pune o observație deschisă „de discutat”, pentru sesiunea de Jurnal; hotărăște cine ține sesiunea.', tip: 'observatie', cere: { id: 's' }, poate: { versiune: 'n' } },
};

// ---------- Verificarea ----------

const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const CHEIE = new RegExp(`^(${TIPURI.join('|')}):.+$`);
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const NUME = { s: 'un text', n: 'un număr', b: 'adevărat sau fals', o: 'un obiect', k: 'cheia unui element', a: 'un actor (om:<id>, rol:<id>, asistent:<id>)', '[s]': 'o listă de texte', '[k]': 'o listă de chei', '[o]': 'o listă de obiecte', '[*]': 'o listă', '*': 'orice' };
const cumE = (spec) => (Array.isArray(spec) ? `una dintre: ${spec.filter((x) => x !== null).join(', ')}` : NUME[String(spec).replace(/\?$/, '')]);

function potrivit(v, spec) {
  if (Array.isArray(spec)) return spec.includes(v);
  const s = spec.replace(/\?$/, '');
  if (v === null) return s !== spec || s === '*';
  switch (s) {
    case 's': return typeof v === 'string';
    case 'n': return typeof v === 'number' && Number.isFinite(v);
    case 'b': return typeof v === 'boolean';
    case 'o': return eHarta(v);
    case 'k': return typeof v === 'string' && CHEIE.test(v);
    case 'a': return typeof v === 'string' && ACTOR.test(v);
    case '[s]': return Array.isArray(v) && v.every((x) => typeof x === 'string');
    case '[k]': return Array.isArray(v) && v.every((x) => typeof x === 'string' && CHEIE.test(x));
    case '[o]': return Array.isArray(v) && v.every(eHarta);
    case '[*]': return Array.isArray(v);
    default: return s === '*';
  }
}

function oValoare(v, spec, unde, P) {
  // { o, nul: true }: obiectul poate fi și null (1.5, decizia unei activități)
  if (eHarta(spec) && spec.o) return v === null && spec.nul ? null : unObiect(v, PARTI[spec.o], unde, false, P);
  if (eHarta(spec)) {
    // { l, nul: true }: lista poate fi și null (1.8, pașii onboardingului)
    if (v === null && spec.nul) return null;
    if (!Array.isArray(v)) return P.push(`${unde}: nu e o listă`);
    return v.forEach((x, i) => unObiect(x, PARTI[spec.l], `${unde}[${i}]`, false, P));
  }
  if (!potrivit(v, spec)) P.push(`${unde}: ${JSON.stringify(v)} nu e ${cumE(spec)}`);
  return null;
}

// Un obiect cu cheile din `campuri`; cu `exact`, fără altele.
function unObiect(v, campuri, unde, exact, P) {
  if (!eHarta(v)) { P.push(`${unde}: nu e un obiect`); return; }
  for (const [c, spec] of Object.entries(campuri)) {
    if (c in v) oValoare(v[c], spec, `${unde}.${c}`, P);
    else P.push(`${unde}: lipsește „${c}”`);
  }
  if (exact) for (const c of Object.keys(v)) if (!(c in campuri)) P.push(`${unde}: „${c}” nu e în contract`);
}

// Problemele unui element, ca texte; listă goală când are forma din contract.
function verificaElement(e, unde = 'element') {
  const P = [];
  unObiect(e, COMUNE, unde, true, P);
  if (!eHarta(e) || !TIPURI.includes(e.tip)) return P;
  if (e.cheie !== `${e.tip}:${e.id}`) P.push(`${unde}: cheia „${e.cheie}” nu e „${e.tip}:${e.id}”`);
  if (!(STARI[e.tip] || [null]).includes(e.stare)) P.push(`${unde}: starea ${JSON.stringify(e.stare)} nu e a tipului „${e.tip}”${STARI[e.tip] ? ` (${STARI[e.tip].join(', ')})` : ' (null)'}`);
  // 1.1: versiunea se verifică la scriere la task, proiect, livrabil și observație; restul nu se scrie prin contract
  // 1.4: și strategia, care se scrie acum prin contract
  const CU_VERSIUNE = ['task', 'proiect', 'livrabil', 'observatie', 'strategie'];
  if (!CU_VERSIUNE.includes(e.tip) && e.versiune !== null) P.push(`${unde}: doar ${CU_VERSIUNE.join(', ')} au versiune`);
  if (CU_VERSIUNE.includes(e.tip) && !Number.isInteger(e.versiune)) P.push(`${unde}: ${{ task: 'taskul', proiect: 'proiectul', livrabil: 'livrabilul', observatie: 'observația', strategie: 'strategia' }[e.tip]} are nevoie de versiune`);
  unObiect(e.campuri, CAMPURI[e.tip], `${unde}.campuri`, true, P);
  return P;
}

// Cheile de element din câmpurile proprii ale unui element (cele cu notația 'k' sau '[k]').
function trimiteri(e) {
  return Object.entries(CAMPURI[e.tip] || {}).flatMap(([c, spec]) => (spec === 'k?' || spec === 'k' ? [e.campuri[c]] : spec === '[k]' ? e.campuri[c] : [])).filter((x) => typeof x === 'string');
}

function verificaInstantaneu(s, unde = 'instantaneu') {
  const P = [];
  unObiect(s, { contract: [VERSIUNE], la: 's', loc: 'o', om: 'o', elemente: '[o]', actori: '[o]', vederi: 'o', rulari: '[o]', schimbari: '[o]', instalare: 'o?', operatiiPregatite: '[o]?', memorieOrganizatie: { o: 'memorieOrganizatieRezumat', nul: true }, dimineata: { o: 'dimineataRezumat', nul: true }, erori: '[o]' }, unde, true, P);
  if (P.length) return P;
  // 1.13: memoria organizației e a unei organizații
  if (s.memorieOrganizatie !== null && s.loc.fel === 'personal') P.push(`${unde}.memorieOrganizatie: locul personal n-o are; aici e null`);
  // 1.11: operațiile pregătite, doar în locul personal
  if (s.operatiiPregatite !== null) {
    if (s.loc.fel !== 'personal') P.push(`${unde}.operatiiPregatite: doar locul personal le are; aici e null`);
    s.operatiiPregatite.forEach((x, i) => unObiect(x, OPERATIE_PREGATITA, `${unde}.operatiiPregatite[${i}]`, true, P));
  }
  unObiect(s.loc, { id: 's', nume: 's', fel: ['personal', 'organizatie'], limba: 's', repetitie: 'b', proba: 'b', nivel: 'o' }, `${unde}.loc`, true, P);
  if (eHarta(s.loc.nivel)) unObiect(s.loc.nivel, NIVEL, `${unde}.loc.nivel`, true, P);
  // 1.8: verificarea instalării, doar în locul personal
  if (s.instalare !== null) unObiect(s.instalare, INSTALARE, `${unde}.instalare`, true, P);
  // 1.5: `vedereProces`, pagina unui proces (lista sau diagrama; până la 1.18, `schema`), aleasă de om
  // 1.7: `aplicatie`, a omului (founderos sau zona-de-lucru)
  // 1.24: `agentiPersonali`, toți agenții personali porniți ai omului, asistentul întâi (listă goală fără loc personal)
  unObiect(s.om, { id: 's', nume: 's', primaPagina: PRIMA_PAGINA, vedereProces: VEDERE_PROCES, agentPersonal: '*', agentiPersonali: '[o]', aplicatie: APLICATII_OM }, `${unde}.om`, true, P);
  // 1.4 (17 nov.): agentul personal al omului, sau null
  const AGENT_PERSONAL = { rol: 's', personaj: 's', functie: 's', imagine: 's?' };
  if (eHarta(s.om) && s.om.agentPersonal !== null && 'agentPersonal' in s.om) unObiect(s.om.agentPersonal, AGENT_PERSONAL, `${unde}.om.agentPersonal`, true, P);
  if (eHarta(s.om) && Array.isArray(s.om.agentiPersonali)) {
    s.om.agentiPersonali.forEach((a, i) => {
      unObiect(a, AGENT_PERSONAL, `${unde}.om.agentiPersonali[${i}]`, true, P);
      if (eHarta(a) && !/^personal-[a-z0-9-]+$/.test(String(a.rol))) P.push(`${unde}.om.agentiPersonali[${i}]: rolul „${a.rol}” nu e al unui asistent al omului (personal-…)`);
    });
  }
  const chei = new Map();
  s.elemente.forEach((e, i) => {
    const aici = `${unde}.elemente[${i}]${e.cheie ? ` (${e.cheie})` : ''}`;
    P.push(...verificaElement(e, aici));
    if (chei.has(e.cheie)) P.push(`${aici}: cheia apare de două ori`);
    chei.set(e.cheie, e);
  });
  const refs = new Set();
  s.actori.forEach((a, i) => {
    unObiect(a, { ref: 'a', tip: ['om', 'rol', 'asistent'], id: 's', nume: 's', titlu: 's?', al: 's?' }, `${unde}.actori[${i}]`, true, P);
    if (refs.has(a.ref)) P.push(`${unde}.actori[${i}]: „${a.ref}” apare de două ori`);
    refs.add(a.ref);
  });
  if (s.elemente.filter((e) => e.tip === 'organizatie').length !== 1) P.push(`${unde}: are nevoie de exact un element „organizatie”`);
  for (const e of s.elemente) {
    if (!TIPURI.includes(e.tip)) continue;
    if (e.parinte !== null && !chei.has(e.parinte)) P.push(`${unde}: părintele lui ${e.cheie} („${e.parinte}”) nu e în instantaneu`);
    if (e.divizie !== null && !chei.has(`divizie:${e.divizie}`)) P.push(`${unde}: divizia lui ${e.cheie} („${e.divizie}”) nu e în instantaneu`);
    if (e.responsabil !== null && !refs.has(e.responsabil)) P.push(`${unde}: responsabilul lui ${e.cheie} („${e.responsabil}”) nu e între actori`);
    if (eHarta(e.campuri)) for (const c of trimiteri(e)) if (!chei.has(c)) P.push(`${unde}: ${e.cheie} trimite la „${c}”, care nu e în instantaneu`);
  }
  unObiect(s.vederi, Object.fromEntries(Object.keys(VEDERI).map((v) => [v, '[k]'])), `${unde}.vederi`, true, P);
  for (const [v, tipuri] of Object.entries(VEDERI)) {
    for (const c of Array.isArray(s.vederi[v]) ? s.vederi[v] : []) {
      if (!chei.has(c)) P.push(`${unde}.vederi.${v}: „${c}” nu e în instantaneu`);
      else if (!tipuri.includes(chei.get(c).tip)) P.push(`${unde}.vederi.${v}: „${c}” nu e ${tipuri.join(' sau ')}`);
    }
  }
  // 1.4: schimbările Sistemului Operațional din istoricul Git; un element șters între timp poate lipsi din instantaneu
  s.schimbari.forEach((x, i) => unObiect(x, SCHIMBARE, `${unde}.schimbari[${i}]`, true, P));
  s.rulari.forEach((x, i) => {
    unObiect(x, RULARE, `${unde}.rulari[${i}]`, true, P);
    if (typeof x.task === 'string' && !chei.has(x.task) && !x.task.startsWith('task:')) P.push(`${unde}.rulari[${i}]: „${x.task}” nu e cheia unui task`);
  });
  s.erori.forEach((x, i) => unObiect(x, { cale: 's', mesaj: 's' }, `${unde}.erori[${i}]`, true, P));
  return P;
}

// 1.6: răspunsul lui `GET /contract/propuneri` și al lui `GET /contract/proces-la`
function verificaPropuneri(r, unde = 'propuneri') {
  const P = [];
  unObiect(r, { contract: 's', propuneri: '[o]' }, unde, true, P);
  if (P.length) return P;
  r.propuneri.forEach((x, i) => {
    unObiect(x, PROPUNERE, `${unde}.propuneri[${i}]`, true, P);
    (Array.isArray(x.elemente) ? x.elemente : []).forEach((e, j) => P.push(...verificaElement(e, `${unde}.propuneri[${i}].elemente[${j}]`)));
  });
  return P;
}
function verificaProcesLa(r, unde = 'procesLa') {
  const P = [];
  unObiect(r, PROCES_LA, unde, true, P);
  if (!P.length) r.elemente.forEach((e, j) => P.push(...verificaElement(e, `${unde}.elemente[${j}]`)));
  return P;
}

// 1.9: răspunsul lui `GET /server/profil`, modelul panoului de onboarding
function verificaPanou(r, unde = 'panou') {
  const P = [];
  unObiect(r, PANOU, unde, true, P);
  if (P.length) return P;
  if (r.contract !== VERSIUNE) P.push(`${unde}.contract: „${r.contract}” nu e „${VERSIUNE}”`);
  unObiect(r.asistent, { personaj: 's?' }, `${unde}.asistent`, true, P);
  unObiect(r.om, { nume: 's?' }, `${unde}.om`, true, P);
  if (r.minim.pasi.length !== 7) P.push(`${unde}.minim: are ${r.minim.pasi.length} pași, nu 7`);
  return P;
}

// 1.10: răspunsul lui `GET /server/afisare` și al scrierii lui; o alegere e null sau una dintre treptele ei
function verificaAfisare(r, unde = 'afisare') {
  const P = [];
  unObiect(r, AFISARE, unde, true, P);
  if (P.length) return P;
  if (r.contract !== VERSIUNE) P.push(`${unde}.contract: „${r.contract}” nu e „${VERSIUNE}”`);
  unObiect(r.alese, Object.fromEntries(ALEGERI_AFISARE.map((k) => [k, 's?'])), `${unde}.alese`, true, P);
  unObiect(r.trepte, Object.fromEntries(ALEGERI_AFISARE.map((k) => [k, '[o]'])), `${unde}.trepte`, true, P);
  unObiect(r.pornire, { prag: 'n', sub: 'o', peste: 'o', tema: 's' }, `${unde}.pornire`, true, P);
  if (P.length) return P;
  const ids = (k) => r.trepte[k].map((t) => t.id);
  for (const k of ALEGERI_AFISARE) {
    r.trepte[k].forEach((t, i) => unObiect(t, { id: 's', nume: 's' }, `${unde}.trepte.${k}[${i}]`, true, P));
    if (r.alese[k] !== null && !ids(k).includes(r.alese[k])) P.push(`${unde}.alese.${k}: „${r.alese[k]}” nu e o treaptă (${ids(k).join(', ')})`);
  }
  for (const c of ['sub', 'peste']) {
    unObiect(r.pornire[c], { marime: 's', randuri: 's' }, `${unde}.pornire.${c}`, true, P);
    if (!P.length && (!ids('marime').includes(r.pornire[c].marime) || !ids('randuri').includes(r.pornire[c].randuri))) P.push(`${unde}.pornire.${c}: nu sunt trepte`);
  }
  if (!ids('tema').includes(r.pornire.tema)) P.push(`${unde}.pornire.tema: „${r.pornire.tema}” nu e o treaptă`);
  return P;
}

// 1.12: răspunsul lui `GET /server/memorie?rol=<id>` (memoria întreagă) și al lui `…&istoric=1` (istoricul)
function verificaMemorie(r, unde = 'memorie') {
  const P = [];
  unObiect(r, MEMORIE, unde, true, P);
  if (!P.length && r.contract !== VERSIUNE) P.push(`${unde}.contract: „${r.contract}” nu e „${VERSIUNE}”`);
  return P;
}
function verificaIstoricMemorie(r, unde = 'istoricMemorie') {
  const P = [];
  unObiect(r, ISTORIC_MEMORIE, unde, true, P);
  if (!P.length && r.contract !== VERSIUNE) P.push(`${unde}.contract: „${r.contract}” nu e „${VERSIUNE}”`);
  return P;
}

// 1.13: răspunsul lui `GET /server/memoria-organizatiei` și al lui `GET /server/dimineata`
function verificaMemorieOrganizatie(r, unde = 'memorieOrganizatie') {
  const P = [];
  unObiect(r, MEMORIE_ORGANIZATIE, unde, true, P);
  if (!P.length && r.contract !== VERSIUNE) P.push(`${unde}.contract: „${r.contract}” nu e „${VERSIUNE}”`);
  return P;
}
function verificaDimineata(r, unde = 'dimineata') {
  const P = [];
  unObiect(r, DIMINEATA, unde, true, P);
  if (P.length) return P;
  if (r.contract !== VERSIUNE) P.push(`${unde}.contract: „${r.contract}” nu e „${VERSIUNE}”`);
  unObiect(r.om, { id: 's', nume: 's' }, `${unde}.om`, true, P);
  return P;
}

function verificaEroare(r, unde = 'eroare') {
  const P = [];
  unObiect(r, { eroare: 'o' }, unde, true, P);
  if (P.length) return P;
  unObiect(r.eroare, { cod: CODURI, mesaj: 's', camp: 's?', actual: 'o?' }, `${unde}.eroare`, true, P);
  if (eHarta(r.eroare.actual)) P.push(...verificaElement(r.eroare.actual, `${unde}.eroare.actual`));
  if (r.eroare.actual && r.eroare.cod !== 'conflict') P.push(`${unde}.eroare: „actual” vine doar la conflict`);
  return P;
}

// Răspunsul unei operații reușite: elementul cerut, celelalte elemente schimbate și cheile celor dispărute.
function verificaRaspuns(nume, r, unde = `raspuns ${nume}`) {
  const op = OPERATII[nume];
  if (!op) return [`${unde}: „${nume}” nu e o operație a contractului`];
  const P = [];
  const inPlus = op.inPlus || {};
  unObiect(r, { element: op.faraElement ? 'o?' : 'o', atinse: '[o]', sterse: '[k]', ...Object.fromEntries(Object.entries(inPlus).map(([c, t]) => [c, t === 'e' ? 'o?' : t])) }, unde, true, P);
  if (P.length) return P;
  // 1.11: o operație pregătită nu e un element: răspunsul o are la `operatie`
  // 1.13: și rândurile de dimineață și „Țin de”, cu răspunsul lor la `raspuns`, respectiv `tinDe`
  if (op.faraElement) {
    if (r.element !== null) P.push(`${unde}.element: e null la „${nume}”`);
    if (op.inPlus && op.inPlus.operatie) unObiect(r.operatie, OPERATIE_FACUTA, `${unde}.operatie`, true, P);
    r.atinse.forEach((e, i) => P.push(...verificaElement(e, `${unde}.atinse[${i}]`)));
    return P;
  }
  P.push(...verificaElement(r.element, `${unde}.element`));
  if (![].concat(op.tip).includes(r.element.tip)) P.push(`${unde}.element: e „${r.element.tip}”, nu „${[].concat(op.tip).join('” sau „')}”`);
  r.atinse.forEach((e, i) => P.push(...verificaElement(e, `${unde}.atinse[${i}]`)));
  for (const [c, t] of Object.entries(inPlus)) if (t === 'e' && r[c] !== null) P.push(...verificaElement(r[c], `${unde}.${c}`));
  return P;
}

// Ce e greșit în intrarea unei operații: { cod, mesaj, camp } sau null. Un câmp necunoscut ori protejat e refuzat, nu
// ignorat cu un succes aparent: `interzis` când e un câmp al elementului pe care operația nu-l scrie, altfel `validare`.
function verificaIntrare(nume, intrare) {
  const op = OPERATII[nume];
  if (!op) return { cod: 'validare', mesaj: `„${nume}” nu e o operație a contractului.`, camp: 'operatie' };
  if (!eHarta(intrare)) return { cod: 'validare', mesaj: 'Intrarea unei operații e un obiect JSON.', camp: null };
  for (const [c, spec] of Object.entries(op.cere)) {
    const v = intrare[c];
    if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) return { cod: 'validare', mesaj: `Lipsește „${c}”.`, camp: c };
    if (!potrivit(v, spec)) return { cod: 'validare', mesaj: `„${c}” e ${cumE(spec)}.`, camp: c };
  }
  for (const [c, v] of Object.entries(intrare)) {
    if (c in op.cere) continue;
    if (!(c in op.poate)) {
      const alElementului = c in COMUNE || [].concat(op.tip).some((t) => c in (CAMPURI[t] || {}));
      return alElementului
        ? { cod: 'interzis', mesaj: `Câmpul „${c}” nu se scrie prin „${nume}”.`, camp: c }
        : { cod: 'validare', mesaj: `Câmp necunoscut: „${c}”.`, camp: c };
    }
    if (v !== null && !potrivit(v, op.poate[c])) return { cod: 'validare', mesaj: `„${c}” e ${cumE(op.poate[c])}.`, camp: c };
  }
  return null;
}

// Fișierul de exemple: un instantaneu complet, fiecare operație cu intrarea și răspunsul ei, câte o eroare pe cod.
function verificaExemple(ex) {
  const P = [];
  unObiect(ex, { contract: [VERSIUNE], instantaneu: 'o', operatii: 'o', erori: 'o', propuneri: 'o', procesLa: 'o', panou: 'o', afisare: 'o', operatiiPregatite: '[o]', memorie: 'o', istoricMemorie: 'o', memorieOrganizatie: 'o', dimineata: 'o' }, 'exemple', true, P);
  if (P.length) return P;
  // 1.13: memoria unei organizații, cu o noapte, o pagină cu note și o hotărâre; dimineața, cu o contrazicere
  P.push(...verificaMemorieOrganizatie(ex.memorieOrganizatie, 'exemple.memorieOrganizatie'));
  P.push(...verificaDimineata(ex.dimineata, 'exemple.dimineata'));
  if (!P.length && !ex.memorieOrganizatie.nopti.length) P.push('exemple.memorieOrganizatie: nicio noapte');
  if (!P.length && !ex.memorieOrganizatie.cunoastere.some((p) => p.note.length)) P.push('exemple.memorieOrganizatie: nicio pagină cu note');
  if (!P.length && !ex.memorieOrganizatie.hotarari.length) P.push('exemple.memorieOrganizatie: nicio hotărâre');
  if (!P.length && !ex.dimineata.deInchis.some((g) => g.randuri.some((r) => r.fel === 'contrazicere'))) P.push('exemple.dimineata: nicio contrazicere');
  if (!P.length && !(ex.operatii['observatie.alege'] && ex.operatii['observatie.alege'].raspuns.element.campuri.alegere)) P.push('exemple.operatii.observatie.alege: observația nu e închisă cu o alegere');
  // 1.12: memoria unui agent, cu cel puțin o notă cu drum și o noapte
  P.push(...verificaMemorie(ex.memorie, 'exemple.memorie'));
  P.push(...verificaIstoricMemorie(ex.istoricMemorie, 'exemple.istoricMemorie'));
  if (!P.length && !ex.memorie.nopti.length) P.push('exemple.memorie: nicio noapte');
  if (!P.length && !ex.memorie.peDeRost.some((n) => n.drum.length)) P.push('exemple.memorie: nicio notă pe de rost cu drum');
  // 1.11: lista dintr-un loc personal (instantaneul din exemple e al unei organizații, deci null acolo)
  ex.operatiiPregatite.forEach((x, i) => unObiect(x, OPERATIE_PREGATITA, `exemple.operatiiPregatite[${i}]`, true, P));
  if (!ex.operatiiPregatite.length) P.push('exemple.operatiiPregatite: nicio operație');
  P.push(...verificaInstantaneu(ex.instantaneu, 'exemple.instantaneu'));
  P.push(...verificaPanou(ex.panou, 'exemple.panou'));
  P.push(...verificaAfisare(ex.afisare, 'exemple.afisare'));
  P.push(...verificaPropuneri(ex.propuneri, 'exemple.propuneri'));
  if (!ex.propuneri.propuneri.length) P.push('exemple.propuneri: nicio propunere');
  P.push(...verificaProcesLa(ex.procesLa, 'exemple.procesLa'));
  const tipuri = new Set((ex.instantaneu.elemente || []).map((e) => e.tip));
  for (const t of TIPURI) if (!tipuri.has(t)) P.push(`exemple.instantaneu: niciun element de tipul „${t}”`);
  for (const nume of Object.keys(OPERATII)) {
    const o = ex.operatii[nume];
    if (!eHarta(o)) { P.push(`exemple.operatii: lipsește „${nume}”`); continue; }
    unObiect(o, { intrare: 'o', raspuns: 'o' }, `exemple.operatii.${nume}`, true, P);
    const gresit = verificaIntrare(nume, o.intrare);
    if (gresit) P.push(`exemple.operatii.${nume}.intrare: ${gresit.mesaj}`);
    if (eHarta(o.raspuns)) P.push(...verificaRaspuns(nume, o.raspuns, `exemple.operatii.${nume}.raspuns`));
  }
  for (const nume of Object.keys(ex.operatii)) if (!OPERATII[nume]) P.push(`exemple.operatii: „${nume}” nu e o operație a contractului`);
  for (const cod of CODURI) {
    if (!eHarta(ex.erori[cod])) { P.push(`exemple.erori: lipsește „${cod}”`); continue; }
    P.push(...verificaEroare(ex.erori[cod], `exemple.erori.${cod}`));
    if (ex.erori[cod].eroare && ex.erori[cod].eroare.cod !== cod) P.push(`exemple.erori.${cod}: codul e „${ex.erori[cod].eroare.cod}”`);
  }
  if (ex.erori.conflict && ex.erori.conflict.eroare && !ex.erori.conflict.eroare.actual) P.push('exemple.erori.conflict: lipsește „actual”, starea de acum a elementului');
  return P;
}

// 1.20: sesiunile de Jurnal ale organizației, `GET /contract/sesiuni-jurnal`.
function verificaSesiuniJurnal(r, unde = 'sesiuniJurnal') {
  const P = [];
  unObiect(r, SESIUNI_JURNAL, unde, true, P);
  if (!P.length && r.contract !== VERSIUNE) P.push(`${unde}.contract: „${r.contract}” nu e „${VERSIUNE}”`);
  return P;
}

module.exports = {
  IESIRI_SESIUNE, SESIUNI_JURNAL, verificaSesiuniJurnal,
  VERSIUNE, compatibil, GESTURI, RULARE, REZULTATE_RULARE, SCHIMBARE, INSTALARE, NIVEL, PRIMA_PAGINA, VEDERE_PROCES, APLICATII_OM, GRUPURI, FELURI_NEPOTRIVIRE, TIPURI, CODURI, VEDERI, STARI, COMUNE, CAMPURI, PARTI, OPERATII, FELURI_DE_LUCRU, DECLANSATOARE, STARI_TASK_DESCHISE, PRIORITATI, FELURI_OBSERVATIE, URMARI,
  verificaElement, verificaInstantaneu, verificaRaspuns, verificaEroare, verificaIntrare, verificaExemple, verificaPropuneri, verificaProcesLa, PROPUNERE, PROCES_LA,
  PANOU, verificaPanou, STARI_AFIRMATIE, STARI_PAS_MINIM, STARI_UNEALTA, FELURI_GRUP,
  AFISARE, ALEGERI_AFISARE, verificaAfisare,
  OPERATIE_PREGATITA, OPERATIE_FACUTA,
  MEMORIE, ISTORIC_MEMORIE, verificaMemorie, verificaIstoricMemorie, T_MEMORIE, PROVENIENTE_NOTA, PARTI_MEMORIE, MISCARI_NOTA,
  MEMORIE_ORGANIZATIE, DIMINEATA, verificaMemorieOrganizatie, verificaDimineata, CE_ORGANIZATIE, FELURI_RAND,
};

if (require.main === module) {
  const probleme = verificaExemple(JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'exemple.json'), 'utf8')));
  if (probleme.length) { console.error(`${probleme.join('\n')}\nExemplele nu respectă contractul.`); process.exit(1); }
  console.log('Contractul și exemplele se potrivesc.');
}
