/**
 * Career · Football world — before the draft: an all-star showcase game, the combine, team interviews,
 * a private workout and picking one of three agents. Each step moves how teams see him; a mock draft
 * after each one feeds the draft graph.
 */
import type { RebuildSave } from "@/lib/rebuild/season";
import type { CareerPlayer, Fact, Todo } from "../../contract";
import { combineGrade, combineNumbers, combineZ, COMBINE_NAME, COMBINE_UNIT, enterClass, interested, runDraft, type CombineKey } from "./draft";
import { COMBINE_EVENTS, combineShift } from "./drills";
import { castName, setPerson } from "./run";
import type { NflWorld, PreState, SchedGame } from "./state";
import { rngFor } from "./util";

export const AGENTS = [
  { id: "deal", name: "The dealmaker", note: "Gets the most out of every contract." },
  { id: "brand", name: "The marketer", note: "Sponsors and followers come faster." },
  { id: "steady", name: "The straight shooter", note: "Keeps teams honest about you: interviews count a little more." },
];

const ANSWERS = [
  { id: "own", label: "Own the bad games", note: "Talk about what went wrong and what you fixed" },
  { id: "team", label: "Talk about the team", note: "Credit the guys around you" },
  { id: "sell", label: "Sell yourself", note: "Tell them you're the best player in the class" },
];

/** What each team wants to hear in a room: some like humble, some like a little edge. Seeded by team. */
function roomTaste(seed: number, ab: string): Record<string, number> {
  const r = rngFor(seed, "room", ab);
  const edge = r.next();
  return { own: 14 - edge * 6, team: 10, sell: -4 + edge * 16 };
}

export const newPre = (): PreState => ({ interviews: {}, workouts: [], done: [] });

export function showcaseGame(w: NflWorld): SchedGame {
  return { id: `g:${w.year}:pre:showcase`, when: "All-star week", vs: { name: "National all-stars", ab: "NAT", c: "#1f2937", c2: "#f59e0b" }, str: 72, home: true, neutral: true, kind: "showcase", name: "All-star showcase", stakes: "Every team's scouts are here" };
}

export function preTodos(w: NflWorld, p: CareerPlayer): Todo[] {
  const pre = w.pre as PreState;
  const save = w.pro?.league;
  const has = (k: string) => pre.done.includes(k);
  if (!has("showcase")) {
    const g = pre.showcase ?? showcaseGame(w);
    return [{ id: g.id, kind: "game", title: "All-star showcase", note: g.stakes ?? "Every team is watching" }];
  }
  if (!has("combine")) {
    // Each event is played (drills.ts). Quarterbacks don't bench.
    const left = COMBINE_EVENTS.filter((e) => !(e.k === "bench" && p.pos === "QB") && pre.scores?.[e.k] == null);
    const e = left[0];
    if (e) return [{ id: `pre:combine:${e.k}`, kind: "combine", title: `Combine: ${e.name}`, note: e.how }];
    return [{ id: "pre:combine", kind: "advance", title: "Combine results", note: "Every number against the players drafted at your position." }];
  }
  const teams = save ? interested(w, save, p).slice(0, 3) : [];
  for (const t of teams) {
    if (pre.interviews[t.ab] != null) continue;
    return [{ id: `pre:interview:${t.ab}`, kind: "choice", title: `Interview: ${t.name}`, note: "They ask about your worst game in college.", options: ANSWERS.map((a) => ({ id: a.id, label: a.label, note: a.note })) }];
  }
  if (!has("workout")) {
    const opts = (save ? interested(w, save, p) : []).map((t) => ({ id: t.ab, label: t.name, note: t.why }));
    return [{ id: "pre:workout", kind: "choice", title: "Private workout", note: "One team gets you alone for a day.", options: opts.length ? opts : [{ id: "none", label: "Skip it" }] }];
  }
  if (!has("agent")) {
    return [{ id: "pre:agent", kind: "choice", title: "Pick an agent", note: "Three agents want to sign you.", options: AGENTS.map((a) => ({ id: a.id, label: `${castName(w.seed, "agent", a.id)}, ${a.name.toLowerCase()}`, note: a.note })) }];
  }
  return [{ id: "pre:draft", kind: "draft", title: "Draft night", note: "Seven rounds. Every team has its own board." }];
}

/** A non-game predraft step. */
export function preAct(w: NflWorld, p: CareerPlayer, todo: string, option: string | undefined, facts: Fact[], notes: string[], score?: number) {
  const pre = w.pre as PreState;
  const save = w.pro?.league;
  if (todo.startsWith("pre:combine:")) {
    const k = todo.slice("pre:combine:".length);
    (pre.scores ??= {})[k] = Math.round(Math.max(0, Math.min(100, score ?? 50)));
    return;
  }
  if (todo === "pre:combine") {
    const skip: CombineKey[] = p.pos === "QB" ? ["bench"] : [];
    const shift = Object.fromEntries(Object.entries(pre.scores ?? {}).map(([k, v]) => [k, combineShift(v)])) as Partial<Record<CombineKey, number>>;
    const nums = combineNumbers(p, w.seed, skip, shift);
    pre.combine = nums as Record<string, number>;
    const g = combineGrade(combineZ(p.pos, nums));
    pre.combineGrade = g.letter;
    pre.done.push("combine");
    facts.push({ k: "combine", v: g.letter, t: `Combine grade: ${g.letter}` });
    const forty = nums.forty;
    if (forty != null) notes.push(`${COMBINE_NAME.forty}: ${forty.toFixed(2)}${COMBINE_UNIT.forty}`);
    notes.push(`Combine grade: ${g.letter}`);
  } else if (todo.startsWith("pre:interview:")) {
    const ab = todo.slice("pre:interview:".length);
    (pre.said ??= {})[ab] = option ?? "team";
    const taste = roomTaste(w.seed, ab);
    const steady = pre.agent === "steady" ? 1.25 : 1;
    pre.interviews[ab] = Math.round(Math.max(20, Math.min(100, 60 + (taste[option ?? "team"] ?? 0) * steady)));
    facts.push({ k: "interview", v: ab, t: `Interviewed with ${save?.teams.find((t) => t.ab === ab)?.n ?? ab}` });
    notes.push((pre.interviews[ab] ?? 60) >= 70 ? "That room liked you." : (pre.interviews[ab] ?? 60) < 55 ? "That one didn't land." : "Fine. Nothing more.");
  } else if (todo === "pre:workout") {
    if (option && option !== "none") pre.workouts.push(option);
    pre.done.push("workout");
    if (option && option !== "none") notes.push(`Worked out for ${save?.teams.find((t) => t.ab === option)?.n ?? option}.`);
  } else if (todo === "pre:agent") {
    const a = AGENTS.find((x) => x.id === option) ?? AGENTS[2];
    if (a) {
      pre.agent = a.id;
      const name = castName(w.seed, "agent", a.id);
      setPerson(w.cast, { role: "agent", name, note: a.name });
      facts.push({ k: "agent", v: name, t: `Signed with agent ${name}` });
    }
    pre.done.push("agent");
  }
  if (save) mock(w, save, p, labelOf(todo));
}

const labelOf = (todo: string) => (todo === "pre:combine" ? "After the combine" : todo.startsWith("pre:interview") ? "Interviews" : todo === "pre:workout" ? "Workouts" : todo === "pre:agent" ? "Final week" : "Showcase");

/** A mock draft on a copy of the league: where the draft world has him this week (it can be wrong). */
export function mock(w: NflWorld, save: RebuildSave, p: CareerPlayer, when: string) {
  const copy = structuredClone(save);
  enterClass(w, copy, p, injuriesOf(w));
  const res = runDraft(w, copy, p, w.seed + w.n, { mock: true });
  w.mocks.push({ when, pick: res.at });
  return res.at;
}

export const injuriesOf = (w: NflWorld) => w.injuries ?? 0;
