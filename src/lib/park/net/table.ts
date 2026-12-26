/**
 * Park online: a table of pretend players for tests and measurements. Each seat is a whole phone (phone.ts) on a
 * pretend line (line.ts), with a scripted thumb that sees only its own phone's picture. Phones can close the app,
 * come back, or lose their connection without knowing. No service, no browser, no real time.
 *
 * The game underneath is today's basketball with several people sharing a team (hoop-kit.ts).
 */
import { makeRng } from "@/lib/games/rng";
import { WholeThumb, type Buttons, type DefStyle, type OffStyle } from "@/lib/rebuild/nba/play/bot";
import { IN, MOVES, type ArcadeRules, type HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { HoopCopy, HoopGame, hoopKit, manOf, teamOf } from "./hoop-kit";
import { PretendLine } from "./line";
import { ParkPhone } from "./phone";

export interface TableOptions {
  seed: number;
  /** The seats people sit in, in the order they are in line to host. */
  people: number[];
  teams: [PPlayer[], PPlayer[]];
  quarter: number;
  arcade?: ArcadeRules;
  ms: number;
  lost: number;
  /** The host's own thumbs wait this many steps. */
  hold?: number;
  off?: OffStyle;
  def?: DefStyle;
}

interface Chair {
  seat: number;
  phone: ParkPhone | null;
  thumb: WholeThumb | null;
  view: HoopSim | null;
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
  /** How old the picture on the far phones was, in milliseconds: the sum, how many, the oldest. */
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
    this.chairs = o.people.map((seat) => ({ seat, phone: null, thumb: null, view: null, kept: null, opened: 0 }));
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
      kit: hoopKit({ seed: o.seed, teams: o.teams, quarter: o.quarter, seat, ...(o.arcade ? { arcade: o.arcade } : {}) }),
      wire: this.line.wire(seat),
      begin,
      kept: c.kept,
      keep: (s) => (c.kept = s),
      ...(o.hold ? { hold: o.hold } : {}),
    });
    c.thumb = null;
    c.view = null;
  }
  /** Close the app: the phone is gone from one moment to the next. */
  close(seat: number) {
    const c = this.chair(seat);
    c.phone?.close();
    c.phone = null;
    this.line.gone(seat);
  }
  /** Lose (or get back) the connection without the phone knowing. */
  cut(seat: number, down: boolean) {
    this.line.cut(seat, down);
  }

  phone(seat: number): ParkPhone | null {
    return this.chair(seat).phone;
  }
  hosts(): ParkPhone[] {
    return this.chairs.flatMap((c) => (c.phone && c.phone.role === "host" && c.phone.game ? [c.phone] : []));
  }

  /** The thumb for this phone, looking at whatever this phone is drawing now. */
  private thumbFor(c: Chair): WholeThumb | null {
    const p = c.phone!;
    const view = p.role === "host" ? ((p.game as HoopGame | null)?.sim ?? null) : (p.copy as HoopCopy).sim;
    if (!view) return null;
    if (view !== c.view) {
      c.view = view;
      const team = teamOf(c.seat);
      const hosting = p.role === "host";
      const far = () => (p.copy as HoopCopy).link;
      const hands: Buttons = {
        stick: (_, x, y) => p.stick(x, y),
        steal: () => (hosting ? p.press([IN.steal, 0, 0]) : far().steal()),
        contest: () => (hosting ? p.press([IN.contest, 0, 0]) : far().contest()),
        swap: () => undefined,
        pass: (_, to = -1) => (hosting ? p.press([IN.pass, to, 0]) : far().pass(to)),
        dribble: (_, kind, lr = 0) => (hosting ? p.press([IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr)]) : far().dribble(kind, lr)),
        shootDown: () => (hosting ? p.press([IN.shootDown, 0, 0]) : far().shootDown()),
        shootUp: () => (hosting ? p.press([IN.shootUp, 0, 0]) : far().shootUp()),
        call: () => undefined,
      };
      c.thumb = new WholeThumb(view, team, makeRng(this.o.seed * 31 + c.seat * 7 + c.opened), this.o.off ?? "sharp", this.o.def ?? "sharp", hands);
    }
    return c.thumb;
  }

  /** Is the man the game has in hand this seat's to play, by what this phone shows? */
  private mine(c: Chair, view: HoopSim): boolean {
    const team = teamOf(c.seat);
    const man = view.ctrl[view.offTeam === team ? 0 : 1];
    if (man === manOf(c.seat)) return true;
    const here = c.phone!.state().here;
    for (let s = team * 3; s < team * 3 + 3; s++) if (here[s] && manOf(s) === man) return false;
    // Nobody's man: the first person on the team who is there has him.
    for (let s = team * 3; s < team * 3 + 3; s++) if (here[s]) return s === c.seat;
    return false;
  }

  /** One sixtieth of a second for everybody. */
  frame() {
    this.line.advance(this.now);
    for (const c of this.chairs) {
      const p = c.phone;
      if (!p) continue;
      const t = this.thumbFor(c);
      if (t && c.view && !p.state().over) {
        if (this.mine(c, c.view)) t.press();
        else p.stick(0, 0);
        if (p.role !== "host") {
          // Today's far-phone code queued the buttons; hand them to the link (it stamps what he saw itself).
          for (const m of (p.copy as HoopCopy).link.out.splice(0)) if (m[0] !== IN.seen && m[0] !== IN.stick) (this.pressed++, p.press(m));
        }
      }
      p.tick(this.now);
    }
    this.watch();
    this.now += FRAME;
    this.frames++;
  }

  private watch() {
    const hosts = this.hosts();
    if (hosts.length > 1) this.twoHosts++;
    if (hosts.length === 0) this.noHost++;
    for (const h of hosts) {
      const sim = (h.game as HoopGame).sim;
      let m = this.was.get(h.seat * 1000 + h.round);
      if (!m) this.was.set(h.seat * 1000 + h.round, (m = new Map()));
      m.set(sim.n, [sim.ball.holder, sim.score[0], sim.score[1]]);
      if (m.size > 4000) for (const k of m.keys()) if (k < sim.n - 3000) m.delete(k);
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
      const view = (p.copy as HoopCopy).sim;
      this.checked++;
      if (view.ball.holder !== then[0] || view.score[0] !== then[1] || view.score[1] !== then[2] || s.score[0] !== then[1] || s.score[1] !== then[2]) this.wrong++;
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

const attrs = (v: number) => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v });
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
/** Ten made-up players of one strength (the second five a little weaker), for games that need no real roster. */
export const plainRoster = (v: number, tag: string): PPlayer[] =>
  [0, 1].flatMap((b) => POS.map((p, k) => ({ id: `${tag}${b}${p}`, n: `${p} ${tag}${b}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, a: attrs(v - b * 6), td: { us: 50, t3: 50, rim: 50, fd: 50 } })));
