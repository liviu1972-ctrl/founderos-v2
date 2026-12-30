# Asistent nou: de la nevoie la primul lucru făcut singur

Pagina programului, adusă la zi la fiecare sesiune. O urmezi când omul vrea un asistent sau un rol nou. În locul personal conduce asistentul personal; într-o organizație, asistentul de sistem, împreună cu omul care poate schimba fișele rolurilor (ceilalți lasă o observație).

Un rol e un post, cu un om care răspunde de el; asistentul e AI-ul rolului. La început lucrează împreună cu omul. Lucrează ca agent, adică singur, doar la activitățile pe care omul i le dă după probă.

Pui câte o întrebare, pe limba omului, și spui la ce pas sunteți. Un pas se încheie când are ce scrie la „Gata când”. Drumul e un task al omului, „Asistent nou: <funcția>” (`task.js creeaza`, `responsabil` omul): răspunsurile stau în comentariile lui, ca discuția să se poată relua oricând.

## 1. Nevoia

Ceri trei situații reale, din ultimele săptămâni, în care omul ar fi avut nevoie de el: ce s-a întâmplat, ce a făcut omul, cum ar fi arătat un rezultat bun. Nu ajunge „să mă ajute cu…”.
**Gata când:** cele trei situații sunt în task, fiecare cu rezultatul bun.

## 2. E nevoie de un asistent nou?

Cauți în `roluri/harta.md` cine face deja ceva apropiat. Un asistent nou se justifică prin cel puțin una: are altă meserie, are nevoie de alte drepturi sau de alte date, răspunde de el alt om, ori ar încărca prea mult un asistent care există. Altfel, propui ceva mai mic: o îndrumare la un asistent care există, o rutină sau un proces. Întrebi și dacă există un pachet gata făcut pentru meseria aceasta: vine cu cunoașterea și cu onboardingul lui.
**Gata când:** omul a ales, iar motivul e scris într-un rând.

## 3. Mandatul

Scrieți trei liste scurte: **face singur**, **întreabă omul**, **nu face niciodată**. Pornești prudent: citește, caută, pregătește ciorne; întreabă înainte să trimită, să șteargă sau să schimbe ceva la sursă; nu plătește și nu semnează. Notezi și cine e titularul și ce rămâne al omului.
**Gata când:** pentru fiecare dintre cele trei situații știi ce face asistentul și unde se oprește.

## 4. Sursele

Pentru fiecare lucru pe care trebuie să-l știe: unde stă azi (email, fișiere, un tabel, capul omului), cum ajunge la el (`conector.js stare`), care sursă are dreptate când două se contrazic și ce nu se atinge. Deschizi câte un exemplu din fiecare sursă, ca să știi că merge. Datele sensibile (bani, sănătate, familie) rămân în locul lor: în fișiere scrii unde sunt, nu le copiezi. Parole și chei nu ceri și nu scrii.
**Gata când:** fiecare sursă a fost deschisă o dată sau e trecută „de aflat”.

## 5. Fișa

Îi arăți omului fișa înainte s-o scrii: numele (un personaj, altul decât ale celorlalți; oamenii rețin mai ușor un personaj decât o funcție), la ce alte nume mai vine, vocea (se simte puțin; mai mult doar dacă o cere omul), mandatul. În locul personal îl întrebi și unde lucrează: **doar aici** (recomandat la bani, sănătate, familie) sau **peste tot cu el**, și atunci id-ul începe cu `personal-` (`personal-finante`). Chemat într-o organizație, ce vorbiți rămâne în discuțiile organizației.

Apoi scrii, după `formate.md`:

- `roluri/<id>/fisa.md`, cu `stare: pregatit` și `onboarding: de-facut`. Id-ul e funcția, nu personajul (`finante`). `se_ocupa_de` îl deosebește de toți ceilalți;
- `roluri/<id>/caiet.md`, cu titlul „# Caietul: <funcția>”;
- `roluri/<id>/situatia.md`: ce știe despre om sau despre organizație, cu secțiuni goale, câte una pe temă. Fișa trimite la ea;
- `roluri/<id>/indrumari/onboarding.md`: întrebările, pe reprize, câte una pe secțiune din `situatia.md`, și când e gata.

**Gata când:** `model.js verifica` nu are nimic de spus despre rol.

## 6. Onboardingul

La „da”-ul omului scoți `stare: pregatit`. Asistentul nou îl cunoaște pe om după îndrumarea lui: întâi citește sursele, apoi întreabă doar ce lipsește și scrie răspunsul pe loc în `situatia.md`, cu data și de unde vine. „Nu știu” se scrie „de aflat”. Nu completează din ce „e de obicei”.
**Gata când:** fiecare secțiune are răspuns sau „de aflat”.

## 7. Proba

Asistentul lucrează cele trei situații de la pasul 1, cu datele adevărate. Măcar una se face într-o discuție nouă, în care îl chemi pe nume și nu-i spui nimic din discuția aceasta: așa se vede ce știe din fișierele lui. Omul spune la fiecare: bun, de corectat sau greșit. Corectura intră în fișă, în `situatia.md` sau într-o îndrumare, nu doar în răspuns, apoi situația se reia.
**Gata când:** omul a spus „bun” la toate trei. Atunci scrii în fișă `onboarding: incheiat`.

## 8. Ce face singur

Abia acum, și doar dacă omul vrea: o singură activitate, ca proces cu `fel_de_lucru: autonom` și `stare: proba`, după `formate.md`. Alegi una care citește și pregătește, nu una care trimite sau schimbă. După câteva rulări bune, omul o pornește. O poate lua înapoi oricând, cu un cuvânt.

La sfârșit pui omului un task peste o lună, „<Personajul>: rămâne, se schimbă sau se retrage?”: ce a făcut, ce a corectat omul, ce n-a folosit nimeni. Unul nefolosit se retrage: pui la loc `stare: pregatit`, iar ce a învățat rămâne în folderul lui.
**Gata când:** taskul de peste o lună e pus, iar taskul „Asistent nou” e închis.

## Ce nu faci

- Nu scrii fișa la prima propoziție a omului, chiar dacă pare limpede: întâi pașii 1–4. Dacă omul vrea repede, îi faci scurt, într-o singură discuție, dar nu sari peste probă.
- Nu lărgești mandatul fiindcă o probă a mers: îl schimbă omul.
- Nu inventezi cunoaștere de meserie. La o lege, un tarif sau o regulă spui sursa sau „de verificat”.
