# Synthèse de la semaine du 21 au 27 décembre 2026

*Dimanche : consolidation, pas de nouveau sujet. Lecture : 25 min, bloc d'anglais compris. **L'examen B2 écrit est dans huit jours (4 janvier 2027).***

## 1. Les fiches de la semaine, par thème

### Réseau et poste de travail
- [21 déc — MTU, fragmentation et bit DF](2026-12-21-reseau-mtu-fragmentation-et-bit-df.md) : DF = 1 interdit de fragmenter ; ICMP type 3 code 4 avec Next-Hop MTU ; trou noir quand l'ICMP est filtré.
- [26 déc — Lire les journaux Windows](2026-12-26-poste-lire-les-journaux-windows-get-winevent-wevtutil.md) : journal ≠ éditeur ; mode circulaire ; filtre côté journal (`-FilterHashtable`) ; ne pas vider un journal pour « repartir propre ».

### Active Directory et SQL
- [22 déc — Les cinq rôles FSMO](2026-12-22-active-directory-les-cinq-roles-fsmo.md) : multi-maître sauf cinq opérations ; RID, PDC emulator, infrastructure master.
- [23 déc — Le journal des requêtes lentes](2026-12-23-sql-le-journal-des-requetes-lentes.md) : désactivé par défaut, seuil de 10 s, `Rows_examined` contre `Rows_sent`, journal non chiffré.

### Sécurité de l'infrastructure et projet
- [24 déc — Veeam VSPC, KB4893](2026-12-24-securite-veeam-vspc-lire-un-avis-a-quatre-failles.md) : quatre failles, deux au KEV ; correctif d'août (build 9.3.0.35057), exploitation constatée en décembre.
- [25 déc — Quand la version n'est pas lisible](2026-12-25-projet-quand-la-version-n-est-pas-lisible.md) : un plancher (`engines`) n'est pas une version ; issue #51 sans réponse.

## 2. Fil rouge de la semaine
1. **Ce qui est déclaré n'est pas ce qui tourne.** Un `engines` minimal, un correctif « disponible » depuis août, un MTU « de 1500 » : à chaque fois, la bonne question est *qu'est-ce qui s'applique réellement sur ce chemin ou ce système ?*
2. **Un rôle unique, un point de défaillance connu.** FSMO (un seul maître par fonction), console de sauvegarde (une seule console qui concentre des identifiants), ICMP unique message qui sauve la découverte du MTU : on apprend où regarder en premier.
3. **Les traces qu'on détruit.** Vider un journal Windows pour « repartir propre », ne pas conserver les journaux d'un équipement avant mise à jour, laisser un journal circulaire écraser l'incident : dans les trois cas, exporter d'abord.
4. **Dire ce qu'on n'a pas lu.** Avis FortiGuard toujours illisible, avis Zyxel et Node.js non relus, aucune sortie réelle de `show running-config`, de capture ICMP ou d'événement détaillé : chaque fiche l'indique.

## 3. Mise en situation
Après une mise à jour, une application « marche en réseau local mais se fige en VPN sur les gros fichiers » ; un collègue veut vider les journaux Windows du poste « pour voir ce qui se passe ensuite ». Écris en quatre phrases ce que tu fais, dans l'ordre.
<details><summary>Une réponse possible</summary>
D'abord je refuse de vider : j'exporte les journaux concernés (`wevtutil epl`) pour conserver la trace. Ensuite je regarde si la panne dépend de la taille des paquets : un MTU réduit par le tunnel avec ICMP « fragmentation needed » filtré donne exactement « petits paquets OK, gros transferts bloqués ». Je vérifie dans le laboratoire (ou sur une copie) la taille à partir de laquelle ça casse, le bit DF et la présence de l'ICMP type 3 code 4. Enfin je note ce que je n'ai pas pu vérifier (MTU effectif du tunnel côté prestataire) et je le demande.
</details>

## 4. Anglais de la semaine (bloc du dimanche)

Examen B2 écrit le **4 janvier 2027**, dans **huit jours**. **Aucune copie ni réponse ne m'est parvenue depuis le début du plan** (tests blancs n°1, n°2 et n°3, rédaction de 120 à 150 mots demandée depuis le 6 décembre) : sans écrit de ta part, je ne peux ni corriger ni estimer ton niveau. **Je ne rédige pas de nouveau test blanc cette semaine** : mieux vaut un seul écrit réel, corrigé, que d'autres sujets sans réponse.

### 4.1 Quinze termes de la semaine
| English | Français | Exemple court |
|---|---|---|
| Don't Fragment (DF) bit | bit « ne pas fragmenter » | "the DF bit is set" |
| path MTU | MTU du chemin | |
| single master | maître unique | "single-master operations" |
| last writer wins | dernier écrivain gagnant | |
| slow query log | journal des requêtes lentes | "disabled by default" |
| threshold | seuil | "the default threshold is 10 seconds" |
| rows examined | lignes examinées | |
| sensitive information | informations sensibles | "may contain passwords" |
| build / fixed build | version (compilation) / version corrigée | "fixed from build 9.3.0.35057" |
| to rotate (credentials) | renouveler (des identifiants) | |
| lockfile | fichier de verrouillage | |
| floor / minimum | plancher / minimum | "a minimum, not the version in use" |
| to pin (a version) | épingler | |
| circular log | journal circulaire | "overwrites the oldest events" |
| to export | exporter | "export the log before clearing it" |
Pièges : *build* se dit « bild » ; *to rotate* a un sens de sécurité (renouveler) ; *log* (journal) ≠ *to log* (journaliser) ; *pin* ≠ *pen*.

### 4.2 Texte à trous (9 trous) : page MariaDB « Slow Query Log Overview », lue le 2026-12-23
Phrases **authentiques** de la page ; neuf mots ôtés.

> The slow query log is a (1)\_\_\_\_\_ of SQL queries that took a long time to perform. The log also provides the number of (2)\_\_\_\_\_ affected by slow queries. If your queries contain (3)\_\_\_\_\_, the slow query log can contain sensitive information, too. The slow query log is (4)\_\_\_\_\_ by default. By default, MariaDB won't log a query unless it takes (5)\_\_\_\_\_ than a certain amount of time. Queries that you find in the log are key queries to try to (6)\_\_\_\_\_, by constructing a more efficient query or by making better (7)\_\_\_\_\_ of indexes. Slow query logs written to table can be viewed by (8)\_\_\_\_\_ the slow_log table. The slow query log can create a lot of I/O, so it can be (9)\_\_\_\_\_ to throttle it in some cases.

<details><summary>Réponses</summary>
(1) record · (2) rows · (3) passwords · (4) disabled · (5) longer · (6) optimize · (7) use · (8) querying · (9) beneficial. Pièges : *a record **of*** ; *better **use** of indexes* ; *takes **longer than*** ; *viewed **by** querying* (préposition + -ing) ; *can be **beneficial** to throttle* (adjectif + to). Si ta réponse diffère mais reste correcte, note-la.
</details>

### 4.3 Consigne de rédaction (toujours en attente : la seule qui compte avant l'examen)
**120 à 150 mots** : « Explain to a colleague, in a ticket, why the administrative interface of a network appliance should not be reachable from the Internet. » Au moins cinq mots de 4.1 ou des semaines précédentes. **Envoie-la dans la conversation** : je la corrige tout de suite (instructions et contenu, ton, enchaînement des idées, lexique, grammaire). La partie B du test blanc n°3 (email au responsable, § 4.3 de la synthèse du 20 décembre) convient aussi.

### 4.4 Routine des huit derniers jours (20 minutes par jour)
Relire les fiches du jour en anglais (vocabulaire + « comment le dire juste »), refaire un texte à trous, **écrire cinq phrases** complètes avec les termes de la semaine, chronométrer un écrit de 150 mots **une fois** avant l'examen.

## 5. Mise à jour du plan (28 décembre au 3 janvier)
- **Lundi 28 — réseau.** **Mardi 29 — Active Directory.** **Mercredi 30 — SQL.** **Jeudi 31 — sécurité de l'infrastructure.** **Vendredi 1ᵉʳ janvier — projet** (fiche courte). **Samedi 2 — poste de travail.** **Dimanche 3 — synthèse + dernière révision d'anglais** (veille de l'examen).
- **À vérifier si ce n'est pas fait :** Veeam VSPC (build 9.3.0.35057), Cisco ASA/FTD CVE-2026-131524, vCenter CVE-2026-123903, FortiWeb CVE-2026-142383, Zyxel CVE-2022-0342, Palo Alto PAN-OS CVE-2026-0342 (correctifs disponibles), Fortinet FortiManager/FortiAnalyzer CVE-2026-147577 (avis illisible depuis cette session), Mitel MiCollab (hors liste) ; **issue #51** : version de Node en production à lire chez l'hébergeur.
- **Calibrages AD et SQL :** toujours en attente ; aucune réponse reçue.
- **PR #54 (ATLAS, Next 16.4.6) :** toujours ouverte, redondante avec `main` ; décision de fermeture : à toi. **Issues #48, #49, #51 :** ouvertes (#48 sans commentaire).
- **Fenêtre glissante de 10 jours :** appliquée chaque jour depuis le 15 décembre.
- **Point « Métier » mensuel :** différé depuis le 7 décembre faute de source lisible.

## 6. Sources
Fiches liées (sources dans chacune). Consultés le 2026-12-27 : catalogue CISA KEV (`catalogVersion` 2026.12.23, 1867 entrées, **inchangé depuis le 23 décembre**) ; MariaDB, « Slow Query Log Overview » (lu le 2026-12-23) : https://mariadb.com/kb/en/slow-query-log-overview/ ; état de `main` via `git log` sur `origin/main` (seulement le robot des signatures depuis le 18 décembre) ; issues ouvertes via `gh api repos/maltid2/plateforme-/issues`.
