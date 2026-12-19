// Stories "portraits nageurs" : 4 nageurs par story (photo ou initiales + épreuves avec jour/heure).
// Usage : node lib/render-nageurs.mjs <fichier.txt> <dossier-photos|-> <prefixe-sortie> "<titre compét>" "<lieu · dates>"
// Fichier texte : une ligne "NOM Prénom (année)" puis des lignes "Épreuve|Jour|Heure".
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { splitName } from "./render.mjs";

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const font = (pkg, file) => "data:font/woff2;base64," + fs.readFileSync(path.join(ROOT, "node_modules/@fontsource", pkg, "files", file)).toString("base64");
const FONTS = [["Unbounded", 500, font("unbounded", "unbounded-latin-500-normal.woff2")], ["Unbounded", 800, font("unbounded", "unbounded-latin-800-normal.woff2")],
  ["Sora", 400, font("sora", "sora-latin-400-normal.woff2")], ["Sora", 700, font("sora", "sora-latin-700-normal.woff2")]]
  .map(([f, w, u]) => `@font-face{font-family:'${f}';font-weight:${w};src:url(${u}) format('woff2')}`).join("\n");
const LOGO = "data:image/png;base64," + fs.readFileSync(path.join(ROOT, "assets/logo.png")).toString("base64");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const ABR = { "Nage Libre": "NL", "Papillon": "PAP", "Dos": "DOS", "Brasse": "BRASSE", "4 Nages": "4N", NL: "NL", Pap: "PAP", Br: "BRASSE", "4N": "4N" };
const short = e => e.replace(/(\d+) (.+)/, (_, d, n) => `${d} ${ABR[n] || n.toUpperCase()}`);
export const shortEv = short;

export function parse(txt) {
  const out = [];
  for (const l of txt.split("\n").map(s => s.trim()).filter(Boolean)) {
    if (!l.includes("|")) { const y = (l.match(/\((\d{4})\)/) || [])[1]; out.push({ ...splitName(l), annee: y, ev: [] }); }
    else { const [e, j, h] = l.split("|"); out.at(-1).ev.push({ e: short(e), j, h }); }
  }
  return out;
}

function photo(dir, n) {
  if (!dir || dir === "-") return null;
  for (const ext of ["jpg", "jpeg", "png"]) {
    const f = path.join(dir, `${n.nom} ${n.prenom}.${ext}`);
    if (fs.existsSync(f)) return `data:image/${ext === "png" ? "png" : "jpeg"};base64,` + fs.readFileSync(f).toString("base64");
  }
  return null;
}

export function html(group, titre, sous, page, pages, dir, post) {
  const cards = group.map(n => {
    const ph = n.png ? "data:image/png;base64," + n.png.toString("base64") : photo(dir, n), ini = (n.prenom[0] || "") + (n.nom[0] || "");
    const ev = n.ev.map(x => `<li><b>${esc(short(x.e))}</b><span>${esc(x.j)} ${esc(x.h)}</span></li>`).join("");
    return `<div class="card"><div class="pic${n.png ? " bust" : ""}">${ph ? `<img src="${ph}">` : `<span>${esc(ini)}</span>`}</div>
<div class="txt"><div class="pn">${esc(n.prenom)}</div><div class="nm">${esc(n.nom)}${n.annee ? ` <i>${n.annee}</i>` : ""}</div><ul>${ev}</ul></div></div>`;
  }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;color:#fff;font-family:Sora;
background:radial-gradient(120% 60% at 100% 0%,#6d28d9 0%,transparent 55%),radial-gradient(100% 50% at 0% 100%,#a855f7 0%,transparent 50%),linear-gradient(160deg,#2e1065,#1a0b3d 60%,#12072b);
padding:230px 64px 250px;display:flex;flex-direction:column;position:relative}
.ring{position:absolute;border:3px solid rgba(216,180,254,.22);border-radius:50%}
.logo{position:absolute;width:680px;left:50%;top:55%;transform:translate(-50%,-50%);opacity:.07}
.kick{font-family:Unbounded;font-weight:500;font-size:30px;letter-spacing:.14em;color:#d8b4fe;position:relative}
h1{font-family:Unbounded;font-weight:800;font-size:58px;line-height:1.05;margin-top:10px;position:relative;
background:linear-gradient(90deg,#fff,#e9d5ff 60%,#c084fc);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{align-self:flex-start;margin-top:16px;font-family:Unbounded;font-weight:800;font-size:28px;color:#2e1065;position:relative;
background:linear-gradient(90deg,#fbcfe8,#e9d5ff 55%,#c084fc);padding:12px 36px 12px 22px;clip-path:polygon(0 0,100% 0,calc(100% - 22px) 100%,0 100%)}
.cards{flex:1;display:flex;flex-direction:column;justify-content:space-evenly;gap:18px;margin-top:26px;position:relative}
.card{display:flex;gap:30px;align-items:center;background:rgba(46,16,101,.55);border:2px solid rgba(216,180,254,.25);border-radius:30px;padding:22px 26px;
opacity:0;animation:in .6s ease-out forwards}
.card:nth-child(2){animation-delay:.15s}.card:nth-child(3){animation-delay:.3s}.card:nth-child(4){animation-delay:.45s}
@keyframes in{from{opacity:0;transform:translateX(-60px)}to{opacity:1;transform:none}}
.pic{flex:none;width:210px;height:210px;border-radius:50%;padding:6px;background:linear-gradient(135deg,#fbcfe8,#a855f7 60%,#6d28d9)}
.pic img,.pic span{width:100%;height:100%;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;background:#2e1065;
font-family:Unbounded;font-weight:800;font-size:72px;color:#e9d5ff}
.pic.bust img{object-fit:cover;object-position:50% 0;background:radial-gradient(circle at 50% 35%,#7c3aed,#2e1065)}
.txt{flex:1;min-width:0}
.pn{font-family:Unbounded;font-weight:800;font-size:46px;line-height:1.05;color:#fff}
.nm{font-family:Unbounded;font-weight:500;font-size:28px;color:#d8b4fe;letter-spacing:.04em;margin-top:4px;white-space:nowrap}
.nm i{font-style:normal;font-family:Sora;font-size:24px;color:#c4b5fd;margin-left:8px}
ul{list-style:none;margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;font-size:25px}
li{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid rgba(216,180,254,.18);padding-bottom:4px;white-space:nowrap}
li b{font-weight:700}li span{color:#d8b4fe}
.go{margin-top:22px;font-family:Unbounded;font-weight:800;font-size:34px;letter-spacing:.06em;display:flex;align-items:center;gap:14px;position:relative}
.go em{font-style:normal;margin-left:auto;font-family:Sora;font-weight:400;font-size:26px;color:#c4b5fd;letter-spacing:0}
.dot{width:28px;height:28px;border-radius:50%}
${post ? `body{height:1350px;padding:60px 56px 48px}h1{font-size:46px}.kick{font-size:24px}.sub{font-size:22px;margin-top:12px}.cards{margin-top:18px;gap:12px}.card{padding:14px 20px;gap:22px;border-radius:24px}.pic{width:160px;height:160px;padding:5px}.pic span{font-size:54px}.pn{font-size:36px}.nm{font-size:22px}.nm i{font-size:19px}ul{font-size:20px;margin-top:8px;gap:4px 16px}.go{font-size:28px;margin-top:16px}.go em{font-size:22px}.dot{width:22px;height:22px}.logo{width:560px}` : ""}
</style></head><body>
<div class="ring" style="width:700px;height:700px;right:-260px;top:-240px"></div><div class="ring" style="width:640px;height:640px;left:-300px;bottom:-260px"></div>
<img class="logo" src="${LOGO}">
<div class="kick">NOS NAGEURS EN COMPÉTITION</div><h1>${esc(titre)}</h1><div class="sub">${esc(sous)}</div>
<div class="cards">${cards}</div>
<div class="go">GO LORIENT GO <span class="dot" style="background:#a855f7"></span><span class="dot" style="background:#fff"></span>${pages > 1 ? `<em>${page}/${pages}</em>` : ""}</div>
</body></html>`;
}


// Une story par nageur : grande photo + toutes ses épreuves en gros.
function htmlSolo(n, titre, sous, dir) {
  const ph = photo(dir, n), ini = (n.prenom[0] || "") + (n.nom[0] || "");
  const ev = n.ev.map(x => `<li><b>${esc(x.e)}</b></li>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;color:#fff;font-family:Sora;position:relative;
background:radial-gradient(120% 60% at 100% 0%,#6d28d9 0%,transparent 55%),radial-gradient(100% 50% at 0% 100%,#a855f7 0%,transparent 50%),linear-gradient(160deg,#2e1065,#1a0b3d 60%,#12072b);
padding:220px 64px 240px;display:flex;flex-direction:column}
.ring{position:absolute;border:3px solid rgba(216,180,254,.22);border-radius:50%}
.kick{font-family:Unbounded;font-weight:500;font-size:28px;letter-spacing:.14em;color:#d8b4fe;position:relative}
.ti{font-family:Unbounded;font-weight:800;font-size:64px;line-height:1.05;position:relative;background:linear-gradient(90deg,#fff,#e9d5ff 60%,#c084fc);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{align-self:flex-start;margin-top:12px;font-family:Unbounded;font-weight:800;font-size:24px;color:#2e1065;position:relative;
background:linear-gradient(90deg,#fbcfe8,#e9d5ff 55%,#c084fc);padding:10px 32px 10px 20px;clip-path:polygon(0 0,100% 0,calc(100% - 20px) 100%,0 100%)}
.ph{position:relative;flex:1;min-height:0;margin-top:26px;border-radius:36px;overflow:hidden;border:4px solid rgba(216,180,254,.5);background:#2e1065}
.ph img{width:100%;height:100%;object-fit:cover;object-position:50% 30%;display:block}
.ph .ini{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-family:Unbounded;font-weight:800;font-size:220px;color:#e9d5ff}
.ph::after{content:"";position:absolute;inset:auto 0 0 0;height:45%;background:linear-gradient(transparent,rgba(18,7,43,.92))}
.who{position:absolute;left:36px;right:36px;bottom:26px;z-index:2}
.pn{font-family:Unbounded;font-weight:800;font-size:96px;line-height:1}
.nm{font-family:Unbounded;font-weight:500;font-size:40px;color:#e9d5ff;letter-spacing:.04em;margin-top:8px}
.nm i{font-style:normal;font-family:Sora;font-size:32px;color:#c4b5fd;margin-left:10px}
ul{list-style:none;margin-top:26px;display:grid;grid-template-columns:1fr 1fr;gap:14px;position:relative}
li{display:flex;justify-content:center;align-items:center;background:rgba(46,16,101,.6);border:2px solid rgba(216,180,254,.35);border-radius:22px;padding:20px 10px;font-size:44px}
li b{font-family:Unbounded;font-weight:800}li span{color:#d8b4fe;font-weight:700}
.go{margin-top:22px;font-family:Unbounded;font-weight:800;font-size:34px;letter-spacing:.06em;display:flex;align-items:center;gap:14px;position:relative}
.dot{width:28px;height:28px;border-radius:50%}
</style></head><body>
<div class="ring" style="width:700px;height:700px;right:-260px;top:-240px"></div><div class="ring" style="width:640px;height:640px;left:-300px;bottom:-260px"></div>
<div class="ti">${esc(titre)}</div>
<div class="ph">${ph ? `<img src="${ph}">` : `<div class="ini">${esc(ini)}</div>`}<div class="who"><div class="pn">${esc(n.prenom)}</div><div class="nm">${esc(n.nom)}${n.annee ? ` <i>${n.annee}</i>` : ""}</div></div></div>
<ul>${ev}</ul>
<div class="go">GO LORIENT GO <span class="dot" style="background:#a855f7"></span><span class="dot" style="background:#fff"></span></div>
</body></html>`;
}

// Story "buste détouré" (modèle de Vincent) : nom en gros en haut, buste au centre-gauche, nages en blanc à droite, néons aux couleurs du club.
const NAGE = { NL: "NL", PAP: "Pap", Pap: "Pap", DOS: "Dos", Dos: "Dos", BRASSE: "Brasse", Br: "Brasse", "4N": "4N" };
const neon = (c1, c2) => `<svg viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg"><defs><filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g fill="none" stroke-linecap="round" filter="url(#g)" transform="rotate(-45 300 300)">
<rect x="40" y="170" width="420" height="70" rx="35" stroke="${c1}" stroke-width="9"/>
<rect x="140" y="270" width="380" height="70" rx="35" stroke="${c2}" stroke-width="9"/>
<rect x="0" y="370" width="300" height="70" rx="35" stroke="${c1}" stroke-width="9"/>
<circle cx="400" cy="405" r="26" stroke="${c2}" stroke-width="9"/></g></svg>`;
export function htmlBust(n, titre, sous, dir) {
  let img = n.png ? "data:image/png;base64," + n.png.toString("base64") : null;
  const f = dir && path.join(dir, `${n.nom} ${n.prenom}.png`); if (!img && f && fs.existsSync(f)) img = "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  const ev = n.ev.map(x => { const [d, k] = x.e.split(" "); return `<li><b>${esc(d)}</b><span>${esc(NAGE[k] || k)}</span></li>`; }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;color:#fff;font-family:Sora;position:relative;
background:radial-gradient(90% 45% at 85% 5%,#6d28d9 0%,transparent 60%),radial-gradient(90% 45% at 10% 100%,#a855f7 0%,transparent 55%),linear-gradient(165deg,#2e1065,#1a0b3d 55%,#12072b)}
.neon{position:absolute;opacity:.95}
.n1{width:620px;left:-170px;top:150px}.n2{width:640px;right:-200px;bottom:-60px}
.logo{position:absolute;width:820px;left:50%;top:48%;transform:translate(-50%,-50%);opacity:.06}
.comp{position:absolute;right:64px;left:64px;top:205px;text-align:right;font-family:Unbounded;font-weight:800;font-size:40px;line-height:1.15;color:#e9d5ff;text-transform:uppercase;text-shadow:0 0 18px rgba(192,132,252,.6)}
.name{position:absolute;right:64px;top:340px;text-align:right;font-family:Unbounded;font-weight:800;text-transform:uppercase;line-height:.95;
color:#f3e8ff;text-shadow:0 0 6px #fff,0 0 22px #c084fc,0 0 48px #a855f7}
.name .ig{font-family:Sora;font-weight:700;font-size:44px;text-transform:none;color:#fff;margin-top:18px;text-shadow:0 0 14px #a855f7}.name .p{font-size:118px}.name .n{font-size:var(--nf,118px)}
.halo{position:absolute;left:-60px;bottom:120px;width:900px;height:900px;border-radius:50%;background:radial-gradient(circle,rgba(216,180,254,.45),rgba(168,85,247,.15) 45%,transparent 70%)}
.bust{position:absolute;left:30px;bottom:0;height:1200px;max-width:720px;object-fit:contain;object-position:left bottom;
filter:drop-shadow(0 0 3px rgba(255,255,255,.95)) drop-shadow(0 0 22px rgba(216,180,254,.7))}
ul{position:absolute;right:64px;top:930px;list-style:none;display:flex;flex-direction:column;align-items:flex-end;gap:20px}
li{display:flex;align-items:baseline;gap:18px;white-space:nowrap;text-shadow:0 3px 14px rgba(18,7,43,.9),0 0 2px rgba(18,7,43,.9)}
li b{font-family:Unbounded;font-weight:800;font-size:66px;line-height:1;color:#fff}
li span{font-family:Sora;font-weight:700;font-size:60px;line-height:1;color:#fff}
.go{position:absolute;right:64px;bottom:250px;font-family:Unbounded;font-weight:800;font-size:30px;letter-spacing:.06em;display:flex;align-items:center;gap:12px}
.dot{width:24px;height:24px;border-radius:50%}
</style></head><body style="--nf:${n.nom.length > 11 ? 76 : n.nom.length > 8 ? 96 : 118}px">
<img class="logo" src="${LOGO}">
<div class="neon n1">${neon("#c084fc", "#818cf8")}</div><div class="neon n2">${neon("#f0abfc", "#d946ef")}</div>
<div class="halo"></div>
<div class="comp">${esc(titre)}${sous ? `<br>${esc(sous)}` : ""}</div>
<div class="name"><div class="p">${esc(n.prenom)}</div><div class="n">${esc(n.nom)}</div></div>
${img ? `<img class="bust" src="${img}">` : ""}
<ul>${ev}</ul>
<div class="go">GO LORIENT GO <span class="dot" style="background:#a855f7"></span><span class="dot" style="background:#fff"></span></div>
</body></html>`;
}

// Story "FINALE" : même modèle que le portrait, avec FINALE en très gros et la/les finales du nageur.
export function htmlFinale(n, titre, sous, dir) {
  let h = htmlBust({ ...n, ev: [] }, titre, sous, dir);
  const fin = n.fin.map(x => { const [d, k] = x.e.split(" "); return `<li><div><b>${esc(d)}</b> <span>${esc(NAGE[k] || k)}</span></div><em>FINALE ${esc(x.f)}</em></li>`; }).join("");
  h = h.replace('<div class="name">', `<div class="fbig">FINALE${n.fin.length > 1 ? "S" : ""}</div><div class="name">`);
  h = h.replace("<ul></ul>", `<ul class="fl">${fin}</ul>`);
  h = h.replace("</style>", `.fbig{position:absolute;left:0;right:0;top:300px;text-align:center;font-family:Unbounded;font-weight:800;font-size:200px;line-height:1;letter-spacing:.02em;color:#fdf4ff;
text-shadow:0 0 8px #fff,0 0 30px #e879f9,0 0 70px #a855f7,0 0 120px #7c3aed}
.name{top:540px!important}.name .p{font-size:84px!important}.name .n{font-size:64px!important}
ul.fl{top:900px!important;gap:34px!important}
ul.fl li{flex-direction:column;align-items:flex-end;gap:10px}ul.fl li div{display:flex;align-items:baseline;gap:18px}
ul.fl li b{font-size:84px}ul.fl li span{font-size:64px}
ul.fl li em{font-style:normal;font-family:Unbounded;font-weight:800;font-size:34px;color:#2e1065;background:linear-gradient(90deg,#fbcfe8,#e9d5ff 55%,#c084fc);padding:8px 22px;border-radius:999px;margin-top:6px;text-shadow:none}
</style>`);
  return h;
}

if (process.argv[1]?.endsWith("render-nageurs.mjs")) {
  const [file, dir, prefix, titre, sous] = process.argv.slice(2);
  const all = parse(fs.readFileSync(file, "utf8"));
  if (process.env.HANDLES) {   // CSV nom;prenom;instagram -> @ affiché sous le nom
    const key = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim().split(" ").sort().join(" ");
    const m = new Map(fs.readFileSync(process.env.HANDLES, "utf8").split("\n").slice(1).map(l => l.split(";")).filter(x => x[2]).map(([a, b, c]) => [key(a + " " + b), c.trim().replace(/^@/, "")]));
    for (const n of all) n.ig = m.get(key(n.nom + " " + n.prenom)) || "";
  }
  const groups = []; for (let i = 0; i < all.length; i += 4) groups.push(all.slice(i, i + 4));
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  if (process.env.BUST) {   // une story par nageur, buste détouré
    const only = process.env.ONLY ? +process.env.ONLY : 0;
    for (let i = 0; i < all.length; i++) {
      if (only && i + 1 !== only) continue;
      const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
      await p.setContent(htmlBust(all[i], titre, sous, dir), { waitUntil: "load" });
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
      const out = `${prefix}-buste-${i + 1}.jpg`; await p.screenshot({ path: out, type: "jpeg", quality: 92 }); console.log(out); await p.close();
    }
    await b.close(); process.exit(0);
  }
  if (process.env.SOLO) {   // une story par nageur
    for (let i = 0; i < all.length; i++) {
      const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
      await p.setContent(htmlSolo(all[i], titre, sous, dir), { waitUntil: "load" });
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
      const out = `${prefix}-solo-${i + 1}.jpg`; await p.screenshot({ path: out, type: "jpeg", quality: 92 }); console.log(out); await p.close();
    }
    await b.close(); process.exit(0);
  }
  for (const post of [false, true]) for (let g = 0; g < groups.length; g++) {   // story 1080×1920 puis post 1080×1350
    const p = await b.newPage({ viewport: { width: 1080, height: post ? 1350 : 1920 } });
    await p.setContent(html(groups[g], titre, sous, g + 1, groups.length, dir, post), { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200);   // fin de l'animation d'entrée
    const out = `${prefix}${post ? "-post" : ""}-${g + 1}.jpg`; await p.screenshot({ path: out, type: "jpeg", quality: 92 }); console.log(out);
    await p.close();
  }
  await b.close();
}
