# Runs the real launcher against a pretend GitHub and a pretend browser. Usage: powershell -File launcher/launcher.test.ps1
$ErrorActionPreference = 'Stop'
$launcher = Join-Path $PSScriptRoot 'launcher.ps1'
$root = Join-Path ([IO.Path]::GetTempPath()) "er-launcher-test-$PID"
$env:LOCALAPPDATA = Join-Path $root 'local'
$dir = Join-Path $env:LOCALAPPDATA 'ERCompanion'
$server = Join-Path $root 'server'
$fakeBrowser = Join-Path $root 'chrome.exe'
New-Item $server, $env:LOCALAPPDATA -ItemType Directory -Force | Out-Null
Set-Content $fakeBrowser 'not a real browser'

$global:events = [Collections.ArrayList]@(); $global:offline = $false; $global:damage = ''; $global:failed = 0
$global:server = $server; $global:fakeBrowser = $fakeBrowser; $global:links = @{}

function Invoke-RestMethod($Uri, $TimeoutSec) {
    [void]$events.Add('check')
    if ($offline) { throw 'no internet' }
    [pscustomobject]@{ tag_name = 'v9.9.9'; assets = @(Get-ChildItem $server | ForEach-Object {
        [pscustomobject]@{ name = $_.Name; browser_download_url = $_.FullName; digest = 'sha256:' + (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower() } }) }
}
function Invoke-WebRequest($Uri, $OutFile, [switch]$UseBasicParsing, $TimeoutSec) {
    $name = Split-Path $Uri -Leaf; [void]$events.Add("download $name")
    if ($name -eq $damage) { Set-Content $OutFile 'cut off half w' } else { Copy-Item $Uri $OutFile }
}
function Start-Process($FilePath, $ArgumentList) { [void]$events.Add("open $FilePath $($ArgumentList -join ' ')") }
function Get-ItemProperty($Path, $ErrorAction) { if ($Path -like 'HKLM:*chrome.exe') { [pscustomobject]@{ '(default)' = "`"$fakeBrowser`"" } } }
function New-Object($ComObject) {
    $shell = [pscustomobject]@{}
    $shell | Add-Member ScriptMethod CreateShortcut { param($path) $link = [pscustomobject]@{ TargetPath = ''; Arguments = ''; IconLocation = ''; WindowStyle = 0 }
        $link | Add-Member ScriptMethod Save { }; $links[(Split-Path $path -Leaf)] = $link; $link }
    $shell | Add-Member ScriptMethod Popup { param($text) [void]$events.Add("popup $text") }
    $shell
}

function Publish($version) { foreach ($n in 'er-companion.html', 'er-companion.ico', 'launcher.ps1') { Set-Content (Join-Path $server $n) "$n $version" } }
function Run { $events.Clear(); $links.Clear(); . $launcher @args }
function Installed($name) { "$(Get-Content (Join-Path $dir $name) -ErrorAction SilentlyContinue)" }
function Check($what, $pass) { if ($pass) { "ok    $what" } else { $global:failed++; "FAIL  $what   [$($events -join ' | ')]" } }

$offline = $true; Publish 1; Run
Check 'first run without internet explains itself and opens nothing' (($events -like 'popup*no internet*') -and -not ($events -like 'open*'))

$offline = $false; Run
Check 'first run installs all three files' ((Installed 'er-companion.html') -eq 'er-companion.html 1' -and (Installed 'launcher.ps1') -eq 'launcher.ps1 1' -and (Installed 'er-companion.ico') -eq 'er-companion.ico 1')
Check 'first run makes an icon that starts the installed launcher' ($links['ER companion.lnk'].Arguments -like "*-File `"$dir*launcher.ps1`"")
Check 'and a second icon that updates' ($links['Update ER companion.lnk'].Arguments -like "*-File `"$dir*launcher.ps1`" update")
$open = "$($events -like 'open*')"
Check 'opens the file in its own profile' ($open -like '*--app=file:///*er-companion.html*' -and $open -like '*--user-data-dir="*profile-chrome"*')
Check 'the window is cut off from the internet' ($open -like '*--proxy-server=127.0.0.1:9*')

Run
Check 'nothing is downloaded when nothing changed' (-not ($events -like 'download*'))
Check 'a laptop set up before the update icon existed gets it on opening' ($links.ContainsKey('Update ER companion.lnk'))
Check 'opens before it checks for updates' ($events[0] -like 'open*' -and $events[1] -eq 'check')

Set-Content (Join-Path $server 'er-companion.html') 'er-companion.html 2'; Run
Check 'a new version replaces only the file that changed' ((Installed 'er-companion.html') -eq 'er-companion.html 2' -and @($events -like 'download*').Count -eq 1)

Publish 3; $damage = 'launcher.ps1'; Run
Check 'one damaged download leaves every old file in place' ((Installed 'er-companion.html') -eq 'er-companion.html 2' -and (Installed 'launcher.ps1') -eq 'launcher.ps1 1')
Check 'and the app still opened, with the problem written down' (($events -like 'open*') -and (Installed 'last-update-problem.txt') -like '*arrived damaged*')

$damage = ''; $offline = $true; Run
Check 'without internet the app still opens' (($events -like 'open*') -and -not ($events -like 'popup*'))

$offline = $false; Run
Check 'the next good update goes in and clears the problem' ((Installed 'er-companion.html') -eq 'er-companion.html 3' -and -not (Test-Path (Join-Path $dir 'last-update-problem.txt')))

Publish 4; Run update
Check 'the update icon installs the new version and names it' ((Installed 'er-companion.html') -eq 'er-companion.html 4' -and ($events -like 'popup*9.9.9 is ready*'))
Check 'and leaves the open window alone' (-not ($events -like 'open*'))

Run update
Check 'the update icon says when there is nothing new' (($events -like 'popup*already have the newest version*') -and -not ($events -like 'download*'))

$offline = $true; Publish 5; Run update
Check 'the update icon without internet says the app still works, and changes nothing' (($events -like 'popup*still works*') -and (Installed 'er-companion.html') -eq 'er-companion.html 4')
$offline = $false
Check 'no half-finished downloads are left behind' (-not (Get-ChildItem $dir -Directory -Filter 'new*'))

$bytes = [IO.File]::ReadAllBytes($launcher)
Check 'the launcher file is plain ASCII' (-not ($bytes | Where-Object { $_ -gt 127 }))

Remove-Item $root -Recurse -Force
if ($failed) { "$failed FAILED"; exit 1 } else { 'all passed' }
