# Fiche — `ANALYZE TABLE` et les statistiques : donner à l'optimiseur de quoi estimer

*Piste : SQL · mercredi 30 décembre 2026 · lecture : 25 min · moteur : MariaDB (ton `docker-compose.yml` utilise `mariadb:latest`, version exacte non précisée)*

> **Rappel :** `ANALYZE TABLE` **écrit** (des statistiques) et, par défaut, **dans le journal binaire** (donc répliqué). Sur une grosse table de production, son coût n'est pas nul : laboratoire d'abord.

## 1. Pourquoi ce mécanisme
Fiche du 16 décembre : `ANALYZE` (la requête) montre `filtered` contre `r_filtered`. Quand l'écart est grand, la page disait : « it may be time to run ANALYZE TABLE ». Voici ce que fait cette instruction, **à ne pas confondre** avec la précédente : `ANALYZE <requête>` **exécute une requête** ; **`ANALYZE TABLE`** **met à jour les statistiques d'une table**, c'est-à-dire la matière première des estimations de l'optimiseur.

## 2. Le mécanisme (source : documentation MariaDB, « ANALYZE TABLE », lue le 2026-12-30)
- **Définition :** « ANALYZE TABLE analyzes and stores the key distribution for a table (index statistics). » Il fonctionne avec MyISAM, Aria et InnoDB. Pendant l'analyse, InnoDB permet lectures et écritures ; MyISAM/Aria permettent lectures et insertions.
- **À quoi servent ces statistiques :** « MariaDB uses the stored key distribution to decide the order in which tables should be joined when you perform a join on something other than a constant. In addition, key distributions can be used when deciding which indexes to use for a specific table within a query. »
- **Droits :** SELECT et INSERT sur la table. **Journal binaire :** par défaut, l'instruction est écrite et **répliquée** ; `NO_WRITE_TO_BINLOG` (alias `LOCAL`) l'évite.
- **Blocage selon la version :** à partir de **MariaDB 10.6.16**, `ANALYZE TABLE` est « non-blocking and non-intrusive » et une connexion utilise les nouvelles statistiques pour la requête **suivant** la fin de l'analyse ; **avant**, elle était « blocking and intrusive ».
- **Coût et fréquence :** l'analyse « can have a performance impact and can use a lot of disk space for big tables » ; les statistiques de colonnes « usually do not change much over time », donc « no benefit to running ANALYZE very often ». **Quand la lancer** (page) : après le remplissage d'une table neuve ; quand on ajoute des colonnes utilisées dans des `WHERE` ; quand la table a **doublé de taille** ; quand une requête devient lente parce que l'**ordre des tables** a changé et qu'`EXPLAIN` ou `ANALYZE FORMAT=JSON` montre une **sélectivité fausse** ; quand la **distribution** des données a beaucoup changé (gros chargement ou suppression).
- **Statistiques indépendantes du moteur (EITS), `PERSISTENT FOR` :** `ANALYZE TABLE … PERSISTENT FOR ALL | COLUMNS (…) INDEXES (…)` collecte des statistiques **plus riches** (histogrammes) que celles d'InnoDB. Elles servent surtout aux requêtes dont le plan dépend de la **sélectivité d'une condition** : les **jointures** et les `ORDER BY … LIMIT`. Il est recommandé de collecter pour les colonnes **sans index commençant par cette colonne** (sinon l'index sert déjà de source) et qui apparaissent dans des `WHERE` ; éviter les colonnes **BLOB** (non couvertes). Sur de très grosses tables (500 Go et plus), la collecte sur toutes les colonnes peut être très longue.
- **EITS contre statistiques internes d'InnoDB** (page) : « EITS provide way more data than InnoDB-internal statistics. The downside is that EITS are **never automatically updated**, and it takes time to collect them. » Les statistiques InnoDB sont moins riches mais **mises à jour automatiquement**. Par défaut, le serveur s'appuie sur InnoDB : « good enough results for the majority of queries ». « Slow queries indicate there aren't enough statistical data. »
- **Réglages :** `use_stat_tables` et `optimizer_use_condition_selectivity` pour EITS ; `innodb_stats_persistent` pour InnoDB. **Colonnes longues :** à partir de certaines versions (10.6.23, 10.11.14, 11.4.8, 11.8.3, 12.0.2, 12.1.1), `ANALYZE TABLE PERSISTENT` **saute** les colonnes `CHAR`/`VARCHAR` plus longues que `analyze_max_length`, sauf si on les cite dans `FOR COLUMNS()`.
- **Inutile pour :** `UNIQUE`, `PRIMARY KEY`, `TIME`, `CURRENT_TIME` : omettre ces colonnes.

## 3. Lecture du réel
La page donne la **syntaxe** et des cas d'usage, **sans sortie de résultat**. Syntaxe authentique :
```
ANALYZE [NO_WRITE_TO_BINLOG | LOCAL] TABLE tbl_name [,tbl_name ...]
  [PERSISTENT FOR
     { ALL
     | COLUMNS {ALL | ([col_name [,col_name ...]])}
       INDEXES {ALL | ([index_name [,index_name ...]])}
     }
  ]
```
Lecture : `NO_WRITE_TO_BINLOG` / `LOCAL` : ne pas écrire dans le journal binaire ; `tbl_name [, …]` : une ou plusieurs tables ; **sans** `PERSISTENT FOR` : statistiques d'index classiques ; **`PERSISTENT FOR ALL`** : EITS sur toutes les colonnes et tous les index ; **`PERSISTENT FOR COLUMNS (…) INDEXES (…)`** : seulement celles/ceux nommés. Je n'ai pas de sortie à interpréter ; ce que tu observes dans ton labo, c'est le **changement de `filtered`** dans `ANALYZE <requête>` **avant** et **après**.
**Lien avec la fiche du 16 déc. :** « `filtered` = 100 alors que `r_filtered` = 10,5 » (exemple de la page `ANALYZE`) est typiquement le cas où des statistiques de colonne (EITS) aident : l'optimiseur n'avait aucun moyen d'estimer la sélectivité de la condition.

## 4. Ce qui casse, et le symptôme
- **Statistiques périmées** (table doublée, gros chargement) : plan qui bascule (ordre des tables, index choisi) ; `rows` s'éloigne de `r_rows`.
- **`ANALYZE TABLE` lancé trop souvent** : coût inutile (la page : « no benefit »).
- **EITS jamais rafraîchies** (« never automatically updated ») : elles vieillissent en silence.
- **Version avant 10.6.16** : l'analyse peut **bloquer** ; à vérifier avec `SELECT VERSION();`.
- **Répliquée sans le vouloir** : par défaut dans le journal binaire ; sur un réplica, effet de bord.
- **Colonnes BLOB / longues colonnes** : non analysées ou sautées selon la version.
- **Remonter du symptôme à la cause :** requête lente → `ANALYZE <requête>` : l'estimation est-elle fausse ? → si oui, **statistiques à jour ?** → `ANALYZE TABLE` (ou EITS sur les colonnes filtrées) **en labo** → comparer `filtered` avant/après → sinon, index ou réécriture.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| statistiques de table | table statistics | distribution des clés |
| distribution des clés | key distribution | base des estimations |
| statistiques indépendantes du moteur | engine-independent table statistics (EITS) | histogrammes, jamais mises à jour automatiquement |
| statistiques internes d'InnoDB | InnoDB-internal statistics | automatiques, moins riches |
| sélectivité | selectivity | fraction retenue par une condition |
| histogramme | histogram | meilleure estimation de sélectivité |
| journal binaire | binary log | par défaut, `ANALYZE TABLE` y figure |
| instruction non bloquante | non-blocking statement | à partir de 10.6.16 |
| ordre de jointure | join order | choisi grâce aux statistiques |
| optimiseur | optimizer | utilise les statistiques |
| colonne persistante | `PERSISTENT FOR` | collecte EITS |
| colonne longue | long column (`analyze_max_length`) | sautée selon la version |
Faux amis : `ANALYZE <requête>` ≠ `ANALYZE TABLE` ≠ `EXPLAIN` ; « statistiques » (distribution des données) ≠ « statistiques de performance » (`SHOW STATUS`) ; « persistent » ici = **conservé** dans des tables, pas « permanent » ; « non-bloquant » ≠ « gratuit ».

## 6. Comment le dire juste
- **Collègue :** « `filtered` à 100 contre `r_filtered` à 10 : l'optimiseur n'a pas la distribution de cette colonne. Je teste en labo un `ANALYZE TABLE … PERSISTENT FOR COLUMNS` et je compare. »
- **Prestataire (EN) :** "Could you confirm the MariaDB version and whether `ANALYZE TABLE` can be run on a test copy with `PERSISTENT FOR COLUMNS` on the filtered columns? We would like to compare `filtered` and `r_filtered` before and after."
- **Ticket (EN) :** "Slow join after a bulk load. `ANALYZE` shows `filtered` 100 vs `r_filtered` 10.5. Plan: on a copy, run `ANALYZE TABLE ... PERSISTENT FOR COLUMNS (...)`; compare plans. Note: statement is written to the binary log by default; EITS are not refreshed automatically."

## 7. Exercice (conteneur MariaDB de laboratoire, 25 min)
Table de quelques dizaines de milliers de lignes, colonne `region` (peu de valeurs) non indexée, requête `SELECT … WHERE region='EMEA' …`. **Avant d'agir**, prédis : (1) `filtered` dans `ANALYZE SELECT …` avant toute collecte ; (2) après `ANALYZE TABLE t PERSISTENT FOR COLUMNS (region) INDEXES ()` : `filtered` se rapproche-t-il de `r_filtered` ? (3) que se passe-t-il si tu changes beaucoup de lignes ensuite ? Note `SELECT VERSION();`, observe, **note ce que tu vois**.
<details><summary>Solution</summary>
(1) Probablement 100 : l'optimiseur n'a aucun moyen d'estimer la sélectivité d'une condition sur une colonne non indexée (même cas que l'exemple de la fiche du 16 déc.). (2) Selon la page, des statistiques de colonne permettent à l'optimiseur de connaître la fraction de lignes `EMEA` : `filtered` doit se rapprocher de `r_filtered` **si les statistiques EITS sont utilisées** (réglages `use_stat_tables`, `optimizer_use_condition_selectivity`) : **non rejoué**. (3) Les EITS ne sont **pas** mises à jour automatiquement : elles deviennent périmées. Ton labo fait foi (la syntaxe exacte de `INDEXES ()` peut différer selon la version).
</details>

## 8. Révision espacée
Hier (verrouillage de compte) : 1) Que veut dire un seuil de verrouillage à 0 ? 2) Quelle relation entre durée et réinitialisation ? Il y a sept jours (23 déc., journal lent) : 3) Quelle est la valeur par défaut de `long_query_time` ?

## 9. Questions de contrôle
1. Quelle différence entre `ANALYZE <requête>` et `ANALYZE TABLE` ? 2. Pourquoi les EITS ne se mettent-elles pas à jour toutes seules, et quel est l'inconvénient ? 3. Citer deux situations où il est indiqué de lancer `ANALYZE TABLE`.
<details><summary>Réponses</summary>
1. La première exécute une requête et montre estimation et réalité ; la seconde met à jour les statistiques de la table. 2. Ce sont des statistiques collectées à la demande (la page : « never automatically updated ») : elles peuvent vieillir. 3. Table neuve remplie ; table qui a doublé ; gros chargement ou suppression ; sélectivité fausse vue dans `EXPLAIN`/`ANALYZE`.
</details>

## 10. Sources (consultées le 2026-12-30)
- MariaDB, « ANALYZE TABLE » : https://mariadb.com/kb/en/analyze-table/ — définition, droits, journal binaire, 10.6.16, fréquence, EITS, `PERSISTENT FOR`, `analyze_max_length`.
- Fiche du 16 déc. (« ANALYZE Statement » : https://mariadb.com/kb/en/analyze-statement/).
- Non relues aujourd'hui : « Engine-Independent Table Statistics », « InnoDB Limitations ».
