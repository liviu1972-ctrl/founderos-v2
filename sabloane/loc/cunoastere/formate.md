# Forma fișierelor scrise de oameni

Pagina aceasta e a programului și se aduce la zi la pornirea fiecărei sesiuni; nu se editează aici. Modelul organizației îl scriu oamenii, ca fișiere Markdown cu antet; după o schimbare, `model.js verifica` trebuie să spună „Nicio problemă.” Id-ul e numele fișierului (sau al folderului): litere mici, cifre și cratimă. Ce e „opțional” poate lipsi.

**Fișa rolului**, `roluri/<id>/fisa.md` (id-ul e funcția, nu personajul):

```yaml
id: productie
personaj: "Scotty"                 # numele cu care e chemat
voce: "direct, cu cifrele pe masă"
functie: "Producție"
se_ocupa_de: "comenzile din atelier, materialele, termenele"   # un rând, distinct de celelalte roluri
titular: liviu                     # id din membri.yaml
unelte: [email, calendar, fisiere]               # capacitățile: ce conectori îi trebuie (§7)
face_singur: [citeste, calculeaza, scrie-ciorne]
intreaba_omul: [comanda-la-furnizori, trimite-email]
nu_face: [semneaza]
# stare: pregatit   doar la un rol nepornit;   agent: false   doar la un rol fără agent
```
Corpul: `# <Titlu>`, apoi `## Mandatul`, `## Responsabilități`, `## Cum lucrez`. Lângă fișă: `caiet.md`.

**Procesul**, `operational/procese/<id>/proces.md`:

```yaml
id: ofertare
titlu: "Ofertare"
macroproces: flux-de-valoare       # opțional
divizie:                           # opțional
stare: activ                       # activ | pauza | proba
rezultat: "oferta trimisă clientului"
declansator: { fel: om }           # om | timp (cadenta, fereastra) | email (de_la, subiect_contine, verifica_la)
gazda: organizatie                 # doar cu declanșator automat sau activitate autonomă
activitati: [calcul-pret, redactare, trimitere]          # ordinea
subprocese:                        # opțional; fără „dupa”, se cere după orice activitate principală
  - { id: negociere, dupa: trimitere, cand: "clientul cere alt preț", activitati: [recalculare] }
```
Corpul: pe scurt, ce urmărește procesul. Lângă el poate sta `standard.md`.

**Activitatea**, `operational/procese/<proces>/activitati/<id>.md`:

```yaml
id: redactare
titlu: "Redactarea ofertei"
rol: vanzari
fel_de_lucru: autonom              # manual | asistat (implicit) | autonom
intrare: "prețul calculat"
rezultat: "ciorna ofertei"
unelte_permise: [citire-fisiere, scriere-fisiere]       # doar la autonom
citeste_din_afara: false           # true = nicio unealtă care trimite în afară
termen_zile: 2                     # opțional
```
Corpul: `## Pași` (rânduri cu `-`; devin checklistul taskului; pot lipsi), apoi `## Procedura` (opțională).

**Divizia**, `divizii/<id>.md`: `id`, `titlu`, `responsabil`. **Strategia**, `crestere/strategii/<id>.md`: `id`, `titlu`; corpul e descrierea. **Macroprocesul**, `operational/macroprocese/<id>.md`: `id`, `titlu`, `cod` (opțional).

**Proiectul** și **livrabilul** se scriu cu `proiect.js`, nu de mână: proiectul are `titlu`, `responsabil`, `strategie`, `divizie`, `stare` (propus | activ | incheiat | oprit), `inceput`, `conditii_finalizare`, `etape` și, la închidere, `decizie`; livrabilul are `titlu`, `etapa`, `responsabil`, `termen`, `stare` (de_facut | in_lucru | de_acceptat | acceptat | anulat), `criterii_acceptare` și pașii.

Cazurile, taskurile și observațiile se scriu doar cu `caz.js`, `task.js` și `jurnal.js`.
