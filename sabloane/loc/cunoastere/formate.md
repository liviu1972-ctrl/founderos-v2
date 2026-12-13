# Forma fișierelor scrise de oameni

Pagina e a programului, adusă la zi la fiecare sesiune; nu se editează aici. Modelul îl scriu oamenii, Markdown cu antet; după o schimbare, `model.js verifica` spune „Nicio problemă.” Id-ul e numele fișierului (sau al folderului): litere mici, cifre, cratimă.

**Fișa rolului**, `roluri/<id>/fisa.md` (id-ul e funcția, nu personajul):

```yaml
id: productie
personaj: "Scotty"                 # numele cu care e chemat
voce: "direct, cu cifrele pe masă"
functie: "Producție"
se_ocupa_de: "comenzile din atelier, materialele"   # un rând, distinct de celelalte roluri
titular: liviu                     # id din membri.yaml; mai mulți: [andreea, cristina]
gazda: ana                         # opțional, în organizație: la ea, ce cere calculator
semneaza: "Scotty (Producție)"    # opțional
unelte: [email, fisiere]           # capacitățile conectorilor (`conector.js stare`)
face_singur: [citeste, scrie-ciorne]
intreaba_omul: [trimite-email]
nu_face: [semneaza]
memorie: medie                     # opțional, treapta memoriei: mica | medie | mare
```
Corpul: `# <Titlu>`, `## Mandatul`, `## Responsabilități`, `## Cum lucrez`; lângă fișă, `caiet.md`. **Fără agent** (rol al omului): `agent: false`, fără `personaj` și `voce`; numele e `functie`, iar activitățile lui sunt manuale. **Pregătit**: `stare: pregatit`; îl pornești scoțând rândul. Rolul ține de o divizie prin procesele ale căror activități le face. `pachet`, `onboarding`, `schimbari` le scrie programul.

**Nota** din caiet, un rând de cel mult 240 de caractere: `- 2026-11-22 · discuția · spus de om: Pe WhatsApp îi scriu scurt.` Proveniența: `spus de om`, `verificat în sursă` sau `dedus de model`. Coada o pune programul.

**Cartea** are în antet `putere`; când cartea și locul spun altceva:
- `obliga` (legea, norma): are dreptate cartea;
- `sfatuieste` (metoda, manualul): are dreptate locul, cu abaterea în caiet;
- `descrie` (documentația unei unelte): are dreptate sursa, la zi.

**Procesul**, `operational/procese/<id>/proces.md`:

```yaml
id: ofertare
titlu: "Ofertare"
macroproces: flux-de-valoare       # opțional
divizie: vanzari                   # opțional
stare: activ                       # activ | pauza | proba
rezultat: "oferta trimisă"
declansator: { fel: om }           # om | email (de_la, subiect_contine, verifica_la) | timp:
#   cadenta: zilnic|saptamanal|lunar|la-N-zile; fereastra: zi-lucratoare (9–18)|noaptea|oricand; ore: 7-9; ziua: 1
gazda: organizatie                 # doar automat; sau un om, ca la fișă
model: claude-opus-5-5             # opțional
activitati: [calcul-pret, redactare, trimitere]
subprocese:                        # opțional; fără „dupa”, după orice activitate principală
  - { id: negociere, titlu: "Negociere", dupa: trimitere, cand: "alt preț", activitati: [recalculare], apoi: calcul-pret }   # titlu: numele pentru om
```
`apoi` (opțional): după ultima activitate a subprocesului, ștafeta continuă de la această activitate principală, cu task nou; fără el, de după `dupa`. Corpul: ce urmărește procesul; lângă el, `standard.md`. Deciziile, sfârșiturile, fazele, cei din afară, obiectele, promisiunea: `diagrama.md`.

**Activitatea**, `operational/procese/<proces>/activitati/<id>.md`:

```yaml
id: redactare
titlu: "Redactarea ofertei"
rol: vanzari
fel_de_lucru: autonom              # manual | asistat (implicit) | autonom
intrare: "prețul calculat"
rezultat: "ciorna ofertei"
unelte_permise: [citire-fisiere]   # doar la autonom; și acțiuni de conector
citeste_din_afara: false           # true = nicio unealtă care trimite în afară
termen_zile: 2                     # opțional
```
Corpul: `## Pași` (rânduri cu `-`, checklistul taskului), `## Procedura` (opțional).

**Divizia**, `divizii/<id>.md`: `id`, `titlu`, `responsabil`. **Strategia**, `crestere/strategii/<id>.md`: `id`, `titlu`, corpul. **Macroprocesul**: `id`, `titlu`, `cod`, `procese`.

**Proiectul** și **livrabilul** se scriu cu `proiect.js`; cazurile, taskurile și observațiile cu `caz.js`, `task.js`, `jurnal.js`. Raportul lunar și securitatea: `raport.js instaleaza --rol <id>`, `securitate.js instaleaza --rol <id>` (rolul care le face; în locul personal, implicit).
