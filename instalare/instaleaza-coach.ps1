# Programul de instalare al coach-ului, în spațiul personal (pachetul opțional „personal-coach”, al doilea asistent
# personal al omului; docs/arhitectura-coach-obiective.md, punctele 4 și 16.9: îl instalează adminul, ca la Slack).
# Se pornește cu dublu clic pe `instaleaza-coach.cmd`, după `instaleaza-founderos.cmd`. Rulat a doua oară, sare peste ce
# e făcut și aduce la zi doar o versiune nouă a pachetului. Fișierul e UTF-8 cu BOM, ca Windows PowerShell 5.1 să
# citească diacriticele; fără `&&`, fără operatori noi.
#
#   -DoarVerifica          nu aduce, nu instalează și nu scrie nimic: spune ce a găsit și ce ar face
#   -Radacina <cale>       rădăcina founderOS (implicit C:\founderos), doar pentru probe
#   -Personaj <nume>       numele coach-ului la prima instalare (altfel, cel din pachet; omul îl schimbă la prima întâlnire)
#   -DepozitPachete <url>  de unde se aduce locul pachetelor (implicit GitHub), doar pentru probe

param(
  [switch]$DoarVerifica,
  [string]$Radacina = 'C:\founderos',
  [string]$Personaj = '',
  [string]$DepozitPachete = 'https://github.com/liviu1972-ctrl/founderos-pachete.git'
)

$ErrorActionPreference = 'Stop'
$ROL = 'personal-coach'
$RADACINA = $Radacina
$PROGRAM = Join-Path $RADACINA 'program'
$PERSONAL = Join-Path $RADACINA 'personal'
$PACHETE = Join-Path $RADACINA 'organizatii\pachete'
$PACHET = Join-Path $PACHETE "pachete\$ROL"
$ROL_DIN_PACHET = Join-Path $PROGRAM 'rol-din-pachet.js'
$GENEREAZA = Join-Path $PROGRAM 'adaptoare\claude\genereaza.js'
$ROL_INSTALAT = Join-Path $PERSONAL "roluri\$ROL"
$CLAUDE_ACASA = $env:FOUNDEROS_CLAUDE_HOME
if (-not $CLAUDE_ACASA) { $CLAUDE_ACASA = Join-Path $env:USERPROFILE '.claude' }
$AGENT = Join-Path $CLAUDE_ACASA "agents\$ROL.md"

function Spune([string]$text) { Write-Host $text }
function Ar([string]$text) { Write-Host "  Aș face: $text" -ForegroundColor DarkYellow }
function Titlu([string]$text) { Write-Host ''; Write-Host "== $text ==" -ForegroundColor Cyan }
function Opreste([string]$text) { Write-Host ''; Write-Host $text -ForegroundColor Yellow; exit 1 }
function Exista([string]$comanda) { return [bool](Get-Command $comanda -ErrorAction SilentlyContinue) }

# O comandă a programului; dacă dă greș, scriptul se oprește, cu mesajul ei (rămas pe ecran) și cu ce are omul de făcut.
function Node-Sau-Opreste([string]$ce, [string]$deFacut, [string[]]$argumente) {
  & node @argumente
  if ($LASTEXITCODE -ne 0) { Opreste "$ce n-a mers (mesajul e mai sus). $deFacut" }
}

# Ultima versiune publicată a pachetului: tagurile `personal-coach-<versiune>` din locul pachetelor, sau '' fără ele.
function Ultima-Publicata {
  if (-not (Test-Path (Join-Path $PACHETE '.git'))) { return '' }
  $vers = @()
  foreach ($t in @(& git -C $PACHETE tag -l "$ROL-*")) {
    $v = "$t".Substring($ROL.Length + 1)
    if ($v -match '^\d+\.\d+\.\d+$') { $vers += [version]$v }
  }
  if (-not $vers.Count) { return '' }
  return "$(($vers | Sort-Object)[-1])"
}

# Versiunea rolului instalat, din `pachet.json` (scris de program la instalare), sau '' dacă nu e instalat.
function Versiunea-Instalata {
  $f = Join-Path $ROL_INSTALAT 'pachet.json'
  if (-not (Test-Path $f)) { return '' }
  try { return "$(([IO.File]::ReadAllText($f) | ConvertFrom-Json).versiune)" } catch { return '' }
}

# Un rând din antetul fișei instalate (`personaj`, `stare`), fără ghilimele, sau ''.
function Din-Fisa([string]$cheie) {
  $f = Join-Path $ROL_INSTALAT 'fisa.md'
  if (-not (Test-Path $f)) { return '' }
  foreach ($rand in [IO.File]::ReadAllLines($f)) { if ($rand -match "^${cheie}:\s*(.*)$") { return $Matches[1].Trim().Trim('"').Trim("'") } }
  return ''
}

Titlu 'founderOS: coach-ul, în spațiul personal'
if ($DoarVerifica) { Spune 'Doar verific: nu aduc, nu instalez și nu scriu nimic. Spun ce găsesc și ce aș face.' }
Spune "Rădăcina: $RADACINA"

# 1. Nivelul 1
Titlu '1 din 4: nivelul 1'
$lipsa = @()
if (-not (Exista 'node')) { $lipsa += 'Node.js' }
if (-not (Exista 'git')) { $lipsa += 'Git' }
if (-not (Test-Path $ROL_DIN_PACHET)) { $lipsa += "programul ($PROGRAM)" }
if (-not (Test-Path (Join-Path $PERSONAL 'loc.yaml'))) { $lipsa += "locul personal ($PERSONAL)" }
if ($lipsa.Count) { Opreste "Lipsește: $($lipsa -join ', '). Rulează întâi instaleaza-founderos.cmd, din același folder, apoi pornește din nou acest program." }
Spune 'Nivelul 1 e instalat: programul și locul personal sunt la locul lor.'

# 2. Locul pachetelor
Titlu '2 din 4: locul pachetelor'
$adus = $true
if (Test-Path (Join-Path $PACHETE '.git')) {
  if ($DoarVerifica) {
    Spune "Locul pachetelor e deja adus, în $PACHETE."
    Ar 'îl aduc la zi (git pull --tags).'
  } else {
    Spune 'Locul pachetelor e deja adus; îl aduc la zi.'
    & git -C $PACHETE pull --tags
    if ($LASTEXITCODE -ne 0) { Spune 'Nu l-am putut aduce la zi (mesajul e mai sus); merg mai departe cu ce e în el.' }
  }
} elseif (Test-Path $PACHETE) {
  Opreste "Folderul $PACHETE există, dar nu e locul pachetelor (nu e un repo Git). Trimite-i adminului acest mesaj."
} elseif ($DoarVerifica) {
  $adus = $false
  Ar "aduc locul pachetelor de la $DepozitPachete în $PACHETE."
} else {
  Spune 'Aduc locul pachetelor. Dacă se deschide o fereastră GitHub, omul intră cu contul lui și apasă „Authorize”.'
  $parinte = Split-Path $PACHETE -Parent
  if (-not (Test-Path $parinte)) { New-Item -ItemType Directory -Force $parinte | Out-Null }
  & git clone $DepozitPachete $PACHETE
  if ($LASTEXITCODE -ne 0) { Opreste 'Locul pachetelor n-a putut fi adus (mesajul e mai sus). Verifică dacă omul are acces la el pe GitHub, apoi pornește din nou acest program.' }
}

# 3. Pachetul coach-ului: publicat (cu tag) în locul pachetelor
Titlu '3 din 4: pachetul coach-ului'
$disponibil = ''
if ($adus) {
  $disponibil = Ultima-Publicata
  if (-not (Test-Path (Join-Path $PACHET 'pachet.yaml'))) {
    Opreste ('Pachetul coach-ului nu e încă în locul pachetelor (lipsește {0}). Coach-ul se instalează după ce pachetul e făcut și publicat; până atunci nu e nimic de pus. Trimite-i adminului acest mesaj.' -f "$PACHET\pachet.yaml")
  }
  if (-not $disponibil) {
    Opreste ('Pachetul coach-ului e în locul pachetelor, dar nu e publicat încă (nicio versiune {0}-…). Coach-ul se instalează după publicare (node pachet.js publica {0}, în locul pachetelor). Trimite-i adminului acest mesaj.' -f $ROL)
  }
  Spune "Pachetul coach-ului e publicat: ultima versiune e $disponibil."
} else {
  Ar 'verific că pachetul coach-ului e publicat în locul pachetelor adus.'
}

# 4. Rolul în locul personal, pornit, și agentul lui
Titlu '4 din 4: coach-ul în locul personal'
$instalat = Versiunea-Instalata
$adusLaZi = $false
$argumente = @($ROL_DIN_PACHET, $PACHET, $PERSONAL, '--pornit')
if ($instalat -and $disponibil -and ($instalat -eq $disponibil)) {
  Spune "Coach-ul e deja instalat (versiunea $instalat); nu-l ating."
} elseif ($instalat) {
  if ($DoarVerifica) { Ar "aduc coach-ul de la versiunea $instalat la $disponibil (rol-din-pachet.js)." }
  else {
    Spune "Aduc coach-ul de la versiunea $instalat la $disponibil; ce a scris omul rămâne."
    Node-Sau-Opreste 'Aducerea la zi a coach-ului' 'Trimite-i adminului mesajul de mai sus.' $argumente
    $adusLaZi = $true
  }
} else {
  # personajul ales de admin trece doar la prima instalare: după, e al omului
  if ($Personaj.Trim()) { $argumente += @('--personaj', $Personaj.Trim()) }
  if ($DoarVerifica) { Ar "instalez coach-ul în $ROL_INSTALAT, pornit (rol-din-pachet.js $ROL … --pornit)." }
  else {
    Spune 'Instalez coach-ul, pornit.'
    Node-Sau-Opreste 'Instalarea coach-ului' 'Trimite-i adminului mesajul de mai sus.' $argumente
  }
}
if ($DoarVerifica) {
  if (Test-Path $AGENT) { Spune "Fișierul coach-ului pentru Claude Code e în $AGENT." } else { Ar "scriu fișierul coach-ului pentru Claude Code în $AGENT (genereaza.js)." }
  Titlu 'Doar am verificat'
  Spune 'N-am adus, n-am instalat și n-am schimbat nimic. Pornește programul fără -DoarVerifica ca să facă pașii marcați cu „Aș face”.'
  exit 0
}
if ((Din-Fisa 'stare') -eq 'pregatit') {
  Opreste 'Coach-ul e instalat, dar nepornit (cineva l-a pus fără --pornit). Spune-i asistentului personal, în chat, în locul personal: „Pornește coach-ul.”, apoi pornește din nou acest program.'
}
Node-Sau-Opreste 'Scrierea fișierului pentru Claude Code' 'Trimite-i adminului mesajul de mai sus.' @($GENEREAZA, $PERSONAL)
if (-not (Test-Path $AGENT)) { Opreste "Fișierul coach-ului pentru Claude Code nu s-a scris în $AGENT (mesajul e mai sus, dacă este). Trimite-i adminului acest mesaj." }
Spune "Fișierul coach-ului pentru Claude Code e în $AGENT."

$nume = Din-Fisa 'personaj'
if (-not $nume) { $nume = 'Coach-ul' }
Titlu 'Gata'
# fără acord de gen: programul nu știe genul personajului (proba 169: „Deanna e pus”)
if ($adusLaZi) {
  Spune ('Coach-ul, {0}, e adus la zi, la versiunea {1}; ce a scris omul a rămas.' -f $nume, $disponibil)
  Spune 'Ce urmează, pentru om:'
  Spune ('La următoarea discuție, {0} îi spune ce e nou și continuă de unde au rămas.' -f $nume)
} else {
  Spune ('{0} e în locul personal. Apare la „Asistenții tăi”, în aplicația founderOS.' -f $nume)
  Spune 'Ce urmează, pentru om:'
  Spune ('Deschide locul personal în aplicația Claude și scrie: „{0}, hai să începem.”' -f $nume)
}
