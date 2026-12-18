// Publication d'une photo + texte sur la page Facebook du club.
// Secret FB_TOKEN : clé (utilisateur système ou page) avec pages_manage_posts. FB_PAGE_ID facultatif.
const API = "https://graph.facebook.com/v25.0";
let PAGE = null;
async function page() {
  if (PAGE) return PAGE;
  const tok = (process.env.FB_TOKEN || "").trim(), want = (process.env.FB_PAGE_ID || "").trim();
  const r = await fetch(`${API}/me/accounts?fields=id,name,access_token&limit=50&access_token=${encodeURIComponent(tok)}`).then(r => r.json());
  if (r.error) throw new Error("Facebook : " + r.error.message);
  const p = (r.data || []).find(x => !want || x.id === want) || null;
  if (!p) throw new Error("Facebook : aucune page accessible avec cette clé" + (want ? ` (id ${want})` : ""));
  return (PAGE = p);
}
export const fbEnabled = () => !!(process.env.FB_TOKEN || "").trim();
export async function fbPhoto(url, message) {
  const p = await page();
  const r = await fetch(`${API}/${p.id}/photos`, { method: "POST", body: new URLSearchParams({ url, message, published: "true", access_token: p.access_token }) }).then(r => r.json());
  if (r.error) throw new Error("Facebook : " + r.error.message);
  return `${p.name} → ${r.post_id || r.id}`;
}
// Plusieurs photos dans une seule publication : photos envoyées sans les publier, puis un post qui les regroupe.
export async function fbPhotos(urls, message) {
  const p = await page(), ids = [];
  for (const url of urls) {
    const r = await fetch(`${API}/${p.id}/photos`, { method: "POST", body: new URLSearchParams({ url, published: "false", access_token: p.access_token }) }).then(r => r.json());
    if (r.error) throw new Error("Facebook : " + r.error.message);
    ids.push(r.id);
  }
  const body = new URLSearchParams({ message, access_token: p.access_token });
  ids.forEach((id, i) => body.append(`attached_media[${i}]`, JSON.stringify({ media_fbid: id })));
  const r = await fetch(`${API}/${p.id}/feed`, { method: "POST", body }).then(r => r.json());
  if (r.error) throw new Error("Facebook : " + r.error.message);
  return `${p.name} → ${r.id}`;
}
