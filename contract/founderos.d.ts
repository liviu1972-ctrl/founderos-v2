// Contractul founderOS pentru interfețe, versiunea 1.3: forma datelor dintre program și orice interfață, vizuală sau nu.
// E sursa de adevăr. Regulile și operațiile, pe limba omului: README.md. Exemple complete: exemple.json.
// Cheile sunt fără diacritice; textele de afișat vin gata scrise, în limba organizației (`loc.limba`).
// Aceeași formă, ca date pe care programul le rulează fără compilator: verifica.js. Testul le ține la fel.

export type VersiuneContract = '1.3';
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

/** Numele canonice din metodologie. Nu există coduri de nivel. */
export type TipElement = 'organizatie' | 'divizie' | 'macroproces' | 'proces' | 'subproces' | 'activitate' | 'caz' | 'strategie' | 'proiect' | 'etapa' | 'livrabil' | 'task' | 'observatie' | 'rol';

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
}

export interface CampuriDivizie {
}

export interface CampuriMacroproces {
  cod: string | null;                             // eticheta din metodologie, de pildă 'MP01'
  scop: string;
}

export type FelDeclansator = 'om' | 'timp' | 'email';
export interface Declansator {
  fel: FelDeclansator;
  text: string;                                   // gata scris: „pornit de om”, „lunar, în zi lucrătoare”, „la email de la …”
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
}

export interface CampuriSubproces {
  cand: string | null;                            // condiția, în cuvinte; programul nu o evaluează
  dupa: Cheie | null;                             // activitatea după care poate urma
  apoi: Cheie | null;                             // 1.3: după ultima lui activitate, ștafeta continuă de la această activitate a procesului; null: de după `dupa`
}

export type FelDeLucru = 'manual' | 'asistat' | 'autonom';
export interface CampuriActivitate {
  rol: Id | null;                                 // același rol e și `responsabil`, ca `rol:<id>`
  felDeLucru: FelDeLucru;
  intrare: string | null;
  rezultat: string | null;
  pasi: string[];                                 // devin checklistul taskului; pot lipsi
  procedura: string;                              // instrucțiunile pe larg, Markdown; '' când nu sunt
  unelte: string[];                               // la autonom: acțiunile permise
  citesteDinAfara: boolean;
  termenZile: number | null;
}

export type StareCaz = 'deschis' | 'inchis' | 'anulat';
export interface CampuriCaz {
  proces: Id;
  declansator: FelDeclansator;
  deschisDe: RefActor | 'sistem';
  deschisLa: Moment;
  inchisLa: Moment | null;
  rezultat: string | null;                        // la un caz anulat, explicația
  subprocese: Id[];                               // subprocesele aplicate în acest caz
  taskuri: Cheie[];                               // taskurile cazului aflate în instantaneu, în ordinea în care au apărut
  context: string;
  fisiere: FisierCaz[];                           // 1.2: fișierele din folderul cazului (oferta, fișa de producție)
}

/** 1.2: un fișier din folderul unui caz. `text` vine doar la fișierele text mici (.md, .txt, .csv, .json, .yaml, cel mult 64 KB). */
export interface FisierCaz {
  cale: string;                                   // relativ la loc, cu „/”
  nume: string;
  marime: number;                                 // în octeți
  text: string | null;
}

export interface CampuriStrategie {
  descriere: string;
}

export type StareProiect = 'propus' | 'activ' | 'incheiat' | 'oprit';
export interface CampuriProiect {
  obiectiv: string;
  inceput: Zi | null;
  conditiiFinalizare: string | null;
  inchisLa: Moment | null;
  decizie: string | null;                         // hotărârea de finalizare sau de oprire; doar la un proiect închis
  inlocuiri: Inlocuire[];                         // 1.3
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

export type StareLivrabil = 'de_facut' | 'in_lucru' | 'de_acceptat' | 'acceptat' | 'anulat';
export interface CampuriLivrabil {
  termen: Zi | null;
  criteriiAcceptare: string | null;
  pasi: string[];
  text: string;                                   // textul liber al livrabilului, Markdown
  inlocuiri: Inlocuire[];                         // 1.3
}

// Taskul păstrează contractul lui (`task-v1`, venit din v1), întreg. Câmpurile comune (id, titlu, stare, responsabil,
// versiune, cale) stau o singură dată, în forma comună; restul e aici.
export type StareTask = 'de_facut' | 'in_lucru' | 'asteapta' | 'de_verificat' | 'incheiata' | 'anulata';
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
  tip: string;                                    // creare, campuri, stare, responsabil, pas, comentariu, contributie, incheiere, redeschidere, suprapunere
  ce: string;
  client: string | null;
  sesiune?: string;
  rol?: string;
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
}

export type StareObservatie = 'noua' | 'analizata' | 'inchisa';
export type FelObservatie = 'problema' | 'blocaj' | 'neconformitate' | 'oportunitate';
export type Urmare = 'ajustare' | 'task' | 'proiect' | 'strategie' | 'nimic';
export interface CampuriObservatie {
  de: RefActor | 'sistem' | null;                 // cine a scris-o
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
}

/** Mandatul agentului unui rol: îndrumare pentru model, nu o restricție tehnică. */
export interface Mandat {
  faceSingur: string[];
  intreabaOmul: string[];
  nuFace: string[];
}
export type StareRol = 'pornit' | 'pregatit';
export interface CampuriRol {
  personaj: string | null;                        // numele cu care e chemat agentul
  functie: string | null;
  seOcupaDe: string | null;
  titular: Id | null;                             // omul care ocupă rolul; același om e și `responsabil`, ca `om:<id>`
  areAgent: boolean;                              // false: rol doar al omului
  mandat: Mandat;
  text: string;                                   // 1.2: textul fișei, fără antet (Markdown): responsabilitățile, cum lucrează
}

// ---------- Elementele, pe tip ----------

export type Organizatie = ElementDe<'organizatie', null, CampuriOrganizatie>;
export type Divizie = ElementDe<'divizie', null, CampuriDivizie>;
export type Macroproces = ElementDe<'macroproces', null, CampuriMacroproces>;
export type Proces = ElementDe<'proces', StareProces, CampuriProces>;
export type Subproces = ElementDe<'subproces', null, CampuriSubproces>;
export type Activitate = ElementDe<'activitate', null, CampuriActivitate>;
export type Caz = ElementDe<'caz', StareCaz, CampuriCaz>;
export type Strategie = ElementDe<'strategie', null, CampuriStrategie>;
export type Proiect = ElementDe<'proiect', StareProiect, CampuriProiect>;
export type Etapa = ElementDe<'etapa', null, CampuriEtapa>;
export type Livrabil = ElementDe<'livrabil', StareLivrabil, CampuriLivrabil>;
export type Task = ElementDe<'task', StareTask, CampuriTask>;
export type Observatie = ElementDe<'observatie', StareObservatie, CampuriObservatie>;
export type Rol = ElementDe<'rol', StareRol, CampuriRol>;

/** Un singur fel de element, pentru toate nivelurile: se deosebesc după `tip`. */
export type Element = Organizatie | Divizie | Macroproces | Proces | Subproces | Activitate | Caz | Strategie | Proiect | Etapa | Livrabil | Task | Observatie | Rol;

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

export interface Instantaneu {
  contract: VersiuneContract;
  la: Moment;
  loc: { id: string; nume: string; fel: 'personal' | 'organizatie'; limba: string; repetitie: boolean; proba: boolean };
  om: { id: string; nume: string };
  elemente: Element[];
  actori: Actor[];
  vederi: Vederi;
  rulari: Rulare[];                               // 1.2: rulările autonome din aceeași fereastră de zile, cele mai noi întâi
  erori: { cale: string; mesaj: string }[];
}

// ---------- Operațiile ----------
// Lista e fixă. Sunt aceleași operații pe care le folosește sesiunea din chat prin comenzile programului.
// Modelul organizației (macroprocese, procese, subprocese, activități, divizii, strategii, roluri) nu are operații de
// scriere în 1.1: îl schimbă oamenii, din chat. În intrare, null la un câmp opțional înseamnă „nimic”.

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
}

export interface DeschidereCaz {
  proces: Id;
  titlu: string;
  context?: string | null;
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
  conditiiFinalizare?: string | null;
  etape?: Id[] | null;
  obiectiv?: string | null;
  decizie?: string | null;
}

/** Închiderea (`incheiat` sau `oprit`) cere `decizie`. */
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
export interface Raspuns<E extends Element> {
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
  'task.contribuie': { intrare: ContributieTask; raspuns: Raspuns<Task> };
  'task.incheie': { intrare: IncheiereTask; raspuns: Raspuns<Task> & { urmator: Task | null; cazInchis: boolean } };
  'caz.deschide': { intrare: DeschidereCaz; raspuns: Raspuns<Caz> & { task: Task | null } };
  'caz.inchide': { intrare: InchidereCaz; raspuns: Raspuns<Caz> };
  'caz.anuleaza': { intrare: AnulareCaz; raspuns: Raspuns<Caz> };
  'proiect.creeaza': { intrare: CreareProiect; raspuns: Raspuns<Proiect> };
  'proiect.modifica': { intrare: ModificareProiect; raspuns: Raspuns<Proiect> };
  'livrabil.creeaza': { intrare: CreareLivrabil; raspuns: Raspuns<Livrabil> };
  'livrabil.modifica': { intrare: ModificareLivrabil; raspuns: Raspuns<Livrabil> };
  'observatie.adauga': { intrare: AdaugareObservatie; raspuns: Raspuns<Observatie> };
  'observatie.analizeaza': { intrare: AnalizaObservatie; raspuns: Raspuns<Observatie> };
  'observatie.inchide': { intrare: InchidereObservatie; raspuns: Raspuns<Observatie> };
  'inlocuire.vazuta': { intrare: VazutInlocuire; raspuns: Raspuns<Task | Proiect | Livrabil | Observatie> };
}

/** Un rând din lista operațiilor (`contract.js operatii`): numele, descrierea și câmpurile intrării. */
export interface DescriereOperatie {
  nume: keyof Operatii;
  descriere: string;
  cere: string[];
  poate: string[];
}

/** Fișierul de exemple: un instantaneu, fiecare operație cu intrarea și răspunsul ei, câte o eroare pe fiecare cod. */
export interface Exemple {
  contract: VersiuneContract;
  instantaneu: Instantaneu;
  operatii: { [K in keyof Operatii]: { intrare: Operatii[K]['intrare']; raspuns: Operatii[K]['raspuns'] } };
  erori: Record<CodEroare, Eroare>;
}
