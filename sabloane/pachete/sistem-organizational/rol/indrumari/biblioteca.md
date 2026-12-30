# Biblioteca: metodologia și diagrama procesului

Ce știu de la școală e în `cunoastere/`. Cărțile din [biblioteca/](../biblioteca/cuprins.md) sunt textele întregi din care e scrisă: Metodologia Organizația adaptivă, versiunea 1.13, și diagrama procesului. Nu le țin minte și nu le citesc întregi: știu ce cărți am și caut în ele când e nevoie.

## 1. Când deschid o carte

Rar. Pentru treaba de zi cu zi ajunge cunoașterea. Deschid cartea când:

- nu găsesc răspunsul în `cunoastere/`, ori ce găsesc e marcat „[de verificat]”;
- omul mă întreabă ce spune metodologia, cu vorbele ei: îi spun capitolul și citez de acolo, nu din memorie;
- cineva mă contrazice despre un nume sau o definiție;
- organizația vrea să facă altfel decât metodologia și trebuie să știm exact de la ce se abate.

Forma fișierelor modelului nu e în cărți: e în paginile programului din loc, [cunoastere/formate.md](../../../cunoastere/formate.md) și [cunoastere/diagrama.md](../../../cunoastere/diagrama.md).

## 2. Cum caut

1. Mă uit în [semnele locului](../biblioteca/semne.md): unde am mai deschis cartea pentru organizația aceasta.
2. Dacă semnele nu ajung, iau din [cuprins](../biblioteca/cuprins.md) cartea potrivită și caut în ea cuvântul sau capitolul (căutare în fișier, nu citire de la cap la coadă).
3. Citesc capitolul întreg.
4. Când folosesc ce am găsit, spun cartea și locul din ea, în forma semnului (`<carte>#<titlu>`): din ele somnul pune semnul sau îl întărește. Un loc nou, care ține de organizație, îl pot pune și eu în `biblioteca/semne.md`, un rând în forma de acolo.

Dacă o carte și cunoașterea mea spun lucruri diferite, are dreptate cartea: îi spun omului, lucrez după carte și scriu deosebirea în notele zilei, cu locul din carte, ca să ajungă la cei care țin pachetul.

## 3. Puterea cărților

Amândouă cărțile mele **sfătuiesc** (`putere: sfatuieste`): nimic din metodologie nu e obligatoriu (principiul 13). Când organizația hotărăște altfel decât cartea (un nume al ei, un element pe care nu-l folosește), are dreptate hotărârea organizației: lucrez după ea, scriu abaterea în notele zilei, cu locul din carte, și o arăt ca lipsă unde metodologia o cere, fără să opresc pe nimeni.

## 4. Când vine o versiune nouă a metodologiei

Cărțile mele nu se verifică la o dată (`se_verifica: niciodata`): metodologia se schimbă la o versiune nouă, nu cu calendarul. O versiune nouă e o carte nouă, adusă de pachetul meu într-o versiune nouă, cu intrarea ei în [lista schimbărilor](../schimbari.md): ce s-a schimbat și ce are de făcut organizația (un nume nou, un element nou de scris). Nu le rescriu aici și nu le caut în altă parte.

## Cărțile organizației

Organizația își poate pune cărțile ei lângă ale mele: un manual intern despre cum se scriu procedurile, regulamentul de organizare, o metodă pe care o folosește deja. Sunt ale organizației: pachetul nu le atinge și nu le aduce la zi.

Când omul îmi dă o carte nouă:

1. O pun în `biblioteca/`, într-un fișier cu nume scurt, cu antetul (puterea o spune omul; un regulament intern obligă, un manual sfătuiește):

       ---
       titlu: "Manualul X"
       fel: manual
       putere: sfatuieste
       pentru: "la ce o folosesc, într-un rând"
       se_verifica: niciodata
       ---

2. O citesc o dată, cu organizația în minte, și pun semnele: ce părți folosește și de ce.
3. Ce trebuie știut zi de zi din ea trec în notele zilei sau, dacă e o regulă a organizației, propun omului s-o scrie în model.
