/**
 * Season reveal (Dec 14, 2026, Cory): the moment the regular season is final, everyone in the
 * league gets a one-time presentation the next time they open the app: the Race to the 1.01
 * (dynasty leagues) counted down to the first pick, then the playoff field seeded 1 to last, with
 * the last spot as the big finish. Pure rules here; data in season-reveal.functions.ts, the show in
 * components/season-reveal/.
 */

export interface RevealTeam { teamId: string; name: string; logo: string | null; record: string; value: string }
export interface RevealData {
  key: string;
  leagueName: string;
  season: number;
  /** Dynasty leagues: first-round order for the teams that missed, 1.01 first. Null otherwise. */
  race: { basis: string; rows: (RevealTeam & { pick: number })[]; margin: string | null; draftSeason: number } | null;
  /** The playoff field, seed 1 first. */
  field: (RevealTeam & { seed: number })[];
  /** First team out of the field (for the last-spot reveal). */
  firstOut: RevealTeam | null;
  preview: boolean;
  /** The viewer's own spot: where he's seeded and who he plays, or where he picks. */
  mine: MySpot | null;
  /** The viewer's team is out (missed the field, or lost in the bracket): his season recap is ready. */
  recap: boolean;
}

export type MySpot =
  | { kind: "field"; team: RevealTeam; seed: number; week: number | null; opponent: (RevealTeam & { seed: number }) | null; bye: boolean; note: string }
  | { kind: "pick"; team: RevealTeam; pick: number; draftSeason: number; note: string }
  | { kind: "out"; team: RevealTeam; note: string };

/** Shown once per league per season, per device. */
export const revealKey = (leagueId: string, season: number) => `bb-season-reveal:${leagueId}:${season}`;

/**
 * Ready for everyone: the regular season is over (the app's week is past it, which waits for Monday
 * night to be final), the bracket is seeded, the playoffs are not over yet (nobody gets it in the
 * spring), and a dynasty race, if there is one, is decided and fully built.
 */
export function revealReady(s: { nowWeek: number; regular: number; lastPlayoffWeek: number; seeded: boolean; dynasty: boolean; raceDecided: boolean; raceBuilding: boolean }): boolean {
  if (s.nowWeek <= s.regular || s.nowWeek > s.lastPlayoffWeek || !s.seeded) return false;
  return !s.dynasty || (s.raceDecided && !s.raceBuilding);
}

export type RevealStep =
  | { kind: "intro" }
  | { kind: "race-title" }
  | { kind: "pick"; index: number }
  | { kind: "pick-drum" }
  | { kind: "pick-one" }
  | { kind: "field-title" }
  | { kind: "seed"; index: number }
  | { kind: "last-drum" }
  | { kind: "last-seed" }
  | { kind: "mine" }
  | { kind: "summary" };

/**
 * The running order. Race: last pick up to 1.02, a drumroll, then the 1.01. Field: seed 1 down to the
 * second-to-last spot, a drumroll with the two teams fighting for the last spot, then the last seed.
 */
export function revealSteps(d: Pick<RevealData, "race" | "field" | "firstOut"> & { mine?: MySpot | null }): RevealStep[] {
  const steps: RevealStep[] = [{ kind: "intro" }];
  const picks = d.race?.rows ?? [];
  if (picks.length >= 1) {
    steps.push({ kind: "race-title" });
    // Reverse order down to 1.03; the last two are revealed together after a drumroll (1.02 and the 1.01).
    for (let i = picks.length - 1; i >= 2; i--) steps.push({ kind: "pick", index: i });
    steps.push({ kind: "pick-drum" }, { kind: "pick-one" });
  }
  if (d.field.length >= 1) {
    steps.push({ kind: "field-title" });
    const last = d.field.length - 1;
    for (let i = 0; i < last; i++) steps.push({ kind: "seed", index: i });
    if (d.firstOut) steps.push({ kind: "last-drum" });
    steps.push({ kind: "last-seed" });
  }
  if (d.mine) steps.push({ kind: "mine" });
  steps.push({ kind: "summary" });
  return steps;
}

/** How long each step holds before moving on by itself (ms). The waits grow as it gets closer to the big ones. */
export function stepHold(step: RevealStep, fieldSize: number): number {
  switch (step.kind) {
    case "intro": return 2600;
    case "race-title": case "field-title": return 2200;
    case "pick": return 2000;
    case "pick-drum": case "last-drum": return 3400;
    case "pick-one": return 5600;
    case "last-seed": return 4200;
    case "mine": return Number.POSITIVE_INFINITY;
    case "seed": return 1500 + Math.round((step.index / Math.max(1, fieldSize - 1)) * 1300);
    case "summary": return Number.POSITIVE_INFINITY;
  }
}
