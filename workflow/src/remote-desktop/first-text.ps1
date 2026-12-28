# Draws rotated text once, as the title of a chart's axis is drawn. Windows renders a letter of the
# first such text on a fresh machine a little differently from then on, in whatever app draws it.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$text = -join [char[]](33..126)
$bitmap = New-Object System.Drawing.Bitmap 1200, 1200
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.Clear([System.Drawing.Color]::White)
$graphics.TextRenderingHint = 'ClearTypeGridFit'
# The sizes a chart and a Windows Forms control have when an app sets none.
foreach ($size in 8, 8.25) {
    foreach ($style in 'Regular', 'Bold') {
        $font = New-Object System.Drawing.Font 'Microsoft Sans Serif', $size, $style
        foreach ($angle in -90, 90) {
            $graphics.ResetTransform()
            $graphics.TranslateTransform(600, 600)
            $graphics.RotateTransform($angle)
            $graphics.DrawString($text, $font, [System.Drawing.Brushes]::Black, -590, 0)
        }
        $font.Dispose()
    }
}
$graphics.Dispose()
$bitmap.Dispose()
