@echo off
rem Fond de carte IGN d'un site pour Topologie reseau : double-cliquez sur ce fichier.
rem A lancer UNE fois par site, sur un PC qui a Internet. Programme PowerShell plus bas.
title Preparer la carte du site - Topologie reseau
chcp 65001 >nul
set "CARTO_ICI=%~dp0"
set "CARTO_BAT=%~f0"
echo Demarrage...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $c=[IO.File]::ReadAllText($env:CARTO_BAT,[Text.Encoding]::UTF8); $i=$c.IndexOf('#DEBUT'+'_POWERSHELL'); Invoke-Expression $c.Substring($i) } catch { Write-Host ''; Write-Host 'ERREUR :' $_.Exception.Message -ForegroundColor Red; Write-Host $_.InvocationInfo.PositionMessage -ForegroundColor Yellow }; Write-Host ''; Read-Host 'Entree pour fermer'"
if errorlevel 9009 (echo PowerShell introuvable sur ce PC. & pause)
exit /b

#DEBUT_POWERSHELL
# Fond de carte d'un site pour Topologie réseau (lancé par « Preparer la carte du site.bat »).
#
# Ce qu'il fait, et seulement cela, au choix :
#   - toute l'Île-de-France, UNE fois pour tous les sites : le Plan IGN (rues,
#     routes, cours d'eau, bâtiments, noms), rangé dans « Carte Ile-de-France » ;
#   - un site : télécharge, autour du site, le Plan IGN (rues, ruelles, routes, cours d'eau,
#   bâtiments, noms) et la photo aérienne de l'IGN (Géoplateforme, données
#   publiques, Licence Ouverte Etalab 2.0), et les range dans
#   « Sites › votre site › Carte ». L'outil les importe avec les relevés :
#   ensuite la Carte GPS affiche ce fond SANS connexion.
#
# Il n'envoie rien d'autre que les numéros des tuiles de carte demandées :
# l'IGN voit donc la zone téléchargée, rien du réseau ni des caméras.
# Île-de-France uniquement pour l'instant.
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
# Windows PowerShell : plusieurs connexions à la fois, et le proxy de l'entreprise avec le compte Windows.
try { [Net.ServicePointManager]::DefaultConnectionLimit = 16 } catch {}
try { [Net.WebRequest]::DefaultWebProxy.Credentials = [Net.CredentialCache]::DefaultNetworkCredentials } catch {}

$Racine = if ($env:CARTO_ICI) { $env:CARTO_ICI.TrimEnd('\', '/') } else { (Get-Location).Path }
$Sites  = Join-Path $Racine 'Sites'
$Version = '1.2'
# Île-de-France (marge comprise) : latitudes et longitudes acceptées.
$IDF = @{ lat0 = 48.10; lat1 = 49.25; lon0 = 1.42; lon1 = 3.57 }
# Toute la région : zooms 8 à 14 (toutes les rues et les bâtiments), ou jusqu'à 15 (plus net de près).
$ZoomsRegion = 8..14; $ZoomsRegionDetail = 8..15
# Tuiles demandées en même temps (raisonnable pour le serveur public de l'IGN).
$Parallele = 8
if ($env:CARTE_ZOOM_MAX) { $ZoomsRegion = 8..[int]$env:CARTE_ZOOM_MAX; $ZoomsRegionDetail = $ZoomsRegion }
# Zooms : 11 à 14 pour situer le site (3 km autour), 15 à 18 pour le détail (le rayon choisi).
$ZoomsLarges = 11..14; $RayonLarge = 3000
$ZoomsDetail = 15..18
$Couches = [ordered]@{
    plan  = @{ nom = 'Plan IGN'; couche = 'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2'; format = 'image/png'; ext = 'png' }
    photo = @{ nom = 'Photo aérienne'; couche = 'ORTHOIMAGERY.ORTHOPHOTOS'; format = 'image/jpeg'; ext = 'jpg' }
}

# Réponses enregistrées pour les essais automatiques (une par ligne) ; sinon, on demande à l'écran.
$script:Reponses = New-Object System.Collections.Queue
if ($env:CARTE_REPONSES -and (Test-Path $env:CARTE_REPONSES)) { Get-Content $env:CARTE_REPONSES -Encoding UTF8 | ForEach-Object { $script:Reponses.Enqueue($_) } }
function Demander($question) { if ($script:Reponses.Count) { return [string]$script:Reponses.Dequeue() }; return (Read-Host $question) }
function Titre($t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }
$Inv = [Globalization.CultureInfo]::InvariantCulture

# « 48.8566, 2.3522 », « 48,8566, 2,3522 », « 48,8566 ; 2,3522 » → @(lat, lon), ou $null.
function Lire-Paire([string]$v) {
    $s = $v.Trim().Trim('(', ')', '[', ']')
    if ($s -match '^\s*([-+]?\d+(?:[.,]\d+)?)\s*(?:[;,\s])\s*([-+]?\d+(?:[.,]\d+)?)\s*$') {
        return @([double]::Parse($Matches[1].Replace(',', '.'), $Inv), [double]::Parse($Matches[2].Replace(',', '.'), $Inv))
    }
    return $null
}
$EnIdf = { param($lat, $lon) $lat -ge $IDF.lat0 -and $lat -le $IDF.lat1 -and $lon -ge $IDF.lon0 -and $lon -le $IDF.lon1 }

# Les positions des caméras d'un fichier .csv du dossier du site (colonne « Latitude, Longitude », ou deux colonnes).
function Positions-Du-Site($dossier) {
    $pts = New-Object System.Collections.Generic.List[object]
    foreach ($f in @(Get-ChildItem $dossier -Filter *.csv -File -ErrorAction SilentlyContinue)) {
        $lignes = @(Get-Content $f.FullName -Encoding UTF8)
        if ($lignes.Count -lt 2) { continue }
        $sep = if ($lignes[0] -like '*;*') { ';' } else { ',' }
        $rows = @($lignes | ConvertFrom-Csv -Delimiter $sep)
        if (-not $rows.Count) { continue }
        $cols = @($rows[0].PSObject.Properties.Name)
        $plie = { param($c) ($c.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '' -replace '[^A-Za-z0-9]', '').ToLower() }
        $paire = $cols | Where-Object { $p = & $plie $_; ($p -match 'lat' -and $p -match 'lon|lng') -or $p -match '^(gps|coordonnees?|coordonneesgps|position|positiongps)$' } | Select-Object -First 1
        $cLat = $cols | Where-Object { (& $plie $_) -match '^(lat|latitude)$' } | Select-Object -First 1
        $cLon = $cols | Where-Object { (& $plie $_) -match '^(lon|lng|long|longitude)$' } | Select-Object -First 1
        foreach ($r in $rows) {
            $ll = $null
            if ($cLat -and $cLon -and $r.$cLat) { $ll = Lire-Paire "$($r.$cLat) ; $($r.$cLon)" }
            elseif ($paire) { $ll = Lire-Paire ([string]$r.$paire) }
            if ($ll -and (& $EnIdf $ll[0] $ll[1])) { $pts.Add($ll) }
        }
    }
    return ,$pts
}

function Tuile-X($lon, $z) { [int][Math]::Floor(($lon + 180) / 360 * [Math]::Pow(2, $z)) }
function Tuile-Y($lat, $z) { $r = $lat * [Math]::PI / 180; [int][Math]::Floor((1 - [Math]::Log([Math]::Tan($r) + 1 / [Math]::Cos($r)) / [Math]::PI) / 2 * [Math]::Pow(2, $z)) }
# Les tuiles d'un zoom qui couvrent un carré de « rayon » mètres autour du centre.
function Tuiles($lat, $lon, $rayon, $z) {
    $dLat = $rayon / 111320; $dLon = $rayon / (111320 * [Math]::Cos($lat * [Math]::PI / 180))
    $x0 = Tuile-X ($lon - $dLon) $z; $x1 = Tuile-X ($lon + $dLon) $z
    $y0 = Tuile-Y ($lat + $dLat) $z; $y1 = Tuile-Y ($lat - $dLat) $z
    foreach ($x in $x0..$x1) { foreach ($y in $y0..$y1) { ,@($z, $x, $y) } }
}

# Toutes les tuiles d'un zoom sur l'Île-de-France.
function Tuiles-Region($z) {
    $x0 = Tuile-X $IDF.lon0 $z; $x1 = Tuile-X $IDF.lon1 $z; $y0 = Tuile-Y $IDF.lat1 $z; $y1 = Tuile-Y $IDF.lat0 $z
    foreach ($x in $x0..$x1) { foreach ($y in $y0..$y1) { ,@($z, $x, $y) } }
}

# Télécharge les tuiles de la liste pour chaque couche, dans $dossierCarte ; rend le résumé par couche (zooms et étendues).
# Plusieurs tuiles à la fois ($Parallele) : toute l'Île-de-France en quelques minutes au lieu d'une heure.
function Telecharger($liste, $couches, $dossierCarte) {
    New-Item -ItemType Directory -Force -Path $dossierCarte | Out-Null
    try { Add-Type -AssemblyName System.Net.Http } catch {}
    $http = New-Object System.Net.Http.HttpClient
    $http.Timeout = [TimeSpan]::FromSeconds(30)
    [void]$http.DefaultRequestHeaders.UserAgent.TryParseAdd('Topologie-reseau-carte/1.2')
    $faites = 0; $deja = 0; $vides = 0; $erreurs = 0; $echecs = 0; $n = $liste.Count * $couches.Count
    $debut = Get-Date; $dernier = 0
    $resume = [ordered]@{}
    foreach ($k in $couches.Keys) {
        $c = $couches[$k]
        $zooms = [ordered]@{}
        $aFaire = New-Object System.Collections.Generic.List[object]
        foreach ($t in $liste) {
            $z, $x, $y = $t
            if (-not $zooms.Contains("$z")) { $zooms["$z"] = @($x, $x, $y, $y) }
            $b = $zooms["$z"]; $zooms["$z"] = @([Math]::Min($b[0], $x), [Math]::Max($b[1], $x), [Math]::Min($b[2], $y), [Math]::Max($b[3], $y))
            $f = Join-Path $dossierCarte ("{0}\{1}\{2}\{3}.{4}" -f $k, $z, $x, $y, $c.ext).Replace('\', [IO.Path]::DirectorySeparatorChar)
            if (Test-Path $f) { $deja++; continue }
            $aFaire.Add(@($f, "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=$($c.couche)&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX=$z&TILEROW=$y&TILECOL=$x&FORMAT=$($c.format)"))
        }
        # Jusqu'à 3 passages : celles qui ont échoué (réseau, serveur occupé) sont redemandées.
        for ($essai = 1; $essai -le 3 -and $aFaire.Count; $essai++) {
            $encore = New-Object System.Collections.Generic.List[object]
            for ($p = 0; $p -lt $aFaire.Count; $p += $Parallele) {
                $lot = $aFaire.GetRange($p, [Math]::Min($Parallele, $aFaire.Count - $p))
                $taches = @(foreach ($a in $lot) { $http.GetAsync($a[1]) })
                try { [void][Threading.Tasks.Task]::WaitAll([Threading.Tasks.Task[]]$taches) } catch {}
                for ($q = 0; $q -lt $lot.Count; $q++) {
                    $tk = $taches[$q]
                    if ($tk.IsFaulted -or $tk.IsCanceled) { $encore.Add($lot[$q]); continue }
                    $rep = $tk.Result; $code = [int]$rep.StatusCode
                    if ($code -eq 404 -or $code -eq 400) { $vides++; $rep.Dispose(); continue }
                    if (-not $rep.IsSuccessStatusCode) { $encore.Add($lot[$q]); $rep.Dispose(); continue }
                    $octets = $rep.Content.ReadAsByteArrayAsync().Result; $rep.Dispose()
                    # Seulement de vraies images (PNG ou JPEG) : une page d'erreur n'est jamais enregistrée.
                    if (-not ($octets -and $octets.Length -gt 8 -and (($octets[0] -eq 0x89 -and $octets[1] -eq 0x50) -or ($octets[0] -eq 0xFF -and $octets[1] -eq 0xD8)))) { $erreurs++; continue }
                    New-Item -ItemType Directory -Force -Path (Split-Path $lot[$q][0]) | Out-Null
                    [IO.File]::WriteAllBytes($lot[$q][0], $octets)
                    $faites++
                }
                $fait = $faites + $deja + $vides + $erreurs
                if ($fait - $dernier -ge 500) {
                    $dernier = $fait
                    $reste = ((Get-Date) - $debut).TotalSeconds / [Math]::Max(1, $faites) * ($n - $fait)
                    Write-Host ("  {0} / {1} (encore environ {2} min)" -f $fait, $n, [Math]::Ceiling($reste / 60))
                }
            }
            $aFaire = $encore
            if ($aFaire.Count) { Start-Sleep -Seconds (2 * $essai) }
        }
        $echecs += $aFaire.Count
        $resume[$k] = [ordered]@{ nom = $c.nom; ext = $c.ext; zooms = $zooms }
    }
    $http.Dispose()
    $duree = [Math]::Ceiling(((Get-Date) - $debut).TotalMinutes)
    Write-Host ''
    Write-Host ("Terminé en {0} min : {1} tuile(s) téléchargée(s), {2} déjà là, {3} sans carte, {4} refusée(s)." -f $duree, $faites, $deja, $vides, $erreurs) -ForegroundColor Green
    if ($echecs) { Write-Host ("  {0} tuile(s) non obtenue(s) (réseau) : relancez le script, il ne reprendra que celles-là." -f $echecs) -ForegroundColor Yellow }
    return $resume
}

function Ecrire-Manifeste($dossierCarte, $manifeste) {
    [IO.File]::WriteAllText((Join-Path $dossierCarte 'carte.json'), (ConvertTo-Json -InputObject $manifeste -Depth 6), (New-Object Text.UTF8Encoding $false))
}

# ---------------------------------------------------------------------------
Write-Host "Préparer la carte du site $Version — fond IGN (Plan + photo aérienne), Île-de-France." -ForegroundColor Green
Write-Host '  À lancer sur un PC qui a Internet. Ensuite, la carte s''affiche sans connexion.'

Titre 'Que préparer ?'
Write-Host '  1. Toute l''Île-de-France : rues, routes, bâtiments, cours d''eau — une seule fois, pour tous les sites (environ 0,5 Go ; 8 tuiles à la fois, temps restant affiché)'
Write-Host '  2. Toute l''Île-de-France, plus net de près (environ 1,3 Go)'
Write-Host '  3. Un site : le détail autour de lui, avec la photo aérienne (quelques minutes)'
$mode = (Demander 'Votre choix (Entrée = 1)').Trim()
if ($mode -eq '' -or $mode -eq '1' -or $mode -eq '2') {
    $zooms = if ($mode -eq '2') { $ZoomsRegionDetail } else { $ZoomsRegion }
    $liste = New-Object System.Collections.Generic.List[object]
    foreach ($z in $zooms) { foreach ($t in (Tuiles-Region $z)) { $liste.Add($t) } }
    $plan = [ordered]@{ plan = $Couches['plan'] }
    Write-Host ("  {0} tuiles du Plan IGN, zooms {1} à {2}. Le téléchargement peut être interrompu puis relancé : il reprend où il s'était arrêté." -f $liste.Count, $zooms[0], $zooms[-1])
    Write-Host '  L''IGN voit seulement qu''on télécharge l''Île-de-France, rien du réseau ni des caméras.' -ForegroundColor Yellow
    $ok = (Demander 'Télécharger ? (O/n)').Trim()
    if ($ok -match '^[nN]') { Write-Host '  Abandon.'; return }
    Titre 'Téléchargement'
    $dossierCarte = Join-Path (Join-Path $Racine 'Carte Ile-de-France') 'Carte'
    $resume = Telecharger $liste $plan $dossierCarte
    Ecrire-Manifeste $dossierCarte ([ordered]@{
        outil = 'fond-ign'; version = 1; site = 'Île-de-France'; region = 'idf'
        centre = @(48.70, 2.50); rayon = 0
        date = (Get-Date).ToString('yyyy-MM-dd'); couches = $resume
        source = 'IGN Géoplateforme : Plan IGN — Licence Ouverte Etalab 2.0'
    })
    Write-Host "  Dossier : $dossierCarte"
    Write-Host '  Copiez le dossier « Carte Ile-de-France » sur le poste de l''outil, puis Importer › Fond de carte et choisissez ce dossier.'
    Write-Host '  La carte de toute la région s''affiche ensuite sans connexion, pour tous les sites.'
    return
}

Titre 'Site'
$site = ''
$liste = @(); if (Test-Path $Sites) { $liste = @(Get-ChildItem $Sites -Directory | Sort-Object Name) }
if ($liste.Count) {
    for ($i = 0; $i -lt $liste.Count; $i++) { Write-Host ("  {0}. {1}" -f ($i + 1), $liste[$i].Name) }
    Write-Host '  (ou tapez le nom d''un nouveau site)'
    $c = (Demander 'Numéro ou nom du site').Trim()
    if ($c -match '^\d+$' -and [int]$c -ge 1 -and [int]$c -le $liste.Count) { $site = $liste[[int]$c - 1].Name } else { $site = $c }
} else { $site = (Demander 'Nom du site').Trim() }
$site = ($site -replace '[\\/:*?"<>|]', '-').Trim()
if (-not $site) { throw 'aucun site.' }
$dossierSite = Join-Path $Sites $site

Titre 'Où est le site ?'
$pts = if (Test-Path $dossierSite) { Positions-Du-Site $dossierSite } else { ,(New-Object System.Collections.Generic.List[object]) }
$centre = $null; $rayon = 0
if ($pts.Count) {
    $lats = $pts | ForEach-Object { $_[0] }; $lons = $pts | ForEach-Object { $_[1] }
    $la0 = ($lats | Measure-Object -Minimum -Maximum); $lo0 = ($lons | Measure-Object -Minimum -Maximum)
    $c = @((($la0.Minimum + $la0.Maximum) / 2), (($lo0.Minimum + $lo0.Maximum) / 2))
    $etendue = [Math]::Max(($la0.Maximum - $la0.Minimum) * 111320, ($lo0.Maximum - $lo0.Minimum) * 111320 * [Math]::Cos($c[0] * [Math]::PI / 180)) / 2
    Write-Host ("  {0} caméra(s) trouvée(s) dans le fichier de positions du site : centre {1}, {2}." -f $pts.Count, $c[0].ToString('0.00000', $Inv), $c[1].ToString('0.00000', $Inv))
    $r = (Demander 'Entrée pour garder ce centre, ou collez d''autres coordonnées').Trim()
    if (-not $r) { $centre = $c; $rayon = [Math]::Ceiling(($etendue + 300) / 100) * 100 }
    else { $centre = Lire-Paire $r }
} else {
    Write-Host '  Coordonnées du centre du site (Google Maps : clic droit sur le site › cliquez sur les coordonnées pour les copier).'
    $centre = Lire-Paire (Demander 'Latitude, longitude (ex. 48.8566, 2.3522)')
}
if (-not $centre) { throw 'coordonnées illisibles : il faut « latitude, longitude », par exemple 48.8566, 2.3522.' }
if (-not (& $EnIdf $centre[0] $centre[1])) { throw ("({0}, {1}) n'est pas en Île-de-France : seule l'Île-de-France est prévue pour l'instant." -f $centre[0], $centre[1]) }
if (-not $rayon) {
    $r = (Demander 'Rayon autour du centre, en mètres (Entrée = 1000)').Trim()
    $rayon = if ($r -match '^\d+$') { [int]$r } else { 1000 }
}
$rayon = [Math]::Min(3000, [Math]::Max(300, $rayon))

$liste = New-Object System.Collections.Generic.List[object]
foreach ($z in $ZoomsLarges) { foreach ($t in (Tuiles $centre[0] $centre[1] ([Math]::Max($rayon, $RayonLarge)) $z)) { $liste.Add($t) } }
foreach ($z in $ZoomsDetail) { foreach ($t in (Tuiles $centre[0] $centre[1] $rayon $z)) { $liste.Add($t) } }
$n = $liste.Count * $Couches.Count
Write-Host ("  Zone : {0} m autour de {1}, {2} — {3} tuiles (environ {4} Mo)." -f $rayon, $centre[0].ToString('0.00000', $Inv), $centre[1].ToString('0.00000', $Inv), $n, [Math]::Ceiling($n * 0.035))
Write-Host '  L''IGN verra la zone demandée (les numéros des tuiles), rien d''autre.' -ForegroundColor Yellow
$ok = (Demander 'Télécharger ? (O/n)').Trim()
if ($ok -match '^[nN]') { Write-Host '  Abandon.'; return }

Titre 'Téléchargement'
$dossierCarte = Join-Path $dossierSite 'Carte'
$resume = Telecharger $liste $Couches $dossierCarte
Ecrire-Manifeste $dossierCarte ([ordered]@{
    outil = 'fond-ign'; version = 1; site = $site
    centre = @([Math]::Round($centre[0], 6), [Math]::Round($centre[1], 6)); rayon = $rayon
    date = (Get-Date).ToString('yyyy-MM-dd'); couches = $resume
    source = 'IGN Géoplateforme : Plan IGN, BD ORTHO — Licence Ouverte Etalab 2.0'
})
Write-Host "  Dossier : $dossierCarte"
Write-Host '  Copiez le dossier du site sur le poste de l''outil, puis Importer › Relevés des switchs (ou Importer › Fond de carte du site).'
