# Veille MINERVE — journal daté (ajout uniquement, jamais réécrit)

Règles : chaque entrée donne ce qui a été **lu à la source** avec URL et date de consultation. Ce qui n'a pas pu être lu est écrit comme tel. MINERVE ne connaît pas l'inventaire d'Aymerick : tout est formulé en « si tu as tel produit en telle version ». Une trouvaille déjà consignée n'est pas répétée.

---

> **Fenêtre glissante de 10 jours (confirmée par Aymerick le 2026-12-15).** Les entrées de plus de 10 jours sont supprimées avant l'ajout de l'entrée du jour ; les fiches et le `README.md` ne sont jamais purgés. Première purge le 2026-12-15 : entrées du 2026-10-23 au 2026-12-05 retirées de ce fichier (restent dans l'historique Git). Conséquence : la règle « ne ressors jamais une trouvaille déjà consignée » ne vaut plus que pour les 10 derniers jours ; consulter l'historique Git avant de re-signaler un avis ancien.

---

## 2026-12-24 (jeudi)
**Fenêtre glissante :** 1 section purgée (2026-12-14).
**Catalogue CISA (KEV) :** version **2026.12.23**, **1867** entrées (+4 le 12-23). **Aucun ajout d'un éditeur de ta liste.** Ajouts du 12-23 (informatif, avis non lus, échéance 12-26) : **Quantum CatDV Server** CVE-2026-156441 (authentification manquante) et CVE-2026-156442 (injection SQL) ; **Six Apart Movable Type** CVE-2026-125615 (injection de commandes OS) et CVE-2026-144980. Hors liste et hors pile du projet.
**Veeam VSPC (éditeur de ta liste), consigné le 12-17 :** **KB4893 relue en entier** : publiée le 2026-08-04 ; quatre failles (CVE-2026-58073 CVSS v4 9,5 ; CVE-2026-58072 9,0 ; CVE-2026-58067 8,7 ; CVE-2026-58071 8,2) ; builds jusqu'à 9.2.1.33875 concernés ; **corrigées à partir de la build 9.3.0.35057**. Deux (58072, 58073) au KEV depuis le 12-16 (échéance 12-19 passée). Détail : fiche du jour.
**Rappels :** Cisco ASA/FTD, vCenter, FortiWeb, Zyxel, Mitel MiCollab : échéances KEV passées ; PAN-OS CVE-2026-0342 : correctifs disponibles. **Issue ATLAS :** aucune. **Fiche :** sécurité infra, Veeam VSPC.

## 2026-12-25 (vendredi)
**Fenêtre glissante :** 2 sections purgées (les deux entrées datées du 2026-12-15).
**Catalogue CISA (KEV) :** version **2026.12.23**, **1867** entrées, **aucune entrée nouvelle** depuis le 12-23 (flux relu le 12-25). Rien de neuf côté éditeurs de ta liste. **Rappels :** Veeam VSPC (build corrigé 9.3.0.35057), Cisco ASA/FTD, vCenter, FortiWeb, Zyxel, Mitel MiCollab : échéances KEV passées ; PAN-OS CVE-2026-0342 : correctifs disponibles.
**Projet :** `main` ne reçoit que le robot des signatures (7 commits depuis le 12-18) ; issues ouvertes #48 (garde SSRF), #49 (Next.js, suivi : `next 16.4.x` hors avis npm), #51 (Node.js : version de production non lisible : ni `engines`, ni `.nvmrc`, workflow du robot en Node 20) sans réponse du propriétaire. **Issue ATLAS :** aucune nouvelle. **Fiche :** projet, quand la version n'est pas lisible.

## 2026-12-26 (samedi)
**Fenêtre glissante :** 1 section purgée (2026-12-16).
**Catalogue CISA (KEV) :** version **2026.12.23**, **1867** entrées, **aucune entrée nouvelle** depuis le 12-23 (flux relu le 12-26). Rien de neuf côté éditeurs de ta liste. **Rappels :** Veeam VSPC (build corrigé 9.3.0.35057), Cisco ASA/FTD, vCenter, FortiWeb, Zyxel, Mitel MiCollab : échéances KEV passées ; PAN-OS CVE-2026-0342 : correctifs disponibles ; issue #51 (version de Node en production) sans réponse. **Issue ATLAS :** aucune. **Fiche :** poste de travail, lire les journaux Windows.

## 2026-12-27 (dimanche)
**Fenêtre glissante :** 1 section purgée (2026-12-17).
**Catalogue CISA (KEV) :** version **2026.12.23**, **1867** entrées, **aucune entrée nouvelle** depuis le 12-23 (flux relu le 12-27). Rien de neuf côté éditeurs de ta liste. **Rappels :** Veeam VSPC (build 9.3.0.35057), Cisco ASA/FTD, vCenter, FortiWeb, Zyxel, Mitel MiCollab : échéances KEV passées ; PAN-OS CVE-2026-0342 : correctifs disponibles ; issue #51 sans réponse. **Issue ATLAS :** aucune. **Fiche :** synthèse de la semaine 21-27 décembre.

## 2026-12-28 (lundi)
**Fenêtre glissante :** 1 section purgée (2026-12-18).
**Catalogue CISA (KEV) :** version **2026.12.23**, **1867** entrées, **aucune entrée nouvelle** depuis le 12-23 (flux relu le 12-28). Rien de neuf côté éditeurs de ta liste. **Rappels :** Veeam VSPC (build 9.3.0.35057), Cisco ASA/FTD, vCenter, FortiWeb, Zyxel, Mitel MiCollab : échéances KEV passées ; PAN-OS CVE-2026-0342 : correctifs disponibles ; issue #51 sans réponse. **Issue ATLAS :** aucune. **Fiche :** réseau, `tracert`.

## 2026-12-29 (mardi)
**Fenêtre glissante :** 1 section purgée (2026-12-19).
**Catalogue CISA (KEV) :** version **2026.12.28**, **1870** entrées (+3 le 12-28).

### 1. SonicWall SMA 1000 — CVE-2026-152654 : EXPLOITÉE, éditeur de ta liste (tête de veille)
- **Sources lues le 2026-12-29 :** KEV (ajout 2026-12-28, **échéance 2026-12-31**, `forensicTriage: Yes`, CWE-288) ; NVD (publiée 2026-12-17, **CVSS v3.1 9,8**). **Avis SonicWall SNWLID-2026-0024 non lu** : la page PSIRT est servie en JavaScript (contenu vide), donc **correctif officiel et contournement non vérifiés auprès de l'éditeur**.
- **Faille :** contournement d'authentification par un chemin alternatif dans l'**API REST de la console de gestion** ; un attaquant distant **non authentifié** qui peut **joindre l'interface de gestion** peut lire la configuration et **modifier des paramètres de sécurité** ; si le **SSH est joignable**, il peut prendre le contrôle du système sous-jacent (description CISA et NVD).
- **Versions (NVD) :** firmware **12.4.x**, de **12.4.0 jusqu'à 12.4.3-03670 non inclus**, pour les SMA **6210, 7210 et 8200v**. Version à viser : **12.4.3-03670 ou plus récente** (d'après la plage NVD ; à confirmer sur l'avis SonicWall).
- **Ce que tu vérifies chez toi :** si tu as un SonicWall SMA 1000 : version du firmware ; **interface de gestion et SSH non joignables depuis Internet** ; journaux d'administration (modifications de configuration inattendues). Non lue : aucune indication de contournement officiel.

### 2. Informatif
- **Six Apart Movable Type** CVE-2026-139968 (injection de code) ; **Rocket Software Rocket Terminal Emulator** CVE-2026-155261 (authentification manquante) : KEV du 12-28, échéance 12-31 ; hors liste.
- **Rappels :** Veeam VSPC (build 9.3.0.35057), Cisco ASA/FTD, vCenter, FortiWeb, Zyxel, Mitel MiCollab : échéances passées ; PAN-OS CVE-2026-0342 : correctifs disponibles ; issue #51 sans réponse. **Issue ATLAS :** aucune. **Fiche :** AD, verrouillage de compte.

## 2026-12-30 (mercredi)
**Fenêtre glissante :** 1 section purgée (2026-12-20).
**Catalogue CISA (KEV) :** version **2026.12.29**, **1874** entrées (+4 le 12-29). **Aucun ajout d'un éditeur de ta liste.** Ajouts du 12-29 (informatif, avis non lus, échéance 2027-01-01) : **GLPI** (Teclib) CVE-2020-15175 (fichiers ou dossiers accessibles à des tiers) et le plugin **GenericObject** CVE-2026-52728 (génération de code) : **si tu as un GLPI**, outil de gestion de parc et de tickets, à vérifier (hors ta liste) ; **Validator Nu.Validator** CVE-2026-161211 ; **CAREL boss Supervisors** CVE-2026-149358 (identifiants faibles).
**Rappels prioritaires :** **SonicWall SMA 1000 CVE-2026-152654** (échéance **12-31**, firmware 12.4.x avant 12.4.3-03670 selon le NVD, avis SonicWall illisible) ; Veeam VSPC (build 9.3.0.35057), Cisco ASA/FTD, vCenter, FortiWeb, Zyxel, Mitel MiCollab : échéances passées ; PAN-OS CVE-2026-0342 : correctifs disponibles ; issue #51 sans réponse. **Issue ATLAS :** aucune. **Fiche :** SQL, `ANALYZE TABLE`.

## 2026-12-31 (jeudi)
**Fenêtre glissante :** 1 section purgée (2026-12-21).
**Catalogue CISA (KEV) :** version **2026.12.30**, **1882** entrées (+8 le 12-30).

### 1. Broadcom VMware vCenter — CVE-2026-149566 : EXPLOITÉE, éditeur de ta liste (tête de veille)
- **Sources lues le 2026-12-31 :** avis Broadcom **VMSA-2026-0012.1** (publié 2026-12-17, mis à jour 2026-12-18) ; KEV (ajout 2026-12-30, **échéance 2027-01-02**, `forensicTriage: Yes`, CWE-78) ; NVD (CVSS v3.1 **7,2**, `PR:H`).
- **Faille :** injection de commandes dans le « sendmail workflow » de vCenter ; il faut des **privilèges administrateur** et un accès réseau ; **aucun contournement**. Même avis : CVE-2026-149565 (8,8) et CVE-2026-149567 (SSRF, 7,2) pour vCenter ; ESX, Workstation, Fusion et Remote Console aussi concernés par d'autres failles du lot (13 CVE).
- **Corrigées (matrice de l'avis) :** vCenter **9.1.2.0100**, **9.0.2.0400**, **8.0 U3n** ; Cloud Foundation 5.x : correctif asynchrone vers 8.0 U3n (KB344935) ; Telco Cloud : KB467817.
- **Ce que tu vérifies chez toi :** si tu as un vCenter : build installé ; **interface de gestion non exposée à Internet** ; **liste des comptes administrateurs** ; traiter aussi **VMSA-2026-0011 / CVE-2026-123903** (vmdir). Détail et raisonnement : fiche du jour.

### 2. SonicWall SMA 1000 — CVE-2026-152654 (rappel, échéance **aujourd'hui 12-31**)
- Avis SonicWall toujours illisible depuis cette session (page JavaScript, test du 12-31) ; NVD (dernière modification 2026-12-29) : firmware 12.4.x avant **12.4.3-03670**.

### 3. Informatif (hors liste, avis non lus, échéance 2027-01-02)
- **Trellix HX Console** : CVE-2026-107105 (contournement d'authentification), CVE-2026-107101 (usurpation), CVE-2026-13403 (SSRF). **PaperCut NG/MF** : CVE-2026-94182 (authentification faible), CVE-2026-160616, -160618, -160619 (désérialisation de données non fiables). Si tu as PaperCut (gestion d'impression) ou Trellix : à vérifier.
- **Rappels :** Veeam VSPC (build 9.3.0.35057), Cisco ASA/FTD, FortiWeb, Zyxel, Mitel MiCollab : échéances passées ; PAN-OS CVE-2026-0342 : correctifs disponibles ; issue #51 sans réponse. **Issue ATLAS :** aucune. **Fiche :** sécurité infra, vCenter VMSA-2026-0012.

## 2027-01-01 (vendredi, jour férié)
**Fenêtre glissante :** 1 section purgées (dates < 2026-12-23).
**Catalogue CISA (KEV) :** version **2026.12.31**, **1883** entrées (+1 le 12-31, flux lu le 2027-01-01).
- **Nouveau, hors liste, avis non lu :** HaloPSA (Halo Service Solutions) **CVE-2026-160777**, ajoutée le 2026-12-31, échéance 2027-01-03. À vérifier seulement si tu utilises HaloPSA.
- **Rappels, non revérifiés aujourd'hui :** vCenter CVE-2026-149566 (échéance KEV 2027-01-02 ; corrigées 9.1.2.0100 / 9.0.2.0400 / 8.0 U3n) ; SonicWall SMA 1000 CVE-2026-152654 (échéance KEV passée le 12-31 ; avis éditeur toujours non lu) ; Trellix HX Console et PaperCut (échéance 01-02).
- **Non vérifiés aujourd'hui :** PSIRT des éditeurs, CERT-FR, pannes. **Issue ATLAS :** aucune. **Fiche :** projet, PR #54 redondante (`main` a `next ^16.4.6` depuis `f5295a7`, 2026-11-18).

## 2027-01-02 (samedi)
**Fenêtre glissante :** 1 section purgée (dates < 2026-12-24).
**Catalogue CISA (KEV) :** version **2026.12.31**, **1883** entrées, **inchangée** depuis hier (flux lu le 2027-01-02). Aucune nouvelle entrée.
- **Échéances :** vCenter CVE-2026-149566, Trellix HX Console et PaperCut : **aujourd'hui 2027-01-02** ; HaloPSA CVE-2026-160777 : 2027-01-03 (hors liste, avis non lu). vCenter corrigé : 9.1.2.0100 / 9.0.2.0400 / 8.0 U3n (avis VMSA-2026-0012.1, lu le 12-31).
- **Non vérifiés aujourd'hui :** PSIRT des éditeurs, CERT-FR, pannes, avis SonicWall (toujours illisible). **Issue ATLAS :** aucune. **Fiche :** poste de travail, profil temporaire / événement 1511.
