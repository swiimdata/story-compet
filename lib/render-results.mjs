// Visuels de fin de compétition : carrousel carré (1080x1080) + story (1080x1920).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fmtDates, splitName } from "./render.mjs";
import { clubSeul, etiquettes } from "./records.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const font = f => "data:font/woff2;base64," + fs.readFileSync(path.join(ROOT, "node_modules/@fontsource", f)).toString("base64");
const FONTS = [["Unbounded", 500, "unbounded/files/unbounded-latin-500-normal.woff2"], ["Unbounded", 800, "unbounded/files/unbounded-latin-800-normal.woff2"],
  ["Sora", 400, "sora/files/sora-latin-400-normal.woff2"], ["Sora", 700, "sora/files/sora-latin-700-normal.woff2"]]
  .map(([f, w, p]) => `@font-face{font-family:'${f}';font-weight:${w};src:url(${font(p)}) format('woff2')}`).join("\n");
const LOGO_FILE = path.join(ROOT, "assets/logo.png");
const LOGO = fs.existsSync(LOGO_FILE) ? "data:image/png;base64," + fs.readFileSync(LOGO_FILE).toString("base64") : "";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

export const EVN = ev => ev.replace(/^4x(\d+)/, "4×$1").replace(/ NL$/, " NL").replace(/ Br$/, " Brasse").replace(/ Pap$/, " Papillon").replace(/ 4N$/, " 4 Nages");
export const who = n => { const x = splitName(n); return `<b>${esc(x.prenom)}</b> ${esc(x.nom)}`; };
const MED = { 1: ["#f5c542", "#3b2a00"], 2: ["#d9dde3", "#2a2f36"], 3: ["#d08a4e", "#3a1d06"] };

function shell(W, H, pad, body, fit) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#12072b}
.sq{position:relative;width:${W}px;height:${H}px;overflow:hidden;color:#fff;padding:${pad};display:flex;flex-direction:column;
 background:radial-gradient(120% 60% at 100% 0%,#6d28d9 0%,transparent 55%),radial-gradient(100% 50% at 0% 100%,#a855f7 0%,transparent 50%),linear-gradient(160deg,#2e1065,#1a0b3d 60%,#12072b)}
.ring{position:absolute;border:3px solid rgba(216,180,254,.22);border-radius:50%}
.r1{width:700px;height:700px;right:-260px;top:-240px}.r3{width:640px;height:640px;left:-300px;bottom:-260px}
.logo{position:absolute;width:${Math.round(W * .62)}px;left:50%;top:60%;transform:translate(-50%,-50%);opacity:.09}
.kick{position:relative;font-family:'Unbounded';font-weight:500;letter-spacing:.14em;color:#d8b4fe}
h1{position:relative;font-family:'Unbounded';font-weight:800;line-height:1.05;margin-top:12px;display:inline-block;width:max-content;max-width:100%;white-space:normal;
 background:linear-gradient(90deg,#fff,#e9d5ff 60%,#c084fc);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{position:relative;align-self:flex-start;display:flex;flex-direction:column;gap:6px;margin-top:20px;font-family:'Unbounded';font-weight:800;color:#2e1065;
 background:linear-gradient(90deg,#fbcfe8,#e9d5ff 55%,#c084fc);padding:14px 40px 14px 26px;clip-path:polygon(0 0,100% 0,calc(100% - 26px) 100%,0 100%)}
.sub .l2{font-weight:500}
.lab{position:relative;font-family:'Unbounded';font-weight:800;letter-spacing:.1em;color:#e9d5ff;padding-left:14px;border-left:5px solid #a855f7}
.stats{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
.st{background:rgba(255,255,255,.08);border:2px solid rgba(216,180,254,.3);border-radius:26px;padding:26px 18px;text-align:center}
.st b{display:block;font-family:'Unbounded';font-weight:800;line-height:1}
.st span{display:block;font-family:'Sora';font-weight:700;color:#d8b4fe;margin-top:10px;letter-spacing:.04em}
.zone{position:relative;flex:1;min-height:0}
.list{font-family:'Sora';line-height:1.2}
.row{display:flex;align-items:center;gap:18px;padding:.32em 0;border-bottom:1px solid rgba(216,180,254,.18);white-space:nowrap}
.row .n{flex:1;min-width:0}.row .n b{color:#d8b4fe}
.row .e{color:#e9d5ff;font-weight:700}.row .t{font-family:'Unbounded';font-weight:500;font-size:.85em}
.med{width:1.6em;height:1.6em;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:'Unbounded';font-weight:800;font-size:.8em;flex:none}
.tag{font-family:'Unbounded';font-weight:800;font-size:.62em;background:#a855f7;color:#fff;border-radius:999px;padding:.35em .8em;flex:none}
.tags{display:flex;gap:.6em;margin-top:.22em;font-size:1em}.tag.C{background:#0077c2}.tag.D{background:#7a3ff2}.tag.R{background:#d01b7e}
.gain{color:#86efac;font-weight:700;font-size:.85em;flex:none}
.more{font-family:'Sora';font-weight:700;color:#d8b4fe;margin-top:12px}
.go{position:relative;margin-top:18px;font-family:'Unbounded';font-weight:800;letter-spacing:.06em;display:flex;align-items:center;gap:14px}
.dot{width:.9em;height:.9em;border-radius:50%;display:inline-block}
</style></head><body><div class="sq"><div class="ring r1"></div><div class="ring r3"></div>${LOGO ? `<img class="logo" src="${LOGO}">` : ""}
${body}
</div><script>
document.fonts.ready.then(()=>{
const h=document.querySelector('h1');if(h){let fs=parseFloat(getComputedStyle(h).fontSize);const W=h.parentElement.clientWidth;
while((h.scrollWidth>W+1||h.offsetHeight>fs*1.05*${fit.titleLines}+4)&&fs>36){fs-=2;h.style.fontSize=fs+'px'}}
const z=document.querySelector('.zone'),l=document.querySelector('.list');if(z&&l){let f=parseFloat(getComputedStyle(l).fontSize);
const over=()=>l.getBoundingClientRect().bottom>z.getBoundingClientRect().bottom-6||l.scrollHeight>z.clientHeight||[...l.querySelectorAll('.n')].some(n=>n.scrollWidth>n.clientWidth+1);while(over()&&f>16){f-=1;l.style.fontSize=f+'px'}}
document.body.dataset.ok=1});
</script></body></html>`;
}
const go = s => `<div class="go" style="font-size:${s}px">GO LORIENT GO <span class="dot" style="background:#a855f7"></span><span class="dot" style="background:#fff"></span></div>`;
const head = (c, k, t, sub) => `<div class="kick" style="font-size:${k}px">RÉSULTATS</div><h1 style="font-size:${t}px">${esc(c.ti)}</h1>
<div class="sub" style="font-size:${sub}px"><span>${esc(fmtDates(c.d1, c.d2))}</span><span class="l2" style="font-size:.85em">${esc(c.city)}${c.po ? ` · BASSIN ${c.po} M` : ""}</span></div>`;
const stats = (r, big, small) => `<div class="stats">${[[r.podiums.length, "PODIUM" + (r.podiums.length > 1 ? "S" : "")], [r.mpp.length, "RECORD" + (r.mpp.length > 1 ? "S" : "") + " PERSO"], [r.records.length, "RECORD" + (r.records.length > 1 ? "S" : "") + " CLUB"]]
  .map(([n, l]) => `<div class="st"><b style="font-size:${big}px">${n}</b><span style="font-size:${small}px">${l}</span></div>`).join("")}</div>`;

const rowPod = p => `<div class="row"><span class="med" style="background:${MED[p.rk][0]};color:${MED[p.rk][1]}">${p.rk}</span><span class="n">${p.relay ? `<b>Relais</b> ${esc(p.names.map(n => splitName(n).prenom).join(", "))}` : who(p.n)}</span><span class="e">${esc(EVN(p.ev))}</span><span class="t">${esc(p.t)}</span></div>`;
const rowMpp = m => `<div class="row"><span class="n">${who(m.n)}</span><span class="e">${esc(EVN(m.ev))}</span><span class="t">${esc(m.t)}</span><span class="gain">${m.gain == null ? "1re" : "−" + m.gain.toFixed(2) + "s"}</span></div>`;
const rowRec = r => `<div class="row rec"><span class="n"><span>${who(r.n)}</span><span class="tags">${etiquettes(r).map(x => `<span class="tag ${x.l}">${esc(x.txt.toUpperCase())}</span>`).join("")}</span></span><span class="e">${esc(EVN(r.ev))}</span><span class="t">${esc(r.t)}</span></div>`;

const chip = (n, k) => `<span class="chip">${who(n)}${k > 1 ? ` <i>×${k}</i>` : ""}</span>`;

// Une seule image : podiums, records battus (club, dép., rég.), records perso (avec les noms)
function single(c, r, W, H, o) {
  const by = {}; for (const m of r.mpp) by[m.n] = (by[m.n] || 0) + 1;
  const sec = (t, n, body) => n ? `<div class="blk"><div class="lab" style="font-size:${o.lab}px">${t} · ${n}</div>${body}</div>` : "";
  const body = sec("PODIUMS", r.podiums.length, `<div class="list">${r.podiums.map(rowPod).join("")}</div>`)
    + sec(clubSeul(r.records) ? "RECORDS DU CLUB" : "RECORDS BATTUS", r.records.length, `<div class="list">${r.records.map(rowRec).join("")}</div>`)
    + sec("RECORDS PERSO", r.mpp.length, `<div class="chips">${Object.entries(by).sort((a, b) => b[1] - a[1] || splitName(a[0]).nom.localeCompare(splitName(b[0]).nom, "fr")).map(([n, k]) => chip(n, k)).join("")}</div>`)
    + (() => { const cited = new Set([...r.podiums.flatMap(p => p.relay ? [] : [p.n]), ...r.records.map(x => x.n)]);
        const part = (r.noms || []).filter(n => !by[n] && !cited.has(n)).sort((a, b) => splitName(a).nom.localeCompare(splitName(b).nom, "fr"));
        return sec("PARTICIPATION", part.length, `<div class="chips">${part.map(n => `<span class="chip part">${who(n)}</span>`).join("")}</div>`); })()
    || `<div class="blk"><div class="lab" style="font-size:${o.lab}px">${r.swimmers} NAGEURS ENGAGÉS</div></div>`;
  return shell(W, H, o.pad, `${head(c, o.kick, o.title, o.sub)}
<style>.blk{margin-top:.9em}.blk .lab{margin-bottom:.45em}.chips{display:flex;flex-wrap:wrap;gap:.35em .5em;font-family:'Sora'}
.chip{background:rgba(255,255,255,.09);border:1px solid rgba(216,180,254,.3);border-radius:999px;padding:.18em .7em;white-space:nowrap}.chip b{color:#d8b4fe}.chip i{font-style:normal;color:#86efac;font-weight:700}.chip.part{background:transparent;border-style:dashed}</style>
<div class="zone" style="margin-top:${o.gap}px"><div class="list" style="font-size:${o.font}px">${body}</div></div>${go(o.go)}`, { titleLines: 2 });
}
export const postHtml = (c, r) => single(c, r, 1080, 1350, { pad: "68px 72px 56px", kick: 26, title: 72, sub: 30, lab: 24, font: 34, gap: 12, go: 26 });
export const storyHtml = (c, r) => single(c, r, 1080, 1920, { pad: "230px 68px 250px", kick: 32, title: 84, sub: 36, lab: 28, font: 40, gap: 20, go: 32 });
