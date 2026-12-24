// Stories "portraits" : une story par nageur (buste détouré + nages) pour les compétitions régionales et nationales.
// Lit out/latest.json (écrit par run.mjs) et ajoute la liste des portraits à chaque compétition.
// Photos : chiffrées dans photos/ (voir lib/photos.mjs), ouvertes avec le secret PHOTOS_KEY.
// Variable PORTRAITS : "regional" (défaut : niveaux Régional et National), "tous", ou "non".
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { htmlBust, html as htmlGroupe } from "./lib/render-nageurs.mjs";
import { splitName, fmtDates } from "./lib/render.mjs";
import { getPhoto, photosEnabled } from "./lib/photos.mjs";
import nodemailer from "nodemailer";

const MODE = (process.env.PORTRAITS || "regional").toLowerCase(), OUT = "out", LJ = path.join(OUT, "latest.json"), ST = path.join(OUT, "state.json");

if (process.env.ALERTE_TEST) {   // essai du mail d'alerte, sans rien publier
  await alerte({ nom: "TEST – exemple de compétition", ville: "LORIENT" }, ["EXEMPLE Nageur", "LE TEST Nageuse"]);
  console.log("Mail d'essai envoyé."); process.exit(0);
}
if (MODE === "non" || !fs.existsSync(LJ)) process.exit(0);
if (!photosEnabled()) { console.log("Secret PHOTOS_KEY absent : pas de portraits."); process.exit(0); }
const list = JSON.parse(fs.readFileSync(LJ, "utf8")), state = fs.existsSync(ST) ? JSON.parse(fs.readFileSync(ST, "utf8")) : { done: {} };
// "Championnat de l'Ouest hiver-Michel Sauget" -> "Championnat de l'Ouest hiver" (on retire le nom du parrain en fin de titre)
const titre = t => t.replace(/\s*[-–]\s*[A-ZÉÈ][a-zéèëï]+(?:[ -][A-ZÉÈ][a-zéèëï]+)+\s*$/, "").trim();
const ville = v => v.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, m => m.toUpperCase());

async function alerte(c, sans) {
  const user = (process.env.GMAIL_USER || "").trim(), pass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s/g, "");
  if (!user || !pass) throw new Error("GMAIL_USER / GMAIL_APP_PASSWORD manquants");
  // "MALIVET Nolwenn" -> "Nolwenn Malivet"
  const joli = n => { const { nom, prenom } = splitName(n); return `${prenom} ${nom.charAt(0) + nom.slice(1).toLowerCase().replace(/([ -])(\p{L})/gu, (m, s, l) => s + l.toUpperCase())}`; };
  const noms = sans.map(joli);
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  await t.sendMail({ from: user, to: process.env.ALERTE_MAIL || user, subject: `Manque photo de ${noms.join(", ")}`,
    text: `Manque photo de :\n${noms.map(n => "- " + n).join("\n")}\n\nCompétition : ${c.nom} (${c.ville}).\nAucun portrait n'est publié tant que ces photos manquent. Envoie-les à Claude, le robot publiera tout le groupe au passage suivant.` });
}


let b = null;
// Capture d'une page, avec nouvel essai si le navigateur plante (erreur passagère)
async function capture(html, file, W, H, wait) {
  for (let k = 0; ; k++) {
    const p = await b.newPage({ viewport: { width: W, height: H } });
    try { await p.setContent(html, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(wait); await p.screenshot({ path: file, type: "jpeg", quality: 92 }); return; }
    catch (e) { if (k >= 2) throw e; console.log(`  (rendu raté — nouvel essai)`); }
    finally { await p.close().catch(() => {}); }
  }
}
for (const c of list) {
  c.portraits = []; c.groupes = [];
  if (state.done["pt-" + c.id] && !process.env.PT_FORCE) { console.log(`Portraits déjà publiés : ${c.nom}`); continue; }
  if (MODE !== "tous" && !/r[ée]gional|national/i.test(c.lv || "")) { console.log(`Pas de portraits (niveau « ${c.lv || "?"} ») : ${c.nom}`); continue; }
  // Règle de Vincent : s'il manque UNE photo, on ne publie AUCUN portrait du groupe et on le prévient par mail
  const photos = new Map(c.liste.map(n => [n, getPhoto(n)]));
  const sans = c.liste.filter(n => !photos.get(n)).map(n => n.replace(/\s*\(\d{4}\)/, ""));
  if (sans.length) {
    console.log(`${c.nom} : ${sans.length} nageur(s) sans photo → aucun portrait publié pour le groupe`);
    if (!state.done["pt-alerte-" + c.id]) {
      try { await alerte(c, sans); state.done["pt-alerte-" + c.id] = new Date().toISOString(); fs.writeFileSync(ST, JSON.stringify(state, null, 2)); }
      catch (e) { console.log("Alerte mail impossible : " + e.message); }
    }
    continue;
  }
  for (const name of c.liste) {
    const png = photos.get(name), ev = (c.ev || {})[name] || [];
    if (!ev.length) continue;
    b ||= await chromium.launch();
    const { nom, prenom } = splitName(name), k = c.portraits.length + 1, file = path.join(OUT, `${c.id}-portrait-${k}.jpg`);
    await capture(htmlBust({ nom, prenom, png, ev: ev.map(e => ({ e })) }, titre(c.nom), ville(c.ville || ""), null), file, 1080, 1920, 300);
    c.portraits.push({ file, nom: name });
  }
  // Publication : 4 nageurs par image (photo ronde + nages avec jour et heure), format 1080×1350
  const nag = c.liste.filter(n => ((c.evd || {})[n] || []).length).map(n => ({ ...splitName(n), annee: (n.match(/\((\d{4})\)/) || [])[1], png: photos.get(n), ev: c.evd[n] }));
  const sous = [ville(c.ville || "").toUpperCase(), fmtDates(c.du, c.au).replace(/ 20\d\d$/, "").replace(/^DU (\d+) AU /, "$1 – "), c.po ? c.po + " M" : ""].filter(Boolean).join(" · ");
  const gs = []; for (let i = 0; i < nag.length; i += 4) gs.push(nag.slice(i, i + 4));
  for (let g = 0; g < gs.length; g++) {
    b ||= await chromium.launch();
    const file = path.join(OUT, `${c.id}-groupe-${g + 1}.jpg`);
    await capture(htmlGroupe(gs[g], titre(c.nom), sous, g + 1, gs.length, null, true), file, 1080, 1350, 1200);
    c.groupes.push(file);
  }
  console.log(`${c.nom} : ${c.portraits.length} story(s) portrait, ${c.groupes.length} image(s) de publication`);
}
if (b) await b.close();
fs.writeFileSync(LJ, JSON.stringify(list, null, 2));
