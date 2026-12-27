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
#   1. ce PC : à lancer sur chaque serveur, archiveur ou poste, depuis un dossier partagé
#      ou une clé USB : tous s'ajoutent au même tableau ;
#   2. plusieurs machines ou VM Windows depuis ce PC, avec un compte administrateur.
#
# Ce qu'il fait, et seulement cela :
#   - il LIT la fiche de chaque machine : nom, physique ou virtuelle, modèle, numéro de
#     série, Windows, processeur, mémoire, disques, cartes réseau (IP, MAC, vitesse),
#     réglage de l'heure, et l'état des services Genetec / Milestone ;
#   - sur une machine PHYSIQUE, en plus : barrettes de mémoire, disques (usure, heures de
#     marche), carte RAID, carte graphique, écrans, BIOS, et les VM d'un hôte Hyper-V ;
#   - il écrit, dans « Sites › votre site › Inventaire PC » : un fichier .json par machine
#     (pour l'outil) et deux tableaux pour Excel, « Inventaire materiel - SITE.csv » (une
#     ligne par machine) et « Composants - SITE.csv » (une ligne par composant physique).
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
$Version = '1.4'
$Inv = [Globalization.CultureInfo]::InvariantCulture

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

# L'usure et les heures de marche d'un disque (administrateur, si le disque les donne).
function Lire-Usure($disque) {
    try {
        $r = if ($script:Session) { Get-CimAssociatedInstance -CimSession $script:Session -InputObject $disque -ResultClassName 'MSFT_StorageReliabilityCounter' -ErrorAction Stop }
             else { $disque.GetRelated('MSFT_StorageReliabilityCounter') }
        return @($r)[0]
    } catch { return $null }
}
# Les disques, sans les clés et disques USB (la clé qui porte ce script n'est pas du matériel du site).
function Lire-Disques([bool]$physique) {
    # Windows 8 / 2012 et plus : la santé vue par Windows. Avant : l'état donné par le disque.
    $l = @(Lire 'MSFT_PhysicalDisk' 'root\Microsoft\Windows\Storage')
    if ($l.Count) {
        foreach ($d in $l) {
            if ([int]$d.BusType -eq 7) { continue }
            $type = switch ([int]$d.MediaType) { 3 { 'HDD' } 4 { 'SSD' } default { '' } }
            $bus = switch ([int]$d.BusType) { 8 { 'RAID' } 9 { 'iSCSI' } 10 { 'SAS' } 11 { 'SATA' } 17 { 'NVMe' } default { '' } }
            $etat = switch ([int]$d.HealthStatus) { 0 { 'ok' } 1 { 'attention' } 2 { 'panne' } default { '' } }
            $u = if ($physique) { Lire-Usure $d } else { $null }
            @{ modele = (Texte $d.FriendlyName); type = $type; bus = $bus; serie = (Utile $d.SerialNumber); taille = (Go $d.Size); etat = $etat
               usure = $(if ($u) { [int]$u.Wear } else { 0 }); heures = $(if ($u) { [int]$u.PowerOnHours } else { 0 }) }
        }
        return
    }
    foreach ($d in @(Lire 'Win32_DiskDrive')) {
        if ($d.InterfaceType -eq 'USB') { continue }
        $etat = switch -regex ([string]$d.Status) { '^OK$' { 'ok' } '^(Pred Fail|Degraded|Stressed)$' { 'attention' } '^(Error|NonRecover)' { 'panne' } default { '' } }
        @{ modele = (Texte $d.Model); type = ''; bus = ''; serie = (Utile $d.SerialNumber); taille = (Go $d.Size); etat = $etat; usure = 0; heures = 0 }
    }
}

# Ce qui n'existe que sur une vraie machine. Sur une VM, ces valeurs sont inventées par l'hyperviseur.
function Lire-Materiel($bios, $services) {
    $chassis = [int](@(Lire 'Win32_SystemEnclosure' | ForEach-Object { $_.ChassisTypes })[0])
    $format = switch ($chassis) {
        { 3, 4, 5, 15, 16, 24, 35 -contains $_ } { 'Bureau'; break } { 6, 7 -contains $_ } { 'Tour'; break } { 17, 23 -contains $_ } { 'Rack'; break }
        { 8, 9, 10, 14, 30, 31, 32 -contains $_ } { 'Portable'; break } 13 { 'Tout-en-un' } 28 { 'Lame' } default { '' }
    }
    $barrettes = @(Lire 'Win32_PhysicalMemory' | Where-Object { $_.Capacity } | ForEach-Object {
        $type = switch ([int]$_.SMBIOSMemoryType) { 24 { 'DDR3' } 26 { 'DDR4' } 34 { 'DDR5' } default { '' } }
        @{ emplacement = (Texte $_.DeviceLocator); taille = [Math]::Round([double]$_.Capacity / 1GB); type = $type; mhz = [int]$_.ConfiguredClockSpeed
           fabricant = (Utile $_.Manufacturer); modele = (Utile $_.PartNumber); serie = (Utile $_.SerialNumber) } })
    $emplacements = 0; foreach ($m in @(Lire 'Win32_PhysicalMemoryArray')) { if ($m -and [int]$m.Use -eq 3) { $emplacements += [int]$m.MemoryDevices } }
    $graphiques = @(Lire 'Win32_VideoController' | Where-Object { $_.Name -and $_.Name -notmatch 'Remote|Mirror|Citrix|DameWare|LogMeIn|TeamViewer' } | ForEach-Object { @{ modele = (Texte $_.Name); pilote = (Texte $_.DriverVersion) } })
    # Le nom et le numéro de l'écran sont donnés lettre par lettre, en nombres.
    $lettres = { param($codes) Texte (-join @(@($codes) | Where-Object { $_ } | ForEach-Object { [char][int]$_ })) }
    $ecrans = @(Lire 'WmiMonitorID' 'root\wmi' | ForEach-Object {
        @{ modele = (& $lettres $_.UserFriendlyName); fabricant = (& $lettres $_.ManufacturerName); serie = (Utile (& $lettres $_.SerialNumberID)); annee = [int]$_.YearOfManufacture } })
    $raid = @(Lire 'Win32_SCSIController' | Where-Object { $_.Name -match 'RAID|PERC|Smart Array|ServeRAID|Adaptec|\bBOSS\b' } | ForEach-Object { Texte $_.Name })
    # Un hôte Hyper-V : ses VM (administrateur). Leur « Name » est un identifiant, celui de l'hôte est son nom.
    $vms = @()
    if (@($services | Where-Object { $_.Name -eq 'vmms' }).Count) {
        $vms = @(Lire 'Msvm_ComputerSystem' 'root\virtualization\v2' | Where-Object { $_.Name -match '^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$' } | ForEach-Object { @{ nom = (Texte $_.ElementName); marche = ([int]$_.EnabledState -eq 2) } })
    }
    return @{ format = $format; bios = (Texte $bios.SMBIOSBIOSVersion); biosDate = (DateWmi $bios.ReleaseDate); barrettes = $barrettes; emplacements = $emplacements
              graphiques = $graphiques; ecrans = $ecrans; raid = $raid; vms = $vms }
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
    $materiel = if ($virtuel) { $null } else { Lire-Materiel $bios $services }
    return @{
        format = 'topologie-inventaire-pc'; version = 1; site = $site; date = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        nom = [string]$pc.Name; virtuel = $virtuel; hote = $hote
        fabricant = (Utile $pc.Manufacturer); modele = (Utile $pc.Model); serie = (Utile $bios.SerialNumber)
        windows = (Texte $os.Caption); build = [string]$os.BuildNumber; serveur = ([int]$os.ProductType -ne 1)
        edition = (Lire-Registre 'SOFTWARE\Microsoft\Windows NT\CurrentVersion' 'EditionID')
        installe = (DateWmi $os.InstallDate); demarre = (DateWmi $os.LastBootUpTime); correctif = $correctif
        processeur = (Texte ($cpu | Select-Object -First 1).Name); processeurs = $cpu.Count; coeurs = $coeurs; memoire = [Math]::Round([double]$pc.TotalPhysicalMemory / 1GB)
        volumes = $volumes; disques = @(Lire-Disques (-not $virtuel)); materiel = $materiel; cartes = @(Lire-Cartes); heure = (Lire-Heure $services); video = $video
    }
}

# ---------- les tableaux pour Excel, mis à jour à chaque passage ----------
# Une ligne par machine.
$Colonnes = 'Machine', 'Adresse', 'Type', 'Physique ou virtuelle', 'Hôte', 'Fabricant', 'Modèle', 'N° de série', 'Windows', 'Build', 'Processeur', 'Processeurs', 'Coeurs', 'Mémoire (Go)',
    'Format', 'BIOS', 'Barrettes', 'Carte graphique', 'Écrans', 'Carte RAID', 'VM hébergées',
    'Disques', 'Disques total (Go)', 'Disques libre (Go)', 'IP', 'MAC', 'Vitesse (Mb/s)', 'Services vidéo', 'Démarré le', 'Dernier correctif', 'Inventaire du', 'Remarque'
# Une ligne par composant d'une machine physique.
$ColonnesComposants = 'Machine', 'N° de série machine', 'Composant', 'Emplacement', 'Fabricant', 'Modèle', 'N° de série', 'Capacité (Go)', 'Détail', 'État', 'Inventaire du'
# Excel abîme un numéro fait de chiffres (« 0012 » → 12, « 12E45 » → 1,2E+46) : on lui dit que c'est du texte.
function Numero([string]$n) { if ($n -match '^[\d\s.,+-]+(E\d+)?$') { '="' + $n + '"' } else { $n } }
function Jour($iso) { if ($iso -match '^(\d{4})-(\d\d)-(\d\d)') { "$($Matches[3])/$($Matches[2])/$($Matches[1])" } else { '' } }
function Somme($liste, $champ) { $t = 0.0; foreach ($x in $liste) { $t += [double]$x[$champ] }; [Math]::Round($t) }
function Ligne-Tableau($f, [string]$adresse, [string]$remarque) {
    $l = '' | Select-Object $Colonnes
    $l.Adresse = $adresse; $l.Remarque = $remarque; $l.'Inventaire du' = (Get-Date).ToString('dd/MM/yyyy')
    if (-not $f) { $l.Machine = $adresse; return $l }
    $actives = @($f.cartes | Where-Object { $_.branchee -or $_.ips.Count })
    $l.Machine = $f.nom; $l.Type = if ($f.serveur) { 'Serveur' } else { 'Poste' }
    $l.'Physique ou virtuelle' = if ($f.virtuel) { "Virtuelle ($($f.virtuel))" } else { 'Physique' }
    $l.'Hôte' = $f.hote; $l.Fabricant = $f.fabricant; $l.'Modèle' = $f.modele; $l.'N° de série' = Numero $f.serie; $l.Windows = $f.windows; $l.Build = $f.build
    $l.Processeur = $f.processeur; $l.Processeurs = $f.processeurs; $l.Coeurs = $f.coeurs; $l.'Mémoire (Go)' = $f.memoire
    $m = $f.materiel
    if ($m) {
        $l.Format = $m.format; $l.BIOS = (@($m.bios, (Jour $m.biosDate) | Where-Object { $_ }) -join ' du ')
        if ($m.barrettes.Count) {
            $l.Barrettes = (@($m.barrettes | Group-Object { "$($_.taille) Go $($_.type)".Trim() } | ForEach-Object { "$($_.Count) x $($_.Name)" }) -join ' + ')
            if ($m.emplacements -gt $m.barrettes.Count) { $l.Barrettes += " ($($m.emplacements - $m.barrettes.Count) emplacement(s) libre(s))" }
        }
        $l.'Carte graphique' = (@($m.graphiques | ForEach-Object { $_.modele }) -join ' | ')
        $l.'Écrans' = (@($m.ecrans | ForEach-Object { if ($_.modele) { $_.modele } else { $_.fabricant } }) -join ' | ')
        $l.'Carte RAID' = ($m.raid -join ' | '); $l.'VM hébergées' = (@($m.vms | ForEach-Object { $_.nom }) -join ' | ')
    }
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
function Lignes-Composants($f) {
    $m = $f.materiel; if (-not $m) { return }
    $ligne = { param($quoi, $ou, $marque, $modele, $serie, $taille, $detail, $etat)
        $l = '' | Select-Object $ColonnesComposants
        $l.Machine = $f.nom; $l.'N° de série machine' = Numero $f.serie; $l.Composant = $quoi; $l.Emplacement = $ou; $l.Fabricant = $marque; $l.'Modèle' = $modele
        $l.'N° de série' = Numero $serie; $l.'Capacité (Go)' = $taille; $l.'Détail' = $detail; $l.'État' = $etat; $l.'Inventaire du' = (Get-Date).ToString('dd/MM/yyyy'); $l }
    for ($i = 0; $i -lt $f.processeurs; $i++) { & $ligne 'Processeur' "$($i + 1)" '' $f.processeur '' '' '' '' }
    foreach ($b in $m.barrettes) { & $ligne 'Mémoire' $b.emplacement $b.fabricant $b.modele $b.serie $b.taille "$($b.type)$(if ($b.mhz) { " $($b.mhz) MHz" })".Trim() '' }
    foreach ($d in $f.disques) {
        $detail = @("$($d.type) $($d.bus)".Trim(), $(if ($d.heures) { "$($d.heures) h de marche" }), $(if ($d.usure) { "usé à $($d.usure) %" }) | Where-Object { $_ }) -join ', '
        & $ligne 'Disque' '' '' $d.modele $d.serie $d.taille $detail $(switch ($d.etat) { 'ok' { 'Bon' } 'attention' { 'Fatigué' } 'panne' { 'En panne' } default { 'Non lu' } })
    }
    foreach ($r in $m.raid) { & $ligne 'Carte RAID' '' '' $r '' '' '' '' }
    foreach ($c in $f.cartes) { & $ligne 'Carte réseau' $c.nom '' $c.modele $c.mac '' $(if ($c.branchee) { "$($c.vitesse) Mb/s" } else { 'débranchée' }) '' }
    foreach ($g in $m.graphiques) { & $ligne 'Carte graphique' '' '' $g.modele '' '' $(if ($g.pilote) { "pilote $($g.pilote)" }) '' }
    foreach ($e in $m.ecrans) { & $ligne 'Écran' '' $e.fabricant $e.modele $e.serie '' $(if ($e.annee) { "fabriqué en $($e.annee)" }) '' }
}
# $fusion : ce que devient le tableau d'avant. Le fichier est réservé le temps de le relire et de
# l'écrire : plusieurs postes peuvent partager le même dossier, chacun attend son tour.
function Ecrire-Tableau([string]$chemin, $colonnesTableau, [scriptblock]$fusion) {
    $utf8 = New-Object Text.UTF8Encoding($true)
    $essais = 0
    while ($true) {
        $flux = $null
        try {
            $flux = [IO.File]::Open($chemin, 'OpenOrCreate', 'ReadWrite', 'None')
            $o = New-Object byte[] $flux.Length; [void]$flux.Read($o, 0, $o.Length)
            # Réenregistré par Excel, le tableau peut avoir perdu l'UTF-8 (et la marque du début qui le dit).
            $codage = if ($o.Length -gt 2 -and $o[0] -eq 0xEF -and $o[1] -eq 0xBB) { $utf8 } else { [Text.Encoding]::GetEncoding(1252) }
            $avant = @($codage.GetString($o).TrimStart([char]0xFEFF) -split "`r?`n" | Where-Object { $_ } | ConvertFrom-Csv -Delimiter ';' | Select-Object $colonnesTableau)
            $texte = @(@(& $fusion $avant) | Where-Object { $_ } | ConvertTo-Csv -Delimiter ';' -NoTypeInformation) -join "`r`n"
            $o = $utf8.GetPreamble() + $utf8.GetBytes("$texte`r`n")
            $flux.SetLength(0); $flux.Write($o, 0, $o.Length)
            return
        } catch [IO.IOException] {
            # Un autre poste écrit : c'est l'affaire d'un instant. Au-delà, le tableau est ouvert dans Excel.
            if (++$essais -le 40) { Start-Sleep -Milliseconds (Get-Random -Minimum 150 -Maximum 400); continue }
            $essais = 0
            Write-Host '  Le tableau est ouvert dans Excel, ici ou sur un autre poste : fermez-le.' -ForegroundColor Yellow
            if ((Read-Host '  Entrée pour réessayer, ou N pour ne pas l''écrire') -match '^\s*n') { return }
        } finally { if ($flux) { $flux.Close() } }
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

$script:Fiches = @()
function Enregistrer($f, [string]$dossier) {
    $script:Fiches += $f
    [IO.File]::WriteAllText((Join-Path $dossier "Inventaire PC - $($f.nom).json"), (Json $f), (New-Object Text.UTF8Encoding($false)))
}

function Inventorier-Reseau([string]$site, [string]$dossier) {
    if (-not (Get-Command New-CimSession -ErrorAction SilentlyContinue)) { throw 'lire plusieurs machines demande Windows 8 / 2012 ou plus récent sur CE PC. Lancez-le d''une machine plus récente.' }
    Etape 3 0 'Machines à lire'
    $memoire = Join-Path $dossier 'machines.txt'
    if (Test-Path -LiteralPath $memoire) { Choix 'Entrée' 'les mêmes machines que la dernière fois' }
    Choix 'Noms' 'séparés par des virgules : SRV-01, SRV-02'
    Choix 'IP' 'adresses ou plages : 10.0.0.10-60'
    Choix 'Fichier' 'chemin d''un .txt, une machine par ligne'
    $saisie = ([string](Read-Host '  Machines')).Trim().Trim('"')
    if (-not $saisie -and (Test-Path -LiteralPath $memoire)) { $saisie = $memoire }
    if ($saisie -match '\.txt$') {
        if (-not (Test-Path -LiteralPath $saisie)) { throw "fichier introuvable : $saisie" }
        $saisie = @(Get-Content -LiteralPath $saisie -Encoding UTF8 | Where-Object { $_ -notmatch '^\s*#' }) -join ', '
    }
    $cibles = @(Lire-Cibles $saisie)
    if (-not $cibles.Count) { throw 'aucune machine.' }
    [IO.File]::WriteAllText($memoire, (($saisie -split '[\s,;]+' | Where-Object { $_ }) -join "`r`n") + "`r`n", (New-Object Text.UTF8Encoding($false)))

    Note "$($cibles.Count) adresse(s) à essayer..."
    $toutes = @($cibles | ForEach-Object { $_.adresse })
    $rpc = Tester-Port $toutes 135; $winrm = Tester-Port $toutes 5985
    $file = @($toutes | Where-Object { $rpc[$_] -or $winrm[$_] })
    $lignes = @(); $lues = 0
    # Une adresse vide dans une plage est normale ; une machine nommée qui ne répond pas est notée.
    foreach ($c in $cibles) { if (-not $c.plage -and $file -notcontains $c.adresse) { $lignes += Ligne-Tableau $null $c.adresse 'Pas de réponse : éteinte, pare-feu, ou pas un Windows'; Note "$($c.adresse) : pas de réponse" 'Yellow' } }
    Note "$($file.Count) machine(s) répondent." 'Green'

    while ($file.Count) {
        Etape 4 0 'Compte administrateur des machines'
        Choix 'Entrée' 'votre compte Windows actuel'
        Choix 'Compte' 'DOMAINE\nom, ou nom seul pour un compte local'
        $login = ([string](Read-Host '  Compte')).Trim(); $compte = $null
        if ($login) { $compte = New-Object Management.Automation.PSCredential($login, (Read-Host '  Mot de passe' -AsSecureString)) }
        Titre 'Lecture en cours'
        $refusees = @(); $reussies = 0; $arret = $false
        for ($i = 0; $i -lt $file.Count; $i++) {
            $a = $file[$i]
            # Deux refus d'entrée : le mot de passe est sans doute faux, on n'insiste pas (le compte serait bloqué).
            if ($refusees.Count -ge 2 -and -not $reussies) { $refusees += $file[$i..($file.Count - 1)]; $arret = $true; break }
            Fenetre "Inventaire $($i + 1)/$($file.Count)"
            Ligne ($i + 1) $file.Count $a 'en cours' 'lecture...' 'Cyan' -EnCours
            try {
                $script:Session = Ouvrir-Session $a $compte ([bool]$rpc[$a]) ([bool]$winrm[$a])
                $f = Lire-Machine $site
                Enregistrer $f $dossier
                $lignes += Ligne-Tableau $f $a ''
                $reussies++; $lues++
                Ligne ($i + 1) $file.Count $a 'OK' ("{0} · {1} · {2} Go" -f $f.nom, $(if ($f.virtuel) { "VM $($f.virtuel)" } else { 'physique' }), $f.memoire) 'Green'
                Note "$($f.windows)$(if (-not $f.virtuel) { " · $("$($f.fabricant) $($f.modele)".Trim())" })" 'DarkGray' 28
            } catch {
                if (Est-Refus $_) { $refusees += $a; Ligne ($i + 1) $file.Count $a 'REFUS' 'compte refusé' 'Yellow' }
                else { $lignes += Ligne-Tableau $null $a "Non lue : $(Texte $_.Exception.Message)"; Ligne ($i + 1) $file.Count $a 'ÉCHEC' '' 'Red'; Note $_.Exception.Message 'Yellow' 28 }
            } finally {
                if ($script:Session) { try { Remove-CimSession $script:Session } catch {} }
                $script:Session = $null
            }
        }
        $file = @()
        if ($refusees.Count) {
            Write-Host ''
            if ($arret) { Note 'Deux refus de suite : arrêt avec ce compte, pour ne pas le bloquer.' 'Yellow' }
            if (([string](Read-Host "  $($refusees.Count) machine(s) pas encore lue(s) avec ce compte. Essayer un autre compte ? (o/N)")) -match '^\s*o') { $file = @($refusees) }
            else { foreach ($a in $refusees) { $lignes += Ligne-Tableau $null $a 'Accès refusé : compte non administrateur, ou poste sans domaine (lancer le script sur ce poste, choix 1)' } }
        }
    }
    Fenetre 'Inventaire matériel - Carto Réseau'
    $revoir = @($lignes | Where-Object { $_.Remarque }).Count
    Titre 'Bilan'
    Info 'Machines lues' $lues 'Green'
    if ($revoir) { Info 'À revoir' "$revoir (colonne « Remarque » du tableau)" 'Yellow' }
    return $lignes
}

# ---------- déroulement ----------
Banniere 'Inventaire matériel' $Version 'Lit Windows, le matériel, les disques et les cartes réseau. Lecture seule : rien n''est modifié.'

Etape 1 0 'Site'
$site = ''
$liste = @(); if (Test-Path $Sites) { $liste = @(Get-ChildItem $Sites | Where-Object { $_.PSIsContainer } | Sort-Object Name) }
if ($liste.Count) {
    for ($i = 0; $i -lt $liste.Count; $i++) { Write-Host ("  {0,4}. {1}" -f ($i + 1), $liste[$i].Name) }
    Write-Host ''
    Choix 'Numéro' 'un site de la liste'
    Choix 'Nom' 'un nouveau site'
    $c = ([string](Read-Host '  Site')).Trim()
    if ($c -match '^\d+$' -and [int]$c -ge 1 -and [int]$c -le $liste.Count) { $site = $liste[[int]$c - 1].Name } else { $site = $c }
} else { $site = ([string](Read-Host '  Nom du site')).Trim() }
$site = ($site -replace '[\\/:*?"<>|]', '-').Trim(' ', '.')
if (-not $site) { throw 'aucun site.' }
$dossier = Join-Path (Join-Path $Sites $site) 'Inventaire PC'
if (-not (Test-Path -LiteralPath $dossier)) { New-Item -ItemType Directory -Path $dossier -Force | Out-Null }
$tableau = Join-Path $dossier "Inventaire materiel - $site.csv"

Etape 2 0 'Que lire ?'
Choix '1' 'ce PC (Entrée = 1)'
Choix '2' 'plusieurs machines Windows, physiques ou VM, depuis ce PC'
if (([string](Read-Host '  Choix')).Trim() -eq '2') {
    $lignes = @(Inventorier-Reseau $site $dossier)
} else {
    Titre 'Lecture de ce PC (quelques secondes)'
    $f = Lire-Machine $site
    Info 'Machine' "$($f.nom) · $(if ($f.virtuel) { "virtuelle ($($f.virtuel))" } else { "$($f.fabricant) $($f.modele)" })" 'Green'
    Info 'Windows' "$($f.windows) (build $($f.build))"
    Info 'Mémoire' "$($f.memoire) Go"
    if ($f.materiel) {
        $ligne = Ligne-Tableau $f '' ''
        if ($f.serie) { Info 'N° de série' $f.serie }
        foreach ($c in 'BIOS', 'Barrettes', 'Carte graphique', 'Écrans', 'Carte RAID', 'VM hébergées') { if ($ligne.$c) { Info $c $ligne.$c } }
    }
    foreach ($v in $f.volumes) { Info "Disque $($v.lettre)" "$($v.libre) Go libres sur $($v.total) Go" }
    foreach ($c in $f.cartes) { if ($c.branchee) { Info "Réseau $($c.nom)" "$($c.ips -join ', ') · $($c.vitesse) Mb/s · $($c.mac)" } }
    foreach ($v in $f.video) { Info 'Service vidéo' "$($v.nom) : $(if ($v.marche) { 'en marche' } else { 'arrêté' })" $(if ($v.marche) { 'White' } else { 'Yellow' }) }
    if (@($f.disques | Where-Object { $_.etat }).Count -eq 0) { Note 'Santé des disques non lue : relancez par clic droit › Exécuter en tant qu''administrateur pour l''avoir.' 'Yellow' }
    Enregistrer $f $dossier
    $lignes = @(Ligne-Tableau $f '' '')
}
Ecrire-Tableau $tableau $Colonnes { param($avant) Fusionner $avant $lignes | Sort-Object Machine }
# Les composants des machines relues remplacent les leurs, les autres restent.
$relues = @($script:Fiches | ForEach-Object { $_.nom }); $pieces = @($script:Fiches | ForEach-Object { Lignes-Composants $_ })
$composants = Join-Path $dossier "Composants - $site.csv"
if ($pieces.Count) { Ecrire-Tableau $composants $ColonnesComposants { param($avant) @($avant | Where-Object { $relues -notcontains $_.Machine }) + $pieces | Sort-Object Machine, Composant, Emplacement } }

Titre 'Terminé'
Info 'Tableau pour Excel' $tableau 'Green'
if ($pieces.Count) { Info 'Détail des composants' $composants 'Green' }
Write-Host ''
Note 'Ensuite, dans l''outil : Importer › Inventaire des PC et serveurs, et choisissez les fichiers .json du même dossier.'
Note 'Ces fichiers décrivent le site : gardez-les en local, ne les partagez pas.' 'Yellow'
[void](Read-Host '  Entrée pour fermer')
