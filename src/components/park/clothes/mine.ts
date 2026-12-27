/**
 * What you wear in Park, and what everybody has on in a game with you. Your outfit is kept on this phone until closets are saved for real
 * (docs/park-data.md); whatever is in there comes back only through `readOutfit`.
 */
import { alike, apart, CLOSE, spareFor } from "@/lib/park/colors";
import { PARK_TEAMS, parkTeam } from "@/lib/park/game/teams";
import { SQUAD_NOW } from "./park-outfits";
import { TEAM_OUTFITS } from "./team-outfits";
import { type Outfit, outfitText, readOutfit } from "./wear";

const KEY = "bb-park-outfit";
/** Yours, or the one you start with. */
export function myOutfit(): Outfit {
  try {
    return readOutfit(window.localStorage.getItem(KEY) ?? undefined) ?? SQUAD_NOW["you"]!;
  } catch {
    return SQUAD_NOW["you"]!;
  }
}
export function keepOutfit(o: Outfit): void {
  try {
    window.localStorage.setItem(KEY, outfitText(o));
  } catch {
    /* private mode: it lasts until the page is closed */
  }
}

/** Outfits put away in the closet to wear again: three, each with a name he gives it. Kept on this phone only. */
export interface Fit {
  name: string;
  outfit: Outfit;
}
export const FITS = 3;
const FITS_KEY = "bb-park-fits";
/** What a fit may be called: one line, not long. Without a name it goes by its place. */
export const fitName = (name: unknown, i: number): string => (typeof name === "string" ? Array.from(name.replace(/\s+/g, " ").trim()).slice(0, 16).join("").trim() : "") || `Fit ${i + 1}`;
/** Always three; an empty place, or one that can't be read, is null. */
export function myFits(): (Fit | null)[] {
  let kept: unknown;
  try {
    kept = JSON.parse(window.localStorage.getItem(FITS_KEY) ?? "null");
  } catch {
    kept = null;
  }
  return Array.from({ length: FITS }, (_, i) => {
    const f = (Array.isArray(kept) ? kept[i] : null) as { name?: unknown; outfit?: unknown } | null | undefined;
    const outfit = readOutfit(typeof f?.outfit === "string" ? f.outfit : undefined);
    return outfit ? { name: fitName(f?.name, i), outfit } : null;
  });
}
/** Puts one away in a place (or empties it), and says what is there now. What he wears doesn't change. */
export function keepFit(i: number, fit: Fit | null): (Fit | null)[] {
  const all = myFits().map((f, k) => (k === i ? fit && { name: fitName(fit.name, i), outfit: fit.outfit } : f));
  try {
    window.localStorage.setItem(FITS_KEY, JSON.stringify(all.map((f) => f && { name: f.name, outfit: outfitText(f.outfit) })));
  } catch {
    // (A full or closed store: it lasts as long as the closet is open.)
  }
  return all;
}
/** The same clothes, whatever order they were written down in. */
export const sameOutfit = (a: Outfit, b: Outfit): boolean => {
  const plain = (o: Outfit) => outfitText(readOutfit(outfitText(o)) ?? o);
  return plain(a) === plain(b);
};

export { apart, CLOSE };
/** Another color on top: a print in that very color would only be its outline. Then it takes the second one. */
const inSight = (o: Outfit): Outfit => (o.printC && apart(o.printC, o.topA) < CLOSE ? { ...o, printC: o.topB } : o);

/**
 * People on both teams: everybody in what they picked, but each side in one color on top, its first person's. When the two are too near each
 * other, the second side turns its colors round. Somebody without an outfit gets one of the stand-ins.
 *
 * Whatever covers most of the chest is the side's color: a top in halves or patches is as much its second color as its side's, and on a full
 * floor that is somebody from nowhere. So it is one color, with a stripe at the most. And nobody's second color (a jacket's whole sleeves) is
 * the other side's.
 */
export function sideOutfits(ours: readonly { id: string; outfit?: Outfit | undefined }[], theirs: readonly { id: string; outfit?: Outfit | undefined }[]): Record<string, Outfit> {
  const plain = [SQUAD_NOW["you"]!, SQUAD_NOW["mate1"]!, SQUAD_NOW["mate2"]!];
  const lead = (s: typeof ours, other: string) => s.find((m) => m.outfit)?.outfit ?? { topA: other, topB: "#f8fafc" };
  const a = lead(ours, "#1d4ed8").topA;
  const b = lead(theirs, "#c22f2f");
  const c = !alike(b.topA, a) ? b.topA : !alike(b.topB, a) ? b.topB : !alike("#f4f4f2", a) ? "#f4f4f2" : "#1b1e26";
  const wear = (s: typeof ours, main: string, other: string) =>
    s.map((m, i) => {
      const o = m.outfit ?? plain[i % 3]!;
      const seconds = [o.topB, o.topA, "#1b1e26", "#f4f4f2", "#8b92a3"].filter((x) => apart(x, main) >= CLOSE);
      const second = seconds.find((x) => apart(x, other) >= CLOSE) ?? seconds[0]!;
      return [m.id, inSight({ ...o, topA: main, topB: second, topP: o.topP === "stripes" ? "stripes" : "plain", topX: "none" })] as const;
    });
  return Object.fromEntries([...wear(ours, a, c), ...wear(theirs, c, a)]);
}

/** The Old Gym, five on five: men from different teams on one side, so everybody keeps his own clothes and takes his side's color. You lead yours. */
export function gymOutfits(squad: readonly { id: string }[], them: readonly { id: string }[], mine: Outfit, you = "you"): Record<string, Outfit> {
  const own = (id: string): Outfit | undefined => {
    for (const t of PARK_TEAMS) {
      const i = t.players.findIndex((p) => p.id === id);
      if (i >= 0) return TEAM_OUTFITS[t.id]?.[i];
    }
    return SQUAD_NOW[id];
  };
  const dressed = (s: typeof squad) => s.map((m) => ({ id: m.id, outfit: m.id === you ? mine : own(m.id) }));
  const all = sideOutfits([{ id: you, outfit: mine }, ...dressed(squad).filter((m) => m.id !== you)], dressed(them));
  return { ...all, [you]: mine };
}

/**
 * Everybody in a three on three. Your teammates wear your main color, all over (a top in halves is as much its other color), so your side reads as one. The other team never comes in it: with a color of
 * theirs too much like yours, anywhere on them, they are in another one for this game. (Turned round, blue and white against white and blue were
 * two teams in blue and white: six people out of six couldn't say who was who.)
 */
export function gameOutfits(foe: string, mine: Outfit, you = "you"): Record<string, Outfit | undefined> {
  const t = parkTeam(foe);
  const theirs = TEAM_OUTFITS[t.id];
  const near = !!theirs && theirs.some((o) => alike(o.topA, mine.topA) || alike(o.topB, mine.topA));
  const main = near ? (!alike(theirs[0].topA, mine.topA) && !alike(theirs[0].topA, mine.topB) ? theirs[0].topA : spareFor(mine.topA, mine.topB)) : "";
  const plain = ["#1b1e26", "#f4f4f2", "#8b92a3"].filter((c) => !alike(c, mine.topA) && !alike(c, main || "#ff00ff"));
  const second = near ? (plain.find((c) => !alike(c, mine.topB)) ?? plain[0]!) : "";
  const change = (o: Outfit): Outfit => {
    // (Whatever of theirs is like yours goes, down to the shoes; the rest of what they wear is still them.)
    const out: Record<string, unknown> = { ...o, topA: main, topB: second };
    for (const [k, v] of Object.entries(o)) if (k !== "topA" && k !== "topB" && typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) && alike(v, mine.topA)) out[k] = /A$|C$/.test(k) ? main : second;
    return inSight(out as unknown as Outfit);
  };
  const mates = (["mate1", "mate2"] as const).map((id) => {
    const o = SQUAD_NOW[id]!;
    const topB = apart(o.topB, mine.topA) < CLOSE ? "#1b1e26" : o.topB;
    return [id, inSight({ ...o, topA: mine.topA, topB, topP: o.topP === "stripes" ? "stripes" : "plain", ...(o.hat === "none" ? {} : { hatB: mine.topA }) })] as const;
  });
  return {
    [you]: mine,
    ...Object.fromEntries(mates),
    ...Object.fromEntries(t.players.map((p, i) => [p.id, theirs && (near ? change(theirs[i]!) : theirs[i])])),
  };
}
