# Origine

Copié depuis https://github.com/pbakaus/impeccable (dossier `.claude/skills/impeccable`), commit e133001 du 30/11/2026, licence Apache 2.0 (LICENSE joint).

Vérifié avant installation : `scripts/impeccable` télécharge au premier lancement son moteur depuis
les releases GitHub de pbakaus/impeccable et refuse tout binaire dont le SHA-256 ne correspond pas à
`engine-checksums.txt`. `live-browser.js` ne parle qu'à un serveur local (localhost). Aucun hook posé.
