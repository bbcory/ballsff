/**
 * What does each position get to DO, and does it matter? Plays whole pro games at every position with three thumbs
 * (nobody touching it, an ordinary one, a sharp one): bun scripts/career-nfl/audit.ts [games] [positions]
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { tables } from "../../src/lib/career/nfl/engine/tables";
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => ({ name: "", ab: save.teams[t]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save, t) });
const games = Number(process.argv[2] ?? 4);
const only = (process.argv[3] ?? "QB,RB,WR,TE,EDGE,LB,CB,S").split(",");
const T = tables() as any;
const chem = Number(process.env.CHEM ?? 60);
for (const pos of only) {
  for (const skill of [-1, 0.5, 0.95]) {
    const c: Record<string, number> = {};
    const add = (k: string, n = 1) => (c[k] = (c[k] ?? 0) + n);
    let [snaps, grade] = [0, 0];
    const lines: Record<string, number> = {};
    for (let i = 0; i < games; i++) {
      const s = T[pos].starters[i % T[pos].starters.length];
      const player: any = { id: "me-1", first: "A", last: "B", num: "1", town: "", origin: "", sport: "nfl", pos, age: 25, body: s.build.body, ceil: s.build.ceil, pie: s.build.pie, now: T[pos].start(s.build, 25), part: {}, points: 0, breaks: 0, look: {}, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 15 };
      const g = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 700 + i, player, us: side(i), them: side(i + 9), home: true, role: { starter: true, share: 1 }, trust: 60, chem } as any);
      const rng = makeRng(i + 1);
      for (let b = g.next(), n = 0; b && n < 400; b = g.next(), n++) {
        const d = b.down;
        const sim = d.sim;
        for (let k = 0; k < 2400 && !sim.result; k++) {
          if (sim.phase === "pre") sim.snap();
          else if (skill >= 0 || pos === "QB") autoStep(d, Math.max(skill, 0), rng);
          d.step();
        }
        const r = d.report();
        const kind = sim.o.play.kind;
        add(kind === "run" ? "runs" : "passes");
        if (r.result.kind === "sack") add("sacks");
        if (["pass", "inc", "int"].includes(r.result.kind)) { add("att"); if (r.result.kind === "pass") { add("cmp"); add("yds", r.result.yards); } if (r.result.kind === "int") add("int"); }
        add("secs", sim.t);
        for (const [k, v] of Object.entries(r.extra)) if (k !== "snaps") add(k, v);
        if (Math.abs(r.score) >= 0.5) add("mattered");
        if (kind === "run") add("runscore", r.score); else add("passscore", r.score);
        const l = r.line.replace(/\d+/g, "#").replace(/\b(by|to|on|Hit|Beaten by) [A-Z][\w'.-]+/g, "$1 X");
        lines[l] = (lines[l] ?? 0) + 1;
        snaps++;
        g.done(r);
      }
      const r = g.result();
      grade += r.grade;
      for (const [k, v] of Object.entries(r.stats)) add("s." + k, v);
    }
    const p = (k: string, n = snaps) => (((c[k] ?? 0) / Math.max(1, n)) * 100).toFixed(0) + "%";
    console.log(`\n${pos} ${skill < 0 ? "HANDS OFF" : skill < 0.7 ? "ORDINARY" : "SHARP"}  grade ${(grade / games).toFixed(0)}  snaps ${(snaps / games).toFixed(0)} (${p("runs")} runs, ${((c.runscore ?? 0) / (c.runs ?? 1)).toFixed(2)} a run / ${((c.passscore ?? 0) / (c.passes ?? 1)).toFixed(2)} a pass)  snap that mattered ${p("mattered")}  length ${((c.secs ?? 0) / snaps).toFixed(1)}s  QB ${p("cmp", c.att)} of ${((c.att ?? 0) / games).toFixed(0)}, ${((c.yds ?? 0) / (c.att || 1)).toFixed(1)} ya, int ${p("int", c.att)}, sack ${p("sacks", c.passes)}`);
    console.log("  a game: " + Object.entries(c).filter(([k]) => k.startsWith("s.")).map(([k, v]) => `${k.slice(2)} ${(v / games).toFixed(1)}`).join(", "));
    if (process.env.LINES !== "0") console.log("  " + Object.entries(lines).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${((v / snaps) * 100).toFixed(0)}% ${k}`).join(" | "));
  }
}
