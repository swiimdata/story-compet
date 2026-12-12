// Publie les résultats listés dans out/res-latest.json : carrousel + story.
import fs from "node:fs";
import { captionResults } from "./lib/caption-results.mjs";
import { storyTags, goodTags } from "./lib/tags.mjs";
import { fbEnabled, fbPhoto } from "./lib/fb.mjs";
const TOKEN = (process.env.IG_TOKEN || "").trim(), USER = (process.env.IG_USER_ID || "me").trim();
const BASE = (process.env.IMG_BASE || "").replace(/\/$/, "");
const API = TOKEN.startsWith("IG") ? "https://graph.instagram.com/v21.0" : "https://graph.facebook.com/v25.0";
const STATE = "out/state.json", MODE = process.env.MODE || "story+post";
if (!TOKEN || !BASE) { console.error("IG_TOKEN ou IMG_BASE manquant."); process.exit(1); }
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { done: {} };
const list = JSON.parse(fs.readFileSync("out/res-latest.json", "utf8"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(p, params, method = "POST") {
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const r = method === "GET" ? await fetch(API + p + "?" + body) : await fetch(API + p, { method, body });
  const j = await r.json(); if (j.error) throw new Error(`${p} : ${j.error.message}`); return j;
}
async function waitReady(id) {
  for (let k = 0; k < 30; k++) {
    const s = await call(`/${id}`, { fields: "status_code" }, "GET");
    if (s.status_code === "FINISHED") return; if (s.status_code === "ERROR") throw new Error("image illisible pour Instagram");
    await sleep(3000);
  }
}
const url = f => `${BASE}/${f}?v=${Date.now()}`;
async function single(file, extra) { const { id } = await call(`/${USER}/media`, { image_url: url(file), ...extra }); await waitReady(id); return (await call(`/${USER}/media_publish`, { creation_id: id })).id; }
async function carousel(files, caption) {
  if (files.length === 1) return single(files[0], { caption });
  const kids = [];
  for (const f of files) { const { id } = await call(`/${USER}/media`, { image_url: url(f), is_carousel_item: "true" }); kids.push(id); }
  for (const k of kids) await waitReady(k);
  const { id } = await call(`/${USER}/media`, { media_type: "CAROUSEL", children: kids.join(","), caption });
  await waitReady(id); return (await call(`/${USER}/media_publish`, { creation_id: id })).id;
}
let fail = 0;
for (const c of list) {
  const k = "res-" + c.id; if (state.done[k] && !(process.env.FORCE_IDS || "").split(",").includes(c.id)) { console.log("Déjà publié :", c.nom); continue; }
  try {
    if (MODE.includes("post")) console.log("Post publié :", await single(c.post, { caption: captionResults(c) }));
    if (MODE.includes("story")) {
      const tags = storyTags([...c.podiums.flatMap(p => p.relay ? p.names : [p.n]), ...c.records.map(r => r.n), ...c.mpp.map(m => m.n)]);
      try { console.log("Story publiée :", await single(c.story, { media_type: "STORIES", ...(tags ? { user_tags: tags } : {}) }), tags ? `avec ${JSON.parse(tags).length} mention(s) : ${JSON.parse(tags).map(t => "@" + t.username).join(" ")}` : "sans mention (aucun compte connu)"); }
      catch (e) {
        if (!tags) throw e;
        console.log("Tags refusés (" + e.message + "), vérification un par un…");
        const ok = await goodTags(tags, tg => call(`/${USER}/media`, { image_url: url(c.story), media_type: "STORIES", user_tags: tg }));
        console.log("Story publiée :", await single(c.story, { media_type: "STORIES", ...(ok ? { user_tags: ok } : {}) }), ok ? `avec ${JSON.parse(ok).length} mention(s) : ${JSON.parse(ok).map(t => "@" + t.username).join(" ")}` : "sans mention");
      }
    }
    state.done[k] = new Date().toISOString();
    for (const m of c.merged || []) state.done["res-" + m] = state.done[k];
    if (fbEnabled() && (MODE.includes("post") || MODE.includes("fb")) && (!state.done["fb-" + k] || (process.env.FORCE_IDS || "").split(",").includes(c.id))) {
      try { console.log("Facebook publié :", await fbPhoto(`${BASE}/${c.post}`, captionResults(c))); state.done["fb-" + k] = new Date().toISOString(); }
      catch (e) { console.error(e.message); }
    }
  } catch (e) { fail++; console.error(`Échec pour ${c.nom} : ${e.message}`); }
}
fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
process.exit(fail ? 1 : 0);
