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
import nodemailer from "nodemailer";

const MODE = (process.env.PORTRAITS || "regional").toLowerCase(), OUT = "out", LJ = path.join(OUT, "latest.json"), ST = path.join(OUT, "state.json");
if (process.env.ALERTE_TEST) {   // essai du mail d'alerte, sans rien publier
  const { default: nm } = await import("nodemailer");
  const user = process.env.GMAIL_USER.trim(), pass = process.env.GMAIL_APP_PASSWORD.replace(/\s/g, "");
  await nm.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } }).sendMail({ from: user, to: user, subject: "TEST – Photos manquantes", text: "Ceci est un essai de l'alerte « photo manquante » du robot story-compet. Rien n'a été publié." });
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
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  await t.sendMail({ from: user, to: process.env.ALERTE_MAIL || user, subject: `Photos manquantes : ${c.nom}`,
    text: `Bonjour Vincent,\n\nLes stories portraits de « ${c.nom} » (${c.ville}, ${c.du}) ne sont PAS publiées : il manque la photo de ${sans.length} nageur(s) :\n\n${sans.map(n => "- " + n).join("\n")}\n\nEnvoie ces photos à Claude (nommées « NOM Prénom »). Dès qu'elles sont ajoutées, le robot publiera les portraits de tout le groupe au passage suivant.\n\nLe robot story-compet` });
}

let b = null;
for (const c of list) {
  c.portraits = [];
  if (state.done["pt-" + c.id]) { console.log(`Portraits déjà publiés : ${c.nom}`); continue; }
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
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.setContent(htmlBust({ nom, prenom, png, ev: ev.map(e => ({ e })) }, titre(c.nom), ville(c.ville || ""), null), { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: file, type: "jpeg", quality: 92 }); await p.close();
    c.portraits.push({ file, nom: name });
  }
  console.log(`${c.nom} : ${c.portraits.length} portrait(s)`);
}
if (b) await b.close();
fs.writeFileSync(LJ, JSON.stringify(list, null, 2));
