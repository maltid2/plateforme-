# Fiche — Les cinq rôles FSMO : pourquoi Active Directory est « multi-maître » sauf pour cinq choses

*Piste : Active Directory et Windows Server · mardi 22 décembre 2026 · lecture : 25 min · liens : fiches du 17 nov. (réplication), 1er déc. (heure), 15 déc. (compte machine)*

> **Rappel :** observations dans **ton laboratoire**. Transférer ou « saisir » (*seize*) un rôle sur le domaine de ton employeur est une opération d'administration lourde : **aucun essai d'apprentissage sur le domaine réel**. Savoir quel contrôleur détient un rôle, en lecture, est de l'exploitation normale.

## 1. Pourquoi ce mécanisme
Tu as vu que le PDC emulator de la racine donne l'heure (fiche du 1er déc.). C'est un des **cinq rôles FSMO**. Quand « le contrôleur qui porte le rôle X » tombe, des symptômes précis apparaissent (verrouillages de comptes bizarres, impossibilité de créer des utilisateurs, mots de passe qui mettent du temps à marcher). Connaître les cinq rôles te dit **où regarder**.

## 2. Le mécanisme (source : Microsoft Learn, « FSMO roles », lu le 2026-12-22)
**Le problème que les rôles résolvent.** Active Directory est une base **multi-maître** : on peut écrire sur n'importe quel contrôleur (DC), connecté ou non. Les conflits sont réglés par « *last writer wins* » (la dernière écriture gagne ; les autres sont écartées). Pour certains changements, c'est inacceptable : « it's best to prevent the conflict from occurring rather than to try to resolve it after the fact ». Ces changements sont donc faits en mode **maître unique** : **un seul DC** traite les mises à jour de ce type. Le rôle n'est pas lié à un contrôleur précis (il peut être **transféré** à n'importe quel DC), d'où le nom *FSMO* (*Flexible Single Master Operations*).

**Les cinq rôles** (« Currently in Windows there are five FSMO roles ») :
| Rôle | Portée | Ce qu'il fait (d'après la page) |
|---|---|---|
| **Schema master** | 1 par **forêt** | seul DC qui traite les mises à jour du **schéma** ; réplique ensuite vers les autres |
| **Domain naming master** | 1 par **forêt** | seul DC qui peut **ajouter ou supprimer un domaine** de la forêt (et des références croisées) |
| **RID master** | 1 par **domaine** | distribue les **pools de RID** aux DC ; gère le déplacement d'un objet vers un autre domaine |
| **PDC emulator** | 1 par **domaine** | voir ci-dessous |
| **Infrastructure master** | 1 par **domaine** | met à jour le SID et le DN dans les références **entre domaines** |

**Le RID master, en détail.** Quand un DC crée un objet de sécurité (utilisateur, groupe), il lui attache un **SID** : une partie **domaine** (identique pour tout le domaine) + un **RID** (*relative ID*) **unique** par principal de sécurité. Chaque DC reçoit un **pool de RID** qu'il a le droit d'attribuer ; quand son pool passe sous un seuil, il en **redemande** au RID master, qui prélève dans le pool non alloué du domaine. Le nouveau pool est livré par la **réplication AD**.

**Le PDC emulator, en détail.** Rôle le plus « visible » :
- il est la source de temps faisant autorité du domaine (celui de la **racine de la forêt** fait autorité pour l'entreprise et « should be configured to gather the time from an external source ») ;
- les **changements de mot de passe** faits sur les autres DC lui sont répliqués **en priorité** ;
- quand un DC voit un échec d'authentification pour mot de passe incorrect, il **transmet l'échec au PDC emulator** avant d'afficher « mot de passe incorrect » à l'utilisateur ;
- **le verrouillage de compte** (*account lockout*) est traité sur le PDC emulator ;
- il joue encore le rôle de PDC pour d'anciens clients (NT 4.0).
La page précise : **aucune erreur** si le PDC emulator est injoignable (ou si la valeur de registre `AvoidPdcOnWan` est à 1) ; les DC le contactent quand ils ont un nouveau mot de passe ou quand la vérification locale échoue.

**L'infrastructure master.** Il doit être tenu par un DC qui **n'est pas** un serveur de catalogue global (GC) : sur un GC, il cesse de mettre à jour ses informations (le GC contient une réplique partielle de tous les objets). **Exception :** si **tous** les DC du domaine sont des GC, peu importe qui le détient ; et avec la **corbeille Active Directory** activée, chaque DC met à jour lui-même ses références interdomaines.

**Condition d'activité.** Un rôle n'est actif qu'après réplication entrante réussie du contexte de nommage concerné depuis le démarrage du service (schéma, configuration, domaine). Pour le PDC emulator : actif dès que `fSMORoleOwner` du domaine pointe vers lui, **sans exigence de réplication entrante**. La page précise aussi : « Make sure that an FSMO role seizure reaches the previous owner before the role is used. »

## 3. Lecture du réel
Extrait authentique de la page (vérification avant rétrogradation d'un DC, quand le PDC emulator est injoignable) :
```
PS C:\Users\Capecodadmin> Test-ADDSDomainControllerUninstallation -DemoteOperationMasterRole | fl
Message : Verification of prerequisites for Domain Controller promotion failed. You indicated that this Active Directory domain
          controller is not the last domain controller for the domain "contoso.com". However, no other domain controller for that
          domain can be contacted. Proceeding will cause any Active Directory Domain Services changes that have been made on this
          domain controller to be lost. To proceed anyway, specify the 'IgnoreLastDCInDomainMismatch' option.
Context : Test.VerifyDcPromoCore.DCPromo.General.50
RebootRequired : False
Status : Error
```
Lecture : `-DemoteOperationMasterRole` demande de vérifier la rétrogradation d'un DC **qui porte des rôles** ; `Message` : le test échoue parce qu'**aucun autre DC du domaine n'est joignable** et que ce DC n'est donc pas le dernier selon ce qu'on a déclaré ; la phrase prévient que continuer ferait **perdre** les changements faits sur ce DC et mentionne l'option `IgnoreLastDCInDomainMismatch` (à ne pas utiliser à la légère) ; `Status : Error` = prérequis non remplis ; `RebootRequired : False`. C'est un message de **prérequis**, pas la preuve que le PDC emulator est en panne ailleurs ; je n'ai pas d'autre sortie authentique (par exemple `netdom query fsmo`, que la page lue ne montre pas).

## 4. Ce qui casse, et le symptôme
| Rôle indisponible | Symptôme possible (déduit de la fonction) |
|---|---|
| PDC emulator | heure du domaine non maintenue ; verrouillages de comptes et mots de passe changés pas pris en compte immédiatement ; la page dit qu'aucune erreur n'est levée en cas d'injoignabilité |
| RID master | un DC à court de pool de RID ne peut plus **créer** d'utilisateurs ou groupes (déduction du mécanisme) |
| Schema master | impossibilité de **modifier le schéma** (rare) |
| Domain naming master | impossibilité d'ajouter ou de retirer un domaine/une partition |
| Infrastructure master | références interdomaines **obsolètes** (rare en domaine unique) |
**Remonter du symptôme à la cause :** « je ne peux pas créer d'utilisateur » → RID ; « le compte se verrouille ou le mot de passe n'est pas pris » → PDC emulator ; « le schéma ne se met pas à jour » → schema master. Savoir **quel DC** porte chaque rôle est la première lecture.
**Piège :** un rôle indisponible **n'arrête pas** forcément l'authentification des utilisateurs (la plupart des rôles ne sont sollicités que pour des opérations précises).

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| rôles de maître d'opérations | FSMO (Flexible Single Master Operations) roles | cinq rôles à maître unique |
| multi-maître | multi-master | écriture possible sur tout DC |
| dernier écrivain gagnant | last writer wins | règle de résolution de conflit |
| maître de schéma | schema master | 1 par forêt |
| maître d'attribution des noms de domaine | domain naming master | 1 par forêt |
| maître RID | RID master | 1 par domaine ; pools de RID |
| émulateur de PDC | PDC emulator | heure, mots de passe, verrouillage |
| maître d'infrastructure | infrastructure master | références interdomaines |
| identificateur relatif | relative ID (RID) | partie unique d'un SID |
| identifiant de sécurité | security identifier (SID) | domaine + RID |
| catalogue global | global catalog (GC) | réplique partielle de la forêt |
| transfert / saisie de rôle | role transfer / seizure | seizure = dernier recours, rôle repris sans l'ancien DC |
| verrouillage de compte | account lockout | traité sur le PDC emulator |
| corbeille AD | AD Recycle Bin | change le rôle de l'infrastructure master |
Faux amis : « PDC » (NT 4.0) ≠ « PDC emulator » (rôle FSMO actuel) ; « maître » (*master*) ≠ « le seul DC utile » ; « transférer » (*transfer*, propre, ancien DC joignable) ≠ « saisir » (*seize*, ancien DC perdu).

## 6. Comment le dire juste
- **Collègue :** « Les verrouillages de comptes remontent vers le PDC emulator : avant de toucher aux comptes, je regarde quel contrôleur le porte et s'il est joignable. »
- **Prestataire (EN) :** "Which domain controller holds the PDC emulator and RID master roles in each domain, and are the roles placed on controllers that are not hosting the infrastructure master together with the global catalog?"
- **Ticket (EN) :** "Users cannot be created (RID pool errors suspected). Checked: RID master holder reachable? Next: confirm role holders (read-only), replication status, and avoid role seizure unless the previous owner is permanently lost."

## 7. Exercice (laboratoire, 25 min, ton domaine de labo)
Domaine de labo à **deux contrôleurs**. **Avant d'agir**, prédis : (1) quel DC porte les cinq rôles juste après la création du domaine ; (2) si tu éteins le DC qui porte le RID master, peut-on créer un utilisateur sur l'autre DC, tout de suite ? (3) et après avoir créé de nombreux utilisateurs ? Interroge les titulaires des rôles avec l'outil de ton choix **en lecture**, note-les, puis (si tu le souhaites, **dans le labo uniquement**) éteins le DC concerné et observe. Rallume-le.
<details><summary>Solution</summary>
(1) Le premier DC du domaine porte les cinq rôles (comportement habituel, **à confirmer dans ton labo**). (2) Selon la page : chaque DC dispose déjà d'un **pool de RID** : il peut créer des objets **tant que son pool n'est pas épuisé**, même sans le RID master. (3) Quand son pool passe sous le seuil, il en redemande au RID master ; s'il est injoignable, la création finit par échouer (déduction du mécanisme ; **non rejoué** : le seuil et le délai dépendent de la version). Ne généralise pas à un domaine réel.
</details>

## 8. Révision espacée
Hier (MTU et bit DF) : 1) Que signifie DF = 1 ? 2) Quel message ICMP revient quand un paquet DF est trop grand ? Il y a sept jours (15 déc., compte machine) : 3) Tous les combien de jours un poste change-t-il le mot de passe de son compte ?

## 9. Questions de contrôle
1. Quels sont les cinq rôles FSMO et lesquels sont uniques par forêt ? 2. Pourquoi le PDC emulator reçoit-il en priorité les changements de mot de passe ? 3. Pourquoi l'infrastructure master ne doit-il pas, en général, être sur un serveur de catalogue global ?
<details><summary>Réponses</summary>
1. Schema master, domain naming master, RID master, PDC emulator, infrastructure master ; uniques par forêt : schema master et domain naming master. 2. Pour que les échecs d'authentification pour mot de passe incorrect soient vérifiés auprès d'un DC qui a le mot de passe le plus récent avant d'afficher l'erreur (d'après la page : les échecs lui sont transmis ; les changements lui sont répliqués en priorité). 3. Sur un GC, il cesse de mettre à jour les références interdomaines (sauf si tous les DC sont des GC, ou si la corbeille AD est activée).
</details>

## 10. Sources (consultées le 2026-12-22)
- Microsoft Learn, « FSMO roles » : https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/fsmo-roles — modèle multi-maître, cinq rôles, RID, PDC emulator, infrastructure master, exemple de sortie.
- Page de placement des rôles (`planning-operations-master-role-placement`) ouverte mais **non exploitée** aujourd'hui.
