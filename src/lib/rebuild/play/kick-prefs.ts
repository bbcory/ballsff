/**
 * Kicking by hand (BB Players/KICKING.md): what a person has chosen, and the words. No screen here; nothing is decided here.
 *
 * Which kicks are his: with "I kick" (the start) he takes his team's field goals, punts and kickoffs, and the extra points unless
 * "the kicker takes extra points" is on. "Show kicks" is about the ones he does NOT take himself, which are only watched: one he
 * takes is always on screen, he is doing it. Kept on the phone, about his thumbs, not about a save.
 */
import { RING, type Kickoff, type Punt } from "./kick-hand";

export type KickKind = "fg" | "xp" | "punt" | "kickoff";
export type Kicks = "me" | "kicker";
export type ShowKicks = "all" | "important" | "note";
export interface KickPrefs {
  who: Kicks;
  xpKicker: boolean;
  show: ShowKicks;
}
export const KICK_DEFAULTS: KickPrefs = { who: "me", xpKicker: false, show: "all" };

export const WHO: { v: Kicks; label: string; note: string }[] = [
  { v: "me", label: "I kick", note: "You take your team's kicks. Every one still has Sim it." },
  { v: "kicker", label: "The kicker does it", note: "Your kicker takes them all." },
];
export const SHOW: { v: ShowKicks; label: string; note: string }[] = [
  { v: "all", label: "All", note: "You watch the kicks you don't take. Their extra point is a line, unless it misses." },
  { v: "important", label: "Important ones", note: "Late ones, long field goals, onside kicks and returns all the way. The rest get a line." },
  { v: "note", label: "Just the note", note: "No kick is played for you to watch. One line says how it went." },
];

const KEY = "bb-kick-prefs";
export function cleanPrefs(raw: unknown): KickPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof KickPrefs, unknown>>;
  return {
    who: r.who === "kicker" ? "kicker" : "me",
    xpKicker: r.xpKicker === true,
    show: r.show === "important" || r.show === "note" ? r.show : "all",
  };
}
export function kickPrefs(): KickPrefs {
  try {
    return cleanPrefs(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    return KICK_DEFAULTS;
  }
}
export function saveKickPrefs(next: Partial<KickPrefs>): KickPrefs {
  const all = { ...kickPrefs(), ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* private mode: it holds until the screen closes */
  }
  return all;
}

/** Is this one his to take? */
export const takes = (kind: KickKind, p: KickPrefs): boolean => p.who === "me" && !(kind === "xp" && p.xpKicker);

/** What is known about a kick when asking whether it matters. */
export interface KickAt {
  kind: KickKind | "ko";
  q: number;
  /** Seconds left in the quarter. */
  left: number;
  /** A field goal's length in yards. */
  far?: number;
  /** It ties it or wins it. */
  decides?: boolean;
  onside?: boolean;
  /** Carried all the way back. */
  td?: boolean;
}
export function important(k: KickAt): boolean {
  if (k.td || k.onside || k.decides) return true;
  if (k.kind === "fg") return (k.far ?? 0) >= 50 || (k.q >= 4 && k.left <= 300);
  return false;
}
/** Whether a kick he doesn't take is played for him to watch. */
export const shows = (k: KickAt, p: KickPrefs): boolean => p.show === "all" || (p.show === "important" && important(k));

/** The first time he meets each kick: one sentence. */
export const CARD: Record<KickKind, string> = {
  fg: "Pull back, hold, and let go as the ring closes on the ball: farther is stronger, sideways aims.",
  xp: "The same pull, from close: let go as the ring closes on the ball and it's back to the game.",
  punt: "Pick Far, High or Pin, then pull back and let go at the foot.",
  kickoff: "Pick Deep, Squib or Onside, then pull back and let go at the foot.",
};

const TOLD = "bb-kick-told";
const told = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(TOLD) ?? "[]");
    return Array.isArray(v) ? (v as string[]) : [];
  } catch {
    // (Private mode: never shown, rather than on every kick.)
    return Object.keys(CARD);
  }
};
export const wasTold = (kind: KickKind) => told().includes(kind);
export function markTold(kind: KickKind): void {
  try {
    if (!wasTold(kind)) localStorage.setItem(TOLD, JSON.stringify([...told(), kind]));
  } catch {
    /* private mode */
  }
}
const TAKEN = "bb-kick-taken";
/** How many kicks he has made by hand on this phone. */
export function kicksTaken(): number {
  try {
    return Number(localStorage.getItem(TAKEN)) || 0;
  } catch {
    return 0;
  }
}
export function tookKick(): void {
  try {
    localStorage.setItem(TAKEN, String(kicksTaken() + 1));
  } catch {
    /* private mode */
  }
}
/** The first few kicks the ring closes a third slower. */
export const ringTime = (taken: number): number => (taken < 5 ? (RING.time * 4) / 3 : RING.time);

/** "Show me again". */
export function replayKickCards(): void {
  try {
    localStorage.removeItem(TOLD);
  } catch {
    /* private mode */
  }
}

/** One line of result for each kick. */
export function fgLine(dist: number, why: "good" | "short" | "wide left" | "wide right"): string {
  return why === "good" ? `${dist}-yard field goal is good` : why === "short" ? `${dist}-yard field goal falls short` : `${dist}-yard field goal, ${why}`;
}
export const xpLine = (good: boolean) => (good ? "Extra point is good" : "Extra point is no good");
export function puntLine(p: Punt): string {
  if (p.touchback) return `${p.gross}-yard punt into the end zone, their ball on the ${p.theirs}`;
  return `${p.gross}-yard punt, ${p.back ? `brought back ${p.back}` : "no return"}: their ball on the ${p.theirs}`;
}
export function kickoffLine(k: Kickoff): string {
  if (k.end === "touchback") return `Touchback, their ball on the ${k.theirs}`;
  if (k.end === "short") return `Kickoff came up short or out of bounds, their ball on the ${k.theirs}`;
  return `Kickoff returned to their ${k.theirs}`;
}
