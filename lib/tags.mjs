// Tags Instagram des nageurs (stories) à partir de assets/nageurs-instagram.csv (nom;prenom;instagram)
import fs from "node:fs";
// Clé indépendante des accents, majuscules, tirets et de l'ordre nom/prénom
const nz = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/[^A-Z]+/).filter(Boolean).sort().join(" ");
let MAP = null;
function load() {
  if (MAP) return MAP; MAP = {};
  const f = "assets/nageurs-instagram.csv"; if (!fs.existsSync(f)) return MAP;
  for (const l of fs.readFileSync(f, "utf8").split(/\r?\n/).slice(1)) {
    const [nom, prenom, ig] = l.split(/[;,\t]/).map(x => (x || "").trim());
    if (nom && ig) MAP[nz(nom + " " + prenom)] = ig.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "");
  }
  return MAP;
}
// names : "NOM Prénom (2011)" -> user_tags JSON (20 max, positions réparties dans l'image)
export function storyTags(names) {
  const m = load(), users = [...new Set(names.map(n => m[nz(n.replace(/\s*\(\d{4}\)\s*$/, ""))]).filter(Boolean))].slice(0, 20);
  if (!users.length) return null;
  return JSON.stringify(users.map((username, i) => ({ username, x: 0.25 + 0.5 * (i % 2), y: 0.4 + 0.025 * i })));
}
