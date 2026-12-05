# Fiche — « Mon poste n'est pas à jour » : d'où vient la mise à jour, et quel journal lire

*Piste : poste de travail et support · samedi 5 décembre 2026 · lecture : 25 min*

> **Rappel :** observations sur un poste de **laboratoire**. Ne désactive pas de stratégie, ne vide pas de dossier de mise à jour et n'arrête pas de service sur le parc de ton employeur. Lire un journal ou la source de mise à jour d'un poste en dépannage est de l'exploitation normale.
> **Semaine du Patch Tuesday :** le 2ᵉ mardi de décembre tombe le **8 décembre**. C'est le bon moment pour savoir lire ce qui suit.

## 1. Pourquoi ce mécanisme
Fiche du 31 octobre : « suis-je corrigé ? » se lit dans le numéro de build. Reste la question inverse : **pourquoi ce poste ne reçoit-il pas la mise à jour ?** La réponse tient à **qui la lui propose** (Windows Update en ligne, un serveur WSUS, une politique de déploiement) et à **où regarder** quand l'échange échoue.

## 2. Le mécanisme (Microsoft Learn, pages lues le 2026-12-05)
- **Ce qui détermine l'offre.** La mise à jour proposée à un poste dépend de plusieurs attributs : version de build, branche, langue, architecture, et la **configuration de gestion des mises à jour** de l'appareil.
- **Pourquoi on me propose une ancienne mise à jour.** Un poste géré par un serveur **WSUS** ne reçoit que **ce que ce serveur propose** ; et dans un **groupe de déploiement**, l'administrateur peut **ralentir volontairement** le déploiement : tous les postes ne reçoivent pas la mise à jour le même jour.
- **Source réelle des mises à jour.** La page indique comment la connaître : en PowerShell administrateur, `$MUSM = New-Object -ComObject "Microsoft.Update.ServiceManager"` puis `$MUSM.Services` : une source qui « offre les mises à jour Windows » indique **Windows Update en ligne** ; une autre, un **serveur WSUS**. Une clé de stratégie du type `HKLM\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU` avec `UseWUServer = 1` dit au poste d'utiliser WSUS.
- **Les services en jeu.** L'interface Paramètres parle à l'**Update Orchestrator** (« Update State Orchestrator »), qui parle au service **Windows Update**. Si l'un s'arrête, l'écran peut rester « bloqué sur la recherche ».
- **Le réseau.** Windows Update télécharge par **WinHttp avec des requêtes à plage partielle (RFC 7233)** : les **proxys** doivent accepter les requêtes **HTTP RANGE**. Un proxy configuré au niveau **utilisateur** (Internet Explorer) mais pas au niveau **système** (WinHTTP) fait échouer la connexion aux serveurs de mise à jour.
- **Les journaux (page « Windows Update log files »).** `windowsupdate.log` (dans `C:\Windows\Logs\WindowsUpdate`, journaux de traçage ETW à fusionner avec `Get-WindowsUpdateLog`) ; `UpdateSessionOrchestration.etl` et `NotificationUxBroker.etl` (dans `C:\ProgramData\USOShared\Logs` : séquence téléchargement/installation/redémarrage, notifications) ; `CBS.log` (dans `%systemroot%\Logs\CBS` : la **partie installation**, pile de maintenance).
- **Codes d'erreur.** La page de référence les classe **par composant** ; par exemple `0x8024A004` = `WU_E_AU_PAUSED` : « Automatic Updates was unable to process incoming requests because it was paused ».

## 3. Lecture du réel
Extrait authentique du tableau « Windows Update log files » : `UpdateSessionOrchestration.etl` à utiliser quand « updates are available but download isn't getting triggered », « updates are downloaded but installation isn't triggered » ou « updates are installed but reboot isn't triggered » ; `CBS.log` « to troubleshoot the issues related to Windows Update installation ». Extrait authentique de la page de dépannage (cas « mauvaise installation de l'environnement ») : stratégie `"UseWUServer"=dword:00000001` et, dans le journal, « automatic update runs the scan and finds no update approved for it », donc rien à télécharger : **la configuration côté WSUS n'approuve rien pour ce poste**, ce n'est pas une panne du poste. **Je n'ai pas de sortie `$MUSM.Services` authentique de ton parc.**

## 4. Ce qui casse, et le symptôme
| Symptôme | Où regarder |
|---|---|
| « Aucune mise à jour » alors que le Patch Tuesday est sorti | source = WSUS qui n'a pas approuvé la mise à jour |
| Recherche qui ne finit pas (« frozen at scan ») | services *Update State Orchestrator* et *Windows Update* arrêtés |
| Téléchargement qui échoue derrière un proxy | proxy utilisateur sans proxy WinHTTP, ou proxy sans HTTP RANGE |
| Téléchargé mais pas installé | `UpdateSessionOrchestration.etl`, puis `CBS.log` |
| Installé mais pas de redémarrage | `UpdateSessionOrchestration.etl` |
| Mise à jour proposée plus ancienne que la dernière | WSUS ou déploiement progressif (volontaire) |
Remonter : source (`$MUSM.Services`) → services → proxy (utilisateur contre système) → journaux ETL → `CBS.log`.

## 5. Vocabulaire
| Français | English | Définition / piège |
|---|---|---|
| serveur de mises à jour | Windows Server Update Services (WSUS) | source interne de mises à jour |
| orchestrateur de mises à jour | Update Orchestrator | séquence téléchargement/installation |
| pile de maintenance | servicing stack | installe les mises à jour |
| journal de maintenance basée sur les composants | CBS log | partie installation |
| traçage d'événements | Event Tracing for Windows (ETW) | format des journaux .etl |
| déploiement progressif | phased / gradual rollout | ralenti volontairement |
| groupe de déploiement | deployment group | |
| requête à plage partielle | partial range request | HTTP RANGE |
| proxy système (WinHTTP) / proxy utilisateur | system (WinHTTP) / user proxy | deux réglages distincts |
| stratégie de groupe | Group Policy | fiche du 14 novembre |
| code d'erreur | error code | `0x8024…` |
| cumulative | cumulative update | contient les précédentes |
Faux amis : « Windows Update » (service, source en ligne) ≠ « mise à jour Windows » (le résultat) ; WSUS ≠ « le Windows Update du poste ».

## 6. Comment le dire juste
- **Collègue :** « Il est configuré pour WSUS et la mise à jour n'est pas approuvée côté serveur : ce n'est pas le poste, je regarde l'approbation. »
- **Prestataire (EN) :** "The client scans successfully but finds no updates. Could you confirm that the update is approved for this computer group on the WSUS server?"
- **Ticket (EN) :** "Update not offered on client. Checked: update source (Microsoft.Update.ServiceManager), `UseWUServer` policy, Update Orchestrator / Windows Update services, WinHTTP proxy. Next: `Get-WindowsUpdateLog` and WSUS approval."

## 7. Exercice (VM de laboratoire, 25 min, observation seulement)
Sur une VM Windows de test : (1) lis la source de mise à jour via `Microsoft.Update.ServiceManager` ; (2) repère l'existence de `C:\ProgramData\USOShared\Logs` et de `%systemroot%\Logs\CBS` ; (3) génère `WindowsUpdate.log` avec `Get-WindowsUpdateLog` et cherche la ligne « Finding updates ». **Avant de commencer**, écris ce que tu attends pour la source.
<details><summary>Solution</summary>
Sur une VM non gérée, la source attendue est Windows Update en ligne ; derrière un WSUS, la source WSUS. **Je n'ai pas rejoué cet exercice** : note ce que tu observes.
</details>

## 8. Révision espacée
Hier (PR redondante) : 1) Qu'est-ce qu'une base commune ? 2) Que prouve une fusion à blanc dont le diff est vide ? Il y a sept jours (28 nov, session sans DC) : 3) Quelle est la valeur par défaut du cache d'ouvertures de session ?

## 9. Questions de contrôle
1. Quels attributs déterminent l'offre ? 2. Quel journal lis-tu quand « téléchargé mais pas installé » ? 3. Pourquoi un proxy utilisateur ne suffit-il pas ?
<details><summary>Réponses</summary>
1. Build, branche, langue, architecture et configuration de gestion. 2. D'abord `UpdateSessionOrchestration.etl`, puis `CBS.log` pour l'installation. 3. Windows Update utilise WinHTTP (niveau système) : un proxy configuré seulement au niveau utilisateur ne s'applique pas.
</details>

## 10. Sources (consultées le 2026-12-05)
- Microsoft Learn, « Windows Update log files » : https://learn.microsoft.com/en-us/windows/deployment/update/windows-update-logs — journaux, emplacements, quand les utiliser.
- Microsoft Learn, « Windows Update issues troubleshooting » : https://learn.microsoft.com/en-us/windows/deployment/update/windows-update-troubleshooting — offre, WSUS, proxy, services, source des mises à jour.
- Microsoft Learn, « Windows Update error codes by component » : https://learn.microsoft.com/en-us/windows/deployment/update/windows-update-error-reference — codes `0x8024…`.
