# Cartovigie — outil interne, 100 % hors ligne

On renseigne ses sites, ses lieux (écoles, bâtiments…), ses baies, ses
switchs et ce qui est branché dessus, port par port. L'outil produit **deux
plans** :

- un **plan 2D professionnel** : vrais switchs en façade (ports numérotés,
  câble qui part du bon port), fibre et cuivre en deux couleurs, trunks et
  VLAN étiquetés, chaque site dans son cadre et chaque lieu dans son site ;
- une **vue « Baies »** : les baies de chaque lieu vues de face, côte à côte,
  chaque équipement à sa hauteur (numéros d'U), caméras sur leurs plateaux ;
- une **vue 3D interactive**, avec des salles réalistes (murs, sol technique en
  dalles, chemin de câbles en hauteur, voyants qui clignotent). Les caméras
  sont regroupées dans la baie de leur switch, ou sur les murs (menu
  « Caméras »), pour repérer où elles sont. La vue a deux niveaux. Dézoomé, chaque caméra est une
  pastille visible de loin, avec le nombre de caméras par site et par lieu ;
  un clic sur une pastille ou sur le sol d'un site **plonge dans la 3D
  détaillée**. En zoomant, les pastilles s'effacent et on retrouve : une salle par lieu, des baies avec les
  équipements montés dedans, les caméras rangées sur des plateaux en bas de
  baie et câblées au port de leur switch, les liaisons entre sites en arc.

Ce n'est pas de la découverte automatique : la carte est exactement ce que
vous avez renseigné. L'outil s'ouvre sur une carte vide : vous créez vos
sites avec les noms que vous voulez. Rien n'est obligatoire : un site peut n'avoir qu'un
switch, sans pare-feu ni onduleur.

## Installer : un seul fichier, rien d'autre

**`cartovigie-v4.9.html`** contient tout l'outil (le numéro de version est dans le nom du fichier, voir « Versions »). On le copie sur le poste et on
l'ouvre en double-cliquant (Edge, Chrome ou Firefox). Pas d'installation, pas
de compte, pas de serveur.

### Sécurité (esprit ISO 27001)

- **Aucune connexion sortante possible** : le fichier embarque une politique de
  sécurité (`connect-src 'none'`, aucune ressource externe) ; le navigateur
  bloque toute tentative d'envoi. Vérifié : zéro requête réseau en usage.
- **Les données restent sur le poste**, dans le navigateur qui ouvre le fichier.
- **Intégrité** : `cartovigie-v4.9.html.sha256` donne l'empreinte du fichier
  livré. Avant de le déployer, vérifiez-la :
  ```powershell
  Get-FileHash .\cartovigie-v4.9.html -Algorithm SHA256
  ```
- **Avertissement à l'ouverture** : à chaque ouverture (une fois par onglet),
  une courte fenêtre rappelle que le fichier est réservé à la cellule
  technique : à garder en local, à ne pas partager, ni ses exports.
- **Temps réel** : seul le relais (« Relais temps reel.bat », voir plus bas)
  donne une connexion, et uniquement vers le PC où il tourne ; le fichier
  ouvert en double-clic reste sans aucune connexion.
- **Positions GPS** : gardées seulement sur le poste (et dans la sauvegarde
  .json, signalée comme sensible) ; jamais dans la visionneuse exportée.
- **Marquage** : le dossier imprimé porte « Document interne — diffusion
  restreinte » sur chaque page.
- **Sauvegarde** : *Exporter › Sauvegarder toutes les topologies (.json)*. C'est
  ce fichier qu'on classe dans vos logiciels / votre GED ; il se recharge avec
  *Restaurer une sauvegarde*. Un nettoyage du navigateur efface le stockage
  local : sauvegardez régulièrement.

## Saisir : le formulaire (pour tout le monde)

1. **Où ?** — choisir le site, le lieu (facultatif) et la baie (facultatif).
   Ils restent sélectionnés : on ne les ressaisit pas à chaque équipement.
2. **Ajouter** — cliquer le type (Switch, Caméra, Passerelle…), donner un nom
   (un nom est proposé), l'IP, le modèle. Pour plusieurs caméras d'un coup,
   mettre le **nombre** : les IP et les ports se suivent.
3. **Plusieurs switchs d'un coup** — avec plusieurs noms (`SW-A, SW-B, SW-C`)
   ou un nombre, **une ligne par équipement** apparaît : nom, IP, ports RJ45
   et cages SFP de chacun, et **le port où chacun est branché** (une fois le
   switch choisi dans le cadre A). On peut aussi taper `24, 8, 48` dans les cases.
   Si la case Nom reste vide, le nom proposé en grisé est utilisé.
   **Cadre A (vert) : où est branché l'équipement que vous ajoutez** — son
   câble à lui, enregistré en même temps que lui. Seuls les ports libres sont
   proposés ; câble automatique (SFP = fibre, sinon RJ45) ou forcé.
4. **Cadre B (violet) : câble en plus entre deux équipements déjà créés** —
   trunk entre deux switchs, lien entre deux lieux ou deux sites, VPN ou lien
   de secours. Deux switchs se relient en RJ45 comme en fibre.
5. **Inventaire** — la liste de tout ce qui est saisi, par site et par lieu ;
   ✎ pour modifier, ✕ pour supprimer, clic pour voir sur la carte.

Le formulaire écrit des lignes de texte : l'onglet **Texte** les montre et
permet d'aller plus vite quand on a l'habitude.

La **barre entre la saisie et la carte** se glisse pour élargir la zone
d'écriture (double-clic : grand / normal) ; la largeur est mémorisée.

## Importer un tableau Excel ou CSV

*Importer › Tableau Excel ou CSV* : une ligne par équipement, et
la topologie se dessine dans une **nouvelle topologie** (la vôtre n'est pas
touchée). Le fichier est lu dans le navigateur ; rien n'est envoyé.

**Avant l'import, une fenêtre montre ce que l'outil a compris de chaque
colonne** (avec des exemples tirés du fichier) : une colonne mal comprise se
corrige d'un clic, et ces choix sont retenus pour les imports suivants. Une
colonne au titre inconnu est comprise **d'après son contenu** : des adresses IP
→ IP, des MAC → MAC, des masques → masque, les noms d'autres lignes →
« Branché sur », des numéros à côté → port, des mots comme switch / caméra →
type.

Les colonnes sont reconnues **par leur titre**, dans n'importe quel ordre, et
la ligne de titres peut être sous un titre de page :

| Colonne | Titres reconnus (exemples) |
| --- | --- |
| Nom *(seule obligatoire)* | Nom, Équipement, Hostname, Désignation |
| Type | Type, Catégorie — sinon deviné d'après le nom (CAM-…, SW-…, AP-…) |
| IP, Modèle | IP, Adresse IP · Modèle, Référence, Marque |
| Site, Lieu, Baie | Site, Ville, Agence · Lieu, Bâtiment, Emplacement, Salle · Baie, Rack |
| Branché sur, Port | Branché sur, Switch, Connecté à, Uplink · Port, Port switch |
| Port de départ | Port local, Port de départ — seulement entre deux switchs, routeurs ou pare-feu : une caméra, un poste, un serveur n'ont que le port du switch |
| Géré par le client | Géré par le client (Oui), Géré par (Client) — switch sans IP ni relevé |
| *Façon d'écrire un port* | `9`, `RJ45 9`, `Port 9`, `n°9` → port 9 · `SFP 2`, `Fibre 1` → SFP2 · `WAN 1` · `Gi1/0/9`, `Te1` tels quels |
| Câble, VLAN | Câble (fibre, RJ45, radio, VPN) · VLAN |
| Ports RJ45, SFP, WAN | Nb ports, Ports RJ45 · SFP, Cages SFP · WAN |
| Passerelle, Remarque | Passerelle, Gateway · Remarque, Commentaire |
| Masque, N° de série, MAC | Masque, Masque de sous-réseau, Netmask · N° de série, S/N, Serial · Adresse MAC, MAC |
| Câbles en plus sur la même ligne | Branché sur 2 / Port 2 / Port local 2 / Câble 2 (jusqu'à 9) — serveur à deux cartes, switch à deux uplinks |
| *Autres colonnes* | gardées telles quelles dans la fiche de l'équipement (Garantie, Firmware, Date de pose…) |

**Plusieurs onglets** : tous les onglets visibles sont lus, chacun avec sa
propre ligne de titres. Sans colonne Site, le **nom de l'onglet devient le
site** (« Lyon », « Lille ») ; un onglet « Caméras », « Switchs », « Bornes »…
donne le **type** quand la colonne Type manque. Un onglet **De / Port A / Vers /
Port B** (avec Câble, VLAN) décrit des liaisons. Les onglets sans colonne Nom
(notes, sommaire) et les onglets masqués sont ignorés ; un nom déjà vu dans un
autre onglet n'est pas recréé. À la fin, l'outil dit ce qu'il a lu dans
chaque onglet.

**Mis en forme de tableau** (*Accueil › Mettre sous forme de tableau*) :
chaque tableau Excel est lu à part, même s'il y en a plusieurs sur une
feuille. Sans colonne Site, le site vient du **titre posé juste au-dessus**
du tableau (« Nanterre », « Site : Nanterre »), sinon du **nom du tableau**
(*Création de tableau › Nom du tableau* : `Tableau_Nanterre` → Nanterre),
sinon du nom de l'onglet. Sans objet Tableau, des plages empilées sur une
feuille (titre, ligne de titres, lignes) sont reconnues de la même façon.

**Ports, pour tous les équipements** (switch, serveur, NAS, enregistreur, caméra…) : `24`, `RJ45 24`, ou les deux dans une case : `24 + 4 SFP`,
`48 RJ45 / 4 SFP+`. **VLAN** : plusieurs par équipement, dans une case
(`10, 20`, `10 / 20`, `10 et 30`, `100-110`) ou dans plusieurs colonnes
(`VLAN 1`, `VLAN 2`, `VLAN vidéo`…). Sur un switch relié à un autre, ils
passent sur le lien (trunk).

**Les câbles, en clair** : la fenêtre d'import montre les premiers câbles en
toutes lettres (« CAM-1 est branchée sur SW-PARKING, port 5, en cuivre ») et se
met à jour quand on corrige une colonne. Sont compris : *Caméra / Switch /
Port*, *Tenant / Aboutissant*, *Départ / Arrivée*, *Source / Destination*,
*Extrémité 1 / 2*, « SW-1 / 5 » dans une seule case, et le tableau de brassage
(*Switch / Port / Équipement raccordé*, switch écrit une seule fois). Un switch
nommé seulement dans un câble est créé. Les colonnes GPS vont sur la Carte,
jamais dans le texte.

**L'Excel de l'outil** : *Exporter › Tableau Excel (équipements et câbles)*
donne la carte affichée, *Importer › Modèle Excel* le même fichier vide. Un
onglet **Équipements**, un onglet **Câbles** (une ligne = un câble : équipement,
switch, port, type, et la phrase en clair), un exemple et un mode d'emploi. Il
se réimporte tel quel. Formats lus : `.xlsx` (tous les onglets) et `.csv` ; un ancien `.xls`
s'enregistre d'abord en `.xlsx` depuis Excel.

### Relever les switchs automatiquement

Le relevé automatique de **Cartographie Réseau** est intégré à l'outil.

1. **Scripts › Relever les switchs** donne `Relever les switchs.bat`
   (aussi dans `releve-switchs/`). Mettez-le dans un dossier avec `plink.exe`
   (outil de PuTTY) et lancez-le **sur un PC du réseau des switchs** : il
   demande le site, les IP et les identifiants, reconnaît la marque (Cisco,
   Aruba CX, HP/ProCurve, Planet, Netgear, ComNet, MikroTik, Huawei, Juniper,
   Ruckus, Dell, Allied, Extreme, D-Link, Zyxel, TP-Link) et n'envoie que des
   commandes de lecture (`show …`), sauf l'activation de LLDP si vous
   l'acceptez (voir plus bas). Il range un fichier par switch dans
   `Sites › <site> › Log Switch`.
   - **Déroulé** : quatre étapes (site, identifiants, LLDP, switchs), un
     récapitulatif avant de lancer, puis une ligne par switch et le temps
     restant dans le titre de la fenêtre. Aucune question pendant le relevé :
     on peut le laisser tourner. Le bilan liste les échecs ; *R* les reprend,
     *I* ajoute un identifiant puis les reprend. Au lancement suivant, *E* ne
     relève que ceux qui avaient échoué.
   - **Plusieurs identifiants** : au lancement, *A* ajoute un identifiant
     (login, mot de passe, mot de passe « enable » s'il y en a un), *S* en
     supprime un, *M* en met un en premier. Ils sont essayés dans l'ordre
     jusqu'à ce que le switch accepte, et le script retient lequel a marché
     pour chaque switch (`identifiant-par-switch.csv`, sans mot de passe).
     Ils sont enregistrés **chiffrés** dans `identifiants.xml` (DPAPI) :
     seul votre compte Windows sur ce PC peut les relire.
   - **Clé SSH des switchs** : au premier relevé, l'empreinte de chaque switch est
     retenue (`cles-switchs.csv`, dans le dossier du site). Si elle change, le
     script s'arrête pour ce switch **avant d'envoyer le mot de passe** ; *C* au
     bilan accepte la nouvelle clé (switch remplacé). En Telnet, il n'y a pas de clé.
   - **LLDP** : au lancement, le script demande quoi faire si LLDP est coupé
     sur un switch (message « LLDP is not enabled » ou « LLDP Enabled : No »
     dans le relevé). *Entrée* : il l'active **sans l'enregistrer** (le switch
     revient comme avant à son prochain redémarrage) ; *E* : il l'active et
     l'enregistre (`write memory`) ; *N* : il ne change rien. Après
     activation, il attend 35 s que les voisins s'annoncent, puis relève à
     nouveau ces switchs. Activation automatique pour Cisco, Aruba CX, HP et
     Zyxel ; pour les autres marques, il le signale (à faire dans
     l'interface web). Tout est noté dans le journal et le bilan.
2. Ici : **Importer › Relevés des switchs** et choisissez le
   dossier du site, `Log Switch`, ou même `Sites` entier (une topologie par
   site). On peut aussi choisir des `.txt` un par un (*Importer › Relevés : fichiers .txt un par un*), ou le `.json` du collecteur, et un export Genetec
   (`.csv`) pour les vrais noms des caméras.

L'analyse est celle de Cartographie Réseau v3.2, reprise **sans modification**
(`src/releve/`) : CDP/LLDP, tables MAC et ARP, VLAN, trunks, LAG, PoE,
erreurs. La carte reprend les switchs (IP, modèle, n° de série, firmware,
emplacement → bâtiment), les câbles entre switchs avec leurs ports, la fibre
ou le cuivre, la vitesse et les VLAN des trunks, et les caméras / serveurs
**branchés directement** (IP, MAC, VLAN). Les ports RJ45 / SFP sont déduits du
modèle (« C9300-48P » → 48) et les ports d'uplink (« 1/1/49 », « Gi1/1/1 »)
deviennent les cages SFP. Les **anomalies** du relevé (liaison agrégée
dégradée, VLAN natif différent, port en erreur, PoE presque saturé, switch
non relevé…) s'affichent sur la fiche de chaque switch et sont listées à la
fin du texte. Un équipement vu seulement derrière un lien entre switchs n'est
pas placé : on ne sait pas où il est branché.

**Sécurité** : la page ne se connecte toujours à rien ; elle lit les fichiers
que le script a écrits. Les **sauvegardes de configuration** (`Config Switch`,
qui peuvent contenir des mots de passe) ne sont **jamais lues**, même choisies
par erreur (reconnues à leur dossier, leur nom et leur en-tête). Le script, lui,
se connecte aux switchs : lancez-le seulement sur le réseau des switchs, avec
un compte en lecture si possible.

L'export Excel de Cartographie Réseau (onglets Switchs, Liens, Équipements…)
s'importe aussi avec **Importer › Tableau Excel ou CSV**.

## Saisir : le texte (pour aller vite)

**Une ligne = un équipement ou un câble.** On peut l'écrire en français
courant ; sous l'éditeur, l'outil **explique la ligne où se trouve le curseur**
(« J'ai compris : Caméra « CAM-1 » · IP … · branché sur SW-1 port 3 ») et
signale ce qui ne va pas, en proposant le bon nom en cas de faute de frappe.

```text
site Lyon
switch SW-1 | ip 10.0.0.2 | 24 ports | 4 sfp | baie A1 | modèle Cisco 9200
camera CAM x6 | ip 10.0.30.11 | branchées sur SW-1 port 3 | vlan 30
câble SW-1 port SFP1 vers SW-2 port SFP1 | fibre | trunk | vlan 10,30
```

L'écriture courte ci-dessous marche aussi (les deux se mélangent librement).


```text
site Lyon                         # les lignes suivantes sont à Lyon
point École Jaurès                # … dans ce lieu
baie B1                           # … et dans cette baie (lignes en retrait)
  switch SW-JAURES | 10.20.1.2 | Netgear GS110TP | ports=8 | sfp=2 | sur SW-MAIRIE:Te1 | fibre
camera CAM-JAURES x4 | 10.20.31.10 | Dôme 4 MP | sur SW-JAURES:1 | vlan=30

SW-MAIRIE:Te3 -> SW-LILLE-1:Te2 | fibre | trunk | vlan=10,30
FW-SIEGE:WAN2 -> SW-LILLE-1:24 | vpn | secours
```

| Quoi | Comment |
| --- | --- |
| Équipement | `type NOM \| IP \| modèle \| @Site/Lieu \| baie=A1 \| sur SWITCH:port \| vlan=30` |
| Types | passerelle, parefeu, switch, camera, nvr, borne, serveur, nas, poste, imprimante, telephone, onduleur, autre |
| Switch | `ports=24` (RJ45) et `sfp=4` (cages fibre) dessinent la façade |
| Ports différents pour chacun | `switch SW-A, SW-B, SW-C \| ports=24, 8, 48 \| sfp=4, 0, 2` → 1er nombre au 1er nom, etc. (dans le formulaire aussi) |
| Liaison | `SW-1:24 -> SW-2:Te1 \| fibre \| trunk \| vlan=10,20 \| remarque` |
| Câble | `rj45` (ou `cuivre`), `fibre`, `dac` (twinax, SFP direct), `coax` (BNC), `rs485` / `rs232` (série), `usb`, `radio`, `vpn` — sinon déduit (SFP = fibre) |
| Ports de tous les équipements | `serveur SRV-1 \| ports=2 \| sfp=2`, `nvr NVR-1 \| ports=8`… puis `SRV-1:SFP1 -> SW-1:SFP1 \| dac`, `camera CAM-1 \| sur NVR-1:3` ; dans le formulaire, *Ports RJ45 / Cages SFP* existe pour tous les types |
| Plusieurs noms différents | `switch SW-ACCUEIL, SW-ETAGE1, SW-ETAGE2 \| 10.0.0.10 \| sur SW-CORE:5` → IP et ports qui se suivent (dans le formulaire : noms séparés par des virgules) |
| Une IP précise pour chacun | `switch SW-A, SW-B, SW-C \| 10.0.0.5, 10.0.0.9, 10.0.0.20` → 1re IP au 1er nom, etc. (moins d'IP : la suite continue après la dernière) |
| Plusieurs d'un coup | `camera CAM x6 \| 10.0.30.11 \| sur SW:3` → CAM-1 à CAM-6, ports 3 à 8 |
| Un port précis pour chacun | `camera CAM-A, CAM-B, CAM-C \| sur SW-1:3, 7, 12` → 1er port au 1er nom, etc. |
| Site / lieu | `site Lyon`, `point École A` en blocs, ou `@Lyon/École A` sur la ligne |
| N° de série, MAC, masque | `masque=255.255.255.0` (ou `/24`), `serie=FOC1234`, `mac=00:11:22:AA:BB:CC` (toute écriture de MAC est acceptée) ; plusieurs équipements : `serie=A1, A2, A3`, un par nom. MAC illisible, masque faux, MAC / n° de série / IP en double sont signalés |
| IP passerelle | `passerelle=10.20.0.1` sur l'équipement ; ou `site Lyon \| passerelle=…` / `point École A \| passerelle=…` pour tous les équipements du site ou du lieu (l'équipement garde la sienne s'il en a une) |

Au-dessus de l'éditeur, **« Insérer : »** écrit au curseur un bloc prêt à
adapter (Site, Switchs, Caméras, Trunk, Lieu, Entre sites), avec des noms
neutres à remplacer ; **« Exemple complet »** ouvre tout le langage dans une
carte à part (à supprimer ensuite), sans toucher à la vôtre.

L'éditeur colore la syntaxe, souligne les erreurs et propose les sites, les
équipements et **les ports libres** pendant la frappe (`Ctrl+Espace`).

## Naviguer dans le plan 2D

Dézoomé, chaque site et chaque lieu affiche une **carte résumé** (switchs,
baies, caméras, IP de passerelle) ; un clic dessus zoome sur ce site. En
zoomant, on retrouve les façades et les ports. Molette ou boutons ＋ − pour
zoomer, glisser pour se déplacer, le bouton cadre pour tout revoir ; au-dessus, un
filtre ne garde que les switchs, les caméras ou celles hors ligne. Les câbles vont
à angle droit, le cœur de réseau en haut. La
**mini-carte** (en bas à droite, quand la carte dépasse l'écran) se clique ou
se glisse.

## Aide

Bouton **Aide** (en haut à droite) : une fenêtre à onglets — *Formulaire*,
*Texte*, *Carte et dépannage*, *Clavier* — qui s'ouvre sur le mode en cours.
Elle est aussi dans la visionneuse (onglets utiles à la lecture seulement).

## Modifier ou supprimer depuis la carte

- **Cliquer un câble** sur le plan 2D ouvre la fenêtre *Câble* : changer un
  bout, un port (seuls les ports libres sont proposés), le type, les VLAN, le
  trunk, une remarque — ou **Supprimer ce câble**.
- **Cliquer un équipement** ouvre sa fiche : **✎ Modifier** (formulaire),
  **＋ Câble**, **🗑 Supprimer** ; dans la liste de ses câbles, ✎ et ✕ sur
  chaque ligne. La touche **Suppr** supprime l'équipement choisi.
- Supprimer un switch ne supprime pas ce qui y est branché : seuls les câbles
  sont retirés (les équipements sont alors signalés « non reliés »).
- **Tout se rattrape** : après une suppression ou une modification, le message
  en bas de l'écran propose **Annuler** ; `Ctrl+Z` (hors d'un champ) revient
  aussi en arrière, plusieurs fois de suite.
- Les questions de l'outil (nom d'un nouveau site, confirmation avant de
  supprimer une topologie, résultat d'un import) s'affichent dans ses
  propres fenêtres : `Entrée` valide, `Échap` annule.
- Liste des remarques (barre d'état) : en mode *Formulaire*, un clic montre
  l'équipement concerné sur la carte ; en mode *Texte*, il va à la ligne
  (« L.12 »). Un conflit de port nomme les deux équipements : « Port 3 de
  SW-1 déjà utilisé par CAM-1 : AP-1 doit aller sur un autre port ».
- **La barre bleue**, en haut : la topologie affichée (et son menu : nouvelle,
  renommer, dupliquer, supprimer), la recherche (`Ctrl+K`), **Importer**,
  **Ajouter** (équipement ou câble), **Exporter**, puis clair / sombre,
  l'**Apparence** et l'**Aide**.
- **À gauche**, les vues (**Plan 2D**, **Baies**, **Site 3D**, **Caméras** avec
  le nombre hors ligne, **Carte**), puis **Préconisations**, **Suivi**,
  **Scripts** et **Saisie**.
- **À droite**, la fiche de l'équipement choisi : son image, ce qui ne va pas,
  son chemin jusqu'à la sortie, ses ports et ses câbles. **Voir le port** ouvre
  la baie sur le port où il est branché, **Situer** le remet au centre.
- **Saisie** ouvre ou replie le formulaire. Il se replie tout seul après un
  import (la carte prend toute la largeur) et s'ouvre quand on ajoute ou
  modifie un équipement. Ce choix est retenu, comme la légende repliée.
- **La barre d'état**, en bas, compte ce que contient la carte ; un clic sur
  les remarques en ouvre la liste.
- Carte vide : un accueil propose les relevés, un Excel, le formulaire ou un
  exemple.
- **Les machines** (switch, caméra, serveur…) sont dessinées comme du
  vrai matériel, les mêmes dans le formulaire, sur le plan, la carte, la fiche
  et en 3D : modélisées dans Blender (`modeles3d/`), images et modèles inclus
  dans l'outil.

## Dépannage

Cliquer un équipement (ou le chercher par nom ou IP) **allume son chemin
jusqu'à la passerelle** — sur le plan 2D (équipements et câbles traversés,
le reste estompé), dans les **Baies** (équipements du chemin encadrés) et en
**3D** (les autres câbles s'effacent, équipements encadrés). Sa fiche détaille le chemin saut par saut, avec les
ports, le type de câble et les VLAN : « CAM-13 → SW-ACC1 port 5 · RJ45 ·
VLAN 30 », « SW-ACC1 port SFP1 → SW-CORE port SFP1 · fibre · trunk 10,30 »…

## Tout se rattache : relevés, Excel des caméras, Genetec, GPS

Chaque import va dans la topologie du site, quel que soit l'ordre :

- **Relevé des switchs** : s'il existe déjà une topologie pour ce site (même
  nom, ou un `site` du même nom dans son texte), elle est **mise à jour** au
  lieu d'en créer une autre. Sinon, il va dans la topologie affichée si elle n'a
  pas encore de switch (faite depuis l'Excel des caméras, ou vide). Ce qui y
  était attaché est gardé : caméras, Genetec, positions GPS, fond de carte.
  Ctrl+Z revient au texte d'avant.
- **Excel des caméras** (*Importer › Excel des caméras*, ou rangé dans le
  dossier du site) : une colonne **Nom**, et l'**IP** ou la **MAC**, en
  français ou en anglais ; modèle et « Latitude, Longitude » facultatifs. Le
  fichier est gardé avec la topologie et réappliqué à chaque nouveau relevé :
  - chaque caméra du relevé est retrouvée par sa **MAC**, sinon son **IP**,
    sinon son nom, et prend le **nom de l'Excel** ; son IP et son modèle sont
    ajoutés s'ils manquaient. Ses câbles et ses points GPS suivent ;
  - les caméras de l'Excel que le réseau ne montre pas sont **ajoutées sans
    câble**, signalées « pas vues sur le réseau » (éteintes, ou derrière un
    switch non relevé) ;
  - les switchs et routeurs gardent le nom du relevé ; une ligne de l'Excel qui
    ressemble à un switch (« SW-… ») n'est pas ajoutée comme caméra.
- **Export Genetec** : en plus de la comparaison des préconisations, ses noms
  sont donnés aux caméras du relevé (l'Excel des caméras l'emporte s'il dit
  autre chose).
- **Positions GPS** : retrouvées par le nom ou l'IP, donc aussi après qu'une
  caméra a été renommée ; les points posés à la main suivent le nouveau nom.

## Suivi : sites, changements, où brancher, à remplacer

Le bouton **Suivi** ouvre quatre listes, chacune exportable pour Excel :

- **Sites** (`src/tableauBord.ts`) : une ligne par topologie, la plus urgente en
  haut. Tout est recalculé à l'ouverture.
- **Changements** (`src/historique.ts`) : à chaque import d'un relevé ou d'un
  inventaire de PC, l'état du site est gardé dans `Topologie.historique` (le
  premier et les 4 plus récents ; le premier et le dernier si le navigateur
  manque de place). Deux états se comparent par MAC, puis nom, puis IP.
  **Règle à garder** : si un switch n'a pas été relevé une des deux fois, ses
  équipements ne sont pas comparés, et c'est écrit. Jamais une fausse disparition.
- **Où brancher** (`src/places.ts`) : port libre, PoE restant, charge du câble
  montant, VLAN et IP. Le port d'un équipement éteint (nommé sur le switch, ou
  occupé à un relevé d'avant) n'est pas proposé. Une donnée absente donne
  « à vérifier », jamais « oui ».
- **À remplacer** (`src/remplacement.ts`) : disques et Windows suivent les règles
  de `controlerSysteme` (champ `remplacer`) ; s'y ajoutent les machines de 7 ans
  et les écrans de 8 ans.

L'historique est dans la sauvegarde .json, jamais dans la visionneuse.

## Préconisations : sécurité et Genetec

Elles ne s'affichent pas sur la carte : une fois la carte faite, le bouton
**Préconisations** (barre des commandes) ouvre le
rapport, calculé sur le poste à partir de tout ce que la carte contient
(saisie, Excel, relevés des switchs, export Genetec). Il est recalculé à chaque
ouverture : rien à mettre à jour.

Le rapport part de **notre cas** : un réseau vidéo **isolé, sans accès à
Internet**, et **sans ACL** — la séparation repose uniquement sur des VLAN bien
configurés. Il ne parle donc ni de pare-feu, ni de matrice de flux, ni de mises
à jour automatiques.

**Comparaison avec Genetec.** Dans le rapport (ou *Importer › Export Genetec ou Milestone*), ajoutez l'export de Security Center : l'inventaire matériel
(nom, IP, MAC, modèle, firmware, archiveur, **état**) et, pour les débits, la
configuration des caméras (flux, débit, résolution). Colonnes reconnues en
français ou en anglais, .csv ou .xlsx ; l'export est gardé avec la carte. Un
export Genetec placé dans le dossier des relevés est pris aussi. Le rapport
rapproche chaque caméra Genetec de la carte (MAC, puis IP, puis nom) et donne :
les caméras **hors ligne avec le switch et le port où aller voir**, celles de
Genetec introuvables sur le réseau, celles du réseau **absentes de Genetec (non
enregistrées)**, les écarts d'IP ou de nom (bouton pour reprendre les noms
Genetec sur la carte, annulable), les IP en double, le **débit de chaque
caméra** (il sert aux flux vidéo, plus bas) et les versions des caméras.

**Export Milestone.** Même menu, même comparaison. Dans PowerShell, avec le
module officiel MilestonePSTools :

```powershell
Connect-Vms
Get-VmsCameraReport -IncludeRetentionInfo -IncludeRecordingStats | Export-Csv cameras.csv -NoTypeInformation -Encoding UTF8
```

Les deux options ajoutent la durée réellement gardée et le taux
d'enregistrement sur 7 jours (export plus long ; sans elles, le reste marche).

L'outil y prend l'état, la MAC, le modèle, le firmware, le serveur
d'enregistrement (l'archiveur), les flux direct et enregistré, et la position
GPS si elle est renseignée. Un flux à la fois regardé et enregistré compte une
seule fois. `Export-VmsHardware` en .csv est lu aussi (nom, IP, serveur), mais
**il contient les mots de passe des caméras** : l'outil ne lit jamais les
colonnes d'identifiants, affiche une alerte, et le fichier est à supprimer
après l'import. Le classeur .xlsx détaillé de Milestone n'est pas lu.

**Présentation** — courte, lisible par tous :

1. **À corriger en premier** : 5 phrases au plus (pannes critiques, puis
   mesures indispensables à faire).
2. **Les mesures, par classe.** Chaque mesure dit **pourquoi** la mettre (une
   phrase simple), **son effet sur le dépannage et la maintenance**, et son
   **état** sur la carte : *À faire*, *À vérifier* (sur place, ou faute de
   relevé) ou *OK*. Le détail — équipements concernés (un clic les montre sur
   le plan) et **commandes à copier** pour leur marque — Cisco IOS / IOS-XE,
   Aruba CX, HP / ArubaOS-Switch, MikroTik RouterOS 7, Planet (CLI ICLI :
   GS-4210, GS-5220…), Zyxel ZyNOS (GS1920, GS2210, XGS2210) ; la syntaxe
   utilisée est écrite sur chaque bloc, et une commande qu'une marque n'a pas
   n'est pas inventée (« dans l'interface web ») — est replié
   sous « Où et comment » et déplié à l'impression.
   - **Classe 1 · Indispensable** (ne ralentit pas le dépannage, souvent
     l'accélère) : un nom de switch qui dit où il est (nom par défaut ou sans
     le local → nom proposé `SW-<lieu>-<numéro>`, commandes `hostname` et
     emplacement SNMP) ; pas de boucle réseau (STP, MAC qui change de port,
     plusieurs racines STP, switchs reliés en anneau, câbles doublés non
     agrégés) ; une IP pour un seul équipement ; des IP fixes (écart avec
     Genetec) ; chaque usage dans son VLAN (VLAN 1, postes dans le VLAN
     caméras, administration mélangée) ; les mêmes VLAN aux deux bouts de
     chaque lien (VLAN natif ou VLAN autorisés différents, VLAN des caméras
     absent du lien montant, caméras réparties sur plusieurs VLAN, trunk vers
     une caméra) ; mots de passe d'usine changés ; tous les switchs relevés.
   - **Classe 2 · Recommandé** (un peu de travail en plus) : ports libres
     désactivés, VLAN natif 999, VLAN autorisés limités sur les trunks, pas de
     petit switch caché, même version logicielle par modèle, heure commune
     (serveur de temps interne), **un 2e lien pour les switchs qui portent
     plusieurs caméras** (4 et plus, en comptant celles des switchs en
     dessous) : l'outil suit le chemin de la vidéo jusqu'à l'archiveur, repère
     le tronçon dont la coupure isolerait les caméras et propose un 2e lien
     vers un autre switch qui rejoint l'archiveur sans passer par le premier
     (« SW-BAT-A : 5 caméras ne tiennent qu'au lien SFP1 vers SW-COEUR-1 →
     ajouter un 2e lien vers SW-COEUR-2 ») ; s'il n'y en a pas, un 2e câble
     agrégé (LACP) vers le même switch.
   - **Classe 3 · Renforcé — à décider** (dépannage nettement plus long) :
     verrouillage des ports par adresse MAC (seulement pour les caméras
     accessibles au public : parking, extérieur), 802.1X (déconseillé ici),
     et garder LLDP/CDP actifs (les couper aveuglerait le relevé et la carte).
3. **Flux vidéo** : chaque caméra envoie sa vidéo vers son archiveur
   (celui de Genetec, sinon le serveur vidéo le plus proche sur la carte) par
   le chemin le plus court ; l'outil additionne les débits sur chaque lien
   entre switchs et sur la carte réseau de chaque archiveur. Débits : ceux de
   l'export Genetec (configuration des flux), sinon **4 Mb/s par caméra**
   (signalé « estimé »). Vitesse d'un lien : son libellé sur la carte (« 1G »,
   « 10G »), sinon le nom du port (Gi = 1 Gb/s, Te = 10 Gb/s…). Mesures : aucun
   lien au-delà de 70 % (au-delà de 50 % : à surveiller), cartes réseau des
   archiveurs, IGMP snooping dans le VLAN vidéo si le direct passe en
   multicast (commandes par marque), caméras au-dessus de 8 Mb/s (profil
   d'encodage). Le tableau « Charge des liens » donne pour chaque lien les
   caméras, le débit, la vitesse et une jauge.
4. **Pannes et anomalies relevées** (caméras hors ligne avec le switch et le
   port, liaison agrégée dégradée, erreurs de câble, PoE…), avec les commandes
   de contrôle puis de redémarrage PoE.
5. **Genetec**, **plan des VLAN**, **versions logicielles** (repliées).

Exemples : « SW-COEUR-1 : Gi1/0/1, Gi1/0/5, Gi1/0/14, Te1/1/4 » sous *Désactiver
les ports qui ne servent pas* ; « HP-2530-24G : nom par défaut → proposé :
SW-BATA-R0-01 » ; « Gi1/0/2… — à faire en même temps en face : SW-PARKING
port 25 » sous *VLAN natif 999*. Les commandes de modification sont à passer en
fenêtre de maintenance, après une sauvegarde de la configuration. **Imprimer /
PDF** produit le rapport.

**Versions.** Pas de base de failles embarquée : sans connexion, elle serait
vite périmée. Les équipements n'ayant pas Internet, les mises à jour se
téléchargent chez le constructeur depuis un poste de l'entreprise, puis
s'installent à la main.

## Caméras : l'état figé et le direct

L'onglet **Caméras** réunit sur une ligne ce que dit le réseau (IP, switch,
port) et ce que dit l'export Genetec ou Milestone (état, archiveur, firmware,
flux). La fiche d'une caméra détaille chaque flux : résolution, images/s,
codec, débit. On
filtre, on trie, un clic montre la caméra sur le plan, et **Liste (.csv)**
exporte ce qui est affiché.

- **Où regarder d'abord** : les caméras hors ligne sont regroupées par switch.
  Toutes celles d'un switch : c'est sans doute le switch ou son lien montant.
  Toutes celles d'un archiveur, sur plusieurs switchs : c'est l'archiveur.
- **À contrôler** (`src/controles.ts`) : les caméras en ligne qui n'enregistrent
  pas, sans licence, avec une erreur de disque, qui gardent moins de jours que
  prévu, envoient nettement moins d'images que réglé, ou n'ont pas la
  résolution des autres du même modèle. Du plus grave au moins grave, avec quoi
  vérifier ; repris dans les préconisations. L'enregistrement vient du rapport
  Milestone ; une colonne absente ne déclenche rien.
- **Partie figée (export Genetec ou Milestone, sans SNMP)** : l'état vaut à la date du
  fichier exporté, toujours écrite à côté. Ni vert ni rouge : une caméra hors
  ligne porte un rond creux ambre sur le plan. Passé 24 h, l'outil conseille
  de refaire l'export.
- **Partie temps réel (relais SNMP)** : vert = port allumé, rouge = port
  coupé, sur le plan, la carte GPS et dans la colonne « Port en direct ». Un
  port allumé ne prouve pas que la caméra enregistre : c'est le logiciel vidéo qui le dit.
- L'état des caméras ne part ni dans le PDF, ni dans le SVG, ni dans la
  visionneuse.

## Carte GPS : tous les sites sur la carte

Onglet **Carte GPS** : tous les sites (toutes les topologies) sur la carte de
France, avec le détail des communes en Île-de-France. De loin, un repère par
site (nombre de caméras, et combien sont hors ligne d'après Genetec) ; de près,
chaque caméra, colorée selon son état Genetec. Un clic sur une caméra ouvre son
site et sa fiche, et donne **le switch et le port** où elle est branchée.

- **Les positions** : un Excel ou un CSV, une ligne par caméra, avec son
  **nom** ou son **IP** et **latitude et longitude dans la même colonne,
  séparées par une virgule** : « 48.8566, 2.3522 », comme Google Maps les
  copie (« 48,8566, 2,3522 » marche aussi). L'en-tête de cette colonne peut
  être « Latitude, Longitude », « LATITUDE ET LONGITUDE », « Lat/Long », « GPS »
  ou « Coordonnées ». Deux colonnes séparées Latitude et Longitude sont aussi
  lues, de même que les degrés-minutes-secondes. L'en-tête peut être plus bas
  que la 1re ligne ; latitude et longitude inversées sont remises dans l'ordre.
- **Deux façons de l'importer** : *Importer › Excel des caméras*, ou
  rangé **dans le dossier du site avec les relevés** (`Sites › votre site`) :
  il est lu avec les relevés. Plusieurs sites : chaque fichier va au site de
  son dossier.
- **Les switchs se placent par bâtiment**, pas un par un. Le bâtiment est
  reconnu dans l'emplacement du switch (relevé ou « lieu » du formulaire) :
  « Batiment A - local R+0 » et « Bat. A - local R+1 » donnent tous deux
  **Bâtiment A** ; « Parking - baie P1 » donne **Parking** (le local, la baie,
  l'étage sont retirés). Sans emplacement, il est cherché dans le nom
  (« SW-BAT-A »), sinon c'est le site. Mots reconnus : bâtiment, bât, bat,
  building, bldg, immeuble, pavillon, bloc, aile. Dans l'Excel, une ligne avec
  le nom du bâtiment, écrit comme on veut (« BAT A », « Bâtiment A »,
  « Site B · Bâtiment 1 » si deux sites ont un bâtiment du même nom) et ses
  coordonnées, sans IP : tous ses switchs, NVR et autres équipements réseau
  le suivent. Les caméras gardent chacune leur point. Un switch peut quand
  même avoir son propre point (dans un abri à part, par exemple).
- **Ou à la main** : bouton **Placer…** sur la carte. Sont proposés d'abord
  les **bâtiments** (un clic place tous leurs switchs), puis les caméras non
  placées. On **clique sur la carte** à l'endroit, ou on **colle les
  coordonnées** (Google Maps : clic droit › copier les coordonnées) ; le
  suivant est proposé aussitôt. Un point déjà placé : clic dessus ›
  **Déplacer** ou **Retirer de la carte**.
- **Sur la carte** : chaque bâtiment (maison, avec le nombre d'équipements
  réseau), les **câbles entre bâtiments** (orange pour la fibre) et le câble
  de chaque caméra vers son switch. Un clic sur un bâtiment donne ses
  équipements et ses caméras placées (dont hors ligne) et surligne ses câbles.
- **Le modèle** : *Exporter › Tableau Excel* liste les équipements de la carte,
  il ne reste qu'à remplir la colonne « Latitude, Longitude ».
- **Les câbles** : chaque caméra est reliée à son switch, d'après le relevé ou
  les colonnes *Switch* et *Port* de l'Excel ; la phrase complète s'affiche au
  survol. Un switch sans position est placé d'office près de ce qui est branché
  dessus (rond en pointillé) : clic › **Placer au bon endroit**. Le bouton
  **Câbles** les cache.
- **Fond flou de près** : la carte de la région s'arrête au zoom 14. L'outil
  propose alors **Avoir la carte nette** : un script déjà réglé, qui ne
  télécharge que les rues autour des caméras (zooms 15 à 18, quelques Mo). On
  glisse ensuite le dossier « Carte nette - SITE » sur l'outil.
- **Contours dans le fichier** (`src/fonds-carte.json`, ~300 Ko : IGN Admin
  Express / INSEE, Licence Ouverte Etalab, simplifiés par
  `scripts/fonds-carte.mjs`) : départements et communes d'Île-de-France,
  toujours là.
- **Rues, routes, bâtiments, cours d'eau : la carte Île-de-France, sans
  Internet.** Trop lourde pour tenir dans le fichier HTML, elle se prépare
  **une seule fois pour tous les sites** :
  1. Sur un PC relié à Internet : *Scripts › Préparer la carte
     (.bat)*, choix **1 · Toute l'Île-de-France**. Il télécharge le **Plan
     IGN** de toute la région (zooms 8 à 14 : toutes les rues, les bâtiments,
     les noms ; environ 10 500 tuiles, 0,5 Go, téléchargées 8 à la fois) dans le dossier
     `Carte Ile-de-France`. Choix **2** : jusqu'au zoom 15, plus net de près
     (environ 1,3 Go). Interrompu, il reprend où il s'était arrêté.
  2. Dans l'outil : *Importer › Fond de carte* et choisir ce dossier en entier (ou le glisser sur l'outil). La carte
     est rangée sur ce poste (dans le navigateur) et s'affiche ensuite **sans
     aucune connexion**, sous tous les sites.
- **Plus de détail autour d'un site** (facultatif) : choix **3 · Un site** du
  même script. Le centre est pris dans l'Excel du site (ou on colle des
  coordonnées), rayon 300 m à 3 km ; Plan IGN jusqu'au zoom 18 et **photo
  aérienne**, dans `Sites › votre site › Carte` (5 à 25 Mo, quelques minutes).
  Il est importé avec les relevés du site, ou par *Importer › Fond de carte*.
  Boutons *Plan IGN / Photo aérienne / Sans fond* sur la carte.
- **Aucune connexion depuis l'outil** : il ne charge jamais de carte sur
  Internet (politique de sécurité du fichier). Seul le script de préparation
  se connecte, une fois, au serveur public de l'IGN, qui voit la zone
  téléchargée (pas les caméras ni le réseau). Le fond ne va pas dans la
  visionneuse.
- **Sensible** : un bandeau le rappelle sur la carte ; les positions ne vont
  pas dans la visionneuse.

## Trafic en temps réel (relais du site)

> **Pas encore proposé dans l'outil** : le relais est prêt (et testé sur un
> switch simulé), mais son entrée de menu et son aide sont masquées en
> attendant les essais SNMP sur site. Pour l'activer : `PROPOSER_RELAIS = true`
> dans `src/main.ts`, puis `npm run fichier`. En attendant, le script est dans
> `releve-switchs/Relais temps reel.bat`.

Une fois le site en service, on peut voir le trafic des switchs **en direct**
sur la carte : *Scripts › Relais temps réel (.bat)*.

1. Sur un PC du réseau du site, mettez « Relais temps reel.bat » dans le
   dossier « Cartovigie », à côté de « Relever les switchs.bat », du fichier
   `cartovigie-v….html` et du dossier `Sites` (il reprend la liste des
   switchs du site, `switchs.txt`).
2. Sur les switchs : SNMP **en lecture seule**, de préférence **v3**
   (utilisateur, authentification SHA/SHA-256, chiffrement AES-128), limité à
   l'IP de ce PC. La v2c marche aussi, mais sa community passe en clair.
3. Double-cliquez le relais : site, version SNMP, identifiants, intervalle
   (10 s par défaut). Il essaie chaque switch, puis ouvre
   `http://localhost:8787` dans le navigateur.

Sur la carte : la topologie du site est reprise des relevés (ou celle déjà
sur ce PC), puis chaque câble relevé se colore selon sa charge (vert sous
50 %, orange jusqu'à 70 %, rouge au-delà, pointillé rouge si le port est
coupé) ; des tirets défilent dans le sens du trafic, plus vite quand il y a
plus de débit, et le débit s'écrit sur les liens entre switchs. Le voyant
« Temps réel » (en haut à droite) donne le détail : switchs qui répondent,
switchs de la carte non relevés, liens les plus chargés, ports coupés.

Sécurité :
- **Lecture seule** : le relais ne fait que lire les compteurs des ports
  (SNMP Get / GetBulk), il ne peut rien modifier.
- **Ce PC seulement** : il n'écoute que `127.0.0.1` (rien n'est joignable
  depuis le réseau) et refuse les requêtes dont l'adresse n'est pas
  `localhost` (protection contre le « DNS rebinding »).
- **Aucun mot de passe enregistré** : ils sont demandés à chaque lancement et
  oubliés à la fermeture de la fenêtre, qui arrête tout.
- La copie de l'outil qu'il sert n'autorise de connexion que vers lui-même
  (`connect-src 'self'`) ; le fichier sur le disque n'est pas modifié. Les
  sauvegardes de configuration (« Config Switch ») ne sont jamais servies.

## Logo de l'entreprise

En haut à gauche, le logo **INEO** (par défaut, inclus dans le fichier). Un
clic dessus (ou *Exporter › Logo et nom de l'entreprise*) permet de changer le
nom et de choisir un autre logo (PNG, JPG ou SVG, 300 Ko au plus) depuis le
poste ; « Logo par défaut » remet celui d'INEO. Le logo est
gardé dans ce navigateur — rien n'est téléchargé ni envoyé — et figure sur le
plan imprimé (cartouche), le rapport de préconisations, les exports SVG et
PNG du plan, l'écran d'accueil, l'avertissement d'ouverture et les
visionneuses exportées.

Les apparences **Standard (sombre)** et **Claire** sont aux couleurs INEO :
bleu marine `#00243A` pour les fonds et le texte, vert `#70BC95` pour
l'accent (*Apparence › Accent* : « INEO » par défaut).

## Inventaire des serveurs et PC

`releve-switchs/Inventaire du PC.bat` (menu Scripts) lit les machines Windows (WMI),
sans rien changer, et écrit dans `Sites/<site>/Inventaire PC/` :

- `Inventaire PC - <NOM>.json`, un par machine, pour l'outil ;
- `Inventaire materiel - <SITE>.csv`, un tableau pour Excel, mis à jour à chaque passage.
  Pour un simple inventaire, sans carte, il suffit.
- `Composants - <SITE>.csv`, une ligne par composant des machines physiques (processeur,
  barrette, disque, cartes, écran), avec son numéro de série.

Deux modes :

- **Ce PC** : à lancer sur chaque machine, depuis un partage réseau ou une clé USB (tous
  s'ajoutent au même tableau). Seul moyen, en général, pour les postes sans domaine. Sans droits administrateur, il marche aussi
  (la santé des disques peut manquer).
- **Plusieurs machines** : noms, adresses, plages (`10.0.0.10-60`) ou fichier .txt, avec
  un compte administrateur. WMI par RPC chiffré (ports 135 et dynamiques), sinon WinRM
  (5985). Après deux refus d'entrée, il s'arrête pour ne pas bloquer le compte, et
  propose d'en essayer un autre. Le mot de passe n'est jamais écrit. Les machines
  injoignables sont listées dans le tableau, colonne « Remarque ».

L'usure et les heures de marche des disques demandent les droits administrateur. Les clés et
disques USB sont laissés de côté. Derrière une carte RAID, Windows ne voit que le volume :
l'état et le numéro de chaque disque se lisent dans l'outil du fabricant (iDRAC, iLO…).

Les VM sont reconnues (VMware, Hyper-V, Proxmox…). Seul Hyper-V dit à la VM le nom de
son hôte. Les machines Linux et les hôtes ESXi ne sont pas lus.

- **Import** : *Importer › Inventaire des PC et serveurs*, ou avec le dossier du
  site. L'inventaire reste attaché à la topologie (champ `systemes`, donc aussi
  dans la sauvegarde .json) ; il ne va ni dans le texte de la carte (sauf nom, IP,
  MAC, modèle), ni dans la visionneuse.
- **Rattachement** : par MAC, sinon IP, sinon nom. Un nom inventé par le relevé
  (« SRV-5-1 ») devient le nom Windows ; un nom choisi à la main est gardé.
- **Contrôles** : disque en panne, usé ou plein, pilote graphique absent, service vidéo arrêté, carte à 100 Mb/s,
  heure non synchronisée, Windows plus suivi. Les dates de fin de suivi sont dans
  `src/systeme.ts` (`FIN_…`) : à compléter quand Microsoft sort une version.
- **Jours d'enregistrement** : place hors disque Windows ÷ débit des caméras de
  l'archiveur. C'est une estimation, en enregistrement continu.

## Versions

Une seule source : `version` dans `package.json`. Elle s'affiche dans l'outil
(« Cartovigie v4.9 ») et donne son nom au fichier livré :
`npm run fichier` produit `cartovigie-v<majeur.mineur>.html` et son
empreinte, et retire du dossier le fichier de la version précédente (son
historique reste dans git). Pour une nouvelle version : changer `version`,
puis `npm run fichier`.

- **v4.9** — Observateur d'événements heure par heure (« Inventaire du PC.bat » 1.8) : chaque coupure avec son début
  (6008), son retour, sa durée, sa cause (41 : écran bleu, bouton maintenu, ou rien de noté) et les erreurs de l'heure
  d'avant ; chaque erreur avec ses dates, son code et la log de Windows mot pour mot (comptes, e-mails et mots de passe
  masqués par le script). Les redémarrages voulus (1074, 6006, 6005) sont à part, et les services en échec pendant
  ceux-ci ne comptent pas comme des pannes. Nouveau tableau « Chronologie - SITE.csv ». Les codes sont expliqués dans
  `src/codes.ts`, l'affichage à déplier est dans `src/vueJournaux.ts`.
- **v4.8** — nouveau nom : **Cartovigie** (carte + vigie), à la place de « Topologie réseau » et « Carto Réseau ». Les sites
  enregistrés (`carte-reseau:…` dans le navigateur), les sauvegardes et les relevés faits avant restent lisibles.
- **v4.7** — « Si je débranche ? » : sur la fiche d'un équipement ou à côté d'un câble, l'outil montre sur le plan ce qui
  tombe (caméras qui n'enregistrent plus, équipements sans réseau, sortie du site) et en fait une liste pour Excel.
  D'après les câbles de la carte (`src/coupure.ts`) ; ne part ni dans le PDF, ni dans les images.
- **v4.6** — gravité et seuils de l'Observateur d'événements : critique, important, à vérifier ou information, avec le
  nombre de fois à partir duquel on change de niveau. Seuils dans `SEUILS` (`src/journaux.ts`) et `$Seuils`
  (« Inventaire du PC.bat » 1.6) : à changer aux deux endroits, un essai vérifie qu'ils sont identiques.
- **v4.5** — synchro de l'heure et Observateur d'événements : « Inventaire du PC.bat » 1.5 donne, pour chaque machine,
  l'état de la synchro, la source et le décalage (`src/horloge.ts`), et les erreurs des 30 derniers jours regroupées
  (`src/journaux.ts`, tableau « Evenements - SITE.csv »). Les relevés des switchs lisent leur horloge et leur NTP
  (commandes.txt version 8). Tableau « Synchronisation de l'heure » dans les préconisations.
  Jamais lus : le journal Sécurité, le texte des messages. Aucun serveur de temps public n'est interrogé.
- **v4.4** — la 3D s'affiche dans tous les navigateurs, Firefox compris : `src/rendu3d.ts` essaie la carte graphique
  (réglages complets, puis simples), sinon calcule l'image avec le processeur (mêmes formes, sans ombres ni reflets).
  Essayé dans Firefox et Firefox ESR avec et sans WebGL, et dans Chromium.
- **v4.3** (noms) — un même site, emplacement ou switch écrit de plusieurs façons est rangé ensemble (`src/noms.ts`) :
  casse, accents, espaces, tirets, pluriel et une faute de frappe sur les noms longs ; jamais sur un numéro ou un mot
  court. Un Excel d'un site déjà présent peut le compléter (`completer`, `src/rapprochement.ts`). Dans la saisie en
  texte, une faute de frappe est signalée, pas corrigée.
- **v4.3** — câbles compris et écrits en clair : 11 présentations courantes d'Excel reconnues (`src/tableur.ts`,
  essais dans `test/excel.test.ts`), phrases « CAM-1 est branchée sur SW-PARKING, port 5 » avant l'import, export et modèle
  Excel à deux onglets (`src/excel.ts`, `src/xlsx.ts`). Carte : câbles des caméras tracés, switch sans position estimé
  d'après ses câbles, avis quand le fond est agrandi et script « Carte nette » réglé pour le site. 3D : un message au lieu
  d'une page blanche, reprise après une coupure de la carte graphique, caméras créées même avec un Excel « nom + position ».
  Switch géré par le client (`gestion=client`, `chezLeClient` dans `src/saisie.ts`) : dessiné avec ses câbles, sans IP ni
  relevé réclamés, absent des préconisations et de « Où brancher ». Ports demandés seulement aux switchs, routeurs et pare-feu.
- **v4.2** — import du fond de carte guidé (`src/ui/fondImport.ts`) : l'outil dit de choisir le
  dossier entier (Windows n'y montre pas les fichiers), accepte le dossier glissé, et le
  reconnaît aussi par les autres menus ; `carte.json` donné seul ramène au bon endroit.
- **v4.1** — vue 3D allégée, sans changement d'aspect : plus aucun dessin quand rien ne bouge
  (les voyants ne clignotent que de près), objets identiques dessinés en une fois
  (`grouper` dans `src/vue3d.ts`), câbles moins découpés. Sur 240 caméras : 540 appels de
  dessin par image au lieu de 2 025, et 0,9 million de triangles au lieu de 1,7.
- **v4.0** — nouvelle interface d'après la maquette : vues à gauche, fiche à droite avec
  « Voir le port », recherche `Ctrl+K`, matériel modélisé dans Blender, plan 2D aux câbles à
  angle droit, bâtiments en 3D, carte à fond neutre et zone filmée (colonne Orientation)
- **v3.6** — les 4 scripts ont la même présentation : étapes, récapitulatif avant de lancer,
  avancement, bilan ; le relevé des switchs reprend les échecs sans tout refaire et retient la clé
  SSH de chaque switch ; barre des commandes sur une seule ligne. Documentation technique.
- **v3.5** — bouton « Suivi » : tableau de bord des sites, changements entre deux relevés,
  où brancher une caméra (port, PoE, IP), matériel à remplacer
- **v3.4** — nettoyage du code, essais automatiques des scripts Windows, fins de ligne du
  relais corrigées
- **v3.3** — inventaire depuis un partage réseau : plusieurs postes peuvent écrire en même
  temps dans le même tableau
- **v3.2** — machines physiques : barrettes, disques (usure, heures), carte RAID, carte
  graphique, écrans, BIOS, VM d'un hôte Hyper-V ; tableau des composants
- **v3.1** — inventaire de plusieurs machines ou VM Windows depuis un seul PC, tableau
  matériel pour Excel, machines virtuelles reconnues
- **v3.0** — inventaire des serveurs et PC (« Inventaire du PC.bat ») : fiche, switch et
  port, disques, Windows, heure, jours d'enregistrement estimés
- **v2.9** — caméras en ligne mais à contrôler : enregistrement, licence, disque,
  durée gardée, cadence, résolution
- **v2.8** — export Milestone (rapport des caméras) en plus de Genetec ; chaque
  flux détaillé sur la fiche ; alerte si un fichier contient des mots de passe ;
  débits plus comptés deux fois quand on réimporte un export sous un autre nom
- **v2.7** — vue Caméras : état Genetec daté, pannes regroupées par switch,
  liste à exporter ; vert et rouge réservés au direct ; le plan garde son
  zoom quand on change d'onglet
- **v2.6** — machines redessinées comme du vrai matériel (métal, plastique,
  verre), sans animation
- **v2.5** — nouvelle interface : machines dessinées, saisie repliable, barre
  des commandes unique, barre d'état, bleu marine INEO
- **v2.4** — carte Île-de-France entière préparée une fois (rues, bâtiments)
  puis sans Internet pour tous les sites ; la Carte GPS s'ouvre sur
  l'Île-de-France. Tout ce qu'on importe se rattache au même site, dans n'importe
  quel ordre : relevés des switchs, Excel des caméras (noms, IP, MAC, GPS),
  export Genetec, positions et fond de carte.
- **v2.3** — vrai fond de carte (rues, bâtiments, cours d'eau, photo aérienne)
  grâce au fond IGN préparé une fois par site, puis hors ligne ; switchs placés
  par bâtiment, câbles entre bâtiments sur la carte ; latitude et longitude
  dans une seule colonne.
- **v2.2** — trafic en temps réel sur la carte avec « Relais temps reel.bat »
  (SNMP v3/v2c en lecture seule, page servie sur ce PC uniquement) ;
  logo INEO partout, apparences sombre et claire aux couleurs INEO, une
  icône propre à chaque bouton et onglet. Le relais SNMP est prêt mais pas
  encore proposé dans le menu.
- **v2.1** — Carte GPS de tous les sites (France, communes d'Île-de-France),
  positions des caméras par Excel ou CSV (seul ou avec les relevés) ou posées
  à la main (clic sur la carte ou coordonnées), switchs reliés à leurs caméras,
  avertissement de confidentialité à l'ouverture.
- **v2.0** — préconisations par classe (pourquoi, effet sur le dépannage),
  flux vidéo et charge des liens, 2e lien pour les switchs à caméras,
  commandes MikroTik / Planet / Zyxel, logo de l'entreprise, version dans le
  nom du fichier.
- **v1** — carte 2D, baies, 3D, imports (formulaire, texte, Excel, relevés des
  switchs, Genetec), exports, préconisations.

## Couleurs

Dans **Apparence** : *Clair* (par défaut), *Sombre*, ou *Noir studio* (inspiré des
sites d'agences de design : noir pur, texte gris clair en majuscules
espacées, sans arrondis ni ombres, filets fins, beaucoup de vide).

Bouton **Apparence** (en haut) : l'**accent de l'interface** — Vert INEO (par défaut), Bleu, Cyan technique, Graphite neutre, Violet ou une couleur libre, choisis pour rester lisibles sur fond sombre et ne pas se confondre avec les couleurs d'état (vert = OK, ambre = attention, rouge = erreur) — ; le **fond de la carte** (2D et 3D) et le **fond de l'interface**, puis une pastille par type de câble (RJ45, fibre,
DAC, coaxial, série, USB, radio, VPN, trunk) et par type d'équipement. Le plan
2D, la 3D, le PDF, le SVG et la visionneuse exportée suivent ; les couleurs
sont retenues sur le poste, et **Couleurs d'origine** revient aux réglages de
départ.

En 3D, chaque bâtiment (lieu) a la taille de ce qu'il contient — la rangée de
baies au fond, l'espace devant, les équipements posés au sol — et les
bâtiments d'un site sont regroupés côte à côte.

## Exporter (s'ouvre partout)

| Export | S'ouvre avec |
| --- | --- |
| **Dossier imprimable · PDF** — plan 2D A3 avec cartouche et légende, les baies vues de face côte à côte, puis le tableau des équipements par site | tout lecteur PDF ; choisir l'imprimante « Enregistrer au format PDF » |
| **Visionneuse interactive (.html)** — 2D + 3D, topologie incluse, lecture seule | n'importe quel navigateur, hors ligne |
| **Maquette 3D (.glb)** | Visionneuse 3D de Windows, PowerPoint, Blender… |
| **Plan 2D (.svg)** | navigateur, Inkscape, Illustrator, Visio, Word |
| **Image (.png)** | tout |

Le PDF et le SVG sont produits en version claire (fond blanc) pour
l'impression ; les façades de switch restent réalistes.

**Signature des documents** (*Exporter › Signature des documents*) : le nom
écrit sur le PDF, le SVG et la visionneuse (« établi par … »). Laissez-la
vide pour ne rien signer.

La **visionneuse** s'ouvre avec un bandeau « Lecture seule · exportée le … » :
on sait tout de suite qu'on regarde une copie figée, sans menu d'édition.

## Rapide, même sur un grand réseau

Testé avec 12 sites et 350 équipements. Pendant la frappe, l'outil attend une
courte pause avant de redessiner, et ne redessine que la vue affichée (le
plan 2D, la 3D ou le formulaire cachés sont mis à jour quand on y revient, ou
juste avant un export). La 3D n'est dessinée que lorsque quelque chose bouge :
au repos, la carte graphique ne travaille pas. Sur ce réseau de test, une
modification coûte environ 0,07 s en 2D et 0,4 s avec la 3D ouverte.

## Modifier l'outil (développeurs)

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # calculs, imports, et les scripts Windows sur un Windows simulé (demande PowerShell 7)
npm run fichier    # reconstruit cartovigie-v<version>.html et son empreinte SHA-256
```

| Fichier | Rôle |
| --- | --- |
| `src/saisie.ts` | lecture du texte : sites, lieux, liaisons, câbles, trunks, alertes |
| `src/facade.ts` | ports d'un switch et leur place, chemin vers la passerelle |
| `src/disposition.ts` | placement automatique : sites › lieux › équipements sous leur port |
| `src/plan2d.ts` | plan 2D en SVG (façades réalistes, version claire pour l'export) |
| `src/vue3d.ts` | salles, baies, plateaux à caméras, câbles ; export .glb |
| `src/horloge.ts` | synchro de l'heure des machines et des switchs |
| `src/journaux.ts` | Observateur d'événements : gravité, coupures, redémarrages voulus, quoi faire |
| `src/codes.ts` | ce que veulent dire les numéros d'événement et les codes d'erreur de Windows |
| `src/vueJournaux.ts` | les lignes à déplier (préconisations et fiche) |
| `src/rendu3d.ts` | dessine la vue 3D : carte graphique si le navigateur la donne, sinon le processeur |
| `src/formulaire.ts` | saisie simple par listes |
| `src/editeur.ts` | éditeur texte avec coloration et suggestions |
| `src/impression.ts` | dossier imprimable / PDF |
| `src/projets.ts` | topologies multiples, sauvegarde et import |
| `src/tableur.ts` | import Excel (.xlsx) / CSV, sans bibliothèque |
| `src/carto.ts` | lecture de l'export Excel de Cartographie Réseau (relevé automatique) |
| `src/releve.ts` | relevés des switchs (.txt du script) → carte, anomalies |
| `src/releve/` | moteur d'analyse de Cartographie Réseau v3.2, repris tel quel |
| `src/securite.ts`, `src/vueSecurite.ts` | préconisations par classe (pourquoi, effet sur le dépannage, état), pannes, VLAN, versions ; rapport |
| `src/commandes.ts` | commandes par marque de switch (une « syntaxe » par famille : Cisco, Aruba CX, HP, MikroTik, Planet, Zyxel) |
| `src/coupure.ts` | « Si je débranche ? » : ce qui tombe si on coupe un équipement ou un câble |
| `src/flux.ts` | flux vidéo : chemin caméra → archiveur, charge des liens et des archiveurs, points uniques de panne |
| `src/entreprise.ts`, `src/ui/entreprise.ts`, `src/logoIneo.ts` | logo et nom de l'entreprise (logo INEO par défaut, `src/assets/logo-ineo.png`) sur l'outil et les documents |
| `src/version.ts`, `scripts/fichier.mjs` | la version (package.json) dans l'interface et dans le nom du fichier livré |
| `src/genetec.ts`, `src/genetecLecture.ts` | export vidéo : lecture (Genetec), comparaison avec le réseau, flux et débits |
| `src/systeme.ts` | inventaire des serveurs et PC : lecture, rattachement (MAC, IP, nom), contrôles, dates de fin de suivi de Windows |
| `src/controles.ts` | caméras en ligne mais à contrôler : règles, gravité, conseils |
| `src/milestone.ts` | lecture d'un export Milestone, alerte sur les mots de passe |
| `src/positions.ts` | positions GPS : lecture de l'Excel / CSV, rapprochement avec la carte (switch, port, état Genetec), position estimée des switchs |
| `src/excel.ts`, `src/xlsx.ts`, `src/ui/excel.ts` | l'Excel de l'outil : onglets et phrases en clair, écriture du .xlsx, téléchargement et aperçu avant import |
| `src/ui/scene3d.ts` | la vue 3D dans la page : chargement, message si elle ne peut pas s'afficher, reprise |
| `src/vueGps.ts`, `src/ui/gps.ts` | la Carte GPS (tous les sites) et son branchement dans l'outil |
| `src/fonds-carte.json`, `scripts/fonds-carte.mjs` | fond de carte intégré (départements, communes d'Île-de-France) et le script qui le fabrique |
| `src/tuiles.ts`, `src/ui/fondsCarte.ts` | fond IGN du site : lecture du dossier `Carte`, rangement sur le poste (IndexedDB), tuiles à afficher |
| `releve-switchs/Preparer la carte du site.bat` | télécharge une fois le Plan IGN de toute l'Île-de-France, ou le Plan et la photo aérienne autour d'un site |
| `src/ui/avertissement.ts` | rappel de confidentialité à l'ouverture |
| `src/trafic.ts` | temps réel : rapproche les ports relevés par SNMP des câbles de la carte, débit et charge |
| `src/ui/tempsReel.ts` | temps réel : page servie par le relais, relevés périodiques, voyant |
| `doc/` | la documentation technique : `texte.cjs` (le texte), `documentation.cjs` (la mise en page Word), `images/` (captures, données fictives). `npm install --no-save docx`, puis `node doc/documentation.cjs "Documentation technique.docx"` ; dans Word, clic droit sur le sommaire › Mettre à jour les champs |
| `releve-switchs/` | `Relever les switchs.bat` et `commandes.txt` (le script qui interroge les switchs), `Relais temps reel.bat` (SNMP et petit serveur local pour le temps réel) |
| `test/scripts.test.ts`, `test/scripts/` | essais des .bat : fins de ligne, syntaxe, affichage commun, « Inventaire du PC.bat » lancé sur un Windows simulé et « Relever les switchs.bat » sur des switchs simulés |
| « affichage commun » dans chaque .bat | titres, étapes, choix, lignes d'avancement : le même bloc recopié dans les 4 scripts (chacun doit marcher seul) ; un essai vérifie qu'il est identique |
| `src/main.ts` | l'état de l'application et l'orchestration : rendu, vues, recherche, topologies, annulation |
| `src/ui/fiche.ts` | la fiche d'un équipement (chemin de dépannage, ports, câbles, actions) |
| `src/ui/preconisations.ts` | la fenêtre des préconisations, l'import et la comparaison Genetec |
| `src/ui/suivi.ts` | la fenêtre « Suivi » et ses quatre listes (calculs : `src/tableauBord.ts`, `src/historique.ts`, `src/places.ts`, `src/remplacement.ts`) |
| `src/csv.ts` | écriture des listes pour Excel |
| `src/ui/releves.ts` | import des relevés des switchs, téléchargement du script |
| `src/ui/exports.ts` | exports SVG, PNG, PDF, GLB et visionneuse |
| `src/ui/couleurs.ts`, `src/ui/colonnes.ts` | fenêtres « Couleurs » et « Ce que l'outil a compris de votre tableau » |
| `src/ui/outils.ts`, `src/ui/toast.ts`, `src/ui/panneau.ts` | outils communs, message en bas de l'écran, panneau de saisie (replié, largeur) |
| `src/cameras.ts`, `src/ui/cameras.ts` | vue Caméras : état Genetec, pannes regroupées, ports en direct |
| `src/materiel.ts`, `src/modeles3d.ts` | images et modèles 3D du matériel (inclus dans le fichier) |
| `modeles3d/` | la source Blender du matériel : `materiel.py` (les objets), `exporter.py` (images et `modeles.glb`, avec le module `bpy`) |
| `src/trajets.ts`, `src/disposition.ts` | plan 2D : trajets des câbles à angle droit, place des équipements et des bâtiments |
| `src/ui/recherche.ts` | recherche par nom ou IP (liste, clavier) |
| `maquette-v4/` | la maquette validée avant l'intégration (données fictives) |
| `src/ui/icones.ts` | icônes au trait des boutons |
| `src/explication.ts` | la ligne du curseur expliquée en français (mode Texte) |
| `src/boites.ts` | petites fenêtres de l'outil (à la place de alert / prompt / confirm) |
| `src/baies.ts`, `src/elevation.ts` | contenu des baies et vue de face (onglet Baies, PDF) |
| `src/apparence.ts` | couleurs, apparences (standard, claire, noir studio), accents |
