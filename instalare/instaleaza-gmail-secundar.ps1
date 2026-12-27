# Programul de instalare pentru Gmail-ul secundar, al doilea cont Gmail al omului (conectorul opțional „gmail-secundar”,
# vine cu programul; pașii probați pe viu pe 7 dec.: `sabloane\conectori\gmail-secundar\instalare.md`). Se pornește cu
# dublu clic pe `instaleaza-gmail-secundar.cmd`, după `instaleaza-founderos.cmd`; scriptul nivelului 1 îl pornește
# singur, cu adresa dată, când omul răspunde „da” la întrebarea despre al doilea cont. Rulat a doua oară, sare peste ce
# e făcut (cheile scrise, conectorul instalat, contul legat). Fișierul e UTF-8 cu BOM, ca Windows PowerShell 5.1 să
# citească diacriticele; fără `&&`, fără operatori noi. Secretul clientului nu apare pe ecran și nu se afișează niciodată.
#
#   -DoarVerifica      nu instalează, nu scrie, nu leagă și nu deschide nimic: spune ce a găsit și ce ar face
#   -Radacina <cale>   rădăcina founderOS (implicit C:\founderos), doar pentru probe
#   -FaraFerestre      nu deschide pagina Google: spune doar adresa ei (pentru probe)
#   -Adresa <adresa>   adresa Gmail-ului secundar, dată dinainte: întrebarea se sare

param(
  [switch]$DoarVerifica,
  [string]$Radacina = 'C:\founderos',
  [switch]$FaraFerestre,
  [string]$Adresa = ''
)

$ErrorActionPreference = 'Stop'
$RADACINA = $Radacina
$PROGRAM = Join-Path $RADACINA 'program'
$PERSONAL = Join-Path $RADACINA 'personal'
$CONECTOR = Join-Path $PROGRAM 'conector.js'
$PACHET_PROGRAM = Join-Path $PROGRAM 'sabloane\conectori\gmail-secundar\pachet.yaml'
# PowerShell nu ține seama de litere mari în numele variabilelor: numele fixe nu le repetă pe cele de lucru.
$DIR_CONECTOR = Join-Path $PERSONAL 'conectori\gmail-secundar'
$AUTORIZARE = Join-Path $DIR_CONECTOR 'server\autorizare.js'
$ENV_FISIER = Join-Path $PERSONAL '.env'
$CHEIE_ID = 'GMAIL_SECUNDAR_CLIENT_ID'
$CHEIE_SECRET = 'GMAIL_SECUNDAR_CLIENT_SECRET'
$PAGINA_GOOGLE = 'https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=desktop&isAgent=true'
$PAGINA_CLIENTI = 'https://console.cloud.google.com/auth/clients'
$FORMA_ADRESEI = '^\S+@\S+\.\S+$'

function Spune([string]$text) { Write-Host $text }
function Ar([string]$text) { Write-Host "  Aș face: $text" -ForegroundColor DarkYellow }
function Titlu([string]$text) { Write-Host ''; Write-Host "== $text ==" -ForegroundColor Cyan }
function Opreste([string]$text) { Write-Host ''; Write-Host $text -ForegroundColor Yellow; exit 1 }
function Exista([string]$comanda) { return [bool](Get-Command $comanda -ErrorAction SilentlyContinue) }

# Între pași: omul spune când a făcut. „stop” oprește programul; pornit din nou, sare peste ce e făcut.
function Dupa-Pas {
  $r = Read-Host 'Apeși Enter când ai făcut (sau scrii „stop”)'
  if ("$r".Trim().ToLower() -eq 'stop') { Opreste 'M-am oprit. Pornești din nou acest program când vrei; ce e făcut se sare.' }
}

# O comandă a programului; dacă dă greș, programul se oprește, cu mesajul ei (rămas pe ecran) și cu ce are omul de făcut.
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

# ---------- .env: doar numele rândurilor, niciodată valorile pe ecran ----------
function Are-Cheie([string]$cheie, [string]$forma) {
  if (-not (Test-Path $ENV_FISIER)) { return $false }
  foreach ($r in [IO.File]::ReadAllLines($ENV_FISIER)) {
    if ($r -match "^\s*$cheie\s*=\s*[`"']?(\S+?)[`"']?\s*$") { if ($Matches[1] -match $forma) { return $true } }
  }
  return $false
}
function Cheile-Scrise { return ((Are-Cheie $CHEIE_ID '\.apps\.googleusercontent\.com$') -and (Are-Cheie $CHEIE_SECRET '.')) }

# Cele două rânduri, scrise în locul celor vechi cu aceleași nume (sau la sfârșit, dacă lipsesc); celelalte rânduri ale
# fișierului rămân întocmai, cu capetele lor de rând. UTF-8 fără BOM.
function Scrie-Cheile([string]$id, [string]$secret) {
  $tot = ''
  if (Test-Path $ENV_FISIER) { $tot = [IO.File]::ReadAllText($ENV_FISIER) }
  $valori = @{}
  $valori[$CHEIE_ID] = $id
  $valori[$CHEIE_SECRET] = $secret
  $scrise = @{}
  $randuri = @()
  if ($tot.Length -gt 0) { $randuri = $tot -split "`n" }
  $noi = @()
  foreach ($r in $randuri) {
    $pus = $false
    foreach ($k in @($CHEIE_ID, $CHEIE_SECRET)) {
      if ((-not $pus) -and ($r -match "^\s*$k\s*=")) {
        $capat = ''
        if ($r.EndsWith("`r")) { $capat = "`r" }
        if (-not $scrise.ContainsKey($k)) { $noi += "$k=$($valori[$k])$capat"; $scrise[$k] = $true }
        $pus = $true
      }
    }
    if (-not $pus) { $noi += $r }
  }
  $text = $noi -join "`n"
  $lipsa = @()
  foreach ($k in @($CHEIE_ID, $CHEIE_SECRET)) { if (-not $scrise.ContainsKey($k)) { $lipsa += "$k=$($valori[$k])" } }
  if ($lipsa.Count) {
    if (($text.Length -gt 0) -and (-not $text.EndsWith("`n"))) { $text += "`r`n" }
    $text += ($lipsa -join "`r`n") + "`r`n"
  }
  [IO.File]::WriteAllText($ENV_FISIER, $text, (New-Object System.Text.UTF8Encoding($false)))
}

# Starea legăturii, de la conectorul instalat (fără nicio cheie): { legat, cont } sau $null.
function Starea-Legaturii {
  if (-not (Test-Path $AUTORIZARE)) { return $null }
  $r = Node-Text @($AUTORIZARE, 'stare', '--json')
  if ($r.cod -ne 0) { return $null }
  try { return ($r.text | ConvertFrom-Json) } catch { return $null }
}

Titlu 'founderOS: Gmail-ul secundar, al doilea cont Gmail'
if ($DoarVerifica) { Spune 'Doar verific: nu instalez, nu scriu, nu leg și nu deschid nimic. Spun ce găsesc și ce aș face.' }
Spune "Rădăcina: $RADACINA"

# Nivelul 1, înainte de toate
$lipsa = @()
if (-not (Exista 'node')) { $lipsa += 'Node.js' }
if (-not (Test-Path $CONECTOR)) { $lipsa += "programul ($PROGRAM)" }
if (-not (Test-Path (Join-Path $PERSONAL 'loc.yaml'))) { $lipsa += "locul personal ($PERSONAL)" }
if ($lipsa.Count) { Opreste "Lipsește: $($lipsa -join ', '). Rulează întâi instaleaza-founderos.cmd, din același folder, apoi pornește din nou acest program." }
if (-not (Test-Path $PACHET_PROGRAM)) { Opreste 'Programul de pe calculator e mai vechi decât Gmail-ul secundar. Rulează din nou instaleaza-founderos.cmd (îl aduce la zi), apoi pornește din nou acest program.' }

$areCheile = Cheile-Scrise
$instalat = Versiunea-Din (Join-Path $DIR_CONECTOR 'pachet.yaml')
$disponibil = Versiunea-Din $PACHET_PROGRAM
$laZi = [bool]($instalat -and ($instalat -eq $disponibil))
$legatura = Starea-Legaturii
$legat = [bool]($legatura -and $legatura.legat)

if ($DoarVerifica) {
  Titlu 'Ce am găsit'
  if ($Adresa -match $FORMA_ADRESEI) { Spune "Adresa dată: $Adresa." } elseif (-not $legat) { Ar 'întreb adresa Gmail-ului secundar.' }
  if ($areCheile) { Spune "Cheile clientului Google sunt deja în $ENV_FISIER." }
  else { Ar ('spun pașii din Google Cloud, câte unul, deschid pagina „Personal mode onboarding”, cer Client ID și Client Secret (secretul nu apare pe ecran) și le scriu în {0}, fără să ating alte rânduri.' -f $ENV_FISIER) }
  if ($laZi) { Spune "Conectorul gmail-secundar e deja instalat (versiunea $instalat)." }
  elseif ($instalat) { Ar "aduc conectorul gmail-secundar de la versiunea $instalat la $disponibil (conector.js instaleaza)." }
  else { Ar "instalez conectorul gmail-secundar (versiunea $disponibil) în $DIR_CONECTOR și îl înregistrez în aplicația Claude." }
  if ($legat) { Spune "Contul $($legatura.cont) e deja legat." }
  else { Ar 'pornesc legarea (autorizare.js conecteaza): pagina Google, contul secundar, „Continue”, bifat tot.' }
  Titlu 'Doar am verificat'
  Spune 'N-am instalat, n-am scris și n-am deschis nimic. Pornește programul fără -DoarVerifica ca să facă pașii marcați cu „Aș face”.'
  exit 0
}

# 1. Adresa
Titlu '1 din 8: adresa'
$adresaContului = "$Adresa".Trim()
if ($legat -and ($adresaContului -notmatch $FORMA_ADRESEI)) { $adresaContului = "$($legatura.cont)" }
while ($adresaContului -notmatch $FORMA_ADRESEI) {
  $adresaContului = Read-Host 'Adresa Gmail-ului secundar, al doilea cont (de exemplu: nume@gmail.com)'
  if ($null -eq $adresaContului) { $adresaContului = '' }
  $adresaContului = $adresaContului.Trim()
}
Spune "Gmail-ul secundar: $adresaContului."

# 2–5. Clientul Google și cheile lui
if ($areCheile) {
  Spune ''
  Spune "Cheile clientului Google sunt deja în $ENV_FISIER; sar peste pașii 2–5."
} else {
  Titlu '2 din 8: browserul, în contul secundar'
  Spune ('Deschizi în browser o fereastră privată (în Chrome: Ctrl+Shift+N) și intri în ea doar cu contul secundar ({0}), nu cu cel de lucru: clientul Google se poate folosi doar de contul care l-a făcut.' -f $adresaContului)
  Dupa-Pas
  Spune 'Deschid pagina Google „Personal mode onboarding”. Dacă s-a deschis în fereastra obișnuită, nu în cea privată, copiezi adresa de mai jos în fereastra privată:'
  Spune $PAGINA_GOOGLE
  if ($FaraFerestre) { Spune '(Nu deschid pagina: -FaraFerestre.)' } else { Start-Process $PAGINA_GOOGLE }
  Dupa-Pas

  Titlu '3 din 8: verificarea în doi pași'
  Spune 'Dacă pagina spune „Google Cloud access blocked”: apeși „Enable MFA”, pornești verificarea în doi pași a contului secundar (de obicei telefonul și un cod prin SMS), apoi reîncarci pagina după un minut sau două. Dacă nu spune asta, treci mai departe.'
  Dupa-Pas

  Titlu '4 din 8: numele clientului'
  Spune 'Pagina „Personal mode onboarding” vine completată („Create a new project”, „Desktop app”, bifa „Use this client for an AI-powered agent”). La „Name” scrii founderOS, bifezi „I agree to the Google API Services: User Data Policy.” și apeși „Continue”.'
  Dupa-Pas

  Titlu '5 din 8: cheile'
  Spune 'Apare fereastra cu „Client ID” și „Client Secret”. Nu o închide: secretul nu se mai arată. Le lipești aici, pe rând (clic dreapta în această fereastră lipește).'
  Spune ('Dacă s-a închis: {0}, clientul founderOS; „Client ID” se copiază de acolo, iar la „Client secrets” apeși „Add secret” și îl copiezi pe cel nou, pe loc.' -f $PAGINA_CLIENTI)
  Spune 'Cheile nu le scrii în chat și nu le trimiți nimănui.'
  $cid = ''
  while ($cid -notmatch '^\S+\.apps\.googleusercontent\.com$') {
    $cid = Read-Host 'Client ID (se termină cu .apps.googleusercontent.com; „stop” ca să te oprești)'
    if ($null -eq $cid) { $cid = '' }
    $cid = $cid.Trim()
    if ($cid.ToLower() -eq 'stop') { Opreste 'M-am oprit. Pornești din nou acest program când ai cheile; ce e făcut se sare.' }
    if ($cid -notmatch '^\S+\.apps\.googleusercontent\.com$') { Spune 'Acesta nu e un Client ID: se termină cu .apps.googleusercontent.com. Îl copiezi din nou, cu butonul de lângă el.' }
  }
  $secret = ''
  while (-not $secret) {
    $sigur = Read-Host 'Client Secret (nu apare pe ecran)' -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sigur)
    try { $secret = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    if ($null -eq $secret) { $secret = '' }
    $secret = $secret.Trim()
    if (-not $secret) { Spune 'Secretul a rămas gol. Îl copiezi din nou, cu butonul de lângă el, și îl lipești aici.' }
  }
  Scrie-Cheile $cid $secret
  $secret = ''
  Spune ('Cheile sunt în {0}.' -f $ENV_FISIER)
}

# 6. Conectorul
Titlu '6 din 8: conectorul'
if ($laZi) { Spune "Conectorul gmail-secundar e deja instalat (versiunea $instalat); nu-l ating." }
else {
  if ($instalat) { Spune "Aduc conectorul gmail-secundar de la versiunea $instalat la $disponibil." } else { Spune 'Instalez conectorul gmail-secundar și îl înregistrez în aplicația Claude.' }
  Node-Sau-Opreste 'Instalarea conectorului' 'Pornește din nou acest program; dacă tot nu merge, trimite-i adminului mesajul de mai sus.' @($CONECTOR, 'instaleaza', 'gmail-secundar', '--loc', $PERSONAL)
}

# 7. Legarea
Titlu '7 din 8: legarea contului'
if ($legat -and ("$($legatura.cont)" -eq $adresaContului.ToLower())) { Spune "Contul $adresaContului e deja legat; nu-l leg din nou." }
else {
  Spune ('Se deschide pagina Google: alegi contul secundar ({0}), apeși „Continue” (sau „Continuă”) și bifezi tot ce cere accesul la Gmail. Pagina spune „Gata”, iar aici apare „Legat”.' -f $adresaContului)
  Node-Sau-Opreste 'Legarea' 'Pornește din nou acest program: ce e făcut se sare.' @($AUTORIZARE, 'conecteaza', '--cont', $adresaContului)
}

# 8. Ce urmează în aplicație
Titlu '8 din 8: în aplicația Claude'
Spune '1. Închizi aplicația Claude și o deschizi din nou (dacă e deschisă), ca asistentul personal să vadă Gmail-ul secundar.'
Spune ('2. În chatul locului personal ({0}) îi spui asistentului personal: „hai să verificăm Gmail-ul secundar”. Face o căutare de probă.' -f $PERSONAL)
Spune '3. Când Google îți cere acordul, într-un formular al lui („Allow this app to use search_threads?”), alegi „Always allow this tool” la citire (search_threads, get_thread, get_message): așa asistentul citește Gmail-ul secundar și dimineața și seara, fără tine. La trimiteri alegi ce vrei: acordul tău din fereastra aplicației rămâne oricum.'

Titlu 'Gata'
Spune 'Gmail-ul secundar e pus. Starea, oricând: node ..\program\conector.js stare, din locul personal.'
