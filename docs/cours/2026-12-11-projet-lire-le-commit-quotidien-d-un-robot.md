# Fiche — Lire le commit quotidien d'un robot : ce qu'il change vraiment, et ce qu'il déclenche

*Piste : projet et développement · vendredi 11 décembre 2026 · lecture : 25 min · matière : le dépôt `maltid2/plateforme-` (workflow `update-fingerprints.yml`, `main` consulté le 2026-12-11)*

> **Rappel :** lecture d'historique Git uniquement. Rien à exécuter sur un équipement de ton employeur.

## 1. Pourquoi ce mécanisme
Ce qui arrive dans `main` en ce moment, ce ne sont pas des PR d'agents : depuis le 3 décembre, **tous** les commits de `main` viennent du robot `github-actions[bot]`, sous le même message « mise à jour quotidienne des signatures de sécurité ». Savoir lire ce commit te dit en 30 secondes si le moteur d'audit a réellement changé, et c'est exactement le réflexe qu'il te faut pour juger une PR d'agent : **regarder le diff, pas le titre**.

## 2. Le mécanisme (sources : fichiers du dépôt lus le 2026-12-11)
1. **Déclencheur** : `.github/workflows/update-fingerprints.yml`, `cron: "0 3 * * *"` (03:00 UTC) + `workflow_dispatch` (lancement manuel). Droits : `contents: write`. `concurrency` : un seul passage à la fois, sans annuler celui en cours.
2. **Étape « Régénérer »** : `node scripts/update-fingerprints.js` dans `sentinelscope/audit-engine`. Le script télécharge la base communautaire `enthec/webappanalyzer` (licence **GPL-3.0**, dit le script), ne garde que les technologies qui ont **un CPE** (exploitable pour l'enrichissement CVE), **au moins un motif de détection supporté** (en-têtes, cookies, meta, html) et qui **ne sont pas déjà dans la base curée** (la base écrite à la main gagne). Résultat dans `data/fingerprints.generated.json`, fusionné à l'exécution avec `data/fingerprints.json`.
3. **Étape « Committer si changement »** : `git diff --quiet -- "$FILE"` ; si le fichier est identique, « rien à committer » ; sinon commit et **push direct sur `main`** (pas de PR, donc pas de relecture).
4. **Effet aval** : le commentaire du workflow dit « Vercel redéploie alors automatiquement » (affirmation du dépôt ; je n'ai pas lu la configuration Vercel).

**Le détail qui change tout.** Ligne 196 du script : `_generatedAt: new Date().toISOString().slice(0, 10)`. Le fichier contient **la date du jour**. Donc le test « y a-t-il un changement ? » est **vrai tous les jours**, même quand aucune signature n'a bougé : la phrase du workflow « ne committe que s'il y a un changement » n'est vraie qu'au sens littéral du fichier, pas au sens des signatures.

## 3. Lecture du réel
`git show` des commits du robot sur `main` (dates des commits, UTC) :

| Commit | Date | Lignes (+/−) | Contenu |
|---|---|---|---|
| `afbfe7c` | 12-04 | 1/1 | `_generatedAt` seulement |
| `25f570c` | 12-05 | 1/1 | idem |
| `885606a` | 12-06 | 1/1 | idem |
| `c313a37` | 12-07 | 1/1 | idem |
| `750dda7` | 12-08 | 1/1 | idem |
| **`2cd5c45`** | **12-09** | **18/1** | **date + 2 nouvelles technologies : Keycloak et Metabase** (nom, CPE, catégorie, cookies) |
| `95758c0` | 12-10 | 1/1 | `_generatedAt` seulement |
(Le 12-03, `011f225`, existe aussi ; je ne l'ai pas détaillé.)

Extrait authentique de l'entrée ajoutée le 9 :
```
+   "name": "Keycloak",
+   "cpe": "cpe:2.3:a:redhat:keycloak",
+   "category": "Authentication",
+   "cookies": [ "KC_AUTH_SESSION_HASH", "KC_RESTART" ]
```
Lecture : `name` = technologie reconnue ; `cpe` = identifiant normalisé qui sert à interroger la base de vulnérabilités ; `category` = classement affiché ; `cookies` = **motif de détection** (le moteur reconnaît Keycloak à ces noms de cookies). Le compte de technologies dans le fichier : **303** (version datée du 12-01) → **305** aujourd'hui (+2, Keycloak et Metabase).
Ordres de grandeur : **6 commits sur 7 listés ci-dessus ne changent que la date**. Les horaires des commits (13h à 17h56 UTC) ne correspondent pas à 03:00 UTC ; je n'ai pas lu les journaux d'exécution, donc je ne tranche pas la cause (retard de planification, lancement manuel…). Autre observation : le fichier portait la date du 12-01 avant le commit du 12-03, donc **pas de commit le 12-02** ; cause non vérifiée.

## 4. Ce qui casse, et le symptôme
- **Bruit dans l'historique** : un commit « de sécurité » par jour qui ne change que la date. Symptôme : `git log` sur `main` ne montre plus que le robot ; une vraie livraison d'agent se noie.
- **Redéploiements inutiles** : si, comme le commentaire l'indique, chaque push sur `main` redéploie, un redéploiement quotidien se produit sans changement de contenu (à confirmer côté Vercel).
- **Push direct sur `main`** : aucune relecture. Acceptable pour un fichier généré, mais une signature erronée de la source amont arriverait en production le jour même.
- **Licence** : le script indique une source en **GPL-3.0** dont le contenu filtré est recopié dans le dépôt ; la compatibilité avec la licence du produit est une question à poser, je n'ai pas de réponse juridique à te donner.
- **Remonter du symptôme à la cause** : « beaucoup de commits, peu de changements » ⇒ ouvrir le diff du fichier généré ; une seule ligne `_generatedAt` ⇒ la comparaison porte sur un horodatage. Je ne modifie ni ne propose de patch ici : c'est un sujet pour ATLAS si tu juges utile de le lui soumettre (issue non ouverte : la pile de production n'est pas concernée par une faille).

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| fichier généré | generated file | produit par un script, « ne pas éditer à la main » |
| base curée | curated database | écrite à la main, prioritaire sur la générée |
| signature / empreinte | fingerprint / signature | motif qui permet de reconnaître une technologie |
| CPE | CPE (Common Platform Enumeration) | identifiant normalisé de produit ; sert à retrouver les CVE |
| tâche planifiée | scheduled workflow (cron) | exécution à heure fixe, soumise à retard |
| déclenchement manuel | `workflow_dispatch` | lancement à la main |
| poussée directe | direct push | sans PR, sans relecture |
| diff | diff | différence entre deux versions ; **lis-la, pas le titre** |
| horodatage | timestamp | rend un fichier « différent » à chaque exécution |
| idempotent | idempotent | relancer ne change rien de plus |
| redéploiement | redeploy | nouvelle mise en production |
| concurrence | concurrency group | empêche deux exécutions simultanées |
| licence copyleft | copyleft licence (GPL) | impose des conditions sur les œuvres dérivées |
Faux amis : « mise à jour » ≠ « changement » (ici la mise à jour ne change souvent que la date) ; « sécurité » dans le message ≠ correctif de sécurité (ce sont des signatures de **détection**).

## 6. Comment le dire juste
- **Collègue :** « Le robot commite tous les jours, mais six fois sur sept le diff ne touche que la date : ce n'est pas une livraison, c'est du bruit. Le 9, il a vraiment ajouté Keycloak et Metabase. »
- **Agent / prestataire (EN) :** "The signatures workflow commits daily because `_generatedAt` always changes. Could you make the change check ignore that field, so a commit only happens when the technology list changes? Please do not change the curated database."
- **Ticket (EN) :** "update-fingerprints.yml: `git diff --quiet` is always false because the generated file embeds today's date. Observed 6 of 7 commits (2026-12-04 to 2026-12-10) change only `_generatedAt`; 2026-12-09 added Keycloak and Metabase. Open questions: does each push redeploy? GPL-3.0 source compatibility?"

## 7. Exercice (lecture, dans ton clone du dépôt, 20 min)
Avant de lancer, écris tes prédictions, puis observe : (1) `git log --format='%h %ad %s' --date=short -12 -- sentinelscope/audit-engine/data/fingerprints.generated.json` : combien de commits, sur quelles dates ? (2) `git show --stat <commit>` pour deux commits de ton choix : lequel n'est que de la date ? (3) `git diff <ancien>..<récent> -- sentinelscope/audit-engine/data/fingerprints.generated.json` : quelles technologies ont réellement été ajoutées ? (4) Hypothèse à formuler : que faudrait-il changer pour qu'un jour sans signature nouvelle ne produise aucun commit ?
<details><summary>Solution</summary>
(1) Un commit par jour du 12-03 au 12-10 (huit), sauf pas de commit le 12-02. (2) `afbfe7c`, `25f570c`, `885606a`, `c313a37`, `750dda7`, `95758c0` : 1 ligne ajoutée, 1 supprimée. (3) Keycloak et Metabase (commit `2cd5c45`). (4) Comparer le contenu **sans** le champ `_generatedAt` (ou ne réécrire le fichier que si la liste des technologies diffère) : c'est ce que tu pourrais demander à un agent ; je ne l'ai pas testé. Si ton résultat diffère (historique plus récent), note-le.
</details>

## 8. Révision espacée
Hier (Cisco ESA) : 1) Quelle version du moteur Anti-Spam corrige CVE-2026-131530 ? 2) Pourquoi « aucun indicateur trouvé » ne prouve-t-il rien ? Il y a sept jours (4 déc., PR déjà dans `main`) : 3) Que prouve un `git merge-tree --write-tree` dont l'arbre est identique à celui de `main` ?

## 9. Questions de contrôle
1. Pourquoi le workflow commite-t-il tous les jours ? 2. Qu'est-ce qu'un CPE et à quoi sert-il ici ? 3. Pourquoi un push direct de robot sur `main` est-il un risque à connaître ?
<details><summary>Réponses</summary>
1. Le fichier généré contient la date du jour, donc `git diff` n'est jamais vide. 2. Identifiant normalisé du produit, utilisé pour retrouver les CVE (enrichissement via le NVD). 3. Aucune relecture : une erreur de la source amont arrive directement sur `main` (et, d'après le commentaire du workflow, en production).
</details>

## 10. Sources (consultées le 2026-12-11)
- Dépôt `maltid2/plateforme-`, `main` : `.github/workflows/update-fingerprints.yml`, `sentinelscope/audit-engine/scripts/update-fingerprints.js` (lignes 1–40, 196–209), `sentinelscope/audit-engine/data/fingerprints.generated.json`, historique `git log` / `git show` des commits cités.
- Aucune source externe lue pour cette fiche (configuration Vercel non consultée, journaux d'exécution des workflows non lus).
