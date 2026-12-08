Add-Type -AssemblyName System.Drawing
$img = New-Object System.Drawing.Bitmap(1200, 630)
$g = [System.Drawing.Graphics]::FromImage($img)
$g.Clear([System.Drawing.Color]::FromArgb(5,7,13))
$font1 = New-Object System.Drawing.Font('Arial', 48, [System.Drawing.FontStyle]::Bold)
$font2 = New-Object System.Drawing.Font('Arial', 28)
$font3 = New-Object System.Drawing.Font('Arial', 20)
$font4 = New-Object System.Drawing.Font('Arial', 24)
$brush1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(232,236,246))
$brush2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(124,108,255))
$brush3 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(139,147,168))
$brush4 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(34,211,238))
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Center
$sf.LineAlignment = [System.Drawing.StringAlignment]::Center
$rect = New-Object System.Drawing.Rectangle(0, 150, 1200, 100)
$g.DrawString('◆ chelmooz.os', $font1, $brush1, $rect, $sf)
$rect.Y = 260
$g.DrawString('AI Engineering · Local AI Infrastructure', $font2, $brush2, $rect, $sf)
$rect.Y = 330
$g.DrawString('Cybersecurite - Developpement Agentique - AI Engineering', $font3, $brush3, $rect, $sf)
$rect.Y = 450
$g.DrawString('chelmooz.github.io', $font4, $brush4, $rect, $sf)
$img.Save('C:\Users\sangoku\Documents\PORTFOLIO\OPENCODE\og-image.png', [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$img.Dispose()
Write-Host 'og-image.png created'