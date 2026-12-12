// Essaie plusieurs formats de user_tags sur un conteneur de story (jamais publié).
const TOKEN = process.env.IG_TOKEN.trim(), USER = process.env.IG_USER_ID.trim(), API = "https://graph.facebook.com/v25.0";
const img = process.env.IMG;
const tries = {
  "username+xy": [{ username: "gaetancalvar", x: 0.5, y: 0.5 }],
  "username seul": [{ username: "gaetancalvar" }],
  "compte club": [{ username: "lorient_natation" }],
};
for (const [k, t] of Object.entries(tries)) {
  const r = await fetch(`${API}/${USER}/media`, { method: "POST", body: new URLSearchParams({ image_url: img, media_type: "STORIES", user_tags: JSON.stringify(t), access_token: TOKEN }) }).then(r => r.json());
  console.log(k, "→", r.error ? r.error.message + " (" + r.error.code + "/" + (r.error.error_subcode || "") + ")" : "OK " + r.id);
}
const bd = await fetch(`${API}/${USER}?fields=business_discovery.username(gaetancalvar){username,id}&access_token=${TOKEN}`).then(r => r.json());
console.log("business_discovery gaetancalvar →", JSON.stringify(bd.error ? bd.error.message : bd.business_discovery));
