---
id: securitate
titlu: "Verificarea lunară de securitate"
grup: founderos                   # proces despre founderOS (§7): fără macroproces, mereu în baza
stare: activ
rezultat: "raportul de securitate al lunii, citit de administratorul agenților"
declansator:
  fel: timp
  cadenta: lunar
  ziua: 2
  ore: 9-18
gazda: organizatie
activitati: [verifica, citeste-verificarea]
---

O dată pe lună, programul verifică locul și calculatorul pe care rulează verificarea (§11), al administratorului agenților (în locul personal, al omului locului; la un asistent cu altă gazdă, al gazdei lui). Verificarea cere calculator, deci rămâne acolo și când locul are ceasul în cloud. Ce verifică: secretele în repo, conectorii și conturile de serviciu, rutinele și gazdele lor, uneltele pe care gazda nu le are, regulile „allow” care ar trece într-o rulare autonomă, cine a schimbat modelul, fișele și regulamentul. Raportează, nu oprește și nu aprobă nimic.
