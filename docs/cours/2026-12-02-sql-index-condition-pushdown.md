# Fiche — « Using index condition » : tester une partie du `WHERE` dans l'index, avant de lire la ligne

*Piste : SQL · mercredi 2 décembre 2026 · lecture : 25 min · moteur : MariaDB (ton `docker-compose.yml` utilise `mariadb:latest`, version exacte non précisée)*

> **Rappel :** observations en **conteneur de laboratoire**. N'exécute pas de requêtes d'essai coûteuses ni de `SET optimizer_switch` sur une base de production.

## 1. Pourquoi ce mécanisme
Fiche du 11 novembre : tu as lu `Using where`, `Using index`, `Using temporary` dans la colonne `Extra`. Il en manque un : **`Using index condition`**. Il indique que le moteur teste une partie de ta condition **dans l'index**, avant d'aller chercher la ligne complète. Savoir le lire explique pourquoi un index à plusieurs colonnes aide **même quand la colonne filtrée n'est pas la première**.

## 2. Le mécanisme (source : documentation MariaDB, lue le 2026-12-02)
- **L'idée.** Avec un index, un accès se fait **en deux temps** : (1) on cherche dans l'index, (2) on lit la ligne dans la table. L'optimisation *Index Condition Pushdown* (ICP) vérifie, **dès l'accès à l'index**, la partie du `WHERE` qui ne porte que sur des colonnes de l'index (la *Pushed Index Condition*). Si elle n'est pas satisfaite, **la ligne complète n'est pas lue**.
- **Méthodes d'accès concernées** : `range`, `ref`, `eq_ref`, `ref_or_null`, et *Batched Key Access*. **Activée par défaut** ; désactivation : `SET optimizer_switch='index_condition_pushdown=off'`.
- **Le gain dépend de deux choses** : le nombre de lignes écartées par le filtre, et le coût de lecture de ces lignes (plus grand si elles sont sur disque, volumineuses ou contiennent des blobs).
- **Pourquoi surtout avec un index à plusieurs colonnes** : le premier composant sert à **l'accès** ; les suivants portent des colonnes que l'on **lit et sur lesquelles on teste des conditions**, sans toucher à la table.
- **Mesures de la page** (jeu de test DBT-3) : *cache froid* : de 5 minutes à 1 minute ; *cache chaud* : de 0,19 s à 0,07 s.
- **Compteurs de statut** : `Handler_icp_attempts` (conditions testées) et `Handler_icp_match` (conditions satisfaites). **La différence** `attempts − match` = nombre de lignes que le serveur **n'a pas eu à lire**.
- **Limites documentées** : un index sur **colonne virtuelle** ne permet pas l'ICP (déclarer la colonne générée en `STORED` le permet) ; l'ICP ne sert pas avec un **parcours d'index en ordre inverse** (cas `ORDER BY … DESC` traité par parcours inverse) ; pour les tables **partitionnées**, le support est ajouté en **MariaDB 11.5**.

## 3. Lecture du réel
Extrait authentique de la page :
```
EXPLAIN SELECT * FROM tbl WHERE key_col1 BETWEEN 10 AND 11 AND key_col2 LIKE '%foo%';
| id | select_type | table | type  | possible_keys | key      | key_len | ref  | rows | Extra                 |
|  1 | SIMPLE      | tbl   | range | key_col1      | key_col1 | 5       | NULL |    2 | Using index condition |
```
Lecture champ par champ : `type: range` = parcours d'une plage d'index (`BETWEEN 10 AND 11`) ; `key: key_col1` = index choisi ; `rows: 2` = estimation de lignes ; **`Extra: Using index condition`** = une partie du `WHERE` est testée dans l'index.
Deuxième extrait (jeu DBT-3, index `s_r (l_shipdate, l_receiptdate)`) : sans ICP, `type: range`, `key: s_r`, `rows: 152064`, `Extra: Using where` ; avec ICP : `Extra: Using index condition; Using where`. Lecture : le nombre de lignes **estimé** reste le même ; ce qui change, c'est **combien de lignes complètes sont réellement lues**. `Using where` reste présent : une partie de la condition est encore évaluée après la lecture de la ligne.

## 4. Ce qui casse, et le symptôme
- **Pas d'ICP quand tu l'attends** : colonne virtuelle indexée, ou parcours en ordre inverse (`DESC`) : `Using index condition` absent dans `EXPLAIN`.
- **`rows` identique avant/après** : ne conclus pas « sans effet » ; compare les compteurs `Handler_icp_*`.
- **Confusion avec `Using index`** : `Using index` = les **colonnes demandées** sont toutes dans l'index (la table n'est pas lue) ; `Using index condition` = une **condition** est testée dans l'index, la ligne est lue **si** elle passe.
- Dépendance à la version : comportement des tables partitionnées (11.5).

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| condition poussée dans l'index | pushed index condition | partie du `WHERE` testée dans l'index |
| index à plusieurs colonnes | multi-column (composite) index | l'ordre des colonnes compte |
| plage | range | `type: range` |
| accès par index | index access | cherche, puis lit la ligne |
| lecture de ligne complète | full record read | le coût que l'ICP évite |
| compteur de statut | status variable | `Handler_icp_attempts` |
| colonne virtuelle / stockée | virtual / stored (generated) column | stockée = indexable pour l'ICP |
| cache froid / chaud | cold / hot buffer pool | données hors / en mémoire |
| interrupteur de l'optimiseur | optimizer switch | |
| parcours inverse | backward scan | désactive l'ICP |
| couvrant | covering | ≠ ICP : toutes les colonnes demandées dans l'index |
| table partitionnée | partitioned table | |
Faux amis : « `Using index condition` » ≠ « `Using index` » ; « poussé » (pushdown) = déplacé vers l'index, pas « envoyé au client ».

## 6. Comment le dire juste
- **Collègue :** « Le plan montre `Using index condition` : le filtre sur la deuxième colonne est fait dans l'index, donc on évite de lire les lignes qui ne passent pas. »
- **Prestataire (EN) :** "Could you share the `EXPLAIN` and the values of `Handler_icp_attempts` and `Handler_icp_match` for this query, and confirm that `index_condition_pushdown` is on?"
- **Ticket (EN) :** "Slow query on a multi-column index. `EXPLAIN` shows `Using index condition; Using where`. Next: compare `Handler_icp_attempts − Handler_icp_match` to see how many full rows were avoided; check ORDER BY DESC and virtual-column indexes."

## 7. Exercice (conteneur MariaDB de laboratoire, 25 min)
Crée une table avec un index à deux colonnes `(a, b)` et quelques milliers de lignes (colonne `c` volumineuse, par exemple du texte). **Avant de lancer**, écris tes hypothèses : (1) pour `WHERE a BETWEEN … AND … AND b LIKE '%x%'`, quel `Extra` attends-tu ? (2) que donne `SET optimizer_switch='index_condition_pushdown=off'` ? (3) que valent `Handler_icp_attempts` et `Handler_icp_match` après la requête (`SHOW STATUS LIKE 'Handler_icp%'`) ? Relève aussi `SELECT VERSION();`.
<details><summary>Solution</summary>
D'après la documentation : (1) `Using index condition` (comme l'exemple `key_col1`/`key_col2`) ; (2) l'extra repasse à `Using where` (comme le premier extrait DBT-3) ; (3) `attempts` ≥ `match`, la différence étant le nombre de lignes non lues. **Je n'ai pas rejoué l'exercice** : note ton observation, y compris si elle diffère (version, jeu de données).
</details>

## 8. Révision espacée
Hier (heure du domaine) : 1) Quel contrôleur se synchronise sur une source externe ? 2) Quel port utilise NTP ? Il y a sept jours (25 nov, semi-jointure) : 3) Quelle forme de requête est une semi-jointure ?

## 9. Questions de contrôle
1. Que signifie `Using index condition` ? 2. Que mesure `Handler_icp_attempts − Handler_icp_match` ? 3. Citer une limite de l'ICP.
<details><summary>Réponses</summary>
1. Une partie du `WHERE` est testée dans l'index avant de lire la ligne. 2. Le nombre de lignes que le serveur n'a pas eu à lire. 3. Colonnes virtuelles indexées, parcours d'index en ordre inverse, tables partitionnées avant 11.5.
</details>

## 10. Sources (consultées le 2026-12-02)
- MariaDB, « Index Condition Pushdown » : https://mariadb.com/kb/en/index-condition-pushdown/ — principe, méthodes d'accès, `Extra`, compteurs, mesures, limites.
