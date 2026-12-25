// Fin de compétition : résultats du club sur LiveFFN -> carrousel + story (podiums, records perso, records du club).
// Usage : node results.mjs [--demo]   -> images dans out/res-*.jpg + out/res-latest.json
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { shoot } from "./lib/render.mjs";
import { postHtml, storyHtml } from "./lib/render-results.mjs";
import { CATS, enClair, parseZones, recordsFFN } from "./lib/records.mjs";

const CLUB = process.env.CLUB || "2323";
const BACK = +(process.env.RES_DAYS || 4);   // compétitions terminées depuis au plus N jours
const DEMO = process.argv.includes("--demo");
const TEST = process.env.RES_TEST === "1";   // essai : inclut les compétitions en cours et ignore le contrôle "terminé"
const OUT = "out", LFFN = "https://www.liveffn.com/cgi-bin/";
const STATE = path.join(OUT, "state.json");
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { done: {} };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const RC = JSON.parse(fs.readFileSync("lib/records-club.json", "utf8"));
const AGS = ["9", "10", "11", "12", "13", "14", "15", "16", "17", "TC"];
const sc = t => t.split(":").reduce((a, x) => a * 60 + +x, 0);
const key = d => d ? d.split("/").reverse().join("") : "";
const words = t => new Set(t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(w => w.length > 2 && !/^(rempla|categ|open|competition|des|les|du)/.test(w)));
const closest = (sat, mains) => { const w = words(sat); let best = null, sc = 0; for (const m of mains) { const n = [...words(m.ti || m.c.ti)].filter(x => w.has(x)).length; if (n > sc) { sc = n; best = m; } } return best || (mains.length === 1 ? mains[0] : null); };
const ymd = t => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
fs.mkdirSync(OUT, { recursive: true });

async function get(url) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (story-compet Lorient Natation)" }, signal: AbortSignal.timeout(30000) });   // 30 s max par page
      if (!r.ok) throw new Error("HTTP " + r.status);
      const buf = Buffer.from(await r.arrayBuffer()), ct = r.headers.get("content-type") || "";
      const latin = /8859-1|latin/i.test(ct) || (!/utf-8/i.test(ct) && /charset=(iso-8859-1|windows-1252)/i.test(buf.toString("latin1", 0, 2000)));
      return new TextDecoder(latin ? "windows-1252" : "utf-8").decode(buf);
    } catch (e) { if (k === 2) throw e; await new Promise(r => setTimeout(r, 2000)); }
  }
}

// Tableau du club déjà à jour (bilan refait après coup) : le record y figure avec le nom du nageur, ce temps et le mois de la compétition
const mots = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim().split(/\s+/);
const dejaNote = ([rt, rn, rd], b, t, comp) => {
  const m = d => (d || "").split("/").slice(1).join("/"), x = mots(rn || ""), y = mots(b);
  return sc(rt) === sc(t) && [m(comp.d1), m(comp.d2)].includes(rd) && x.at(-1) === y.at(-1) && x[0].slice(0, 5) === y[0].slice(0, 5);   // le tableau abrège certains noms
};

// Analyse : start list (nageurs, temps d'engagement) + résultats -> podiums, MPP, records club
export function analyse(p, R, comp) {
  const ind = p.e.filter(e => !/x/.test(e.ev)), podiums = [], mpp = [], records = [], relays = {};
  let done = 0;
  for (const e of ind) {
    const s = p.s[e.i], b = s.n.split(" (")[0], v = R[b + "|" + e.ev];
    if (!v) continue; done++;
    const [t, rk] = v.split("|");
    if (!/^\d/.test(t)) continue;
    if (/^[123]$/.test(rk)) podiums.push({ n: s.n, f: !!s.f, ev: e.ev, t, rk: +rk });
    // Record perso (comme suivi-compe) : comparé à la MPP officielle FFN du même bassin (hors cette compétition).
    // Pas de MPP dans ce bassin : temps d'engagement s'il existe, sinon MPP de l'autre bassin ; aucune MPP nulle part = première.
    const pool = comp.po || p.po, M = (p.mppFFN || {})[s.n];
    if (M) {
      const same = (M[pool] || {})[e.ev], other = (M[pool === "50" ? "25" : "50"] || {})[e.ev];
      const ref = same ? same[0] : e.t !== "AT" ? e.t : other ? other[0] : null;
      if (!ref) mpp.push({ n: s.n, f: !!s.f, ev: e.ev, t, gain: null, first: true });
      else if (sc(t) < sc(ref)) mpp.push({ n: s.n, f: !!s.f, ev: e.ev, t, gain: sc(ref) - sc(t) });
    } else if (e.t !== "AT" && sc(t) < sc(e.t)) mpp.push({ n: s.n, f: !!s.f, ev: e.ev, t, gain: sc(e.t) - sc(t) });   // fiche FFN illisible : engagement seulement, jamais « première »
    // Records battus, dans l'ordre Club, Dép, Rég. Un âge peut battre sa catégorie et toutes celles au-dessus.
    const y = (s.n.match(/\((\d{4})\)/) || [])[1], a = y ? (p.yr || new Date().getFullYear()) - y : 99, niv = [];
    const rc = pool && CLUB === "2323" ? RC[(s.f ? "F" : "M") + pool + "|" + e.ev] : null;
    if (rc) {
      const st = a <= 9 ? 0 : a >= 18 ? 9 : a - 9;
      const hit = AGS.slice(st).filter(g => rc[g] && (sc(t) < sc(rc[g][0]) || dejaNote(rc[g], b, t, comp)));   // case « à établir » : pas de record annoncé, comme Suivi compét
      if (hit.length) niv.push({ l: "C", c: hit });
    }
    for (const l of ["D", "R"]) {
      const c = CATS.filter(z => { const o = ((p.recFFN || {})[l] || {})[z], x = o && o[(s.f ? "F" : "M") + e.ev]; return x && (z === "TC" || +z >= a) && sc(t) < sc(x); });
      if (c.length) niv.push({ l, c });
    }
    if (niv.length) records.push({ n: s.n, f: !!s.f, ev: e.ev, t, niv });
  }
  // Même record battu par deux nageurs du club : seul le plus rapide est annoncé
  const plusRapide = (r, l, c) => records.some(o => o !== r && o.f === r.f && o.ev === r.ev && sc(o.t) < sc(r.t) && o.niv.some(x => x.l === l && x.c.includes(c)));
  const reste = records.map(r => ({ ...r, niv: r.niv.map(x => ({ l: x.l, c: x.c.filter(c => !plusRapide(r, x.l, c)) })).filter(x => x.c.length) })).filter(r => r.niv.length);
  // Le plus haut niveau d'abord (Rég, Dép, Club)
  const haut = r => "RDC".indexOf(r.niv[r.niv.length - 1].l);
  records.splice(0, records.length, ...reste.sort((x, y) => haut(x) - haut(y)));
  // Relais : un podium par équipe (même épreuve, même place, même temps)
  for (const k in R) {
    const [b, ev] = k.split("|"); if (!/x/.test(ev)) continue;
    const [t, rk] = R[k].split("|"); if (!/^[123]$/.test(rk) || !/^\d/.test(t)) continue;
    const id = ev + "|" + rk + "|" + t, n = (p.s.find(s => s.n.startsWith(b + " (")) || { n: b }).n;
    (relays[id] = relays[id] || { relay: 1, ev, t, rk: +rk, names: [] }).names.push(n);
  }
  podiums.push(...Object.values(relays));
  // Masters : classements par tranche d'âge -> pas de rubrique podiums (choix de Vincent)
  if (/master/i.test(comp.ti || "")) podiums.length = 0;
  podiums.sort((a, b) => a.rk - b.rk || a.ev.localeCompare(b.ev));
  mpp.sort((a, b) => (b.gain || 0) / sc(b.t) - (a.gain || 0) / sc(a.t));
  const noms = [...new Set(ind.map(e => p.s[e.i].n))];
  return { podiums, mpp, records, noms, swimmers: new Set(ind.map(e => e.i)).size, races: ind.length, done, total: ind.length };
}

// Podiums des nageurs du club présents en finale (règle de Vincent) :
//  - moins de 18 ans : classement dans la catégorie d'âge (11 et moins, 12-13, 14-15, 16-17, comme Suivi nageur),
//    d'abord par niveau atteint (finale A > B > C > séries), puis par place ;
//  - 18 ans et plus : place en finale A.
const EPN = { NL: { 50: 1, 100: 2, 200: 3, 400: 4, 800: 5, 1500: 6 }, Dos: { 50: 11, 100: 12, 200: 13 }, Br: { 50: 21, 100: 22, 200: 23 }, Pap: { 50: 31, 100: 32, 200: 33 }, "4N": { 100: 40, 200: 41, 400: 42 } };
const catAge = a => a <= 11 ? "11 et moins" : a <= 13 ? "12-13" : a <= 15 ? "14-15" : a <= 17 ? "16-17" : "18 et plus";
async function podiumsFinales(c, p, R) {
  const FIN = R["§fin"] || {}; delete R["§fin"]; if (!Object.keys(FIN).length) return;   // personne du club en finale : places inchangées
  const yr = p.yr || new Date().getFullYear(), pages = {};
  const nz = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
  for (const key in FIN) {
    const [b, ev] = key.split("|"), s = p.s.find(x => x.n.startsWith(b + " (")), [t, , pts] = R[key].split("|");
    if (!s || /x/.test(ev) || !/^\d/.test(t)) continue;
    const y = +(s.n.match(/\((\d{4})\)/) || [])[1], [d, nage] = ev.split(" "), ep = FIN[key].ep || ((EPN[nage] || {})[d] + (s.f ? 0 : 50));
    let F = null;
    try { F = pages[ep] ||= await parser.evaluate(r => LFFN.parsePhases(r), await get(LFFN + `resultats.php?competition=${c.id}&langue=fra&go=epreuve&epreuve=${ep}`)); } catch (e) { log(`  finales ${ev} illisibles : ${e.message}`); }
    const me = F && F.best.find(x => x.n === nz(b) && x.y === y), cat = catAge(yr - y);
    const rk = yr - y >= 18 ? FIN[key].f.A || 0 : me ? 1 + F.best.filter(x => x !== me && catAge(yr - x.y) === cat && (x.tier < me.tier || (x.tier === me.tier && x.rk < me.rk))).length : 0;
    R[key] = t + "|" + (rk || "-") + "|" + pts;   // classement illisible : pas de podium annoncé
    log(`  ${ev} : finale(s) ${Object.entries(FIN[key].f).map(([k, v]) => k + v).join(" ")}, catégorie ${cat} → place retenue ${rk || "-"}`);
  }
}

// MPP officielles FFN de chaque nageur (fiche extranat, hors compétition en cours) — même source que l'appli suivi-compe
const EPC = { NL: { 50: 1, 100: 2, 200: 3, 400: 4, 800: 5, 1500: 6 }, Dos: { 50: 11, 100: 12, 200: 13 }, Br: { 50: 21, 100: 22, 200: 23 }, Pap: { 50: 31, 100: 32, 200: 33 }, "4N": { 100: 40, 200: 41, 400: 42 } };
async function mppFFN(c, p) {
  const nzk = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const iuf = {}, eps = new Set();
  for (const e of p.e) { if (/x/.test(e.ev)) continue; const [d, n] = e.ev.split(" "), b = (EPC[n] || {})[d]; if (b) eps.add(b + (p.s[e.i].f ? 0 : 50)); }
  for (const ep of eps) { try { Object.assign(iuf, await parser.evaluate(r => LFFN.parseIUF(r), await get(LFFN + `startlist.php?competition=${c.id}&langue=fra&go=epreuve&epreuve=${ep}`))); } catch (e) {} }
  const out = {}; let ok = 0;
  for (const s of p.s) {
    const m = s.n.match(/^(.+?) \((\d{4})\)/), id = m && iuf[nzk(m[1]) + "|" + m[2]]; if (!id) continue;
    try {
      const U = `https://ffn.extranat.fr/webffn/nat_recherche.php?idact=nat&idrch_id=${id}`;
      // Historique complet (une page par bassin), arrêté à la veille de la compétition ; page MPP en secours
      let o = null;
      try {
        const [a, b] = await Promise.all(["25", "50"].map(async q => parser.evaluate(([h, i, cc, d]) => LFFN.parsePerfs(h, i, cc, d), [await get(`${U}&idopt=prf&idbas=${q}`), id, c.id, key(c.d1)])));
        if (a && b) { o = a; for (const q in b) for (const ev in b[q]) { const z = (o[q] ||= {})[ev]; if (!z || sc(b[q][ev][0]) < sc(z[0])) o[q][ev] = b[q][ev]; } }
      } catch (e) { log(`  historique FFN illisible pour ${id} : ${e.message}`); }
      if (!o) o = await parser.evaluate(([h, i, cc]) => LFFN.parseMPP(h, i, cc), [await get(`${U}&idbas=25`), id, c.id]);
      if (o) { out[s.n] = o; ok++; }
    } catch (e) {}
  }
  log(`  MPP FFN lues pour ${ok}/${p.s.length} nageurs`);
  return out;
}

const browser = await chromium.launch();
const parser = await browser.newPage();
await parser.setContent("<html><body></body></html>");
await parser.addScriptTag({ path: "lib/liveffn-browser.js" });

const ready = [];
if (DEMO) {
  const c = { id: "demo", ti: "4ème Meeting des 3 Rivières", city: "QUIMPERLÉ", d1: "12/12/2026", d2: "13/12/2026", po: "25" };
  const r = { podiums: [{ n: "LE GOFF Anne-Sophie (2011)", ev: "100 Dos", t: "1:12.45", rk: 1 }, { n: "MARTIN Lucas (2012)", ev: "200 4N", t: "2:34.10", rk: 2 },
    { relay: 1, ev: "4x50 NL", t: "1:58.32", rk: 3, names: ["LE GOFF Anne-Sophie (2011)", "DUPONT Chloé (2013)", "TANGUY Léna (2012)", "GUILLOU Manon (2010)"] }],
    mpp: [{ n: "KERVELLA Yann (2009)", ev: "50 NL", t: "25.87", gain: 0.64 }, { n: "LE BIHAN Maël (2010)", ev: "100 Br", t: "1:15.02", gain: 1.9 },
      ...["DUPONT Chloé (2013)", "DUPONT Chloé (2013)", "TANGUY Léna (2012)", "MORVAN-HODICQ Emma (2012)", "GUILLOU Manon (2010)", "PRIGENT Tom (2013)", "PRIGENT Tom (2013)", "PRIGENT Tom (2013)", "RIOU Théo (2009)", "QUÉRÉ Lou (2011)", "LE CORRE Inès (2012)", "MARTIN Lucas (2012)"].map(n => ({ n, ev: "100 NL", t: "1:10.00", gain: 0.5 }))],
    records: [{ n: "LE GOFF Anne-Sophie (2011)", ev: "100 Dos", t: "1:12.45", niv: [{ l: "C", c: ["15", "16"] }, { l: "D", c: ["15"] }] }], noms: ["KERVELLA Yann (2009)", "LE BIHAN Maël (2010)", "DUPONT Chloé (2013)", "MARTIN Lucas (2012)", "PRIGENT Tom (2013)", "LE GOFF Anne-Sophie (2011)", "COLIN Nathan (2012)", "JAFFRÉ Zoé (2010)", "MORVAN Hugo (2011)", "LE BRIS Jade (2013)"], swimmers: 16, races: 48, done: 48, total: 48 };
  ready.push({ c, r });
} else {
  const today = ymd(Date.now()), from = ymd(Date.now() - BACK * 864e5), yest = ymd(Date.now() - 864e5);
  const liste = await parser.evaluate(raw => LFFN.parseListe(raw), await get(LFFN + "liste_live.php"));
  const cands = liste.filter(c => c.d2 && (TEST ? key(c.d1) <= today : key(c.d2) <= today) && key(c.d2) >= from && (!state.done["res-" + c.id] || (process.env.FORCE_IDS || "").split(",").includes(c.id)));
  log(`${cands.length} compétitions terminées ou du jour à vérifier`);
  const all = [];
  for (const c of cands) {
    try {
      const q = `competition=${c.id}&langue=fra&go=detail&action=structure&structure=${CLUB}`;
      const p = await parser.evaluate(r => LFFN.parseStart(r), await get(LFFN + "startlist.php?" + q));
      if (!p.e.length) continue;
      const rawRes = await get(LFFN + "resultats.php?" + q);
      if (TEST) { const txt = rawRes.replace(/<head[\s\S]*?<\/head>/i, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); const i = Math.max(0, txt.indexOf(p.s[0].n.split(" (")[0].split(" ")[0]) - 300); log("EXTRAIT", c.id, rawRes.length, txt.slice(i, i + 1500)); }
      const R = await parser.evaluate(([r, n]) => LFFN.parseResults(r, n), [rawRes, p.s.map(s => s.n)]);
      await podiumsFinales(c, p, R);
      p.mppFFN = await mppFFN(c, p);
      const ages = p.s.map(x => (p.yr || new Date().getFullYear()) - +((x.n.match(/\((\d{4})\)/) || [])[1] || 0)), pool = c.po || p.po;
      if (pool) p.recFFN = await recordsFFN({ get, zones: parseZones(rawRes), pool, d1: c.d1, ageMin: Math.min(...ages), log });
      const r = analyse(p, R, c);
      for (const x of r.records) log(`  record : ${x.n} ${x.ev} ${x.t} → ${enClair(x)}`);
      const pct = r.total ? r.done / r.total : 0;
      // Terminé = tous les résultats individuels du club sont en ligne (ou compét finie depuis la veille avec 80 % des résultats)
      const complete = TEST || pct >= 1 || (key(c.d2) <= yest && pct >= .8);
      log(`${complete ? "✔" : "…"} ${c.id} ${c.ti} : ${r.done}/${r.total} résultats, ${r.podiums.length} podiums, ${r.mpp.length} MPP, ${r.records.length} records`);
      all.push({ c: { ...c, po: c.po || p.po }, r, complete: complete && r.done > 0 });
    } catch (e) { log(`✖ ${c.id} ${e.message}`); }
  }
  // Compétitions « satellites » (remplaçants, catégorie C0…) fusionnées avec la compétition principale du même jour et du même lieu
  const SAT = /rempla[çc]ant|cat[ée]gorie\s*c0/i;
  for (const x of all.filter(x => SAT.test(x.c.ti))) {
    const main = closest(x.c.ti, all.filter(m => m !== x && !SAT.test(m.c.ti) && m.c.city === x.c.city && key(m.c.d1) <= key(x.c.d2) && key(x.c.d1) <= key(m.c.d2)));
    if (!main) continue;
    const a = main.r, b = x.r;
    a.podiums.push(...b.podiums); a.mpp.push(...b.mpp); a.records.push(...b.records);
    a.noms = [...new Set([...(a.noms || []), ...(b.noms || [])])]; a.swimmers = a.noms.length; a.races += b.races;
    main.c.merged = [...(main.c.merged || []), x.c.id]; x.mergedInto = main.c.id;
    log(`↳ ${x.c.ti} fusionnée dans ${main.c.ti} (+${b.noms.length} nageurs)`);
  }
  for (const x of all) if (x.complete && !x.mergedInto) ready.push({ c: x.c, r: x.r });
}

const list = [];
for (const { c, r } of ready) {
  const post = path.join(OUT, `res-${c.id}-post.jpg`);
  await shoot(browser, postHtml(c, r), post, 1080, 1350);
  const story = path.join(OUT, `res-${c.id}-story.jpg`);
  await shoot(browser, storyHtml(c, r), story, 1080, 1920);
  log(`Images : post + story pour ${c.ti}`);
  list.push({ id: c.id, merged: c.merged || [], nom: c.ti, ville: c.city, du: c.d1, au: c.d2, ...r, post, story });
}
await browser.close();
// Compétition demandée (refaire) qui n'est plus dans la liste LiveFFN : on garde son bilan déjà préparé, s'il existe
for (const id of (process.env.FORCE_IDS || "").split(",").filter(Boolean)) {
  if (list.some(x => x.id == id)) continue;
  const prev = (fs.existsSync(path.join(OUT, "res-latest.json")) ? JSON.parse(fs.readFileSync(path.join(OUT, "res-latest.json"), "utf8")) : []).find(x => x.id == id);
  if (prev) { list.push(prev); log(`${id} n'est plus sur LiveFFN : bilan déjà préparé réutilisé`); }
  else log(`${id} n'est plus sur LiveFFN et aucun bilan préparé : rien à refaire`);
}
fs.writeFileSync(path.join(OUT, "res-latest.json"), JSON.stringify(list, null, 2));
