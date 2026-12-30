/** The fair rules (lib/career/fair.ts) off and on: the same careers from the first high school game to the end of the first college season, every game played by a scripted thumb.
 *    bun scripts/career-review/fair-count.ts <QB|RB|WR|TE|LB> <thumb 0-1> <careers> [first] */
import { readFileSync } from "node:fs";
import { CHART, GRADES, SCOUTS } from "@/lib/career/fair";
import { act, askFor, beforeGame, finishGame, newCareer, reply, type Kit } from "@/lib/career/core";
import { blankBuild } from "@/lib/career/math";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { makeRng } from "@/lib/games/rng";
import { thumbDown } from "../gameday/thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos = "QB", thumb = "0.55", many = "6", first = "0"] = process.argv.slice(2), SKILL = Number(thumb), N = Number(many);
const WM = await import("@/lib/career/nfl/world");
await WM.ready().catch(() => {}), (await import("@/lib/career/nfl/world/world")).setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
const k: Kit = { engine: (await import("@/lib/career/nfl/engine")).engine!, world: WM.world!, scenes: [] }, t = k.engine.tables[pos as "QB"]! as any, roles = rolesOf(t);
const letter = (g: number) => (g >= 80 ? "A" : g >= 63 ? "B" : g >= 51 ? "C" : "D");
const { starsShown } = (await import("@/lib/career/nfl/world/hs")) as any;
for (const on of [false, true]) {
  // (ONLY=scouts: that one by itself.)
  [GRADES.honest, SCOUTS.honest, CHART.honest] = ["grades", "scouts", "chart"].map((x) => on && (!process.env["ONLY"] || process.env["ONLY"] === x)) as [boolean, boolean, boolean];
  const stars: number[] = [], hs: number[] = [], col: number[] = [], start: string[] = [], letters: Record<string, number> = {}, odd: string[] = [], ends: string[] = [];
  let wins = 0, two = 0;
  for (let i = Number(first); i < Number(first) + N; i++) {
    const cut = t.pies.sets.skill[i % t.pies.sets.skill.length], role = roles[i % roles.length]!, build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, cut, t.pies.sets.body[0])), role);
    let s: any = newCareer(k, "nfl", 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: "open", build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} }, gear: {} } as never, 2023, 21 + i * 17, 0, true);
    s = { ...s, player: { ...s.player, scouts: true } };
    const rng = makeRng(i * 31 + 5), drain = () => { for (let g = 0; g < 80 && s.story.queue.length; g++) { const q = s.story.queue[0]; s = reply(k, s, q.id, q.choices?.[0]?.id); } };
    drain();
    let games = 0, came = 0, place = 0, won = 0;
    for (let n = 0; n < 200; n++) {
      const now = k.world.now(s.world, s.player), td = now.todos[0];
      if (!td || (now.stage !== "hs" && now.stage !== "college") || came >= 8) break;
      if (now.stage === "college" && !place) place = s.world.col?.depth?.length ? s.world.col.depth.findIndex((x: string) => !s.world.col.roster.some((r: any) => r.id === x)) + 1 : 0;
      if (td.kind !== "game") {
        const open = (td.options ?? []).filter((x: any) => !x.locked), many = (td as any).many?.n;
        s = act(k, s, td.id, { option: (td.id === "c:redshirt" ? open.find((x: any) => /play/i.test(x.id + x.t)) : null)?.id ?? open[0]?.id, ...(many ? { options: open.slice(0, many).map((x: any) => x.id) } : {}), score: 60 } as never).save;
        drain();
        continue;
      }
      s = beforeGame(k, s, td.id), drain();
      const ask = askFor(k, s, td.id, "full"), g: any = new CareerSession(ask, { rotate: true });
      g.arcade = [0, 0];
      for (let b = g.next(), q = 0; b && q < 400; b = g.next(), q++) { if (b.ready && g.takeOver()) b = g.next() ?? b; g.done(thumbDown(b.down, SKILL, rng)); }
      const r = g.result(), high = now.stage === "hs";
      (high ? hs : col).push(r.grade), (letters[letter(r.grade)] = (letters[letter(r.grade)] ?? 0) + 1);
      const v = (x: string) => r.stats[x] ?? 0, yds = v("pyd") + v("ryd") + v("recyd"), td_ = v("ptd") + v("rtd") + v("rectd");
      if (odd.length < 400) odd.push(`${r.grade}|${yds}|${td_}`);
      if (high) (games++, (wins += +r.won), (won += +r.won));
      const out = finishGame(k, s, td.id, ask, r);
      s = out.save, drain();
      if (!high) {
        came++;
        const spot = s.world.col.depth.findIndex((x: string) => !s.world.col.roster.some((r: any) => r.id === x)) + 1;
        if (came === 8) ends.push(`${place}>${spot}`);
        if (out.notes.some((x: any) => /named you a starter/.test(typeof x === "string" ? x : (x.t ?? "")))) start.push(`${place}th:${came}`);
      } else if (games === 2) stars.push(starsShown(s.world.hs.stars)), won === 2 && (two += +(stars.at(-1)! < 3));
    }
  }
  const avg = (l: number[]) => (l.reduce((a, b) => a + b, 0) / Math.max(1, l.length)).toFixed(1), sd = (l: number[]) => { const m = Number(avg(l)); return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, l.length)).toFixed(1); };
  const big = odd.map((x) => x.split("|").map(Number) as [number, number, number]).sort((a, b) => b[1] / 10 + 6 * b[2] - a[1] / 10 - 6 * a[2]), top = big.slice(0, Math.ceil(big.length / 5)), low = big.slice(-Math.ceil(big.length / 5));
  console.log(`FAIR ${pos} ${SKILL} ${on ? "ON " : "off"} | grade hs ${avg(hs)} (±${sd(hs)}) college ${avg(col)} (±${sd(col)}), best fifth of the box scores ${avg(top.map((x) => x[0]))} (lowest ${Math.min(...top.map((x) => x[0]))}), poorest fifth ${avg(low.map((x) => x[0]))} (highest ${Math.max(...low.map((x) => x[0]))}), letters ${JSON.stringify(letters)} | stars after school ${[1, 2, 3, 4, 5].map((x) => `${x}:${stars.filter((y) => y === x).length}`).join(" ")}, won both and under three ${two}, school wins ${wins} | became a starter (place he came with : game) ${start.join(" ")} of ${N}; from place to place in 8 games ${ends.join(" ")}`);
}
process.exit(0);
