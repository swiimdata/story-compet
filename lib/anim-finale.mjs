// Story FINALE animée (vidéo MP4 6 s, 1080×1920) — validée par Vincent pour les finales.
// Usage : node lib/anim-finale.mjs NOM Prénom "100 DOS" A sortie.mp4 [dossier-bustes] ["Titre compét"] ["Ville"]
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
const { htmlFinale } = await import("./render-nageurs.mjs");
const [nom, prenom, e, f, out, dirB = "/home/claude/prive/detoure", titre = "Compétition", ville = ""] = process.argv.slice(2);
const CSS = `
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes flick{0%{opacity:0}10%{opacity:.9}14%{opacity:.1}22%{opacity:1}26%{opacity:.3}34%,100%{opacity:.95}}
@keyframes down{from{opacity:0;transform:translateY(-40px)}to{opacity:1;transform:none}}
@keyframes slam{0%{opacity:0;transform:scale(2.6);filter:blur(18px)}60%{opacity:1;transform:scale(.94);filter:blur(0)}80%{transform:scale(1.03)}100%{opacity:1;transform:scale(1)}}
@keyframes pulse{0%,100%{text-shadow:0 0 8px #fff,0 0 30px #e879f9,0 0 70px #a855f7,0 0 120px #7c3aed}50%{text-shadow:0 0 14px #fff,0 0 50px #f0abfc,0 0 110px #c084fc,0 0 180px #a855f7}}
@keyframes right{from{opacity:0;transform:translateX(120px)}to{opacity:1;transform:none}}
@keyframes up{from{opacity:0;transform:translateY(260px)}to{opacity:1;transform:none}}
@keyframes pop{0%{opacity:0;transform:scale(.3)}70%{opacity:1;transform:scale(1.12)}100%{opacity:1;transform:scale(1)}}
@keyframes logoIn{from{opacity:0}to{opacity:.06}}
.neon{opacity:0;animation:flick 1.2s linear .1s forwards}
.halo{opacity:0;animation:fadeIn 1s ease-out .4s forwards}
.logo{opacity:0;animation:logoIn 1.5s ease-out .2s forwards}
.comp{opacity:0;animation:down .6s ease-out .3s forwards}
.fbig{opacity:0;animation:slam .9s cubic-bezier(.2,.8,.2,1) .7s forwards,pulse 1.6s ease-in-out 1.6s infinite}
.name{opacity:0;animation:right .6s ease-out 1.5s forwards}
.bust{opacity:0;animation:up .9s cubic-bezier(.2,.8,.2,1) 1.1s forwards}
ul.fl li div{opacity:0;animation:right .5s ease-out 2.1s forwards}
ul.fl li em{opacity:0;animation:pop .5s ease-out 2.5s forwards}
.go{opacity:0;animation:fadeIn .6s ease-out 2.9s forwards}
body{transform-origin:50% 60%}
`;
let h = htmlFinale({ nom, prenom, fin: [{ e, f }] }, titre, ville, dirB);
h = h.replace("</style>", CSS + "</style>");
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.setContent(h, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready);
const FPS = 30, DUR = 6, dir = fs.mkdtempSync("/tmp/finale-");
await p.evaluate(() => document.getAnimations().forEach(a => a.pause()));
for (let i = 0; i < FPS * DUR; i++) {
  const t = i * 1000 / FPS;
  await p.evaluate(t => document.getAnimations().forEach(a => a.currentTime = t), t);
  await p.screenshot({ path: `${dir}/${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90 });
}
await b.close();
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", `${dir}/%04d.jpg`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]);
console.log(out);
