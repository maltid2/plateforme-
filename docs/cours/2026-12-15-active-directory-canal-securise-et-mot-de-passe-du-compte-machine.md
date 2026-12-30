# Fiche — « La relation d'approbation entre cette station et le domaine a échoué » : le canal sécurisé et le mot de passe du compte machine

*Piste : Active Directory et Windows Server · mardi 15 décembre 2026 · lecture : 25 min · liens : fiches du 10 nov. (DC locator), 17 nov. (réplication), 1er déc. (heure)*

> **Rappel :** observations dans **ton laboratoire**. Sur le domaine de ton employeur, `Test-ComputerSecureChannel` en lecture est de l'exploitation normale ; **`-Repair`, `netdom resetpwd` ou un retrait/réajout au domaine modifient l'état du compte machine : pas d'essai d'apprentissage sur le domaine réel.**

## 1. Pourquoi ce mécanisme
Un poste (ou un serveur) joint au domaine refuse l'ouverture de session de domaine avec un message sur la **relation d'approbation**, alors que le réseau, le DNS et l'heure sont bons. Les fiches précédentes ont couvert la localisation du contrôleur, la réplication et l'heure. Il manque le lien qui rend un **ordinateur** de confiance : son **propre compte** dans l'annuaire, avec son **propre mot de passe**.

## 2. Le mécanisme (sources : Microsoft Learn, lues le 2026-12-15 ; compléments marqués « connaissance générale »)
**Ce que dit la documentation lue :**
- « In Active Directory–based domains, each device has an account and password. By default, the domain members submit a password change every 30 days. » La valeur par défaut du réglage « Domain member: Maximum machine account password age » est de **30 jours** (poste client, serveur membre et contrôleur de domaine), configurable de **1 à 999 jours**. Le réglage prend effet **sans redémarrage**.
- Microsoft recommande d'**environ 30 jours** : un intervalle plus court « can increase replication and affect domain controllers » (exemple : les domaines Windows NT changeaient tous les 7 jours) ; un intervalle plus long ou la désactivation du changement laisse **plus de temps à un attaquant** pour deviner par force brute le mot de passe d'un compte machine.
- **`Test-ComputerSecureChannel`** « verifies that the channel between the local computer and its domain is working correctly by checking the status of its trust relationships » ; il renvoie `$true` ou `$false` ; **`-Repair`** « removes and then rebuilds the channel established by the NetLogon service » (il faut être membre du groupe Administrateurs local). Il utilise le service **NetLogon**, comme `NetDom.exe`. **Il ne fonctionne que sur un membre du domaine** : sur un contrôleur de domaine il renvoie « false positive errors » ; la page renvoie vers `netdom.exe` ou `nltest.exe` pour les contrôleurs.

**Le raisonnement (connaissance générale, non relue aujourd'hui) :** le poste et le contrôleur partagent un **secret** : le mot de passe du compte machine (poste : valeur stockée localement ; contrôleur : attribut du compte ordinateur dans l'annuaire). Ce secret sert à établir le **canal sécurisé** (Netlogon) à chaque démarrage et à chaque authentification pass-through. Tous les 30 jours le **poste** initie le changement : il génère un nouveau mot de passe, le dépose sur un contrôleur, qui le **réplique** ensuite (fiche du 17 nov.). Si le secret du poste et celui de l'annuaire **divergent** (le poste a changé et le contrôleur interrogé ne l'a pas encore, ou inversement), l'authentification de l'ordinateur échoue : d'où le message sur la relation d'approbation. **Cause classique** : un poste restauré depuis une ancienne **sauvegarde ou un instantané de machine virtuelle** (son secret local est plus ancien que celui de l'annuaire), ou un compte machine **supprimé/réinitialisé** dans l'annuaire, ou un poste resté **éteint très longtemps**.

## 3. Lecture du réel
Extrait authentique (Microsoft Learn, exemple 4 de `Test-ComputerSecureChannel`) :
```
PS> Test-ComputerSecureChannel -Verbose
VERBOSE: Performing operation "Test-ComputerSecureChannel" on Target "SERVER01".
True
VERBOSE: "The secure channel between 'SERVER01' and 'net.fabrikam.com' is alive and working correctly."
```
Lecture : première ligne : opération lancée sur l'ordinateur local ; **`True`** = canal sécurisé fonctionnel (le résultat booléen) ; dernière ligne : message détaillé nommant **l'ordinateur** et **le domaine** entre lesquels le canal est établi. Un résultat **`False`** est le symptôme du message d'approbation brisée. L'exemple de la page pour tester contre un contrôleur précis : `Test-ComputerSecureChannel -Server "DCName.fabrikam.com"`.
Je n'ai pas d'extrait authentique du journal Windows (événements Netlogon) : ne cherche donc pas ici un identifiant d'événement que je ne t'ai pas montré.

## 4. Ce qui casse, et le symptôme
| Situation | Symptôme | Piste |
|---|---|---|
| Poste restauré depuis un instantané ou une sauvegarde ancienne | message d'approbation brisée, connexion de domaine refusée ; session locale possible (connexions en cache, fiche du 28 nov.) | secret local plus ancien que celui de l'annuaire |
| Compte ordinateur supprimé ou réinitialisé dans l'annuaire | idem | vérifier l'existence du compte |
| Poste éteint très longtemps | idem | intervalle de changement dépassé |
| Heure trop décalée | échec Kerberos (fiche du 1er déc.) | ≠ problème de secret |
| DNS/DC locator défaillant | « domaine introuvable » | fiche du 10 nov. |
**Remonter du symptôme à la cause :** (1) l'heure est-elle bonne ? (2) le DNS et le contrôleur sont-ils trouvés ? (3) alors seulement : le canal sécurisé (`Test-ComputerSecureChannel` : `False` ?) (4) que s'est-il passé pour ce poste (instantané restauré, compte supprimé, longue absence) ? La réparation (`-Repair`, ou retrait puis réajout au domaine) change le secret : c'est une **action d'administration**, pas un test.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| compte ordinateur / compte machine | computer account / machine account | objet de l'annuaire qui représente le poste |
| canal sécurisé | secure channel | lien authentifié poste ↔ contrôleur, établi par Netlogon |
| relation d'approbation | trust relationship | ici entre un **ordinateur** et le domaine (≠ approbation entre domaines) |
| mot de passe du compte machine | machine account password | changé par défaut tous les 30 jours |
| ancienneté maximale du mot de passe | maximum password age | réglage 1-999 jours |
| service Netlogon | Netlogon service | établit le canal sécurisé |
| authentification pass-through | pass-through authentication | le serveur transmet au contrôleur |
| réparer le canal | repair the secure channel | `-Repair` : supprime puis reconstruit |
| contrôleur de domaine | domain controller (DC) | |
| instantané | snapshot | restauré = secret ancien |
| connexions en cache | cached logons | fiche du 28 nov. |
| force brute | brute force | raison de ne pas allonger l'intervalle |
| faux positif | false positive | `Test-ComputerSecureChannel` sur un DC |
Faux amis : « relation d'approbation » (poste-domaine) ≠ « approbation de domaines » (forêts) ; « mot de passe du poste » ≠ mot de passe d'un utilisateur ; « réparer le canal » ne répare ni le DNS ni l'heure.

## 6. Comment le dire juste
- **Collègue :** « L'heure et le DNS sont bons ; le test du canal sécurisé renvoie `False`. Ce poste a été restauré depuis un instantané : son mot de passe machine est plus ancien que celui de l'annuaire. »
- **Prestataire (EN) :** "The workstation reports a broken trust relationship. Time and DNS are fine. Could you confirm whether the computer account exists in AD and whether a snapshot restore happened after the last machine password change?"
- **Ticket (EN) :** "Domain logon fails with 'trust relationship between this workstation and the primary domain failed'. Checked: time, DNS, DC discovery OK. `Test-ComputerSecureChannel` returns False. Likely cause: stale machine account password (VM snapshot restored). Next: rejoin/reset the secure channel in a maintenance window."

## 7. Exercice (laboratoire, 25 min, ton labo AD)
Domaine de labo, un poste ou serveur membre dans une VM avec instantané. **Avant d'agir**, prédis : (1) `Test-ComputerSecureChannel` juste après la jonction : quelle valeur ? (2) tu avances l'horloge de la VM de plus de 30 jours **sans** que le poste puisse joindre un contrôleur, puis tu restaures un ancien instantané : quelle valeur attends-tu et pourquoi ? (3) Quel élément te dit que le problème est le secret et non l'heure ? Observe, **note ce que ton labo affiche** (y compris les écarts) et ne généralise pas à un domaine réel.
<details><summary>Solution</summary>
(1) `True`. (2) Hypothèse : `False` si le secret local est plus ancien que celui de l'annuaire (le poste ne peut plus authentifier son compte) ; **c'est le comportement attendu d'après le principe, je ne l'ai pas rejoué**, et le délai exact après lequel il se produit dépend de la configuration. (3) L'heure est bonne (vérifiable avec `w32tm`), le DNS et le contrôleur sont trouvés, et seul le test du canal est faux.
</details>

## 8. Révision espacée
Hier (routeur) : 1) Entre `10.144.0.0/16` et `10.144.2.0/24`, laquelle gagne pour `10.144.2.5` ? 2) Que doit faire un routeur quand le TTL atteint zéro ? Il y a sept jours (8 déc., Patch Tuesday) : 3) Que signifie `Exploited:Yes` dans le fichier CVRF ?

## 9. Questions de contrôle
1. Tous les combien de jours un poste change-t-il le mot de passe de son compte par défaut ? 2. Pourquoi ne faut-il pas allonger beaucoup cet intervalle ? 3. Pourquoi `Test-ComputerSecureChannel` ne se lance-t-il pas sur un contrôleur de domaine ?
<details><summary>Réponses</summary>
1. Tous les 30 jours. 2. Un attaquant dispose de plus de temps pour une attaque par force brute sur un mot de passe de compte machine. 3. Sur un DC il renvoie des faux positifs ; utiliser `netdom.exe` ou `nltest.exe`.
</details>

## 10. Sources (consultées le 2026-12-15)
- Microsoft Learn, « Domain member: Maximum machine account password age » : https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/domain-member-maximum-machine-account-password-age — 30 jours, plage 1-999, recommandation, risque.
- Microsoft Learn, « Test-ComputerSecureChannel » : https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/test-computersecurechannel — rôle, `-Repair`, limite sur contrôleur, exemple verbeux.
- La partie « raisonnement » du § 2 (secret partagé, réplication, instantané) est de la **connaissance générale** non recoupée aujourd'hui.
