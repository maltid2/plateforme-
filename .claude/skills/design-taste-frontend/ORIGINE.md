# Origine

Copié depuis https://github.com/leonxlnx/taste-skill (dossier `skills/taste-skill`, nom de skill
`design-taste-frontend`), version 2.5.1, commit 952435f du 27/11/2026, licence MIT.

Vérifié avant installation : le hook `Stop` déclaré dans SKILL.md ne lance `scripts/gate.mjs` que
pendant l'usage du skill et sort sans rien faire hors d'un build `.taste-skill/`. Les scripts
n'appellent que la page testée (souvent localhost), Chrome en local, et `photos.mjs` des banques de
photos libres. Le compte a une ancienne v1 (`anthropic-skills:design-taste-frontend`) : celle-ci la remplace pour ce projet.
