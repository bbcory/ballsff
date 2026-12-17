/**
 * Stat by Stat (social/templates/stat-by-stat): two players compared line by line, names hidden ("blind")
 * until the end. Pairs are picked to start an argument: nearly the same PPG with a big reputation gap
 * (Value Grade), or two teammates at one position. The verdict comes from the row score, never written.
 */
import type { LabPlayer } from "@/lib/lab";
import type { BuildInput, BuildResult } from "./shared";
import { isRelevant } from "../post-agent-sense";
import { eyebrow, mean, ordinal, pick, round1, seeded, shuffle, weeks } from "./shared";

export const id = "stat-by-stat";
export const offseason = false;

interface Row { label: string; a: number; b: number; better?: "high" | "low" }

function rowsFor(pos: string, aw: ReturnType<typeof weeks>, bw: ReturnType<typeof weeks>): Row[] {
  const per = (w: typeof aw, f: (x: (typeof aw)[number]) => number | null | undefined) => round1(mean(w.map((x) => f(x) ?? 0)));
  const tot = (w: typeof aw, f: (x: (typeof aw)[number]) => number | null | undefined) => Math.round(w.reduce((s, x) => s + (f(x) ?? 0), 0));
  const l3 = (w: typeof aw) => round1(mean(w.slice(-3).map((x) => x.ppr)));
  const high = (w: typeof aw) => round1(Math.max(0, ...w.map((x) => x.ppr)));
  const r: Row[] = [{ label: "PPR PER GAME", a: per(aw, (x) => x.ppr), b: per(bw, (x) => x.ppr) }];
  if (pos === "RB") r.push(
    { label: "CARRIES PER GAME", a: per(aw, (x) => x.car), b: per(bw, (x) => x.car) },
    { label: "TARGETS PER GAME", a: per(aw, (x) => x.tgt), b: per(bw, (x) => x.tgt) },
    { label: "RUSH YARDS PER GAME", a: per(aw, (x) => x.rushYd), b: per(bw, (x) => x.rushYd) },
  );
  else if (pos === "QB") r.push(
    { label: "RUSH YARDS PER GAME", a: per(aw, (x) => x.rushYd), b: per(bw, (x) => x.rushYd) },
    { label: "CARRIES PER GAME", a: per(aw, (x) => x.car), b: per(bw, (x) => x.car) },
  );
  else r.push(
    { label: "TARGETS PER GAME", a: per(aw, (x) => x.tgt), b: per(bw, (x) => x.tgt) },
    { label: "CATCHES PER GAME", a: per(aw, (x) => x.rec), b: per(bw, (x) => x.rec) },
    { label: "REC YARDS PER GAME", a: per(aw, (x) => x.recYd), b: per(bw, (x) => x.recYd) },
  );
  r.push(
    { label: "TOUCHDOWNS", a: tot(aw, (x) => x.tds), b: tot(bw, (x) => x.tds) },
    { label: "LAST 3 GAMES PPG", a: l3(aw), b: l3(bw) },
    { label: "BEST GAME", a: high(aw), b: high(bw) },
  );
  return r.filter((x) => x.a > 0 || x.b > 0).slice(0, 7);
}

export function build(input: BuildInput): BuildResult {
  const { pool, intel, recent, extra } = input;
  const rand = seeded(input.seed);
  // The agent's pool is already healthy, playing players only; both sides also have to be someone people start.
  const ok = pool.players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && weeks(intel, p.id).length >= 6 && !recent.has(p.id) && isRelevant(p, intel));
  type Pair = { a: LabPlayer; b: LabPlayer; kind: "blind" | "teammates"; score: number };
  const pairs: Pair[] = [];
  // "Same PPG" is judged on the same numbers the video prints (games played this season), not the pool's PPG.
  const ppgOf = new Map(ok.map((p) => [p.id, mean(weeks(intel, p.id).map((x) => x.ppr))]));
  for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
    const a = ok[i]!, b = ok[j]!;
    if (a.pos !== b.pos) continue;
    const gap = Math.abs(ppgOf.get(a.id)! - ppgOf.get(b.id)!);
    if (a.team === b.team && a.ppg >= 8 && b.ppg >= 8 && gap <= 2) pairs.push({ a, b, kind: "teammates", score: 3 - gap });
    else if (gap <= 0.6 && Math.abs(a.value - b.value) >= 22 && Math.min(a.ppg, b.ppg) >= 9) pairs.push({ a, b, kind: "blind", score: Math.abs(a.value - b.value) / 10 - gap });
  }
  if (!pairs.length) return { fail: "No good pair this week." };
  const kind = pairs.some((p) => p.kind === "blind") && (rand() < 0.75 || !pairs.some((p) => p.kind === "teammates")) ? "blind" : "teammates";
  const top = pairs.filter((p) => p.kind === kind).sort((x, y) => y.score - x.score).slice(0, 4);
  const chosen = pick(top, rand)!;
  // Coin flip which side the famous one sits on, so "Player A" isn't always the star.
  const [A, B] = rand() < 0.5 ? [chosen.a, chosen.b] : [chosen.b, chosen.a];
  const aw = weeks(intel, A.id), bw = weeks(intel, B.id);
  const rows = shuffle(rowsFor(A.pos, aw, bw).slice(1), rand);
  const all = [rowsFor(A.pos, aw, bw)[0]!, ...rows].slice(0, 6);
  if (all.length < 4) return { fail: "Not enough stats to compare." };
  const aWins = all.filter((r) => r.a > r.b).length, bWins = all.filter((r) => r.b > r.a).length;
  const verdict = aWins === bWins ? `DEAD EVEN, ${aWins}-${bWins}` : aWins > bWins ? `PLAYER A WINS ${aWins}-${bWins}` : `PLAYER B WINS ${bWins}-${aWins}`;
  const bio = (p: LabPlayer) => {
    const b = extra?.bios?.[p.id];
    return b?.round && b.year ? `${ordinal(b.round)} round, ${b.year}` : b?.year ? `Undrafted, ${b.year}` : `Value Grade ${p.value}`;
  };
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const side = (p: LabPlayer) => ({ name: p.name, team: p.team, pos: p.pos, ...num(p), meta: `${p.pos} · ${p.team} · ${bio(p)}` });
  const blind = kind === "blind";
  const lw = Math.max(...aw.map((w) => w.w), ...bw.map((w) => w.w));
  const data = {
    episode: input.episode, eyebrow: eyebrow(`EP ${input.episode}`, blind ? "BLIND" : "TEAMMATES", `${pool.season} PPR`),
    title_top: blind ? "SAME PPG." : `SAME ${A.team} ROOM.`, title_gold: "WHO YOU TAKING?",
    blind, blind_meta: `${A.pos} · ${pool.season}`, a: side(A), b: side(B), rows: all, verdict,
    cta: blind ? "Be honest: who'd you pick blind?" : "Who's the one to roster?", footnote: `${pool.season} regular season, through Week ${lw}`,
  };
  const facts = {
    ids: [A.id, B.id], kind, season: pool.season, playerA: { name: A.name, team: A.team, valueGrade: A.value, ppg: round1(A.ppg), games: aw.length },
    playerB: { name: B.name, team: B.team, valueGrade: B.value, ppg: round1(B.ppg), games: bw.length },
    rows: all, score: { a: aWins, b: bWins }, through: lw,
    draft: { a: extra?.bios?.[A.id] ?? null, b: extra?.bios?.[B.id] ?? null },
  };
  return {
    data, facts,
    ask: `This is "Stat by Stat", a TikTok comparing two ${A.pos}s line by line${blind ? " with the names hidden until the end" : ""}: Player A is ${A.name}, Player B is ${B.name}. The rows end ${verdict}.
caption: the TikTok caption, max 300 characters, ${blind ? "must not give away either name, " : ""}dares viewers to say who they'd take before the reveal, up to three hashtags at the end.`,
    ...(blind ? { forbid: [A.name, B.name] } : {}),
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { rows: Row[]; verdict: string; footnote: string; a: { meta: string }; b: { meta: string } };
  return [...d.rows.map((r) => `${r.a} ${r.b}`), d.verdict, d.footnote, d.a.meta, d.b.meta];
}
