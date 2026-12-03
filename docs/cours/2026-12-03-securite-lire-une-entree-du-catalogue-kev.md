# Fiche — Lire une entrée du catalogue CISA KEV : ce que chaque champ dit, et ce qu'il ne dit pas

*Piste : sécurité de l'infrastructure · jeudi 3 décembre 2026 · lecture : 25 min*

> **Pourquoi cette fiche et pas un avis éditeur.** Aucun avis marquant nouveau n'est sorti cette semaine pour les éditeurs de ta liste : le catalogue n'a rien ajouté pour eux depuis le 20 novembre, et les pages d'avis Ivanti et CISA (directive BOD 26-04) m'ont été illisibles (page en JavaScript pour l'une, accès refusé 403 pour l'autre). Je prends donc le **catalogue lui-même**, que je lis chaque jour, comme sujet : le lire correctement est une compétence de veille.

## 1. Pourquoi ce mécanisme
Chaque matin ta veille s'appuie sur ce flux. Une entrée KEV (*Known Exploited Vulnerabilities*) n'est ni un avis éditeur, ni un score : c'est un **signalement de CISA** qu'une faille est exploitée, assorti d'une **échéance**. Mal lu, il fait soit paniquer pour un produit que tu n'as pas, soit croire qu'« absent du catalogue = sûr ».

## 2. Le mécanisme (lu dans le flux JSON, version 2026.11.30, le 2026-12-03)
Chaque entrée porte **douze champs** (lus dans le flux) : `cveID`, `vendorProject`, `product`, `vulnerabilityName`, `dateAdded`, `shortDescription`, `requiredAction`, `dueDate`, `knownRansomwareCampaignUse`, `notes`, `cwes`, `forensicTriage`.
**Mon calcul sur le flux** (80 entrées ajoutées depuis le 1ᵉʳ octobre 2026) : l'écart entre `dateAdded` et `dueDate` est de **3 jours** pour **62** entrées et de **14 jours** pour **18**. Sur les entrées plus anciennes (avant juin 2026), l'écart le plus fréquent est de **21 jours** (1025 entrées), puis 14 jours (249). `knownRansomwareCampaignUse` vaut `Unknown` pour 79 des 80 et `Known` pour une seule. `forensicTriage` vaut `Yes` pour 52 et `No` pour 28.
**Ce que j'en tire, sans plus :** les échéances récentes sont **beaucoup plus courtes** que par le passé, et le champ d'exploitation par un rançongiciel est **presque toujours inconnu** : son absence de « Known » ne veut rien dire.
**Ce que je ne peux pas affirmer :** le sens officiel exact de `forensicTriage` et la règle qui distingue 3 jours de 14 jours : ils relèvent de la directive BOD 26-04, que je n'ai pas pu lire. Je ne déduis pas de règle à partir des chiffres.
**Ce que le texte du flux dit lui-même** (champ `requiredAction`, lu) : « Apply mitigations in accordance with vendor instructions, ensuring compliance with CISA's BOD 26-04 Prioritizing Security Updates Based on Risk … and CISA's "Forensics Triage Requirements". Follow applicable BOD 26-04 guidance for cloud services or discontinue use of the product if mitigations are unavailable. Stakeholders are responsible for evaluating each asset's internet exposure and ensuring adherence to BOD 26-04 patching guidelines. » Retiens la dernière phrase : **c'est à toi d'évaluer l'exposition à Internet de chaque équipement**.
**Connaissance générale, non revérifiée aujourd'hui :** le catalogue est établi à l'attention des agences fédérales américaines ; l'échéance n'est donc pas une obligation pour toi, c'est **un repère de priorité**.

## 3. Lecture du réel
Entrée authentique (extraits du flux) : `cveID: CVE-2026-123890`, `vendorProject: Broadcom`, `product: VMware vCenter`, `vulnerabilityName: VMWare vCenter Authentication Bypass Using an Alternate Path or Channel Vulnerability`, `dateAdded: 2026-11-20`, `dueDate: 2026-11-23` (**3 jours**), `knownRansomwareCampaignUse: Unknown`, `forensicTriage: Yes`, `cwes: ["CWE-288"]`, `notes:` liens vers l'avis Broadcom, la directive et le NVD. Lecture champ par champ : les **deux noms** (éditeur et produit) servent à faire le lien avec ton inventaire ; `cwes` classe la **famille** du défaut (fiche du 26 novembre) ; `notes` renvoie vers **l'avis de l'éditeur** : **c'est là** que tu lis versions affectées et corrigées, pas dans le catalogue, qui ne les donne pas ; `dueDate` est un **repère**.

## 4. Ce qui casse, et le symptôme
- **« Pas dans le catalogue, donc pas exploité »** : faux. Le catalogue ne contient que ce que CISA a retenu.
- **Confondre date d'ajout et date de publication de l'avis** : `dateAdded` est la date d'ajout au catalogue ; l'avis éditeur peut être **bien plus ancien** (Synology DSM : avis de 2024, ajout en novembre 2026, fiche du 19 novembre).
- **Lire l'échéance comme ta propre échéance.**
- **Oublier de vérifier l'exposition** : un équipement non joignable depuis Internet n'a pas la même urgence qu'un portail exposé.
- **Absence de versions** : le catalogue ne dit pas lesquelles sont affectées.
Remonter : cherche ton équipement (éditeur/produit) → ouvre l'avis (`notes`) → relève ta version → est-il exposé ? → applique le correctif.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| catalogue des vulnérabilités exploitées | Known Exploited Vulnerabilities (KEV) catalog | liste tenue par CISA |
| date d'ajout / échéance | date added / due date | l'échéance n'est pas la tienne |
| action requise | required action | |
| utilisation connue par un rançongiciel | known ransomware campaign use | `Unknown` ≠ « non » |
| tri forensique | forensic triage | sens exact : directive non lue |
| classe de faiblesse | weakness class (CWE) | famille du défaut |
| exposition à Internet | internet exposure | à évaluer par équipement |
| contournement | mitigation / workaround | |
| avis de l'éditeur | vendor advisory | source des versions |
| priorisation | prioritization | |
| inventaire | asset inventory | ce que **tu** dois tenir |
| exploitation active | active exploitation | |
Faux amis : « KEV » ≠ « CVE » ; « critique » (score) ≠ « exploitée » (catalogue) : deux informations différentes.

## 6. Comment le dire juste
- **Collègue :** « L'entrée est au catalogue des failles exploitées : je regarde si on a le produit, la version, et s'il est joignable depuis Internet. »
- **Prestataire (EN) :** "This CVE is in the CISA KEV catalog. Could you confirm whether our product and version are affected according to the vendor advisory, and whether the interface is exposed to the Internet?"
- **Ticket (EN) :** "KEV entry <CVE> (due date <date>, set by CISA). Check: inventory match (vendor/product), version vs. vendor advisory, internet exposure, patch or mitigation, log review."

## 7. Exercice (20 min, lecture seule, aucun test sur un équipement)
Prends **trois entrées** du catalogue de la semaine (flux JSON ou page du catalogue) : pour chacune, écris (1) l'éditeur et le produit, (2) si tu les as dans ton inventaire (oui, non, je ne sais pas), (3) où tu irais lire les versions.
<details><summary>Solution</summary>
Pour (3) la réponse est toujours : l'avis de l'éditeur, lié dans `notes`. Si tu réponds « je ne sais pas » en (2), c'est un défaut d'inventaire, pas de veille : c'est un bon résultat d'exercice.
</details>

## 8. Révision espacée
Hier (Index Condition Pushdown) : 1) Que signifie `Using index condition` ? 2) Que mesure `attempts − match` ? Il y a sept jours (26 nov, chemin alternatif) : 3) Que décrit CWE-288 ?

## 9. Questions de contrôle
1. Où lis-tu les versions affectées d'une entrée KEV ? 2. L'échéance KEV est-elle la tienne ? 3. Que signifie `knownRansomwareCampaignUse: Unknown` ?
<details><summary>Réponses</summary>
1. Dans l'avis de l'éditeur (lien dans `notes`). 2. Non, c'est un repère de priorité fixé par CISA. 3. Qu'aucune utilisation par un rançongiciel n'est connue à ce jour : pas qu'il n'y en a pas.
</details>

## 10. Sources (consultées le 2026-12-03)
- CISA, catalogue KEV (flux JSON, version 2026.11.30) : https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json — champs, entrées, `requiredAction`.
- CISA, BOD 26-04 : https://www.cisa.gov/news-events/directives/bod-26-04-prioritizing-security-updates-based-risk — **non lisible** (403) ; contenu non reproduit.
- Ivanti, avis CVE-2026-104935 : **non lisible** (page en JavaScript) ; déjà consigné dans `veille.md`.
