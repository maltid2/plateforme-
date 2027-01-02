# Cours MINERVE — plan de montée en compétence

Synthèses : [22-25 octobre](2026-10-25-synthese-de-la-semaine.md) · [26 octobre - 1er novembre](2026-11-01-synthese-de-la-semaine.md) · [2-8 novembre](2026-11-08-synthese-de-la-semaine.md) · [9-15 novembre](2026-11-15-synthese-de-la-semaine.md) · [16-22 novembre](2026-11-22-synthese-de-la-semaine.md) · [23-29 novembre](2026-11-29-synthese-de-la-semaine.md) · [30 nov.-6 déc.](2026-12-06-synthese-de-la-semaine.md) · [7-13 décembre](2026-12-13-synthese-de-la-semaine.md) · [14-20 décembre](2026-12-20-synthese-de-la-semaine.md) · [21-27 décembre](2026-12-27-synthese-de-la-semaine.md).

Analyse de l'examen FEDE (janvier 2025) : [`anglais-examen-fede-cu-b4-analyse.md`](anglais-examen-fede-cu-b4-analyse.md).

État général des CVE (vue d'ensemble, sans détail technique) : [`etat-general-des-cve-2026-11-16.md`](etat-general-des-cve-2026-11-16.md).

Plans et calendriers : [`parcours-en-parallele.md`](parcours-en-parallele.md) (toutes les pistes) et [`anglais-plan-a2-b2-janvier.md`](anglais-plan-a2-b2-janvier.md) (examen du 4 janvier 2027).

Objectif : savoir **juger un diff** produit par ATLAS, GHOST, SIMBA ou le CEO sur SentinelScope, pas réciter du vocabulaire.
Matière : le dépôt (code, commits, PR, issues) et le web (sources citées avec date de consultation).
Chaque fiche : 20 à 30 minutes, exercice compris. Fiches dans ce dossier, nommées `AAAA-MM-JJ-sujet.md`.

## Profil et niveaux constatés (mis à jour le 2026-10-23)

- **Réseau et commutation : à l'aise en pratique** (déclaré). Preuve dans le dépôt : `Read Me Exercice Packet Tracer Cisco` décrit un mini-lab VLAN, trunks entre commutateurs, routage inter-VLAN en *router-on-a-stick*, DHCP sur routeur et Wi-Fi. Conséquence : la fiche n° 2 du 22 octobre (DNS/TCP/TLS/HTTP) était d'un niveau plus basique que nécessaire ; les prochaines fiches réseau expliquent **ce qui se passe dans l'équipement** et donnent le vocabulaire exact, sans tutoriel de configuration.
- **Poste de travail et support** (samedi) : fiche DHCP du 2026-10-24 rédigée à partir de ton lab Packet Tracer ; niveau à confirmer par tes retours.
- **Active Directory** : calibrage lancé le 2026-10-27 (trois questions en tête de la fiche Kerberos) ; **résultat : en attente de ta réponse**. Ton lab (`Read Me Active Directory`) montre que tu as installé AD DS, promu un contrôleur de domaine et automatisé la création d'utilisateurs et de groupes par PowerShell : niveau pratique de base, à confirmer. **SQL** : calibrage lancé le 2026-10-28 (trois questions en tête de la fiche sur les index) ; **résultat : en attente de ta réponse**. Ton lab WordPress utilise MariaDB (`docker-compose.yml`), donc les exemples de la piste SQL utilisent ce moteur. Calibrage par trois questions de difficulté croissante à la première fiche de chaque piste (mardi pour Active Directory, mercredi pour SQL) ; résultat noté ici.
- **Matière disponible dans le dépôt** : `projet plateforme.pkt`, `Read Me Active Directory`, `Read Me Exercice Packet Tracer Cisco`, `script ajout utilisateur Active Directory`, `fichier csv`, `docker-compose.yml`.
- **Règle** : aucune manipulation d'apprentissage sur le réseau de l'employeur ; laboratoires personnels uniquement (Packet Tracer, GNS3, VM Windows Server, conteneur de base de données). Vérifier une version ou l'exposition d'un portail d'administration relève de l'exploitation normale, pas de l'apprentissage.

## Rotation hebdomadaire des fiches

lundi réseau et commutation · mardi Active Directory et Windows Server · mercredi SQL · jeudi sécurité de l'infrastructure · vendredi projet et développement · samedi poste de travail et support · dimanche synthèse. Veille des avis éditeurs : [`veille.md`](veille.md).

## Les cinq pistes

### Piste 1 — Langages et technique du projet (TypeScript, Node, Next.js, CSS)

| Niveau | Contenu | Prérequis |
|---|---|---|
| 1. Lire | Syntaxe JS/TS, modules, `async/await`, JSON, lire une stack trace ; HTML/CSS : cascade, boîte, flexbox | Aucun |
| 2. Comprendre | Composants React (props, état, rendu), routes Next.js (App Router), rendu serveur vs client, pipeline de rendu du navigateur, Tailwind | Niveau 1 |
| 3. Juger | Lire un diff de migration (ex. Next 15 → 16, React 19), perf web (Core Web Vitals), tests, moteur d'audit Node natif (`audit-engine/`) : flux, erreurs, délais d'attente | Niveau 2 |

### Piste 2 — Réseau et système

| Niveau | Contenu | Prérequis |
|---|---|---|
| 1. Lire | Client/serveur, URL, DNS, HTTP (méthodes, codes, en-têtes), ligne de commande Linux, `git` | Aucun |
| 2. Comprendre | TLS et certificats, cookies, CORS, redirections, cache HTTP/CDN, variables d'environnement, processus, GitHub Actions | Niveau 1 |
| 3. Juger | Déploiement et rollback, limites de débit, délais d'attente et reprise, journaux, SSRF côté réseau (pourquoi un outil qui visite des URL est dangereux) | Niveau 2 |

### Piste 3 — Sécurité web

| Niveau | Contenu | Prérequis |
|---|---|---|
| 1. Lire | Confidentialité/intégrité/disponibilité, HTTPS, mots de passe, ce qu'est une CVE et un score CVSS | Piste 2 niveau 1 |
| 2. Comprendre | En-têtes de sécurité (CSP, HSTS, X-Frame-Options…), XSS, CSRF, injection, OWASP Top 10, cookies `Secure`/`HttpOnly`/`SameSite` | Piste 2 niveau 2 |
| 3. Juger | Lire un avis de sécurité et décider de l'urgence (ex. alerte Next), chaîne d'approvisionnement des dépendances, ce qu'un audit passif peut et ne peut pas affirmer (faux positifs/négatifs), cadre légal d'un scan | Niveau 2 |

### Piste 4 — Anglais technique (priorité : le vocabulaire réseau)

Glossaire de travail : [`anglais-reseau-glossaire.md`](anglais-reseau-glossaire.md) (~90 termes, prononciation, codes HTTP, phrases d'erreur, méthode de mémorisation). Chaque fiche ajoute ses 10 à 15 termes du jour.

| Niveau | Contenu | Prérequis |
|---|---|---|
| 1. Reconnaître | 200 termes de base (commit, merge, branch, deploy, bug, fix, issue…) et tout le glossaire réseau, prononciation des pièges | Aucun |
| 2. Lire | Notes de version, README, messages d'erreur, avis de sécurité : comprendre sans traduire mot à mot | Niveau 1 |
| 3. Écrire | Rédiger une description de PR, une issue, un commentaire de revue clairs et courtois en anglais | Niveau 2 |

### Piste 5 — Français écrit (orthographe, grammaire, rédaction professionnelle)

| Niveau | Contenu | Prérequis |
|---|---|---|
| 1. Fiabiliser | homophones fréquents et tests de remplacement, accords simples (sujet–verbe, participe en -é/-er) | Aucun |
| 2. Accorder | participe passé (être / avoir / pronominaux), accords dans le groupe nominal, ponctuation | Niveau 1 |
| 3. Rédiger | structure d'un rapport, concision, ton professionnel, relecture méthodique | Niveau 2 |

Fiche 1 : [`francais-orthographe-fiche-1-homophones.md`](francais-orthographe-fiche-1-homophones.md).

## Tableau de suivi

Statuts : `vu` · `à revoir` · `acquis`. Mis à jour à chaque fiche.

| Sujet | Piste | Date | Statut |
|---|---|---|---|
| Repaints et animations web (pipeline de rendu, `transform`/`opacity`, `@property`) | 1 | 2026-10-22 | vu (fiche rédigée, en attente de lecture) |
| De l'URL à la réponse : DNS, TCP, TLS, HTTP (fiche n° 2) | 2/3 | 2026-10-22 | vu (fiche rédigée, en attente de lecture) |
| Anglais réseau : glossaire | 4 | 2026-10-22 | à revoir (à apprendre par répétition) |
| Anglais cybersécurité/infra : glossaire + cas n° 1 | 4 | 2026-10-22 | à revoir |
| Français : homophones (fiche 1) | 5 | 2026-10-22 | vu (fiche rédigée, en attente de lecture) |
| Lire un avis de vulnérabilité de dépendance (plages, correctifs par branche) | 1/3 | 2026-10-23 | vu (fiche rédigée, en attente de lecture) |
| DHCP côté client : bail, T1/T2, repli en 169.254 (poste de travail et support) | 2 | 2026-10-24 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 22-25 octobre | 1/2/3/4 | 2026-10-25 | à revoir (aucune réponse aux contrôles reçue) |
| Commutateur : apprentissage, inondation d'unicast inconnu, vieillissement, MAC contre ARP | 2 | 2026-10-26 | vu (fiche rédigée, en attente de lecture) |
| Kerberos : ouverture de session, événement 4768, écart d'horloge (Active Directory) | AD | 2026-10-27 | vu (fiche rédigée, en attente de lecture) |
| SQL : index, plan d'exécution `EXPLAIN` (MariaDB) | SQL | 2026-10-28 | vu (fiche rédigée, en attente de lecture) |
| Enchaînement PHP + noyau Linux vers root (sécurité de l'infrastructure) | 3 | 2026-10-29 | vu (fiche rédigée, en attente de lecture) |
| Relire une PR de performance (PR #50, mesures avant/après, p95, bruit) | 1 | 2026-10-30 | vu (fiche rédigée, en attente de lecture) |
| Numéro de build Windows : build, révision (UBR), types B/D/OOB, seuil d'un avis (poste de travail et support) | 2 | 2026-10-31 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 26 octobre - 1er novembre | 1/2/3/AD/SQL | 2026-11-01 | à revoir (aucune réponse aux contrôles ni aux calibrages reçue) |
| Étiquette 802.1Q et VLAN natif (trame, TPID, désaccord de VLAN natif) | 2 | 2026-11-02 | vu (fiche rédigée, en attente de lecture) |
| NTLM ou Kerberos : lire l'événement 4624 (Active Directory) | AD | 2026-11-03 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : jointures et EXPLAIN (ordre de jointure, eq_ref, ALL sur table jointe) | SQL | 2026-11-04 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| WordPress : fenêtre de mise à jour, TOCTOU (CVE-2026-119977), lecture du correctif 7.1.3 → 7.1.4 | 3 | 2026-11-05 | vu (fiche rédigée, en attente de lecture) |
| Relire la PR #53 : isoler un coût de rendu, lire les « contrôles non effectués » | 1 | 2026-11-06 | vu (fiche rédigée, en attente de lecture) |
| DNS côté poste Windows : cache résolveur, ordre d'interrogation, cache négatif (poste de travail et support) | 2 | 2026-11-07 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 2-8 novembre + bloc d'anglais (15 termes, texte à trous) | 1/2/3/4/AD/SQL | 2026-11-08 | à revoir (aucune réponse ni copie reçue) |
| STP : élection du pont racine (BID, BPDU, coût de chemin, rôles des ports) | 2 | 2026-11-09 | vu (fiche rédigée, en attente de lecture) |
| Active Directory : DC locator, enregistrements SRV, site le plus proche | AD | 2026-11-10 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : GROUP BY, tri et colonne Extra (Using temporary, Using filesort, Using index for group-by) | SQL | 2026-11-11 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| OpenSSH sur musl sans PAM : quand un champ « pas de mot de passe » est accepté (CVE-2026-123158, lecture du diff 10.6p1 → 10.6p2) | 3 | 2026-11-12 | vu (fiche rédigée, en attente de lecture) |
| Relire une refonte : CSP conditionnelle, compétences tierces dans `.claude/skills/`, fichier `AGENTS.md` | 1/3 | 2026-11-13 | vu (fiche rédigée, en attente de lecture) |
| Stratégies de groupe côté poste : portée, moment, `gpresult` et `gpupdate` (poste de travail et support) | 2/AD | 2026-11-14 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 9-15 novembre + bloc d'anglais (15 termes, texte à trous Barracuda) | 1/2/3/4/AD/SQL | 2026-11-15 | à revoir (aucune réponse ni copie reçue) |
| Agrégat de liens (EtherChannel) : hachage déterministe, répartition 0-7, modes PAgP | 2 | 2026-11-16 | vu (fiche rédigée, en attente de lecture) |
| Active Directory : réplication, USN, vecteur d'à-jour, notification | AD | 2026-11-17 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : transactions, niveaux d'isolation, verrous InnoDB, `1205` | SQL | 2026-11-18 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| Sécurité infra : SSLVPN et SAML, contournement du MFA (SonicWall CVE-2026-19868) | 4 | 2026-11-19 | vu (fiche rédigée, en attente de lecture) |
| Projet : relire un commit de mise à jour de sécurité (lockfile, plage `^`, `npm audit`) | 1/5 | 2026-11-20 | vu (fiche rédigée, en attente de lecture) |
| Poste de travail : NCSI, « connecté sans accès Internet » (sonde active, proxy, portail captif) | 2/6 | 2026-11-21 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 16-22 novembre + bloc d'anglais (15 termes, texte à trous Cisco) | 1/2/3/4/AD/SQL | 2026-11-22 | à revoir (aucune réponse ni copie reçue) |
| Réseau : table MAC contre table ARP (apprentissage, inondation, RFC 826) | 2 | 2026-11-23 | vu (fiche rédigée, en attente de lecture) |
| Active Directory : SPN, quel compte porte le service (unicité, erreurs KDC) | AD | 2026-11-24 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : sous-requêtes `IN` et semi-jointure (MariaDB) | SQL | 2026-11-25 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| Sécurité infra : chemin alternatif d'authentification (Cisco Expressway CVE-2026-76466, vCenter CVE-2026-123890) | 4 | 2026-11-26 | vu (fiche rédigée, en attente de lecture) |
| Projet : relire un outillage tiers embarqué (compétences, mod et hook `blast-radius`) | 1/5 | 2026-11-27 | vu (fiche rédigée, en attente de lecture) |
| Poste de travail : session sans contrôleur de domaine, identifiants mis en cache | 2/6 | 2026-11-28 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 23-29 novembre + bloc d'anglais (15 termes, texte à trous SPN, test blanc n°2) | 1/2/3/4/AD/SQL | 2026-11-29 | à revoir (aucune réponse ni copie reçue) |
| Réseau : DHCP, de la découverte au renouvellement (RFC 2131) | 2 | 2026-11-30 | vu (fiche rédigée, en attente de lecture) |
| Active Directory : d'où vient l'heure du domaine (W32Time, PDC emulator, NTP) | AD | 2026-12-01 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : Index Condition Pushdown, `Using index condition` (MariaDB) | SQL | 2026-12-02 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| Sécurité infra : lire une entrée du catalogue KEV (champs, échéances, limites) | 4 | 2026-12-03 | vu (fiche rédigée, en attente de lecture) |
| Projet : une PR ouverte déjà dans `main` (merge-base, fusion à blanc, PR #54) | 1/5 | 2026-12-04 | vu (fiche rédigée, en attente de lecture) |
| Poste de travail : poste pas à jour, source des mises à jour et journaux (WSUS, ETL, CBS) | 2/6 | 2026-12-05 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 30 nov.-6 déc. + bloc d'anglais (15 termes, texte à trous MariaDB) | 1/2/3/4/AD/SQL | 2026-12-06 | à revoir (aucune réponse ni copie reçue) |
| Réseau : 802.1X, qui parle à qui (authentificateur, supplicant, RADIUS, VLAN) | 2 | 2026-12-07 | vu (fiche rédigée, en attente de lecture) |
| Windows Server : Patch Tuesday, lire la publication MSRC (CVRF) et l'alerte Exchange CVE-2026-145693 | AD | 2026-12-08 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : index couvrant et `Using index` | 3 | 2026-12-09 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| Sécurité infra : Cisco Secure Email Gateway CVE-2026-131530, une chaîne de faiblesses jusqu'à root | 4 | 2026-12-10 | vu (fiche rédigée, en attente de lecture) |
| Projet : lire le commit quotidien d'un robot (workflow des signatures, `_generatedAt`, diff vs titre) | 1/5 | 2026-12-11 | vu (fiche rédigée, en attente de lecture) |
| Poste de travail : lecteur réseau absent, portée, filtrage et contexte de la stratégie de groupe | 2/6 | 2026-12-12 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| Synthèse de la semaine 7-13 décembre + bloc d'anglais (15 termes, texte à trous MariaDB index couvrant) | 1/2/3/4/5/6 | 2026-12-13 | vu (fiche rédigée, en attente de lecture) |
| Réseau : ce que fait un routeur d'un paquet (plus longue correspondance, TTL, nouvelle trame, ICMP Time Exceeded) | 2 | 2026-12-14 | vu (fiche rédigée, en attente de lecture) |
| Active Directory : canal sécurisé et mot de passe du compte machine (30 jours, `Test-ComputerSecureChannel`) | AD | 2026-12-15 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : `ANALYZE`, estimation contre réalité (`rows`/`r_rows`, `filtered`/`r_filtered`) | 3 | 2026-12-16 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| Sécurité infra : Cisco ASA/FTD CVE-2026-131524, dépassement de tampon dans le VPN, configuration vulnérable | 4 | 2026-12-17 | vu (fiche rédigée, en attente de lecture) |
| Projet : « vérifier puis utiliser » (TOCTOU, DNS rebinding, garde SSRF, issue #48) | 1/5 | 2026-12-18 | vu (fiche rédigée, en attente de lecture) |
| Poste de travail : pare-feu Windows, trois profils réseau et règles qui ne s'appliquent pas | 2/6 | 2026-12-19 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 14-20 décembre + bloc d'anglais (15 termes, texte à trous ANALYZE, test blanc n°3 rédigé par MINERVE) | 1/2/3/4/5/6 | 2026-12-20 | vu (fiche rédigée, en attente de lecture) ; test blanc n°3 : aucune copie reçue |
| Réseau : MTU, fragmentation, bit DF, Path MTU Discovery (ICMP type 3 code 4) | 2 | 2026-12-21 | vu (fiche rédigée, en attente de lecture) |
| Active Directory : les cinq rôles FSMO (multi-maître, RID, PDC emulator, infrastructure master) | AD | 2026-12-22 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : le journal des requêtes lentes (seuil, `Rows_examined`, options, sécurité) | 3 | 2026-12-23 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| Sécurité infra : Veeam VSPC KB4893, quatre failles dans un avis, patch d'août et KEV de décembre | 4 | 2026-12-24 | vu (fiche rédigée, en attente de lecture) |
| Projet : quand la version n'est pas lisible (engines, lockfile, issue #51 Node.js) | 1/5 | 2026-12-25 | vu (fiche rédigée, en attente de lecture) |
| Poste de travail : lire les journaux Windows (`Get-WinEvent`, `wevtutil`, filtres, journaux circulaires) | 2/6 | 2026-12-26 | vu (fiche rédigée, en attente de lecture) |
| Synthèse de la semaine 21-27 décembre + bloc d'anglais (15 termes, texte à trous journal lent) | 1/2/3/4/5/6 | 2026-12-27 | vu (fiche rédigée, en attente de lecture) ; aucune copie reçue |
| Réseau : `tracert`, TTL croissant, ICMP Time Exceeded, astérisques et chemin | 2 | 2026-12-28 | vu (fiche rédigée, en attente de lecture) |
| Active Directory : verrouillage de compte (seuil, durée, compteur, PDC emulator) | AD | 2026-12-29 | vu (fiche rédigée, en attente de lecture) ; calibrage AD toujours sans réponse |
| SQL : `ANALYZE TABLE` et statistiques EITS (`PERSISTENT FOR`, InnoDB, quand l'utiliser) | 3 | 2026-12-30 | vu (fiche rédigée, en attente de lecture) ; calibrage SQL toujours sans réponse |
| Sécurité infra : vCenter VMSA-2026-0012 (CVE-2026-149566), « authentifié » ≠ inoffensif, deux avis à traiter ensemble | 4 | 2026-12-31 | vu (fiche rédigée, en attente de lecture) |
| Projet : prouver qu'une PR d'agent est redondante (`A..B` / `A...B`, cas PR #54) — fiche courte | 5 | 2027-01-01 | vu (fiche rédigée, en attente de lecture) |
| Poste de travail : profil temporaire, événement 1511, `ProfileList` et entrées `.bak` | 2/6 | 2027-01-02 | vu (fiche rédigée, en attente de lecture) |

## Calibrage

Réponds en commentaire de la PR, une ligne par question suffit. « Je ne sais pas » est une réponse utile : elle fixe le point de départ. Ne cherche pas la réponse avant d'avoir essayé.

### Piste 1 — Langages et technique

1. Dans une page web, à quoi servent respectivement HTML, CSS et JavaScript ?
2. Que fait `const x = await fetch(url)` et pourquoi le mot `await` est-il là ?
3. Dans Next.js, quelle différence entre un composant serveur et un composant client (`"use client"`) ?
4. Pourquoi anime-t-on plutôt `transform` que `left` ou `top` ?
5. Un diff passe `package.json` de `"next": "15.x"` à `"16.x"` : cite trois choses que tu vérifies avant de fusionner.

### Piste 2 — Réseau et système

1. Que se passe-t-il, dans les grandes lignes, entre le moment où tu tapes une URL et celui où la page s'affiche ?
2. Que signifient les codes HTTP 200, 301, 403, 404 et 500 ?
3. À quoi sert un enregistrement DNS de type A, et de type CNAME ?
4. Qu'apporte TLS (le « S » de HTTPS) et que ne garantit-il pas ?
5. Un appel à un site tiers dépasse son délai d'attente : quels réglages et quelles protections mets-tu dans le code qui l'appelle ?

### Piste 3 — Sécurité web

1. Quelle différence entre une vulnérabilité, une exploitation et un risque ?
2. Qu'est-ce qu'une CVE ? Qu'indique un score CVSS, et qu'est-ce qu'il n'indique pas ?
3. À quoi sert l'en-tête `Content-Security-Policy` ? Quelle attaque limite-t-il ?
4. Explique la différence entre XSS et CSRF.
5. SentinelScope visite l'URL qu'un utilisateur lui donne : quel est le risque SSRF et comment le limiter ?

### Piste 4 — Anglais technique

1. Traduis : « The build failed because of a missing dependency. »
2. Quelle différence entre *to merge*, *to rebase* et *to squash* ?
3. Traduis : « This change is backwards compatible but deprecates the old option. »
4. Que veut dire « LGTM » et dans quel contexte l'écrit-on ?
5. Écris en anglais, en deux phrases, un commentaire de PR qui demande poliment d'ajouter un test.
