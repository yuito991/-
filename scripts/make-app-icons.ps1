# Export the official channel image at the PWA and Android launcher sizes.
param([Parameter(Mandatory)][string]$Source)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$avatar = [System.Drawing.Bitmap]::new((Resolve-Path -LiteralPath $Source).Path)
$edge = [int]($avatar.Width * 0.02)
$crop = $avatar.Width - 2 * $edge
$background = $avatar.GetPixel($edge, $edge)

function Export-Icon($File, [int]$Size, [double]$Scale) {
    $image = [System.Drawing.Bitmap]::new($Size, $Size)
    $graphics = [System.Drawing.Graphics]::FromImage($image)
    try {
        $graphics.Clear($background)
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $inset = [int]($Size * (1 - $Scale) / 2)
        $artSize = $Size - 2 * $inset
        $destination = [System.Drawing.Rectangle]::new($inset, $inset, $artSize, $artSize)
        $graphics.DrawImage($avatar, $destination, $edge, $edge, $crop, $crop, [System.Drawing.GraphicsUnit]::Pixel)
        $image.Save((Join-Path $root $File), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $graphics.Dispose()
        $image.Dispose()
    }
}

try {
    if ($avatar.Width -ne $avatar.Height) { throw 'The channel image must be square.' }
    Export-Icon 'icons/app-192.png' 192 1
    Export-Icon 'icons/app-512.png' 512 1
    Export-Icon 'icons/app-maskable-512.png' 512 0.74
    Export-Icon 'android/app/src/main/res/drawable-nodpi/app_icon.png' 432 0.57
} finally {
    $avatar.Dispose()
}
