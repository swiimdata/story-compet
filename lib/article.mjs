// Article de presse de fin de compétition, dans le style des comptes-rendus de Vincent.
import { splitName } from "./render.mjs";
import { clubSeul, enClair, niveaux } from "./records.mjs";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const NAGE = { NL: "nage libre", Dos: "dos", Br: "brasse", Pap: "papillon", "4N": "quatre nages" };
const cap = w => w.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const full = n => { const x = splitName(n); return `${x.prenom} ${cap(x.nom)}`; };
const first = n => splitName(n).prenom;
const ev = e => { const m = e.match(/^(4x)?(\d+) (\S+)$/); return m ? (m[1] ? `relais 4 × ${m[2]} m ${NAGE[m[3]]}` : `${m[2]} m ${NAGE[m[3]] || m[3]}`) : e; };
const list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " et " + a[a.length - 1];
const NUM = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
const nb = n => n <= 10 ? NUM[n] : String(n);
const nbf = n => n === 1 ? "une" : nb(n);
const up1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const pick = (seed, arr) => arr[[...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0) % arr.length];
const e_ = f => f ? "e" : "";
function dates(d1, d2) {
  const p = s => s.split("/").map(Number), [j1, m1] = p(d1), [j2, m2] = p(d2 || d1);
  if (d1 === d2 || !d2) return `le ${j1} ${MOIS[m1 - 1]}`;
  return m1 === m2 ? `les ${j1} et ${j2} ${MOIS[m1 - 1]}` : `du ${j1} ${MOIS[m1 - 1]} au ${j2} ${MOIS[m2 - 1]}`;
}
const PLACE = { 1: "s'impose", 2: "prend la deuxième place", 3: "prend la troisième place" };

export function articleResults(c) {
  const ind = c.podiums.filter(p => !p.relay), rel = c.podiums.filter(p => p.relay);
  const verbe = c.records.length ? "bat des records" : c.podiums.length >= 5 ? "brille" : c.podiums.length ? "se distingue" : "poursuit sa saison";
  const titre = `${c.nom} : Lorient Natation ${verbe}`;
  const P = [];
  const lieu = c.ville ? ` à ${cap(c.ville)}` : "";
  P.push(`${up1(dates(c.du, c.au))}, ${nb(c.swimmers)} nageur${c.swimmers > 1 ? "s" : ""} de Lorient Natation ${c.swimmers > 1 ? "ont" : "a"} participé au rendez-vous « ${c.nom} »${lieu}, pour un total de ${c.races} course${c.races > 1 ? "s" : ""} individuelle${c.races > 1 ? "s" : ""}.`);

  if (ind.length) {
    const by = {};
    for (const p of ind) (by[p.n] = by[p.n] || []).push(p);
    const order = Object.entries(by).sort((a, b) => b[1].length - a[1].length || a[1].reduce((s, p) => s + p.rk, 0) - b[1].reduce((s, p) => s + p.rk, 0));
    const or = ind.filter(p => p.rk === 1).length, ar = ind.filter(p => p.rk === 2).length, br = ind.filter(p => p.rk === 3).length;
    const detail = [or && `${nbf(or)} victoire${or > 1 ? "s" : ""}`, ar && `${nbf(ar)} deuxième${ar > 1 ? "s" : ""} place${ar > 1 ? "s" : ""}`, br && `${nbf(br)} troisième${br > 1 ? "s" : ""} place${br > 1 ? "s" : ""}`].filter(Boolean);
    P.push(`Les Lorientais décrochent ${nb(c.podiums.length)} podium${c.podiums.length > 1 ? "s" : ""}${detail.length ? ` en individuel (${list(detail)})` : ""}${rel.length ? " et en relais" : ""}.`);
    const phr = order.map(([n, ps], i) => {
      const f = ps[0].f;
      if (ps.length > 1) {
        const wins = ps.filter(p => p.rk === 1), others = ps.filter(p => p.rk > 1);
        let t = `${i === 0 ? "La performance la plus marquante est signée " + full(n) + `, qui monte ${nb(ps.length)} fois sur le podium` : full(n) + ` monte ${nb(ps.length)} fois sur le podium`}`;
        const parts = [];
        if (wins.length) parts.push(`${wins.length > 1 ? "victoires" : "victoire"} sur ${list(wins.map(p => `le ${ev(p.ev)} (${p.t})`))}`);
        for (const p of others) parts.push(`${p.rk === 2 ? "deuxième" : "troisième"} place sur le ${ev(p.ev)} (${p.t})`);
        return t + ` : ${list(parts)}.`;
      }
      const p = ps[0];
      return `${full(n)} ${PLACE[p.rk]} sur le ${ev(p.ev)} en ${p.t}.`;
    });
    P.push(phr.join(" "));
  }
  if (rel.length) P.push(rel.map(r => `Le ${ev(r.ev)} composé de ${list(r.names.map(full))} ${r.rk === 1 ? "s'impose" : `termine ${r.rk === 2 ? "deuxième" : "troisième"}`} en ${r.t}.`).join(" "));
  if (c.records.length) {
    const r = c.records.map(x => `${full(x.n)} sur ${ev(x.ev)} en ${x.t} (record ${enClair(x)})`);
    P.push(c.records.length === 1 ? `Moment fort de la compétition : un nouveau record${clubSeul(c.records) ? " du club" : ""} pour ${r[0]}.` : `${up1(nb(c.records.length))} records${clubSeul(c.records) ? " du club" : ""} sont tombés : ${list(r)}.`);
  }
  if (c.mpp.length) {
    const firsts = c.mpp.filter(m => m.gain == null).length;
    const names = [...new Set(c.mpp.map(m => m.n))], best = [...c.mpp].filter(m => m.gain != null).sort((a, b) => b.gain - a.gain).filter((m, i, a) => a.findIndex(x => x.n === m.n) === i).slice(0, 2);
    if (c.mpp.length === 1 && firsts === 1) P.push(`Sur le plan chronométrique, ${full(c.mpp[0].n)} signe un premier temps de référence sur ${ev(c.mpp[0].ev)} (${c.mpp[0].t}).`);
    else P.push(`Sur le plan chronométrique, ${nbf(c.mpp.length)} meilleure${c.mpp.length > 1 ? "s" : ""} performance${c.mpp.length > 1 ? "s" : ""} personnelle${c.mpp.length > 1 ? "s ont été battues" : " a été battue"}${c.mpp.length > 1 ? ` par ${nb(names.length)} nageur${names.length > 1 ? "s" : ""}` : ""}${best.length ? (c.mpp.length > 1 ? ", avec notamment " : " par ") + list(best.map(m => `${full(m.n)} sur ${ev(m.ev)} (${m.gain.toFixed(2).replace(".", ",")} s de mieux)`)) : ""}${firsts ? `, dont ${nbf(firsts)} épreuve${firsts > 1 ? "s" : ""} nagée${firsts > 1 ? "s" : ""} pour la première fois` : ""}.`);
  }
  P.push(c.podiums.length || c.records.length
    ? pick(c.id, ["Ces résultats confirment la dynamique de progression du collectif lorientais pour la suite de la saison.", "Une compétition réussie qui récompense le travail mené à l'entraînement depuis le début de la saison.", "De quoi aborder la suite de la saison avec confiance pour le groupe lorientais."])
    : "Une étape utile dans la préparation des nageurs pour les échéances à venir.");
  // Mot de l'entraîneur (varie selon les résultats et la compétition)
  const coach = c.records.length ? [
      "Battre un record du club, c'est toujours un moment fort. Ça récompense des mois de travail à l'entraînement",
      "Voir tomber un record du club, c'est une vraie fierté pour les nageurs et pour tout le club",
      "Ce record montre que le travail paie. On a des nageurs qui progressent vite et qui ont faim"].filter(q => !/record du club/.test(q) || c.records.some(r => niveaux(r).some(x => x.l === "C")))
    : c.podiums.length >= 3 ? [
      "Je suis très content de ce que les nageurs ont montré. Il y a eu de l'engagement sur chaque course",
      "Les podiums sont là, mais ce qui me plaît surtout, c'est l'état d'esprit du groupe",
      "C'est une belle compétition pour le club. Les nageurs ont su répondre présent au bon moment"]
    : c.podiums.length ? [
      "Ces podiums font plaisir et récompensent le sérieux des nageurs à l'entraînement",
      "On repart avec des médailles et surtout des repères intéressants pour la suite",
      "Une bonne compétition dans l'ensemble, avec des nageurs qui ont su se battre jusqu'au bout"]
    : c.mpp.length ? [
      "Il n'y a pas eu de podium, mais beaucoup de nageurs ont amélioré leurs temps, et c'est l'essentiel à ce moment de la saison",
      "Les chronos progressent, c'est le signe que le travail à l'entraînement porte ses fruits",
      "On voit de belles progressions, ça donne envie de continuer sur cette dynamique"]
    : [
      "Chaque compétition est une expérience. On va analyser les courses pour continuer à progresser",
      "Ce n'est pas toujours facile, mais les nageurs ont tout donné. On retient le positif et on continue le travail",
      "Une compétition qui va nous servir pour la suite. Les nageurs ont appris beaucoup"];
  P.push(`« ${pick(c.id + "c", coach)} », souligne Vincent Mélois, entraîneur principal du club.`);
  return { titre, texte: P.join("\n\n") };
}
