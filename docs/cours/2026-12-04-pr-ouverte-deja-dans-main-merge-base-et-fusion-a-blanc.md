# Fiche — Une PR ouverte dont le contenu est déjà dans `main` : le prouver avec `merge-base` et une fusion à blanc

*Piste : projet et développement · vendredi 4 décembre 2026 · lecture : 25 min · matière : PR #54 (ATLAS, ouverte le 2026-11-17) et commit `f5295a7` sur `main` (2026-11-18), lus le 2026-12-04*

> Tout se fait en lecture : un arbre de fusion temporaire (`git merge-tree`) ne modifie ni branche ni fichier. La décision de fermer ou de fusionner une PR t'appartient.

## 1. Pourquoi ce mécanisme
Ce matin, `main` n'a reçu aucun commit d'agent depuis le 27 novembre (seul le robot qui met à jour les signatures d'audit). Il reste deux PR ouvertes : #47 (cette série de fiches, que je ne fusionne pas) et **#54**, qui monte Next.js de 16.4.2 à 16.4.6 : **la même montée que `main` a déjà reçue** le 18 novembre. Savoir **prouver** qu'une PR est redondante t'évite de la fusionner « au cas où » ou de la laisser traîner.

## 2. Le mécanisme
- **Base commune (*merge base*).** Git compare deux branches à partir de leur **dernier ancêtre commun**. Pour #54 et `main`, c'est `0b6a887` (le robot d'audit du 16 novembre).
- **Fusion à trois voies (*three-way merge*).** Git calcule le changement de chaque côté **par rapport à la base**. Si les deux côtés ont fait **le même changement**, il n'y a pas de conflit : le changement apparaît une fois. Si un côté a changé autre chose, ce changement est conservé.
- **Fusion à blanc.** `git merge-tree --write-tree <main> <branche>` calcule le résultat **sans rien écrire** dans les branches ni dans ton répertoire : il renvoie l'identifiant de l'arbre résultant (ou des conflits). On compare ensuite cet arbre à `main` avec `git diff --stat main <arbre>` : **vide = la fusion ne change rien**.

## 3. Lecture du réel (sorties de mes commandes, 2026-12-04)
- **Commit de la PR #54 :** `01bf2f8` (2026-11-17) : « chore(deps): next 16.4.2 -> 16.4.6 (build bloqué par l'avis GHSA-mfr8-8qww-v76h) ». Deux fichiers : `package.json` (`"next": "^16.4.6"`) et `package-lock.json` (Next **16.4.6**).
- **Commit sur `main` :** `f5295a7` (2026-11-18), « Next.js 16.4.2 → 16.4.6 (avis de sécurité publié) » : même version **et** `experimental.agentUpgrade: "security"` dans `next.config.mjs`, `source-map-js` 1.2.1 → **1.2.2**.
- **Versions lues :** `main` : `next` 16.4.6, `source-map-js` 1.2.2, `picomatch` 2.3.2. Branche #54 : `next` 16.4.6, `source-map-js` **1.2.1**, `picomatch` 2.3.2 ; **pas** de `agentUpgrade` dans `next.config.mjs`.
- **Base commune :** `0b6a887`.
- **Fusion à blanc :** `git merge-tree --write-tree origin/main origin/claude/atlas-2026-11-17-next-16-4-6` → **aucun conflit**, arbre `fd42df9…` ; `git diff --stat origin/main fd42df9…` → **vide**. **Lecture :** fusionner #54 n'ajouterait **rien** à `main`.
- **Ce que dit la PR (affirmations de l'agent, non revérifiées par moi) :** problème « build intermittent avec `SecurityFatalError` » ; gravité de l'avis « modérée » (fuite d'information via `use cache`/`unstable_cache`, fonctions que le projet n'utilise pas) ; `npm audit` : 2 vulnérabilités (`source-map-js` haute, `postcss-selector-parser` modérée). Je n'ai **pas pu lire l'avis GHSA** (l'API d'avis GitHub m'est fermée dans cette session) : je ne confirme ni sa gravité ni son périmètre.

## 4. Ce qui casse, et le symptôme
- **PR zombie :** une PR dont le changement est déjà dans la base reste ouverte ; le tableau de bord montre du « travail en attente » qui n'en est pas.
- **Régression silencieuse :** si on avait **forcé** le contenu de #54 sur `main`, `source-map-js` serait redescendu en 1.2.1 (la version que `npm audit fix` avait relevée). Ici la fusion à trois voies l'évite : c'est la preuve qu'il faut **comparer l'arbre**, pas seulement « le numéro de version de Next ».
- **Deux agents, même sujet :** ATLAS (PR le 17) et une autre session (commit le 18) ont traité le même avis sans se coordonner.
Remonter : `git merge-base` → `git merge-tree --write-tree` → `git diff --stat` ; lire les dates des deux changements.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| base commune | merge base | dernier ancêtre commun |
| fusion à trois voies | three-way merge | compare chaque côté à la base |
| arbre (de fichiers) | tree | instantané du contenu |
| conflit | conflict | deux côtés modifient la même zone différemment |
| fusion à blanc | dry-run merge | calcul sans écriture |
| PR redondante / obsolète | superseded PR | son contenu est déjà dans la base |
| fermer sans fusionner | close without merging | ≠ supprimer la branche |
| fichier de verrouillage | lockfile | version réellement installée |
| avis de sécurité | security advisory | |
| montée de version corrective | patch bump | |
| branche | branch | |
| robot / bot | bot | ici le robot d'audit |
Faux amis : « mergeable » (GitHub) ≠ « utile » : une PR peut se fusionner sans conflit et ne rien changer.

## 6. Comment le dire juste
- **Collègue / agent :** « La PR #54 fusionnerait sans conflit mais ne changerait rien : `main` a déjà Next 16.4.6 depuis le 18 novembre. Je propose de la fermer comme redondante. »
- **Prestataire (EN) :** "PR #54 is superseded: main already contains the same Next.js bump (16.4.6) since commit f5295a7. A dry-run merge produces a tree identical to main."
- **Commentaire de PR (EN) :** "Closing as superseded by f5295a7 (Next.js 16.4.6 already on main; a merge would be a no-op). No action needed on this branch."

## 7. Exercice (20 min, sur ta copie locale du dépôt, lecture seule)
Dans ton clone : récupère `main` et la branche de #54, puis note (1) le résultat de `git merge-base`, (2) l'identifiant d'arbre de `git merge-tree --write-tree`, (3) la sortie de `git diff --stat main <arbre>`. **Écris ta prédiction avant** : vide ou non ?
<details><summary>Solution</summary>
Attendu d'après mes sorties du 2026-12-04 : base `0b6a887`, aucun conflit, diff **vide**. Si `main` a bougé depuis, ton résultat peut différer : c'est le but de l'exercice (le refaire avant de décider).
</details>

## 8. Révision espacée
Hier (catalogue KEV) : 1) Où lis-tu les versions affectées d'une entrée KEV ? 2) L'échéance est-elle la tienne ? Il y a sept jours (27 nov, outillage tiers embarqué) : 3) Pourquoi un hook déclaré dans le dépôt est-il sensible ?

## 9. Questions de contrôle
1. Qu'est-ce que la base commune de deux branches ? 2. Que prouve une fusion à blanc dont le diff avec `main` est vide ? 3. Pourquoi deux changements identiques ne créent-ils pas de conflit ?
<details><summary>Réponses</summary>
1. Leur dernier ancêtre commun. 2. Que la fusion ne changerait rien : le contenu est déjà dans `main`. 3. Git compare chaque côté à la base : un changement identique des deux côtés n'est appliqué qu'une fois.
</details>

## 10. Sources (consultées le 2026-12-04)
- Dépôt maltid2/plateforme- : PR #54 (`gh api repos/maltid2/plateforme-/pulls/54`), commits `01bf2f8`, `f5295a7`, `0b6a887`, fichiers `sentinelscope/package.json`, `package-lock.json`, `next.config.mjs` sur `origin/main` et sur la branche de #54.
- Avis GHSA-mfr8-8qww-v76h : **non lu** (accès à l'API d'avis refusé dans cette session) ; seules les affirmations de la PR sont citées.
