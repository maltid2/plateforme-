# Relit la partie PowerShell d'un ou plusieurs .bat, sans la lancer.
foreach ($f in $args) {
    $c = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8); $e = $null
    [void][Management.Automation.Language.Parser]::ParseInput($c.Substring($c.IndexOf('#DEBUT' + '_POWERSHELL')), [ref]$null, [ref]$e)
    foreach ($x in $e) { "$([IO.Path]::GetFileName($f)) ligne $($x.Extent.StartLineNumber) : $($x.Message)" }
}
