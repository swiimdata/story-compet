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
