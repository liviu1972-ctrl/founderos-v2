---
id: founderos-nivelul-2-pe-email
date: 2026-12-01
status: working
scope: os/founderos
---

# Instalarea founderOS, nivelul 2: pașii, pentru email

Varianta de trimis pe email a [ghidului adminului](nivelul-2.md). Se deschide pe calculatorul omului; comenzile se copiază de aici și se lipesc în PowerShell (clic dreapta sau Ctrl+V), fiecare pe un singur rând, fără să fie schimbate. Unde o comandă cere ceva (numele organizației, adresa depozitului, id-ul), îl lipești când apare întrebarea și apeși Enter.

Cine face organizația (fondatorul) face partea A. Cine intră într-o organizație făcută de altcineva (colegul) face partea B. Cu mai multe organizații, A se face o dată pe fiecare, de fondatorul ei, iar B o dată pe fiecare organizație în care intri.

## Înainte

- Nivelul 1 e complet pe calculator (toate rândurile fără „dacă vrei” au `[x]` la comanda de la „Oricând”).
- Fondatorul are numele de utilizator GitHub ale colegilor; colegii au primit invitația la depozit.

## Pentru toți: programul la zi

Apeși tasta Windows, scrii `PowerShell` și apeși Enter. În fereastră lipești și apeși Enter:

```
git -C C:\founderos\program pull
```

Vezi fișiere schimbate sau `Already up to date.`

## A. Fondatorul: faci organizația

**A1. Faci organizația.** Lipești comanda; la „Numele organizației” scrii numele ei întreg (de exemplu: Atelierul Verde) și apeși Enter:

```
$nume = Read-Host 'Numele organizației'; node C:\founderos\program\instaleaza.js organizatie --nume $nume
```

Trece când scrie „Organizația „…” e făcută” și „Asistentul de sistem e pus, pornit, cu tine titular”. Din primul rând notezi id-ul organizației, ultimul cuvânt din cale (în `C:\founderos\organizatii\atelierul-verde`, id-ul e `atelierul-verde`).
- Dacă scrie „Asistentul de sistem nu e pus”: refaci pasul „programul la zi”, apoi A1.
- Dacă scrie „era deja … o las cum e”: organizația e deja făcută; mergi mai departe.

**A2. Depozitul pe GitHub.** Pe github.com/new, cu contul tău GitHub: la „Repository name” scrii id-ul organizației, alegi **Private** și nu bifezi nimic altceva (fără README, fără `.gitignore`, fără licență). „Create repository”. Copiezi adresa care se termină în `.git`.

**A3. Legi organizația de depozit.** Lipești comanda; la întrebări lipești adresa, apoi scrii id-ul, fiecare urmat de Enter. Dacă apare o fereastră GitHub, confirmi.

```
$adresa = Read-Host 'Adresa depozitului'; $id = Read-Host 'Id-ul organizației'; node C:\founderos\program\instaleaza.js organizatie copie $adresa --loc $id
```

Trece când scrie „a ajuns acolo”. Rândul de sub el, „Un coleg intră …”, îl trimiți colegilor: are adresa lor. Dacă scrie că depozitul „nu e gol”, s-a bifat ceva la creare: faci altul, gol, și reiei A3.

**A4. Accesul colegilor.** Pe github.com, în depozit: „Settings”, „Collaborators”, „Add people”, numele de utilizator GitHub al colegului, „Add … to this repository”. Pentru fiecare coleg.

**A5. Asistentul de sistem.** În aplicația Claude, fila „Code”, faci un „environment” nou cu folderul `C:\founderos\organizatii\<id>` (chiar el), în modul „Auto”, și scrii:

```
asistentul de sistem, hai să facem onboardingul
```

Dacă sunt colegi, îi ceri întâi: „asistentul de sistem, adaugă-i în membri pe <Numele întreg al colegului>”. Apoi deschizi o sesiune nouă în aceeași organizație (ca adăugarea să plece pe GitHub) și continui acolo. De aici conduce asistentul de sistem: promisiunea de valoare, fluxul de valoare, harta macroproceselor, strategia și proiectul implementării, colegii, primul proces.

## B. Colegul: intri în organizație

**B1. Accepți invitația.** În emailul de la GitHub: „View invitation”, apoi „Accept invitation”.

**B2. Aduci organizația.** Lipești comanda; la întrebare lipești adresa depozitului (de la fondator, se termină în `.git`) și apeși Enter. Dacă apare o fereastră GitHub, intri cu contul tău și apeși „Authorize”.

```
$adresa = Read-Host 'Adresa depozitului'; node C:\founderos\program\instaleaza.js intra $adresa
```

Trece când scrie „e adusă pe calculator” (sau „am adus ce era nou”), „Ești în membrii organizației” și „se potrivește cu cel din membri”.
- „Nu ești în membrii organizației”: îi scrii fondatorului să te adauge (A5), apoi reiei B2.
- „Numele tău din Git … nu e al tău”: lipești comanda `git config --global user.name "…"` din același rând, apoi reiei B2.
- „Nu pot aduce organizația”: verifici adresa și că ai acceptat invitația (B1), apoi reiei B2.

**B3. Deschizi organizația.** În aplicația Claude, fila „Code”, un „environment” nou cu folderul `C:\founderos\organizatii\<id>`, în modul „Auto”, și scrii, cu numele asistentului tău:

```
<Numele asistentului>, ce e organizația aceasta?
```

## Oricând

Unde a rămas instalarea, pentru nivelul 1 și pentru fiecare organizație:

```
node C:\founderos\program\instaleaza.js stare
```

Aceeași listă e în aplicația founderOS a organizației, la placa „Instalarea”. Nivelul 2 e complet pe o organizație când toți pașii ei fără „dacă vrei” au `[x]`; somnul organizației se bifează a doua zi, după o noapte cu aplicația Claude deschisă pe calculatorul fondatorului.

Dacă ceva nu merge: notezi numărul pasului și ce scrie pe ecran.
