#!/bin/sh
# Déchiffre les photos des nageurs dans .photos/ (dossier ignoré par git)
set -e
[ -n "$PHOTOS_PASS" ] || { echo "PHOTOS_PASS manquant"; exit 1; }
mkdir -p .photos
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "pass:$PHOTOS_PASS" -in "$(dirname "$0")/nageurs.tar.gz.enc" | tar -xzf - -C .photos
echo "Photos dans .photos/photos/"
