/**
 * Loads a sport's Games pack on the phone (static file, cached by the browser
 * and kept in memory for the session). The server has its own loader in
 * games.server.ts that reads the same file from the app's own origin.
 */
import { indexPack, PACK_VERSION, type GamesPack, type PackIndex } from "./pack";
import type { GameSport } from "./sports";

export function packPath(sport: GameSport): string {
  return `/games-data/${sport}.v${PACK_VERSION}.json`;
}

const loaded = new Map<GameSport, Promise<PackIndex>>();
/** Packs kept in memory (switching through every sport must not run a phone out of memory). */
const MAX_LOADED = 2;

export function loadPack(sport: GameSport, base = ""): Promise<PackIndex> {
  const hit = loaded.get(sport);
  if (hit) {
    loaded.delete(sport);
    loaded.set(sport, hit);
    return hit;
  }
  const p = fetch(`${base}${packPath(sport)}`)
    .then((r) => {
      if (!r.ok) throw new Error(`Games data for ${sport} didn't load (${r.status}).`);
      return r.json() as Promise<GamesPack>;
    })
    .then((pack) => {
      if (pack.v !== PACK_VERSION || pack.sport !== sport) throw new Error("Games data is out of date. Pull to refresh.");
      const index = indexPack(pack);
      // The indexed column store holds every number; drop the parsed row arrays.
      pack.rows = [];
      return index;
    });
  loaded.set(sport, p);
  while (loaded.size > MAX_LOADED) {
    const oldest = loaded.keys().next().value;
    if (oldest === undefined) break;
    loaded.delete(oldest);
  }
  p.catch(() => loaded.delete(sport));
  return p;
}

/** Pack already in memory (for synchronous screens after the first load). */
export function packIfLoaded(sport: GameSport): Promise<PackIndex> | undefined {
  return loaded.get(sport);
}
