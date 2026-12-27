---
id: consolidare
titlu: "Somnul locului"
fel_de_lucru: autonom
prin: somn                        # o face programul somnului, cu modelul chemat ca funcție, fără unelte și fără rol: e al locului
intrare: "conversațiile de după somnul trecut, notele zilei din caietele asistenților și ale locului"
rezultat: "ce s-a aflat, așezat în memoria asistenților și a organizației, și nota somnului"
citeste_din_afara: false
---

## Pași

1. Ia conversațiile de după somnul trecut
2. Află din ele, cu modelul, ce s-a aflat
3. Verifică fiecare lucru aflat și pune-l la locul lui
4. Strânge temele care au trecut de pagină
5. Scrie nota somnului și mută semnul

## Procedura

Activitatea nu o face un asistent cu unelte, ci programul somnului (`prin: somn`). Ceasul îl pornește noaptea, între 1 și 5; dacă atunci calculatorul e închis, la prima bătaie liniștită din aceeași zi. Nimeni nu e de față și nimic nu pleacă în afară.

1. Programul ia conversațiile de după semnul somnului trecut, cele mai vechi întâi, în loturi; un lot ține conversațiile unui singur asistent, iar într-o organizație discuțiile fără asistent fac lotul organizației, chiar dacă locul n-are niciun asistent. Dacă nu e nimic nou și nicio parte a caietelor nu a trecut de margine, se oprește aici: modelul nu pornește.
2. Pentru fiecare lot, modelul primește textul conversațiilor și notele pe care le are deja asistentul sau organizația și spune ce s-a aflat: o preferință a omului, ceva despre om, meserie, un semn într-o carte, ceva de făcut spus cu om și termen, ce ar schimba modelul locului; într-o organizație și un fapt despre ea, o hotărâre a unui om, nota unei discuții fără notă, dar nimic despre oameni. Modelul nu are unelte și nu scrie nimic.
3. Programul verifică fiecare lucru: „spus de om” rămâne doar dacă vorbele omului se găsesc în mesajele lui; ce vine dintr-un email sau dintr-un document citit poate fi un fapt, niciodată o purtare. Apoi îl pune la locul lui: adaugă o notă, o întărește, o înlocuiește, o urcă „pe de rost” sau o coboară când o parte e plină. Când doi oameni au spus lucruri diferite, rămân amândouă, iar responsabilul primește o observație de închis cu un cuvânt; alegerea lui se aplică la somnul următor.
4. O temă a caietului care a trecut de pagină se strânge: notele asemănătoare devin una, iar cazurile merg în istoric.
5. Tot ce s-a mișcat se scrie în nota somnului, `memorie/somn/<data>.md`, cu discuția și vorbele omului; de acolo se face „Ce am învățat ieri”. Semnul se mută doar după ce lotul s-a așezat. Un lot neterminat (limita abonamentului, timpul rulării) se desface întreg și se reia la somnul următor.

Somnul nu scrie în `fisa.md`, în `reguli.md` și în `standard.md`: regulile le schimbă oamenii. Nu face taskuri din fire rămase deschise. Starea locului (`memorie/stare.md`) doar o verifică, nu o rescrie.
