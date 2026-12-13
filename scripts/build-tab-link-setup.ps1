param([Parameter(Mandatory=$true)][string]$BuildRoot,[Parameter(Mandatory=$true)][string]$ReleaseRoot)
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$build=[IO.Path]::GetFullPath($BuildRoot);$release=[IO.Path]::GetFullPath($ReleaseRoot)
$payload=Join-Path $build 'extension'
if(Test-Path -LiteralPath $payload){throw 'Use a fresh BuildRoot for the Tab Link installer.'}
New-Item -ItemType Directory -Path $payload,$release -Force|Out-Null
foreach($file in @('manifest.json','reader.js','worker.js','popup.html','popup.js','popup.css','icon.png')){Copy-Item -LiteralPath (Join-Path $project ('extension/'+$file)) -Destination $payload}
Add-Type -AssemblyName System.IO.Compression.FileSystem
[AppContext]::SetSwitch('Switch.System.IO.Compression.ZipFile.UseBackslash',$false) # Windows PowerShell 5.1: szabványos '/' a zip-bejegyzésekben
$zip=Join-Path $build 'extension.zip';[IO.Compression.ZipFile]::CreateFromDirectory($payload,$zip,[IO.Compression.CompressionLevel]::Optimal,$false)
Add-Type -AssemblyName System.Drawing
$bitmap=[Drawing.Bitmap]::new((Join-Path $payload 'icon.png'));$icon=[Drawing.Icon]::FromHandle($bitmap.GetHicon());$iconPath=Join-Path $build 'cuewave.ico';$stream=[IO.File]::Create($iconPath);$icon.Save($stream);$stream.Dispose();$icon.Dispose();$bitmap.Dispose()
$framework='C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
$setup=Join-Path $release 'CueWave-Tab-Link-Setup-1.4.0-beta.11.exe'
& (Join-Path $framework 'csc.exe') /nologo /target:winexe /platform:x64 /codepage:65001 "/win32icon:$iconPath" "/resource:$zip,extension.zip" "/out:$setup" "/r:$framework\System.Windows.Forms.dll" "/r:$framework\System.Drawing.dll" "/r:$framework\System.IO.Compression.dll" (Join-Path $project 'native/TabLinkSetup.cs')
if($LASTEXITCODE){throw 'Tab Link setup compilation failed'}
Write-Output ('Built: '+$setup)
