// Vérifie la clé Instagram sans rien publier.
const TOKEN = (process.env.IG_TOKEN || "").trim(), USER = (process.env.IG_USER_ID || "me").trim();
const API = TOKEN.startsWith("IG") ? "https://graph.instagram.com/v21.0" : "https://graph.facebook.com/v25.0";
if (!TOKEN) { console.error("IG_TOKEN absent."); process.exit(1); }
const r = await fetch(`${API}/${USER}?fields=id,username&access_token=${encodeURIComponent(TOKEN)}`);
const j = await r.json();
if (j.error) { console.error("Clé refusée :", j.error.message); process.exit(1); }
console.log(`Clé OK : compte @${j.username} (${j.id})`);
const q = await fetch(`${API}/${USER}/content_publishing_limit?fields=quota_usage,config&access_token=${encodeURIComponent(TOKEN)}`).then(r => r.json());
console.log("Quota de publication :", JSON.stringify(q.data || q.error));
const m = await fetch(`${API}/${USER}/media?fields=id,media_type,media_product_type,permalink,timestamp,caption&limit=8&access_token=${encodeURIComponent(TOKEN)}`).then(r => r.json());
for (const x of m.data || []) console.log("Média :", x.timestamp, x.media_product_type, x.permalink, (x.caption || "").slice(0, 40).replace(/\n/g, " "));
if (m.error) console.log("Liste médias :", m.error.message);
for (const id of (process.env.CHECK_IDS || "").split(",").filter(Boolean)) {
  const d = await fetch(`${API}/${id}?fields=id,media_product_type,permalink,timestamp&access_token=${encodeURIComponent(TOKEN)}`).then(r => r.json());
  console.log("ID", id, "→", JSON.stringify(d.error ? d.error.message : d));
}
