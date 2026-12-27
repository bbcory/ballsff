import { describe, expect, it } from "vitest";
import type { NAttrs } from "@/lib/rebuild/nba/types";
import { GuestLink, HostLink } from "@/lib/rebuild/nba/play/net";
import { HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { CLIPS } from "@/components/rebuild/athlete/athlete-data";
import { AFTER, DUNKS, Finishes, formOf, LAYUPS, pickFinish, STEPS, type Scene } from "./finishes";

const attrs = (v: number): NAttrs => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v });
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const roster = (v: number, tag: string): PPlayer[] => [0, 1].flatMap((b) => POS.map((p, k) => ({ id: `${tag}${b}${p}`, n: `${p} ${tag}${b}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, a: attrs(v - b * 6), td: { us: 50, t3: 50, rim: 50, fd: 50 } })));
const game = (seed: number, human: [boolean, boolean] = [false, false]) => new HoopSim({ seed, off: [], teams: [roster(84, "h"), roster(82, "a")], mode: "game", quarter: 2, human });
const right = () => true;
const scene = (o: Partial<Scene> = {}): Scene => ({ kind: "layup", n: 1, wide: 20, right: true, oop: false, put: false, quick: false, fast: false, move: null, ...o });

describe("dunks and layups", () => {
  it("goes on from the move that left his man behind, and is his own all the same", () => {
    const man = game(3).ents[0]!.pl, count = (move: Scene["move"], clean: boolean, arcade = true) => {
      let n = 0;
      for (let k = 0; k < 400; k++) if (AFTER[move ?? "cross"]!.includes(pickFinish(man, scene({ kind: k % 2 ? "dunk" : "layup", n: k * 97, move, clean }), true, "", [], arcade).id)) n++;
      return n / 400;
    };
    for (const move of Object.keys(AFTER) as NonNullable<Scene["move"]>[]) {
      expect(count(move, true), move).toBeGreaterThan(0.7);
      // (Not every time after a small one: there is a lot else he can do.)
      expect(count(move, false), move).toBeLessThan(0.85);
      expect(count(move, false), move).toBeGreaterThan(count(null, false) * 0.5);
    }
    const plain = (clean: boolean) => Array.from({ length: 60 }, (_, k) => pickFinish(man, scene({ kind: "dunk", n: k * 31, move: clean ? "spin" : null, clean }), true).id);
    expect(plain(true)).toEqual(plain(false));
  });
  it("in real games nobody repeats himself, and there is plenty to see", () => {
    // Over twelve games, not two: one machine's math plays a game a little differently from another's (the last digit of a sine), so what
    // one seed happens to show proves nothing. Online only one phone plays the game, so this is no matter there.
    const tens = { d: [] as number[], l: [] as number[] };
    const layups = new Set<string>();
    for (let pair = 0; pair < 6; pair++) {
      const seen = { d: [] as string[], l: [] as string[] };
      for (const seed of [pair * 2 + 1, pair * 2 + 2]) {
        const sim = game(seed);
        const fin = new Finishes();
        const last = new Map<string, string>();
        let at = 0;
        for (let k = 0; k < 60 * 60 * 20 && sim.phase !== "final"; k++) {
          sim.step();
          for (; at < sim.events.length; at++) {
            const ev = sim.events[at]!;
            const f = fin.see(ev, sim.ents, right);
            if (!f || ev.k !== "gather" || !/^[dl]_/.test(f.id)) continue;
            const id = sim.ents[ev.e]!.pl.id;
            const foot = sim.ents[ev.e]!.shot?.foot;
            expect(foot ? `l_${foot}` : f.id).toBe(f.id);
            if (!foot) expect(last.get(id)).not.toBe(f.id);
            last.set(id, f.id);
            (f.id.startsWith("d_") ? seen.d : seen.l).push(f.id);
          }
        }
      }
      if (process.env["SHOW"]) console.log("dunks", seen.d.length, seen.d.slice(0, 20).join(" "), "\nlayups", seen.l.length, seen.l.slice(0, 20).join(" "));
      for (const k of ["d", "l"] as const) for (let i = 0; i + 10 <= seen[k].length; i++) tens[k].push(new Set(seen[k].slice(i, i + 10)).size);
      for (const id of seen.l) layups.add(id);
    }
    // Ten in a row are never the same few, and show six different ones or more on the average. (The game does not promise six in every ten.)
    for (const t of [tens.d, tens.l]) {
      expect(t.length).toBeGreaterThan(10);
      expect(Math.min(...t)).toBeGreaterThanOrEqual(4);
      expect(t.reduce((n, x) => n + x, 0) / t.length).toBeGreaterThanOrEqual(5.8);
    }
    expect(layups.size).toBeGreaterThanOrEqual(LAYUPS.length - 2);
  }, 60_000);

  it("both phones show the same one", () => {
    const host = game(5);
    const link = new HostLink(host, 1, 7);
    const guest = new GuestLink(game(5, [false, true]));
    const [a, b] = [new Finishes(), new Finishes()];
    a.twoPhones = b.twoPhones = true;
    const [ha, hb] = [new Map<number, string>(), new Map<number, string>()];
    let [ia, ib] = [0, 0];
    for (let k = 0; k < 60 * 60 * 20 && host.phase !== "final"; k++) {
      host.step();
      for (; ia < host.events.length; ia++) {
        const f = a.see(host.events[ia]!, host.ents, right);
        if (f) ha.set(host.events[ia]!.n, f.id + f.mirror);
      }
      if (link.due()) guest.apply(JSON.parse(JSON.stringify(link.snap())));
      guest.ease(1 / 60);
      for (; ib < guest.sim.events.length; ib++) {
        const f = b.see(guest.sim.events[ib]!, guest.sim.ents, right);
        if (f) hb.set(guest.sim.events[ib]!.n, f.id + f.mirror);
      }
    }
    const same = [...ha].filter(([n, id]) => hb.get(n) === id).length;
    if (process.env["SHOW"]) console.log("same on both", same, "of", ha.size);
    expect(ha.size).toBeGreaterThan(20);
    expect(same).toBe(ha.size);
  }, 60_000);

  it("a man keeps his own jump shot, and the team has different ones", () => {
    const men = Array.from({ length: 40 }, (_, i) => ({ ...roster(80, `m${i}`)[i % 5]! }));
    for (const p of men) for (let n = 0; n < 30; n++) expect(pickFinish(p, scene({ n, kind: "ft" }), true).id).toBe(pickFinish(p, scene({ n: n + 99, kind: "ft" }), true).id);
    expect(new Set(men.map(formOf)).size).toBeGreaterThanOrEqual(6);
    const p = men[0]!;
    const plain = Array.from({ length: 200 }, (_, n) => pickFinish(p, scene({ n, kind: "jumper" }), true).id);
    expect(plain.filter((id) => id === formOf(p)).length).toBeGreaterThan(120);
    expect(pickFinish(p, scene({ kind: "jumper", move: "back" }), true).id).toBe("j_step");
    const c = { ...p, cx: {} as never };
    expect(pickFinish(c, scene({ kind: "jumper" }), true, "fade").id).toBe("j_fade");
    expect(pickFinish(c, scene({ kind: "jumper" }), true, "floater").id).toBe("j_run");
  });

  it("Career shows the set he picked", () => {
    const p = { ...roster(90, "c")[0]!, cx: {} as never };
    for (let n = 0; n < 40; n++) {
      expect(pickFinish(p, scene({ n, kind: "dunk" }), true, "windmill").id).toBe("d_wind");
      expect(pickFinish(p, scene({ n, kind: "dunk" }), true, "tomahawk", ["d_toma"]).id).toBe("d_toma");
      expect(pickFinish(p, scene({ n, kind: "dunk" }), true, "two").both).toBe(true);
      expect(pickFinish(p, scene({ n, kind: "dunk" }), true, "one").both).toBe(false);
      expect(pickFinish(p, scene({ n }), true, "euro").id).toBe("l_euro");
      // Nothing special on: nothing he would have to unlock.
      expect(["l_rev", "l_euro", "l_roll", "l_float"]).not.toContain(pickFinish(p, scene({ n }), true).id);
    }
  });

  it("every one of them has a clip with its marks and its ball", () => {
    for (const r of [...DUNKS, ...LAYUPS, ...STEPS]) {
      const c = CLIPS[r.id] as unknown as { n: number; b?: number; marks?: number[] };
      expect(c.marks?.length).toBe(5);
      expect(c.b).toBeGreaterThan(0);
      expect([...c.marks!].sort((x, y) => x - y)).toEqual(c.marks);
    }
  });
});
