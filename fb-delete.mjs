// Supprime des publications de la page Facebook (ids séparés par des virgules dans FB_DELETE).
const tok = (process.env.FB_TOKEN || "").trim(), want = (process.env.FB_PAGE_ID || "").trim(), API = "https://graph.facebook.com/v25.0";
const r = await fetch(`${API}/me/accounts?fields=id,access_token&access_token=${encodeURIComponent(tok)}`).then(r => r.json());
const p = (r.data || []).find(x => !want || x.id === want); if (!p) { console.error("Page introuvable"); process.exit(1); }
for (let id of (process.env.FB_DELETE || "").split(",").filter(Boolean)) {
  if (!id.includes("_")) id = `${p.id}_${id}`;
  const d = await fetch(`${API}/${id}?access_token=${encodeURIComponent(p.access_token)}`, { method: "DELETE" }).then(r => r.json());
  console.log("Suppression Facebook", id.split("_")[1], "→", JSON.stringify(d));
}
