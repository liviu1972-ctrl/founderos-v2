// Contractul founderOS pentru interfețe, versiunea 1.31: forma datelor dintre program și orice interfață, vizuală sau nu.
// E sursa de adevăr. Regulile și operațiile, pe limba omului: README.md. Exemple complete: exemple.json.
// Cheile sunt fără diacritice; textele de afișat vin gata scrise, în limba organizației (`loc.limba`).
// Aceeași formă, ca date pe care programul le rulează fără compilator: verifica.js. Testul le ține la fel.

export type VersiuneContract = '1.31';
/** 1.16: gesturile pe lucrul pregătit (lista din `nucleu/pregatite.js`, citită de pagină la `GET /contract/gesturi`). */
export type Gest = 'pastreaza' | 'corecteaza' | 'scoate' | 'nu-acum' | 'nu-e-cazul' | 'facut' | 'bagheta' | 'in-chat' | 'razgandire';
/** ^[a-z0-9][a-z0-9-]{0,63}$: numele fișierului sau al folderului; stabil, nu depinde de titlu. */
export type Id = string;
/** ISO 8601, UTC: '2026-11-12T09:30:00Z'. */
export type Moment = string;
/** O dată calendaristică, AAAA-LL-ZZ. */
export type Zi = string;
/** Un actor: `om:<id>`, `rol:<id>` (un rol al locului) sau `asistent:<om>` (asistentul personal al omului). */
export type RefActor = string;
/** Cheia unui element, unică în instantaneu: `<tip>:<id>`. */
export type Cheie = string;

// ---------- Elementul ----------

/** Numele canonice din metodologie. Nu există coduri de nivel. 1.19: `obiect` (metodologia 1.4, §3a). */
export type TipElement = 'organizatie' | 'divizie' | 'macroproces' | 'proces' | 'subproces' | 'activitate' | 'caz' | 'strategie' | 'proiect' | 'etapa' | 'livrabil' | 'task' | 'observatie' | 'rol' | 'obiect';

/** Forma comună a oricărui element. `S` sunt stările tipului (null la tipurile fără stare), `C` câmpurile lui proprii. */
export interface ElementDe<T extends TipElement, S extends string | null, C> {
  tip: T;
  cheie: Cheie;                                   // `<tip>:<id>`
  id: string;                                     // compus la subproces, activitate, etapă și livrabil: `<proces sau proiect>/<nume>`
  titlu: string;                                  // gata de afișat
  parinte: Cheie | null;                          // un element din același instantaneu, sau null; nimic nu e obligatoriu
  stare: S;
  responsabil: RefActor | null;                   // se găsește în `Instantaneu.actori`
  divizie: Id | null;                             // a elementului sau moștenită de la procesul ori proiectul lui; divizia e câmp, nu părinte
  versiune: number | null;                        // în 1.1: taskul, proiectul, livrabilul și observația; null la rest
  cale: string | null;                            // fișierul elementului, relativ la loc, cu „/”
  campuri: C;
}

// ---------- Câmpurile, pe tip ----------

export interface CampuriOrganizatie {
  fel: 'personal' | 'organizatie';                // spațiul personal al unui om are aceeași formă ca o organizație
  limba: string;
  promisiune: PromisiuneDeValoare | null;         // 1.19: din `promisiune.md`; null în locul personal și când lipsește
  goluri: Gol[];                                  // 1.19: obiectele pe care nu le face nimeni, dublurile, promisiunea lipsă („de lămurit”)
}

/** 1.19 (metodologia 1.4, §3): promisiunea de valoare a organizației, cu matricea ei, pe profiluri de client. */
export interface PromisiuneDeValoare {
  promisiunea: string | null;                     // rezultatul pe care îl obține clientul, în una sau două propoziții
  responsabil: RefActor | null;                   // cel scris; altfel responsabilul organizației, socotit
  revizuire: string | null;                       // lunar | trimestrial | semestrial | anual, ca la strategie
  profiluri: ProfilClient[];
  text: string;                                   // corpul fișierului, Markdown; '' când nu e
  cale: string;                                   // 'promisiune.md'
}
/** 1.19: un profil de client: cui ne adresăm, nevoia, produsul, unicitatea, beneficiul. */
export interface ProfilClient {
  cui: string | null;
  nevoia: string | null;
  produsul: string | null;
  unicitatea: string | null;
  beneficiul: string | null;
}

/** 1.19 (metodologia 1.4, §3a): un obiect al organizației. Părintele e organizația; `responsabil` e socotit: al
 *  procesului care îl face (primul), altfel al organizației. */
export interface CampuriObiect {
  alteNume: string[];                             // cum îi mai spun oamenii și sistemele
  text: string;                                   // ce înseamnă (corpul fișierului), Markdown
  stari: StareObiect[];
  unde: string | null;                            // unde se ține: sistemul de lucru, un dosar
  repere: string[];                               // căi din loc: politica comercială, standardul
  fac: FolosireObiect[];                          // activitățile care îl au la rezultat, în ordinea proceselor
  primesc: FolosireObiect[];                      // activitățile care îl au la intrare
}
export interface StareObiect {
  id: Id;
  titlu: string;
  criteriu: string | null;                        // după ce ajunge obiectul în starea aceasta
}
export interface FolosireObiect {
  activitate: Cheie;
  stare: Id | null;                               // starea cu care iese sau intră, când e scrisă și cunoscută
}
/** 1.19: un obiect numit de intrarea sau rezultatul unei activități. */
export interface ObiectInStare {
  obiect: string;                                 // id-ul obiectului; la unul nescris, numele scris
  cheie: Cheie | null;                            // `obiect:<id>`; null la un obiect nescris (apare la goluri)
  stare: string | null;                           // id-ul stării; la una necunoscută, cum e scrisă
  text: string;                                   // gata de arătat: „Ofertă (ciornă)”
}

export interface CampuriDivizie {
}

export interface CampuriMacroproces {
  cod: string | null;                             // eticheta din metodologie, de pildă 'MP01'
  scop: string;
  flux: FluxDeValoare | null;                     // 1.23: ordinea scrisă a proceselor (`procese:` în fișierul macroprocesului); null fără ea
}

/** 1.23 (13 dec., macheta s): fluxul unui macroproces, în ordinea scrisă de om, verificat de program (`nucleu/flux.js`). */
export interface FluxDeValoare {
  procese: Cheie[];                               // procesele din listă, în ordinea ei (doar cele care există)
  deoparte: Cheie[];                              // procesele macroprocesului care nu sunt în listă („Nu e în lista fluxului”)
  predari: PredareFlux[];                         // între doi vecini din listă, doar când rezultatul primului e intrarea următorului
  nepotriviri: NepotrivireFlux[];                 // unde lista și modelul spun altceva; „de lămurit”, nu opresc nimic
}
export interface PredareFlux {
  de: Cheie;                                      // procesul care predă (rezultatul ultimei lui activități)
  la: Cheie;                                      // procesul care pornește din el (intrarea primei lui activități)
  obiect: ObiectInStare;                          // obiectul, în starea lui („Ofertă (acceptată)”)
  titlu: string;                                  // numele obiectului, de pus pe săgeată („Ofertă”)
}
export type FelNepotrivireFlux = 'paralel' | 'ordine' | 'nu-se-leaga' | 'nepreluat' | 'trimitere-inapoi' | 'lipsa-din-lista' | 'alt-macroproces' | 'de-doua-ori' | 'necunoscut';
export interface NepotrivireFlux {
  proces: Cheie | null;                           // procesul la care stă semnul „!”; null la un id din listă care nu e proces
  fel: FelNepotrivireFlux;
  text: string;                                   // gata de arătat, pentru om
}

export type FelDeclansator = 'om' | 'timp' | 'email';
export interface Declansator {
  fel: FelDeclansator;
  text: string;                                   // gata scris: „pornit de om”, „lunar, în zi lucrătoare”, „la email de la …”
  cand: string | null;                            // 1.8: ora ca fereastră, gata scrisă: „în fiecare dimineață, între 7 și 9”; null la pornit de om
  cadenta: string | null;                         // la timp: zilnic | saptamanal | lunar | la-N-zile
  fereastra: string | null;                       // la timp: zi-lucratoare | noaptea | oricand
  ore: string | null;                             // la timp, opțional: intervalul de ore al procesului („7-9”)
  ziua: number | null;                            // la timp, lunar, opțional: ziua fixă din lună (1–28)
  deLa: string | null;                            // la email: adresa expeditorului
  subiectContine: string | null;
  verificaLa: string | null;                      // la email: '4h', '1d'
  casuta: string | null;
}

export type StareProces = 'activ' | 'pauza' | 'proba';
export interface CampuriProces {
  rezultat: string | null;
  declansator: Declansator;
  gazda: string | null;                           // doar la declanșator automat: 'organizatie' sau id-ul unui om
  sistemDeLucru: SistemDeLucru;                   // 1.4: unde se lucrează cazurile procesului (§7)
  grup: 'founderos' | null;                       // 1.4: 'founderos' la un proces despre program; atunci părintele e organizația
  cazuriDeschise: number | null;                  // 1.4: în baza, câte cazuri sunt deschise; la alt sistem null (legătura care citește: tranșa B)
  cazuri: CazuriProces;                           // 1.26: cazurile procesului din founderOS, din toate (și cele închise demult)
  dinAfara: DinAfara[];                          // 1.5: cei din afară pe care îi așteaptă procesul (clientul, furnizorul)
  sfarsituri: Sfarsit[];                          // 1.5: sfârșiturile numite: cel cu rezultat și ieșirile fără rezultat
  faze: Faza[];                                   // 1.5: grupuri de activități principale, la rând, cu nume („Descoperire”)
  goluri: Gol[];                                  // 1.5: ce nu spune modelul, calculat de program (docs/diagrama-procesului.md, punctul 4)
  benzi: Id[];                                    // 1.27: ordinea benzilor rolurilor pe diagramă, de sus în jos; rolurile care lipsesc vin după, în ordinea în care apar
  declansatoare: Pornire[];                       // 1.29: prin ce poate porni, fiecare cu cel care îl pornește; poate fi goală
  proceseChemate: ProcesChemat[];                 // 1.30: procesele chemate de aici, al căror rezultat e așteptat; poate fi goală
  ultimulRezultat: RezultatAutomat | null;        // 1.8: la un proces cu declanșator automat, rezultatul ultimului caz (§8); altfel null
  urmatoareaRulare: Zi | null;                    // 1.8: în locul personal, ziua rulării următoare, din calendarul ceasului; altfel null
}

/** 1.8: rezultatul ultimului caz al unui proces cu declanșator automat: ce face singur un agent (§8, §13). */
export interface RezultatAutomat {
  la: Moment;                                     // începutul ultimei rulări (ora exactă se arată doar aici), altfel ultima scriere a taskului
  rezultat: RezultatRulare | null;                // al rulării; fără rulare, din starea taskului
  rezumat: string | null;                         // rezultatul pe un rând: explicația taskului, altfel ultima contribuție sau rândul rulării
  text: string | null;                            // rezultatul întreg (Markdown): pagina din folderul cazului (`<proces>.md`), altfel ce s-a scris în task
  agenda: Intalnire[];                            // rândurile din text care încep cu o oră (agenda zilei, la procesul de dimineață)
  task: Cheie | null;                             // taskul ultimului caz
  propuse: TaskPropus[];                          // taskurile propuse: partea „## Taskuri propuse” a paginii (sau `materiale` „task-propus” ale unei contribuții); din 1.16, și cele amânate din cazurile de dinainte (cel mult 14 zile), care au revenit
  alegeri: AlegereGest[];                         // 1.16: alegerile omului la propunerile procesului, ultimele 14 zile, cel mult 20, cele mai noi întâi
}
/** 1.8: o propunere de task; „Păstrează” o face task personal (1.16: `propus.pastreaza`; `task.creeaza` cu cheia `creare` rămâne valid). */
export interface TaskPropus {
  titlu: string;                                  // 1.16: valorile sunt cele de acum, după corectarea pe loc sau bagheta
  nota: string | null;                            // ce urmează după titlu în rândul propunerii (grupul, de ce)
  ziLucru: Zi | null;
  durataMin: number | null;
  unde: string | null;                            // 1.25: locul muncii, scris de agent: „Personal” sau numele unei organizații a omului (1.26: rândul `→ <loc>: <pentru ce>`)
  creare: string;                                 // cheia de creare: aceeași păstrare, reluată, nu face al doilea task
  pastrat: Cheie | null;                          // taskul făcut din ea, dacă a fost păstrată (1.26: oriunde ar fi; locul, în `pastratIn`)
  lasat: PropunereLasata | null;                  // 1.14: lăsată fără task de om (`propus.lasa`), sau null; un „Nu acum” care a revenit e null
  propus0: PropusInitial | null;                  // 1.16: ce scrisese agentul, doar când s-a schimbat ceva
  schimbatPrin: 'om' | 'bagheta' | null;          // 1.16: prin ce s-a schimbat ultima oară
  amanat: Amanare | null;                         // 1.16: a revenit după „Nu acum”
  pentruCe: string | null;                        // 1.26: la o organizație, munca ei pentru care e taskul, scrisă de agent („comanda Brutăria Sud”); altfel null
  destinatie: Destinatie | null;                  // 1.26: locul corectat de om (`propus.schimba`, câmpul `destinatie`); null: nu l-a corectat
  dinOficiu: Destinatie | null;                   // 1.26: locul ales de program, în locul personal (alegerea arhitectului 16.9); în organizație, null
  pastratIn: PastratIn | null;                    // 1.26: unde a ajuns taskul, din alegerile de pe taskul rulării; null cât nu e păstrată
}
/** 1.26: unde se face un task propus sau mutat. Cel mult una din `caz`, `cazNou`, `proiect`; fără niciuna, într-o
 *  organizație, e task liber. `livrabil` doar cu `proiect`. În locul personal, doar `{ loc: 'personal' }`. */
export interface Destinatie {
  loc: 'personal' | Id;                           // „personal” sau id-ul unei organizații a omului (din `GET /server/destinatii`)
  caz: Id | null;                                 // un caz deschis al organizației
  cazNou: CazNouDestinatie | null;                // un caz nou, fără ștafetă, deschis odată cu taskul
  proiect: Id | null;
  livrabil: Id | null;
}
/** 1.26: cazul nou al unei destinații: procesul (fără activități sau, cu `inAfara`, ținut în alt sistem) și titlul. */
export interface CazNouDestinatie {
  proces: Id;
  titlu: string;
  inAfara: boolean;
}
/** 1.26: unde a ajuns taskul unei propuneri: `loc` („personal” sau id-ul organizației), taskul de acolo și titlurile
 *  scrise la păstrare (ca să se citească și fără organizație). `dorit`: organizația voită, care nu era pe calculator
 *  (taskul e atunci în locul personal). `mutat`: taskul a ajuns acolo prin mutare (`task.muta`). */
export interface PastratIn {
  loc: 'personal' | Id;
  task: Id;
  nume: string | null;                            // numele organizației; null în locul personal
  caz: Id | null;
  cazTitlu: string | null;
  proces: Id | null;
  procesTitlu: string | null;
  proiect: Id | null;
  proiectTitlu: string | null;
  livrabil: Id | null;
  cazNou: boolean;                                // cazul s-a deschis odată cu taskul
  mutat: boolean;
  dorit: LocDorit | null;
}
/** 1.26: organizația în care omul voia taskul, care nu era pe acest calculator: numele ei și „pentru ce”. */
export interface LocDorit {
  unde: string;
  pentruCe: string | null;
}
/** 1.26: unde s-a mutat un task personal: organizația și taskul nou de acolo. */
export interface MutatIn {
  loc: Id;
  task: Id;
}
/** 1.14: o propunere lăsată fără task: „Am făcut deja” (`facut`) sau „Nu e cazul” (`nu-e-cazul`), și când.
 *  1.16: și „Nu acum” (`nu-acum`, până la `pana`); `motiv`, „de ce”-ul lui „Nu e cazul”. */
export interface PropunereLasata {
  alegere: 'facut' | 'nu-e-cazul' | 'nu-acum';
  la: Moment;
  motiv: string | null;
  pana: Zi | null;
}
/** 1.16: valorile scrise de agent în rândul propunerii, înainte de orice schimbare. */
export interface PropusInitial {
  titlu: string;
  ziLucru: Zi | null;
  durataMin: number | null;
}
/** 1.16: o propunere amânată („Nu acum”) care a revenit: când s-a amânat și până când. */
export interface Amanare {
  la: Moment;
  pana: Zi;
}
/** 1.16: o alegere a omului pe un lucru pregătit; `text` e gata scris („Păstrat, mutat de joi pe vineri”). */
export interface AlegereGest {
  la: Moment;
  de: RefActor;
  gest: Gest;
  tinta: string;                                  // cheia lucrului (`propus:t-…/2`); 1.17, la proiect: a proiectului sau a părții (`livrabil:<p>/<l>`, `task:<id>`)
  titlu: string;                                  // titlul lucrului, cum l-a scris agentul
  text: string;
  motiv: string | null;
  rand: string | null;                            // rândul omului, la baghetă
}
/** 1.17: cine a pregătit un proiect (`asistent:<om>` sau `rol:<id>`), când și din ce (`chat`). */
export interface Pregatire {
  de: RefActor;
  la: Moment;
  din: string;
}
/** 1.8: o întâlnire din agenda zilei. */
export interface Intalnire {
  ora: string;                                    // „10:00” sau „10:00–10:30”
  titlu: string;
}

/** 1.29: prin ce poate porni procesul, cu cel care îl pornește; `declansator` rămâne felul (om, timp, email). */
export interface Pornire {
  id: Id;
  titlu: string;                                  // „Chestionar completat”
  cine: Id | null;                                // un rol sau cineva din afară; null: nespus
  dinAfara: boolean;
}

/** 1.29: ce pleacă la cineva din afară, de la o activitate sau, ca gest mic, de pe ieșirea unei decizii. Programul îl
 *  arată și îl amintește; nu trimite nimic. */
export interface Trimitere {
  cui: Id | null;                                 // id din `dinAfara` al procesului
  ce: string | null;                              // gata de arătat: „Mesaj de refuz”, „Mostre”
  obiect: ObiectInStare | null;                   // când se trimite un obiect al organizației
}

/** 1.30: un proces chemat: există și singur, cu responsabilul și cazurile lui. Cazul de aici așteaptă, deschis, iar când cel de
 *  acolo se încheie cu rezultat, ștafeta continuă singură la `apoi`, la `sfarsit` sau la activitatea următoare. */
export interface ProcesChemat {
  id: Id;                                         // id-ul chemării, unic în procesul de aici; de obicei, al procesului chemat
  proces: Cheie | null;                           // null când nu e în instantaneu
  titlu: string;
  responsabil: RefActor | null;                   // cine răspunde de procesul chemat
  sistem: SistemDeLucru | null;                   // când se lucrează în alt sistem: acolo nu se deschide caz, îl urmărește un task de aici
  dupa: Cheie | null;                             // activitatea principală după care se cheamă; null: de pe ieșirea unei decizii
  cand: string | null;                            // condiția, în cuvinte; null: de fiecare dată
  eticheta: string | null;                        // textul scurt de pe săgeată
  apoi: Cheie | null;                             // activitatea la care se întoarce; null: cea următoare
  sfarsit: Id | null;                             // sfârșitul la care se încheie cazul de aici la întoarcere
  trimite: Trimitere | null;                      // ce primește cineva din afară de la procesul chemat
}

/** 1.30: un proces chemat de un caz. */
export interface Chemare {
  id: Id;                                         // chemarea din `proceseChemate`
  proces: Id;
  titlu: string;
  caz: string | null;                             // cazul deschis acolo; null: în alt sistem de lucru sau nu s-a putut deschide
  stare: 'asteapta' | 'venit' | 'fara-rezultat';
  task: Cheie | null;                             // taskul de aici: urmărirea (alt sistem) sau hotărârea (fără rezultat)
  continua: Continuare | null;                    // unde se lucrează, când nu are caz aici
  hotarare: HotarareChemare | null;               // cât taskul de hotărâre e deschis: ce are de ales omul
}
export interface HotarareChemare {
  intrebare: string;
  iesiri: string[];                               // una se dă la `task.incheie`, în `iesire`
}

/** 1.5: cineva din afara organizației, numit la proces (`din_afara`); poate lua o decizie sau poate fi așteptat. */
export interface DinAfara {
  id: Id;
  titlu: string;
}

/** 1.5: un sfârșit al procesului. Cu `proces`, cazul se încheie aici și se deschide unul în procesul acela. */
export interface Sfarsit {
  id: Id;
  titlu: string;                                  // „Contract semnat”, „Client pierdut”
  fel: 'rezultat' | 'fara-rezultat';
  proces: Cheie | null;                           // trimiterea la alt proces, când procesul e în instantaneu
}

/** 1.5: o fază: activități principale la rând, cu nume. Numele „fază”; „etapă” e a proiectului. */
export interface Faza {
  id: Id;
  titlu: string;
  activitati: Cheie[];                            // în ordinea procesului
}

/** 1.5: un gol al modelului. „opreste”: oprește lucrul unui caz; „lamurit”: de lămurit, la cerere. */
/** 1.6: `nesigur`, ce a scris agentul ghicind (`nesigur` în fișierele procesului), cu întrebarea lui; pe diagramă, tot „?”. */
export type GravGol = 'opreste' | 'lamurit' | 'nesigur';
export interface Gol {
  grav: GravGol;
  element: Cheie | null;                          // activitatea, subprocesul, rolul sau procesul la care stă
  parte: 'decizie' | 'rol' | 'obiect' | null;     // partea elementului: decizia activității, rolul; 1.19: un obiect
  intrebare: string;                              // o singură întrebare, în cuvinte obișnuite
}

/** 1.4: sistemul de lucru al unui proces, la treapta „știe unde”. La baza: { id: 'baza', nume: 'Zona de lucru', adresa: null }. */
export interface SistemDeLucru {
  id: Id;                                         // 'baza' sau id-ul declarat în loc.yaml, la sisteme_de_lucru
  nume: string;                                   // de afișat: „MiniCRM”
  adresa: string | null;                          // unde se deschid cazurile procesului (pipeline-ul lui), dacă s-a spus
}

export interface CampuriSubproces {
  cand: string | null;                            // condiția, în cuvinte; programul nu o evaluează
  dupa: Cheie | null;                             // activitatea după care poate urma
  apoi: Cheie | null;                             // 1.3: după ultima lui activitate, ștafeta continuă de la această activitate a procesului; null: de după `dupa`
  sfarsit: Id | null;                             // 1.29: sfârșitul la care se încheie cazul după ultima lui activitate; atunci `apoi` e null
  rezultat: string | null;                        // 1.5: rezultatul lui intermediar; responsabilul (un rol) e în `responsabil`
  eticheta: string | null;                        // 1.5: textul scurt de pe săgeată
}

export type FelDeLucru = 'manual' | 'asistat' | 'autonom';
export interface CampuriActivitate {
  rol: Id | null;                                 // același rol e și `responsabil`, ca `rol:<id>`
  felDeLucru: FelDeLucru;
  intrare: string | null;                         // gata scris; 1.19: cu obiectele numite întâi („Lead (calificat)”)
  rezultat: string | null;
  pasi: string[];                                 // devin checklistul taskului; pot lipsi
  procedura: string;                              // instrucțiunile pe larg, Markdown; '' când nu sunt
  unelte: string[];                               // la autonom: acțiunile permise
  citesteDinAfara: boolean;
  termenZile: number | null;
  asteapta: Id | null;                            // 1.5: pe cine din afară așteaptă (id din `dinAfara` al procesului)
  decizie: Decizie | null;                        // 1.5: decizia de la sfârșitul activității
  pasiProcedurii: PasProcedura[];                 // 1.5: procedura împărțită pe pași („### 1. …”), cu numărul pasului
  intrari: ObiectInStare[];                       // 1.19: obiectele pe care le primește, în stările lor
  rezultate: ObiectInStare[];                     // 1.19: obiectele pe care le predă
  criteriuPredare: string | null;                 // 1.19: când îl poate prelua rolul următor
  trimite: Trimitere | null;                      // 1.29: ce primește cineva din afară de la ea
}

/** 1.5: decizia unei activități. Programul nu evaluează condiții: cine închide taskul alege ieșirea (`task.incheie`, `iesire`). */
export interface Decizie {
  intrebare: string | null;
  ia: Id | null;                                  // un rol sau cineva din afară; null: rolul activității
  iaDinAfara: boolean;
  criteriu: string | null;                        // 1.19: după ce se alege (metodologia 1.4, §3)
  iesiri: Iesire[];
}

/** 1.5: o ieșire: mai departe, la un subproces, la un sfârșit sau la alt proces; 1.28: sau la altă decizie, una după alta. */
export interface Iesire {
  eticheta: string;
  duce: 'mai-departe' | 'subproces' | 'sfarsit' | 'proces' | 'decizie' | 'cheama' | null;   // null: scrisă greșit (apare la goluri)
  subproces: Cheie | null;
  sfarsit: Id | null;
  proces: Cheie | null;
  decizie: Decizie | null;                        // 1.28: la `duce: decizie`, decizia următoare, întreagă; cine închide taskul alege drumul („da › nu”)
  trimite: Trimitere | null;                      // 1.29: gestul mic al ieșirii; îl face cine închide taskul
  cheama: Id | null;                              // 1.30: la `duce: cheama`, id-ul din `proceseChemate`
}

/** 1.5: partea din procedură a unui pas. */
export interface PasProcedura {
  numar: number;
  titlu: string;
  text: string;
}

export type StareCaz = 'deschis' | 'inchis' | 'anulat';
export interface CampuriCaz {
  proces: Id;
  declansator: FelDeclansator;
  pornitPrin: Id | null;                          // 1.29: declanșatorul ales la deschidere (id din `declansatoare` ale procesului)
  deschisDe: RefActor | 'sistem';
  deschisLa: Moment;
  inchisLa: Moment | null;
  rezultat: string | null;                        // la un caz anulat, explicația
  subprocese: Id[];                               // subprocesele aplicate în acest caz
  taskuri: Cheie[];                               // taskurile cazului aflate în instantaneu, în ordinea în care au apărut
  context: string;
  fisiere: FisierCaz[];                           // 1.2: fișierele din folderul cazului (oferta, fișa de producție)
  sfarsit: Id | null;                             // 1.5: sfârșitul procesului la care a ajuns
  trimisIn: string | null;                        // 1.5: id-ul cazului deschis în alt proces la sfârșit
  dinCaz: string | null;                          // 1.5: id-ul cazului din care a fost trimis aici
  chemate: Chemare[];                             // 1.30: procesele chemate din el, în ordine; cât unul e „asteapta”, cazul stă deschis, fără task
  chematDin: string | null;                       // 1.30: id-ul cazului care l-a chemat și îi așteaptă rezultatul
  continuaIn: Continuare | null;                  // 1.6: procesul din alt sistem de lucru în care continuă (acolo nu e caz founderOS)
  inAfara: InAfara | null;                        // 1.26: lucrat aici, în afara sistemului echipei în care stă procesul; altfel null
  sfarsitAles: SfarsitAles | null;                // 1.26: sfârșitul ales la o decizie, care așteaptă să se închidă celelalte taskuri; altfel null
  faraStafeta: boolean;                           // 1.26: socotit: niciun task al cazului nu e al unei activității; îl închide omul. Pe ecran, doar „caz”
}
/** 1.26: un caz lucrat în founderOS, deși procesul lui stă în alt sistem de lucru, și răspunsul responsabilului procesului. */
export interface InAfara {
  sistem: Id;                                     // id-ul sistemului de lucru (`sisteme_de_lucru` din loc.yaml)
  nume: string;                                   // numele lui, gata de arătat („MiniCRM”)
  raspuns: 'trecut' | 'ramane' | null;            // „L-am trecut în <sistem>”, „Rămâne aici”; null: fără răspuns (în `vederi.inAfara`)
  adresa: string | null;                          // la „trecut”: adresa cazului din sistem, dacă a dat-o
  la: Moment | null;
  de: RefActor | null;
}
/** 1.26: sfârșitul ales la o decizie cât cazul mai avea alte taskuri deschise; îl închide ultimul dintre ele. */
export interface SfarsitAles {
  id: Id | null;                                  // sfârșitul procesului; null la o trimitere directă în alt proces
  rezultat: string | null;
  trimite: Id | null;                             // procesul în care se trimite cazul la închidere
}
/** 1.26: câte cazuri are procesul în founderOS. */
export interface CazuriProces {
  deschise: number;
  inchise: number;                                // doar cele închise, fără cele anulate
}
/** 1.6: unde continuă un caz trimis la un proces din alt sistem de lucru: procesul, sistemul și adresa de acum. */
export interface Continuare {
  proces: Cheie | null;                           // null când procesul nu mai e în model
  titlu: string;
  sistem: string | null;
  adresa: string | null;
}

/** 1.2: un fișier din folderul unui caz. `text` vine doar la fișierele text mici (.md, .txt, .csv, .json, .yaml, cel mult 64 KB). */
export interface FisierCaz {
  cale: string;                                   // relativ la loc, cu „/”
  nume: string;
  marime: number;                                 // în octeți
  text: string | null;
}

/** 1.15: elementele strategiei din metodologia 1.3, §7; starea și responsabilul stau pe element, ca la proiect. */
export type StareStrategie = 'activa' | 'pauza' | 'incheiata';
export type Revizuire = 'lunar' | 'trimestrial' | 'semestrial' | 'anual';
export interface CampuriStrategie {
  descriere: string;                              // textul corpului din afara „Direcția” și „De ce”
  directia: string;                               // 1.15: ce alege organizația să facă și ce nu face; gol, nescrisă
  deCe: string;                                   // 1.15: presupunerile și analizele; gol, nescris
  obiectiv: string | null;                        // 1.15: ce se urmărește
  masura: string | null;                          // 1.15: indicatorul
  tinta: string | null;                           // 1.15: valoarea de atins
  orizont: string | null;                         // 1.15: data, AAAA-LL-ZZ
  revizuire: Revizuire | null;                    // 1.15: cât de des se reia
}

export type StareProiect = 'propus' | 'activ' | 'incheiat' | 'oprit';
export interface CampuriProiect {
  obiectiv: string;
  inceput: Zi | null;
  conditiiFinalizare: string | null;
  inchisLa: Moment | null;
  decizie: string | null;                         // hotărârea de finalizare sau de oprire; doar la un proiect închis
  inlocuiri: Inlocuire[];                         // 1.3
  termen: Zi | null;                              // 1.17: termenul promis
  pregatit: Pregatire | null;                     // 1.17: pregătit de un agent (lucrul pregătit); null la unul făcut de om sau din formular
  din: string | null;                             // 1.17: vorbele omului din care a pornit (la unul pregătit), întocmai
  revine: Zi | null;                              // 1.17: „Nu acum”: ziua în care revine; până atunci nu e în „Activitatea mea”
  lasat: PropunereLasata | null;                  // 1.17: „Nu e cazul” (proiectul e oprit), cu motivul
  razgandire: boolean;                            // 1.17: „Mă răzgândesc” mai merge (după pornire, cât nimic n-a fost lucrat)
  alegeri: AlegereGest[];                         // 1.17: alegerile omului pe proiect și pe părțile lui, cele mai noi întâi
}

/** 1.3: schimbarea unui om, înlocuită la unirea a două calculatoare (pachetul 22): același câmp, schimbat de doi oameni
 * înainte să sincronizeze; a rămas varianta mai nouă. Apare la „Te așteaptă” al lui `pentru` până o vede (`inlocuire.vazuta`). */
export interface Inlocuire {
  id: string;
  la: Moment;
  camp: string;                                   // numele câmpului, gata de afișat („termenul”)
  valoare: string;                                // valoarea celui înlocuit, pe scurt
  pentru: RefActor | null;                        // omul a cărui schimbare a fost înlocuită
  inlocuitDe: RefActor | null;                    // omul a cărui schimbare a rămas
  vazuta: Moment | null;
  text: string;                                   // gata scris, pentru cel înlocuit
}

export interface CampuriEtapa {
}

/** 1.17: `propus`, doar într-un proiect pregătit, până la „Pornește proiectul”; scos din propunere, `anulat`. */
export type StareLivrabil = 'de_facut' | 'in_lucru' | 'de_acceptat' | 'acceptat' | 'anulat' | 'propus';
export interface CampuriLivrabil {
  termen: Zi | null;
  criteriiAcceptare: string | null;
  pasi: string[];
  text: string;                                   // textul liber al livrabilului, Markdown
  inlocuiri: Inlocuire[];                         // 1.3
}

// Taskul păstrează contractul lui (`task-v1`, venit din v1), întreg. Câmpurile comune (id, titlu, stare, responsabil,
// versiune, cale) stau o singură dată, în forma comună; restul e aici.
/** 1.17: `propus`, doar într-un proiect pregătit, până la „Pornește proiectul” (nu e deschisă: nu intră în nicio vedere
 *  de lucru); scos din propunere, `anulata` cu explicația „Scos din propunere.”. */
export type StareTask = 'de_facut' | 'in_lucru' | 'asteapta' | 'de_verificat' | 'incheiata' | 'anulata' | 'propus';
export type Prioritate = 'normala' | 'ridicata' | 'urgenta';
export interface ListaPasi {
  id: string;
  titlu: string;
}
/** Un pas din checklist. `executant` gol înseamnă responsabilul taskului. */
export interface Pas {
  id: string;
  lista: string;
  text: string;
  executant: RefActor | null;
  gata: boolean;
  bifatDe: RefActor | 'sistem' | null;
  bifatLa: Moment | null;
  zi: Zi | null;
  promovat: string | null;
}
export interface Comentariu {
  id: string;
  la: Moment;
  de: RefActor | 'sistem';
  text: string;
  mentiuni: RefActor[];
}
/** Ce a adus cineva într-un task: un rezultat, o ciornă, o verificare. */
export interface Contributie {
  id: string;
  la: Moment;
  actor: RefActor | 'sistem';
  executie: { client: string; sesiune: string | null; agent: string | null };
  dovada: string;
  rezumat: string;
  stare: 'gata' | 'partiala' | 'blocata';
  pas: string | null;
  materiale: unknown[];
  amprentaCerere: string;
}
/** Un rând din istoricul taskului. `ce` e gata scris. */
export interface Eveniment {
  la: Moment;
  de: RefActor | 'sistem';
  tip: string;                                    // creare, campuri, stare, responsabil, pas, comentariu, contributie, incheiere, redeschidere, suprapunere, propus (1.14)
  ce: string;
  client: string | null;
  sesiune?: string;
  rol?: string;
  propus?: string;                                // 1.14, la „propus”: cheia propunerii lăsate
  alegere?: 'facut' | 'nu-e-cazul' | null;        // 1.14, la „propus”: alegerea; null, anulată
}
export interface CampuriTask {
  contract: 'task-v1';
  caz: string | null;                             // id-ul cazului; cu el, `activitate` (id-ul din proces)
  activitate: Id | null;
  proiect: Id | null;                             // id-ul proiectului; cu el, `livrabil` (id-ul din proiect)
  livrabil: Id | null;
  felDeLucru: 'autonom' | 'om';                   // dedus: autonom când responsabilul e un rol, altfel al omului (manual sau asistat)
  participanti: RefActor[];
  solicitant: RefActor | null;
  continua: RefActor | null;
  continuaMotiv: string | null;
  inceput: Zi | null;
  ziLucru: Zi | null;
  termen: Zi | null;
  durataMin: number | null;
  prioritate: Prioritate;
  fel: string | null;
  motiv: string | null;                           // la starea 'asteapta': ce se așteaptă
  verificator: RefActor | null;
  rezultat: 'reusita' | 'nereusita' | null;       // doar la 'incheiata'
  explicatie: string | null;
  criteriu: string | null;
  cerinte: string[];
  cerere: unknown;
  blocataDe: string | null;
  ordine: number | null;
  recurenta: unknown;
  liste: ListaPasi[];
  pasi: Pas[];
  legaturi: object[];
  contributii: Contributie[];
  verificari: object[];
  predare: unknown;
  actiuni: object[];
  comentarii: Comentariu[];
  cos: { la: Moment; de: RefActor } | null;
  creataDe: RefActor | 'sistem';
  creataLa: Moment;
  creataPrin: { canal: string; client: string | null; sesiune: string | null; rol: string | null } | null;
  creare: string | null;                          // cheia creării: aceeași cheie, reluată, întoarce același task
  actualizata: Moment;
  modificataDe: RefActor | 'sistem';
  istoric: Eveniment[];
  descriere: string;
  editataInAfara: boolean;                        // fișierul a fost schimbat de mână, pe lângă operații
  inlocuiri: Inlocuire[];                         // 1.3: din istoric (evenimentele „suprapunere” cu `inlocuire`)
  mutatIn: MutatIn | null;                        // 1.26: taskul personal mutat într-o organizație (`task.muta`), cu taskul nou de acolo; altfel null
}

export type StareObservatie = 'noua' | 'analizata' | 'de_discutat' | 'inchisa';
export type FelObservatie = 'problema' | 'blocaj' | 'neconformitate' | 'oportunitate';
export type Urmare = 'ajustare' | 'task' | 'proiect' | 'strategie' | 'nimic';
export interface CampuriObservatie {
  subiect: string | null;                         // 1.4 (17 nov.): subiectul dat la scriere; e și titlul elementului (altfel titlul e începutul textului)
  de: RefActor | 'sistem' | null;                 // cine a scris-o
  semnatura: string | null;                       // 1.22: numele asistentului care a scris-o („Tudor”), și pe calculatorul celorlalți membri
  despre: Cheie | null;                           // cheia elementului despre care e: proces, activitate, caz, proiect sau livrabil; poate să nu fie în instantaneu
  fel: FelObservatie;
  urmare: Urmare | null;                          // la închidere: ce a ieșit din ea
  legatura: string | null;                        // id-ul taskului sau al proiectului născut din ea
  la: Moment | null;
  analizataDe: RefActor | 'sistem' | null;
  analizataLa: Moment | null;
  inchisaDe: RefActor | 'sistem' | null;
  inchisaLa: Moment | null;
  text: string;
  inlocuiri: Inlocuire[];                         // 1.3
  lamurire: string | null;                        // 1.4: lămurirea scrisă la închidere (ieșirea „o lămurire”, urmarea „nimic”)
  // 1.13 (memoria organizației §4, §9): două vorbe diferite, scrise de somn ca să se închidă cu un cuvânt
  vorbe: Vorba[];                                 // ce a spus fiecare om; altfel listă goală
  alegeri: string[];                              // 2–6 alegeri scurte („rămâne ce a spus Luciana”); altfel listă goală
  recomandare: string | null;                     // una din alegeri, doar când memoria o sprijină
  motiv: string | null;                           // motivul recomandării, într-un rând
  alegere: string | null;                         // alegerea de la închidere (`observatie.alege`)
  sesiuneJurnal: string | null;                   // 1.18 (în locul lui `sedinta`): sesiunea de Jurnal în care s-a hotărât (id-ul urmei ei)
  seOcupa: RefActor[];                            // cine se ocupă: cel mai apropiat responsabil, socotit, cu oamenii lui (`om:<id>`); la una închisă, nimeni
  pregatire: PregatireSesiune | null;             // 1.20: pregătirea sesiunii de Jurnal, a asistentului de sistem; null când nu e
}
/** 1.20: cele patru ieșiri ale unei observații în sesiunea de Jurnal, cu numele din aplicație (urmarea lor: nimic, task,
 *  proiect, ajustare). */
export type IesireSesiune = 'lamurire' | 'task' | 'proiect' | 'model';
/** 1.20 (metodologia 1.4, §9, „pregătirea”): ce a pregătit asistentul de sistem la o observație de discutat, cu
 *  `jurnal.js pregateste`. Nu hotărăște nimic: omul alege ieșirea în sesiunea de Jurnal. */
export interface PregatireSesiune {
  de: RefActor | null;                            // cine a pregătit-o (asistentul de sistem, `rol:<id>`)
  la: Moment | null;
  gasit: string[];                                // ce a găsit, câte un rând (cel mult 8)
  ce: Partial<Record<IesireSesiune, string>>;     // ce s-ar întâmpla în model la fiecare ieșire; doar cele spuse
  propune: IesireSesiune | null;                  // ieșirea propusă, sau null („nu propune nimic”)
  motiv: string | null;                           // de ce o propune, într-un rând
  task: { titlu: string; responsabil: RefActor | null } | null;   // taskul de la ieșirea „task”, dacă l-a pregătit
  proiect: { titlu: string | null; strategie: string | null } | null;    // 1.22: proiectul de la ieșirea „proiect” (strategia, id-ul ei)
}
/** 1.13: o vorbă dintr-o observație cu două vorbe diferite. */
export interface Vorba {
  om: RefActor;                                   // `om:<id>`
  nume: string;                                   // numele omului, din `membri.yaml`
  text: string;                                   // vorbele lui, cum le-a găsit somnul
}

/** Mandatul agentului unui rol: îndrumare pentru model, nu o restricție tehnică. */
export interface Mandat {
  faceSingur: string[];
  intreabaOmul: string[];
  nuFace: string[];
}
export type StareRol = 'pornit' | 'pregatit';
export interface CampuriRol {
  personaj: string | null;                        // numele cu care e chemat asistentul; null: fără personaj (la asistentul de sistem, se spune „asistentul de sistem”)
  raspundeLa: string[];                           // 1.31: celelalte nume la care vine asistentul (`raspunde_la` din fișă); poate fi goală
  gen: 'feminin' | 'masculin' | null;             // 1.11 (22 nov.): genul personajului, `gen:` din fișă; null: nespus (interfața îl ghicește din prenume)
  imagine: string | null;                         // 1.11 (22 nov.): fața agentului, adresa relativă a pozei de lângă fișă (`/server/poza/<rol>?v=<ștampila>`); null: fără poză (interfața arată litera)
  functie: string | null;
  seOcupaDe: string | null;
  titular: Id | null;                            // omul care ocupă rolul (la mai mulți, primul); același om e și `responsabil`, ca `om:<id>`
  titulari: Id[];                                 // 1.4 (17 nov.): toți oamenii care ocupă rolul, în ordinea din fișă; `titular` e primul
  pachet: string | null;                          // 1.4 (17 nov.): pachetul din care vine rolul, `<id>@<versiune>`; null: rol scris în organizație
  areAgent: boolean;                              // false: rol doar al omului
  mandat: Mandat;
  text: string;                                   // 1.2: textul fișei, fără antet (Markdown): responsabilitățile, cum lucrează
  unelte: string[];                               // 1.8: uneltele cerute de fișă (`unelte`)
  onboarding: 'de-facut' | 'incheiat' | null;     // 1.8: din fișă; null: rolul n-are onboarding
  onboardingPasi: PasOnboarding[] | null;         // 1.8: la asistentul din locul personal, pașii minimului din lista lui de confirmări; altfel null
  caiet: Caiet;                                   // 1.8: notele caietului agentului
  cost: CostAgent | null;                         // 1.8: costul lunii în curs; null doar într-o propunere de model
  memorie: MemorieRezumat | null;                 // 1.12: rezumatul memoriei agentului; null la un rol fără agent și într-o propunere de model
  modelRulare: ModelRulare | null;                // 1.21: pe ce model rulează singur agentul; null la un rol fără agent
  gazda: Id | null;                               // 1.22 (10 dec., fără versiune nouă): gazda agentului, `gazda:` din fișă: pe calculatorul ei rulează ce cere calculator din activitățile agentului (restul, pe ceasul organizației); null: organizația (administratorul agenților), un rol fără agent și orice rol din locul personal
}

/** 1.21 (hotărârea lui Liviu, 1 dec.: „la fiecare agent modelul”): modelul rulărilor fără om ale agentului, ales în ordine:
 *  `model:` din fișa agentului (`fisa`), `model` din loc.yaml sau `modele.ieftin` (`organizatie`), „cel ieftin” al
 *  programului (`program`). Un proces își poate alege totuși modelul lui. Se schimbă spunându-i agentului sau în fișă. */
export interface ModelRulare {
  model: string;                                  // aliasul platformei: `sonnet`, `opus`, `haiku`
  nume: string;                                   // pentru om: „Sonnet”, „Opus”, „Haiku” (sau aliasul, când nu e unul cunoscut)
  din: 'fisa' | 'organizatie' | 'program';
}

// ---------- 1.12: memoria agentului (memoria-agentilor.md §9) ----------
// La rol, doar rezumatul; memoria întreagă se citește la cerere, cu `GET /server/memorie?rol=<id>` (`MemorieAgent`), iar
// istoricul caietului cu `GET /server/memorie?rol=<id>&istoric=1&cauta=<cuvinte>` (`IstoricMemorieAgent`). Doar citire:
// interfața nu scrie nimic în memorie. Marginile vin din program (`nucleu/trepte.js`); zilele sunt AAAA-LL-ZZ.

export type TreaptaMemorie = 'mica' | 'medie' | 'mare';
/** Proveniența unei note (§4): spus de om, verificat în sursă, dedus de model. */
export type ProvenientaNota = 'om' | 'sursa' | 'dedus';
/** Unde stă nota acum: pe de rost, într-o temă, în preferințele omului, în profilul lui („Aflat în lucru”), în istoric;
 *  `necunoscut`: o notă din notele somnului care nu mai e nicăieri în memorie. */
export type ParteMemorie = 'pe-de-rost' | 'tema' | 'preferinta' | 'profil' | 'istoric' | 'necunoscut';
/** O mișcare a notei, din notele somnului (`memorie/somn/<data>.md`). */
export type MiscareNota = 'adaugat' | 'intarit' | 'inlocuit' | 'inlocuita' | 'urcat' | 'coborat' | 'retras' | 'contopit' | 'contopita';

export interface MemorieRezumat {
  treapta: TreaptaMemorie;                        // din fișă (`memorie:`), „medie” fără rând
  margini: MarginiMemorie;                        // ale treptei
  peDeRost: number;                               // note pe de rost
  teme: number;                                   // teme cu note
  noteInTeme: number;
  noteleZilei: number;                            // rânduri în `caiet.md`, de așezat la noapte
  istoric: number;                                // note în istoricul caietului
  despre: DespreRezumat;
  carti: number;
  cartiVechi: number;                             // verificarea a trecut de termen
  semne: number;
  deReverificat: number;                          // note și semne „de reverificat”
  somn: SomnRezumat;
  copie: boolean | null;                          // locul are depozit la distanță; false: memoria stă doar pe acest calculator; null: fără Git
}
export interface MarginiMemorie {
  peDeRost: number;
  teme: number;
}
export interface DespreRezumat {
  fel: 'profil' | 'organizatie';                  // în locul personal, profilul omului; într-o organizație, `organizatia.md`
  peScurt: boolean;                               // profil: are extrasul
  preferinte: number;                             // profil
  aflat: number;                                  // profil: „Aflat în lucru”
  randuri: number;                                // organizație
}
export interface SomnRezumat {
  ultima: Zi | null;                              // ultima noapte în care somnul locului a mers (și „nimic nou” e somn făcut)
  noptiFara: number | null;                       // nopți trecute de atunci fără somn; null: nu s-a făcut niciodată
  ultimaNoapte: NoapteAdusa | null;               // ce a adus ultimul somn agentului
}
export interface NoapteAdusa {
  data: Zi;
  noi: number;
  schimbari: number;
}

/** O notă, cum o arată pagina: textul, cele trei semne (proveniența, întăririle, ziua) și, desfăcută, de unde vine și
 *  drumul ei. Numele (`n-…`) e doar pentru verificare. */
export interface NotaMemorie {
  nume: string | null;                            // null: o notă scrisă fără coadă
  text: string;
  data: Zi;                                       // ziua aflării
  sursa: string;
  provenienta: ProvenientaNota | null;
  intariri: number;                               // din câte discuții a reieșit (1: o singură dată)
  ultima: Zi;                                     // ultima întărire
  panaLa: Zi | null;
  carti: string[];                                // `<carte>#<titlu>`
  deReverificat: boolean;
  dinCitit: boolean;                              // scoasă din conținut citit (un email, un document)
  parte: ParteMemorie;
  tema: string | null;                            // tema caietului (la pe de rost, tema din care vine); la profil, fișierul
  deUnde: DeUndeNota;
  drum: PasDrum[];                                // noaptea și ce s-a întâmplat, pe limba omului
  inlocuieste: NotaVeche[];
  iesita: IesitaNota | null;                      // doar în istoric
}
export interface DeUndeNota {
  discutia: DiscutiaNotei | null;                 // din capul conversației; fără fișier, ziua și atât
  vorbe: string | null;                           // vorbele omului, unde somnul le-a găsit în mesajele lui
}
export interface DiscutiaNotei {
  titlu: string | null;
  zi: Zi | null;
  om: Id | null;                                  // omul conversației, din antetul ei
}
export interface PasDrum {
  la: Zi;                                         // ziua somnului (noaptea spre ea)
  fel: MiscareNota;
  text: string;                                   // gata de afișat
}
export interface NotaVeche {
  nume: string;
  text: string;
  provenienta: ProvenientaNota | null;
  data: Zi | null;
}
export interface IesitaNota {
  fel: MiscareNota | null;
  la: Zi | null;
  inlocuitaDe: string | null;                     // numele notei care a luat-o locul
}
export interface NoapteMemorie {
  data: Zi;
  miscari: MiscareNoapte[];
}
export interface MiscareNoapte {
  fel: MiscareNota[];                             // „înlocuit” și „urcat” pe același rând
  nota: NotaMemorie;
}
export interface TemaMemorie {
  tema: string;
  note: NotaMemorie[];
}
export interface DespreMemorie {
  fel: 'profil' | 'organizatie';
  peScurt: string | null;                         // extrasul din profil
  preferinte: NotaMemorie[];
  faraForma: PreferintaFaraForma[];               // preferințe scrise fără forma notei, cum sunt
  aflat: NotaMemorie[];                           // „Aflat în lucru” din profil
  randuri: RandOrganizatie[];                     // `organizatia.md`
}
export interface PreferintaFaraForma {
  titlu: string | null;
  text: string;
}
export interface RandOrganizatie {
  text: string;
  data: Zi | null;                                // un rând fără dată se arată fără dată
  sectiune: string | null;
}
export interface CarteMemorie {
  carte: Id;
  titlu: string;
  putere: 'obliga' | 'sfatuieste' | 'descrie';
  dinPachet: boolean | null;                      // null: rolul n-are pachet
  seVerifica: string;                             // lunar, trimestrial, anual, niciodata
  verificatLa: Zi | null;
  formaDin: Zi | null;
  veche: boolean;
  deReverificat: number;                          // semne de reverificat pe ea
}
export interface SemnMemorie {
  carte: Id;
  titluCarte: string;
  loc: string;                                    // titlul din carte
  text: string;                                   // la ce îl folosește locul
  intariri: number;
  ultima: Zi | null;
  deReverificat: boolean;
}
export interface NuNePriveste {
  carte: Id;
  titluCarte: string;
  loc: string | null;
  text: string;
}
export interface IstoricMemorie {
  total: number;
  gasite: number;
  note: NotaMemorie[];                            // cel mult 200, ieșite mai de curând întâi
  cauta: string;
}

export interface MemorieAgent {
  contract: VersiuneContract;
  rol: Id;
  rezumat: MemorieRezumat;
  nopti: NoapteMemorie[];                         // cele mai noi întâi (cel mult 10)
  peDeRost: NotaMemorie[];
  teme: TemaMemorie[];
  despre: DespreMemorie;
  carti: CarteMemorie[];
  semne: SemnMemorie[];
  nuNePrivesc: NuNePriveste[];
}

export interface IstoricMemorieAgent {
  contract: VersiuneContract;
  rol: Id;
  istoric: IstoricMemorie;
}

/** 1.8: caietul agentului. Notele se numără și se datează doar unde au titluri cu dată (§19, 66); altfel `numar` e
 *  null, iar `note` sunt ultimele titluri. */
export interface Caiet {
  numar: number | null;
  note: NotaCaiet[];                              // cele mai noi întâi (cel mult 5)
}
export interface NotaCaiet {
  titlu: string;
  data: Zi | null;
}
/** 1.8: costul lunii în curs al agentului unui rol: rulările lui și sesiunile din pagină, fără discuțiile din chat. */
export interface CostAgent {
  luna: string;                                   // AAAA-LL
  total: number | null;                           // în dolari; null când niciun rând nu are costul știut
  faraCost: number;                               // rânduri al căror cost nu se știe
  rulari: CostParte;
  sesiuni: CostParte;
}
export interface CostParte {
  numar: number;
  cost: number | null;
}
/** 1.8: un pas al onboardingului asistentului, cât îl țin fișierele lui. */
export interface PasOnboarding {
  titlu: string;
  facut: boolean;
}

// ---------- Elementele, pe tip ----------

export type Organizatie = ElementDe<'organizatie', null, CampuriOrganizatie>;
export type Divizie = ElementDe<'divizie', null, CampuriDivizie>;
export type Macroproces = ElementDe<'macroproces', null, CampuriMacroproces>;
export type Proces = ElementDe<'proces', StareProces, CampuriProces>;
export type Subproces = ElementDe<'subproces', null, CampuriSubproces>;
export type Activitate = ElementDe<'activitate', null, CampuriActivitate>;
export type Caz = ElementDe<'caz', StareCaz, CampuriCaz>;
export type Strategie = ElementDe<'strategie', StareStrategie, CampuriStrategie>;
export type Proiect = ElementDe<'proiect', StareProiect, CampuriProiect>;
export type Etapa = ElementDe<'etapa', null, CampuriEtapa>;
export type Livrabil = ElementDe<'livrabil', StareLivrabil, CampuriLivrabil>;
export type Task = ElementDe<'task', StareTask, CampuriTask>;
export type Observatie = ElementDe<'observatie', StareObservatie, CampuriObservatie>;
export type Rol = ElementDe<'rol', StareRol, CampuriRol>;
export type Obiect = ElementDe<'obiect', null, CampuriObiect>;

/** Un singur fel de element, pentru toate nivelurile: se deosebesc după `tip`. */
export type Element = Organizatie | Divizie | Macroproces | Proces | Subproces | Activitate | Caz | Strategie | Proiect | Etapa | Livrabil | Task | Observatie | Rol | Obiect;

// ---------- Instantaneul ----------

/** Numele de afișat al unui actor. `al` e omul unui asistent personal. */
export interface Actor {
  ref: RefActor;
  tip: 'om' | 'rol' | 'asistent';
  id: string;
  nume: string;
  titlu: string | null;
  al: string | null;
}

/** Fiecare vedere e lista cheilor rădăcinilor ei, în ordinea de afișat; de la ele se coboară prin `parinte`. */
export interface Vederi {
  operational: Cheie[];                           // Sistemul Operațional: macroprocesele, apoi procesele fără macroproces
  crestere: Cheie[];                              // Sistemul de Creștere: strategiile, apoi proiectele fără strategie
  jurnal: Cheie[];                                // Jurnalul Operațional: observațiile, cele mai noi întâi
  roluri: Cheie[];                                // Roluri și agenți: rolurile pornite, apoi cele pregătite
  taskurileMele: Cheie[];                         // taskurile deschise ale omului de la calculator
  /** 1.4: doar ce ține de conducere (§13), în ordinea în care cer o hotărâre: observațiile de analizat, livrabilele de
   * acceptat în proiectele omului, taskurile lui din afara cazurilor (și ale proceselor despre founderOS), livrabilele
   * lui deschise, proiectele lui. Nimic din cazurile organizației. 1.26: și taskurile lui din cazurile fără ștafetă. */
  activitateaMea: Cheie[];
  /** 1.26: grupa „Lucrate în afara <sistem>” a responsabilului procesului: cazurile deschise lucrate în afara
   * sistemului, fără răspuns (`inAfara.raspuns` null), ale proceselor de care răspunde omul; cele mai vechi întâi. */
  inAfara: Cheie[];
}

/** 1.4: o schimbare a Sistemului Operațional, din istoricul Git (ca raportul lunar). */
export interface SchimbareModel {
  la: Moment;
  cine: string;                                   // actorul unei operații a interfeței, „ceasul (<proces>)” sau omul care a comis
  cum: 'interfață' | 'rulare autonomă' | 'sesiune';
  autonom: boolean;                               // schimbarea a făcut-o o rulare autonomă
  elemente: Cheie[];                              // procesele, activitățile, macroprocesele atinse (unul șters poate lipsi din instantaneu)
  noi: Cheie[];                                   // 1.5: cele al căror fișier a apărut în această schimbare („nou” pe diagramă)
  subiect: string;                               // subiectul commitului
  commit: string;                                 // primele 7 caractere
}

/** 1.2: o rulare autonomă a agentului unui rol (`memorie/rulari/`). */
export type RezultatRulare = 'reusita' | 'esuata' | 'sarita' | 'blocata' | 'asteapta' | 'recuperata';
export interface Rulare {
  la: Moment;                                     // începutul rulării
  proces: Id;
  activitate: Id | null;                          // la ștafetă: activitatea taskului
  rol: Id | null;                                 // rolul activității rulate
  rezultat: RezultatRulare;
  task: Cheie | null;                             // taskul rulării, unde e tot rezultatul
  cost: number | null;                            // în dolari, cât a spus Claude Code
  rezumat: string | null;
}

/** 1.4 (17 nov.): agentul personal al omului de la calculator (al omului, nu al organizației), din locul lui
 *  personal. Ajută pe ce e al omului: un task fără rol, o observație, „Activitatea mea”; sesiunea din pagină îl
 *  pornește cu `rol`. */
export interface AgentPersonal {
  rol: string;                                    // `personal-asistent`; în `om.agentiPersonali` (1.24), orice `personal-…` pornit (`personal-coach`)
  personaj: string;                               // numele din fișa lui („Janice Rand”)
  functie: string;                                // „Asistent personal”
  imagine: string | null;                         // 1.21: fața lui (`/server/poza/personal-asistent?v=…`), și în organizație; null fără poză
}

/** 1.7: aplicația în care lucrează omul de la calculator (`aplicatie:` în `membri.yaml`, §7): `founderos` (membrii,
 *  implicit) sau `zona-de-lucru` (lucrează doar cazurile, în Zona de lucru: fără comutator și fără trimiteri spre
 *  founderOS). */
export type AplicatieOm = 'founderos' | 'zona-de-lucru';

export interface Instantaneu {
  contract: VersiuneContract;
  la: Moment;
  loc: { id: string; nume: string; fel: 'personal' | 'organizatie'; limba: string; repetitie: boolean; proba: boolean; nivel: NivelLoc }; // 1.8: nivelul, socotit
  om: { id: string; nume: string; primaPagina: 'cerere' | 'placi'; vedereProces: 'lista' | 'diagrama'; agentPersonal: AgentPersonal | null; agentiPersonali: AgentPersonal[]; aplicatie: AplicatieOm }; // 1.4: vederea primei pagini; 1.5: a paginii unui proces; din `personal\setari.yaml`; 1.7: aplicația omului, din `membri.yaml`; 1.24: toți agenții personali porniți, asistentul întâi
  elemente: Element[];
  actori: Actor[];
  vederi: Vederi;
  rulari: Rulare[];                               // 1.2: rulările autonome din aceeași fereastră de zile, cele mai noi întâi
  schimbari: SchimbareModel[];                    // 1.4: ce s-a schimbat în Sistemul Operațional, în aceeași fereastră de zile, cele mai noi întâi
  instalare: Instalare | null;                    // 1.8: în locul personal, verificarea instalării nivelului (§22); altfel null
  operatiiPregatite: OperatiePregatita[] | null;  // 1.11: în locul personal, operațiile conectorilor omului care așteaptă acordul lui; altfel null
  memorieOrganizatie: MemorieOrganizatieRezumat | null; // 1.13: într-o organizație, rezumatul memoriei ei; în locul personal, null
  dimineata: DimineataRezumat | null;             // 1.13: rândurile omului de la calculator, numărate; null: omul nu e membru aici
  erori: { cale: string; mesaj: string }[];
}

// ---------- 1.13: memoria organizației (docs/memoria-organizatiei.md §12) ----------

/** Rezumatul memoriei unei organizații, în instantaneu. Memoria întreagă: `GET /server/memoria-organizatiei`. */
export interface MemorieOrganizatieRezumat {
  responsabil: RefActor | null;                   // responsabilul organizației (`om:<id>`), socotit: el schimbă regulamentul
  regulament: RegulamentRezumat;
  hotarari: HotarariRezumat;
  cunoastere: CunoastereRezumat;
  standarde: StandardeRezumat;
  somn: SomnOrganizatie;
}
export interface RegulamentRezumat {
  reguli: number;                                 // rândurile de listă din `reguli.md`
  caractere: number;
  peste: boolean;                                 // trece de o pagină (4.500): la pornire se încarcă tăiat
  schimbatLa: Zi | null;                          // ultima schimbare, din Git; null fără depozit
  schimbatDe: Id | null;                          // omul, când numele din Git e al unui membru
}
export interface HotarariRezumat {
  numar: number;
  valabile: number;                               // fără cele înlocuite sau retrase
  ultima: HotarareUltima | null;
}
export interface HotarareUltima {
  data: Zi | null;
  de: RefActor | null;
}
export interface CunoastereRezumat {
  pagini: number;
  note: number;                                   // faptele de pe pagini
  vechi: number;                                  // pagini cu termenul de verificare trecut
}
export interface StandardeRezumat {
  procese: number;                                // procesele organizației (fără cele despre founderOS)
  cuStandard: number;                             // cele care au `standard.md`
  schimbatLa: Zi | null;                          // ultima schimbare a unui standard, din Git
}
export interface SomnOrganizatie {
  ultima: Zi | null;                              // ultima noapte în care somnul locului a mers
  noptiFara: number | null;
  ultimaNoapte: NoapteOrganizatie | null;         // ce a pus ultima noapte în memoria organizației
}
export interface NoapteOrganizatie {
  data: Zi;
  fapte: number;                                  // fapte noi pe paginile cunoașterii
  schimbari: number;                              // alte mișcări ale faptelor (întărite, înlocuite, retrase)
  hotarari: number;
  observatii: number;                             // și vorbele diferite
  note: number;                                   // notele discuțiilor scrise de somn
}

/** Memoria întreagă a organizației, `GET /server/memoria-organizatiei`. Doar citire. */
export interface MemorieOrganizatie {
  contract: VersiuneContract;
  rezumat: MemorieOrganizatieRezumat;
  nopti: NoapteMemorieOrganizatie[];              // cele mai noi întâi (cel mult 10)
  regulament: Regulament;
  hotarari: Hotarare[];                           // cele mai noi întâi
  cunoastere: PaginaCunoastere[];
  standarde: StandardProces[];
}
export interface NoapteMemorieOrganizatie {
  data: Zi;
  miscari: MiscareOrganizatie[];
}
export type CeOrganizatie = 'fapt' | 'hotarare' | 'observatie' | 'nota-discutiei';
export interface MiscareOrganizatie {
  fel: string[];                                  // adaugat, intarit, inlocuit, retras, hotarare, observatie, contrazicere, nota
  ce: CeOrganizatie;
  text: string;                                   // textul scris de somn
  subiect: string | null;                         // la vorbele diferite, subiectul lor
  pagina: Id | null;                              // la un fapt, subiectul paginii
  hotarare: string | null;                        // id-ul hotărârii
  observatie: string | null;                      // id-ul observației
  cale: string | null;                            // la nota discuției, calea ei
  nota: NotaOrganizatie | null;                   // la un fapt, nota de acum
}
export interface Regulament {
  reguli: number;
  caractere: number;
  peste: boolean;
  schimbatLa: Zi | null;
  schimbatDe: Id | null;
  text: string | null;                            // `reguli.md` întocmai (null: nu există); se arată cum e scris
}
export interface Hotarare {
  id: string;                                     // numele fișierului din `memorie/decizii/`, fără `.md`
  titlu: string;
  data: Zi | null;
  hotaratDe: RefActor | null;
  numeOm: string | null;
  vorbe: string | null;                           // vorbele omului, de sub „Vorbele”
  ceASchimbat: string | null;
  discutia: DiscutiaNotei | null;
  inlocuieste: string | null;                     // hotărârea pe care a înlocuit-o
  inlocuitaDe: string | null;
  retrasa: string | null;
}
export interface PaginaCunoastere {
  subiect: Id;
  titlu: string;
  proprietar: RefActor | null;                    // `rol:<id>` sau `om:<id>`
  numeProprietar: string | null;                  // omul (la un rol, titularul lui)
  seVerifica: string | null;                      // lunar, trimestrial, …
  verificatLa: Zi | null;
  verificatDe: RefActor | null;                   // la „E tot așa” spus de proprietar
  termen: Zi | null;                              // până când trebuia verificată
  veche: boolean;
  numarNote: number;
  ultima: Zi | null;                              // ultima zi atinsă de o notă
  note: NotaOrganizatie[];
}
/** O notă de pe o pagină a cunoașterii: forma notei agentului, cu omul care a spus-o și pagina ei. */
export interface NotaOrganizatie {
  nume: string | null;
  text: string;
  data: Zi;
  sursa: string;
  provenienta: ProvenientaNota | null;
  intariri: number;
  ultima: Zi;
  deReverificat: boolean;
  parte: ParteMemorie;                            // „tema” (pe pagină), „istoric” sau „necunoscut”
  deUnde: DeUndeNota;
  drum: PasDrum[];
  inlocuieste: NotaVeche[];
  iesita: IesitaNota | null;
  om: Id | null;                                  // omul care a spus-o (din discuție sau din sursă), dacă e membru
  numeOm: string | null;
  pagina: Id | null;
  panaLa?: Zi | null;
  carti?: string[];
  dinCitit?: boolean;
  tema?: string | null;
}
export interface StandardProces {
  proces: Id;
  titlu: string;
  areStandard: boolean;                           // are `operational/procese/<id>/standard.md`
  reguli: number;                                 // rândurile de listă din standard
  responsabil: RefActor | null;                   // cel mai apropiat responsabil al procesului
  numeResponsabil: string | null;
  schimbatLa: Zi | null;                          // din Git
}

// ---------- 1.13: rândurile de dimineață (§1, principiul 8; §3, §6, §7, §9) ----------

export interface DimineataRezumat {
  deInchis: number | null;                        // de închis cu un cuvânt, de azi (în locul personal, null)
  deAflat: number | null;                         // de aflat, de azi
  adunate: number | null;                         // din zilele trecute, într-un rând adunat
  tinDe: number | null;                           // în locul personal: lucrurile care țin de organizații, nehotărâte
}
/** `GET /server/dimineata`: într-o organizație, rândurile omului din ea; în locul personal, și „Țin de”. */
export interface Dimineata {
  contract: VersiuneContract;
  om: { id: Id; nume: string };
  zi: Zi;
  deInchis: GrupDimineata[];                      // pe subiect, contrazicerile întâi
  deAflat: RandDimineata[];
  adunate: AdunatDimineata[];                     // cele din zilele trecute, câte un rând pe organizație
  tinDe: TinDeLista | null;
  n: DimineataNumar;
}
export interface DimineataNumar {
  deInchis: number;
  deAflat: number;
  adunate: number;
  tinDe: number;
}
export type FelRandDimineata = 'contrazicere' | 'regulament-si-hotarare' | 'note-care-se-contrazic' | 'pagina-negasita' | 'pagina-veche' | 'nota-de-reverificat' | 'observatie-veche' | 'regulament-lung' | 'pornire-peste-margine' | 'observatie-inchisa' | 'de-anuntat';
/** Un rând de dimineață, în forma lui `consolidare.js dimineata --json` (fără comenzile de chat). Se închide cu
 *  `dimineata.raspunde`, cu `cheie` și una din `alegeri`. */
export interface RandDimineata {
  cheie: string;                                  // `<organizație>:<cheia locală>`
  cheieLocala: string;
  fel: FelRandDimineata;
  felul: 'de-inchis' | 'de-aflat';
  organizatie: Id;
  numeOrganizatie: string;
  subiect: string;                                // `observatie:<id>`, `pagina:<subiect>`, `regulamentul`…
  titlu: string | null;
  text: string;
  detaliu: string | null;
  din: Zi | null;
  nou: boolean;                                   // de azi (altfel, în rândul adunat)
  alegeri: string[];                              // contrazicerea: ale observației; pagina veche, nota: „E tot așa”, „Nu mai e așa”; restul: „am văzut”
  recomandare: string | null;
  motiv: string | null;
  // după fel
  observatie?: string;                            // contrazicere, observatie-inchisa, observatie-veche, regulament-…
  vorbe?: { om: Id; nume: string; text: string }[]; // contrazicere
  pagina?: Id;                                    // pagina-veche, pagina-negasita
  titluPagina?: string;
  proprietar?: RefActor | null;
  termen?: Zi | null;
  nota?: string;                                  // nota-de-reverificat
  textNota?: string;
  unde?: { fel: string; parte: string; rol?: Id };
  alegere?: string | null;                        // observatie-inchisa
  urmare?: string | null;
  zile?: number;                                  // observatie-veche
}
export interface GrupDimineata {
  organizatie: Id;
  numeOrganizatie: string;
  subiect: string;
  titlu: string;
  randuri: RandDimineata[];
}
export interface AdunatDimineata {
  organizatie: Id;
  numeOrganizatie: string;
  n: number;
  text: string;                                   // „3 lucruri din Delta așteaptă un cuvânt de la tine, din zilele trecute”
  chei: string[];
  randuri: RandDimineata[];
}
/** „Țin de <organizație>” (§3): în locul personal, ce a aflat somnul omului despre organizațiile lui. */
export interface TinDeLista {
  organizatii: TinDeOrganizatie[];
  nehotarate: number;
}
export interface TinDeOrganizatie {
  id: Id;
  nume: string;
  peCalculator: boolean;                          // organizația e pe acest calculator (altfel nu se poate duce acum)
  noi: TinDeLucru[];                              // aflate azi, rând cu rând
  vechi: TinDeLucru[];                            // din zilele trecute
  adunat: string | null;                          // „4 lucruri țin de Delta, nehotărâte”
}
export interface TinDeLucru {
  nume: string;                                   // `n-…`, numele notei
  text: string;
  sursa: string;
  provenienta: string;                            // „spus de om”, „verificat în sursă”, „dedus de model”
  data: Zi;
  aflat: Zi | null;
  conversatia: string | null;
}
/** Răspunsul lui `dimineata.raspunde`. */
export interface RaspunsDimineata {
  cheie: string;
  facute: FacutDimineata[];
  organizatii: { id: Id; nume: string; salvat?: boolean; sincronizare?: string | null }[];
}
export interface FacutDimineata {
  cheie: string;
  fel: string;
  alegere: string;
  text: string;                                   // ce s-a făcut, pe limba omului
}
/** Răspunsul lui `tinde.du` și `tinde.inchide`. */
export interface AlesTinDe {
  ce: 'du' | 'inchide';
  alese: { nume: string; text: string; organizatie: Id }[];
  sarite: { nume: string; motiv: string }[];
  organizatii: { id: Id; nume: string; randuri: number }[];
  personal: object | null;
}

/** 1.11 (§10, §11): o operație pregătită de un conector propriu al omului (un mesaj WhatsApp, un răspuns pe Instagram),
 *  care așteaptă acordul lui. Operația e a conectorului, nu a interfeței: se aprobă la fel din chat, din Pagina omului
 *  sau de pe un card din Slack. `prezentare` se arată întocmai, ca text simplu (fără formatare): e exact ce pleacă. */
export interface OperatiePregatita {
  conector: Id;                                   // conectorul care o ține (`whatsapp`)
  id: string;
  amprenta: string;                               // leagă operația de blocul văzut: executarea o cere
  prezentare: string;                             // blocul de prezentare, pe rânduri, pe limba omului
  creata: Moment | null;
  expira: Moment | null;
}
/** 1.11: ce s-a făcut cu o operație pregătită; `deja`: fusese executată (sau anulată) înainte, deci nimic nu s-a repetat. */
export interface OperatieFacuta {
  conector: Id;
  id: string;
  stare: 'executata' | 'anulata';
  deja: boolean;
}
/** 1.11: o operație pregătită nu e un element; răspunsul ei are `element: null` și operația la `operatie`. */
export type Operatie = null;

/** 1.8: nivelul de implementare al locului (§13, §22), socotit de program din ce există și nescris nicăieri: cel mai
 *  mare dintre 1–5 a cărui condiție e îndeplinită. Locul personal e la 1. */
export interface NivelLoc {
  numar: number;                                  // 1–5
  nume: string;                                   // „Asistentul personal”, „Organizația”, „Asistenții specialiști”, „Execuția asistată”, „Execuția autonomă”
}
/** 1.8: verificarea instalării (§22, `nucleu/instalare.js`): ce e făcut și ce lipsește din nivel. Doar arată. */
export interface Instalare {
  nivel: number;
  complet: boolean;
  pasi: PasInstalare[];
  rol: 'fondator' | 'coleg' | null;               // 1.20: la nivelul 2 (într-o organizație), al cui e: fondatorul vede toți pașii, colegul doar pe ai lui; null la nivelul 1
}

/** 1.20: `GET /contract/sesiuni-jurnal`, doar într-o organizație: sesiunea de Jurnal deschisă (sau null) și cele
 *  încheiate, cele mai noi întâi (cel mult 12). Urma fiecăreia e în `memorie/decizii/`. */
export interface SesiuniJurnal {
  contract: VersiuneContract;
  deschisa: SesiuneJurnal | null;
  trecute: SesiuneJurnal[];
  tin: RefActor[];                                // 1.21: cine ține sesiunea organizației (`om:<id>`, responsabilul ei): doar ei hotărăsc, schimbă și încheie
}
export interface SesiuneJurnal {
  id: string;                                     // <AAAA-LL-ZZ>-sesiune-jurnal-<zona>
  titlu: string | null;
  zona: string;                                   // organizatie (din aplicație); din chat, și macroproces:<id>, proces:<id>…
  tinutaDe: RefActor | null;
  auFost: RefActor[];
  data: Zi | null;
  stare: 'deschisa' | 'incheiata';
  observatii: RandSesiune[];                      // ce s-a hotărât, în ordinea hotărârilor
  note: string | null;
  la: Moment | null;
  incheiataLa: Moment | null;
}
export interface RandSesiune {
  id: string;                                     // id-ul observației
  titlu: string;                                  // titlul ei, ca în instantaneu
  iesire: IesireSesiune | null;                   // ieșirea, în numele aplicației; null: rămâne de discutat
  urmare: Urmare | null;
  legatura: string | null;                        // taskul (sau proiectul) născut din ea
  alegere: string | null;
  hotarare: string;                               // ce s-a hotărât, în cuvinte
}
export interface PasInstalare {
  id: string;
  titlu: string;
  stare: 'facut' | 'de_facut';
  cum: string | null;                             // „ce faci acum”
  optional: boolean;                              // nu ține nivelul pe loc („dacă vrei”)
  urma: string | null;                            // ce a rămas după pas (cum se vede că e făcut)
}

// ---------- Operațiile ----------
// Lista e fixă. Sunt aceleași operații pe care le folosește sesiunea din chat prin comenzile programului.
// Modelul organizației (macroprocese, procese, subprocese, activități, divizii, roluri) nu are operații de scriere: îl
// schimbă oamenii, cu agentul, din chat sau din aplicație. Strategia și etapa au operații din 1.4. În intrare, null la un câmp opțional înseamnă „nimic”.

export interface CreareTask {
  titlu: string;
  responsabil: RefActor;
  caz?: string | null;
  activitate?: Id | null;
  proiect?: Id | null;
  livrabil?: Id | null;
  descriere?: string | null;
  pasi?: (string | { text: string; executant?: RefActor | null; zi?: Zi | null })[] | null;
  termen?: Zi | null;
  ziLucru?: Zi | null;
  durataMin?: number | null;                      // 1.8: durata, în minute (taskul personal, §7)
  solicitant?: RefActor | null;
  continua?: RefActor | null;
  verificator?: RefActor | null;
  participanti?: RefActor[] | null;
  prioritate?: Prioritate | null;
  fel?: string | null;
  criteriu?: string | null;
  creare?: string | null;
}

/** `stare` primește doar o stare deschisă: încheierea și anularea se fac cu `task.incheie`. */
export interface ModificareTask {
  id: string;
  versiune: number;
  titlu?: string;
  descriere?: string | null;
  caz?: string | null;
  activitate?: Id | null;
  proiect?: Id | null;
  livrabil?: Id | null;
  responsabil?: RefActor;
  participanti?: RefActor[];
  solicitant?: RefActor | null;
  continua?: RefActor | null;
  inceput?: Zi | null;
  ziLucru?: Zi | null;
  termen?: Zi | null;
  durataMin?: number | null;
  prioritate?: Prioritate;
  fel?: string | null;
  stare?: 'de_facut' | 'in_lucru' | 'asteapta' | 'de_verificat';
  motiv?: string | null;
  verificator?: RefActor | null;
  criteriu?: string | null;
  cerinte?: string[];
  cerere?: object | null;
  blocataDe?: string | null;
  ordine?: number | null;
  recurenta?: object | null;
}

/** Fără `pas`: pas nou, cu `text`. Cu `pas`: îl corectează (`text`, `executant`, `zi`) sau, cu `sterge`, îl scoate. */
export interface PasTask {
  id: string;
  versiune: number;
  text?: string | null;
  executant?: RefActor | null;
  zi?: Zi | null;
  lista?: string | null;
  pas?: string | null;
  sterge?: boolean | null;
}

export interface BifaTask {
  id: string;
  versiune: number;
  pas: string;
  gata?: boolean | null;
}

/** Comentariile și contribuțiile se adaugă: nu cer versiune. */
export interface ComentariuTask {
  id: string;
  text: string;
  mentiuni?: RefActor[] | null;
}

export interface ContributieTask {
  id: string;
  rezumat: string;
  stare?: 'gata' | 'partiala' | 'blocata' | null;
  pas?: string | null;
  materiale?: object[] | null;
  agent?: string | null;
}

/** Explicația e obligatorie, în afară de reușită. `subprocese`: cele care se aplică de aici înainte în cazul taskului. */
export interface IncheiereTask {
  id: string;
  versiune: number;
  rezultat: 'reusita' | 'nereusita' | 'anulata';
  explicatie?: string | null;
  subprocese?: Id[] | null;
  iesire?: string | null;                         // 1.5: la o activitate cu decizie, eticheta ieșirii alese (cerută la reușită); 1.30: și la hotărârea de după un proces chemat fără rezultat
  cheama?: Id | null;                             // 1.30: procesul chemat cu „cand”, când se aplică (id din `proceseChemate`)
}

/** 1.26: la un proces fără activități, cazul se naște fără task (`task` null în răspuns). */
export interface DeschidereCaz {
  proces: Id;
  titlu: string;
  context?: string | null;
  inAfara?: boolean | null;                       // 1.26: la un proces ținut în alt sistem de lucru, cazul se lucrează aici, fără task; fără el, `validare`
  prin?: Id | null;                               // 1.29: declanșatorul, id din `declansatoare` ale procesului; se poate sări
}

/** 1.26: răspunsul responsabilului procesului la un caz lucrat în afara sistemului; doar un om (`interzis` pentru un
 *  agent). Un caz care nu e în afara sistemului: `validare`. Cazul nu se închide. */
export interface RaspunsInAfara {
  id: string;
  raspuns?: 'trecut' | 'ramane' | null;           // null (sau lipsă): anulează răspunsul
  adresa?: string | null;                         // la „trecut”, adresa cazului din sistem
}

export interface InchidereCaz {
  id: string;
  rezultat: string;
}

export interface AnulareCaz {
  id: string;
  explicatie: string;
}

/** Fără `id`, id-ul iese din titlu. `decizie` se scrie doar cu o stare închisă. */
export interface CreareProiect {
  titlu: string;
  responsabil: RefActor;
  id?: Id | null;
  strategie?: Id | null;
  divizie?: Id | null;
  stare?: StareProiect | null;
  inceput?: Zi | null;
  termen?: Zi | null;                             // 1.17: termenul promis
  conditiiFinalizare?: string | null;
  etape?: Id[] | null;
  obiectiv?: string | null;
  decizie?: string | null;
}

/** Închiderea (`incheiat` sau `oprit`) cere `decizie`. 1.17: la un proiect pregătit, încă propus, `stare: activ` (fără
 *  alte câmpuri) e „Pornește proiectul”, ca `propus.pastreaza`; altă stare deschisă nu se pune. */
/** `versiune` e cea citită; dacă proiectul s-a schimbat între timp, răspunsul e `conflict`. */
export interface ModificareProiect {
  id: Id;
  versiune: number;
  titlu?: string;
  responsabil?: RefActor;
  strategie?: Id | null;
  divizie?: Id | null;
  stare?: StareProiect;
  inceput?: Zi;
  termen?: Zi | null;                             // 1.17
  conditiiFinalizare?: string | null;
  etape?: Id[] | null;
  obiectiv?: string | null;
  decizie?: string | null;
}

/** `id` e numele livrabilului în proiect; fără el, iese din titlu. Fără responsabil, e al responsabilului de proiect. */
export interface CreareLivrabil {
  proiect: Id;
  titlu: string;
  id?: Id | null;
  etapa?: Id | null;
  responsabil?: RefActor | null;
  termen?: Zi | null;
  stare?: StareLivrabil | null;
  criteriiAcceptare?: string | null;
  pasi?: string[] | null;
  text?: string | null;
}

/** `id` e id-ul compus al elementului: `<proiect>/<livrabil>`. */
export interface ModificareLivrabil {
  id: string;
  versiune: number;
  titlu?: string;
  etapa?: Id | null;
  responsabil?: RefActor | null;
  termen?: Zi | null;
  stare?: StareLivrabil;
  criteriiAcceptare?: string | null;
  pasi?: string[] | null;
  text?: string | null;
}

export interface AdaugareObservatie {
  text: string;
  fel?: FelObservatie | null;
  despre?: Cheie | null;
  subiect?: string | null;
}

export interface AnalizaObservatie {
  id: string;
  versiune: number;
}

export interface InchidereObservatie {
  id: string;
  versiune: number;
  urmare: Urmare;
  legatura?: string | null;
  lamurire?: string | null;                       // 1.4: textul lămuririi, păstrat în observație
}

/** 1.3: omul înlocuit a văzut rândul; doar el îl marchează. */
export interface VazutInlocuire {
  cheie: Cheie;                                   // elementul: task, proiect, livrabil sau observație
  id: string;                                     // id-ul rândului din `inlocuiri`
}

/** Cine scrie. La comandă stă în același JSON cu intrarea; fără `de`, scrie omul de la calculator. */
export interface CineScrie {
  de?: RefActor;
  sesiune?: string;
  rol?: string;
  client?: string;
}

/** Răspunsul unei operații reușite. */
export interface Raspuns<E extends Element | Operatie> {
  element: E;                                     // elementul creat sau schimbat
  atinse: Element[];                              // celelalte elemente a căror formă s-a schimbat sau care au apărut
  sterse: Cheie[];                                // cheile elementelor care nu mai există (o etapă scoasă din proiect)
}

export type CodEroare = 'validare' | 'conflict' | 'interzis' | 'inexistent' | 'indisponibil';
/** `camp`: câmpul intrării la care se referă eroarea, când se știe. `actual`: doar la conflict, elementul așa cum e acum. */
export interface Eroare {
  eroare: { cod: CodEroare; mesaj: string; camp: string | null; actual: Element | null };
}

/** Fiecare operație răspunde cu `raspuns` sau cu `Eroare`. */
export interface Operatii {
  'task.creeaza': { intrare: CreareTask; raspuns: Raspuns<Task> };
  'task.modifica': { intrare: ModificareTask; raspuns: Raspuns<Task> };
  'task.pas': { intrare: PasTask; raspuns: Raspuns<Task> };
  'task.bifeaza': { intrare: BifaTask; raspuns: Raspuns<Task> };
  'task.comenteaza': { intrare: ComentariuTask; raspuns: Raspuns<Task> };
  'task.muta': { intrare: MutareTask; raspuns: Raspuns<Task> };
  'task.contribuie': { intrare: ContributieTask; raspuns: Raspuns<Task> };
  'task.incheie': { intrare: IncheiereTask; raspuns: Raspuns<Task> & { urmator: Task | null; cazInchis: boolean; cazNou: Caz | null; chemat: Caz | null; mesaj: string | null; ultimulTask: boolean; caz: Caz | null; deTrimis: string | null } };
  'caz.deschide': { intrare: DeschidereCaz; raspuns: Raspuns<Caz> & { task: Task | null } };
  'caz.inchide': { intrare: InchidereCaz; raspuns: Raspuns<Caz> };
  'caz.anuleaza': { intrare: AnulareCaz; raspuns: Raspuns<Caz> };
  'caz.inAfara': { intrare: RaspunsInAfara; raspuns: Raspuns<Caz> };
  'proiect.creeaza': { intrare: CreareProiect; raspuns: Raspuns<Proiect> };
  'proiect.modifica': { intrare: ModificareProiect; raspuns: Raspuns<Proiect> };
  'livrabil.creeaza': { intrare: CreareLivrabil; raspuns: Raspuns<Livrabil> };
  'livrabil.modifica': { intrare: ModificareLivrabil; raspuns: Raspuns<Livrabil> };
  'observatie.adauga': { intrare: AdaugareObservatie; raspuns: Raspuns<Observatie> };
  'observatie.analizeaza': { intrare: AnalizaObservatie; raspuns: Raspuns<Observatie> };
  'observatie.inchide': { intrare: InchidereObservatie; raspuns: Raspuns<Observatie> };
  'inlocuire.vazuta': { intrare: VazutInlocuire; raspuns: Raspuns<Task | Proiect | Livrabil | Observatie> };
  'strategie.creeaza': { intrare: CreareStrategie; raspuns: Raspuns<Strategie> };
  'strategie.modifica': { intrare: ModificareStrategie; raspuns: Raspuns<Strategie> };
  'etapa.adauga': { intrare: AdaugareEtapa; raspuns: Raspuns<Etapa> };
  'etapa.modifica': { intrare: ModificareEtapa; raspuns: Raspuns<Etapa> };
  'operatie.executa': { intrare: ExecutareOperatie; raspuns: Raspuns<Operatie> & { operatie: OperatieFacuta } };
  'operatie.anuleaza': { intrare: AnulareOperatie; raspuns: Raspuns<Operatie> & { operatie: OperatieFacuta } };
  'observatie.alege': { intrare: AlegereObservatie; raspuns: Raspuns<Observatie> };
  'dimineata.raspunde': { intrare: RaspunsRand; raspuns: Raspuns<Operatie> & { raspuns: RaspunsDimineata } };
  'tinde.du': { intrare: AlegereTinDe; raspuns: Raspuns<Operatie> & { tinDe: AlesTinDe } };
  'tinde.inchide': { intrare: AlegereTinDe; raspuns: Raspuns<Operatie> & { tinDe: AlesTinDe } };
  'propus.lasa': { intrare: LasarePropus; raspuns: Raspuns<Task | Proiect | Observatie> };
  'propus.pastreaza': { intrare: PastrarePropus; raspuns: Raspuns<Task | Proiect | Observatie> & { creat: Task | null } };
  'propus.schimba': { intrare: SchimbarePropus; raspuns: Raspuns<Task | Proiect> };
  'propus.razgandeste': { intrare: RazgandirePropus; raspuns: Raspuns<Task | Proiect | Observatie> };
  'sesiuneJurnal.incheie': { intrare: IncheiereSesiune; raspuns: Raspuns<Operatie> & { sesiuneJurnal: SesiuneJurnal } };
  'observatie.deDiscutat': { intrare: DeDiscutatObservatie; raspuns: Raspuns<Observatie> };
}

/** 1.21: o observație deschisă, pusă „de discutat” pentru sesiunea de Jurnal. O pune orice om (`interzis` pentru un
 *  agent); una închisă: `validare`; una pusă deja rămâne cum e. Hotărăște apoi cine ține sesiunea (`SesiuniJurnal.tin`). */
export interface DeDiscutatObservatie {
  id: string;
  versiune?: number | null;                       // versiunea citită, dacă interfața o are
}

/** 1.20: încheierea sesiunii de Jurnal: urma ei nu se mai rescrie. O scrie un om (`interzis` pentru un agent); una
 *  încheiată deja: `validare`. 1.21: doar cine ține sesiunea (`SesiuniJurnal.tin`); altcineva: `interzis`. */
export interface IncheiereSesiune {
  id: string;                                     // id-ul sesiunii de Jurnal (`SesiuneJurnal.id`)
  note?: string | null;                           // notițele sesiunii, în cuvinte
  auFost?: RefActor[] | null;                     // cine a mai venit (`om:<id>`)
}

/** 1.13: o observație cu alegeri se închide cu una din ele (textul sau numărul ei, de la 1); urmarea e „nimic”, iar
 *  somnul aplică alegerea noaptea. Fără alegeri: `validare`. */
export interface AlegereObservatie {
  id: string;
  versiune: number;
  alegere: string;
}
/** 1.13: un rând de dimineață al omului care scrie (`om:<id>` sau asistentul lui; un agent al unui rol: `interzis`),
 *  închis cu una din alegerile lui; `cheie: "toate"` cu „am văzut” închide tot ce se închide așa. Un rând închis deja
 *  sau care nu se mai ține: `inexistent`. Scrierea se comite și se trimite în organizația rândului. */
export interface RaspunsRand {
  cheie: string;
  alegere: string;
}
/** 1.13: „Țin de”, doar în locul personal și doar de omul lui; altfel `interzis`. `nume` (un `n-…` sau o listă) sau
 *  `toate`, după caz ale unei organizații și doar cele noi sau doar cele din zilele trecute. O organizație care nu e
 *  pe calculator: `indisponibil`, și nu se duce nimic pe jumătate. */
export interface AlegereTinDe {
  nume?: string | string[];
  toate?: boolean;
  organizatie?: string;
  din?: 'noi' | 'vechi';
}
/** 1.14: o propunere de task din ultimul rezultat al unui proces automat (`cheie` e `creare` a ei), lăsată fără task;
 *  fără `alegere` (sau cu null), alegerea se anulează și propunerea revine. Se scrie pe taskul rulării, ca eveniment
 *  „propus” în istoric (cu `propus` și `alegere`); răspunsul e taskul rulării. O cheie care nu e în ultimul rezultat:
 *  `inexistent`; o propunere păstrată deja: `validare`. Aceeași alegere, reluată, nu schimbă nimic.
 *  1.16: cheia se citește direct (taskul rulării → cazul → pagina → rândul), nu doar din ultimul rezultat; și
 *  `nu-acum`, cu `pana` (AAAA-LL-ZZ, de azi încolo; implicit mâine); `motiv` (cel mult 300 de caractere) doar la
 *  `nu-e-cazul`: aceeași alegere cu alt motiv scrie din nou. Doar omul (sau asistentul lui): un rol primește `interzis`. */
export interface LasarePropus {
  cheie: string;
  alegere?: 'facut' | 'nu-e-cazul' | 'nu-acum' | null;
  motiv?: string | null;
  pana?: Zi | null;
  versiune?: number | null;                       // 1.17: la proiectul pregătit, versiunea citită a proiectului (obligatorie acolo)
  hotarare?: string | null;                       // 1.20: la o ieșire propusă (`iesire:<observație>`), cu „nu-acum”: de ce rămâne de discutat
  auFost?: RefActor[] | null;                     // 1.20: la o ieșire propusă, cine a venit la sesiunea de Jurnal
}
/** 1.16: „Păstrează”: la o propunere de task, taskul se face din valorile de acum (responsabil: omul care scrie; ziua:
 *  a propunerii, altfel azi), cu cheia de creare a propunerii; pe taskul rulării se scrie ce s-a schimbat față de
 *  `propus0`. O propunere lăsată sau păstrată deja: `validare`. Doar omul (sau asistentul lui).
 *  1.17: la un proiect pregătit (`proiect:<id>`), „Pornește proiectul”: proiectul activ, fiecare parte propusă pornită
 *  (`de_facut`, în `atinse`), cele scoase rămân anulate; `creat` e null. Lăsat, pornit deja: `validare`. */
export interface PastrarePropus {
  cheie: string;
  // 1.26: la o propunere de task, unde se face taskul. Fără ea: cea corectată (`destinatie` a propunerii), altfel
  // organizația numită de agent (`unde`), ca task liber, altfel locul personal. Într-o organizație (doar din locul
  // personal, doar una în care omul e membru, altfel `interzis`), taskul și cazul nou se scriu acolo, iar `creat` e
  // null; locul e în `pastratIn`. Organizația nu e pe acest calculator: taskul se face în locul personal, cu locul
  // dorit în alegere (`pastratIn.dorit`).
  destinatie?: Destinatie | null;
  versiune?: number | null;                       // 1.17: la proiectul pregătit, obligatorie; la o propunere de task, nu se trimite
  // 1.20: la ieșirea propusă de asistentul de sistem (`iesire:<observație>`), „Hotărăște”, în sesiunea de Jurnal deschisă a
  // organizației (sau într-una nouă). Observația se închide cu urmarea ieșirii; la „task”, taskul se face (la `creat`).
  iesire?: IesireSesiune | null;                  // ieșirea aleasă; nedată, cea propusă (fără una propusă: `validare`)
  hotarare?: string | null;                       // ce s-a hotărât, în cuvinte; nedată, textul pregătirii la acea ieșire
  task?: { titlu?: string; responsabil?: RefActor } | null;   // la ieșirea „task”: altfel, cel pregătit, apoi titlul observației și omul care scrie
  auFost?: RefActor[] | null;                     // cine a venit la sesiunea de Jurnal
}
/** 1.16: o schimbare a unui lucru pregătit. La o propunere de task, doar `{ parte: 'propunere', campuri }`, cu
 *  `titlu`, `ziLucru`, `durataMin` (1.26: și `destinatie`, un obiect `Destinatie` sau null, doar de la om). 1.17, la proiectul pregătit: `parte` e cheia proiectului (`titlu`, `obiectiv`,
 *  `conditiiFinalizare`, `responsabil`, `termen`), a unui livrabil sau a unui task (`titlu`, `responsabil`, `termen`);
 *  `scoate` / `punelaloc` primesc cheia unui livrabil (cu taskurile lui) sau a unui task; `adauga` vine doar din baghetă
 *  (`livrabil`: cheia livrabilului unui task nou; `taskuri`: taskurile unui livrabil nou). */
export type Schimbare = { parte: string; campuri: Record<string, string | number | Destinatie | null> } | { scoate: string } | { punelaloc: string } | { adauga: { tip: 'livrabil' | 'task'; titlu: string; responsabil?: string; termen?: string; livrabil?: string; taskuri?: { titlu: string; responsabil?: string; termen?: string }[] } };
/** 1.16: corectarea pe loc (`prin: om`, implicit) sau schimbarea adusă de baghetă (`prin: bagheta`, cu `rand`, rândul
 *  omului, cel mult 300 de caractere). Lucrul rămâne propus. Un câmp care nu e al felului, o parte care nu e a lucrului
 *  sau un lucru care nu mai e propus: `validare`. 1.17: și de un agent al unui rol (agentul își reface propunerea). */
export interface SchimbarePropus {
  cheie: string;
  schimbari: Schimbare[];
  prin?: 'om' | 'bagheta' | null;
  rand?: string | null;
  versiune?: number | null;                       // 1.17: la proiectul pregătit, obligatorie
}
/** 1.16: „Mă răzgândesc”: o alegere se anulează; un task păstrat revine propunere doar cât n-a lucrat nimeni la el
 *  (versiunea 1), iar taskul se șterge (în `sterse`). Altfel `validare`: „S-a lucrat deja la „…”; rămâne cum e.”.
 *  1.17, la proiect: după „Nu e cazul” și „Nu acum”, iar propus; după pornire, iar propus (cu părțile) doar cât fiecare
 *  parte pornită are versiunea de la pornire și nu s-a născut nimic nou (`campuri.razgandire`). */
export interface RazgandirePropus {
  cheie: string;
  versiune?: number | null;                       // 1.17: la proiectul pregătit, obligatorie
}
// 1.26: la o propunere păstrată într-o organizație, „Mă răzgândesc” nu șterge: taskul neatins (versiunea 1) se anulează
// acolo, cu „Scos din propunere.”, la fel cazul deschis odată cu el, dacă n-are alt task. Un task mutat: `validare`.

/** 1.26: mutarea unui task personal deschis, fără caz, într-o organizație a omului de pe acest calculator; doar în locul
 *  personal. Acolo: un task nou (cheia de creare `mutat:<id>`, deci reluarea găsește același) cu titlul, descrierea,
 *  termenul, ziua, durata și checklistul (cu bifele); nu comentariile, contribuțiile sau istoricul. Aici: taskul se
 *  anulează, cu „Mutat în <organizație>.” și `mutatIn`. Răspunsul e taskul vechi. Un task venit dintr-o propunere
 *  scrie pe taskul rulării alegerea „muta”. */
export interface MutareTask {
  id: string;
  destinatie: Destinatie;                         // `loc` e organizația; cu `caz`, `cazNou` sau `proiect` (+ `livrabil`), sau task liber
}

/** 1.11: doar în locul personal și doar omul de la calculator (`de` lipsă sau `om:<el>`); altfel `interzis`. O operație
 *  schimbată după ce a fost arătată (altă amprentă), anulată sau expirată: `conflict`. A doua executare nu repetă nimic
 *  (`deja: true`). */
export interface ExecutareOperatie {
  conector: Id;
  id: string;
  amprenta: string;                               // cea din `operatiiPregatite`, a blocului văzut de om
}
export interface AnulareOperatie {
  conector: Id;
  id: string;
}

/** 1.4: strategia (`crestere/strategii/<id>.md`); corpul e descrierea. 1.15: și elementele din metodologia 1.3, §7;
 *  un text gol scoate câmpul. */
export interface CreareStrategie {
  titlu: string;
  id?: Id;
  descriere?: string;
  responsabil?: string;                           // 1.15: om:<id> | rol:<id>
  obiectiv?: string;                              // 1.15
  masura?: string;                                // 1.15
  tinta?: string;                                 // 1.15
  orizont?: string;                               // 1.15: AAAA-LL-ZZ
  revizuire?: Revizuire | '';                     // 1.15
  stare?: StareStrategie;                         // 1.15
  directia?: string;                              // 1.15
  deCe?: string;                                  // 1.15
}
export interface ModificareStrategie {
  id: Id;
  versiune: number;
  titlu?: string;
  descriere?: string;
  responsabil?: string;                           // 1.15: aceleași ca la creare
  obiectiv?: string;
  masura?: string;
  tinta?: string;
  orizont?: string;
  revizuire?: Revizuire | '';
  stare?: StareStrategie;
  directia?: string;
  deCe?: string;
}
/** 1.4: etapa, în `etape:` al proiectului; `versiune` e a proiectului, iar proiectul apare în `atinse`. */
export interface AdaugareEtapa {
  proiect: Id;
  titlu: string;
  id?: Id;
  versiune?: number;
}
export interface ModificareEtapa {
  id: string;                                     // <proiect>/<etapă>
  versiune: number;
  titlu?: string;
  ordine?: number;                                // locul în ordine: 1 = prima
}

/** Un rând din lista operațiilor (`contract.js operatii`): numele, descrierea și câmpurile intrării. */
export interface DescriereOperatie {
  nume: keyof Operatii;
  descriere: string;
  cere: string[];
  poate: string[];
}

// ---------- 1.6: diagrama procesului, partea a doua ----------

/** Un rând din conversația omului cu agentul, pe o propunere. */
export interface Replica {
  de: 'om' | 'agent';
  text: string;
  la: Moment;
  loc: string | null;                             // ce a arătat omul pe diagramă („cutia „Cotație””, „între … și …”)
  cost: number | null;                            // la agent, costul sesiunii, în dolari
}
/** Ce ar face programul să greșească în procesul propus (`model.js verifica`, doar pe el). */
export interface EroareModel {
  cale: string;
  mesaj: string;
}
/**
 * O propunere de schimbare a modelului, făcută de agent din aplicație (`GET /contract/propuneri`). Până la „Păstrează”
 * nu e în modelul organizației: `elemente` sunt procesul, activitățile și subprocesele așa cum ar fi după.
 */
export interface Propunere {
  id: string;                                     // p-AAAALLZZ-xxxxxx
  proces: Id | null;                              // procesul schimbat (sau cel nou, după ce l-a scris agentul)
  titlu: string;
  nou: boolean;                                   // procesul nu e încă în loc
  de: RefActor;                                   // omul care a cerut-o
  la: Moment;
  din: Cheie | null;                              // observația sau proiectul din care vine
  stare: 'lucreaza' | 'gata' | 'eroare';
  lucrare: string | null;                         // lucrarea agentului, urmărită la /server/sesiune/<id>, cât lucrează
  mesaj: string | null;                           // la eroare, ce s-a întâmplat
  rezumat: string | null;                         // un rând, în cuvinte: ce s-a schimbat
  conversatie: Replica[];
  imagine: boolean;                               // omul a adus o imagine (o diagramă), din care a scris agentul
  elemente: Element[];
  erori: EroareModel[];
  schimbate: string[];                            // căile din loc pe care le-ar schimba
  observatie: Cheie | null;                       // trimisă ca observație de un membru fără drept: observația ei
  poatePastra: boolean;                           // omul de la calculator e administrator al organizației
  aOmului: boolean;                               // e propunerea omului de la calculator (nu una din Jurnal)
  pasiInapoi: number;                             // 1.27: câte gesturi cu mouse-ul se pot da înapoi („Înapoi un pas”); 0 fără ele
}
export interface Propuneri {
  contract: VersiuneContract;
  propuneri: Propunere[];
}
/** Procesul la o dată din trecut, din istoricul locului (`GET /contract/proces-la?proces=<id>&la=<AAAA-LL-ZZ>`). */
export interface ProcesLa {
  contract: VersiuneContract;
  proces: Id;
  la: string;                                     // ziua cerută (AAAA-LL-ZZ: sfârșitul ei) sau momentul (AAAA-LL-ZZTHH:MM), în ora calculatorului
  commit: string;                                 // ultima schimbare a locului până atunci
  din: Moment | null;                             // momentul acelei schimbări
  elemente: Element[];                            // procesul, activitățile și subprocesele de atunci
}

/** Fișierul de exemple: un instantaneu, fiecare operație cu intrarea și răspunsul ei, câte o eroare pe fiecare cod. */
export interface Exemple {
  contract: VersiuneContract;
  instantaneu: Instantaneu;
  operatii: { [K in keyof Operatii]: { intrare: Operatii[K]['intrare']; raspuns: Operatii[K]['raspuns'] } };
  erori: Record<CodEroare, Eroare>;
  propuneri: Propuneri;                           // 1.6
  procesLa: ProcesLa;                             // 1.6
  panou: Panou;                                   // 1.9: Ilinca Marin, cu profilul complet (date inventate)
  afisare: Afisare;                               // 1.10: cu tema și mărimea alese de om, rândurile lăsate programului
  operatiiPregatite: OperatiePregatita[];         // 1.11: lista dintr-un loc personal (instantaneul de mai sus e al unei organizații)
  memorie: MemorieAgent;                          // 1.12: memoria asistentei Ilincăi Marin (date inventate)
  istoricMemorie: IstoricMemorieAgent;            // 1.12: istoricul ei, cu o căutare
  memorieOrganizatie: MemorieOrganizatie;         // 1.13: memoria organizației Delta (date inventate)
  dimineata: Dimineata;                           // 1.13: dimineața responsabilei, cu două vorbe diferite de închis
}

// ---------- 1.10: afișarea (`GET /server/afisare`, `POST /server/afisare`) ----------
// Trei alegeri ale omului, ale calculatorului (nu ale locului, nu în Git), aceleași în toate interfețele: tema, mărimea
// textului și rândurile. Treptele, numele lor, procentele și înmulțitorii stau în program (`nucleu/afisare.js`).
// Serverul pune singur în <head>-ul fiecărei pagini `/server/afisare.css` și `/server/afisare.js`; scriptul pune pe
// <html>, înainte de primul desen, `data-tema` (`zi` sau `noapte`, rezolvată), `data-marime`, `data-randuri`,
// `data-ingust` (pragurile de lățime) și `data-scund` (pragul de înălțime, 860), socotite la litera normală, și dă
// paginii `window.Afisare`. Regula pentru autori: README.md, „Afișarea (1.10)”.

export type TemaAfisare = 'aparat' | 'zi' | 'noapte';
export type MarimeText = 'mica' | 'normala' | 'mare' | 'foarte-mare';
export type RanduriAfisare = 'dens' | 'compact' | 'aerisit';
/** Ce a ales omul; null: alege programul (după lățimea ecranului; tema, după aparat). */
export interface AlegeriAfisare {
  tema: TemaAfisare | null;
  marime: MarimeText | null;
  randuri: RanduriAfisare | null;
}
/** O treaptă, cu numele ei pentru om („Foarte mare”). */
export interface TreaptaAfisare {
  id: string;
  nume: string;
}
/** Ce alege programul cât omul n-a ales: sub `prag` pixeli CSS de lățime a ecranului (`screen.width`), `sub`; altfel, `peste`. */
export interface PornireAfisare {
  prag: number;
  sub: { marime: MarimeText; randuri: RanduriAfisare };
  peste: { marime: MarimeText; randuri: RanduriAfisare };
  tema: TemaAfisare;
}
export interface Afisare {
  contract: VersiuneContract;
  alese: AlegeriAfisare;
  trepte: { tema: TreaptaAfisare[]; marime: TreaptaAfisare[]; randuri: TreaptaAfisare[] };
  pornire: PornireAfisare;
}
/** Scrierea (`POST /server/afisare`): doar ce se schimbă; null întoarce alegerea la program. Răspunsul: `Afisare`. */
export interface SchimbareAfisare {
  tema?: TemaAfisare | null;
  marime?: MarimeText | null;
  randuri?: RanduriAfisare | null;
}

// ---------- 1.9: panoul de onboarding (`GET /server/profil`) ----------
// „Ce a învățat <asistentul> despre tine”, doar în locul personal: modelul îl face programul (`nucleu/profil.js`) din
// fișierele profilului (`cunoastere/profil/*.md`, rânduri cu formă fixă), din cifrele lui (`cifre.yaml`, scrise doar de
// comenzile programului), din lista de confirmări, din notele instalării și din testul vocii. Panoul doar citește:
// omul vorbește cu asistentul în chat, iar panoul se umple. O zonă fără date e null; o listă fără rânduri e goală.
// Procentele sunt numere întregi de la 0 la 100; zilele, AAAA-LL-ZZ; `ore`, 24 de numere (mesaje pe oră, 0–23).

/** Starea unei afirmații, din adnotarea rândului: `dedus` (de confirmat), `confirmat`, `corectat` (de om; `vechi` e
 *  textul dinainte, de arătat tăiat), `spus` (de om), `respins` (tăiat), `facut` (o promisiune ținută, primul câștig);
 *  null: rând fără adnotare, de arătat ca text simplu. */
export type StareAfirmatie = 'dedus' | 'confirmat' | 'corectat' | 'spus' | 'respins' | 'facut';
export interface Afirmatie {
  text: string;
  stare: StareAfirmatie | null;
  sursa: string | null;                           // „de unde știu”
  la: Zi | null;                                  // ziua confirmării, a corecturii…
  vechi: string | null;                           // la `corectat`, textul dinainte
}

export interface Panou {
  contract: VersiuneContract;
  asistent: { personaj: string | null };          // numele asistentului („Ada”)
  om: { nume: string | null };
  gol: boolean;                                   // nimic învățat și nicio unealtă încercată: „Aici apare ce învăț despre tine.”
  final: boolean;                                 // minimul e gata, 7 din 7
  minim: Minim;
  unelte: Unealta[];                              // mereu patru: email, calendar, drive, whatsapp
  citit: Citit | null;
  cine: Cine | null;
  oameni: OameniProfil | null;
  timp: Timp | null;
  lucru: Lucru | null;
  voce: VoceProfil | null;
  whatsapp: WhatsappProfil | null;
  prioritati: Prioritati | null;
  test: TestVocii | null;
  fundatie: Fundatie | null;
  castig: Castig | null;
}

/** Minimul onboardingului: șapte pași, cu numele de pe ecran (Sursele, Cine ești, Cum lucrezi, Prioritățile, Testul
 *  vocii, Fundația, Primul câștig), din bifele listei de confirmări. `acum`: primul nebifat, după ce a început. */
export interface Minim {
  gata: number;
  total: number;
  pasi: PasMinim[];
}
export interface PasMinim {
  id: 'surse' | 'cine' | 'lucru' | 'prioritati' | 'test' | 'fundatie' | 'castig';
  titlu: string;
  stare: 'gata' | 'acum' | 'nu';
}
/** O unealtă, cum a notat-o asistentul la instalare. `text`: ce a văzut când n-a mers, sau „îl leagă administratorul”;
 *  la email, și al doilea cont, când e instalat (7 dec.: „și Gmail secundar, <adresa>” sau „…: de reconectat”). */
export interface Unealta {
  id: 'email' | 'calendar' | 'drive' | 'whatsapp';
  titlu: string;
  stare: 'merge' | 'nu-merge' | 'nelegat';
  la: Zi | null;
  text: string | null;
}

/** „Ce am citit”: emailurile pe ani, calendarul, costul în tokeni, inventarul WhatsApp și limitele citirii. */
export interface Citit {
  emailuri: EmailuriCitite | null;
  calendar: CalendarCitit | null;
  cost: CostCitire | null;
  whatsapp: WhatsappCitit | null;                 // inventarul (fără conținut) apare aici înainte de citire
  limite: Afirmatie[];                            // „N-am deschis: familia și sănătatea”
}
export interface EmailuriCitite {
  citite: number | null;                          // emailuri scrise de om, citite
  adrese: number | null;
  nuSeCitesc: number | null;                      // cu adresele scoase de om
  primulAn: number | null;
  trimise: number | null;                         // din inventar, toate emailurile trimise
  la: Zi | null;
  peAni: AnCitit[];                               // anii, de la cel mai vechi
}
export interface AnCitit {
  an: number;
  citite: number | null;
  trimise: number | null;
}
export interface CalendarCitit {
  intalniri: number | null;
  zile: number | null;
  deLa: Zi | null;
  panaLa: Zi | null;
}
/** Costul citirii, în tokeni (număr mare: „3,1 mil. tokeni”), din abonamentul omului. */
export interface CostCitire {
  tokeni: number | null;
  minute: number | null;
  sursa: 'sesiune' | 'asistent' | null;           // măsurat din transcrierea sesiunii sau spus de asistent
  inCurs: boolean;                                // citirea e pornită
  peSurse: { emailuri: number | null; whatsapp: number | null };
}
export interface WhatsappCitit {
  deLa: Zi | null;                                // de când are arhiva mesaje
  mesaje: number | null;
  aleTale: number | null;
  grupuri: number | null;
  conversatii: number | null;
  citit: boolean;                                 // mesajele omului au fost citite (după întrebarea „e vreuna pe care să nu o citesc?”)
}

/** „Cine ești”: organizațiile și proiectele omului, cu ce face în fiecare; din 1.24, Miza și Misiunea lui. */
export interface Cine {
  afirmatii: Afirmatie[];
  organizatii: OrganizatieOm[];
  miza: Afirmatie | null;                         // 1.24: „Miza: …” din „## Miza și Misiunea” a lui `profil.md`, textul de după etichetă
  misiunea: Afirmatie | null;                     // 1.24: „Misiunea: …”, la fel
}
export interface OrganizatieOm {
  text: string;
  stare: StareAfirmatie | null;
  sursa: string | null;
  la: Zi | null;
  vechi: string | null;
  nume: string;
  fel: 'organizatie' | 'proiect' | null;
  alCui: string | null;                           // la un proiect, organizația lui
  ce: string | null;                              // ce face omul acolo
}

export interface OameniProfil {
  categorii: CategoriiOameni | null;              // categoriile de destinatari, cu starea lor
  oameni: OmProfil[];
}
export interface CategoriiOameni {
  text: string;
  stare: StareAfirmatie | null;
  sursa: string | null;
  la: Zi | null;
  vechi: string | null;
  lista: string[];
}
/** Un om cu care lucrează omul: numele cum îl spune omul și rolul („Oana”, „comenzi și documente”). */
export interface OmProfil {
  text: string;
  stare: StareAfirmatie | null;
  sursa: string | null;
  la: Zi | null;
  vechi: string | null;
  nume: string;
  rol: string | null;
  organizatie: string | null;
  categorie: string | null;
  emailuri: number | null;
  ani: { de: number; pana: number } | null;
  ce: string | null;                              // pentru ce vă scrieți
  cum: string | null;                             // cum îi scrie omul
  whatsapp: { mesaje: number | null } | null;     // „și pe WhatsApp”: e între cei mai deși în doi
}

/** „Unde îți merge timpul” și „Ce ai promis”. */
export interface Timp {
  zile: number | null;
  ore: number | null;
  parti: ParteTimp[];
  observatii: Afirmatie[];
  promisiuni: Promisiune[];
}
export interface ParteTimp {
  nume: string;
  procent: number | null;
}
export interface Promisiune {
  text: string;
  stare: StareAfirmatie | null;
  sursa: string | null;
  la: Zi | null;
  vechi: string | null;
  cui: string | null;
  panaLa: Zi | null;
}
/** „Cum lucrezi”: afirmațiile și emailurile pe ore. */
export interface Lucru {
  afirmatii: Afirmatie[];
  ore: number[] | null;
}

/** „Cum scrii”: cifrele măsurate pe emailuri, cum scrie omul fiecărei categorii, mostrele (email și WhatsApp). */
export interface VoceProfil {
  masurat: Masurat | null;
  categorii: VoceCategorie[];
  mostre: Mostra[];
  forma: Afirmatie[];
}
/** Măsurătorile stilometriei (`nucleu/stilometrie.js`): doar cifre și expresii scurte, fără nume. */
export interface Masurat {
  la: Zi | null;
  texte: number | null;
  cuvinte: number | null;
  cuvintePeText: number | null;                   // lungimea unui mesaj
  cuvintePeFraza: number | null;
  fraze: number[];                                // procente: ≤5, 6–10, 11–15, 16–20, peste 20 de cuvinte
  diacriticeTexte: number | null;                 // cât la sută din texte au diacritice (din cele care le-ar cere)
  diacriticeCuvinte: number | null;
  literaMica: number | null;                      // cât la sută încep cu literă mică
  formalLa1000: number | null;
  informalLa1000: number | null;
  exclamariLa100: number | null;
  intrebariLa100: number | null;
  emojiLa100: number | null;
  englezaProcent: number | null;
  incepe: FormaScrisa[];                          // saluturile; `text` null: fără salut
  incheie: FormaScrisa[];                         // încheierile; `text` null: fără încheiere
  expresii: Expresie[];
  ore: number[] | null;
  peCategorii: MasuratCategorie[];
}
export interface FormaScrisa {
  text: string | null;
  procent: number | null;
}
export interface Expresie {
  text: string;
  de: number | null;                              // în câte texte
}
export interface MasuratCategorie {
  categorie: string;
  texte: number | null;
  cuvintePeFraza: number | null;
  diacriticeTexte: number | null;
  literaMica: number | null;
  incepe: string | null;
}
export interface VoceCategorie {
  text: string;
  stare: StareAfirmatie | null;
  sursa: string | null;
  la: Zi | null;
  vechi: string | null;
  categorie: string | null;
}
export interface Mostra {
  registru: 'email' | 'whatsapp';
  text: string;
}

/** „Pe WhatsApp”: grupurile, cei mai deși în doi, ce nu se citește, registrul informal măsurat. */
export interface WhatsappProfil {
  la: Zi | null;
  deLa: Zi | null;
  mesaje: number | null;
  aleTale: number | null;
  conversatiiTotal: number | null;
  grupuriTotal: number | null;
  grupuri: GrupWhatsapp[];                        // cele mai vii întâi
  conversatii: ConversatieWhatsapp[];
  ore: number[] | null;
  praguri: { zile: number; tacutSub: number; scriiDesMesaje: number; scriiDesProcent: number } | null;
  scoase: ScoasaWhatsapp[];                       // „nu o citesc”, de arătat stinse, cu lacăt
  importat: { la: Zi | null; mesaje: number | null; conversatii: number | null; scoase: number | null } | null;
  masurat: Masurat | null;
  afirmatii: Afirmatie[];                         // cum scrie omul pe WhatsApp față de email
}
/** Un grup: `scrii-des`, `citesti` („mai mult citești”) sau `tacut` („tăcut de N luni”), pe ultimele 90 de zile. */
export interface GrupWhatsapp {
  nume: string | null;
  mesaje: number | null;
  aleTale: number | null;
  mesaje90: number | null;
  aleTale90: number | null;
  ultima: Zi | null;
  fel: 'scrii-des' | 'citesti' | 'tacut' | null;
  tacutDeLuni: number | null;
  folosire: Afirmatie | null;                     // la ce îl folosește omul
}
/** O conversație în doi; `nume` null când contactul nu are nume (numărul nu se arată). */
export interface ConversatieWhatsapp {
  nume: string | null;
  rol: string | null;                             // din „Oamenii”, după prenume
  categorie: string | null;
  mesaje: number | null;
  aleTale: number | null;
  ultima: Zi | null;
  folosire: Afirmatie | null;
}
export interface ScoasaWhatsapp {
  nume: string;
  fel: 'grup' | 'in-doi' | null;
}

/** „Prioritățile”: pe 1–3 luni, în ordinea omului, și pe un an. */
export interface Prioritati {
  luni: PrioritateProfil[];
  an: Afirmatie[];
}
export interface PrioritateProfil {
  text: string;
  stare: StareAfirmatie | null;
  sursa: string | null;
  la: Zi | null;
  vechi: string | null;
  loc: number;
}

/** „Testul vocii”: notele, autorii (după dezvăluire), scorul, ce a trădat asistentul. Textele vin doar cât testul e pe
 *  calculator (`voce.js sterge` le șterge); după, doar notele. */
export interface TestVocii {
  inCurs: boolean;
  calupuri: number | null;
  pacalit: number | null;                         // procentul: notele asistentului față de ale omului
  titlu: string | null;
  mediaTa: number | null;
  mediaAsistent: number | null;
  texte: TextTest[];
  tradari: string[];
}
export interface TextTest {
  nr: number;
  nota: number | null;
  autor: 'tu' | 'asistent' | null;                // null până la dezvăluire
  categorie: string | null;
  primit: string | null;
  text: string | null;
}

export interface Fundatie {
  limba: Afirmatie | null;
  ton: Afirmatie | null;
  nuFac: Afirmatie[];                             // ce nu face asistentul niciodată în numele omului
  local: Afirmatie[];                             // ce rămâne doar pe calculator
}

/** „Primul câștig”: ce s-a propus, ce a ales omul, ce s-a făcut; `singur`: procesele pe care le face asistentul singur. */
export interface Castig {
  propuse: PropunereCastig[];
  ales: Afirmatie | null;
  facut: Afirmatie | null;
  singur: string[];
}
export interface PropunereCastig {
  text: string;
  nota: string | null;                            // „așteaptă de ieri”, „5 minute”
}

// ---------- 1.16: lucrul pregătit, citirile serverului ----------

/** 1.16: `GET /contract/gesturi`: lista felurilor de lucru pregătit, cu gesturile fiecăruia (din `nucleu/pregatite.js`).
 *  Un gest are `operatie` (a contractului) sau `cale` (a serverului, cu `fel`: de ce nu e operație); ce lipsește nu are
 *  obiect la acel fel. */
export interface GesturiContract {
  contract: VersiuneContract;
  feluri: { [fel: string]: FelPregatit };
}
export interface FelPregatit {
  nume: string;                                   // „Taskul propus de o rulare”
  unde: string;                                   // „Pagina omului, la asistent”
  tine: string;                                   // unde stau alegerile
  gesturi: { [gest in Gest]?: GestPregatit };
}
export interface GestPregatit {
  operatie?: string;                              // `propus.pastreaza`
  cale?: string;                                  // `POST /server/bagheta`
  fel?: string;                                   // la o cale: `predare`, `model`
  apoi?: string;                                  // operația care scrie după cale (bagheta: `propus.schimba`)
  cerere?: string;                                // cererea baghetei (`refa`)
  campuri?: { [parte: string]: string[] };        // la corectare: câmpurile, pe părți
  alegere?: string;                               // la `propus.lasa`
  pana?: string[];                                // la „Nu acum”: ce zile oferă pagina (`maine`)
  motiv?: boolean;                                // la „Nu e cazul”: „De ce?”
  exemple?: string[];                             // la baghetă: exemplele de pus în câmp
  text?: string;                                  // eticheta proprie a gestului la acest fel (`porneste`)
}
/** 1.16: subiectul pentru chat („Discut în chat”): `GET /server/subiect` → `{ subiect }`; `POST /server/subiect` cu
 *  `{ fel, cheie }` → `{ subiect }` (`inexistent`: cheia; `validare`: felul n-are „Discut în chat” sau lucrul nu mai e
 *  propus; `indisponibil`: locul n-are Git); `POST /server/subiect/scoate` → `{ subiect: null }`. Unul singur; primul
 *  mesaj al omului într-o sesiune a locului îl ia, o dată; după două ore nu mai e. */
export interface Subiect {
  fel: string;
  cheie: string;
  titlu: string;
  la: Moment;
  expira: Moment;
}
/** 1.16: `POST /server/bagheta`. Cererile pe text (`clar`, `pasi`, `criteriu`, cu `text` și `titlu`) și refacerea
 *  unui lucru pregătit (`refa`, cu `fel`, `cheie` și `rand`, rândul omului, cel mult 300 de caractere, fără rând nou). */
export type CerereBagheta = { cerere: 'clar' | 'pasi' | 'criteriu'; text: string; titlu?: string | null } | { cerere: 'refa'; fel: string; cheie: string; rand: string };
/** 1.16: răspunsul baghetei. Bagheta nu scrie nimic: la `refa`, „Păstrează schimbarea” trimite `schimbari` la
 *  `propus.schimba` (cu `prin: bagheta` și `rand`). */
export type RaspunsBagheta =
  | { cerere: 'clar' | 'criteriu'; text: string; cost: number | null; model: string }
  | { cerere: 'pasi'; pasi: string[]; cost: number | null; model: string }
  | { cerere: 'refa'; fel: string; cheie: string; propunere: object; diferente: Diferenta[]; schimbari: Schimbare[]; rezumat: string; cost: number | null; model: string };
/** 1.16: o diferență adusă de baghetă, pentru afișare: un câmp schimbat al unei părți, sau o parte nouă ori scoasă.
 *  1.17, la proiect: `parte` e cheia proiectului sau a părții (`livrabil:<p>/<l>`, `task:<id>`); un task al unui
 *  livrabil scos nu apare separat; o parte nouă are `tip`, `titlu`, `responsabil`, `termen`, `al` (numele ei de lucru,
 *  `nou:<n>`) și `in` (cheia livrabilului în care stă, `nou:<n>` pentru unul nou, sau null). */
export type Diferenta = { parte: string; camp: string; vechi: string | number | null; nou: string | number | null } | { parte: string | null; fel: 'nou' | 'scos'; tip?: 'livrabil' | 'task'; titlu?: string; responsabil?: string | null; termen?: Zi | null; al?: string; in?: string | null };
