// Choix du compte Instagram : COMPTE=lorient-natation (défaut, clé IG_TOKEN) ou COMPTE=studio (clé IG_TOKEN_STUDIO).
// Pour le studio, l'identifiant est retrouvé avec la clé, et on refuse de continuer si ce n'est pas le bon compte.
import { graph } from "./graph.mjs";
const IG = "https://graph.instagram.com/v21.0", META = "https://graph.facebook.com/v25.0";
export const STUDIO = "swimcoachcoffeeclub";

export async function compte() {
  const nom = (process.env.COMPTE || "lorient-natation").trim();
  if (nom === "lorient-natation") {
    const token = (process.env.IG_TOKEN || "").trim();
    return { nom, token, user: (process.env.IG_USER_ID || "me").trim(), api: process.env.IG_API || (token.startsWith("IG") ? IG : META) };
  }
  if (nom !== "studio") throw new Error(`Compte inconnu : ${nom}`);
  const token = (process.env.IG_TOKEN_STUDIO || "").trim();
  if (!token) throw new Error("Secret IG_TOKEN_STUDIO absent.");
  const api = token.startsWith("IG") ? IG : META, call = graph(api, token);
  const comptes = api === IG
    ? [await call("/me", { fields: "user_id,username" }, "GET").then(j => ({ id: j.user_id || j.id, username: j.username }))]
    : (await call("/me/assigned_instagram_accounts", { fields: "id,username", limit: 50 }, "GET")).data || [];
  const c = comptes.find(x => (x.username || "").toLowerCase() === STUDIO);
  if (!c) throw new Error(`La clé du studio ne donne pas accès à @${STUDIO} (comptes vus : ${comptes.map(x => "@" + x.username).join(", ") || "aucun"}).`);
  return { nom, token, user: c.id, api, username: c.username };
}
