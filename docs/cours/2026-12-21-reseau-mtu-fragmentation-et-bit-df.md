# Fiche — MTU, fragmentation et bit DF : pourquoi « le ping passe mais le transfert se bloque »

*Piste : réseau et commutation · lundi 21 décembre 2026 · lecture : 25 min · sources : RFC 791, RFC 792, RFC 1191 (lues le 2026-12-21)*

> **Rappel :** observations dans **Packet Tracer / GNS3 ou ton laboratoire**. Pas de test de taille de paquets sur le réseau de ton employeur.

## 1. Pourquoi ce mécanisme
Fiche du 14 déc. : à chaque saut, le routeur crée une **nouvelle trame**. Mais cette trame doit **tenir** dans la liaison de sortie. Quand elle ne tient pas, deux comportements possibles : fragmenter, ou jeter et prévenir. Savoir lequel se produit explique des pannes qu'on rencontre avec les VPN, les tunnels et certains liens : petits paquets (ping, DNS) qui passent, gros transferts qui se figent.

## 2. Le mécanisme
**Vocabulaire de base (connaissance générale) :** le **MTU** (*maximum transmission unit*) d'un lien est la taille maximale d'un **paquet IP** (en-tête IP compris, en-têtes de couche liaison exclus) qu'il peut transporter. Le **PMTU** (*path MTU*) est le plus petit MTU rencontré sur **tout le chemin**.

**Le bit DF (RFC 791).** Le champ « flags » de l'en-tête IP contient le bit **DF** : « 0 = May Fragment, 1 = Don't Fragment ». RFC 791 : « If the Don't Fragment flag (DF) bit is set, then internet fragmentation of this datagram is NOT permitted, although it may be discarded. »
- **DF = 0** : un routeur dont le lien de sortie est trop petit **fragmente** le paquet (étape 9 du transfert, fiche du 14 déc. : la fragmentation a lieu après le choix de l'interface de sortie) ; le destinataire **réassemble**.
- **DF = 1** : le routeur **ne fragmente pas** : il **jette** le paquet et renvoie un message ICMP.

**Le message ICMP (RFC 792).** *Destination Unreachable*, **Type 3**, avec **Code 4 = « fragmentation needed and DF set »** (code 0 réseau, 1 hôte, 2 protocole, 3 port injoignables).

**La découverte du PMTU (RFC 1191).** « The basic idea is that a source host initially assumes that the PMTU of a path is the (known) MTU of its first hop, and sends all datagrams on that path with the DF bit set. If any of the datagrams are too large to be forwarded without fragmentation by some router along the path, that router will discard them and return ICMP Destination Unreachable messages with a code meaning "fragmentation needed and DF set". Upon receipt of such a message (henceforth called a "Datagram Too Big" message), the source host reduces its assumed PMTU for the path. »
- **Amélioration de la RFC 1191 :** le message d'origine ne disait pas **quel** MTU était trop petit ; la RFC fait indiquer par le routeur le **Next-Hop MTU** dans les 16 bits de poids faible du champ « unused ». « The size in octets of the largest datagram that could be forwarded, along the path of the original datagram, without being fragmented at this router. The size includes the IP header and IP data, and does not include any lower-level headers. »
- **La source** réduit son estimation (elle doit éviter de provoquer d'autres messages : réduire la taille des datagrammes, ou cesser de poser DF).
- **Elle réessaie périodiquement** à plus grand : « To detect increases in a path's PMTU, a host periodically increases its assumed PMTU », ce qui provoque presque toujours des jets et des messages, donc « it should be done infrequently ».

## 3. Lecture du réel
Extrait authentique (RFC 1191, § 4) du message **Datagram Too Big** :
```
|   Type = 3    |   Code = 4    |           Checksum            |
|           unused = 0          |         Next-Hop MTU          |
|      Internet Header + 64 bits of Original Datagram Data      |
```
Lecture : `Type = 3` (Destination Unreachable) ; **`Code = 4`** (fragmentation requise mais DF posé) ; `Checksum` ; **`unused = 0`** : 16 bits de poids fort à zéro ; **`Next-Hop MTU`** : le **plus grand paquet** que ce routeur peut envoyer sur le saut suivant (en-tête IP compris) ; la dernière ligne : l'**en-tête IP du paquet d'origine plus 64 bits de données**, pour que la source retrouve la connexion concernée. Un routeur ancien peut mettre 0 dans `Next-Hop MTU` : la source doit alors deviner (la RFC propose une table de « plateaux » de MTU courants).
Je n'ai pas de capture réelle à te montrer ; l'exercice se fait en simulation.

## 4. Ce qui casse, et le symptôme
- **Message ICMP filtré** (déduction du mécanisme, non issue de la RFC lue) : si un pare-feu bloque les ICMP *Destination Unreachable*, la source **ne reçoit jamais** « fragmentation needed » ; elle continue d'envoyer de gros paquets DF qui sont jetés. **Symptôme typique :** les petits paquets passent (ping simple, handshake TCP, DNS) ; les gros transferts (téléchargement, certificat TLS, page lourde) **se figent**. Piste : tester avec des tailles croissantes **dans le laboratoire**, regarder si l'ICMP type 3 code 4 circule.
- **Lien avec un MTU réduit par un tunnel** (VPN, encapsulation) : l'encapsulation ajoute des octets, le MTU effectif du tunnel est plus petit que celui du lien physique (principe général).
- **DF jamais posé** : pas de découverte ; fragmentation chez les routeurs (coûteuse, et le réassemblage se fait au destinataire).
- **« MTU de 1500 » partout** : valeur courante pour Ethernet (connaissance générale) ; ce n'est pas vrai sur tout le chemin.
- **Remonter du symptôme à la cause :** (1) la panne dépend-elle de la **taille** ? (2) le bit DF est-il posé ? (3) l'ICMP type 3 code 4 est-il reçu ? (4) quel lien du chemin a le plus petit MTU (un tunnel ?).

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| unité de transfert maximale | maximum transmission unit (MTU) | taille max d'un paquet IP sur un lien |
| MTU du chemin | path MTU (PMTU) | le plus petit MTU du chemin |
| bit « ne pas fragmenter » | Don't Fragment (DF) bit | 1 = interdit de fragmenter |
| fragmentation | fragmentation | découpage d'un paquet trop gros |
| réassemblage | reassembly | par le destinataire |
| découverte du PMTU | Path MTU Discovery (PMTUD) | RFC 1191 |
| « datagramme trop grand » | "Datagram Too Big" | ICMP type 3, code 4 |
| MTU du saut suivant | Next-Hop MTU | champ ajouté par la RFC 1191 |
| inaccessible (destination) | destination unreachable | ICMP type 3 |
| tunnel | tunnel | ajoute des en-têtes, réduit le MTU utile |
| trou noir PMTUD | PMTUD black hole | ICMP filtré : la source ne sait pas |
| en-tête IP | IP header | |
| octet | octet / byte | |
| plateau de MTU | MTU plateau | valeurs courantes de la table RFC 1191 |
Faux amis : « MTU » (paquet IP, sans l'en-tête de liaison) ≠ « taille de trame Ethernet » ; « fragmentation » (IP) ≠ « segmentation » (TCP) ; « ping qui passe » ≠ « chemin sain ».

## 6. Comment le dire juste
- **Collègue :** « Le ping passe mais le transfert se fige : je soupçonne un MTU réduit sur le chemin (tunnel) et un ICMP « fragmentation needed » qui n'arrive pas. »
- **Prestataire (EN) :** "Small packets work but large transfers stall. Could you confirm the MTU of the tunnel interface and whether ICMP type 3 code 4 (fragmentation needed and DF set) is allowed through your firewall?"
- **Ticket (EN) :** "Large transfers hang over the VPN while ping succeeds. Suspected path MTU issue. Checks: packet size at which loss starts (lab replay), DF bit set, ICMP Destination Unreachable code 4 received or filtered, MTU of tunnel interface."

## 7. Exercice (Packet Tracer ou GNS3, laboratoire, 25 min)
Topologie PC1 — R1 — R2 — PC2, avec un lien R1–R2 dont tu **abaisses le MTU** dans le simulateur (réglage de laboratoire). **Avant d'agir**, prédis : (1) un ping de petite taille ; (2) un ping avec **DF posé** et une charge qui dépasse le MTU abaissé ; (3) le même ping **sans** DF. Observe en mode simulation : quel message revient, de quel routeur, avec quel code ? **Note ce que tu vois** (les simulateurs ne reproduisent pas tout). Remets les valeurs d'origine.
<details><summary>Solution</summary>
(1) Réponse normale. (2) Selon la RFC : le routeur dont le lien est trop petit **jette** le paquet et renvoie ICMP type 3 **code 4** avec le Next-Hop MTU ; la source voit une erreur « fragmentation needed ». (3) Sans DF : le routeur **fragmente**, le destinataire réassemble : la réponse arrive. **Je n'ai pas rejoué l'exercice** : le comportement exact de ton simulateur fait foi (certains ne gèrent pas le bit DF ou le Next-Hop MTU).
</details>

## 8. Révision espacée
Hier (synthèse) : 1) Que fait un routeur du TTL d'un paquet ? 2) Qu'est-ce qui reste identique d'un saut à l'autre ? Il y a sept jours (14 déc., routeur) : 3) Entre `10.144.0.0/16` et `10.144.2.0/24`, laquelle gagne pour `10.144.2.5` ?

## 9. Questions de contrôle
1. Que signifie DF = 1 ? 2. Quel message ICMP reçoit la source quand un routeur jette un paquet DF trop grand, et avec quel code ? 3. Pourquoi un ICMP filtré peut-il provoquer des transferts qui se figent ?
<details><summary>Réponses</summary>
1. Ne pas fragmenter : si le paquet est trop grand, le routeur le jette. 2. ICMP Destination Unreachable (type 3), code 4 « fragmentation needed and DF set », avec le Next-Hop MTU (RFC 1191). 3. La source ne reçoit jamais l'information : elle continue d'envoyer des paquets trop grands qui sont jetés.
</details>

## 10. Sources (consultées le 2026-12-21)
- RFC 791, « Internet Protocol » : https://www.rfc-editor.org/rfc/rfc791.txt — bit DF (§ flags), fragmentation interdite si DF = 1.
- RFC 792, « Internet Control Message Protocol » : https://www.rfc-editor.org/rfc/rfc792.txt — Destination Unreachable, Type 3, Code 4.
- RFC 1191, « Path MTU Discovery » (novembre 1990) : https://www.rfc-editor.org/rfc/rfc1191.txt — principe, Next-Hop MTU, réessai périodique. *(RFC ancienne, remplacée dans certains usages ; le comportement exact des équipements actuels peut différer.)*
- MTU de 1500 pour Ethernet, rôle des tunnels, « trou noir » ICMP : connaissance générale, non recoupée aujourd'hui.
