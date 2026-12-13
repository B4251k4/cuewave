param([string]$BuildRoot,[string]$ReleaseRoot,[string]$NodePath,[string]$NodeLicense,[ValidateSet("full")][string]$Edition="full")
$ErrorActionPreference='Stop'
$ProductName='CueWave'
$PackageName='CueWave'
$DisplayName='CueWave'
$ProjectRoot=Split-Path -Parent $PSScriptRoot
if(-not $BuildRoot){$BuildRoot=Join-Path $ProjectRoot 'build-windows'}
if(-not $ReleaseRoot){$ReleaseRoot=Join-Path $ProjectRoot 'release'}
if(-not $NodePath){$NodePath=(Get-Command node.exe).Source}
if(-not $NodeLicense -or -not (Test-Path -LiteralPath $NodeLicense)){throw 'NodeLicense must point to the official Node.js LICENSE file.'}
$BuildRoot=[IO.Path]::GetFullPath($BuildRoot);$ReleaseRoot=[IO.Path]::GetFullPath($ReleaseRoot)
$payload=Join-Path $BuildRoot 'payload';New-Item -ItemType Directory -Force $payload,$ReleaseRoot,(Join-Path $payload 'app/native'),(Join-Path $payload 'runtime') | Out-Null
$framework='C:\Windows\Microsoft.NET\Framework64\v4.0.30319';$compiler=Join-Path $framework 'csc.exe'
if(-not(Test-Path -LiteralPath $compiler)){throw 'The .NET Framework C# compiler is required on the build machine.'}
$versionSource=Join-Path $ProjectRoot 'native/VersionInfo.cs';$translationsSource=Join-Path $ProjectRoot 'native/Translations.cs'
Add-Type -AssemblyName System.Drawing
$bitmap=New-Object Drawing.Bitmap(128,128);$graphics=[Drawing.Graphics]::FromImage($bitmap);$graphics.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias;$graphics.Clear([Drawing.Color]::FromArgb(14,24,28))
$brush=New-Object Drawing.SolidBrush([Drawing.Color]::FromArgb(98,223,186));$pen=New-Object Drawing.Pen($brush,12);$pen.StartCap=[Drawing.Drawing2D.LineCap]::Round;$pen.EndCap=[Drawing.Drawing2D.LineCap]::Round
$graphics.Clear([Drawing.Color]::FromArgb(98,223,186));$pen.Color=[Drawing.Color]::FromArgb(16,39,31);$pen.Width=8
foreach($waveY in @(43,65,87)){$graphics.DrawBezier($pen,28,$waveY,40,($waveY-18),48,($waveY-18),64,($waveY-5));$graphics.DrawBezier($pen,64,($waveY-5),80,($waveY+8),88,($waveY+8),100,($waveY-10))}
$iconPath=Join-Path $BuildRoot 'cuewave.ico';$icon=[Drawing.Icon]::FromHandle($bitmap.GetHicon());$stream=[IO.File]::Create($iconPath);$icon.Save($stream);$stream.Dispose();$icon.Dispose();$graphics.Dispose();$bitmap.Dispose();$brush.Dispose();$pen.Dispose()
$winRefs=Get-ChildItem "$env:WINDIR\System32\WinMetadata" -Filter '*.winmd' | ForEach-Object { '/r:'+ $_.FullName }
$mediaExe=Join-Path $BuildRoot 'CueWave-Media.exe'
& $compiler /nologo /target:winexe /platform:x64 "/out:$mediaExe" "/r:$framework\System.Runtime.dll" "/r:$framework\System.Web.Extensions.dll" $winRefs (Join-Path $ProjectRoot 'native/MediaBridge.cs') $versionSource
if($LASTEXITCODE){throw 'Media helper build failed.'}
$common=@('/nologo','/target:winexe','/platform:x64',"/win32icon:$iconPath","/r:$framework\System.Windows.Forms.dll","/r:$framework\System.Drawing.dll","/r:$framework\System.Web.Extensions.dll","/r:$framework\System.IO.Compression.dll","/r:$framework\System.IO.Compression.FileSystem.dll","/r:$framework\Microsoft.CSharp.dll")
$traySource=Join-Path $ProjectRoot 'native/TrayApp.cs';$setupSource=Join-Path $ProjectRoot 'native/Setup.cs'
& $compiler @common /main:App "/out:$(Join-Path $payload ($ProductName+'.exe'))" $traySource $translationsSource $versionSource
if($LASTEXITCODE){throw 'Tray application build failed.'}
& $compiler @common /main:Setup "/out:$(Join-Path $payload 'Uninstall.exe')" $traySource $translationsSource $setupSource $versionSource
if($LASTEXITCODE){throw 'Uninstaller build failed.'}
foreach($file in @('server.mjs','settings.mjs','profiles.mjs','media.mjs','obs.mjs','persistence.mjs','browser.mjs','updates.mjs','package.json','README.md','README.hu.md','LICENSE','RELEASE-NOTES.md','TESTING-GUIDE.txt')){if(Test-Path -LiteralPath (Join-Path $ProjectRoot $file)){Copy-Item -LiteralPath (Join-Path $ProjectRoot $file) -Destination (Join-Path $payload 'app') -Force}}
@{name=$Edition}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $payload 'app/edition.json') -Encoding ascii
Copy-Item -LiteralPath (Join-Path $ProjectRoot 'extension') -Destination (Join-Path $payload 'app') -Recurse -Force
Copy-Item -LiteralPath (Join-Path $ProjectRoot 'RELEASE-VERIFICATION.md') -Destination (Join-Path $payload 'app/VERIFICATION.md') -Force
Copy-Item -LiteralPath (Join-Path $ProjectRoot 'public') -Destination (Join-Path $payload 'app') -Recurse -Force
Copy-Item -LiteralPath $mediaExe -Destination (Join-Path $payload 'app/native') -Force
Copy-Item -LiteralPath $NodePath -Destination (Join-Path $payload 'runtime/node.exe') -Force
Copy-Item -LiteralPath $NodeLicense -Destination (Join-Path $payload 'runtime/LICENSE-Node.txt') -Force
@'
@echo off
cd /d "%~dp0"
start "" "CueWave.exe"
'@ -replace 'CueWave.exe',($ProductName+'.exe') | Set-Content -LiteralPath (Join-Path $payload 'start.cmd') -Encoding ascii
@'
__DISPLAY_NAME__ 1.5.0-rc.1 - Windows x64

Free, open-source OBS now-playing widget / Ingyenes, nyilt forrasu OBS zenewidget
Read app/TESTING-GUIDE.txt before testing. / Kezdes: app/TESTING-GUIDE.txt.

Start CueWave.exe. Node.js is bundled; no separate installation is needed.
The tray icon opens the web dashboard and starts/stops the local server.
User data: %USERPROFILE%\.cuewave
Installer: per-user, no administrator account required.
Uninstaller keeps personal data by design.

The included runtime is Node.js. See runtime/LICENSE-Node.txt.
This locally built release is not digitally signed.
'@ -replace 'CueWave',$ProductName -replace '__DISPLAY_NAME__',$DisplayName | Set-Content -LiteralPath (Join-Path $payload 'START-HERE.txt') -Encoding utf8
Add-Type -AssemblyName System.IO.Compression.FileSystem
[AppContext]::SetSwitch('Switch.System.IO.Compression.ZipFile.UseBackslash',$false) # Windows PowerShell 5.1: szabványos '/' a zip-bejegyzésekben
$payloadZip=Join-Path $BuildRoot 'payload.zip';if(Test-Path -LiteralPath $payloadZip){Remove-Item -LiteralPath $payloadZip}
[IO.Compression.ZipFile]::CreateFromDirectory($payload,$payloadZip,[IO.Compression.CompressionLevel]::Optimal,$false)
$setup=Join-Path $ReleaseRoot ($PackageName+'-Setup-1.5.0-rc.1.exe')
& $compiler @common /main:Setup "/resource:$payloadZip,payload.zip" "/out:$setup" $traySource $translationsSource $setupSource $versionSource
if($LASTEXITCODE){throw 'Installer build failed.'}
Copy-Item -LiteralPath $payloadZip -Destination (Join-Path $ReleaseRoot ($PackageName+'-1.5.0-rc.1-Windows-x64.zip')) -Force
$hash=[ordered]@{};foreach($file in @($setup,(Join-Path $ReleaseRoot ($PackageName+'-1.5.0-rc.1-Windows-x64.zip')))){$hash[[IO.Path]::GetFileName($file)]=(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash}
$hash | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $ReleaseRoot ($PackageName+'-SHA256.json')) -Encoding utf8
Write-Output "Built: $setup"
