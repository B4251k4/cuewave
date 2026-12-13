param(
 [Parameter(Mandatory=$true)][string]$ReleaseDir,
 [Parameter(Mandatory=$true)][string]$SigningKey,
 [Parameter(Mandatory=$true)][string]$NotesFile,
 [switch]$Stable
)
# Aláírja a telepítőt és GitHub Release-t hoz létre a kiadási fájlokkal.
# A titkos kulcs csak helyben használatos; a kiadásba csak a .sig.json kerül.
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$version=(Get-Content -Raw (Join-Path $project 'package.json') | ConvertFrom-Json).version
$tag='v'+$version
$setup=Join-Path $ReleaseDir ('CueWave-Beta-Setup-'+$version+'.exe')
$portable=Join-Path $ReleaseDir ('CueWave-Beta-'+$version+'-Windows-x64.zip')
$tablink=Join-Path $ReleaseDir ('CueWave-Tab-Link-Setup-'+$version+'.exe')
foreach($f in @($setup,$portable,$tablink,$NotesFile,$SigningKey)){if(-not(Test-Path -LiteralPath $f)){throw "Missing: $f"}}
if((Get-Item $setup).VersionInfo.ProductVersion -ne $version){throw 'Installer version does not match package.json'}
& node (Join-Path $project 'scripts/sign-release.mjs') $SigningKey $setup $version
if($LASTEXITCODE){throw 'Signing failed'}
$sig=$setup+'.sig.json'
$sums=Join-Path $ReleaseDir 'SHA256SUMS.txt'
@($setup,$sig,$portable,$tablink)|ForEach-Object{(Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash.ToLowerInvariant()+'  '+[IO.Path]::GetFileName($_)}|Set-Content -LiteralPath $sums -Encoding ascii
$gh=Join-Path ${env:ProgramFiles} 'GitHub CLI\gh.exe'
$ghArgs=@('release','create',$tag,$setup,$sig,$portable,$tablink,$sums,'--repo','B4251k4/cuewave','--title',('CueWave '+$version),'--notes-file',$NotesFile,'--target','main')
if(-not $Stable -and $version -match '-'){$ghArgs+='--prerelease'}
& $gh @ghArgs
if($LASTEXITCODE){throw 'GitHub release failed'}
Write-Output ('Published '+$tag)
