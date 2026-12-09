# Fiche — Index couvrant et `Using index` : répondre à la requête sans jamais lire la table

*Piste : SQL · mercredi 9 décembre 2026 · lecture : 25 min · moteur : MariaDB (ton `docker-compose.yml` utilise `mariadb:latest`, version exacte non précisée)*

> **Rappel :** observations en **conteneur de laboratoire**. Ne crée pas d'index d'essai sur une base de production : un index ralentit les écritures et occupe de l'espace.

## 1. Pourquoi ce mécanisme
Le 2 décembre : `Using index condition` = une **condition** testée dans l'index, la ligne est lue si elle passe. Aujourd'hui son cousin, **`Using index`** : ici, **aucune ligne n'est lue** car l'index contient déjà toutes les colonnes demandées. Les deux noms se ressemblent, les deux signifient des choses différentes ; les confondre fait mal lire un `EXPLAIN` en ticket ou en entretien.

## 2. Le mécanisme (sources : documentation MariaDB, lue le 2026-12-09)
- **Définition (page « Building the best index for a given SELECT »)** : « A "Covering" index is an index that contains all the columns in the SELECT. It is special in that the SELECT can be completed by looking only at the INDEX BTree. »
- **Ce que dit `EXPLAIN` (page `EXPLAIN`)** : `Using index` = « Only the index is used to retrieve the needed information from the table. There is no need to perform an extra seek to retrieve the actual record. »
- **Cas à part, InnoDB** : « Since InnoDB's PRIMARY KEY is clustered with the data, "covering" is of no benefit when considering at the PRIMARY KEY. » (la clé primaire contient déjà la ligne).
- **Mini-recette de la page** : (1) prendre les colonnes selon l'algorithme de la page (égalités du `WHERE` d'abord, puis une plage, puis `GROUP BY`/`ORDER BY`) ; (2) **ajouter à la fin** les autres colonnes du `SELECT`, dans n'importe quel ordre.
- **Exemples de la page** : `SELECT x FROM t WHERE y = 5` ⇒ `INDEX(y,x)` (l'algorithme seul disait `INDEX(y)`) ; `SELECT x,z FROM t WHERE y = 5 AND q = 7` ⇒ `INDEX(y,q,x,z)`.
- **Le gain** : « The speedup you get might be minor, or it might be spectacular; it is hard to predict. »
- **Limites citées par la page** : ne pas dépasser environ **5 colonnes** par index (règle empirique) ; les **index de préfixe ne peuvent pas couvrir** ; limite de largeur d'index (~3 Ko) donc « covering may not be possible » ; un `INDEX(a,b)` rend `INDEX(a)` redondant ; une colonne souvent modifiée dans l'index = plus de travail à chaque `UPDATE`.

## 3. Lecture du réel
Pas d'extrait inventé : je n'ai **pas** de sortie `EXPLAIN` réelle de cette page pour un index couvrant. Ce que la documentation permet de lire :
- Ta fiche du 11 novembre contient un `EXPLAIN` d'exemple avec `type: index`, `key: idx_client`, `Extra: Using index` : lecture = **parcours complet de l'index** (pas de la table), les colonnes demandées y sont toutes.
- Attention au piège : `type: index` (parcours de tout l'index) **n'est pas** « rapide » en soi ; `Using index` dit seulement qu'on **évite la table**. Un `ref`/`range` + `Using index` est le cas le plus favorable.
- `Using index condition` (2 déc.) ≠ `Using index` : la première **peut lire la ligne**, la seconde **jamais**.

## 4. Ce qui casse, et le symptôme
- **Requête en `SELECT *`** : un index couvrant devient quasi impossible (toutes les colonnes) ; symptôme : pas de `Using index` malgré un bon index.
- **Une colonne ajoutée plus tard au `SELECT`** : l'index ne couvre plus, `Using index` disparaît, la requête ralentit sans avoir changé « de forme ».
- **Index de préfixe** (`INDEX(col(10))`) dans l'index : ne couvre pas.
- **Index trop large** : plus de mémoire, `INSERT`/`UPDATE` plus lents.
- **Confusion** `type: index` ↔ `Using index`.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| index couvrant | covering index | contient toutes les colonnes du `SELECT` |
| parcours d'index seul | index-only scan | pas de lecture de la table |
| index composite | composite (multi-column) index | l'ordre des colonnes compte |
| index de préfixe | prefix index | ne peut pas couvrir |
| clé primaire en grappe | clustered primary key | InnoDB : la ligne est dans la PK |
| lecture de ligne | row lookup / seek | ce que `Using index` évite |
| redondant | redundant | `(a)` inutile si `(a,b)` existe |
| faible cardinalité | low cardinality | peu de valeurs distinctes : index peu utile |
| largeur d'index | index width | limite ~3 Ko |
| coût en écriture | write overhead | chaque `UPDATE` touche l'index |
| plan d'exécution | execution plan | sortie d'`EXPLAIN` |
Faux amis : « `Using index` » ≠ « `Using index condition` » ≠ « `type: index` » ; « couvrir » = *cover*, pas *hide*.

## 6. Comment le dire juste
- **Collègue :** « Le plan est en `Using index` : l'index couvre la requête, la table n'est même pas lue. Si on ajoute une colonne au `SELECT`, on perd ça. »
- **Prestataire (EN) :** "Is there a covering index for this query? Could you share the `EXPLAIN` output and the exact `SELECT` column list?"
- **Ticket (EN) :** "Query reads the table for every row. Proposal: extend the index to `(y, q, x, z)` so it covers the SELECT; check write overhead and index width before applying."

## 7. Exercice (conteneur MariaDB de laboratoire, 25 min)
Table `t(y INT, q INT, x INT, z INT, texte VARCHAR(255))` avec quelques milliers de lignes, index `(y,q)`. **Avant de lancer**, prédis l'`Extra` de : (1) `SELECT x,z FROM t WHERE y=5 AND q=7` ; (2) la même avec `SELECT *`. Crée ensuite `INDEX(y,q,x,z)` et reprédis (1) et (2). Note aussi si `EXPLAIN` change de `key`.
<details><summary>Solution</summary>
D'après la documentation : avec `(y,q)` seul, (1) lit la table ; avec `(y,q,x,z)`, (1) doit afficher `Using index` ; (2) `SELECT *` ne peut pas être couvert (`texte` absent de l'index). **Je n'ai pas rejoué l'exercice** : note ton observation, y compris si elle diffère (version, statistiques, choix de l'optimiseur).
</details>

## 8. Révision espacée
Hier (Patch Tuesday, MSRC) : 1) Que signifie `Exploited:Yes` dans le fichier CVRF ? Il y a sept jours (2 déc., ICP) : 2) Que mesure `Handler_icp_attempts − Handler_icp_match` ?

## 9. Questions de contrôle
1. Définis un index couvrant. 2. Pourquoi le couvrant n'apporte-t-il rien sur la clé primaire InnoDB ? 3. Donne deux raisons pour lesquelles `Using index` peut disparaître.
<details><summary>Réponses</summary>
1. Un index contenant toutes les colonnes du `SELECT`, la requête se termine en lisant seulement l'arbre de l'index. 2. La PK InnoDB est en grappe avec les données. 3. `SELECT *` ou colonne ajoutée ; index de préfixe ; index trop large.
</details>

## 10. Sources (consultées le 2026-12-09)
- MariaDB, « Building the best index for a given SELECT » : https://mariadb.com/kb/en/building-the-best-index-for-a-given-select/ — définition, recette, limites.
- MariaDB, « EXPLAIN » : https://mariadb.com/kb/en/explain/ — valeur `Using index`.
- Fiche interne du 2026-11-11 (colonne `Extra`) et du 2026-12-02 (ICP).
