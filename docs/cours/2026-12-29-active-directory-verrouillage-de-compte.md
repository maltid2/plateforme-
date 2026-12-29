# Fiche — Le verrouillage de compte : seuil, durée, compteur, et pourquoi le PDC emulator est dans la boucle

*Piste : Active Directory et Windows Server · mardi 29 décembre 2026 · lecture : 25 min · liens : fiches du 22 déc. (FSMO), 3 nov. (événement 4624), 15 déc. (compte machine)*

> **Rappel :** observations dans **ton laboratoire**. Lire la politique de verrouillage d'un domaine réel est de l'exploitation normale ; **la modifier est une décision de sécurité** (voir § 4) : pas d'essai sur le domaine de ton employeur.

## 1. Pourquoi ce mécanisme
« Mon compte est verrouillé, encore. » C'est l'un des appels de support les plus fréquents. La fiche du 22 décembre a posé que le **verrouillage est traité sur le PDC emulator** ; il manque la mécanique : **trois réglages liés** et ce qui les fait déclencher. Les comprendre évite de débloquer en boucle sans trouver ce qui, quelque part, essaie encore un ancien mot de passe.

## 2. Le mécanisme (source : Microsoft Learn, politiques de verrouillage de compte, lues le 2026-12-29)
**Trois réglages** (Configuration ordinateur > Paramètres Windows > Paramètres de sécurité > Stratégies de comptes > Stratégie de verrouillage du compte) :
1. **Seuil de verrouillage** (*Account lockout threshold*) : le nombre de **tentatives de connexion échouées** qui verrouille le compte. De **1 à 999** ; **0 = jamais de verrouillage**. **Valeur par défaut : 0** (« 0 invalid sign-in attempts » pour la stratégie de domaine par défaut, les serveurs et les clients).
2. **Durée du verrouillage** (*Account lockout duration*) : minutes pendant lesquelles un compte verrouillé le reste avant de se déverrouiller seul. De **1 à 99 999** ; **0 = verrouillé jusqu'à ce qu'un administrateur le déverrouille**. La page conseille **environ 15 minutes**. **Non défini par défaut.**
3. **Réinitialiser le compteur de verrouillage après** (*Reset account lockout counter after*) : les minutes qui doivent s'écouler **depuis la dernière tentative échouée** avant que le compteur d'échecs retombe à 0. De **1 à 99 999**. Les « Windows security baselines » recommandent **15**. **Non défini par défaut.**

**Les contraintes entre eux** (page) : si le seuil est supérieur à zéro, la **durée** doit être **supérieure ou égale** à « réinitialiser le compteur après ». Les trois réglages s'appliquent **sans redémarrage**.

**Le déroulé** (déduit des trois définitions) : chaque échec incrémente un **compteur** ; passé le **seuil**, le compte est **verrouillé** ; il se déverrouille après la **durée** (ou par un administrateur si 0) ; si l'utilisateur **s'arrête** avant le seuil, le compteur revient à 0 après le délai de réinitialisation.

**Deux subtilités de la page à retenir :**
- **Le déverrouillage de poste compte aussi.** « Failed attempts to unlock a workstation can cause account lockout even if the Interactive logon: Require Domain Controller authentication to unlock workstation security option is disabled. » Explication : si tu saisis le **même** mot de passe que celui de ta session, Windows n'a pas besoin du contrôleur ; si tu en saisis un **autre**, il doit interroger un contrôleur au cas où le mot de passe aurait été changé ailleurs.
- **Kerberos peut recompter.** « When there's a negotiation of encryption types between clients, servers, and domain controllers, the Kerberos protocol can automatically retry account sign-in attempts that count toward the threshold limits. » Donc **un seul essai humain peut compter pour plusieurs échecs** dans des environnements hétérogènes (versions mélangées).

**Le rôle du PDC emulator** (fiche du 22 déc., page « FSMO roles ») : le verrouillage est **traité** sur le PDC emulator, et les échecs d'authentification pour mot de passe incorrect lui sont **transmis** avant d'afficher l'erreur : c'est pourquoi un compte peut paraître verrouillé « partout » dès que le PDC emulator l'a verrouillé.

**La face « sécurité » (page, « Reference »)** : limiter les échecs « nearly eliminates the effectiveness » des attaques par force brute ; mais « a denial-of-service (DoS) attack could be performed on a domain that has an account lockout threshold configured » : un attaquant peut **verrouiller tous les comptes** en dépassant le seuil pour chacun. La page recommande un compromis : « a value of 10 could be an acceptable starting point », « more of a guideline than a rule ».

## 3. Lecture du réel
La page de référence ne donne pas de journal d'événements de verrouillage : **je n'ai pas de sortie authentique de journal à te montrer**. Ce qu'elle donne, ce sont les emplacements et valeurs :
```
Chemin : Configuration ordinateur\Paramètres Windows\Paramètres de sécurité\Stratégies de comptes\Stratégie de verrouillage du compte
Seuil de verrouillage            : 0..999        (défaut 0 = jamais)
Durée du verrouillage             : 0..99999 min  (0 = déverrouillage par un administrateur)
Réinitialiser le compteur après   : 1..99999 min  (reco. 15)
Règle : durée >= réinitialisation (si seuil > 0)
```
Lecture : un **seuil à 10** avec **durée 15** et **réinitialisation 15** signifie : au bout de 10 échecs en moins de 15 minutes entre échecs, le compte est verrouillé 15 minutes. **Exemple chiffré fictif** (à titre d'illustration, pas une sortie) : 9 échecs, puis 16 minutes sans tentative, puis 1 échec : le compteur était revenu à 0, **pas de verrouillage**.
Où chercher la cause d'un verrouillage (connaissance générale, non vérifiée aujourd'hui) : l'**événement 4740** du journal Sécurité (compte verrouillé) sur le **PDC emulator**, qui indique la **machine source** des échecs ; je n'ai pas relu aujourd'hui la page de cet événement.

## 4. Ce qui casse, et le symptôme
- **Un compte qui se reverrouille tout de suite après déblocage** : quelque chose essaie encore **l'ancien mot de passe** (session ouverte sur un autre poste, tâche planifiée, service, application mobile, lecteur réseau mappé) : déblocage répété sans chercher la source = boucle.
- **Verrouillages sans action de l'utilisateur** : essais en force brute ou « pulvérisation de mots de passe » depuis l'extérieur (déduction ; la page parle de force brute et de DoS).
- **Un seul essai compte plusieurs fois** : tentatives Kerberos rejouées (page).
- **Seuil à 0 (défaut)** : aucun verrouillage : la protection contre la force brute est absente (par défaut dans les valeurs lues).
- **Seuil trop bas** : verrouillages en masse, y compris par un attaquant (DoS) ; seuil trop haut : force brute facilitée.
- **Remonter du symptôme à la cause :** (1) quel est le **seuil**, la **durée**, la **réinitialisation** ? (2) quel contrôleur a verrouillé (le PDC emulator) ? (3) **d'où** viennent les échecs (machine source) ? (4) y a-t-il un service ou un appareil avec l'ancien mot de passe ?

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| seuil de verrouillage | account lockout threshold | nombre d'échecs ; 0 = jamais |
| durée de verrouillage | account lockout duration | 0 = jusqu'au déblocage par un admin |
| réinitialisation du compteur | reset account lockout counter after | délai avant retour à 0 |
| compte verrouillé | locked-out account | ≠ désactivé |
| force brute | brute force | essais massifs de mots de passe |
| déni de service | denial of service (DoS) | verrouiller tous les comptes |
| tentative de connexion échouée | failed sign-in attempt | incrémente le compteur |
| déverrouillage de poste | workstation unlock | peut compter |
| PDC emulator | PDC emulator | traite le verrouillage |
| compteur d'échecs | bad password count | revient à 0 après le délai |
| bases de référence de sécurité | security baselines | recommandent 10 / 15 |
| ancien mot de passe | stale password | cause fréquente de reverrouillage |
| négociation de type de chiffrement | encryption type negotiation | peut faire rejouer Kerberos |
Faux amis : « verrouillé » (*locked out*) ≠ « désactivé » (*disabled*) ≠ « mot de passe expiré » (*expired*) ; « verrouiller l'écran » (*lock the workstation*) ≠ verrouillage de compte ; « durée 0 » = illimitée, pas « aucun verrouillage » (c'est le **seuil** à 0).

## 6. Comment le dire juste
- **Collègue :** « Le compte se reverrouille toutes les quelques minutes : ce n'est pas la durée, c'est qu'un service ou un poste essaie encore l'ancien mot de passe. Je cherche la machine source sur le PDC emulator. »
- **Prestataire (EN) :** "Could you confirm the account lockout policy values (threshold, duration, reset counter) and send us the lockout events from the PDC emulator with the source computer name for the affected account?"
- **Ticket (EN) :** "User account locks out repeatedly. Lockout threshold 10, duration 15, reset after 15 (to be confirmed). Suspected stale credentials on another device or service. Next: read lockout events on the PDC emulator, identify the caller computer, update the stored password there. Do not change the policy."

## 7. Exercice (laboratoire, 25 min, ton domaine de labo)
Domaine de labo, un utilisateur de test. **Avant d'agir**, prédis pour un seuil de **3**, une durée de **5** minutes et une réinitialisation de **5** minutes : (1) que se passe-t-il après 3 mots de passe faux de suite ? (2) après 2 faux, 6 minutes d'attente, puis 1 faux ? (3) quelle valeur de durée serait **refusée** pour une réinitialisation de 5 ? Applique les réglages **dans le labo**, observe l'état du compte, **note ta sortie** et remets la politique d'origine.
<details><summary>Solution</summary>
(1) Le compte est verrouillé pour 5 minutes, d'après la définition. (2) Le compteur est revenu à 0 après 5 minutes sans échec : le 3ᵉ essai compte pour 1 : pas de verrouillage (d'après la définition de la réinitialisation, non rejoué). (3) Une durée **inférieure** à 5 (par exemple 3) : la durée doit être ≥ réinitialisation lorsque le seuil est supérieur à zéro. Ton labo fait foi, y compris pour les valeurs minimales acceptées par l'outil.
</details>

## 8. Révision espacée
Hier (`tracert`) : 1) Quel TTL porte le premier message envoyé par `tracert` ? 2) Que signifie `* * *` suivi d'une destination qui répond ? Il y a sept jours (22 déc., FSMO) : 3) Quel rôle FSMO traite le verrouillage de compte ?

## 9. Questions de contrôle
1. Que veut dire un seuil de verrouillage à 0 ? 2. Quelle relation doit exister entre la durée du verrouillage et la réinitialisation du compteur ? 3. Pourquoi un seuil bas peut-il être exploité par un attaquant ?
<details><summary>Réponses</summary>
1. Le compte n'est jamais verrouillé (valeur par défaut). 2. Si le seuil est supérieur à zéro, la durée doit être supérieure ou égale à la réinitialisation. 3. Il peut provoquer un déni de service en dépassant le seuil sur de nombreux comptes pour tous les verrouiller.
</details>

## 10. Sources (consultées le 2026-12-29)
- Microsoft Learn, « Account lockout threshold » : https://learn.microsoft.com/en-us/windows/security/threat-protection/security-policy-settings/account-lockout-threshold — plage 0-999, défaut 0, DoS, déverrouillage de poste, Kerberos, recommandation 10.
- Microsoft Learn, « Account lockout duration » : …/account-lockout-duration — plage 0-99 999, ≈ 15 minutes, contrainte avec la réinitialisation.
- Microsoft Learn, « Reset account lockout counter after » : …/reset-account-lockout-counter-after — plage 1-99 999, 15 recommandé.
- Événement 4740 : connaissance générale, non recoupée aujourd'hui. Fiche du 22 déc. (PDC emulator).
