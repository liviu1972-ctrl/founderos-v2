# Programul de instalare founderOS pentru Windows 11 (nivelul 1; ghidul: docs/niveluri/nivelul-1.md, pașii 2–7).
# Îl duce adminul pe calculatorul omului (stick sau email), împreună cu `instaleaza-founderos.cmd`, și îl pornește cu
# dublu clic pe fișierul `.cmd`. Folosește doar ce are Windows 11: PowerShell și winget. Rulat a doua oară, sare peste
# ce e făcut. Fișierul e UTF-8 cu BOM, ca Windows PowerShell 5.1 să citească diacriticele; fără `&&`, fără operatori noi.

$ErrorActionPreference = 'Stop'
$REPO = 'https://github.com/liviu1972-ctrl/founderos-v2.git'
$RADACINA = 'C:\founderos'
$PROGRAM = Join-Path $RADACINA 'program'
# Ce e deja pe calculator nu se reinstalează. Se aduce la zi doar ce e mai vechi decât minimul de aici, cu anunț.
$NODE_MINIM = 22
$GIT_MINIM = [version]'2.40'

function Spune([string]$text) { Write-Host $text }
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
  Spune "Instalez $nume. Poate dura câteva minute; dacă Windows întreabă dacă îngădui schimbări, apasă „Da”."
  & winget install --id $id --exact --source winget --accept-package-agreements --accept-source-agreements
  Improspateaza-Calea
}

function Versiunea-Node {
  try { return [int]((& node --version) -replace '^v(\d+)\..*$', '$1') } catch { return 0 }
}

# „git version 2.47.1.windows.1” → 2.47
function Versiunea-Git {
  try { if ((& git --version) -match '(\d+)\.(\d+)') { return [version]"$($Matches[1]).$($Matches[2])" } } catch { }
  return [version]'0.0'
}

# Aplicația Claude nu are comandă: întrebăm winget dacă o știe instalată (0 = da).
function Are-Aplicatia-Claude {
  & winget list --id Anthropic.Claude --exact --accept-source-agreements | Out-Null
  return ($LASTEXITCODE -eq 0)
}

Titlu 'founderOS: instalarea nivelului 1'
Spune 'Instalez Git, Node.js, aplicația Claude și comanda Claude Code, aduc programul și fac locul personal.'

# 1. Windows 11 cu winget
Titlu '1 din 6: verific calculatorul'
if (-not (Exista 'winget')) {
  Opreste 'Nu găsesc „winget”. Deschide Microsoft Store, caută „App Installer”, apasă „Update” (sau „Get”), apoi pornește din nou acest program.'
}
Spune 'Windows are tot ce trebuie.'

# 2. Git, cu Notepad ca editor
Titlu '2 din 6: Git'
if (-not (Exista 'git')) { Instaleaza-Cu-Winget 'Git.Git' 'Git' }
elseif ((Versiunea-Git) -lt $GIT_MINIM) {
  Spune "Git e deja instalat, dar e vechi (versiunea $(Versiunea-Git), iar programul cere cel puțin $GIT_MINIM). Îl aduc la zi."
  Instaleaza-Cu-Winget 'Git.Git' 'versiunea nouă de Git'
}
else { Spune "Git e deja instalat (versiunea $(Versiunea-Git)); nu-l ating." }
if (-not (Exista 'git')) { Opreste 'Git nu s-a instalat. Repornește calculatorul și pornește din nou acest program.' }
& git config --global core.editor notepad
Spune 'Git e gata (dacă deschide vreodată un text, îl deschide în Notepad).'

# 3. Node.js
Titlu '3 din 6: Node.js'
if (-not (Exista 'node')) { Instaleaza-Cu-Winget 'OpenJS.NodeJS.LTS' 'Node.js' }
elseif ((Versiunea-Node) -lt $NODE_MINIM) {
  Spune "Node.js e deja instalat, dar e vechi (versiunea $(Versiunea-Node), iar programul cere cel puțin $NODE_MINIM). Îl aduc la zi."
  Instaleaza-Cu-Winget 'OpenJS.NodeJS.LTS' 'versiunea nouă de Node.js'
}
else { Spune "Node.js e deja instalat (versiunea $(Versiunea-Node)); nu-l ating." }
if (-not (Exista 'node')) { Opreste 'Node.js nu s-a instalat. Repornește calculatorul și pornește din nou acest program.' }
if ((Versiunea-Node) -lt $NODE_MINIM) { Opreste "Node.js e mai vechi decât versiunea $NODE_MINIM. Dezinstalează-l din Setări, Aplicații, apoi pornește din nou acest program." }
Spune 'Node.js e gata.'

# 4. Aplicația Claude și comanda Claude Code
Titlu '4 din 6: Claude'
if (Are-Aplicatia-Claude) { Spune 'Aplicația Claude e deja instalată; nu o ating (se aduce singură la zi).' } else { Instaleaza-Cu-Winget 'Anthropic.Claude' 'aplicația Claude' }
if (Exista 'claude') { Spune 'Comanda Claude Code e deja instalată; nu o ating (se aduce singură la zi).' } else {
  Spune 'Instalez comanda Claude Code. Descarcă un program de câteva sute de MB, fără bară de progres: de la un minut până la zece, după legătură. Nu da clic în fereastră.'
  try { Invoke-Expression (Invoke-RestMethod 'https://claude.ai/install.ps1') } catch { Spune "Comanda Claude Code nu s-a instalat acum: $($_.Exception.Message)" }
  Improspateaza-Calea
  # Instalatorul pune comanda în `.local\bin`, dar nu adaugă mereu folderul la calea omului (văzut pe 21 nov., la
  # prima instalare adevărată): îl adăugăm noi, o singură dată, și pentru fereastra de acum.
  $langaOm = Join-Path $env:USERPROFILE '.local\bin'
  if (Test-Path (Join-Path $langaOm 'claude.exe')) {
    $caleaOmului = [Environment]::GetEnvironmentVariable('Path', 'User')
    if (-not $caleaOmului) { $caleaOmului = '' }
    if (($caleaOmului -split ';') -notcontains $langaOm) {
      [Environment]::SetEnvironmentVariable('Path', ($caleaOmului.TrimEnd(';') + ';' + $langaOm).TrimStart(';'), 'User')
      Spune 'Am adăugat folderul comenzii la calea Windows a omului.'
    }
    if (($env:Path -split ';') -notcontains $langaOm) { $env:Path = "$env:Path;$langaOm" }
  }
}
if (Exista 'claude') { Spune 'Claude e gata.' } else { Spune 'Comanda Claude Code lipsește încă; o instalezi după, cu pasul 5 din ghid. Merg mai departe.' }

# 5. Programul
Titlu '5 din 6: programul founderOS'
if (Test-Path (Join-Path $PROGRAM '.git')) {
  Spune 'Programul e deja adus; îl aduc la zi.'
  & git -C $PROGRAM pull
} else {
  Spune 'Aduc programul. Se deschide o fereastră GitHub: omul intră cu contul lui GitHub și apasă „Authorize”.'
  if (-not (Test-Path $RADACINA)) { New-Item -ItemType Directory -Force $RADACINA | Out-Null }
  & git clone $REPO $PROGRAM
}
if (-not (Test-Path (Join-Path $PROGRAM 'instaleaza.js'))) {
  Opreste 'Programul n-a putut fi adus. Verifică dacă omul a acceptat invitația de la GitHub (emailul „Accept invitation”) și dacă accesul e dat exact numelui lui de utilizator, apoi pornește din nou acest program.'
}
Spune 'Programul e adus.'

# 6. Locul personal
Titlu '6 din 6: locul personal și asistentul'
if (Test-Path (Join-Path $RADACINA 'personal\loc.yaml')) {
  Spune 'Locul personal există deja; arăt unde a rămas instalarea.'
  & node (Join-Path $PROGRAM 'instaleaza.js') stare
} else {
  $nume = ''
  while (-not $nume.Trim()) { $nume = Read-Host 'Numele întreg al omului (de exemplu: Ilinca Marin)' }
  $email = ''
  while ($email -notmatch '^\S+@\S+\.\S+$') { $email = Read-Host 'Adresa lui Google, cea al cărei email îl citește asistentul' }
  $asistent = ''
  while (-not $asistent.Trim()) { $asistent = Read-Host 'Cum îl cheamă pe asistent (de exemplu: Ada)' }
  Spune 'Cum să vorbească asistentul? De exemplu: „caldă, cu umor” sau „ca Janice Rand din Star Trek”. Fără ghilimele drepte.'
  $voce = Read-Host 'Cum vorbește (Enter, dacă lași asistentul să întrebe la onboarding)'
  $voce = ($voce -replace '"', ' ').Trim()
  if ($voce) {
    & node (Join-Path $PROGRAM 'instaleaza.js') --nume $nume.Trim() --email $email.Trim() --asistent $asistent.Trim() --voce $voce
  } else {
    & node (Join-Path $PROGRAM 'instaleaza.js') --nume $nume.Trim() --email $email.Trim() --asistent $asistent.Trim()
  }
}

Titlu 'Ce a rămas de făcut cu mâna'
Spune '1. Deschide aplicația Claude; omul intră cu contul lui. Sus trebuie să se vadă fila „Code”.'
Spune '2. În fila „Code”, fă un „environment” nou cu folderul C:\founderos\personal (chiar el), în modul „Auto”.'
Spune '3. Scrie propoziția de mai sus, de la „Ce faci acum”. De aici conduce asistentul.'
