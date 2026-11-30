# Fiche — DHCP : ce qui se passe entre « pas d'adresse » et « adresse valide », puis au renouvellement

*Piste : réseau et commutation · lundi 30 novembre 2026 · lecture : 25 min · source principale : RFC 2131, lue le 2026-11-30*

> **Rappel :** observations en **laboratoire** (Packet Tracer, GNS3, VM). Ne libère pas et ne renouvelle pas de bail, ne démarre pas un second serveur DHCP sur le réseau de ton employeur : un serveur DHCP parasite distribue de fausses configurations à tout un réseau. Lire l'état d'un poste ou d'un serveur DHCP en dépannage est de l'exploitation normale.

## 1. Pourquoi ce mécanisme
Fiche du 23 novembre : ARP relie une IP à une MAC. Avant ça, **d'où vient l'IP ?** « Le poste a une 169.254.x.x » ou « il a pris l'adresse d'un autre réseau » sont des symptômes de DHCP. Savoir lire l'échange en quatre temps te dit si le problème est **côté client, côté relais, côté serveur ou côté VLAN**.

## 2. Le mécanisme (RFC 2131)
**Échange initial (section 3.1).** Le client n'a pas d'adresse :
1. **DHCPDISCOVER** : le client **diffuse** (*broadcast*) sur son sous-réseau physique ; il peut suggérer une adresse et une durée de bail. Des **relais** (*BOOTP relay agents*) peuvent faire suivre le message à des serveurs situés sur d'autres sous-réseaux.
2. **DHCPOFFER** : chaque serveur peut répondre en proposant une adresse (champ `yiaddr`) et des paramètres (options). Les serveurs **ne sont pas obligés de réserver** l'adresse proposée. La RFC dit qu'un serveur **devrait vérifier** que l'adresse n'est pas déjà utilisée (par exemple un *ICMP Echo Request*), cette vérification pouvant être désactivée par l'administrateur.
3. **DHCPREQUEST** : le client **choisit une offre** et la demande ; cette demande décline **implicitement** les offres des autres serveurs. (Ce même message sert aussi à confirmer une adresse après redémarrage ou à prolonger un bail.)
4. **DHCPACK** : le serveur retenu **valide** la configuration, bail compris. Le client **devrait** faire une dernière vérification (par exemple **ARP** sur l'adresse reçue). S'il détecte que l'adresse est déjà prise, il **DOIT** envoyer **DHCPDECLINE** et recommencer, en attendant **au moins dix secondes** avant de reprendre. Un **DHCPNAK** (adresse incorrecte, par exemple client déplacé, ou bail expiré) fait recommencer le client.
**Autres messages (table 2 de la RFC) :** `DHCPRELEASE` (le client rend l'adresse), `DHCPINFORM` (le client a déjà une adresse configurée à la main et ne demande que des paramètres).
**Ports :** les messages du client vers le serveur vont au port **67** ; le serveur répond au port **68** du client (section 4.1 de la RFC).
**Relais :** si le champ `giaddr` (adresse du relais) est non nul, le serveur répond **vers ce relais**. Sans relais, le client et le serveur doivent être sur le même sous-réseau.

**Durée du bail et renouvellement (section 4.4.5).** Le client conserve deux minuteurs : **T1**, où il passe à l'état **RENEWING** et envoie un `DHCPREQUEST` **en monodiffusion** au serveur qui lui a donné l'adresse ; **T2**, où, sans réponse, il passe à **REBINDING** et envoie un `DHCPREQUEST` **en diffusion** à n'importe quel serveur. **Par défaut : T1 = 0,5 × durée du bail, T2 = 0,875 × durée du bail.** T1 et T2 sont exprimés en temps **relatifs** (pas besoin d'horloges synchronisées) ; la RFC recommande un peu d'aléa pour éviter que tous les clients renouvellent en même temps.

## 3. Lecture du réel
Extrait authentique de la RFC 2131 : « T1 defaults to (0.5 * duration_of_lease). T2 defaults to (0.875 * duration_of_lease). » Calcul : pour un bail de 8 heures, T1 = 4 h, T2 = 7 h. **Je n'ai pas de capture authentique** d'un échange DHCP ni de `ipconfig /all` à commenter ; dans ton laboratoire, relève les 4 messages (Packet Tracer, mode simulation) et compare à l'ordre ci-dessus.

## 4. Ce qui casse, et le symptôme
| Symptôme | Où regarder |
|---|---|
| Aucune réponse au DISCOVER | VLAN du port, relais absent ou non configuré, serveur injoignable |
| Plusieurs réponses, mauvaise adresse | **deux serveurs** répondent ; le client prend l'une des offres |
| Client qui recommence en boucle | `DHCPDECLINE` : adresse déjà utilisée (conflit avec une IP fixe) |
| Adresse perdue à mi-bail | renouvellement (T1/T2) qui n'aboutit pas |
| Client déplacé qui garde l'ancienne adresse | `DHCPNAK` attendu : voir si le serveur le renvoie |
Remonter : le DISCOVER sort-il (port, VLAN) ? Un OFFER revient-il ? De quel serveur ? Le ACK suit-il ?

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| bail | lease | durée de validité de l'adresse |
| découverte / offre / demande / accusé | discover / offer / request / acknowledgment (ACK) | les quatre temps |
| refus (négatif) | NAK | le serveur refuse |
| relais DHCP | DHCP relay agent | fait suivre vers un serveur d'un autre sous-réseau |
| renouvellement / reliaison | renewing / rebinding | à T1 / à T2 |
| diffusion / monodiffusion | broadcast / unicast | |
| option | option | paramètre transmis (passerelle, DNS…) |
| libération | release | le client rend l'adresse |
| conflit d'adresse | address conflict | adresse déjà utilisée |
| étendue (plage) | scope | plage gérée par le serveur *(terme courant, absent de la RFC)* |
| adresse du relais | `giaddr` | champ du message |
| serveur parasite | rogue DHCP server | serveur non autorisé |
Faux amis : « réservation » (côté serveur, adresse associée à une MAC) ≠ la non-réservation d'une offre décrite par la RFC ; 169.254.x.x : adresse que le poste s'attribue *sans* DHCP *(connaissance générale, non revérifiée aujourd'hui)*.

## 6. Comment le dire juste
- **Collègue :** « Le DISCOVER sort mais je ne vois pas d'OFFER : je regarde le VLAN du port et si le relais pointe vers le bon serveur. »
- **Prestataire (EN) :** "The client broadcasts a DHCPDISCOVER but receives no DHCPOFFER. Could you confirm that the relay agent on the VLAN forwards to the correct server and that the scope has free addresses?"
- **Ticket (EN) :** "Client on VLAN X gets no lease. DHCPDISCOVER observed, no DHCPOFFER. Checked: access port VLAN, relay (giaddr). Next: server scope and logs."

## 7. Exercice (Packet Tracer, mode simulation, 25 min)
Avec un PC, un commutateur, un routeur (ou un serveur DHCP) : **avant de lancer**, écris l'ordre des messages et leur type (diffusion ou monodiffusion). Puis demande l'adresse par DHCP et relève les paquets.
<details><summary>Solution</summary>
Attendu d'après la RFC : DISCOVER (diffusion) → OFFER → REQUEST (diffusion, car il décline implicitement les autres offres) → ACK. À vérifier dans ton outil : **je n'ai pas rejoué cet exercice** et le rendu dépend du simulateur.
</details>

## 8. Révision espacée
Hier (synthèse) : 1) Pourquoi un SPN doit-il être unique dans la forêt ? 2) Que fait Windows quand le DC est injoignable ? Il y a sept jours (23 nov, MAC/ARP) : 3) Quelle table relie une IP à une MAC ?

## 9. Questions de contrôle
1. Dans quel ordre passent les quatre messages ? 2. Que valent T1 et T2 par défaut ? 3. Que fait le client s'il détecte que l'adresse reçue est déjà prise ?
<details><summary>Réponses</summary>
1. DISCOVER, OFFER, REQUEST, ACK. 2. 0,5 et 0,875 de la durée du bail. 3. Il envoie DHCPDECLINE et recommence après au moins dix secondes.
</details>

## 10. Sources (consultées le 2026-11-30)
- RFC 2131, « Dynamic Host Configuration Protocol » : https://www.rfc-editor.org/rfc/rfc2131.txt — sections 3.1 (échange), 4.1 (ports 67/68), 4.4.5 (T1/T2), table 2 (messages).
