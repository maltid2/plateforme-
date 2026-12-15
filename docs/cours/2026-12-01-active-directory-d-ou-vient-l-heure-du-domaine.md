# Fiche — D'où vient l'heure d'un poste de domaine : la hiérarchie du service Windows Time

*Piste : Active Directory et Windows Server · mardi 1er décembre 2026 · lecture : 25 min*

> **Rappel :** observations en **laboratoire** (VM Windows Server). Ne modifie pas la source de temps d'un contrôleur de domaine de production ni celle de postes de ton employeur : une mauvaise source de temps casse Kerberos (fiche du 27 octobre) pour tout le domaine. Lire la configuration pour dépanner est de l'exploitation normale.

## 1. Pourquoi ce mécanisme
Fiche du 27 octobre : Kerberos refuse un horodatage trop décalé (tolérance par défaut **5 minutes**, erreur `KRB_AP_ERR_SKEW`). La question suivante, c'est : **qui règle l'heure des postes ?** Un portable dont l'heure dérive, une VM restaurée à une heure ancienne, un contrôleur qui prend l'heure d'une mauvaise source : tous produisent le même symptôme d'authentification.

## 2. Le mécanisme (sources Microsoft Learn, lues le 2026-12-01)
- **Service et protocole.** Le service **Windows Time (W32Time)** utilise **NTP** (*Network Time Protocol*) pour synchroniser les horloges sur le réseau. Il n'est pas une implémentation exacte de NTP, mais utilise les algorithmes définis par ses spécifications. Il ne prend **pas** en charge les pairs en diffusion générale ou multidiffusion.
- **Une hiérarchie prédéterminée.** Dans une forêt AD DS, il existe une **hiérarchie de synchronisation** : les sources les plus précises sont **en haut**. Par défaut, un ordinateur joint à un domaine se synchronise à travers cette **hiérarchie du domaine** : il est **client de temps** (type **NT5DS**, *Net Time 5 Directory Service*).
- **L'exception :** le **contrôleur de domaine qui détient le rôle PDC emulator du domaine racine de la forêt** : lui est configuré pour se synchroniser avec une **source de temps externe**. Les contrôleurs d'un domaine enfant se synchronisent avec les contrôleurs de leur domaine parent ; les postes, avec les contrôleurs de leur domaine.
- **Strate (*stratum*).** Plus la strate est élevée (nombre d'étapes depuis l'horloge de référence), moins l'heure est supposée précise : une source reliée directement à l'horloge de référence est en strate 1 ; ce qui en dépend est en strate 2, etc.
- **Choix et correction.** Quand plusieurs sources sont configurées, W32Time **choisit** la meilleure par les algorithmes NTP. Si l'écart (*time skew*) est **trop grand** pour être corrigé par ajustement de la vitesse de l'horloge, le service **règle directement l'heure** ; cet ajustement s'appelle la **discipline d'horloge**.
- **Authentification.** À l'intérieur de la forêt, la sécurité des paquets NTP échangés entre un poste et son contrôleur de domaine s'appuie sur les fonctions de sécurité du domaine ; **une source de temps spécifiée à la main n'est pas authentifiée** (sauf fournisseur dédié) et est vulnérable à des attaquants ; la configuration entre forêts n'est pas sécurisée.
- **Réseau.** NTP utilise le **port UDP 123** pour toute synchronisation. Le client NTP intégré à W32Time ne peut utiliser que **UDP 123** comme port source.
- **Précision visée.** Microsoft indique qu'on peut atteindre **une milliseconde** de précision dans un domaine, sous conditions décrites dans d'autres pages.

## 3. Lecture du réel
Commandes documentées par la page de référence (`w32tm`) : `w32tm /query /source` (affiche la source de temps), `/configuration`, `/peers`, `/status` ; `w32tm /monitor` ; `w32tm /stripchart /computer:<cible>` (courbe de l'écart avec une autre machine) ; `w32tm /resync` (resynchroniser dès que possible). **Je n'ai pas de sortie authentique de ces commandes à te montrer** ; sur ta VM de laboratoire, la valeur attendue pour un poste de domaine est une source qui est un contrôleur de domaine (à confirmer par ton observation).

## 4. Ce qui casse, et le symptôme
| Symptôme | Cause plausible (documentée ou déduite) |
|---|---|
| Authentification Kerberos refusée, `KRB_AP_ERR_SKEW` | écart > 5 minutes (fiche du 27 octobre) |
| Poste qui garde une source manuelle | configuré à la main (ancien groupe de travail) ; la page prévoit de le remettre sur la hiérarchie du domaine |
| Domaine entier décalé | le **PDC emulator** racine se synchronise sur une mauvaise source |
| Synchronisation impossible | UDP 123 bloqué par un pare-feu |
| VM restaurée ou reprise d'un instantané | horloge ancienne *(déduction, non lue)* |
Remonter : source de temps du poste → source du contrôleur → source du PDC emulator racine → port UDP 123.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| service Windows Time | Windows Time service (W32Time) | |
| protocole d'heure réseau | Network Time Protocol (NTP) | UDP 123 |
| hiérarchie de synchronisation | time synchronization hierarchy | du haut (précis) vers le bas |
| strate | stratum | distance à l'horloge de référence |
| horloge de référence | reference clock | strate 1 |
| écart d'horloge | time skew | |
| discipline d'horloge | clock discipline | ajuster la vitesse ou régler l'heure |
| émulateur PDC | PDC emulator | rôle de maître d'opérations |
| client de temps | time client | type NT5DS |
| source de temps | time source | |
| synchroniser | to synchronize | ≠ « sauvegarder » |
| fuseau horaire | time zone | **≠** décalage d'horloge : NTP raisonne en UTC |
Faux amis : le **fuseau horaire** affiché n'est pas l'heure UTC réelle : un fuseau faux ne casse pas Kerberos, une heure UTC fausse si ; « l'heure est bonne sur l'écran » ne dit pas laquelle est la source.

## 6. Comment le dire juste
- **Collègue :** « Le poste est à plus de cinq minutes : je regarde quelle source de temps il utilise et si le contrôleur qui lui répond est bien synchronisé. »
- **Prestataire (EN) :** "Which time source does the PDC emulator of the forest root domain use? Could you confirm that UDP 123 is allowed between domain members and the domain controllers?"
- **Ticket (EN) :** "Kerberos failures with clock skew on several clients. Checked: client time source (`w32tm /query /source`), DC time source, PDC emulator external source, UDP 123 reachability. Suspected: time source misconfiguration on the PDC emulator."

## 7. Exercice (VM de laboratoire, 20 min, observation seulement)
Sur une VM jointe au domaine de test : relève la **source de temps** du poste, celle d'un contrôleur de domaine, celle du contrôleur qui détient le PDC emulator. **Avant de regarder, prévois** ce que tu attends à chaque niveau.
<details><summary>Solution</summary>
D'après la documentation : le poste devrait afficher un contrôleur de domaine ; un contrôleur de domaine devrait afficher un contrôleur plus haut dans la hiérarchie ; le PDC emulator de la racine, une source externe. **Je n'ai pas rejoué l'exercice** : note ce que tu observes, y compris si ça diffère.
</details>

## 8. Révision espacée
Hier (DHCP) : 1) Que valent T1 et T2 par défaut ? 2) Que fait le client qui détecte une adresse déjà prise ? Il y a sept jours (24 nov, SPN) : 3) Pourquoi un SPN doit-il être unique dans la forêt ?

## 9. Questions de contrôle
1. Quel contrôleur se synchronise sur une source externe ? 2. Quel port utilise NTP ? 3. Pourquoi une source de temps saisie à la main est-elle moins sûre ?
<details><summary>Réponses</summary>
1. Le PDC emulator du domaine racine de la forêt. 2. UDP 123. 3. Elle n'est pas authentifiée (sauf fournisseur dédié) : vulnérable à des attaquants.
</details>

## 10. Sources (consultées le 2026-12-01)
- Microsoft Learn, « How the Windows Time Service Works » : https://learn.microsoft.com/en-us/windows-server/networking/windows-time-service/how-the-windows-time-service-works — hiérarchie, strate, discipline d'horloge, authentification.
- Microsoft Learn, « Windows Time service tools and settings » : https://learn.microsoft.com/en-us/windows-server/networking/windows-time-service/windows-time-service-tools-and-settings — NT5DS, PDC emulator, UDP 123, `w32tm`.
