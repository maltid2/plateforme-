# Fiche — Quand la version n'est pas lisible : établir l'exposition d'un projet à un avis (issue #51, Node.js)

*Piste : projet et développement · vendredi 25 décembre 2026 · lecture : 25 min · matière : le dépôt `maltid2/plateforme-` (`main` consulté le 2026-12-25), issues #49 et #51*

> **Rappel :** lecture du dépôt et des issues uniquement ; aucun code modifié, aucun test contre un tiers.

## 1. Pourquoi ce mécanisme
Cette semaine encore, `main` ne reçoit que le commit quotidien du robot : aucune PR d'agent à juger. Ce qui reste, ce sont les **issues « [MINERVE→ATLAS] »** ouvertes depuis octobre. L'issue **#51** pose une question que tu dois savoir poser à tes agents : **« l'avis dit tel produit ; quelle version tournons-nous réellement ? »** Sans la réponse, on ne peut dire ni « concerné », ni « pas concerné ». Cette fiche montre comment on établit cela à partir du dépôt, et ce qui reste inconnaissable depuis le dépôt.

## 2. Le mécanisme
**L'avis (rappel de l'issue #51, ouverte le 2026-10-28).** Publication de sécurité Node.js du **21 octobre 2026** : versions corrigées **22.23.4**, **24.22.1**, **26.12.1** ; lignes affectées 26.x, 24.x, 22.x ; la page précise « End-of-Life versions are always affected ». Parmi les failles : **CVE-2026-111497** (décodeur Brotli de `node:zlib`, au catalogue CISA depuis le 2026-10-27) et trois autres « high » (deux contrôles de nom d'hôte de certificat TLS, une troncature dans `dns.resolve`). *(Cet avis est cité d'après l'issue, que j'avais rédigée à partir de la page Node.js ; je ne l'ai pas relu aujourd'hui.)*

**La démarche pour établir l'exposition** (de la preuve la plus forte à la plus faible) :
1. **Une version déclarée et épinglée** : le champ `engines` de `package.json`, un fichier `.nvmrc`/`.node-version`, le réglage de l'hébergeur. *Lu aujourd'hui sur `main` :* `sentinelscope/package.json` **n'a pas de champ `engines`** ; **aucun** `.nvmrc`, `.node-version` ni `.tool-versions` dans l'arborescence.
2. **Une contrainte héritée d'une dépendance** : le verrou (`package-lock.json`) indique `node_modules/next` → `engines: { node: ">=20.9.0" }`. C'est un **minimum**, pas la version utilisée. Le commentaire de l'issue (2026-10-30) le dit : la ligne **20.x** ne figure pas parmi les lignes corrigées, donc **le minimum de Next ne protège pas**.
3. **Une version utilisée ailleurs dans le dépôt** : `.github/workflows/update-fingerprints.yml` demande `node-version: "20"` pour le robot des signatures. C'est **l'environnement du robot**, pas la production : il ne permet pas de conclure pour l'application déployée.
4. **L'environnement réel** (hébergeur, intégration continue) : **non visible depuis le dépôt**. C'est un réglage du projet d'hébergement (ici Vercel, d'après la configuration `app1-audit-passif/vercel.json` présente ; ce que fait Vercel exactement sur la version de Node par défaut est de la connaissance générale, non vérifiée aujourd'hui). **Seul le propriétaire peut le lire.**

**Ce que dit `engines` (connaissance générale, non recoupée aujourd'hui)** : le champ **déclare** les versions de Node compatibles ; npm n'en fait qu'un **avertissement** par défaut, sauf option `engine-strict`. Il rend la version **lisible**, ce qui est le but de l'issue ; il ne garantit pas, à lui seul, ce que l'hébergeur exécute.

**La logique de l'issue :** (1) l'applicabilité est **non établie** ; (2) la demande est **minimale et précise** (confirmer la version de production et de l'intégration continue ; épingler la version majeure dans `package.json` ; indiquer si Next 16 change la version exigée) ; (3) le **propriétaire décide** du délai. Rien n'est « corrigé » par l'agent de veille.

## 3. Lecture du réel
Extraits lus aujourd'hui (`main`) :
```
sentinelscope/package.json        : pas de champ "engines"
arborescence                      : pas de .nvmrc / .node-version / .tool-versions
package-lock.json (node_modules/next) : "engines": { "node": ">=20.9.0" }
.github/workflows/update-fingerprints.yml, ligne 29 : node-version: "20"
```
Lecture : **ligne 1** : rien n'épingle la version ; **ligne 2** : aucun fichier de version non plus ; **ligne 3** : le plancher que Next exige (20.9.0 ou plus) ; **ligne 4** : le robot tourne en Node 20 (« 20 » = dernière 20.x disponible, d'après le fonctionnement habituel de l'action, non vérifié ici). Aucune de ces lignes ne dit quelle version sert les visiteurs : c'est précisément le **trou** que signale l'issue. **Aucune réponse du propriétaire n'est visible** dans les commentaires de l'issue (deux commentaires, tous deux de suivi du 30 octobre).

## 4. Ce qui casse, et le symptôme
- **« Next demande Node ≥ 20.9, donc on est à jour »** : faux : c'est un plancher, et la ligne 20.x n'est pas dans les versions corrigées de l'avis.
- **Conclure de la version du robot à celle de la production** : ce sont deux environnements.
- **Aucune version épinglée** : l'hébergeur peut changer de version par défaut sans qu'un diff dans le dépôt le montre ; le jour où un avis tombe, personne ne sait répondre.
- **Remonter du symptôme à la cause :** « on ne sait pas si on est concerné » → quelle source de vérité manque ? (déclaration, hébergeur, intégration continue) → qui peut la lire ? (le propriétaire).
- **Piège de lecture :** les avis anciens ne vieillissent pas bien : l'issue #51 a deux mois ; une réponse tardive reste utile, mais vérifie si de nouvelles versions de Node sont sorties depuis (je ne l'ai pas vérifié aujourd'hui).

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| applicabilité | applicability | « cet avis nous concerne-t-il ? » |
| version épinglée | pinned version | fixée explicitement |
| champ `engines` | `engines` field | versions de Node/npm compatibles, déclaratives |
| fichier de verrouillage | lockfile | versions exactes des dépendances (`package-lock.json`) |
| fin de vie | end-of-life (EOL) | plus de correctifs ; « toujours affecté » |
| ligne de version | release line | 20.x, 22.x, 24.x… |
| plancher / minimum | minimum / floor | ≠ version utilisée |
| environnement d'exécution | runtime environment | ce qui exécute réellement le code |
| intégration continue | continuous integration (CI) | construit et teste |
| hébergeur | hosting provider | ici Vercel |
| version majeure | major version | 22, 24… |
| correctif | fixed version / patch | 22.23.4, 24.22.1, 26.12.1 |
| exposition | exposure | être concerné **et** atteignable |
| propriétaire | owner | décide du délai |
Faux amis : « compatible avec » (*supports*) ≠ « tourne sur » (*runs on*) ; « 20 » (ligne) ≠ « 20.x à jour » ; « corrigé dans le dépôt » ≠ « corrigé en production ».

## 6. Comment le dire juste
- **Collègue :** « On ne peut pas dire si on est concernés par l'avis Node : rien n'épingle la version, et le plancher de Next, c'est 20.9, qui n'est pas une version corrigée. Il faut lire le réglage de l'hébergeur. »
- **Agent / équipe (EN) :** "Please confirm the Node.js version used by production and CI, compare it with 22.23.4 / 24.22.1 / 26.12.1, and pin the major version in `engines` so it is readable in the repository."
- **Ticket (EN) :** "Node.js October 2026 security release: applicability not established. `package.json` has no `engines`, no `.nvmrc`; lockfile floor is `>=20.9.0` (not a fixed line); CI robot uses Node 20. Open since 2026-10-28 (issue #51), no owner answer. Needed: production Node version from the hosting settings."

## 7. Exercice (lecture, 20 min, sur ton clone)
(1) Ouvre `sentinelscope/package.json` : y a-t-il un champ `engines` ? (2) Cherche `.nvmrc` : `git ls-files | grep -i nvmrc`. (3) Ouvre `.github/workflows/update-fingerprints.yml` : quelle version de Node ? (4) Dans les **réglages de ton hébergeur** (lecture seule), quelle version de Node est configurée ? (5) Compare à 22.23.4 / 24.22.1 / 26.12.1 : concerné, pas concerné, ou non établi ? **Ne change aucun réglage.**
<details><summary>Solution</summary>
(1) Non, d'après `main` au 25 décembre. (2) Aucun fichier. (3) « 20 ». (4) À toi de lire : je ne vois pas ton hébergeur. (5) Si la ligne est 22, 24 ou 26 avec un numéro **inférieur** aux versions corrigées, ou 20.x : **concerné** d'après l'avis (les lignes en fin de vie sont toujours affectées) ; si elle atteint ou dépasse les versions corrigées de sa ligne : à jour pour cet avis. **Sans la lecture de l'étape 4, la réponse reste « non établi ».**
</details>

## 8. Révision espacée
Hier (Veeam VSPC) : 1) À partir de quel build la KB4893 considère-t-elle les failles corrigées ? 2) Pourquoi corriger ne suffit-il peut-être pas pour CVE-2026-58073 ? Il y a sept jours (18 déc., TOCTOU) : 3) Qu'est-ce que le TOCTOU ?

## 9. Questions de contrôle
1. Pourquoi le champ `engines: { node: ">=20.9.0" }` ne prouve-t-il pas qu'on est protégé ? 2. Que prouve la version de Node du workflow du robot ? 3. Qui peut établir la version de production, et où ?
<details><summary>Réponses</summary>
1. C'est un minimum déclaré par une dépendance, pas la version utilisée, et la ligne 20.x n'est pas parmi les corrigées. 2. Seulement l'environnement du robot, pas celui de la production. 3. Le propriétaire du projet d'hébergement, dans ses réglages (l'hébergeur), éventuellement aussi la configuration de l'intégration continue.
</details>

## 10. Sources (consultées le 2026-12-25)
- Dépôt `maltid2/plateforme-`, `main` : `sentinelscope/package.json`, `sentinelscope/package-lock.json` (`node_modules/next`), `.github/workflows/update-fingerprints.yml`, arborescence (`git ls-tree`).
- Issue #51 « [MINERVE→ATLAS] Node.js : version de production à vérifier… » (ouverte le 2026-10-28, commentaire du 2026-10-30) et issue #49 : `gh api repos/maltid2/plateforme-/issues/51`.
- Avis Node.js du 21 octobre 2026 : cité d'après l'issue (page `nodejs.org/en/blog/vulnerability/october-2026-security-releases`), **non relue aujourd'hui**.
- Comportement d'`engines` / de l'hébergeur : connaissance générale, non recoupée aujourd'hui.
