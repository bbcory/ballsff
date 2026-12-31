/**
 * Arcade career: what does one takeover do to a season? The same man and the same nights, the old way (LIVE empty) and the new (its kind in LIVE).
 *   bun scripts/gameday/takeover-season.ts <takeover id> <PG|SG|SF|PF|C> [seasons] [games a season] [first seed]
 * He is a finished man out of the open builder. It fills as it does in the game and the thumb (sharp or ordinary) turns it on. One process, no browser.
 * What the thumb has to learn for a kind is in takeover-teach/<kind>.ts, so two people never write in the same lines.
 */
import { toGame } from "@/lib/career/nba/engine/player";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { askFor, mePlayer } from "@/lib/career/nba/engine/made-up";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { blankBuild } from "@/lib/career/math";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { mem, LIVE, OWN, type OwnId } from "@/lib/rebuild/nba/play/takeovers/base";
import type { Teach } from "./takeover-teach/types";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [id = "sig.lockin", pos = "SG", S = "2", G = "82", first = "1", arms = "none,old,new", hands = "sharp"] = process.argv.slice(2);
/** "sharp": a very good thumb. "ordinary": most people. It sees what its one thing offers only half the time. */
// (The rules are the app's own for a career game, career/nba/engine/game-screen.tsx: gold on his jump shots and Park's defense; no reading test.)
const sees = (n: number) => hands !== "ordinary" || Math.abs(Math.sin(Math.floor(n / 45) * 12.9898) * 43758.5453) % 1 < 0.5;
if (!(id in OWN)) throw new Error(`no such takeover: ${id}`);
const kind = OWN[id as OwnId].kind;
const teach: Teach | undefined = await import(`./takeover-teach/${kind}.ts`).then((m) => m.teach).catch(() => undefined);
const at = ["PG", "SG", "SF", "PF", "C"].indexOf(pos);
const table = TABLES[pos as "PG"] as any;
// A finished man the open builder really makes: the pie that is most about this kind, its points spent for the role that wants them most.
const slice = table.pies.skill.find((x: any) => x.k === kind);
const most = <T>(all: readonly T[], worth: (x: T) => number) => all.reduce((a, b) => (worth(b) > worth(a) ? b : a));
const skill = most<number[]>(table.pies.sets.skill, (c) => c[table.pies.skill.indexOf(slice)]!);
const pie = { ...pieOf(table, skill, table.pies.sets.body[0]), open: true, main: id } as any;
const role = most(rolesOf(table), (r: any) => slice.attrs.reduce((a: number, k: string) => a + (r.weight[k] ?? 0), 0));
const build = spendFor(table, scratch(table, blankBuild(table).body, pie), role);
const base = mePlayer(at, 1, 26);
// (OVR=97: every rating up together until the man is that good. REAL=0|1|2: what their man does about his hands, `GameTune.thief`; left out, as the game has it.)
const made = { ...build.ceil } as Record<string, number>;
for (let n = 0; n < 60 && table.overall({ ...base.now, ...made }) < Number(process.env.OVR ?? 0); n++) for (const k in made) made[k] = Math.min(99, made[k]! + 1);
const player = { ...base, body: build.body, ceil: { ...base.ceil, ...made }, now: { ...base.now, ...made }, open: true, sig: id, pie } as any;
/** "opp" is what the other side scored: what a stopper is for. */
const KEYS = ["pts", "reb", "ast", "stl", "blk", "tpm", "opp", "tpa", "handTpm", "handTpa", "handStl", "handSec", "handOrb"] as const;
const TOP: Partial<Record<(typeof KEYS)[number], number>> = { pts: 4029, reb: 2149, ast: 1164, stl: 301, blk: 456, tpm: 402 };
{
  const cx = toGame(player).cx!;
  console.log(`${id} (${OWN[id as OwnId].name}) ${pos} ${hands} thumb · overall ${table.overall(player.now)} ${role.name ?? role.k ?? ""} · carries sig ${cx.sig} kind ${cx.kind} rare ${cx.rare ?? cx.b?.[id]} · teaching file ${teach ? "yes" : "none"}`);
}
/** "none": the same man who never turns it on, to see what is the man and what is the takeover. */
for (const arm of arms.split(",")) {
  LIVE.clear();
  if (arm === "new") LIVE.add(kind);
  const all: Record<string, number>[] = [];
  let lit = 0;
  /** Times its one thing happened while it was on, and the shots that went up then. */
  let moments = 0, shots = 0, last: unknown = null, seen = 0;
  for (let y = 0; y < Number(S); y++) {
    const sum: Record<string, number> = Object.fromEntries(KEYS.map((k) => [k, 0]));
    for (let i = 0; i < Number(G); i++) {
      const seed = Number(first) * 100000 + y * 1000 + i;
      const g = new CareerGame(askFor("full", seed, { player, role: { starter: true, share: 0.85 }, trust: 90, chem: 70 }), { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, thief: Number(process.env.REAL ?? 2) || undefined } as any);
      const rng = makeRng(seed + 17);
      while (g.carry()) {
        const h = g.hoop as any;
        const thumb = new WholeThumb(h, h.career.team, rng, hands as "sharp", hands as "sharp");
        let was = 0;
        for (let q = 0; q < 32400; q++) {
          if (arm !== "none" && h.sigReady && h.phase === "live" && h.takeOver()) was++;
          if (h.n < h.sigUntil) {
            const mom = mem(h).mom;
            if (mom && mom !== last) (last = mom), moments++;
            for (; seen < h.events.length; seen++) if (h.events[seen].k === "release") shots++;
          } else seen = h.events.length;
          if (!(sees(h.n) && teach?.(h, id as OwnId, rng))) thumb.press();
          if (g.tick()) break;
        }
        lit += was;
        g.settle();
      }
      const res = g.result();
      const hand = (g as any).byHand;
      /** hand*: of it, what the thumb did itself, and for how many seconds. */
      const st = { ...(res.stats as any), opp: res.score[1], handTpm: hand.tpm, handTpa: hand.tpa, handStl: hand.stl, handSec: hand.sec, handOrb: hand.orb };
      for (const k of KEYS) sum[k]! += st[k] ?? 0;
    }
    all.push(sum);
  }
  const n = all.length;
  console.log(`  ${arm.padEnd(4)} · turned on ${(lit / (n * Number(G))).toFixed(2)} a game · moments ${(moments / Math.max(1, lit)).toFixed(2)} a lit spell, shots ${(shots / Math.max(1, lit)).toFixed(1)} · ` + KEYS.map((k) => {
    const avg = all.reduce((a, s) => a + s[k]!, 0) / n, best = Math.max(...all.map((s) => s[k]!)), per = 82 / Number(G);
    return `${k} ${(avg * per).toFixed(0)} (best ${(best * per).toFixed(0)}${best * per > (TOP[k] ?? Infinity) ? ` OVER ${TOP[k]}` : ""})`;
  }).join(" · "));
}
process.exit(0);
