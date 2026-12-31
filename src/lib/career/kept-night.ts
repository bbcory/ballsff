/**
 * Where the career game being played is written (both sports' night.ts). The old look keeps one a sport. The new look
 * keeps one a career (227): a game in a second career no longer writes over the first one's. `of` names the game.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

const MOST = 3;
const list = (base: string): string[] => {
  try {
    const x = JSON.parse(localStorage.getItem(`${base}-list`) ?? "[]") as unknown;
    return Array.isArray(x) ? (x as string[]) : [];
  } catch {
    return [];
  }
};
const ofIn = (raw: string | null): string | undefined => {
  try {
    return (JSON.parse(raw ?? "null") as { of?: string } | null)?.of;
  } catch {
    return undefined;
  }
};

/** The kept game `of` names, or with none named the last one written. */
export function readKept(base: string, of?: string): string | null {
  const one = localStorage.getItem(base);
  if (!arcadeOn()) return one;
  const want = of ?? list(base)[0];
  // (A game written before there was one a career is still under the old name.)
  return (want ? localStorage.getItem(`${base}:${want}`) : null) ?? (of === undefined || ofIn(one) === of ? one : null);
}
export function writeKept(base: string, of: string, raw: string) {
  if (!arcadeOn()) return void localStorage.setItem(base, raw);
  const next = [of, ...list(base).filter((x) => x !== of)];
  for (const old of next.slice(MOST)) localStorage.removeItem(`${base}:${old}`);
  localStorage.setItem(`${base}:${of}`, raw);
  localStorage.setItem(`${base}-list`, JSON.stringify(next.slice(0, MOST)));
  if (ofIn(localStorage.getItem(base)) === of) localStorage.removeItem(base);
}
export function dropKept(base: string, of?: string) {
  if (!arcadeOn()) return void localStorage.removeItem(base);
  const gone = of ?? list(base)[0] ?? ofIn(localStorage.getItem(base));
  if (!gone) return void localStorage.removeItem(base);
  localStorage.removeItem(`${base}:${gone}`);
  localStorage.setItem(`${base}-list`, JSON.stringify(list(base).filter((x) => x !== gone)));
  if (ofIn(localStorage.getItem(base)) === gone) localStorage.removeItem(base);
}
