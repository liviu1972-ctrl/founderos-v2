# Programul de instalare al nivelului 2 (organizația; ghidul: docs/niveluri/nivelul-2.md). Stă în program, în
# `C:\founderos\program\instalare\`, și se pornește cu dublu clic pe `instaleaza-organizatie.cmd`, pe un calculator cu
# nivelul 1. Întreabă dacă omul face o organizație nouă (fondatorul) sau intră într-una făcută de altcineva (colegul),
# apoi rulează comenzile din ghid: `instaleaza.js organizatie`, `organizatie membru` (colegii de la început, înainte de
# copie, ca să ajungă pe GitHub cu ea), `organizatie copie` și `intra`. Rulat a doua oară, sare peste ce e făcut
# (comenzile programului nu strică nimic). Fișierul e UTF-8 cu BOM, ca Windows PowerShell 5.1 să citească diacriticele;
# fără `&&`, fără operatori noi.
#
#   -DoarVerifica      nu aduce și nu scrie nimic: spune ce a găsit și ce ar face
#   -Radacina <cale>   rădăcina founderOS (implicit C:\founderos), doar pentru probe
#   -Fel, -Nume, -Adresa, -Colegi
#                      răspunsurile date dinainte (fondator sau coleg; numele organizației; adresa depozitului de pe
#                      GitHub; colegii, cu numele întreg, despărțiți prin „;”, toți cu nivelul standard): întrebarea
#                      respectivă se sare, pentru probe

param(
  [switch]$DoarVerifica,
  [string]$Radacina = 'C:\founderos',
  [string]$Fel = '',
  [string]$Nume = '',
  [string]$Adresa = '',
  [string]$Colegi = ''
)

$ErrorActionPreference = 'Stop'
# Numele variabilelor din PowerShell nu țin seama de litere mari: $ORGANIZATII și $organizatii sunt aceeași variabilă,
# la fel $Adresa (argumentul) și $adresa. Variabilele de lucru au alt nume decât argumentele și decât cele de aici.
$RADACINA = $Radacina
$PROGRAM = Join-Path $RADACINA 'program'
$PERSONAL = Join-Path $RADACINA 'personal'
$ORGANIZATII = Join-Path $RADACINA 'organizatii'
$INSTALEAZA = Join-Path $PROGRAM 'instaleaza.js'
# pachetul asistentului de sistem vine cu programul de la 1 dec.: fără el, programul e prea vechi pentru nivelul 2
$PACHET_SISTEM = Join-Path $PROGRAM 'sabloane\pachete\sistem-organizational\pachet.yaml'

function Spune([string]$text) { Write-Host $text }
function Ar([string]$text) { Write-Host "  Aș face: $text" -ForegroundColor DarkYellow }
function Titlu([string]$text) { Write-Host ''; Write-Host "== $text ==" -ForegroundColor Cyan }
function Opreste([string]$text) { Write-Host ''; Write-Host $text -ForegroundColor Yellow; exit 1 }
function Exista([string]$comanda) { return [bool](Get-Command $comanda -ErrorAction SilentlyContinue) }

# Organizațiile de pe calculator: folderele din `organizatii` cu loc.yaml.
function Organizatiile {
  if (-not (Test-Path $ORGANIZATII)) { return @() }
  return @(Get-ChildItem $ORGANIZATII -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'loc.yaml') } | ForEach-Object { $_.Name })
}

# Adresa depozitului legat de un folder, sau ''. `git config` nu scrie nimic la eroare (cu `remote get-url` și `2>$null`,
# Windows PowerShell 5.1 ar opri scriptul).
function Adresa-Depozitului([string]$loc) {
  $a = & git -C $loc config --get remote.origin.url
  if ($LASTEXITCODE -ne 0) { return '' }
  return "$a".Trim()
}

# Adresa de pe github.com, copiată din bara browserului, primește `.git` la sfârșit: așa o dă butonul „Code” și așa o
# compară programul când colegul rulează din nou.
function Adresa-Curata([string]$a) {
  $a = "$a".Trim().Trim('"').TrimEnd('/')
  if (($a -match '^https://github\.com/[^/\s]+/[^/\s]+$') -and ($a -notmatch '\.git$')) { $a = "$a.git" }
  return $a
}

# Id-ul (numele folderului) pe care programul îl scoate din numele organizației: „Atelierul Verde” → atelierul-verde.
function Id-Organizatie([string]$numeOrg) {
  $id = & node -e 'process.stdout.write(require(process.argv[1]).idOrganizatie(process.argv[2]))' $INSTALEAZA $numeOrg
  return "$id".Trim()
}

# Numele asistentului omului, din fișa lui (`personaj:`), sau ''.
function Asistentul {
  $fisa = Join-Path $PERSONAL 'roluri\personal-asistent\fisa.md'
  if (-not (Test-Path $fisa)) { return '' }
  foreach ($rand in (Get-Content $fisa -Encoding UTF8 -TotalCount 20)) { if ($rand -match '^personaj:\s*"?([^"]+)"?\s*$') { return $Matches[1].Trim() } }
  return ''
}

function Da([string]$intrebare) {
  $r = Read-Host "$intrebare (D/N)"
  return ("$r".Trim() -match '^(d|da|y|yes)$')
}

Titlu 'founderOS: instalarea nivelului 2, organizația'
if ($DoarVerifica) { Spune 'Doar verific: nu aduc și nu schimb nimic. Spun ce găsesc și ce aș face.' }
else { Spune 'Fac o organizație nouă sau aduc pe calculator una făcută de altcineva, cu asistentul de sistem în ea.' }
Spune "Rădăcina: $RADACINA"

# 1. Nivelul 1
Titlu 'Pasul 1: verific nivelul 1'
if (-not (Exista 'git')) { Opreste 'Nu găsesc Git. Întâi nivelul 1: dublu clic pe instaleaza-founderos.cmd.' }
if (-not (Exista 'node')) { Opreste 'Nu găsesc Node.js. Întâi nivelul 1: dublu clic pe instaleaza-founderos.cmd.' }
if (-not (Test-Path $INSTALEAZA)) { Opreste "Nu găsesc programul founderOS în $PROGRAM. Întâi nivelul 1: dublu clic pe instaleaza-founderos.cmd." }
if (-not (Test-Path (Join-Path $PERSONAL 'loc.yaml'))) { Opreste "Nu găsesc locul personal în $PERSONAL. Întâi nivelul 1: dublu clic pe instaleaza-founderos.cmd." }
$asistent = Asistentul
if ($asistent) { Spune "Nivelul 1 e pe calculator: programul și locul personal, cu $asistent." } else { Spune 'Nivelul 1 e pe calculator: programul și locul personal.' }

# 2. Programul la zi: asistentul de sistem vine cu el. Scriptul e deja citit întreg, deci îl poate schimba și pe el.
Titlu 'Pasul 2: programul la zi'
if ($DoarVerifica) {
  $ultima = & git -C $PROGRAM log -1 --format=%cd --date=short
  Spune "Programul e în $PROGRAM (ultima schimbare: $ultima)."
  Ar 'îl aduc la zi (git pull).'
} else {
  & git -C $PROGRAM pull
  if ($LASTEXITCODE -ne 0) { Spune 'N-am putut aduce programul la zi (mai sus scrie de ce). Merg mai departe cu cel de pe calculator.' }
  else { Spune 'Programul e la zi.' }
}
if (-not (Test-Path $PACHET_SISTEM)) {
  Opreste 'Programul de pe calculator e prea vechi pentru nivelul 2: nu are asistentul de sistem. Verifică legătura la internet și accesul contului GitHub la program, apoi pornește din nou acest program.'
}
$existente = Organizatiile
if ($existente.Count) { Spune ('Organizațiile de pe acest calculator: {0}.' -f ($existente -join ', ')) } else { Spune 'Pe acest calculator nu e încă nicio organizație.' }

# 3. Fondator sau coleg
$alegere = "$Fel".Trim().ToLower()
if ($DoarVerifica) {
  Titlu 'Doar am verificat'
  Ar 'întreb dacă faci o organizație nouă (ești fondatorul ei) sau intri într-una făcută de altcineva (ești coleg).'
  Ar 'fondatorului îi cer numele organizației, colegii (numele întreg și ce pot face) și adresa depozitului ei de pe GitHub (privat și gol), apoi fac organizația, cu asistentul de sistem și cu colegii în membri, și o leg de depozit.'
  Ar 'colegului îi cer adresa depozitului și aduc organizația pe calculator.'
  if ($Nume.Trim()) { Ar ('organizația „{0}” ar sta în {1}.' -f $Nume.Trim(), (Join-Path $ORGANIZATII (Id-Organizatie $Nume.Trim()))) }
  Spune 'N-am schimbat nimic. Pornește programul fără -DoarVerifica ca să facă pașii marcați cu „Aș face”.'
  exit 0
}
while (@('fondator', 'coleg') -notcontains $alegere) {
  Spune ''
  Spune 'Ce faci?'
  Spune '  1 = fac o organizație nouă: sunt fondatorul ei'
  Spune '  2 = intru într-o organizație făcută de altcineva: sunt coleg'
  $r = "$(Read-Host 'Scrie 1 sau 2')".Trim()
  if ($r -eq '1') { $alegere = 'fondator' } elseif ($r -eq '2') { $alegere = 'coleg' }
}

if ($alegere -eq 'fondator') {
  Titlu 'Pasul 3: organizația'
  $numeOrg = $Nume
  while (-not "$numeOrg".Trim()) { $numeOrg = Read-Host 'Numele organizației, cum vrei să apară (de exemplu: Atelierul Verde)' }
  $numeOrg = ("$numeOrg" -replace '"', ' ').Trim()
  $id = Id-Organizatie $numeOrg
  if (-not $id) { Opreste ('Din numele „{0}” nu iese un nume de folder. Pornește din nou programul, cu un nume care are și litere.' -f $numeOrg) }
  $loc = Join-Path $ORGANIZATII $id
  if (Test-Path (Join-Path $loc 'loc.yaml')) {
    Spune "Organizația din $loc e deja pe calculator: n-o refac, pun doar ce-i lipsește."
  } else {
    Spune ('Organizația „{0}” va sta în folderul {1}. Tu ești fondatorul ei: responsabil, admin, iar lucrul ei care merge singur rulează pe acest calculator.' -f $numeOrg, $loc)
    if (-not $PSBoundParameters.ContainsKey('Nume')) {
      if (-not (Da 'Merg mai departe?')) { Opreste 'N-am făcut nimic. Pornește din nou programul când vrei.' }
    }
  }
  & node $INSTALEAZA organizatie --nume $numeOrg
  if ($LASTEXITCODE -ne 0) { Opreste 'Organizația n-a putut fi făcută: mai sus scrie de ce. Lămurești, apoi pornești din nou programul, cu același nume.' }

  # Colegii, înainte de copie: ajung pe GitHub cu primul push, iar fiecare intră din prima (cerut de Liviu, 5 dec.)
  Titlu 'Pasul 4: colegii'
  Spune 'Cine mai lucrează în organizație? Îi pun acum în membri, ca să poată intra din prima. Scrii numele întreg al fiecăruia, exact cum l-a scris la instalarea founderOS-ului lui.'
  if ($PSBoundParameters.ContainsKey('Colegi')) {
    foreach ($c in ($Colegi -split ';')) { if ($c.Trim()) { & node $INSTALEAZA organizatie membru --nume $c.Trim() --loc $id } }
  } else {
    while ($true) {
      $coleg = ("$(Read-Host 'Numele întreg al unui coleg (Enter, când ai terminat)')" -replace '"', ' ').Trim()
      if (-not $coleg) { break }
      Spune '  Ce poate face? Enter = standard (lucrează în organizație), a = admin (o și administrează), c = citire (doar vede).'
      $n = "$(Read-Host 'Nivelul')".Trim().ToLower()
      $nivel = 'standard'
      if ($n -eq 'a') { $nivel = 'admin' } elseif ($n -eq 'c') { $nivel = 'citire' }
      & node $INSTALEAZA organizatie membru --nume $coleg --nivel $nivel --loc $id
    }
  }

  Titlu 'Pasul 5: copia pe GitHub'
  $depozit = Adresa-Depozitului $loc
  if ($depozit) {
    Spune "Organizația e deja legată de $depozit. Urc ce a rămas, dacă e ceva."
  } else {
    Spune 'Organizația stă într-un depozit privat pe GitHub, de unde o aduc colegii pe calculatoarele lor.'
    Spune ('Pe github.com/new faci un depozit cu numele {0}, Private, fără nimic bifat (fără README). Apoi copiezi adresa lui din bara browserului.' -f $id)
    $depozit = $Adresa
    if (-not $PSBoundParameters.ContainsKey('Adresa')) { $depozit = Read-Host 'Adresa depozitului (de forma https://github.com/<cont>/<nume>), sau Enter dacă îl faci mai târziu' }
    $depozit = Adresa-Curata $depozit
  }
  $copie = $false
  if ($depozit) {
    Spune 'Dacă apare o fereastră GitHub, intri cu contul tău și apeși „Authorize”.'
    & node $INSTALEAZA organizatie copie $depozit --loc $id
    if ($LASTEXITCODE -eq 0) { $copie = $true } else { Spune 'Copia n-a mers: mai sus scrie de ce. Organizația e făcută; după ce lămurești, pornești din nou programul, cu același nume.' }
  } else {
    Spune 'Fără copie deocamdată. O faci mai târziu pornind din nou programul, cu același nume, sau cu asistentul de sistem, la onboarding.'
  }

  Titlu 'Ce a rămas de făcut cu mâna'
  Spune '1. Colegii: pe github.com, în depozit, „Settings”, „Collaborators”, „Add people”, cu numele de utilizator GitHub al fiecăruia. Fiecare primește pe email invitația și apasă „Accept invitation”.'
  Spune ('2. În aplicația Claude, fila „Code”, faci un „environment” nou cu folderul {0} (chiar el), în modul „Auto”.' -f $loc)
  Spune '3. Scrii: asistentul de sistem, hai să facem onboardingul'
  Spune '4. Un coleg pe care nu l-ai pus acum îl adaugi oricând: pornești din nou acest program, cu același nume, sau îi spui asistentului de sistem „adaugă-l în membri pe <numele întreg>” și deschizi apoi o sesiune nouă în organizație, ca adăugarea să ajungă pe GitHub.'
  if ($copie) { Spune ('5. Fiecare coleg pornește acest program pe calculatorul lui, alege 2 și dă adresa: {0}' -f $depozit) }
  exit 0
}

# Colegul
Titlu 'Pasul 3: aduc organizația'
$depozit = $Adresa
while (-not "$depozit".Trim()) { $depozit = Read-Host 'Adresa depozitului organizației, de la fondator (de forma https://github.com/<cont>/<nume>)' }
$depozit = Adresa-Curata $depozit
Spune 'Dacă apare o fereastră GitHub, intri cu contul tău și apeși „Authorize”.'
& node $INSTALEAZA intra $depozit
if ($LASTEXITCODE -ne 0) { Opreste 'Organizația n-a putut fi adusă: mai sus scrie de ce. Verifici adresa cu fondatorul și că ai acceptat invitația de pe GitHub, apoi pornești din nou programul.' }

Titlu 'Pasul 4: unde e'
$loc = ''
foreach ($o in (Organizatiile)) { $p = Join-Path $ORGANIZATII $o; if ((Adresa-Depozitului $p) -eq $depozit) { $loc = $p } }
if ($loc) { Spune "Organizația e în $loc." } else { $loc = Join-Path $ORGANIZATII '<numele ei>' }

Titlu 'Ce a rămas de făcut cu mâna'
Spune '1. Dacă mai sus scrie „Nu ești în membrii organizației”: îi spui fondatorului să te adauge, cu id-ul scris acolo (cu programul acesta sau cu asistentul de sistem), apoi pornești din nou acest program, tot cu 2.'
Spune ('2. În aplicația Claude, fila „Code”, faci un „environment” nou cu folderul {0} (chiar el), în modul „Auto”.' -f $loc)
if ($asistent) { Spune ('3. Scrii: {0}, ce e organizația aceasta?' -f $asistent) } else { Spune '3. Scrii numele asistentului tău, apoi: ce e organizația aceasta?' }
exit 0
