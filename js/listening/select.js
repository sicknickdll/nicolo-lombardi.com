// Which albums the page shows: the picks (js/listening/picks.js) if there are any, otherwise the
// top COUNT of the pool minus HIDE. Shared by the page, the Archive desktop icon and the build.
import { ALBUMS } from "./albums.js";
import { PICKS, HIDE, COUNT } from "./picks.js";

export function showcase(picks = PICKS, pool = ALBUMS) {
  const byId = new Map(pool.map((a) => [a.id, a]));
  if (picks.length) return picks.map((id) => byId.get(id)).filter(Boolean);
  return pool.filter((a) => !HIDE.includes(a.id)).slice(0, COUNT);
}
