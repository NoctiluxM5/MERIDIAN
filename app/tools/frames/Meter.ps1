# Optional console for users who want to grant collection rights to the frame meter separately.
$ErrorActionPreference = 'Stop'
try {
    Add-Type -LiteralPath (Join-Path $PSScriptRoot 'FrameReader.cs')
    $result = [MeridianFrames]::Run(0, $true)
    exit $result
} catch {
    Write-Host "FPS source is unavailable on this machine."
    Write-Host $_.Exception.Message
    exit 1
}
