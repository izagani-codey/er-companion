# ER companion launcher for Windows 10 and 11. Uses only what Windows already has.
# Install: run the one-line command in the README once. After that, two desktop icons run this file:
# "ER companion" opens the app, and "Update ER companion" runs it with the word update.
# Keep this file plain ASCII without a BOM, or Windows PowerShell 5.1 can misread it.
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'

    $repo = 'izagani-codey/er-companion'
    $files = 'er-companion.html', 'er-companion.ico', 'launcher.ps1'
    $dir = Join-Path $env:LOCALAPPDATA 'ERCompanion'
    $app = Join-Path $dir 'er-companion.html'
    $problem = Join-Path $dir 'last-update-problem.txt'

    function Get-Digest($path) { 'sha256:' + (Get-FileHash $path -Algorithm SHA256).Hash.ToLower() }

    # Downloads only what differs from the latest GitHub release, checks every file, then swaps them in together.
    # Returns the version, and whether anything was replaced.
    function Update-Files {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $release = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest" -TimeoutSec 15
        $new = Join-Path $dir "new-$PID" # one folder per run, so opening and updating at the same moment cannot collide
        New-Item $new -ItemType Directory -Force | Out-Null
        try {
            $ready = @(foreach ($name in $files) {
                $asset = $release.assets | Where-Object { $_.name -eq $name }
                if (-not $asset.digest) { throw "The release has no usable $name" }
                $have = Join-Path $dir $name
                if ((Test-Path $have) -and (Get-Digest $have) -eq $asset.digest) { continue }
                $download = Join-Path $new $name
                Invoke-WebRequest $asset.browser_download_url -OutFile $download -UseBasicParsing -TimeoutSec 60
                if ((Get-Digest $download) -ne $asset.digest) { throw "$name arrived damaged" }
                $name
            })
            foreach ($name in $ready) { Move-Item (Join-Path $new $name) (Join-Path $dir $name) -Force }
        } finally { Remove-Item $new -Recurse -Force -ErrorAction SilentlyContinue }
        @{ Version = $release.tag_name.TrimStart('v'); Changed = $ready.Count -gt 0 }
    }

    function Show-Message($text, $icon) { (New-Object -ComObject WScript.Shell).Popup($text, 0, 'ER companion', $icon) | Out-Null }

    # Patients live in the browser that saved them, so the first choice is remembered.
    function Get-Browser {
        $remembered = Join-Path $dir 'browser.txt'
        if (Test-Path $remembered) {
            $path = "$(Get-Content $remembered)".Trim()
            if ($path -and (Test-Path $path)) { return $path }
        }
        foreach ($exe in 'chrome.exe', 'msedge.exe') {
            foreach ($hive in 'HKCU:', 'HKLM:') {
                $key = Get-ItemProperty "$hive\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$exe" -ErrorAction SilentlyContinue
                $path = "$($key.'(default)')".Trim('"')
                if ($path -and (Test-Path $path)) { Set-Content $remembered $path; return $path }
            }
        }
        throw 'Neither Chrome nor Edge was found on this computer.'
    }

    # Its own profile keeps patients away from other pages. The dead proxy means this window can never reach the internet,
    # so the browser's own online spellcheck cannot send out what is typed either.
    function Open-App {
        $browser = Get-Browser
        $data = Join-Path $dir ('profile-' + [IO.Path]::GetFileNameWithoutExtension($browser))
        Start-Process $browser -ArgumentList "--app=$(([Uri]$app).AbsoluteUri)", "--user-data-dir=`"$data`"",
            '--no-first-run', '--no-default-browser-check', '--start-maximized', '--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>'
    }

    function Add-Shortcut($name, $powershell, $word) {
        $path = Join-Path ([Environment]::GetFolderPath('Desktop')) "$name.lnk"
        if (Test-Path $path) { return }
        $link = (New-Object -ComObject WScript.Shell).CreateShortcut($path)
        $link.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
        $link.Arguments = "-NoProfile -ExecutionPolicy Bypass $powershell-File `"$(Join-Path $dir 'launcher.ps1')`"$word"
        $link.IconLocation = Join-Path $dir 'er-companion.ico'
        $link.Save()
    }

    New-Item $dir -ItemType Directory -Force | Out-Null

    if ($args -contains 'update') {
        Write-Host 'Looking for a new version of ER companion...'
        try {
            $latest = Update-Files
            if ($latest.Changed) { Show-Message "Version $($latest.Version) is ready.`n`nCopy any note you still need, then close ER companion and open it again." 64 }
            else { Show-Message "You already have the newest version ($($latest.Version))." 64 }
        } catch { Show-Message "Could not update. The version you have still works.`n`nCheck the internet connection and try again.`n`n$_" 48 }
        return
    }

    try {
        $installed = Test-Path $app
        if (-not $installed) { Update-Files | Out-Null }
        Add-Shortcut 'ER companion' '-WindowStyle Hidden ' ''
        Add-Shortcut 'Update ER companion' '' ' update'
        Open-App
    } catch {
        Show-Message "ER companion could not open.`n`n$_" 16
        return
    }

    # The app is already open, so a slow or missing connection keeps nobody waiting. An update shows the next time the app is opened.
    if ($installed) {
        try { Update-Files | Out-Null; Remove-Item $problem -ErrorAction SilentlyContinue }
        catch { Set-Content $problem "$(Get-Date -Format s)  $_" }
    }
} @args
