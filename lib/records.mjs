// Records battus : étiquettes communes (image, légende, article) et records départementaux / régionaux FFN.
// Mêmes règles que Suivi compét et Suivi nageur : ordre Club, Dép, Rég ; « Dép 16 ans » ; âges identiques réunis.
export const CATS = ["12", "13", "14", "15", "16", "17", "18", "TC"];
const NOM = { C: "Club", D: "Dép", R: "Rég" }, LONG = { C: "club", D: "départemental", R: "régional" };
// Ancien format (bilan déjà préparé) : une seule catégorie, record du club
export const niveaux = r => r.niv || [{ l: "C", c: [r.cat] }];

// « 16-18 ans », « 14, 16 ans », « 16-18 ans + TC »
export function ages(c, tc = "TC") {
  const g = [];
  for (const x of c.filter(x => x !== "TC")) { const l = g[g.length - 1]; if (l && +x === l[1] + 1) l[1] = +x; else g.push([+x, +x]); }
  const a = g.map(([x, y]) => x === y ? x : x + "-" + y).join(", ");
  return [a && a + " ans", c.includes("TC") && tc].filter(Boolean).join(" + ");
}
function groupes(r, noms, sep, tc) {
  const g = [];
  for (const x of niveaux(r)) { const k = ages(x.c, tc), o = g.find(y => y.k === k); if (o) { o.n += sep + noms[x.l]; o.l = x.l; } else g.push({ k, n: noms[x.l], l: x.l }); }
  return g;
}
// Pour l'image : [{ l: niveau le plus haut (couleur), txt: "Club + Dép 16 ans" }]
export const etiquettes = r => groupes(r, NOM, " + ", "TC").map(g => ({ l: g.l, txt: `${g.n} ${g.k}` }));
// Pour les textes : « club 14 ans, départemental 16 ans »
export const enClair = r => groupes(r, LONG, " et ", "toutes catégories").map(g => `${g.n} ${g.k}`).join(", ");
export const clubSeul = L => L.every(r => niveaux(r).every(x => x.l === "C"));

// Numéros FFN de la région et du département, lus sur la page du club LiveFFN
export function parseZones(raw) {
  const f = raw.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  return { R: (f.match(/R(?:é|&eacute;)gion : [^()]+ \((\d+)\)/) || [])[1] || "", D: (f.match(/D(?:é|&eacute;)partement : [^()]+ \((\d+)\)/) || [])[1] || "" };
}
// Page nat_records.php -> { "F50 NL": "00:28.10", ... }
export function parseRecords(h) {
  const o = {}, EV = { NL: "NL", Dos: "Dos", "Bra.": "Br", "Pap.": "Pap", "4 N.": "4N" };
  for (const r of h.split('<tr class="border-b').slice(1)) {
    const m = ((r.match(/scope="row"[^>]*>([\s\S]*?)<\/th>/) || ["", ""])[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).match(/^(\d+) (NL|Dos|Bra\.|Pap\.|4 N\.)$/);
    const t = (r.match(/>\s*(\d\d:\d\d\.\d\d)\s*</) || [])[1], g = r.match(/fa-(venus|mars)\b/);
    if (m && t && g) o[(g[1] === "venus" ? "F" : "M") + m[1] + " " + EV[m[2]]] ??= t;
  }
  return o;
}
// Records dép. et rég. tels qu'ils étaient la veille de la compétition (d1 = "JJ/MM/AAAA"), à partir de l'âge du plus jeune.
// Une page illisible = catégorie ignorée : jamais de faux record.
export async function recordsFFN({ get, zones, pool, d1, ageMin, log = () => {} }) {
  const out = { D: {}, R: {} }, [j, m, a] = d1.split("/").map(Number), v = new Date(Date.UTC(a, m - 1, j - 1)), q = [];
  for (const [l, niv] of [["D", 5], ["R", 4]]) if (zones[l]) for (const c of CATS) if (c === "TC" || +c >= ageMin) q.push([l, niv, c]);
  let ko = 0; const total = q.length;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (q.length) {
      const [l, niv, c] = q.shift();
      try {
        const o = parseRecords(await get(`https://ffn.extranat.fr/webffn/nat_records.php?idact=nat&idniv=${niv}&idsex=&idbas=${pool}&day=${v.getUTCDate()}&month=${v.getUTCMonth() + 1}&year=${v.getUTCFullYear()}&idcat=${c === "TC" ? "" : c}&idzon=${zones[l]}`));
        if (!Object.keys(o).length) throw new Error("page vide");
        out[l][c] = o;
      } catch (e) { ko++; log(`  records FFN ${l} ${c} illisibles : ${e.message}`); }
    }
  }));
  log(`  records FFN lus : ${total - ko}/${total} pages (zones ${zones.D || "?"} et ${zones.R || "?"}, au ${v.toISOString().slice(0, 10)})`);
  return out;
}
