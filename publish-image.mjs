// Publication à la demande d'images "libres" (pas une compétition) : story et/ou post Instagram, + Facebook pour le post.
// Les images sont d'abord déposées dans le dossier perso/ du dépôt (public), puis on lance le workflow "Publier une image".
// Entrées (variables d'environnement) :
//   STORY   : chemin(s) d'image(s) pour la story, séparés par des virgules (ex. perso/noel-story.jpg)
//   POST    : chemin d'image pour le post (format 4:5 conseillé, 1080×1350)
//   TEXTE   : légende du post
//   FACEBOOK: "oui" (défaut) pour aussi poster le post sur la page Facebook
import { fbEnabled, fbPhoto, fbPhotos } from "./lib/fb.mjs";
import { graph } from "./lib/graph.mjs";
import { compte } from "./lib/compte.mjs";

const { nom: COMPTE, token: TOKEN, user: USER, api: API } = await compte();   // Lorient Natation (défaut) ou studio
const BASE = (process.env.IMG_BASE || "").replace(/\/$/, "");
const STORY = (process.env.STORY || "").split(",").map(s => s.trim()).filter(Boolean);
const POST = (process.env.POST || "").split(",").map(s => s.trim()).filter(Boolean);   // plusieurs images = carrousel
const TEXTE = (process.env.TEXTE || "").replace(/\\n/g, "\n");
const FB = COMPTE === "lorient-natation" && (process.env.FACEBOOK || "oui") === "oui";   // la page Facebook est celle du club, jamais pour le studio
const STAGS = (process.env.STORY_TAGS || "").split(",").map(s => s.trim().replace(/^@/, ""));   // compte(s) à identifier par story (même ordre ; plusieurs pour une même story : compte1+compte2)
const ESSAI = process.env.ESSAI === "oui";   // teste seulement les mentions des stories, ne publie rien
if (!TOKEN || !BASE) { console.error("IG_TOKEN ou IMG_BASE manquant."); process.exit(1); }
if (!STORY.length && !POST.length) { console.error("Rien à publier : indique une image STORY et/ou POST."); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
const call = graph(API, TOKEN);   // nouvelles tentatives automatiques sur les erreurs passagères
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
    if (s.status_code === "ERROR") throw new Error("Instagram n'a pas pu lire l'image " + file);
    await sleep(3000);
  }
  // Une nouvelle tentative si Instagram répond "Media ID is not available" (passager)
  try { return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
  catch (e) { await sleep(8000); return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
}

let fail = 0;
for (const [i, f] of STORY.entries()) {
  const noms = (STAGS[i] || "").split("+").map(n => n.trim().replace(/^@/, "")).filter(Boolean);
  const json = l => JSON.stringify(l.map((username, k) => ({ username, x: 0.75, y: +(0.3 + 0.1 * k).toFixed(2) })));   // avec position, comme les stories du club dont les mentions fonctionnent
  // Chaque compte est essayé seul (rien n'est publié à cette étape) : un compte refusé n'empêche pas les autres
  const ok = [];
  for (const n of noms) {
    try { await call(`/${USER}/media`, { image_url: `${BASE}/${f}?v=${Date.now()}`, media_type: "STORIES", user_tags: json([n]) }); ok.push(n); console.log(`Mention @${n} : acceptée`); }
    catch (e) { console.log(`Mention @${n} : refusée par Instagram (${e.message})`); }
  }
  if (ESSAI) { if (ok.length > 1) try { await call(`/${USER}/media`, { image_url: `${BASE}/${f}?v=${Date.now()}`, media_type: "STORIES", user_tags: json(ok) }); console.log("Mentions ensemble : acceptées"); } catch (e) { console.log(`Mentions ensemble : refusées (${e.message})`); } continue; }
  if (ok.length) try { console.log(`Story publiée (${f}) avec ${ok.map(n => "@" + n).join(" ")} :`, await publishOne(f, { media_type: "STORIES", user_tags: json(ok) })); continue; }
    catch (e) { if (/media_publish/.test(e.message)) { fail++; console.error(`Échec story ${f} : ${e.message}`); continue; } console.log(`Mentions refusées (${e.message}) : publication sans.`); }
  try { console.log(`Story publiée (${f}) :`, await publishOne(f, { media_type: "STORIES" })); }
  catch (e) { fail++; console.error(`Échec story ${f} : ${e.message}`); }
}
if (POST.length && !ESSAI) {
  try {
    const id = POST.length > 1 ? await publishCarousel(POST, TEXTE) : await publishOne(POST[0], { caption: TEXTE });
    console.log(`Post publié (${POST.join(", ")}) :`, id);
    try { console.log("Lien :", (await call(`/${id}`, { fields: "permalink" }, "GET")).permalink); } catch (e) { console.log("Lien non lu :", e.message); }
    if (FB && fbEnabled()) {
      try { console.log("Facebook publié :", POST.length > 1 ? await fbPhotos(POST.map(f => `${BASE}/${f}`), TEXTE) : await fbPhoto(`${BASE}/${POST[0]}`, TEXTE)); }
      catch (e) { fail++; console.error(e.message); }
    }
  } catch (e) { fail++; console.error(`Échec post ${POST} : ${e.message}`); }
}
process.exit(fail ? 1 : 0);
