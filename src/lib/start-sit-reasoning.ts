import { isOut, startSit, type LabPlayer } from "./lab";
import { matchupRanks, usageSummary, volatility, type LabIntel } from "./lab-boards";

export interface StartSitEvidence {
  kind: "availability" | "volume" | "matchup" | "reliability" | "sample" | "weather";
  favors: "pick" | "alternative" | "caution";
  text: string;
  values: number[];
}

/** Explain the existing league-scored pick; never rescore or double-count context. */
export function explainStartSit(players: LabPlayer[], intel: LabIntel | null) {
  const result = startSit(players);
  const [pick, other] = result.order;
  const evidence: StartSitEvidence[] = [];
  if (!pick || !other) return { ...result, evidence, summary: result.line, caveat: "", drivers: [] as string[] };
  const weeksFor = (p: LabPlayer) => (intel?.usage[p.id] ?? []).filter((w) => w.w < (intel?.week ?? Infinity));
  const aWeeks = weeksFor(pick), bWeeks = weeksFor(other);
  const add = (kind: StartSitEvidence["kind"], favors: StartSitEvidence["favors"], text: string, values: number[] = []) => evidence.push({ kind, favors, text, values });
  if (isOut(other.injury)) add("availability", "pick", `${other.name} carries a ${other.injury} designation; he is not a dependable active option.`);
  else if (!other.opp) add("availability", "pick", `${other.name} has no scheduled opponent this week; confirm his availability before considering him.`);
  if (pick.injury) add("availability", "caution", `${pick.name} is listed ${pick.injury}. Check his final status and have a replacement ready.`);
  if (pick.pos === other.pos && aWeeks.length >= 2 && bWeeks.length >= 2) {
    const a = usageSummary(aWeeks), b = usageSummary(bWeeks);
    const av = pick.pos === "RB" ? a.car : ["WR", "TE"].includes(pick.pos) && aWeeks.slice().sort((x, y) => y.w - x.w).slice(0, 3).filter((w) => w.tgt !== null).length >= 2 ? a.tgt : null;
    const bv = pick.pos === "RB" ? b.car : ["WR", "TE"].includes(pick.pos) && bWeeks.slice().sort((x, y) => y.w - x.w).slice(0, 3).filter((w) => w.tgt !== null).length >= 2 ? b.tgt : null;
    if (av !== null && bv !== null && Math.abs(av - bv) >= 1) {
      const favors = av > bv ? "pick" : "alternative";
      add("volume", favors, `${pick.name} averages ${av} ${pick.pos === "RB" ? "carries" : "targets"} per game versus ${bv} for ${other.name} in their last three recorded games, using available counts. ${av > bv ? "That gives him more opportunities without needing a touchdown." : `${other.name} has the stronger recent workload, so volume alone does not support this pick.`}`, [av, bv]);
    }
    const va = volatility(aWeeks), vb = volatility(bWeeks);
    if (va && vb && Math.abs(va.cv - vb.cv) >= 0.2) {
      const steady = va.cv < vb.cv ? pick : other;
      add("reliability", va.cv < vb.cv ? "pick" : "alternative", `${steady.name}'s historical PPR scoring has been steadier across the last ${va.games.length}/${vb.games.length} recorded games (relative swing ${va.cv} vs ${vb.cv}; lower is steadier). That is a reliability clue, not a guaranteed floor or your league's custom score.`, [va.cv, vb.cv]);
    }
  }
  const ranks = matchupRanks(intel);
  const enoughMatchups = (p: LabPlayer) => (intel?.allowed ?? []).filter((x) => x.pos === p.pos && x.season !== null && x.games >= 3).length >= 24;
  const ar = pick.opp ? ranks.get(`${pick.opp}|${pick.pos}`) : undefined;
  const br = other.opp ? ranks.get(`${other.opp}|${other.pos}`) : undefined;
  if (pick.pos === other.pos && ar !== undefined && br !== undefined && enoughMatchups(pick) && enoughMatchups(other) && Math.abs(ar - br) >= 8) {
    add("matchup", ar < br ? "pick" : "alternative", `${pick.name} faces ${pick.opp} (#${ar} easiest for ${pick.pos}) versus ${other.name}'s ${other.opp} (#${br}). ${ar < br ? "The opponent comparison supports the lean." : `${other.name} has the easier opponent; this is a reason to keep the call cautious.`} These ranks use season PPR points allowed, not a guarantee of this week's result.`, [ar, br]);
  }
  for (const p of [pick, other]) {
    const weeks = p.id === pick.id ? aWeeks : bWeeks;
    if (weeks.length < 3) add("sample", "caution", `${p.name} has only ${weeks.length} recorded usage game${weeks.length === 1 ? "" : "s"}; there is not enough history for a strong reliability claim.`, [weeks.length]);
    const g = intel?.games.find((g) => g.week === intel.week && (g.home === p.team || g.away === p.team));
    const w = intel?.weather.find((w) => w.home === g?.home);
    if (w && !w.dome && (w.windMph ?? 0) >= 15 && ["QB", "WR", "TE", "K"].includes(p.pos)) add("weather", "caution", `${p.name}'s game has ${w.windMph} mph wind in the forecast, a risk for passing and kicks; weather is not a guaranteed outcome.`, [w.windMph ?? 0]);
  }
  const drivers = (pick.why ?? []).filter((x) => !/projection (rising|slipping|higher)|projected for/i.test(x)).slice(0, 3);
  const support = evidence.find((e) => e.favors === "pick");
  const summary = pick.week <= 0 ? "Neither player has a positive playable projection; check the schedule and final injury reports." : support?.text ?? (drivers.length ? `${pick.name}'s engine context: ${drivers.join("; ")}. These are the inputs behind the lean, not extra points added again.` : "The model leans this way, but the available workload and matchup evidence does not establish a clear independent advantage. Treat it as a model lean, not a proven football edge.");
  const caveat = evidence.find((e) => e.favors === "alternative" || e.kind === "availability" && e.favors === "caution")?.text ?? (result.close ? "This is a close call: do not mistake the small projected gap for certainty." : "Recent usage and matchup context support a comparison, not a promise of the result.");
  return { ...result, evidence, summary, caveat, drivers };
}