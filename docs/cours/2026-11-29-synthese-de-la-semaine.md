# Synthèse de la semaine du 23 au 29 novembre 2026

*Dimanche : consolidation, pas de nouveau sujet. Lecture : 25 min, bloc d'anglais compris (le test blanc n°2 est prévu aujourd'hui dans le plan).*

## 1. Les fiches de la semaine, par thème

### Réseau
- [23 nov — Table MAC contre table ARP](2026-11-23-table-mac-contre-table-arp.md) : ARP relie une IP à une MAC (hôte/routeur, RFC 826 lue) ; la table MAC relie une MAC à un port (commutateur, partie non revérifiée à la source).

### Active Directory et SQL
- [24 nov — SPN : quel compte porte le service](2026-11-24-active-directory-spn-quel-compte-porte-le-service.md) : un SPN est inscrit sur un seul compte, unique dans la forêt ; erreurs `KDC_ERR_S_PRINCIPAL_UNKNOWN` et `KDC_ERR_PRINCIPAL_NOT_UNIQUE`.
- [25 nov — Sous-requêtes `IN` et semi-jointure](2026-11-25-sql-sous-requetes-in-et-semi-jointure.md) : une `IN (SELECT …)` dans le `WHERE` est une semi-jointure ; la ligne externe sort une seule fois.

### Sécurité de l'infrastructure, projet, poste de travail
- [26 nov — Chemin alternatif d'authentification (Expressway, vCenter)](2026-11-26-securite-chemin-alternatif-expressway-et-vcenter.md) : CWE-288 et CWE-798 ; versions corrigées X15.5.20, 9.1.1.0200, 9.0.2.0200, 8.0 U3m.
- [27 nov — Relire un outillage tiers embarqué](2026-11-27-relire-un-outillage-tiers-embarque-competences-et-mod.md) : compétences et mod `blast-radius` ; provenance, licence, ce qui s'exécute.
- [28 nov — Session sans contrôleur de domaine](2026-11-28-session-sans-controleur-identifiants-en-cache.md) : identifiants en cache, 10 par défaut sur un poste client, entrée la plus ancienne écrasée.

## 2. Fil rouge de la semaine
1. **Le contrôle se fait là où on ne regarde pas.** Le canal de cluster d'un Expressway, le service d'annuaire d'un vCenter, le hook embarqué dans le dépôt : chaque fois, une porte secondaire plus discrète que l'interface principale.
2. **Un identifiant ne vaut que par ce qui le relie à un compte, un port, un domaine.** SPN → compte, MAC → port, session en cache → entrée mémorisée. Quand la liaison manque, le symptôme est un échec d'accès, pas une panne visible.
3. **Il faut dire ce qu'on n'a pas lu.** Guides Cisco illisibles (fiche du 23), avis SonicWall illisible (semaine précédente), 528 lignes de hook non relues en entier (fiche du 27) : la fiche le signale chaque fois.

## 3. Mise en situation
Un portable de télétravail n'ouvre plus la session de son utilisateur hors du réseau de l'entreprise ; l'utilisateur dit aussi qu'une application interne « demande un mot de passe alors qu'elle ne le faisait pas ». Écris en quatre phrases l'ordre de tes vérifications.
<details><summary>Une réponse possible</summary>
D'abord l'ouverture de session hors ligne : ce compte a-t-il déjà ouvert une session en ligne sur ce portable, et combien d'autres comptes depuis (identifiants en cache, 10 par défaut) ? Ensuite l'accès au domaine (DNS, VPN, DC locator). Pour l'application : le SPN du service est-il présent, sur un seul compte (repli sur NTLM ou mot de passe quand Kerberos échoue) ? Enfin la table ARP du poste si l'application interne joint une mauvaise machine.
</details>

## 4. Anglais de la semaine (bloc du dimanche)

Examen B2 écrit le **4 janvier 2027**, dans environ **cinq semaines**. **Aucune copie ne m'est parvenue** depuis le début du plan : sans écrit, je ne peux ni corriger ni estimer ton niveau, et le test blanc n°1 (8 novembre) n'a donc pas pu être noté.

### 4.1 Quinze termes de la semaine
| English | Français | Exemple court |
|---|---|---|
| service principal name (SPN) | nom principal de service | "a unique identifier of a service instance" |
| sign-in account | compte de connexion | "the service sign-in account" |
| to register | inscrire / enregistrer | "registered on only one account" |
| duplicate | doublon | "a duplicate SPN" |
| subquery | sous-requête | "an IN subquery" |
| semi-join | semi-jointure | |
| to flood | inonder | "the switch floods the frame" |
| MAC address table | table d'adresses MAC | |
| ARP cache | cache ARP | |
| alternate path or channel | chemin ou canal alternatif | "an alternate path that does not require authentication" |
| hard-coded credentials | identifiants codés en dur | |
| cached credentials | identifiants en cache | "logged on using cached account information" |
| to overwrite | écraser | "overwrites the oldest cached sign-in" |
| vendored (code) | code embarqué dans le dépôt | |
| license | licence | "no license file of its own" |
Piège : *to register* ≠ « s'enregistrer » seulement ; *cache* se prononce comme *cash*.

### 4.2 Texte à trous (9 trous) : page Microsoft Learn « Service principal names », lue le 2026-11-24
Phrases **authentiques** de la page ; neuf mots ôtés.

> A service principal name (SPN) is a (1)\_\_\_\_\_ identifier of a service instance. Kerberos authentication uses SPNs to (2)\_\_\_\_\_ a service instance with a service sign-in account. Doing so (3)\_\_\_\_\_ a client application to request service authentication for an account even if the client doesn't have the account name.
> Before the Kerberos authentication service can use an SPN to (4)\_\_\_\_\_ a service, the SPN must be registered on the account object that the service instance uses to sign in. A given SPN can be registered on only one (5)\_\_\_\_\_. If the sign-in account of a service instance (6)\_\_\_\_\_, the SPNs must be re-registered under the new account.
> An SPN must be unique in the (7)\_\_\_\_\_ in which it is registered. If it is not unique, (8)\_\_\_\_\_ will (9)\_\_\_\_\_.

<details><summary>Réponses</summary>
(1) unique · (2) associate · (3) allows · (4) authenticate · (5) account · (6) changes · (7) forest · (8) authentication · (9) fail. Pièges : *associate … with* ; *allows … to* + verbe ; *will fail* (futur après « if » au présent). Si ta réponse diffère mais reste correcte, note-la.
</details>

### 4.3 Test blanc n°2 (prévu aujourd'hui : 30 min, chronométré, sans dictionnaire)
*Texte rédigé par moi pour l'exercice, pas un sujet de l'école : je n'ai pas le format officiel.*

> **Case study — The laptop that could not sign in.** A remote worker tried to sign in to a company laptop at home, without the VPN. The laptop displayed a message saying that the domain was not available. A colleague had signed in to the same laptop three weeks earlier, and his account worked offline. The support team found that the laptop keeps the sign-in information of the last ten users and overwrites the oldest one when an eleventh user signs in. The remote worker had signed in on that laptop only once, six weeks before, and several other people had used it since. The team decided to ask the worker to connect to the VPN and sign in once, and to document the rule for the other laptops.

**Questions (réponds en anglais, phrases complètes) :**
1. Why could the first worker not sign in? (1 phrase, 15 mots maximum)
2. Why did the colleague's account work offline? (1 phrase)
3. Which two actions did the team choose? (2 phrases courtes)
4. **Open question (80 à 100 mots) :** Would you change the number of cached sign-ins on these laptops? Give two arguments for and one against.
<details><summary>Corrigé et grille</summary>
1. His sign-in information had probably been overwritten, because more than ten other users had signed in since. (Le texte dit « several other people » : « probably » est la bonne prudence.) 2. Because he had signed in recently, so his information was still stored on the laptop. 3. They asked the worker to connect to the VPN and sign in once, and they documented the rule for the other laptops. 4. Réponse libre : arguments pour (plus d'utilisateurs hors ligne, moins d'appels au support), contre (plus d'informations sensibles stockées localement ; la documentation Microsoft note que les bases de référence ne recommandent pas de configurer ce réglage). Grille : instructions et contenu, ton, enchaînement des idées (connecteurs), lexique, grammaire.
</details>

### 4.4 Consigne de rédaction (toujours en attente)
**120 à 150 mots** : « Explain to a colleague, in a ticket, why the administrative interface of a network appliance should not be reachable from the Internet. » Au moins cinq mots de 4.1. **Envoie-la dans la conversation.**

### 4.5 Calendrier
**20 décembre :** test blanc n°3 en conditions réelles. **4 janvier 2027 :** examen. Si le temps manque, dis-le-moi : je réduis le plan plutôt que de laisser le calendrier glisser sans trace.

## 5. Mise à jour du plan (30 novembre au 6 décembre)
- **Lundi 30 — réseau :** sujet à confirmer (par exemple DHCP, ce qui se passe entre la demande et l'adresse reçue ; ou le protocole 802.1X si la documentation est lisible).
- **Mardi 1er déc. — Active Directory :** sujet selon tes réponses au calibrage ; sans réponse, je poursuis au niveau de départ.
- **Mercredi 2 — SQL :** index couvrants ou plan d'exécution d'une sous-requête (suite du 25 nov).
- **Jeudi 3 — sécurité de l'infrastructure :** avis marquant de la semaine, **si l'avis de l'éditeur est lisible**.
- **Vendredi 4 — projet.** **Samedi 5 — poste de travail.** **Dimanche 6 — synthèse.**
- **À noter :** le 2ᵉ mardi de décembre tombe le **8 décembre** (Patch Tuesday) ; le point mensuel « Métier » est prévu le premier lundi du mois (**7 décembre**).
- **Échéances CISA ouvertes sur ta liste :** aucune nouvelle ; vCenter CVE-2026-123890 et Cisco Expressway CVE-2026-76466 (échéance du 23 novembre passée) restent à vérifier si ce n'est pas fait.
- **Calibrages AD et SQL :** toujours en attente ; aucune réponse reçue.
- **Fenêtre glissante de 10 jours sur `veille.md` :** non appliquée, en attente de ta confirmation.

## 6. Sources
Fiches liées (sources dans chacune). Consultés le 2026-11-29 : catalogue CISA KEV (`catalogVersion` 2026.11.27, 1808 entrées, **inchangé depuis le 28 novembre**) ; Microsoft Learn, « Service principal names » (lu le 2026-11-24) : https://learn.microsoft.com/en-us/windows/win32/ad/service-principal-names
