# Fiche — vCenter VMSA-2026-0012 : « authentifié » ne veut pas dire « inoffensif »

*Piste : sécurité de l'infrastructure · jeudi 31 décembre 2026 · lecture : 25 min · sujet pris dans l'avis marquant de la semaine (éditeur de ta liste, exploitation active, avis lu en entier)*

> **Rappel :** lecture d'avis. Tu ne testes rien. Vérifier la version de ton vCenter et l'exposition de son interface de gestion est de l'exploitation normale.

## 1. Pourquoi ce mécanisme
Le 30 décembre, le catalogue CISA a ajouté **CVE-2026-149566**, une **injection de commandes** dans le vCenter de Broadcom/VMware, notée seulement **7,2 (« Important »)** par l'éditeur parce qu'elle exige un **compte administrateur**. Elle est pourtant **exploitée**. Cette fiche t'apprend à ne pas rejeter une faille « authentifiée » sur la foi de son score, surtout quand une **autre** faille, déjà exploitée, peut fournir justement l'accès administrateur qui manque.

## 2. Le mécanisme (sources : avis Broadcom VMSA-2026-0012.1, lu le 2026-12-31 ; KEV et NVD lus le même jour)
**L'avis.** `VMSA-2026-0012.1`, publié le **2026-12-17**, mis à jour le **2026-12-18** : « VMware ESX, vCenter, Workstation, Fusion, and Remote Console updates address multiple vulnerabilities », **13 CVE** (CVE-2026-149556 à -149568), gravité de l'avis **Critical**, CVSSv3 de **4,4 à 9,3**, **contournement : aucun** (« WorkAround None »).
**La faille du jour (3l).** « The vCenter contains an authenticated command-injection vulnerability in sendmail workflow. » **CVE-2026-149566**, gravité **Important**, CVSSv3 **7,2** (`AV:N/AC:L/PR:H/UI:N/S:U/C:H/I:H/A:H`, NVD). Vecteur : « A malicious actor with network access and administrative privileges may exploit this issue to run arbitrary commands on vCenter. » Classée **CWE-78** (injection de commandes du système d'exploitation). Rapportée par des chercheurs de **Mandiant**.
**Le statut d'exploitation.** Catalogue CISA : ajoutée le **2026-12-30**, **échéance 2027-01-02**, `forensicTriage: Yes`. L'avis Broadcom lu ne mentionne pas l'exploitation.
**Les deux autres failles vCenter du même lot** (même matrice de réponse) : CVE-2026-149565 (CVSSv3 **8,8**) et **CVE-2026-149567**, un **SSRF** non authentifié dans l'API Gateway (« may access certain internal services »), **7,2**.
**Versions corrigées pour vCenter** (matrice de réponse de l'avis) :
| Produit | Version | Corrigée |
|---|---|---|
| VMware Cloud Foundation / vSphere Foundation | vCenter 9.1.x | **9.1.2.0100** |
| idem | vCenter 9.0.x | **9.0.2.0400** |
| VMware vCenter | 8.0 | **8.0 U3n** |
| VMware Cloud Foundation | vCenter 5.x | correctif asynchrone vers 8.0 U3n (guide **KB344935**) |
| Telco Cloud Platform / Infrastructure | vCenter 3.0, 4.x, 5.x | **KB467817** |

**Le raisonnement qui fait la valeur de la fiche** (déduction, **pas** une affirmation de l'avis) : le vCenter a eu **un autre avis exploité le mois précédent**, VMSA-2026-0011 / **CVE-2026-123903**, un **contournement d'authentification dans vmdir** qui, d'après le catalogue CISA, permet de **créer un compte administrateur** (fiche du 16 déc.). Si un vCenter a été atteint par la première faille, l'attaquant dispose précisément de ce que la seconde exige (`PR:H`, privilèges élevés). Les deux ensemble donneraient une exécution de commandes **sans authentification de départ**. **Aucune source lue ne dit que les deux sont enchaînées dans la nature** ; c'est une raison de traiter les deux avis ensemble, pas un constat.

## 3. Lecture du réel
Extrait authentique de l'avis (3l) puis de la matrice :
```
3l. VMware vCenter sendmail authenticated command-injection vulnerability (CVE-2026-149566)
Description: The vCenter contains an authenticated command-injection vulnerability in sendmail workflow.
  ... Important severity range with a maximum CVSSv3 base score of 7.2.
Known Attack Vectors: A malicious actor with network access and administrative privileges may exploit
  this issue to run arbitrary commands on vCenter.
Workarounds: None.

VMware Cloud Foundation, vSphere Foundation | vCenter 9.1.x.x | Any | CVE-2026-149565, -149566, -149567 | 8.8, 7.2, 7.2 | Important | 9.1.2.0100 | None
```
Lecture : **« authenticated »** : l'attaquant doit déjà être administrateur ; **« network access »** : il doit atteindre vCenter par le réseau ; **« Important »** (pas « Critical ») : conséquence du `PR:H` ; **`Workarounds: None`** : aucun contournement, donc **seule la mise à jour** protège ; **colonne « Fixed Version »** : `9.1.2.0100` pour la branche 9.1 ; **les trois CVE d'une même ligne** partagent le même correctif ; **`Running On: Any`** : indépendant du système d'hébergement.
Le vecteur NVD `PR:H` (« privilèges élevés requis ») explique le 7,2 ; un attaquant qui **a déjà** ces privilèges l'obtient pour rien.

## 4. Ce qui casse, et le symptôme
- **« C'est authentifié, donc secondaire »** : l'exploitation constatée par CISA dit le contraire ; un compte administrateur peut être volé, deviné, créé (voir CVE-2026-123903) ou déjà détenu par un acteur interne.
- **Corriger un avis et oublier l'autre** : VMSA-2026-0011 (9.0.2.0300, 8.0 U3m…) puis VMSA-2026-0012 (9.0.2.0400, 8.0 U3n…) : **deux jeux de correctifs**, le second **plus récent** pour chaque branche ; la version à viser est donc **la plus récente**, mais l'avis ne dit pas, dans le texte lu, si le second **inclut** le premier (la FAQ de l'avis le précise peut-être : non lue).
- **Interface de gestion exposée à Internet** : transforme « authentifié + réseau » en risque réel.
- **Symptômes d'une compromission** (connaissance générale) : comptes administrateurs récents inattendus, tâches d'envoi de courriel (« sendmail workflow ») inhabituelles, processus ou fichiers inconnus sur l'appliance ; l'avis lu n'en donne pas d'indicateurs.
- **Remonter du symptôme à la cause :** (1) version de vCenter par rapport à **9.1.2.0100 / 9.0.2.0400 / 8.0 U3n** ; (2) interface de gestion exposée ? (3) comptes administrateurs : **qui, depuis quand** ; (4) **les deux avis** traités.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| injection de commandes (OS) | OS command injection (CWE-78) | l'attaquant fait exécuter des commandes |
| authentifié | authenticated | exige un compte |
| privilèges élevés requis | privileges required: high (`PR:H`) | explique un score modéré |
| gravité « Important » | "Important" severity | niveau intermédiaire des avis Broadcom |
| matrice de réponse | response matrix | versions corrigées par branche |
| correctif asynchrone | async patch | pour Cloud Foundation 5.x |
| contournement | workaround | ici : aucun |
| falsification de requête côté serveur | server-side request forgery (SSRF) | CVE-2026-149567 |
| flux de travail d'envoi de courriel | sendmail workflow | composant fautif |
| enchaînement de failles | vulnerability chain | deux failles combinées |
| catalogue des vulnérabilités exploitées | KEV catalog | « exploitée » constatée |
| administrateur | administrator | compte à privilèges élevés |
| version corrigée | fixed version | 9.1.2.0100, 9.0.2.0400, 8.0 U3n |
Faux amis : « Important » (Broadcom) ≠ « important » (courant) ; « authentifié » ≠ « sûr » ; « corrigé en 0011 » ≠ « corrigé en 0012 » ; « vCenter » (gestion) ≠ « ESX » (hyperviseur) : l'avis couvre les deux.

## 6. Comment le dire juste
- **Collègue :** « La faille sendmail n'est notée que 7,2 parce qu'il faut être admin, mais elle est exploitée ; et l'accès admin, la faille vmdir du mois dernier peut le donner. On traite les deux avis ensemble. »
- **Éditeur (EN) :** "Please confirm that vCenter 9.0.2.0400 (or 8.0 U3n) also contains the fixes of VMSA-2026-0011, and whether administrator accounts created before patching must be reviewed or rotated."
- **Ticket (EN) :** "vCenter VMSA-2026-0012: CVE-2026-149566 (sendmail command injection, admin required, CVSS 7.2) in CISA KEV since 2026-12-30, due 2027-01-02; no workaround. Fixed: 9.1.2.0100 / 9.0.2.0400 / 8.0 U3n. Checks: installed build; management interface exposure; review administrator accounts; also confirm VMSA-2026-0011 (CVE-2026-123903) is fixed."

## 7. Exercice (lecture seule, 20 min)
À partir de la matrice : (1) un vCenter 9.0.2.0300 est-il corrigé pour VMSA-2026-0012 ? pour VMSA-2026-0011 ? (2) Pourquoi le CVSS 7,2 n'écarte-t-il pas l'urgence ? (3) Que dois-tu vérifier en plus de la version ? **Aucune manipulation.**
<details><summary>Solution</summary>
(1) 9.0.2.0300 était la version corrigée de VMSA-2026-0011 (fiche du 16 déc.) mais **pas** de VMSA-2026-0012, dont la version corrigée pour 9.0.x est **9.0.2.0400** : il faut monter plus haut. (2) Parce que la faille est **exploitée** (catalogue CISA) et que le privilège requis peut être obtenu par une autre faille ou un compte compromis. (3) L'exposition de l'interface de gestion et **la liste des comptes administrateurs** (qui, depuis quand), ainsi que l'application de l'autre avis.
</details>

## 8. Révision espacée
Hier (`ANALYZE TABLE`) : 1) Quelle différence entre `ANALYZE <requête>` et `ANALYZE TABLE` ? 2) Pourquoi les EITS vieillissent-elles ? Il y a sept jours (24 déc., Veeam VSPC) : 3) À partir de quel build la KB4893 considère-t-elle les failles corrigées ?

## 9. Questions de contrôle
1. Que signifie `PR:H` et pourquoi explique-t-il le score de 7,2 ? 2. Quelles sont les versions corrigées de VMSA-2026-0012 pour vCenter 9.1, 9.0 et 8.0 ? 3. Pourquoi traiter VMSA-2026-0011 et VMSA-2026-0012 ensemble ?
<details><summary>Réponses</summary>
1. Privilèges élevés requis : l'attaquant doit être administrateur, ce qui abaisse le score. 2. 9.1.2.0100, 9.0.2.0400, 8.0 U3n. 3. Une faille du premier (vmdir) permet de créer un administrateur, ce que la seconde exige (déduction, non affirmée par les avis) ; et les deux sont au catalogue des vulnérabilités exploitées.
</details>

## 10. Sources (consultées le 2026-12-31)
- Broadcom, VMSA-2026-0012.1 (publié 2026-12-17, mis à jour 2026-12-18) : https://support.broadcom.com/web/ecx/support-content-notification/-/external/content/SecurityAdvisories/0/39937 — description 3l, vecteur, matrice de réponse.
- CISA KEV (flux JSON, CVE-2026-149566 ajoutée le 2026-12-30) : https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
- NVD CVE-2026-149566 (CVSS v3.1 7,2) : https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=CVE-2026-149566
- Fiche du 16 déc. (VMSA-2026-0011, CVE-2026-123903). Enchaînement possible : déduction personnelle, non issue des avis.
