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
