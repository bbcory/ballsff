/**
 * Park online: the room before a game. Somebody makes a game and gets a short code; friends type the code; everybody
 * sees who is in; the one who made it picks the computer team and starts. Nothing is stored anywhere: the room is
 * only what the phones in it say to each other over the wire, once a second. No table, no server.
 *
 * The one who made it is the "leader". He keeps the list: who is in, in which seat, which team they play. The others
 * say "I'm here" and show his list. A phone not heard for four seconds is taken off the list. If the leader is not
 * heard for six seconds the room is gone, and the others are told so.
 *
 * Pure: time comes in through tick(now). Tested on the pretend line (room.test.ts).
 */
import type { Wire } from "./types";

export const ROOM = {
  /** Most people in a room: one squad. */
  seats: 3,
  /** The City walked with friends: you and three. */
  city: 4,
  /** How often a phone says it is here, and the leader says who is in. */
  beat: 1000,
  /** Somebody not heard this long is shown as away for a moment. He keeps his place: a phone put away says nothing. */
  memberQuiet: 4000,
  /** Away this long and he is out: a member is off the list, and a room whose leader it is is closed. */
  awayFor: 5 * 60_000,
  /** This long between two ticks and this phone was asleep: what it "hasn't heard" means nothing. */
  slept: 3000,
  /** Back in the room after a game with no word from the leader for this long: the next on the list takes the room over (each one further down a moment later). */
  takeAfter: 5000,
  takeGap: 1500,
  /** A code nobody answers on for this long does not exist. */
  findFor: 4000,
  /** The service hasn't joined this phone to the channel in this long: say it can't be reached (and keep trying). */
  reachFor: 12000,
  /** A new room listens this long first, in case the code is already somebody's. */
  listenFirst: 1200,
  /** The leader says "started" on this many beats (and twice at once), then the room is silent until the game is over. */
  startFor: 8,
  codeLength: 5,
  /** No I, O, 0 or 1: nothing that reads two ways when it is said out loud or typed. */
  letters: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  name: 16,
  /** What he wears, as text (clothes/wear.ts `outfitText`): somebody in everything there is comes to about 700. */
  outfit: 800,
  /** A person's own player, as text, at most (net/man.ts). */
  card: 3200,
  /** Cards kept, at most (a room is six people). */
  cards: 12,
};

export interface Member {
  id: string;
  name: string;
  /** He has said he is ready. (Carried for the menu to show; the first version starts when the leader says so.) */
  ready?: boolean;
  /** What he wears, as the text the clothes code gives (park/clothes/wear.ts). Carried as it is, never read here. */
  outfit?: string;
  /** People on both teams: the team he is on (left out: the maker's team, 0). */
  side?: 0 | 1;
  /** His phone has said nothing for a little while (put away, asleep, a call). Said by the leader's list, never by him. */
  away?: boolean;
  /**
   * His own player, as his phone told it (net/man.ts `manOut`). Carried as it is and never read here: whoever uses it
   * checks it first (`manIn`). Said once, phone to phone, not in the leader's list. Left out: none known (yet).
   */
  card?: unknown;
}
/** What everybody plays, as the leader said it. The same on every phone, so every phone builds the same game. */
/** A run as the room carries it: one to six whole numbers from 0 up, or nothing. */
function cleanRun(v: unknown): number[] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > 6) return null;
  return v.every((n) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 2 ** 31)
    ? (v as number[])
    : null;
}

export interface Go {
  /** A number of its own for every game in the room. */
  seed: number;
  /** Who plays, by seat. Seats past the end are the computer's. */
  ids: string[];
  /** The computer team's id. */
  foe: string;
  /** People on both teams: who plays for the other team, by seat (seats 3, 4, 5 of the game). Left out: the computer's team `foe`. */
  away?: string[];
  /**
   * A few whole numbers the game itself understands, the same on every phone (the Old Gym: which game of a winner-stays
   * run this is). The room only carries them.
   */
  run?: number[];
  /** Every phone playing said it plays by the new passing rule (PASS goes where the stick points). Left out: the old rule. */
  pass?: 1;
}
/** How a finished game ended, as the maker's phone says it, for a phone that was away at the end. */
export interface Ended {
  /** The game it was (Go's `seed`). */
  seed: number;
  /** The maker's team first. */
  score: [number, number];
  /** Each game seat's numbers, or null when they can't be trusted. */
  stats: (number[] | null)[] | null;
}
function cleanEnded(v: unknown): Ended | null {
  if (!v || typeof v !== "object") return null;
  const { seed, score, stats } = v as Record<string, unknown>;
  const num = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 2 ** 32;
  if (!num(seed) || !Array.isArray(score) || score.length !== 2 || !score.every(num)) return null;
  const rows =
    Array.isArray(stats) && stats.length <= ROOM.seats * 2 && stats.every((r) => r === null || (Array.isArray(r) && r.length === 6 && r.every(num)))
      ? (stats as (number[] | null)[])
      : null;
  return { seed, score: [score[0]!, score[1]!], stats: rows };
}
export interface RoomState {
  code: string;
  /** "looking": no word from the room yet. "in": in it. The rest are why not. */
  at: "looking" | "in" | "none" | "full" | "started" | "gone" | "taken" | "offline";
  leader: boolean;
  /** Who is in, by seat. */
  members: Member[];
  /** The leader's name (for "waiting for Sam to start"). */
  by: string;
  /** Their name once their phone has said it is leaving the room (not merely gone quiet, or in another app). */
  makerLeft?: string;
  /** The one who made it took this phone out of the room (`at` is then "gone"). */
  removed?: true;
  foe: string;
  /** People on both teams: up to three a side, in place of one squad against the computer. */
  versus: boolean;
  go: Go | null;
  /** The last game this phone knew of in this room (still there after it is over, for whoever starts the next). */
  last: Go | null;
  /** The last game played to its end here, as the maker's phone had it. */
  ended: Ended | null;
}

/** A new code. `pick` gives numbers from 0 up to (not including) 1. */
export function newCode(pick: () => number = Math.random): string {
  let s = "";
  for (let k = 0; k < ROOM.codeLength; k++)
    s += ROOM.letters[Math.floor(pick() * ROOM.letters.length) % ROOM.letters.length];
  return s;
}
/** What somebody typed, as a code: capitals, only our letters, at most five. */
export function cleanCode(typed: string): string {
  return [...typed.toUpperCase()]
    .filter((c) => ROOM.letters.includes(c))
    .join("")
    .slice(0, ROOM.codeLength);
}
export const roomChannel = (code: string) => `park-room-${code}`;

const text = (v: unknown, most: number): string | null =>
  typeof v === "string" && v.length > 0 && v.length <= most ? v : null;
const cleanOutfit = (v: unknown): string | undefined =>
  typeof v === "string" && v.length > 0 && v.length <= ROOM.outfit ? v : undefined;
/** A card as the room carries it: a plain thing that fits in its text limit, with a short mark that names it. */
function cleanCard(v: unknown): { tag: string; card: unknown } | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  let t: string;
  try {
    t = JSON.stringify(v);
  } catch {
    return null;
  }
  if (!t || t.length > ROOM.card) return null;
  let h = 2166136261;
  for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619);
  return { tag: (h >>> 0).toString(36), card: JSON.parse(t) as unknown };
}
/**
 * A card as one whole number (0: none, or not a card), for a game that must know every phone holds the very same
 * card: the maker puts the marks in the start's `run`, and each phone compares what it holds.
 */
export const cardMark = (v: unknown): number => {
  const c = cleanCard(v);
  return c ? parseInt(c.tag, 36) >>> 1 || 1 : 0;
};
const cleanName = (v: unknown): string =>
  (typeof v === "string"
    ? [...v]
        .filter((c) => c.charCodeAt(0) >= 32)
        .join("")
        .trim()
        .slice(0, ROOM.name)
    : "") || "Player";

/**
 * Football Park for two (net/foot-kit.ts): the room's `foe` is this, a dash and the football team the computer's men
 * come from. Such a room holds two people, one a side.
 */
export const FOOT_ROOM = "lot";
const isFoot = (foe: string) => foe.startsWith(`${FOOT_ROOM}-`);
/** The City walked with friends (net/city-friends.ts): the room's `foe` is this, and it holds four. */
export const CITY_ROOM = "city";
const holds = (foe: string, versus: boolean) =>
  foe === CITY_ROOM ? ROOM.city : isFoot(foe) ? 2 : versus ? ROOM.seats * 2 : ROOM.seats;

export interface RoomOptions {
  wire: Wire;
  code: string;
  me: Member;
  /** This phone made the room. */
  make: boolean;
  /** The computer team to begin with (the leader's). */
  foe: string;
  /** Fewer people than the room would hold (the City's first try: two, city-friends.ts CITY_LIMIT). */
  most?: number;
}

export class ParkRoom {
  readonly code: string;
  readonly me: Member;
  leader: boolean;
  private readonly wire: Wire;
  private readonly channel: string;
  private now = 0;
  /** The last tick's time. */
  private last = -1;
  private born = -1;
  private downAt = -1;
  /** This phone's own player and everybody else's, as far as heard. */
  private readonly mine: { tag: string; card: unknown } | null;
  private readonly cards = new Map<string, { tag: string; card: unknown }>();
  /** Whose card this phone still lacks, and when it last asked and last told. */
  private readonly want = new Set<string>();
  private asked = -1e9;
  private told = -1e9;
  private tell = true;
  private said = -1e9;
  private at: RoomState["at"] = "looking";
  private members: Member[] = [];
  private heard = new Map<string, number>();
  private by = "";
  private leaderId = "";
  private leaderAt = -1;
  private foe: string;
  private go: Go | null = null;
  private lastGo: Go | null = null;
  private ended: Ended | null = null;
  /** Who made the last game: only that phone's word says how it ended. */
  private madeBy = "";
  private versus = false;
  private readonly most: number;
  private lateSaid = -1e9;
  /** A game has been played in this room and this phone is back from it. */
  private played = false;
  /** The leader this phone replaced, said with every list so the others follow. */
  private took = "";
  /** The team this phone's person would like to be on (people on both teams). */
  private wish: 0 | 1 | null = null;
  /** Members who left while a game was on: off the list when the room is open again. */
  private readonly left = new Set<string>();
  private went = "";
  /** Taken out by the leader: not let back in. On the one taken out, `out`. */
  private readonly removed = new Set<string>();
  /** Whose phone says its game knows the new passing rule (said on every hello). */
  private readonly passers = new Set<string>();
  private out = false;
  /** How many more times it is asked: a "no" (that team is full) is not kept waiting to come true much later. */
  private wishLeft = 0;
  private goSaid = 0;
  /** The leader's list has a number that goes up with every change, so an old one arriving late changes nothing. */
  private v = 0;
  /** Back in the room after a game (a member's phone says "I'm here" again). */
  private back = true;
  private closed = false;

  constructor(o: RoomOptions) {
    this.code = o.code;
    const outfit = cleanOutfit(o.me.outfit);
    this.me = {
      id: o.me.id,
      name: cleanName(o.me.name),
      ready: false,
      ...(outfit ? { outfit } : {}),
    };
    this.mine = cleanCard(o.me.card);
    this.leader = o.make;
    this.wire = o.wire;
    this.foe = o.foe;
    this.most = o.most ?? Infinity;
    if (isFoot(o.foe)) this.versus = true;
    this.channel = roomChannel(o.code);
    if (this.leader) {
      this.members = [this.me];
      this.by = this.me.name;
      this.leaderId = this.me.id;
    }
    this.wire.join(this.channel, (m) => this.hear(m));
  }

  state(): RoomState {
    return {
      code: this.code,
      at: this.at,
      leader: this.leader,
      members: this.members.map((m) => {
        const c = m.id === this.me.id ? this.mine : this.cards.get(m.id);
        // (The leader can't say he is away himself: the others tell by his silence.)
        const lost = !this.leader && m.id === this.leaderId && this.leaderAway();
        return { ...m, ...(c ? { card: c.card } : {}), ...(lost ? { away: true } : {}) };
      }),
      by: this.by,
      ...(this.went ? { makerLeft: this.went } : {}),
      ...(this.out ? { removed: true as const } : {}),
      foe: this.foe,
      versus: this.versus,
      go: this.go
        ? {
            ...this.go,
            ids: [...this.go.ids],
            ...(this.go.away ? { away: [...this.go.away] } : {}),
          }
        : null,
      last: this.lastGo ? { ...this.lastGo, ids: [...this.lastGo.ids] } : null,
      ended: this.ended,
    };
  }

  /** Call a few times a second. */
  tick(now: number) {
    if (this.closed) return;
    // This phone slept: everybody gets the whole time again to be heard from.
    if (this.last >= 0 && now - this.last > ROOM.slept) this.woke(now);
    this.last = now;
    this.now = now;
    // The service has to have joined this phone to the room's channel before anything can be heard on it. On a phone
    // that takes a few seconds (a first connection, mobile data), and none of them count as "nobody answered".
    if (this.wire.up?.(this.channel) === false) {
      if (this.downAt < 0) this.downAt = now;
      if (this.at === "looking") {
        if (now - this.downAt > ROOM.reachFor) this.at = "offline";
        return;
      }
      if (this.at === "offline") return;
    } else {
      this.downAt = -1;
      // It came up after all: look for the room from now.
      if (this.at === "offline") {
        this.at = "looking";
        this.born = -1;
      }
    }
    if (this.born < 0) this.born = now;
    this.cardTick();
    // (A code nobody answered may be a friend who is still sending it from another app: keep calling, and be let in
    // when the maker is back.)
    if (this.at === "none" && !this.leader && now - this.born < ROOM.awayFor) {
      this.hello();
      return;
    }
    if (
      this.at === "none" ||
      this.at === "full" ||
      this.at === "gone" ||
      this.at === "taken" ||
      this.at === "started"
    )
      return;
    if (this.leader) {
      // A new room listens first: if the code is already somebody's, this phone picks another.
      if (this.at === "looking") {
        if (now - this.born < ROOM.listenFirst) return;
        this.at = "in";
      }
      if (!this.go) {
        const before = this.members.length;
        this.members = this.members.filter(
          (m) => m.id === this.me.id || this.quiet(m.id) < ROOM.awayFor,
        );
        let news = this.members.length !== before;
        for (const m of this.members) {
          const away = m.id !== this.me.id && this.quiet(m.id) >= ROOM.memberQuiet;
          if (away === (m.away === true)) continue;
          if (away) m.away = true;
          else delete m.away;
          news = true;
        }
        if (news) this.changed();
      }
      // While a game is played the room says nothing (the game's own messages show who is there). The start itself is
      // repeated for a few seconds first, so everybody gets it.
      if (this.go && this.goSaid >= ROOM.startFor) return;
    } else {
      if (this.at === "looking" && this.leaderAt < 0 && now - this.born > ROOM.findFor)
        this.at = "none";
      // Playing: nobody is waiting on the room, and the leader is silent on purpose.
      if (this.go && !this.back) return;
      if (this.at === "in" && this.played && this.takeDue(now)) this.takeOver();
      else if (this.at === "in" && now - this.leaderAt > ROOM.awayFor) this.at = "gone";
      if (this.at !== "looking" && this.at !== "in") return;
    }
    if (now - this.said < ROOM.beat) return;
    this.said = now;
    if (this.leader) this.sayList();
    else {
      if (this.wish !== null && this.wishLeft-- <= 0) this.wish = null;
      this.hello();
    }
  }
  /** A member's beat: I'm here. */
  private hello() {
    if (this.now - this.said < ROOM.beat && this.at === "none") return;
    this.said = this.now;
    this.wire.send(this.channel, {
      y: "H",
      id: this.me.id,
      n: this.me.name,
      r: this.me.ready ? 1 : 0,
      // (This phone's game knows the new passing rule. An older app says nothing, and then nobody plays by it.)
      q: 1,
      ...(this.mine ? { c: this.mine.tag } : {}),
      ...(this.me.outfit ? { o: this.me.outfit } : {}),
      ...(this.wish !== null ? { s: this.wish } : {}),
      ...(this.ended && this.madeBy === this.me.id ? { e: this.ended } : {}),
    });
  }
  /** How long since this phone heard somebody. */
  private quiet(id: string): number {
    return this.now - (this.heard.get(id) ?? -1e9);
  }
  private leaderAway(): boolean {
    return (
      this.at === "in" && (!this.go || this.back) && this.now - this.leaderAt >= ROOM.memberQuiet
    );
  }
  private woke(now: number) {
    for (const id of this.heard.keys()) this.heard.set(id, now);
    if (this.leaderAt >= 0) this.leaderAt = now;
    if (this.at === "looking") {
      if (this.born >= 0) this.born = now;
      if (this.downAt >= 0) this.downAt = now;
    }
  }

  /**
   * Everybody's own player: told once on coming in, and again only to somebody who says he lacks it. Each phone's
   * beat carries a short mark of its card, so a phone that missed it (or came in later) knows to ask.
   */
  private cardTick() {
    if (this.at !== "in" || (this.go && !this.back)) return;
    if (this.mine && this.tell && this.now - this.told >= ROOM.beat) {
      this.tell = false;
      this.told = this.now;
      this.wire.send(this.channel, { y: "M", id: this.me.id, c: this.mine.tag, k: this.mine.card });
    }
    if (this.want.size && this.now - this.asked >= ROOM.beat) {
      this.asked = this.now;
      this.wire.send(this.channel, { y: "W", id: this.me.id, w: [...this.want].slice(0, 6) });
    }
  }
  private hearCard(id: string, m: Record<string, unknown>): boolean {
    if (m["y"] === "M") {
      const c = cleanCard(m["k"]);
      if (c && c.tag === m["c"] && (this.cards.has(id) || this.cards.size < ROOM.cards)) {
        this.cards.set(id, c);
        this.want.delete(id);
        this.changed();
      }
      return true;
    }
    if (m["y"] === "W") {
      if (Array.isArray(m["w"]) && m["w"].includes(this.me.id)) this.tell = true;
      return true;
    }
    if (m["y"] === "H" || m["y"] === "R") {
      // The mark of his card rides on his beat: one this phone doesn't hold is asked for; none means he has no card.
      const tag = text(m["c"], 12);
      if (tag && this.cards.get(id)?.tag !== tag) this.want.add(id);
      else if (!tag) {
        this.want.delete(id);
        if (this.cards.delete(id)) this.changed();
      }
    }
    return false;
  }

  /** The members after the leader who are still being heard, in the list's order (this phone counts as heard). */
  private alive(): Member[] {
    return this.members.filter(
      (m) =>
        m.id !== this.leaderId &&
        (m.id === this.me.id || this.now - (this.heard.get(m.id) ?? -1e9) < ROOM.memberQuiet),
    );
  }
  /** After a game, the leader gone: is it this phone's turn to take the room over? */
  private takeDue(now: number): boolean {
    const k = this.alive().findIndex((m) => m.id === this.me.id);
    return k >= 0 && now - this.leaderAt > ROOM.takeAfter + ROOM.takeGap * k;
  }
  /**
   * The one who made the game left and it has been played: this phone is the maker now, with the same code and
   * whoever is still there. (The others follow a new list only when it names the leader it replaces.)
   */
  private takeOver() {
    const old = this.leaderId;
    const rest = this.alive().filter((m) => m.id !== this.me.id);
    const mine = this.members.find((m) => m.id === this.me.id);
    this.leader = true;
    this.leaderId = this.me.id;
    this.by = this.me.name;
    this.took = old;
    this.members = [{ ...this.me, ...(mine?.side ? { side: mine.side } : {}) }, ...rest];
    // (The maker is on the first team.)
    delete this.members[0]!.side;
    this.go = null;
    for (const m of this.members) {
      delete m.away;
      this.heard.set(m.id, this.now);
    }
    this.changed();
  }

  /** The leader's list, and the start once there is one. */
  private sayList() {
    if (this.go) this.goSaid++;
    this.wire.send(this.channel, {
      y: "R",
      id: this.me.id,
      n: this.me.name,
      v: this.v,
      ...(this.mine ? { c: this.mine.tag } : {}),
      m: this.members,
      f: this.foe,
      ...(this.versus ? { p: 1 } : {}),
      ...(this.took ? { t: this.took } : {}),
      ...(this.removed.size ? { x: [...this.removed] } : {}),
      ...(this.go ? { go: this.go } : {}),
      ...(this.ended ? { e: this.ended } : {}),
    });
  }
  /** How many people the room holds: one squad, or two. */
  private get room(): number {
    return Math.min(this.most, holds(this.foe, this.versus));
  }
  private on(side: 0 | 1): Member[] {
    return this.members.filter((m) => (m.side ?? 0) === side);
  }

  /** The leader chooses: one squad against the computer (false), or people on both teams (true). Not while more are in than a squad holds. */
  setVersus(on: boolean) {
    if (!this.leader || this.go || on === this.versus) return;
    if (!on && (this.members.length > ROOM.seats || isFoot(this.foe))) return;
    this.versus = on;
    if (!on) for (const m of this.members) delete m.side;
    this.changed();
  }
  /** People on both teams: go to the other team, if it has a spot. (The one who made the game stays on the first.) */
  swap() {
    if (!this.versus || this.go) return;
    if (this.leader || isFoot(this.foe)) return;
    const mine = this.members.find((m) => m.id === this.me.id);
    this.wish = (mine?.side ?? 0) === 0 ? 1 : 0;
    this.wishLeft = 3;
    this.said = -1e9;
  }

  /** The leader takes somebody out, for as long as this room lasts. */
  remove(id: string) {
    if (!this.leader || id === this.me.id || !this.members.some((m) => m.id === id)) return;
    this.removed.add(id);
    this.members = this.members.filter((m) => m.id !== id);
    this.changed();
    // (Said at once: during the start of a game nothing else would.)
    this.said = -1e9;
  }

  /** This phone's person says he is ready (or not). */
  ready(on: boolean) {
    if (this.me.ready === on) return;
    this.me.ready = on;
    if (this.leader) this.changed();
    else this.said = -1e9;
  }

  /** The leader picks the computer team. */
  pick(foe: string) {
    if (!this.leader || this.go || foe === this.foe) return;
    // (A room that already has more than two people can't become football's.)
    if (isFoot(foe) && this.members.length > 2) return;
    this.foe = foe;
    if (isFoot(foe)) {
      // Football is one person a side: the maker on the first team, his friend on the other.
      this.versus = true;
      for (const m of this.members) if (m.id !== this.me.id) m.side = 1;
    }
    this.changed();
  }
  private changed() {
    this.v++;
    this.said = -1e9;
  }

  /**
   * The leader starts the game with whoever is in the room; with `onlyReady`, with those who have said they are in
   * (the others stay in the room and the computer plays their places).
   */
  start(seed: number, onlyReady = false, run?: readonly number[]): Go | null {
    if (!this.leader || this.at !== "in") return null;
    // (Somebody whose phone is away is not put into a game he can't see: he stays in the room.)
    const plays = (m: Member) =>
      m.id === this.me.id || (!m.away && (!onlyReady || m.ready === true));
    const away = this.on(1)
      .filter(plays)
      .map((m) => m.id);
    this.go = {
      seed: Math.floor(seed) >>> 0,
      ids: this.on(0)
        .filter(plays)
        .map((m) => m.id),
      foe: this.foe,
      ...(away.length ? { away } : {}),
      ...(run && cleanRun(run) ? { run: [...run] } : {}),
    };
    if ([...this.go.ids, ...away].every((id) => id === this.me.id || this.passers.has(id))) this.go.pass = 1;
    this.lastGo = this.go;
    this.madeBy = this.me.id;
    this.goSaid = 0;
    this.changed();
    // Said at once, twice: loading the game can hold this phone's page still for many seconds, and the others must not
    // sit in the room meanwhile wondering where the leader went. (Said again on the next beats, counted, not timed.)
    this.sayList();
    this.sayList();
    this.said = this.now;
    return this.state().go;
  }

  /**
   * The game is over and this phone is back in the room. On the leader's phone the room is open again and he can start
   * another; on the others it shows the room and waits for him (their `go` stays the game just played until he does).
   */
  again(leaderGone = false, ended?: Ended) {
    this.back = true;
    this.said = -1e9;
    // Everybody says again whether he is in for the next one.
    this.me.ready = false;
    if (this.leader) {
      if (!this.go) return;
      if (ended && ended.seed === this.go.seed) this.ended = ended;
      this.go = null;
      this.played = true;
      this.members = this.members.filter((m) => !this.left.has(m.id));
      this.left.clear();
      for (const m of this.members) {
        m.ready = false;
        // (One who was away when the game began, or went during it, is shown away again if nothing comes.)
        delete m.away;
        this.heard.set(m.id, this.now);
      }
      this.changed();
    } else {
      if (!this.played) for (const m of this.members) this.heard.set(m.id, this.now);
      this.played = true;
      // (The game itself saw the leader's phone go: no need to wait the whole time for a word from him, only long
      // enough to hear who else is back.)
      this.leaderAt = leaderGone ? this.now - ROOM.takeAfter + 2 * ROOM.beat : this.now;
    }
  }

  /** Leave: the leader's leaving ends the room for everybody. */
  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.at === "in") this.wire.send(this.channel, { y: "B", id: this.me.id });
    this.wire.leave(this.channel);
  }

  private hear(raw: unknown) {
    if (this.closed || this.out || !raw || typeof raw !== "object") return;
    const m = raw as Record<string, unknown>;
    const id = text(m["id"], 40);
    if (!id || id === this.me.id) return;
    // How the game ended, from the phone that made it: taken whoever runs the room by now (a line lost over the last
    // play leaves two phones that each think they do).
    if (id === this.madeBy) {
      const e = cleanEnded(m["e"]);
      if (e && e.seed === this.lastGo?.seed && e.seed !== this.ended?.seed) {
        this.ended = e;
        this.changed();
      }
    }
    if (this.hearCard(id, m)) return;
    if (m["y"] === "B") {
      if (!this.leader && id === this.leaderId && this.at === "in") {
        this.went = this.by;
        this.changed();
      }
      if (this.leader) {
        if (this.go) this.left.add(id);
        else if (this.members.some((x) => x.id === id)) {
          this.members = this.members.filter((x) => x.id !== id);
          this.changed();
        }
      } else if (id === this.leaderId && this.at === "in" && this.played && this.back) {
        // After a game the room outlives its maker: the next on the list takes it, without the long wait.
        this.heard.delete(id);
        this.leaderAt = Math.min(this.leaderAt, this.now - ROOM.takeAfter + ROOM.beat);
      } else if (id === this.leaderId && this.at === "in" && !this.go) this.at = "gone";
      else this.heard.delete(id);
      return;
    }
    if (m["y"] === "H") {
      // (The others listen to each other too: after a game, one of them may have to take the room over.)
      this.heard.set(id, this.now);
      if (!this.leader || this.at !== "in" || this.removed.has(id)) return;
      const ready = m["r"] === 1;
      if (m["q"] === 1) this.passers.add(id);
      else this.passers.delete(id);
      const outfit = cleanOutfit(m["o"]);
      const has = this.members.find((x) => x.id === id);
      const wish = m["s"] === 0 || m["s"] === 1 ? m["s"] : null;
      if (has) {
        if (has.ready !== ready || has.outfit !== outfit) {
          has.ready = ready;
          if (outfit) has.outfit = outfit;
          else delete has.outfit;
          this.changed();
        }
        // He asks for the other team: yes, if it has a spot.
        if (
          this.versus &&
          !this.go &&
          wish !== null &&
          wish !== (has.side ?? 0) &&
          this.on(wish).length < ROOM.seats
        ) {
          has.side = wish;
          this.changed();
        }
        // He plays in the game that is on and still talks to the room: every "it has started" was lost on the way to
        // him (the room has gone quiet by now). Say it again, a beat apart, until he is in.
        if (
          this.go &&
          this.goSaid >= ROOM.startFor &&
          (this.go.ids.includes(id) || this.go.away?.includes(id)) &&
          this.now - this.lateSaid >= ROOM.beat
        ) {
          this.lateSaid = this.now;
          this.sayList();
        }
        return;
      }
      // No seat left, but somebody in one is away: the one here gets it (he may be the same person, his app opened anew).
      if (!this.go && this.members.length >= this.room) {
        const gone = this.members
          .filter((x) => x.away)
          .sort((a, b) => this.quiet(b.id) - this.quiet(a.id))[0];
        if (gone) this.members = this.members.filter((x) => x !== gone);
      }
      if (this.go || this.members.length >= this.room) {
        // Somebody the list has no room for still gets an answer at once, so his phone can tell him why.
        this.said = Math.min(this.said, this.now - ROOM.beat + 250);
        // During a game the room is silent, so that answer is said here: "this game has started", not "no such game".
        if (this.go && this.now - this.lateSaid >= ROOM.beat) {
          this.lateSaid = this.now;
          this.sayList();
        }
        return;
      }
      // People on both teams: a new one goes where fewer are (the other team first, so two phones are one a side).
      const side = this.versus && this.on(1).length < this.on(0).length ? 1 : 0;
      this.members.push({
        id,
        name: cleanName(m["n"]),
        ready,
        ...(outfit ? { outfit } : {}),
        ...(side ? { side } : {}),
      });
      this.changed();
      return;
    }
    if (m["y"] !== "R") return;
    let follow: "" | "new" | "down" = "";
    if (this.leader) {
      // Another phone made a room with this code first.
      if (this.at === "looking") this.at = "taken";
      // This phone was away too long and the room was taken over (or two took it at once: the one named first in the
      // other's list stays): it follows the new leader as one of the others.
      const first = Array.isArray(m["m"])
        ? text((m["m"][0] as Record<string, unknown> | null)?.["id"], 40)
        : null;
      const over = m["t"] === this.me.id || (this.took && m["t"] === this.took && id < this.me.id);
      if (this.at !== "in" || this.go || !over || first !== id) return;
      follow = "down";
    } else if (this.leaderId && id !== this.leaderId) {
      // A new leader is followed only when it says it replaces this phone's own, and that one has been silent.
      if (m["t"] !== this.leaderId || !this.played || this.now - this.leaderAt < 2 * ROOM.beat)
        return;
      follow = "new";
    }
    const list = Array.isArray(m["m"]) ? m["m"] : null;
    const foe = text(m["f"], 40);
    const versus = m["p"] === 1;
    const room = foe ? Math.min(this.most, holds(foe, versus)) : 0;
    if (!list || !foe || list.length < 1 || list.length > room) return;
    const members: Member[] = [];
    for (const x of list) {
      const mid = text((x as Record<string, unknown> | null)?.["id"], 40);
      if (!mid || members.some((y) => y.id === mid)) return;
      const r = x as Record<string, unknown>;
      const outfit = cleanOutfit(r["outfit"]);
      members.push({
        id: mid,
        name: cleanName(r["name"]),
        ready: r["ready"] === true,
        ...(outfit ? { outfit } : {}),
        ...(r["away"] === true && mid !== this.me.id ? { away: true } : {}),
        ...(versus && r["side"] === 1 ? { side: 1 as const } : {}),
      });
    }
    const v = m["v"];
    if (members[0]!.id !== id || typeof v !== "number" || !Number.isInteger(v)) return;
    if (follow) {
      // (Only now, with a list that reads right.) A new leader's lists are counted from its own start.
      this.v = -1;
      if (follow === "down") {
        this.leader = false;
        this.took = "";
        this.played = true;
      }
    }
    this.leaderId = id;
    this.leaderAt = this.now;
    if (Array.isArray(m["x"]) && m["x"].includes(this.me.id)) {
      this.out = true;
      this.at = "gone";
      return;
    }
    this.by = cleanName(m["n"]);
    const mine = members.some((x) => x.id === this.me.id);
    const g = m["go"] as Record<string, unknown> | undefined;
    let go: Go | null = null;
    if (g && typeof g === "object") {
      const seed = g["seed"];
      const ids = Array.isArray(g["ids"]) ? g["ids"].map((v) => text(v, 40)) : null;
      const gf = text(g["foe"], 40);
      if (
        typeof seed === "number" &&
        Number.isInteger(seed) &&
        seed >= 0 &&
        ids &&
        ids.length >= 1 &&
        ids.length <= ROOM.seats &&
        ids.every((v) => v) &&
        gf
      ) {
        const away = Array.isArray(g["away"]) ? g["away"].map((v) => text(v, 40)) : null;
        const ok = !away || (away.length >= 1 && away.length <= ROOM.seats && away.every((v) => v));
        const run = cleanRun(g["run"]);
        if (ok)
          go = {
            seed,
            ids: ids as string[],
            foe: gf,
            ...(away ? { away: away as string[] } : {}),
            ...(run ? { run } : {}),
            ...(g["pass"] === 1 ? { pass: 1 as const } : {}),
          };
      }
    }
    if (!mine) {
      // Not on the list: there is no seat left, or they are already playing. Until the leader has heard this phone it is just looking.
      if (go) this.at = "started";
      else if (members.length >= room) this.at = "full";
      return;
    }
    this.at = "in";
    if (v < this.v) return;
    this.v = v;
    this.members = members;
    this.foe = foe;
    this.versus = versus;
    // The team he asked for: once the list shows him there, he has stopped asking.
    const me = members.find((x) => x.id === this.me.id);
    if (this.wish !== null && (!versus || (me?.side ?? 0) === this.wish)) this.wish = null;
    if (go?.seed !== this.go?.seed) this.back = !go;
    this.go = go;
    if (go) (this.lastGo = go), (this.madeBy = id);
    const ended = cleanEnded(m["e"]);
    if (ended) this.ended = ended;
  }
}

/**
 * The names to show, in the members' order. Two phones signed in to the same account have the same name, so the second
 * "Cory" is shown as "Cory 2" (and the third as "Cory 3"): on every phone alike, since everybody has the same list.
 */
export function shownNames(members: readonly Member[]): string[] {
  const seen = new Map<string, number>();
  return members.map((m) => {
    const n = (seen.get(m.name) ?? 0) + 1;
    seen.set(m.name, n);
    return n > 1 ? `${m.name} ${n}` : m.name;
  });
}
