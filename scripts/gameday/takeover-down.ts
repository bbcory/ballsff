// One game of a back with a takeover, down by down, by a scripted thumb that knows what the takeover is for: shared by the season count (takeover-runs.ts) and the film (athlete/football/take-film.ts).
import { blankBuild } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { openNorm, rolesOf, scratch, spendFor } from "@/lib/career/open";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { makeRng, type Rng } from "@/lib/games/rng";
import { rosterOf } from "@/lib/rebuild/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
/** `rated` 0: a finished player as the builder makes him, his points put where this takeover's slice is (minded as an 87, and the guard on sacks and picks is on: keen.ts). Any other number: that
 *  in every rating, which nobody can build, minded as such, and without that guard. */
export function backGame(save: any, id: string, g: number, rated = 97, pos = "RB") {
  const cut = id.split(".")[1]!;
  const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, t) });
  const t = (tables() as any)[pos];
  const skillSet = t.pies.sets.skill.find((x: any) => JSON.stringify(x).includes(`"${cut}"`)) ?? t.pies.sets.skill[0];
  const build = scratch(t, blankBuild(t).body, pieOf(t, skillSet, t.pies.sets.body[0]));
  const at = t.pies.sets.skill.indexOf(skillSet), roles = rolesOf(t), done = rated ? null : spendFor(t, build, roles[at % roles.length]!), norm = done ? openNorm(t, done.ceil) : 0;
  // (CARD=80: on his way, the number on his card that.)
  const first = done ? t.start(done, 17) : null, card = Number(process.env["CARD"] ?? 95), part = Math.max(0, Math.min(1, (card - 60) / 35));
  const now: any = done ? Object.fromEntries(Object.entries(done.ceil as Record<string, number>).map(([k, v]) => [k, Math.round((first[k] ?? v) + (v - (first[k] ?? v)) * part)])) : Object.fromEntries(Object.keys(t.start(t.starters[0].build, 27)).map((k) => [k, rated]));
  const player: any = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos, age: 27, body: build.body, ceil: done ? done.ceil : now, now, ...(done ? { open: true, norm, base: Math.min(openNorm(t, t.start(done, 17)), norm - 1) } : {}), part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111" } }, sig: null, badges: {}, loadouts: [[]], loadout: 0, pie: { ...(build as any).pie, open: true, main: id } };
  const s = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 100 + g, player, us: side(g % 32), them: side((g * 7 + 5) % 32), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70 } as any, { guess: true });
  s.arcade = [0, 0];
  if (s.sig?.id !== id) throw new Error(`takeover is ${s.sig?.id}, not ${id}`);
  return s;
}
/** What a thumb does with the takeover that the plain one (play/thumbs.ts) never would: over a man who stands, and the brakes with the other way right after. Its own random numbers. */
export function knows(sim: any, me: string, skill: number, rng: Rng, id = "", dumb = false) {
  // (Cutback: only where the other side is freer than the one he is running to, as anybody would.)
  const free = (c: any, side: number) => sim.ents.filter((e: any) => e.side === "d" && e.stun <= 0 && e !== c && (e.x - c.x) * side > -0.4 && (e.x - c.x) * side < 6 && e.y > c.y - 1.5 && e.y < c.y + 6).reduce((n: number, e: any) => n + (e.blk ? 0.5 : 1), 0);
  const what = sim.o.take?.what;
  // (With the lane lit he runs where it is, whatever his takeover. FOLLOW=0: he never looks at it.)
  if (id && process.env["FOLLOW"] !== "0" && sim.o.play.kind === "run" && rng.next() < 0.3 + skill * 0.6) {
    const step = sim.step;
    sim.step = function (this: any) {
      if (this === sim && this.lane && this.phase === "run" && this.ball.held === me && this.tick % 8 === 0) this.steerDir(Math.sin(this.lane.a), Math.cos(this.lane.a));
      return step.call(this);
    };
  }
  if (what === "reel") {
    const juke = sim.juke;
    sim.juke = function (this: any, d: number) {
      return this.duel?.how === "square" && rng.next() < 0.3 + skill * 0.4 ? this.hurdle() : juke.call(this, d);
    };
  }
  if (what === "freight") {
    // (He keeps the stick forward, and taps now and then.)
    const step = sim.step;
    sim.step = function (this: any) {
      if (this === sim && this.drag) {
        this.steerDir(0, 1);
        if (this.tick % 12 === 0 && rng.next() < skill * 0.4) this.truck();
      }
      return step.call(this);
    };
  }
  if (what !== "cutback") return;
  const step = sim.step;
  let man = "", go = -9, way = 0;
  sim.step = function (this: any) {
    const c = this.byId.get(me);
    if (this === sim && c && this.phase === "run" && this.ball.held === me && !this.result) {
      const w = this.duel;
      if (w && w.id !== man && w.eta < 0.55) {
        man = w.id;
        if (Math.abs(c.vx) > 1.5 && this.moveCd <= 0 && (dumb || free(c, -Math.sign(c.vx)) + 0.5 < free(c, Math.sign(c.vx))) && rng.next() < 0.25 + skill * 0.5) (way = -Math.sign(c.vx)), (go = this.t), this.juke(0);
      }
      if (this.t - go > 0.12 + (1 - skill) * 0.3 && this.t - go < 0.65) this.dirVec = [way * 0.8, 0.6];
    }
    return step.call(this);
  };
}
