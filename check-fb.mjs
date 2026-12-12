// Vérifie la clé Facebook sans rien publier : page accessible et droits de publication.
const tok = (process.env.FB_TOKEN || "").trim(), want = (process.env.FB_PAGE_ID || "").trim();
if (!tok) { console.error("FB_TOKEN absent."); process.exit(1); }
const API = "https://graph.facebook.com/v25.0";
const r = await fetch(`${API}/me/accounts?fields=id,name,tasks,access_token&access_token=${encodeURIComponent(tok)}`).then(r => r.json());
if (r.error) { console.error("Clé refusée :", r.error.message); process.exit(1); }
for (const p of r.data || []) console.log(`Page : ${p.name} (${p.id}) – droits : ${(p.tasks || []).join(", ")}`);
const p = (r.data || []).find(x => !want || x.id === want);
if (!p) { console.error("La page", want, "n'est pas accessible avec cette clé."); process.exit(1); }
const perm = await fetch(`${API}/me/permissions?access_token=${encodeURIComponent(tok)}`).then(r => r.json());
console.log("Autorisations :", (perm.data || []).filter(x => x.status === "granted").map(x => x.permission).join(", ") || JSON.stringify(perm.error || perm));
console.log(`OK : le robot peut publier sur « ${p.name} »` + ((p.tasks || []).some(t => /CREATE_CONTENT|MANAGE/.test(t)) ? "" : " (attention : droit de création de contenu non listé)"));
