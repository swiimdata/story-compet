// Crée dans Gmail un brouillon de compte-rendu pour la presse, par compétition (out/res-latest.json).
// Secrets : GMAIL_USER (adresse Gmail), GMAIL_APP_PASSWORD (mot de passe d'application Google).
import fs from "node:fs";
import { ImapFlow } from "imapflow";
import MailComposer from "nodemailer/lib/mail-composer/index.js";
import { articleResults } from "./lib/article.mjs";

const USER = (process.env.GMAIL_USER || "").trim(), PASS = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s/g, "");
const TO = (process.env.PRESSE || "redaction.lorient@ouest-france.fr,moustoir@hotmail.com").split(",").map(s => s.trim()).filter(Boolean);
const STATE = "out/state.json";
if (!USER || !PASS) { console.log("GMAIL_USER ou GMAIL_APP_PASSWORD manquant : pas de brouillon presse."); process.exit(0); }
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { done: {} };
const list = JSON.parse(fs.readFileSync("out/res-latest.json", "utf8")).filter(c => !state.done["press-" + c.id] || process.env.FORCE);
if (!list.length) { console.log("Aucun nouveau compte-rendu à préparer."); process.exit(0); }

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user: USER, pass: PASS }, logger: false });
await client.connect();
const boxes = await client.list();
const drafts = (boxes.find(b => b.specialUse === "\\Drafts") || {}).path || "[Gmail]/Brouillons";
for (const c of list) {
  const a = articleResults(c);
  const text = `Bonjour,\n\nVoici le compte-rendu de la compétition qui s'est déroulée ce week-end :\n\n${a.titre}\n\n${a.texte}\n\nBien cordialement,\nVincent Mélois\nEntraîneur principal – Lorient Natation`;
  const html = text.split("\n\n").map((p, i) => p === a.titre ? `<p><b>${esc(p)}</b></p>` : `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const mail = new MailComposer({ from: USER, to: TO.join(", "), subject: `Article : ${c.nom}`, text, html,
    attachments: fs.existsSync(c.post) ? [{ filename: `resultats-${c.id}.jpg`, path: c.post }] : [] });
  const raw = await mail.compile().build();
  await client.append(drafts, raw, ["\\Draft"]);
  state.done["press-" + c.id] = new Date().toISOString();
  console.log(`Brouillon créé dans ${drafts} : « Article : ${c.nom} »`);
}
await client.logout();
fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
