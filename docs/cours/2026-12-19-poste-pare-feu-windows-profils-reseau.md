# Fiche — Pare-feu Windows : trois profils, et pourquoi une règle « marche au bureau mais pas ailleurs »

*Piste : poste de travail et support · samedi 19 décembre 2026 · lecture : 25 min · liens : fiches du 21 nov. (NCSI), 10 nov. (DC locator), 12 déc. (stratégie de groupe)*

> **Rappel :** observations dans **ton laboratoire** (VM Windows + domaine de labo). Lire le profil actif d'un poste réel est de l'exploitation normale ; **changer une règle ou une catégorie réseau sur un poste de production, non.**

## 1. Pourquoi ce mécanisme
Un utilisateur dit : « mon application de partage d'écran (ou mon partage de fichiers, ou le bureau à distance) marche au bureau, pas depuis chez moi ». Même poste, même règle de pare-feu ; ce qui a changé, c'est le **profil réseau** que Windows applique. Comprendre qui choisit le profil, et sur quels critères, évite de désactiver le pare-feu « pour voir » (ce que Microsoft déconseille).

## 2. Le mécanisme (source : Microsoft Learn, « Windows Firewall », mis à jour le 2026-11-17, lu le 2026-12-19)
- **Rôle :** le pare-feu Windows est un filtre **de l'hôte**, à double sens (« host-based, two-way network traffic filtering »), activé par défaut sur toutes les éditions. **Comportement par défaut :** bloquer tout le trafic **entrant** non sollicité ou ne correspondant à aucune règle ; autoriser tout le trafic **sortant** qui ne correspond pas à une règle d'interdiction.
- **Les règles** identifient le trafic autorisé ou bloqué : application/service/programme, adresses IP source et destination (avec des valeurs dynamiques : passerelle par défaut, serveurs DHCP, serveurs DNS, sous-réseau local), protocole, ports TCP/UDP ou plages, type d'interface, type et code ICMP.
- **Les trois profils :** **domaine**, **privé**, **public**. Ils servent à **assigner les règles** : on peut, par exemple, autoriser une application sur un réseau privé mais pas sur un réseau public.
  - **Domaine :** appliqué **automatiquement** à un poste joint à un domaine **quand il détecte la disponibilité d'un contrôleur de domaine**. **Ce profil ne peut pas être défini manuellement.** (La page cite aussi la politique CSP `NetworkListManager`, qui permet aussi la détection du réseau de domaine pour les appareils Microsoft Entra joints.)
  - **Privé :** pensé pour un réseau domestique ; **peut être défini manuellement** par un administrateur sur une interface.
  - **Public :** pensé pour des réseaux publics (Wi-Fi d'hôtel, café, aéroport) avec une sécurité plus élevée ; c'est **le profil par défaut pour un réseau non identifié**.
- **Qui choisit ?** Le pare-feu « works with **Network Location Awareness** » pour appliquer les paramètres adaptés au type de réseau auquel l'appareil est connecté (exemple de la page : profil public au café, privé à la maison).
- **Outils cités :** `Get-NetConnectionProfile` (lit la catégorie active, `NetworkCategory`) ; `Set-NetConnectionProfile` (bascule entre **privé** et **public**).
- **Ne pas arrêter le service** (`MpsSvc`, « Windows Defender Firewall ») : non pris en charge, avec des effets cités (menu Démarrer qui cesse de fonctionner, applications modernes qui n'installent plus ni ne se mettent à jour, activation par téléphone qui échoue). La méthode prévue pour désactiver : désactiver les **profils** en laissant le service tourner.
- **Piège des serveurs fixes** (page « Configure Windows Firewall rules ») : une carte réseau **déconnectée** est automatiquement affectée au type **Public** ; pour un serveur qui ne bouge pas, la page conseille d'appliquer les règles à **tous** les profils afin d'éviter un changement inattendu des règles appliquées quand le type d'emplacement change (nouvelle carte, câble débranché).

**Le lien avec tes fiches :** pour qu'un poste de domaine soit en profil **domaine**, il faut qu'il **trouve un contrôleur** (DC locator, 10 nov.) : DNS correct, enregistrements SRV, connectivité. Sans cela (VPN pas encore monté, DNS d'un réseau public), le poste retombe sur un autre profil et **d'autres règles** s'appliquent. (La détection de connectivité, NCSI du 21 nov., est un mécanisme **différent** : elle sert à l'icône « Internet » ; je n'affirme pas ici qu'elle intervient dans le choix du profil.)

## 3. Lecture du réel
La page de référence ne donne pas d'exemple de sortie ; la référence `Get-NetConnectionProfile` (Microsoft Learn, lue le 2026-12-19) montre seulement la syntaxe et un exemple de commande :
```
PS> Get-NetConnectionProfile -InterfaceAlias "Ethernet1" | Set-NetConnectionProfile -NetworkCategory Public
```
Lecture : la première commande **lit** le profil de connexion de la carte nommée `Ethernet1` ; la seconde **change** la catégorie (ici en `Public`). Les valeurs de `NetworkCategory` lues dans la page de pare-feu : domaine, privé, public. **Je n'ai pas de sortie authentique à te montrer** : à produire dans ton laboratoire. Champs à y repérer : `InterfaceAlias`, `NetworkCategory`, `IPv4Connectivity` (paramètres cités par la référence).

## 4. Ce qui casse, et le symptôme
| Symptôme | Cause probable | Piste |
|---|---|---|
| Partage / bureau à distance OK au bureau, KO à distance | règle limitée au profil **domaine** ; à distance, profil **public** | profil actif (`Get-NetConnectionProfile`) |
| Poste de domaine en profil public au bureau | contrôleur de domaine non détecté (DNS, SRV, VPN) | fiche du 10 nov. |
| Profil « domaine » impossible à choisir à la main | normal : ne se définit pas manuellement | |
| Règles qui changent sur un **serveur fixe** après un câble débranché | carte déconnectée → profil **public** | appliquer les règles à tous les profils |
| « Tout marche si je désactive le pare-feu » | règle manquante pour ce profil | **ne pas** arrêter `MpsSvc` ; examiner la règle |
**Remonter du symptôme à la cause :** quel profil est actif ? la règle s'applique-t-elle à ce profil ? pourquoi ce profil (contrôleur détecté ou non) ?

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| pare-feu de l'hôte | host-based firewall | sur le poste, pas sur le réseau |
| profil réseau | network profile | domaine, privé, public |
| catégorie de réseau | network category | `NetworkCategory` |
| règle entrante / sortante | inbound / outbound rule | par défaut : entrant bloqué, sortant autorisé |
| détection de l'emplacement réseau | Network Location Awareness (NLA) | choisit le profil |
| réseau non identifié | unidentified network | profil **public** par défaut |
| contrôleur de domaine | domain controller | sa détection déclenche le profil domaine |
| service de pare-feu | firewall service (`MpsSvc`) | **ne pas l'arrêter** |
| connexion sécurisée IPsec | IPsec connection security | authentification de bout en bout |
| valeur dynamique | dynamic keyword | passerelle, DHCP, DNS, sous-réseau local |
| jeu de règles | rule set | peut être différent par profil |
| désactiver le profil | disable the profile | méthode prévue, service laissé actif |
Faux amis : « profil réseau » ≠ « profil utilisateur » ; « public » ≠ « Internet » (un réseau d'entreprise mal identifié peut être classé public) ; « désactiver le pare-feu » ≠ « arrêter le service ».

## 6. Comment le dire juste
- **Collègue :** « La règle est faite pour le profil domaine ; depuis chez lui le poste est en public, donc elle ne s'applique pas. Il faut voir pourquoi le contrôleur n'est pas détecté. »
- **Prestataire (EN) :** "The rule is scoped to the Domain profile. Remotely, the device falls back to the Public profile. Can you confirm which profile the rule should apply to, and how the VPN affects domain controller detection?"
- **Ticket (EN) :** "Application works on-site, not remotely. Active network category on the failing device is Public (`Get-NetConnectionProfile`). The firewall rule applies to the Domain profile only. Do not stop the firewall service; review profile scoping and DC detection."

## 7. Exercice (laboratoire, 25 min)
VM Windows jointe à ton domaine de labo, une règle entrante de test **limitée au profil domaine**. **Avant d'agir**, prédis : (1) le profil actif quand la VM voit le contrôleur ; (2) le profil si tu coupes la route vers le contrôleur (DNS modifié, par exemple) ; (3) l'effet sur la règle. Observe avec `Get-NetConnectionProfile`, **note ta sortie** et si elle diffère de ta prédiction. Remets le DNS d'origine.
<details><summary>Solution</summary>
(1) Profil **domaine**, selon la page (contrôleur détecté). (2) Hypothèse : retombe sur **public** (profil par défaut d'un réseau non identifié) ; le délai de bascule et le comportement exact dépendent de la version : **non rejoué**, ton labo fait foi. (3) La règle limitée au domaine ne s'applique plus tant que le profil n'est pas revenu à « domaine ».
</details>

## 8. Révision espacée
Hier (TOCTOU / garde SSRF) : 1) Qu'est-ce que le TOCTOU ? 2) Que renvoie la garde que le client n'utilise pas ? Il y a sept jours (12 déc., GPO) : 3) Quels droits faut-il pour qu'une GPO s'applique (filtrage de sécurité) ?

## 9. Questions de contrôle
1. Quels sont les trois profils du pare-feu Windows ? 2. Quel profil ne peut pas être choisi à la main, et quand s'applique-t-il ? 3. Quel est le profil d'un réseau non identifié ?
<details><summary>Réponses</summary>
1. Domaine, privé, public. 2. Le profil domaine : appliqué automatiquement à un poste joint quand il détecte un contrôleur de domaine. 3. Public.
</details>

## 10. Sources (consultées le 2026-12-19)
- Microsoft Learn, « Windows Firewall » (mise à jour 2026-11-17) : https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/ — comportement par défaut, règles, profils, NLA, ne pas arrêter `MpsSvc`.
- Microsoft Learn, « Configure Windows Firewall rules » : https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/configure — carte déconnectée = profil public.
- Microsoft Learn, `Get-NetConnectionProfile` : https://learn.microsoft.com/en-us/powershell/module/netconnection/get-netconnectionprofile — syntaxe et exemple.
