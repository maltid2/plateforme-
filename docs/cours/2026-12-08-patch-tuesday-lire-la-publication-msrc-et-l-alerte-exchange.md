# Fiche — Patch Tuesday : lire la publication du MSRC (fichier CVRF) et l'alerte Exchange du jour

*Piste : Active Directory et Windows Server · mardi 8 décembre 2026 (2ᵉ mardi du mois) · lecture : 25 min · sources : API CVRF du MSRC, NVD, blog de l'équipe Exchange, lus le 2026-12-08*

> **Rappel :** cette fiche est de la lecture. N'applique pas un correctif ou une mitigation sur un serveur de production sans suivre la procédure de ton organisation. Vérifier une version, ou l'exposition d'un OWA, est de l'exploitation normale.

## 1. Pourquoi ce mécanisme
Le Patch Tuesday te livre des centaines de lignes. Le geste utile n'est pas de les lire toutes : c'est de savoir **extraire les trois informations qui décident de l'urgence** (exploitée ? divulguée ? y a-t-il un correctif ?) et de les rapprocher de **ton** inventaire (Windows Server, contrôleurs de domaine, Exchange…).

## 2. Le mécanisme (fichier CVRF du MSRC, `cvrf/2026-Dec`, lu aujourd'hui)
- **Un document par mois.** L'API du MSRC publie un document CVRF par mois (ex. `2026-Dec`). Celui-ci s'intitule « **December 2026 Early Security Updates** », première publication le **2026-12-03**, dernière mise à jour le **2026-12-08**. Il contient **498 vulnérabilités**.
- **Chaque vulnérabilité** porte des **menaces** (*Threats*), des **notes** (description, FAQ, « Customer Action Required ») et des **remédiations** (*Remediations*) avec des **versions corrigées** (`FixedBuild`).
- **Les trois types de menace utiles :** le type **0** donne la **catégorie d'impact** (ex. « Spoofing ») ; le type **1** donne l'**exploitabilité** sous forme de texte (ex. « Publicly Disclosed:No;Exploited:Yes;Latest Software Release:Exploitation Detected ») ; le type **3** donne la **sévérité** (« Critical »…). *(Sens des types 0/1/3 : déduit des valeurs lues, pas d'une spécification lue.)*
- **Mon calcul sur le fichier :** parmi les 498, **2** sont marquées **`Exploited:Yes`** : **CVE-2026-139934** (Azure API Management, « Elevation of Privilege ») et **CVE-2026-145693** (Microsoft Exchange Server, « Spoofing »). **495 sur 498** ont des remédiations ; les **3 sans remédiation** sont ces deux-là et CVE-2026-133300 (Azure Center for SAP Solutions, exécution de code à distance). **Lecture :** les deux failles exploitées **n'ont pas de correctif à télécharger dans ce fichier** : il faut lire la mitigation.
- **Une publication de décembre qui ne se limite pas à Windows :** la liste mélange des produits cloud, des composants tiers (ex. un titre cite RabbitMQ) et Windows. **Je n'ai pas trié les entrées concernant les contrôleurs de domaine** : le titre d'une CVE ne suffit pas, il faut lire l'avis et la liste de produits.

## 3. Lecture du réel : l'alerte Exchange (CVE-2026-145693)
**Ce que disent les sources (NVD, MSRC, blog Exchange du 6 décembre, mis à jour le 7) :**
- **Faille :** XSS (CWE-79) dans **Outlook sur le web (OWA)** : un attaquant non authentifié envoie un **courriel construit** ; quand l'utilisateur l'ouvre dans OWA (et que certaines conditions d'interaction sont réunies), du **JavaScript s'exécute dans sa session**, permettant de **lire ou d'envoyer du courrier en son nom**. **CVSS 9,3** (`AV:N/AC:L/PR:N/UI:R/S:C/C:H/I:H/A:N`, NVD, source Microsoft). **Exploitation détectée** (MSRC : « Exploitation Detected »).
- **Affecté :** **Exchange Server Subscription Edition (SE), tout niveau de mise à jour**. **Exchange Online n'est pas touché.** Exchange 2016 et 2019 sont **hors support** : Microsoft les juge **« définitivement vulnérables »**.
- **Mitigation (la même que pour CVE-2026-42897 en mai 2026) :**
  - **Option 1 (recommandée) :** le service **Exchange Emergency Mitigation (EM)**, activé par défaut, applique la mitigation automatiquement sur les serveurs SE à jour **de juin 2026 ou plus récent** ; vérification via « Viewing Applied Mitigations » ou le script **Exchange Health Checker**.
  - **Option 2 :** l'outil **EOMT** (script PowerShell, avec `-CVE "CVE-2026-145693"`) pour les environnements sans EM Service.
  - **Limite :** la mitigation s'appuie sur une politique de sécurité de contenu (CSP) ; elle **ne fonctionne pas** si OWA est ouvert avec **Internet Explorer** ou le **mode Internet Explorer d'Edge**.
  - **Effets de bord annoncés :** impression du calendrier OWA indisponible ; images en ligne mal affichées dans le volet de lecture ; sonde de santé `OWACalendar.Proxy` pouvant passer en « unhealthy » ; calendriers publiés pouvant renvoyer une erreur 500.
- **Correctif définitif :** **pas encore publié** ; Microsoft dit qu'il sera annoncé « in the future » pour Exchange SE.
- **CISA (KEV) :** ajout le **2026-12-07**, échéance **2026-12-10** (3 jours), `forensicTriage: Yes`, `knownRansomwareCampaignUse: Unknown`. Le champ `notes` demande d'appliquer et **vérifier** les mitigations de Microsoft immédiatement.
- **Signal à garder en tête (non vérifié) :** des commentaires d'administrateurs sous le blog rapportent un affichage **incohérent** de l'état de la mitigation (liste « MitigationsApplied » qui change). Ce sont des remarques d'utilisateurs, pas des informations de l'éditeur.

## 4. Ce qui casse, et le symptôme
- **« Pas de correctif » ≠ « rien à faire »** : ici la protection est une **mitigation**, à appliquer **et à vérifier**.
- **Serveur trop ancien pour le service de mitigation** : le service ne récupère pas les nouvelles mitigations sur un Exchange SE plus ancien que **juin 2026**.
- **Navigateur ancien** : IE / mode IE : la mitigation ne protège pas.
- **Exchange 2016/2019 encore en production** : non couvert (hors support).
- **Remonter :** quelle édition ? quel niveau ? EM Service actif ? mitigation visible ? OWA exposé à Internet ?

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| mardi des correctifs | Patch Tuesday | 2ᵉ mardi du mois |
| publication de sécurité | security update guide | portail du MSRC |
| exploitée / divulguée publiquement | exploited / publicly disclosed | deux notions distinctes |
| scripts intersites | cross-site scripting (XSS) | script exécuté dans la session |
| mitigation / contournement | mitigation / workaround | ≠ correctif |
| correctif définitif | permanent security update | |
| version corrigée | fixed build | |
| service de mitigation d'urgence | Exchange Emergency Mitigation (EM) Service | |
| politique de sécurité de contenu | Content Security Policy (CSP) | limite l'exécution de scripts |
| hors support | out of support | « définitivement vulnérable » |
| usurpation | spoofing | catégorie d'impact |
| édition par abonnement | Subscription Edition (SE) | |
Faux amis : « Early Security Updates » ≠ « avis préliminaire » : c'est le nom du document de décembre ; « Exploited:Yes » ≠ « touche mon parc ».

## 6. Comment le dire juste
- **Collègue :** « Exchange SE a une faille OWA exploitée, sans correctif : je vérifie que la mitigation est appliquée et si OWA est exposé. »
- **Prestataire (EN) :** "CVE-2026-145693 affects Exchange SE and is exploited. Could you confirm that the EM Service mitigation is applied on our servers, and that no user opens OWA with Internet Explorer mode?"
- **Ticket (EN) :** "Exchange SE: CVE-2026-145693 (OWA XSS, exploitation detected, CISA due date 2026-12-10). Check: edition and update level, EM Service status / Health Checker report, OWA exposure, legacy browsers. Permanent fix not yet released."

## 7. Exercice (20 min, lecture seule)
Ouvre le blog de l'équipe Exchange (lien en sources). Écris : (1) les trois conditions pour que la mitigation automatique s'applique, (2) deux effets de bord annoncés, (3) ce que tu vérifierais dans ton environnement **avant** d'ouvrir un ticket.
<details><summary>Solution</summary>
(1) Exchange SE, mis à jour de juin 2026 ou plus récent, EM Service activé. (2) Par exemple impression du calendrier OWA et images en ligne. (3) Édition et niveau, état de l'EM Service, mitigation appliquée (Health Checker), exposition d'OWA, navigateurs utilisés.
</details>

## 8. Révision espacée
Hier (802.1X) : 1) Qui est l'authentificateur ? 2) Qui décide du verdict quand le commutateur relaie ? Il y a sept jours (1ᵉʳ déc., heure du domaine) : 3) Quel contrôleur suit une source externe ?

## 9. Questions de contrôle
1. Quels champs du fichier CVRF disent si une faille est exploitée ? 2. Pourquoi les deux failles exploitées n'ont-elles pas de version corrigée à lire ? 3. Quelle limite de la mitigation Exchange concerne les navigateurs ?
<details><summary>Réponses</summary>
1. Les menaces de type 1 (« Exploited:Yes »). 2. Aucun correctif n'est publié : seules des mitigations existent. 3. Elle ne fonctionne pas avec Internet Explorer ni le mode IE d'Edge (pas de CSP).
</details>

## 10. Sources (consultées le 2026-12-08)
- MSRC, API CVRF v3.0, `cvrf/2026-Dec` : https://api.msrc.microsoft.com/cvrf/v3.0/cvrf/2026-Dec — 498 vulnérabilités, menaces, remédiations.
- NVD, CVE-2026-145693 : https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=CVE-2026-145693 — description, CVSS 9,3.
- Blog de l'équipe Exchange, « Addressing the Exchange Server December 2026 vulnerability CVE-2026-145693 » (6 décembre, mis à jour le 7) : https://techcommunity.microsoft.com/blog/exchange/addressing-the-exchange-server-december-2026-vulnerability-cve-2026-145693/4579588 — mitigations, versions, limites, effets de bord.
- CISA, catalogue KEV (flux JSON, version 2026.12.07) : https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
