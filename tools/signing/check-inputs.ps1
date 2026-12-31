[CmdletBinding()]
param([Parameter(Mandatory)][string]$Root)
$ErrorActionPreference = 'Stop'
$receipt = Get-Content -LiteralPath (Join-Path $Root 'receipt.json') -Raw | ConvertFrom-Json
$dir = Join-Path $Root 'inputs'
$names = 'meridian/MERIDIAN.exe','performance/MERIDIAN.exe','shared/SensorBridge.exe'
if ($receipt.mode -ne 'unsigned-rehearsal' -or $receipt.product -ne 'MERIDIAN' -or
    @(Get-ChildItem -LiteralPath $dir -File -Recurse -Force).Count -ne 3 -or
    @($receipt.files.PSObject.Properties).Count -ne 3) { throw 'Unexpected signing inputs' }
foreach ($name in $names) {
    $path = Join-Path $dir $name
    $v = [Diagnostics.FileVersionInfo]::GetVersionInfo($path)
    if ($v.ProductName -cne 'MERIDIAN' -or $v.ProductVersion -cne $receipt.version -or
        $v.OriginalFilename -cne [IO.Path]::GetFileName($name) -or
        (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash -ne $receipt.files.$name -or
        (Get-AuthenticodeSignature -LiteralPath $path).Status -ne 'NotSigned') {
        throw "Unexpected PE metadata, digest or signature for $name"
    }
    Write-Host "Unsigned input verified  $name  $($v.ProductName) $($v.ProductVersion)"
}
