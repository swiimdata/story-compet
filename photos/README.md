# Photos des nageurs (chiffrées)

Chaque fichier `.enc` est le buste détouré d'un nageur, chiffré :
- pour **ajouter** une photo, la clé publique `cle-publique.pem` suffit : `node lib/photos.mjs ajouter "NOM Prénom" buste.png`
- seul le robot peut les **ouvrir**, avec la clé privée rangée dans le secret GitHub `PHOTOS_KEY`
- le nom de chaque fichier est une empreinte du nom du nageur : aucun nom lisible dans le dépôt

Le robot s'en sert pour les stories « portraits » (une par nageur) des compétitions régionales et nationales.
