# ER companion launcher for Windows 10 and 11. Uses only what Windows already has.
# Install: run the one-line command in the README once. After that, the desktop icon runs this file.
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
    function Update-Files {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $release = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest" -TimeoutSec 15
        $new = Join-Path $dir 'new'
        New-Item $new -ItemType Directory -Force | Out-Null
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
    }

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

    function Add-Shortcut {
        $link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'ER companion.lnk'))
        $link.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
        $link.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $dir 'launcher.ps1')`""
        $link.IconLocation = Join-Path $dir 'er-companion.ico'
        $link.WindowStyle = 7
        $link.Save()
    }

    try {
        New-Item $dir -ItemType Directory -Force | Out-Null
        $installed = Test-Path $app
        if (-not $installed) { Update-Files; Add-Shortcut }
        Open-App
    } catch {
        (New-Object -ComObject WScript.Shell).Popup("ER companion could not open.`n`n$_", 0, 'ER companion', 16) | Out-Null
        return
    }

    # The app is already open, so a slow or missing connection never keeps her waiting. An update shows the next time she opens it.
    if ($installed) {
        try { Update-Files; Remove-Item $problem -ErrorAction SilentlyContinue }
        catch { Set-Content $problem "$(Get-Date -Format s)  $_" }
    }
}
