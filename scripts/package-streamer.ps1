param([string]$Version='1.4.0-beta.8')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
# Elrendezés: <workspace>\cuewave (forrás), <workspace>\release\CueWave-BetaN, <workspace>\promo
$workspace=Split-Path -Parent $project
$betaName='CueWave-Beta'+($Version -replace '^\d+\.\d+\.\d+-beta\.','')
$release=Join-Path $workspace ('release/'+$betaName)
$stage=Join-Path ([IO.Path]::GetTempPath()) ('cuewave-streamer-pack-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage,(Join-Path $stage 'Portable'),(Join-Path $stage 'Tab-Link/extension'),(Join-Path $stage 'Promo')|Out-Null
$main=Join-Path $release ('CueWave-Beta-Setup-'+$Version+'.exe')
if((Get-Item $main).VersionInfo.ProductVersion -ne $Version){throw 'Unexpected installer version'}
Copy-Item -LiteralPath $main -Destination $stage
Copy-Item -LiteralPath (Join-Path $release ('CueWave-Tab-Link-Setup-'+$Version+'.exe')) -Destination $stage
Copy-Item -LiteralPath (Join-Path $release ('CueWave-Beta-'+$Version+'-Windows-x64.zip')) -Destination (Join-Path $stage 'Portable')
foreach($file in @('manifest.json','reader.js','worker.js','popup.html','popup.js','popup.css','icon.png')){Copy-Item -LiteralPath (Join-Path $project ('extension/'+$file)) -Destination (Join-Path $stage 'Tab-Link/extension')}
# A Beta 7 CONTEXT/REBOOT-VERIFICATION.json a Beta 7 buildre vonatkozó felhasználói igazolás;
# Beta 8-ra nem ismételtük meg, ezért nem kerül a csomagba (ne állítson valótlant).
Copy-Item -LiteralPath (Join-Path $project 'TESTING-GUIDE.txt') -Destination (Join-Path $stage 'UTMUTATO-HU-EN.txt')
Copy-Item -LiteralPath (Join-Path $project 'RELEASE-VERIFICATION.md') -Destination (Join-Path $stage 'ELLENORZES-VERIFICATION.md')
Copy-Item -LiteralPath (Join-Path $workspace ('promo/'+$betaName+'-Complete-Collection.jpg')) -Destination (Join-Path $stage 'Promo')
'CUEWAVE STREAMER PACK — BETA 8

MAGYAR
1. Csomagold ki a teljes ZIP-et, majd futtasd a CueWave-Beta-Setup telepítőt.
2. Tálcaikon → kezelőfelület: http://127.0.0.1:3080
3. YouTube Music / YouTube: CueWave-Tab-Link-Setup előkészítő, majd Chrome/Edge:
   Fejlesztői mód → Load unpacked. Közvetlen alternatíva: Tab-Link/extension mappa.
4. Párosítás, Spotify, OBS, tesztek: UTMUTATO-HU-EN.txt / beépített Súgó.
5. OBS: a felületen mért méretajánlást használd, nem fix 1280×720-at.
6. Beta 8: stabilitási és sebességjavítások – szebb dalváltás, podcastok Spotifyból, kisebb
   hálózati és GPU-terhelés OBS-ben. A Beta 7 tartós mentése és meglévő beállításaid megmaradnak.
Portable: telepítés nélküli alternatíva; csak egy példányt indíts.
24 kinézet, profilmegosztás, OBS-jelenetszabályok, HU/EN. Egyetlen teljes kiadás.

ENGLISH
1. Extract the entire ZIP and run CueWave-Beta-Setup.
2. Tray icon → dashboard: http://127.0.0.1:3080
3. YouTube Music / YouTube: run CueWave-Tab-Link-Setup, then Chrome/Edge:
   Developer mode → Load unpacked. Direct alternative: Tab-Link/extension folder.
4. Pairing, Spotify, OBS and tests: UTMUTATO-HU-EN.txt / built-in Help.
5. Enter the measured canvas recommendation in OBS; 1280×720 is not required.
6. Beta 8: stability and performance fixes – smooth track changes, Spotify podcasts, lower
   network and GPU load in OBS. Beta 7 persistence and your existing settings are kept.
Portable is an alternative to installation; run only one instance.
24 styles, shareable profiles, OBS scene rules, HU/EN. One full edition.
No personal credentials or pre-paired keys are included.
'|Set-Content (Join-Path $stage '00-START-HERE-ITT-KEZDD.txt') -Encoding utf8
'CueWave Beta — A zenéd is a műsor része.
OBS zenewidget Spotifyhoz, YouTube Musichoz / YouTube-hoz (Tab Linkkel), Windows-médialejátszókhoz.
24 kinézet, köztük Night Drive, Apex, Neon District, Vice Radio és Matchday két-két változatban; borító, cím, előadó és folyamatjelző,
menthető/megosztható profilok, OBS-jelenetenkénti váltás. Helyben / LAN-on fut.
Windows x64 tesztelői béta. Első beállítást, böngészős forráshoz kiegészítőt igényel.
A zenét nem továbbítja; hanglicencet nem biztosít. A ritmusjelző díszítő animáció.
'|Set-Content (Join-Path $stage 'Promo/LEIRAS-HU.txt') -Encoding utf8
'CueWave Beta — Put your music on screen.
OBS now-playing widget for Spotify, YouTube Music / YouTube (via Tab Link) and Windows media apps.
24 styles including Night Drive, Apex, Neon District, Vice Radio and Matchday in two variants each; album art, title, artist, progress,
shareable profiles and OBS scene rules. Local app with LAN overlay access.
Windows x64 tester beta. Initial setup and an extension are required for browser tab sources.
No audio forwarding or music licensing. Animated bars are decorative.
'|Set-Content (Join-Path $stage 'Promo/DESCRIPTION-EN.txt') -Encoding utf8
Add-Type -AssemblyName System.IO.Compression.FileSystem
[AppContext]::SetSwitch('Switch.System.IO.Compression.ZipFile.UseBackslash',$false) # Windows PowerShell 5.1: szabványos '/' a zip-bejegyzésekben
$portable=[IO.Compression.ZipFile]::OpenRead((Join-Path $stage ('Portable/CueWave-Beta-'+$Version+'-Windows-x64.zip')))
try{$r=[IO.StreamReader]::new($portable.GetEntry('app/edition.json').Open());$edition=$r.ReadToEnd()|ConvertFrom-Json;$r.Dispose();if($edition.name -ne 'full'){throw 'Not full edition'}}finally{$portable.Dispose()}
$files=Get-ChildItem $stage -Recurse -File
if($files.Where({$_.Name -match '(?i)Demo'}).Count){throw 'Unexpected Demo file'}
$prefix=$stage.TrimEnd('\')+'\'
$files|Sort-Object FullName|ForEach-Object {(Get-FileHash $_.FullName -Algorithm SHA256).Hash+'  '+$_.FullName.Substring($prefix.Length).Replace('\','/')}|Set-Content (Join-Path $stage 'SHA256SUMS.txt') -Encoding ascii
$pack=Join-Path $workspace ('CueWave-Streamer-Pack-'+$Version+'.zip')
$pendingPack=Join-Path $workspace ('CueWave-Streamer-Pack-'+$Version+'-'+[guid]::NewGuid().ToString('N')+'.pending.zip')
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$pendingPack,[IO.Compression.CompressionLevel]::Optimal,$false)
$zip=[IO.Compression.ZipFile]::OpenRead($pendingPack)
try{$r=[IO.StreamReader]::new($zip.GetEntry('SHA256SUMS.txt').Open());$lines=$r.ReadToEnd().Trim().Split("`n");$r.Dispose();foreach($line in $lines){$parts=$line.Trim().Split(@('  '),2,[StringSplitOptions]::None);$entry=$zip.GetEntry($parts[1]);if(-not $entry){throw 'Missing entry'};$stream=$entry.Open();$sha=[Security.Cryptography.SHA256]::Create();$hash=[BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','');$stream.Dispose();$sha.Dispose();if($hash -ne $parts[0]){throw 'Hash mismatch'}};Write-Output ('PASS: full-only Streamer Pack; '+$lines.Count+' file hashes verified.')}finally{$zip.Dispose()}
Move-Item -LiteralPath $pendingPack -Destination $pack -Force
Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
Write-Output $pack

