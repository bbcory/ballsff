/**
 * Park online: today's five-on-five game dressed as a Park game, for testing the link until the three-man game
 * (lib/park/game) exists. Not for players.
 *
 * Today's game lets one person play a team. Here up to three share one: each seat owns one of the five men, and the
 * buttons belong to whoever owns the man the game has in hand (the ball handler, or the defender on the ball). When
 * that man is one of the two nobody owns, the first person on the team has him. It is cruder than three people each
 * moving their own man, but every message a real game would send is sent.
 *
 * A save here is what today's online match keeps: the score, the clock, fouls, legs and the box score. Loading it
 * starts again from the next possession. The real Park game must save everything (docs/park-online.md).
 */
import { cueFor, type ArcadeRules } from "@/lib/rebuild/nba/play/arcade";
import { GuestLink, HostLink, type Snap } from "@/lib/rebuild/nba/play/net";
import { HoopSim, HZ, IN, type Ev, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { LinkCopy, LinkGame, LinkKit, Press } from "./types";

export interface HoopKitOptions {
  seed: number;
  teams: [PPlayer[], PPlayer[]];
  /** Minutes in a quarter. */
  quarter: number;
  arcade?: ArcadeRules;
  /** The seat this phone draws for (its team decides what the copy is shown). */
  seat: number;
}

type Start = NonNullable<ConstructorParameters<typeof HoopSim>[0]["start"]>;
interface HoopSave {
  n: number;
  start: Start;
  box: [object[], object[]];
  over: boolean;
  score: [number, number];
}

export const teamOf = (seat: number): 0 | 1 => (seat < 3 ? 0 : 1);
/** The man on the floor a seat owns (the game's own numbering: home 0 to 4, away 5 to 9). */
export const manOf = (seat: number) => (seat < 3 ? seat : 5 + seat - 3);
const DEFENSE = new Set<number>([IN.contest, IN.steal]);
const OFFENSE = new Set<number>([IN.shootDown, IN.shootUp, IN.pass, IN.move, IN.play]);

export class HoopGame implements LinkGame {
  readonly sim: HoopSim;
  private readonly person = [false, false, false, false, false, false];
  private readonly sticks: [number, number][] = Array.from({ length: 6 }, () => [0, 0]);
  private readonly links: [HostLink, HostLink];
  private phase = "";
  private off = -1;
  private lit = "";
  private at = -99;
  private readonly done: HoopSave | null;

  constructor(
    private readonly o: Omit<HoopKitOptions, "seat">,
    save: HoopSave | null,
  ) {
    const sim = new HoopSim({
      seed: save ? (o.seed ^ save.n) >>> 0 : o.seed,
      off: [],
      teams: o.teams,
      mode: "game",
      quarter: o.quarter,
      human: [false, false],
      ...(o.arcade ? { arcade: o.arcade } : {}),
      ...(save ? { start: save.start } : {}),
    });
    if (save) {
      // (Today's game stops a picked-up game at the next horn. This one plays on to the end.)
      delete (sim.opts as { start?: Start }).start;
      // Past anything the other phones have seen.
      sim.n = save.n + 600;
      for (const t of [0, 1] as const)
        sim.box[t].forEach((b, k) => Object.assign(b, save.box[t]?.[k] ?? {}));
    }
    this.sim = sim;
    this.links = [new HostLink(sim, 0, 7), new HostLink(sim, 1, 7)];
    this.done = save?.over ? save : null;
  }

  get n() {
    return this.sim.n;
  }
  get events(): readonly Ev[] {
    return this.sim.events;
  }
  over() {
    return this.done !== null || this.sim.phase === "final";
  }
  score(): [number, number] {
    return this.done ? this.done.score : [this.sim.score[0], this.sim.score[1]];
  }

  /** The seat whose buttons reach this team's man right now, or -1 while the computer has the team. */
  owner(team: 0 | 1): number {
    const sim = this.sim;
    const c = sim.ctrl[sim.offTeam === team ? 0 : 1];
    let first = -1;
    for (let s = team * 3; s < team * 3 + 3; s++) {
      if (!this.person[s]) continue;
      if (manOf(s) === c) return s;
      if (first < 0) first = s;
    }
    return first;
  }

  step() {
    if (this.over()) return;
    const sim = this.sim;
    for (const t of [0, 1] as const) {
      const s = this.owner(t);
      if (s >= 0) sim.stick(t, this.sticks[s]![0], this.sticks[s]![1]);
    }
    sim.step();
  }

  stick(seat: number, dx: number, dy: number) {
    if (this.sticks[seat]) this.sticks[seat] = [dx, dy];
  }

  press(seat: number, p: Press, late: number) {
    if (this.over() || !this.person[seat]) return;
    const t = teamOf(seat);
    const code = p[0];
    if (!DEFENSE.has(code) && !OFFENSE.has(code)) return;
    if (this.owner(t) !== seat) return;
    if (late > 0) this.sim.seen(t, late);
    this.links[t].take(p);
  }

  seat(seat: number, person: boolean) {
    if (seat < 0 || seat > 5 || this.person[seat] === person) return;
    this.person[seat] = person;
    const t = teamOf(seat);
    this.sim.seat(t, this.person[t * 3]! || this.person[t * 3 + 1]! || this.person[t * 3 + 2]!);
  }

  /** The whistle, the ball changing hands, or a light coming on for the defender: don't wait for the next regular picture. */
  urgent() {
    const sim = this.sim;
    let lit = "";
    if (sim.arc) {
      const d = sim.ents[sim.ctrl[1]];
      const c = d ? cueFor(sim, d) : null;
      lit = c?.act ? `${c.id}${c.steal}${c.big}` : "";
    }
    const go =
      sim.phase !== this.phase ||
      sim.offTeam !== this.off ||
      (lit !== "" && lit !== this.lit && sim.n - this.at >= 3);
    if (go) this.lit = lit;
    return go;
  }

  /** A dead ball or a free throw: nobody is going anywhere. */
  calm() {
    return this.sim.phase !== "live";
  }

  picture(): Snap {
    const sim = this.sim;
    this.phase = sim.phase;
    this.off = sim.offTeam;
    this.at = sim.n;
    // Drawn for the team that is defending (it is the one that gets a light). What happened goes separately.
    return { ...this.links[sim.offTeam === 0 ? 1 : 0].snap(), ev: [] };
  }

  save(): HoopSave {
    const sim = this.sim;
    if (this.done) return this.done;
    const two = <T>(f: (t: 0 | 1) => T): [T, T] => [f(0), f(1)];
    return {
      n: sim.n,
      start: {
        q: sim.q,
        left: sim.gclock / HZ,
        score: two((t) => sim.score[t]),
        fouls: two((t) => sim.fouls[t]),
        pf: two((t) => sim.box[t].map((b) => b.pf)),
        energy: two((t) => sim.energy[t].slice()),
        off: sim.offTeam,
      },
      box: two((t) => sim.box[t].map((b) => ({ ...b }))),
      over: sim.phase === "final",
      score: two((t) => sim.score[t]),
    };
  }
}

export class HoopCopy implements LinkCopy {
  readonly sim: HoopSim;
  /** Today's far-phone code: it turns thumbs into presses (`link.out`) and pictures into a floor. */
  link: GuestLink;
  private readonly team: 0 | 1;

  constructor(o: HoopKitOptions) {
    this.team = teamOf(o.seat);
    this.sim = new HoopSim({
      seed: o.seed,
      off: [],
      teams: o.teams,
      mode: "game",
      quarter: o.quarter,
      human: [this.team === 0, this.team === 1],
      ...(o.arcade ? { arcade: o.arcade } : {}),
    });
    this.link = new GuestLink(this.sim, this.team, true);
  }
  apply(picture: unknown) {
    this.link.apply(picture as Snap);
  }
  ease(dt: number) {
    this.link.ease(dt);
  }
  happened(event: unknown) {
    this.sim.events.push(event as Ev);
  }
  reset() {
    this.link = new GuestLink(this.sim, this.team, true);
  }
}

export function hoopKit(o: HoopKitOptions): LinkKit {
  return {
    game: (save) => new HoopGame(o, (save as HoopSave | null) ?? null),
    copy: () => new HoopCopy(o),
  };
}
