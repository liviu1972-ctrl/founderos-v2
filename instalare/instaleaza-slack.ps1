# Programul de instalare pentru Slack, în spațiul personal (pachetul opțional „slack”, de la nivelul 1; pașii omului:
# `conectori\slack\instalare.md` din pachet). Se pornește cu dublu clic pe `instaleaza-slack.cmd`, după
# `instaleaza-founderos.cmd` și după ce omul a deschis locul personal în aplicația Claude. Rulat a doua oară, sare peste
# ce e făcut. Fișierul e UTF-8 cu BOM, ca Windows PowerShell 5.1 să citească diacriticele; fără `&&`, fără operatori noi.
# Cheile din `.env` nu se citesc pe ecran și nu se afișează niciodată: scriptul verifică doar că rândurile nu sunt goale.
#
#   -DoarVerifica      nu aduce, nu instalează, nu scrie și nu deschide nimic: spune ce a găsit și ce ar face
#   -Radacina <cale>   rădăcina founderOS (implicit C:\founderos), doar pentru probe
#   -FaraFerestre      nu deschide Notepad: spune doar calea fișierelor (pentru probe)

param(
  [switch]$DoarVerifica,
  [string]$Radacina = 'C:\founderos',
  [switch]$FaraFerestre
)

$ErrorActionPreference = 'Stop'
# Locul pachetelor nu vine cu programul: se aduce de aici, o dată, și se aduce la zi la fiecare rulare.
$REPO_PACHETE = 'https://github.com/liviu1972-ctrl/founderos-pachete.git'
$RADACINA = $Radacina
$PROGRAM = Join-Path $RADACINA 'program'
$PERSONAL = Join-Path $RADACINA 'personal'
$PACHETE = Join-Path $RADACINA 'organizatii\pachete'
$CONECTOR = Join-Path $PROGRAM 'conector.js'
$SLACK_INSTALAT = Join-Path $PERSONAL 'conectori\slack'
$SLACK_JS = Join-Path $SLACK_INSTALAT 'server\slack.js'
$ENV_FISIER = Join-Path $PERSONAL '.env'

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

# Ieșirea unei comenzi Node, citită ca UTF-8 (altfel Windows PowerShell 5.1 strică diacriticele).
function Node-Text([string[]]$argumente) {
  $vechi = [Console]::OutputEncoding
  [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
  try { $randuri = & node @argumente } finally { [Console]::OutputEncoding = $vechi }
  return [pscustomobject]@{ cod = $LASTEXITCODE; text = (($randuri | ForEach-Object { "$_" }) -join "`n") }
}

function Versiunea-Din([string]$pachetYaml) {
  if (-not (Test-Path $pachetYaml)) { return $null }
  foreach ($rand in [IO.File]::ReadAllLines($pachetYaml)) { if ($rand -match '^versiune:\s*(\S+)') { return $Matches[1] } }
  return $null
}

function Deschide([string]$fisier) {
  if ($FaraFerestre) { Spune "Fișierul: $fisier (nu-l deschid în Notepad: -FaraFerestre)."; return }
  Start-Process notepad.exe -ArgumentList "`"$fisier`""
}

# ---------- .env: doar numele rândurilor, niciodată valorile pe ecran ----------
function Randuri-Env {
  if (Test-Path $ENV_FISIER) { return [IO.File]::ReadAllLines($ENV_FISIER) }
  return @()
}
function Are-Rand([string]$cheie) {
  foreach ($r in Randuri-Env) { if ($r -match "^\s*$cheie\s*=") { return $true } }
  return $false
}
function Are-Cheie([string]$cheie, [string]$inceput) {
  foreach ($r in Randuri-Env) { if ($r -match "^\s*$cheie\s*=\s*[`"']?$inceput") { return $true } }
  return $false
}
# Cele două rânduri goale, la sfârșitul fișierului, doar dacă lipsesc; celelalte rânduri nu se ating.
function Pregateste-Env([string[]]$chei) {
  $lipsa = @()
  foreach ($k in $chei) { if (-not (Are-Rand $k)) { $lipsa += "$k=" } }
  if (-not $lipsa.Count) { return }
  $inainte = ''
  if (Test-Path $ENV_FISIER) {
    $tot = [IO.File]::ReadAllText($ENV_FISIER)
    if ($tot.Length -gt 0) { if (-not $tot.EndsWith("`n")) { $inainte = "`r`n" } }
  }
  [IO.File]::AppendAllText($ENV_FISIER, $inainte + ($lipsa -join "`r`n") + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
  Spune "Am pregătit în $ENV_FISIER rândurile goale: $($lipsa -join ' și ')."
}

function Legat([string]$id) {
  $f = Join-Path $PERSONAL 'slack.json'
  if (-not (Test-Path $f)) { return $false }
  try { $date = [IO.File]::ReadAllText($f) | ConvertFrom-Json } catch { return $false }
  foreach ($a in @($date.aplicatii)) { if ("$($a.id)" -eq $id) { return $true } }
  return $false
}

# Manifestul aplicației agentului (`slack.js manifest`) și id-ul propus: numele botului din manifest, pe care programul
# îl face din personajul agentului (litere mici, fără diacritice).
function Manifestul([string]$rol) {
  $r = Node-Text @($SLACK_JS, 'manifest', 'x', '--agent', $rol)
  if ($r.cod -ne 0) { Opreste ('Manifestul pentru „{0}” n-a mers: {1} Dacă rolul nu e în locul personal, spune-i asistentului să-l facă, apoi pornește din nou acest program; ce e făcut se sare.' -f $rol, $r.text) }
  $propus = ''
  if ($r.text -match '(?m)^\s+display_name:\s*"?([a-z0-9._-]+)"?\s*$') { $propus = ($Matches[1] -replace '[^a-z0-9-]', '-').Trim('-') }
  return [pscustomobject]@{ text = $r.text; propus = $propus }
}

function Intreaba([string]$text, [string]$implicit, [string]$forma, [string]$explicatie) {
  while ($true) {
    $r = Read-Host "$text (Enter pentru $implicit)"
    if ($null -eq $r) { $r = '' }
    $r = $r.Trim()
    if (-not $r) { $r = $implicit }
    if ($r -match $forma) { return $r }
    Spune $explicatie
  }
}

# Pașii 4–6, pentru un agent personal.
function Leaga-Agent([string]$rolImplicit) {
  Titlu '4 din 6: aplicația agentului în Slack'
  $rol = Intreaba 'Rolul agentului' $rolImplicit '^personal-[a-z0-9-]+$' 'Rolul unui agent personal începe cu „personal-” (de exemplu personal-asistent, personal-coach).'
  $m = Manifestul $rol
  $implicitId = $m.propus
  if (-not $implicitId) { $implicitId = ($rol -replace '^personal-', '') }
  $id = Intreaba 'Id-ul scurt al agentului, cu litere mici, fără diacritice' $implicitId '^[a-z][a-z0-9-]{0,40}$' 'Id-ul are doar litere mici, cifre și cratimă, și începe cu o literă (de exemplu: ada).'
  # `-match` nu ține seama de litere mari: „Janice” trecea de regulă (proba lui Liviu, 22 nov.).
  $id = $id.ToLower()
  $k = $id.ToUpper().Replace('-', '_')
  $bot = "SLACK_${k}_BOT"
  $app = "SLACK_${k}_APP"

  if ((Are-Cheie $bot 'xoxb-') -and (Are-Cheie $app 'xapp-')) {
    Spune ('Cheile lui „{0}” sunt deja în .env; sar peste aplicația din Slack.' -f $id)
  } else {
    $fisier = Join-Path $env:TEMP "founderos-slack-$id.yaml"
    [IO.File]::WriteAllText($fisier, $m.text + "`n", (New-Object System.Text.UTF8Encoding($false)))
    Spune "Manifestul aplicației e în $fisier; îl deschid în Notepad."
    Deschide $fisier
    Spune ''
    Spune 'În Slack, pe laptop (cam 5 minute):'
    Spune '1. Dacă n-ai încă spațiul tău Slack: slack.com, „Create a workspace” (gratuit). Tu ești proprietarul lui.'
    Spune '2. Pe api.slack.com/apps: „Create app”, „From a manifest”, alegi spațiul, lipești tot textul din Notepad (Ctrl+A, Ctrl+C, apoi Ctrl+V în Slack), „Next”, „Create”.'
    Spune '3. „Install to Workspace”, apoi „Allow”.'
    Spune '4. Cheia botului: „OAuth & Permissions”, „Bot User OAuth Token” (începe cu xoxb-).'
    Spune '5. Cheia aplicației: „Basic Information”, cobori la „App-Level Tokens”, apeși „Generate Token and Scopes”. La „Token Name” scrii „usa”; apeși „Add Scope” și alegi connections:write; apeși „Generate”. Cheia care apare începe cu xapp-: apeși „Copy”, apoi „Done”. „Token rotation” îl lași oprit.'
    Spune '6. Te uiți la „Socket Mode”: „Enable Socket Mode” e pornit, iar în tabel, la „Interactivity & Shortcuts” și la „Event subscriptions”, scrie „Yes”. Manifestul le pornește singur; dacă la „Interactivity & Shortcuts” scrie „No”, intri pe el, îl pornești și apeși „Save Changes” (altfel butoanele de pe carduri nu merg).'
    Spune 'Cheile nu le scrii în chat și nu le trimiți nimănui.'
    Spune ''
    # Fără oprirea aceasta, `.env` se deschidea pe loc într-o filă nouă a aceluiași Notepad, peste manifest
    # (proba lui Liviu, 22 nov.: „nu am text în Notepad”).
    $r = Read-Host 'Apasă Enter după ce ai făcut aplicația în Slack și ai instalat-o în spațiu (sau scrie „stop”)'
    if ("$r".Trim() -eq 'stop') { Opreste 'M-am oprit. Pornește din nou acest program când ai făcut aplicația; ce e făcut se sare.' }

    Titlu '5 din 6: cele două chei'
    Pregateste-Env @($bot, $app)
    Spune ('Deschid {0} în Notepad (dacă Notepad e deja deschis, apare ca o filă nouă, lângă manifest). Lipești cheia botului după „{1}=” și cheia aplicației după „{2}=”, apoi salvezi (Ctrl+S).' -f $ENV_FISIER, $bot, $app)
    Deschide $ENV_FISIER
    while ($true) {
      $r = Read-Host 'Apasă Enter după ce ai lipit cheile și ai salvat (sau scrie „stop”)'
      if ("$r".Trim() -eq 'stop') { Opreste 'M-am oprit. Pornește din nou acest program când ai cheile; ce e făcut se sare.' }
      $lipsa = @()
      if (-not (Are-Cheie $bot 'xoxb-')) { $lipsa += "$bot (începe cu xoxb-)" }
      if (-not (Are-Cheie $app 'xapp-')) { $lipsa += "$app (începe cu xapp-)" }
      if (-not $lipsa.Count) { break }
      Spune "Încă gol sau altfel decât trebuie: $($lipsa -join '; '). Verifică dacă ai salvat fișierul în Notepad."
    }
    Spune 'Cheile sunt în .env.'
  }

  Titlu '6 din 6: legarea și ușa'
  if (Legat $id) { Spune ('Aplicația „{0}” e deja legată; n-o leg din nou.' -f $id) }
  else { Node-Sau-Opreste 'Legarea' 'Verifică pașii din Slack și cheile din .env, apoi pornește din nou acest program.' @($SLACK_JS, 'leaga', $id, '--agent', $rol) }
  Node-Sau-Opreste 'Pornirea ușii' 'Pornește din nou acest program; dacă tot nu merge, trimite-i adminului mesajul de mai sus.' @($CONECTOR, 'usa', 'porneste', 'slack', '--loc', $PERSONAL)
  Node-Sau-Opreste 'Starea ușii' 'Trimite-i adminului mesajul de mai sus.' @($CONECTOR, 'usa', 'stare', 'slack', '--loc', $PERSONAL)
  Spune 'Gata: scrie-i agentului „Bună” în Slack (la „Apps”, aplicația lui). Îți răspunde.'
}

Titlu 'founderOS: Slack, în spațiul personal'
if ($DoarVerifica) { Spune 'Doar verific: nu aduc, nu instalez, nu scriu și nu deschid nimic. Spun ce găsesc și ce aș face.' }
Spune "Rădăcina: $RADACINA"

# 1. Nivelul 1
Titlu '1 din 6: nivelul 1'
$lipsa = @()
if (-not (Exista 'node')) { $lipsa += 'Node.js' }
if (-not (Exista 'git')) { $lipsa += 'Git' }
if (-not (Test-Path $CONECTOR)) { $lipsa += "programul ($PROGRAM)" }
if (-not (Test-Path (Join-Path $PERSONAL 'loc.yaml'))) { $lipsa += "locul personal ($PERSONAL)" }
if ($lipsa.Count) { Opreste "Lipsește: $($lipsa -join ', '). Rulează întâi instaleaza-founderos.cmd, din același folder, apoi pornește din nou acest program." }
Spune 'Nivelul 1 e instalat: programul și locul personal sunt la locul lor.'

# 2. Locul pachetelor
Titlu '2 din 6: locul pachetelor'
if (Test-Path (Join-Path $PACHETE '.git')) {
  if ($DoarVerifica) {
    $taguri = (& git -C $PACHETE tag -l 'slack-*') -join ', '
    if (-not $taguri) { $taguri = 'niciuna' }
    Spune "Locul pachetelor e deja adus, în $PACHETE (versiunile slack: $taguri)."
    Ar 'îl aduc la zi (git pull --tags).'
  } else {
    Spune 'Locul pachetelor e deja adus; îl aduc la zi.'
    & git -C $PACHETE pull --tags
    if ($LASTEXITCODE -ne 0) {
      if (-not (Test-Path (Join-Path $PACHETE 'conectori\slack\pachet.yaml'))) { Opreste 'Locul pachetelor nu s-a putut aduce la zi, iar pachetul slack nu e în el. Verifică legătura la internet, apoi pornește din nou acest program.' }
      Spune 'Nu l-am putut aduce la zi (mesajul e mai sus); merg mai departe cu ce e în el.'
    }
  }
} elseif (Test-Path $PACHETE) {
  Opreste "Folderul $PACHETE există, dar nu e locul pachetelor (nu e un repo Git). Trimite-i adminului acest mesaj."
} elseif ($DoarVerifica) {
  Ar "aduc locul pachetelor de la $REPO_PACHETE în $PACHETE."
} else {
  Spune 'Aduc locul pachetelor. Dacă se deschide o fereastră GitHub, omul intră cu contul lui și apasă „Authorize”.'
  $parinte = Split-Path $PACHETE -Parent
  if (-not (Test-Path $parinte)) { New-Item -ItemType Directory -Force $parinte | Out-Null }
  & git clone $REPO_PACHETE $PACHETE
  if ($LASTEXITCODE -ne 0) { Opreste 'Locul pachetelor n-a putut fi adus (mesajul e mai sus). Verifică dacă omul are acces la el pe GitHub, apoi pornește din nou acest program.' }
}
if (-not $DoarVerifica) {
  if (-not (Test-Path (Join-Path $PACHETE 'conectori\slack\pachet.yaml'))) { Opreste "Pachetul slack nu e în locul pachetelor ($PACHETE\conectori\slack). Trimite-i adminului acest mesaj." }
  Spune 'Locul pachetelor e adus.'
}

# 3. Pachetul slack, în locul personal
Titlu '3 din 6: pachetul slack'
$instalat = Versiunea-Din (Join-Path $SLACK_INSTALAT 'pachet.yaml')
$disponibil = Versiunea-Din (Join-Path $PACHETE 'conectori\slack\pachet.yaml')
if ($instalat -and ($instalat -eq $disponibil)) { Spune "Pachetul slack e deja instalat (versiunea $instalat); nu-l ating." }
elseif ($DoarVerifica) {
  if ($instalat) { Ar "aduc pachetul slack de la versiunea $instalat la $disponibil." }
  else { Ar "instalez pachetul slack în $SLACK_INSTALAT și îl înregistrez în aplicația Claude." }
} else {
  if ($instalat) { Spune "Aduc pachetul slack de la versiunea $instalat la $disponibil." } else { Spune 'Instalez pachetul slack.' }
  Node-Sau-Opreste 'Instalarea pachetului slack' 'Trimite-i adminului mesajul de mai sus.' @($CONECTOR, 'instaleaza', 'slack', '--loc', $PERSONAL)
}

# 4–6. Aplicațiile agenților personali. Cu -DoarVerifica, doar ce s-ar face pentru asistent.
if ($DoarVerifica) {
  Titlu '4–6: aplicația asistentului în Slack'
  if (-not (Test-Path $SLACK_JS)) {
    Ar 'întreb rolul agentului (implicit personal-asistent) și id-ul lui, scriu manifestul aplicației, îl deschid în Notepad și spun pașii din Slack; pregătesc cele două chei în .env, leg aplicația și pornesc ușa.'
  } else {
    $m = Manifestul 'personal-asistent'
    $id = $m.propus
    $k = $id.ToUpper().Replace('-', '_')
    Spune ('Manifestul asistentului se face (id-ul propus: „{0}”).' -f $id)
    if ((Are-Cheie "SLACK_${k}_BOT" 'xoxb-') -and (Are-Cheie "SLACK_${k}_APP" 'xapp-')) { Spune ('Cheile lui „{0}” sunt în .env.' -f $id) }
    else { Ar "scriu manifestul în $env:TEMP\founderos-slack-$id.yaml, spun pașii din Slack și pregătesc în .env rândurile SLACK_${k}_BOT= și SLACK_${k}_APP=." }
    if (Legat $id) { Spune ('Aplicația „{0}” e legată.' -f $id) } else { Ar ('leg aplicația „{0}” (slack.js leaga) și pornesc ușa.' -f $id) }
    & node $CONECTOR usa stare slack --loc $PERSONAL
  }
  Titlu 'Doar am verificat'
  Spune 'N-am adus, n-am instalat și n-am schimbat nimic. Pornește programul fără -DoarVerifica ca să facă pașii marcați cu „Aș face”.'
  exit 0
}

Leaga-Agent 'personal-asistent'

# 7. Alți agenți personali
while ($true) {
  Spune ''
  $r = Read-Host 'Mai legi un agent personal, de exemplu coach-ul? (da / nu)'
  if ("$r".Trim().ToLower() -ne 'da') { break }
  Leaga-Agent 'personal-coach'
}

Titlu 'Gata'
Spune 'Slack e pus. Starea, oricând: node ..\program\conector.js stare, din locul personal.'
