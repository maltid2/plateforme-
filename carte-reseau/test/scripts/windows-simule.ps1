# Un faux Windows pour essayer « Inventaire du PC.bat » sans Windows (voir test/scripts.test.ts).
# Le vrai script tourne tel quel ; seules les commandes qui interrogent Windows sont remplacées.
#   -Script    le .bat à essayer
#   -Machine   serveur ou poste : la machine sur laquelle on lance le script
#   -Reponses  ce que l'on taperait au clavier, séparé par des « | »
#   -Nom       nom de la machine (facultatif)
param([string]$Script, [string]$Machine = 'serveur', [string]$Reponses = '', [string]$Nom = '')

. (Join-Path $PSScriptRoot 'clavier.ps1')

function Objet($proprietes) { [pscustomobject]$proprietes }
$env:COMPUTERNAME = 'PC-INVENTAIRE'
# Serveur : sur son horloge interne. Poste : à l'heure du serveur de temps du site.
function w32tm.exe {
    $global:LASTEXITCODE = 0
    if ($args -match 'windows\.com') { throw 'serveur public interrogé' }
    if ($args -contains '/stripchart') { "Tracking 10.20.5.250 [10.20.5.250:123]."; '10:00:00, +00.0312000s'; '10:00:01, -00.1500000s'; return }
    if ($args -match '/computer:') { $global:LASTEXITCODE = 1; 'The RPC server is unavailable. (0x800706BA)'; return }
    if ($Machine -eq 'serveur') { 'Local CMOS Clock' } else { '10.20.5.250,0x8' }
}

function Get-ItemProperty($cle) {
    if ($cle -match 'W32Time') { Objet @{ NtpServer = 'time.windows.com,0x9'; Type = 'NTP' } }
    else { Objet @{ EditionID = $(if ($Machine -eq 'serveur') { 'ServerStandard' } else { 'Professional' }) } }
}

# ---------- l'Observateur d'événements ----------
function Evt($source, [int]$id, [string]$jour, $niveau, $textes, $message = '') { @{ source = $source; id = $id; date = [datetime]"2026-11-$(if ($jour -match ':') { $jour } else { "$jour 08:15" })"; niveau = $niveau; textes = @($textes); message = $message } }
$brutal = 'Le système a redémarré sans s''arrêter correctement au préalable. Cette erreur peut survenir si le système ne répond plus, s''est bloqué ou n''est plus alimenté de façon inattendue.'
$service = "Le service Genetec Server s'est terminé de façon inattendue. Ceci s'est produit {0} fois."
$g = [string][char]0x200E   # marque invisible que Windows met dans ses dates
$Erreurs = @{
    System = @(
        # le 3 : courant coupé, juste après une erreur de disque ; le 5 : bouton maintenu, Windows en anglais ; le 12 : écran bleu
        (Evt 'disk' 153 '3 07:58' 3 @('1', '0x3a', '\Device\Harddisk2\DR2') "L'opération d'E/S à l'adresse de bloc logique 0x3a pour le disque 2 (nom PDO : \Device\Harddisk2\DR2) a été retentée."),
        (Evt 'Microsoft-Windows-Kernel-Power' 41 3 1 @('0', '0x0', '0x0', '0x0', '0x0', '0', '0', '0') $brutal), (Evt 'EventLog' 6008 3 2 @('08:10:00', '03/11/2026') "L'arrêt système précédant à 08:10:00 le ${g}03/${g}11/${g}2026 n'était pas prévu."),
        (Evt 'Microsoft-Windows-Kernel-Power' 41 '5 14:32' 1 @('0', '0x0', '0x0', '0x0', '0x0', '0', '131728546170882432', '0') $brutal), (Evt 'EventLog' 6008 '5 14:33' 2 @("2:30:12$([char]0x202F)PM", "${g}11/${g}5/${g}2026") 'The previous system shutdown at 2:30:12 PM on 11/5/2026 was unexpected.'),
        (Evt 'Microsoft-Windows-WER-SystemErrorReporting' 1001 '12 03:20' 2 @('0x0000009f (0x0000000000000003, 0xffffe001, 0xfffff800, 0xffffe002)', 'C:\Windows\MEMORY.DMP') "L'ordinateur a redémarré après une vérification d'erreur. La vérification d'erreur était : 0x0000009f (0x0000000000000003, 0xffffe001, 0xfffff800, 0xffffe002). Un vidage a été enregistré dans : C:\Windows\MEMORY.DMP."),
        (Evt 'Microsoft-Windows-Kernel-Power' 41 '12 03:19' 1 @('159', '0x3', '0xffffe001', '0xfffff800', '0xffffe002', '0', '0', '0') $brutal), (Evt 'EventLog' 6008 '12 03:19' 2 @('03:16:00', '12/11/2026') "L'arrêt système précédant à 03:16:00 le 12/11/2026 n'était pas prévu."),
        # redémarrages voulus : le 15 par un technicien (Genetec lent à repartir), le 18 par Windows Update, le 20 demandé mais bloqué
        (Evt 'User32' 1074 '15 22:00' 4 @('C:\Windows\System32\RuntimeBroker.exe (SRV-VIDEO)', 'SRV-VIDEO', 'Autre (non planifié)', '0x0', 'redémarrer', '', 'DOMAINE\prenom.nom') "Le processus C:\Windows\System32\RuntimeBroker.exe (SRV-VIDEO) a initié redémarrer de l'ordinateur SRV-VIDEO pour l'utilisateur DOMAINE\prenom.nom pour la raison suivante : Autre (non planifié)"),
        (Evt 'EventLog' 6006 '15 22:01' 4 @()), (Evt 'EventLog' 6005 '15 22:04' 4 @()), (Evt 'Service Control Manager' 7000 '15 22:06' 2 @('Genetec Server', '%%1053') "Le service Genetec Server n'a pas pu démarrer en raison de l'erreur : Le service n'a pas répondu assez vite."),
        (Evt 'User32' 1074 '18 03:00' 4 @('C:\Windows\servicing\TrustedInstaller.exe (SRV-VIDEO)', 'SRV-VIDEO', 'Mise à niveau (planifiée)', '0x80020003', 'redémarrer', '', 'AUTORITE NT\Système') 'Le processus TrustedInstaller.exe a initié redémarrer.'), (Evt 'EventLog' 6006 '18 03:01' 4 @()), (Evt 'EventLog' 6005 '18 03:09' 4 @()),
        (Evt 'User32' 1074 '20 09:00' 4 @('Explorer.EXE', 'SRV-VIDEO', 'Autre', '0x0', 'redémarrer', '', 'DOMAINE\prenom.nom') 'Le processus Explorer.EXE a initié redémarrer.'), (Evt 'EventLog' 6005 '20 09:20' 4 @()), (Evt 'EventLog' 6008 '20 09:20' 2 @('09:17:00', '20/11/2026') "L'arrêt système précédant à 09:17:00 le 20/11/2026 n'était pas prévu."), (Evt 'Microsoft-Windows-Kernel-Power' 41 '20 09:20' 1 @('0', '0', '0', '0', '0', '0', '0') $brutal),
        (Evt 'disk' 7 6 2 @('\Device\Harddisk2\DR2') 'Le périphérique, \Device\Harddisk2\DR2, comporte un bloc défectueux.'),
        (Evt 'Tcpip' 4199 7 2 @('\Device\Tcpip', '10.20.5.1', 'AA-BB-CC-01-02-03') "Le système a détecté un conflit d'adresse pour l'adresse IP 10.20.5.1 avec le système ayant l'adresse matérielle réseau AA-BB-CC-01-02-03."),
        (Evt 'Service Control Manager' 7034 '8 21:04' 2 @('Genetec Server', '1') ($service -f 1)), (Evt 'Service Control Manager' 7034 '9 21:05' 2 @('Genetec Server', '2') ($service -f 2)),
        (Evt 'Service Control Manager' 7000 '10 08:16' 2 @('Spouleur', '%%1053') "Le service Spouleur n'a pas pu démarrer en raison de l'erreur : Le service n'a pas répondu assez vite."),
        (Evt 'Microsoft-Windows-Time-Service' 35 1 4 @('10.20.5.250,0x8 (ntp.m|0x8|0.0.0.0:123->10.20.5.250:123)')), (Evt 'Microsoft-Windows-Time-Service' 36 10 3 @('86400')),
        (Evt 'Microsoft-Windows-DistributedCOM' 10010 9 2 @('{GUID}', 'DOMAINE\prenom.nom') "Le serveur {GUID} ne s'est pas enregistré à temps (DOMAINE\prenom.nom, S-1-5-21-111-222-333-1001, C:\Users\prenom.nom\AppData\x.exe, prenom.nom@client.example, password=Secret123)."), (Evt 'Autre-Source' 129 9 3 @()))
    Application = @((Evt 'MSSQL$SQLEXPRESS' 1105 9 2 @('table') "Impossible d'allouer de l'espace pour l'objet 'dbo.Evenements' dans la base 'Directory' : le groupe de fichiers 'PRIMARY' est plein."),
        (Evt 'Application Error' 1000 '9 11:42' 2 @('chrome.exe', '1.0', '0', 'ntdll.dll', '10.0', '0', 'c0000005', '0') '=Nom du programme défaillant : chrome.exe, code d''exception : 0xc0000005'))
}
function Get-WinEvent { param([hashtable]$FilterHashtable, $MaxEvents, $ErrorAction)
    if ($FilterHashtable.LogName -notmatch '^(System|Application)$') { throw 'journal interdit' }
    $l = @(if ($Machine -eq 'serveur') { $Erreurs[$FilterHashtable.LogName] | Where-Object { $FilterHashtable.Level -contains $_.niveau -and (-not $FilterHashtable.Id -or $FilterHashtable.Id -contains $_.id) } })
    if (-not $l.Count) { Write-Error 'No events were found' -ErrorId 'NoMatchingEventsFound' -ErrorAction Stop }
    foreach ($e in $l) { Objet @{ ProviderName = $e.source; Id = $e.id; TimeCreated = $e.date; Message = $e.message; Properties = @($e.textes | ForEach-Object { Objet @{ Value = $_ } }) } }
}

# ---------- le matériel : un serveur Genetec sous Hyper-V, et un poste de garde ----------
function Disque($modele, $type, $bus, $sante, $serie, $taille, $usure, $heures) {
    $d = Objet @{ FriendlyName = $modele; MediaType = $type; BusType = $bus; HealthStatus = $sante; SerialNumber = $serie; Size = [uint64]$taille; Usure = $usure; Heures = $heures }
    $d | Add-Member ScriptMethod GetRelated { param($classe) if (-not $this.Heures) { throw 'refusé' }; [pscustomobject]@{ Wear = [byte]$this.Usure; PowerOnHours = [uint16]$this.Heures } } -PassThru
}
function Codes([string]$texte) { [uint16[]](@($texte.ToCharArray() | ForEach-Object { [int]$_ }) + 0) }
function Get-WmiObject { param($Class, $Namespace, $ErrorAction)
    $srv = $Machine -eq 'serveur'
    switch ($Class) {
        'Win32_OperatingSystem' { Objet @{ Caption = $(if ($srv) { 'Microsoft Windows Server 2016 Standard' } else { 'Microsoft Windows 10 Professionnel' }); BuildNumber = $(if ($srv) { '14393' } else { '19045' }); ProductType = $(if ($srv) { 3 } else { 1 }); SystemDrive = 'C:'; InstallDate = '20200310101500.000000+060'; LastBootUpTime = '20261101081500.000000+060' } }
        'Win32_ComputerSystem' { Objet @{ Name = $(if ($Nom) { $Nom } elseif ($srv) { 'SRV-VIDEO' } else { 'PC-GARDE' }); Manufacturer = 'Dell Inc.'; Model = 'PowerEdge "R740" \x'; TotalPhysicalMemory = 34359738368 } }
        'Win32_BIOS' { Objet @{ SerialNumber = $(if ($srv) { '0012345' } else { 'To be filled by O.E.M.' }); SMBIOSBIOSVersion = '2.12.2'; ReleaseDate = '20210315000000.000000+000'; Version = 'DELL - 1072009' } }
        'Win32_Processor' { foreach ($n in 'Intel(R) Xeon(R)   Silver 4210', 'Intel(R) Xeon(R) Silver 4210') { Objet @{ Name = $n; NumberOfCores = 10 } } }
        'Win32_Service' {
            Objet @{ Name = 'W32Time'; DisplayName = 'Temps'; State = 'Running'; StartMode = 'Auto' }
            if ($srv) { Objet @{ Name = 'GenetecServer'; DisplayName = 'Genetec Server'; State = 'Stopped'; StartMode = 'Auto' }; Objet @{ Name = 'vmms'; DisplayName = 'Hyper-V'; State = 'Running'; StartMode = 'Auto' } }
        }
        'Win32_LogicalDisk' {
            Objet @{ DeviceID = 'C:'; VolumeName = 'Système'; Size = [uint64]240e9; FreeSpace = [uint64]9e9; DriveType = 3 }
            if ($srv) { Objet @{ DeviceID = 'D:'; VolumeName = 'Video'; Size = [uint64]16e12; FreeSpace = [uint64]3e11; DriveType = 3 } }
            Objet @{ DeviceID = 'E:'; VolumeName = 'CLE'; Size = 8e9; FreeSpace = 1e9; DriveType = 2 }
        }
        # Le poste n'a pas cette classe (ancien Windows) : le script se rabat sur Win32_DiskDrive.
        'MSFT_PhysicalDisk' { if (-not $srv) { throw 'espace de noms' }; Disque 'DELL PERC H730' 3 8 1 '' 16e12 0 0; Disque 'Samsung PM883' 4 11 0 'S45PNA0M5' 240e9 85 50000; Disque 'Cle SanDisk' 0 7 0 'USB1' 32e9 0 0 }
        'Win32_DiskDrive' { Objet @{ Model = 'Samsung SSD'; Status = 'OK'; Size = 240e9; InterfaceType = 'IDE'; SerialNumber = '12E45' }; Objet @{ Model = 'Cle USB'; Status = 'OK'; Size = 8e9; InterfaceType = 'USB' } }
        'Win32_SystemEnclosure' { Objet @{ ChassisTypes = [uint16[]]@($(if ($srv) { 23 } else { 3 })) } }
        'Win32_PhysicalMemory' { foreach ($n in 1, 2) { Objet @{ Capacity = [uint64]17179869184; DeviceLocator = "DIMM A$n"; Manufacturer = 'Samsung'; PartNumber = 'M393A2K43   '; SerialNumber = "0000123$n"; SMBIOSMemoryType = 26; ConfiguredClockSpeed = 2933 } } }
        'Win32_PhysicalMemoryArray' { Objet @{ Use = 3; MemoryDevices = $(if ($srv) { 16 } else { 2 }) } }
        'Win32_VideoController' { Objet @{ Name = $(if ($srv) { 'Matrox G200eW3' } else { 'Microsoft Basic Display Adapter' }); DriverVersion = '10.0.1' }; Objet @{ Name = 'Microsoft Remote Display Adapter' } }
        'WmiMonitorID' { if ($srv) { throw 'Not supported' }; Objet @{ UserFriendlyName = (Codes 'DELL P2419H'); ManufacturerName = (Codes 'DEL'); SerialNumberID = (Codes '7LWT'); YearOfManufacture = 2019 } }
        'Win32_SCSIController' { if ($srv) { Objet @{ Name = 'Dell PERC H730 Mini' } }; Objet @{ Name = 'Standard NVM Express Controller' } }
        'Msvm_ComputerSystem' { Objet @{ Name = 'SRV-VIDEO'; ElementName = 'SRV-VIDEO'; EnabledState = 2 }; Objet @{ Name = '4C4C4544-0035-4D10-8052-B7C04F4A3732'; ElementName = 'VM-10'; EnabledState = 2 }; Objet @{ Name = '5C4C4544-0035-4D10-8052-B7C04F4A3732'; ElementName = 'VM-VIEILLE'; EnabledState = 3 } }
        'Win32_NetworkAdapter' {
            Objet @{ Index = 1; Name = 'Broadcom NetXtreme'; NetConnectionID = 'LAN Video'; MACAddress = $(if ($srv) { 'D4:AE:52:01:01:00' } else { '00:11:22:33:44:55' }); PhysicalAdapter = $true; NetConnectionStatus = 2; Speed = [uint64]$(if ($srv) { 1e8 } else { 1e9 }) }
            Objet @{ Index = 2; Name = 'Broadcom #2'; NetConnectionID = 'LAN 2'; MACAddress = 'D4:AE:52:01:01:01'; PhysicalAdapter = $true; NetConnectionStatus = 7; Speed = [uint64]9223372036854775807 }
            Objet @{ Index = 3; Name = 'Bluetooth Device'; NetConnectionID = 'BT'; MACAddress = 'AA:AA:AA:AA:AA:AA'; PhysicalAdapter = $true; NetConnectionStatus = 2 }
        }
        'Win32_NetworkAdapterConfiguration' {
            Objet @{ Index = 1; IPAddress = @($(if ($srv) { '10.20.5.1' } else { '10.20.6.40' }), 'fe80::1'); IPSubnet = @('255.255.255.0', '64'); DefaultIPGateway = @('10.20.5.254'); DHCPEnabled = $false }
            Objet @{ Index = 2; IPAddress = $null; IPSubnet = $null; DefaultIPGateway = $null; DHCPEnabled = $true }
        }
        'Win32_QuickFixEngineering' { Objet @{ InstalledOn = '11/20/2024' }; Objet @{ InstalledOn = $null } }
    }
}

# ---------- le réseau du mode « Plusieurs machines » (mot de passe : bon) ----------
#   10.0.0.9 physique · .10 VM Hyper-V · .11 VM VMware · .12 refuse le domaine · .13 WinRM seulement · .14 en erreur
$Presentes = 9..14 | ForEach-Object { "10.0.0.$_" }
$global:Essais = @()
function Ports-Simules($adresses, [int]$port) { $ok = @{}; foreach ($a in $adresses) { if ($Presentes -contains $a) { $ok[$a] = $true } }; $ok }
function New-CimSessionOption { param([switch]$PacketPrivacy, [switch]$PacketIntegrity) if (-not ($PacketPrivacy -and $PacketIntegrity)) { throw 'session non chiffrée' }; 'rpc' }
function New-CimSession { param($ComputerName, $Credential, $OperationTimeoutSec, $SessionOption, $ErrorAction)
    $compte = if ($Credential) { $Credential.UserName } else { '' }
    $global:Essais += "$ComputerName/$compte/$(if ($SessionOption) { 'rpc' } else { 'winrm' })"
    if ($ComputerName -eq '10.0.0.13' -and $SessionOption) { throw 'The RPC server is unavailable.' }
    if ($ComputerName -eq '10.0.0.14') { throw 'Erreur interne WMI' }
    if (-not $Credential -or $Credential.GetNetworkCredential().Password -ne 'bon' -or ($ComputerName -eq '10.0.0.12' -and $compte -ne 'local')) { throw 'Access is denied.' }
    @{ numero = $ComputerName.Split('.')[-1] }
}
function Remove-CimSession { param($session) }
function Invoke-CimMethod { param($CimSession, $Namespace, $ClassName, $MethodName, $Arguments, $ErrorAction) @{ sValue = $(switch ($Arguments.sValueName) { 'EditionID' { 'ServerStandard' } 'PhysicalHostName' { 'HOTE-01' } 'Type' { 'NT5DS' } default { '' } }) } }
function Get-CimAssociatedInstance { param($CimSession, $InputObject, $ResultClassName, $ErrorAction) $InputObject.GetRelated($ResultClassName) }
function Get-CimInstance { param($CimSession, $ClassName, $Namespace, $Query, $OperationTimeoutSec, $ErrorAction)
    $n = $CimSession.numero; $Machine = 'serveur'
    if ($Query) {   # l'Observateur d'événements : .13 le refuse, .10 est à l'heure
        if ($n -eq '13') { throw 'Access is denied.' }
        if ($n -eq '12' -and $Query -match ',Message') { throw 'Timed out' }   # le texte des messages est trop long à préparer
        if ($Query -notmatch "^SELECT [\w,]+ FROM Win32_NTLogEvent WHERE Logfile='(System|Application)' AND TimeGenerated>='\d{14}\.000000\+000' AND \(EventType=1( OR EventCode=\d+)*\)$") { throw "requête : $Query" }
        foreach ($e in $Erreurs[$Matches[1]]) { if ($n -ne '10' -or $e.id -eq 35) { Objet @{ SourceName = $e.source; EventCode = [uint16]$e.id; TimeGenerated = $e.date; InsertionStrings = [string[]]$e.textes; Message = $e.message } } }
        return
    }
    foreach ($o in @(Get-WmiObject -Class $ClassName -Namespace $Namespace)) {
        switch ($ClassName) {
            'Win32_ComputerSystem' { $o.Name = "VM-$n"; if ($n -eq '11') { $o.Manufacturer = 'VMware, Inc.'; $o.Model = 'VMware7,1' } elseif ($n -ne '9') { $o.Manufacturer = 'Microsoft Corporation'; $o.Model = 'Virtual Machine' } }
            'Win32_OperatingSystem' { $o.LastBootUpTime = [datetime]'2026-11-01T08:15:00'; $o | Add-Member LocalDateTime (Get-Date).AddSeconds($(if ($n -eq '11') { 185 } else { 0 })) }   # une date, pas un texte : comme le vrai
            'Win32_NetworkAdapter' { $o.MACAddress = "00:50:56:00:0$($o.Index):$n" }
            'Win32_NetworkAdapterConfiguration' { if ($o.IPAddress) { $o.IPAddress = @("10.30.0.$n") } }
        }
        $o
    }
}

# Lancé comme par le .bat, sauf l'essai des ports : il n'y a pas de vrai réseau derrière.
$texte = [IO.File]::ReadAllText($Script, [Text.Encoding]::UTF8)
$texte = $texte.Substring($texte.IndexOf('#DEBUT' + '_POWERSHELL')) -replace 'Tester-Port \$toutes', 'Ports-Simules $toutes'
Invoke-Expression $texte
Write-Host "ESSAIS $($global:Essais -join ' ')"
