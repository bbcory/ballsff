/**
 * Career — a small stand-in for either sport's engine and world, so the shared core and screens can be built and tested
 * before the sports are finished. Local development and tests only (VITE_CAREER_MOCK=1): never in the published app.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import { HOOPS_ATTR_NAME, HOOPS_GROUPS, ORIGINS, CAREER_POSITIONS } from "../contract";
import type { BadgeDef, Body, Build, BuilderTable, CareerPlayer, CareerPos, CareerSport, DraftPick, EngineKit, Fact, GameResult, Ratings, SeasonLine, Slice, Stage, Step, Todo, WorldKit } from "../contract";
import { fill } from "../math";
import { skillSets } from "../pie";

const GROUPS: Record<CareerSport, { k: string; name: string; attrs: string[] }[]> = {
  nba: HOOPS_GROUPS,
  nfl: [
    { k: "arm", name: "Arm", attrs: ["thp", "ths", "thm", "thd"] },
    { k: "mob", name: "Movement", attrs: ["spd", "acc", "agi", "elu"] },
    { k: "min", name: "Mental", attrs: ["awr", "tup", "tor", "vis"] },
  ],
};
const NFL_NAME: Record<string, string> = { thp: "Arm power", ths: "Short accuracy", thm: "Medium accuracy", thd: "Deep accuracy", spd: "Speed", acc: "Acceleration", agi: "Agility", elu: "Elusiveness", awr: "Awareness", tup: "Under pressure", tor: "On the run", vis: "Vision" };

function table(sport: CareerSport, pos: CareerPos): BuilderTable {
  const groups = GROUPS[sport];
  const attrs = groups.flatMap((g) => g.attrs);
  const height: [number, number] = sport === "nba" ? ({ PG: [70, 78], SG: [73, 79], SF: [76, 82], PF: [78, 83], C: [80, 88] } as Record<string, [number, number]>)[pos]! : [69, 79];
  const fast = new Set(["spd", "acc", "agi", "elu", "swb", "hnd"]);
  const max = (k: string, b: Body) => Math.round(Math.max(70, Math.min(99, fast.has(k) ? 99 - Math.max(0, b.ht - height[0]) * 1.6 - Math.max(0, b.wt - 200) * 0.12 : 99 - Math.max(0, height[1] - b.ht) * (["blk", "idf", "drb", "orb", "str"].includes(k) ? 1.8 : 0.3))));
  const cost = (_: string, a: number, b: number) => {
    let n = 0;
    for (let v = a; v < b; v++) n += v < 70 ? 1 : v < 80 ? 1.5 : v < 90 ? 2.5 : 4;
    return n;
  };
  const top = (b: Build) => [...groups].sort((x, y) => avg(b.ceil, y.attrs) - avg(b.ceil, x.attrs))[0]!;
  const avg = (r: Ratings, ks: string[]) => ks.reduce((n, k) => n + (r[k] ?? 0), 0) / ks.length;
  const slice = (g: { k: string; name: string; attrs: string[] }): Slice => ({ k: g.k, name: g.name, attrs: g.attrs, main: { id: `m-${g.k}`, name: `${g.name} main`, icon: "target", note: "What it does." }, second: { id: `s-${g.k}`, name: `${g.name} second`, icon: "shield", note: "What it does." } });
  const t: BuilderTable = {
    pos, name: pos, groups,
    attrName: sport === "nba" ? HOOPS_ATTR_NAME : NFL_NAME,
    attrNote: Object.fromEntries(attrs.map((k) => [k, "What it does in a game, in one plain line."])),
    height,
    weight: (ht) => [Math.round(150 + (ht - 70) * 7), Math.round(205 + (ht - 70) * 8)],
    arm: (ht) => [ht, ht + 9],
    floor: () => 50, max, cost, pool: attrs.length * 34, open: { pool: attrs.length * 100, lead: 1.5, rest: 0.8, side: 1.4, offside: 0.8, every: 0.2, body: 0, price: [1, 0.2], legs: 1, scale: [1, 0] },
    links: sport === "nba" ? [{ a: "tp", b: "mid", ratio: 0.5 }] : [{ a: "thd", b: "thp", ratio: 0.4 }],
    pies: { skill: groups.slice(0, -1).map(slice), body: groups.slice(-1).map(slice), sets: { skill: skillSets(groups.slice(0, -1).map((g) => g.k), groups.slice(0, -1).map((g) => g.k)), body: [[100]] }, badges: Object.fromEntries(groups.flatMap((g, i) => g.attrs.slice(0, 2).map((k) => [`b-${k}`, i === groups.length - 1 ? "body" : g.k]))) },
    fill(b) {
      return fill(this, b);
    },
    overall: (r) => avg(r, attrs) * 0.4 + [...groups].map((g) => avg(r, g.attrs)).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) * 0.3,
    archetype: (b) => ({ name: `${top(b).name} first`, note: "Named from where the points went." }),
    effects: () => [{ label: "What it changes", v: "+5%" }],
    fills: () => ["Make good plays"],
    lasts: () => "3 snaps",
    unlocks: (k) => [{ at: 75, kind: "animation", label: `${t.attrName[k]} moves` }, { at: 85, kind: "badge", label: "Gold badge" }],
    like: () => ["Player one", "Player two", "Player three"],
    starters: [],
    start: (b, age) => Object.fromEntries(attrs.map((k) => [k, Math.round(Math.min(b.ceil[k] ?? 50, 42 + ((b.ceil[k] ?? 50) - 42) * (age >= 25 ? 1 : 0.45)))])),
  };
  const mid: Body = { ht: Math.round((height[0] + height[1]) / 2), wt: 205, arm: 80, hand: "right" };
  t.starters = groups.slice(0, 4).map((g) => ({ name: `${g.name} star`, note: `Most of the points in ${g.name.toLowerCase()}.`, build: { pos, body: mid, ceil: Object.fromEntries(attrs.map((k) => [k, Math.min(max(k, mid), g.attrs.includes(k) ? 92 : 72)])) } }));
  return t;
}

const badge = (id: string, name: string, group: string, k: string): BadgeDef => ({ id, name, group, note: "What it does in a game.", earn: "Do the thing it's named for", kind: "skill", tiers: [60, 70, 80, 88, 94].map((v, i) => ({ need: { [k]: v }, text: `Step ${i + 1}`, xp: [20, 60, 140, 280, 500][i]! })), cost: [1, 2, 3, 5, 7] });

export function mockEngine(sport: CareerSport): EngineKit {
  const groups = GROUPS[sport];
  return {
    sport,
    tables: Object.fromEntries(CAREER_POSITIONS[sport].map((p) => [p, table(sport, p)])),
    badges: groups.flatMap((g) => g.attrs.slice(0, 2).map((k) => badge(`b-${k}`, `${sport === "nba" ? HOOPS_ATTR_NAME[k as keyof typeof HOOPS_ATTR_NAME] : NFL_NAME[k]} ace`, g.name, k))),
    anims: groups.flatMap((g) => [{ id: `${g.k}-a`, slot: g.k, slotName: g.name, name: "Plain", need: {}, free: true }, { id: `${g.k}-b`, slot: g.k, slotName: g.name, name: "Flashy", need: { [g.attrs[0]!]: 80 } }]),
    growth: { groups: Object.fromEntries(groups.map((g) => [g.k, Object.fromEntries(g.attrs.map((a) => [a, 1 / g.attrs.length]))])), age: (_, a) => ({ gain: a < 23 ? 1.4 : a < 27 ? 1 : a < 31 ? 0.5 : 0.3, fade: a < 31 ? 0 : (a - 30) * 0.6 }), physical: ["spd", "acc", "agi", "vrt"] },
    badgesOf: () => ({}),
  };
}

interface MockWorld {
  seed: number;
  year: number;
  stage: Stage;
  week: number;
  w: number;
  l: number;
  offers: number;
  lines: SeasonLine[];
  stats: Record<string, number>;
  gp: number;
  school: string | null;
  drafted: DraftPick[] | null;
  pick: number;
}
const TEAMS = { hs: ["Northside", "NS", "#7a2d2d", "#e8d9a0"], college: ["Tennessee", "TENN", "#ff8200", "#ffffff"], pro: ["Cincinnati Bengals", "CIN", "#fb4f14", "#000000"], hoops: ["Utah Jazz", "UTAH", "#3e2680", "#79a3dc"] } as const;
const WEEKS: Record<Stage, number> = { hs: 5, college: 6, predraft: 1, pro: 6, retired: 0 };

export function mockWorld(sport: CareerSport): WorldKit<MockWorld> {
  const teamOf = (w: MockWorld) => {
    const [name, ab, c, c2] = w.stage === "hs" ? TEAMS.hs : w.stage === "pro" ? (sport === "nba" ? TEAMS.hoops : TEAMS.pro) : TEAMS.college;
    return { name, ab, c, c2 };
  };
  const todosOf = (w: MockWorld): Todo[] => {
    if (w.stage === "hs" && w.week >= WEEKS.hs) return [{ id: "commit", kind: "decision", title: "Signing day", note: "Three schools are waiting.", options: [{ id: "Tennessee", label: "Tennessee", c: "#ff8200", note: "Need a starter now" }, { id: "Ohio State", label: "Ohio State", c: "#bb0000", note: "Deep at your spot" }, { id: "Vanderbilt", label: "Vanderbilt", c: "#866d4b", note: "You'd play right away" }] }];
    if (w.stage === "college" && w.week >= WEEKS.college) return [{ id: "stay", kind: "decision", title: "Stay or go", options: [{ id: "stay", label: "Come back another year" }, { id: "declare", label: "Enter the draft" }] }];
    if (w.stage === "predraft") return [{ id: "draft", kind: "draft", title: "Draft night" }];
    if (w.stage === "pro" && w.week >= WEEKS.pro) return [{ id: "next", kind: "advance", title: "Next season" }];
    if (w.stage === "retired") return [];
    return [{ id: `g${w.week}`, kind: "game", title: `Week ${w.week + 1}`, note: "at Riverside" }, { id: `c${w.week}`, kind: "choice", title: "Your week", options: [{ id: "film", label: "Film room", note: "Two training points" }, { id: "rest", label: "Rest", note: "Less wear" }] }];
  };
  const line = (w: MockWorld, p: CareerPlayer): SeasonLine => ({ season: w.year, stage: w.stage, team: teamOf(w).name, ab: teamOf(w).ab, gp: w.gp, gs: w.gp, stats: w.stats, record: `${w.w}-${w.l}`, finish: w.w > w.l ? "Made the playoffs" : "Missed the playoffs", awards: w.w >= 5 ? ["All-conference"] : [], ovr: Math.round(Object.values(p.now).reduce((a, b) => a + b, 0) / Object.keys(p.now).length) });
  return {
    sport,
    origins: ORIGINS.map((o) => ({ ...o })),
    create: ({ seed, year }) => ({ seed, year, stage: "hs", week: 0, w: 0, l: 0, offers: 0, lines: [], stats: {}, gp: 0, school: null, drafted: null, pick: 0 }),
    now: (w) => ({ stage: w.stage, season: w.year, when: w.stage === "retired" ? "Retired" : `Week ${w.week + 1}`, team: w.stage === "predraft" ? null : teamOf(w), todos: todosOf(w) }),
    act: (w, p, todo, input): Step<MockWorld> => {
      if (todo.startsWith("c")) {
        if (todo === "commit") {
          const school = input?.option ?? "Tennessee";
          return { world: { ...w, stage: "college", week: 0, w: 0, l: 0, gp: 0, stats: {}, year: w.year + 1, school, lines: [...w.lines, line(w, p)] }, facts: [{ k: "commit", v: school, t: `Signed with ${school}` }, { k: "stage", v: "college" }], player: { age: p.age + 1 }, notes: ["Welcome to college."] };
        }
        return { world: w, facts: [], player: input?.option === "rest" ? { wear: Math.max(0, p.wear - 8) } : { points: 2 }, notes: [] };
      }
      if (todo === "stay") {
        const lines = [...w.lines, line(w, p)];
        if (input?.option === "declare") return { world: { ...w, stage: "predraft", week: 0, lines }, facts: [{ k: "declare" }, { k: "stage", v: "predraft" }] };
        return { world: { ...w, week: 0, w: 0, l: 0, gp: 0, stats: {}, year: w.year + 1, lines }, facts: [{ k: "stay" }], player: { age: p.age + 1 } };
      }
      if (todo === "draft") {
        const pick = 1 + makeRng(mixSeed(w.seed, "pick")).int(60);
        const drafted: DraftPick[] = Array.from({ length: 64 }, (_, i) => ({ round: 1 + Math.floor(i / 32), pick: i + 1, team: "Team " + (i + 1), ab: "T" + (i + 1), c: "#445566", name: i + 1 === pick ? `${p.first} ${p.last}` : `Prospect ${i + 1}`, pos: i + 1 === pick ? p.pos : "WR", from: "State", ...(i + 1 === pick ? { me: true, say: "They needed one, and he was still there." } : {}) }));
        return { world: { ...w, stage: "pro", week: 0, w: 0, l: 0, gp: 0, stats: {}, year: w.year + 1, drafted, pick }, facts: [{ k: "draft.pick", v: pick, t: `Picked number ${pick}` }, { k: "stage", v: "pro" }], player: { age: p.age + 1 } };
      }
      const age = p.age + 1;
      const over = age >= 37;
      return { world: { ...w, week: 0, w: 0, l: 0, gp: 0, stats: {}, year: w.year + 1, stage: over ? "retired" : "pro", lines: [...w.lines, line(w, p)] }, facts: over ? [{ k: "retire" }] : [], player: { age } };
    },
    ask: (w, p, todo, mode) => ({ sport, mode, level: w.stage === "hs" ? "hs" : w.stage === "pro" ? "pro" : "college", seed: mixSeed(w.seed, `${w.year}${w.stage}${todo}`), player: p, us: { ...teamOf(w), ovr: 75, roster: [] }, them: { name: "Riverside", ab: "RIV", c: "#1c5f9e", c2: "#ffffff", ovr: 74, roster: [] }, home: w.week % 2 === 0, role: { starter: true, share: 0.9 }, trust: 50, chem: 50, stakes: "Scouts are here" }),
    sim: (a): GameResult => {
      const rng = makeRng(a.seed);
      const q = Object.values(a.player.now).reduce((x, y) => x + y, 0) / Object.keys(a.player.now).length;
      const grade = Math.round(Math.max(20, Math.min(99, 64 + (q - 62) * 0.8 + rng.normal() * 13)));
      const won = rng.next() < 0.3 + grade / 200;
      const s = sport === "nba" ? [70 + rng.int(20), 60 + rng.int(10)] : [24 + rng.int(14), 10 + rng.int(12)];
      return { mode: a.mode, won, score: (won ? s : [s[1]!, s[0]!]) as [number, number], stats: sport === "nba" ? { min: 32, pts: Math.max(2, Math.round(grade / 3.4)), reb: 5, ast: rng.int(11), tov: rng.int(7), fga: 15, blk: rng.int(3) } : { cmp: 18, att: 29, pyd: Math.round(grade * 3.4), ptd: rng.int(4), int: rng.int(3) }, grade, plays: 60, growth: GROUPS[sport].map((g) => ({ group: g.k, amount: grade / 18 })), badgeXp: Object.fromEntries(mockEngine(sport).badges.map((b) => [b.id, grade / 25])), fired: {}, wear: 2, moments: grade > 88 ? [{ k: "clutch", text: "Won it at the end" }] : [] };
    },
    played: (w, p, _t, r) => {
      const stats = { ...w.stats };
      for (const [k, v] of Object.entries(r.stats)) stats[k] = (stats[k] ?? 0) + v;
      const next = { ...w, week: w.week + 1, w: w.w + (r.won ? 1 : 0), l: w.l + (r.won ? 0 : 1), stats, gp: w.gp + 1 };
      const facts: Fact[] = [{ k: r.won ? "game.win" : "game.loss", v: "RIV" }];
      if (w.stage === "hs") facts.push({ k: "stars", v: r.grade > 80 ? 4 : 3 });
      if (w.stage === "hs" && r.grade > 66) facts.push({ k: "offer", v: ["Tennessee", "Ohio State", "Vanderbilt", "Duke", "Kansas"][w.week]!, t: "A new offer" });
      if (w.stage !== "hs" && w.week === 0) facts.push({ k: "starter" });
      return { world: next, facts, player: { wear: Math.max(0, p.wear - 1.5) }, notes: r.grade > 85 ? ["Coach moved you up."] : [] };
    },
    season: (w) => ({ schedule: Array.from({ length: WEEKS[w.stage] }, (_, i) => ({ when: `Week ${i + 1}`, vs: "Riverside", ab: "RIV", home: i % 2 === 0, ...(i < w.week ? { result: "28-14", won: i < w.w } : {}), ...(i === w.week ? { next: true } : {}) })), stats: w.stats, standing: `${w.w}-${w.l}, second in the division`, table: [{ name: "Riverside", ab: "RIV", rec: "5-1" }, { name: teamOf(w).name, ab: teamOf(w).ab, rec: `${w.w}-${w.l}`, me: true }], depth: [{ name: "You", ovr: 70, year: "Fr", me: true }, { name: "D. Hale", ovr: 68, year: "Jr" }], trust: [{ who: "Head coach", v: 55 }, { who: "Position coach", v: 62 }], awards: [{ name: "Player of the year", odds: "Fifth" }] }),
    history: (w) => w.lines,
    people: () => [{ role: "coach", name: "Coach Hartwell", trust: 55 }, { role: "posCoach", name: "Coach Bright", trust: 62 }],
    draft: (w) => (w.stage === "college" || w.stage === "predraft" ? { grade: 74, proj: [18, 40], line: Array.from({ length: w.week + 1 }, (_, i) => ({ when: `Week ${i + 1}`, pick: 60 - i * 6 })), up: ["Production against good teams"], down: ["One year as a starter"], teams: [{ name: "Cincinnati Bengals", ab: "CIN", c: "#fb4f14", why: "Thin at your spot" }] } : null),
    draftNight: (w) => w.drafted,
    gear: [{ k: "shoe", name: "Shoes", group: "Feet", kind: "pick", options: [{ id: "low", name: "Low" }, { id: "high", name: "High" }] }, { k: "shoeColor", name: "Shoe color", group: "Feet", kind: "color" }, { k: "sleeve", name: "Arm sleeve", group: "Arms", kind: "pick", options: [{ id: "none", name: "None" }, { id: "left", name: "Left" }, { id: "both", name: "Both" }] }],
    card: (w) => ({ team: w.stage === "predraft" ? "Draft prospect" : teamOf(w).name, ab: teamOf(w).ab, c: teamOf(w).c, c2: teamOf(w).c2, when: w.stage === "hs" ? "Senior year" : `${w.year}`, line: `${w.w}-${w.l}` }),
  };
}
