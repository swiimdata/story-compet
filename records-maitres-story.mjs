// Story "Section Master" : annonce les nouveaux records Maîtres détectés par le robot du dépôt records-club.
// CE VISUEL NE SERT QU'AUX RECORDS MAÎTRES (les autres stories ont leur propre rendu).
//   node records-maitres-story.mjs prepare   -> crée les images + perso/maitres/a-publier.json
//   node records-maitres-story.mjs publier   -> publie en story ce qui vient d'être préparé
//   ESSAI=94985 node records-maitres-story.mjs prepare  -> exemple sur une compétition (jamais publié)
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const SRC = "https://raw.githubusercontent.com/swiimdata/records-club/main/maitres/";
const FFN = "https://ffn.extranat.fr/webffn/";
const DIR = "perso/maitres", FILE = `${DIR}/a-publier.json`, ETAT = `${DIR}/etat.json`;
const AGE_MAX = 3;   // jours : une détection plus ancienne n'est plus annoncée

const lireJson = (f, d) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, optionnel = false) {
  let err;
  for (let k = 0; k < 4; k++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "records-maitres-lorient-natation" }, signal: AbortSignal.timeout(90000) });
      if (optionnel && r.status === 404) return null;
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } catch (e) { err = e; await sleep(5000 * (k + 1)); }
  }
  throw new Error(`Page illisible : ${url} (${err.message})`);
}
const txt = s => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const sansTips = s => s.replace(/data-tippy-content=('[^']*'|"[^"]*")/g, "");
const centi = t => { const m = /^(?:(\d+):)?(\d+):(\d\d)[.,](\d\d)$/.exec(t); return m ? (((+m[1] || 0) * 60 + +m[2]) * 6000 + +m[3] * 100 + +m[4]) : null; };
const temps = c => (c >= 6000 ? `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, "0")}` : String(Math.floor(c / 100))) + "." + String(c % 100).padStart(2, "0");
const idcpt = u => (/idcpt=(\d+)/.exec(u || "") || [])[1] || "";

const MOIS = { janvier: "JANV.", février: "FÉVR.", mars: "MARS", avril: "AVR.", mai: "MAI", juin: "JUIN", juillet: "JUIL.", août: "AOÛT", septembre: "SEPT.", octobre: "OCT.", novembre: "NOV.", décembre: "DÉC." };
function quand(s) {
  const d = [...s.toLowerCase().matchAll(/(\d+)(?: ?er)?(?: ([a-zéû]+))?(?: (20\d\d))?/g)].filter(m => m[1]);
  const fin = d.at(-1), m = x => MOIS[x] || "";
  if (!s.startsWith("Du") || d.length < 2) return `${+fin[1]} ${m(fin[2])} ${fin[3]}`;
  const deb = d[0];
  return `DU ${+deb[1]}${deb[2] && deb[2] !== fin[2] ? " " + m(deb[2]) : ""} AU ${+fin[1]} ${m(fin[2])} ${fin[3]}`;
}

async function competition(cid) {
  const page = sansTips(await get(`${FFN}resultats.php?idact=nat&idcpt=${cid}&go=res&idclb=2323`));
  const t = txt(page.replace(/<(script|style)[\s\S]*?<\/\1>/g, ""));
  const titre = txt((/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(page) || [])[1] || "");
  const parts = titre.replace(/\s*\([A-Z]{3}\)$/, "").split(" - ");
  const ville = parts.length > 1 ? parts.pop() : "";
  while (parts.length > 1 && parts.at(-1) === parts.at(-1).toUpperCase()) parts.pop();
  const date = (/\(\d+\) ((?:Le|Du) .*?20\d\d)/.exec(t) || [])[1];
  const bassin = (/Bassin de (\d+)/.exec(t) || [])[1];
  if (!titre || !date || !bassin) throw new Error("Page de compétition illisible : " + cid);
  return { titre: parts.join(" - ").replace(/en petit bassin/i, "en 25 m").replace(/en grand bassin/i, "en 50 m"), ville, date: quand(date), bassin };
}

// Records perso des Maîtres sur cette compétition, d'après leur fiche FFN (tous clubs confondus)
async function recordsPerso(cid, data) {
  const out = [];
  for (const [iuf, n] of Object.entries(data.nageurs)) {
    if (!n.perfs.some(p => p[5] === cid)) continue;
    const P = [];
    for (const b of ["25", "50"]) {
      const page = sansTips(await get(`${FFN}nat_recherche.php?idact=nat&idrch_id=${iuf}&idopt=prf&idbas=${b}`));
      for (const [tr] of page.matchAll(/<tr\b[\s\S]*?<\/tr>/g)) {
        const c = [...tr.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/g)].map(x => txt(x[1]));
        const d = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(c[5] || "");
        if (c.length < 9 || !d || !centi(c[1])) continue;
        P.push({ k: b + "|" + c[0], t: centi(c[1]), d: d[3] + d[2] + d[1], cid: idcpt(tr) });
      }
      await sleep(400);
    }
    let k = 0;
    for (const key of new Set(P.filter(p => p.cid === cid).map(p => p.k))) {
      const ici = P.filter(p => p.k === key && p.cid === cid), jour = ici.map(p => p.d).sort()[0];
      const avant = P.filter(p => p.k === key && p.d < jour).map(p => p.t);
      if (!avant.length || Math.min(...ici.map(p => p.t)) < Math.min(...avant)) k++;
    }
    if (k) out.push([n.nom, k]);
  }
  return out.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"));
}

const cle = e => [e.date_perf, e.sexe, e.bassin, e.categorie, e.epreuve, e.nageur, e.temps].join("|");
async function nouveaux(essai) {
  if (essai) {
    const L = (await get(SRC + "historique.csv")).replace(/^\uFEFF/, "").trim().split(/\r?\n/).map(l => l.split(";"));
    return L.slice(1).map(l => Object.fromEntries(L[0].map((h, i) => [h, l[i]]))).filter(e => idcpt(e.competition) === essai);
  }
  if (await get(SRC + "PAUSE", true) !== null) { console.log("Robot records en pause : rien à publier."); return []; }
  const L = (await get(SRC + "journal.csv")).replace(/^\uFEFF/, "").trim().split(/\r?\n/).map(l => l.split(";"));
  const J = L.slice(1).map(l => Object.fromEntries(L[0].map((h, i) => [h, l[i]])));
  const fait = new Set(lireJson(ETAT, []));
  return J.filter((e, i) => {
    if (!["record battu", "premier temps"].includes(e.evenement) || fait.has(cle(e))) return false;
    const [j, m, a] = e.date_robot.slice(0, 10).split("/");
    if (Date.now() - Date.parse(`${a}-${m}-${j}T00:00:00Z`) > (AGE_MAX + 1) * 864e5) return false;
    return !J.slice(i + 1).some(x => x.evenement === "record retire" && x.sexe === e.sexe && x.bassin === e.bassin && x.categorie === e.categorie && x.epreuve === e.epreuve);
  });
}

// ---------------------------------------------------------------- visuel
const b64 = (f, type) => `data:${type};base64,` + fs.readFileSync(f).toString("base64");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
function qui(n) {
  const p = n.split(" ");
  let k = p.findIndex(w => w !== w.toUpperCase()); if (k < 1) k = p.length - 1;
  return `<b>${esc(p.slice(k).join(" "))}</b> ${esc(p.slice(0, k).join(" "))}`;
}
const G = { Messieurs: "linear-gradient(110deg,#8fe3e0,#a9c9ff 55%,#d9b8ff)", Dames: "linear-gradient(110deg,#ff9ec4,#ffc3a0 55%,#ffe3a8)" };
function html(c, lignes, total, perso) {
  const font = (fam, w, f, type = "font/woff2") => `@font-face{font-family:${fam};font-weight:${w};src:url(${b64(f, type)})}`;
  const N = "node_modules/@fontsource/";
  const css = [font("Unbounded", 800, N + "unbounded/files/unbounded-latin-800-normal.woff2"), font("Unbounded", 500, N + "unbounded/files/unbounded-latin-500-normal.woff2"),
    font("Sora", 400, N + "sora/files/sora-latin-400-normal.woff2"), font("Sora", 700, N + "sora/files/sora-latin-700-normal.woff2"),
    font("Miami", 400, N + "righteous/files/righteous-latin-400-normal.woff2")].join("");
  const rows = lignes.map(e => `<div class=row><span class=tag style="background:${G[e.sexe]}">${e.categorie}</span><span class=n>${qui(e.nageur)}</span><span class=e>${esc(e.epreuve.replace("Nage Libre", "NL"))}</span><span class=t>${temps(centi(e.temps))}</span></div>`).join("");
  const chips = perso.map(([n, k]) => `<span class=chip>${qui(n)}${k > 1 ? ` <i>×${k}</i>` : ""}</span>`).join("");
  return `<!doctype html><meta charset=utf-8><style>${css}*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;overflow:hidden;position:relative;color:#fff;font-family:Sora;padding:200px 68px 0;
background:radial-gradient(120% 60% at 100% 0%,#6d28d9,transparent 55%),radial-gradient(100% 50% at 0% 100%,#a855f7,transparent 50%),linear-gradient(160deg,#2e1065,#1a0b3d 60%,#12072b)}
.logo{position:absolute;width:670px;left:205px;top:880px;opacity:.09}.ring{position:absolute;border:3px solid rgba(216,180,254,.22);border-radius:50%}
#c{position:relative}.kick{font-family:Unbounded;font-weight:500;font-size:34px;letter-spacing:.14em;color:#d8b4fe}
h1{font-family:Miami;font-weight:400;font-size:82px;line-height:1.06;margin-top:10px;background:linear-gradient(90deg,#8fe3e0,#d9b8ff 55%,#ff9ec4);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{display:inline-block;font-family:Unbounded;font-weight:800;font-size:34px;color:#2e1065;margin-top:18px;padding:14px 52px 14px 26px;background:linear-gradient(90deg,#fbcfe8,#e9d5ff 55%,#c084fc);clip-path:polygon(0 0,100% 0,calc(100% - 26px) 100%,0 100%)}
.sub span{display:block;font-weight:500;font-size:29px}
.lab{font-family:Unbounded;font-weight:800;font-size:28px;letter-spacing:.1em;color:#e9d5ff;padding-left:14px;border-left:5px solid #a855f7;margin:32px 0 8px}
.row{display:flex;align-items:center;gap:18px;padding:12px 0;border-bottom:1px solid rgba(216,180,254,.18);font-size:36px;white-space:nowrap}
.tag{font-family:Unbounded;font-weight:800;font-size:23px;color:#2e1065;border-radius:99px;width:96px;text-align:center;padding:9px 0;flex:none}
.n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.n b,.chip b{color:#d8b4fe}.e{font-weight:700;color:#e9d5ff;font-size:33px}.t{font-family:Miami;font-size:42px;min-width:150px;text-align:right}
.chips{display:flex;flex-wrap:wrap;gap:12px 16px}.chip{font-size:30px;background:rgba(255,255,255,.09);border:1px solid rgba(216,180,254,.3);border-radius:99px;padding:5px 20px}.chip i{font-style:normal;font-weight:700;color:#86efac}
.go{font-family:Unbounded;font-weight:800;font-size:32px;letter-spacing:.06em;margin-top:36px;display:flex;gap:14px;align-items:center}.d{width:28px;height:28px;border-radius:50%}</style>
<body><div class=ring style="width:700px;height:700px;right:-260px;top:-240px"></div><div class=ring style="width:640px;height:640px;left:-300px;bottom:-260px"></div><img class=logo src="${b64("assets/logo.png", "image/png")}">
<div id=c><div class=kick>SECTION MASTER</div><h1>${esc(c.titre)}</h1><div class=sub>${esc(c.date)}<span>${esc(c.ville)}${c.ville ? " · " : ""}BASSIN ${c.bassin} M</span></div>
<div class=lab>RECORDS MAÎTRES · ${total}</div>${rows}${perso.length ? `<div class=lab>RECORDS PERSO · ${perso.reduce((s, x) => s + x[1], 0)}</div><div class=chips>${chips}</div>` : ""}
<div class=go>GO LORIENT GO <span class=d style="background:#a855f7"></span><span class=d style="background:#fff"></span></div></div></body>`;
}

async function prepare() {
  const essai = process.env.ESSAI || "";
  fs.mkdirSync(DIR, { recursive: true });
  const evs = await nouveaux(essai);
  const file = [];
  if (evs.length) {
    const data = JSON.parse(await get(SRC + "donnees.json"));
    const { chromium } = await import("playwright");
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    for (const cid of [...new Set(evs.map(e => idcpt(e.competition)))]) {
      const ici = evs.filter(e => idcpt(e.competition) === cid);
      const c = await competition(cid), perso = await recordsPerso(cid, data);
      let reste = ici.slice(), n = 0;
      while (reste.length) {
        // le plus de lignes possible sur une image ; les records perso vont sur la dernière
        let k = Math.min(reste.length, 11), ok = false;
        for (; k >= 1 && !ok; k--) {
          await page.setContent(html(c, reste.slice(0, k), ici.length, k === reste.length ? perso : []));
          await page.evaluate(() => document.fonts.ready);
          ok = await page.evaluate(() => document.querySelector("#c").getBoundingClientRect().bottom <= 1800);
          if (ok) break;
        }
        k = Math.max(k, 1);
        const f = `${DIR}/${essai ? "essai-" : ""}${cid}-${new Date().toISOString().slice(0, 10)}-${++n}.jpg`;
        await page.screenshot({ path: f, type: "jpeg", quality: 92 });
        file.push({ file: f, cles: reste.slice(0, k).map(cle) });
        console.log(`Image ${f} : ${k} record(s)`);
        reste = reste.slice(k);
      }
    }
    await browser.close();
  }
  fs.writeFileSync(FILE, JSON.stringify(essai ? [] : file, null, 1));
  console.log(file.length ? `${file.length} image(s) prête(s)` : "Aucun nouveau record Maîtres.");
}

function publier() {
  const fait = new Set(lireJson(ETAT, []));
  let echecs = 0;
  for (const s of lireJson(FILE, [])) {
    try {
      execFileSync("node", ["publish-image.mjs"], { stdio: "inherit", env: { ...process.env, STORY: s.file, POST: "", FACEBOOK: "non", STORY_TAGS: "", ESSAI: "non" } });
      s.cles.forEach(k => fait.add(k));
      fs.writeFileSync(ETAT, JSON.stringify([...fait], null, 1));
    } catch { echecs++; }
  }
  process.exit(echecs ? 1 : 0);
}

if (process.argv[2] === "publier") publier(); else await prepare();
