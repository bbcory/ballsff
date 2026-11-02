import { z } from "zod";
import { isOut, type LabPlayer } from "@/lib/lab";
import type { LabIntel, UsageWeek } from "@/lib/lab-boards";

export const GRAPHIC_TEMPLATES = [
  { key: "booms", title: "Biggest booms of the week", category: "Weekly recap", tone: "success", cta: "Follow the performances. Win the next decision." },
  { key: "duds", title: "Biggest duds of the week", category: "Weekly recap", tone: "destructive", cta: "Go beyond the box score with BB Sports." },
  { key: "waiver", title: "Waiver wire priorities", category: "Roster moves", tone: "dynasty", cta: "Find your next difference-maker. Free on BB Sports." },
  { key: "buy_low", title: "Top buy-low targets", category: "Trade radar", tone: "lab", cta: "Check the value. Analyze your trade on BB Sports." },
  { key: "sell_high", title: "Top sell-high candidates", category: "Trade radar", tone: "warning", cta: "Know what your players are worth. Try the trade analyzer." },
  { key: "smash", title: "Matchup watch", category: "Start / Sit", tone: "success", cta: "Better lineup decisions start with better intel." },
  { key: "panic", title: "Hold, bench or move on?", category: "Roster moves", tone: "destructive", cta: "See the workload behind the score on BB Sports." },
  { key: "rankings", title: "This week’s top players", category: "Rankings", tone: "dynasty", cta: "Explore the rankings. Analyze the trades. BB Sports." },
  { key: "risers", title: "Players on the rise", category: "Rankings", tone: "lab", cta: "Follow ranking movement and the reasons behind it." },
  { key: "playoffs", title: "Fantasy playoff targets", category: "Long view", tone: "dynasty", cta: "Build for the playoff run with BB Sports intel." },
  { key: "spotlight", title: "Player spotlight", category: "Deep dive", tone: "lab", cta: "Your players. The full picture. Free on BB Sports." },
  { key: "start_sit", title: "Who gets the start?", category: "Start / Sit", tone: "lab", cta: "Compare the matchup, the workload and the upside." },
] as const;
export type GraphicTemplate = typeof GRAPHIC_TEMPLATES[number]["key"];
export const graphicConfigSchema = z.object({
  kind: z.literal("social_graphic"), template: z.enum(["booms", "duds", "waiver", "buy_low", "sell_high", "smash", "panic", "rankings", "risers", "playoffs", "spotlight", "start_sit"]),
  preset: z.enum(["ppr", "half", "std", "sf", "tep"]), ids: z.array(z.string().min(1).max(40)).max(5),
  headline: z.string().max(100), caption: z.string().max(280), week: z.number().int().min(1).max(18),
  format: z.enum(["story", "square"]), layout: z.enum(["stack", "hero"]), position: z.string().max(8),
  notes: z.record(z.string().max(180)), tags: z.record(z.string().max(40)), qr: z.boolean(), safe: z.boolean(),
}).superRefine((c, ctx) => {
  if (new Set(c.ids).size !== c.ids.length) ctx.addIssue({ code: "custom", message: "A player can only appear once." });
});
export type GraphicConfig = z.infer<typeof graphicConfigSchema>;
export const templateInfo = (key: GraphicTemplate) => GRAPHIC_TEMPLATES.find((t) => t.key === key) ?? GRAPHIC_TEMPLATES[0];
export const numberLabel = (n: number | null | undefined, suffix = "") => typeof n === "number" && Number.isFinite(n) ? `${n.toFixed(1)}${suffix}` : "—";
export const percentLabel = (n: number | null | undefined) => typeof n === "number" && Number.isFinite(n) ? `${Math.round(n <= 1 ? n * 100 : n)}%` : "—";

export function weekEvidence(player: LabPlayer, intel: LabIntel | null | undefined, week: number) {
  const rows = intel?.usage[player.id] ?? [];
  const game = rows.find((u) => u.w === week) ?? null;
  const previous = rows.filter((u) => u.w < week);
  const baseline = previous.length ? previous.reduce((sum, u) => sum + u.ppr, 0) / previous.length : null;
  return { game, baseline, delta: game && baseline !== null ? game.ppr - baseline : null, sample: previous.length };
}
export function recentEvidence(player: LabPlayer, intel: LabIntel | null | undefined) {
  const rows = [...(intel?.usage[player.id] ?? [])].sort((a, b) => a.w - b.w).slice(-3);
  const average = (values: (number | null | undefined)[]) => {
    const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    return nums.length ? nums.reduce((s, v) => s + v, 0) / nums.length : null;
  };
  return { rows, ppr: average(rows.map((u) => u.ppr)), targets: average(rows.map((u) => u.tgt)), carries: average(rows.map((u) => u.car)), share: average(rows.map((u) => u.tgtShare)), snap: average(rows.map((u) => intel?.extra?.[player.id]?.snap[String(u.w)])) };
}
export function upcomingGames(player: LabPlayer, intel: LabIntel | null | undefined, week: number) {
  return [...(intel?.games ?? [])].filter((g) => g.week >= week && (g.home === player.team || g.away === player.team)).sort((a, b) => a.week - b.week).slice(0, 3).map((g) => ({ week: g.week, opp: g.home === player.team ? g.away : g.home }));
}
export function graphicCandidates(players: LabPlayer[], intel: LabIntel | null | undefined, template: GraphicTemplate, week: number, position: string): LabPlayer[] {
  const pool = players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && (position === "ALL" || p.pos === position));
  if (template === "booms" || template === "duds") {
    return pool.map((p) => ({ p, e: weekEvidence(p, intel, week) })).filter(({ e }) => e.game && e.delta !== null && (template === "booms" ? e.delta > 0 : e.delta < 0)).sort((a, b) => template === "booms" ? (b.e.delta ?? 0) - (a.e.delta ?? 0) : (a.e.delta ?? 0) - (b.e.delta ?? 0)).map(({ p }) => p);
  }
  const healthy = pool.filter((p) => !isOut(p.injury) && p.week > 0);
  if (template === "waiver") return healthy.filter((p) => intel?.rostered[p.id] !== undefined && (intel.rostered[p.id] ?? 100) < 50).sort((a, b) => b.vor - a.vor);
  if (template === "risers") return healthy.filter((p) => (p.rankMove ?? 0) > 0).sort((a, b) => (b.rankMove ?? 0) - (a.rankMove ?? 0));
  if (template === "buy_low" || template === "sell_high" || template === "panic") {
    return healthy.filter((p) => {
      const r = recentEvidence(p, intel); return r.rows.length >= 3 && r.ppr !== null && (template === "sell_high" ? r.ppr > p.ppg : r.ppr < p.ppg);
    }).sort((a, b) => template === "sell_high" ? (recentEvidence(b, intel).ppr ?? 0) - b.ppg - ((recentEvidence(a, intel).ppr ?? 0) - a.ppg) : b.value - a.value);
  }
  if (template === "smash") return healthy.filter((p) => p.matchup !== null && p.matchup > 0).sort((a, b) => (b.matchup ?? 0) - (a.matchup ?? 0));
  if (template === "playoffs") return healthy.filter((p) => p.playoff.length > 0).sort((a, b) => b.playoffTotal - a.playoffTotal);
  return healthy.sort((a, b) => b.week - a.week);
}
export function workload(game: UsageWeek | null) {
  if (!game) return "No recorded workload for this week";
  const facts = [game.tgt != null ? `${game.tgt} targets` : null, game.car > 0 ? `${game.car} carries` : null, game.recYd != null ? `${game.recYd} receiving yds` : null, game.rushYd != null && game.rushYd > 0 ? `${game.rushYd} rushing yds` : null, game.tds != null ? `${game.tds} TD` : null].filter(Boolean);
  return facts.join(" · ") || "Detailed workload unavailable";
}

/** Topic-specific facts from the loaded snapshot; absent evidence stays absent. */
export function graphicContext(player: LabPlayer, intel: LabIntel | null | undefined, template: GraphicTemplate, week: number) {
  const recent = recentEvidence(player, intel), weekly = weekEvidence(player, intel, week);
  const facts: { label: string; value: string }[] = [];
  const add = (label: string, value: number | null | undefined, unit = "") => {
    if (typeof value === "number" && Number.isFinite(value)) facts.push({ label, value: numberLabel(value, unit) });
  };
  const usage = () => {
    if (player.pos === "QB") {
      const attempts = recent.rows.map((r) => r.att).filter((v): v is number => typeof v === "number");
      if (attempts.length) add("Pass attempts/g", attempts.reduce((a, b) => a + b, 0) / attempts.length);
      add("Carries/g", recent.carries);
    } else {
      add("Targets/g", recent.targets);
      if (player.pos === "RB") add("Carries/g", recent.carries);
      if (recent.share !== null) facts.push({ label: "Target share", value: percentLabel(recent.share) });
    }
  };
  const allowed = intel?.allowed?.find((r) => r.team === player.opp && r.pos === player.pos);
  const gap = recent.ppr !== null && player.ppg > 0 ? (recent.ppr / player.ppg - 1) * 100 : null;
  let heading = "The full picture", signal = "", caution = "";
  if (template === "booms" || template === "duds") {
    heading = "Behind the performance";
    add("Pass attempts", weekly.game?.att); add("Receptions", weekly.game?.rec); add("Touchdowns", weekly.game?.tds);
    const before = (intel?.usage[player.id] ?? []).filter((r) => r.w < week).sort((a, b) => a.w - b.w).slice(-3);
    const previousTargets = before.map((r) => r.tgt).filter((v): v is number => typeof v === "number");
    if (weekly.game?.tgt != null && previousTargets.length) add("Target change", weekly.game.tgt - previousTargets.reduce((a, b) => a + b, 0) / previousTargets.length);
    signal = weekly.delta !== null ? `${weekly.delta >= 0 ? "+" : ""}${numberLabel(weekly.delta)} PPR vs earlier average` : "Earlier baseline unavailable";
  } else if (["buy_low", "sell_high", "panic"].includes(template)) {
    heading = template === "buy_low" ? "The rebound case" : template === "sell_high" ? "The sustainability check" : "The role check";
    signal = gap !== null ? `${Math.abs(gap).toFixed(0)}% ${gap < 0 ? "below" : "above"} season PPG lately` : "Recent scoring baseline unavailable";
    usage(); add("Snap share", recent.snap === null ? null : recent.snap <= 1 ? recent.snap * 100 : recent.snap, "%");
    caution = "Research signal · Not a measured market discount";
  } else if (template === "waiver") {
    heading = "Opportunity & availability";
    add("Rostered", intel?.rostered[player.id], "%"); add("Above replacement", player.vor, " pts"); usage();
    caution = "Outside-league roster rate · Check your league";
  } else if (template === "playoffs") {
    heading = "The playoff path";
    add("Playoff games", player.playoff.filter((g) => g.opp).length);
    if (player.playoff.length) add("Best week", Math.max(...player.playoff.map((g) => g.proj)), " pts");
    signal = `${player.schedule}/100 playoff schedule ease`;
  } else if (template === "risers") {
    heading = "What moved";
    add("Rank change", player.rankMove); add("Projection change", player.projMove, " pts"); usage();
    signal = player.why?.[0] ?? "Movement recorded; driver detail unavailable";
  } else {
    heading = template === "smash" || template === "start_sit" ? "Matchup & opportunity" : "Form & opportunity";
    add("Opponent PPR allowed", allowed?.season); add("Last 3 allowed", allowed?.last3); usage();
    add("Above replacement", player.vor, " pts");
  }
  if (player.injury) caution = `${player.injury} · Check final availability${caution ? ` · ${caution}` : ""}`;
  const history = [...(intel?.usage[player.id] ?? [])].filter((r) => template !== "booms" && template !== "duds" || r.w <= week).sort((a, b) => a.w - b.w).slice(-4);
  return { heading, signal, caution, facts: facts.slice(0, 4), history };
}