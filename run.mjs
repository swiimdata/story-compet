// Robot du vendredi : compétitions du week-end où le club est engagé -> story + post Instagram.
// Usage : node run.mjs         (génère les images dans out/ + out/latest.json)
//         node run.mjs --demo  (images de test avec des données fictives, sans internet)
// La publication est faite ensuite par publish.mjs (les images doivent être en ligne).
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { storyHtml, postHtml, shoot } from "./lib/render.mjs";

const CLUB = process.env.CLUB || "2323";
const DAYS = +(process.env.DAYS || 3);
const MIN = +(process.env.MIN_NAGEURS || 1);    // ignorer les compétitions avec moins de N nageurs du club          // fenêtre : aujourd'hui + 3 jours
const DEMO = process.argv.includes("--demo");
const OUT = "out";
const LFFN = "https://www.liveffn.com/cgi-bin/";

fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function get(url) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (story-compet Lorient Natation)" }, signal: AbortSignal.timeout(30000) });   // 30 s max par page
      if (!r.ok) throw new Error("HTTP " + r.status);
      // LiveFFN est en ISO-8859-1 ou UTF-8 selon les pages
      const buf = Buffer.from(await r.arrayBuffer()), ct = r.headers.get("content-type") || "";
      const latin = /8859-1|latin/i.test(ct) || (!/utf-8/i.test(ct) && /charset=(iso-8859-1|windows-1252)/i.test(buf.toString("latin1", 0, 2000)));
      return new TextDecoder(latin ? "windows-1252" : "utf-8").decode(buf);
    } catch (e) { if (k === 2) throw e; await new Promise(r => setTimeout(r, 2000)); }
  }
}
const key = d => d ? d.split("/").reverse().join("") : "";
const words = t => new Set(t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(w => w.length > 2 && !/^(rempla|categ|open|competition|des|les|du)/.test(w)));
const closest = (sat, mains) => { const w = words(sat); let best = null, sc = 0; for (const m of mains) { const n = [...words(m.ti || m.c.ti)].filter(x => w.has(x)).length; if (n > sc) { sc = n; best = m; } } return best || (mains.length === 1 ? mains[0] : null); };
const ymd = t => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");

const browser = await chromium.launch();
const parser = await browser.newPage();
await parser.setContent("<html><body></body></html>");
await parser.addScriptTag({ path: "lib/liveffn-browser.js" });

let found = [];
if (DEMO) {
  found = [{ id: "demo", ti: "Championnat Départemental Hiver", city: "PONTIVY", d1: "13/12/2026", d2: "14/12/2026", po: "25",
    swimmers: ["LE GOFF Anne-Sophie (2011)", "MARTIN Lucas (2012)", "LE BIHAN Maël (2010)", "DUPONT Chloé (2013)", "KERVELLA Yann (2009)",
      "TANGUY Léna (2012)", "LE ROUX Enzo (2011)", "GUILLOU Manon (2010)", "PRIGENT Tom (2013)", "LE CORRE Inès (2012)", "MORVAN Hugo (2011)",
      "JAFFRÉ Zoé (2010)", "COLIN Nathan (2012)", "LE BRIS Jade (2013)", "RIOU Théo (2009)", "QUÉRÉ Lou (2011)"] }];
  if (process.argv.includes("--big")) for (let i = 0; i < 26; i++) found[0].swimmers.push(`NAGEUR-TEST${i} Prénom (2012)`), found[0].ti = "Championnats Régionaux Hiver U14 et plus — Bassin olympique";
} else {
  const today = ymd(Date.now()), lim = ymd(Date.now() + DAYS * 864e5);
  const liste = await parser.evaluate(raw => LFFN.parseListe(raw), await get(LFFN + "liste_live.php"));
  const cands = liste.filter(c => !c.fin && c.d1 && key(c.d1) <= lim && key(c.d2) >= today);
  log(`${liste.length} compétitions sur LiveFFN, ${cands.length} entre aujourd'hui et J+${DAYS}`);
  const q = [...cands];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (q.length) {
      const c = q.shift();
      try {
        const raw = await get(`${LFFN}startlist.php?competition=${c.id}&langue=fra&go=detail&action=structure&structure=${CLUB}`);
        const p = await parser.evaluate(r => LFFN.parseStart(r), raw);
        // Start list vraiment remplie = nageurs avec au moins une épreuve placée (série, couloir, heure)
        const withEv = new Set(p.e.map(e => e.i));
        const sw = [...new Set(p.s.filter((s, i) => withEv.has(i)).map(s => s.n))];
        if (p.s.length && !sw.length) log(`… ${c.id} ${c.ti} : ${p.s.length} nageurs inscrits mais start list pas encore remplie, on réessaiera`);
        else if (sw.length < p.s.length) log(`⚠ ${c.id} ${c.ti} : ${p.s.length - sw.length} nageur(s) sans épreuve placée, ignoré(s)`);
        // Épreuves individuelles de chaque nageur, dans l'ordre du programme (pour les portraits)
        const ev = {}, evd = {};   // ev : nages seules ; evd : nages avec jour et heure (jour donné par LiveFFN)
        for (const e of [...p.e].sort((a, b) => a.d - b.d || a.h - b.h)) if (!/x/.test(e.ev)) {
          const n = p.s[e.i].n; if ((ev[n] ||= []).includes(e.ev)) continue; ev[n].push(e.ev);
          (evd[n] ||= []).push({ e: e.ev, j: (p.d[e.d] || "").split(" ")[0], h: `${String(Math.floor(e.h / 100)).padStart(2, "0")}h${String(e.h % 100).padStart(2, "0")}` });
        }
        if (sw.length && sw.length >= MIN) { found.push({ ...c, po: c.po || p.po, swimmers: sw, ev, evd }); log(`✔ ${c.id} ${c.ti} : ${sw.length} nageurs`); }
      } catch (e) { log(`✖ ${c.id} ${e.message}`); }
    }
  }));
}

// Compétitions « satellites » (remplaçants, catégorie C0…) fusionnées avec la compétition principale du même jour et du même lieu
{
  const SAT = /rempla[çc]ant|cat[ée]gorie\s*c0/i;
  for (const x of found.filter(x => SAT.test(x.ti))) {
    const main = closest(x.ti, found.filter(m => m !== x && !SAT.test(m.ti) && m.city === x.city && key(m.d1) <= key(x.d2) && key(x.d1) <= key(m.d2)));
    if (!main) continue;
    main.swimmers = [...new Set([...main.swimmers, ...x.swimmers])]; main.ev = { ...(x.ev || {}), ...(main.ev || {}) }; main.evd = { ...(x.evd || {}), ...(main.evd || {}) }; main.merged = [...(main.merged || []), x.id]; x.drop = true;
    log(`↳ ${x.ti} fusionnée dans ${main.ti}`);
  }
  found = found.filter(x => !x.drop);
}
if (!found.length) log("Aucune compétition avec des nageurs du club (start list peut-être pas encore en ligne).");
const results = [];
for (const c of found.sort((a, b) => key(a.d1).localeCompare(key(b.d1)))) {
  const story = path.join(OUT, `${c.id}-story.jpg`), post = path.join(OUT, `${c.id}-post.jpg`);
  await shoot(browser, storyHtml(c, c.swimmers), story, 1080, 1920);
  await shoot(browser, postHtml(c, c.swimmers), post, 1080, 1350);
  log(`Images : ${story}, ${post}`);
  results.push({ c, story, post });
}
await browser.close();

fs.writeFileSync(path.join(OUT, "latest.json"), JSON.stringify(results.map(r => ({
  id: r.c.id, merged: r.c.merged || [], nom: r.c.ti, ville: r.c.city, du: r.c.d1, au: r.c.d2, nageurs: r.c.swimmers.length, liste: r.c.swimmers, po: r.c.po, lv: r.c.lv || "", ev: r.c.ev || {}, evd: r.c.evd || {}, story: r.story, post: r.post, portraits: r.portraits || [],
})), null, 2));

