/**
 * Waiver Wire Rundown (social/templates/waiver-wire): Tuesday's best adds and Wednesday's deeper ones, one card each.
 * The picks are the app's own waiver board (waiver-picks.ts: under 45% rostered, a real job, startable soon),
 * so the TikTok, the X waiver list and the Lab never disagree. On top of that every pick has to be playing
 * this week (info.ts playingThisWeek). Wednesday only takes players under 25% rostered.
 */
import type { LabPlayer } from "@/lib/lab";
import { depthChart } from "@/lib/player-context";
import { pickWaivers, waiverBoard } from "@/lib/waiver-picks";
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, round1 } from "./shared";
import { l3Of, playingThisWeek } from "./info";

export const id = "waiver-wire";
export const offseason = false;

const DEEP_MAX = 25;

/** Wednesday (Eastern) is the deep edition. */
const isDeep = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay() === 3;

/** "37% rostered; next up with X out; projects 12.3 a week" -> "Next up with X out". */
function whyOf(reason: string) {
  const part = reason.split("; ")[1] ?? "";
  return part ? part[0]!.toUpperCase() + part.slice(1) : "";
}

export function build(input: BuildInput): BuildResult {
  const { pool, intel, extra } = input;
  const all = input.league ?? pool.players;
  const deep = isDeep(input.day);
  const roles = depthChart(all as LabPlayer[], intel.usage);
  const board = waiverBoard(all as LabPlayer[], intel, roles)
    // (input.recent = this week's earlier waiver post: Wednesday's deep adds are new names.)
    .filter((w) => playingThisWeek(w.player, input.postAt) && !input.recent.has(w.player.id) && (!deep || w.rostered <= DEEP_MAX) && whyOf(w.reason));
  const picks = pickWaivers(board, 4);
  if (picks.length < 3) return { fail: `Only ${picks.length} waiver adds clear the bar${deep ? " under 25% rostered" : ""} this week.` };
  const wk = pool.week;
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const cards = picks.map((w, i) => {
    const p = w.player, l3 = l3Of(intel, p);
    return {
      rank: i + 1, name: p.name, team: p.team, pos: p.pos, ...num(p),
      rostered: `${Math.round(w.rostered)}% ROSTERED`, why: whyOf(w.reason),
      chips: [
        ...(l3 != null ? [{ label: "LAST 3", value: `${l3}` }] : []),
        { label: `WEEK ${wk} PROJ`, value: `${round1(p.week)}` },
      ],
    };
  });
  const data = {
    episode: input.episode, eyebrow: eyebrow(`WEEK ${wk}`, deep ? "DEEP ADDS" : "WAIVER WIRE"),
    title_top: deep ? "DEEP WAIVER ADDS" : "WAIVER WIRE", title_gold: `WEEK ${wk} PICKUPS`,
    sub: deep ? `Under ${DEEP_MAX}% rostered` : "Who to claim before your waivers run",
    picks: cards, cta: "Who's your top claim? Comments.", footnote: "Rostered % across outside leagues",
  };
  const facts = {
    ids: picks.map((w) => w.player.id), week: wk, deep, maxRostered: deep ? DEEP_MAX : 45,
    picks: picks.map((w, i) => ({ name: w.player.name, team: w.player.team, pos: w.player.pos, rostered: Math.round(w.rostered), proj: round1(w.player.week), last3: l3Of(intel, w.player), why: cards[i]!.why })),
  };
  return {
    data, facts,
    ask: `This is "Waiver Wire Rundown", a TikTok with this week's best waiver adds${deep ? " under 25% rostered" : ""}: ${picks.map((w) => w.player.name).join(", ")}.
caption: the TikTok caption, max 300 characters, names the adds, asks who viewers are claiming first, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { title_gold: string; sub: string; eyebrow: string; picks: Array<{ rostered: string; why: string; chips: Array<{ label: string; value: string }> }> };
  return [d.title_gold, d.sub, d.eyebrow, ...d.picks.flatMap((p) => [p.rostered, p.why, ...p.chips.flatMap((c) => [c.label, c.value])])];
}
