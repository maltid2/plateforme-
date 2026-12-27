# Lance « Relever les switchs.bat » avec le faux plink (plink-simule.mjs), sans switch ni registre Windows.
#   -Script    le .bat à essayer
#   -Reponses  ce que l'on taperait au clavier, séparé par des « | »
param([string]$Script, [string]$Reponses = '')
. (Join-Path $PSScriptRoot 'clavier.ps1')

# Le vrai script tourne tel quel, sauf le registre de PuTTY (absent ici) et les attentes, raccourcies.
$texte = [IO.File]::ReadAllText($Script, [Text.Encoding]::UTF8)
$texte = $texte.Substring($texte.IndexOf('#DEBUT' + '_POWERSHELL')) -replace '(?m)^(New-Item -Path|Set-ItemProperty -Path) \$cle .*$', '' `
    -replace 'AttenteLldp = \d+', 'AttenteLldp = 1' -replace 'ms_calme -ge 400\)', 'ms_calme -ge 60)' -replace 'lecture\.Wait\(150\)', 'lecture.Wait(30)'
Invoke-Expression $texte
