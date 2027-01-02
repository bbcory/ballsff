/**
 * Odd One Out (social/templates/odd-one-out): rounds of four players where three share something and one
 * doesn't. Categories: 20+ points last week, first-round picks, same college, rookies, 15+ PPG, age 29+.
 * Draft and college rounds need extra.bios; the rest come from the Lab snapshot.
 */
import type { LabPlayer } from "@/lib/lab";
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, lastWeek, ordinal, round1, seeded, shuffle, weekPts } from "./shared";

export const id = "odd-one-out";
export const offseason = true;

interface Round { prompt: string; odd: number; reveal: string; players: LabPlayer[]; stats: string[]; cat: string }

export function build(input: BuildInput): BuildResult {
  const { pool, intel, recent, extra } = input;
  const rand = seeded(input.seed);
  const W = lastWeek(pool, intel);
  // Known names only: a puzzle about players nobody has heard of isn't a puzzle.
  const known = pool.players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && p.value >= 55 && !recent.has(p.id));
  const used = new Set<string>();
  const avail = (xs: LabPlayer[]) => shuffle(xs.filter((p) => !used.has(p.id)), rand);
  const lastN = (n: string) => n.replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").split(" ").slice(-1)[0]!;
  const make = (cat: string, prompt: string, three: LabPlayer[], odd: LabPlayer, stat: (p: LabPlayer) => string, reveal: string): Round | null => {
    if (three.length < 3) return null;
    const four = shuffle([...three.slice(0, 3), odd], rand);
    return { cat, prompt, odd: four.indexOf(odd), reveal, players: four, stats: four.map(stat) };
  };
  const builders: Array<() => Round | null> = [
    () => {
      if (W < 1) return null;
      const pts = (p: LabPlayer) => weekPts(intel, p.id, W);
      const hot = avail(known.filter((p) => (pts(p) ?? 0) >= 20));
      const cold = avail(known.filter((p) => p.value >= 70 && pts(p) !== null && pts(p)! < 8))[0];
      return cold ? make("20+", `3 of these scored 20+ in Week ${W}. Who didn't?`, hot, cold, (p) => `${pts(p)}`, `${lastN(cold.name)}: ${pts(cold)} points`) : null;
    },
    () => {
      const b = extra?.bios;
      if (!b) return null;
      const firsts = avail(known.filter((p) => b[p.id]?.round === 1));
      const late = avail(known.filter((p) => b[p.id] && (b[p.id]!.round ?? 8) >= 4 && p.value >= 70))[0];
      if (!late) return null;
      const lb = b[late.id]!;
      const rd = (p: LabPlayer) => (b[p.id]?.round ? `RD ${b[p.id]!.round}` : "UDFA");
      return make("round1", "3 were 1st-round picks. Who wasn't?", firsts, late, rd,
        lb.round ? `${lastN(late.name)}: ${ordinal(lb.round)} round${lb.pick ? `, pick ${lb.pick}` : ""}` : `${lastN(late.name)}: undrafted`);
    },
    () => {
      const b = extra?.bios;
      if (!b) return null;
      // Some went to two ("LSU; Ohio State", the last one first): he belongs to the one he came from, and he is never the odd one
      // against a school he went to too (Jan 2 2027: Burrow as the one who wasn't at LSU).
      const schools = (p: LabPlayer) => (b[p.id]?.college ?? "").split(";").map((c) => c.trim()).filter(Boolean);
      const by = new Map<string, LabPlayer[]>();
      for (const p of known) { const c = schools(p)[0]; if (c) by.set(c, [...(by.get(c) ?? []), p]); }
      const school = shuffle([...by.entries()].filter(([, ps]) => ps.filter((p) => !used.has(p.id)).length >= 3), rand)[0];
      if (!school) return null;
      const odd = avail(known.filter((p) => schools(p).length && !schools(p).includes(school[0])))[0];
      return odd ? make("college", "3 went to the same college. Who didn't?", avail(school[1]), odd, (p) => schools(p)[0]!, `${lastN(odd.name)}: ${schools(odd)[0]}`) : null;
    },
    () => {
      const prof = intel.profile;
      if (!prof) return null;
      const rook = avail(known.filter((p) => prof[p.id]?.exp === 0));
      const vet = avail(known.filter((p) => (prof[p.id]?.exp ?? 0) >= 2 && (prof[p.id]?.age ?? 30) <= 24))[0];
      const yrs = (p: LabPlayer) => (prof[p.id]?.exp === 0 ? "ROOKIE" : `YEAR ${(prof[p.id]?.exp ?? 0) + 1}`);
      return vet ? make("rookies", "3 of these are rookies. Who isn't?", rook, vet, yrs, `${lastN(vet.name)}: year ${(prof[vet.id]!.exp ?? 0) + 1} in the league`) : null;
    },
    () => {
      const prof = intel.profile;
      if (!prof) return null;
      const old = avail(known.filter((p) => (prof[p.id]?.age ?? 0) >= 29));
      const young = avail(known.filter((p) => (prof[p.id]?.age ?? 99) <= 25 && p.value >= 75))[0];
      const age = (p: LabPlayer) => `AGE ${prof[p.id]?.age ?? "?"}`;
      return young ? make("age", "3 of these are 29 or older. Who isn't?", old, young, age, `${lastN(young.name)}: only ${prof[young.id]!.age}`) : null;
    },
    () => {
      const hi = avail(known.filter((p) => p.ppg >= 15 && p.games >= 5));
      const lo = avail(known.filter((p) => p.value >= 75 && p.ppg < 11 && p.games >= 5))[0];
      return lo ? make("ppg", "3 average 15+ PPG this season. Who doesn't?", hi, lo, (p) => `${round1(p.ppg)}`, `${lastN(lo.name)}: ${round1(lo.ppg)} a game`) : null;
    },
  ];
  const rounds: Round[] = [];
  for (const b of shuffle(builders, rand)) {
    if (rounds.length >= 3) break;
    const r = b();
    if (r) { r.players.forEach((p) => used.add(p.id)); rounds.push(r); }
  }
  if (rounds.length < 2) return { fail: "Couldn't build two good rounds." };
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const data = {
    episode: input.episode, eyebrow: eyebrow(`EP ${input.episode}`, `${pool.season}`), title_top: "ODD ONE", title_gold: "OUT",
    rounds: rounds.map((r) => ({ prompt: r.prompt, odd: r.odd, reveal: r.reveal, players: r.players.map((p, i) => ({ name: p.name, team: p.team, pos: p.pos, ...num(p), stat: r.stats[i]! })) })),
    cta: "How many did you get?", cta_sub: `Comment your score out of ${rounds.length}.`,
  };
  const facts = {
    ids: rounds.flatMap((r) => r.players.map((p) => p.id)), week: W, season: pool.season,
    rounds: rounds.map((r) => ({ category: r.cat, prompt: r.prompt, odd: r.players[r.odd]!.name, reveal: r.reveal, players: r.players.map((p, i) => ({ name: p.name, stat: r.stats[i] })) })),
  };
  return {
    data, facts,
    ask: `This is "Odd One Out", a TikTok with ${rounds.length} rounds of four players where one doesn't belong.
caption: the TikTok caption, max 300 characters, must not give away any answer, asks viewers for their score out of ${rounds.length}, up to three hashtags at the end.`,
    forbid: rounds.map((r) => r.players[r.odd]!.name),
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { rounds: Array<{ prompt: string; reveal: string; players: Array<{ stat: string }> }> };
  return d.rounds.flatMap((r) => [r.prompt, r.reveal, ...r.players.map((p) => p.stat)]);
}
