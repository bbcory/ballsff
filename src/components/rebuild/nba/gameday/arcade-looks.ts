/**
 * What the arcade player adds to a real basketball player's look (appearance.ts): how he is built, in the arcade man's own
 * words, and plain brown eyes (nobody read those off a photo). Without this everybody of one weight gets a body type picked from his id, whatever he is really like.
 */
import { inkFor } from "@/components/rebuild/athlete/arcade-ink";
import { inkOf, inkSeed } from "@/lib/rebuild/ink";
import type { Appearance } from "@/lib/rebuild/nba/play/appearance";
import { arcadeSkin, lineNote } from "@/lib/rebuild/nba/play/appearance";

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
};

export function arcadeAppearance(a: Appearance, id: string): Appearance {
  // A created player picked his own.
  if (a.hero) return a;
  const note = lineNote(id);
  if (note === null) return a;
  // How heavy he is for his height, from his own numbers (1 = ordinary).
  const k = a.build.waist;
  const pick = (l: string) => l.split(" ")[hash(id) % l.split(" ").length]!;
  const frame = note.includes("s")
    ? k > 1.12
      ? "thick"
      : "soft"
    : note.includes("m")
      ? k > 1.1
        ? "strong"
        : pick("cut vshape")
      : k > 1.12
        ? pick("thick barrel strong")
        : k > 1.04
          ? pick("natural thick strong")
          : k > 0.95
            ? pick("natural cut vshape")
            : k > 0.88
              ? pick("lean natural")
              : pick("wiry slight");
  // (Marked by hand in ink-data.ts: where and how much. Without a mark, no ink.)
  const ink = inkOf(id);
  return {
    ...a,
    skin: arcadeSkin(a.skin),
    hero: { frame, eye: "#2a1509", ink: ink ? inkFor(ink, inkSeed(id)) : {} },
  };
}
