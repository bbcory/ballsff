import { isBaseball } from "@/lib/sports-config";
/**
 * Live props: short, timed questions that open during natural stoppages —
 * quarter/period ends, intermissions, timeouts and (with more on offer)
 * halftime. Each open stoppage creates one window row holding the score
 * snapshot we grade against, so every question we ask is one we can settle.
 */

import { isHoops, type SportKey } from "./sports-config";
import { getSportGameRow, type SportGame } from "./sports-scores.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type LivePhase = "timeout" | "break" | "major";

export interface LivePropOption {
  value: string;
  label: string;
}

export interface LiveProp {
  /** Stored as the pick's prop key. */
  propKey: string;
  type: string;
  title: string;
  subtitle: string;
  line: number | null;
  options: LivePropOption[];
}

export interface LiveWindow {
  phaseKey: string;
  phase: LivePhase;
  label: string;
  closesAt: string;
  props: LiveProp[];
}

interface Snapshot {
  home: number;
  away: number;
  period: number;
}

const DURATION_MS: Record<LivePhase, number> = {
  timeout: 100_000,
  break: 180_000,
  major: 600_000,
};

function round5(n: number) {
  return Math.round(n * 2) / 2;
}

/** The word each league uses for a score. */
function scoreWord(sport: SportKey) {
  if (isBaseball(sport)) return "run";
  if (sport === "nhl") return "goal";
  if (sport === "ufc") return "round";
  return "score";
}

function unitWord(sport: SportKey) {
  if (isBaseball(sport)) return "runs";
  if (sport === "nhl") return "goals";
  return "points";
}

/** Which stoppage — if any — the game is sitting in right now. */
function detectPhase(game: SportGame): { phase: LivePhase; key: string; label: string } | null {
  if (game.status !== "in") return null;
  const text = `${game.statusDetail} ${game.periodLabel} ${game.situation}`.toLowerCase();
  const period = game.period || 1;

  if (/timeout/.test(text)) {
    return { phase: "timeout", key: `timeout-${period}-${game.clock || "0"}`, label: "Timeout" };
  }

  if (isBaseball(game.sport)) {
    if (!/^(mid|end)\b|middle of|end of/.test(text.trim())) return null;
    const major = period >= 5;
    return {
      phase: major ? "major" : "break",
      key: `inning-${period}-${/mid/.test(text) ? "mid" : "end"}`,
      label: `Between innings — ${game.statusDetail || `Inning ${period}`}`,
    };
  }

  const halftime = /halftime|half time/.test(text) || (game.sport === "ncaam" && /end of 1st/.test(text));
  const footballOrHoops = game.sport !== "nhl" && game.sport !== "ufc";
  const atHalf = halftime || (footballOrHoops && period === 2 && /end of/.test(text));
  if (atHalf) return { phase: "major", key: "halftime", label: "Halftime" };

  if (game.sport === "nhl") {
    if (!/end of|intermission/.test(text)) return null;
    return {
      phase: period >= 2 ? "major" : "break",
      key: `intermission-${period}`,
      label: `${period === 1 ? "1st" : "2nd"} intermission`,
    };
  }

  if (/end of/.test(text) || (game.clock === "0:00" && period > 0)) {
    return {
      phase: "break",
      key: `break-${period}`,
      label: `End of ${game.periodLabel || (isHoops(game.sport) ? `Q${period}` : `Q${period}`)}`,
    };
  }

  return null;
}

/** Elapsed share of the game, used to line the live totals. */
function elapsedShare(game: SportGame) {
  const total = isBaseball(game.sport) ? 9 : game.sport === "nhl" ? 3 : game.sport === "ncaam" ? 2 : 4;
  return Math.min(0.95, Math.max(0.2, (game.period || 1) / total));
}

function buildProps(game: SportGame, phase: LivePhase, snap: Snapshot): LiveProp[] {
  const sport = game.sport;
  const home = game.home.code || "Home";
  const away = game.away.code || "Away";
  const teamOptions = [
    { value: "away", label: away },
    { value: "home", label: home },
  ];
  const now = snap.home + snap.away;
  const props: LiveProp[] = [];

  props.push({
    propKey: "next_score",
    type: "next_score",
    title: `Who gets the next ${scoreWord(sport)}?`,
    subtitle: `${away} ${snap.away} · ${home} ${snap.home}`,
    line: null,
    options: teamOptions,
  });

  if (phase === "timeout") return props;

  const projected = round5(now / elapsedShare(game));
  const totalLine = Math.max(round5(now + 0.5), projected);
  props.push({
    propKey: "live_total",
    type: "live_total",
    title: `Final total ${unitWord(sport)}`,
    subtitle: `${now} so far`,
    line: totalLine,
    options: [
      { value: "over", label: `Over ${totalLine}` },
      { value: "under", label: `Under ${totalLine}` },
    ],
  });

  if (phase === "major") {
    props.push({
      propKey: "winner",
      type: "winner",
      title: "Who wins?",
      subtitle: snap.home === snap.away ? "All square" : `${snap.home > snap.away ? home : away} in front`,
      line: null,
      options: teamOptions,
    });
    props.push({
      propKey: "rest_team",
      type: "rest_team",
      title: `More ${unitWord(sport)} the rest of the way`,
      subtitle: "From here to the final",
      line: null,
      options: teamOptions,
    });
  }

  return props;
}

/** The window that's open right now, creating it the first time we see it. */
export async function getLiveWindow(sport: SportKey, externalId: string): Promise<LiveWindow | null> {
  const game = await getSportGameRow(sport, externalId);
  if (!game || game.status !== "in" || sport === "ufc") return null;
  const found = detectPhase(game);
  if (!found) return null;

  const db = await admin();
  const { data: existing } = await db
    .from("live_prop_windows")
    .select("phase_key, phase, closes_at, snapshot")
    .eq("sport", sport)
    .eq("external_game_id", externalId)
    .eq("phase_key", found.key)
    .maybeSingle();

  let closesAt = existing?.closes_at as string | undefined;
  let snap = (existing?.snapshot ?? null) as unknown as Snapshot | null;

  if (!existing) {
    snap = { home: game.home.score, away: game.away.score, period: game.period || 1 };
    closesAt = new Date(Date.now() + DURATION_MS[found.phase]).toISOString();
    await db.from("live_prop_windows").insert({
      sport,
      external_game_id: externalId,
      phase_key: found.key,
      phase: found.phase,
      closes_at: closesAt,
      snapshot: snap as unknown as Record<string, number>,
    });
  }

  if (!snap || !closesAt || new Date(closesAt).getTime() <= Date.now()) return null;

  return {
    phaseKey: found.key,
    phase: found.phase,
    label: found.label,
    closesAt,
    props: buildProps(game, found.phase, snap),
  };
}

/** Validate and store one live pick. Throws when the window has closed. */
export async function saveLivePick(input: {
  userId: string;
  sport: SportKey;
  externalGameId: string;
  phaseKey: string;
  propKey: string;
  selection: string;
}) {
  const window = await getLiveWindow(input.sport, input.externalGameId);
  if (!window || window.phaseKey !== input.phaseKey) throw new Error("That one just closed");
  const prop = window.props.find((p) => p.propKey === input.propKey);
  if (!prop) throw new Error("That one just closed");
  if (!prop.options.some((o) => o.value === input.selection)) throw new Error("Pick one of the options");

  const game = await getSportGameRow(input.sport, input.externalGameId);
  const chosen = prop.options.find((o) => o.value === input.selection)!;
  const db = await admin();
  const { error } = await db.from("game_predictions").upsert(
    {
      user_id: input.userId,
      sport: input.sport,
      external_game_id: input.externalGameId,
      game_date: game?.gameDate ?? new Date().toISOString().slice(0, 10),
      kind: "live",
      prop_key: `${input.phaseKey}:${input.propKey}`,
      selection: input.selection,
      line: prop.line,
      label: `${prop.title} — ${chosen.label}`,
      result: "pending",
      graded_at: null,
    },
    { onConflict: "user_id,sport,external_game_id,kind,prop_key" },
  );
  if (error) throw error;
  return { ok: true };
}

/** The user's live picks on one game, keyed by `phaseKey:propKey`. */
export async function listMyLivePicks(userId: string, sport: SportKey, externalId: string) {
  const db = await admin();
  const { data } = await db
    .from("game_predictions")
    .select("prop_key, selection, result")
    .eq("user_id", userId)
    .eq("sport", sport)
    .eq("external_game_id", externalId)
    .eq("kind", "live");
  return (data ?? []).map((r) => ({
    key: (r.prop_key as string) ?? "",
    selection: (r.selection as string) ?? "",
    result: (r.result as string) ?? "pending",
  }));
}

/* ----------------------------------------------------------------- grading */

function ouResult(actual: number, line: number, selection: string) {
  if (actual === line) return "push";
  return (selection === "over") === (actual > line) ? "correct" : "incorrect";
}

/** Settle live picks: next-score as soon as someone scores, the rest at final. */
export async function gradeLiveProps(limitGames = 30) {
  const db = await admin();
  const { data: pending } = await db
    .from("game_predictions")
    .select("id, sport, external_game_id, prop_key, selection, line")
    .eq("kind", "live")
    .eq("result", "pending")
    .limit(1000);
  if (!pending?.length) return { graded: 0 };

  const keys = Array.from(new Set(pending.map((p) => `${p.sport}|${p.external_game_id}`))).slice(0, limitGames);
  let graded = 0;

  for (const key of keys) {
    const [sport, externalId] = key.split("|") as [SportKey, string];
    const game = await getSportGameRow(sport, externalId);
    if (!game) continue;
    const final = game.status === "post";

    const { data: windows } = await db
      .from("live_prop_windows")
      .select("phase_key, snapshot")
      .eq("sport", sport)
      .eq("external_game_id", externalId);
    const snapByPhase = new Map(
      (windows ?? []).map((w) => [w.phase_key as string, (w.snapshot ?? {}) as unknown as Snapshot]),
    );

    for (const row of pending.filter((p) => p.sport === sport && p.external_game_id === externalId)) {
      const [phaseKey, type] = String(row.prop_key ?? "").split(":");
      const snap = snapByPhase.get(phaseKey ?? "");
      if (!snap) continue;
      const selection = String(row.selection ?? "");
      const line = row.line == null ? null : Number(row.line);
      const dh = game.home.score - (snap.home ?? 0);
      const da = game.away.score - (snap.away ?? 0);
      let result: string | null = null;

      if (type === "next_score") {
        if (dh > 0 && da === 0) result = selection === "home" ? "correct" : "incorrect";
        else if (da > 0 && dh === 0) result = selection === "away" ? "correct" : "incorrect";
        else if (dh > 0 && da > 0) result = "push";
        else if (final) result = "push";
      } else if (final && type === "winner") {
        if (game.home.score === game.away.score) result = "push";
        else result = (game.home.score > game.away.score ? "home" : "away") === selection ? "correct" : "incorrect";
      } else if (final && type === "live_total" && line != null) {
        result = ouResult(game.home.score + game.away.score, line, selection);
      } else if (final && type === "rest_team") {
        if (dh === da) result = "push";
        else result = (dh > da ? "home" : "away") === selection ? "correct" : "incorrect";
      }

      if (!result) continue;
      await db
        .from("game_predictions")
        .update({ result, graded_at: new Date().toISOString() })
        .eq("id", row.id as string);
      graded += 1;
    }
  }

  return { graded };
}
