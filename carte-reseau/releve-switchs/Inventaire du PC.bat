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
# Inventaire matériel pour Topologie réseau (lancé par « Inventaire du PC.bat »).
#
# Deux façons de faire :
#   1. ce PC : à lancer sur chaque serveur, archiveur ou poste ;
#   2. plusieurs machines ou VM Windows depuis ce PC, avec un compte administrateur.
#
# Ce qu'il fait, et seulement cela :
#   - il LIT la fiche de chaque machine : nom, physique ou virtuelle, modèle, numéro de
#     série, Windows, processeur, mémoire, disques, cartes réseau (IP, MAC, vitesse),
#     réglage de l'heure, et l'état des services Genetec / Milestone ;
#   - il écrit, dans « Sites › votre site › Inventaire PC » : un fichier .json par machine
#     (pour l'outil) et un tableau « Inventaire materiel - SITE.csv » (pour Excel).
#
# Il ne change aucun réglage, n'installe rien et n'envoie rien. Il ne se connecte qu'aux
# machines que vous indiquez (mode 2, par WMI : RPC chiffré, sinon WinRM). Le mot de passe
# reste en mémoire et n'est jamais écrit. Il ne lit ni comptes, ni mots de passe, ni clés
# de licence, ni fichiers personnels. Les machines Linux et les hôtes ESXi ne sont pas lus.
# Mode 1 : PowerShell 2 et plus (Windows 7, 2008 R2). Mode 2 : Windows 8 / 2012 et plus sur ce PC.
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}

$Racine = if ($env:CARTO_ICI) { $env:CARTO_ICI.TrimEnd('\', '/') } else { (Get-Location).Path }
$Sites  = Join-Path $Racine 'Sites'
$Version = '1.1'
$Inv = [Globalization.CultureInfo]::InvariantCulture

function Titre($t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }
# La machine lue : ce PC ($null), ou une autre (session ouverte par Ouvrir-Session).
$script:Session = $null
# Une classe Windows (WMI), ou rien si elle n'existe pas ou si l'accès est refusé.
function Lire([string]$classe, [string]$espace = 'root\cimv2') {
    try {
        if ($script:Session) { @(Get-CimInstance -CimSession $script:Session -ClassName $classe -Namespace $espace -ErrorAction Stop) }
        else { @(Get-WmiObject -Class $classe -Namespace $espace -ErrorAction Stop) }
    } catch { @() }
}
# Une valeur du registre (HKEY_LOCAL_MACHINE), ou '' si elle n'existe pas.
function Lire-Registre([string]$cle, [string]$valeur) {
    try {
        if (-not $script:Session) { return [string](Get-ItemProperty "HKLM:\$cle").$valeur }
        $r = Invoke-CimMethod -CimSession $script:Session -Namespace 'root\default' -ClassName 'StdRegProv' -MethodName 'GetStringValue' -Arguments @{ hDefKey = [uint32]2147483650; sSubKeyName = $cle; sValueName = $valeur } -ErrorAction Stop
        return [string]$r.sValue
    } catch { return '' }
}
function Texte($v) { ([string]$v -replace '\s+', ' ').Trim() }
function Go($octets) { [Math]::Round([double]$octets / 1e9, 1) }
# « 20261224081500.000000+060 » → « 2026-12-24T08:15:00 »
function DateWmi($v) { if ($v -is [datetime]) { $v.ToString('yyyy-MM-ddTHH:mm:ss') } elseif ([string]$v -match '^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)') { '{0}-{1}-{2}T{3}:{4}:{5}' -f $Matches[1], $Matches[2], $Matches[3], $Matches[4], $Matches[5], $Matches[6] } else { '' } }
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
    $cle = 'SYSTEM\CurrentControlSet\Services\W32Time\Parameters'
    $h.serveur = Texte ((Lire-Registre $cle 'NtpServer') -replace ',0x[0-9a-f]+', '')
    if ((Lire-Registre $cle 'Type') -eq 'NoSync') { $h.synchro = 'non' }
    $w = $services | Where-Object { $_.Name -eq 'W32Time' } | Select-Object -First 1
    if ($w -and $w.State -ne 'Running') { $h.synchro = 'arrete'; return $h }
    if ($script:Session) { return $h }   # w32tm ne se lit que sur place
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

# Machine virtuelle ? Reconnue au « fabricant » que l'hyperviseur donne à la VM.
function Hyperviseur($pc, $bios) {
    switch -regex ("$($pc.Manufacturer) $($pc.Model) $($bios.Version)") {
        'VMware' { return 'VMware' }
        'Microsoft Corporation.*Virtual' { return 'Hyper-V' }
        'VirtualBox|innotek' { return 'VirtualBox' }
        'Nutanix|AHV' { return 'Nutanix' }
        'Xen|HVM domU' { return 'Xen' }
        'QEMU|KVM|Standard PC|Proxmox' { return 'KVM / Proxmox' }
    }
    return ''
}

# La fiche complète de la machine lue (ce PC, ou la session ouverte).
function Lire-Machine([string]$site) {
    $os   = Lire 'Win32_OperatingSystem' | Select-Object -First 1
    $pc   = Lire 'Win32_ComputerSystem' | Select-Object -First 1
    $bios = Lire 'Win32_BIOS' | Select-Object -First 1
    $cpu  = @(Lire 'Win32_Processor')
    if (-not $os -or -not $pc) { throw 'Windows ne répond pas (service WMI arrêté ?).' }
    $services = @(Lire 'Win32_Service')
    $virtuel = Hyperviseur $pc $bios
    # Seul Hyper-V dit à la VM sur quel serveur physique elle tourne.
    $hote = if ($virtuel -eq 'Hyper-V') { Texte (Lire-Registre 'SOFTWARE\Microsoft\Virtual Machine\Guest\Parameters' 'PhysicalHostName') } else { '' }
    $coeurs = 0; foreach ($c in $cpu) { if ($c.NumberOfCores) { $coeurs += [int]$c.NumberOfCores } }
    $volumes = @(Lire 'Win32_LogicalDisk' | Where-Object { [int]$_.DriveType -eq 3 -and $_.Size } | ForEach-Object {
        @{ lettre = [string]$_.DeviceID; nom = (Texte $_.VolumeName); total = (Go $_.Size); libre = (Go $_.FreeSpace); systeme = ([string]$_.DeviceID -eq [string]$os.SystemDrive) } })
    $video = @($services | Where-Object { "$($_.Name) $($_.DisplayName)" -match 'Genetec|Milestone|XProtect' } | ForEach-Object {
        @{ nom = (Texte $_.DisplayName); marche = ($_.State -eq 'Running'); auto = ($_.StartMode -eq 'Auto') } })
    $correctif = ''
    foreach ($q in (Lire 'Win32_QuickFixEngineering')) { try { $d = ([datetime]$q.InstalledOn).ToString('yyyy-MM-dd'); if ($d -gt $correctif) { $correctif = $d } } catch {} }
    return @{
        format = 'topologie-inventaire-pc'; version = 1; site = $site; date = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        nom = [string]$pc.Name; virtuel = $virtuel; hote = $hote
        fabricant = (Utile $pc.Manufacturer); modele = (Utile $pc.Model); serie = (Utile $bios.SerialNumber)
        windows = (Texte $os.Caption); build = [string]$os.BuildNumber; serveur = ([int]$os.ProductType -ne 1)
        edition = (Lire-Registre 'SOFTWARE\Microsoft\Windows NT\CurrentVersion' 'EditionID')
        installe = (DateWmi $os.InstallDate); demarre = (DateWmi $os.LastBootUpTime); correctif = $correctif
        processeur = (Texte ($cpu | Select-Object -First 1).Name); processeurs = $cpu.Count; coeurs = $coeurs; memoire = [Math]::Round([double]$pc.TotalPhysicalMemory / 1GB)
        volumes = $volumes; disques = @(Lire-Disques); cartes = @(Lire-Cartes); heure = (Lire-Heure $services); video = $video
    }
}

# ---------- le tableau pour Excel : une ligne par machine, mise à jour à chaque passage ----------
$Colonnes = 'Machine', 'Adresse', 'Type', 'Physique ou virtuelle', 'Hôte', 'Fabricant', 'Modèle', 'N° de série', 'Windows', 'Build', 'Processeur', 'Processeurs', 'Coeurs', 'Mémoire (Go)',
    'Disques', 'Disques total (Go)', 'Disques libre (Go)', 'IP', 'MAC', 'Vitesse (Mb/s)', 'Services vidéo', 'Démarré le', 'Dernier correctif', 'Inventaire du', 'Remarque'
function Jour($iso) { if ($iso -match '^(\d{4})-(\d\d)-(\d\d)') { "$($Matches[3])/$($Matches[2])/$($Matches[1])" } else { '' } }
function Somme($liste, $champ) { $t = 0.0; foreach ($x in $liste) { $t += [double]$x[$champ] }; [Math]::Round($t) }
function Ligne-Tableau($f, [string]$adresse, [string]$remarque) {
    $l = '' | Select-Object $Colonnes
    $l.Adresse = $adresse; $l.Remarque = $remarque; $l.'Inventaire du' = (Get-Date).ToString('dd/MM/yyyy')
    if (-not $f) { $l.Machine = $adresse; return $l }
    $actives = @($f.cartes | Where-Object { $_.branchee -or $_.ips.Count })
    $l.Machine = $f.nom; $l.Type = if ($f.serveur) { 'Serveur' } else { 'Poste' }
    $l.'Physique ou virtuelle' = if ($f.virtuel) { "Virtuelle ($($f.virtuel))" } else { 'Physique' }
    $l.'Hôte' = $f.hote; $l.Fabricant = $f.fabricant; $l.'Modèle' = $f.modele; $l.'N° de série' = $f.serie; $l.Windows = $f.windows; $l.Build = $f.build
    $l.Processeur = $f.processeur; $l.Processeurs = $f.processeurs; $l.Coeurs = $f.coeurs; $l.'Mémoire (Go)' = $f.memoire
    $l.Disques = (@($f.volumes | ForEach-Object { "$($_.lettre) $([Math]::Round($_.libre)) Go libres sur $([Math]::Round($_.total))" }) -join ' | ')
    $l.'Disques total (Go)' = Somme $f.volumes 'total'; $l.'Disques libre (Go)' = Somme $f.volumes 'libre'
    $l.IP = (@($actives | ForEach-Object { $_.ips }) -join ' | '); $l.MAC = (@($actives | ForEach-Object { $_.mac }) -join ' | ')
    $l.'Vitesse (Mb/s)' = (@($actives | ForEach-Object { $_.vitesse }) -join ' | ')
    $l.'Services vidéo' = (@($f.video | ForEach-Object { "$($_.nom) ($(if ($_.marche) { 'en marche' } else { 'arrêté' }))" }) -join ' | ')
    $l.'Démarré le' = Jour $f.demarre; $l.'Dernier correctif' = Jour $f.correctif
    return $l
}
# Une machine relue remplace sa ligne ; si elle ne répond plus, sa fiche reste, avec la remarque.
function Fusionner($avant, $nouvelles) {
    $table = @($avant)
    foreach ($n in $nouvelles) {
        $meme = { $_.Machine -eq $n.Machine -or ($n.Adresse -and $_.Adresse -eq $n.Adresse) }
        if ($n.Windows) { $table = @($table | Where-Object { $_.Machine -ne $n.Machine -and ($_.Windows -or $_.Adresse -ne $n.Adresse) }) + $n; continue }
        $connue = $table | Where-Object { $_.Windows } | Where-Object $meme | Select-Object -First 1
        if ($connue) { $connue.Remarque = "$($n.Remarque) (essai du $($n.'Inventaire du'))" }
        else { $table = @($table | Where-Object { -not (& $meme) }) + $n }
    }
    return $table
}
function Ecrire-Tableau([string]$chemin, $nouvelles) {
    $utf8 = New-Object Text.UTF8Encoding($true)
    while ($true) {
        try {
            $avant = @(); if (Test-Path -LiteralPath $chemin) { $avant = @([IO.File]::ReadAllLines($chemin, $utf8) | ConvertFrom-Csv -Delimiter ';' | Select-Object $Colonnes) }
            $texte = @(Fusionner $avant $nouvelles | Where-Object { $_ } | Sort-Object Machine | ConvertTo-Csv -Delimiter ';' -NoTypeInformation) -join "`r`n"
            [IO.File]::WriteAllText($chemin, "$texte`r`n", $utf8)
            return
        } catch [IO.IOException] {
            Write-Host '  Le tableau est ouvert dans Excel : fermez-le.' -ForegroundColor Yellow
            if ((Read-Host '  Entrée pour réessayer, ou N pour ne pas l''écrire') -match '^\s*n') { return }
        }
    }
}

# ---------- plusieurs machines ----------
# « SRV-01, SRV-02, 10.0.0.10-60 » → la liste des adresses.
function Lire-Cibles([string]$saisie) {
    $vues = @{}
    foreach ($m in ($saisie -split '[\s,;]+')) {
        if ($m -match '^(\d+\.\d+\.\d+\.)(\d+)-(?:\1)?(\d+)$') {
            $debut = $Matches[1]; $de = [int]$Matches[2]; $a = [Math]::Min(254, [int]$Matches[3])
            for ($n = $de; $n -le $a; $n++) { if (-not $vues["$debut$n"]) { $vues["$debut$n"] = $true; @{ adresse = "$debut$n"; plage = $true } } }
        } elseif ($m -match '^[\w][\w.-]*$') { if (-not $vues[$m]) { $vues[$m] = $true; @{ adresse = $m; plage = $false } } }
        elseif ($m) { Write-Host "  « $m » n'est ni un nom ni une adresse : ignoré." -ForegroundColor Yellow }
    }
}
# Les adresses dont ce port répond (64 à la fois, 2 secondes au plus).
function Tester-Port($adresses, [int]$port) {
    $ok = @{}; $adresses = @($adresses)
    for ($i = 0; $i -lt $adresses.Count; $i += 64) {
        $essais = @(foreach ($a in $adresses[$i..([Math]::Min($i + 63, $adresses.Count - 1))]) {
            $t = New-Object Net.Sockets.TcpClient; $r = $null
            try { $r = $t.BeginConnect($a, $port, $null, $null) } catch {}
            @{ adresse = $a; client = $t; attente = $r } })
        $fin = (Get-Date).AddSeconds(2)
        while ((Get-Date) -lt $fin -and @($essais | Where-Object { $_.attente -and -not $_.attente.IsCompleted }).Count) { Start-Sleep -Milliseconds 50 }
        foreach ($e in $essais) { if ($e.attente -and $e.attente.IsCompleted -and $e.client.Connected) { $ok[$e.adresse] = $true }; try { $e.client.Close() } catch {} }
    }
    return $ok
}
function Est-Refus($e) { "$($e.Exception.Message) $($e.Exception.HResult)" -match 'denied|refus|80070005|-2147024891|8007052e|-2147023570|logon failure|password|mot de passe' }
# WMI par RPC (chiffré), sinon par WinRM. Un refus n'est jamais retenté : trop d'essais bloqueraient le compte.
function Ouvrir-Session([string]$adresse, $compte, [bool]$rpc, [bool]$winrm) {
    $p = @{ ComputerName = $adresse; OperationTimeoutSec = 30; ErrorAction = 'Stop' }
    if ($compte) { $p.Credential = $compte }
    if ($rpc) {
        try { return New-CimSession @p -SessionOption (New-CimSessionOption -PacketPrivacy -PacketIntegrity) }
        catch { if (-not $winrm -or (Est-Refus $_)) { throw } }
    }
    return New-CimSession @p
}

function Enregistrer($f, [string]$dossier) {
    [IO.File]::WriteAllText((Join-Path $dossier "Inventaire PC - $($f.nom).json"), (Json $f), (New-Object Text.UTF8Encoding($false)))
}

function Inventorier-Reseau([string]$site, [string]$dossier) {
    if (-not (Get-Command New-CimSession -ErrorAction SilentlyContinue)) { throw 'lire plusieurs machines demande Windows 8 / 2012 ou plus récent sur CE PC. Lancez-le d''une machine plus récente.' }
    Titre 'Machines à lire'
    $memoire = Join-Path $dossier 'machines.txt'
    Write-Host '  Noms ou adresses IP séparés par des virgules, plages comprises : SRV-01, SRV-02, 10.0.0.10-60'
    Write-Host '  (ou le chemin d''un fichier .txt, une machine par ligne)'
    if (Test-Path -LiteralPath $memoire) { Write-Host '  Entrée seule : les mêmes machines que la dernière fois.' }
    $saisie = ([string](Read-Host 'Machines')).Trim().Trim('"')
    if (-not $saisie -and (Test-Path -LiteralPath $memoire)) { $saisie = $memoire }
    if ($saisie -match '\.txt$') {
        if (-not (Test-Path -LiteralPath $saisie)) { throw "fichier introuvable : $saisie" }
        $saisie = @(Get-Content -LiteralPath $saisie -Encoding UTF8 | Where-Object { $_ -notmatch '^\s*#' }) -join ', '
    }
    $cibles = @(Lire-Cibles $saisie)
    if (-not $cibles.Count) { throw 'aucune machine.' }
    [IO.File]::WriteAllText($memoire, (($saisie -split '[\s,;]+' | Where-Object { $_ }) -join "`r`n") + "`r`n", (New-Object Text.UTF8Encoding($false)))

    Write-Host "  $($cibles.Count) adresse(s) à essayer..."
    $toutes = @($cibles | ForEach-Object { $_.adresse })
    $rpc = Tester-Port $toutes 135; $winrm = Tester-Port $toutes 5985
    $file = @($toutes | Where-Object { $rpc[$_] -or $winrm[$_] })
    $lignes = @(); $lues = 0
    # Une adresse vide dans une plage est normale ; une machine nommée qui ne répond pas est notée.
    foreach ($c in $cibles) { if (-not $c.plage -and $file -notcontains $c.adresse) { $lignes += Ligne-Tableau $null $c.adresse 'Pas de réponse : éteinte, pare-feu, ou pas un Windows'; Write-Host "  $($c.adresse) : pas de réponse" -ForegroundColor Yellow } }
    Write-Host "  $($file.Count) machine(s) répondent."

    while ($file.Count) {
        Titre 'Compte administrateur des machines'
        Write-Host '  DOMAINE\nom, ou nom pour un compte local. Entrée seule : votre compte Windows actuel.'
        $login = ([string](Read-Host 'Compte')).Trim(); $compte = $null
        if ($login) { $compte = New-Object Management.Automation.PSCredential($login, (Read-Host 'Mot de passe' -AsSecureString)) }
        $refusees = @(); $reussies = 0; $arret = $false
        for ($i = 0; $i -lt $file.Count; $i++) {
            $a = $file[$i]
            # Deux refus d'entrée : le mot de passe est sans doute faux, on n'insiste pas (le compte serait bloqué).
            if ($refusees.Count -ge 2 -and -not $reussies) { $refusees += $file[$i..($file.Count - 1)]; $arret = $true; break }
            try {
                $script:Session = Ouvrir-Session $a $compte ([bool]$rpc[$a]) ([bool]$winrm[$a])
                $f = Lire-Machine $site
                Enregistrer $f $dossier
                $lignes += Ligne-Tableau $f $a ''
                $reussies++; $lues++
                Write-Host ("  [{0}/{1}] {2} : {3}, {4}, {5} Go" -f ($i + 1), $file.Count, $f.nom, $f.windows, $(if ($f.virtuel) { "VM $($f.virtuel)" } else { "$($f.fabricant) $($f.modele)" }), $f.memoire)
            } catch {
                if (Est-Refus $_) { $refusees += $a; Write-Host "  [$($i + 1)/$($file.Count)] $a : accès refusé" -ForegroundColor Yellow }
                else { $lignes += Ligne-Tableau $null $a "Non lue : $(Texte $_.Exception.Message)"; Write-Host "  [$($i + 1)/$($file.Count)] $a : $($_.Exception.Message)" -ForegroundColor Yellow }
            } finally {
                if ($script:Session) { try { Remove-CimSession $script:Session } catch {} }
                $script:Session = $null
            }
        }
        $file = @()
        if ($refusees.Count) {
            if ($arret) { Write-Host '  Deux refus de suite : arrêt avec ce compte, pour ne pas le bloquer.' -ForegroundColor Yellow }
            if (([string](Read-Host "$($refusees.Count) machine(s) pas encore lue(s) avec ce compte. Essayer un autre compte ? (o/N)")) -match '^\s*o') { $file = @($refusees) }
            else { foreach ($a in $refusees) { $lignes += Ligne-Tableau $null $a 'Accès refusé : compte non administrateur de cette machine' } }
        }
    }
    Write-Host "  $lues machine(s) lue(s), $(@($lignes | Where-Object { $_.Remarque }).Count) à revoir (colonne « Remarque » du tableau)."
    return $lignes
}

# ---------- déroulement ----------
Write-Host "Inventaire matériel (version $Version) : lecture seule, rien n'est modifié." -ForegroundColor White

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
$dossier = Join-Path (Join-Path $Sites $site) 'Inventaire PC'
if (-not (Test-Path -LiteralPath $dossier)) { New-Item -ItemType Directory -Path $dossier -Force | Out-Null }
$tableau = Join-Path $dossier "Inventaire materiel - $site.csv"

Titre 'Que lire ?'
Write-Host '  1. Ce PC'
Write-Host '  2. Plusieurs machines ou VM Windows, depuis ce PC (compte administrateur)'
if (([string](Read-Host 'Choix (Entrée = 1)')).Trim() -eq '2') {
    $lignes = @(Inventorier-Reseau $site $dossier)
} else {
    Titre 'Lecture de ce PC (quelques secondes)'
    $f = Lire-Machine $site
    Write-Host "  $($f.nom) : $(if ($f.virtuel) { "machine virtuelle $($f.virtuel)" } else { "$($f.fabricant) $($f.modele)" })"
    Write-Host "  $($f.windows) (build $($f.build)), $($f.memoire) Go de mémoire"
    foreach ($v in $f.volumes) { Write-Host ("  Disque {0} {1} Go libres sur {2} Go" -f $v.lettre, $v.libre, $v.total) }
    foreach ($c in $f.cartes) { if ($c.branchee) { Write-Host ("  Réseau {0} : {1}, {2} Mb/s, {3}" -f $c.nom, ($c.ips -join ', '), $c.vitesse, $c.mac) } }
    foreach ($v in $f.video) { Write-Host ("  Vidéo : {0} ({1})" -f $v.nom, $(if ($v.marche) { 'en marche' } else { 'arrêté' })) }
    if (@($f.disques | Where-Object { $_.etat }).Count -eq 0) { Write-Host '  Santé des disques non lue : relancez par clic droit › Exécuter en tant qu''administrateur pour l''avoir.' -ForegroundColor Yellow }
    Enregistrer $f $dossier
    $lignes = @(Ligne-Tableau $f '' '')
}
Ecrire-Tableau $tableau $lignes

Titre 'Terminé'
Write-Host "  Tableau pour Excel : $tableau" -ForegroundColor Green
Write-Host '  Pour la carte et les préconisations : dans l''outil, Importer › Inventaire des PC et serveurs (fichiers .json du même dossier).'
Write-Host '  Ces fichiers décrivent le site : gardez-les en local, ne les partagez pas.' -ForegroundColor Yellow
Write-Host ''
[void](Read-Host 'Entrée pour fermer')
