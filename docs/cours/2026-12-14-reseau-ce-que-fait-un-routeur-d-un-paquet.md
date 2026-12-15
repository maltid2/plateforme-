# Fiche — Ce que fait un routeur d'un paquet : meilleure correspondance, TTL et trame réécrite

*Piste : réseau et commutation · lundi 14 décembre 2026 · lecture : 25 min · source principale : RFC 1812 (juin 1995), lue le 2026-12-14*

> **Rappel :** observation uniquement, dans **Packet Tracer / GNS3** (ton fichier `projet plateforme.pkt`) ou à partir de captures de ton laboratoire. Aucune manipulation d'apprentissage sur le réseau de ton employeur.

## 1. Pourquoi ce mécanisme
Les fiches précédentes se sont arrêtées au commutateur (table MAC, 802.1Q, STP, agrégats) et à 802.1X. Le paquet qui **sort du VLAN** passe par un routeur (ou un commutateur de niveau 3). Comprendre ce qu'il **modifie** et ce qu'il **ne modifie pas** explique trois symptômes de terrain : « ça ping la passerelle mais pas plus loin », un `traceroute` qui s'arrête à un saut, et pourquoi la même adresse MAC de destination ne se retrouve jamais de bout en bout.

## 2. Le mécanisme (source : RFC 1812, § 5.2.1 et 5.3.1, 2.2.5)
**Ordre de traitement d'un paquet unicast à transférer** (RFC 1812, § 5.2.1.1 et 5.2.1.2). Étapes de la RFC, numérotation d'origine :
1. Le routeur **reçoit** le paquet de la couche liaison.
2. Il **valide l'en-tête IP** (avant toute autre action sur le contenu).
3. Il traite l'essentiel des options IP.
4. Il examine l'**adresse de destination** : trois cas : destiné au routeur (livraison locale) ; à transférer ; à transférer **et** copié en local.
5. Il détermine le **prochain saut** (*next hop*) et l'**interface de sortie**, « usually by looking up the packet's destination in the router's routing table ».
6. Il vérifie que le transfert est **permis** (adresses source et destination valides, contraintes administratives).
7. Il **décrémente le TTL d'au moins un et le vérifie**.
8–9. Il termine les options et fait la **fragmentation** si nécessaire (après le choix de l'interface de sortie).
10. Il détermine l'**adresse de couche liaison du prochain saut** (« mechanisms … Link Layer-dependent », par exemple ARP sur Ethernet, fiche du 23 novembre).
11. Il **encapsule** le paquet dans une **nouvelle trame** et la met en file sur l'interface choisie.
12. Il envoie une **redirection ICMP** si nécessaire.

**Le choix de la route : plus longue correspondance.** La RFC (§ 2.2.5) : « Routers must use the most specific matching route (the longest matching network prefix) when forwarding traffic. » Algorithme (§ 5.2.4.3) : *Basic Match* écarte les routes dont le préfixe ne correspond pas à l'adresse de destination ; *Longest Match* garde, parmi les restantes, celles qui ont la **plus grande longueur de préfixe**. Exemple de la RFC : destination `10.144.2.5`, préfixes `10.144.2.0/24`, `10.144.0.0/16`, `10.0.0.0/8` : **seul `10.144.2.0/24` est conservé**, parce que son préfixe est le plus long.

**Le TTL.** § 5.3.1 : chaque routeur qui traite un paquet **doit** décrémenter le TTL « by at least one » ; « the TTL is effectively a hop count limit on how far a datagram can propagate ». Si le TTL tombe à zéro (ou moins), le paquet **doit être jeté** et, si la destination n'est pas multicast, le routeur **doit** envoyer à la source un message **ICMP Time Exceeded, code 0** (« TTL Exceeded in Transit »). Un paquet à TTL non nul ne doit pas être jeté sous prétexte qu'un routeur suivant le fera tomber à zéro.

**Ce qui change à chaque saut, ce qui ne change pas** (conséquence des étapes 7, 10 et 11, et des adresses ci-dessus) :
| Élément | Change à chaque routeur ? |
|---|---|
| Adresse IP source et destination | **Non** (hors traduction d'adresses, sujet à part) |
| TTL | **Oui**, − 1 au moins |
| Trame Ethernet (adresses MAC source et destination) | **Oui** : nouvelle trame, MAC source = interface de sortie du routeur, MAC destination = prochain saut |
| Somme de contrôle de l'en-tête IP | **Oui**, puisque le TTL change *(déduction ; la RFC en parle dans la section sur la mise à jour d'en-tête, non relue ici)* |

## 3. Lecture du réel
Extrait authentique, **format du message ICMP Time Exceeded** (RFC 792, p. « Time Exceeded Message ») :
```
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|     Type      |     Code      |          Checksum             |
|                             unused                            |
|      Internet Header + 64 bits of Original Data Datagram      |
```
Lecture : `Type` = **11** ; `Code` = **0** « time to live exceeded in transit » (code 1 = délai de réassemblage de fragments dépassé) ; `Checksum` = somme de contrôle ICMP ; `unused` = quatre octets inutilisés ; puis **l'en-tête IP de l'original + 64 bits de données** : c'est ce qui permet à la source de savoir **quel** paquet a expiré. Le message part **du routeur qui a jeté le paquet** vers la source : l'adresse qui apparaît dans un `traceroute` à chaque ligne est **celle de ce routeur** (déduction du mécanisme ; non relue dans la RFC du traceroute).
Je n'ai pas de sortie `show ip route` ou `traceroute` authentique à te montrer : l'exemple à trois préfixes ci-dessus vient de la RFC.

## 4. Ce qui casse, et le symptôme
- **Route par défaut absente** : aucune route ne correspond (ni longue ni courte) : le paquet est jeté ; le symptôme dépend de l'équipement (ICMP destination injoignable, non relu ici).
- **Route plus spécifique qui détourne** : un préfixe plus long (`/24`) l'emporte sur une route par défaut ou sur un `/16` même si tu pensais passer par ailleurs. Symptôme : trafic vers une seule machine qui part « du mauvais côté ».
- **Boucle de routage** : le paquet tourne, le TTL décroît, le message Time Exceeded finit par partir : sur un `traceroute`, on voit **les deux mêmes adresses se répéter**.
- **Passerelle correcte mais retour manquant** : l'aller passe, la réponse n'a pas de route de retour. Symptôme : « ça ping la passerelle, pas plus loin ».
- **Remonter du symptôme à la cause** : (1) la passerelle répond-elle (même VLAN, ARP, fiche du 23 nov.) ? (2) à quel saut le trafic s'arrête-t-il ? (3) y a-t-il une route aller **et** retour pour ce préfixe ?

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| routeur | router | transfère des paquets entre réseaux IP |
| prochain saut | next hop | adresse IP du routeur suivant |
| table de routage | routing table | liste de préfixes → prochain saut + interface |
| préfixe / longueur de préfixe | prefix / prefix length | `/24` = 24 bits de réseau |
| plus longue correspondance | longest prefix match | la route la plus spécifique gagne |
| route par défaut | default route | `0.0.0.0/0`, la moins spécifique |
| durée de vie (TTL) | time to live | compteur de sauts, **pas** une durée en pratique |
| message ICMP « délai dépassé » | ICMP Time Exceeded | type 11, code 0 |
| transfert | forwarding | décision paquet par paquet |
| routage | routing | construction de la table (protocoles) : ≠ *forwarding* |
| saut | hop | un routeur traversé |
| encapsulation | encapsulation | nouvelle trame à chaque saut |
| fragmentation | fragmentation | découpage selon la taille d'interface |
| redirection ICMP | ICMP redirect | le routeur signale un meilleur prochain saut |
| passerelle par défaut | default gateway | route par défaut **côté poste** |
Faux amis / approximations : « le TTL est un temps » (la RFC dit lui-même « schizophrenically » : à la fois compteur de sauts et limite de temps) ; « routage » employé pour *forwarding* ; « l'adresse MAC de destination reste la même » est **faux** au-delà du premier routeur.

## 6. Comment le dire juste
- **Collègue :** « Le paquet arrive sur le routeur, plus long préfixe gagne, TTL moins un, nouvelle trame vers le prochain saut : l'IP ne change pas, la MAC si. »
- **Prestataire (EN) :** "Could you share the routing table entry that matches 10.144.2.5 on the gateway and confirm there is a return route to our source prefix?"
- **Ticket (EN) :** "Traffic to 10.144.2.0/24 stops after the first hop. Checked: gateway answers ARP; the more specific /24 route takes precedence over the default route. Next: confirm the return route and read the ICMP Time Exceeded sources in the traceroute."

## 7. Exercice (Packet Tracer ou GNS3, 25 min, laboratoire uniquement)
Topologie minimale : PC1 — R1 — R2 — PC2. **Avant de lancer**, écris tes prédictions : (1) en mode simulation, quelles adresses MAC source et destination voit-on sur PC1→R1, R1→R2, R2→PC2 ? (2) quelle valeur de TTL sort de R2 si PC1 envoie avec un TTL de 128 ? (3) quel TTL faut-il pour que PC1 reçoive un Time Exceeded **de R1** ? Puis observe (simulation, détail de la PDU) et note ce que tu vois, y compris si cela diffère.
<details><summary>Solution</summary>
(1) La MAC **destination** de PC1→R1 est celle de R1 ; sur R1→R2 c'est celle de R2 ; sur R2→PC2 c'est celle de PC2 ; la MAC **source** est à chaque fois celle de l'émetteur de la trame (nouvelle trame à chaque saut) ; les IP source et destination restent inchangées. (2) 126 (moins 1 par routeur, la RFC impose « at least one » ; certains équipements décrémentent d'un seul). (3) TTL = 1 : R1 le décrémente à 0, jette le paquet et envoie ICMP Time Exceeded code 0 à PC1. **Je n'ai pas rejoué l'exercice** : ton simulateur fait foi.
</details>

## 8. Révision espacée
Hier (synthèse) : 1) Pourquoi `Using index` ≠ `Using index condition` ? 2) Pourquoi le score CVSS 6,5 de Cisco ESA ne suffisait-il pas ? Il y a sept jours (7 déc., 802.1X) : 3) Qui joue le rôle d'authentificateur : le poste, le commutateur ou le serveur RADIUS ?

## 9. Questions de contrôle
1. Entre `10.144.0.0/16` et `10.144.2.0/24`, laquelle gagne pour `10.144.2.5`, et pourquoi ? 2. Que doit faire un routeur quand le TTL tombe à zéro ? 3. Qu'est-ce qui change dans la trame à chaque saut, qu'est-ce qui reste ?
<details><summary>Réponses</summary>
1. `10.144.2.0/24` : préfixe le plus long (le plus spécifique). 2. Jeter le paquet et envoyer ICMP Time Exceeded code 0 à la source (sauf destination multicast). 3. Les MAC source et destination (nouvelle trame) et le TTL changent ; les adresses IP source et destination restent.
</details>

## 10. Sources (consultées le 2026-12-14)
- RFC 1812, « Requirements for IP Version 4 Routers » (juin 1995) : https://www.rfc-editor.org/rfc/rfc1812.txt — § 2.2.5, 5.2.1, 5.2.4.3, 5.3.1. *(RFC ancienne : elle décrit le comportement requis d'un routeur IPv4 ; les équipements actuels peuvent offrir davantage.)*
- RFC 792, « Internet Control Message Protocol » : https://www.rfc-editor.org/rfc/rfc792.txt — « Time Exceeded Message ».
