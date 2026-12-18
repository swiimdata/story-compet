// Stories "portraits" : une story par nageur (buste détouré + nages) pour les compétitions régionales et nationales.
// Lit out/latest.json (écrit par run.mjs) et ajoute la liste des portraits à chaque compétition.
// Photos : chiffrées dans photos/ (voir lib/photos.mjs), ouvertes avec le secret PHOTOS_KEY.
// Variable PORTRAITS : "regional" (défaut : niveaux Régional et National), "tous", ou "non".
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { htmlBust } from "./lib/render-nageurs.mjs";
import { splitName } from "./lib/render.mjs";
import { getPhoto, photosEnabled } from "./lib/photos.mjs";

const MODE = (process.env.PORTRAITS || "regional").toLowerCase(), OUT = "out", LJ = path.join(OUT, "latest.json"), ST = path.join(OUT, "state.json");
if (MODE === "non" || !fs.existsSync(LJ)) process.exit(0);
if (!photosEnabled()) { console.log("Secret PHOTOS_KEY absent : pas de portraits."); process.exit(0); }
const list = JSON.parse(fs.readFileSync(LJ, "utf8")), state = fs.existsSync(ST) ? JSON.parse(fs.readFileSync(ST, "utf8")) : { done: {} };
// "Championnat de l'Ouest hiver-Michel Sauget" -> "Championnat de l'Ouest hiver" (on retire le nom du parrain en fin de titre)
const titre = t => t.replace(/\s*[-–]\s*[A-ZÉÈ][a-zéèëï]+(?:[ -][A-ZÉÈ][a-zéèëï]+)+\s*$/, "").trim();
const ville = v => v.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, m => m.toUpperCase());

let b = null;
for (const c of list) {
  c.portraits = [];
  if (state.done["pt-" + c.id]) { console.log(`Portraits déjà publiés : ${c.nom}`); continue; }
  if (MODE !== "tous" && !/r[ée]gional|national/i.test(c.lv || "")) { console.log(`Pas de portraits (niveau « ${c.lv || "?"} ») : ${c.nom}`); continue; }
  const sans = [];
  for (const name of c.liste) {
    const png = getPhoto(name), ev = (c.ev || {})[name] || [];
    if (!png || !ev.length) { sans.push(name.replace(/\s*\(\d{4}\)/, "")); continue; }
    b ||= await chromium.launch();
    const { nom, prenom } = splitName(name), k = c.portraits.length + 1, file = path.join(OUT, `${c.id}-portrait-${k}.jpg`);
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.setContent(htmlBust({ nom, prenom, png, ev: ev.map(e => ({ e })) }, titre(c.nom), ville(c.ville || ""), null), { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: file, type: "jpeg", quality: 92 }); await p.close();
    c.portraits.push({ file, nom: name });
  }
  console.log(`${c.nom} : ${c.portraits.length} portrait(s)` + (sans.length ? ` — sans photo : ${sans.length}` : ""));
}
if (b) await b.close();
fs.writeFileSync(LJ, JSON.stringify(list, null, 2));
