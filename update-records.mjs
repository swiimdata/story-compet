// Met à jour lib/records-club.json à partir du PDF des records publié sur le site du club.
// Même lecture du PDF que Suivi compét (parseRecPdf). Si la lecture échoue, l'ancien tableau est gardé.
import fs from "node:fs";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const URL_PDF = process.env.RECORDS_URL || "https://swiimdata.github.io/records-club/RECORDS-CLUB.pdf";   // tableau tenu par Vincent
const FILE = "lib/records-club.json";

async function parseRecPdf(data) {
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise, out = {}, AG = ["9", "10", "11", "12", "13", "14", "15", "16", "17", "TC"], EVM = { "Nage Libre": "NL", "Dos": "Dos", "Brasse": "Br", "Papillon": "Pap", "4 Nages": "4N" }, TM = /^\d\d:\d\d,\d\d$/;
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n), it = (await pg.getTextContent()).items.filter(i => i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: i.transform[5], c: i.transform[4] + i.width / 2 }));
    if (!out._d) { const dt = it.find(i => /^\d\d\/\d\d\/\d{4}$/.test(i.s)); if (dt) out._d = dt.s }
    const all = it.map(i => i.s).join(" "), hm = all.match(/RECORDS?\s*(25|50)\s*M\s*-\s*(DAMES|MESSIEURS)/i); if (!hm) continue; const key0 = (/DAMES/i.test(hm[2]) ? "F" : "M") + hm[1];
    const hdr = it.filter(i => AG.includes(i.s) && i.x > 100).sort((a, b) => a.x - b.x); if (hdr.length < 10) continue; const cx = hdr.slice(0, 10).map(h => h.c), col = c => cx.reduce((b, x, i) => Math.abs(x - c) < Math.abs(cx[b] - c) ? i : b, 0);
    const labs = it.filter(i => i.x < 110 && /^\d+ (Nage Libre|Dos|Brasse|Papillon|4 Nages)$/.test(i.s)), ts = it.filter(i => TM.test(i.s)), rows = {};
    ts.forEach(t => { const k = Math.round(t.y); (rows[k] = rows[k] || []).push(t) });
    for (const k in rows) {
      const r = rows[k]; if (r.length != 10) continue; const ty = +k, lab = labs.reduce((b, l) => !b || Math.abs(l.y - (ty + 8)) < Math.abs(b.y - (ty + 8)) ? l : b, null); if (!lab || Math.abs(lab.y - ty) > 16) continue;
      const [, dist, st] = lab.s.match(/^(\d+) (.+)$/), key = key0 + "|" + dist + " " + EVM[st], o = {};
      r.forEach(t => {
        const i = col(t.c), nm = it.filter(z => z.y > ty + 10 && z.y < ty + 22 && !TM.test(z.s) && !/^\d/.test(z.s) && col(z.c) == i && z.x > 100).map(z => z.s).join(" "), dt = (it.find(z => z.y > ty + 3 && z.y < ty + 12 && /^\d\d\/\d{4}$/.test(z.s) && col(z.c) == i) || {}).s || "";
        if (!/^A ETABLIR/i.test(nm)) o[AG[i]] = [t.s.replace(",", "."), nm, dt]
      }); out[key] = o
    }
  }
  return out;
}

try {
  const r = await fetch(URL_PDF, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  if (String.fromCharCode(...b.slice(0, 4)) !== "%PDF") throw new Error("ce n'est pas un PDF");
  const n = await parseRecPdf(b), k = Object.keys(n).filter(x => x !== "_d").length;
  if (k < 60) throw new Error(`seulement ${k} épreuves lues`);
  const old = fs.readFileSync(FILE, "utf8"), neu = JSON.stringify(n);
  fs.writeFileSync(FILE, neu);
  console.log(`Tableau des records lu : ${k} épreuves (PDF du ${n._d || "?"})${old === neu ? ", aucun changement" : ", mis à jour"}.`);
} catch (e) {
  console.log("Records non mis à jour, l'ancien tableau est gardé :", e.message);
}
