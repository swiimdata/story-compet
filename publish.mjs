// Publie sur Instagram les visuels listés dans out/latest.json (story + post).
// Variables (secrets GitHub) : IG_TOKEN (clé d'accès Instagram), IG_USER_ID (facultatif, sinon "me")
// Les images doivent être accessibles publiquement : IMG_BASE = adresse publique du dossier du dépôt.
import fs from "node:fs";
import { storyTags, goodTags, igOf } from "./lib/tags.mjs";
import { fbEnabled, fbPhoto, fbPhotos } from "./lib/fb.mjs";

const TOKEN = (process.env.IG_TOKEN || "").trim(), USER = (process.env.IG_USER_ID || "me").trim();
const BASE = (process.env.IMG_BASE || "").replace(/\/$/, "");
// Clé "connexion Instagram" (commence par IG) -> graph.instagram.com ; clé "connexion unifiée"/Facebook -> graph.facebook.com
const API = process.env.IG_API || (TOKEN.startsWith("IG") ? "https://graph.instagram.com/v21.0" : "https://graph.facebook.com/v25.0");
if (API.includes("facebook") && USER === "me") { console.error("Avec cette clé, il faut aussi le secret IG_USER_ID (identifiant du compte Instagram)."); process.exit(1); }
const STATE = "out/state.json";
const MODE = process.env.MODE || "story+post"; // "story", "post" ou "story+post"
if (!TOKEN || !BASE) { console.error("IG_TOKEN ou IMG_BASE manquant : rien n'est publié."); process.exit(1); }

const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { done: {} };
const list = JSON.parse(fs.readFileSync("out/latest.json", "utf8"));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function call(pathname, params, method = "POST") {
  const u = new URL(API + pathname);
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const r = method === "GET" ? await fetch(u + "?" + body) : await fetch(u, { method, body });
  const j = await r.json();
  if (j.error) throw new Error(`${pathname} : ${j.error.message}`);
  return j;
}

async function publishOne(file, extra) {
  const image_url = `${BASE}/${file}?v=${Date.now()}`;
  const { id } = await call(`/${USER}/media`, { image_url, ...extra });
  for (let k = 0; k < 20; k++) {                       // attendre qu'Instagram ait récupéré l'image
    const s = await call(`/${id}`, { fields: "status_code" }, "GET");
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR") throw new Error("Instagram n'a pas pu lire l'image " + image_url);
    await sleep(3000);
  }
  return (await call(`/${USER}/media_publish`, { creation_id: id })).id;
}

// Carrousel : plusieurs images dans une seule publication
async function publishCarousel(files, caption) {
  const kids = [];
  for (const f of files) {
    const { id } = await call(`/${USER}/media`, { image_url: `${BASE}/${f}?v=${Date.now()}`, is_carousel_item: "true" });
    for (let k = 0; k < 20; k++) { const st = await call(`/${id}`, { fields: "status_code" }, "GET"); if (st.status_code === "FINISHED") break; if (st.status_code === "ERROR") throw new Error("Instagram n'a pas pu lire " + f); await sleep(3000); }
    kids.push(id);
  }
  const { id } = await call(`/${USER}/media`, { media_type: "CAROUSEL", children: kids.join(","), caption });
  for (let k = 0; k < 20; k++) { const st = await call(`/${id}`, { fields: "status_code" }, "GET"); if (st.status_code === "FINISHED") break; await sleep(3000); }
  try { return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
  catch (e) { await sleep(8000); return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
}
const prenoms = c => { const p = (c.liste || []).map(n => n.replace(/\s*\(\d{4}\)/, "").split(" ").filter(w => /[a-zà-ÿ]/.test(w)).join(" ")); return p.length > 1 ? p.slice(0, -1).join(", ") + " et " + p.at(-1) : p[0] || ""; };

let fail = 0;
for (const c of list) {
  if (state.done[c.id] && !process.env.FORCE) { console.log(`Déjà publié : ${c.nom}`); continue; }
  const NOM = process.env.CLUB_NOM || "Lorient Natation", SLOGAN = process.env.SLOGAN || "GO LORIENT GO 🟣⚪", TAGS = process.env.HASHTAGS || "";
  const caption = `🏊 Ce week-end : ${c.nom} (${c.ville})\n${c.nageurs} nageur${c.nageurs > 1 ? "s" : ""} de ${NOM} engagé${c.nageurs > 1 ? "s" : ""} 💪\n\n${SLOGAN}${TAGS ? "\n" + TAGS : ""}`;
  try {
    if (MODE.includes("story")) {
      const tags = storyTags(c.liste || []);
      try { console.log("Story publiée :", await publishOne(c.story, { media_type: "STORIES", ...(tags ? { user_tags: tags } : {}) }), tags ? `(${JSON.parse(tags).length} tags)` : ""); }
      catch (e) {
        if (!tags) throw e;
        console.log("Tags refusés (" + e.message + "), vérification un par un…");
        const ok = await goodTags(tags, tg => call(`/${USER}/media`, { image_url: `${BASE}/${c.story}?v=${Date.now()}`, media_type: "STORIES", user_tags: tg }));
        console.log("Story publiée :", await publishOne(c.story, { media_type: "STORIES", ...(ok ? { user_tags: ok } : {}) }), ok ? `(${JSON.parse(ok).length} tags)` : "sans tags");
      }
    }
    // Compétition régionale/nationale avec toutes les photos : annonce + images « 4 nageurs » dans la même publication
    const grp = (c.groupes || []).length && !state.done["gp-" + c.id] ? c.groupes : [];
    const cap = grp.length ? caption.replace(/\n\n/, `\n${prenoms(c)} : fais défiler pour voir leurs épreuves et leurs horaires 👉\n\n`) : caption;
    if (MODE.includes("post")) {
      console.log("Post publié :", grp.length ? await publishCarousel([c.post, ...grp], cap) : await publishOne(c.post, { caption }));
      if (grp.length) state.done["gp-" + c.id] = new Date().toISOString();
    }
    state.done[c.id] = new Date().toISOString();
    for (const m of c.merged || []) state.done[m] = state.done[c.id];
    if (fbEnabled() && MODE.includes("post") && !state.done["fb-" + c.id]) {
      try { console.log("Facebook publié :", grp.length ? await fbPhotos([c.post, ...grp].map(f => `${BASE}/${f}`), cap) : await fbPhoto(`${BASE}/${c.post}`, caption)); state.done["fb-" + c.id] = new Date().toISOString(); }
      catch (e) { console.error(e.message); }
    }
  } catch (e) { fail++; console.error(`Échec pour ${c.nom} : ${e.message}`); }
}
// Photos arrivées après l'annonce : publication « 4 nageurs par image » à part (Instagram + Facebook)
for (const c of list) {
  if (!(c.groupes || []).length || state.done["gp-" + c.id] || !state.done[c.id] || !MODE.includes("post")) continue;
  const NOM = process.env.CLUB_NOM || "Lorient Natation", SLOGAN = process.env.SLOGAN || "GO LORIENT GO 🟣⚪";
  const n = (c.liste || []).length, cap = `Ils sont ${n} à défendre les couleurs de ${NOM} au ${c.nom.replace(/\s*[-–]\s*[A-ZÉÈ][a-zéèëï]+(?:[ -][A-ZÉÈ][a-zéèëï]+)+\s*$/, "")}, à ${c.ville.charAt(0) + c.ville.slice(1).toLowerCase()} 🏊\n\n${prenoms(c)} : fais défiler pour retrouver leurs épreuves et leurs horaires 👉\n\n${SLOGAN}`;
  try {
    console.log("Publication nageurs :", await publishCarousel(c.groupes, cap)); state.done["gp-" + c.id] = new Date().toISOString();
    if (fbEnabled()) try { console.log("Facebook :", await fbPhotos(c.groupes.map(f => `${BASE}/${f}`), cap)); } catch (e) { console.error(e.message); }
  } catch (e) { fail++; console.error(`Échec publication nageurs ${c.nom} : ${e.message}`); }
}

// Stories portraits (une par nageur), avec identification du nageur quand Instagram l'accepte (compte public)
for (const c of list) {
  if (!(c.portraits || []).length || state.done["pt-" + c.id] || !MODE.includes("story")) continue;
  let ok = 0;
  for (const pt of c.portraits) {
    const ig = igOf(pt.nom), tag = ig ? JSON.stringify([{ username: ig, x: 0.75, y: 0.25 }]) : null;
    try {
      if (tag) try { await publishOne(pt.file, { media_type: "STORIES", user_tags: tag }); ok++; console.log(`Portrait publié (${pt.file}) avec identification`); continue; }
        catch (e) { console.log(`Identification refusée pour ${pt.file} (compte privé ?) : publication sans`); }
      await publishOne(pt.file, { media_type: "STORIES" }); ok++; console.log(`Portrait publié (${pt.file})`);
    } catch (e) { fail++; console.error(`Échec portrait ${pt.file} : ${e.message}`); }
  }
  if (ok) state.done["pt-" + c.id] = new Date().toISOString();
}
fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
process.exit(fail ? 1 : 0);
