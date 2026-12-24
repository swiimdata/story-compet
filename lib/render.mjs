// Génère les visuels (story 1080x1920 et post 1080x1080) aux couleurs du club.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const font = (pkg, file) => {
  const p = path.join(ROOT, "node_modules/@fontsource", pkg, "files", file);
  return "data:font/woff2;base64," + fs.readFileSync(p).toString("base64");
};
const FONTS = [
  ["Unbounded", 500, font("unbounded", "unbounded-latin-500-normal.woff2")],
  ["Unbounded", 800, font("unbounded", "unbounded-latin-800-normal.woff2")],
  ["Sora", 400, font("sora", "sora-latin-400-normal.woff2")],
  ["Sora", 700, font("sora", "sora-latin-700-normal.woff2")],
].map(([f, w, u]) => `@font-face{font-family:'${f}';font-weight:${w};src:url(${u}) format('woff2')}`).join("\n");

const LOGO_FILE = path.join(ROOT, "assets/logo.png");
const LOGO = fs.existsSync(LOGO_FILE) ? "data:image/png;base64," + fs.readFileSync(LOGO_FILE).toString("base64") : "";

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const MOIS = ["JANV.", "FÉVR.", "MARS", "AVRIL", "MAI", "JUIN", "JUIL.", "AOÛT", "SEPT.", "OCT.", "NOV.", "DÉC."];

// "13/12/2026" + "14/12/2026" -> "13 & 14 DÉC. 2026" (jamais de jour de la semaine)
export function fmtDates(d1, d2) {
  const p = s => s.split("/").map(Number);
  const [j1, m1, a1] = p(d1), [j2, m2, a2] = p(d2 || d1);
  if (d1 === d2 || !d2) return `${j1} ${MOIS[m1 - 1]} ${a1}`;
  if (m1 === m2 && a1 === a2) return j2 - j1 === 1 ? `${j1} & ${j2} ${MOIS[m1 - 1]} ${a1}` : `DU ${j1} AU ${j2} ${MOIS[m1 - 1]} ${a1}`;
  return `${j1} ${MOIS[m1 - 1]} – ${j2} ${MOIS[m2 - 1]} ${a2}`;
}

// "LE GOFF Anne-Sophie (2011)" -> { nom: "LE GOFF", prenom: "Anne-Sophie" }
export function splitName(n) {
  const base = n.replace(/\s*\(\d{4}\)\s*$/, "").trim().split(" ");
  const i = base.findIndex(w => /[a-zà-ÿ]/.test(w));
  return { nom: base.slice(0, i < 0 ? base.length : i).join(" "), prenom: i < 0 ? "" : base.slice(i).join(" ") };
}

const BG = `background:radial-gradient(120% 60% at 100% 0%,#6d28d9 0%,transparent 55%),radial-gradient(100% 50% at 0% 100%,#a855f7 0%,transparent 50%),linear-gradient(160deg,#2e1065,#1a0b3d 60%,#12072b);`;

function page({ W, H, pad, kickSize, titleMax, subSize, labSize, nameMax, list, comp, swimmers }) {
  const names = swimmers.map(splitName).sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map(x => `<li><span><b>${esc(x.prenom)}</b> ${esc(x.nom)}</span></li>`).join("");
  const n = swimmers.length;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#12072b}
.sq{position:relative;width:${W}px;height:${H}px;overflow:hidden;color:#fff;${BG}padding:${pad};display:flex;flex-direction:column}
.ring{position:absolute;border:3px solid rgba(216,180,254,.22);border-radius:50%}
.r1{width:700px;height:700px;right:-260px;top:-240px}.r3{width:640px;height:640px;left:-300px;bottom:-260px}
.logo{position:absolute;width:${Math.round(W * .62)}px;left:50%;top:60%;transform:translate(-50%,-50%);opacity:.09}
.kick{position:relative;font-family:'Unbounded';font-weight:500;font-size:${kickSize}px;letter-spacing:.14em;color:#d8b4fe}
h1{position:relative;font-family:'Unbounded';font-weight:800;font-size:${titleMax}px;line-height:1.05;margin-top:14px;display:inline-block;width:max-content;max-width:100%;
 background:linear-gradient(90deg,#fff,#e9d5ff 60%,#c084fc);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{position:relative;align-self:flex-start;display:flex;flex-direction:column;gap:6px;margin-top:22px;font-family:'Unbounded';font-weight:800;color:#2e1065;
 background:linear-gradient(90deg,#fbcfe8,#e9d5ff 55%,#c084fc);padding:16px 40px 16px 28px;clip-path:polygon(0 0,100% 0,calc(100% - 26px) 100%,0 100%)}
.sub .l1{font-size:${subSize}px}.sub .l2{font-size:${Math.round(subSize * .85)}px;font-weight:500}
.lab{position:relative;margin-top:30px;font-family:'Unbounded';font-weight:800;font-size:${labSize}px;letter-spacing:.1em;color:#e9d5ff;padding-left:14px;border-left:5px solid #a855f7}
.zone{position:relative;flex:1;min-height:0;margin-top:16px}
ul{list-style:none;columns:2;column-gap:34px;font-family:'Sora';font-size:${nameMax}px;line-height:1.3}
li{break-inside:avoid;padding:4px 0;border-bottom:1px solid rgba(216,180,254,.18);white-space:nowrap}
li span{display:inline-block}
li b{color:#d8b4fe;font-weight:700}
.go{position:relative;margin-top:18px;font-family:'Unbounded';font-weight:800;font-size:${labSize + 6}px;letter-spacing:.06em;display:flex;align-items:center;gap:14px}
.dot{width:${labSize}px;height:${labSize}px;border-radius:50%;display:inline-block}
</style></head><body><div class="sq">
<div class="ring r1"></div><div class="ring r3"></div>${LOGO ? `<img class="logo" src="${LOGO}">` : ""}
<div class="kick">${list.kick}</div>
<h1 id="t">${esc(comp.ti)}</h1>
<div class="sub"><span class="l1">${esc(fmtDates(comp.d1, comp.d2))}</span><span class="l2">${esc(comp.city)}${comp.po ? ` · BASSIN ${comp.po} M` : ""}</span></div>
<div class="lab">${n} NAGEUR${n > 1 ? "S" : ""} ENGAGÉ${n > 1 ? "S" : ""}</div>
<div class="zone" id="z"><ul id="u">${names}</ul></div>
<div class="go">${esc(process.env.SLOGAN_VISUEL || "GO LORIENT GO")} <span class="dot" style="background:#a855f7"></span><span class="dot" style="background:#fff"></span></div>
</div><script>
// Ajuste le titre (largeur) et la liste (hauteur) pour que tout tienne
document.fonts.ready.then(()=>{const t=document.getElementById('t'),W=t.parentElement.clientWidth-${list.padX};
let fs=${titleMax};t.style.whiteSpace='normal';while(t.scrollWidth>W+1&&fs>40){fs-=2;t.style.fontSize=fs+'px'}
while(t.offsetHeight>fs*1.05*3+4&&fs>40){fs-=2;t.style.fontSize=fs+'px'}
const z=document.getElementById('z'),u=document.getElementById('u');let f2=${nameMax};
const over=()=>u.scrollHeight>z.clientHeight||u.scrollWidth>z.clientWidth||[...u.children].some(l=>l.firstChild.offsetWidth>l.clientWidth);
while(over()&&f2>14){f2-=1;u.style.fontSize=f2+'px'}
document.body.dataset.ok=1;});
</script></body></html>`;
}

export const storyHtml = (comp, swimmers) => page({
  W: 1080, H: 1920, pad: "250px 72px 260px", kickSize: 34, titleMax: 96, subSize: 40, labSize: 30, nameMax: 54,
  list: { kick: "CE WEEK-END", padX: 0 }, comp, swimmers,
});
export const postHtml = (comp, swimmers) => page({
  W: 1080, H: 1350, pad: "72px 72px 60px", kickSize: 30, titleMax: 88, subSize: 36, labSize: 24, nameMax: 34,
  list: { kick: "COMPÉTITION DU WEEK-END", padX: 0 }, comp, swimmers,
});

export async function shoot(browser, html, file, W, H) {
  for (let k = 0; ; k++) {   // une page qui plante (erreur passagère du navigateur) : on recommence jusqu'à 2 fois
    const p = await browser.newPage({ viewport: { width: W, height: H } });
    try {
      await p.setContent(html, { waitUntil: "load" });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForFunction(() => document.body.dataset.ok, null, { timeout: 20000 });
      await p.screenshot({ path: file, type: "jpeg", quality: 92 });
      return;
    } catch (e) { if (k >= 2) throw e; console.log(`  (rendu ${file} raté : ${e.message.split("\n")[0]} — nouvel essai)`); }
    finally { await p.close().catch(() => {}); }
  }
}
