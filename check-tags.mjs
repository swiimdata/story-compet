// Vérifie la liste NAGEURS_INSTAGRAM (sans afficher son contenu) contre les derniers résultats.
import fs from "node:fs";
import { storyTags } from "./lib/tags.mjs";
const raw = (process.env.NAGEURS_INSTAGRAM || "").trim();
console.log(raw ? `Liste trouvée : ${raw.split(/\r?\n/).length - 1} lignes de nageurs` : "Secret NAGEURS_INSTAGRAM vide ou absent");
for (const c of JSON.parse(fs.readFileSync("out/res-latest.json", "utf8"))) {
  const noms = c.noms || [];
  const ok = noms.filter(n => storyTags([n]));
  console.log(`${c.nom} : ${ok.length}/${noms.length} nageurs ont un compte dans la liste`);
}
