// Publication sur la page Facebook du club (photo seule, ou plusieurs photos dans un même post).
// Secret FB_TOKEN : clé (utilisateur système ou page) avec pages_manage_posts. FB_PAGE_ID facultatif.
// Appels avec nouvelles tentatives sur les erreurs passagères (lib/graph.mjs).
import { graph } from "./graph.mjs";
const API = "https://graph.facebook.com/v25.0";
const fresh = u => u + (u.includes("?") ? "&" : "?") + "v=" + Date.now();   // évite qu'un ancien visuel en cache soit repris
let PAGE = null;
async function page() {
  if (PAGE) return PAGE;
  const tok = (process.env.FB_TOKEN || "").trim(), want = (process.env.FB_PAGE_ID || "").trim();
  const r = await graph(API, tok)("/me/accounts", { fields: "id,name,access_token", limit: 50 }, "GET").catch(e => { throw new Error("Facebook : " + e.message); });
  const p = (r.data || []).find(x => !want || x.id === want) || null;
  if (!p) throw new Error("Facebook : aucune page accessible avec cette clé" + (want ? ` (id ${want})` : ""));
  return (PAGE = { ...p, call: graph(API, p.access_token) });
}
export const fbEnabled = () => !!(process.env.FB_TOKEN || "").trim();
export async function fbPhoto(url, message) {
  const p = await page();
  const r = await p.call(`/${p.id}/photos`, { url: fresh(url), message, published: "true" }).catch(e => { throw new Error("Facebook : " + e.message); });
  return `${p.name} → ${r.post_id || r.id}`;
}
// Plusieurs photos dans une seule publication : photos envoyées sans les publier, puis un post qui les regroupe.
export async function fbPhotos(urls, message) {
  const p = await page(), ids = [];
  for (const url of urls) {
    const r = await p.call(`/${p.id}/photos`, { url: fresh(url), published: "false" }).catch(e => { throw new Error("Facebook : " + e.message); });
    ids.push(r.id);
  }
  const params = { message };
  ids.forEach((id, i) => params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id }));
  const r = await p.call(`/${p.id}/feed`, params).catch(e => { throw new Error("Facebook : " + e.message); });
  return `${p.name} → ${r.id}`;
}
