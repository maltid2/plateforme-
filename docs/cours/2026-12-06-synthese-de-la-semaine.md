# Synthèse de la semaine du 30 novembre au 6 décembre 2026

*Dimanche : consolidation, pas de nouveau sujet. Lecture : 25 min, bloc d'anglais compris.*

## 1. Les fiches de la semaine, par thème

### Réseau et poste de travail
- [30 nov — DHCP, de la découverte au renouvellement](2026-11-30-dhcp-de-la-decouverte-a-l-adresse-et-au-renouvellement.md) : DISCOVER, OFFER, REQUEST, ACK ; T1 = 0,5 et T2 = 0,875 de la durée du bail ; DECLINE si l'adresse est déjà prise.
- [5 déc — Poste pas à jour : source des mises à jour et journaux](2026-12-05-poste-pas-a-jour-d-ou-vient-la-mise-a-jour-et-quel-journal-lire.md) : Windows Update en ligne ou WSUS ; proxy système (WinHTTP) ; journaux ETL et `CBS.log`.

### Active Directory et SQL
- [1er déc — D'où vient l'heure du domaine](2026-12-01-active-directory-d-ou-vient-l-heure-du-domaine.md) : hiérarchie W32Time ; le PDC emulator de la racine suit une source externe ; NTP sur UDP 123.
- [2 déc — Index Condition Pushdown](2026-12-02-sql-index-condition-pushdown.md) : `Using index condition` ; `Handler_icp_attempts − Handler_icp_match` = lignes non lues.

### Sécurité de l'infrastructure et projet
- [3 déc — Lire une entrée du catalogue KEV](2026-12-03-securite-lire-une-entree-du-catalogue-kev.md) : champs, échéances (3 ou 14 jours depuis octobre), ce que le catalogue ne dit pas.
- [4 déc — PR ouverte déjà dans `main`](2026-12-04-pr-ouverte-deja-dans-main-merge-base-et-fusion-a-blanc.md) : base commune, fusion à blanc, PR #54 redondante.

## 2. Fil rouge de la semaine
1. **Une source, et une hiérarchie.** L'heure vient du PDC emulator racine, l'adresse d'un serveur DHCP, la mise à jour de Windows Update ou de WSUS. Quand ça échoue, la question est : *qui est la source de ce poste, et la source est-elle elle-même juste ?*
2. **Comparer le contenu, pas l'étiquette.** Deux PR « Next 16.4.6 » ne se valent pas si l'arbre diffère ; deux requêtes « équivalentes » n'ont pas le même plan ; un catalogue d'exploitation ne dit pas ta version.
3. **Dire ce qu'on n'a pas lu.** Directive BOD 26-04 illisible, avis GHSA inaccessible, avis Microsoft APIM non lu : chaque fiche l'indique.

## 3. Mise en situation
Un portable de bureau n'applique pas la mise à jour du mois et, la semaine précédente, un utilisateur s'est plaint d'erreurs d'authentification Kerberos sur ce même poste. Écris en quatre phrases l'ordre de tes vérifications.
<details><summary>Une réponse possible</summary>
D'abord l'heure : écart avec le contrôleur (source de temps du poste, `w32tm /query /source`, UDP 123), car plus de cinq minutes casse Kerberos. Ensuite la source des mises à jour : Windows Update ou WSUS (clé `UseWUServer`), et si la mise à jour est approuvée côté WSUS. Puis le proxy système (WinHTTP) et les services Update Orchestrator et Windows Update. Enfin les journaux : `UpdateSessionOrchestration.etl`, puis `CBS.log` si l'installation échoue.
</details>

## 4. Anglais de la semaine (bloc du dimanche)

Examen B2 écrit le **4 janvier 2027**, dans environ **quatre semaines**. **Aucune copie ni réponse au test blanc n°2 ne m'est parvenue** : sans écrit de ta part, je ne peux ni corriger ni estimer ton niveau. Le test blanc n°3 (conditions réelles) est prévu le **20 décembre**.

### 4.1 Quinze termes de la semaine
| English | Français | Exemple court |
|---|---|---|
| lease | bail (d'adresse) | "the lease duration" |
| to renew / to rebind | renouveler / se relier | "the client enters the RENEWING state" |
| to broadcast | diffuser | "the client broadcasts a DHCPDISCOVER" |
| relay agent | relais | |
| time source | source de temps | "synchronize from the domain hierarchy" |
| stratum | strate | |
| clock skew | écart d'horloge | |
| pushed index condition | condition poussée dans l'index | |
| to filter out | écarter | "records filtered out" |
| due date | échéance | "due date set by CISA" |
| required action | action requise | |
| to supersede | remplacer / rendre obsolète | "superseded by an earlier commit" |
| merge base | base commune | |
| dry run | essai à blanc | |
| to approve (an update) | approuver | "the update is not approved" |
Pièges : *to supersede* s'écrit avec **-sede** ; *lease* se prononce « lis » ; *due* ≠ *dew*.

### 4.2 Texte à trous (9 trous) : page MariaDB « Index Condition Pushdown », lue le 2026-12-02
Phrases **authentiques** de la page ; neuf mots ôtés.

> Index Condition Pushdown is an (1)\_\_\_\_\_ that is applied for access (2)\_\_\_\_\_ that access table data through indexes. The idea is to (3)\_\_\_\_\_ part of the WHERE condition that refers to index fields as soon as we've accessed the index. If the Pushed Index Condition is not (4)\_\_\_\_\_, we won't need to read the whole table (5)\_\_\_\_\_.
> Index Condition Pushdown is on by (6)\_\_\_\_\_. To disable it, set its optimizer_switch flag. When Index Condition Pushdown is used, EXPLAIN will (7)\_\_\_\_\_ "Using index condition". How much speed will be gained (8)\_\_\_\_\_ on how many records will be filtered (9)\_\_\_\_\_.

<details><summary>Réponses</summary>
(1) optimization · (2) methods · (3) check · (4) satisfied · (5) record · (6) default · (7) show · (8) depends · (9) out. Pièges : *depends **on*** ; *filtered **out*** (verbe à particule) ; *by default* ; *is not satisfied* (voix passive). Si ta réponse diffère mais reste correcte, note-la.
</details>

### 4.3 Consigne de rédaction (toujours en attente)
**120 à 150 mots** : « Explain to a colleague, in a ticket, why the administrative interface of a network appliance should not be reachable from the Internet. » Au moins cinq mots de 4.1. **Envoie-la dans la conversation.** Si tu préfères, envoie d'abord le **test blanc n°2** du 29 novembre (§4.3 de la synthèse du 29 novembre) : l'un ou l'autre me suffit pour commencer.

### 4.4 Calendrier
**20 décembre :** test blanc n°3. **4 janvier 2027 :** examen. Si le temps manque, dis-le-moi : je réduis le plan plutôt que de laisser le calendrier glisser sans trace.

## 5. Mise à jour du plan (7 au 13 décembre)
- **Lundi 7 — réseau :** sujet à confirmer (802.1X, ou pare-feu à états, selon ce qui est lisible). **Point mensuel « Métier » du premier lundi** : si je trouve des sources lisibles.
- **Mardi 8 — Active Directory.** C'est le **Patch Tuesday** (2ᵉ mardi) : je regarde ce qui est lisible côté Microsoft et je n'invente rien.
- **Mercredi 9 — SQL :** index couvrants (`Using index`) ou plan d'une jointure sur sous-requête.
- **Jeudi 10 — sécurité de l'infrastructure :** avis marquant de la semaine **si** l'avis de l'éditeur est lisible.
- **Vendredi 11 — projet.** **Samedi 12 — poste de travail.** **Dimanche 13 — synthèse.**
- **À vérifier si ce n'est pas fait :** vCenter CVE-2026-123890 et Cisco Expressway CVE-2026-76466 (échéance du 23 novembre passée) ; **Azure API Management « Classic » CVE-2026-139934** (échéance CISA du **7 décembre**, voir `veille.md`).
- **Calibrages AD et SQL :** toujours en attente ; aucune réponse reçue.
- **Fenêtre glissante de 10 jours sur `veille.md` :** non appliquée, en attente de ta confirmation écrite ici.
- **PR #54 (ATLAS, Next 16.4.6) :** toujours ouverte, redondante avec `main` ; décision de fermeture : à toi.

## 6. Sources
Fiches liées (sources dans chacune). Consultés le 2026-12-06 : catalogue CISA KEV (`catalogVersion` 2026.12.04, 1814 entrées, **inchangé depuis le 5 décembre**) ; MariaDB, « Index Condition Pushdown » (lu le 2026-12-02) : https://mariadb.com/kb/en/index-condition-pushdown/ ; état des PR via `gh api repos/maltid2/plateforme-/pulls`.
