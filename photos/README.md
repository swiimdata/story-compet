# Photos des nageurs (chiffrées)

`nageurs.tar.gz.enc` contient, chiffrées (AES-256), les photos des nageurs :
- `photos/buste/NOM Prénom.png` : buste détouré (stories portraits)
- `photos/originales/NOM Prénom.jpg` : photo d'origine

Le mot de passe est dans le secret GitHub `PHOTOS_PASS` (jamais en clair dans le dépôt).
Déchiffrer : `PHOTOS_PASS=... sh photos/ouvrir.sh` → crée le dossier `photos/` local (ignoré par git).
