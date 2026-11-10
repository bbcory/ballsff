/**
 * Weekly TikTok LIVE streams (pure, tested). Each stream gets a teaser
 * TikTok in the content calendar about 45 minutes before it, and the admin
 * gets a push 15 minutes before going live (only if the teaser was approved,
 * scheduled or posted, so skipping the teaser skips the reminder). Football
 * season only; times are Eastern and sit inside the admin's awake hours.
 */
import { inSeason } from "./app-post-kinds";
import type { LabPlayer } from "./lab";

// ---------------------------------------------------------------------------
// Lab D/ST + K stream planning (used by /lab, /lab/defenses, /lab/playoffs and
// the Lab workspace header; tested in tests/stream-plan.test.ts). Keep these
// exports when editing the TikTok LIVE schedule below.
// ---------------------------------------------------------------------------

/** Shared D/ST playoff schedule order over the pool's playoff weeks; same loaded cells as the weekly stream plan. */
export function playoffDefenseBoard(players: readonly LabPlayer[], weeks: readonly number[] = [15, 16, 17]) {
  const inWindow = new Set(weeks);
  return players.filter((p) => p.pos === "DEF" && p.playoff.some((c) => inWindow.has(c.week) && c.opp && Number.isFinite(c.proj)))
    .sort((a, b) => b.schedule - a.schedule || b.playoffTotal - a.playoffTotal || a.id.localeCompare(b.id));
}

/** Independent weekly rentals; ties are stable by id. Overrides must remain available. */
export function streamPlan(players: readonly LabPlayer[], weeks: readonly number[], position: "DEF" | "K", rostered: ReadonlySet<string> = new Set(), overrides: Readonly<Partial<Record<number, string>>> = {}, currentWeek = 14) {
  const available = players.filter((p) => p.pos === position && !rostered.has(p.id));
  return weeks.map((week) => {
    const candidates = available.filter((p) => p.playoff.some((c) => c.week === week && c.opp && Number.isFinite(c.proj)))
      .sort((a, b) => b.playoff.find((c) => c.week === week)!.proj - a.playoff.find((c) => c.week === week)!.proj || a.id.localeCompare(b.id));
    const player = candidates.find((p) => p.id === overrides[week]) ?? candidates[0] ?? null;
    return { week, player, projection: player?.playoff.find((c) => c.week === week)?.proj ?? 0, grabWeek: Math.max(currentWeek, week - 1), candidates };
  });
}

// ---------------------------------------------------------------------------
// TikTok LIVE schedule
// ---------------------------------------------------------------------------

export type StreamTopic = "start_sit" | "trades";

export interface StreamSlot { weekday: number; time: string; teaser: string; minutes: number; topic: StreamTopic; title: string; why: string; bullets: string[] }

/** Sunday = 0. */
export const STREAM_SLOTS: StreamSlot[] = [
  { weekday: 0, time: "11:00", teaser: "10:15", minutes: 105, topic: "start_sit", title: "Sunday start/sit LIVE", why: "Inactives drop around 11:30 and everyone sets lineups before 1 PM kickoffs", bullets: ["Your start/sit questions answered live", "Inactives as they drop", "Last-minute lineup calls before 1 PM"] },
  { weekday: 3, time: "17:00", teaser: "16:15", minutes: 60, topic: "trades", title: "Trade talk LIVE", why: "Wednesday is trade day; after-work scroll", bullets: ["Send your trade, get a verdict", "Fair or fleece, graded live", "Buy-low and sell-high targets"] },
  { weekday: 4, time: "17:30", teaser: "16:45", minutes: 60, topic: "start_sit", title: "Thursday start/sit LIVE", why: "Before Thursday Night Football, early weekend calls", bullets: ["TNF start/sit calls", "Early looks at Sunday lineups", "Your questions, answered live"] },
];

const weekdayOf = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

export function streamOn(day: string): StreamSlot | null {
  if (!inSeason("nfl", day)) return null;
  return STREAM_SLOTS.find((s) => s.weekday === weekdayOf(day)) ?? null;
}

/** "17:30" → "5:30 PM". */
export function clock12(time: string) {
  const [h, m] = time.split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** The teaser post's text (graphic + caption lines). */
export function liveTeaser(slot: StreamSlot) {
  const at = clock12(slot.time);
  return {
    headline: `LIVE at ${at} ET: ${slot.topic === "trades" ? "trade talk" : "start/sit"}`,
    kicker: `${slot.title} · Follow so you don't miss it`,
    bullets: slot.bullets,
    cta: "Questions in the chat, or send them at bbsports.app/ask",
    ask: slot.topic === "trades" ? "Drop the trade you're stuck on." : "Who are you stuck between?",
    lines: [`Going live at ${at} ET.`, ...slot.bullets.map((b) => `• ${b}`)],
  };
}
