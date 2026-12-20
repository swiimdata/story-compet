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
  const f = FL(raw.replace(MK, "$3 §$2§ ")), C2 = chunks(f), FN = names.map(n => nz(n.split(" (")[0])), U = {};
  const G0 = "(?:\\W|§\\d+§)", T1 = "(\\d\\d:\\d\\d\\.\\d\\d)", RK = "(\\d+)\\W{0,3}(?:ERE|ER|E)", EVI = "(\\d+) (NAGE LIBRE|DOS|BRASSE|PAPILLON|4 NAGES) (DAMES|MESSIEURS)\\W+[A-Z]+(?: [A-Z])?", EVR = "(\\d+)X(\\d+) (NAGE LIBRE|4 NAGES) (DAMES|MESSIEURS|MIXTES?)\\W+[A-Z]+(?: [A-Z])?", REL = "(?:\\d+\\W{0,3}(?:ERE|ER|E)\\W+RELAY\\w+" + G0 + "*)?", SS = "(DSQ|DNS|DNF|ABD|ABS|NP|DNC|DAB|FOR\\w*)\\b";
  const RI = new RegExp(RK + "\\W+" + EVI + G0 + "*" + T1, "g"), RR = new RegExp(RK + "\\W+" + EVR + G0 + "+" + REL + T1, "g"), SI = new RegExp(EVI + G0 + "*" + SS, "g"), SR = new RegExp(EVR + G0 + "+" + REL + SS, "g");
  for (const c of C2) {
    const k = FN.indexOf(nz(c.n.split(" (")[0])); if (k < 0) continue; const b = names[k].split(" (")[0], x = nz(c.x);
    const ms = [...[...x.matchAll(RR)].map(m => ({ m, k: 1 })), ...[...x.matchAll(RI)].map(m => ({ m, k: 0 }))].sort((a, b) => a.m.index - b.m.index);
    ms.forEach((o, i) => {
      const m = o.m, end = m.index + m[0].length, nx = i + 1 < ms.length ? ms[i + 1].m.index : x.length, seg0 = x.slice(end, nx), pts = (seg0.match(/(\d{1,4}) ?PTS/) || [])[1] || "", tm = o.k ? m[6] : m[5];
      // Séries + finales : on garde le MEILLEUR temps de l'épreuve (avec la place et les points de cette course)
      const key = o.k ? b + "|" + m[2] + "x" + m[3] + " " + EN[m[4]] : b + "|" + m[2] + " " + EN[m[3]], v = tf(tm) + "|" + m[1] + "|" + pts;
      if (!U[key] || !/^\d/.test(U[key]) || sec(tf(tm)) < sec(U[key].split("|")[0])) U[key] = v;
    });
    // DSQ / forfait : seulement si aucun temps n'existe pour l'épreuve (une finale DSQ n'efface pas le temps des séries)
    for (const m of x.matchAll(SR)) { const key = b + "|" + m[1] + "x" + m[2] + " " + EN[m[3]]; if (!U[key]) U[key] = m[5].slice(0, 3) + "|-|"; }
    for (const m of x.matchAll(SI)) { const key = b + "|" + m[1] + " " + EN[m[2]]; if (!U[key]) U[key] = m[4].slice(0, 3) + "|-|"; }
  }
  return U;
};
