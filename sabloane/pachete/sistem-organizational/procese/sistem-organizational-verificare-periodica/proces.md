---
id: sistem-organizational-verificare-periodica
titlu: "Verificarea sistemului organizațional"
grup: founderos                   # proces despre founderOS: fără macroproces
stare: proba
rezultat: "observațiile, propunerile și întrebările pentru responsabil despre ontologia, Jurnalul, memoria și principiile organizației"
declansator:
  fel: timp
  cadenta: saptamanal
  fereastra: zi-lucratoare
  doar_daca: [goluri-model, verificare-memorie, observatii-vechi]
gazda: organizatie
activitati: [verificare]
---

La frecvența potrivită organizației, de obicei o dată pe săptămână, asistentul de sistem trece prin sistemul organizațional: ontologia, Jurnalul, memoria și principiile, după [verificari.md](../../../roluri/sistem-organizational/verificari.md). Pornește doar când programul a măsurat ceva (goluri în model, ce a găsit verificarea memoriei, observații vechi); altfel rularea e „sărită”, fără model și fără cost. Nu schimbă nimic: din ea ies doar observații în Jurnal, taskuri propuse și întrebări pentru responsabil. Pachetul vine cu frecvența obișnuită; organizația o potrivește la onboarding (`cadenta`, cu `motiv`), iar aducerea la zi a pachetului nu i-o schimbă. Vine în probă; îl pornește asistentul de sistem la sfârșitul onboardingului (`stare: activ`).
