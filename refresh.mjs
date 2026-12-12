// Prolonge la clé Instagram (valable ~60 jours) à chaque passage du vendredi.
// Si Instagram renvoie une nouvelle clé, elle est écrite dans new_token.txt pour que le workflow mette à jour le secret.
import fs from "node:fs";
const TOKEN = process.env.IG_TOKEN;
if (!TOKEN) { console.log("Pas de IG_TOKEN : rien à prolonger."); process.exit(0); }
if (!TOKEN.trim().startsWith("IG")) { console.log("Clé de type connexion unifiée : pas de prolongation nécessaire ici."); process.exit(0); }
const r = await fetch("https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=" + encodeURIComponent(TOKEN));
const j = await r.json();
if (j.error) { console.log("Prolongation impossible :", j.error.message); process.exit(0); }
console.log(`Clé prolongée : encore ${Math.round(j.expires_in / 86400)} jours.`);
if (j.access_token && j.access_token !== TOKEN) fs.writeFileSync("new_token.txt", j.access_token);
