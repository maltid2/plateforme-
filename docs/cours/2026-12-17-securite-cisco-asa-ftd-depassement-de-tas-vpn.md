# Fiche — Cisco ASA / FTD CVE-2026-131524 : un dépassement de tampon dans le serveur web du VPN

*Piste : sécurité de l'infrastructure · jeudi 17 décembre 2026 · lecture : 25 min · sujet pris dans l'avis marquant de la semaine (éditeur de ta liste, exploitation active, avis lu en entier)*

> **Rappel :** lecture d'avis. Tu ne testes rien, tu n'envoies aucune requête vers un équipement. **Vérifier une version et la configuration de tes propres pare-feu en lecture** est de l'exploitation normale ; tout le reste de la fiche se fait sur papier.

## 1. Pourquoi ce mécanisme
Mardi dernier, l'avis Cisco ESA montrait une **chaîne** de faiblesses. Celui-ci est l'inverse : **une seule faille mémoire**, mais sur un équipement dont le rôle est d'être **exposé à Internet** (le VPN d'accès distant d'un pare-feu). Il t'apprend à lire deux choses dans un avis : le **score maximal (10,0)** et la **table des configurations vulnérables**, qui décide à elle seule si tu es concerné.

## 2. Le mécanisme (source : avis Cisco `cisco-sa-asaftd-vpn-rce-r4rHZ4QV`, lu le 2026-12-17)
**Ce que dit l'avis :**
- Produits : **Cisco Secure Firewall ASA Software** et **Cisco Secure Firewall Threat Defense (FTD) Software** (pas FMC : « does not affect Cisco Secure FMC Software »).
- Composant : le **serveur web du VPN** (*VPN web server*).
- Cause : « improper handling of an internal buffer » ; référencée **CWE-122** (dépassement de tampon sur le tas, *heap-based buffer overflow*).
- Attaquant : **non authentifié, à distance**, par des **requêtes HTTP forgées**.
- Effet : soit un **plantage** (déni de service), soit l'**exécution de code arbitraire en tant que root**, « possibly resulting in the complete compromise of the affected device ».
- **Aucun contournement.** Les versions corrigées s'obtiennent par le **Cisco Software Checker** (l'avis ne les énumère pas dans le texte que j'ai lu).
- **Exploitation :** « In November 2026, the Cisco PSIRT became aware of active exploitation of this vulnerability. » Publication de l'avis : **2026-12-16**. Catalogue CISA KEV : ajoutée le **2026-12-16**, **échéance 2026-12-19**, `forensicTriage: Yes`.

**Le score 10,0.** Vecteur CVSS v3.1 de l'avis : `AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H`. Lecture : accès par le **réseau**, **faible complexité**, **aucun privilège**, **aucune interaction**, **étendue modifiée** (`S:C` : la compromission sort du composant vulnérable), impact **élevé** sur confidentialité, intégrité et disponibilité. C'est la combinaison qui atteint 10,0.

**La condition d'exposition (le point que tu dois lire).** L'équipement est vulnérable seulement s'il exécute une version vulnérable **et** a une fonctionnalité qui ouvre des **sockets d'écoute SSL** :
| Fonctionnalité | Configuration (colonne de l'avis) |
|---|---|
| IKEv2 Remote Access VPN (avec *client services*) | `crypto ikev2 enable <interface> client-services port <ports>` |
| SSL VPN | `webvpn` puis `enable <interface>` |
Sur FMC / FDM, ces fonctions s'activent dans *Devices > VPN > Remote Access* (FMC) ou *Device > Remote Access VPN* (FDM), d'après l'avis.

**Qu'est-ce qu'un dépassement de tampon sur le tas ?** (connaissance générale, hors avis) Le programme réserve une zone de mémoire de taille fixe (*heap*), puis y écrit plus d'octets que prévu à partir d'une donnée reçue (ici une requête HTTP). Les octets en trop écrasent la mémoire voisine : au mieux le programme **plante** (déni de service), au pire l'attaquant **choisit** ce qui est écrit et détourne l'exécution (**code arbitraire**). Le détail exact de cette faille n'est pas dans l'avis et je ne l'invente pas.

## 3. Lecture du réel
Extrait authentique du **tableau de l'avis** :
```
Software Feature                                   Possible Vulnerable Configuration
IKEv2 Remote Access VPN (with client services)     crypto ikev2 enable <interface_name> client-services port <port_numbers>
SSL VPN                                            webvpn
                                                   enable <interface_name>
```
Lecture : colonne de gauche = **fonction** ; colonne de droite = ce que tu cherches dans `show running-config` ; l'avis précise que ces fonctions « could cause the SSL listen sockets to be enabled », c'est-à-dire que l'équipement **écoute** sur l'interface nommée. `<interface_name>` est le critère décisif : une interface **extérieure** (côté Internet) rend l'équipement atteignable par un inconnu ; une interface **interne** limite l'exposition (sans l'annuler).
Je n'ai **pas** de sortie `show running-config` ni de liste de versions corrigées à te montrer : ne devine pas la version à viser, utilise le **Software Checker** de Cisco avec ta version exacte.

## 4. Ce qui casse, et le symptôme
- **« On n'a pas de VPN, donc on n'est pas concerné »** : faux si **IKEv2 avec client services** ou **webvpn** est activé, même pour un usage limité. À lire dans la configuration, pas dans les souvenirs.
- **« C'est un pare-feu, il est protégé »** : ici la faille est **dans** le service exposé du pare-feu lui-même.
- **Plantage inexpliqué du pare-feu** (redémarrage, rechargement) : peut être un essai d'exploitation raté ; le déni de service est l'effet documenté à côté de l'exécution de code. À remonter au TAC et à croiser avec les journaux.
- **Corrigé = sain ?** Non, si l'exploitation a précédé (déclarée **depuis novembre**) : conserver les journaux, ne pas se contenter de mettre à jour ; l'avis ne donne pas d'indicateurs de compromission que j'aie lus.
- **Remonter du symptôme à la cause** : exposition (interface, fonction) → version → correctif → traces (redémarrages, connexions VPN anormales).

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| dépassement de tampon sur le tas | heap-based buffer overflow (CWE-122) | écriture au-delà de la zone réservée |
| exécution de code arbitraire | arbitrary code execution | l'attaquant fait exécuter ses instructions |
| déni de service | denial of service (DoS) | plantage / indisponibilité |
| accès distant (VPN) | remote access VPN | |
| serveur web du VPN | VPN web server | écoute HTTPS/SSL |
| socket d'écoute | listen socket | port ouvert en attente de connexions |
| configuration vulnérable | vulnerable configuration | condition d'exposition |
| score de base | base score (CVSS) | 10,0 = maximum |
| étendue modifiée | scope changed (`S:C`) | l'impact dépasse le composant |
| correctif / version corrigée | fixed release | « First Fixed » dans le Software Checker |
| contournement | workaround | ici : aucun |
| exploitation active | active exploitation | déclarée par Cisco et CISA |
| pare-feu de nouvelle génération | next-generation firewall (NGFW) | ASA/FTD |
| outil de vérification de logiciel | Cisco Software Checker | donne la « première version corrigée » |
Faux amis : « VPN » (la fonction) ≠ « serveur web du VPN » (le composant fautif) ; « score 10 » ≠ « tout pare-feu est touché » (la configuration décide) ; « ASA » ≠ « FTD » (même famille matérielle possible, logiciels différents : l'avis couvre les deux).

## 6. Comment le dire juste
- **Collègue :** « Le CVE du jour sur les ASA/FTD n'est pas lié à une version seule : il faut que `webvpn` ou IKEv2 avec client services soit activé sur une interface. Je regarde la config, puis le Software Checker. »
- **Éditeur (EN) :** "Our ASA runs `webvpn` enabled on the outside interface. Please confirm the first fixed release for our exact version and whether there are indicators of compromise we should check, given exploitation since November."
- **Ticket (EN) :** "Cisco ASA/FTD CVE-2026-131524 (actively exploited, CVSS 10.0, KEV due 2026-12-19, no workaround). Checks: software version; `webvpn`/`crypto ikev2 ... client-services` enabled on which interface; Software Checker for first fixed release. Plan: upgrade in the next maintenance window; review logs for unexpected reloads."

## 7. Exercice (lecture seule, 20 min)
Trois configurations **inventées par moi pour l'exercice** (pas des sorties réelles) : (A) `webvpn` / `enable outside` ; (B) aucun VPN, uniquement des règles d'accès ; (C) `crypto ikev2 enable inside client-services port 443`. (1) Lesquelles correspondent au tableau de l'avis ? (2) Laquelle est la plus exposée à Internet, si `outside` est l'interface Internet ? (3) Que fais-tu pour B ?
<details><summary>Solution</summary>
(1) A et C correspondent au tableau (SSL VPN ; IKEv2 avec client services), B non. (2) A : `outside` est l'interface côté Internet. C n'écoute que sur `inside` : exposition moindre, mais **à corriger aussi** si la version est vulnérable. (3) B : ne répond pas à la condition de l'avis ; vérifie quand même qu'il n'y a pas d'autre fonction listée dans l'avis complet et qu'aucun autre avis ne le concerne. Les versions corrigées ne figurent pas dans ce que j'ai lu : Software Checker.
</details>

## 8. Révision espacée
Hier (`ANALYZE`) : 1) Que signifient `r_rows` et `r_filtered` ? 2) Pourquoi ne pas lancer `ANALYZE UPDATE` sur des données de production ? Il y a sept jours (10 déc., Cisco ESA) : 3) Quelle version du moteur Anti-Spam corrige CVE-2026-131530 ?

## 9. Questions de contrôle
1. Qu'est-ce qu'un dépassement de tampon sur le tas, en une phrase ? 2. Quelles deux fonctions rendent un ASA/FTD vulnérable d'après l'avis ? 3. Pourquoi consulter le Software Checker plutôt que deviner la version corrigée ?
<details><summary>Réponses</summary>
1. Une écriture au-delà de la zone de mémoire réservée sur le tas, déclenchée par une donnée reçue. 2. IKEv2 Remote Access VPN avec client services, et SSL VPN (`webvpn`). 3. L'avis renvoie à l'outil pour la « première version corrigée » de chaque version installée.
</details>

## 10. Sources (consultées le 2026-12-17)
- Cisco Security Advisory `cisco-sa-asaftd-vpn-rce-r4rHZ4QV` (v1.0, 2026-12-16) : https://sec.cloudapps.cisco.com/security/center/content/CiscoSecurityAdvisory/cisco-sa-asaftd-vpn-rce-r4rHZ4QV
- CISA KEV (flux JSON, version 2026.12.16) : https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
- NVD CVE-2026-131524 (CVSS v3.1 10,0, source Cisco) : https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=CVE-2026-131524
- Explication du dépassement de tampon : connaissance générale (non recoupée aujourd'hui).
