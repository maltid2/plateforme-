# Fiche — Veeam Service Provider Console : lire un avis à quatre failles, et ce que « ajoutée au KEV » dit (et ne dit pas)

*Piste : sécurité de l'infrastructure · jeudi 24 décembre 2026 · lecture : 25 min · sujet pris dans l'avis marquant de la semaine (éditeur de ta liste, exploitation active, KB lue en entier)*

> **Rappel :** lecture d'avis. Tu ne testes rien. Vérifier la version de ta console et son exposition est de l'exploitation normale.

## 1. Pourquoi ce mécanisme
Mardi 16 décembre, deux failles de **Veeam Service Provider Console** (VSPC) sont entrées au catalogue CISA des vulnérabilités exploitées (CVE-2026-58072 et CVE-2026-58073). Mais l'avis de l'éditeur date du **4 août**, soit **plus de quatre mois** avant. La fiche t'apprend à lire (1) une KB qui contient **plusieurs** failles, (2) l'écart entre « corrigé par l'éditeur » et « exploité dans la nature », et (3) pourquoi une console de gestion de sauvegarde est une cible de choix.

## 2. Le mécanisme (source : Veeam KB4893, lue le 2026-12-24 ; KEV et NVD lus les 12-16 et 12-17)
**Le produit.** Veeam Service Provider Console est la console avec laquelle un fournisseur de services gère les sauvegardes de ses clients (rôle décrit par son nom ; la KB ne détaille pas l'architecture). Elle gère des **agents** installés chez les clients.

**La KB4893** : « Vulnerabilities Resolved in Veeam Service Provider Console 9.3 », publiée le **2026-08-04**, modifiée le **2026-08-05**. Portée : « All vulnerabilities disclosed in this article affect Veeam Service Provider Console **9.2.1.33875 and all earlier version 9 builds** ». **Correction :** « fixed starting with the following build: Veeam Service Provider Console **9.3.0.35057** ».
Les quatre failles de la KB :
| CVE | Ce que dit la KB | Gravité (CVSS v4.0 de la KB) |
|---|---|---|
| **CVE-2026-58073** | un attaquant **non authentifié** peut se faire passer pour un **agent géré** et **obtenir les identifiants de cet agent** | Critical, **9,5** |
| **CVE-2026-58072** | **écriture de fichier arbitraire** sur le serveur de gestion, pouvant mener à de l'**exécution de code à distance** | Critical, **9,0** |
| CVE-2026-58067 | un attaquant non authentifié **épuise la mémoire** de l'hôte : déni de service | High, 8,7 |
| CVE-2026-58071 | un attaquant non authentifié accède à l'API de l'appareil mandaté **en tant qu'administrateur du portail**, pendant une **courte fenêtre** après le début d'une session administrateur | High, 8,2 |
Sources de découverte : 58073 et 58072 « reported through HackerOne » ; 58067 et 58071 « discovered during internal testing ».

**Ce que dit le catalogue CISA (12-16).** Les **deux** premières sont exploitées : 58072 (CWE-22, traversée de chemin) ; 58073 (CWE-288, « authentication bypass using an alternate path or channel »). **Échéance : 2026-12-19.** Le NVD donne pour les deux les versions de 9.0.0.29555 jusqu'à **9.3.0.35057 non inclus** (CVSS v3.1 : 9,9 et 9,8).
**Les deux autres** (58067 et 58071) ne sont **pas** dans le catalogue : « non listée » ne veut pas dire « non exploitable », seulement « exploitation non constatée par CISA ».

**La phrase de la KB à retenir** (avertissement général) : une fois la vulnérabilité et son correctif divulgués, « attackers will likely attempt to reverse-engineer the patch to exploit unpatched deployments of Veeam software » : d'où l'insistance sur les **dernières versions**. Ici : correctif publié en août, exploitation constatée en décembre : **la fenêtre entre les deux est celle des systèmes non corrigés**.

**Pourquoi c'est une cible de choix** (raisonnement, non issu de la KB) : une console qui gère les sauvegardes de nombreux clients concentre des **identifiants** et un chemin **vers de nombreux environnements** ; compromettre aussi la sauvegarde peut empêcher la restauration après une attaque.

## 3. Lecture du réel
Extrait authentique de la KB4893 (CVE-2026-58073) :
```
CVE-2026-58073
A vulnerability in Veeam Service Provider Console allowing an unauthenticated attacker to
impersonate a managed agent and obtain that agent's credentials.
Severity: Critical
CVSS v4.0 Score: 9.5
CVSS:4.0/AV:N/AC:H/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H
Source: Reported through HackerOne.
```
Lecture : la **phrase** dit ce que l'attaquant obtient (les **identifiants** d'un agent géré, donc de quoi se faire passer pour lui) ; **`AV:N`** : accès par le réseau ; **`AC:H`** : **complexité élevée** (le score reste 9,5 car le reste est maximal) ; **`PR:N`** : aucun privilège ; **`UI:N`** : aucune interaction ; `AT:N` : pas de condition d'attaque particulière ; **`VC:H/VI:H/VA:H`** : impact élevé sur confidentialité, intégrité, disponibilité du système vulnérable ; **`SC:H/SI:H/SA:H`** : impact élevé aussi sur les systèmes **suivants** (qui dépendent de celui-ci). `Source` : rapportée par un chercheur via HackerOne (programme de divulgation). Le **CVSS v4.0** de la KB diffère du **v3.1** du NVD (9,5 contre 9,8 ici) : deux échelles, deux scores.

## 4. Ce qui casse, et le symptôme
- **Console jamais mise à jour** (build ≤ 9.2.1.33875) : exposée aux quatre failles ; **aucun symptôme** avant l'incident.
- **Console accessible depuis Internet** : l'avis ne dit pas « interne seulement » ; une console exposée est la première à examiner.
- **Mise à jour appliquée après compromission** : les **identifiants** déjà pris (par 58073) restent valides ; corriger ne suffit pas, il faut **faire tourner** les secrets concernés (raisonnement ; l'avis Veeam lu ne le dit pas, CISA indiquait pour l'autre produit de la semaine de faire tourner les secrets).
- **Se fier au seul KEV** : deux des quatre failles sont listées, pas les deux autres ; le correctif est le **même**.
- **Remonter du symptôme à la cause :** (1) version de la console ? (2) exposée à Internet ? (3) journaux d'authentification d'agents et de création de fichiers sur le serveur de gestion ; (4) secrets à renouveler.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| console fournisseur de services | service provider console | gère les sauvegardes de plusieurs clients |
| agent géré | managed agent | logiciel géré à distance |
| usurper | to impersonate | se faire passer pour un agent |
| identifiants | credentials | ce que l'attaquant obtient (58073) |
| écriture de fichier arbitraire | arbitrary file write | écrire où l'on veut sur le serveur |
| traversée de chemin | path traversal (CWE-22) | `../` hors du dossier prévu |
| contournement d'authentification par chemin alternatif | authentication bypass using an alternate path or channel (CWE-288) | passer par une autre voie non contrôlée |
| exécution de code à distance | remote code execution (RCE) | |
| déni de service | denial of service (DoS) | ici épuisement mémoire |
| build corrigé | fixed build | `9.3.0.35057` |
| catalogue des vulnérabilités exploitées | KEV catalog | « exploitée » constatée par CISA |
| rétro-ingénierie d'un correctif | patch reverse-engineering | comprendre la faille à partir du patch |
| plateforme de divulgation | HackerOne (bug bounty) | canal de signalement |
| CVSS v4.0 / v3.1 | CVSS v4.0 / v3.1 | deux versions du score |
Faux amis : « critique » (Critical, CVSS ≥ 9,0) ≠ « exploitée » ; « non listée au KEV » ≠ « sûre » ; « correctif disponible » ≠ « correctif appliqué ».

## 6. Comment le dire juste
- **Collègue :** « Veeam VSPC : le correctif existe depuis août ; ce sont les deux failles les plus graves qui sont exploitées. Si on est en dessous de la 9.3.0.35057, c'est à faire en priorité. »
- **Éditeur (EN) :** "Our Service Provider Console runs a build earlier than 9.3.0.35057. Please confirm that upgrading fixes CVE-2026-58072, -58073, -58067 and -58071, and whether managed-agent credentials should be rotated after the upgrade."
- **Ticket (EN) :** "Veeam VSPC KB4893: four vulnerabilities, two (CVE-2026-58072, -58073) in CISA KEV (due 2026-12-19). Affected: builds up to 9.2.1.33875; fixed from 9.3.0.35057. Checks: installed build; console exposed to the Internet?; review agent authentication and file-write logs; plan secret rotation."

## 7. Exercice (lecture seule, 20 min)
À partir de l'extrait ci-dessus : (1) une console en `9.2.1.33875` est-elle concernée ? en `9.3.0.35057` ? (2) Pourquoi `AC:H` n'empêche-t-il pas un score de 9,5 ? (3) Quelle est la différence entre « publiée par l'éditeur » (4 août) et « ajoutée au KEV » (16 décembre), et que doit-on en conclure pour un parc non corrigé ? **Aucune manipulation.**
<details><summary>Solution</summary>
(1) Oui pour `9.2.1.33875` (la KB cite explicitement ce build et les précédents) ; non pour `9.3.0.35057` (build corrigé). (2) Parce que les autres métriques sont au maximum (aucun privilège, aucune interaction, impacts élevés partout) : l'effet de la complexité est limité. (3) Le correctif existait plus de quatre mois avant l'exploitation constatée : un parc non corrigé est resté vulnérable pendant toute cette période ; le KEV signale que l'exploitation est **réelle**, pas qu'elle vient de commencer (la date réelle des premiers abus n'est pas dans ce que j'ai lu).
</details>

## 8. Révision espacée
Hier (journal des requêtes lentes) : 1) Quelle est la valeur par défaut de `long_query_time` ? 2) Pourquoi ce journal est-il sensible ? Il y a sept jours (17 déc., Cisco ASA/FTD) : 3) Quelles deux fonctions rendent un ASA/FTD vulnérable ?

## 9. Questions de contrôle
1. À partir de quel build la KB4893 considère-t-elle les failles corrigées ? 2. Quelles failles de la KB sont dans le catalogue CISA, et lesquelles n'y sont pas ? 3. Pourquoi corriger ne suffit-il peut-être pas pour CVE-2026-58073 ?
<details><summary>Réponses</summary>
1. 9.3.0.35057. 2. 58072 et 58073 y sont ; 58067 et 58071 n'y sont pas (mais le correctif est le même). 3. Des identifiants d'agents ont pu être obtenus avant la mise à jour : il faut envisager de les renouveler (déduction du mécanisme).
</details>

## 10. Sources (consultées le 2026-12-24)
- Veeam, KB4893 « Vulnerabilities Resolved in Veeam Service Provider Console 9.3 » (publiée 2026-08-04, modifiée 2026-08-05) : https://www.veeam.com/kb4893
- CISA KEV (flux JSON, entrées CVE-2026-58072 et CVE-2026-58073, ajoutées le 2026-12-16) : https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
- NVD, CVE-2026-58072 et CVE-2026-58073 : https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=CVE-2026-58072
- Rôle d'une console de sauvegarde comme cible : raisonnement général, non recoupé.
