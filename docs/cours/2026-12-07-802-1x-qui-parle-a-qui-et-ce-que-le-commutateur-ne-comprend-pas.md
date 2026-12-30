# Fiche — 802.1X : qui parle à qui, et ce que le commutateur ne comprend pas

*Piste : réseau et commutation · lundi 7 décembre 2026 · lecture : 25 min · sources : RFC 3748 (EAP) et RFC 3580 (usage de RADIUS avec 802.1X), lues le 2026-12-07*

> **Rappel :** observations en **laboratoire** (Packet Tracer, GNS3, VM). N'active pas 802.1X sur un port de production de ton employeur pour « voir » : un port mal configuré coupe l'accès de la personne branchée. Lire la configuration et les journaux d'authentification en dépannage est de l'exploitation normale.
> **Limite de sources :** la norme IEEE 802.1X elle-même est payante et je ne l'ai pas lue. Ce qui suit vient des **RFC** qui la citent ; ce qui relève de la norme seule est signalé « connaissance générale, non revérifiée ».

## 1. Pourquoi ce mécanisme
Un poste est branché, la prise est active, et pourtant « pas d'accès » : sur un réseau en 802.1X, **le port attend une authentification avant de laisser passer le trafic**. Savoir **qui** décide (le commutateur ? le serveur RADIUS ? le poste ?) te dit où regarder : câble, supplicant, commutateur, serveur d'authentification, ou politique.

## 2. Le mécanisme (RFC 3748, section 1.2 et Figure 2)
**Trois rôles, deux jeux de noms.**
- **Authenticator (authentificateur)** : « l'extrémité du lien qui **initie** l'authentification EAP ». Dans un réseau câblé, c'est le **commutateur** (ou la borne Wi-Fi).
- **Peer / Supplicant (demandeur)** : « l'extrémité du lien qui **répond** à l'authentificateur » : le **poste**. La RFC précise : *peer* dans EAP = *Supplicant* dans IEEE 802.1X.
- **Backend authentication server (serveur d'authentification)** : fournit le service d'authentification à l'authentificateur ; **il exécute typiquement les méthodes EAP**. Les protocoles AAA avec support EAP cités : **RADIUS** et Diameter.
**Le commutateur fait relais (« pass-through »).** Dans le mode de relais, **l'authentificateur ne comprend pas la méthode EAP** : il retransmet les paquets EAP entre le poste et le serveur (au-dessus de RADIUS), et **décide du résultat uniquement d'après l'indication Accept/Reject du serveur**. Le « serveur EAP » (l'entité qui termine la méthode avec le poste) est **situé sur le serveur d'authentification**. Sans serveur d'authentification, le serveur EAP fait partie de l'authentificateur.
**Quatre types de paquets EAP** : `Code=1` **Request** (de l'authentificateur vers le poste), `Code=2` **Response** (du poste), `Code=3` **Success**, `Code=4` **Failure**. Les paquets Request, Success et Failure sont traités par la couche *peer* ; les Response par la couche *authenticator* : un équipement sans la couche correspondante les **ignore silencieusement**.
**Authentification n'est pas autorisation.** La RFC le dit : l'authentificateur peut refuser l'accès **pour des raisons de politique** même si l'authentification du poste a réussi.
**Affectation de VLAN (RFC 3580, §3.31).** Le serveur RADIUS peut indiquer le **VLAN** à utiliser, par les attributs `Tunnel-Type = VLAN (13)` et `Tunnel-Private-Group-ID = <numéro de VLAN>` ; le numéro est sur **12 bits, de 1 à 4094** (cohérent avec l'étiquette 802.1Q de la fiche du 2 novembre) ; comme l'attribut est de type chaîne, l'entier est transmis en texte.
**Ce que je sais par ailleurs (connaissance générale, norme non lue) :** tant que l'authentification n'a pas réussi, le port ne laisse passer que les trames d'authentification (EAPOL) ; ensuite il ouvre le port.

## 3. Lecture du réel
Extrait authentique, RFC 3748 : « The authenticator's decision typically involves both authentication and authorization aspects; the peer may successfully authenticate to the authenticator, but access may be denied by the authenticator due to policy reasons. » Et : « For sessions in which the authenticator acts as a pass-through, it MUST determine the outcome of the authentication solely based on the Accept/Reject indication sent by the backend authentication server. » Lecture : le **commutateur n'est pas le juge** ; il applique le verdict du serveur. **Je n'ai pas de capture authentique** (EAPOL, RADIUS) ni de `show` de commutateur : dans ton laboratoire (Packet Tracer, GNS3 ou FreeRADIUS), observe les échanges Request/Response puis Success/Failure.

## 4. Ce qui casse, et le symptôme
| Symptôme | Où regarder |
|---|---|
| Poste branché, aucun accès | le port attend l'authentification : supplicant désactivé ? |
| Réponse refusée alors que l'identifiant est bon | politique du serveur (autorisation) plutôt que l'authentification |
| Poste accepté mais dans le mauvais VLAN | attributs `Tunnel-*` renvoyés par le serveur |
| Aucun paquet qui revient | commutateur ↔ serveur RADIUS (adresse, secret partagé, chemin réseau) |
| Équipement sans supplicant (imprimante, téléphone) | politique d'exception côté équipement *(connaissance générale)* |
Remonter : le poste émet-il une réponse EAP ? → le commutateur relaie-t-il vers RADIUS ? → que répond le serveur (Accept / Reject, attributs) ?

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| authentificateur | authenticator | le commutateur / la borne |
| demandeur / supplicant | peer / supplicant | le poste |
| serveur d'authentification | backend authentication server (AAA server) | exécute les méthodes EAP |
| protocole d'authentification extensible | Extensible Authentication Protocol (EAP) | cadre, pas une méthode |
| méthode EAP | EAP method | l'algorithme (la RFC n'en impose pas une) |
| relais | pass-through | le commutateur relaie |
| accepter / rejeter | accept / reject | verdict RADIUS |
| succès / échec | success / failure | paquets EAP |
| autorisation | authorization | ≠ authentification |
| affectation de VLAN | VLAN assignment | attributs `Tunnel-*` |
| secret partagé | shared secret | commutateur ↔ serveur *(général)* |
| rejeter en silence | to silently discard | |
Faux amis : « 802.1X » ≠ « 802.1Q » (VLAN) ; EAP ≠ RADIUS (EAP est transporté **par** RADIUS) ; « authentifié » ≠ « autorisé ».

## 6. Comment le dire juste
- **Collègue :** « Le port attend l'authentification : je regarde si le poste répond en EAP et ce que le serveur RADIUS renvoie. »
- **Prestataire (EN) :** "The switch acts as a pass-through authenticator. Could you check the RADIUS server logs for this user: is it an Access-Reject (authentication) or an Access-Accept with an unexpected VLAN attribute (authorization)?"
- **Ticket (EN) :** "Client on port Gi1/0/X has no network access. Checked: supplicant active, EAP exchange reaches the switch. Next: RADIUS reachability and the Accept/Reject result with Tunnel-Private-Group-ID."

## 7. Exercice (laboratoire, 25 min)
Dans un laboratoire que tu montes (Packet Tracer, GNS3 ou VM avec FreeRADIUS) : **avant d'observer**, écris l'ordre des paquets entre le poste, le commutateur et le serveur (qui envoie Request ? qui envoie Response ?). Puis relève.
<details><summary>Solution</summary>
Attendu d'après la RFC 3748 : l'**authentificateur** envoie les `Request`, le **poste** répond par des `Response`, jusqu'à un `Success` ou un `Failure` ; le commutateur transporte cela vers le serveur RADIUS sans interpréter la méthode. **Je n'ai pas rejoué l'exercice** : dis-moi ce que tu observes.
</details>

## 8. Révision espacée
Hier (synthèse) : 1) Qu'est-ce que `Handler_icp_attempts − Handler_icp_match` ? 2) Quelle est la source de l'heure du domaine ? Il y a sept jours (30 nov, DHCP) : 3) Que valent T1 et T2 par défaut ?

## 9. Questions de contrôle
1. Qui est l'authentificateur dans un réseau câblé ? 2. Qui décide du verdict quand le commutateur relaie ? 3. Quelle différence entre authentification et autorisation ?
<details><summary>Réponses</summary>
1. Le commutateur. 2. Le serveur d'authentification (Accept/Reject) : le commutateur applique. 3. Authentifier = prouver l'identité ; autoriser = décider de l'accès : l'accès peut être refusé pour des raisons de politique même si l'authentification réussit.
</details>

## 10. Sources (consultées le 2026-12-07)
- RFC 3748, « Extensible Authentication Protocol (EAP) » : https://www.rfc-editor.org/rfc/rfc3748.txt — terminologie (§1.2), paquets Request/Response/Success/Failure, relais (Figure 2).
- RFC 3580, « IEEE 802.1X Remote Authentication Dial In User Service (RADIUS) Usage Guidelines » : https://www.rfc-editor.org/rfc/rfc3580.txt — affectation de VLAN, attributs `Tunnel-*`.
- IEEE 802.1X : **non consultée** (payante).
