# Fiche — `ANALYZE` : ce que l'optimiseur croyait, et ce qui s'est réellement passé

*Piste : SQL · mercredi 16 décembre 2026 · lecture : 25 min · moteur : MariaDB (ton `docker-compose.yml` utilise `mariadb:latest`, version exacte non précisée)*

> **Rappel :** tout ce qui suit se fait dans un **conteneur de laboratoire**. **`ANALYZE` exécute vraiment la requête** : sur une base de production, c'est une requête réelle, avec son coût, et pour un `UPDATE` ou un `DELETE` elle **modifie ou supprime** les données.

## 1. Pourquoi ce mécanisme
Les fiches précédentes ont lu `EXPLAIN` (`type`, `key`, `Extra`, `rows`). Mais `rows` est une **estimation** : l'optimiseur a choisi son plan sur elle. Quand une requête est lente alors que le plan « a l'air bon », la question est : *l'estimation était-elle juste ?* `ANALYZE` répond en exécutant la requête et en affichant le **réel** à côté de l'estimé.

## 2. Le mécanisme (source : documentation MariaDB, « ANALYZE Statement », lue le 2026-12-16)
- **Définition** : `ANALYZE` « will invoke the optimizer, execute the statement, and then produce EXPLAIN output instead of the result set. The EXPLAIN output will be annotated with statistics from statement execution. » Cela permet de vérifier « how close the optimizer's estimates about the query plan are to the reality ».
- **Syntaxe** : `ANALYZE <instruction explicable>;` (toute instruction pour laquelle `EXPLAIN` marche). `ANALYZE FORMAT=JSON` donne une vue plus détaillée.
- **Deux colonnes en plus** par rapport à `EXPLAIN` :
  - **`r_rows`** : contrepartie *observée* de `rows` : combien de lignes ont **réellement été lues** dans la table.
  - **`r_filtered`** : contrepartie observée de `filtered` : **quelle fraction des lignes reste** après le `WHERE`.
  (Le `r_` signifie « réel », *real/observed*.)
- **Lecture d'une jointure** (exemple de la page) : table `customer` : `rows=149095`, `r_rows=150000` : « the estimate … was fairly precise » ; `filtered=18.08`, `r_filtered=9.13` : l'optimiseur a **surestimé** la sélectivité ; règle de la page : sur un parcours complet, si `r_filtered` est **inférieur à 15 %**, « it's time to consider adding an appropriate index ». Table `orders` : `rows=7`, `r_rows=10` : proche de l'attente ; si l'écart est **constamment** grand, « it may be time to run `ANALYZE TABLE` » (mise à jour des statistiques). `filtered=100`, `r_filtered=30.03` : l'optimiseur n'avait aucun moyen d'estimer la sélectivité de la condition (`o_totalprice > 200*1000`) et a pris 100 % ; en réalité 30 %, « typically not selective enough to warrant adding new indexes ».
- **`NULL` dans `r_rows` / `r_filtered`** : la table **n'a jamais été parcourue** (dans l'exemple de la page, la table `customer` avait `r_filtered=0.00`, donc aucune ligne n'a jamais satisfait sa condition et la jointure n'est jamais allée lire `orders`).
- **Garde-fou de la page** : « `ANALYZE UPDATE` or `ANALYZE DELETE` will actually make updates/deletes ». `ANALYZE SELECT` exécute la requête puis **jette** le résultat.
- Les colonnes `r_rows` et `r_filtered` apparaissent aussi dans l'`EXPLAIN` écrit dans le **journal des requêtes lentes** (page : « EXPLAIN in the slow query log »). PostgreSQL a un équivalent : `EXPLAIN ANALYZE`.
- **À ne pas confondre** : l'instruction `ANALYZE` (sans `TABLE`) exécute **une requête** ; **`ANALYZE TABLE`** met à jour les **statistiques** de la table (instruction distincte, citée par la page).

## 3. Lecture du réel
Extrait authentique de la page (requête sur `tbl1`) :
```
ANALYZE SELECT * FROM tbl1 WHERE key1 BETWEEN 10 AND 200 AND col1 LIKE 'foo%'\G
           id: 1
  select_type: SIMPLE
        table: tbl1
         type: range
possible_keys: key1
          key: key1
      key_len: 5
          ref: NULL
         rows: 181
       r_rows: 181.00
     filtered: 100.00
   r_filtered: 10.50
        Extra: Using index condition; Using where
```
Lecture champ par champ : `type: range` = parcours d'une plage d'index ; `key: key1` = index utilisé ; **`rows: 181` et `r_rows: 181.00`** : l'estimation du nombre de lignes lues est **exacte** ; **`filtered: 100.00`** : l'optimiseur pensait que **toutes** les lignes lues passeraient le reste du `WHERE` ; **`r_filtered: 10.50`** : en réalité **10,5 %** seulement passent ; `Extra: Using index condition; Using where` : une partie de la condition est testée dans l'index (fiche du 2 déc.), le reste est évalué après la lecture de la ligne (`Using where`). Conclusion : le plan lit 181 lignes pour n'en garder qu'environ 19 ; l'écart vient de la condition `col1 LIKE 'foo%'` que l'optimiseur n'a pas su évaluer.

## 4. Ce qui casse, et le symptôme
- **Estimation fausse** (`rows` ≠ `r_rows` de façon répétée) : plan inadapté sans que `EXPLAIN` seul le montre. Piste de la page : statistiques périmées, `ANALYZE TABLE`.
- **`filtered` = 100 vs `r_filtered` très bas** : l'optimiseur n'a pas pu estimer la condition ; lecture de beaucoup de lignes pour peu de résultats.
- **`r_filtered` < 15 % sur parcours complet** : candidat à un index (règle de la page).
- **Lancer `ANALYZE` sur une requête d'écriture** : exécute l'écriture. Symptôme : des lignes modifiées par un « simple diagnostic ».
- **Lancer `ANALYZE` sur une requête lente en production** : elle prend aussi longtemps qu'en vrai.
- **Remonter du symptôme à la cause** : requête lente → `ANALYZE` (en labo) → comparer `rows`/`r_rows` puis `filtered`/`r_filtered` → décider : statistiques, index, ou requête.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| plan d'exécution | execution plan | sortie d'`EXPLAIN` |
| estimation | estimate | `rows`, `filtered` (avant exécution) |
| observation / réel | observed / actual | `r_rows`, `r_filtered` |
| sélectivité | selectivity | fraction de lignes retenues par une condition |
| optimiseur | optimizer | choisit le plan à partir d'estimations |
| statistiques de table | table statistics | mises à jour par `ANALYZE TABLE` |
| parcours complet | full table scan | `type: ALL` |
| index | index | |
| requête lente | slow query | journal des requêtes lentes : `slow query log` |
| jointure | join | |
| condition `WHERE` | WHERE condition | |
| lignes lues / conservées | rows read / rows kept | `r_rows` / `r_filtered` |
| exécuter pour de vrai | actually execute | ce que fait `ANALYZE` |
Faux amis : « analyser » : `ANALYZE` (une requête) ≠ `ANALYZE TABLE` (des statistiques) ≠ `EXPLAIN` (plan seul, **sans** exécution) ; « filtré » (*filtered*) est un **pourcentage conservé**, pas un nombre de lignes écartées.

## 6. Comment le dire juste
- **Collègue :** « L'`EXPLAIN` est correct, mais l'`ANALYZE` montre que l'optimiseur croyait garder 100 % des lignes ; il en reste 10 %. On lit beaucoup pour peu de résultat. »
- **Prestataire (EN) :** "Could you run `ANALYZE` on this query on a test copy and send us `rows`, `r_rows`, `filtered` and `r_filtered`? We want to check whether the optimizer's estimates are close to reality."
- **Ticket (EN) :** "Slow query. `ANALYZE` shows `rows` 181 vs `r_rows` 181 (estimate OK) but `filtered` 100 vs `r_filtered` 10.5 (selectivity overestimated). Next: consider an index or refresh statistics with `ANALYZE TABLE`. Note: `ANALYZE` executes the statement; do not run it on write queries in production."

## 7. Exercice (conteneur MariaDB de laboratoire, 25 min)
Table `t(id INT PRIMARY KEY, a INT, b VARCHAR(20), c INT)` avec quelques milliers de lignes, index sur `a`. **Avant de lancer**, prédis pour `SELECT * FROM t WHERE a BETWEEN 10 AND 200 AND b LIKE 'foo%'` : (1) `rows` et `r_rows` seront-ils proches ? (2) `filtered` sera-t-il à 100 ? (3) `r_filtered` sera-t-il proche de la fraction de lignes dont `b` commence par `foo` ? Lance d'abord `EXPLAIN`, puis `ANALYZE` (jamais `ANALYZE UPDATE`/`DELETE` sauf sur des données jetables), et note `SELECT VERSION();`.
<details><summary>Solution</summary>
Selon la page : (1) oui si les statistiques sont à jour, comme `181`/`181.00` dans l'exemple ; (2) `filtered` proche de 100 car l'optimiseur ne sait pas évaluer un `LIKE 'foo%'` sur une colonne non indexée (même cas que l'exemple) ; (3) `r_filtered` proche de la fraction réelle (10,5 % dans l'exemple de la page). **Je n'ai pas rejoué l'exercice** : note ce que ton conteneur affiche, y compris si l'écart est différent.
</details>

## 8. Révision espacée
Hier (compte machine) : 1) Tous les combien de jours un poste change-t-il le mot de passe de son compte ? 2) Pourquoi `Test-ComputerSecureChannel` donne-t-il des faux positifs sur un contrôleur ? Il y a sept jours (9 déc., index couvrant) : 3) Pourquoi un index couvrant n'apporte-t-il rien sur la clé primaire InnoDB ?

## 9. Questions de contrôle
1. Que signifient `r_rows` et `r_filtered` ? 2. Pourquoi ne faut-il pas lancer `ANALYZE UPDATE` sur des données de production ? 3. Que veut dire `NULL` dans `r_rows` ?
<details><summary>Réponses</summary>
1. Lignes réellement lues et fraction réellement conservée après le `WHERE`. 2. `ANALYZE` exécute vraiment l'instruction : l'`UPDATE` modifie les données. 3. La table n'a jamais été parcourue.
</details>

## 10. Sources (consultées le 2026-12-16)
- MariaDB, « ANALYZE Statement » : https://mariadb.com/kb/en/analyze-statement/ — définition, `r_rows`, `r_filtered`, exemples, `NULL`, avertissement sur `UPDATE`/`DELETE`.
- Non relus aujourd'hui : « ANALYZE FORMAT=JSON », « ANALYZE TABLE », « EXPLAIN ANALYZE » (pages citées en lien par la page lue).
