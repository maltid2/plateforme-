# Clavier simulé : chaque question reçoit la réponse suivante de $Reponses (séparées par des « | »).
$clavier = New-Object Collections.Queue
foreach ($r in $Reponses -split '\|') { $clavier.Enqueue($r) }
function Read-Host { param($question, [switch]$AsSecureString)
    $r = if ($clavier.Count) { [string]$clavier.Dequeue() } else { '' }
    if (-not $AsSecureString) { Write-Host "$question : $r"; return $r }
    Write-Host "$question : ****"
    $s = New-Object Security.SecureString; foreach ($c in $r.ToCharArray()) { $s.AppendChar($c) }; return $s
}
