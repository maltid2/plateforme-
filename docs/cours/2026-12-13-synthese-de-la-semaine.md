# Synthèse de la semaine du 7 au 13 décembre 2026

*Dimanche : consolidation, pas de nouveau sujet. Lecture : 25 min, bloc d'anglais compris.*

## 1. Les fiches de la semaine, par thème

### Réseau et poste de travail
- [7 déc — 802.1X : qui parle à qui](2026-12-07-802-1x-qui-parle-a-qui-et-ce-que-le-commutateur-ne-comprend-pas.md) : supplicant, authentificateur, serveur d'authentification ; le commutateur relaie EAP sans le comprendre ; VLAN attribué par RADIUS.
- [12 déc — Lecteur réseau absent : portée, filtrage, contexte de la stratégie de groupe](2026-12-12-poste-lecteur-reseau-absent-portee-filtrage-et-contexte.md) : portée lue dans le nom unique, droits Lire + Appliquer, ciblage de l'élément, contexte SYSTEM ou utilisateur.

### Active Directory, Windows et SQL
- [8 déc — Patch Tuesday : lire la publication MSRC et l'alerte Exchange](2026-12-08-patch-tuesday-lire-la-publication-msrc-et-l-alerte-exchange.md) : fichier CVRF, `Exploited:Yes`, Exchange CVE-2026-145693.
- [9 déc — Index couvrant et `Using index`](2026-12-09-sql-index-couvrant-using-index.md) : la requête se termine dans l'index ; pas d'effet sur la clé primaire InnoDB ; les index de préfixe ne couvrent pas.

### Sécurité de l'infrastructure et projet
- [10 déc — Cisco Secure Email Gateway CVE-2026-131530](2026-12-10-securite-cisco-secure-email-gateway-chaine-de-faiblesses.md) : score 6,5 mais impact « Critical » (chaîne de faiblesses) ; version du **moteur** Anti-Spam ; « aucun indicateur » ≠ « pas compromis ».
- [11 déc — Lire le commit quotidien d'un robot](2026-12-11-projet-lire-le-commit-quotidien-d-un-robot.md) : la date écrite dans le fichier généré rend le diff jamais vide ; lire le diff, pas le titre.

## 2. Fil rouge de la semaine
1. **Ce que l'étiquette ne dit pas.** « Mise à jour quotidienne » (6 commits sur 7 ne changent que la date), « score Medium » (impact Critical), « GPO appliquée » (l'élément ne l'est pas), `Using index` ≠ `Using index condition` ≠ `type: index`. Dans chaque cas, la bonne question est : *qu'est-ce qui a réellement changé, ou qui est réellement concerné ?*
2. **Une chaîne, pas un maillon.** Cisco ESA (faiblesses combinées jusqu'à root), 802.1X (plusieurs acteurs), GPO (liaison → filtre → extension → contexte). On diagnostique en suivant la chaîne dans l'ordre.
3. **Exploitation active, échéance courte.** Cette semaine, quatre avis d'éditeurs de ta liste étaient dans le catalogue CISA (Exchange, Cisco ESA, Palo Alto PAN-OS, Fortinet FortiManager/FortiAnalyzer), plus IIS. Le réflexe : version, exposition, traces.
4. **Dire ce qu'on n'a pas lu.** Avis FortiGuard illisible, avis GitHub de Vite refusé, correctifs Microsoft IIS et .NET non lus, aucune sortie `gpresult` authentique : chaque fiche l'indique.

## 3. Mise en situation
Un collègue te dit : « Le robot a commité aujourd'hui, donc de nouvelles signatures sont arrivées. » Et un autre : « L'avis Cisco est à 6,5, c'est pour le mois prochain. » Écris en quatre phrases comment tu vérifies chaque affirmation.
<details><summary>Une réponse possible</summary>
Robot : j'ouvre le diff du commit ; si seule la ligne `_generatedAt` change, il n'y a pas de nouvelle signature (cas de 6 commits sur 7 cette semaine). Cisco : je lis l'avis en entier, pas le score ; il déclare une exploitation active, un impact « Critical » pour la chaîne, aucun contournement, et la version à atteindre est celle du moteur Anti-Spam (3.13.3-118). Je regarde aussi l'échéance KEV (12 décembre). Donc ce n'est pas pour le mois prochain : version du moteur, journaux `System Security`, flux sortants.
</details>

## 4. Anglais de la semaine (bloc du dimanche)

Examen B2 écrit le **4 janvier 2027**, dans **trois semaines**. **Aucune copie ni réponse au test blanc n°2 ne m'est parvenue** : sans écrit de ta part, je ne peux ni corriger ni estimer ton niveau. Le test blanc n°3 (conditions réelles) est prévu **demain en huit, le 20 décembre**.

### 4.1 Quinze termes de la semaine
| English | Français | Exemple court |
|---|---|---|
| covering index | index couvrant | "a covering index avoids reading the table" |
| prefix index | index de préfixe | "prefix indexes cannot cover" |
| scope | portée | "the scope of the policy" |
| to link | lier / rattacher | "link a GPO to an OU" |
| targeting | ciblage | "item-level targeting" |
| security context | contexte de sécurité | |
| workaround | contournement | "no workaround is available" |
| chain (of weaknesses) | chaîne (de faiblesses) | |
| indicator of compromise | indicateur de compromission | |
| to exploit / exploitation | exploiter / exploitation | "active exploitation" |
| to patch | corriger (appliquer un correctif) | "patch before the due date" |
| fixed release | version corrigée | "update to a fixed release" |
| to supplicate? → *supplicant* | supplicant (client 802.1X) | "the supplicant sends its identity" |
| noise | bruit | "commits that are just noise" |
| to refresh | actualiser | "the policy refreshes periodically" |
Pièges : *to patch* n'est pas *to fix* (un correctif, pas n'importe quelle réparation) ; *scope* se prononce « skoup » ; *supplicant* ne vient pas de *supply*.

### 4.2 Texte à trous (9 trous) : page MariaDB « Building the best index for a given SELECT », lue le 2026-12-09
Phrases **authentiques** de la page ; neuf mots ôtés.

> A "Covering" index is an (1)\_\_\_\_\_ that contains all the columns in the SELECT. It is special in that the SELECT can be completed by (2)\_\_\_\_\_ only at the INDEX BTree. Prefix indexes cannot 'cover', so don't use them (3)\_\_\_\_\_ in a 'covering' index. The speedup you get might be (4)\_\_\_\_\_, or it might be spectacular; it is (5)\_\_\_\_\_ to predict. It is not (6)\_\_\_\_\_ to build an index with lots of columns. There are (7)\_\_\_\_\_ (3KB?) on how 'wide' an index can be, so "covering" may not be (8)\_\_\_\_\_. INDEX(a,b) can find anything that INDEX(a) could (9)\_\_\_\_\_.

<details><summary>Réponses</summary>
(1) index · (2) looking · (3) anywhere · (4) minor · (5) hard · (6) wise · (7) limits · (8) possible · (9) find. Pièges : *completed **by** looking* (préposition + -ing) ; *hard **to** predict* ; *not **wise** to build* ; *limits **on***. Si ta réponse diffère mais reste correcte, note-la.
</details>

### 4.3 Consigne de rédaction (toujours en attente)
**120 à 150 mots** : « Explain to a colleague, in a ticket, why the administrative interface of a network appliance should not be reachable from the Internet. » Au moins cinq mots de 4.1. **Envoie-la dans la conversation.** Le contexte de la semaine t'aide : PAN-OS CVE-2026-0342 (SAML sur l'administration) et FortiManager CVE-2026-147577 sont des exemples réels. Le **test blanc n°2** du 29 novembre convient aussi.

### 4.4 Calendrier
**20 décembre :** test blanc n°3. **4 janvier 2027 :** examen. Si le temps manque, dis-le-moi : je réduis le plan plutôt que de laisser le calendrier glisser sans trace.

## 5. Mise à jour du plan (14 au 20 décembre)
- **Lundi 14 — réseau :** sujet à confirmer (pare-feu à états, ou agrégat de liens), selon ce qui est lisible.
- **Mardi 15 — Active Directory.** **Mercredi 16 — SQL.** **Jeudi 17 — sécurité de l'infrastructure :** avis marquant de la semaine si l'avis de l'éditeur est lisible. **Vendredi 18 — projet.** **Samedi 19 — poste de travail.**
- **Dimanche 20 — synthèse + test blanc n°3.**
- **À vérifier si ce n'est pas fait :** Exchange CVE-2026-145693 (échéance passée le 10 déc.) ; Cisco ESA, .NET, F5 APM (12 déc.) ; Fortinet, IIS, TeamCity (13 déc.) ; Vite (14 déc.) ; **Palo Alto PAN-OS** : plusieurs correctifs annoncés pour le **16 décembre** ; vCenter CVE-2026-123890, Cisco Expressway CVE-2026-76466, Azure APIM « Classic » CVE-2026-139934.
- **Calibrages AD et SQL :** toujours en attente ; aucune réponse reçue.
- **Fenêtre glissante de 10 jours sur `veille.md` :** non appliquée, en attente de ta confirmation écrite ici (« oui, applique la fenêtre de 10 jours »).
- **PR #54 (ATLAS, Next 16.4.6) :** toujours ouverte, redondante avec `main` (`next ^16.4.6` déjà en place) ; décision de fermeture : à toi.
- **Point « Métier » mensuel :** différé depuis le 7 décembre faute de source lisible ; je le fais dès qu'elle existe.

## 6. Sources
Fiches liées (sources dans chacune). Consultés le 2026-12-13 : catalogue CISA KEV (`catalogVersion` 2026.12.11, 1826 entrées, **inchangé depuis le 11 décembre**) ; MariaDB, « Building the best index for a given SELECT » (lu le 2026-12-09) : https://mariadb.com/kb/en/building-the-best-index-for-a-given-select/ ; état de `main` via `git log` sur `origin/main`.
