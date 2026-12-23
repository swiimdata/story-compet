// Fonctions reprises telles quelles de Suivi compét (suivicompe/index.html).
// Elles tournent dans le Chromium de Playwright (DOMParser, TreeWalker).
window.LFFN = (() => {
  const T = x => x.replace(/<(br|\/li|\/tr|\/p|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  const dec = s => { try { const t = document.createElement("textarea"); t.innerHTML = s; return t.value } catch (e) { return s } };
  const FL = t => dec(T(t.replace(/<head[\s\S]*?<\/head>/i, ""))).replace(/\s+/g, " ");
  const EV = { "Nage Libre": "NL", "Dos": "Dos", "Brasse": "Br", "Papillon": "Pap", "4 Nages": "4N" };
  const NM = /(?<![\wÀ-ÿ'\-])((?:[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ'\-]+ )+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'\-]*[a-zà-ÿ](?: [A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'\-]*[a-zà-ÿ])*) \((\d{4})\) [A-Z]{3}/g;
  function chunks(f) { const q = [...f.matchAll(NM)]; return q.map((m, i) => ({ n: m[1] + " (" + m[2] + ")", x: f.slice(m.index + m[0].length, i + 1 < q.length ? q[i + 1].index : f.length) })) }

  function parseStart(raw) {
    const f = FL(raw), s = [], e = [], d = {};
    const t = raw.match(/<title>(.*?)<\/title>/i), cl = f.match(/([A-ZÀ-Ý][A-ZÀ-Ý' \-]+?) Code de la structure/);
    const RE = /(\d+x)?(\d+) (Nage Libre|Dos|Brasse|Papillon|4 Nages) (Dames|Messieurs|Mixtes?)(?: \[(\d+)[^\]]*\])? s[ée]rie (\d+) couloir (\d+) (\d\d:\d\d\.\d\d|AT)(?: Absence de temps)? (\w+) (\d+) \S+ (\d+)h(\d+)/g;
    chunks(f).forEach((c, i) => {
      s.push({ n: c.n, f: 0 }); for (const m of c.x.matchAll(RE)) {
        s[i].f = m[4] == "Dames"; const ev = (m[1] || "") + m[2] + " " + EV[m[3]]; d[+m[10]] = m[9].slice(0, 3) + " " + (+m[10]);
        e.push({ d: +m[10], h: +m[11] * 100 + +m[12], ev, sx: m[4].replace(/^Mixte$/, "Mixtes"), r: m[5], se: m[6], la: m[7], t: m[8], i })
      }
    });
    const po = f.match(/ - (25|50) ?m\b/i), yr = f.match(/(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre) (20\d\d)/i);
    return { s, e, d, ti: t ? t[1].replace(/^liveffn\.com - /i, "") : "", cl: cl ? cl[1] : "", po: po ? po[1] : "", yr: yr ? +yr[1] : 0 }
  }

  function parseListe(raw) {
    const doc = new DOMParser().parseFromString(raw, "text/html"), out = [], seen = {}, HD = /^(National|Régional|Départemental|Liveffn récemment terminés)$/i; let sec = "";
    const tw = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (n.nodeType == 3) { const t = n.textContent.trim(); if (HD.test(t)) sec = t; continue }
      if (n.tagName != "A") continue; const m = (n.getAttribute("href") || "").match(/competition=(\d+)/); if (!m || seen[m[1]]) continue; seen[m[1]] = 1;
      let b = n; while (b.parentElement && b.parentElement != doc.body) { const ids = new Set([...b.parentElement.querySelectorAll('a[href*="competition="]')].map(a => (a.getAttribute("href").match(/competition=(\d+)/) || [])[1])); if (ids.size > 1) break; b = b.parentElement }
      const tx = []; const w2 = doc.createTreeWalker(b, NodeFilter.SHOW_TEXT); for (let t = w2.nextNode(); t; t = w2.nextNode()) { const v = t.textContent.replace(/\s+/g, " ").trim(); if (v) tx.push(v) } const all = tx.join(" "), dt = all.match(/\d\d\/\d\d\/\d{4}/g) || [];
      const ti = (n.textContent.trim() || tx.find(v => v.length > 6 && !/\d\d\/\d\d\/\d{4}|Bassin|engagements/i.test(v)) || "").replace(/\s+/g, " "), city = tx.find(v => /^[A-ZÀ-Ý][A-ZÀ-Ý' \-()]{2,}$/.test(v) && !HD.test(v)) || "";
      const lv = (all.match(/\b(National|Régional|Départemental)\b/) || [])[1] || (/terminés/i.test(sec) ? "" : sec); out.push({ id: m[1], ti, city, lv, d1: dt[0] || "", d2: dt[1] || dt[0] || "", po: (all.match(/Bassin de (25|50)/i) || [])[1] || "", fin: /terminés/i.test(sec) })
    } return out
  }
  return { parseStart, parseListe };
})();

// ---- Résultats (repris de scan2 de Suivi compét) ----
window.LFFN.parseResults = (raw, names) => {
  const T = x => x.replace(/<(br|\/li|\/tr|\/p|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  const dec = s => { const t = document.createElement("textarea"); t.innerHTML = s; return t.value };
  const FL = t => dec(T(t.replace(/<head[\s\S]*?<\/head>/i, ""))).replace(/\s+/g, " ");
  const nz = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const tf = t => t.replace(/^00:/, "").replace(/^0(\d):/, "$1:");
  const sec = t => t.split(":").reduce((a, v) => a * 60 + parseFloat(v), 0);
  const EN = { "NAGE LIBRE": "NL", "DOS": "Dos", "BRASSE": "Br", "PAPILLON": "Pap", "4 NAGES": "4N" };
  const NM = /(?<![\wÀ-ÿ'\-])((?:[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ'\-]+ )+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'\-]*[a-zà-ÿ](?: [A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'\-]*[a-zà-ÿ])*) \((\d{4})\) [A-Z]{3}/g;
  const chunks = f => { const q = [...f.matchAll(NM)]; return q.map((m, i) => ({ n: m[1] + " (" + m[2] + ")", x: f.slice(m.index + m[0].length, i + 1 < q.length ? q[i + 1].index : f.length) })) };
  const MK = /(<a\s[^>]*epreuve=(\d+)[^>]*>)([^<]*)(<\/a>)/gi;
  const f = FL(raw.replace(MK, "$3 §$2§ ")), C2 = chunks(f), FN = names.map(n => nz(n.split(" (")[0])), U = {}, W = {}, FIN = {};
  const G0 = "(?:\\W|§\\d+§)", T1 = "(\\d\\d:\\d\\d\\.\\d\\d)", RK = "(\\d+)\\W{0,3}(?:ERE|ER|E)", EVI = "(\\d+) (NAGE LIBRE|DOS|BRASSE|PAPILLON|4 NAGES) (DAMES|MESSIEURS)(?:\\W+§\\d+§)?\\W+(?:1/2 )?[A-Z]+(?: [A-Z])?", EVR = "(\\d+)X(\\d+) (NAGE LIBRE|4 NAGES) (DAMES|MESSIEURS|MIXTES?)(?:\\W+§\\d+§)?\\W+(?:1/2 )?[A-Z]+(?: [A-Z])?", REL = "(?:\\d+\\W{0,3}(?:ERE|ER|E)\\W+RELAY\\w+" + G0 + "*)?", SS = "(DSQ|DNS|DNF|ABD|ABS|NP|DNC|DAB|FOR\\w*)\\b";
  const RI = new RegExp(RK + "\\W+" + EVI + G0 + "*" + T1, "g"), RR = new RegExp(RK + "\\W+" + EVR + G0 + "+" + REL + T1, "g"), SI = new RegExp(EVI + G0 + "*" + SS, "g"), SR = new RegExp(EVR + G0 + "+" + REL + SS, "g");
  for (const c of C2) {
    const k = FN.indexOf(nz(c.n.split(" (")[0])); if (k < 0) continue; const b = names[k].split(" (")[0], x = nz(c.x);
    const ms = [...[...x.matchAll(RR)].map(m => ({ m, k: 1 })), ...[...x.matchAll(RI)].map(m => ({ m, k: 0 }))].sort((a, b) => a.m.index - b.m.index);
    ms.forEach((o, i) => {
      const m = o.m, end = m.index + m[0].length, nx = i + 1 < ms.length ? ms[i + 1].m.index : x.length, seg0 = x.slice(end, nx), pts = (seg0.match(/(\d{1,4}) ?PTS/) || [])[1] || "", tm = o.k ? m[6] : m[5];
      // Séries + finales : MEILLEUR temps de l'épreuve ; la place ne compte (podium) que pour la finale A,
      // ou pour les séries si l'épreuve n'a pas de finale (règle de Vincent : la finale A prime sur les finales B/C)
      const key = o.k ? b + "|" + m[2] + "x" + m[3] + " " + EN[m[4]] : b + "|" + m[2] + " " + EN[m[3]], fin = (m[0].match(/FINALE ([A-Z])\b/) || [])[1] || "", ep = (m[0].match(/§(\d+)§/) || [])[1] || "";
      (W[key] ||= []).push({ t: tf(tm), rk: m[1], pts, fin, ep, demi: /1\/2 FINALE/.test(m[0]) });
    });
    for (const key in W) {
      // Meilleur temps (séries ou finales). La place : séries s'il n'y a pas de finale ; sinon calculée dans results.mjs
      // (podium par catégorie : finale A puis finale B/C, règle de Vincent) — on garde les places de chaque finale.
      const L = W[key], best = L.reduce((a, c) => sec(c.t) < sec(a.t) ? c : a), F = L.filter(c => c.fin);
      U[key] = best.t + "|" + (F.length || L.some(c => c.demi) ? "-" : (L.find(c => !c.fin) || best).rk) + "|" + best.pts;
      // (une place en 1/2 finale n'est jamais un podium)
      if (F.length) FIN[key] = { ep: (L.find(c => c.ep) || {}).ep || "", f: Object.fromEntries(F.map(c => [c.fin, +c.rk])) };
    }
    for (const k in W) delete W[k];
    // DSQ / forfait : seulement si aucun temps n'existe pour l'épreuve (une finale DSQ n'efface pas le temps des séries)
    for (const m of x.matchAll(SR)) { const key = b + "|" + m[1] + "x" + m[2] + " " + EN[m[3]]; if (!U[key]) U[key] = m[5].slice(0, 3) + "|-|"; }
    for (const m of x.matchAll(SI)) { const key = b + "|" + m[1] + " " + EN[m[2]]; if (!U[key]) U[key] = m[4].slice(0, 3) + "|-|"; }
  }
  if (Object.keys(FIN).length) U["§fin"] = FIN;
  return U;
};

// Page résultats d'UNE épreuve -> { best: [{ n, y, tier, rk }] } : meilleur niveau atteint par chaque nageur.
// Niveaux (comme Suivi nageur) : finale A = 0, B = 1, C = 2…, barrage = 50, 1/2 finale = 60, séries = 100.
window.LFFN.parsePhases = raw => {
  const T = x => x.replace(/<(br|\/li|\/tr|\/p|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  const dec = s => { const t = document.createElement("textarea"); t.innerHTML = s; return t.value };
  const f = dec(T(raw.replace(/<head[\s\S]*?<\/head>/i, ""))).replace(/\s+/g, " ");
  const nz = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
  const best = {}, H = [...f.matchAll(/(?:Dames|Messieurs|Mixtes?)\s*-\s*(?:(Finale) ([A-Z])\b|(1\/2 Finales?)|(Barrages?)|S[ée]ries)/gi)];
  H.forEach((h, i) => {
    const seg = f.slice(h.index + h[0].length, i + 1 < H.length ? H[i + 1].index : f.length);
    const tier = h[1] ? h[2].toUpperCase().charCodeAt(0) - 65 : h[3] ? 60 : h[4] ? 50 : 100;
    for (const m of seg.matchAll(/(?:^|\s)(\d{1,3})\.?\s+((?:[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ'\-]+ )+[^\s\d][^\d]*?)\s+((?:19|20)\d\d)\s+[A-Z]{3}\s/g)) {
      const o = { n: nz(m[2]), y: +m[3], tier, rk: +m[1] }, k = o.n + "|" + o.y;
      if (!best[k] || tier < best[k].tier) best[k] = o;
    }
  });
  return { best: Object.values(best) };
};


// ===== MPP FFN (comme l'appli suivi-compe) =====
// Identifiants FFN (iuf) des nageurs, lus dans la start list d'une épreuve : { "NOM PRENOM|2011": 1234567 }
window.LFFN.parseIUF = raw => {
  const nz = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase(), o = {};
  for (const m of raw.matchAll(/iuf=(\d+)[^>]*>([^<]+)<b>[\s\S]*?<td>(\d{4})<\/td>/g)) o[nz(m[2].trim()) + "|" + m[3]] = +m[1];
  return o;
};
// Fiche FFN d'un nageur (extranat nat_recherche) -> meilleures perfs par bassin et épreuve, SANS la compétition C
// { "25": { "100 NL": ["1:02.34", idCompet] }, "50": {...} }
window.LFFN.parseMPP = (html, id, C) => {
  const T = x => x.replace(/<(br|\/li|\/tr|\/p|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  const dec = s => { try { const t = document.createElement("textarea"); t.innerHTML = s; return t.value } catch (e) { return s } };
  const nz = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase(), sc = t => t.split(":").reduce((a, x) => a * 60 + +x, 0);
  const EVF = { "NAGE LIBRE": "NL", "NL": "NL", "DOS": "Dos", "BRASSE": "Br", "BRA": "Br", "PAPILLON": "Pap", "PAP": "Pap", "4 NAGES": "4N", "4N": "4N", "4 N": "4N" };
  const EVRX = /\b(\d{2,4}) ?(NAGE LIBRE|NL|DOS|BRASSE|BRA|PAPILLON|PAP|4 NAGES|4 ?N)\.?(?=[\s\]§]|$)/g, TMX = /\d\d:\d\d\.\d\d/, SPX = /(\d{2,4}) M ?: ?(\d\d:\d\d\.\d\d) ?\((\d\d:\d\d\.\d\d)\)( ?\[\d\d:\d\d\.\d\d\])?/g;
  const h1 = html.replace(/<a\s[^>]*idcpt=(\d+)[^>]*>/gi, " §CP$1§ ").replace(/\s(?:title|data-[\w-]+|data-content|onmouseover)="([^"]*)"/gi, (m, v) => ">" + v.replace(/</g, "&lt;") + "<x ");
  const x = nz(dec(T(dec(T(h1)))).replace(/\s+/g, " "));
  if (!new RegExp("\\[" + id + "\\]").test(x)) return null;
  const o = {}, parts = x.split(/BASSIN\s*:\s*(25|50)/);
  for (let i = 1; i < parts.length; i += 2) {
    const pool = parts[i], sec = parts[i + 1], ms = [...sec.matchAll(EVRX)], q = o[pool] = o[pool] || {};
    ms.forEach((m, j) => {
      const ev = EVF[m[2].replace(/^4 ?N$/, "4N")]; if (!ev) return;
      const k = m[1] + " " + ev, a = m.index + m[0].length, seg = sec.slice(a, j + 1 < ms.length ? ms[j + 1].index : a + 600), bef = sec.slice(j ? ms[j - 1].index + ms[j - 1][0].length : Math.max(0, m.index - 600), m.index);
      const tm = (seg.replace(SPX, " ").match(TMX) || [])[0]; if (!tm) return;
      const cps = [...bef.matchAll(/§CP(\d+)§/g)], cpB = cps.length ? cps[cps.length - 1][1] : "", cpA = (seg.match(/§CP(\d+)§/) || [])[1] || "", cp = cpA || cpB;
      if (cp == C) return;   // la compétition en cours ne compte pas
      const t = tm.replace(/^00:/, "").replace(/^0(\d):/, "$1:");
      if (!q[k] || sc(t) < sc(q[k][0])) q[k] = [t, cp];
    });
  }
  return o;
};

// Historique FFN complet d'un nageur (extranat idopt=prf, comme Suivi nageur) -> meilleures perfs AVANT la compétition.
// La page MPP ne montre que le meilleur temps actuel : dès que la FFN y publie la compétition, l'ancien record disparaît.
// avant = "AAAAMMJJ" (1er jour de la compétition) ; même format de retour que parseMPP, null si la fiche est illisible.
window.LFFN.parsePerfs = (html, id, C, avant) => {
  const T = x => x.replace(/<(br|\/li|\/tr|\/p|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  const dec = s => { const t = document.createElement("textarea"); t.innerHTML = s; return t.value };
  const nz = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase(), sc = t => t.split(":").reduce((a, x) => a * 60 + +x, 0);
  const EVF = { "NAGE LIBRE": "NL", "NL": "NL", "DOS": "Dos", "BRASSE": "Br", "BRA": "Br", "PAPILLON": "Pap", "PAP": "Pap", "4 NAGES": "4N", "4N": "4N", "4 N": "4N" };
  const EVRX = /\b(\d{2,4}) ?(NAGE LIBRE|NL|DOS|BRASSE|BRA|PAPILLON|PAP|4 NAGES|4 ?N)\.?(?=[\s\]§/]|$)/g, SPX = /(\d{2,4}) M ?: ?(\d\d:\d\d\.\d\d) ?\((\d\d:\d\d\.\d\d)\)( ?\[\d\d:\d\d\.\d\d\])?/g;
  const h1 = html.replace(/<a\s[^>]*idcpt=(\d+)[^>]*>/gi, " §CP$1§ ").replace(/\s(?:title|data-[\w-]+|data-content|onmouseover)="([^"]*)"/gi, (m, v) => ">" + v.replace(/</g, "&lt;") + "<x ");
  const x = nz(dec(T(dec(T(h1)))).replace(/\s+/g, " "));
  if (!x.includes("[" + id + "]")) return null;
  const o = {}, parts = x.split(/BASSIN\s*:\s*(25|50)/);
  for (let i = 1; i < parts.length; i += 2) {
    const q = o[parts[i]] = o[parts[i]] || {}, sec = parts[i + 1], ms = [...sec.matchAll(EVRX)];
    ms.forEach((m, j) => {
      const a = m.index + m[0].length, rest = sec.slice(a, j + 1 < ms.length ? ms[j + 1].index : a + 600).replace(SPX, " ");
      const tm = (rest.match(/\d\d:\d\d\.\d\d/) || [])[0], dt = rest.match(/(\d\d)\/(\d\d)\/(\d{4})/); if (!tm || !dt) return;
      const cp = (rest.slice(dt.index).match(/§CP(\d+)§/) || [])[1] || "";
      if (cp == C || (avant && dt[3] + dt[2] + dt[1] >= avant)) return;
      const k = m[1] + " " + EVF[m[2].replace(/^4 ?N$/, "4N")], t = tm.replace(/^00:/, "").replace(/^0(\d):/, "$1:");
      if (!q[k] || sc(t) < sc(q[k][0])) q[k] = [t, cp];
    });
  }
  return parts.length > 1 ? o : null;
};
