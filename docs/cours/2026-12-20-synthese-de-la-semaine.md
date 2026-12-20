# Synthèse de la semaine du 14 au 20 décembre 2026

*Dimanche : consolidation, pas de nouveau sujet. Lecture : 25 min, bloc d'anglais compris. Le **test blanc n°3** est prévu aujourd'hui (§ 4.3).*

## 1. Les fiches de la semaine, par thème

### Réseau et poste de travail
- [14 déc — Ce que fait un routeur d'un paquet](2026-12-14-reseau-ce-que-fait-un-routeur-d-un-paquet.md) : plus longue correspondance, TTL décrémenté, nouvelle trame à chaque saut, ICMP Time Exceeded (type 11, code 0).
- [19 déc — Pare-feu Windows : trois profils](2026-12-19-poste-pare-feu-windows-profils-reseau.md) : domaine (automatique, avec contrôleur détecté), privé, public (réseau non identifié) ; ne pas arrêter `MpsSvc`.

### Active Directory et SQL
- [15 déc — Canal sécurisé et mot de passe du compte machine](2026-12-15-active-directory-canal-securise-et-mot-de-passe-du-compte-machine.md) : changement par défaut tous les 30 jours ; `Test-ComputerSecureChannel` ; faux positifs sur un contrôleur.
- [16 déc — `ANALYZE` : estimation contre réalité](2026-12-16-sql-analyze-estimation-contre-realite.md) : `rows`/`r_rows`, `filtered`/`r_filtered` ; `ANALYZE` exécute vraiment la requête.

### Sécurité de l'infrastructure et projet
- [17 déc — Cisco ASA/FTD CVE-2026-131524](2026-12-17-securite-cisco-asa-ftd-depassement-de-tas-vpn.md) : dépassement de tampon sur le tas dans le serveur web du VPN ; CVSS 10,0 ; condition d'exposition = `webvpn` ou IKEv2 avec client services.
- [18 déc — « Vérifier puis utiliser »](2026-12-18-projet-verifier-puis-utiliser-dns-rebinding.md) : TOCTOU, DNS rebinding, issue #48.

## 2. Fil rouge de la semaine
1. **Ce qui est vérifié n'est pas forcément ce qui est utilisé.** Routeur (la table décide, pas l'adresse que tu crois), `rows` estimé contre `r_rows` observé, IP validée contre IP utilisée par le client, profil de pare-feu attendu contre profil réellement appliqué.
2. **La configuration décide de l'exposition.** Cisco ASA/FTD n'est vulnérable que si `webvpn` ou IKEv2 avec client services est actif ; une règle de pare-feu Windows ne s'applique que dans son profil.
3. **Un secret qui diverge casse la confiance.** Mot de passe de compte machine, correctif appliqué après une compromission : dans les deux cas, « ça a été réglé » ne prouve pas « c'est sain ».
4. **Dire ce qu'on n'a pas lu.** Avis FortiGuard illisible toute la semaine, avis Zyxel et KB Veeam non relus, aucune sortie `gpresult`/`Get-NetConnectionProfile` authentique : chaque fiche l'indique.

## 3. Mise en situation
Un utilisateur nomade ne peut plus ouvrir de session sur son portable depuis chez lui ; un collègue dit « c'est le pare-feu, on le coupe ». Écris en quatre phrases l'ordre de tes vérifications, sans arrêter le service de pare-feu.
<details><summary>Une réponse possible</summary>
D'abord l'heure et le DNS, puis la détection du contrôleur (sans lui, le profil retombe en public et d'autres règles s'appliquent). Ensuite le canal sécurisé (`Test-ComputerSecureChannel` : un `False` oriente vers un mot de passe de compte machine désynchronisé, par exemple après la restauration d'un instantané). Puis le profil réseau actif (`Get-NetConnectionProfile`) et la portée de la règle concernée. On n'arrête pas le service `MpsSvc` : la bonne méthode est de comprendre la règle ou de désactiver un profil en laissant le service actif.
</details>

## 4. Anglais de la semaine (bloc du dimanche)

Examen B2 écrit le **4 janvier 2027**, dans **deux semaines**. **Aucune copie ni réponse ne m'est parvenue depuis le début du plan** (test blanc n°1 du 8 novembre, n°2 du 29 novembre, rédaction de 120 à 150 mots demandée depuis le 6 décembre) : sans écrit de ta part, je ne peux ni corriger ni estimer ton niveau.

### 4.1 Quinze termes de la semaine
| English | Français | Exemple court |
|---|---|---|
| longest prefix match | plus longue correspondance | "the most specific route wins" |
| next hop | prochain saut | |
| hop count | nombre de sauts | |
| to decrement | décrémenter | "the router decrements the TTL" |
| secure channel | canal sécurisé | "the secure channel is broken" |
| machine account | compte machine | |
| estimate / observed | estimation / observé | "estimate versus observed rows" |
| to execute a statement | exécuter une instruction | |
| buffer overflow | dépassement de tampon | "a heap-based buffer overflow" |
| to exploit (a flaw) | exploiter (une faille) | "actively exploited" |
| workaround | contournement | "no workaround is available" |
| to validate | valider | |
| time-of-check / time-of-use | moment de la vérification / de l'usage | |
| profile | profil | "the Public profile" |
| unidentified network | réseau non identifié | |
Pièges : *to decrement* ≠ *to degrade* ; *estimate* (nom) se prononce autrement que *to estimate* (verbe) ; *hop* ≠ *hope*.

### 4.2 Texte à trous (9 trous) : page MariaDB « ANALYZE Statement », lue le 2026-12-16
Phrases **authentiques** de la page ; neuf mots ôtés.

> The ANALYZE statement will (1)\_\_\_\_\_ the optimizer, execute the statement, and then produce EXPLAIN output instead of the result (2)\_\_\_\_\_. The EXPLAIN output will be annotated with (3)\_\_\_\_\_ from statement execution. This lets one check how close the optimizer's estimates about the query plan are to the (4)\_\_\_\_\_. r_rows is an observation-based counterpart of the rows (5)\_\_\_\_\_. It shows how many rows were (6)\_\_\_\_\_ read from the table. ANALYZE UPDATE or ANALYZE DELETE will actually (7)\_\_\_\_\_ updates/deletes. The output of orders.r_rows=NULL shows that the table orders was never (8)\_\_\_\_\_. When this number is consistently far from the expectation, it may be (9)\_\_\_\_\_ to run ANALYZE TABLE.

<details><summary>Réponses</summary>
(1) invoke · (2) set · (3) statistics · (4) reality · (5) column · (6) actually · (7) make · (8) scanned · (9) time. Pièges : *the result **set*** ; *annotated **with*** ; *consistently **far from*** ; *it may be **time** to run*. Si ta réponse diffère mais reste correcte, note-la.
</details>

### 4.3 Test blanc n°3 (aujourd'hui : 35 min, chronométré, sans dictionnaire)
*Texte rédigé par moi pour l'exercice, pas un sujet de l'école : je n'ai pas le format officiel.*

> **Case study — The firewall that nobody patched.** On Tuesday morning, the security team of a small company read a vendor advisory about a flaw in the VPN feature of its firewalls. The flaw was rated 10 out of 10, and the vendor said that attackers had been using it since November. There was no workaround. Only one of the three firewalls had the remote-access feature enabled, and it faced the Internet. The team planned to upgrade that firewall during the next maintenance window, on Saturday night. A manager asked whether the other two firewalls also needed urgent attention. After checking their configuration, the team decided to upgrade them one week later, but to keep the logs of all three devices.

**Partie A — Compréhension (réponds en anglais, phrases complètes) :**
1. Why was the flaw considered very serious? (1 phrase, 15 mots maximum)
2. Why did the manager ask a question about the other two firewalls?
3. Which two decisions did the team make?

**Partie B — Expression écrite (120 à 150 mots) :** write an **email to the manager** explaining why upgrading the first firewall cannot wait until Saturday night, and what the team should do in the meantime. Use at least five words from 4.1.
<details><summary>Corrigé et grille</summary>
A1. The vendor rated it 10 out of 10 and said that attackers had been exploiting it since November, and no workaround existed. A2. Because only one of them had the remote-access feature enabled, so the others might not be exposed. A3. They decided to upgrade the exposed firewall on Saturday night and the other two one week later; they also decided to keep the logs of all three devices. B. Réponse libre : un bon email donne (1) le risque (exploitation active, aucun contournement, équipement exposé à Internet), (2) la demande (avancer la mise à jour), (3) les mesures en attendant (restreindre l'accès si possible, surveiller et conserver les journaux), avec formules d'email, connecteurs (*because, so, therefore, in the meantime*) et un registre poli. Grille : instructions et contenu, ton, enchaînement des idées, lexique, grammaire. **Le corrigé de la partie B reste indicatif : envoie ta copie pour que je la note.**
</details>

### 4.4 Consigne de rédaction (toujours en attente)
**120 à 150 mots** : « Explain to a colleague, in a ticket, why the administrative interface of a network appliance should not be reachable from the Internet. » **Envoie-la dans la conversation**, avec éventuellement la partie B du test blanc n°3.

### 4.5 Calendrier
**4 janvier 2027 :** examen. Pas de nouveau test blanc prévu avant : **si tu me renvoies une copie, je la corrige**. Si le temps manque, dis-le-moi : je réduis le plan plutôt que de laisser le calendrier glisser sans trace.

## 5. Mise à jour du plan (21 au 27 décembre)
- **Lundi 21 — réseau.** **Mardi 22 — Active Directory.** **Mercredi 23 — SQL.** **Jeudi 24 — sécurité de l'infrastructure** (avis marquant de la semaine si l'avis de l'éditeur est lisible). **Vendredi 25 — projet** (jour férié : fiche courte si rien n'a été livré). **Samedi 26 — poste de travail.** **Dimanche 27 — synthèse.**
- **À vérifier si ce n'est pas fait :** Cisco ASA/FTD CVE-2026-131524 (échéance KEV passée le 12-19) ; vCenter CVE-2026-123903 (12-18) ; Veeam VSPC CVE-2026-58072/58073, Fortinet FortiWeb CVE-2026-142383, Zyxel CVE-2022-0342 (12-19) ; Palo Alto PAN-OS CVE-2026-0342 (correctifs disponibles) ; Fortinet FortiManager/FortiAnalyzer CVE-2026-147577 (avis illisible depuis cette session) ; Exchange CVE-2026-145693 ; Mitel MiCollab (échéance 12-21, hors liste).
- **Calibrages AD et SQL :** toujours en attente ; aucune réponse reçue.
- **PR #54 (ATLAS, Next 16.4.6) :** toujours ouverte, redondante avec `main` ; décision de fermeture : à toi. **Issue #48** (garde SSRF) toujours ouverte, sans réponse.
- **Fenêtre glissante de 10 jours :** appliquée depuis le 15 décembre (1 section purgée par jour).
- **Point « Métier » mensuel :** différé depuis le 7 décembre faute de source lisible.

## 6. Sources
Fiches liées (sources dans chacune). Consultés le 2026-12-20 : catalogue CISA KEV (`catalogVersion` 2026.12.18, 1861 entrées, **inchangé depuis le 18 décembre**) ; MariaDB, « ANALYZE Statement » (lu le 2026-12-16) : https://mariadb.com/kb/en/analyze-statement/ ; état de `main` via `git log` sur `origin/main`.
