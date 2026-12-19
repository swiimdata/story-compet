// Publication à la demande d'images "libres" (pas une compétition) : story et/ou post Instagram, + Facebook pour le post.
// Les images sont d'abord déposées dans le dossier perso/ du dépôt (public), puis on lance le workflow "Publier une image".
// Entrées (variables d'environnement) :
//   STORY   : chemin(s) d'image(s) pour la story, séparés par des virgules (ex. perso/noel-story.jpg)
//   POST    : chemin d'image pour le post (format 4:5 conseillé, 1080×1350)
//   TEXTE   : légende du post
//   FACEBOOK: "oui" (défaut) pour aussi poster le post sur la page Facebook
import { fbEnabled, fbPhoto, fbPhotos } from "./lib/fb.mjs";

const TOKEN = (process.env.IG_TOKEN || "").trim(), USER = (process.env.IG_USER_ID || "me").trim();
const BASE = (process.env.IMG_BASE || "").replace(/\/$/, "");
const API = process.env.IG_API || (TOKEN.startsWith("IG") ? "https://graph.instagram.com/v21.0" : "https://graph.facebook.com/v25.0");
const STORY = (process.env.STORY || "").split(",").map(s => s.trim()).filter(Boolean);
const POST = (process.env.POST || "").split(",").map(s => s.trim()).filter(Boolean);   // plusieurs images = carrousel
const TEXTE = (process.env.TEXTE || "").replace(/\\n/g, "\n");
const FB = (process.env.FACEBOOK || "oui") === "oui";
const STAGS = (process.env.STORY_TAGS || "").split(",").map(s => s.trim().replace(/^@/, ""));   // un compte à identifier par story (même ordre)
if (!TOKEN || !BASE) { console.error("IG_TOKEN ou IMG_BASE manquant."); process.exit(1); }
if (!STORY.length && !POST.length) { console.error("Rien à publier : indique une image STORY et/ou POST."); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(p, params, method = "POST") {
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const r = method === "GET" ? await fetch(API + p + "?" + body) : await fetch(API + p, { method, body });
  const j = await r.json();
  if (j.error) throw new Error(`${p} : ${j.error.message}`);
  return j;
}
async function ready(id, what) {
  for (let k = 0; k < 60; k++) {
    const s = await call(`/${id}`, { fields: "status_code" }, "GET");
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR") throw new Error("Instagram n'a pas pu lire " + what);
    await sleep(3000);
  }
}
async function publishCarousel(files, caption) {
  const kids = [];
  for (const f of files) { const { id } = await call(`/${USER}/media`, { image_url: `${BASE}/${f}?v=${Date.now()}`, is_carousel_item: "true" }); await ready(id, f); kids.push(id); }
  const { id } = await call(`/${USER}/media`, { media_type: "CAROUSEL", children: kids.join(","), caption });
  await ready(id, "le carrousel");
  try { return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
  catch (e) { await sleep(8000); return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
}
async function publishOne(file, extra) {
  const url = `${BASE}/${file}?v=${Date.now()}`, video = /\.mp4$/i.test(file);   // vidéo (story animée) ou image
  const { id } = await call(`/${USER}/media`, video ? { video_url: url, ...extra } : { image_url: url, ...extra });
  for (let k = 0; k < 60; k++) {
    const s = await call(`/${id}`, { fields: "status_code" }, "GET");
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR") throw new Error("Instagram n'a pas pu lire l'image " + image_url);
    await sleep(3000);
  }
  // Une nouvelle tentative si Instagram répond "Media ID is not available" (passager)
  try { return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
  catch (e) { await sleep(8000); return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
}

let fail = 0;
for (const [i, f] of STORY.entries()) {
  const tag = STAGS[i] ? JSON.stringify([{ username: STAGS[i], x: 0.75, y: 0.3 }]) : null;
  if (tag) try { console.log(`Story publiée (${f}) avec identification @${STAGS[i]} :`, await publishOne(f, { media_type: "STORIES", user_tags: tag })); continue; }
    catch (e) { console.log(`Identification @${STAGS[i]} refusée par Instagram (${e.message}) : publication sans.`); }
  try { console.log(`Story publiée (${f}) :`, await publishOne(f, { media_type: "STORIES" })); }
  catch (e) { fail++; console.error(`Échec story ${f} : ${e.message}`); }
}
if (POST.length) {
  try {
    console.log(`Post publié (${POST.join(", ")}) :`, POST.length > 1 ? await publishCarousel(POST, TEXTE) : await publishOne(POST[0], { caption: TEXTE }));
    if (FB && fbEnabled()) {
      try { console.log("Facebook publié :", POST.length > 1 ? await fbPhotos(POST.map(f => `${BASE}/${f}`), TEXTE) : await fbPhoto(`${BASE}/${POST[0]}`, TEXTE)); }
      catch (e) { fail++; console.error(e.message); }
    }
  } catch (e) { fail++; console.error(`Échec post ${POST} : ${e.message}`); }
}
process.exit(fail ? 1 : 0);
