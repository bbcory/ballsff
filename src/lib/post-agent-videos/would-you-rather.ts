/**
 * Would You Rather (social/templates/would-you-rather): 3-6 quick "A or B" rounds, a 3-second clock, then the
 * answer by the numbers. One episode is ONE format, never mixed (Cory): redraft rounds use the Lab's
 * rest-of-season points; dynasty rounds use dynasty trade values (extra.dynasty) and dynasty words
 * (picks, rookie class, long term), never "rest of season".
 */
import type { LabPlayer } from "@/lib/lab";
import type { BuildInput, BuildResult } from "./shared";
import { isRelevant } from "../post-agent-sense";
import { eyebrow, round1, seeded, shuffle } from "./shared";

export const id = "would-you-rather";
export const offseason = true;   // dynasty rounds work all year; redraft rounds need the season

interface Side { text: string; sub: string; value: number; players: Array<{ name: string; team: string; number?: number }> }
interface Round { tag: string; value_label: string; answer: "a" | "b" | "even"; a: Side; b: Side; why: string; ids: string[] }

const cmp = (a: number, b: number, even = 0.04): "a" | "b" | "even" => (Math.abs(a - b) / Math.max(1, a, b) <= even ? "even" : a > b ? "a" : "b");
const last = (n: string) => n.replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").split(" ").slice(-1)[0]!;

export function build(input: BuildInput): BuildResult {
  const { pool, recent, extra } = input;
  const rand = seeded(input.seed);
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const face = (p: LabPlayer) => ({ name: p.name, team: p.team, ...num(p) });
  // Players people roster and start (post-agent-sense): "Noah Gray or Charlie Kolar, rest of season?" isn't a question.
  const fresh = pool.players.filter((p) => !recent.has(p.id) && ["QB", "RB", "WR", "TE"].includes(p.pos) && isRelevant(p, input.intel));
  const inSeason = pool.weeksLeft > 0 && fresh.some((p) => p.ros > 0);
  const dyn = extra?.dynasty;
  const dynasty = !!dyn && Object.keys(dyn.players).length > 50 && (!inSeason || rand() < 0.4);
  const rounds: Round[] = [];
  const used = new Set<string>();
  const free = (...ps: LabPlayer[]) => ps.every((p) => !used.has(p.id));
  const take = (r: Round) => { r.ids.forEach((x) => used.add(x)); rounds.push(r); };

  if (dynasty) {
    const v = (p: LabPlayer) => dyn!.players[p.id] ?? 0;
    const ranked = fresh.filter((p) => v(p) > 0).sort((a, b) => v(b) - v(a));
    const picks = Object.entries(dyn!.picks).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]);
    const tag = "DYNASTY · LONG TERM", label = "DYNASTY VALUE";
    // 1. A star vs a bundle of picks worth about the same.
    for (const star of shuffle(ranked.slice(3, 25), rand)) {
      if (!free(star) || picks.length < 2) break;
      for (let i = 0; i < picks.length; i++) for (let j = i + 1; j < picks.length; j++) {
        const tot = picks[i]![1] + picks[j]![1];
        if (Math.abs(tot - v(star)) / v(star) < 0.2 && rounds.length < 1) {
          take({ tag, value_label: label, answer: cmp(v(star), tot), ids: [star.id],
            a: { text: star.name, sub: `${star.pos} · ${star.team}`, value: Math.round(v(star)), players: [face(star)] },
            b: { text: `${picks[i]![0]} + ${picks[j]![0]}`, sub: "Two rookie picks", value: Math.round(tot), players: [] },
            why: cmp(v(star), tot) === "a" ? "The sure thing wins. Barely." : cmp(v(star), tot) === "b" ? "Two swings beat one star here." : "Dead even. Contend or rebuild?" });
        }
      }
    }
    // 2. Young riser vs proven vet at the same position (ages from the Lab profile).
    const age = (p: LabPlayer) => input.intel.profile?.[p.id]?.age ?? null;
    for (const pos of shuffle(["WR", "RB", "QB", "TE"], rand)) {
      const young = ranked.find((p) => p.pos === pos && (age(p) ?? 99) <= 23 && free(p));
      const vet = young && ranked.find((p) => p.pos === pos && (age(p) ?? 0) >= 28 && free(p) && Math.abs(v(p) - v(young)) / v(young) < 0.35);
      if (young && vet && rounds.length < 3) {
        const ans = cmp(v(young), v(vet));
        take({ tag, value_label: label, answer: ans, ids: [young.id, vet.id],
          a: { text: young.name, sub: `${pos} · age ${age(young)}`, value: Math.round(v(young)), players: [face(young)] },
          b: { text: vet.name, sub: `${pos} · age ${age(vet)}`, value: Math.round(v(vet)), players: [face(vet)] },
          why: ans === "a" ? (rounds.length % 2 ? "Youth wins the long game." : "Buy young. The market agrees.") : ans === "b" ? "The vet still holds more value." : "Same value. Pick your window." });
      }
    }
    // 3. One stud vs two good starters.
    for (const stud of ranked.slice(0, 12)) {
      if (!free(stud) || rounds.length >= 5) continue;
      const mates = ranked.filter((p) => p.pos === stud.pos && free(p) && p.id !== stud.id && v(p) < v(stud) * 0.7);
      for (let i = 0; i < mates.length && rounds.length < 5; i++) for (let j = i + 1; j < mates.length; j++) {
        const tot = v(mates[i]!) + v(mates[j]!);
        if (Math.abs(tot - v(stud)) / v(stud) < 0.12) {
          const ans = cmp(v(stud), tot);
          take({ tag, value_label: label, answer: ans, ids: [stud.id, mates[i]!.id, mates[j]!.id],
            a: { text: stud.name, sub: `${stud.pos} · ${stud.team}`, value: Math.round(v(stud)), players: [face(stud)] },
            b: { text: `${last(mates[i]!.name)} + ${last(mates[j]!.name)}`, sub: `Two ${stud.pos}s`, value: Math.round(tot), players: [face(mates[i]!), face(mates[j]!)] },
            why: ans === "a" ? "Consolidate. Stars win titles." : ans === "b" ? "Depth wins on value." : "Even. Depends on your roster." });
          break;
        }
      }
    }
  } else {
    if (!inSeason) return { fail: "Redraft rounds need the season; no dynasty values were passed." };
    const tag = pool.weeksLeft === 1 ? "REDRAFT · THIS WEEK" : "REDRAFT · REST OF SEASON", label = pool.weeksLeft === 1 ? "PTS THIS WEEK" : `PTS, ${pool.weeksLeft} WEEKS`;
    const r = (p: LabPlayer) => round1(p.ros);
    const ranked = fresh.filter((p) => p.ros > 0 && p.games >= 4).sort((a, b) => b.ros - a.ros);
    // 1. Stud vs two lesser starters at his position.
    for (const stud of ranked.slice(0, 15)) {
      if (rounds.length >= 1) break;
      const mates = ranked.filter((p) => p.pos === stud.pos && p.id !== stud.id && p.ros < stud.ros * 0.75);
      outer: for (let i = 0; i < mates.length; i++) for (let j = i + 1; j < mates.length; j++) {
        const tot = round1(mates[i]!.ros + mates[j]!.ros);
        if (tot > stud.ros * 1.05 && tot < stud.ros * 1.5) {
          const ans = cmp(stud.ros, tot);
          take({ tag, value_label: label, answer: ans, ids: [stud.id, mates[i]!.id, mates[j]!.id],
            a: { text: stud.name, sub: `${stud.pos} · ${stud.team} · ${round1(stud.ppg)} PPG`, value: r(stud), players: [face(stud)] },
            b: { text: `${last(mates[i]!.name)} + ${last(mates[j]!.name)}`, sub: `Two ${stud.pos}s · ${round1(mates[i]!.ppg + mates[j]!.ppg)} PPG combined`, value: tot, players: [face(mates[i]!), face(mates[j]!)] },
            why: "More points. But it eats two lineup spots." });
          break outer;
        }
      }
    }
    // 2. Twins: same position, nearly the same rest of season.
    for (const pos of shuffle(["QB", "WR", "RB", "TE"], rand)) {
      if (rounds.length >= 2) break;
      const top = ranked.filter((p) => p.pos === pos && free(p)).slice(0, 10);
      for (let i = 0; i < top.length - 1; i++) {
        const a = top[i]!, b = top[i + 1]!;
        if (Math.abs(a.ros - b.ros) <= 1.5) {
          take({ tag, value_label: label, answer: "even", ids: [a.id, b.id],
            a: { text: a.name, sub: `${pos} · ${a.team} · ${round1(a.ppg)} PPG`, value: r(a), players: [face(a)] },
            b: { text: b.name, sub: `${pos} · ${b.team} · ${round1(b.ppg)} PPG`, value: r(b), players: [face(b)] },
            why: round1(Math.abs(a.ros - b.ros)) ? `${round1(Math.abs(a.ros - b.ros))} apart. Pick your fighter.` : "Dead even. Pick your fighter." });
          break;
        }
      }
    }
    // 3. Steady vs boom-or-bust with about the same total.
    const steady = ranked.filter((p) => free(p) && p.boom <= 15 && p.floor >= p.ppg * 0.6).slice(0, 20);
    for (const s of steady) {
      if (rounds.length >= 3) break;
      // Never a quarterback against a runner or receiver here: different lineup spots, not a real choice.
      const boom = ranked.find((p) => free(p) && p.id !== s.id && (p.pos === "QB") === (s.pos === "QB") && p.boom >= 35 && p.ppg >= 12 && Math.abs(p.ros - s.ros) / s.ros < 0.15);
      if (boom) {
        const ans = cmp(s.ros, boom.ros);
        take({ tag, value_label: label, answer: ans, ids: [s.id, boom.id],
          a: { text: s.name, sub: `Steady · floor ${round1(s.floor)}`, value: r(s), players: [face(s)] },
          b: { text: boom.name, sub: `Boom ${Math.round(boom.boom)}% of games · ceiling ${round1(boom.ceiling)}`, value: r(boom), players: [face(boom)] },
          why: ans === "even" ? "Same total. Floor or ceiling?" : ans === "a" ? "The steady guy scores more." : "The boom guy scores more." });
      }
    }
    // 4. Cross position: best QB left vs best RB or WR left.
    const qb = ranked.find((p) => p.pos === "QB" && free(p));
    const other = ranked.find((p) => (p.pos === "RB" || p.pos === "WR") && free(p) && qb && Math.abs(p.ros - qb.ros) / qb.ros < 0.25);
    if (qb && other) {
      const ans = cmp(qb.ros, other.ros);
      take({ tag, value_label: label, answer: ans, ids: [qb.id, other.id],
        a: { text: qb.name, sub: `QB · ${qb.team} · ${round1(qb.ppg)} PPG`, value: r(qb), players: [face(qb)] },
        b: { text: other.name, sub: `${other.pos} · ${other.team} · ${round1(other.ppg)} PPG`, value: r(other), players: [face(other)] },
        why: ans === "b" ? `The ${other.pos} scores more. Still want the QB?` : `${ans === "a" ? "The QB scores more" : "About the same"}. ${other.pos}s are harder to find.` });
    }
  }
  if (rounds.length < 3) return { fail: `Only ${rounds.length} good ${dynasty ? "dynasty" : "redraft"} rounds today.` };
  rounds.splice(4);   // 4 rounds max keeps the video under 40 seconds
  const fmtName = dynasty ? "dynasty" : "redraft";
  const data = {
    episode: input.episode, format: fmtName, eyebrow: eyebrow(`EP ${input.episode}`, fmtName),
    rounds: rounds.map(({ ids: _i, ...x }) => x), cta: `Comment your ${rounds.length} picks.`, cta_sub: `Like this: ${rounds.map((_, i) => (i % 2 ? "A" : "B")).join(" ")}. Then defend yourself.`,
  };
  const facts = {
    ids: [...new Set(rounds.flatMap((x) => x.ids))], format: fmtName, rounds: rounds.length, weeksLeft: pool.weeksLeft,
    answers: rounds.map((x) => ({ a: x.a.text, aSub: x.a.sub, aValue: x.a.value, b: x.b.text, bSub: x.b.sub, bValue: x.b.value, answer: x.answer, why: x.why, label: x.value_label })),
  };
  return {
    data, facts,
    ask: `This is "Would You Rather", a ${fmtName} TikTok with ${rounds.length} A-or-B rounds and a 3-second clock each. ${dynasty ? "Use dynasty words only (long term, picks, rookie class); never say rest of season." : "Use redraft words only (rest of season, this year); never mention picks or long term."}
caption: the TikTok caption, max 300 characters, gets viewers to comment their picks in order, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { rounds: Array<{ a: Side; b: Side; why: string; value_label: string }>; cta: string };
  return [d.cta, ...d.rounds.flatMap((r) => [r.value_label, r.a.sub, r.b.sub, `${r.a.value} ${r.b.value}`, r.why, r.a.text, r.b.text])];
}
