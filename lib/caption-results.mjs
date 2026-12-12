// Texte de la publication de fin de compétition (à ajuster ici).
import { splitName } from "./render.mjs";
import { EVN } from "./render-results.mjs";
const pre = n => splitName(n).prenom, plural = (n, s) => `${n} ${s}${n > 1 ? "s" : ""}`;

export function captionResults(c) {
  const L = [];
  L.push(`🏁 ${c.nom} : c'est terminé !`);
  L.push(`📍 ${c.ville}`);
  L.push("");
  L.push(`🥇 ${plural(c.podiums.length, "podium")}  ·  🚀 ${plural(c.mpp.length, "record")} perso  ·  🏆 ${plural(c.records.length, "record")} du club`);
  if (c.records.length) { L.push(""); L.push("🏆 Records du club"); for (const r of c.records) L.push(`• ${pre(r.n)} – ${EVN(r.ev)} en ${r.t}`); }
  if (c.podiums.length) {
    L.push(""); L.push("🥇 Podiums");
    const M = { 1: "🥇", 2: "🥈", 3: "🥉" };
    for (const p of c.podiums) L.push(`${M[p.rk]} ${p.relay ? "Relais " + p.names.map(pre).join(", ") : pre(p.n)} – ${EVN(p.ev)}`);
  }
  L.push("");
  L.push(`Bravo à nos ${c.swimmers} nageur${c.swimmers > 1 ? "s" : ""} pour leur engagement 💜`);
  L.push("");
  L.push("GO LORIENT GO 🟣⚪");
  L.push("#lorientnatation #natation #bretagne #swimming");
  return L.join("\n").slice(0, 2200);   // limite Instagram
}
