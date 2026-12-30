# Fiche — `tracert` : lire un chemin réseau, et ce que veulent dire les astérisques

*Piste : réseau et commutation · lundi 28 décembre 2026 · lecture : 25 min · sources : Microsoft Learn (`tracert`), RFC 792 et RFC 1812 (fiches des 14 et 21 déc.)*

> **Rappel :** lancer `tracert` vers une destination que tu administres est de l'exploitation normale ; **ne trace pas des cibles qui ne sont pas les tiennes** pour « voir » (c'est du balayage). Les exercices se font en laboratoire.

## 1. Pourquoi ce mécanisme
Les fiches du 14 et du 21 décembre donnent les deux pièces : le **TTL** que chaque routeur décrémente, et le message **ICMP Time Exceeded** que le routeur renvoie quand le TTL atteint zéro. `tracert` **assemble ces deux pièces** pour dessiner le chemin. Savoir comment il fonctionne évite deux erreurs fréquentes : lire un astérisque comme une panne, et croire que le chemin affiché est celui du **retour**.

## 2. Le mécanisme (source : Microsoft Learn, « tracert », lu le 2026-12-28)
- **Principe :** l'outil « determines the path taken to a destination by sending Internet Control Message Protocol (ICMP) echo Request or ICMPv6 messages to the destination with incrementally increasing time to live (TTL) field values ».
- **Rappel du rôle des routeurs (page) :** « Each router along the path is required to decrement the TTL in an IP packet by at least 1 before forwarding it. Effectively, the TTL is a maximum link counter. When the TTL on a packet reaches 0, the router is expected to return an ICMP time Exceeded message to the source computer. »
- **La boucle :** « sending the first echo Request message with a TTL of 1 and incrementing the TTL by 1 on each subsequent transmission until the target responds or the maximum number of hops is reached. » Maximum par défaut : **30 sauts** (`/h` pour changer).
- **Ce qui est lu :** « The path is determined by examining the ICMP time Exceeded messages returned by intermediate routers and the echo Reply message returned by the destination. »
- **Limite documentée :** certains routeurs **ne renvoient pas** de « time Exceeded » pour un TTL expiré et sont donc **invisibles** pour `tracert` (page).
- **Quelle interface s'affiche :** la page parle de l'**interface la plus proche** de l'émetteur : l'adresse affichée est celle de l'interface du routeur **côté source**, côté qui a reçu le paquet (la page définit « near side interface » comme celle du routeur la plus proche de l'hôte émetteur).
- **Options :** `/d` n'essaie pas de résoudre les adresses en noms (plus rapide) ; `/w` fixe le délai d'attente par réponse en millisecondes (défaut 4000, soit 4 s) : sans réponse dans ce délai, un **astérisque** (`*`) s'affiche ; `/h` ; `/4`, `/6` ; `/j` (route source lâche, IPv4). Pour mesurer la latence **et** la perte par saut, la page renvoie vers `pathping`.

## 3. Lecture du réel
Extrait authentique de la page (sortie vers `www.microsoft.com`, abrégée) :
```
Tracing route to e13678.dscb.akamaiedge.net [23.216.93.114] over a maximum of 30 hops:
  1     1 ms     1 ms    <1 ms  <devicename>.mshome.net [172.26.96.1]
  2    11 ms    13 ms     6 ms  192.168.191.20
  3    20 ms    11 ms    18 ms  192.168.1.1
  4    44 ms    41 ms    35 ms  10.228.0.1
 ...
 12    49 ms    67 ms    46 ms  ae-0.akamai-onnet.atlnga05.us.bb.gin.ntt.net [128.241.1.122]
 13    67 ms   287 ms     *     ae20.r03.border101.atl02.fab.netarch.akamai.com [23.203.144.21]
 14     *        *        *     Request timed out.
 15     *        *        *     Request timed out.
 16     *        *        *     Request timed out.
 17   204 ms    58 ms    51 ms  a23-216-93-114.deploy.static.akamaitechnologies.com [23.216.93.114]
Trace complete.
```
Lecture : **première ligne** : nom, adresse, limite de 30 sauts ; **colonne 1** : numéro de saut (le TTL utilisé) ; **trois colonnes de temps** : trois essais par saut, en millisecondes (aller-retour jusqu'à ce routeur) ; `<1 ms` = moins d'une milliseconde ; **dernière colonne** : adresse (et nom, si la résolution inverse réussit) du routeur qui a répondu. **Lignes 13 à 17 :** le saut 13 a **un** essai perdu (`*`) sur trois ; les sauts **14, 15, 16** n'ont **aucune** réponse (« Request timed out »), **mais le saut 17 répond et c'est la destination** (`[23.216.93.114]`) : « Trace complete ». **Conclusion de lecture : trois sauts muets au milieu n'ont pas empêché d'atteindre la destination** : ce sont des routeurs qui ne renvoient pas de « time Exceeded » (ou dont la réponse est filtrée), pas une coupure. Le saut 13 montre aussi un temps de 287 ms entre deux de 67 et un astérisque : une **variation ponctuelle** d'un routeur occupé, à interpréter avec prudence (un routeur peut traiter la réponse ICMP avec une priorité basse : connaissance générale).
Autre lecture : les sauts 1 à 4 sont en **adresses privées** (`172.26.x`, `192.168.x`, `10.x`) : c'est le réseau local de l'émetteur et de son fournisseur.

## 4. Ce qui casse, et le symptôme
- **Astérisques au milieu, destination atteinte :** pas de panne ; routeurs silencieux ou ICMP filtré (la page elle-même le dit). **Ne pas ouvrir un incident pour ça.**
- **Astérisques à partir d'un saut jusqu'à la fin, destination jamais atteinte :** le paquet est perdu **après** le dernier saut visible, ou le retour ne revient pas (route de retour absente, fiche du 14 déc.). Le dernier routeur qui répond est un **indice**, pas une preuve de la panne.
- **Le chemin affiché est celui de l'aller seulement.** Le chemin de retour peut être **différent** (routage asymétrique : connaissance générale).
- **Chemins différents d'un essai à l'autre :** plusieurs chemins de coût égal (répartition de charge) : plusieurs adresses sur un même saut (connaissance générale).
- **`tracert` bloqué :** ICMP *Time Exceeded* ou *echo* filtrés par un pare-feu : on ne voit rien alors que le service fonctionne (fiche du 21 déc., même cause qu'un trou noir MTU).
- **Remonter du symptôme à la cause :** (1) la destination répond-elle ? (2) où les temps montent-ils durablement (et pas sur un seul saut) ? (3) où le silence devient-il total jusqu'à la fin ? (4) le même test depuis l'autre côté.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| suivi de route | traceroute / `tracert` | découvre les routeurs par TTL croissant |
| durée de vie (TTL) | time to live (TTL) | « maximum link counter » |
| saut | hop | un routeur traversé |
| demande d'écho / réponse d'écho | echo Request / echo Reply | ce que `ping` et `tracert` envoient / reçoivent |
| délai dépassé | time Exceeded (ICMP type 11) | renvoyé quand le TTL tombe à 0 |
| délai d'attente | time-out | 4000 ms par défaut |
| aller-retour | round-trip time (RTT) | trois mesures par saut |
| résolution inverse | reverse DNS lookup | adresse → nom |
| interface côté source | near side interface | adresse affichée |
| route source lâche | loose source route | option `/j` |
| perte de paquets | packet loss | `pathping` la mesure par saut |
| routage asymétrique | asymmetric routing | l'aller ≠ le retour |
| nombre maximal de sauts | maximum hops | 30 par défaut |
| routeur silencieux | non-responding router | invisible pour `tracert` |
Faux amis : « `*` » ≠ « panne » ; « latence d'un saut » ≠ « latence jusqu'à la destination » ; « chemin affiché » ≠ « chemin des données en retour ».

## 6. Comment le dire juste
- **Collègue :** « Les trois astérisques aux sauts 14 à 16 ne veulent rien dire : le saut 17, c'est la destination, la trace est complète. Je ne regarderais que les temps. »
- **Prestataire (EN) :** "From our site the traceroute reaches the destination, but hops 14 to 16 time out. Could you confirm whether those routers rate-limit or filter ICMP Time Exceeded, and send us the reverse path from your side?"
- **Ticket (EN) :** "Traceroute to the application server: complete in 17 hops; hops 14–16 show `* * *` (no ICMP Time Exceeded), destination replies at hop 17 with 51–204 ms. No outage indicated. If the problem persists: capture from the other side and compare the reverse path."

## 7. Exercice (Packet Tracer ou GNS3, laboratoire, 25 min)
Reprends la topologie PC1 — R1 — R2 — PC2 de la fiche du 14 déc. **Avant d'agir**, prédis : (1) combien de lignes affichera `tracert` de PC1 vers PC2, et quelle adresse apparaît à chaque ligne ? (2) que voit-on si R2 ne répond plus aux messages ICMP ? (3) que voit-on si la route de retour de PC2 vers PC1 est absente ? Puis observe, **note ce que tu vois**, remets la configuration.
<details><summary>Solution</summary>
(1) Trois lignes : R1 (adresse de son interface côté PC1), R2 (adresse de son interface côté R1) et PC2 (la destination répond : « Trace complete »). (2) Selon la page : le saut de R2 apparaît en `* * *` (« Request timed out ») ; si la destination répond ensuite, la trace se termine quand même. (3) Les routeurs en route répondent (« time Exceeded »), mais **pas** la destination : la trace arrive jusqu'au dernier routeur puis donne des astérisques jusqu'à la limite de sauts (ce qui montre un problème de retour, pas d'aller). **Non rejoué** : les simulateurs diffèrent.
</details>

## 8. Révision espacée
Hier (synthèse) : 1) Quel point de la semaine passée dit que « ce qui est déclaré n'est pas ce qui tourne » ? 2) Pourquoi ne pas vider un journal pour « repartir propre » ? Il y a sept jours (21 déc., MTU) : 3) Quel message ICMP revient quand un paquet DF est trop grand ?

## 9. Questions de contrôle
1. Quel TTL porte le premier message envoyé par `tracert` ? 2. Que signifie `* * *` suivi d'une destination qui répond ? 3. Pourquoi le chemin affiché n'est-il pas forcément celui du retour ?
<details><summary>Réponses</summary>
1. 1. 2. Les routeurs de ces sauts ne renvoient pas de « time Exceeded » (ou il est filtré) : ce n'est pas une panne. 3. `tracert` ne voit que l'aller ; le retour suit sa propre table de routage (routage asymétrique, connaissance générale).
</details>

## 10. Sources (consultées le 2026-12-28)
- Microsoft Learn, « tracert » (mis à jour le 2024-11-01) : https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert — principe, TTL croissant, options, exemple de sortie.
- Fiches du 14 déc. (RFC 1812, § 5.3.1 : TTL et ICMP Time Exceeded) et du 21 déc. (RFC 792, ICMP type 3 code 4).
- Routage asymétrique, répartition de charge, priorité basse des réponses ICMP : connaissance générale, non recoupée aujourd'hui.
