# Fiche — « Vérifier puis utiliser » : pourquoi une garde SSRF peut valider une adresse et se connecter à une autre

*Piste : projet et développement · vendredi 18 décembre 2026 · lecture : 25 min · matière : le dépôt `maltid2/plateforme-` (`main` consulté le 2026-12-18) et l'issue ouverte #48*

> **Rappel :** lecture de code et raisonnement uniquement. Je n'ai **pas** reproduit l'attaque, et tu ne dois pas la tester contre un tiers. Cette fiche ne modifie aucun code.

## 1. Pourquoi ce mécanisme
Cette semaine, `main` n'a reçu que le commit quotidien du robot (voir fiche du 11 déc.) : aucune PR d'agent à juger. Il reste pourtant un point ouvert que tes agents n'ont pas traité : **l'issue #48**, ouverte le 22 octobre, **sans commentaire depuis**. C'est le bon sujet du vendredi : un défaut classique de conception, « on vérifie, puis on utilise », qui t'apprend à relire n'importe quelle garde de sécurité (pare-feu, liste blanche, contrôle d'accès).

## 2. Le mécanisme
**Ce que fait le code aujourd'hui** (lu sur `main`, fichiers inchangés depuis le 11 octobre pour ces trois chemins) :
1. L'API d'audit appelle la garde : `sentinelscope/app/api/audit/route.js`, ligne 181, `ssrf.assertPublicTarget(url)`.
2. `assertPublicTarget` (`audit-engine/src/lib/ssrf-guard.js`) : si l'hôte est une IP littérale, il la teste ; sinon il **résout le nom** avec `dns.lookup(host, { all: true })`, vérifie que **toutes** les adresses sont publiques, puis renvoie `{ ok: true, ip: records[0].address }`.
3. Plus tard, le client HTTP (`modules/http-client.js`) construit sa requête avec `hostname: url.hostname`, et le module SSL (`modules/ssl.js`) appelle `tls.connect({ host, … })`.

**Le point de l'issue (raisonnement, non testé).** Les étapes 2 et 3 font **chacune** leur résolution DNS. Le nom est donc résolu **deux fois**, à deux instants différents. Entre les deux, la réponse peut changer : c'est le *DNS rebinding* (un nom à durée de vie très courte qui répond d'abord par une adresse publique, puis par une adresse privée ou une adresse de métadonnées de cloud). La garde a validé une adresse ; la connexion part vers une autre.

**Le motif général : TOCTOU** (*time-of-check to time-of-use*, connaissance générale). Quand on vérifie une propriété (« cette adresse est publique ») à l'instant T1 puis qu'on agit à l'instant T2 en s'appuyant sur une **nouvelle lecture** de la même donnée, un attaquant qui contrôle la donnée peut la changer entre T1 et T2. La parade générale : **utiliser exactement ce qu'on a vérifié**. Ici, la garde **renvoie déjà** l'adresse validée (`ip: records[0].address`) ; le client HTTP ne s'en sert pas pour se connecter.

**Même fenêtre pour les redirections.** `http-client.js` revalide chaque cible de redirection avec la garde (`assertPublicTarget(nextUrl)`) avant de la suivre : bon réflexe, mais la connexion suivante re-résout le nom de la même façon.

**Piste de correction citée par l'issue** (à décider par l'équipe, rien n'est appliqué) : résoudre **une fois**, valider, puis **connecter à l'IP validée** en conservant le nom d'hôte pour `Host` et `servername` (SNI), et ajouter un test avec un `lookup` simulé qui renvoie d'abord une IP publique, puis une privée.

## 3. Lecture du réel
Extrait du code de `main` (garde, fin de fonction), commenté :
```js
// Sinon on résout le nom et on vérifie TOUTES les IP renvoyées.
records = await dns.lookup(host, { all: true });
...
for (const r of records) {
  if (r.family === 4 && isPrivateV4(r.address)) { return { ok: false, ... } }
  if (r.family === 6 && isPrivateV6(r.address)) { return { ok: false, ... } }
}
return { ok: true, ip: records[0].address };
```
Lecture : `{ all: true }` demande **toutes** les adresses (bon : un nom peut en avoir plusieurs) ; la boucle refuse si **une seule** est privée (bon : refus de la plus restrictive) ; la dernière ligne **renvoie l'adresse validée**. Et côté client (extrait) :
```js
const reqOptions = { method, hostname: url.hostname, port: ..., path: ..., headers: {...} };
const req = lib.request(reqOptions, ...)
```
Lecture : `hostname: url.hostname` : on passe **le nom**, pas l'adresse validée ; Node résout donc le nom une seconde fois. C'est l'écart entre ce que la garde a vérifié et ce que le client utilise.
**Point secondaire de l'issue** : `new URL('http://[::1]/').hostname` vaut `"[::1]"` avec crochets ; `net.isIP("[::1]")` renvoie 0 (vérifié par l'auteur de l'issue sous Node 22.22.0, non rejoué aujourd'hui) : un littéral IPv6 est donc refusé par accident, y compris un littéral IPv6 public.

## 4. Ce qui casse, et le symptôme
- **Le risque** (non démontré) : une cible contrôlée par un tiers atteint une adresse interne ou de métadonnées. Symptôme côté produit : un audit « réussi » sur une cible qui n'était pas celle validée ; côté journaux : une connexion sortante vers une adresse privée.
- **Ce qui limite l'impact** (selon l'issue, « à vérifier ») : le moteur ne renvoie pas le corps de réponse brut à l'utilisateur.
- **Ce que ça change pour toi, juge des PR :** quand un agent livre « une garde », demande : *la valeur vérifiée est-elle la valeur utilisée ?* Un test qui prouve le contraire (résolveur simulé qui change de réponse) vaut mieux qu'une phrase dans la PR.
- **État du suivi :** l'issue #48 est ouverte depuis le 22 octobre, sans réponse ; `ssrf-guard.js`, `http-client.js` et `ssl.js` n'ont pas bougé depuis.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| falsification de requête côté serveur | server-side request forgery (SSRF) | le serveur est poussé à joindre une cible choisie par l'attaquant |
| rebond DNS | DNS rebinding | le nom change de réponse entre deux résolutions |
| résolution DNS | DNS resolution | nom → adresse |
| moment de la vérification / moment de l'usage | time-of-check / time-of-use (TOCTOU) | la donnée change entre les deux |
| garde | guard | contrôle avant action |
| durée de vie (TTL DNS) | DNS TTL | durée pendant laquelle une réponse est mise en cache |
| adresse privée / réservée | private / reserved address | RFC 1918, boucle locale, lien-local |
| adresse de métadonnées | metadata address | ex. adresse de lien-local utilisée par les services cloud |
| indication du nom de serveur | server name indication (SNI) | nom envoyé au début du TLS |
| redirection | redirect | nouvelle cible à revalider |
| liste blanche / liste noire | allowlist / denylist | « n'autoriser que » ≠ « interdire ceci » |
| test de non-régression | regression test | prouve qu'un défaut ne revient pas |
Faux amis : « vérifier » (*check*) ≠ « valider » (*validate*, souvent pris pour « c'est sûr ») ; « ip validée » dans la valeur de retour ≠ « ip utilisée » par le client.

## 6. Comment le dire juste
- **Collègue :** « La garde valide une IP, mais le client re-résout le nom au moment de se connecter : ce n'est plus la même vérification. Il faudrait se connecter à l'IP validée. »
- **Agent / équipe (EN) :** "The guard resolves the hostname and checks every address, but `http.request` and `tls.connect` resolve it again. Please connect to the validated IP (keeping `Host`/SNI) and add a regression test whose resolver returns a public IP first, then a private one."
- **Ticket (EN) :** "SSRF guard TOCTOU: `assertPublicTarget` validates `dns.lookup` results; the HTTP/TLS clients perform a second resolution. Not reproduced; reasoning from code on `main`. Open since 2026-10-22 (issue #48). Proposed: single resolution, connect to validated IP, add test with a stateful `lookup` mock."

## 7. Exercice (lecture de code, 20 min, sur ton clone)
(1) Ouvre `ssrf-guard.js` et repère la ligne qui **renvoie** l'IP validée. (2) Ouvre `http-client.js` et `ssl.js` : où le nom est-il utilisé pour se connecter ? (3) Écris en trois lignes le test qui prouverait le défaut : que doit faire le résolveur simulé, et quelle assertion fait échouer le test aujourd'hui ? **Ne lance rien contre un domaine réel.**
<details><summary>Solution</summary>
(1) La dernière ligne de `assertPublicTarget` (`ip: records[0].address`). (2) `hostname: url.hostname` dans `http-client.js` et `host`/`servername` dans `ssl.js` : Node résout le nom. (3) Résolveur simulé : 1ᵉʳ appel → IP publique, 2ᵉ appel → IP privée ; assertion : la connexion sortante **ne doit jamais** viser l'IP privée ; aujourd'hui, avec une résolution à la connexion, ce test doit échouer (**raisonnement, non exécuté**). À confirmer par l'équipe avant de juger la gravité.
</details>

## 8. Révision espacée
Hier (Cisco ASA/FTD) : 1) Quelles deux fonctions rendent un ASA/FTD vulnérable ? 2) Pourquoi le Software Checker plutôt que deviner la version ? Il y a sept jours (11 déc., commit du robot) : 3) Pourquoi le workflow commite-t-il tous les jours ?

## 9. Questions de contrôle
1. Qu'est-ce que le TOCTOU, en une phrase ? 2. Pourquoi deux résolutions DNS successives posent-elles problème ? 3. Que renvoie la garde que le client n'utilise pas ?
<details><summary>Réponses</summary>
1. Une propriété vérifiée à un instant puis utilisée plus tard sur une donnée qui peut avoir changé. 2. La seconde peut renvoyer une autre adresse que celle validée (DNS rebinding). 3. L'IP validée (`ip`).
</details>

## 10. Sources (consultées le 2026-12-18)
- Dépôt `maltid2/plateforme-`, `main` : `sentinelscope/audit-engine/src/lib/ssrf-guard.js` (fin de `assertPublicTarget`), `modules/http-client.js` (l. 50-110), `modules/ssl.js` (l. 25-45), `app/api/audit/route.js` (l. 181) ; historique `git log` des trois fichiers.
- Issue #48 « [MINERVE] Garde SSRF : la résolution DNS est faite deux fois » (ouverte le 2026-10-22, lue le 2026-12-18) : `gh api repos/maltid2/plateforme-/issues/48`.
- Notion de TOCTOU et de DNS rebinding : connaissance générale (non recoupée aujourd'hui).
