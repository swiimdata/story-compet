# Story compétition du week-end — Lorient Natation

Chaque jeudi, vendredi et samedi à 10h, 14h, 18h et 22h, le robot :
1. lit la liste des compétitions sur LiveFFN (même code que Suivi compét) ;
2. garde celles du week-end où le club 2323 a des nageurs **placés** dans la start list (série/couloir) — sinon il attend le passage suivant ;
3. génère une **story** (1080×1920) et un **post** carré (1080×1080) aux couleurs du club, dans `out/` ;
4. si la publication est activée, les publie sur Instagram (une seule fois par compétition, voir `out/state.json`).

## Réglages (Settings du dépôt)
- **Secrets** : `IG_TOKEN` (clé d'accès Instagram), `IG_USER_ID` (facultatif), `GH_PAT` (facultatif : permet au robot de sauvegarder la clé si Instagram en renvoie une nouvelle).
- La clé Instagram dure ~60 jours ; le robot la prolonge chaque vendredi.
- **Variables** : `PUBLIER` = `non` pour couper la publication auto (activée par défaut) ; `MODE` = `story`, `post` ou `story+post` ; `MIN_NAGEURS` = nombre minimum de nageurs du club pour faire un visuel (1 par défaut).
- Logo : déposer `assets/logo.png` (fond transparent) pour l'afficher en filigrane.

## Lancer à la main
Onglet **Actions** › « Story compétition du week-end » › **Run workflow** (choisir publier : non/oui).

## Test local
`npm ci && npx playwright install chromium && node run.mjs --demo`

## Utiliser le robot pour un autre club
1. **Fork** ce dépôt (bouton « Fork »), en **public**. Supprimer le contenu du dossier `out/` (sauf rien) pour repartir de zéro.
2. Remplacer `assets/logo.png` par le logo du club (PNG, fond transparent ou blanc).
3. **Settings › Secrets and variables › Actions** :
   - Secrets : `IG_TOKEN` (clé Instagram), `IG_USER_ID` (identifiant du compte Instagram).
   - Variables : `CLUB` (code structure FFN, visible dans l'URL LiveFFN du club), `CLUB_NOM`, `SLOGAN_VISUEL` (bas des images), `SLOGAN` (légende) et, si on en veut, `HASHTAGS` (aucun par défaut).
4. Onglet **Actions** : activer les workflows, puis « Run workflow » avec publier = non pour un premier essai.

## Défi du Million — story de bilan mensuel
Le dernier jour de chaque mois à 21h, le workflow « Défi du Million — bilan du mois » lit le bilan du mois dans l'appli du défi (Google Apps Script) et prépare une story : objectif collectif, nageurs actifs, séances, top 3, le plus régulier, badges débloqués, bienvenue aux nouveaux, objectif du mois suivant.
- **Variable** `DEFI_API` : adresse de l'appli web Apps Script du défi (se termine par `/exec`). Sans elle, le workflow ne fait rien.
- Par défaut, la story est **préparée mais pas publiée** : Vincent valide, puis Run workflow avec publier = oui. **Variable** `DEFI_PUBLIER` = `oui` pour la publier automatiquement.
- Essai à la main : Actions › « Défi du Million — bilan du mois » › Run workflow, mois `AAAA-MM`, publier = non → l'image est dans les artefacts.

## Publier une image à la demande
1. Déposer l'image dans le dossier `perso/` (story 1080×1920, post 1080×1350).
2. Actions → « Publier une image » → Run workflow : chemin de la story et/ou du post, texte du post, Facebook oui/non.

## Stories portraits (compétitions régionales et nationales)
À chaque annonce, le robot publie aussi une story par nageur qui a une photo : buste détouré, nom, nages (sans jours ni horaires),
et identifie le nageur quand son compte Instagram le permet. Photos chiffrées dans `photos/` (secret `PHOTOS_KEY`).
Variable `PORTRAITS` : `regional` (défaut), `tous` ou `non`.
