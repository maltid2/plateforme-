@echo off
rem Relais temps reel pour Topologie reseau : double-cliquez sur ce fichier.
rem Tout le programme est dans ce fichier (partie PowerShell plus bas).
title Relais temps reel - Topologie reseau
chcp 65001 >nul
set "CARTO_ICI=%~dp0"
set "CARTO_BAT=%~f0"
echo Demarrage...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $c=[IO.File]::ReadAllText($env:CARTO_BAT,[Text.Encoding]::UTF8); $i=$c.IndexOf('#DEBUT'+'_POWERSHELL'); Invoke-Expression $c.Substring($i) } catch { Write-Host ''; Write-Host 'ERREUR :' $_.Exception.Message -ForegroundColor Red; Write-Host $_.InvocationInfo.PositionMessage -ForegroundColor Yellow; Write-Host ''; Read-Host 'Entree pour fermer' }"
if errorlevel 9009 (echo PowerShell introuvable sur ce PC. & pause)
exit /b

#DEBUT_POWERSHELL
# Relais temps réel pour Topologie réseau (lancé par « Relais temps reel.bat »).
#
# Ce qu'il fait, et seulement cela :
#   1. il LIT les compteurs de trafic des switchs du site, en SNMP (v3 conseillé),
#      toutes les 10 secondes : débit entrant / sortant, vitesse et état de chaque port ;
#   2. il sert l'outil Topologie réseau et ces mesures sur CE PC uniquement
#      (http://localhost:8787, adresse de bouclage 127.0.0.1 : rien n'est joignable depuis le réseau).
#
# Il n'écrit rien sur les switchs (lecture seule), n'enregistre aucun identifiant
# (ils restent en mémoire le temps de la session) et ne lit jamais les sauvegardes
# de configuration (dossier « Config Switch »). Fermer la fenêtre arrête tout.
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}

$Racine = if ($env:CARTO_ICI) { $env:CARTO_ICI.TrimEnd('\', '/') } else { (Get-Location).Path }
$Sites  = Join-Path $Racine 'Sites'
$VersionRelais = '1.1'

# Réponses enregistrées pour les essais automatiques (une par ligne) ; sinon, on demande à l'écran.
$script:Reponses = New-Object System.Collections.Queue
if ($env:RELAIS_REPONSES -and (Test-Path $env:RELAIS_REPONSES)) { Get-Content $env:RELAIS_REPONSES -Encoding UTF8 | ForEach-Object { $script:Reponses.Enqueue($_) } }
function Demander($question, [switch]$Secret) {
    if ($script:Reponses.Count) { return [string]$script:Reponses.Dequeue() }
    if ($Secret) {
        $s = Read-Host "  $question" -AsSecureString
        $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
        try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
    }
    return [string](Read-Host "  $question")
}
# ---------------- affichage commun : début (le même bloc dans les 4 scripts, un essai le vérifie) ----------------
function Titre($t) { Write-Host ''; Write-Host "  $t " -ForegroundColor White -NoNewline; Write-Host ('─' * [Math]::Max(4, 71 - $t.Length)) -ForegroundColor DarkGray }
function Etape($n, $total, $t) {
    Write-Host ''; Write-Host "  Étape $n$(if ($total) { "/$total" }) " -ForegroundColor Green -NoNewline
    Write-Host " $t " -ForegroundColor White -NoNewline; Write-Host ('─' * [Math]::Max(4, 60 - $t.Length)) -ForegroundColor DarkGray
}
function Fenetre($t) { try { $Host.UI.RawUI.WindowTitle = $t } catch {} }
function Banniere($nom, $version, $role) {
    Fenetre "$nom - Carto Réseau"
    Write-Host ''; Write-Host ('  ' + '═' * 74) -ForegroundColor DarkCyan
    Write-Host '   INEO' -ForegroundColor Green -NoNewline; Write-Host '  Carto Réseau' -ForegroundColor Gray
    Write-Host "   $nom" -ForegroundColor White -NoNewline; Write-Host "  version $version" -ForegroundColor DarkGray
    Note $role 'Gray' 3
    Write-Host ('  ' + '═' * 74) -ForegroundColor DarkCyan
}
function Choix($touche, $texte) { Write-Host ("  {0,8}" -f $touche) -ForegroundColor Green -NoNewline; Write-Host "   $texte" }
# Texte coupé proprement à la largeur d'une fenêtre de 80 colonnes, avec une marge à gauche.
function Note($texte, $couleur = 'Gray', $marge = 2) {
    $ligne = ''
    foreach ($mot in @("$texte" -replace ' ([:;!?»›])', "$([char]0xA0)`$1" -replace '« ', "«$([char]0xA0)" -split ' ')) {
        if ($ligne -and ($marge + $ligne.Length + 1 + $mot.Length) -gt 76) { Write-Host ((' ' * $marge) + $ligne) -ForegroundColor $couleur; $ligne = $mot }
        else { $ligne = if ($ligne) { "$ligne $mot" } else { $mot } }
    }
    if ($ligne) { Write-Host ((' ' * $marge) + $ligne) -ForegroundColor $couleur }
}
function Info($nom, $valeur, $couleur = 'White') { Write-Host ("  {0,-25}" -f $nom) -ForegroundColor DarkGray -NoNewline; Write-Host $valeur -ForegroundColor $couleur }
function Duree($s) { if ($s -lt 60) { "$([int]$s) s" } elseif ($s -lt 3600) { "{0} min {1:00} s" -f [Math]::Floor($s / 60), [Math]::Floor($s % 60) } else { "{0} h {1:00} min" -f [Math]::Floor($s / 3600), [Math]::Floor(($s % 3600) / 60) } }
# Une ligne par machine, réécrite sur place quand elle a répondu.
function Ligne($rang, $total, $qui, $etat, $suite, $couleur, [switch]$EnCours) {
    Write-Host ("`r  {0,7}  {1,-16} " -f "$rang/$total", $qui) -ForegroundColor Gray -NoNewline
    Write-Host ("{0,-9}" -f $etat) -ForegroundColor $couleur -NoNewline
    Write-Host ("{0,-41}" -f $suite) -NoNewline:$EnCours
}
# ---------------- affichage commun : fin ----------------

# ---------------------------------------------------------------------------
# SNMP (v2c et v3 USM : SHA ou SHA-256, AES-128), écrit ici sans module à
# installer. Ce code est aussi celui du relevé en tâche de fond (voir plus bas).
# ---------------------------------------------------------------------------
$CodeSnmp = @'
function Ber-Len([int]$n) {
    if ($n -lt 128) { return ,[byte[]]@($n) }
    $o = New-Object System.Collections.Generic.List[byte]
    while ($n -gt 0) { $o.Insert(0, [byte]($n -band 0xFF)); $n = $n -shr 8 }
    $o.Insert(0, [byte](0x80 -bor $o.Count))
    return ,$o.ToArray()
}
function Ber-Tlv([int]$tag, [byte[]]$val) {
    if ($null -eq $val) { $val = [byte[]]@() }
    $o = New-Object System.Collections.Generic.List[byte]
    $o.Add([byte]$tag); $o.AddRange([byte[]](Ber-Len $val.Length)); $o.AddRange($val)
    return ,$o.ToArray()
}
function Ber-Concat([object[]]$parts) {
    $o = New-Object System.Collections.Generic.List[byte]
    foreach ($p in $parts) { if ($p) { $o.AddRange([byte[]]$p) } }
    return ,$o.ToArray()
}
function Ber-Int([long]$v) {
    $o = New-Object System.Collections.Generic.List[byte]
    do { $o.Insert(0, [byte]($v -band 0xFF)); $v = $v -shr 8 } while (-not (($v -eq 0 -and $o[0] -lt 0x80) -or ($v -eq -1 -and $o[0] -ge 0x80)))
    return ,(Ber-Tlv 0x02 $o.ToArray())
}
function Ber-Oct([byte[]]$b) { return ,(Ber-Tlv 0x04 $b) }
function Ber-Seq([object[]]$parts, [int]$tag = 0x30) { return ,(Ber-Tlv $tag (Ber-Concat $parts)) }
function Ber-Oid([string]$oid) {
    $n = $oid.Trim('.').Split('.') | ForEach-Object { [long]$_ }
    $o = New-Object System.Collections.Generic.List[byte]
    $o.Add([byte](40 * $n[0] + $n[1]))
    for ($i = 2; $i -lt $n.Count; $i++) {
        $v = $n[$i]; $t = New-Object System.Collections.Generic.List[byte]
        $t.Insert(0, [byte]($v -band 0x7F)); $v = $v -shr 7
        while ($v -gt 0) { $t.Insert(0, [byte](0x80 -bor ($v -band 0x7F))); $v = $v -shr 7 }
        $o.AddRange($t)
    }
    return ,(Ber-Tlv 0x06 $o.ToArray())
}
# Lit un élément BER à la position $p : tag, valeur, position de fin.
function Ber-Lire([byte[]]$b, [int]$p) {
    $tag = $b[$p]; $p++
    $l = [int]$b[$p]; $p++
    if ($l -band 0x80) { $k = $l -band 0x7F; $l = 0; for ($i = 0; $i -lt $k; $i++) { $l = ($l -shl 8) -bor $b[$p]; $p++ } }
    $v = New-Object byte[] $l
    [Array]::Copy($b, $p, $v, 0, $l)
    return @{ Tag = [int]$tag; Val = $v; Fin = $p + $l; Debut = $p }
}
function Ber-Enfants([byte[]]$b) {
    $r = New-Object System.Collections.ArrayList; $p = 0
    while ($p -lt $b.Length) { $e = Ber-Lire $b $p; [void]$r.Add($e); $p = $e.Fin }
    return ,$r
}
function Ber-Entier([byte[]]$v) { [long]$x = 0; if ($v.Length -and $v[0] -ge 0x80) { $x = -1 }; foreach ($c in $v) { $x = ($x -shl 8) -bor $c }; return $x }
# Compteurs (jusqu'à 64 bits) en nombre à virgule : assez précis pour des octets (2^53), et sans dépassement.
function Ber-NonSigne([byte[]]$v) { [double]$x = 0; foreach ($c in $v) { $x = ($x * 256) + $c }; return $x }
function Ber-OidTexte([byte[]]$v) {
    $r = New-Object System.Collections.Generic.List[string]
    $r.Add([string][Math]::Floor($v[0] / 40)); $r.Add([string]($v[0] % 40))
    [long]$x = 0
    for ($i = 1; $i -lt $v.Length; $i++) { $x = ($x -shl 7) -bor ($v[$i] -band 0x7F); if (-not ($v[$i] -band 0x80)) { $r.Add([string]$x); $x = 0 } }
    return ($r -join '.')
}

function Octets([string]$t) { return ,[Text.Encoding]::UTF8.GetBytes($t) }
function Hacher($algo, [byte[]]$b) {
    $h = if ($algo -eq 'SHA256') { [Security.Cryptography.SHA256]::Create() } else { [Security.Cryptography.SHA1]::Create() }
    try { return ,$h.ComputeHash($b) } finally { $h.Dispose() }
}
# RFC 3414 A.2 : mot de passe → clé (1 Mo de mot de passe répété, haché), puis clé localisée au moteur SNMP du switch.
function Cle-Localisee($algo, [string]$motDePasse, [byte[]]$engineId) {
    $p = Octets $motDePasse
    $repete = [Text.Encoding]::UTF8.GetBytes($motDePasse * ([Math]::Ceiling(1048576 / $p.Length) + 1))
    $mo = New-Object byte[] 1048576; [Array]::Copy($repete, $mo, 1048576)
    $ku = Hacher $algo $mo
    return ,(Hacher $algo (Ber-Concat @($ku, $engineId, $ku)))
}
function Hmac($algo, [byte[]]$cle, [byte[]]$msg) {
    $h = if ($algo -eq 'SHA256') { New-Object Security.Cryptography.HMACSHA256 (,$cle) } else { New-Object Security.Cryptography.HMACSHA1 (,$cle) }
    try { return ,$h.ComputeHash($msg) } finally { $h.Dispose() }
}
# AES-128 en mode CFB-128 (RFC 3826), construit sur AES-ECB : identique sous Windows PowerShell 5.1 et PowerShell 7.
function Aes-Cfb([byte[]]$cle, [byte[]]$iv, [byte[]]$data, [bool]$chiffrer) {
    $aes = [Security.Cryptography.Aes]::Create(); $aes.Mode = 'ECB'; $aes.Padding = 'None'; $aes.Key = $cle[0..15]
    $enc = $aes.CreateEncryptor()
    try {
        $out = New-Object byte[] $data.Length; $reg = [byte[]]$iv.Clone(); $flux = New-Object byte[] 16
        for ($i = 0; $i -lt $data.Length; $i += 16) {
            [void]$enc.TransformBlock($reg, 0, 16, $flux, 0)
            $n = [Math]::Min(16, $data.Length - $i)
            for ($k = 0; $k -lt $n; $k++) { $out[$i + $k] = $data[$i + $k] -bxor $flux[$k] }
            if ($n -eq 16) { if ($chiffrer) { [Array]::Copy($out, $i, $reg, 0, 16) } else { [Array]::Copy($data, $i, $reg, 0, 16) } }
        }
        return ,$out
    } finally { $enc.Dispose(); $aes.Dispose() }
}
function Octets-Be([long]$v, [int]$n) { $o = New-Object byte[] $n; for ($i = $n - 1; $i -ge 0; $i--) { $o[$i] = [byte]($v -band 0xFF); $v = $v -shr 8 }; return ,$o }

# Une session SNMP vers un switch : $s = @{ Ip (« 10.0.0.1 », ou « 10.0.0.1:1161 » si l'agent n'écoute pas sur 161) ; Version (2|3) ; Community | Utilisateur, Auth (SHA|SHA256), MdpAuth, MdpChiffr }.
function Snmp-Echanger($s, [byte[]]$paquet) {
    $u = New-Object System.Net.Sockets.UdpClient
    try {
        $u.Client.ReceiveTimeout = 2000
        $fin = New-Object System.Net.IPEndPoint ([Net.IPAddress]::Any), 0
        for ($essai = 0; $essai -lt 2; $essai++) {
            $cible = $s.Ip.Split(':'); $portSnmp = if ($cible.Count -gt 1) { [int]$cible[1] } else { 161 }
            [void]$u.Send($paquet, $paquet.Length, $cible[0], $portSnmp)
            try { return ,$u.Receive([ref]$fin) } catch { if ($essai -eq 1) { throw "pas de réponse SNMP (UDP $portSnmp) : switch injoignable, SNMP non activé, community ou mot de passe de chiffrement incorrect" } }
        }
    } finally { $u.Close() }
}
function Pdu-Construire([int]$type, [int]$reqId, [int]$a, [int]$b, [string[]]$oids) {
    $vbs = @(); foreach ($o in $oids) { $vbs += ,(Ber-Seq @((Ber-Oid $o), [byte[]]@(0x05, 0x00))) }
    return ,(Ber-Seq @((Ber-Int $reqId), (Ber-Int $a), (Ber-Int $b), (Ber-Seq $vbs)) $type)
}
# Varbinds d'une réponse : liste de @{ Oid; Tag; Val }.
function Pdu-Lire([byte[]]$pdu) {
    $e = Ber-Enfants $pdu
    $err = Ber-Entier $e[1].Val
    $vbs = New-Object System.Collections.ArrayList
    foreach ($vb in (Ber-Enfants $e[3].Val)) {
        $x = Ber-Enfants $vb.Val
        [void]$vbs.Add(@{ Oid = (Ber-OidTexte $x[0].Val); Tag = $x[1].Tag; Val = $x[1].Val })
    }
    return @{ Erreur = $err; Varbinds = $vbs }
}
$script:Usm = @{
    '1.3.6.1.6.3.15.1.1.1.0' = 'niveau de sécurité refusé par le switch (authentification / chiffrement)'
    '1.3.6.1.6.3.15.1.1.2.0' = 'horloge SNMP désynchronisée'
    '1.3.6.1.6.3.15.1.1.3.0' = 'utilisateur SNMP inconnu du switch'
    '1.3.6.1.6.3.15.1.1.4.0' = 'identifiant de moteur SNMP inconnu'
    '1.3.6.1.6.3.15.1.1.5.0' = "mot de passe d'authentification ou protocole (SHA / SHA-256) incorrect"
    '1.3.6.1.6.3.15.1.1.6.0' = 'mot de passe de chiffrement incorrect (AES-128 attendu)'
}
# SNMPv3 : découverte du moteur du switch (identifiant, compteur de démarrages, horloge).
function V3-Decouvrir($s) {
    $glob = Ber-Seq @((Ber-Int (Get-Random -Maximum 2147483647)), (Ber-Int 65507), (Ber-Oct ([byte[]]@(0x04))), (Ber-Int 3))
    $sec = Ber-Oct (Ber-Seq @((Ber-Oct ([byte[]]@())), (Ber-Int 0), (Ber-Int 0), (Ber-Oct ([byte[]]@())), (Ber-Oct ([byte[]]@())), (Ber-Oct ([byte[]]@()))))
    $scoped = Ber-Seq @((Ber-Oct ([byte[]]@())), (Ber-Oct ([byte[]]@())), (Pdu-Construire 0xA0 (Get-Random -Maximum 2147483647) 0 0 @()))
    $rep = Snmp-Echanger $s (Ber-Seq @((Ber-Int 3), $glob, $sec, $scoped))
    [void](V3-Moteur $s $rep)
    if (-not $s.EngineId.Length) { throw "le switch ne donne pas son identifiant SNMPv3" }
    $s.Kauth = Cle-Localisee $s.Auth $s.MdpAuth $s.EngineId
    if ($s.MdpChiffr) { $s.Kpriv = Cle-Localisee $s.Auth $s.MdpChiffr $s.EngineId }
}
function V3-Moteur($s, [byte[]]$rep) {
    $m = Ber-Enfants (Ber-Lire $rep 0).Val
    $sp = Ber-Enfants (Ber-Lire $m[2].Val 0).Val
    $s.EngineId = [byte[]]$sp[0].Val
    $s.Boots = Ber-Entier $sp[1].Val
    $s.Temps = Ber-Entier $sp[2].Val
    $s.Horloge = [Diagnostics.Stopwatch]::StartNew()
    return @{ Message = $m; Securite = $sp }
}
function V3-Requete($s, [byte[]]$pdu, [int]$essai = 0) {
    if (-not $s.EngineId) { V3-Decouvrir $s }
    $boots = $s.Boots; $temps = $s.Temps + [int]$s.Horloge.Elapsed.TotalSeconds
    $lgAuth = if ($s.Auth -eq 'SHA256') { 24 } else { 12 }
    $prive = [bool]$s.MdpChiffr
    $scoped = Ber-Seq @((Ber-Oct $s.EngineId), (Ber-Oct ([byte[]]@())), $pdu)
    $sel = [byte[]]@()
    if ($prive) {
        $sel = New-Object byte[] 8; (New-Object Random).NextBytes($sel)
        $iv = Ber-Concat @((Octets-Be $boots 4), (Octets-Be $temps 4), $sel)
        $donnees = Ber-Oct (Aes-Cfb $s.Kpriv $iv $scoped $true)
    } else { $donnees = $scoped }
    $drapeaux = if ($prive) { 0x07 } else { 0x05 }
    $glob = Ber-Seq @((Ber-Int (Get-Random -Maximum 2147483647)), (Ber-Int 65507), (Ber-Oct ([byte[]]@($drapeaux))), (Ber-Int 3))
    $sec = Ber-Oct (Ber-Seq @((Ber-Oct $s.EngineId), (Ber-Int $boots), (Ber-Int $temps), (Ber-Oct (Octets $s.Utilisateur)), (Ber-Oct (New-Object byte[] $lgAuth)), (Ber-Oct $sel)))
    $msg = Ber-Seq @((Ber-Int 3), $glob, $sec, $donnees)
    # Signature : HMAC du message entier (zone de signature à zéro), tronqué, écrit à sa place.
    $sig = Hmac $s.Auth $s.Kauth $msg
    $motif = Ber-Concat @([byte[]]@(0x04, $lgAuth), (New-Object byte[] $lgAuth))
    for ($i = 0; $i -le $msg.Length - $motif.Length; $i++) {
        $ok = $true; for ($k = 0; $k -lt $motif.Length; $k++) { if ($msg[$i + $k] -ne $motif[$k]) { $ok = $false; break } }
        if ($ok) { [Array]::Copy($sig, 0, $msg, $i + 2, $lgAuth); break }
    }
    $rep = Snmp-Echanger $s $msg
    $m = Ber-Enfants (Ber-Lire $rep 0).Val
    $sp = Ber-Enfants (Ber-Lire $m[2].Val 0).Val
    if ($prive -and $m[3].Tag -eq 0x04) {
        $iv = Ber-Concat @((Octets-Be (Ber-Entier $sp[1].Val) 4), (Octets-Be (Ber-Entier $sp[2].Val) 4), $sp[5].Val)
        $clair = Aes-Cfb $s.Kpriv $iv $m[3].Val $false
        $sc = Ber-Enfants (Ber-Lire $clair 0).Val
    } else { $sc = Ber-Enfants $m[3].Val }
    $r = Pdu-Lire $sc[2].Val
    if ($sc[2].Tag -eq 0xA8) {
        $oid = if ($r.Varbinds.Count) { $r.Varbinds[0].Oid } else { '' }
        if ($oid -eq '1.3.6.1.6.3.15.1.1.2.0' -and $essai -eq 0) {
            $s.Boots = Ber-Entier $sp[1].Val; $s.Temps = Ber-Entier $sp[2].Val; $s.Horloge = [Diagnostics.Stopwatch]::StartNew()
            return (V3-Requete $s $pdu 1)
        }
        $msgErr = $script:Usm[$oid]; if (-not $msgErr) { $msgErr = "refus SNMPv3 ($oid)" }
        throw $msgErr
    }
    return $r
}
function Snmp-Requete($s, [int]$type, [int]$a, [int]$b, [string[]]$oids) {
    $pdu = Pdu-Construire $type (Get-Random -Maximum 2147483647) $a $b $oids
    if ($s.Version -eq 3) { return (V3-Requete $s $pdu) }
    $rep = Snmp-Echanger $s (Ber-Seq @((Ber-Int 1), (Ber-Oct (Octets $s.Community)), $pdu))
    $m = Ber-Enfants (Ber-Lire $rep 0).Val
    return (Pdu-Lire $m[2].Val)
}
# Parcourt plusieurs colonnes d'une table d'un coup (GetBulk) : @{ colonne = @{ index = varbind } }.
function Snmp-Colonnes($s, [string[]]$bases) {
    $res = @{}; $suivant = @{}; foreach ($c in $bases) { $res[$c] = @{}; $suivant[$c] = $c }
    $actives = [System.Collections.ArrayList]@($bases)
    for ($tour = 0; $tour -lt 60 -and $actives.Count; $tour++) {
        $r = Snmp-Requete $s 0xA5 0 16 @($actives | ForEach-Object { $suivant[$_] })
        $vb = $r.Varbinds; $n = $actives.Count; $fini = @{}
        for ($i = 0; $i -lt $vb.Count; $i++) {
            $c = $actives[$i % $n]
            if ($fini[$c]) { continue }
            $v = $vb[$i]
            if ($v.Tag -eq 0x82 -or -not $v.Oid.StartsWith("$c.")) { $fini[$c] = $true; continue }
            $res[$c][$v.Oid.Substring($c.Length + 1)] = $v; $suivant[$c] = $v.Oid
        }
        foreach ($c in @($actives)) { if ($fini[$c]) { $actives.Remove($c) } }
    }
    return $res
}
function Valeur($v) {
    if ($null -eq $v) { return $null }
    switch ($v.Tag) {
        0x04 { return [Text.Encoding]::UTF8.GetString($v.Val).Trim([char]0).Trim() }
        0x02 { return (Ber-Entier $v.Val) }
        { $_ -in 0x41, 0x42, 0x43, 0x46 } { return (Ber-NonSigne $v.Val) }
        default { return $null }
    }
}
$O = @{
    sysName = '1.3.6.1.2.1.1.5.0'
    ifDescr = '1.3.6.1.2.1.2.2.1.2'; ifOper = '1.3.6.1.2.1.2.2.1.8'; ifIn32 = '1.3.6.1.2.1.2.2.1.10'; ifOut32 = '1.3.6.1.2.1.2.2.1.16'
    ifName = '1.3.6.1.2.1.31.1.1.1.1'; ifIn = '1.3.6.1.2.1.31.1.1.1.6'; ifOut = '1.3.6.1.2.1.31.1.1.1.10'; ifVitesse = '1.3.6.1.2.1.31.1.1.1.15'; ifAlias = '1.3.6.1.2.1.31.1.1.1.18'
}
# Un relevé d'un switch : nom, et pour chaque port ses compteurs ; les débits viennent de l'écart avec le relevé précédent.
function Relever-Switch($s, $avant) {
    $t = [DateTime]::UtcNow
    if (-not $s.Fixe -or ($t - $s.FixeLe).TotalMinutes -gt 10) {
        # Noms, vitesses, descriptions : relus toutes les 10 minutes.
        $nom = Valeur ((Snmp-Requete $s 0xA0 0 0 @($O.sysName)).Varbinds[0])
        $f = Snmp-Colonnes $s @($O.ifName, $O.ifDescr, $O.ifAlias, $O.ifVitesse)
        $s.Fixe = @{ Nom = $nom; Cols = $f }; $s.FixeLe = $t
    }
    $d = Snmp-Colonnes $s @($O.ifOper, $O.ifIn, $O.ifOut)
    $bits = 64
    if (-not $d[$O.ifIn].Count) { $d2 = Snmp-Colonnes $s @($O.ifIn32, $O.ifOut32); $d[$O.ifIn] = $d2[$O.ifIn32]; $d[$O.ifOut] = $d2[$O.ifOut32]; $bits = 32 }
    $f = $s.Fixe.Cols
    $ports = New-Object System.Collections.ArrayList
    $compteurs = @{}
    foreach ($idx in $d[$O.ifOper].Keys) {
        $in = Valeur $d[$O.ifIn][$idx]; $out = Valeur $d[$O.ifOut][$idx]
        $compteurs[$idx] = @{ In = $in; Out = $out; T = $t }
        $p = [ordered]@{
            index = [int]$idx; nom = (Valeur $f[$O.ifName][$idx]); descr = (Valeur $f[$O.ifDescr][$idx]); alias = (Valeur $f[$O.ifAlias][$idx])
            haut = ((Valeur $d[$O.ifOper][$idx]) -eq 1); vitesse = (Valeur $f[$O.ifVitesse][$idx]); entree = $null; sortie = $null
        }
        $a = if ($avant) { $avant[$idx] } else { $null }
        if ($a -and $null -ne $in -and $null -ne $a.In) {
            $dt = ($t - $a.T).TotalSeconds
            if ($dt -gt 0) {
                $mod = [Math]::Pow(2, $bits)
                $di = [double]$in - [double]$a.In; if ($di -lt 0) { $di += $mod }
                $do = [double]$out - [double]$a.Out; if ($do -lt 0) { $do += $mod }
                $p.entree = [long]($di * 8 / $dt); $p.sortie = [long]($do * 8 / $dt)
            }
        }
        [void]$ports.Add($p)
    }
    return @{ Nom = $s.Fixe.Nom; Ports = $ports; Compteurs = $compteurs }
}
'@
Invoke-Expression $CodeSnmp

# ---------------------------------------------------------------------------
# 1. Le site et ses switchs
# ---------------------------------------------------------------------------
Banniere 'Relais temps réel' $VersionRelais 'Mesure le trafic des switchs en SNMP et l''affiche sur ce PC uniquement. Lecture seule.'
Etape 1 4 'Site'
$site = ''; $ips = @()
$liste = @(); if (Test-Path $Sites) { $liste = @(Get-ChildItem $Sites -Directory | Sort-Object Name) }
if ($liste.Count) {
    for ($i = 0; $i -lt $liste.Count; $i++) { Write-Host ("  {0,4}. {1}" -f ($i + 1), $liste[$i].Name) }
    $c = (Demander 'Numéro du site').Trim()
    if ($c -match '^\d+$' -and [int]$c -ge 1 -and [int]$c -le $liste.Count) { $site = $liste[[int]$c - 1].Name }
}
if ($site) {
    $f = Join-Path (Join-Path $Sites $site) 'switchs.txt'
    if (Test-Path $f) { $ips = @(Get-Content $f -Encoding UTF8 | ForEach-Object { $_.Trim() } | Where-Object { $_ -match '^\d{1,3}(\.\d{1,3}){3}(:\d+)?$' }) }
    Info 'Switchs du site' $ips.Count
} else { $site = (Demander 'Nom du site (pour la carte)').Trim() }
if (-not $ips.Count) {
    Note 'IP des switchs, séparées par des espaces ou des virgules :'
    $ips = @((Demander 'IP') -split '[\s,;]+' | Where-Object { $_ -match '^\d{1,3}(\.\d{1,3}){3}(:\d+)?$' })
}
if (-not $ips.Count) { throw 'aucune IP de switch.' }

# ---------------------------------------------------------------------------
# 2. Les identifiants SNMP (gardés en mémoire seulement)
# ---------------------------------------------------------------------------
Etape 2 4 'SNMP (lecture seule)'
Choix '3' 'SNMPv3, chiffré (conseillé, Entrée = 3)'
Choix '2' 'SNMPv2c : la community circule en clair sur le réseau'
$version = (Demander 'Version [3]').Trim(); if ($version -ne '2') { $version = '3' }
$modele = @{ Version = [int]$version }
if ($version -eq '3') {
    $modele.Utilisateur = (Demander 'Utilisateur SNMPv3').Trim()
    $a = (Demander 'Authentification : SHA ou SHA256 [SHA]').Trim().ToUpper() -replace '-', ''
    $modele.Auth = if ($a -eq 'SHA256') { 'SHA256' } else { 'SHA' }
    $modele.MdpAuth = Demander "Mot de passe d'authentification" -Secret
    $modele.MdpChiffr = Demander 'Mot de passe de chiffrement AES-128 (Entrée : sans chiffrement)' -Secret
    if ($modele.MdpAuth.Length -lt 8) { throw "mot de passe d'authentification trop court (8 caractères au moins pour SNMPv3)." }
} else {
    Note 'Attention : en SNMPv2c, la community circule en clair. À réserver à un réseau isolé.' 'Yellow'
    $modele.Community = Demander 'Community (lecture seule)' -Secret
}
$intervalle = 10; $r = (Demander 'Relevé toutes les N secondes [10]').Trim(); if ($r -match '^\d+$' -and [int]$r -ge 5) { $intervalle = [int]$r }
$port = 8787; $r = (Demander 'Port local de la page [8787]').Trim(); if ($r -match '^\d+$' -and [int]$r -ge 1024 -and [int]$r -le 65535) { $port = [int]$r }

# ---------------------------------------------------------------------------
# 3. Premier essai de chaque switch
# ---------------------------------------------------------------------------
Etape 3 4 'Essai des switchs'
$rang = 0
foreach ($ip in $ips) {
    $rang++
    $s = @{}; foreach ($k in $modele.Keys) { $s[$k] = $modele[$k] }; $s.Ip = $ip
    try {
        $nom = Valeur ((Snmp-Requete $s 0xA0 0 0 @($O.sysName)).Varbinds[0])
        Ligne $rang $ips.Count $ip 'OK' $nom 'Green'
    } catch { Ligne $rang $ips.Count $ip 'ÉCHEC' '' 'Red'; Note $_.Exception.Message 'Yellow' 28 }
}

# ---------------------------------------------------------------------------
# 4. Relevés en tâche de fond
# ---------------------------------------------------------------------------
$Etat = [hashtable]::Synchronized(@{ Switchs = @{}; Tours = 0; Fin = $false })
$rs = [runspacefactory]::CreateRunspace(); $rs.Open()
$rs.SessionStateProxy.SetVariable('Etat', $Etat)
$rs.SessionStateProxy.SetVariable('Ips', $ips)
$rs.SessionStateProxy.SetVariable('Modele', $modele)
$rs.SessionStateProxy.SetVariable('Intervalle', $intervalle)
$rs.SessionStateProxy.SetVariable('CodeSnmp', $CodeSnmp)
$ps = [powershell]::Create(); $ps.Runspace = $rs
[void]$ps.AddScript({
    $ErrorActionPreference = 'Stop'
    Invoke-Expression $CodeSnmp
    $sessions = @{}; $avant = @{}
    foreach ($ip in $Ips) { $s = @{}; foreach ($k in $Modele.Keys) { $s[$k] = $Modele[$k] }; $s.Ip = $ip; $sessions[$ip] = $s }
    while (-not $Etat.Fin) {
        $debut = [DateTime]::UtcNow
        foreach ($ip in $Ips) {
            if ($Etat.Fin) { break }
            try {
                $r = Relever-Switch $sessions[$ip] $avant[$ip]
                $avant[$ip] = $r.Compteurs
                $Etat.Switchs[$ip] = [ordered]@{ ip = $ip; nom = $r.Nom; joignable = $true; erreur = ''; date = [DateTime]::UtcNow.ToString('o'); ports = @($r.Ports) }
            } catch {
                $sessions[$ip].EngineId = $null; $sessions[$ip].Fixe = $null
                $Etat.Switchs[$ip] = [ordered]@{ ip = $ip; nom = ''; joignable = $false; erreur = $_.Exception.Message; date = [DateTime]::UtcNow.ToString('o'); ports = @() }
            }
        }
        $Etat.Tours++
        $reste = $Intervalle - ([DateTime]::UtcNow - $debut).TotalSeconds
        while ($reste -gt 0 -and -not $Etat.Fin) { Start-Sleep -Milliseconds 200; $reste -= 0.2 }
    }
})
$tache = $ps.BeginInvoke()

# ---------------------------------------------------------------------------
# 5. La page, sur ce PC uniquement (127.0.0.1)
# ---------------------------------------------------------------------------
$outil = Get-ChildItem $Racine -Filter 'topologie-reseau-v*.html' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $outil) { $Etat.Fin = $true; throw "mettez le fichier de l'outil (topologie-reseau-v….html) dans le même dossier que ce relais." }
$page = [IO.File]::ReadAllText($outil.FullName, [Text.Encoding]::UTF8)
# Le fichier livré interdit toute connexion ; servi par le relais, il peut lire les mesures de CE relais, et rien d'autre.
$page = $page.Replace("connect-src 'none'", "connect-src 'self'")
$pageOctets = [Text.Encoding]::UTF8.GetBytes($page)

# Les relevés du site (pour ouvrir la carte toute seule) : jamais les sauvegardes de configuration.
function Releves-Json {
    $dossier = Join-Path $Sites $site
    $fichiers = New-Object System.Collections.ArrayList
    if ($site -and (Test-Path $dossier)) {
        foreach ($f in (Get-ChildItem $dossier -Recurse -File)) {
            $rel = $f.FullName.Substring($Racine.Length + 1).Replace('\', '/')
            if ($rel -match '(^|/)config switch/' -or $f.Name -match ' - \d{4}-\d\d-\d\d \d{4}\.txt$') { continue }
            if ($f.Extension -notmatch '^\.(txt|log|json|csv|xlsx)$' -or $f.Length -gt 5MB) { continue }
            [void]$fichiers.Add([ordered]@{ chemin = $rel; nom = $f.Name; b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName)) })
        }
    }
    return (ConvertTo-Json -InputObject ([ordered]@{ site = $site; fichiers = @($fichiers) }) -Depth 4 -Compress)
}
function Etat-Json {
    $sw = @($ips | ForEach-Object { $Etat.Switchs[$_] } | Where-Object { $_ })
    return (ConvertTo-Json -InputObject ([ordered]@{ outil = 'relais-temps-reel'; version = 1; site = $site; intervalle = $intervalle; date = [DateTime]::UtcNow.ToString('o'); tours = $Etat.Tours; switchs = $sw }) -Depth 6 -Compress)
}
function Repondre($client, [int]$code, [string]$type, [byte[]]$corps) {
    $texte = @{ 200 = 'OK'; 403 = 'Forbidden'; 404 = 'Not Found'; 405 = 'Method Not Allowed' }[$code]
    $entete = "HTTP/1.1 $code $texte`r`nContent-Type: $type`r`nContent-Length: $($corps.Length)`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`nReferrer-Policy: no-referrer`r`nX-Frame-Options: DENY`r`nConnection: close`r`n`r`n"
    $flux = $client.GetStream()
    $e = [Text.Encoding]::ASCII.GetBytes($entete)
    $flux.Write($e, 0, $e.Length); $flux.Write($corps, 0, $corps.Length); $flux.Flush()
}
$ecoute = New-Object System.Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), $port
$ecoute.Start()
$adresse = "http://localhost:$port/"
Etape 4 4 'En marche'
Info 'Page à ouvrir sur ce PC' $adresse 'Green'
Note 'Elle n''est pas joignable depuis le réseau. Fermez cette fenêtre pour tout arrêter.'
Write-Host ''
if (-not $env:RELAIS_REPONSES) { try { Start-Process $adresse } catch {} }
$hotes = @("localhost:$port", "127.0.0.1:$port")
$dernier = -1
try {
    while ($true) {
        if (-not $ecoute.Pending()) {
            Start-Sleep -Milliseconds 50
            if ($Etat.Tours -ne $dernier) {
                $dernier = $Etat.Tours
                $ok = @($ips | Where-Object { $Etat.Switchs[$_] -and $Etat.Switchs[$_].joignable }).Count
                if ($dernier -gt 0) { Write-Host ("  {0:HH:mm:ss}  relevé {1} : {2}/{3} switch(s) répondent" -f (Get-Date), $dernier, $ok, $ips.Count) }
            }
            if ($tache.IsCompleted) { $ps.EndInvoke($tache); throw 'le relevé en tâche de fond s''est arrêté.' }
            continue
        }
        $client = $ecoute.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 2000
            $lecteur = New-Object IO.StreamReader($client.GetStream(), [Text.Encoding]::ASCII)
            $ligne = $lecteur.ReadLine(); $hote = ''
            while ($true) { $h = $lecteur.ReadLine(); if ([string]::IsNullOrEmpty($h)) { break }; if ($h -match '^Host:\s*(.+)$') { $hote = $Matches[1].Trim().ToLower() } }
            $m = [regex]::Match([string]$ligne, '^(\w+) (\S+) HTTP/')
            # Seulement ce PC, sous son propre nom : une page d'un autre site ne peut pas lire les mesures (rebinding DNS).
            if (-not $m.Success -or $hotes -notcontains $hote) { Repondre $client 403 'text/plain; charset=utf-8' (Octets 'Interdit') }
            elseif ($m.Groups[1].Value -ne 'GET') { Repondre $client 405 'text/plain; charset=utf-8' (Octets 'Lecture seule') }
            else {
                switch ($m.Groups[2].Value.Split('?')[0]) {
                    '/' { Repondre $client 200 'text/html; charset=utf-8' $pageOctets }
                    '/etat.json' { Repondre $client 200 'application/json; charset=utf-8' (Octets (Etat-Json)) }
                    '/releves.json' { Repondre $client 200 'application/json; charset=utf-8' (Octets (Releves-Json)) }
                    default { Repondre $client 404 'text/plain; charset=utf-8' (Octets 'Introuvable') }
                }
            }
        } catch { } finally { $client.Close() }
    }
} finally {
    $Etat.Fin = $true; $ecoute.Stop()
    try { $ps.Stop(); $ps.Dispose(); $rs.Close() } catch {}
}
