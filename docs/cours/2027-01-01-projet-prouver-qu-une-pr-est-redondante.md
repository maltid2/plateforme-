# Fiche courte — Prouver qu'une PR d'agent est redondante avec `main`

*Piste : projet et développement · vendredi 1er janvier 2027 · lecture : 15 min (fiche courte, jour férié) · cas réel : la PR #54 de ton dépôt*

> **Périmètre :** lecture seule, sur ton propre dépôt. Aucun code modifié, aucune PR fermée par moi : la décision te revient.

## 1. Pourquoi ce mécanisme
Tes agents ouvrent des PR ; certaines arrivent **après** qu'un autre agent a déjà fait la même chose sur `main`. Juger « est-ce redondant ? » au titre ou à la description est peu fiable. Git permet de le **prouver** en trois commandes. C'est le cas de la PR #54 : elle est ouverte depuis le 17 novembre et attend toujours ta décision.

## 2. Le mécanisme
1. **Une PR, c'est une branche** qui part d'un commit de `main` (le *merge-base*). Ce qu'elle propose, c'est **la différence entre ce point de départ et sa tête** : `git diff main...branche` (**trois points**).
2. `git diff main branche` (**deux points**) compare les **deux pointes** aujourd'hui : il mélange ce que la PR change **et** tout ce que `main` a gagné depuis. Il ne dit pas ce que la PR apporterait.
3. Une PR peut être **redondante sans être un ancêtre** de `main` : si un autre commit fait le même changement (autre SHA, même contenu), `git merge-base --is-ancestor` répond « non » alors que le contenu est déjà là. Il faut comparer **le contenu visé**, pas les identifiants.
4. Pour un paquet npm, le contenu visé tient en deux endroits : la **plage** dans `package.json` (`^16.4.6` = 16.4.6 ou plus récent, même majeure) et la **version résolue** dans `package-lock.json` (`packages["node_modules/next"].version`). La seconde dit ce qui s'installe vraiment.

## 3. Lecture du réel (relevé du 2027-01-01 sur ton dépôt)
```
PR #54   claude/atlas-2026-11-17-next-16-4-6   ouverte le 2026-11-17   2 fichiers (package.json, package-lock.json)
git diff origin/main...FETCH_HEAD  -- package.json   →  -  "next": "^16.4.2"   +  "next": "^16.4.6"
origin/main : package.json  "next": "^16.4.6"          lockfile : next 16.4.6
PR #54 tête : package.json  "next": "^16.4.6"          lockfile : next 16.4.6
git log origin/main -S'16.4.6' -- package.json  →  f5295a7  2026-11-18  « chore(deps): Next.js 16.4.2 → 16.4.6 (avis de sécurité publié) »
git merge-base --is-ancestor <tête PR> origin/main  →  non (notancestor)
```
Lecture : trois points → la PR change **`^16.4.2` en `^16.4.6`** ; `main` a déjà **`^16.4.6`** depuis le commit `f5295a7` du **18 novembre**, soit le lendemain de l'ouverture. Les deux lockfiles résolvent **16.4.6**. Le « non » de `--is-ancestor` ne contredit rien : c'est **un autre commit** qui a fait le même changement (point 3).
**Ce que je n'ai pas vérifié :** les ~80 lignes de mouvement du lockfile de la PR (paquets transitifs). Elles ne changent pas la version de `next`, mais je ne les ai pas relues ligne à ligne ; un fusionnement pourrait les apporter ou entrer en conflit. Le commentaire « VERDICT CEO » de la PR atteste un `npm ci` et un build réussis sur la tête de la PR en novembre, pas l'état d'aujourd'hui.

## 4. Ce qui casse
- **Fusionner une PR redondante** : au mieux, du bruit de lockfile ; au pire, un conflit ou un retour en arrière si la branche est ancienne (ici, la tête de PR n'a pas les dépendances `three` que `main` possède : un diff à deux points le montre, et c'est **précisément** pourquoi il ne faut pas s'y fier).
- **La laisser ouverte** : elle pollue la liste, et le prochain lecteur doit refaire cette enquête.
- **Symptôme à repérer :** un diff deux points avec des lignes « en moins » qui n'ont rien à voir avec le titre de la PR.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| base de fusion | merge base | dernier commit commun à la PR et à `main` |
| diff à trois points | triple-dot diff (`A...B`) | ce que B ajoute depuis la base commune |
| diff à deux points | double-dot diff (`A..B`, ou `A B`) | écart entre les deux pointes |
| ancêtre | ancestor | commit accessible en remontant l'historique |
| redondant | redundant / superseded | même effet déjà présent ailleurs |
| plage de versions | version range (`^16.4.6`) | accepte 16.4.6 et plus récent, même majeure |
| version résolue | resolved version | celle écrite dans le lockfile |
| fichier de verrouillage | lockfile | fige l'arbre installé |
| dépendance transitive | transitive dependency | dépendance d'une dépendance |
| tête de branche | branch head / tip | dernier commit de la branche |
| fermer sans fusionner | close without merging | décision de gestion, pas un échec |
| superseded by | remplacée par | formule usuelle en commentaire de PR |
Faux amis : « à jour » (la branche a `main` dedans) ≠ « redondante » (son contenu est déjà dans `main`) ; « mergeable » (pas de conflit) ≠ « utile ».

## 6. Comment le dire juste
- **Collègue :** « La #54 est redondante : `main` a déjà `next ^16.4.6` depuis le 18 novembre ; je peux la fermer. »
- **Agent/prestataire (EN) :** "This PR is superseded: `main` already pins `next ^16.4.6` (commit f5295a7, 2026-11-18) and the lockfile resolves 16.4.6. Please close it unless you have a change that is not in `main`."
- **Ticket (EN) :** "PR #54 (next 16.4.2 → 16.4.6) is redundant with main: package.json and lockfile already at 16.4.6 since f5295a7. Proposed action: close without merging. Not checked: transitive lockfile churn in the PR."

## 7. Exercice (lecture seule, 15 min, sur ton clone)
1. `git fetch origin main claude/atlas-2026-11-17-next-16-4-6`, puis `git diff origin/main...FETCH_HEAD --stat`. Que change vraiment la PR ?
2. Même commande à **deux points**. Pourquoi le résultat est-il plus gros ?
3. `git log origin/main -S'16.4.6' -- sentinelscope/package.json`. Quel commit a fait le même changement ?
4. Pourquoi `git merge-base --is-ancestor` répond-il « non » alors que la PR est redondante ?
<details><summary>Solution</summary>
1. Deux fichiers : `package.json` (`^16.4.2` → `^16.4.6`) et le lockfile. 2. Le diff à deux points ajoute tout ce que `main` a reçu depuis (ex. les dépendances `three`). 3. `f5295a7`, le 2026-11-18. 4. Le commit de `main` a un autre identifiant : même contenu, autre SHA ; `--is-ancestor` compare les identifiants, pas le contenu.
</details>

## 8. Révision espacée
Hier (vCenter) : 1) Que veut dire `PR:H` ? 2) Versions corrigées de VMSA-2026-0012 (9.1, 9.0, 8.0) ? Il y a sept jours (25 déc.) : 3) Pourquoi `engines` dans `package.json` ne dit-il pas quelle version de Node tourne en production ?

## 9. Questions de contrôle
1. Différence entre `A..B` et `A...B` ? 2. Pourquoi deux lockfiles peuvent-ils résoudre la même version avec des `package.json` différents ? 3. Que n'ai-je pas vérifié sur la PR #54 ?
<details><summary>Réponses</summary>
1. Deux points : écart des pointes ; trois points : ce que B ajoute depuis la base commune. 2. La plage (`^`) accepte plusieurs versions ; le lockfile fige celle qui s'installe. 3. Le mouvement des dépendances transitives du lockfile, et l'état du build d'aujourd'hui.
</details>

## 10. Sources (relevé du 2027-01-01)
- Dépôt maltid2/plateforme- : PR #54 (fichiers, commentaires), `git diff`/`git log` sur `origin/main` et la branche de la PR, commit `f5295a7`.
- Documentation Git : https://git-scm.com/docs/git-diff (notation `A...B`) — rappel de connaissance générale, page non relue aujourd'hui.
