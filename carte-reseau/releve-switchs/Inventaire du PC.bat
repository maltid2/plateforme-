@echo off
rem Inventaire de ce PC pour Cartovigie : double-cliquez sur ce fichier.
rem Tout le programme est dans ce fichier (partie PowerShell plus bas).
title Inventaire du PC - Cartovigie
chcp 65001 >nul
set "CARTO_ICI=%~dp0"
set "CARTO_BAT=%~f0"
echo Demarrage...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $c=[IO.File]::ReadAllText($env:CARTO_BAT,[Text.Encoding]::UTF8); $i=$c.IndexOf('#DEBUT'+'_POWERSHELL'); Invoke-Expression $c.Substring($i) } catch { Write-Host ''; Write-Host 'ERREUR :' $_.Exception.Message -ForegroundColor Red; Write-Host $_.InvocationInfo.PositionMessage -ForegroundColor Yellow; Write-Host ''; Read-Host 'Entree pour fermer' }"
if errorlevel 9009 (echo PowerShell introuvable sur ce PC. & pause)
exit /b

#DEBUT_POWERSHELL
# Inventaire matériel pour Cartovigie (lancé par « Inventaire du PC.bat »).
#
# Deux façons de faire :
#   1. ce PC : à lancer sur chaque serveur, archiveur ou poste, depuis un dossier partagé
#      ou une clé USB : tous s'ajoutent au même tableau ;
#   2. plusieurs machines ou VM Windows depuis ce PC, avec un compte administrateur.
#
# Ce qu'il fait, et seulement cela :
#   - il LIT la fiche de chaque machine : nom, physique ou virtuelle, modèle, numéro de
#     série, Windows, processeur, mémoire, disques, cartes réseau (IP, MAC, vitesse),
#     synchronisation de l'heure (et son décalage), état des services Genetec / Milestone ;
#   - il lit dans l'Observateur d'événements les erreurs des 30 derniers jours (journaux Système
#     et Application) : numéro, source, nombre et date, sans recopier les messages. Le journal
#     Sécurité (qui se connecte, quand) n'est jamais lu ;
#   - sur une machine PHYSIQUE, en plus : barrettes de mémoire, disques (usure, heures de
#     marche), carte RAID, carte graphique, écrans, BIOS, et les VM d'un hôte Hyper-V ;
#   - il écrit, dans « Sites › votre site › Inventaire PC » : un fichier .json par machine
#     (pour l'outil) et deux tableaux pour Excel, « Inventaire materiel - SITE.csv » (une
#     ligne par machine) et « Composants - SITE.csv » (une ligne par composant physique).
#     « Evenements - SITE.csv » donne le détail des erreurs de Windows.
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
$Version = '1.8'
$Inv = [Globalization.CultureInfo]::InvariantCulture

# ---------------- affichage commun : début (le même bloc dans les 4 scripts, un essai le vérifie) ----------------
function Titre($t) { Write-Host ''; Write-Host "  $t " -ForegroundColor White -NoNewline; Write-Host ('─' * [Math]::Max(4, 71 - $t.Length)) -ForegroundColor DarkGray }
function Etape($n, $total, $t) {
    Write-Host ''; Write-Host "  Étape $n$(if ($total) { "/$total" }) " -ForegroundColor Green -NoNewline
    Write-Host " $t " -ForegroundColor White -NoNewline; Write-Host ('─' * [Math]::Max(4, 60 - $t.Length)) -ForegroundColor DarkGray
}
function Fenetre($t) { try { $Host.UI.RawUI.WindowTitle = $t } catch {} }
function Banniere($nom, $version, $role) {
    Fenetre "$nom - Cartovigie"
    Write-Host ''; Write-Host ('  ' + '═' * 74) -ForegroundColor DarkCyan
    Write-Host '   INEO' -ForegroundColor Green -NoNewline; Write-Host '  Cartovigie' -ForegroundColor Gray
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
$script:CompteActuel = $false; $script:SansJournaux = $false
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

# ---------- la synchronisation de l'heure ----------
# L'adresse d'un serveur de temps du site. Un serveur public n'est jamais interrogé.
function Adresse-Privee([string]$nom) {
    if (-not $nom -or $nom -match '\s|windows\.com|ntp\.org|nist\.gov|google|cloudflare|apple\.com') { return '' }
    try { $ips = @([Net.Dns]::GetHostAddresses($nom) | Where-Object { $_.AddressFamily -eq 'InterNetwork' } | ForEach-Object { $_.IPAddressToString }) } catch { return '' }
    if ($ips.Count -and -not @($ips | Where-Object { $_ -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)' }).Count) { return $ips[0] }
    return ''
}
# Décalage en secondes avec un serveur de temps, ou -1 s'il ne répond pas.
function Ecart-Serveur([string]$ip) {
    $v = @()
    try { foreach ($l in @(& w32tm.exe /stripchart "/computer:$ip" /samples:3 /period:1 /dataonly 2>$null)) { if ($l -match '([+-]\d+[.,]\d+)s') { $v += [Math]::Abs([double]::Parse($Matches[1].Replace(',', '.'), $Inv)) } } } catch {}
    if ($v.Count) { [Math]::Round(($v | Sort-Object)[0], 1) } else { -1 }
}
# Décalage en secondes entre la machine lue à distance et ce PC.
function Ecart-Machine {
    $debut = Get-Date; $o = Lire 'Win32_OperatingSystem' | Select-Object -First 1; $marge = ((Get-Date) - $debut).TotalSeconds / 2
    if (-not $o -or $o.LocalDateTime -isnot [datetime]) { return $null }
    $e = [Math]::Abs(($o.LocalDateTime - $debut.AddSeconds($marge)).TotalSeconds)
    if ($e -le $marge + 1) { 0 } else { [Math]::Round($e, 1) }   # en dessous, c'est le temps de la mesure
}
# D'où vient l'heure, si elle est synchronisée, et de combien elle est décalée.
#   mode : NTP (serveur choisi), NT5DS (le domaine), NoSync · muet : le serveur de temps ne répond pas
function Lire-Heure($services, $journaux) {
    $h = @{ mode = ''; serveur = ''; source = ''; synchro = ''; muet = $false; ecart = $null; reference = '' }
    $cle = 'SYSTEM\CurrentControlSet\Services\W32Time\Parameters'
    $h.mode = Texte (Lire-Registre $cle 'Type')
    if ($h.mode -ne 'NT5DS') { $h.serveur = Texte ((Lire-Registre $cle 'NtpServer') -replace ',0x[0-9a-f]+', '') }
    if ($h.mode -eq 'NoSync') { $h.synchro = 'non' }
    if ($script:Session) { $h.ecart = Ecart-Machine; $h.reference = $env:COMPUTERNAME }
    $w = $services | Where-Object { $_.Name -eq 'W32Time' } | Select-Object -First 1
    if ($w -and $w.State -ne 'Running') { $h.synchro = 'arrete'; return $h }
    $source = ''
    # À distance, w32tm ne marche qu'avec le compte Windows actuel ; sinon, le journal dit la dernière synchronisation.
    if (-not $script:Session -or $script:CompteActuel) {
        try {
            $s = @(if ($script:Session) { & w32tm.exe /query /source "/computer:$($script:Session.ComputerName)" 2>$null } else { & w32tm.exe /query /source 2>$null })
            if ($LASTEXITCODE -eq 0 -and $s.Count) { $source = Texte ($s[0] -replace ',0x[0-9a-f]+', '') }
        } catch {}
    }
    if ($source) {
        # « Local CMOS Clock », « Free-running System Clock », et leurs traductions.
        if ($source -match 'CMOS|Free-running|libre') { $h.source = 'horloge interne'; $h.synchro = 'non' } else { $h.source = $source; if (-not $h.synchro) { $h.synchro = 'oui' } }
    } elseif ($journaux.synchro -and -not $h.synchro) { $h.synchro = $journaux.synchro; $h.source = $journaux.source }
    if (-not $script:Session) {
        $ip = Adresse-Privee $(if ($h.synchro -eq 'oui') { $h.source } else { ($h.serveur -split '\s')[0] })
        if ($ip) { $e = Ecart-Serveur $ip; if ($e -lt 0) { $h.muet = $true } else { $h.ecart = $e; $h.reference = $ip } }
    }
    return $h
}
$EcartMax = 5         # secondes : au-delà, une vidéo ne se recoupe plus avec les autres
$EcartCritique = 300  # 5 minutes : au-delà, un domaine Windows refuse les connexions (réglage d'origine)
function Etat-Heure($h) {
    if ($null -ne $h.ecart -and $h.ecart -ge $EcartMax) { return "DÉCALÉE de $(Duree $h.ecart)$(if ($h.ecart -ge $EcartCritique) { ' (CRITIQUE)' })" }
    if ($h.synchro -eq 'non') { return 'NON synchronisée' }
    if ($h.synchro -eq 'arrete') { return 'Service de temps arrêté' }
    if ($h.muet) { return 'Serveur de temps muet' }
    if ($h.synchro -eq 'oui') { return 'Synchronisée' }
    if ($null -ne $h.ecart) { return 'À l''heure (source non lue)' }
    return 'Non vérifiée'
}

# ---------- l'Observateur d'événements ----------
$JoursJournal = 30
# Ce que l'on sait expliquer. Le reste est seulement compté (« autre »).
$Reperes = @(
    @{ type = 'arret';          journal = 'System';      source = 'Kernel-Power$|^EventLog$';                 ids = 41, 6008;                         nom = 'Arrêt brutal' }
    @{ type = 'ecran-bleu';     journal = 'System';      source = 'WER-SystemErrorReporting$|^BugCheck$';     ids = , 1001;                           nom = 'Écran bleu' }
    @{ type = 'disque-panne';   journal = 'System';      source = '^disk$';                                   ids = , 52;                             nom = 'Panne de disque annoncée' }
    @{ type = 'disque';         journal = 'System';      source = '^disk$';                                   ids = 7, 11, 51, 153, 154;              nom = 'Erreur de disque' }
    @{ type = 'disque';         journal = 'System';      source = 'stor|scsi|raid|ahci|nvme|sas';             ids = 11, 129;                          nom = 'Erreur de disque' }
    @{ type = 'fichiers';       journal = 'System';      source = 'ntfs$';                                    ids = , 55;                             nom = 'Disque à réparer (fichiers abîmés)' }
    @{ type = 'materiel';       journal = 'System';      source = 'WHEA-Logger$';                             ids = 18, 19, 47;                       nom = 'Erreur matérielle (processeur, mémoire)' }
    @{ type = 'ip-double';      journal = 'System';      source = '^Tcpip$';                                  ids = 4198, 4199;                       nom = 'Adresse IP en double' }
    @{ type = 'memoire';        journal = 'System';      source = 'Resource-Exhaustion-Detector$';            ids = , 2004;                           nom = 'Mémoire saturée' }
    @{ type = 'service';        journal = 'System';      source = '^Service Control Manager$';                ids = 7000, 7022, 7023, 7024, 7031, 7034; nom = 'Service en échec' }
    @{ type = 'heure';          journal = 'System';      source = 'Time-Service$|^W32Time$';                  ids = 36, 47, 50, 134;                  nom = 'Serveur de temps perdu' }
    @{ type = 'journal-efface'; journal = 'System';      source = 'Eventlog$';                                ids = , 104;                            nom = 'Journal effacé' }
    @{ type = 'base-disque';    journal = 'Application'; source = '^MSSQL';                                   ids = 823, 824, 825;                    nom = 'Base SQL : erreur de lecture du disque' }
    @{ type = 'base-pleine';    journal = 'Application'; source = '^MSSQL';                                   ids = 1105, 1827, 9002;                 nom = 'Base SQL pleine' }
    @{ type = 'appli';          journal = 'Application'; source = '^Application (Error|Hang)$';               ids = 1000, 1002;                       nom = 'Logiciel planté' }
)
# Avertissements et informations utiles aussi (les erreurs sont toutes lues). 35 : heure synchronisée.
# 1074, 6006, 6005 : arrêt demandé, arrêt propre, démarrage. Ils disent si un redémarrage était voulu.
$Avertissements = @{ System = @(19, 35, 36, 47, 50, 51, 104, 129, 134, 153, 1074, 2004, 6005, 6006); Application = @() }
$Logiciels = 'Genetec|Milestone|XProtect|VideoOS'

function Lire-Evenements([string]$journal, [datetime]$depuis) {
    $ids = @($Avertissements[$journal])
    if ($script:Session) {
        # Le texte des messages est long à préparer à distance : si la machine n'y arrive pas, on lit sans lui.
        foreach ($message in ',Message', '') { try {
        $q = "SELECT EventCode,SourceName,TimeGenerated,InsertionStrings$message FROM Win32_NTLogEvent WHERE Logfile='$journal' AND TimeGenerated>='$($depuis.ToUniversalTime().ToString('yyyyMMddHHmmss')).000000+000' AND (EventType=1$(@($ids + 41 | ForEach-Object { " OR EventCode=$_" }) -join ''))"
        return @(Get-CimInstance -CimSession $script:Session -Query $q -OperationTimeoutSec 120 -ErrorAction Stop | ForEach-Object { @{ source = [string]$_.SourceName; id = [int]$_.EventCode; date = $_.TimeGenerated; textes = @($_.InsertionStrings); message = [string]$_.Message } })
        } catch { if (-not $message -or "$_" -match 'denied|refus|0x80070005') { throw } } }
    }
    $tous = @(); $filtres = @(@{ LogName = $journal; StartTime = $depuis; Level = 1, 2 })
    if ($ids.Count) { $filtres += @{ LogName = $journal; StartTime = $depuis; Level = 0, 3, 4; Id = $ids } }
    foreach ($f in $filtres) {
        try { $tous += @(Get-WinEvent -FilterHashtable $f -MaxEvents 3000 -ErrorAction Stop | ForEach-Object { @{ source = [string]$_.ProviderName; id = [int]$_.Id; date = $_.TimeCreated; textes = @($_.Properties | ForEach-Object { $_.Value }); message = [string]$_.Message } }) }
        catch { if ("$($_.FullyQualifiedErrorId)" -notmatch 'NoMatchingEventsFound') { throw } }
    }
    return $tous
}
# Le message de Windows, mot pour mot sur une ligne, sans les comptes, les adresses e-mail ni les mots de passe.
function Message-Propre([string]$t, $textes) {
    if (-not $t.Trim()) { $t = @($textes | ForEach-Object { [string]$_ } | Where-Object { $_ }) -join ' · ' }
    $t = ($t -replace '[\u200E\u200F]', '' -replace '\s+', ' ').Trim()
    $t = $t -replace '(?i)\b(password|passwd|pwd|mot de passe|secret|token)(\s*[=:]\s*)("[^"]*"|\S+)', '$1$2(masqué)'
    $t = $t -replace '(?i)([A-Z]:\\(?:Users|Utilisateurs)\\)[^\\"]{1,40}(?=\\)', '$1(masqué)' -replace '(?i)([A-Z]:\\(?:Users|Utilisateurs)\\)(?!\(masqué\))[^\\"\s]+', '$1(masqué)'
    $t = $t -replace 'S-1-5-21(-\d+)+', '(compte masqué)' -replace '[\w.+-]+@[\w-]+(\.[\w-]+)+', '(e-mail masqué)' -replace "(?i)\b(user|utilisateur|login|account|compte)( ?: ?| )(['""«]) ?[^'""»]+ ?(['""»])", '$1$2$3masqué$4'
    $t = $t -replace '(?i)(?<![\\\w:.%{-])(?!(?:NT|AUTHORITY|BUILTIN|Microsoft|Windows)\\)[\w-]+(?:\.[\w-]+)*\\[\w.$-]+(?![\\\w.$-])', '(compte masqué)'
    if ($t.Length -gt 500) { $t = $t.Substring(0, 499) + '…' }
    return ($t -replace '^(?=[=+@-])', "'")   # sinon Excel y verrait une formule
}
# Le code d'erreur donné avec l'événement ; l'outil l'explique.
function Code-Evenement($e, [string]$type) {
    $t = @($e.textes | ForEach-Object { [string]$_ })
    if ($type -eq 'service' -and ($t -join ' ') -match '%%(\d+)') { return $Matches[1] }
    if ($type -eq 'appli' -and $e.id -eq 1000 -and $t.Count -gt 6 -and $t[6] -match '^(0x)?([0-9a-f]{8})$') { return '0x' + $Matches[2].ToLower() }
    if ($type -eq 'ecran-bleu' -and $t.Count -and $t[0] -match '^0x([0-9a-f]{1,8})\b') { return '0x{0:x}' -f [Convert]::ToInt64($Matches[1], 16) }
    return ''
}
# L'heure de la coupure, notée au redémarrage par l'événement 6008 (Windows l'écrit chaque minute sur le disque).
function Date-Coupure($textes, [datetime]$retour) {
    $heure, $jour = @($textes)[0, 1] | ForEach-Object { ([string]$_ -replace '[\u200E\u200F]', '' -replace '[\u202F\u00A0]', ' ').Trim() }
    if (-not $heure -or -not $jour) { return $null }
    $choix = @(foreach ($c in (Get-Culture).Name, 'fr-FR', 'en-US', 'en-GB') {
        $d = [datetime]::MinValue
        if ([datetime]::TryParse("$jour $heure", [Globalization.CultureInfo]$c, 'None', [ref]$d) -and $d -le $retour.AddMinutes(1)) { $d }
    })
    return ($choix | Sort-Object -Descending | Select-Object -First 1)   # 03/11 ou 11/03 : la plus proche du retour
}
# Les redémarrages voulus : demandés par quelqu'un, par Windows Update ou par une tâche. Ce ne sont pas des coupures.
#   attente : les demandes dont l'arrêt propre n'a pas été noté
function Lire-Redemarrages($liste) {
    $voulus = @(); $attente = @(); $demande = $null; $propre = $null
    $utiles = @($liste | Where-Object { ($_.id -eq 1074 -and $_.source -match 'User32$') -or (6005, 6006 -contains $_.id -and $_.source -match 'EventLog$') })
    foreach ($e in @($utiles | Sort-Object { $_.date }, { $_.id -ne 1074 }, { -$_.id })) {
        if ($e.id -eq 1074) {
            if ($demande -and -not $propre -and ($e.date - $demande.date).TotalMinutes -gt 10) { $attente += $demande; $demande = $null }
            if (-not $demande) { $demande = $e }
        } elseif ($e.id -eq 6006) { $propre = $e }
        else {
            if ($propre) { $voulus += Redemarrage $demande $propre.date $e.date } elseif ($demande) { $attente += $demande }
            $demande = $null; $propre = $null
        }
    }
    if ($propre) { $voulus += Redemarrage $demande $propre.date $null } elseif ($demande) { $attente += $demande }
    return @{ voulus = $voulus; attente = $attente }
}
function Redemarrage($demande, $debut, $retour, [bool]$bloque = $false) {
    $r = @{ debut = $debut; retour = $retour; qui = ''; programme = ''; message = ''; bloque = $bloque }
    if ($demande) {
        $t = @($demande.textes | ForEach-Object { [string]$_ }); $r.message = Message-Propre $demande.message $demande.textes
        if ($t.Count -and $t[0] -match '([^\\/]+\.exe)') { $r.programme = $Matches[1] }
        # Le compte sert seulement à savoir si c'est quelqu'un ou Windows : il n'est pas gardé.
        $r.qui = if ("$($r.programme) $($r.message)" -match 'TrustedInstaller|wuauclt|MoUso|UsoClient|Windows ?Update') { 'windows-update' } elseif ($t.Count -gt 6 -and $t[6] -notmatch 'AUTHORITY|AUTORITE|^SYST') { 'personne' } else { 'automatique' }
    }
    return $r
}
function Iso($d) { if ($d) { $d.ToString('yyyy-MM-ddTHH:mm:ss') } else { '' } }
# Une coupure laisse deux traces au redémarrage (41 et 6008) : on en fait une seule, avec son début, son retour et sa cause.
#   $connus : les autres erreurs, pour dire ce qui s'est passé dans l'heure d'avant
function Lire-Coupures($traces, $connus) {
    $liste = @(); $a = $null
    foreach ($e in @($traces | Sort-Object { $_.date })) {
        if (-not $a -or $a.ids -contains $e.id -or ($e.date - $a.retour).TotalMinutes -gt 10) { $a = @{ ids = @(); retour = $e.date; debut = $null; code = ''; cause = 'inconnue'; message = '' }; $liste += $a }
        $a.ids += $e.id
        if ($e.id -eq 6008) { $a.debut = Date-Coupure $e.textes $a.retour; $a.message = Message-Propre $e.message $e.textes; continue }
        if (-not $a.message) { $a.message = Message-Propre $e.message $e.textes }
        $t = @($e.textes | ForEach-Object { [string]$_ })
        if ($t.Count -and $t[0] -match '^[1-9]\d{0,9}$') { $a.code = '0x{0:x}' -f [long]$t[0]; $a.cause = 'ecran-bleu' }
        elseif ($t.Count -gt 6 -and $t[6] -match '^[1-9]\d*$') { $a.cause = 'bouton' }
    }
    return @($liste | Sort-Object { $_.retour } -Descending | ForEach-Object {
        $debut = $_.debut
        $avant = @(if ($debut) { $connus | Where-Object { $_.date -le $debut.AddMinutes(1) -and $_.date -ge $debut.AddHours(-1) } | Sort-Object { $_.date } -Descending | ForEach-Object { "$($_.date.ToString('HH:mm')) $($_.quoi)" } | Select-Object -Unique -First 4 })
        @{ debut = Iso $debut; retour = Iso $_.retour; cause = $_.cause; code = $_.code; message = $_.message; avant = $avant }
    })
}
# Quel disque, quelle adresse, quel service ou quel logiciel.
function Detail-Evenement([string]$type, $textes) {
    $tout = (@($textes) | ForEach-Object { [string]$_ }) -join ' '
    switch ($type) {
        { $_ -match '^disque' } { if ($tout -match 'Harddisk(\d+)') { return "disque $($Matches[1])" } }
        'ip-double' { $ip = if ($tout -match '\d+\.\d+\.\d+\.\d+') { $Matches[0] }; $mac = if ($tout -match '([0-9A-F]{2}[:-]){5}[0-9A-F]{2}') { " (l'autre appareil : $($Matches[0]))" }; return "$ip$mac" }
        { $_ -match '^(service|appli)$' } { $t = Texte @($textes)[0]; return $t.Substring(0, [Math]::Min(80, $t.Length)) }
    }
    return ''
}
# Les erreurs regroupées par sorte : leur nombre, la date et l'heure de chacune (les 30 dernières), et la dernière log mot pour mot.
#   synchro, source : ce que le service de temps a dit en dernier
function Lire-Journaux {
    $j = @{ jours = $JoursJournal; lus = @(); evenements = @(); coupures = @(); redemarrages = @(); synchro = ''; source = '' }
    $groupes = @{}; $derniere = $null; $traces = @(); $connus = @(); $voulus = @(); $attente = @()
    foreach ($journal in 'System', 'Application') {
        try { $liste = @(Lire-Evenements $journal (Get-Date).AddDays(-$JoursJournal)) } catch { break }   # refusé, ou trop long : on n'insiste pas
        $j.lus += $journal
        if ($journal -eq 'System') { $r = Lire-Redemarrages $liste; $voulus = @($r.voulus); $attente = @($r.attente) }
        foreach ($e in $liste) {
            if ($e.source -match 'Time-Service$|^W32Time$' -and (35, 36 -contains $e.id) -and (-not $derniere -or $e.date -gt $derniere.date)) { $derniere = $e }
            if (35, 1074, 6005, 6006 -contains $e.id -and $e.source -match 'Time-Service$|^W32Time$|User32$|EventLog$') { continue }
            $type = ''
            foreach ($x in $Reperes) { if ($x.journal -eq $journal -and $x.ids -contains $e.id -and $e.source -match $x.source) { $type = $x.type; break } }
            if (-not $type) {
                if ($Avertissements[$journal] -contains $e.id -and $e.source -notmatch $Logiciels) { continue }   # même numéro, autre sujet
                $type = if ($e.source -match $Logiciels) { 'video' } else { 'autre' }
            }
            if ($type -eq 'arret') { $traces += $e; continue }
            $source = $e.source -replace '^Microsoft-Windows-', ''; $detail = Detail-Evenement $type $e.textes; $code = Code-Evenement $e $type
            # Un service coupé ou lent parce que l'on redémarre la machine n'est pas une panne.
            if ('service', 'appli', 'video', 'heure' -contains $type -and @($voulus | Where-Object { $e.date -ge $_.debut.AddMinutes(-2) -and $_.retour -and $e.date -le $_.retour.AddMinutes(5) }).Count) { $detail = "$(Nom-Evenement $type)$(if ($detail) { " : $detail" })"; $type = 'redemarrage' }
            # Le logiciel vidéo et les erreurs inconnues : seul leur texte les distingue (sans ses chiffres, qui changent à chaque fois).
            $message = ''; if ('video', 'autre' -contains $type) { $message = Message-Propre $e.message $e.textes }
            $cle = "$type|$source|$($e.id)|$detail|$code|$($message -replace '[0-9a-f]*\d[0-9a-f]*', '#')"
            if (-not $groupes[$cle]) { $groupes[$cle] = @{ type = $type; source = $source; id = $e.id; detail = $detail; code = $code; dates = @(); derniere = $e } }
            $groupes[$cle].dates += $e.date; if ($e.date -gt $groupes[$cle].derniere.date) { $groupes[$cle].derniere = $e }
            if ('autre', 'heure', 'ecran-bleu', 'appli', 'redemarrage' -notcontains $type) { $connus += @{ date = $e.date; quoi = "$(Nom-Evenement $type)$(if ($detail) { " ($detail)" })" } }
        }
    }
    if ($derniere) { if ($derniere.id -eq 35) { $j.synchro = 'oui'; $j.source = (Texte @($derniere.textes)[0]) -replace '[ ,].*$', '' } else { $j.synchro = 'non' } }
    $tries = @($groupes.Values | Sort-Object { -$_.dates.Count }, { $_.type }, { $_.id })
    $j.evenements = @(@($tries | Where-Object { $_.type -ne 'autre' } | Select-Object -First 40) + @($tries | Where-Object { $_.type -eq 'autre' } | Select-Object -First 10) | ForEach-Object {
        $dates = @($_.dates | Sort-Object -Descending | ForEach-Object { $_.ToString('yyyy-MM-ddTHH:mm:ss') })
        @{ type = $_.type; source = $_.source; id = $_.id; detail = $_.detail; code = $_.code; message = (Message-Propre $_.derniere.message $_.derniere.textes); nombre = $dates.Count; dernier = $dates[0]; fois = @($dates | Select-Object -First 30) } })
    $coupures = @()
    foreach ($c in @(Lire-Coupures $traces $connus)) {
        # Redémarrage demandé, mais Windows n'a pas fini de s'arrêter et a été coupé : voulu aussi, à part.
        $fin = [datetime]$c.retour; $debut = if ($c.debut) { [datetime]$c.debut } else { $fin }
        $d = @($attente | Where-Object { $_.date -ge $debut.AddHours(-1) -and $_.date -le $fin })
        if ($d.Count) { $voulus += Redemarrage $d[-1] $debut $fin $true; $attente = @($attente | Where-Object { $d -notcontains $_ }) } else { $coupures += $c }
    }
    # Arrêt demandé sans redémarrage noté (« démarrage rapide » de Windows, ou encore éteint).
    foreach ($d in $attente) { $voulus += Redemarrage $d $d.date $null }
    $j.redemarrages = @($voulus | Sort-Object { $_.debut } -Descending | Select-Object -First 30 | ForEach-Object { $_.debut = Iso $_.debut; $_.retour = Iso $_.retour; $_ })
    if ($coupures.Count) {
        $t = @($traces | Sort-Object { $_.id }, { $_.date })[-1]; $t41 = @($traces | Where-Object { $_.id -eq 41 } | Sort-Object { $_.date }); if ($t41.Count) { $t = $t41[-1] }
        $j.coupures = @($coupures | Select-Object -First 30)
        $j.evenements = @(@{ type = 'arret'; source = $t.source -replace '^Microsoft-Windows-', ''; id = $t.id; detail = ''; code = ''; message = (Message-Propre $t.message $t.textes); nombre = $coupures.Count; dernier = $(if ($coupures[0].debut) { $coupures[0].debut } else { $coupures[0].retour }); fois = @() }) + $j.evenements
    }
    return $j
}
function Nom-Evenement([string]$type) {
    if ($type -eq 'video') { return 'Erreur du logiciel vidéo' }
    if ($type -eq 'redemarrage') { return 'Pendant un redémarrage voulu' }
    foreach ($x in $Reperes) { if ($x.type -eq $type) { return $x.nom } }
    return 'Autre erreur'
}
# À partir de combien de fois en 30 jours c'est « à vérifier », « important », « critique » (0 : jamais).
# Ce sont nos seuils, pas ceux de Microsoft. L'outil a les mêmes (src/journaux.ts), un essai le contrôle.
$Seuils = @{
    'disque-panne'   = 0, 0, 1;  'base-disque'    = 0, 0, 1;  'base-pleine'    = 0, 0, 1
    'ecran-bleu'     = 0, 1, 3;  'arret'          = 1, 3, 6;  'materiel'       = 0, 1, 10
    'disque'         = 1, 10, 50; 'fichiers'      = 0, 1, 10; 'memoire'        = 0, 1, 10
    'ip-double'      = 0, 1, 20; 'heure'          = 5, 20, 0; 'journal-efface' = 1, 0, 0
    'service'        = 5, 20, 0; 'service-video'  = 0, 1, 5;  'appli'          = 5, 20, 0
    'appli-video'    = 0, 1, 5;  'video'          = 5, 50, 0
}
$Conseils = @{
    'disque-panne' = 'Sauvegarder tout de suite et remplacer le disque'; 'base-disque' = 'Sauvegarder la base et contrôler le disque'
    'base-pleine' = 'Purger les anciens événements ou agrandir la base'; 'ecran-bleu' = 'Noter le code, mettre les pilotes à jour, tester la mémoire'
    'arret' = 'Contrôler l''onduleur et l''alimentation'; 'materiel' = 'Lancer le test du fabricant, regarder les températures'
    'disque' = 'Contrôler le disque, son câble et la carte RAID'; 'fichiers' = 'Sauvegarder, puis vérifier le disque (chkdsk) hors exploitation'
    'memoire' = 'Voir quel logiciel prend la mémoire'; 'ip-double' = 'Chercher l''autre appareil par sa MAC et changer son adresse'
    'heure' = 'Contrôler le serveur de temps (UDP 123)'; 'journal-efface' = 'Vérifier que c''était voulu'
    'service' = 'Voir s''il tourne maintenant (services.msc), lire la log et son code'; 'redemarrage' = 'Rien, si le service ou le logiciel est reparti ensuite'; 'appli' = 'Mettre le logiciel à jour'; 'video' = 'Lire la log ; si elle revient, la transmettre au support'
}
$Gravites = 'CRITIQUE', 'Important', 'À vérifier', 'Information'
$Couleurs = @{ 'CRITIQUE' = 'Red'; 'Important' = 'Yellow'; 'À vérifier' = 'White'; 'Information' = 'DarkGray' }
# Un service ou un logiciel en échec est plus grave si c'est celui de la vidéo.
function Cle-Evenement($e) { if ('service', 'appli' -contains $e.type -and $e.detail -match $Logiciels) { "$($e.type)-video" } else { $e.type } }
function Gravite([string]$cle, [int]$n) {
    $s = $Seuils[$cle]; if (-not $s) { return 'Information' }
    for ($k = 2; $k -ge 0; $k--) { if ($s[$k] -and $n -ge $s[$k]) { return $Gravites[2 - $k] } }
    return 'Information'
}
# « à vérifier dès 1, important dès 3, critique dès 6 »
function Texte-Seuils([string]$cle) {
    $s = $Seuils[$cle]; if (-not $s) { return '' }
    $noms = 'à vérifier', 'important', 'critique'
    return (@(0, 1, 2 | Where-Object { $s[$_] } | ForEach-Object { "$($noms[$_]) dès $($s[$_])" }) -join ', ')
}
# Un constat par sorte d'erreur, du plus grave au moins grave.
function Constats-Journaux($j) {
    $c = @{}
    foreach ($e in $j.evenements) {
        $cle = Cle-Evenement $e
        if (-not $c[$cle]) { $c[$cle] = @{ cle = $cle; nom = (Nom-Evenement $e.type); nombre = 0; dernier = ''; details = @() } }
        $c[$cle].nombre += $e.nombre; if ($e.dernier -gt $c[$cle].dernier) { $c[$cle].dernier = $e.dernier }
        if ($e.detail -and $c[$cle].details -notcontains $e.detail) { $c[$cle].details += $e.detail }
    }
    foreach ($x in $c.Values) { $x.gravite = Gravite $x.cle $x.nombre }
    return @($c.Values | Sort-Object { [array]::IndexOf($Gravites, $_.gravite) }, { -$_.nombre }, { $_.cle })
}
# La gravité la plus haute de la machine.
function Pire-Gravite($j) { if (-not $j.lus.Count) { return '' }; $c = @(Constats-Journaux $j); if ($c.Count) { $c[0].gravite } else { 'Rien' } }
# « CRITIQUE : Base SQL pleine x1 | Important : Arrêt brutal x3 »
function Resume-Journaux($j) {
    if (-not $j.lus.Count) { return 'Non lus' }
    $c = @(Constats-Journaux $j | Where-Object { $_.gravite -ne 'Information' })
    if (-not $c.Count) { return 'Rien à signaler' }
    return (@($Gravites | ForEach-Object { $g = $_; $l = @($c | Where-Object { $_.gravite -eq $g }); if ($l.Count) { "$g : " + (@($l | ForEach-Object { "$($_.nom) x$($_.nombre)" }) -join ', ') } }) -join ' | ')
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
    $journaux = if ($script:SansJournaux) { $null } else { Lire-Journaux }
    $materiel = if ($virtuel) { $null } else { Lire-Materiel $bios $services }
    return @{
        format = 'topologie-inventaire-pc'; version = 1; site = $site; date = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        nom = [string]$pc.Name; virtuel = $virtuel; hote = $hote
        fabricant = (Utile $pc.Manufacturer); modele = (Utile $pc.Model); serie = (Utile $bios.SerialNumber)
        windows = (Texte $os.Caption); build = [string]$os.BuildNumber; serveur = ([int]$os.ProductType -ne 1)
        edition = (Lire-Registre 'SOFTWARE\Microsoft\Windows NT\CurrentVersion' 'EditionID')
        installe = (DateWmi $os.InstallDate); demarre = (DateWmi $os.LastBootUpTime); correctif = $correctif
        processeur = (Texte ($cpu | Select-Object -First 1).Name); processeurs = $cpu.Count; coeurs = $coeurs; memoire = [Math]::Round([double]$pc.TotalPhysicalMemory / 1GB)
        volumes = $volumes; disques = @(Lire-Disques (-not $virtuel)); materiel = $materiel; cartes = @(Lire-Cartes); heure = (Lire-Heure $services $journaux); journaux = $journaux; video = $video
    }
}

# ---------- les tableaux pour Excel, mis à jour à chaque passage ----------
# Une ligne par machine.
$Colonnes = 'Machine', 'Adresse', 'Type', 'Physique ou virtuelle', 'Hôte', 'Fabricant', 'Modèle', 'N° de série', 'Windows', 'Build', 'Processeur', 'Processeurs', 'Coeurs', 'Mémoire (Go)',
    'Format', 'BIOS', 'Barrettes', 'Carte graphique', 'Écrans', 'Carte RAID', 'VM hébergées',
    'Disques', 'Disques total (Go)', 'Disques libre (Go)', 'IP', 'MAC', 'Vitesse (Mb/s)', 'Services vidéo', 'Heure', 'Serveur de temps', 'Écart (s)', 'Événements : gravité', 'Observateur d''événements (30 j)', 'Démarré le', 'Dernier correctif', 'Inventaire du', 'Remarque'
# Une ligne par composant d'une machine physique.
$ColonnesComposants = 'Machine', 'N° de série machine', 'Composant', 'Emplacement', 'Fabricant', 'Modèle', 'N° de série', 'Capacité (Go)', 'Détail', 'État', 'Inventaire du'
# Une ligne par sorte d'erreur trouvée dans l'Observateur d'événements.
$ColonnesEvenements = 'Machine', 'Gravité', 'Constat', 'Précision', 'Nombre (30 j)', 'Dernière fois', 'Seuils (en 30 j)', 'Que faire', 'Journal, source', 'N° événement', 'Code', 'Message de Windows', 'Inventaire du'
$ColonnesChronologie = 'Machine', 'Date', 'Heure', 'Retour', 'Durée', 'Gravité', 'Constat', 'Précision', 'N° événement', 'Source', 'Code', 'Message de Windows', 'Juste avant', 'Que faire', 'Inventaire du'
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
    $l.Heure = Etat-Heure $f.heure; $l.'Écart (s)' = $f.heure.ecart
    $l.'Serveur de temps' = if ($f.heure.source) { $f.heure.source } elseif ($f.heure.mode -eq 'NT5DS') { '(le domaine)' } else { $f.heure.serveur }
    if ($f.journaux) { $l.'Événements : gravité' = Pire-Gravite $f.journaux; $l.'Observateur d''événements (30 j)' = Resume-Journaux $f.journaux }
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
function Lignes-Evenements($f) {
    if (-not $f.journaux) { return }
    # La gravité se juge sur le total de la sorte d'erreur, pas ligne par ligne.
    foreach ($c in (Constats-Journaux $f.journaux)) {
        foreach ($e in @($f.journaux.evenements | Where-Object { (Cle-Evenement $_) -eq $c.cle })) {
            $l = '' | Select-Object $ColonnesEvenements
            $l.Machine = $f.nom; $l.'Gravité' = $c.gravite; $l.Constat = $c.nom; $l.'Précision' = $e.detail; $l.'Nombre (30 j)' = $e.nombre
            $l.'Dernière fois' = "$(Jour $e.dernier) $($e.dernier.Substring(11, 5))"; $l.'Seuils (en 30 j)' = Texte-Seuils $c.cle; $l.'Que faire' = $Conseils[$e.type]
            $l.'Journal, source' = $e.source; $l.'N° événement' = $e.id; $l.Code = $e.code; $l.'Message de Windows' = $e.message; $l.'Inventaire du' = (Get-Date).ToString('dd/MM/yyyy'); $l
        }
    }
}
# Une ligne par événement daté : à trier et à filtrer dans Excel.
$Demandes = @{ 'personne' = 'demandé par quelqu''un'; 'windows-update' = 'mise à jour de Windows'; 'automatique' = 'demandé par une tâche ou un logiciel'; '' = 'arrêt propre' }
function Texte-Demande($r) { "$($Demandes[$r.qui])$(if ($r.programme) { " ($($r.programme))" })$(if ($r.bloque) { ', mais l''arrêt s''est bloqué et a été forcé' })" }
$Causes = @{ 'ecran-bleu' = 'écran bleu'; 'bouton' = 'bouton d''alimentation maintenu'; 'inconnue' = 'courant coupé, ou machine bloquée' }
$ConseilsCauses = @{ 'ecran-bleu' = 'Lire le code de l''écran bleu, mettre les pilotes à jour'; 'bouton' = 'Demander qui a forcé l''arrêt, et pourquoi la machine était bloquée'; 'inconnue' = 'Contrôler l''onduleur, la prise et l''alimentation' }
function Heure($iso) { if ("$iso".Length -ge 16) { $iso.Substring(11, 5) } else { '' } }
function Duree-Coupure($c) { if ($c.debut) { Duree ([Math]::Max(0, ([datetime]$c.retour - [datetime]$c.debut).TotalSeconds)) } else { '' } }
function Lignes-Chronologie($f) {
    if (-not $f.journaux) { return }
    foreach ($c in (Constats-Journaux $f.journaux)) {
        foreach ($e in @($f.journaux.evenements | Where-Object { (Cle-Evenement $_) -eq $c.cle })) {
            foreach ($x in @(if ($e.type -eq 'arret') { $f.journaux.coupures } else { $e.fois })) {
                $l = '' | Select-Object $ColonnesChronologie; $quand = $x
                $l.Machine = $f.nom; $l.'Gravité' = $c.gravite; $l.Constat = $c.nom; $l.'Précision' = $e.detail; $l.'N° événement' = $e.id; $l.Source = $e.source; $l.Code = $e.code; $l.'Message de Windows' = $e.message
                if ($e.type -eq 'arret') {
                    $quand = if ($x.debut) { $x.debut } else { $x.retour }
                    $l.Retour = "$(Jour $x.retour) $(Heure $x.retour)"; $l.'Durée' = Duree-Coupure $x; $l.'Précision' = $Causes[$x.cause]; $l.Code = $x.code; $l.'Message de Windows' = $x.message; $l.'Juste avant' = $x.avant -join ', '
                }
                $l.Date = Jour $quand; if ($quand -ne $x.retour) { $l.Heure = Heure $quand }
                $l.'Que faire' = $(if ($e.type -eq 'arret') { $ConseilsCauses[$x.cause] } else { $Conseils[$e.type] }); $l.'Inventaire du' = (Get-Date).ToString('dd/MM/yyyy'); $l
            }
        }
    }
}
function Lignes-Redemarrages($f) {
    if (-not $f.journaux) { return }
    foreach ($r in $f.journaux.redemarrages) {
        $l = '' | Select-Object $ColonnesChronologie
        $l.Machine = $f.nom; $l.Date = Jour $r.debut; $l.Heure = Heure $r.debut; $l.Retour = "$(Jour $r.retour) $(Heure $r.retour)".Trim(); $l.'Durée' = if ($r.retour) { Duree-Coupure $r } else { '' }
        $l.'Gravité' = 'Information'; $l.Constat = 'Redémarrage voulu'; $l.'Précision' = Texte-Demande $r; $l.'N° événement' = $(if ($r.message) { 1074 } else { 6006 }); $l.Source = $(if ($r.message) { 'User32' } else { 'EventLog' }); $l.'Message de Windows' = $r.message
        $l.'Que faire' = $(if ($r.bloque) { 'Chercher le logiciel ou le service qui empêche Windows de s''arrêter' } else { 'Rien : ce n''est pas une coupure' }); $l.'Inventaire du' = (Get-Date).ToString('dd/MM/yyyy'); $l
    }
}
function Rang-Date($l) { if ("$($l.Date)" -match '^(\d\d)/(\d\d)/(\d{4})') { "$($Matches[3])$($Matches[2])$($Matches[1]) $("$($l.Heure)".PadLeft(5, '0'))" } else { '' } }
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

    # Toutes les machines sont comparées à l'horloge de ce PC : autant savoir ce qu'elle vaut.
    $script:HeureIci = Lire-Heure @(Lire 'Win32_Service') $null
    $script:SansJournaux = ([string](Read-Host '  Lire aussi l''Observateur d''événements ? Entrée = oui, N = non (plus rapide)')) -match '^\s*n'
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
        $script:CompteActuel = -not $compte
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
                $heure = Etat-Heure $f.heure; $juste = $heure -match '^(Synchronisée|À l)'
                Note "Heure : $heure" $(if ($juste) { 'DarkGray' } else { 'Yellow' }) 28
                if ($f.journaux) { $pire = Pire-Gravite $f.journaux; Note "Événements : $(Resume-Journaux $f.journaux)" $(if ($Couleurs[$pire]) { $Couleurs[$pire] } else { 'DarkGray' }) 28 }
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
    Fenetre 'Inventaire matériel - Cartovigie'
    $revoir = @($lignes | Where-Object { $_.Remarque }).Count
    Titre 'Bilan'
    Info 'Machines lues' $lues 'Green'
    $heures = @($script:Fiches | Where-Object { (Etat-Heure $_.heure) -notmatch '^(Synchronisée|À l)' })
    if ($lues) { Info 'Synchro de l''heure' $(if ($heures.Count) { "$($heures.Count) à corriger sur $lues : $(@($heures | ForEach-Object { $_.nom }) -join ', ')" } else { "les $lues machines sont à l'heure" }) $(if ($heures.Count) { 'Yellow' } else { 'Green' }) }
    $graves = @($script:Fiches | Where-Object { $_.journaux -and (Pire-Gravite $_.journaux) -eq 'CRITIQUE' })
    if ($graves.Count) { Info 'Événements CRITIQUES' "$($graves.Count) machine(s) : $(@($graves | ForEach-Object { $_.nom }) -join ', ')" 'Red' }
    if ($lues -and $script:HeureIci.synchro -ne 'oui') { Note "Ce PC a servi de référence, mais sa synchro n'est pas confirmée : contrôlez d'abord son heure." 'Yellow' }
    if ($revoir) { Info 'À revoir' "$revoir (colonne « Remarque » du tableau)" 'Yellow' }
    return $lignes
}

# ---------- déroulement ----------
Banniere 'Inventaire matériel' $Version 'Lit Windows, le matériel, les disques, la synchro de l''heure et les erreurs. Lecture seule : rien n''est modifié.'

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
    $heure = Etat-Heure $f.heure; $sur = if ($f.heure.source) { $f.heure.source } else { $f.heure.serveur }
    Info 'Synchro de l''heure' "$heure$(if ($sur) { " · $sur" })$(if ($null -ne $f.heure.ecart) { " · écart $($f.heure.ecart) s" })" $(if ($heure -eq 'Synchronisée') { 'Green' } else { 'Yellow' })
    $constats = @(Constats-Journaux $f.journaux | Where-Object { $_.gravite -ne 'Information' })
    Info 'Observateur d''événements' $(if (-not $f.journaux.lus.Count) { 'non lu' } elseif ($constats.Count) { "$($constats.Count) constat(s) sur $JoursJournal jours, du plus grave au moins grave :" } else { "rien à signaler sur $JoursJournal jours" })
    foreach ($c in $constats) {
        Write-Host ("    {0,-11}" -f $c.gravite) -ForegroundColor $Couleurs[$c.gravite] -NoNewline
        Write-Host "$($c.nom)$(if ($c.details.Count) { " ($($c.details -join ', '))" }) : $($c.nombre) fois, dernière le $(Jour $c.dernier) à $(Heure $c.dernier)"
        if ($c.cle -eq 'arret') {
            foreach ($x in @($f.journaux.coupures | Select-Object -First 5)) {
                Write-Host "               Coupé $(if ($x.debut) { "le $(Jour $x.debut) à $(Heure $x.debut)" } else { 'à une heure inconnue' }), revenu $(if ((Jour $x.debut) -ne (Jour $x.retour)) { "le $(Jour $x.retour) " })à $(Heure $x.retour)$(if ($x.debut) { " ($(Duree-Coupure $x))" })"
                Note "$($Causes[$x.cause])$(if ($x.code) { " $($x.code)" })$(if ($x.avant.Count) { ". Juste avant : $($x.avant -join ', ')" })" 'Gray' 17
            }
        }
        $e = @($f.journaux.evenements | Where-Object { (Cle-Evenement $_) -eq $c.cle })[0]
        Note "Log $($e.id) ($($e.source))$(if ($e.code) { ", code $($e.code)" }) : $($e.message)" 'Gray' 15
        Note "Seuils : $(Texte-Seuils $c.cle). $($Conseils[$c.cle -replace '-video$', ''])." 'DarkGray' 15
    }
    $r = @($f.journaux.redemarrages)
    if ($r.Count) {
        Info 'Redémarrages voulus' "$($r.Count), non comptés comme des coupures"
        foreach ($x in @($r | Select-Object -First 5)) { Note "le $(Jour $x.debut) à $(Heure $x.debut)$(if ($x.retour) { ", $(Duree-Coupure $x)" }) : $(Texte-Demande $x)" $(if ($x.bloque) { 'Yellow' } else { 'Gray' }) 4 }
    }
    if (@($f.disques | Where-Object { $_.etat }).Count -eq 0) { Note 'Santé des disques non lue : relancez par clic droit › Exécuter en tant qu''administrateur pour l''avoir.' 'Yellow' }
    Enregistrer $f $dossier
    $lignes = @(Ligne-Tableau $f '' '')
}
Ecrire-Tableau $tableau $Colonnes { param($avant) Fusionner $avant $lignes | Sort-Object Machine }
# Les composants des machines relues remplacent les leurs, les autres restent.
$relues = @($script:Fiches | ForEach-Object { $_.nom }); $pieces = @($script:Fiches | ForEach-Object { Lignes-Composants $_ })
$composants = Join-Path $dossier "Composants - $site.csv"
if ($pieces.Count) { Ecrire-Tableau $composants $ColonnesComposants { param($avant) @($avant | Where-Object { $relues -notcontains $_.Machine }) + $pieces | Sort-Object Machine, Composant, Emplacement } }

$erreurs = @($script:Fiches | ForEach-Object { Lignes-Evenements $_ }); $evenements = Join-Path $dossier "Evenements - $site.csv"
$lusIci = @($script:Fiches | Where-Object { $_.journaux } | ForEach-Object { $_.nom })
if ($erreurs.Count -or (Test-Path -LiteralPath $evenements)) { Ecrire-Tableau $evenements $ColonnesEvenements { param($avant) @($avant | Where-Object { $lusIci -notcontains $_.Machine }) + $erreurs } }
$dates = @($script:Fiches | ForEach-Object { Lignes-Chronologie $_; Lignes-Redemarrages $_ }); $chronologie = Join-Path $dossier "Chronologie - $site.csv"
if ($dates.Count -or (Test-Path -LiteralPath $chronologie)) { Ecrire-Tableau $chronologie $ColonnesChronologie { param($avant) @($avant | Where-Object { $lusIci -notcontains $_.Machine }) + $dates | Sort-Object { Rang-Date $_ } -Descending } }

Titre 'Terminé'
Info 'Tableau pour Excel' $tableau 'Green'
if ($pieces.Count) { Info 'Détail des composants' $composants 'Green' }
if ($erreurs.Count) { Info 'Détail des événements' $evenements 'Green'; Info 'Heure par heure' $chronologie 'Green' }
Write-Host ''
Note 'Ensuite, dans l''outil : Importer › Inventaire des PC et serveurs, et choisissez les fichiers .json du même dossier.'
Note 'Ces fichiers décrivent le site : gardez-les en local, ne les partagez pas.' 'Yellow'
[void](Read-Host '  Entrée pour fermer')
