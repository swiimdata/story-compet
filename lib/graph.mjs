// Appel à l'API Meta (Instagram / Facebook) avec nouvelles tentatives sur les erreurs passagères.
// - erreur réseau ou serveur (5xx), erreur Meta marquée « transitoire », limite de débit, « Media ID is not available » :
//   on réessaie jusqu'à 4 fois en attendant de plus en plus longtemps (5 s, 10 s, 20 s, 40 s)
// - media_publish : pas de nouvelle tentative après une coupure réseau (la publication a peut-être réussi → pas de doublon)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TRANSIENT = j => j.error && (j.error.is_transient || [1, 2, 4, 17, 32, 341, 613, 9007].includes(j.error.code) || /not available|try again|retry|temporar|unexpected error/i.test(j.error.message || ""));

export function graph(API, TOKEN) {
  return async function call(path, params = {}, method = "POST") {
    const body = new URLSearchParams({ ...params, access_token: TOKEN }), publish = /media_publish|\/feed$|\/photos$/.test(path);
    let last;
    for (let k = 0; k < 5; k++) {
      if (k) await sleep(5000 * 2 ** (k - 1));
      let r, j;
      try { r = method === "GET" ? await fetch(API + path + "?" + body) : await fetch(API + path, { method, body }); }
      catch (e) { last = new Error(`${path} : réseau (${e.message})`); if (publish && method !== "GET") throw last; continue; }
      try { j = await r.json(); } catch (e) { last = new Error(`${path} : réponse illisible (HTTP ${r.status})`); if (r.status >= 500) continue; throw last; }
      if (!j.error) return j;
      last = new Error(`${path} : ${j.error.message}`);
      if (!TRANSIENT(j) && r.status < 500) throw last;
      console.log(`  (Meta : « ${j.error.message} » — nouvel essai)`);
    }
    throw last;
  };
}
