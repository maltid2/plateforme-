# Fiche — Le journal des requêtes lentes : ce qu'il enregistre, ce qu'il ne dit pas, et ce qu'il peut exposer

*Piste : SQL · mercredi 23 décembre 2026 · lecture : 25 min · moteur : MariaDB (ton `docker-compose.yml` utilise `mariadb:latest`, version exacte non précisée)*

> **Rappel :** active et lis ce journal dans un **conteneur de laboratoire**. Sur une base de production, le modifier (activer, changer le seuil) est une action d'administration à valider ; **le fichier peut contenir des mots de passe** (voir § 2).

## 1. Pourquoi ce mécanisme
Un utilisateur dit « l'application est lente ». `EXPLAIN` et `ANALYZE` (fiches des 9 et 16 déc.) t'aident **quand tu connais déjà la requête**. Le journal des requêtes lentes répond à la question d'avant : **quelles requêtes** ont été lentes, quand, et combien de lignes elles ont examinées.

## 2. Le mécanisme (source : documentation MariaDB, « Slow Query Log Overview », lue le 2026-12-23)
- **Définition :** « a record of SQL queries that took a long time to perform. The log also provides the number of rows affected by slow queries. »
- **Désactivé par défaut.** Activation : variable `slow_query_log` à 1 (renommée `log_slow_query` à partir de MariaDB 10.11). `SET GLOBAL slow_query_log = 1` agit tout de suite mais **seulement jusqu'au redémarrage** ; pour durer, il faut l'option dans un fichier de configuration. Vérification : `SHOW GLOBAL VARIABLES LIKE 'slow_query_log%'`.
- **Où ça s'écrit :** par défaut dans un fichier `${hostname}-slow.log` dans le répertoire de données (`datadir`) ; nom réglable (`slow_query_log_file`, renommée `log_slow_query_file` depuis la 10.11) ; ou dans la **table** `mysql.slow_log` en réglant `log_output` à `TABLE`.
- **Le seuil :** `long_query_time` (renommée `log_slow_query_time` depuis la 10.11), en secondes avec millisecondes possibles ; **valeur par défaut : 10**. Donc, par défaut, une requête qui prend 9 s n'apparaît **pas**.
- **Requêtes sans index :** `log_queries_not_using_indexes` = 1 (ou `not_using_index` dans `log_slow_filter`) **journalise ces requêtes quel que soit leur temps** ; la page conseille de la combiner avec `min_examined_row_limit` (`log_slow_min_examined_row_limit` depuis la 10.11) pour ne garder que celles qui examinent beaucoup de lignes, car « a significant number of queries can run quickly even without indexes ».
- **Autres réglages cités :** `log_slow_filter` (limiter ce qu'on journalise) ; `log_slow_rate_limit` (n'en journaliser qu'une fraction : le journal « can create a lot of I/O ») ; `log_slow_verbosity` (détail) ; `log_slow_admin_statements` (par défaut, les instructions d'administration comme `ALTER TABLE`, `ANALYZE TABLE`, `CREATE INDEX`, `OPTIMIZE TABLE` sont journalisées) ; `log_slow_disabled_statements`.
- **Lire le journal :** n'importe quel éditeur de texte, ou l'outil **`mariadb-dumpslow`** qui résume ; ou `SELECT` sur `slow_log` pour la table. Les requêtes trouvées sont « key queries to try to optimize by constructing a more efficient query or by making better use of indexes ».
- **Lien avec `ANALYZE` (16 déc.) :** `r_rows` et `r_filtered` figurent aussi dans l'`EXPLAIN` écrit dans le journal des requêtes lentes (fonction « EXPLAIN in the slow query log »).
- **Sécurité :** « If your queries contain passwords, the slow query log can contain sensitive information, too. » MariaDB chiffre nativement les journaux binaires et les fichiers de données, mais **pas** le journal des requêtes lentes ni le journal général ; la page conseille la journalisation en **tables internes** (avec chiffrement des données au repos) ou le chiffrement du système de fichiers.

## 3. Lecture du réel
La page donne le **format** d'un enregistrement (gabarit, pas un exemple réel) :
```
# User@Host: {User}[{User}] @ {Host} [{IP}]
# Thread_id: {ID}  Schema: {DB}  QC_hit: {No/Yes}
# Query_time: {Float}  Lock_time: {Float} ...  Rows_sent  Rows_examined
<instruction SQL, éventuellement sur plusieurs lignes>
```
Lecture : **ligne 1** : l'utilisateur, la machine et l'IP du client (« qui » a lancé la requête) ; **ligne 2** : l'identifiant du fil (`Thread_id`), la base (`Schema`), et si la requête a été servie par le cache de requêtes (`QC_hit`) ; **ligne 3** : `Query_time` (durée), `Lock_time` (temps passé à attendre des verrous), `Rows_sent` (lignes renvoyées) et **`Rows_examined`** (lignes lues) ; puis le **texte SQL**. Un enregistrement commence par la chaîne `# User@Host:` et se termine à l'enregistrement suivant ou à la fin du fichier.
**Comment lire** : un grand écart entre `Rows_examined` (beaucoup) et `Rows_sent` (peu) signale une lecture inutile : candidat à un index ; un `Lock_time` élevé oriente vers l'attente de verrous (fiche du 18 nov.) plutôt que vers la requête elle-même. *(Ces deux lectures sont des interprétations courantes du format, non des phrases de la page.)*
Je n'ai pas d'enregistrement réel à te montrer : à produire dans ton laboratoire.

## 4. Ce qui casse, et le symptôme
- **« Le journal est vide »** : désactivé par défaut ; ou seuil à 10 s (défaut) alors que les requêtes durent 2 s ; ou activé avec `SET GLOBAL` puis **perdu au redémarrage**.
- **Le journal grossit sans fin** : `log_queries_not_using_indexes` sans limite de lignes examinées, ou seuil très bas ; piste : `min_examined_row_limit`, `log_slow_rate_limit`, rotation (`logrotate`, page citée).
- **Fuite d'informations** : mots de passe dans le texte des requêtes, journal non chiffré, droits de lecture trop larges sur le fichier.
- **Rien d'anormal dans le journal alors que « c'est lent »** : la lenteur peut venir d'autre chose (application, réseau) : chaque requête rapide ne s'y voit pas.
- **Remonter du symptôme à la cause :** activer en labo avec un seuil bas → repérer les enregistrements → comparer `Rows_examined` et `Rows_sent` → `EXPLAIN`/`ANALYZE` de la requête → index ou réécriture.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| journal des requêtes lentes | slow query log | requêtes dépassant un seuil |
| seuil | threshold (`long_query_time`) | par défaut **10 s** |
| lignes examinées / envoyées | rows examined / rows sent | lues / renvoyées |
| temps d'attente de verrou | lock time | attente, pas calcul |
| requête sans index | query not using indexes | journalisée quel que soit son temps (option) |
| limite de lignes minimale | min examined row limit | filtre le bruit |
| limitation du débit de journalisation | log rate limit | n'en garde qu'une fraction |
| verbosité | verbosity | niveau de détail |
| destination de sortie | log output (FILE / TABLE) | fichier ou table `slow_log` |
| rotation des journaux | log rotation | `logrotate` |
| outil de synthèse | `mariadb-dumpslow` | résume le journal |
| instruction d'administration | administrative statement | `ALTER`, `ANALYZE TABLE`… journalisées par défaut |
| donnée sensible | sensitive data | mots de passe dans les requêtes |
| répertoire de données | data directory (`datadir`) | emplacement par défaut du fichier |
Faux amis : « lente » (> seuil) ≠ « mal écrite » ; `Query_time` ≠ `Lock_time` ; `slow_query_log` (activer) ≠ `long_query_time` (seuil) ; « renommée depuis la 10.11 » : les noms changent selon ta version.

## 6. Comment le dire juste
- **Collègue :** « Le journal des requêtes lentes est coupé par défaut et le seuil est à dix secondes : on n'a rien parce qu'on ne regarde pas assez bas. En labo, je le descends à une seconde. »
- **Prestataire (EN) :** "Could you enable the slow query log on a test copy with `long_query_time` set to 1 second and send us the entries with the highest `Rows_examined`? Please make sure the log file is not world-readable, since queries may contain passwords."
- **Ticket (EN) :** "Slow application page. Slow query log is disabled by default; threshold 10 s. Plan: enable on test copy, threshold 1 s, `min_examined_row_limit` to filter noise; compare `Rows_examined` vs `Rows_sent`; then `EXPLAIN`/`ANALYZE` the top queries. Note: log is not encrypted; store it securely."

## 7. Exercice (conteneur MariaDB de laboratoire, 25 min)
Table de quelques dizaines de milliers de lignes, sans index sur la colonne filtrée. **Avant de lancer**, prédis : (1) l'enregistrement apparaît-il avec le seuil par défaut (10 s) ? (2) avec `long_query_time = 0.01` et `log_queries_not_using_indexes = 1` ? (3) que vaudra `Rows_examined` par rapport à `Rows_sent` ? Note `SELECT VERSION();`, active les réglages avec `SET GLOBAL` (provisoire, jusqu'au redémarrage), lance la requête, lis le fichier (`SHOW GLOBAL VARIABLES LIKE 'slow_query_log%'` donne son chemin). **Remets les valeurs d'origine.**
<details><summary>Solution</summary>
(1) Non, si la requête dure moins de 10 s (seuil par défaut). (2) Oui : la requête sans index est journalisée même rapide, d'après la page (si elle dépasse éventuellement `min_examined_row_limit`). (3) `Rows_examined` proche du nombre total de lignes de la table (parcours complet), `Rows_sent` bien plus petit : **c'est l'attendu pour un parcours complet, non rejoué** ; note ton résultat et la version (les noms de variables changent à partir de la 10.11).
</details>

## 8. Révision espacée
Hier (rôles FSMO) : 1) Quels rôles FSMO sont uniques par forêt ? 2) Pourquoi le PDC emulator reçoit-il en priorité les changements de mot de passe ? Il y a sept jours (16 déc., `ANALYZE`) : 3) Que signifient `r_rows` et `r_filtered` ?

## 9. Questions de contrôle
1. Quelle est la valeur par défaut de `long_query_time` et que veut-elle dire ? 2. Pourquoi le journal des requêtes lentes peut-il être sensible ? 3. Que compare-t-on entre `Rows_examined` et `Rows_sent` ?
<details><summary>Réponses</summary>
1. 10 secondes : une requête plus rapide n'est pas journalisée (sauf option comme `log_queries_not_using_indexes`). 2. Les requêtes peuvent contenir des mots de passe, et le journal n'est pas chiffré nativement. 3. Les lignes lues et les lignes renvoyées : un grand écart signale une lecture inutile (interprétation courante).
</details>

## 10. Sources (consultées le 2026-12-23)
- MariaDB, « Slow Query Log Overview » : https://mariadb.com/kb/en/slow-query-log-overview/ — activation, seuil, options, format d'enregistrement, avertissements de sécurité.
- Non relues aujourd'hui : « log_slow_verbosity », « EXPLAIN in the Slow Query Log », « mariadb-dumpslow ».
