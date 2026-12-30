/**
 * City · nobody twice. The streets are peopled from sixteen looks (people.ts), and each stood there three or four times in the same shirt. Whoever places people asks this: the first
 * of a look is that one as written, everybody after gets clothes, hair, skin and height of their own, as unlike those near by as it goes. One of these for each street that is built;
 * the same places in the same order give the same people, today and tomorrow, plain from afar and in full near by. Costs nothing: each figure is a shape of its own anyway. Pure.
 */
import { FIGURES, styleOf, type FigureHead, type FigureLook } from "./people";

const SHIRTS = ["#e8735a", "#1f8f95", "#f0b84a", "#27324f", "#f3e6cc", "#8fd0cc", "#a5533c", "#69704a", "#e7a79a", "#6b5a8e", "#4a6f9e", "#dfe6ea", "#3f7a5a", "#c9a227"] as const;
const EVENING = ["#f0b84a", "#f3e6cc", "#8fd0cc", "#e8735a", "#e7a79a", "#1f8f95", "#dfe6ea", "#a5533c"] as const;
const LEGS = ["#4a6f9e", "#20242c", "#d8c39a", "#5d6673", "#27324f", "#6d4a35", "#69704a", "#f3e6cc"] as const;
const SHOES = ["#f4f4f0", "#e8735a", "#20242c", "#f0b84a", "#1f8f95", "#8d5a3c"] as const;
const HATS = ["#e8735a", "#1f8f95", "#f3e6cc", "#27324f", "#f0b84a", "#a5533c"] as const;
/** Skin with hair that goes with it. */
const PEOPLE = [["#ecc9b0", "#8a4526"], ["#e5bb9d", "#d9b878"], ["#ddae8d", "#94693a"], ["#d5a27c", "#4f3322"], ["#c78d63", "#35231a"], ["#bd8157", "#241812"], ["#9a6845", "#15110f"], ["#8d5a3c", "#241812"], ["#7a4a33", "#15110f"], ["#6f442d", "#15110f"]] as const;
const GRAY = ["#c9c6c0", "#77726c", "#dad7d0"] as const;
const WOMEN = new Set(["sunhat", "student", "twin-b", "teen", "runner", "nurse", "mother"]);
const [HERS, HIS]: readonly (readonly FigureHead[])[] = [["bun", "tail", "long", "big", "cap", "beanie", "sun"], ["short", "cap", "back", "beanie", "big", "short", "bald"]];

/** The hair one knows again from behind: two the same side by side read as one person twice. */
const LONG_HAIR: readonly FigureHead[] = ["tail", "bun", "long", "big"];
/** Side by side (feet). */
const BESIDE = 14;

/** Which of the sixteen somebody is made from. */
export const kinOf = (id: string): string => id.split("~")[0]!;
export const isWoman = (id: string): boolean => WOMEN.has(kinOf(id));

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number];
const apart = (a: string, b: string) => { const [p, q] = [rgb(a), rgb(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/** A shirt this near somebody's own skin reads as no shirt at all, under the night's lamps most of all. */
export const reads = (shirt: string, skin: string): boolean => apart(shirt, skin) >= 0.35;
/** How unlike two are at a glance, 0 to about 5: the shirt first, then what is on the head, the pattern, the trousers, how tall. */
export function unlike(a: FigureLook, b: FigureLook): number {
  const shirt = Math.min(1, Math.min(apart(a.shirt, b.shirt), apart(a.night.shirt, b.night.shirt) + 0.15) * 1.6), [p, q] = [styleOf(a.id).paint, styleOf(b.id).paint];
  const hat = (l: FigureLook) => ["cap", "back", "beanie", "sun", "hood"].includes(l.head);
  return shirt * 2 + (a.head === b.head ? 0 : 0.7) + (hat(a) && hat(b) ? Math.min(0.3, apart(a.second, b.second) * 0.4) : Math.min(0.5, apart(a.hair, b.hair))) + (p === q ? 0 : 0.6) + Math.min(0.5, apart(a.legs, b.legs) * 0.8) + Math.min(0.4, Math.abs(a.size - b.size) * 5) + Math.min(0.4, apart(a.skin, b.skin));
}

/** One of the sixteen again, as somebody else: the same age, the same thing to do, and `n` says who. */
export function another(l: FigureLook, n: number): FigureLook {
  let seed = [...l.id].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 7 + n * 7919);
  const roll = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0), (seed ^ (seed >>> 13)) >>> 0) / 4294967296;
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(roll() * list.length)]!;
  const her = isWoman(l.id), child = l.size < 0.8, old = l.age > 55;
  const [skin, own] = pick(PEOPLE), heads = (her ? HERS : HIS)!.filter((h) => (h !== "bald" || l.age > 38) && (h !== "sun" || l.age > 30) && (!child || !["bald", "bun", "beanie"].includes(h)));
  const shirt = pick(SHIRTS.filter((c) => reads(c, skin))), legs = pick(LEGS.filter((c) => apart(c, shirt) > 0.35)), size = child ? 0.62 + roll() * 0.12 : Math.max(0.84, Math.min(1.1, l.size + (roll() - 0.5) * 0.14));
  return {
    ...l, id: `${kinOf(l.id)}~${n}`, skin, hair: old ? pick(GRAY) : own, head: pick(heads), shirt, legs, second: pick(HATS.filter((c) => apart(c, shirt) > 0.3)), shoes: pick(SHOES),
    size: Math.round(size * 1000) / 1000, wide: Math.round(Math.max(0.82, Math.min(1.2, l.wide + (roll() - 0.5) * 0.18)) * 1000) / 1000, night: { shirt: pick(EVENING.filter((c) => c !== shirt && reads(c, skin))) },
  };
}

/** As far as two are in one view (feet). */
const VIEW = 75;
export class Cast {
  private readonly out: { l: FigureLook; x: number; z: number }[] = [];
  private n = 0;
  /** `gone`: at the other hour of the day than whom one asks for (they never meet). */
  private readonly hour: (boolean | undefined)[] = [];
  /** Who stands at x, z: `like` one of the sixteen (by name, or a look somebody has changed already: then only told, so that others keep off it). */
  at(like: string | FigureLook, x: number, z: number, night?: boolean): FigureLook {
    const base = typeof like === "string" ? FIGURES.find((f) => f.id === like)! : like;
    const near = this.out.filter((o, i) => Math.hypot(o.x - x, o.z - z) < VIEW && (night === undefined || this.hour[i] === undefined || this.hour[i] === night));
    let best = base;
    if (typeof like === "string" && this.out.some((o) => kinOf(o.l.id) === kinOf(base.id))) {
      let most = -1;
      for (let k = 0; k < 24; k++) {
        const l = another(base, ++this.n), least = Math.min(9, ...near.map((o) => unlike(l, o.l) + Math.hypot(o.x - x, o.z - z) / 90));
        if (least > most) [best, most] = [l, least];
      }
    }
    // (Whoever would have the hair of somebody beside them, in much its color, wears it another way. Only the shape changes.)
    const beside = near.filter((o) => Math.hypot(o.x - x, o.z - z) < BESIDE), same = (h: FigureHead) => beside.some((o) => o.l.head === h && apart(o.l.hair, best.hair) < 0.25);
    if (LONG_HAIR.includes(best.head) && same(best.head)) {
      const other = (isWoman(best.id) ? LONG_HAIR : (["short"] as const)).find((h) => !same(h));
      if (other) best = { ...best, head: other };
    }
    this.out.push({ l: best, x, z });
    this.hour.push(night);
    return best;
  }
}
