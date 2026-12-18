// Tags Instagram des nageurs (stories) : liste nom;prenom;instagram lue dans le secret GitHub NAGEURS_INSTAGRAM
// (gardé privé : le dépôt est public), sinon dans assets/nageurs-instagram.csv
import fs from "node:fs";
// Clé indépendante des accents, majuscules, tirets et de l'ordre nom/prénom
const nz = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/[^A-Z]+/).filter(Boolean).sort().join(" ");
let MAP = null;
function load() {
  if (MAP) return MAP; MAP = {};
  const f = "assets/nageurs-instagram.csv";
  const txt = (process.env.NAGEURS_INSTAGRAM || "").trim() || (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");
  for (const l of txt.split(/\r?\n/)) {
    if (/^\s*nom\s*[;,\t]/i.test(l)) continue;              // ligne d'en-tête
    const [nom, prenom, ig] = l.split(/[;,\t]/).map(x => (x || "").trim());
    if (nom && ig) MAP[nz(nom + " " + prenom)] = ig.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "");
  }
  return MAP;
}
// names : "NOM Prénom (2011)" -> user_tags JSON (20 max, positions réparties dans l'image)
export function storyTags(names) {
  // Mentions automatiques coupées (Instagram refuse les comptes privés) : remettre MENTIONS=oui pour les réactiver
  if (process.env.MENTIONS !== "oui") return null;
  const m = load(), users = [...new Set(names.map(n => m[nz(n.replace(/\s*\(\d{4}\)\s*$/, ""))]).filter(Boolean))].slice(0, 20);
  if (!users.length) return null;
  return JSON.stringify(users.map((username, i) => ({ username, x: 0.25 + 0.5 * (i % 2), y: 0.4 + 0.025 * i })));
}

// Garde seulement les tags qu'Instagram accepte (un compte privé ou un pseudo faux fait refuser toute la liste).
// make(tagsJSON) crée un conteneur de test (jamais publié).
export async function goodTags(tags, make) {
  const ok = [];
  for (const t of JSON.parse(tags)) {
    try { await make(JSON.stringify([t])); ok.push(t); }
    catch (e) { console.log(`Tag refusé : @${t.username} (${e.message})`); }
  }
  return ok.length ? JSON.stringify(ok) : null;
}

// Compte Instagram d'un nageur ("NOM Prénom (2011)") ou "" (pour l'identification individuelle des stories portraits)
export const igOf = name => load()[nz(name.replace(/\s*\(\d{4}\)\s*$/, ""))] || "";
