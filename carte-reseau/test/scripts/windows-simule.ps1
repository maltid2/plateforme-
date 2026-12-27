# Un faux Windows pour essayer « Inventaire du PC.bat » sans Windows (voir test/scripts.test.ts).
# Le vrai script tourne tel quel ; seules les commandes qui interrogent Windows sont remplacées.
#   -Script    le .bat à essayer
#   -Machine   serveur ou poste : la machine sur laquelle on lance le script
#   -Reponses  ce que l'on taperait au clavier, séparé par des « | »
#   -Nom       nom de la machine (facultatif)
param([string]$Script, [string]$Machine = 'serveur', [string]$Reponses = '', [string]$Nom = '')

$clavier = New-Object Collections.Queue
foreach ($r in $Reponses -split '\|') { $clavier.Enqueue($r) }
function Read-Host { param($question, [switch]$AsSecureString)
    $r = if ($clavier.Count) { [string]$clavier.Dequeue() } else { '' }
    if (-not $AsSecureString) { Write-Host "$question : $r"; return $r }
    Write-Host "$question : ****"
    $s = New-Object Security.SecureString; foreach ($c in $r.ToCharArray()) { $s.AppendChar($c) }; return $s
}

function Objet($proprietes) { [pscustomobject]$proprietes }
function w32tm.exe { $global:LASTEXITCODE = 0; if ($Machine -eq 'serveur') { 'Local CMOS Clock' } else { '10.20.5.250,0x8' } }
function Get-ItemProperty($cle) {
    if ($cle -match 'W32Time') { Objet @{ NtpServer = 'time.windows.com,0x9'; Type = 'NTP' } }
    else { Objet @{ EditionID = $(if ($Machine -eq 'serveur') { 'ServerStandard' } else { 'Professional' }) } }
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
function Get-CimInstance { param($CimSession, $ClassName, $Namespace, $ErrorAction)
    $n = $CimSession.numero; $Machine = 'serveur'
    foreach ($o in @(Get-WmiObject -Class $ClassName -Namespace $Namespace)) {
        switch ($ClassName) {
            'Win32_ComputerSystem' { $o.Name = "VM-$n"; if ($n -eq '11') { $o.Manufacturer = 'VMware, Inc.'; $o.Model = 'VMware7,1' } elseif ($n -ne '9') { $o.Manufacturer = 'Microsoft Corporation'; $o.Model = 'Virtual Machine' } }
            'Win32_OperatingSystem' { $o.LastBootUpTime = [datetime]'2026-11-01T08:15:00' }   # une date, pas un texte : comme le vrai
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
