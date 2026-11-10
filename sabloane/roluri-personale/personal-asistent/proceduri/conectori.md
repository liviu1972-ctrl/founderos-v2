# Actualizarea conectorilor

Când: o dată, la instalare, într-o sesiune din aplicație; apoi de fiecare dată când un conector e reconectat sau omul spune „actualizează conectorii”. Se rulează în aplicație, nu într-o rulare fără om: acolo uneltele au numele pe care le folosește omul.

De ce: regulile din fișele rolurilor (`face_singur`, `intreaba_omul`, `nu_face`) se aplică pe numele exacte ale uneltelor, iar în aplicație fiecare conector are un nume al contului (`mcp__<id>__…`), pe care programul nu-l poate afla singur.

## Pașii

1. Strânge numele tuturor uneltelor de conectori pe care le ai în sesiune: cele din lista uneltelor amânate și ce întoarce ToolSearch la căutările „gmail”, „google calendar”, „google drive” și „whatsapp” (câte 30 de rezultate). Doar numele, de forma `mcp__…__…`.
2. Rulează o singură comandă, cu numele ca argumente, despărțite prin spații:
   `node <program>/conectori.js scrie <nume> <nume> …`
   `<program>` e calea programului founderOS, pe care sesiunea o primește la pornire.
3. Spune-i omului, pe scurt, ce a scris programul: câte servere a găsit pentru Gmail, Calendar, Drive și WhatsApp. Regulile noi se aplică din sesiunea următoare.

## Ce nu faci

- Nu scrii `conectori.yaml` de mână și nu ghicești nume.
- Nu treci în fișier altceva decât nume: fără drepturi, fără chei, fără adrese.
