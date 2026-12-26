/**
 * Two men up for one ball (BB Players/FREE-FOOTBALL.md): what a touch does to each, out of the words of play/air.ts. Pure, nothing by chance: both phones show the same.
 * Nobody shares a clock in the air. A bump is what one man does in his own jump, for the side he was hit on; how high he is, is the game's (scripts/athlete/football/
 * pk_bump.py: hips always at half his height). Only on the grass are there two drawn together.
 */

/** As much of a man as is needed here (`dir`: 0 = up the field, more = to his right). */
export interface Bumped {
  id: string;
  x: number;
  y: number;
  dir: number;
}
/** `flip`: made for a touch on his left, turned over for his right. `air`: his height is added to it. */
export interface Touch {
  who: string;
  id: string;
  flip: boolean;
  air: boolean;
}
export type Side = "left" | "right" | "front" | "back";

/** (In a down the words of the air have "air:" in front.) */
const bare = (ev: string) => ev.replace(/^air:/, "");

/** On which side of him the other one is. */
export function sideOf(m: Bumped, o: { x: number; y: number }): Side {
  const to = Math.atan2(o.x - m.x, o.y - m.y) - m.dir;
  const a = Math.atan2(Math.sin(to), Math.cos(to));
  if (Math.abs(a) < 0.75) return "front";
  if (Math.abs(a) > 2.3) return "back";
  return a > 0 ? "right" : "left";
}

/** `bump:<one>:<other>:<0|1|2>`: what each of the two shows from this moment. A brush (0) shows nothing. */
export function bumpOf(ev: string, men: readonly Bumped[]): (Touch & { side: Side })[] {
  const [word, a, b, hard] = bare(ev).split(":");
  const [m, o] = [men.find((x) => x.id === a), men.find((x) => x.id === b)];
  if (word !== "bump" || !m || !o || !Number(hard)) return [];
  return ([[m, o], [o, m]] as const).map(([x, y]) => {
    const side = sideOf(x, y);
    return { who: x.id, id: side === "front" ? "abFront" : side === "back" ? "abBack" : "abSide", flip: side === "right", air: true, side };
  });
}

/** `land:<who>:stumble` of a man who was touched up there (`side`: where): he goes on the way he was knocked. Null: the jump's own landing (air-men.ts), a fall too: the
 *  game has him down for under a second, and that one has the getting up in it. (adSide and adBack are drawn for a man who stays down longer.) */
export function landOf(ev: string, side: Side | null): Touch | null {
  const [word, who, how] = bare(ev).split(":");
  return word === "land" && who && side && how === "stumble" ? { who, id: "adStumble", flip: side === "right", air: false } : null;
}
