/**
 * What the game tells the story about him: who he passed to and whether it became points, his team's last shot, the side he
 * drives to, his first shot. Pure and read-only: it watches what happened and changes nothing (no dice, no numbers of the
 * game). Only what was played on the floor is here; a part that wasn't seen is left out, never made up.
 */
import type { GameStory } from "@/lib/career/contract";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { HZ, type Ev, type HoopSim } from "@/lib/rebuild/nba/play/sim";

/** Openness (-1…1) above this: nobody was on him. */
const OPEN = 0.1;
/** A drive: the ball in his hands from outside `FROM` feet to inside `TO`. */
const FROM = 16, TO = 11;
/** "The last shot": let go in the last so many seconds of the fourth or an overtime. */
const LATE = 24;

export class Told {
  private readonly to = new Map<string, { id: string; name: string; passes: number; scored: number; missed: number; pts: number; min: number }>();
  /** The teammate (seat on the floor) who has the ball from his pass, until anything else happens to it. */
  private fed: number | null = null;
  private readonly drives = { left: 0, right: 0 };
  private outside = false;
  private first: { e: number; open: boolean; made: boolean } | null = null;
  private last: { e: number; q: number; id: string; name: string; mine: boolean; open: boolean; made: boolean; fromMe: boolean } | null = null;

  /** After every step of a stretch he is out there for. */
  step(sim: HoopSim) {
    const me = sim.me();
    if (!me || sim.handler() !== me) return void (this.outside = false);
    const d = rimDist(me.x, me.y);
    if (d > FROM) this.outside = true;
    else if (this.outside && d < TO) {
      this.drives[me.x < CT.rimX ? "left" : "right"]++;
      this.outside = false;
    }
  }

  /** Each thing that happened, as it happens. `side`: his team's. */
  event(sim: HoopSim, ev: Ev, side: number) {
    const me = sim.me();
    if (ev.k === "pass") {
      const to = sim.ents[ev.to];
      this.fed = null;
      if (!me || ev.e !== me.i || !to || to.side !== me.side) return;
      const row = this.to.get(to.pl.id) ?? { id: to.pl.id, name: to.pl.n, passes: 0, scored: 0, missed: 0, pts: 0, min: 0 };
      row.passes++;
      this.to.set(to.pl.id, row);
      this.fed = ev.to;
    } else if (ev.k === "release") {
      const e = sim.ents[ev.e];
      if (!e) return;
      const open = sim.openness(e) > OPEN, mine = !!me && ev.e === me.i;
      if (mine && !this.first) this.first = { e: ev.e, open, made: false };
      if (e.side !== side) return;
      this.last = sim.q >= 4 && sim.gclock <= LATE * HZ ? { e: ev.e, q: sim.q, id: e.pl.id, name: e.pl.n, mine, open, made: false, fromMe: this.fed === ev.e } : null;
    } else if (ev.k === "make") {
      const e = sim.ents[ev.e];
      // (Only what the game calls an assist: a man who held it for seconds first made that one himself. sim.ts, 115 steps.)
      if (e && this.fed === ev.e && !(e.caught >= 115)) {
        const row = this.to.get(e.pl.id);
        if (row) (row.scored++, (row.pts += ev.pts));
      }
      if (this.first?.e === ev.e && me?.i === ev.e) this.first.made ||= true;
      if (this.last?.e === ev.e) this.last.made = true;
      this.fed = null;
    } else if (ev.k === "miss" && this.fed === ev.e) {
      const row = this.to.get(sim.ents[ev.e]?.pl.id ?? "");
      if (row) row.missed++;
      this.fed = null;
    } else if (ev.k === "miss" || ev.k === "steal" || ev.k === "trip" || ev.k === "clock" || ev.k === "block") this.fed = null;
  }

  /** The game went on without him on the floor: the "last shot" seen is not the last. */
  lost() {
    this.last = null;
  }

  /** `periods`: how many the game had in the end: a "last shot" from before them was not the last. */
  result(periods: number, mates: readonly { id: string; name: string; min: number }[] = []): GameStory | undefined {
    const out: GameStory = {};
    // (The story's own men are there passed to or not: "you never got in" is a fact too.)
    const rows = new Map(this.to);
    for (const m of mates) if (m.id.startsWith("ch-") && !rows.has(m.id)) rows.set(m.id, { id: m.id, name: m.name, passes: 0, scored: 0, missed: 0, pts: 0, min: 0 });
    for (const r of rows.values()) r.min = mates.find((m) => m.id === r.id)?.min ?? 0;
    if (this.to.size) out.to = [...rows.values()].sort((a, b) => b.passes - a.passes);
    if (this.last && this.last.q === periods) {
      const { id, name, mine, open, made, fromMe } = this.last;
      out.last = { id, name, mine, open, made, fromMe };
    }
    if (this.drives.left || this.drives.right) out.drives = { ...this.drives };
    if (this.first) out.first = { open: this.first.open, made: this.first.made };
    return Object.keys(out).length ? out : undefined;
  }
}
