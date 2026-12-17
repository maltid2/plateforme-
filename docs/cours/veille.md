# Veille MINERVE — journal daté (ajout uniquement, jamais réécrit)

Règles : chaque entrée donne ce qui a été **lu à la source** avec URL et date de consultation. Ce qui n'a pas pu être lu est écrit comme tel. MINERVE ne connaît pas l'inventaire d'Aymerick : tout est formulé en « si tu as tel produit en telle version ». Une trouvaille déjà consignée n'est pas répétée.

---

> **Fenêtre glissante de 10 jours (confirmée par Aymerick le 2026-12-15).** Les entrées de plus de 10 jours sont supprimées avant l'ajout de l'entrée du jour ; les fiches et le `README.md` ne sont jamais purgés. Première purge le 2026-12-15 : entrées du 2026-10-23 au 2026-12-05 retirées de ce fichier (restent dans l'historique Git). Conséquence : la règle « ne ressors jamais une trouvaille déjà consignée » ne vaut plus que pour les 10 derniers jours ; consulter l'historique Git avant de re-signaler un avis ancien.

---

## 2026-12-08 (mardi, Patch Tuesday)

### 1. Microsoft Exchange Server (SE) — CVE-2026-145693 : EXPLOITÉE, éditeur de ta liste (tête de veille)
- **Sources lues le 2026-12-08 :** KEV (ajout 2026-12-07, **échéance 2026-12-10**, `forensicTriage: Yes`) ; NVD (**CVSS 9,3**, `AV:N/AC:L/PR:N/UI:R/S:C`, source Microsoft) ; fichier CVRF MSRC `2026-Dec` (« Exploited:Yes », « Exploitation Detected », sévérité Critical) ; blog Exchange du 6 décembre (mis à jour le 7) https://techcommunity.microsoft.com/blog/exchange/addressing-the-exchange-server-december-2026-vulnerability-cve-2026-145693/4579588.
- **Faille :** XSS dans OWA ; courriel construit ; JavaScript dans la session de l'utilisateur, lecture ou envoi de courrier à son nom. **Affecté :** **Exchange Server SE (tout niveau)** ; **Exchange Online non touché** ; **2016 et 2019 hors support = définitivement vulnérables** (Microsoft). **Correctif définitif : non publié.**
- **Mitigation (même que CVE-2026-42897, mai 2026) :** EM Service (automatique pour SE à jour de juin 2026 ou plus récent) ; ou EOMT (`-CVE "CVE-2026-145693"`). **Ne protège pas** si OWA est utilisé avec Internet Explorer / mode IE d'Edge. Effets de bord annoncés : impression du calendrier OWA, images en ligne, sonde `OWACalendar.Proxy`, calendriers publiés (erreur 500).
- **Ce que tu vérifies chez toi :** si tu as Exchange SE : niveau de mise à jour, EM Service actif, mitigation appliquée (Health Checker / `Viewing Applied Mitigations`), **OWA exposé à Internet ?**, navigateurs utilisés. Je ne connais pas d'indicateur de compromission de l'éditeur : je n'en invente pas.

### 2. Rappel : Azure API Management « Classic » CVE-2026-139934
Exploitée ; échéance CISA du 2026-12-07 **passée**. Fichier CVRF : **aucune remédiation listée** dans le document de décembre pour cette entrée ; notes du flux CISA : faire tourner identifiants et secrets. Avis MSRC détaillé non lu.

**Patch Tuesday (fichier CVRF `2026-Dec`, « December 2026 Early Security Updates ») :** 498 vulnérabilités ; **2** marquées `Exploited:Yes` (les deux ci-dessus). Je n'ai pas trié les entrées concernant Windows Server, Active Directory ou les contrôleurs de domaine.
**Catalogue CISA (KEV) :** version **2026.12.07**, **1815** entrées (+1 depuis 2026.12.04 : Exchange). Pannes non vérifiées ; **issue ATLAS :** aucune (pas la pile de production). Rappel : vCenter CVE-2026-123890 et Cisco Expressway CVE-2026-76466 (échéance du 23 novembre passée).
**Fiche :** AD / Windows Server, lire la publication Patch Tuesday du MSRC (CVRF) et l'alerte Exchange.

## 2026-12-09 (mercredi)
- **Catalogue CISA (KEV) :** version **2026.12.08**, **1815** entrées, **aucune entrée nouvelle** depuis l'ajout d'Exchange (12-07).
- **Tête de veille inchangée : Exchange Server SE CVE-2026-145693** (XSS OWA, CVSS 9,3, exploitée, **échéance KEV 2026-12-10, demain**). Blog Exchange relu : « Updated Dec 08, 2026, Version 9.0 », **aucun changement de fond** repéré par comparaison avec ma copie du 12-08 ; **pas de correctif permanent**, mitigation EM Service / EOMT. **Ce que tu vérifies chez toi :** si tu as Exchange SE : mitigation appliquée avant demain, OWA exposé à Internet ?, navigateurs (IE/mode IE non protégés).
- Rappels non revérifiés aujourd'hui : vCenter CVE-2026-123890, Cisco Expressway CVE-2026-76466, Azure APIM « Classic » CVE-2026-139934. Pannes non vérifiées. **Issue ATLAS :** aucune (pile de production non concernée).
- **Fiche :** SQL, index couvrant et `Using index`.

## 2026-12-10 (jeudi)
**Catalogue CISA (KEV) :** version **2026.12.09**, **1821** entrées (+6 le 12-09). Exchange CVE-2026-145693 : échéance KEV **aujourd'hui**. Blog Exchange : non relu (403 ce matin).

### 1. Cisco Secure Email Gateway — CVE-2026-131530 : EXPLOITÉE, éditeur de ta liste (tête de veille)
- **Sources lues le 2026-12-10 :** avis Cisco `cisco-sa-esa-code-inj-8zUTerfW` (v1.0, 2026-12-09 16:00 GMT) ; KEV (ajout 12-09, **échéance 2026-12-12**, `forensicTriage: Yes`) ; NVD (CVSS v3.1 **6,5**, source Cisco).
- **Affecté :** Secure Email Gateway physique et virtuel, toute configuration, avec moteur **Anti-Spam < 3.13.3-118**. **Corrigé :** moteur **3.13.3-118+** (mise à jour du moteur). **Pas de contournement.** Secure Email Cloud Gateway : corrigé par Cisco. Non concernés : Secure Email and Web Manager, Secure Web Appliance.
- **Vecteur :** SMTP, sans authentification, code caché dans certains en-têtes ; commandes **root**. Cisco classe l'impact **Critical** (chaîne de faiblesses) malgré le score 6,5. **Exploitation active** déclarée par Cisco PSIRT (décembre 2026).
- **Ce que tu vérifies chez toi :** si tu as une Cisco ESA : `antispamstatus ironport` / `multiscan` (version du moteur) ; `grep "System Security" system_logs` sur chaque nœud ; journaux réseau/pare-feu (flux sortants de la passerelle). Détail : fiche du jour.

### 2. Autres ajouts KEV du 12-09 (lus dans le flux CISA ; avis éditeur non lus sauf mention)
- **Microsoft .NET Framework CVE-2026-142748** (ASP.NET, compilation dynamique, requête HTTP forgée, RCE sans authentification ; NVD CVSS **9,8**, SSVC « exploitation active ») ; échéance 2026-12-12. Versions listées par NVD (3.5, 4.6.2, 4.7 …) ; **correctifs non lus** (page MSRC en JavaScript ; absente du fichier CVRF « Early » de décembre). Si tu as des applications ASP.NET sur Windows Server exposées : à vérifier.
- **F5 BIG-IP APM CVE-2026-145717** (RCE sans authentification quand APM + profil VDI ; NVD CVSS v4 **9,3** ; versions NVD 17.1.0–17.1.3, 17.5.0–17.5.1, 21.1.0 ; avis F5 K000163963 non lu). F5 ne figure pas dans ta liste : à titre informatif.
- **Linux kernel CVE-2026-52910** (BPF reuseport, élévation locale, échéance 12-12) ; WhatsApp CVE-2026-23871 ; F5 AI Guardrails CVE-2026-144435 : non analysés.
**Issue ATLAS :** aucune (pile de production non concernée). **Fiche :** sécurité infra, Cisco ESA.

## 2026-12-11 (vendredi)
**Catalogue CISA (KEV) :** version **2026.12.10**, **1825** entrées (+4 le 12-10). Trois ajouts concernent des éditeurs de ta liste.

### 1. Palo Alto Networks PAN-OS — CVE-2026-0342 : EXPLOITÉE, éditeur de ta liste (tête de veille)
- **Sources lues le 2026-12-11 :** avis Palo Alto (publié 2026-12-09, mis à jour 2026-12-10) ; KEV (ajout 12-10, **échéance 2026-12-24**, `forensicTriage: No`) ; NVD.
- **Faille :** vérification de signature (CWE-347) dans l'**authentification SAML** : un non authentifié peut provoquer un **déni de service** (redémarrages répétés, mode maintenance) ou faire émettre des **requêtes non autorisées vers des services internes**. **CVSS v4 8,3** (v3.1 NVD 7,5). Palo Alto : « exploit attempts on unpatched PAN-OS devices without mitigations applied ». **Cloud NGFW non affecté.**
- **Exposé si :** au moins un profil d'authentification **SAML** configuré **et** utilisé par un service : portail ou passerelle **GlobalProtect**, interface d'administration du pare-feu ou de Panorama, portail captif, règles d'authentification.
- **Corrigés (PAN-OS) :** 12.2.4-h5 ; 12.1.11-h1 / 12.1.10-h7 / 12.1.7-h16 / 12.1.4-h16 ; 11.2.16-h4 / 11.2.13-h7 / 11.2.10-h20 / 11.2.7-h26 / 11.2.4-h26 ; 11.1.16-h8 / 11.1.13-h19 / 11.1.10-h39 / 11.1.7-h15 / 11.1.6-h43 / 11.1.4-h41 ; 10.2.18-h16 / 10.2.16-h15 / 10.2.13-h30 / 10.2.10-h46 / 10.2.7-h42. **Plusieurs versions annoncées avec « ETA : 12/16 »** : pas encore disponibles à la date de lecture. Prisma Access : fourni avec profils de vulnérabilité ; mise à niveau à la demande.
- **Contournement officiel :** remplacer SAML par un profil non-SAML sur portails, passerelles, administration, portail captif et politiques d'authentification ; ou, avec abonnement Threat Prevention, activer les Threat ID **510056, 510059, 510060** (liste lue partiellement ; relire l'avis). Restreindre l'accès à l'interface d'administration et au portail captif aux adresses internes de confiance réduit le risque.
- **Ce que tu vérifies chez toi :** si tu as un PAN-OS : version et correctif disponible pour ta branche ; **un profil SAML est-il utilisé** (GlobalProtect, administration) ? interface d'administration jamais exposée à Internet ; journaux de redémarrages inattendus.

### 2. Fortinet FortiAnalyzer / FortiManager — CVE-2026-147577 : EXPLOITÉE, éditeur de ta liste
- **Sources lues :** KEV (ajout 12-10, **échéance 2026-12-13**, `forensicTriage: Yes`) ; NVD (CVSS v3.1 **9,8**, source Fortinet). **Avis FortiGuard FG-IR-26-290 non lu** (page bloquée), donc contournement et correctifs officiels non vérifiés.
- **Faille :** authentification défaillante (CWE-287) ; un non authentifié exécute des commandes d'administration par requêtes HTTP/HTTPS forgées.
- **Versions listées par NVD :** FortiAnalyzer, FortiManager et leurs versions Cloud **7.6.8** et **8.0.1 à 8.0.2**. NVD indique la borne « avant 8.0.3 » : à confirmer sur l'avis Fortinet.
- **Ce que tu vérifies chez toi :** si tu as FortiManager ou FortiAnalyzer : version ; interface web **non exposée à Internet** ; consulte l'avis FG-IR-26-290 pour le correctif et les traces.

### 3. Microsoft IIS — CVE-2026-105519 (KEV 12-10, échéance 2026-12-13, `forensicTriage: Yes`)
- NVD : CVSS v3.1 **8,1** (complexité élevée). CISA : exploitation de l'équivalence de chemins ; **condition : application utilisant l'authentification ASP.NET Forms avec restrictions d'accès par configuration** sur un point protégé. Correctifs MSRC **non lus** (page en JavaScript). Si tu as des applications ASP.NET sur IIS : vérifier ces deux conditions.

### Rappels et informatif
- **Échéances** : Exchange CVE-2026-145693 (12-10, passée), Cisco ESA CVE-2026-131530, .NET CVE-2026-142748 et F5 APM CVE-2026-145717 (12-12). **TeamCity CVE-2026-136858** (KEV, échéance 12-13, corrigé en 2026.1.7 / 2026.2.3 / 2026.3 selon NVD) : JetBrains hors liste, informatif.
- **Projet :** `main` ne reçoit que le robot des signatures depuis le 12-03 ; `next ^16.4.6` déjà en place (PR #54 toujours redondante). **Issue ATLAS :** aucune.
- **Fiche :** projet, lire le commit quotidien d'un robot.

## 2026-12-12 (samedi)
**Catalogue CISA (KEV) :** version **2026.12.11**, **1826** entrées (+1 le 12-11).
- **Vite CVE-2026-140097** (KEV 12-11, échéance **2026-12-14**, `forensicTriage: Yes`) : injection via identifiants de modules dans le **serveur de développement** exposé au réseau (NVD : de 4.0.0 jusqu'à 6.4.6, 7.3.8, 8.1.7, 8.2.5 et 8.3.7 non inclus ; CVSS v4 **9,1**) ; lecture de fichiers et exécution de code dans le processus du serveur de développement. Avis GitHub GHSA-p4f5-76q4-ffq7 **non lu** (accès refusé depuis cette session). **Pile du projet :** Vite absent de `sentinelscope/package.json` et de son `package-lock.json`, absent de `package.json` des deux autres applications ; **aucune issue ATLAS**. Si tu as des postes de développement qui lancent Vite exposé au réseau : à vérifier.
- **Toujours à traiter (voir 12-11) :** Palo Alto PAN-OS CVE-2026-0342 (plusieurs correctifs annoncés « ETA 12/16 » ; contournement : retirer SAML des services) ; Fortinet FortiManager/FortiAnalyzer CVE-2026-147577 (avis FortiGuard FG-IR-26-290 toujours illisible, réponse 500) ; Cisco ESA CVE-2026-131530, .NET CVE-2026-142748, F5 APM CVE-2026-145717 : échéance KEV aujourd'hui.
- **Fiche :** poste de travail, lecteur réseau absent (portée, filtrage, contexte de la GPO).

## 2026-12-13 (dimanche)
**Catalogue CISA (KEV) :** version **2026.12.11**, **1826** entrées, **aucune entrée nouvelle** depuis le 12-11 (flux relu le 12-13). Rien de neuf à consigner côté éditeurs : voir les entrées du 12-10, 12-11 et 12-12 (Cisco ESA CVE-2026-131530, Palo Alto PAN-OS CVE-2026-0342, Fortinet CVE-2026-147577, IIS CVE-2026-105519, Vite CVE-2026-140097). **Rappel :** PAN-OS, plusieurs correctifs annoncés pour le 2026-12-16. **Issue ATLAS :** aucune. **Fiche :** synthèse de la semaine 7-13 décembre.

## 2026-12-14 (lundi)
**Catalogue CISA (KEV) :** version **2026.12.11**, **1826** entrées, **aucune entrée nouvelle** depuis le 12-11.
### 1. Palo Alto PAN-OS — CVE-2026-0342 : mise à jour de l'avis (tête de veille)
- **Avis relu le 2026-12-14** (« Updated 2026-12-14 » ; publié 2026-12-09) : les mentions **« ETA : 12/16 » ont disparu** du tableau des versions. **Toutes les versions corrigées listées sont donc affichées comme disponibles** : 12.2.4-h5 ; 12.1.4-h16, 12.1.7-h16, 12.1.10-h7, 12.1.11-h1 ; 11.2.4-h26, 11.2.7-h26, 11.2.10-h20, 11.2.13-h7, 11.2.16-h4 ; 11.1.4-h41, 11.1.6-h43, 11.1.7-h15, 11.1.10-h39, 11.1.13-h19, 11.1.16-h8 ; 10.2.7-h42, 10.2.10-h46, 10.2.13-h30, 10.2.16-h15, 10.2.18-h16. Exploitation toujours déclarée par l'éditeur (tentatives sur équipements non corrigés, sans mitigation).
- **Ce que tu vérifies chez toi :** si tu as un PAN-OS avec un profil **SAML** actif (GlobalProtect, administration, portail captif, règles d'authentification) : passe sur la version corrigée de ta branche ; en attendant, contournement officiel (profil non-SAML) ; administration non exposée à Internet.
- Fortinet FG-IR-26-290 (FortiManager/FortiAnalyzer) : page toujours en erreur 500, correctif officiel non lu. **Échéance KEV Vite : aujourd'hui.** **Issue ATLAS :** aucune. **Fiche :** réseau, ce que fait un routeur d'un paquet.

## 2026-12-15 (mardi)
**Catalogue CISA (KEV) :** version **2026.12.11**, **1826** entrées, **aucune entrée nouvelle** depuis le 12-11 (flux relu le 12-15). Rien de neuf côté éditeurs de ta liste. **Rappels :** Palo Alto PAN-OS CVE-2026-0342 (correctifs affichés disponibles depuis la mise à jour du 12-14 ; contournement : retirer SAML) ; Fortinet FortiManager/FortiAnalyzer CVE-2026-147577 (avis FortiGuard FG-IR-26-290 toujours illisible depuis cette session). **Issue ATLAS :** aucune. **Fiche :** AD, canal sécurisé et mot de passe du compte machine.

## 2026-12-15 — Fenêtre glissante appliquée
Sur confirmation écrite d'Aymerick (« Oui, fenêtre 10 jours », 2026-12-15) : **53 sections d'entrées de veille purgées** (44 dates, du 2026-10-23 au 2026-12-05). Entrées conservées : du 2026-12-06 au 2026-12-15. Les entrées retirées restent consultables dans l'historique Git. Aucune fiche ni ligne du `README.md` supprimée.

## 2026-12-16 (mercredi)
**Fenêtre glissante :** 1 section purgée (2026-12-06).
**Catalogue CISA (KEV) :** version **2026.12.15**, **1828** entrées (+2 le 12-15). Un ajout concerne un éditeur de ta liste.

### 1. Broadcom VMware vCenter Server — CVE-2026-123903 : EXPLOITÉE, éditeur de ta liste (tête de veille)
- **Sources lues le 2026-12-16 :** avis Broadcom **VMSA-2026-0011** (publié 2026-11-24, mis à jour 2026-12-02) ; KEV (ajout **2026-12-15**, **échéance 2026-12-18**, `forensicTriage: Yes`, CWE-287) ; NVD (CVSS v3.1 **9,8**).
- **Faille :** contournement d'authentification dans le **VMware Directory Service (vmdir)** : un attaquant non authentifié avec accès réseau au service peut effectuer des opérations privilégiées sur l'annuaire, **créer un compte administrateur** et accéder aux informations SSO de vCenter (description CISA). **Affirmation d'exploitation : catalogue CISA** ; l'avis Broadcom lu ne mentionne pas l'exploitation.
- **Versions corrigées (description NVD de l'avis) :** vCenter **9.1.x : 9.1.2** ; **9.0.x : 9.0.2.0300** ; **8.0 : 8.0 U3m** ; VMware Cloud Foundation 5.x : 5.2.5 ; Telco Cloud Platform : KB463501. **vCenter 7.0 figure parmi les produits listés par le NVD ; correctif non lu.** **Pas de contournement** (avis : « Workarounds: None »). Même avis : plusieurs autres failles vCenter/ESX (hors exploitation déclarée).
- **Ce que tu vérifies chez toi :** si tu as un vCenter : version exacte et correctif VMSA-2026-0011 ; **interface de gestion et ports d'annuaire jamais exposés à Internet** ; **comptes administrateurs récents ou inattendus** (SSO) ; journaux d'authentification vCenter. *(Note : ne confonds pas avec VMSA-2026-0009 / CVE-2026-123890, consigné le 11-23.)*

### 2. Informatif
- **ONLYOFFICE Workspace CVE-2026-142119** (KEV 12-15, échéance 12-18) : données ViewState non vérifiées sur les déploiements Linux/Mono, exécution de commandes sans authentification (description CISA) ; éditeur hors liste ; avis non lu.
- **Rappels :** PAN-OS CVE-2026-0342 (correctifs disponibles) ; Fortinet CVE-2026-147577 (avis illisible). **Issue ATLAS :** aucune. **Fiche :** SQL, `ANALYZE`.

## 2026-12-17 (jeudi)
**Fenêtre glissante :** 1 section purgée (2026-12-07).
**Catalogue CISA (KEV) :** version **2026.12.16**, **1850** entrées (**+22 le 12-16**, dont beaucoup de CVE anciens de 2022 à 2025 : ajout groupé). Cinq trouvailles retenues.

### 1. Cisco ASA / FTD — CVE-2026-131524 : EXPLOITÉE, éditeur de ta liste (tête de veille)
- **Sources lues le 2026-12-17 :** avis `cisco-sa-asaftd-vpn-rce-r4rHZ4QV` (v1.0, 2026-12-16) ; KEV (ajout 12-16, **échéance 2026-12-19**, `forensicTriage: Yes`) ; NVD. **CVSS v3.1 10,0** (`AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H`).
- **Faille :** dépassement de tampon sur le tas (CWE-122) dans le **serveur web du VPN** ; non authentifié, requêtes HTTP forgées ; plantage ou **exécution de code en root**. **Exploitation active depuis novembre 2026** (Cisco PSIRT). **Aucun contournement.** FMC non concerné.
- **Exposé si :** version vulnérable **et** `webvpn` activé sur une interface, ou `crypto ikev2 enable <interface> client-services`. **Versions corrigées : non listées dans le texte lu ; utiliser le Cisco Software Checker.**
- **Ce que tu vérifies chez toi :** si tu as ASA/FTD : version exacte ; fonctions VPN activées et sur quelle interface ; Software Checker ; redémarrages inattendus. Détail : fiche du jour.

### 2. Broadcom VMware vCenter — CVE-2026-123903 (rappel, échéance **demain 12-18**)
- Voir entrée du 12-16. Correctifs : 9.1.2, 9.0.2.0300, 8.0 U3m ; aucun contournement.

### 3. Veeam Service Provider Console — CVE-2026-58072 et CVE-2026-58073 : EXPLOITÉES (KEV 12-16, échéance 2026-12-19), éditeur de ta liste
- **Sources lues :** KEV ; NVD (publiées 2026-08-04). KB Veeam **KB4893** (« Vulnerabilities Resolved in Veeam Service Provider Console 9.3 ») : titre lu, **détail non extrait**.
- **CVE-2026-58072** (CWE-22) : traversée de chemin, écriture de fichiers arbitraires sur le serveur de gestion, possible exécution de code ; NVD CVSS v3.1 **9,9**. **CVE-2026-58073** (CWE-288) : contournement d'authentification, un non authentifié peut se faire passer pour un agent géré et obtenir ses identifiants ; **9,8**.
- **Versions (NVD) :** de **9.0.0.29555** jusqu'à **9.3.0.35057 non inclus**. Version corrigée : à confirmer dans KB4893 (le titre indique « 9.3 »).
- **Ce que tu vérifies chez toi :** si tu as VSPC (console de fournisseur de services) : version ; console non exposée à Internet.

### 4. Fortinet FortiWeb — CVE-2026-142383 : EXPLOITÉE (KEV 12-16, échéance 12-19)
- Traversée de chemin dans l'interface graphique, contournement d'authentification, requêtes en tant qu'administrateur (CISA) ; NVD CVSS **9,8**. Versions listées (NVD) : 7.4.10 jusqu'à 7.4.14 non inclus ; 7.6.5 jusqu'à 7.6.10 non inclus ; 8.0.2 jusqu'à 8.0.6 non inclus ; 7.2.12. **Avis FortiGuard FG-IR-26-280 non lu** (FortiGuard inaccessible depuis cette session). Si tu as FortiWeb : version, interface d'administration non exposée.

### 5. Zyxel — CVE-2022-0342 : ancienne faille ajoutée au KEV le 12-16 (échéance 12-19)
- Contournement d'authentification web sur USG/ZyWALL, USG FLEX, ATP, VPN, NSG (CVSS 9,8, NVD). Versions listées par NVD : micrologiciels de 4.20 jusqu'à 4.71 non inclus pour les USG/ZyWALL ; USG FLEX de 4.50 à 5.20 inclus (liste partielle lue). Avis Zyxel non relu. Si tu as un Zyxel ancien : version du micrologiciel.

### Pile de production du projet
- **Next.js CVE-2025-29927** ajouté au KEV le 12-16 (contournement d'autorisation du *middleware*, NVD CVSS 9,1). NVD : versions vulnérables 11.1.4 à avant 12.3.5, 13.0.0 à avant 13.5.9, 14.0.0 à avant 14.2.25, 15.0.0 à avant 15.2.3. **`main` du dépôt utilise `next ^16.4.6` (verrou : 16.4.6)** : hors plages listées. **Aucune issue ATLAS.**

### Informatif
- Cisco ASA/FTD mis à part, F5 BIG-IP CVE-2026-41225, SAP NetWeaver CVE-2026-120017, Claris FileMaker CVE-2026-86934, Microsoft Windows HTTP.sys CVE-2026-145705, Apache HTTP Server, Tomcat, Grafana, Liferay, Adobe, Apple, Chromium, Argo CD, ADOdb : dans le même ajout KEV, non analysés.
- **Fiche :** sécurité infra, Cisco ASA/FTD.
