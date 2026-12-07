# Programul de instalare founderOS pentru Windows 11 (nivelul 1; ghidul: docs/niveluri/nivelul-1.md, pașii 2–7).
# Îl duce adminul pe calculatorul omului (stick sau email), împreună cu `instaleaza-founderos.cmd`, și îl pornește cu
# dublu clic pe fișierul `.cmd`. Folosește doar ce are Windows 11: PowerShell și winget. Rulat a doua oară, sare peste
# ce e făcut. Fișierul e UTF-8 cu BOM, ca Windows PowerShell 5.1 să citească diacriticele; fără `&&`, fără operatori noi.
#
#   -DoarVerifica      nu instalează, nu aduce și nu scrie nimic (nici Git, nici calea Windows): spune ce a găsit și ce
#                      ar face
#   -Radacina <cale>   rădăcina founderOS (implicit C:\founderos), doar pentru probe
#   -Nume, -Email, -Asistent, -Voce
#                      datele omului, date dinainte: întrebarea respectivă se sare (pentru probe; textul tastat în
#                      fereastră e mai sigur pentru diacritice decât cel trimis prin intrarea standard)
#   -GmailSecundar <adresa>
#                      adresa Gmail-ului secundar (al doilea cont Gmail), dată dinainte (gol: fără el); întrebarea „Ai și
#                      un al doilea cont Gmail” se sare

param(
  [switch]$DoarVerifica,
  [string]$Radacina = 'C:\founderos',
  [string]$Nume = '',
  [string]$Email = '',
  [string]$Asistent = '',
  [string]$Voce = '',
  [string]$GmailSecundar = ''
)

$ErrorActionPreference = 'Stop'
$REPO = 'https://github.com/liviu1972-ctrl/founderos-v2.git'
$RADACINA = $Radacina
$PROGRAM = Join-Path $RADACINA 'program'
$PERSONAL = Join-Path $RADACINA 'personal'
# Ce e deja pe calculator nu se reinstalează. Se aduce la zi doar ce e mai vechi decât minimul de aici, cu anunț.
$NODE_MINIM = 22
$GIT_MINIM = [version]'2.40'
# Comanda Claude Code stă aici după instalatorul ei, chiar când folderul nu e în calea Windows (văzut pe 21 nov.).
$CLAUDE_DIR = Join-Path $env:USERPROFILE '.local\bin'
$CLAUDE_EXE = Join-Path $CLAUDE_DIR 'claude.exe'

function Spune([string]$text) { Write-Host $text }
function Ar([string]$text) { Write-Host "  Aș face: $text" -ForegroundColor DarkYellow }
function Titlu([string]$text) { Write-Host ''; Write-Host "== $text ==" -ForegroundColor Cyan }
function Opreste([string]$text) { Write-Host ''; Write-Host $text -ForegroundColor Yellow; exit 1 }
function Exista([string]$comanda) { return [bool](Get-Command $comanda -ErrorAction SilentlyContinue) }

# După o instalare, fereastra de acum nu vede comanda nouă: recitim calea din Windows.
function Improspateaza-Calea {
  $masina = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $om = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$masina;$om"
}

function Instaleaza-Cu-Winget([string]$id, [string]$nume) {
  Spune ('Instalez {0}. Poate dura câteva minute; dacă Windows întreabă dacă îngădui schimbări, apasă „Da”.' -f $nume)
  & winget install --id $id --exact --source winget --accept-package-agreements --accept-source-agreements
  Improspateaza-Calea
}

# Cu -DoarVerifica, doar spune ce ar instala.
function Instaleaza-Sau-Spune([string]$id, [string]$nume) {
  if ($DoarVerifica) { Ar "instalez $nume cu winget ($id)." } else { Instaleaza-Cu-Winget $id $nume }
}

function Versiunea-Node {
  try { return [int]((& node --version) -replace '^v(\d+)\..*$', '$1') } catch { return 0 }
}

# „git version 2.47.1.windows.1” → 2.47
function Versiunea-Git {
  try { if ((& git --version) -match '(\d+)\.(\d+)') { return [version]"$($Matches[1]).$($Matches[2])" } } catch { }
  return [version]'0.0'
}

# Aplicația Claude nu are comandă: întrebăm winget dacă o știe instalată (0 = da). Întoarce versiunea, sau $null.
function Aplicatia-Claude {
  $iesire = & winget list --id Anthropic.Claude --exact --accept-source-agreements
  if ($LASTEXITCODE -ne 0) { return $null }
  foreach ($rand in $iesire) { if ("$rand" -match 'Anthropic\.Claude\s+(\S+)') { return $Matches[1] } }
  return 'necunoscută'
}

function Versiunea-Claude([string]$comanda) {
  try { return "$((& $comanda --version) | Select-Object -First 1)".Trim() } catch { return 'necunoscută' }
}

# Instalatorul comenzii Claude Code o pune în `.local\bin`, dar nu adaugă mereu folderul la calea omului (văzut pe
# 21 nov., la prima instalare adevărată): îl adăugăm noi, o singură dată, și pentru fereastra de acum.
function Pune-Claude-In-Cale {
  if (-not (Test-Path $CLAUDE_EXE)) { return }
  $caleaOmului = [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not $caleaOmului) { $caleaOmului = '' }
  if (($caleaOmului -split ';') -notcontains $CLAUDE_DIR) {
    if ($DoarVerifica) { Ar "adaug folderul $CLAUDE_DIR la calea Windows a omului."; return }
    [Environment]::SetEnvironmentVariable('Path', ($caleaOmului.TrimEnd(';') + ';' + $CLAUDE_DIR).TrimStart(';'), 'User')
    Spune 'Am adăugat folderul comenzii la calea Windows a omului.'
  }
  if (-not $DoarVerifica) { if (($env:Path -split ';') -notcontains $CLAUDE_DIR) { $env:Path = "$env:Path;$CLAUDE_DIR" } }
}

Titlu 'founderOS: instalarea nivelului 1'
if ($DoarVerifica) { Spune 'Doar verific: nu instalez, nu aduc și nu schimb nimic. Spun ce găsesc și ce aș face.' }
else { Spune 'Instalez Git, Node.js, aplicația Claude și comanda Claude Code, aduc programul și fac locul personal.' }
Spune "Rădăcina: $RADACINA"

# 1. Windows 11 cu winget
Titlu '1 din 6: verific calculatorul'
if (-not (Exista 'winget')) {
  Opreste 'Nu găsesc „winget”. Deschide Microsoft Store, caută „App Installer”, apasă „Update” (sau „Get”), apoi pornește din nou acest program.'
}
Spune 'Windows are tot ce trebuie.'

# 2. Git, cu Notepad ca editor
Titlu '2 din 6: Git'
if (-not (Exista 'git')) { Instaleaza-Sau-Spune 'Git.Git' 'Git' }
elseif ((Versiunea-Git) -lt $GIT_MINIM) {
  Spune "Git e deja instalat, dar e vechi (versiunea $(Versiunea-Git), iar programul cere cel puțin $GIT_MINIM). Îl aduc la zi."
  Instaleaza-Sau-Spune 'Git.Git' 'versiunea nouă de Git'
}
else { Spune "Git e deja instalat (versiunea $(Versiunea-Git)); nu-l ating." }
if ($DoarVerifica) {
  if (Exista 'git') {
    $editor = & git config --global --get core.editor
    if ("$editor" -eq 'notepad') { Spune 'Editorul lui Git e deja Notepad.' } else { Ar 'pun Notepad ca editor al lui Git.' }
  }
} else {
  if (-not (Exista 'git')) { Opreste 'Git nu s-a instalat. Repornește calculatorul și pornește din nou acest program.' }
  & git config --global core.editor notepad
  Spune 'Git e gata (dacă deschide vreodată un text, îl deschide în Notepad).'
}

# 3. Node.js
Titlu '3 din 6: Node.js'
if (-not (Exista 'node')) { Instaleaza-Sau-Spune 'OpenJS.NodeJS.LTS' 'Node.js' }
elseif ((Versiunea-Node) -lt $NODE_MINIM) {
  Spune "Node.js e deja instalat, dar e vechi (versiunea $(Versiunea-Node), iar programul cere cel puțin $NODE_MINIM). Îl aduc la zi."
  Instaleaza-Sau-Spune 'OpenJS.NodeJS.LTS' 'versiunea nouă de Node.js'
}
else { Spune "Node.js e deja instalat (versiunea $(& node --version)); nu-l ating." }
if (-not $DoarVerifica) {
  if (-not (Exista 'node')) { Opreste 'Node.js nu s-a instalat. Repornește calculatorul și pornește din nou acest program.' }
  if ((Versiunea-Node) -lt $NODE_MINIM) { Opreste "Node.js e mai vechi decât versiunea $NODE_MINIM. Dezinstalează-l din Setări, Aplicații, apoi pornește din nou acest program." }
  Spune 'Node.js e gata.'
}

# 4. Aplicația Claude și comanda Claude Code. Comanda se caută întâi ca fișier (`.local\bin\claude.exe`), apoi în
# cale: găsită, nu se mai descarcă nimic, doar i se pune folderul în calea omului.
Titlu '4 din 6: Claude'
$aplicatia = Aplicatia-Claude
if ($aplicatia) { Spune "Aplicația Claude e deja instalată (versiunea $aplicatia); nu o ating (se aduce singură la zi)." } else { Instaleaza-Sau-Spune 'Anthropic.Claude' 'aplicația Claude' }
if (Test-Path $CLAUDE_EXE) {
  Spune "Comanda Claude Code e deja instalată ($(Versiunea-Claude $CLAUDE_EXE), în $CLAUDE_DIR); nu o ating (se aduce singură la zi)."
  Pune-Claude-In-Cale
} elseif (Exista 'claude') {
  Spune "Comanda Claude Code e deja instalată ($(Versiunea-Claude 'claude')); nu o ating (se aduce singură la zi)."
} elseif ($DoarVerifica) {
  Ar 'instalez comanda Claude Code, cu instalatorul ei (https://claude.ai/install.ps1).'
} else {
  Spune 'Instalez comanda Claude Code. Descarcă un program de câteva sute de MB, fără bară de progres: de la un minut până la zece, după legătură. Nu da clic în fereastră.'
  try { Invoke-Expression (Invoke-RestMethod 'https://claude.ai/install.ps1') } catch { Spune "Comanda Claude Code nu s-a instalat acum: $($_.Exception.Message)" }
  Improspateaza-Calea
  Pune-Claude-In-Cale
}
if (-not $DoarVerifica) {
  if (Exista 'claude') { Spune 'Claude e gata.' } else { Spune 'Comanda Claude Code lipsește încă; o instalezi după, cu pasul 5 din ghid. Merg mai departe.' }
}

# 5. Programul
Titlu '5 din 6: programul founderOS'
if (Test-Path (Join-Path $PROGRAM '.git')) {
  if ($DoarVerifica) {
    $ultima = & git -C $PROGRAM log -1 --format=%cd --date=short
    Spune "Programul e deja adus, în $PROGRAM (ultima schimbare: $ultima)."
    Ar 'îl aduc la zi (git pull).'
  } else {
    Spune 'Programul e deja adus; îl aduc la zi.'
    & git -C $PROGRAM pull
  }
} elseif ($DoarVerifica) {
  Ar ('aduc programul de la {0} în {1} (se deschide o fereastră GitHub, în care omul apasă „Authorize”).' -f $REPO, $PROGRAM)
} else {
  Spune 'Aduc programul. Se deschide o fereastră GitHub: omul intră cu contul lui GitHub și apasă „Authorize”.'
  if (-not (Test-Path $RADACINA)) { New-Item -ItemType Directory -Force $RADACINA | Out-Null }
  & git clone $REPO $PROGRAM
}
if (-not $DoarVerifica) {
  if (-not (Test-Path (Join-Path $PROGRAM 'instaleaza.js'))) {
    Opreste 'Programul n-a putut fi adus. Verifică dacă omul a acceptat invitația de la GitHub (emailul „Accept invitation”) și dacă accesul e dat exact numelui lui de utilizator, apoi pornește din nou acest program.'
  }
  Spune 'Programul e adus.'
}

# Al doilea cont Gmail (7 dec.; §19, 99; docs/gmail-secundar.md §4): pașii lui îi face programul lui de instalare,
# instaleaza-gmail-secundar.ps1, adus cu programul; aici doar se întreabă și se pornește, ca pașii să nu stea în două
# locuri. Pornit într-un PowerShell separat: o oprire a lui (exit, „stop”) nu oprește nivelul 1.
function Porneste-Gmail-Secundar([string]$adresaSecundara) {
  $programGmail = Join-Path $PROGRAM 'instalare\instaleaza-gmail-secundar.ps1'
  if (-not (Test-Path $programGmail)) { $programGmail = Join-Path $PSScriptRoot 'instaleaza-gmail-secundar.ps1' }
  if (-not (Test-Path $programGmail)) { Spune 'Programul de instalare al Gmail-ului secundar lipsește din program; îl pornești după, cu instaleaza-gmail-secundar.cmd.'; return }
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $programGmail -Radacina $RADACINA -Adresa $adresaSecundara
  if ($LASTEXITCODE -ne 0) { Spune 'Gmail-ul secundar nu e gata (mesajul e mai sus); restul instalării merge mai departe. Îl reiei oricând cu instaleaza-gmail-secundar.cmd: ce e făcut se sare.' }
}

# 6. Locul personal
Titlu '6 din 6: locul personal și asistentul'
if (Test-Path (Join-Path $PERSONAL 'loc.yaml')) {
  Spune 'Locul personal există deja; arăt unde a rămas instalarea.'
  if (Test-Path (Join-Path $PROGRAM 'instaleaza.js')) { & node (Join-Path $PROGRAM 'instaleaza.js') stare }
} elseif ($DoarVerifica) {
  Ar "întreb numele omului, adresa lui Google, numele asistentului și cum vorbește, apoi fac locul personal în $PERSONAL și pun ceasul pe acest calculator."
  Ar 'întreb dacă omul are și un al doilea cont Gmail; dacă da, la sfârșit pornesc instaleaza-gmail-secundar.ps1, cu adresa dată.'
} else {
  $nume = $Nume
  while (-not $nume.Trim()) { $nume = Read-Host 'Numele întreg al omului (de exemplu: Ilinca Marin)' }
  $email = $Email
  while ($email -notmatch '^\S+@\S+\.\S+$') { $email = Read-Host 'Adresa lui Google, cea al cărei email îl citește asistentul' }
  $secundara = $GmailSecundar
  if (-not $PSBoundParameters.ContainsKey('GmailSecundar')) {
    $r = Read-Host 'Ai și un al doilea cont Gmail pe care să-l citească asistentul? (d/n)'
    if ("$r".Trim() -match '^(d|da)$') {
      $secundara = ''
      while ($secundara -notmatch '^\S+@\S+\.\S+$') { $secundara = Read-Host 'Adresa Gmail-ului secundar' }
    }
  }
  if ($secundara -notmatch '^\S+@\S+\.\S+$') { $secundara = '' }
  $asistent = $Asistent
  while (-not $asistent.Trim()) { $asistent = Read-Host 'Cum îl cheamă pe asistent (de exemplu: Ada)' }
  if ($PSBoundParameters.ContainsKey('Voce')) { $voce = $Voce } else {
    Spune 'Cum să vorbească asistentul? De exemplu: „caldă, cu umor” sau „ca Janice Rand din Star Trek”. Fără ghilimele drepte.'
    $voce = Read-Host 'Cum vorbește (Enter, dacă lași asistentul să întrebe la onboarding)'
  }
  if ($null -eq $voce) { $voce = '' }
  $voce = ($voce -replace '"', ' ').Trim()
  if ($voce) {
    & node (Join-Path $PROGRAM 'instaleaza.js') --nume $nume.Trim() --email $email.Trim() --asistent $asistent.Trim() --voce $voce
  } else {
    & node (Join-Path $PROGRAM 'instaleaza.js') --nume $nume.Trim() --email $email.Trim() --asistent $asistent.Trim()
  }
}

if ($DoarVerifica) {
  Titlu 'Doar am verificat'
  Spune 'N-am instalat și n-am schimbat nimic. Pornește programul fără -DoarVerifica ca să facă pașii de mai sus marcați cu „Aș face”.'
  Spune 'Slack (opțional) se pune după, cu instaleaza-slack.cmd, din același folder.'
  Spune 'Gmail-ul secundar (opțional), al doilea cont Gmail, se pune oricând cu instaleaza-gmail-secundar.cmd, din același folder.'
  exit 0
}

Titlu 'Ce a rămas de făcut cu mâna'
Spune '1. Deschide aplicația Claude; omul intră cu contul lui. Sus trebuie să se vadă fila „Code”.'
Spune ('2. În fila „Code”, fă un „environment” nou cu folderul {0} (chiar el), în modul „Auto”.' -f $PERSONAL)
Spune '3. Scrie propoziția de mai sus, de la „Ce faci acum”. De aici conduce asistentul.'
Spune '4. Slack (opțional): după ce locul personal e deschis în aplicație, dublu clic pe instaleaza-slack.cmd, din același folder.'
Spune '5. Gmail-ul secundar (opțional), al doilea cont Gmail: se pune oricând cu instaleaza-gmail-secundar.cmd, din același folder.'

# La „da”, după ce locul personal e făcut: programul Gmail-ului secundar, cu adresa dată.
if ($secundara) {
  if (Test-Path (Join-Path $PERSONAL 'loc.yaml')) {
    Spune ''
    Spune 'Urmează Gmail-ul secundar, pas cu pas. Pașii 1–3 de mai sus îi faci după el.'
    Porneste-Gmail-Secundar $secundara.Trim()
  }
}
