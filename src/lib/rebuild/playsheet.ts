/**
 * Rebuild — the call sheet: formations and named plays for calling a game,
 * the coordinator's tip and the opponent's tendencies. Pure.
 *
 * Every named play maps onto one of the engine's eight concepts plus a
 * formation and (for passes) a primary target, so there's nothing new to
 * learn under the hood: a Slant-Flat from the gun is a quick pass with the
 * gun's small edge, thrown to your first read.
 */
import type { Lineup } from "./depth";
import { matchUp, formEffect, type DefPlay, type Formation, type OffCall, type OffPlay, type PlanCtx, type PlayLog, type Question } from "./sim";
import type { Player } from "./types";

export interface NamedPlay {
  id: string;
  name: string;
  c: OffCall;
  /** One line: what it does. */
  note: string;
  /** 1 safe, 2 balanced, 3 aggressive. */
  risk: 1 | 2 | 3;
  /** Who the play is drawn up for. */
  to: "wr1" | "wr2" | "slot" | "te" | "rb" | "best" | "fast" | "qb";
  /** Typical gain (yards) when it works, for the card. */
  gain: string;
}

export const FORMATIONS: { f: Formation; name: string; note: string }[] = [
  { f: "gun", name: "Shotgun", note: "Passing set. Small edge throwing, runs a bit weaker." },
  { f: "uc", name: "Under center", note: "Balanced. Best for the run and play action." },
  { f: "pistol", name: "Pistol", note: "Run and option looks with play action." },
  { f: "empty", name: "Empty", note: "Five receivers out. Quick throws thrive; no run game; more sacks." },
  { f: "heavy", name: "Heavy", note: "Extra blockers. Short yardage and goal line." },
];

export const PLAYS: Record<Formation, NamedPlay[]> = {
  gun: [
    { id: "gun-iz", name: "Inside Zone", c: "inside", note: "Back reads the line and cuts.", risk: 1, to: "rb", gain: "3–6" },
    { id: "gun-sf", name: "Slant-Flat", c: "quick", note: "Fast throw to your first read.", risk: 1, to: "wr1", gain: "4–8" },
    { id: "gun-mesh", name: "Mesh", c: "medium", note: "Crossers underneath. Good vs man.", risk: 2, to: "slot", gain: "8–14" },
    { id: "gun-4v", name: "Four Verticals", c: "deep", note: "Everyone runs. Big play or nothing.", risk: 3, to: "fast", gain: "20+" },
    { id: "gun-scr", name: "RB Screen", c: "screen", note: "Let them rush, dump it to the back.", risk: 2, to: "rb", gain: "5–12" },
    { id: "gun-ro", name: "Read Option", c: "qbrun", note: "QB keeps if the end crashes.", risk: 2, to: "qb", gain: "4–9" },
  ],
  uc: [
    { id: "uc-pow", name: "Power", c: "inside", note: "Pulling guard, downhill run.", risk: 1, to: "rb", gain: "3–6" },
    { id: "uc-toss", name: "Toss", c: "outside", note: "Pitch to the edge. Boom or bust.", risk: 2, to: "rb", gain: "0–12" },
    { id: "uc-boot", name: "PA Boot", c: "pa", note: "Fake the run, roll out.", risk: 2, to: "te", gain: "10–18" },
    { id: "uc-dig", name: "Dig", c: "medium", note: "In-breaking route at 12 yards.", risk: 2, to: "wr1", gain: "10–15" },
    { id: "uc-post", name: "PA Post", c: "deep", note: "Max protect, shot down the middle.", risk: 3, to: "best", gain: "20+" },
    { id: "uc-hitch", name: "Quick Hitch", c: "quick", note: "Five yards and turn around.", risk: 1, to: "wr2", gain: "4–7" },
  ],
  pistol: [
    { id: "pis-zr", name: "Zone Read", c: "qbrun", note: "Read the end, keep or give.", risk: 2, to: "qb", gain: "4–9" },
    { id: "pis-str", name: "Stretch", c: "outside", note: "Wide zone to the sideline.", risk: 2, to: "rb", gain: "2–10" },
    { id: "pis-pax", name: "PA Crossers", c: "pa", note: "Fake handoff, receivers cross.", risk: 2, to: "wr1", gain: "12–20" },
    { id: "pis-cf", name: "Curl-Flat", c: "quick", note: "Safe stick throw.", risk: 1, to: "te", gain: "5–8" },
    { id: "pis-smash", name: "Smash", c: "medium", note: "Corner route over a hitch. Beats zone.", risk: 2, to: "wr2", gain: "10–16" },
    { id: "pis-swing", name: "Swing Screen", c: "screen", note: "Back swings out wide.", risk: 1, to: "rb", gain: "4–10" },
  ],
  empty: [
    { id: "emp-outs", name: "Quick Outs", c: "quick", note: "Out routes, ball out fast.", risk: 1, to: "wr1", gain: "5–8" },
    { id: "emp-space", name: "Spacing", c: "medium", note: "Five-man spread, find the hole.", risk: 2, to: "slot", gain: "7–12" },
    { id: "emp-choice", name: "Choice", c: "medium", note: "Your best receiver picks his route.", risk: 2, to: "best", gain: "8–14" },
    { id: "emp-seam", name: "Seam Shot", c: "deep", note: "Up the seam behind the linebackers.", risk: 3, to: "te", gain: "18+" },
    { id: "emp-draw", name: "QB Draw", c: "qbrun", note: "Defense drops, QB runs.", risk: 2, to: "qb", gain: "3–10" },
    { id: "emp-bub", name: "Bubble", c: "quick", note: "Slot screen behind blockers.", risk: 1, to: "slot", gain: "3–8" },
  ],
  heavy: [
    { id: "hv-sneak", name: "QB Sneak", c: "qbrun", note: "One yard, behind the center.", risk: 1, to: "qb", gain: "1–2" },
    { id: "hv-iso", name: "Iso Dive", c: "inside", note: "Lead blocker, straight ahead.", risk: 1, to: "rb", gain: "2–4" },
    { id: "hv-ctr", name: "Counter", c: "inside", note: "Fake one way, run the other.", risk: 2, to: "rb", gain: "3–7" },
    { id: "hv-leak", name: "PA Leak", c: "pa", note: "Goal-line fake, tight end leaks out.", risk: 2, to: "te", gain: "6–15" },
    { id: "hv-crack", name: "Toss Crack", c: "outside", note: "Receivers crack down, back to the edge.", risk: 2, to: "rb", gain: "2–8" },
    { id: "hv-fade", name: "Fade", c: "deep", note: "Jump ball to the corner.", risk: 3, to: "best", gain: "TD shot" },
  ],
};

export const playById = (id: string | undefined): NamedPlay | undefined => (id ? Object.values(PLAYS).flat().find((p) => p.id === id) : undefined);

export const RUN_CALLS: OffCall[] = ["inside", "outside", "qbrun"];
export const isRun = (c: OffCall) => RUN_CALLS.includes(c);

/** Receivers on the field, in the engine's order (for "throw to"). */
export function receivers(l: Lineup): Player[] {
  return [...l.WR.slice(0, 3), ...(l.TE[0] ? [l.TE[0]] : []), ...(l.RB[0] ? [l.RB[0]] : [])];
}

/** Who a play goes to, with the game plan's featured players taking over pass plays they can run. */
export function targetFor(play: NamedPlay, l: Lineup, plan?: PlanCtx): Player | undefined {
  if (play.to === "qb") return l.QB;
  const recs = receivers(l);
  const feat = plan?.feature.map((id) => recs.find((p) => p.id === id)).find((p) => p && (play.to !== "rb" || p.p === "RB") && (play.to === "rb" ? true : p.p !== "RB"));
  if (feat && !isRun(play.c) && play.c !== "screen") return feat;
  if (play.to === "rb") return l.RB[0];
  if (play.to === "te") return l.TE[0] ?? l.WR[2];
  if (play.to === "wr1") return l.WR[0];
  if (play.to === "wr2") return l.WR[1] ?? l.WR[0];
  if (play.to === "slot") return l.WR[2] ?? l.TE[0];
  const rate = (p: Player) => l.rating.get(p.id) ?? p.ovr;
  if (play.to === "fast") return [...l.WR.slice(0, 3)].sort((a, b) => (b.a.spd ?? 0) - (a.a.spd ?? 0))[0];
  return [...recs].filter((p) => p.p !== "RB").sort((a, b) => rate(b) - rate(a))[0];
}

export function encodePlay(play: NamedPlay, f: Formation, target: Player | undefined, extra: Partial<OffPlay> = {}): OffPlay {
  return { c: play.c, f, t: target && !isRun(play.c) ? target.id : undefined, id: play.id, ...extra };
}

// ---------------------------------------------------------------- the coordinator's tip

/** Playbook area for each concept (schemes.ts O order). */
export const AREA_OF: Record<OffCall, number> = { inside: 0, outside: 1, quick: 2, medium: 3, deep: 4, pa: 5, screen: 6, qbrun: 7 };

/**
 * Score a play for this snap: situation, what the defense is showing, the
 * formation and your playbook grade. The coordinator suggests the best one.
 */
export function scorePlay(play: NamedPlay, f: Formation, q: Question, book: number[] | undefined): number {
  const look = q.look ?? null;
  const m = matchUp(look, play.c);
  const fe = formEffect(f, play.c, q.togo);
  const run = isRun(play.c);
  let s = (run ? m.run + fe.run : (m.comp + fe.comp) * 2.2) - (m.sack - 1) * 1.5 + ((book?.[AREA_OF[play.c]] ?? 75) - 75) * 0.03;
  // The situation.
  if (q.togo <= 2) s += run ? 0.6 : play.c === "quick" ? 0.2 : -0.3;
  if (q.down === 3 && q.togo >= 7) s += run ? -1.2 : play.c === "medium" || play.c === "deep" ? 0.5 : play.c === "quick" ? -0.3 : 0;
  if (q.yl >= 90 && play.c === "deep" && play.id !== "hv-fade") s -= 0.8;
  if (q.down === 1 && q.togo >= 10) s += play.risk === 1 ? 0.1 : 0;
  if (play.id === "hv-sneak") s += q.togo <= 1 ? 0.8 : -2;
  if (f === "heavy" && q.togo > 3) s -= 0.6;
  if (f === "empty" && run && play.c !== "qbrun") s -= 2;
  return s;
}

export function coordinatorTip(q: Question, book: number[] | undefined): { f: Formation; play: NamedPlay; why: string } {
  let best: { f: Formation; play: NamedPlay; s: number } | null = null;
  for (const { f } of FORMATIONS) for (const play of PLAYS[f]) {
    const s = scorePlay(play, f, q, book);
    if (!best || s > best.s) best = { f, play, s };
  }
  const b = best as { f: Formation; play: NamedPlay; s: number };
  const look = q.look;
  const why = look
    ? look.pres === "blitz"
      ? "They're showing blitz. Get it out fast or make them pay."
      : look.pres === "box"
        ? "Eight in the box. They're daring you to throw."
        : look.cov === "deep"
          ? "Two deep safeties. The run and short game are open."
          : look.cov === "man"
            ? "Man coverage. Routes that cross and the run work."
            : q.togo <= 2
              ? "Short yardage. Keep it simple."
              : "Zone look. Find the soft spots."
    : "Best fit for the situation.";
  return { f: b.f, play: b.play, why };
}

// ---------------------------------------------------------------- tendencies

export interface Tendency {
  /** Opponent offense: run % on early downs and on 3rd, from this game. */
  runEarly?: number | undefined;
  passThird?: number | undefined;
  /** Opponent defense: blitz % on 3rd down and how often they play deep, from this game. */
  blitzThird?: number | undefined;
  deep?: number | undefined;
  n: number;
}

/** What a team has done so far in this game (offense when `side` has the ball, else its defense). */
export function tendencies(plays: PlayLog[], side: 0 | 1, asOffense: boolean): Tendency {
  const mine = plays.filter((p) => (asOffense ? p.o === side : p.o !== side) && p.dn > 0 && ["run", "pass", "inc", "sack", "int", "scr", "fum"].includes(p.k));
  if (asOffense) {
    const early = mine.filter((p) => p.dn <= 2);
    const third = mine.filter((p) => p.dn === 3);
    return {
      runEarly: early.length ? early.filter((p) => p.k === "run").length / early.length : undefined,
      passThird: third.length ? third.filter((p) => p.k !== "run").length / third.length : undefined,
      n: mine.length,
    };
  }
  const third = mine.filter((p) => p.dn === 3 && p.dc);
  const called = mine.filter((p) => p.dc);
  return {
    blitzThird: third.length ? third.filter((p) => p.dc?.includes("Blitz")).length / third.length : undefined,
    deep: called.length ? called.filter((p) => p.dc?.startsWith("Deep")).length / called.length : undefined,
    n: mine.length,
  };
}

export const DEF_HINT: Record<string, string> = {
  man: "Man: tight on receivers. Crossing routes and QB runs beat it.",
  zone: "Zone: areas, not men. Quick throws find the gaps.",
  deep: "Deep zone: nothing over the top. Runs and short throws are open.",
  four: "4-man rush: everyone else covers.",
  blitz: "Blitz: extra rushers. Sacks, but screens and quick throws burn it.",
  spy: "Spy: one man shadows the QB. Kills scrambles and keepers.",
  box: "Stack the box: eight near the line. Stops the run; play action burns it.",
};

export type { DefPlay };
