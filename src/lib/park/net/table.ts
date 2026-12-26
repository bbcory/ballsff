/**
 * Park online: a table of pretend players for tests and measurements. Each seat is a whole phone (phone.ts) on a
 * pretend line (line.ts), with a scripted thumb that sees only its own phone's picture. Phones can close the app,
 * come back, go to the background, or lose their connection without knowing. No service, no browser, no real time.
 *
 * What is played is up to the bench: the squad game (parkBench: three friends against a computer team), or today's
 * five-on-five with several people sharing a team (hoopBench).
 */
import { makeRng, type Rng } from "@/lib/games/rng";
import { WholeThumb, type Buttons, type DefStyle, type OffStyle } from "@/lib/rebuild/nba/play/bot";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import type { ArcadeRules } from "@/lib/rebuild/nba/play/arcade";
import { IN, MOVES, type HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { AWAY, type ParkSetup } from "@/lib/park/game/game";
import { HoopCopy, HoopGame, hoopKit, manOf, teamOf } from "./hoop-kit";
import { PretendLine } from "./line";
import { SquadCopy, SquadGame, squadKit } from "./park-kit";
import { ParkPhone } from "./phone";
import type { LinkCopy, LinkGame, LinkKit } from "./types";

/** The game being played at the table, and the thumbs that play it. */
export interface Bench {
  kit(seat: number): LinkKit;
  /**
   * The thumb of one seat, looking at what its phone draws now (`view`: the game when it hosts, the copy when it
   * doesn't). Returns what to call every frame. A new one is asked for whenever the phone starts drawing something else.
   */
  thumb(
    seat: number,
    phone: ParkPhone,
    view: LinkGame | LinkCopy,
    rng: Rng,
    count: () => void,
  ): () => void;
  /** What a game or a copy is showing: who holds the ball and the two scores. */
  shows(view: LinkGame | LinkCopy): [number, number, number];
}

export interface TableOptions {
  seed: number;
  /** The seats people sit in, in the order they are in line to host. */
  people: number[];
  bench: Bench;
  ms: number;
  lost: number;
  /** The host's own thumbs wait this many steps. */
  hold?: number;
}

interface Chair {
  seat: number;
  phone: ParkPhone | null;
  press: (() => void) | null;
  view: LinkGame | LinkCopy | null;
  kept: { id: [number, number]; d: unknown } | null;
  opened: number;
}

const FRAME = 1000 / 60;

export class Table {
  readonly line: PretendLine;
  readonly chairs: Chair[];
  now = 0;
  frames = 0;
  /** Frames in which more than one phone was running the game, and in which none was. */
  twoHosts = 0;
  noHost = 0;
  /** A phone showed a score or a ball that the host's game never had at that moment. */
  wrong = 0;
  checked = 0;
  /** How old the picture on the far phones was, in milliseconds: the sum, how many. */
  ageSum = 0;
  ageN = 0;
  /** The longest any phone that was there went without a new picture. */
  longest = 0;
  /** Buttons pressed on phones that weren't running the game. */
  pressed = 0;
  private stuck = new Map<number, { k: number; since: number }>();
  /** What the host's game had at each step: who held the ball, the two scores. */
  private was = new Map<number, Map<number, [number, number, number]>>();

  constructor(readonly o: TableOptions) {
    this.line = new PretendLine(makeRng(o.seed * 131 + 7), { ms: o.ms, lost: o.lost });
    this.chairs = o.people.map((seat) => ({
      seat,
      phone: null,
      press: null,
      view: null,
      kept: null,
      opened: 0,
    }));
    for (const c of this.chairs) this.open(c.seat, true);
  }

  private chair(seat: number): Chair {
    return this.chairs.find((c) => c.seat === seat)!;
  }

  /** Open the app on this seat's phone (again). It remembers the newest save it had. */
  open(seat: number, begin = false) {
    const c = this.chair(seat);
    const o = this.o;
    c.opened++;
    c.phone = new ParkPhone({
      room: `t${o.seed}`,
      seat,
      line: o.people,
      kit: o.bench.kit(seat),
      wire: this.line.wire(seat),
      begin,
      kept: c.kept,
      keep: (s) => (c.kept = s),
      ...(o.hold ? { hold: o.hold } : {}),
    });
    c.press = null;
    c.view = null;
  }
  /** Close the app: the phone is gone from one moment to the next. */
  close(seat: number) {
    const c = this.chair(seat);
    c.phone?.close();
    c.phone = null;
    this.line.gone(seat);
  }
  private frozen = new Set<number>();
  /**
   * The app put away, as a phone does it: the page says goodbye if `said` (it usually gets to), then stands still, with
   * no clock and no line. Back: the line returns and the page is told it is in front again, before its clock moves.
   */
  sleep(seat: number, said = true) {
    if (said) this.chair(seat).phone?.away();
    this.frozen.add(seat);
    this.line.cut(seat, true);
  }
  wake(seat: number) {
    this.frozen.delete(seat);
    this.line.cut(seat, false);
    this.chair(seat).phone?.back();
  }
  /** Lose (or get back) the connection without the phone knowing. */
  cut(seat: number, down: boolean) {
    this.line.cut(seat, down);
  }

  phone(seat: number): ParkPhone | null {
    return this.chair(seat).phone;
  }
  hosts(): ParkPhone[] {
    return this.chairs.flatMap((c) =>
      c.phone && c.phone.role === "host" && c.phone.game ? [c.phone] : [],
    );
  }

  /** One sixtieth of a second for everybody. */
  frame() {
    this.line.advance(this.now);
    for (const c of this.chairs) {
      const p = c.phone;
      if (!p || this.frozen.has(c.seat)) continue;
      const view = p.role === "host" ? p.game : p.copy;
      if (view && view !== c.view) {
        c.view = view;
        c.press = this.o.bench.thumb(
          c.seat,
          p,
          view,
          makeRng(this.o.seed * 31 + c.seat * 7 + c.opened),
          () => this.pressed++,
        );
      }
      if (view && c.press && !p.state().over) c.press();
      p.tick(this.now);
    }
    this.watch();
    this.now += FRAME;
    this.frames++;
  }

  private watch() {
    const hosts = this.hosts();
    const shows = this.o.bench.shows;
    if (hosts.length > 1) this.twoHosts++;
    if (hosts.length === 0) this.noHost++;
    for (const h of hosts) {
      let m = this.was.get(h.seat * 1000 + h.round);
      if (!m) this.was.set(h.seat * 1000 + h.round, (m = new Map()));
      const n = h.game!.n;
      m.set(n, shows(h.game!));
      if (m.size > 4000) for (const k of m.keys()) if (k < n - 3000) m.delete(k);
    }
    for (const c of this.chairs) {
      const p = c.phone;
      if (!p || p.role === "host") continue;
      const s = p.state();
      const st = this.stuck.get(c.seat);
      if (!st || st.k !== s.k || s.over) this.stuck.set(c.seat, { k: s.k, since: this.now });
      else this.longest = Math.max(this.longest, this.now - st.since);
      const h = hosts.find((x) => x.seat === s.host && x.round === s.round);
      if (!h || s.k < 0) continue;
      this.ageSum += ((h.game!.n - s.k) / 60) * 1000;
      this.ageN++;
      const then = this.was.get(h.seat * 1000 + h.round)?.get(s.k);
      if (!then) continue;
      const now = shows(p.copy);
      this.checked++;
      if (
        now[0] !== then[0] ||
        now[1] !== then[1] ||
        now[2] !== then[2] ||
        s.score[0] !== then[1] ||
        s.score[1] !== then[2]
      )
        this.wrong++;
    }
  }

  /** Play until every phone that is open says the game is over (or time runs out). Returns whether it ended. */
  run(seconds: number, each?: (t: Table) => void): boolean {
    const end = this.now + seconds * 1000;
    while (this.now < end) {
      each?.(this);
      this.frame();
      const open = this.chairs.filter((c) => c.phone);
      if (open.length && open.every((c) => c.phone!.state().over)) return true;
    }
    return false;
  }

  /** What every open phone says the result is. */
  results() {
    return this.chairs.flatMap((c) => (c.phone ? [{ seat: c.seat, ...c.phone.state() }] : []));
  }
}

// ── the squad game: three friends against a computer team ───────────────────

/** The real three-man game, each seat its own man, every thumb a good player's. */
export function parkBench(
  setup: ParkSetup,
  off: OffStyle = "sharp",
  def: DefStyle = "sharp",
): Bench {
  return {
    kit: (seat) => squadKit(setup, seat),
    shows: (view) => {
      const sim = view instanceof SquadGame ? view.g.sim : (view as SquadCopy).sim;
      return [sim.ball.holder, sim.score[0], sim.score[1]];
    },
    thumb(seat, phone, view, rng, count) {
      const hosting = view instanceof SquadGame;
      const real = hosting ? view.g.sim : (view as SquadCopy).sim;
      const man = () => (hosting ? view.g.manOf(seat) : (view as SquadCopy).man());
      // Whoever the game underneath calls its "one player", this thumb only ever looks at its own man.
      const sim = new Proxy(real, {
        get: (t, k) =>
          k === "me"
            ? man
            : typeof (t as never)[k] === "function"
              ? ((t as never)[k] as () => unknown).bind(t)
              : (t as never)[k],
      }) as HoopSim;
      const press = (code: number, a = 0, b = 0) => {
        if (!hosting) count();
        phone.press([code, a, b]);
      };
      const hands: Buttons = {
        stick: (_, x, y) => phone.stick(x, y),
        steal: () => press(IN.steal),
        contest: () => press(IN.contest),
        swap: () => press(IN.swap),
        pass: (_, to = -1) => press(IN.pass, to),
        dribble: (_, kind, lr = 0) =>
          press(IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr)),
        shootDown: () => press(IN.shootDown),
        // A far phone says which step of the shot it was showing; the host's own release is judged as it happens.
        shootUp: () => {
          const me = man();
          press(
            IN.shootUp,
            !hosting && me?.shot && me.shot.rel < 0 ? Math.max(1, Math.round(me.shot.t)) : 0,
          );
        },
        call: (_, what) => press(IN.call, what),
      };
      const inner = new WholeThumb(sim, seat >= AWAY ? 1 : 0, rng, off, def, hands);
      return () => {
        const me = man();
        if (
          me &&
          real.phase === "live" &&
          real.park &&
          !real.park.clear &&
          real.ball.state === "held" &&
          real.ball.holder === me.i
        ) {
          // The park's own rule: take it back past the arc, away from whoever is nearest (as the game's own test thumb does).
          const r = rimDist(me.x, me.y) || 1;
          let [ux, uy] = [(me.x - CT.rimX) / r, (me.y - CT.rimY) / r];
          if (uy < 0.25) [ux, uy] = [ux * 0.8, 0.6];
          const d = real.ents[me.man];
          if (d) {
            const [dx, dy] = [d.x - me.x, d.y - me.y];
            const l = Math.hypot(dx, dy);
            if (l < 6 && dx * ux + dy * uy > 0)
              [ux, uy] = [ux - (dx / l) * 0.6, uy - (dy / l) * 0.6];
          }
          const l = Math.hypot(ux, uy) || 1;
          return phone.stick(ux / l, uy / l);
        }
        inner.press();
      };
    },
  };
}

// ── today's five-on-five, several people sharing a team ─────────────────────

export interface HoopBenchOptions {
  seed: number;
  teams: [PPlayer[], PPlayer[]];
  quarter: number;
  arcade?: ArcadeRules;
  off?: OffStyle;
  def?: DefStyle;
}

export function hoopBench(o: HoopBenchOptions): Bench {
  const simOf = (view: LinkGame | LinkCopy) =>
    view instanceof HoopGame ? view.sim : (view as HoopCopy).sim;
  return {
    kit: (seat) =>
      hoopKit({
        seed: o.seed,
        teams: o.teams,
        quarter: o.quarter,
        seat,
        ...(o.arcade ? { arcade: o.arcade } : {}),
      }),
    shows: (view) => {
      const sim = simOf(view);
      return [sim.ball.holder, sim.score[0], sim.score[1]];
    },
    thumb(seat, p, view, rng, count) {
      const sim = simOf(view);
      const team = teamOf(seat);
      const hosting = view instanceof HoopGame;
      const far = () => (p.copy as HoopCopy).link;
      const hands: Buttons = {
        stick: (_, x, y) => p.stick(x, y),
        steal: () => (hosting ? p.press([IN.steal, 0, 0]) : far().steal()),
        contest: () => (hosting ? p.press([IN.contest, 0, 0]) : far().contest()),
        swap: () => undefined,
        pass: (_, to = -1) => (hosting ? p.press([IN.pass, to, 0]) : far().pass(to)),
        dribble: (_, kind, lr = 0) =>
          hosting
            ? p.press([IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr)])
            : far().dribble(kind, lr),
        shootDown: () => (hosting ? p.press([IN.shootDown, 0, 0]) : far().shootDown()),
        shootUp: () => (hosting ? p.press([IN.shootUp, 0, 0]) : far().shootUp()),
        call: () => undefined,
      };
      const inner = new WholeThumb(sim, team, rng, o.off ?? "sharp", o.def ?? "sharp", hands);
      /** Is the man the game has in hand this seat's to play, by what this phone shows? */
      const mine = () => {
        const man = sim.ctrl[sim.offTeam === team ? 0 : 1];
        if (man === manOf(seat)) return true;
        const here = p.state().here;
        for (let s = team * 3; s < team * 3 + 3; s++) if (here[s] && manOf(s) === man) return false;
        // Nobody's man: the first person on the team who is there has him.
        for (let s = team * 3; s < team * 3 + 3; s++) if (here[s]) return s === seat;
        return false;
      };
      return () => {
        if (mine()) inner.press();
        else p.stick(0, 0);
        if (!hosting) {
          // Today's far-phone code queued the buttons; hand them to the link (it stamps what he saw itself).
          for (const m of far().out.splice(0)) {
            if (m[0] === IN.seen || m[0] === IN.stick) continue;
            count();
            p.press(m);
          }
        }
      };
    },
  };
}

const attrs = (v: number) => ({
  ins: v,
  mid: v,
  tp: v,
  ft: v,
  hnd: v,
  pas: v,
  orb: v,
  drb: v,
  idf: v,
  pdf: v,
  stl: v,
  blk: v,
  ath: v,
  iq: v,
});
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
/** Ten made-up players of one strength (the second five a little weaker), for games that need no real roster. */
export const plainRoster = (v: number, tag: string): PPlayer[] =>
  [0, 1].flatMap((b) =>
    POS.map((p, k) => ({
      id: `${tag}${b}${p}`,
      n: `${p} ${tag}${b}`,
      j: String(k + 1 + b * 5),
      p,
      ht: 75 + k * 2,
      a: attrs(v - b * 6),
      td: { us: 50, t3: 50, rim: 50, fd: 50 },
    })),
  );
