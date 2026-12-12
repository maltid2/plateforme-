# Fiche — Un lecteur réseau (ou une imprimante) n'apparaît pas : portée, filtrage et contexte de la stratégie de groupe

*Piste : poste de travail et support · samedi 12 décembre 2026 · lecture : 25 min · lien avec ton dépôt : « Read Me Active Directory » et ton laboratoire AD*

> **Rappel :** tout ce qui suit s'observe dans **ton laboratoire** (VM Windows Server + poste joint au domaine). Ne crée pas de GPO d'essai sur le domaine de ton employeur. Sur un poste réel, **lire** un résultat (`gpresult`) est de l'exploitation normale ; modifier une stratégie, non.

## 1. Pourquoi ce mécanisme
« Mon lecteur P: n'est pas là. » Sans modèle mental, on relance `gpupdate` au hasard. Avec le modèle, on pose trois questions dans l'ordre : **la stratégie est-elle dans la portée de cet utilisateur ? passe-t-elle les filtres ? s'est-elle exécutée avec les bons droits ?** Chaque réponse oriente vers un outil différent.

## 2. Le mécanisme (source : Microsoft Learn, lu le 2026-12-12)
**a) La portée (scope).** Elle se déduit de l'**emplacement de l'objet dans l'annuaire**, donc de son *distinguished name*. Exemple de la page : `CN=Jeff Low,OU=Managers,OU=Research,OU=RandD,DC=corp,DC=contoso,DC=com`. On lit de gauche à droite : chaque conteneur (`OU=Managers`, `OU=Research`, `OU=RandD`, le domaine) est un endroit où une GPO peut être **liée**. On ne lie **pas** une GPO à un utilisateur : seulement à un **site, un domaine ou une unité d'organisation**. Le service collecte les GPO liées à chacun, **en partant de l'OU la plus proche** et en remontant. Pour un **ordinateur**, le service interroge l'annuaire au **démarrage** (site, domaine, OU parentes) ; pour un **utilisateur**, au moment de l'**ouverture de session**.
**b) Le filtrage de sécurité.** Une GPO dans la portée ne s'applique que si l'utilisateur ou l'ordinateur a les droits **Lire** et **Appliquer la stratégie de groupe** sur elle. Le service parcourt la liste et ne garde que celles où ces droits existent.
**c) Le filtrage WMI.** Dernière étape de sélection (requête sur le poste). *(Je n'ai lu que son introduction sur la page.)*
**d) Les extensions côté client (CSE).** Le service de stratégie de groupe est comme un facteur : il livre sans connaître le contenu. Ce sont des **extensions côté client** qui lisent leur partie de la GPO et l'appliquent (registre, sécurité, redirection de dossiers, etc.). Les **Préférences** de stratégie de groupe sont **20 extensions**, dont **Drive Maps** (lecteurs mappés) et **Printers** (imprimantes).
**e) Ce qui est propre aux Préférences** (même page) :
- Différence avec une *stratégie* : une préférence peut être **modifiée par l'utilisateur**, mais elle est **réécrite à chaque actualisation** de la stratégie de groupe. Une vraie stratégie, elle, **interdit** la modification.
- **Ciblage au niveau de l'élément** (*item-level targeting*) : filtre supplémentaire, **à l'intérieur** d'une GPO, par utilisateur ou ordinateur. Une GPO peut donc être « appliquée » alors que l'élément « Lecteur P: » ne s'applique pas.
- **Contexte de sécurité** : par défaut les éléments de préférences utilisateur sont traités avec le compte **SYSTEM** (accès limité aux ressources de l'ordinateur). L'option « Exécuter dans le contexte de sécurité de l'utilisateur » les traite avec les droits de l'utilisateur ; la page précise que **Drive Maps et Printers basculent automatiquement** dans le contexte utilisateur.
- **« Arrêter le traitement des éléments de cette extension en cas d'erreur »** : par défaut, un élément en échec **n'empêche pas** les autres ; si l'option est cochée, les éléments **situés en dessous** dans la liste ne sont pas traités (limité à cette GPO et à cette extension).
- **« Appliquer une seule fois et ne pas réappliquer »** : le résultat n'est écrit qu'une fois.
- **« Supprimer cet élément lorsqu'il n'est plus appliqué »**.
- Précision sur les GPO : le conteneur est dans l'annuaire (copié par la **réplication Active Directory**), le modèle est dans **SYSVOL** (copié par DFSR ou FRS) ; une GPO dont les deux moitiés ne sont pas cohérentes ne s'applique pas correctement. *(Le lien avec la fiche de réplication du 17 novembre.)*

## 3. Lecture du réel
Je n'ai **pas** de sortie `gpresult` authentique à te montrer : la page de référence en donne la **syntaxe**, pas un exemple de résultat, et je n'en invente pas. Ce que dit la référence `gpresult` (Microsoft Learn, lue le 2026-12-12) :
```
gpresult [/s <système> [/u <utilisateur> [/p [<mot de passe>]]]] [/user [<domaine>\]<utilisateur>]
         [/scope {user | computer}] {/r | /v | /z | [/x | /h] <fichier> [/f]}
```
Lecture : `/r` = **résumé** (RSoP, « jeu de stratégie résultant ») ; `/v` = détaillé, avec les paramètres de **priorité 1** ; `/z` = tout ; `/scope user|computer` = **seulement** la partie utilisateur ou ordinateur (sinon les deux) ; `/h fichier.html` = rapport HTML (**ne se combine pas** avec `/u`, `/p`, `/r`, `/v`, `/z`). Une option de sortie est **obligatoire** (sauf `/?`).
Ce que tu cherches dans le résultat (à vérifier **dans ton laboratoire**, la page de référence ne le montre pas) : la liste des GPO appliquées, celle des GPO **filtrées** et la raison du filtrage.

## 4. Ce qui casse, et le symptôme
| Symptôme | Étape en cause | Piste de diagnostic |
|---|---|---|
| La GPO n'apparaît nulle part | **Portée** : le compte ou l'ordinateur est dans une autre OU que celle de la liaison | lire le DN, remonter conteneur par conteneur |
| La GPO apparaît comme « filtrée » | **Filtrage de sécurité** : droit *Appliquer* manquant | permissions de la GPO |
| La GPO est appliquée, mais pas le lecteur P: | **Ciblage de l'élément** ou **erreur** d'un élément précédent avec l'option « arrêter » | propriétés de l'élément |
| Le lecteur disparaît puis revient | **Préférence** réécrite à l'actualisation | comportement attendu |
| Fonctionne pour un admin, pas pour l'utilisateur | **Contexte de sécurité** (droits sur le partage) | droits de l'utilisateur sur la cible |
| Une GPO « existe » mais n'agit pas | conteneur / modèle incohérents (AD vs SYSVOL) | fiche du 17 nov. |
Remonter du symptôme à la cause : portée → filtre → élément → contexte → réplication.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| objet de stratégie de groupe (GPO) | Group Policy Object | conteneur (annuaire) **+** modèle (SYSVOL) |
| portée | scope | GPO liées aux conteneurs parents de l'objet |
| liaison | link | rattache une GPO à un site, un domaine ou une OU |
| nom unique | distinguished name (DN) | chemin de l'objet dans l'annuaire |
| filtrage de sécurité | security filtering | droits Lire + Appliquer |
| filtrage WMI | WMI filtering | sélection par requête sur le poste |
| extension côté client | client-side extension (CSE) | applique une partie de la GPO |
| préférence | preference | modifiable par l'utilisateur, réécrite à l'actualisation |
| stratégie | policy | imposée, non modifiable |
| ciblage au niveau de l'élément | item-level targeting | filtre interne à une GPO |
| contexte de sécurité | security context | SYSTEM ou utilisateur connecté |
| jeu de stratégie résultant | Resultant Set of Policy (RSoP) | ce que `gpresult` affiche |
| actualisation | refresh | nouvelle application de la stratégie |
| lecteur mappé | mapped drive | extension *Drive Maps* |
Faux amis : « stratégie » (*policy*) ≠ « préférence » (*preference*) ; « GPO appliquée » ≠ « élément appliqué » ; « liée à l'utilisateur » est faux : on lie à un conteneur.

## 6. Comment le dire juste
- **Collègue :** « La GPO est bien dans la portée de l'utilisateur, mais l'élément « lecteur P: » est ciblé sur un groupe dont il ne fait pas partie : c'est le ciblage, pas la liaison. »
- **Prestataire (EN) :** "The GPO is linked at the OU level and passes security filtering, but the Drive Maps item uses item-level targeting. Could you confirm which security group the item targets?"
- **Ticket (EN) :** "User cannot see drive P:. Checked scope (DN → OU links), security filtering (Read + Apply) and the Drive Maps item targeting. Next: `gpresult /r /scope user` on the workstation to compare applied vs filtered GPOs."

## 7. Exercice (laboratoire, 25 min)
Dans ton labo : un utilisateur dans `OU=Ventes`, une GPO de préférences « Lecteur P: » liée à `OU=Compta`. **Avant d'agir**, prédis : (1) le lecteur apparaît-il ? Pourquoi ? (2) Que changes-tu **dans le labo** pour qu'il apparaisse, sans toucher à la GPO (déplacer l'utilisateur) ? (3) Si la GPO est liée au bon endroit mais retirée du groupe de sécurité de l'utilisateur, que verras-tu dans `gpresult /r /scope user` ? Puis observe, note le résultat réel (y compris s'il diffère).
<details><summary>Solution</summary>
(1) Non : l'utilisateur n'est pas dans le conteneur de la liaison ; la GPO n'est pas dans sa portée (DN lu de gauche à droite). (2) Déplacer l'objet utilisateur vers `OU=Compta` : sa portée change. (3) Je m'attends à la GPO dans la liste des GPO **filtrées** pour cause de sécurité ; je ne l'ai pas rejoué et la page de référence ne montre pas la sortie : **note ce que ton labo affiche**.
</details>

## 8. Révision espacée
Hier (commit du robot) : 1) Pourquoi le workflow commite-t-il tous les jours ? 2) Qu'est-ce qu'un CPE ? Il y a sept jours (5 déc., poste pas à jour) : 3) Où un poste lit-il d'où vient sa mise à jour (WSUS ou Windows Update) ?

## 9. Questions de contrôle
1. Pourquoi ne lie-t-on pas une GPO à un utilisateur ? 2. Quelles autorisations faut-il pour qu'une GPO s'applique ? 3. Que fait « Arrêter le traitement des éléments en cas d'erreur » ?
<details><summary>Réponses</summary>
1. On ne peut lier qu'à un site, un domaine ou une OU ; l'utilisateur est dans la portée par son emplacement. 2. Lire et Appliquer la stratégie de groupe. 3. Les éléments situés en dessous du fautif, dans cette extension et cette GPO, ne sont pas traités.
</details>

## 10. Sources (consultées le 2026-12-12)
- Microsoft Learn, « Group Policy Preferences » (archive Windows Server 2012 R2 ; portée, filtrage, CSE, options communes) : https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2012-r2-and-2012/dn581922(v=ws.11) *(page d'archive : à recouper avec ta version de Windows Server)*
- Microsoft Learn, « gpresult » : https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/gpresult
