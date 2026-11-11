/**
 * Streamer console (pure, tested in tests/stream-console.test.ts).
 *
 * The console (Creator → Live desk) decides what's on air; the output screen
 * (/stream/out, or the on-air view on the same phone) only draws what it's
 * sent. Everything the output needs travels in one OnAirModel, so the output
 * page needs no sign-in and no data of its own — pair it once with the key in
 * its address and it follows the console over realtime.
 */
import type { CreatorMode, StreamSubmission } from "./creator";

export type Format = "portrait" | "landscape";
export type BlankStyle = "brand" | "green" | "black" | "clear";
export type CardTone = "starting" | "brb" | "ending";
export type SceneKind = "blank" | "card" | "question" | "player" | "compare" | "board" | "scores";

export interface PlayerLite { id: string; name: string; first: string; last: string; pos: string; team: string; opp: string; photo: string | null; proj: number; avg: number; injury: string }
export interface StatLite { label: string; value: string; from?: string | undefined }

export type SceneModel =
  | { kind: "blank"; style: BlankStyle }
  | { kind: "card"; tone: CardTone; title: string; sub: string }
  | { kind: "question"; ticket: number; handle: string; mode: CreatorMode; scoring: string; note: string; sides: PlayerLite[][]; slots: string[]; asked: number; model: string }
  | { kind: "player"; player: PlayerLite; hero: StatLite; stats: StatLite[]; series: { label: string; points: { x: string; v: number }[] } | null; line: string }
  | { kind: "compare"; players: PlayerLite[]; rows: { label: string; values: string[]; best: number | null }[] }
  | { kind: "board"; title: string; sub: string; rows: { player: PlayerLite; value: string; unit: string; note: string }[] }
  | { kind: "scores"; title: string; games: { id: string; away: TeamLite; home: TeamLite; status: "pre" | "in" | "post"; detail: string; red: boolean }[] };
export interface TeamLite { code: string; logo: string; score: number | null; record: string; possession: boolean }

export interface OnAirModel {
  seq: number;
  format: Format;
  /** Keep the content clear of TikTok LIVE's own overlays (portrait). */
  safe: boolean;
  live: boolean;
  title: string;
  scene: SceneModel;
  verdict: string | null;
  revealed: boolean;
  overlay: { qr: boolean; nextUp: string[]; waiting: number; ticker: string[]; showTicker: boolean; showNext: boolean };
}

export const ASK_URL = "bbsports.app/ask";
export const CARD_COPY: Record<CardTone, { title: string; sub: string }> = {
  starting: { title: "Starting soon", sub: "Send your start/sit, trade or lineup now" },
  brb: { title: "Be right back", sub: "Keep the questions coming" },
  ending: { title: "That's the stream", sub: "Every call is in the BB Sports app" },
};

export function blankModel(seq = 0): OnAirModel {
  return { seq, format: "portrait", safe: true, live: false, title: "Fantasy desk", scene: { kind: "card", tone: "starting", ...CARD_COPY.starting }, verdict: null, revealed: false, overlay: { qr: true, nextUp: [], waiting: 0, ticker: [], showTicker: true, showNext: true } };
}

/** The output trusts nothing it's sent: shape-check before drawing (bad input → null, keep the last good frame). */
export function readModel(v: unknown): OnAirModel | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Partial<OnAirModel>;
  if (typeof m.seq !== "number" || (m.format !== "portrait" && m.format !== "landscape") || !m.scene || typeof m.scene !== "object" || !m.overlay) return null;
  const kinds: SceneKind[] = ["blank", "card", "question", "player", "compare", "board", "scores"];
  if (!kinds.includes((m.scene as { kind: SceneKind }).kind)) return null;
  return m as OnAirModel;
}

/* ------------------------------------------------------------- the queue */

/** Same question = same mode, same players on the same sides (order inside a side doesn't matter). */
export function questionKey(s: Pick<StreamSubmission, "mode" | "side_a" | "side_b" | "preset">) {
  const side = (ids: string[]) => [...ids].sort().join("+");
  if (s.mode === "start_sit") return `ss:${[side(s.side_a), side(s.side_b)].sort().join("|")}`;
  if (s.mode === "trade") return `tr:${s.preset}:${[side(s.side_a), side(s.side_b)].sort().join("|")}`;
  return `ln:${s.preset}:${side(s.side_a)}`;
}

export interface QueueGroup { key: string; lead: StreamSubmission; all: StreamSubmission[]; app: boolean }
/** The queue in answering order (app users first, then oldest ticket), repeats folded into their first ask. */
export function groupQueue(rows: StreamSubmission[]): QueueGroup[] {
  const sorted = [...rows].sort((a, b) => Number(b.is_app_user) - Number(a.is_app_user) || a.ticket - b.ticket);
  const by = new Map<string, QueueGroup>();
  for (const r of sorted) {
    const k = questionKey(r);
    const g = by.get(k);
    if (g) { g.all.push(r); g.app = g.app || r.is_app_user; } else by.set(k, { key: k, lead: r, all: [r], app: r.is_app_user });
  }
  return [...by.values()];
}

/** "just now", "4m", "1h 12m". */
export function waitLabel(createdAt: string, now: number) {
  const m = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** "1:04:09" since the stream went live. */
export function elapsed(since: string | null | undefined, now: number) {
  if (!since) return "";
  const s = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(sec).padStart(2, "0")}`;
}

export interface SessionStats { answered: number; skipped: number; waiting: number; avgWaitMin: number | null; perHour: number | null }
/** How the stream is going: answered/skipped since going live, the line, and the pace. */
export function sessionStats(history: StreamSubmission[], pending: StreamSubmission[], since: string | null, now: number): SessionStats {
  const start = since ? new Date(since).getTime() : now - 6 * 3600_000;
  const done = history.filter((h) => h.answered_at && new Date(h.answered_at).getTime() >= start);
  const answered = done.filter((h) => h.status === "answered");
  const waits = answered.map((h) => (new Date(h.answered_at!).getTime() - new Date(h.created_at).getTime()) / 60_000).filter((w) => w >= 0);
  const hours = (now - start) / 3600_000;
  return {
    answered: answered.length,
    skipped: done.filter((h) => h.status === "skipped").length,
    waiting: pending.length,
    avgWaitMin: waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null,
    perHour: since && hours >= 0.25 ? Math.round((answered.length / hours) * 10) / 10 : null,
  };
}

/** The next handles to show on air (skipping the one on screen). */
export function nextUp(groups: QueueGroup[], currentId: string | null, n = 3) {
  return groups.filter((g) => g.lead.id !== currentId).slice(0, n).map((g) => g.lead.viewer_handle + (g.all.length > 1 ? ` +${g.all.length - 1}` : ""));
}

/** The verdict text saved on a ticket (≤ 40 chars, the review limit). */
export function verdictText(mode: CreatorMode, side: PlayerLite[] | null, grade?: string) {
  if (mode === "lineup") return grade ? `LINEUP ${grade}` : null;
  if (!side?.length) return null;
  const names = side.map((p) => p.last).join(" + ");
  return (mode === "trade" ? `${names} WINS` : `START ${names}`).slice(0, 40);
}

/* ------------------------------------------------------------- hotkeys */

export type HotkeyAction = "blank" | "starting" | "brb" | "ending" | "question" | "player" | "compare" | "board" | "scores" | "reveal" | "next" | "skip" | "sideA" | "sideB";
export const HOTKEYS: { key: string; action: HotkeyAction; label: string }[] = [
  { key: "0", action: "blank", label: "Nothing on screen" },
  { key: "1", action: "starting", label: "Starting soon" },
  { key: "2", action: "brb", label: "Be right back" },
  { key: "3", action: "ending", label: "Ending" },
  { key: "q", action: "question", label: "Current question" },
  { key: "p", action: "player", label: "Player" },
  { key: "c", action: "compare", label: "Compare" },
  { key: "b", action: "board", label: "Board" },
  { key: "s", action: "scores", label: "Scores" },
  { key: " ", action: "reveal", label: "Reveal / hide the call" },
  { key: "Enter", action: "next", label: "Save the call & next" },
  { key: "x", action: "skip", label: "Skip" },
  { key: "ArrowLeft", action: "sideA", label: "Pick side A" },
  { key: "ArrowRight", action: "sideB", label: "Pick side B" },
];
export function hotkeyFor(key: string): HotkeyAction | null {
  return HOTKEYS.find((h) => h.key === key || h.key === key.toLowerCase())?.action ?? null;
}

/** A pairing key for the output screen: 20 url-safe characters. */
export function pairingKey(random: () => number = Math.random) {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from({ length: 20 }, () => abc[Math.floor(random() * abc.length)]).join("");
}
export const isPairingKey = (k: unknown): k is string => typeof k === "string" && /^[a-z2-9]{20}$/.test(k);
export const channelFor = (key: string) => `bb-stream-${key}`;
