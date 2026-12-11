param([switch]$SoloPrueba)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Utf8 = New-Object System.Text.UTF8Encoding($false)
$Invariant = [Globalization.CultureInfo]::InvariantCulture

function Read-Metrics {
    $d = [ordered]@{version=1}
    try {
        $loads = @(Get-CimInstance Win32_Processor -Property LoadPercentage -OperationTimeoutSec 3 |
            Where-Object { $null -ne $_.LoadPercentage })
        if ($loads.Count) { $d.cpu_pct = [Math]::Round(($loads | Measure-Object LoadPercentage -Average).Average, 1) }
    } catch {}
    try {
        $os = Get-CimInstance Win32_OperatingSystem -Property TotalVisibleMemorySize,FreePhysicalMemory,SystemDrive -OperationTimeoutSec 3
        if ($os.TotalVisibleMemorySize -gt 0 -and $null -ne $os.FreePhysicalMemory) {
            $d.ram_total_gib = [Math]::Round(([double]$os.TotalVisibleMemorySize / 1048576), 2)
            $d.ram_used_gib = [Math]::Round((([double]$os.TotalVisibleMemorySize - [double]$os.FreePhysicalMemory) / 1048576), 2)
        }
        $drive = [string]$os.SystemDrive
        if ($drive -match '^[A-Z]:$') {
            $d.drive = $drive
            $disk = Get-CimInstance Win32_LogicalDisk -Filter ("DeviceID='{0}'" -f $drive) -Property Size,FreeSpace -OperationTimeoutSec 3
            if ($disk.Size -gt 0 -and $null -ne $disk.FreeSpace) { $d.disk_pct = [Math]::Round((1 - [double]$disk.FreeSpace / [double]$disk.Size)*100, 1) }
            try {
                $physical = @(Get-Partition -DriveLetter ($drive[0]) -ErrorAction Stop | Get-Disk -ErrorAction Stop)
                if ($physical.Count -eq 1) {
                    $h = [string]$physical[0].HealthStatus
                    if ($h -in @('Healthy','Warning','Unhealthy')) { $d.disk_health = $h.ToLowerInvariant() }
                }
            } catch {}
        }
    } catch {}
    try {
        $nv = Get-Command nvidia-smi.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        $nvidia = if ($nv) {
            $nv.Path
        } else {
            @((Join-Path $env:SystemRoot 'System32\nvidia-smi.exe'),
              (Join-Path $env:ProgramFiles 'NVIDIA Corporation\NVSMI\nvidia-smi.exe')) |
                Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
        }
        if (!$nvidia) { throw 'No se encontro nvidia-smi.exe.' }
        # Direct process with separate streams: PowerShell 5.1 may treat native stderr as an error.
        $start = New-Object System.Diagnostics.ProcessStartInfo
        $start.FileName = $nvidia
        $start.Arguments = '--query-gpu=name,utilization.gpu,temperature.gpu --format=csv,noheader,nounits'
        $start.UseShellExecute = $false
        $start.CreateNoWindow = $true
        $start.RedirectStandardOutput = $true
        $start.RedirectStandardError = $true
        $probe = [System.Diagnostics.Process]::Start($start)
        try {
            $out = $probe.StandardOutput.ReadToEndAsync()
            $err = $probe.StandardError.ReadToEndAsync()
            if (!$probe.WaitForExit(4500)) {
                try { $probe.Kill() } catch {}
                throw 'nvidia-smi tardo demasiado.'
            }
            if ($probe.ExitCode -ne 0) { throw ('nvidia-smi termino con codigo ' + $probe.ExitCode) }
            $raw = $out.GetAwaiter().GetResult()
        } finally { $probe.Dispose() }
        $line = ($raw -split '\r?\n' | Where-Object { $_ -match ',' } | Select-Object -First 1)
        if ($line -notmatch '^\s*(.+),\s*([0-9]+|N/A|\[Not Supported\]),\s*(-?[0-9]+|N/A|\[Not Supported\])\s*$') {
            throw 'nvidia-smi no devolvio el formato esperado.'
        }
        $name = $Matches[1].Trim().Trim('"')
        $load = $Matches[2]
        $temp = $Matches[3]
        if ($name) { $d.gpu_name = $name.Substring(0,[Math]::Min($name.Length,72)) }
        if ($load -match '^[0-9]+$' -and [int]$load -le 100) { $d.gpu_pct = [int]$load }
        if ($temp -match '^-?[0-9]+$' -and [int]$temp -ge -30 -and [int]$temp -le 150) { $d.gpu_c = [int]$temp }
    } catch {
        if ($SoloPrueba) { Write-Warning ('NVIDIA: ' + $_.Exception.Message) }
    }
    try {
        # This namespace is only present when the optional monitor is already running.
        $sensor = Get-CimInstance -Namespace 'root\LibreHardwareMonitor' -ClassName Sensor -OperationTimeoutSec 2 |
            Where-Object { $_.SensorType -eq 'Temperature' -and $_.Identifier -match '^/(intelcpu|amdcpu)/' -and $_.Name -match '(CPU Package|Tctl/Tdie|CPU Die)' } |
            Where-Object { $null -ne $_.Value -and $_.Value -ge -30 -and $_.Value -le 150 } |
            Select-Object -First 1
        if ($null -ne $sensor) { $d.cpu_c = [Math]::Round([double]$sensor.Value, 1) }
    } catch {}
    return $d
}

if ($SoloPrueba) {
    Read-Metrics | ConvertTo-Json -Compress
    return
}
$address = Read-Host 'Direccion local de SmartPanel, con puerto (ej. http://192.168.1.10:8765)'
try { $base = [uri]$address } catch { throw 'Direccion no valida.' }
if (!$base.IsAbsoluteUri -or $base.Scheme -notin @('http','https') -or $base.AbsolutePath -ne '/' -or $base.UserInfo -or $base.Query -or $base.Fragment) {
    throw 'Usa la raiz local de SmartPanel con el puerto, sin rutas ni credenciales.'
}
$ip = $null
if (![Net.IPAddress]::TryParse($base.DnsSafeHost, [ref]$ip) -or $ip.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork) {
    throw 'Usa la IPv4 local o de Tailscale que muestra la Orange Pi.'
}
$b = $ip.GetAddressBytes()
if (!($b[0] -eq 10 -or ($b[0] -eq 192 -and $b[1] -eq 168) -or ($b[0] -eq 172 -and $b[1] -ge 16 -and $b[1] -le 31) -or ($b[0] -eq 100 -and $b[1] -ge 64 -and $b[1] -le 127))) {
    throw 'Por seguridad se acepta solo una direccion local o de Tailscale.'
}
$hidden = Read-Host 'Clave del agente Windows (no es el codigo del panel)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($hidden)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $hidden.Dispose() }
if ($key -cnotmatch '^[a-f0-9]{64}$') { throw 'La clave no tiene el formato esperado.' }
$signer = New-Object System.Security.Cryptography.HMACSHA256
$signer.Key = $Utf8.GetBytes($key)
Remove-Variable key
$uri = [uri]::new($base,'/api/pc/telemetry')
Write-Host 'Enviando solo lecturas. Ctrl+C para detener.'
try {
    while ($true) {
        try {
            $metrics = Read-Metrics
            $body = $metrics | ConvertTo-Json -Compress
            $stamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds().ToString($Invariant)
            $mac = [BitConverter]::ToString($signer.ComputeHash($Utf8.GetBytes($stamp + "`n" + $body))).Replace('-','').ToLowerInvariant()
            $headers=@{'X-SmartPanel-Time'=$stamp;'X-SmartPanel-Signature'=$mac}
            $null = Invoke-RestMethod -Uri $uri -Method Post -ContentType 'application/json; charset=utf-8' -Headers $headers -Body ($Utf8.GetBytes($body)) -TimeoutSec 8 -MaximumRedirection 0
            Write-Host ("LISTO-OK: muestra enviada (" + (Get-Date -Format 'HH:mm:ss') + ")")
        } catch {
            $response = $_.Exception.Response
            $code = if ($response) { [int]$response.StatusCode } else { 0 }
            $note = switch ($code) {
                401 { 'Revisa la clave y la hora de ambos equipos.' }
                403 { 'La Orange Pi no admite solicitudes desde esta red.' }
                422 { 'El PC no entrego una muestra valida.' }
                503 { 'La Orange Pi no tiene habilitado el agente Windows.' }
                default { 'No se pudo enviar. Revisa que SmartPanel abra en esa direccion.' }
            }
            Write-Warning $note
        }
        Start-Sleep -Seconds 15
    }
} finally { $signer.Dispose() }
