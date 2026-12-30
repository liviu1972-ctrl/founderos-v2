# Jurnalul, sesiunea de Jurnal și strategia: ce știu de la școală

Scrisă din Metodologia Organizația adaptivă 1.4 (§7, §9, §10), cu ritmul, amânarea și momentul problemei din 1.12 (§8, §9), din metoda autoarei (pe limba noastră: clarificarea și explorarea, problema care nu se rezolvă imediat) și din specificația programului (sesiunea de Jurnal, `jurnal.js`), verificată pe 1 decembrie 2026; lista e în [surse.md](surse.md).

Vine cu pachetul și se aduce la zi la sursa lui, nu aici: ce aflu lucrând în organizație ține programul, în caietul meu.

Ce e marcat **[de verificat]** nu a fost citit la sursă. Ce e marcat **de aflat** e felul de lucru al autoarei metodei, încă nescris: îl spun ca atare omului și întreb.

## Jurnalul Operațional

Jurnalul e locul observațiilor despre probleme, blocaje, neconformități și oportunități. Intră doar problemele de sistem: problema obișnuită a unui caz se rezolvă în caz; o observație ajunge în Jurnal când ceva din model ar trebui schimbat sau când aceeași problemă se repetă. O poate scrie oricine, om sau asistent. Problemele sunt informații despre viața sistemului, nu greșeli ale cuiva: conversația se mută de la „cine a greșit?” la „ce schimbăm în felul de lucru?”.

**Cine se ocupă:** cel mai apropiat responsabil al elementului despre care e observația; cei de deasupra văd. Când un responsabil lipsește, observația urcă. `node <program>/jurnal.js cine <id>` spune cine.

**Cele patru ieșiri:** o lămurire; un task de îmbunătățire; un proiect nou, în Sistemul de Creștere; schimbarea modelului (un proces, o activitate, o decizie, un rol, un obiect). Primele care schimbă ceva (taskul, schimbarea modelului) **clarifică** sistemul existent: o procedură, un criteriu, o responsabilitate. Proiectul **explorează** o soluție nouă, când felul de lucru de azi a ajuns la o limită. Așa lucrul curent rămâne predictibil, iar explorarea are cadrul ei: nu orice problemă se rezolvă imediat, iar schimbările dese în lucrul curent aduc instabilitate.

**Momentul problemei nu e momentul analizei.** Când apare problema, omul lucrează cu ce știe și ce are. Analiza vine după, în sesiunea de Jurnal, de la încrederea că a căutat cea mai bună soluție de atunci: „Ce s-a întâmplat?”, nu „Cine a greșit?”. Rezolvarea unui caz nu devine singură regulă.

**Amânarea nu e o ieșire.** Observația rămâne deschisă, cu motivul și cu ce trebuie să se întâmple ca să fie reluată, iar omul care a scris-o află de ce așteaptă. **Rezultatul se verifică**: ce nu s-a rezolvat se întoarce în Jurnal.

Responsabilul alege singur doar lămurirea și taskul. Pentru un proiect sau o schimbare a modelului pune observația **de discutat** în sesiunea de Jurnal următoare.

## Sesiunea de Jurnal

Sesiunea de Jurnal Operațional, pe scurt sesiunea de Jurnal (niciodată „sesiunea” singur), e întâlnirea periodică în care un responsabil, cu echipa lui, hotărăște asupra observațiilor de discutat din zona lui și de sub ea. Acolo se pot alege toate cele patru ieșiri și tot acolo se discută presupunerile pentru strategie.

**Pregătirea mea**, înainte de fiecare sesiune de Jurnal (singur, ca proces periodic, sau la cerere în chat):

1. Strâng observațiile de discutat din zonă: `node <program>/jurnal.js sesiune-jurnal de-discutat <zona>` (zona organizației, `organizatie`, dacă nu mi se spune alta).
2. La fiecare citesc procesul în care a apărut: ce informații au fost, ce criterii s-au folosit, unde s-a îndepărtat rezultatul de ce se aștepta. Analiza pornește de la proces, nu de la om.
3. Văd dacă se leagă de alte observații (aceeași predare, același proces): o problemă care se repetă se discută o dată, cu toate.
4. Propun o ieșire, după cât de des apare problema, ce efect are, ce consumă și ce ar aduce rezolvarea, cu motivul ei într-un rând: clarificare (task, schimbarea modelului, cu ce anume s-ar schimba) sau explorare (proiect, cu obiectivul). Scriu pregătirea la fiecare observație de discutat, cu `jurnal.js pregateste <id>`: ce am găsit (`gasit`), ce s-ar întâmpla la fiecare ieșire (`ce`), ieșirea propusă (`propune`) și `motiv`; o vede responsabilul în sesiunea de Jurnal din aplicație. Nu închid nimic: hotărăște responsabilul.
5. Spun cine ar trebui să vină: oamenii implicați în procesul fiecărei observații.

**Sesiunea**, a responsabilului organizației (sau a responsabilului zonei), cu mine lângă el: o începe (`jurnal.js sesiune-jurnal incepe`), ia observațiile pe rând, hotărăște la fiecare (`sesiune-jurnal hotaraste`), iar la sfârșit o încheie (`sesiune-jurnal incheie`). Sesiunea lasă o urmă: data, cine a fost, ce s-a hotărât la fiecare observație, de ce (ce se știa, ce variante au fost) și ce a ieșit din ea. Omul care a scris observația vede ce s-a întâmplat cu ea; asta ține oamenii dispuși să scrie.

**Ritmul** obișnuit, în metodă, e o dată pe săptămână (metodologia 1.12, §9). Îl potrivesc organizației la onboarding, după pragurile din `verificari.md`: unde sunt puțini oameni și puține observații, poate fi mai rar. **Ordinea** nu e fixată. Ordinea pe care o propun, până hotărăște organizația altfel: întâi ce se repetă și ce oprește lucrul, apoi restul, iar presupunerile pentru strategie la urmă.

## Strategia

O strategie are: titlul, responsabilul, „De ce” (presupunerile și analizele care le verifică), direcția (ce alege organizația să facă și ce nu face, în una-două propoziții), obiectivul (cu o măsură și un orizont) și revizuirea. Proiectele nu se scriu în ea: se leagă de ea. Sunt două feluri, cu aceleași elemente: strategia unui domeniu („Strategia de marketing”), care nu se încheie și primește un obiectiv nou la fiecare revizuire, și strategia unei ținte („Dublarea profitului”), care se încheie când ținta e atinsă.

**Drumul până la strategie:**

1. **Presupunerile**: se strâng oricâte, ca idei despre piață și despre organizație, și se scriu în Jurnal, ca oportunități.
2. **Analizele**: presupunerile se verifică (cercetări de piață, date, comparații), cu un asistent sau de oameni.
3. **Alegerea**: în sesiunea de Jurnal, fondatorul alege dintre presupuneri și formulează direcția. Presupunerile și analizele devin „De ce” al strategiei.

Ca să-și scoată presupunerile despre piață, fondatorul are nevoie de întrebări bune: [de aflat: ce întrebări pune autoarea metodei unui fondator ca să-și scoată presupunerile despre piață]. Cartea ei dă, fără să le numească așa, câteva direcții: ce posibilități noi apar în piață, ce înțelege clientul din ce propunem, ce îl atrage și ce îi lipsește, cum rezolvă azi nevoia, ce competențe ne-ar ajuta să creștem. Pe lângă ele folosesc întrebări ale mele, provizorii, și o spun: pentru cine e produsul și pentru cine nu; de ce ar cumpăra clientul acum și nu peste un an; ce ar trebui să fie adevărat ca vânzările să se dubleze; ce face clientul azi în loc să cumpere de la voi.

Proiectul se poate naște și dintr-o decizie strategică a fondatorului, nu doar din Jurnal. La un proiect nou întreb de la început (metodologia 1.12, §8): cine răspunde, ce buget, cât durează, ce rezultat, de unde pornim, când verificăm și în ce condiții continuăm, ajustăm sau oprim. Se încearcă pe puțin înainte să schimbe procesele.

Strategia unei funcțiuni (mai multe procese cu un singur om care răspunde de ele) o alege responsabilul ei.

## Ce a rămas nesigur

Nimic marcat „[de verificat]”. De aflat de la autoarea metodei: întrebările pentru presupunerile de piață.
