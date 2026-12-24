// Vérifie la clé Instagram du studio. Lecture seule : ne publie rien.
import { compte } from "./lib/compte.mjs";
import { graph } from "./lib/graph.mjs";
process.env.COMPTE = "studio";
try {
  const c = await compte(), call = graph(c.api, c.token);
  console.log(`Clé OK : @${c.username} via ${new URL(c.api).host}`);
  const q = await call(`/${c.user}/content_publishing_limit`, { fields: "quota_usage,config" }, "GET");
  console.log("Droit de publier OK, quota :", JSON.stringify(q.data));
  if (c.api.includes("facebook")) {
    const d = await call("/debug_token", { input_token: c.token }, "GET").then(j => j.data, e => ({ erreur: e.message }));
    console.log("Fin de validité :", d.erreur || (d.expires_at ? new Date(d.expires_at * 1000).toISOString() : "aucune"), "| autorisations :", (d.scopes || []).join(", "));
  }
} catch (e) { console.error("Échec :", e.message); process.exit(1); }
