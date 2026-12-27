@echo off
rem Inventaire de ce PC pour Topologie reseau : double-cliquez sur ce fichier.
rem Tout le programme est dans ce fichier (partie PowerShell plus bas).
title Inventaire du PC - Topologie reseau
chcp 65001 >nul
set "CARTO_ICI=%~dp0"
set "CARTO_BAT=%~f0"
echo Demarrage...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $c=[IO.File]::ReadAllText($env:CARTO_BAT,[Text.Encoding]::UTF8); $i=$c.IndexOf('#DEBUT'+'_POWERSHELL'); Invoke-Expression $c.Substring($i) } catch { Write-Host ''; Write-Host 'ERREUR :' $_.Exception.Message -ForegroundColor Red; Write-Host $_.InvocationInfo.PositionMessage -ForegroundColor Yellow; Write-Host ''; Read-Host 'Entree pour fermer' }"
if errorlevel 9009 (echo PowerShell introuvable sur ce PC. & pause)
exit /b

#DEBUT_POWERSHELL
# Inventaire de CE PC pour Topologie réseau (lancé par « Inventaire du PC.bat »).
# À lancer sur chaque serveur, archiveur ou poste du site.
#
# Ce qu'il fait, et seulement cela :
#   1. il LIT la fiche de ce PC : nom, modèle, numéro de série, Windows, processeur,
#      mémoire, disques, cartes réseau (IP, MAC, vitesse), réglage de l'heure, et
#      l'état des services Genetec / Milestone ;
#   2. il écrit UN fichier : « Sites › votre site › Inventaire PC › Inventaire PC - NOM.json ».
#
# Il ne change aucun réglage, n'installe rien, ne se connecte à rien et n'envoie rien.
# Il ne lit ni mots de passe, ni comptes, ni clés de licence, ni fichiers personnels.
# Sans droits administrateur, il marche aussi (la santé des disques peut manquer).
# Écrit pour PowerShell 2 et plus : il tourne sur les anciens Windows (7, 2008 R2).
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}

$Racine = if ($env:CARTO_ICI) { $env:CARTO_ICI.TrimEnd('\', '/') } else { (Get-Location).Path }
$Sites  = Join-Path $Racine 'Sites'
$Version = '1.0'
$Inv = [Globalization.CultureInfo]::InvariantCulture

function Titre($t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }
# Une classe Windows (WMI), ou rien si elle n'existe pas ou si l'accès est refusé.
function Lire([string]$classe, [string]$espace = 'root\cimv2') { try { @(Get-WmiObject -Class $classe -Namespace $espace -ErrorAction Stop) } catch { @() } }
function Texte($v) { ([string]$v -replace '\s+', ' ').Trim() }
function Go($octets) { [Math]::Round([double]$octets / 1e9, 1) }
# « 20261224081500.000000+060 » → « 2026-12-24T08:15:00 »
function DateWmi($v) { if ([string]$v -match '^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)') { '{0}-{1}-{2}T{3}:{4}:{5}' -f $Matches[1], $Matches[2], $Matches[3], $Matches[4], $Matches[5], $Matches[6] } else { '' } }
# Un numéro de série ou un modèle laissé vide par le fabricant ne sert à rien.
function Utile($v) { $t = Texte $v; if ($t -match '^(to be filled|default string|system (serial|product|manufacturer)|none|not specified|0+$)') { '' } else { $t } }

# JSON écrit à la main : ConvertTo-Json n'existe pas sur les anciens Windows.
function Json($v) {
    if ($null -eq $v) { return 'null' }
    if ($v -is [bool]) { if ($v) { return 'true' } else { return 'false' } }
    if ($v -is [string]) {
        $s = $v.Replace('\', '\\').Replace('"', '\"')
        return '"' + [Text.RegularExpressions.Regex]::Replace($s, '[\x00-\x1f]', ' ') + '"'
    }
    if ($v -is [Collections.IDictionary]) { return '{' + ((@($v.Keys | Sort-Object) | ForEach-Object { (Json ([string]$_)) + ':' + (Json $v[$_]) }) -join ',') + '}' }
    if ($v -is [Collections.IEnumerable]) { return '[' + ((@($v) | ForEach-Object { Json $_ }) -join ',') + ']' }
    return ([double]$v).ToString($Inv)
}

function Lire-Disques {
    # Windows 8 / 2012 et plus : la santé vue par Windows. Avant : l'état donné par le disque.
    $l = @(Lire 'MSFT_PhysicalDisk' 'root\Microsoft\Windows\Storage')
    if ($l.Count) {
        foreach ($d in $l) {
            $type = switch ([int]$d.MediaType) { 3 { 'HDD' } 4 { 'SSD' } default { '' } }
            $etat = switch ([int]$d.HealthStatus) { 0 { 'ok' } 1 { 'attention' } 2 { 'panne' } default { '' } }
            @{ modele = (Texte $d.FriendlyName); type = $type; taille = (Go $d.Size); etat = $etat }
        }
        return
    }
    foreach ($d in (Lire 'Win32_DiskDrive')) {
        $etat = switch -regex ([string]$d.Status) { '^OK$' { 'ok' } '^(Pred Fail|Degraded|Stressed)$' { 'attention' } '^(Error|NonRecover)' { 'panne' } default { '' } }
        @{ modele = (Texte $d.Model); type = ''; taille = (Go $d.Size); etat = $etat }
    }
}

function Lire-Cartes {
    $config = @{}
    foreach ($c in (Lire 'Win32_NetworkAdapterConfiguration')) { $config[[string]$c.Index] = $c }
    foreach ($a in (Lire 'Win32_NetworkAdapter')) {
        if (-not $a.MACAddress -or -not $a.PhysicalAdapter -or $a.Name -match 'Bluetooth|WAN Miniport') { continue }
        $c = $config[[string]$a.Index]
        $ips = @(); $masque = ''; $passerelle = ''
        if ($c) {
            $toutes = @($c.IPAddress)
            for ($i = 0; $i -lt $toutes.Count; $i++) {
                if ($toutes[$i] -match '^\d+(\.\d+){3}$' -and $toutes[$i] -notmatch '^(169\.254|0\.)') { $ips += [string]$toutes[$i]; if (-not $masque) { $masque = [string]@($c.IPSubnet)[$i] } }
            }
            $passerelle = [string](@($c.DefaultIPGateway) | Where-Object { $_ -match '^\d+(\.\d+){3}$' } | Select-Object -First 1)
        }
        $branchee = [int]$a.NetConnectionStatus -eq 2
        # Débranchée, Windows donne une vitesse sans aucun sens.
        $vitesse = if ($branchee -and $a.Speed -and [double]$a.Speed -lt 1e12) { [Math]::Round([double]$a.Speed / 1e6) } else { 0 }
        @{ nom = (Texte $a.NetConnectionID); modele = (Texte $a.Name); mac = [string]$a.MACAddress; ips = @($ips); masque = $masque; passerelle = $passerelle
           branchee = $branchee; vitesse = $vitesse; dhcp = [bool]($c -and $c.DHCPEnabled) }
    }
}

# L'heure : d'où elle vient, et si Windows se rabat sur son horloge interne.
function Lire-Heure($services) {
    $h = @{ serveur = ''; source = ''; synchro = '' }
    try {
        $p = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Services\W32Time\Parameters'
        $h.serveur = (Texte (([string]$p.NtpServer) -replace ',0x[0-9a-f]+', ''))
        if ($p.Type -eq 'NoSync') { $h.synchro = 'non' }
    } catch {}
    $w = $services | Where-Object { $_.Name -eq 'W32Time' } | Select-Object -First 1
    if ($w -and $w.State -ne 'Running') { $h.synchro = 'arrete'; return $h }
    try {
        $s = @(& w32tm.exe /query /source 2>$null)
        if ($LASTEXITCODE -eq 0 -and $s.Count) {
            $h.source = Texte ($s[0] -replace ',0x[0-9a-f]+', '')
            # « Local CMOS Clock », « Free-running System Clock », et leurs traductions.
            if ($h.source -match 'CMOS|Free-running|libre') { $h.source = 'horloge interne'; $h.synchro = 'non' } elseif (-not $h.synchro) { $h.synchro = 'oui' }
        }
    } catch {}
    return $h
}

Write-Host "Inventaire de ce PC (version $Version) : lecture seule, rien n'est modifié ni envoyé." -ForegroundColor White

Titre 'Site'
$site = ''
$liste = @(); if (Test-Path $Sites) { $liste = @(Get-ChildItem $Sites | Where-Object { $_.PSIsContainer } | Sort-Object Name) }
if ($liste.Count) {
    for ($i = 0; $i -lt $liste.Count; $i++) { Write-Host ("  {0}. {1}" -f ($i + 1), $liste[$i].Name) }
    Write-Host '  (ou tapez le nom d''un nouveau site)'
    $c = ([string](Read-Host 'Numéro ou nom du site')).Trim()
    if ($c -match '^\d+$' -and [int]$c -ge 1 -and [int]$c -le $liste.Count) { $site = $liste[[int]$c - 1].Name } else { $site = $c }
} else { $site = ([string](Read-Host 'Nom du site')).Trim() }
$site = ($site -replace '[\\/:*?"<>|]', '-').Trim(' ', '.')
if (-not $site) { throw 'aucun site.' }

Titre 'Lecture de ce PC (quelques secondes)'
$os   = Lire 'Win32_OperatingSystem' | Select-Object -First 1
$pc   = Lire 'Win32_ComputerSystem' | Select-Object -First 1
$bios = Lire 'Win32_BIOS' | Select-Object -First 1
$cpu  = @(Lire 'Win32_Processor')
if (-not $os -or -not $pc) { throw 'Windows ne répond pas (service WMI arrêté ?).' }
$services = @(Lire 'Win32_Service')
$edition = ''; try { $edition = [string](Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion').EditionID } catch {}
$volumes = @(Lire 'Win32_LogicalDisk' | Where-Object { [int]$_.DriveType -eq 3 -and $_.Size } | ForEach-Object {
    @{ lettre = [string]$_.DeviceID; nom = (Texte $_.VolumeName); total = (Go $_.Size); libre = (Go $_.FreeSpace); systeme = ([string]$_.DeviceID -eq [string]$os.SystemDrive) } })
$disques = @(Lire-Disques)
$cartes  = @(Lire-Cartes)
$video   = @($services | Where-Object { "$($_.Name) $($_.DisplayName)" -match 'Genetec|Milestone|XProtect' } | ForEach-Object {
    @{ nom = (Texte $_.DisplayName); marche = ($_.State -eq 'Running'); auto = ($_.StartMode -eq 'Auto') } })
$correctif = ''
foreach ($q in (Lire 'Win32_QuickFixEngineering')) { try { $d = ([datetime]$q.InstalledOn).ToString('yyyy-MM-dd'); if ($d -gt $correctif) { $correctif = $d } } catch {} }

$nom = [string]$pc.Name
$fiche = @{
    format = 'topologie-inventaire-pc'; version = 1; site = $site; date = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    nom = $nom; fabricant = (Utile $pc.Manufacturer); modele = (Utile $pc.Model); serie = (Utile $bios.SerialNumber)
    windows = (Texte $os.Caption); build = [string]$os.BuildNumber; edition = $edition; serveur = ([int]$os.ProductType -ne 1)
    installe = (DateWmi $os.InstallDate); demarre = (DateWmi $os.LastBootUpTime); correctif = $correctif
    processeur = (Texte ($cpu | Select-Object -First 1).Name); processeurs = $cpu.Count; memoire = [Math]::Round([double]$pc.TotalPhysicalMemory / 1GB)
    volumes = $volumes; disques = $disques; cartes = $cartes; heure = (Lire-Heure $services); video = $video
}

Write-Host "  $nom : $($fiche.fabricant) $($fiche.modele)"
Write-Host "  $($fiche.windows) (build $($fiche.build)), $($fiche.memoire) Go de mémoire"
foreach ($v in $volumes) { Write-Host ("  Disque {0} {1} Go libres sur {2} Go" -f $v.lettre, $v.libre, $v.total) }
foreach ($c in $cartes) { if ($c.branchee) { Write-Host ("  Réseau {0} : {1}, {2} Mb/s, {3}" -f $c.nom, ($c.ips -join ', '), $c.vitesse, $c.mac) } }
foreach ($s in $video) { Write-Host ("  Vidéo : {0} ({1})" -f $s.nom, $(if ($s.marche) { 'en marche' } else { 'arrêté' })) }
if (@($disques | Where-Object { $_.etat }).Count -eq 0) { Write-Host '  Santé des disques non lue : relancez par clic droit › Exécuter en tant qu''administrateur pour l''avoir.' -ForegroundColor Yellow }

$dossier = Join-Path (Join-Path $Sites $site) 'Inventaire PC'
if (-not (Test-Path $dossier)) { New-Item -ItemType Directory -Path $dossier -Force | Out-Null }
$fichier = Join-Path $dossier "Inventaire PC - $nom.json"
[IO.File]::WriteAllText($fichier, (Json $fiche), (New-Object Text.UTF8Encoding($false)))

Titre 'Terminé'
Write-Host "  $fichier" -ForegroundColor Green
Write-Host '  Lancez ce fichier sur les autres serveurs et postes du site (clé USB ou dossier partagé),'
Write-Host '  puis dans l''outil : Importer › Inventaire des PC et serveurs.'
Write-Host '  Ce fichier décrit le site : gardez-le en local, ne le partagez pas.' -ForegroundColor Yellow
Write-Host ''
[void](Read-Host 'Entrée pour fermer')
