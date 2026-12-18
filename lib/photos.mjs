// Photos des nageurs, chiffrées dans le dépôt public :
//  - chaque buste détouré est chiffré avec la clé PUBLIQUE photos/cle-publique.pem (n'importe qui peut AJOUTER une photo)
//  - seul le robot peut les ouvrir, avec la clé PRIVÉE du secret GitHub PHOTOS_KEY
//  - le nom du fichier est une empreinte du nom du nageur : aucun nom lisible dans le dépôt
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";
import { execFileSync } from "node:child_process";

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
export const DIR = path.join(ROOT, "photos");
const CERT = path.join(DIR, "cle-publique.pem");
// "ROUSSERY-LOMENECH Tiyah (2011)" ou "Tiyah Roussery Lomenech" -> même clé
export const nk = s => s.replace(/\(\d{4}\)/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim().split(" ").sort().join(" ");
export const fileFor = name => path.join(DIR, crypto.createHash("sha256").update("story-compet:" + nk(name)).digest("hex").slice(0, 32) + ".enc");

export function addPhoto(name, pngFile) {
  execFileSync("openssl", ["cms", "-encrypt", "-binary", "-aes256", "-in", pngFile, "-outform", "DER", "-out", fileFor(name), CERT]);
  return fileFor(name);
}
let keyFile = null;
export const photosEnabled = () => !!(process.env.PHOTOS_KEY || "").trim();
// Renvoie le PNG (Buffer) du buste du nageur, ou null s'il n'a pas de photo
export function getPhoto(name) {
  const f = fileFor(name);
  if (!fs.existsSync(f) || !photosEnabled()) return null;
  if (!keyFile) { keyFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "k")), "k.pem"); fs.writeFileSync(keyFile, process.env.PHOTOS_KEY.trim() + "\n", { mode: 0o600 }); }
  return execFileSync("openssl", ["cms", "-decrypt", "-binary", "-inform", "DER", "-in", f, "-inkey", keyFile, "-recip", CERT]);
}

// Ajout en ligne de commande : node lib/photos.mjs ajouter "NOM Prénom" buste.png [...]
if (process.argv[1]?.endsWith("photos.mjs") && process.argv[2] === "ajouter") {
  const a = process.argv.slice(3);
  for (let i = 0; i < a.length; i += 2) console.log(a[i], "→", path.basename(addPhoto(a[i], a[i + 1])));
}
