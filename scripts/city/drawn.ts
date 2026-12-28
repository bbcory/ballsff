// Only what is drawn blocks: somebody who is still being built holds nobody back.
import type { Post } from "./walk-map";

/**
 * Whoever stands, asked every picture: the named ones once their model is in the street, the rest once the street's people have been
 * built. `here` says which names are in; `built` whether the others are.
 */
export function drawnOnly(named: Post[], rest: Post[], here: (id: string) => boolean, built: () => boolean): Post[] {
  return [...named.filter((p) => here(p.name)), ...(built() ? rest : [])];
}
