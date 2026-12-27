# Veille MINERVE — journal daté (ajout uniquement, jamais réécrit)

Règles : chaque entrée donne ce qui a été **lu à la source** avec URL et date de consultation. Ce qui n'a pas pu être lu est écrit comme tel. MINERVE ne connaît pas l'inventaire d'Aymerick : tout est formulé en « si tu as tel produit en telle version ». Une trouvaille déjà consignée n'est pas répétée.

---

> **Fenêtre glissante de 10 jours (confirmée par Aymerick le 2026-12-15).** Les entrées de plus de 10 jours sont supprimées avant l'ajout de l'entrée du jour ; les fiches et le `README.md` ne sont jamais purgés. Première purge le 2026-12-15 : entrées du 2026-10-23 au 2026-12-05 retirées de ce fichier (restent dans l'historique Git). Conséquence : la règle « ne ressors jamais une trouvaille déjà consignée » ne vaut plus que pour les 10 derniers jours ; consulter l'historique Git avant de re-signaler un avis ancien.

---

## 2026-12-18 (vendredi)
**Fenêtre glissante :** 1 section purgée (2026-12-08).
**Catalogue CISA (KEV) :** version **2026.12.17**, **1853** entrées (+3 le 12-17). Aucun ajout nouveau d'un éditeur de ta liste.
- **Échéances à traiter (déjà consignées) :** Broadcom vCenter CVE-2026-123903 (**aujourd'hui**) ; Cisco ASA/FTD CVE-2026-131524, Veeam VSPC CVE-2026-58072/58073, Fortinet FortiWeb CVE-2026-142383, Zyxel CVE-2022-0342 (**demain 12-19**).
- **Ajouts du 12-17 (informatif, avis non lus) :** Barracuda Email Security Gateway CVE-2026-151754 (injection de commandes OS, KEV, échéance 12-20) ; Drupal Core CVE-2026-154269 (autorisation manquante) ; Ping Identity PingAM CVE-2026-133146. Barracuda n'est pas dans ta liste ; aucun n'est dans la pile du projet.
- **Projet :** `main` ne reçoit que le robot des signatures ; issue **#48** (garde SSRF, résolution DNS deux fois) toujours ouverte et sans commentaire ; autres issues ouvertes : #49 (Next.js 14.x), #51 (Node.js). **Issue ATLAS :** aucune nouvelle. **Fiche :** projet, « vérifier puis utiliser ».

## 2026-12-19 (samedi)
**Fenêtre glissante :** 1 section purgée (2026-12-09).
**Catalogue CISA (KEV) :** version **2026.12.18**, **1861** entrées (+8 le 12-18). **Aucun ajout d'un éditeur de ta liste.**
- **Échéances aujourd'hui (12-19), déjà consignées :** Cisco ASA/FTD CVE-2026-131524 (CVSS 10,0, aucun contournement), Veeam VSPC CVE-2026-58072 et CVE-2026-58073, Fortinet FortiWeb CVE-2026-142383, Zyxel CVE-2022-0342 ; vCenter CVE-2026-123903 (échéance passée le 12-18).
- **Informatif (hors liste, avis non lus), ajouts du 12-18 :** **Mitel MiCollab / MiVoice** : huit entrées (injections de commandes OS, injection SQL, téléversement de fichier dangereux, identifiants codés en dur, chemin de recherche non fiable, configuration par défaut non sûre ; CVE-2026-146857, -146859, -146868, -146879, -146888, -155111, -155112, -155117) ; échéance **2026-12-21**. **Acronis Backup** : CVE-2026-152070 (autorisation incorrecte) et CVE-2026-152079 (injection de commandes OS), échéance 2027-01-01. Si tu as de la téléphonie Mitel ou Acronis Backup : à vérifier ; éditeurs hors de ta liste.
- **Issue ATLAS :** aucune. **Fiche :** poste de travail, pare-feu Windows et profils réseau.

## 2026-12-20 (dimanche)
**Fenêtre glissante :** 1 section purgée (2026-12-10).
**Catalogue CISA (KEV) :** version **2026.12.18**, **1861** entrées, **aucune entrée nouvelle** depuis le 12-18 (flux relu le 12-20). Rien de neuf à consigner côté éditeurs. **Rappels :** Mitel MiCollab (échéance 12-21, hors liste) ; Cisco ASA/FTD, Veeam VSPC, FortiWeb, Zyxel et vCenter : échéances KEV passées, à traiter si ce n'est pas fait. **Issue ATLAS :** aucune. **Fiche :** synthèse de la semaine 14-20 décembre et test blanc n°3.

## 2026-12-21 (lundi)
**Fenêtre glissante :** 1 section purgée (2026-12-11).
**Catalogue CISA (KEV) :** version **2026.12.18**, **1861** entrées, **aucune entrée nouvelle** depuis le 12-18 (flux relu le 12-21). Rien de neuf à consigner côté éditeurs de ta liste. **Rappels :** Mitel MiCollab (échéance **aujourd'hui**, hors liste) ; Cisco ASA/FTD, vCenter, Veeam VSPC, FortiWeb, Zyxel : échéances KEV passées, à traiter si ce n'est pas fait ; Palo Alto PAN-OS CVE-2026-0342 (correctifs disponibles). **Issue ATLAS :** aucune. **Fiche :** réseau, MTU, fragmentation et bit DF.

## 2026-12-22 (mardi)
**Fenêtre glissante :** 1 section purgée (2026-12-12).
**Catalogue CISA (KEV) :** version **2026.12.18**, **1861** entrées, **aucune entrée nouvelle** depuis le 12-18 (flux relu le 12-22). Rien de neuf côté éditeurs de ta liste. **Rappels :** Cisco ASA/FTD, vCenter, Veeam VSPC, FortiWeb, Zyxel, Mitel MiCollab : échéances KEV passées ; PAN-OS CVE-2026-0342 : correctifs disponibles. **Issue ATLAS :** aucune. **Fiche :** AD, les cinq rôles FSMO.
**Incident technique :** à l'ouverture, la copie de travail était sur `main` (local) ; branche `claude/minerve-2026-10-22` recréée depuis `origin` ; aucun travail perdu.

## 2026-12-23 (mercredi)
**Fenêtre glissante :** 1 section purgée (2026-12-13).
**Catalogue CISA (KEV) :** version **2026.12.22**, **1863** entrées (+2 le 12-22). **Aucun ajout d'un éditeur de ta liste.** Ajouts du 12-22 (informatif, avis non lus, échéance 12-25) : **ServiceNow AI Platform** CVE-2026-138442 (réflexion non sûre) ; **Apple iOS et iPadOS** CVE-2026-145459 (injection SQL). Hors liste et hors pile du projet.
**Rappels :** Cisco ASA/FTD, vCenter, Veeam VSPC, FortiWeb, Zyxel, Mitel MiCollab : échéances KEV passées, à traiter si ce n'est pas fait ; PAN-OS CVE-2026-0342 : correctifs disponibles. **Issue ATLAS :** aucune. **Fiche :** SQL, journal des requêtes lentes.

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
