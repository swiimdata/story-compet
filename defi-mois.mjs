// Défi du Million — story Instagram de fin de mois (bilan collectif).
// Usage : node defi-mois.mjs render   → génère out/defi-AAAA-MM-story.jpg + out/defi-latest.json
//         node defi-mois.mjs publish  → publie la story (une seule fois par mois, voir out/state.json)
// Variables : DEFI_API (adresse /exec de l'appli web Apps Script du défi), MOIS (AAAA-MM, facultatif),
//             IG_TOKEN, IG_USER_ID, IMG_BASE (pour publier), FORCE=1 pour republier.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, "out");
const LATEST = path.join(OUT, "defi-latest.json");
const STATE = path.join(OUT, "state.json");
const etape = process.argv[2] || "render";

// Date du jour à Paris (AAAA-MM-JJ)
const parisISO = (d = new Date()) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(d);

// ---------------------------------------------------------------- RENDU
async function render() {
  const API = (process.env.DEFI_API || "").trim();
  if (!API) { console.log("Variable DEFI_API absente : rien à faire (l'appli du défi n'est pas encore branchée)."); return; }

  let mois = (process.env.MOIS || "").trim();
  if (!mois) {
    // Passage automatique : seulement le dernier jour du mois (demain = le 1er, heure de Paris)
    const demain = parisISO(new Date(Date.now() + 864e5));
    if (process.env.GITHUB_EVENT_NAME === "schedule" && !demain.endsWith("-01")) {
      console.log(`Pas le dernier jour du mois (${parisISO()}) : rien à faire.`); return;
    }
    mois = parisISO().slice(0, 7);
  }

  const r = await (await fetch(`${API}?action=rapport&mois=${mois}`)).json();
  if (!r.ok) throw new Error("Bilan illisible : " + (r.msg || JSON.stringify(r)));
  console.log(`Bilan ${r.nom} : ${Math.round(r.total / 1000)} km, ${r.actifs} nageurs, ${r.seances} séances`);

  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const file = `defi-${mois}-story.jpg`;
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(storyHtml(r), { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForFunction(() => document.body.dataset.ok);
  await p.screenshot({ path: path.join(OUT, file), type: "jpeg", quality: 92 });
  await browser.close();
  fs.writeFileSync(LATEST, JSON.stringify({ id: "defi-" + mois, nom: r.nom, story: "out/" + file }, null, 2));
  console.log("Visuel créé : out/" + file);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "genere=1\n");
}

// ---------------------------------------------------------------- VISUEL
const font = (pkg, f) => "data:font/woff2;base64," +
  fs.readFileSync(path.join(ROOT, "node_modules/@fontsource", pkg, "files", f)).toString("base64");
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const km = m => (m / 1000).toLocaleString("fr-FR", { maximumFractionDigits: m < 100000 ? 1 : 0 });
const nb = n => Math.round(n).toLocaleString("fr-FR");

export function storyHtml(r) {
  const FONTS = [["Righteous", 400, font("righteous", "righteous-latin-400-normal.woff2")],
    ["Rubik", 500, font("rubik", "rubik-latin-500-normal.woff2")],
    ["Rubik", 700, font("rubik", "rubik-latin-700-normal.woff2")]]
    .map(([f, w, u]) => `@font-face{font-family:'${f}';font-weight:${w};src:url(${u}) format('woff2')}`).join("\n");
  const moisMin = r.nom.split(" ")[0].toUpperCase();
  const obj = r.objectifKm * 1000;
  const pct = obj ? Math.floor(r.total / obj * 100) : 0;
  const atteint = obj && r.total >= obj;

  // Cadre blanc : le total à gauche, les 3 chiffres à droite, la jauge dessous s'il y a un objectif
  const chiffres = `<div class="duo"><div><b>${r.actifs}</b>nageurs</div><div><b>${r.seances}</b>séances</div><div><b>${km(r.totalAnnee)}</b>km en ${r.anneeNom}</div></div>`;
  const jauge = `<div class="haut"><div><div class="kpi"><span class="big">${km(r.total)}</span><span class="sur">${obj ? ` / ${nb(r.objectifKm)}` : ""} km</span></div>
    <div class="etat">${!obj ? "NAGÉS ENSEMBLE" : atteint ? "OBJECTIF ATTEINT !" : `${pct} % DE L'OBJECTIF`}</div></div>${chiffres}</div>
    ${obj ? `<div class="barre"><i style="width:${Math.min(100, pct)}%"></i></div>` : ""}`;

  const podium = (r.top || []).map((t, i) => `<div class="pod"><span class="rg">${i + 1}</span><span class="nm">${esc(t.nom)}</span><span class="v">${km(t.total)} km</span></div>`).join("");
  // Tous les autres nageurs du mois (au moins une distance saisie), sur 2 colonnes, 3 s'ils sont nombreux
  const autres = (r.tous || []).slice(3);
  const liste = autres.length ? `<div class="bloc-tous"><div class="lab">ILS ONT AUSSI NAGÉ</div><div class="tous${autres.length > 24 ? " c3" : ""}">${autres.map(t => `<div><b>${esc(t.nom)}</b><span>${km(t.total)}</span></div>`).join("")}</div></div>` : "";
  // Badges : liste simple jusqu'à 3 ; au-delà, sur 2 colonnes (jusqu'à 8), puis « + N autres »
  const B = r.badges || [], deuxCol = B.length > 3, maxB = deuxCol ? 8 : 3;
  const nomBadge = b => esc(b.badge.replace(/^[^\p{L}\d]+/u, ""));
  const badges = !B.length ? "" : (deuxCol
    ? `<div class="g2">${B.slice(0, maxB).map(b => `<div><b>${esc(b.nom)}</b><span>${nomBadge(b)}</span></div>`).join("")}</div>`
    : B.slice(0, maxB).map(b => `<div class="ln"><b>${esc(b.nom)}</b><span>${nomBadge(b)}</span></div>`).join(""))
    + (B.length > maxB ? `<div class="ln plus">+ ${B.length - maxB} autre${B.length - maxB > 1 ? "s" : ""}</div>` : "");
  const nouveaux = (r.nouveaux || []).length
    ? `<div class="bloc bloc-bienvenue"><div class="lab">BIENVENUE</div><div class="txt">${esc(r.nouveaux.slice(0, 5).join(", "))}${r.nouveaux.length > 5 ? ` et ${r.nouveaux.length - 5} autres` : ""}</div></div>` : "";
  const suiv = r.suivant && r.suivant.objectifKm
    ? `<div class="next"><span>OBJECTIF ${esc(r.suivant.nom.split(" ")[0].toUpperCase())}</span><b>${nb(r.suivant.objectifKm)} KM</b></div>` : "";

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden}
body{background:#fff6e6 radial-gradient(#2b1d3a22 3px,transparent 3.5px) 0 0/40px 40px;font-family:Rubik;color:#2b1d3a}
.hd{position:absolute;left:0;right:0;top:0;height:540px;background:linear-gradient(160deg,#4b2a7b 0 38%,#19a7a0 38% 66%,#e2207e 66%)}
.zz{position:absolute;left:0;right:0;top:512px;height:40px;background:linear-gradient(135deg,#ffd23f 25%,transparent 25%) -20px 0/40px 40px,linear-gradient(225deg,#ffd23f 25%,transparent 25%) -20px 0/40px 40px}
.wrap{position:absolute;left:70px;right:70px;top:210px;bottom:240px;display:flex;flex-direction:column}
.k{font-weight:700;letter-spacing:10px;color:#fff;font-size:30px}
h1{font-family:Righteous;font-weight:400;color:#fff;font-size:96px;line-height:1;margin-top:10px;text-shadow:7px 7px 0 #2b1d3a}
h2{font-family:Righteous;font-weight:400;color:#fff;background:#4b2a7b;font-size:50px;line-height:1;margin:-20px -32px 16px;padding:16px 32px 18px;border-bottom:5px solid #2b1d3a;border-radius:18px 18px 0 0}
.carte{background:#fff;border:5px solid #2b1d3a;box-shadow:12px 12px 0 #2b1d3a;border-radius:24px;padding:20px 32px;margin-top:32px}
.haut{display:flex;justify-content:space-between;align-items:center;gap:24px}
.kpi{font-family:Righteous;color:#e2207e;white-space:nowrap;line-height:1}.big{font-size:104px}.sur{font-size:44px;color:#4b2a7b}
.barre{height:34px;background:#3c2a6b;border-radius:17px;margin-top:16px;overflow:hidden}
.barre i{display:block;height:100%;background:linear-gradient(90deg,#1fe0d9,#ff3e9a);box-shadow:0 0 24px #ff3e9a;border-radius:20px}
.etat{font-weight:700;letter-spacing:3px;font-size:24px;margin-top:6px;color:#4b2a7b;white-space:nowrap}
.duo{display:flex;gap:26px;text-align:center}
.duo div{font-size:24px;font-weight:500;white-space:nowrap}.duo b{display:block;font-family:Righteous;font-weight:400;font-size:50px;line-height:1.15;color:#4b2a7b}
.bloc{margin-top:20px}
.lab{display:inline-block;background:#ffd23f;border:4px solid #2b1d3a;border-radius:12px;font-weight:700;letter-spacing:5px;font-size:25px;padding:4px 16px}
.pod{display:flex;align-items:center;gap:18px;font-size:34px;margin-top:6px}
.rg{font-family:Righteous;width:54px;height:54px;border-radius:50%;background:#e2207e;color:#fff;display:flex;align-items:center;justify-content:center;border:4px solid #2b1d3a;font-size:36px;flex-shrink:0}
.pod:nth-child(3) .rg{background:#19a7a0}.pod:nth-child(4) .rg{background:#4b2a7b}
.nm{flex:1;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.v{font-family:Righteous;color:#4b2a7b}
.ln{display:flex;justify-content:space-between;gap:20px;font-size:29px;margin-top:8px}.ln b{white-space:nowrap}.ln span{color:#6b5a7a;text-align:right}
.plus{color:#6b5a7a}
.bloc-tous{margin-top:20px}
.podium,.serre .podium{margin-top:38px!important}
.serre .big{font-size:88px}
.serre .bloc,.serre .bloc-tous{margin-top:14px}.serre .pod{font-size:30px;margin-top:4px}.serre .rg{width:44px;height:44px;font-size:28px}
.serre .next{padding:8px 28px}.serre .next b{font-size:42px}.serre .bas{padding-top:12px;gap:10px}
.tous{display:grid;grid-template-columns:1fr 1fr;column-gap:36px;margin-top:8px;font-size:34px;line-height:1.36}
.tous.c3{grid-template-columns:1fr 1fr 1fr;column-gap:24px}
.tous div{display:flex;align-items:baseline;justify-content:space-between;gap:10px;min-width:0;border-bottom:2px solid #2b1d3a1f}
.tous b{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tous span{font-family:Righteous;color:#4b2a7b;flex-shrink:0}
.g2{display:grid;grid-template-columns:1fr 1fr;column-gap:30px;row-gap:6px;margin-top:8px}
.g2 div{min-width:0}.g2 b{display:block;font-size:26px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g2 span{display:block;font-size:21px;color:#6b5a7a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.txt{font-size:31px;margin-top:10px;font-weight:500;line-height:1.3}
.bas{margin-top:auto;padding-top:14px;display:flex;flex-direction:column;gap:14px}
.next{display:flex;justify-content:space-between;align-items:center;background:#4b2a7b;color:#fff;border:5px solid #2b1d3a;box-shadow:10px 10px 0 #2b1d3a;border-radius:20px;padding:16px 32px;font-weight:700;letter-spacing:4px;font-size:28px}
.next b{font-family:Righteous;font-weight:400;color:#ffd23f;font-size:50px;letter-spacing:1px}
.cta{text-align:center;font-weight:700;font-size:32px;color:#e2207e;letter-spacing:2px}
</style></head><body>
<div class="hd"></div><div class="zz"></div>
<div class="wrap" id="w">
  <div class="k">LORIENT NATATION</div>
  <h1>Défi du Million</h1>
  <div class="carte"><h2>Bilan de ${esc(r.nom.toLowerCase())}</h2>${jauge}
  </div>
  ${podium ? `<div class="bloc podium"><div class="lab">TOP 3 DE ${esc(moisMin)}</div>${podium}</div>` : ""}
  ${liste}
  ${r.defis && r.defis.inscrits && (r.defis.assiduite || r.defis.distance) ? `<div class="bloc"><div class="lab">DÉFIS PERSO</div><div class="txt">${r.defis.assiduite ? `<b>${r.defis.assiduite}</b> maître${r.defis.assiduite > 1 ? "s ont" : " a"} tenu ${r.defis.assiduite > 1 ? "leur" : "son"} rythme ce mois-ci` : ""}${r.defis.assiduite && r.defis.distance ? " · " : ""}${r.defis.distance ? `<b>${r.defis.distance}</b> ${r.defis.distance > 1 ? "ont" : "a"} atteint ${r.defis.distance > 1 ? "leur" : "son"} objectif de l'année` : ""}</div></div>` : ""}
  ${badges ? `<div class="bloc badges"><div class="lab">BADGES DÉBLOQUÉS</div>${badges}</div>` : ""}
  ${nouveaux}
  <div class="bas">${suiv}<div class="cta">SAISIS TES MÈTRES DANS L'APPLI</div></div>
</div>
<script>
// Si le contenu déborde, on retire les blocs les moins importants (bienvenue, puis badges)
document.fonts.ready.then(()=>{const w=document.getElementById('w');
const trop=()=>w.scrollHeight>w.clientHeight+2;
// Les nageurs ne sont JAMAIS retirés. Si ça déborde : on enlève la bienvenue et les défis perso, on réduit
// un peu les lettres, on raccourcit les badges (« + N autres »), et en tout dernier recours on enlève les badges.
const l=w.querySelector('.tous'); let t=34;
if(l)l.style.fontSize=t+'px';
const reduire=min=>{while(l&&trop()&&t>min)l.style.fontSize=--t+'px';};
for(const b of [...w.querySelectorAll('.bloc:not(.podium):not(.badges)')].reverse()){if(!trop())break;b.remove();}
reduire(25);
if(trop()){w.classList.add('serre');if(l){l.classList.add('c3');t=25;l.style.fontSize='25px';reduire(21);}} // beaucoup de monde : version resserrée
const g=w.querySelector('.g2'), tot=${(r.badges||[]).length};
if(g){let plus=w.querySelector('.plus');
  while(trop()&&g.children.length>2){g.lastElementChild.remove();
    const rest=tot-g.children.length;
    if(!plus){plus=document.createElement('div');plus.className='ln plus';g.after(plus);}
    plus.textContent='+ '+rest+' autre'+(rest>1?'s':'');}}
reduire(21);
const bg=w.querySelector('.badges'); if(trop()&&bg){bg.remove();t=34;if(l)l.style.fontSize='34px';}
reduire(18);
while(l&&t<34&&!trop())l.style.fontSize=++t+'px'; while(l&&trop()&&t>16)l.style.fontSize=--t+'px'; // on remplit la place restante
if(l)l.querySelectorAll('b').forEach(b=>{let f=t;while(b.scrollWidth>b.clientWidth&&f>15)b.style.fontSize=--f+'px';});
document.body.dataset.ok=1;});
</script></body></html>`;
}

// ---------------------------------------------------------------- PUBLICATION
async function publish() {
  if (!fs.existsSync(LATEST)) { console.log("Aucun bilan généré : rien à publier."); return; }
  const c = JSON.parse(fs.readFileSync(LATEST, "utf8"));
  const TOKEN = (process.env.IG_TOKEN || "").trim(), USER = (process.env.IG_USER_ID || "me").trim();
  const BASE = (process.env.IMG_BASE || "").replace(/\/$/, "");
  const API = process.env.IG_API || (TOKEN.startsWith("IG") ? "https://graph.instagram.com/v21.0" : "https://graph.facebook.com/v25.0");
  if (!TOKEN || !BASE) throw new Error("IG_TOKEN ou IMG_BASE manquant : rien n'est publié.");
  const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { done: {} };
  if (state.done[c.id] && !process.env.FORCE) { console.log(`Déjà publié : ${c.nom}`); return; }

  const call = async (p, params, method = "POST") => {
    const body = new URLSearchParams({ ...params, access_token: TOKEN });
    const res = method === "GET" ? await fetch(API + p + "?" + body) : await fetch(API + p, { method, body });
    const j = await res.json(); if (j.error) throw new Error(`${p} : ${j.error.message}`); return j;
  };
  const image_url = `${BASE}/${c.story}?v=${Date.now()}`;
  const { id } = await call(`/${USER}/media`, { image_url, media_type: "STORIES" });
  for (let k = 0; k < 20; k++) {
    const s = await call(`/${id}`, { fields: "status_code" }, "GET");
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR") throw new Error("Instagram n'a pas pu lire l'image " + image_url);
    await new Promise(r => setTimeout(r, 3000));
  }
  console.log("Story publiée :", (await call(`/${USER}/media_publish`, { creation_id: id })).id);
  state.done[c.id] = new Date().toISOString();
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  (etape === "publish" ? publish() : render()).catch(e => { console.error(e.message); process.exit(1); });
}
