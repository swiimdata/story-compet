// Texte de la publication de fin de compétition : un vrai texte rédigé à partir des résultats.
import { splitName } from "./render.mjs";
import { clubSeul, enClair } from "./records.mjs";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const NAGE = { NL: "nage libre", Dos: "dos", Br: "brasse", Pap: "papillon", "4N": "4 nages" };
const cap = w => w.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const full = n => { const x = splitName(n); return `${x.prenom} ${cap(x.nom)}`; };
const first = n => splitName(n).prenom;
const ev = e => { const m = e.match(/^(4x)?(\d+) (\S+)$/); return m ? `${m[1] ? "4×" : ""}${m[2]} ${NAGE[m[3]] || m[3]}` : e; };
const sec = g => g.toFixed(2).replace(".", ",") + " s";
const list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " et " + a[a.length - 1];
const plural = (n, s, p = s + "s") => `${n} ${n > 1 ? p : s}`;
const NUM = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
const nb = n => n <= 10 ? NUM[n] : String(n);
// Choix de formulation stable pour une compétition donnée (varie d'une compét à l'autre)
const pick = (seed, arr) => arr[[...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0) % arr.length];

function dates(d1, d2) {
  const p = s => s.split("/").map(Number), [j1, m1] = p(d1), [j2, m2] = p(d2 || d1);
  if (d1 === d2 || !d2) return `le ${j1} ${MOIS[m1 - 1]}`;
  return m1 === m2 ? `les ${j1} et ${j2} ${MOIS[m1 - 1]}` : `du ${j1} ${MOIS[m1 - 1]} au ${j2} ${MOIS[m2 - 1]}`;
}
const place = rk => rk === 1 ? "victoire" : rk === 2 ? "2e place" : "3e place";

export function captionResults(c, opt = {}) {
  const club = opt.club || process.env.CLUB_NOM || "Lorient Natation";
  const P = [];
  const lieu = c.ville ? cap(c.ville) : "";

  // Introduction
  P.push(`${pick(c.id, ["Retour sur", "C'est terminé pour", "Bilan du"])} ${c.nom}${lieu ? `, à ${lieu}` : ""} ${dates(c.du, c.au)}. `
    + `${cap(nb(c.swimmers))} nageur${c.swimmers > 1 ? "s" : ""} de ${club} ${c.swimmers > 1 ? "étaient" : "était"} engagé${c.swimmers > 1 ? "s" : ""}, pour ${plural(c.races, "course")} au total.`);

  // Podiums individuels, regroupés par nageur
  const ind = c.podiums.filter(p => !p.relay), rel = c.podiums.filter(p => p.relay);
  if (ind.length || rel.length) {
    const by = {};
    for (const p of ind) (by[p.n] = by[p.n] || []).push(p);
    const phrases = Object.entries(by).sort((a, b) => b[1].length - a[1].length || a[1][0].rk - b[1][0].rk).map(([n, ps]) => {
      if (ps.length === 1) { const p = ps[0]; return p.rk === 1 ? `${full(n)} remporte le ${ev(p.ev)} en ${p.t}` : `${full(n)} prend la ${place(p.rk)} du ${ev(p.ev)} en ${p.t}`; }
      return `${full(n)} monte ${nb(ps.length)} fois sur le podium (${list(ps.map(p => `${place(p.rk)} au ${ev(p.ev)} en ${p.t}`))})`;
    });
    for (const r of rel) phrases.push(`le relais ${ev(r.ev)} composé de ${list(r.names.map(first))} ${r.rk === 1 ? "s'impose" : `termine ${r.rk === 2 ? "deuxième" : "troisième"}`} en ${r.t}`);
    const total = c.podiums.length;
    P.push(`${pick(c.id + "p", ["Sur les podiums", "Côté podiums", "Au chapitre des médailles"])}, le club en compte ${nb(total)} : ${list(phrases)}.`);
  }

  // Records battus (club, départementaux, régionaux)
  if (c.records.length) {
    const r = c.records.map(x => `${full(x.n)} sur ${ev(x.ev)} en ${x.t} (record ${enClair(x)})`);
    P.push(c.records.length === 1 ? `Moment fort de la compétition : un nouveau record${clubSeul(c.records) ? " du club" : ""} pour ${r[0]}.`
      : `${cap(nb(c.records.length))} records${clubSeul(c.records) ? " du club" : ""} sont tombés : ${list(r)}.`);
  }

  // Records personnels
  if (c.mpp.length) {
    const by = {};
    for (const m of c.mpp) (by[m.n] = by[m.n] || []).push(m);
    const names = Object.keys(by);
    const best = [...c.mpp].filter(m => m.gain != null).sort((a, b) => b.gain - a.gain).filter((m, i, a) => a.findIndex(x => x.n === m.n) === i).slice(0, 3);
    let t = `${plural(c.mpp.length, "record personnel", "records personnels")} ${c.mpp.length > 1 ? "ont été battus" : "a été battu"} par ${plural(names.length, "nageur")}.`;
    const firsts = c.mpp.filter(m => m.gain == null).length;
    if (firsts) t += ` ${firsts > 1 ? `${firsts} d'entre eux sont des premières` : "L'un d'eux est une première"} : épreuve${firsts > 1 ? "s" : ""} jamais nagée${firsts > 1 ? "s" : ""} auparavant.`;
    if (best.length) t += ` Les plus grosses progressions : ${list(best.map(m => `${full(m.n)} sur ${ev(m.ev)} (${m.t}, −${sec(m.gain)})`))}.`;
    const others = names.filter(n => !best.some(b => b.n === n));
    if (others.length) t += ` ${others.length > 1 ? "Ont aussi amélioré leur meilleur temps" : "A aussi amélioré son meilleur temps"} : ${list(others.map(n => full(n) + (by[n].length > 1 ? ` (${by[n].length})` : "")))}.`;
    P.push(t);
  }

  if (!c.podiums.length && !c.records.length && !c.mpp.length)
    P.push("Pas de podium ni de record cette fois, mais une compétition utile pour continuer à progresser.");

  P.push(pick(c.id + "f", ["Bravo à tous les nageurs, et merci aux coachs et aux parents pour leur présence.",
    "Félicitations à l'ensemble des nageurs, et merci aux coachs, officiels et parents.",
    "Bravo à toute l'équipe, et merci à tous ceux qui ont accompagné les nageurs."]));
  P.push((process.env.SLOGAN || "GO LORIENT GO 🟣⚪") + (process.env.HASHTAGS ? "\n" + process.env.HASHTAGS : ""));
  return P.join("\n\n").slice(0, 2200);   // limite Instagram
}
