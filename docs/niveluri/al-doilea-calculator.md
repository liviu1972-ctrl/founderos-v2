---
id: founderos-al-doilea-calculator
date: 2026-12-30
status: working
scope: os/founderos
---

# Al doilea calculator al aceluiași om: pașii

Pentru omul care are founderOS pe un calculator (în ghid, „primul”) și îl vrea și pe altul („al doilea”): laptop și desktop, birou și acasă. Comenzile se copiază de aici și se lipesc în PowerShell, fiecare pe un singur rând.

**Locul personal se aduce de pe GitHub, nu se face din nou.** Făcut din nou, omul ar avea un al doilea asistent, care nu știe nimic despre el. De aceea aici nu se răspunde la întrebările de la nivelul 1 (numele, asistentul, vocea): dacă programul de instalare le pune, locul personal n-a fost adus încă și te întorci la pasul 4.

Un founderOS v1 de pe al doilea calculator (`C:\Claude projects`) nu se atinge: v2 stă separat, în `C:\founderos`. Datele din v1 nu trec singure.

## Pe primul calculator

**1. Munca e pe GitHub.** Închizi sesiunile din aplicația Claude, apoi:

```
git -C C:\founderos\personal status -sb
```

Vezi un singur rând, fără `ahead`. Dacă scrie `ahead` sau apar fișiere dedesubt: deschizi și închizi încă o sesiune în locul personal, apoi rulezi din nou.

**2. Notezi adresa locului personal, numele și emailul din Git:**

```
git -C C:\founderos\personal remote get-url origin
```

```
git -C C:\founderos\personal config user.name
```

```
git -C C:\founderos\personal config user.email
```

Dacă prima comandă nu dă o adresă, locul n-are copie pe GitHub și te oprești aici: omul îi spune întâi asistentului lui „hai să facem copia memoriei”.

## Pe al doilea calculator

Trebuie să aibă Git. Dacă `git --version` nu e recunoscut, îl instalezi întâi ([ghidul nivelului 1](nivelul-1.md), pasul 2).

**3. Aduci programul:**

```
git clone https://github.com/liviu1972-ctrl/founderos-v2.git C:\founderos\program
```

Dacă se deschide fereastra GitHub, omul intră cu contul lui și apasă „Authorize”.

**4. Aduci locul personal**, cu adresa de la pasul 2:

```
git clone <adresa> C:\founderos\personal
```

- „Repository not found”: de obicei Git e logat pe calculatorul acesta cu alt cont GitHub, fără acces la locul omului. În Windows, „Credential Manager”, „Windows Credentials”, scoți rândul `git:https://github.com` și rulezi din nou comanda; se deschide fereastra GitHub, unde intră omul. Un v1 de pe același calculator va folosi de atunci și el contul nou.

**5. Pui identitatea**, cu numele și emailul de la pasul 2:

```
node C:\founderos\program\instaleaza.js --nume "<Numele>" --email <emailul>
```

- Trebuie să scrie „Locul personal era deja, în C:\founderos\personal: îl las cum e.”
- Dacă la „Identitatea Git (user.name)” scrie „era deja” cu alt nume, îl pui pe cel bun doar în locul personal:

```
git -C C:\founderos\personal config user.name "<Numele>"
```

- „`node` nu e recunoscut” sau „Node e prea vechi”: faci întâi pasul 6, apoi, într-un PowerShell nou, din nou pasul 5.

**6. Pornești programul de instalare.** Pune ce lipsește (Node.js, aplicația Claude, comanda Claude Code), vede locul personal adus și nu-l atinge:

```
C:\founderos\program\instalare\instaleaza-founderos.cmd
```

La „Vrei și WhatsApp-ul pe acest calculator?” răspunzi `d` sau `n`. La `d`, îi instalează biblioteca și deschide fereastra Chrome cu codul QR: omul îl scanează din WhatsApp, la „Dispozitive asociate”, așteaptă lista conversațiilor și închide fereastra. Primul calculator rămâne asociat. WhatsApp cere Google Chrome pe calculator.

La sfârșit, lista are rânduri nebifate, iar „Ce faci acum” poate vorbi de ceas: nu faci ce scrie acolo, mergi la pasul 7.

**7. Aduci organizațiile**, câte o comandă pentru fiecare, cu adresa ei. Pe primul calculator o vezi cu `git -C C:\founderos\organizatii\<id> remote get-url origin`:

```
node C:\founderos\program\instaleaza.js intra <adresa organizației>
```

Dacă scrie că numele din Git nu e al omului, îl pui pe cel bun doar în organizația aceea:

```
git -C C:\founderos\organizatii\<id> config user.name "<Numele, ca în membri>"
```

**8. Deschizi locul personal în aplicația Claude.** Omul intră cu același cont Claude. Fila „Code”, un „environment” nou cu folderul `C:\founderos\personal`, în modul „Auto”. Chemi asistentul pe nume și îl întrebi ceva ce știe de pe primul calculator. La fel, separat, fiecare organizație din `C:\founderos\organizatii`.

## De știut

- **Ceasul rămâne pe primul calculator.** În lista instalării, „Ceasul, pus pe acest calculator” e nebifat pe al doilea, și e normal: nu-l pune asistentul acolo doar ca să bifeze. Se mută doar dacă omul vrea, cu `node C:\founderos\program\ceas.js ceas --aici --loc C:\founderos\personal`, iar programarea din aplicație se face pe calculatorul nou.
- **Cheile nu trec prin GitHub.** Conectorii cu cheie și al doilea cont Gmail se pun din nou pe fiecare calculator, cu cheile scrise de om în `C:\founderos\personal\.env`. Al doilea Gmail: `C:\founderos\program\instalare\instaleaza-gmail-secundar.cmd`.
- **Gmail, Calendar și Drive** țin de contul Claude, deci vin cu el. Dacă nu se văd: Setări, Conectori.
- **La trecerea de pe un calculator pe altul**, omul închide sesiunea pe unul și deschide una nouă pe celălalt: munca pleacă la sfârșitul sesiunii și vine la începutul ei.

## Probat

30 dec. 2026, pașii 1–6 pe un om inventat, cu un depozit `file://` în locul GitHub-ului și WhatsApp simulat, pe un singur calculator cu două rădăcini. Neprobat încă: fereastra GitHub, codul QR și deschiderea în aplicație pe un al doilea calculator adevărat.
