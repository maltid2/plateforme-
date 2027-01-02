# Fiche — « Nous ne pouvons pas nous connecter à votre compte » : profil temporaire et événement 1511

*Piste : poste de travail et support · samedi 2 janvier 2027 · lecture : 25 min*

> **Rappel :** l'exercice se fait sur une VM de laboratoire. Sur un poste de ton employeur tu peux **lire** (journal, clés en lecture), **jamais supprimer** une clé de registre ni un dossier de profil pour « voir ».

## 1. Pourquoi ce mécanisme
Symptôme classique du support : l'utilisateur ouvre sa session, son bureau est vide, ses fichiers semblent disparus, Windows affiche « We can't sign into your account » (« Nous ne pouvons pas vous connecter à votre compte »). Tes données ne sont généralement **pas** perdues : Windows n'a **pas réussi à charger** le profil et en a monté un **temporaire**. Savoir lire l'événement et la clé de registre qui relie un compte à son dossier te fait passer de « je recrée le profil » à « je sais pourquoi, et ce que je risque en agissant ».

## 2. Le mécanisme
**Ce que dit la documentation lue** (Microsoft Learn, voir sources) : l'événement **1511** de l'Application log, source *Microsoft-Windows-User Profiles Service*, niveau Erreur, message : « Windows cannot find the local profile and is logging you on with a temporary profile. Changes you make to this profile will be lost when you log off. » Cause indiquée : le profil local de l'utilisateur est **corrompu** et Windows **ne parvient pas à en créer un nouveau**. La page (consacrée aux machines virtuelles Azure en RDP) propose de chercher, sous `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList`, les entrées dont le nom se termine par **`.bak`**, d'identifier l'utilisateur par la valeur **`ProfileImagePath`**, et de supprimer l'entrée `.bak` de l'utilisateur concerné, **sans toucher** aux comptes système **S-1-5-18, S-1-5-19 et S-1-5-20**. Elle demande un instantané du disque avant toute action.

**Ce qui est ma connaissance générale, non recoupé aujourd'hui** (à vérifier en lab) : sous `ProfileList`, chaque sous-clé porte le **SID** du compte ; `ProfileImagePath` pointe vers le dossier (`C:\Users\<nom>`) ; l'ouverture de session charge le `NTUSER.DAT` de ce dossier dans `HKEY_USERS\<SID>`. Quand le chargement échoue, Windows ouvre une session avec un profil **temporaire** qui est **supprimé à la fermeture de session**, d'où la perte des modifications faites pendant cette session. Le dossier d'origine reste sur le disque.
**Ce que je n'ai pas lu :** la signification précise des événements voisins (1502, 1508, 1515) n'est pas dans la page lue. Un fil de forum les cite mais ne fait pas autorité : je ne les range pas en fait établi.

Chaîne de lecture : **compte (SID)** → **entrée `ProfileList`** → **`ProfileImagePath`** → **dossier + `NTUSER.DAT`** ; si l'une des maillons casse → **profil temporaire** → **événement 1511**.

## 3. Lecture du réel
Extrait authentique de la page Microsoft (cité tel quel) :
```
ID: 1511   Level: Error   Source: Microsoft-Windows-User Profiles Service
Message: Windows cannot find the local profile and is logging you on with a temporary profile.
         Changes you make to this profile will be lost when you log off.
reg query "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList" /s | more
```
Lecture champ par champ : **ID 1511** : « profil local introuvable » ; **Level Error** : ce n'est pas un simple avertissement ; **Source** : le service de profils, pas le pilote disque ni le domaine ; **Message** : la session est **temporaire** ; **`ProfileList … /s`** : liste récursive des profils connus du poste (à lire, pas à modifier) ; **suffixe `.bak`** : entrée en double, repérée par la documentation comme la piste à examiner.
Attention, la page écrit une fois `WindowsNT` (sans espace) dans la commande de suppression et `Windows NT` ailleurs : **vérifie le chemin réel avant toute commande**. C'est une coquille probable, non confirmée.

## 4. Ce qui casse, et le symptôme
- **Profil corrompu** (cause citée par Microsoft) : bureau vide, paramètres perdus, message « We can't sign into your account ».
- **Piège du correctif rapide** : supprimer la mauvaise clé (un compte système, ou l'entrée saine) aggrave la situation ; la page l'interdit pour S-1-5-18/19/20.
- **Le faux sentiment de perte** : les fichiers ne sont pas effacés ; l'utilisateur qui enregistre dans le profil temporaire, lui, **les perd** à la déconnexion. Première consigne : **ne rien enregistrer** dans cette session.
- **Remonter du symptôme à la cause :** 1) événement 1511 présent ? 2) quel compte (SID) ? 3) entrées `ProfileList` de ce SID, dont un `.bak` ? 4) `ProfileImagePath` pointe-t-il vers un dossier qui existe ? (à partir d'ici, les causes possibles sortent de ce que j'ai lu : droits, disque, profil itinérant ; à établir sur le cas.)

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| profil utilisateur | user profile | dossier + ruche de registre d'un compte |
| profil temporaire | temporary profile | profil provisoire supprimé à la déconnexion |
| ruche de registre | registry hive | fichier de registre chargé (`NTUSER.DAT`) |
| identifiant de sécurité | security identifier (SID) | identifiant unique du compte ; ≠ nom du compte |
| journal Application | Application log | où figure le 1511 |
| chemin d'image du profil | `ProfileImagePath` | valeur qui pointe vers le dossier |
| entrée de sauvegarde | `.bak` entry | doublon de clé, à examiner avec précaution |
| compte système | built-in system account | S-1-5-18/19/20 : ne pas toucher |
| instantané | snapshot | sauvegarde du disque avant action |
| profil corrompu | corrupt profile | cause citée par Microsoft |
| session | sign-in / logon session | ≠ compte |
| supprimer à la déconnexion | discard at sign-out | sort d'un profil temporaire |
Faux amis : « profil supprimé » (dossier effacé) ≠ « profil non chargé » (dossier intact) ; « compte » ≠ « profil » ; « ouvrir une session » ≠ « charger le profil ».

## 6. Comment le dire juste
- **Collègue :** « Il est tombé sur un profil temporaire : événement 1511 dans Application. Ses fichiers sont sûrement toujours dans son dossier ; on ne lui fait rien enregistrer dans cette session et on regarde `ProfileList` avant de toucher quoi que ce soit. »
- **Éditeur/prestataire (EN) :** "The user is signed in with a temporary profile (Event ID 1511, Microsoft-Windows-User Profiles Service). The profile folder still exists. Can you confirm whether a `.bak` entry under ProfileList is present for this SID before we change anything?"
- **Ticket (EN) :** "User gets 'We can't sign into your account'; Application log shows Event 1511 (temporary profile). Profile folder not deleted. Next: identify SID, inspect ProfileList entries and `.bak` duplicates (read-only), snapshot/backup, then decide. Do not let the user save files in the temporary session."

## 7. Exercice (laboratoire uniquement, 25 min)
Dans ta VM Windows de lab : 1) `Get-WinEvent -FilterHashtable @{LogName='Application'; Id=1511} -MaxEvents 5` (vide si aucun cas). 2) `reg query "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList" /s` : pour chaque SID, note la valeur `ProfileImagePath`. 3) Associe un SID à un compte (`whoami /user`). 4) **Hypothèse à écrire** : si l'entrée d'un utilisateur était doublée en `.bak`, quelle première vérification ferais-tu, et qu'est-ce qui te ferait **renoncer** à supprimer une clé ? **Tu ne modifies rien.** Je n'ai pas rejoué l'exercice.
<details><summary>Solution</summary>
1) Vide si le problème n'existe pas : c'est normal. 2) Les SID S-1-5-18/19/20 ont un chemin système ; les comptes réels pointent vers `C:\Users\…`. 3) `whoami /user` donne le SID du compte courant. 4) Avant toute suppression : sauvegarde/instantané, identification du SID, vérification que le dossier existe ; on renonce si le SID est un compte système ou si l'on n'a pas de sauvegarde.
</details>

## 8. Révision espacée
Hier (PR redondante) : 1) Différence entre `A..B` et `A...B` ? 2) Pourquoi `--is-ancestor` répond-il « non » alors que le contenu est déjà dans `main` ? Il y a sept jours (26 déc.) : 3) Quel cmdlet lit un journal Windows avec un filtre par identifiant d'événement ?

## 9. Questions de contrôle
1. Que signifie l'événement 1511 ? 2. Quelle valeur de `ProfileList` dit où est le dossier du profil ? 3. Pourquoi ne faut-il jamais supprimer S-1-5-18, -19 ou -20 ?
<details><summary>Réponses</summary>
1. Windows ne trouve pas le profil local et ouvre une session temporaire (profil corrompu d'après la page lue). 2. `ProfileImagePath`. 3. Ce sont des comptes système intégrés : la documentation lue interdit de supprimer leurs entrées.
</details>

## 10. Sources (consultées le 2027-01-02)
- Microsoft Learn, « We can't sign into your account error occurs when you make an RDP connection to Azure Virtual Machines » (métadonnée : mise à jour 2026-07-16) : https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-machines/windows/troubleshoot-rdp-cannot-sign-into-account — événement 1511, cause, ProfileList, `.bak`, SID système. Page écrite pour Azure ; l'extension au poste physique est ma déduction.
- Microsoft Q&A (fils sur 1511/1515, non faisant autorité) : cités pour l'existence des événements voisins, **non utilisés** comme faits.
