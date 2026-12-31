/**
 * Park football · the screen: five on five in the Lot, one man all game (lib/park/football/lot/game.ts keeps the game; this draws it).
 * It is the Jump In field (rebuild/gameday PlayField) with its one-man add-on switched on, as football's career uses it. Between plays:
 * four big buttons and who throws, never a play book. First version: nothing wild, no friends, the computer's eight teams.
 *
 * `LotFootball` is the part a page mounts (behind its own switch): it sets the Lot as the field, plays one team after another and
 * remembers who he has beaten (lib/park/football/lot/kept.ts).
 */
import { LoadingTip } from "@/components/rebuild/gameday/loading-tip";
import { Repeat, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { kitFor, kitForDefense } from "@/components/rebuild/gameday/draw";
import { footballOutfits, lotOutfits, PASSER_OUTFITS } from "@/components/park/clothes/football-outfits";
import { useDressed } from "@/components/park/clothes/in-game";
import { myOutfit } from "@/components/park/clothes/mine";
import { PlayPicker } from "@/components/park/menu/play-pic";
import { loadStreet } from "@/components/park/clothes/wear";
import { AfterShow } from "@/components/rebuild/nba/gameday/after-show";
import { lotEnd, LOT_SEEN } from "./lot-end";
import { want } from "@/components/rebuild/athlete/packs";
import { PlayField } from "@/components/rebuild/gameday/play-field";
import { GameScreen as Screen, isPaused, usePause } from "@/components/rebuild/gameday/sideways";
import { useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { ParkSettings } from "./settings";
import { heroLook } from "@/lib/career/hero-look";
import { setParkField } from "@/lib/park/field";
import { ENGINE_PRESSES, LOT_CLOCK, LOT_PRESSES, LotDoor } from "@/lib/park/football/lot/door";
import type { LotCall, LotDown } from "@/lib/park/football/lot/game";
import { LotGame } from "@/lib/park/football/lot/game";
import { overWords } from "@/lib/park/football/lot/over";
import { lotThrowsOn } from "@/lib/park/football/lot/throws";
import { LotThrows, type LotThrowsHandle } from "./lot-throws";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { footballCrew } from "@/lib/park/football/brain/men";
import { keptTwo } from "@/lib/park/football/two/kept";
import { pairOf } from "@/lib/park/football/two/pairs";
import { tougherOn } from "@/lib/park/football/two/tougher";
import { youCoverOn } from "@/lib/park/football/two/you-cover";
import { youThrowOn } from "@/lib/park/football/two/you-throw";
import { MATE, type PasserId, passerOf } from "@/lib/park/football/lot-looks";
import { today } from "@/lib/park/today";
import { keepMe, keepPasser, keptMe, keptPasser } from "@/lib/park/football/two/passer";
import { thisWeek } from "@/lib/park/football/two/week";
import { TwoPasser } from "@/components/park/football/two-passer";
import { lineupOf } from "@/lib/park/football/down";
import { TwoCover } from "./two-cover";
import { TwoOnTwo } from "./two-on-two";
import { AirPracticeScreen } from "@/components/rebuild/gameday/air-practice";
import { OneOver, useOne } from "./one-on-one";
import { goScore } from "@/lib/park/football/one/go";
import { countLot, nextLotTeam, phone } from "@/lib/park/football/lot/kept";
import { didToday } from "@/lib/city/coins";
import { pieceWon } from "@/lib/park/team-pieces";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { LOT_SAYS, LOT_TIP_MS, lotFirstDid, lotFirstNeeds, sackWhy } from "@/lib/park/football/lot/first";
import { keepLastScore } from "@/lib/park/last-score";
import type { ParkPlay } from "@/lib/park/football/plays";
import { TRY, type FootRules } from "@/lib/park/football/rules";
import type { LotYou } from "@/lib/park/football/you";
import type { CamWant } from "@/components/rebuild/gameday/stage3d";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import type { Team } from "@/lib/rebuild/types";
import { small } from "@/components/rebuild/gameday/small";

/** The Park's gold, as on the basketball courts (styles.css .nbp-arcade). */
const GOLD = { "--primary": "oklch(0.8 0.16 82)", "--primary-foreground": "oklch(0.12 0.012 260)" } as React.CSSProperties;
const US = { name: "Your five", nick: "You", ab: "YOU", c: "#1d5fd0", c2: "#f4f5f7" };
type Stage = "call" | "play" | "after" | "try" | "over";
/** How long the line about his job stays up. */
const HINT = 2000;
/** The camera when he is against one man: yards behind him, yards up, and how far past him it looks. */
/** The camera of free football: behind him and above; with a ball up, farther out and higher by how far the ball is from him. */
const FREE = { back: 9.5, height: 5.4, ahead: 7, speed: 4, fast: 6, most: 32, out: 0.22, up: 0.4, z: 0.45 };
/** The camera on the man who just did it: close and quick, looking at his chest, swung round to his side. */
const DID = { back: 6.5, height: 4.4, ahead: 0, lookUp: 1, speed: 9, round: 1.1 };
/** The middle of the field, across (yards). */
const MIDDLE = 20;

/**
 * The game comes from outside (two phones, Park online's link): this screen then only shows `door` and hands every choice and press to
 * these, never to the door or its sim. The door is stepped from outside, as many steps at a time as it likes, and may be another object
 * from one frame to the next (the other phone took the game over, a save was loaded): it is read again every frame.
 */
export interface LotDrive {
  /** The door to show. Null for a moment on a phone that has just arrived. */
  door: LotDoor | null;
  /** Whose phone this is: 0 the one the game was made for, 1 the one who joined (one of the other five). */
  seat: 0 | 1;
  step: false;
  call(play: ParkPlay["id"], mine: boolean): void;
  snap(): void;
  tryFor(n: 1 | 2): void;
  press(what: string, ...args: (number | string | undefined)[]): void;
  stick(x: number, y: number): void;
  /** On the phone that joined: its own man drawn ahead of the game, for one drawing (net/own-lead.ts). */
  ahead?(sim: PlaySim, dt: number): (() => void) | null;
  /** The moves pressed here that can be shown before the game's word (the joined phone only). */
  early?(sim: PlaySim): string[];
  /** "Play again" at the end of a game: leaves it and says he is in for the next one, in one tap. */
  again?(): void;
  /** "Leave" at the end of a game: out of the friend's room, in one tap. */
  leave?(): void;
  /** The friend who made the game, once they have left: the end screen says so, and offers no other game. */
  makerLeft?: string | undefined;
  /** The friend across the field, as the scoreboard names him (up to 12 letters); without it, THEM. */
  them?: string | undefined;
  /**
   * One line about the other phone ("Sam stepped away. The computer plays for Sam."), drawn here under the field's own hint, at any
   * stage, in the field's frame: so it turns with the field whichever way the phone is held. Empty or left out: nothing is drawn.
   */
  note?: string | undefined;
  /** Told when this phone's field is there to be seen; and when it is gone again in the middle of the game (the phone dropped the graphics), until `shown`. */
  shown?: (() => void) | undefined;
  dark?: (() => void) | undefined;
}
/**
 * The camera of free football: behind him, wide enough to run, and never swinging by itself while he runs. When a ball is up it rises and
 * tilts so that the ball and he are both in the picture the whole flight, and comes back down as the ball reaches him.
 */
export function freeCam(s: PlaySim, id: string, theirs: boolean, hold = false): Partial<CamWant> | undefined {
  // (The engine's one-on-one, where it is on, has its own camera.)
  if (s.oo) return undefined;
  const me = s.byId.get(id);
  if (!me || (s.ball.held === me.id && !hold)) return undefined;
  const a = s.phase === "air" ? s.ball.air : null;
  if (!a) return { orbit: 0, fx: me.x, fy: me.y, back: FREE.back, height: FREE.height, ahead: FREE.ahead, pan: 1, lift: 0, speed: FREE.speed };
  const [bx, by] = [s.ball.x, s.ball.y];
  const far = Math.min(FREE.most, Math.hypot(bx - me.x, by - me.y));
  // Behind whichever of the two is nearer the camera, looking at the ground half way between them.
  const fy = theirs ? Math.max(me.y, by) : Math.min(me.y, by);
  return { orbit: 0, fx: (me.x + bx) / 2, fy, back: FREE.back + far * FREE.out, height: FREE.height + far * FREE.up + s.ball.z * FREE.z, ahead: FREE.ahead * 0.5 + far * 0.5, pan: 1, lift: 0, speed: FREE.fast };
}
const STICKS: ReadonlySet<string> = new Set(["moveQb", "moveMe", "moveDef", "steerDir"]);
/** How many frames the same stick is not sent again. */
const STICK_AGAIN = 15;
const fronts = new WeakMap<PlaySim, { of: LotDrive; sim: PlaySim }>();
/**
 * The sim as the field may have it when the game is not this screen's: everything can be read, and whatever the field presses goes to
 * the link instead (the stick as a stick, sent when it changes; a press the door does not know is dropped). One front per sim.
 */
function front(sim: PlaySim, drive: LotDrive): PlaySim {
  const had = fronts.get(sim);
  if (had?.of === drive) return had.sim;
  const bound = new Map<PropertyKey, unknown>();
  let [lx, ly, n] = [NaN, NaN, 0];
  const made = new Proxy(sim, {
    get(t, p) {
      if (typeof p === "string" && ENGINE_PRESSES.has(p)) {
        let f = bound.get(p);
        if (!f) {
          f = (...a: (number | string | undefined)[]) => {
            if (p === "snap") drive.snap();
            else if (STICKS.has(p)) {
              const [x, y] = [Number(a[0]) || 0, Number(a[1]) || 0];
              if (x !== lx || y !== ly || ++n >= STICK_AGAIN) ([lx, ly, n] = [x, y, 0]), drive.stick(x, y);
            } else if (LOT_PRESSES.has(p)) drive.press(p, ...a);
            return true;
          };
          bound.set(p, f);
        }
        return f;
      }
      const v = Reflect.get(t, p, t);
      if (typeof v !== "function") return v;
      let f = bound.get(p);
      if (!f) bound.set(p, (f = (v as (...a: unknown[]) => unknown).bind(t)));
      return f;
    },
  });
  fronts.set(sim, { of: drive, sim: made });
  return made;
}

export function LotFootball({ team, seed, me, onLeave, lite, rules, drive, practice, two, passer }: { /** TWO ON TWO: which of the four quarterbacks throws (lot-looks.ts PASSERS); only his looks. Left out: the calm one. */ passer?: PasserId | undefined; /** With `practice`: TWO ON TWO, one drive with a quarterback, in place of ONE ON ONE. */ two?: boolean | undefined; /** The team he starts against. */ team: string; seed: number; /** His own football player; left out, a stand-in. */ me?: LotYou | undefined; /** Out of the game: back to the teams. */ onLeave: () => void; lite?: boolean | undefined; /** Left out: the Lot's own (first to 26). */ rules?: FootRules | undefined; /** The game comes from outside (two phones). Left out: this screen keeps and steps its own. */ drive?: LotDrive | undefined; /** Catch practice instead of a game: him, a ball machine, then a corner. */ practice?: boolean | undefined }) {
  const [at, setAt] = useState({ team, n: 0 });
  // The football stage asks which field when it makes its arena; with none it builds the stadium.
  useMemo(() => setParkField("lot", !!lite, !!drive), [lite]); // eslint-disable-line react-hooks/exhaustive-deps -- a game on two phones stays one
  useEffect(() => () => setParkField(null), []);
  // The clothes come down while he picks a team (useParkClothes on that page). If they aren't there yet, wait for them a moment:
  // a game that starts without them is played in pads and helmets to its end.
  const [dressed, setDressed] = useState(false);
  useEffect(() => {
    let on = true;
    const done = () => on && setDressed(true);
    void Promise.race([Promise.all([loadStreet(1), loadStreet(2)]), new Promise((ok) => setTimeout(ok, 5000))]).then(done, done);
    return () => void (on = false);
  }, []);
  // Until the field is there the screen says so (it was plain black), and offers the way back when it takes too long.
  const [field, setField] = useState<"wait" | "late" | "there">("wait");
  // (There once it is drawn, not once its files are: the paints of a first visit take seconds more, and he snapped the ball and was sacked in the dark.)
  const shown = useCallback(() => void window.setTimeout(() => (setField("there"), drive?.shown?.()), 80), [drive]);
  useEffect(() => {
    if (!dressed) return;
    let on = true;
    const late = window.setTimeout(() => on && setField((f) => (f === "wait" ? "late" : f)), 12_000);
    return () => (window.clearTimeout(late), void (on = false));
  }, [dressed]);
  // (Practice has a screen of its own; this one only makes sure the Lot and his clothes are there first.)
  if (practice) return dressed ? <Practice two={two} passer={passer} seed={seed} me={me} onLeave={onLeave} /> : <p className="absolute inset-0 z-50 flex animate-pulse items-center justify-center bg-background font-display text-3xl" role="status">Loading the field…</p>;
  return (
    <Screen live={!!drive} team={US as unknown as Team} leaveNote="This game isn't kept." className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
      {dressed && <Game key={`${at.team}:${at.n}`} onShown={shown} team={at.team} seed={seed + at.n * 7919} me={me} rules={rules} drive={drive} onLeave={onLeave} onAgain={() => setAt((a) => ({ ...a, n: a.n + 1 }))} onNext={(id) => setAt((a) => ({ team: id, n: a.n + 1 }))} />}
      {field !== "there" && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background text-center" role="status">
          <p className="animate-pulse font-display text-3xl">Loading the field…</p>
          {field === "wait" && <LoadingTip kinds={["lot"]} />}
          {field === "late" && (
            <>
              <p className="max-w-xs text-[13px] text-muted-foreground">This is taking longer than it should.</p>
              <button type="button" onClick={onLeave} className="min-h-11 rounded-2xl border border-border px-5 font-bold">
                Back
              </button>
            </>
          )}
        </div>
      )}
    </Screen>
  );
}

/** His best run of catches, kept on the phone. */
const BEST = "bb.park.catch.best";
const bestKept = () => {
  try {
    return Math.max(0, Number(localStorage.getItem(BEST)) || 0);
  } catch {
    return 0;
  }
};
/** The Lot as the practice's ground, in yards from its line (the Lot's 62): sideline to sideline, and two yards short of the fence behind the far end zone. */
const ROOM = { left: 0, right: FIELD_W, far: 46 };
/** A team's five with this man third, which is the corner on him (`on`), or anywhere but third. Nobody named: as they stand. */
function cornerIs(crew: ReturnType<typeof footballCrew>, id: string | undefined, on: boolean) {
  const at = id ? crew.findIndex((p) => p.id === id) : -1, to = on ? 2 : 3;
  if (at >= 0 && (at === 2) !== on) [crew[to], crew[at]] = [crew[at]!, crew[to]!];
  return lineupOf(crew);
}
/** Balls alone before the corner comes by himself. */
const ALONE = 6;
const ALONE_HOW = ["Your left thumb runs you. Get open and catch what he throws.", "JUMP for a high ball, DIVE for one out of reach."] as const;
/**
 * Catch practice: Football gameplay's ball in the air (rebuild/play/air.ts and its screen: JUMP, DIVE, the tail, the ring) at the Lot, with
 * him as his own man in his street clothes. One run of balls, his place kept from ball to ball; catches in a row and his best.
 */
function Practice({ two, passer, seed, me, onLeave }: { two?: boolean | undefined; passer?: PasserId | undefined; seed: number; me?: LotYou | undefined; onLeave: () => void }) {
  // (Today's man, where he is switched on, is the corner: his team comes in place of the Lot's own. Read once, when the practice opens.)
  // (TWO ON TWO, where this week's team is switched on: they cover, with their own two men. lib/park/football/two/week.ts.)
  const week = useMemo(() => (two ? thisWeek() : null), [two]);
  const man = useMemo(() => (week ? null : (today()?.man ?? null)), [week]);
  // (Nobody here has his color on; in TWO ON TWO his quarterback and his mate are in one plain color of their own.)
  const [who, setWho] = useState(() => (two ? (youThrowOn() && keptMe() ? ("me" as const) : keptPasser()) : null));
  /** Without the ball instead: his choice, this visit's. */
  const [covering, setCovering] = useState(false);
  // (TWO ON TWO, and he catches: the pair he has come to, by his touchdowns in a row, and their team with them.)
  const [row, setRow] = useState(() => keptTwo().row);
  const pair = two && tougherOn() && !week && who !== "me" && !covering ? pairOf(row) : null;
  /** Who comes next: their clothes are made while the ones before them still stand there. */
  const [coming, setComing] = useState(row);
  const next = pair ? pairOf(coming).team : null;
  const foe = week?.team.id ?? pair?.team ?? man?.team.id ?? "night";
  const game = useMemo(() => new LotGame(foe, seed, me), [foe, seed, me]);
  // (A go has put the gold gloves on him: dressed anew at once, so their paint is here before he taps Again. The stage makes a man who has changed anew by itself
  // (stage3d's `wore`), so the screen stays as it is: made anew, the field's picture was empty for a moment.)
  const [dress, setDress] = useState(0);
  const thrower = useMemo(() => passerOf(who === "me" ? (keptPasser() ?? passer) : (who ?? passer)), [who, passer]);
  useDressed(() => ({ ...(next && next !== foe ? lotOutfits(next, myOutfit(), game.me.id) : {}), ...lotOutfits(foe, myOutfit(), game.me.id, two ? { passer: { id: game.mates[0]!.id, look: thrower.id }, mate: game.mates[2]!.id } : {}) }), `${seed}:${dress}:${thrower.id}:${foe}:${next}`);
  // (His practice wants its receiver third of the five, and a corner of the Lot's on him.)
  const [off, his, others] = useMemo(() => {
    const [qb, snapper, a, b] = game.mates as [typeof game.me, typeof game.me, typeof game.me, typeof game.me];
    // (Name, number and looks; what they can do stays.)
    const his2 = two ? [Object.assign({ ...qb }, { n: thrower.n, j: thrower.j, skin: thrower.skin, hero: thrower.hero }), Object.assign({ ...a }, MATE)] as const : ([qb, a] as const);
    return [lineupOf([his2[0], snapper, game.me, his2[1], b]), cornerIs(footballCrew(game.team, 5), pair?.men[0] ?? man?.id, true), cornerIs(footballCrew(game.team, 5), man?.id, false)];
  }, [game, man, two, thrower, pair]);
  const them = { ...(two ? { name: game.team.name, nick: game.team.name, ab: "LOT" } : { name: "Practice", nick: "Practice", ab: "PRA" }), c: game.team.c, c2: game.team.c2 };
  const kept = (n: number) => {
    try {
      if (n > bestKept()) localStorage.setItem(BEST, String(n));
    } catch {
      // (A phone that keeps nothing: the best is this visit's.)
    }
  };
  // ONE ON ONE (BB Players/FEEL.md) is what opens: him against one corner, four balls a go. The old run of balls is the warm-up behind its small button.
  const [alone, setAlone] = useState(false);
  /** The other side of the ball: he is the corner, and the receiver is one of theirs. */
  const [cover, setCover] = useState(false);
  const mine = useMemo(() => {
    const [a, b, c, d] = game.mates as [typeof game.me, typeof game.me, typeof game.me, typeof game.me];
    return lineupOf([a, b, game.me, c, d]);
  }, [game]);
  // (He covers, against the same quarterback: behind its own switch, off. Its door is Park menu's.)
  const picks = (id: PasserId | "me") => (keepMe(id === "me"), id !== "me" && keepPasser(id), setWho(id), setCovering(false));
  if (two && youCoverOn() && covering) return <TwoCover canMe={youThrowOn()} onWho={picks} off={his} def={mine} kit={kitForDefense(US, them)} onLeave={onLeave} />;
  // (He throws himself: behind its own switch, off. Park menu's choice of who throws gets a fifth face for it.)
  if (two) return <TwoOnTwo key={who === "me" ? "throw" : "catch"} youThrow={youThrowOn() && who === "me"} pairs={!!pair} canMe={youThrowOn()} onCover={youCoverOn() ? () => setCovering(true) : undefined} off={off} def={his} kit={kitFor(US, them)} who={who} row={row} onRow={(n, now) => (now ? setRow(n) : setComing(n))} onWho={picks} onLeave={onLeave} />;
  if (alone) return <AirPracticeScreen off={off} def={his} kit={kitFor(US, them)} onClose={onLeave} flow={{ alone: ALONE, best: bestKept(), onBest: kept }} room={ROOM} gear={{ solo: true, how: ALONE_HOW }} />;
  // (A screen of its own for each side: the field stays, the go and its best are the side's own.)
  const side = { onLeave, onSide: () => setCover((c) => !c), onDress: () => setDress((n) => n + 1) };
  return cover ? <One key="cover" cover off={his} def={() => mine} kit={kitForDefense(US, them)} {...side} /> : <One key="catch" off={off} def={(ball) => (!man || ball === 0 || ball >= 3 ? his : others)} kit={kitFor(US, them)} onAlone={() => setAlone(true)} {...side} />;
}
/** How to play, in the gear's sheet (settings.tsx). */
const ONE_HOW = {
  catches: ["Your left thumb runs you. Fake one way and cut the other: get open and he throws it to you.", "JUMP as the ball comes, then run it in. Four balls a go."],
  covers: ["Your left thumb runs you. Stay close to him: covered, the quarterback holds the ball.", "JUMP as the ball comes. Four balls a go."],
} as const;
const LOT_HOW = ["Five on five, and you play one man all game, offense and defense. First to 26.", LOT_SAYS.lights, LOT_SAYS.stick] as const;
/** One side of ONE ON ONE. `def`: the defense for this ball of the go (today's man has the first and the last; a teammate of his the two between). */
function One({ cover = false, off, def, kit, onLeave, onSide, onDress, onAlone }: { onDress: () => void; cover?: boolean; off: ReturnType<typeof lineupOf>; def: (ball: number) => ReturnType<typeof lineupOf>; kit: ReturnType<typeof kitFor>; onLeave: () => void; onSide: () => void; onAlone?: () => void }) {
  const one = useOne(cover);
  useEffect(() => {
    if (one.gold) onDress();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [one.gold]);
  return (
    <AirPracticeScreen
      off={off}
      def={def(one.go.balls.length)}
      kit={kit}
      onClose={onLeave}
      start={cover ? "corner" : "covered"}
      room={ROOM}
      gear={{ solo: true, how: cover ? ONE_HOW.covers : ONE_HOW.catches }}
      one={one.hooks}
      done={one.closed}
      board={[goScore(one.go), one.best]}
      top={<OneOver cover={cover} onSide={onSide} word={one.word} spot={one.spot} push={one.push} quiet={one.quiet} closed={one.closed} go={one.go} best={one.best} was={one.was} got={one.got} onAgain={one.again} onLeave={onLeave} {...(onAlone ? { onAlone } : {})} />}
    />
  );
}

function Game({ team, seed, me, rules, drive, onShown, onLeave, onAgain, onNext }: { /** The field and everybody on it are drawn. */ onShown: () => void; team: string; seed: number; me?: LotYou | undefined; rules?: FootRules | undefined; drive?: LotDrive | undefined; onLeave: () => void; onAgain: () => void; onNext: (team: string) => void }) {
  // The whole game is behind its front door (lib/park/football/lot/door.ts): this screen shows it, steps it and hands it his choices.
  const own = useMemo(() => (drive ? null : new LotDoor(team, seed, me, 0, rules, undefined, true)), [team, seed, me, rules, !drive]);
  const [, tick] = useState(0);
  // Somebody else's game: it moves without this screen, so look at it ten times a second (another door, another stage, a door at all).
  const looked = useRef("");
  const lookedAt = useRef<LotDoor | null>(null);
  useEffect(() => {
    if (!drive) return;
    const t = setInterval(() => {
      const d = drive.door;
      const key = d ? `${d.stage}:${d.game.g.snaps}:${d.set}` : "";
      if (key !== looked.current || d !== lookedAt.current) ((looked.current = key), (lookedAt.current = d), tick((n) => n + 1));
    }, 100);
    return () => clearInterval(t);
  }, [drive]);
  const door = drive ? drive.door : own;
  if (!door) return <p className="absolute inset-0 z-40 flex items-center justify-center bg-background font-display text-3xl" role="status">Joining the game…</p>;
  return <Play door={door} team={team} seed={seed} me={me} drive={drive} onShown={onShown} onLeave={onLeave} onAgain={onAgain} onNext={onNext} />;
}

function Play({ door, team, seed, me, drive, onShown, onLeave, onAgain, onNext }: { door: LotDoor; onShown: () => void; team: string; seed: number; me?: LotYou | undefined; drive?: LotDrive | undefined; onLeave: () => void; onAgain: () => void; onNext: (team: string) => void }) {
  const game = door.game;
  /** Whose phone: everything below is his side of it. */
  const k = drive?.seat ?? 0;
  const mineIs = (k === 1 ? game.other : game.me) ?? game.me;
  // Street clothes (Park menu's): his own outfit, his four in his color, the other five in theirs. Late clothes mean pads all game.
  /** Which of the four throws it when a teammate does, kept on this phone (the same pick as TWO ON TWO's); choosing him is one tap on his button. */
  const solo = !drive && !door.pair;
  const [arm, setArm] = useState(() => keptPasser() ?? "calm");
  const [picking, setPicking] = useState(false);
  if (solo) game.throwsIt(arm);
  // (Deuce is as he always was; another of the four comes in his own clothes, in your color, with his own face.)
  const other = !drive && arm !== "calm" ? passerOf(arm) : null;
  useDressed(() => ({ ...footballOutfits(team, [game.me, ...game.mates].map((p) => ({ id: p.id })), myOutfit(), game.me.id), ...(other ? { [game.mates[0]!.id]: { ...PASSER_OUTFITS[other.id], topA: myOutfit().topA } } : {}) }), `${seed}:${other?.id ?? ""}`);
  // (Seat 1 is one of the other five: he is dressed as they are. His own outfit on that side is Park menu's to add.)
  /** His career face and hair, where he has them (the stand-in has none). */
  const looks = useMemo(
    () => ({ ...(me?.look && k === 0 ? { [me.id]: { skin: me.look.skin, hair: me.look.hair, hero: heroLook(me.look) } } : {}), ...(other ? { [game.mates[0]!.id]: { skin: other.skin, hero: other.hero } } : {}) }),
    [me, k, other, game],
  );
  const ink = useMemo(() => myOutfit().topA, []);
  /** Drawn again when the door has moved on: another stage, another down, the ball ready to be snapped. */
  const [, redraw] = useState(0);
  const seen = useRef("");
  const lined = useRef<LotDown | null>(null);
  const stage: Stage = door.stage === "line" ? "play" : door.stage;
  /** The down on the field: the one being played, or the last one until the next lines up. */
  const shown = useRef<LotDown | null>(null);
  // (Another door than last time, two phones: nothing of the old one's downs is kept.)
  const of = useRef(door);
  if (of.current !== door) [of.current, shown.current, lined.current, seen.current] = [door, null, null, ""];
  if (game.now) shown.current = game.now;
  const now = shown.current;
  /** Who throws when it is his team's ball: kept from play to play, his to change. */
  const [mine, setMine] = useState(true);
  /** Without the ball he guards the middle and rushes, instead of covering a man. */
  const [rush, setRush] = useState(false);
  /** The ball may be snapped for him (a teammate throws, or their ball). */
  const [hint, setHint] = useState(false);
  const hintRef = useRef(false);
  hintRef.current = hint;
  // (On a down against one man the ball waits until he has read who that is.)
  const go = door.stage === "play" || (door.set && !(hint && game.now?.against));
  /** Times he has beaten them, counted when the game ended. */
  const [wins, setWins] = useState(0);
  const lights = useRef<HTMLDivElement>(null);
  /** His first downs as the passer (lot/first.ts): the throw tip is up; the down it was last said in, and the one whose snap was counted. */
  const [tip, setTip] = useState(false);
  const tipped = useRef<LotDown | null>(null);
  /** His men's buttons while he is the passer (lot-throws.tsx). */
  const throws = useRef<LotThrowsHandle>(null);
  const buttons = lotThrowsOn();
  const snapped = useRef<LotDown | null>(null);
  const sacked = useRef<LotDown | null>(null);
  const why = useRef("");
  /** Where the man who rushes was, across the field from him, the last time he was still more than three yards off. */
  const from = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => void timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // Leaving asks first; the app put away is a pause, never a play that runs on without him.
  const pause = usePause(onLeave);
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  // (Its moves come once a down has been played: here by then, and in nobody's way before.)
  const begun = game.g.snaps > 0;
  useEffect(() => {
    if (begun && arcadeOn() && !drive) void want("nfl-cheer"), void want("nfl-after");
  }, [begun, drive]);
  const overRef = useRef(false);
  overRef.current = stage === "over";
  const [prefs, setPrefs] = useJumpPrefs();
  /** The sim on the field, and whether a down is being played on it (the gear waits for its end). */
  const onField = useRef<PlaySim | null>(null);
  const between = useCallback(() => {
    const s = onField.current;
    return !s || s.phase === "pre" || s.phase === "motion" || !!s.result;
  }, []);
  useEffect(() => {
    // (Somebody else's game goes on without him: nothing to pause.)
    const away = () => void (document.hidden && !overRef.current && !drive && pauseRef.current());
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, []);

  const them = { name: game.team.name, nick: game.team.name, ab: game.team.ab, c: game.team.c, c2: game.team.c2 };
  const g = game.g;
  /** His team has the ball. */
  const ours = k === 0 ? game.ours : !game.ours;
  const calling = (stage === "call" || stage === "try") && ours && !game.over;
  /** He is on defense. */
  const theirs = calling ? false : now ? (k === 0 ? now.theirs : !now.theirs) : !ours;
  // (The colors go by who has the ball, not by who is looking.)
  const kit = (k === 0 ? theirs : !theirs) ? kitForDefense(US, them) : kitFor(US, them);
  const [job, task, against, said] = k === 0 ? [now?.job, now?.task, now?.against, game.last] : [now?.job1, now?.task1, now?.against1, game.last1];
  const score: [number, number] = [g.score[k]!, g.score[1 - k]!];
  /** After a touchdown: whose it is to say one or two. */
  const tries = stage === "try" && (game.choosing1 ? 1 : 0) === k;
  const counted = useRef(false);
  /** After anything that may have moved the door on. */
  const sync = () => {
    const key = `${door.stage}:${g.snaps}:${door.set}:${game.choosing}`;
    if (key === seen.current) return;
    seen.current = key;
    if (game.now && game.now !== lined.current) {
      lined.current = game.now;
      setHint(true);
      later(() => setHint(false), HINT);
    }
    if (door.stage === "over" && !counted.current && !drive) {
      counted.current = true;
      setWins(countLot(phone(), team, g.won === 0));
      didToday("played:lot", g.won === 0);
      if (g.won === 0) didToday("beat:park");
      // (And how it ended, for that team's card: his score first. Only a game played to its end comes here.)
      keepLastScore(phone(), "football", team, [g.score[0]!, g.score[1]!]);
    }
    redraw((n) => n + 1);
  };
  const lineUp = (call: LotCall) => (drive ? drive.call(call.play, call.mine) : door.call(0, call.play, call.mine), sync());
  // Their ball: nothing to choose and nobody on the field to step, so the door's short wait is run here.
  useEffect(() => {
    if (drive || door.stage !== "call" || game.ours || game.over) return;
    let t: ReturnType<typeof setTimeout>;
    const go = () => {
      // (The pause menu or the gear's sheet is up: their ball waits too.)
      if (isPaused()) return void (t = setTimeout(go, 300));
      for (let i = 0; i <= LOT_CLOCK.theirs && door.stage === "call"; i++) door.step();
      sync();
    };
    t = setTimeout(go, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [door.stage, g.snaps]);
  // (Somebody else's game moves between this screen's frames too.)
  useEffect(() => void (drive && sync()));
  /** One step of everything, from the field's own loop (which stands still while the game is paused). */
  const step = () => {
    if (calling) peek?.step();
    if (!drive) door.step();
    sync();
  };

  // While he chooses he looks at his five at the line, not at where the last play ended.
  // (Seat 1 has no such look yet: he sees where the last play ended.)
  const peek = useMemo(() => (calling && k === 0 ? game.peek(mine && !door.pair) : null), [calling, game, mine, g.snaps, g.yl, k, door.pair]);
  const real = calling && peek ? peek.sim : (now?.down.sim ?? null);
  // Somebody else's game: the field reads the sim and presses the link (never the peek, which is this screen's own).
  // (Two phones, before the very first down: the one who doesn't choose has nobody lined up yet, and without that his field was never drawn. Only to be looked at.)
  const nobody = !!drive && !real;
  const before = useMemo(() => (nobody ? game.peek(false).sim : null), [nobody, game]);
  const sim = (real && drive && real !== peek?.sim ? front(real, drive) : real) ?? before;
  const next = g.won === 0 && !drive ? nextLotTeam(team) : undefined;
  const bug = (
    <div className="pointer-events-none mx-auto mt-1 flex w-fit items-center gap-3 rounded-xl border border-border bg-background/85 px-3 py-1 text-[13px] font-bold tabular-nums">
      <span>YOU {score[0]}</span>
      <span className="text-muted-foreground">
        {door.pair ? (drive?.them?.trim().slice(0, 12) || "THEM") : them.ab} {score[1]}
      </span>
      {stage !== "over" && <span className={`${small("text-[11px]")} font-semibold text-muted-foreground`}>{game.where()}</span>}
      <span ref={lights} className="flex gap-1" aria-hidden>
        <i className="h-2.5 w-2.5 rounded-full bg-primary" />
        <i className="h-2.5 w-2.5 rounded-full bg-primary" />
      </span>
      {/* (Where football's other screens have it: the right end of the score.) */}
      {stage !== "over" && (
        <button type="button" onClick={pause} aria-label="Pause" className="relative after:absolute after:-inset-1.5 after:content-[''] pointer-events-auto -my-1 -mr-3 flex h-8 w-9 items-center justify-center border-l border-border text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
  const big = "min-h-12 rounded-2xl px-6 font-bold";
  const words = overWords(g.won === k, door.pair, game.team.name, drive?.them);
  const plain = "min-h-12 rounded-2xl border border-border bg-background/85 px-6 font-bold", first = "min-h-12 rounded-2xl bg-primary px-6 font-bold text-primary-foreground";
  const endCard = (
    <div role="dialog" aria-label={words.head} data-lot-end className="absolute inset-0 z-[70] flex flex-col items-center justify-between p-3 pb-[max(0.75rem,calc(var(--safe-bottom,0px)+0.25rem))] pt-[58px]" style={{ touchAction: "none", ...GOLD }}>
      <div className="rounded-2xl border border-border bg-background/85 px-6 py-3 text-center">
        <p className="flex items-baseline justify-center gap-5 font-display text-5xl leading-none">
          <span className={g.won === k ? "text-success" : ""}>{words.head}</span>
          <span className="tabular-nums">
            {score[0]} - {score[1]}
          </span>
        </p>
        <p className="mt-1.5 text-[14px] leading-snug">
          {words.after}
          {wins > 0 && `. Beaten ${wins === 1 ? "once" : `${wins} times`}`}
        </p>
      </div>
      <div className="flex justify-center gap-3">
        <button type="button" onClick={onLeave} className={plain}>
          Other teams
        </button>
        <button type="button" onClick={onAgain} className={next ? plain : first}>
          Play again
        </button>
        {next && (
          <button type="button" onClick={() => onNext(next.id)} className={first}>
            Next: {next.name}
          </button>
        )}
      </div>
    </div>
  );
  const panel =
    stage === "over" ? (
      <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/80 px-4 text-center">
        <div>
          <div className="font-display text-6xl leading-none">{words.head}</div>
          <p className="mt-2 text-[15px] tabular-nums">
            {score[0]} to {score[1]}
            {words.after && ` · ${words.after}`}
            {!door.pair && wins > 0 && <span className="text-muted-foreground"> · Beaten {wins === 1 ? "once" : `${wins} times`}</span>}
          </p>
          {arcadeOn() && !door.pair && g.won === k && pieceWon(game.team.id, wins) && <p className="mt-1 text-[15px] font-bold">{pieceWon(game.team.id, wins)!.name}: in your closet.</p>}
        </div>
        {drive?.makerLeft && <p role="status" className="text-[15px] font-semibold">{drive.makerLeft} left. You can start a new game.</p>}
        <div className="flex justify-center gap-3">
          {!drive?.makerLeft && (
            <button type="button" onClick={drive?.again ?? onLeave} className={`${big} border border-border bg-background/85`}>
              {/* (With a friend: the room's card after a game, already saying he is in.) */}
              {drive ? "Play again" : "Other teams"}
            </button>
          )}
          {drive?.leave && (
            <button type="button" onClick={drive.leave} className={`${big} border border-border bg-background/85`}>
              Leave
            </button>
          )}
          {!drive && (
            <button type="button" onClick={onAgain} className={`${big} ${next ? "border border-border bg-background/85" : "bg-primary text-primary-foreground"}`}>
              Play again
            </button>
          )}
          {next && (
            <button type="button" onClick={() => onNext(next.id)} className={`${big} bg-primary text-primary-foreground`}>
              Next: {next.name}
            </button>
          )}
        </div>
      </div>
    ) : stage === "try" && tries ? (
      <Card>
        <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-2">
          <div className="pr-2 font-display text-3xl leading-none">Touchdown</div>
          {([1, 2] as const).map((n) => (
            <button key={n} type="button" onClick={() => (drive ? drive.tryFor(n) : door.tryFor(0, n), sync())} className="h-14 border border-border bg-background px-3 text-left active:bg-muted">
              <b className="block text-[15px]">{n === 1 ? "One more" : "Two more"}</b>
              <span className="text-[12px] text-muted-foreground">From the {TRY[n]}</span>
            </button>
          ))}
        </div>
      </Card>
    ) : stage === "call" && ours ? (
      <Card>
        {/* One row, low: his own man stands just above it. Everything in it is a finger high (44 px), and no wider than what the notch leaves. */}
        <div className={`grid gap-2 ${door.pair ? "grid-cols-1" : drive ? "grid-cols-[1fr_auto]" : "grid-cols-[1fr_auto_auto]"}`}>
          {/* Park menu's: four small fields drawn from the plays themselves, his own line in his outfit's color. */}
          <PlayPicker plays={game.plays} me={(p) => (mine && !door.pair && p.id !== "pitch" ? "QB" : "SLOT")} color={ink} onPick={(id) => lineUp({ play: id, mine })} />
          <div className={`h-[92px] flex-col justify-between text-[12px] ${door.pair ? "hidden" : "flex"}`}>
            {([true, false] as const).map((v) => (
              <button key={String(v)} type="button" onClick={() => (!v && !mine && solo ? setPicking(true) : setMine(v))} aria-pressed={mine === v} className={`h-11 rounded-xl border px-2.5 text-left font-semibold ${mine === v ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
                {v ? "You throw" : `${game.mates[0]!.n} throws${!mine && solo ? " · change" : ""}`}
              </button>
            ))}
          </div>
          {/* What he is without the ball: his last answer stands, and nothing waits for one. */}
          {!drive && (
            <button type="button" onClick={() => (door.guard(0, !rush), setRush(!rush))} className="h-[92px] w-[92px] rounded-xl border border-border px-2 text-left text-[12px] font-semibold leading-tight text-muted-foreground">
              Their ball: you {rush ? "rush the passer" : "cover a man"}
              <span className="mt-1 flex items-center gap-1 text-foreground">
                <Repeat className="h-3.5 w-3.5 text-primary" aria-hidden /> change
              </span>
            </button>
          )}
        </div>
      </Card>
    ) : null;
  /**
   * The man he is against: the camera close behind him, that man big in front, from the line-up until the ball is thrown.
   * (A receiver looks up the field over his own shoulder at his corner; covering, he looks back at the man he has.)
   */
  /** The play is over: the camera belongs to whoever just did it. The scorer, the man who picked it off, the man who made the stop. */
  const did = (s: PlaySim): Partial<CamWant> | undefined => {
    const r = s.result;
    if (!r) return undefined;
    const stop = r.kind === "sack" || r.kind === "int" || ((r.kind === "run" || r.kind === "pass" || r.kind === "inc") && r.yards <= 0 && !r.td);
    const e = r.td && !r.defTd ? s.byId.get(s.ball.held ?? "") : stop || r.defTd ? s.byId.get(r.by ?? "") : undefined;
    if (!e) return undefined;
    // From the side the field is wider on and a little above: the men who were chasing him are not left standing in front of the lens.
    return { orbit: (e.x < MIDDLE ? 1 : -1) * DID.round, fx: e.x, fy: e.y, back: DID.back, height: DID.height, ahead: DID.ahead, lookUp: DID.lookUp, pan: 1, lift: 0, speed: DID.speed };
  };
  /**
   * Free football: behind him, wide enough to run, and never swinging by itself while he runs. When a ball is up it rises and tilts so
   * that the ball and he are both in the picture the whole flight, and comes back down as the ball reaches him.
   */
  const close = (s: PlaySim): Partial<CamWant> | undefined => (s.result ? did(s) : freeCam(s, mineIs.id, theirs));
  const say = stage === "after" && said ? said : null;
  // His first downs as the passer, on his own phone's game: what to tap, and after a sack why. (Somebody else's game has its own line there.)
  const passer = !drive && !theirs && job === "qb";
  const down = now?.down;
  // (The ball waits for his tap: the down is lined up and nothing has moved. `door.set` is not asked: that is the ball snapped for him.)
  const atLine = passer && door.stage === "line" && !!down && down === game.now?.down && down.sim.phase === "pre" && !down.sim.result && lotFirstNeeds(phone(), "snap");
  const wasSacked = passer && !!say && down?.sim.result?.kind === "sack";
  if (wasSacked && now && sacked.current !== now) {
    sacked.current = now;
    why.current = lotFirstNeeds(phone(), "sack") ? sackWhy(from.current) : "";
    lotFirstDid(phone(), "sack");
  }
  const passerRef = useRef(false);
  passerRef.current = passer;
  const word = say ? say.text : stage === "play" && hint && task ? task : stage === "call" && !ours ? "Their ball" : stage === "try" && !tries ? "Touchdown for them" : "";

  onField.current = sim;
  // (New look: it is over, and one sees how they take it before the card. Alone only: on two phones each man stands where the other phone has him.)
  const how = arcadeOn() && !drive && stage === "over" && now && sim ? lotEnd(sim, mineIs.id, g.won === k, theirs, score) : null;
  const last = useMemo(() => how, [how?.hero, how?.won, !how]); // eslint-disable-line react-hooks/exhaustive-deps -- one scene per game, not one per picture
  return (
    <>
      <PlayField
        sound={prefs.sound}
        buzz={prefs.buzz}
        park
        pair={!!drive}
        throws={buttons && passer}
        sim={sim}
        kit={kit}
        side={theirs ? "d" : "o"}
        locked={stage !== "play"}
        ready={go && !drive}
        onShown={onShown}
        onDark={drive?.dark}
        toGo={stage === "play" ? game.need : 0}
        onResult={sync}
        bug={bug}
        top={null}
        panel={null}
        board={[score[0], score[1], stage === "play" && !g.tryFor ? g.down : 0, stage === "play" ? game.need : 0]}
        career={calling ? { me: mineIs.id, job: mine && !door.pair ? "qb" : "skill", step, idle: () => false, looks } : now && job ? { me: mineIs.id, job, step, idle: () => false, looks, cam: close, last } : undefined}
        ahead={drive?.ahead}
        early={drive?.early}
        onFrame={(live) => {
          // The line about his job is gone at the snap.
          if (hintRef.current && live === sim && sim !== peek?.sim && live.phase !== "pre" && live.phase !== "motion") setHint(false);
          // His first downs as the passer: a snap counted once a down, and how to throw said as the ball comes to him.
          const at = game.now;
          throws.current?.frame(passerRef.current && at && live === at.down.sim && !live.result ? live : null);
          // (The ball is on its way: the line about throwing it is out of the way of where it goes.)
          if (buttons && live.ball.air) setTip(false);
          if (passerRef.current && at && live === at.down.sim && live.phase === "live") {
            if (snapped.current !== at) ((snapped.current = at), (from.current = 0), lotFirstDid(phone(), "snap"), redraw((n) => n + 1));
            const qb = live.ents.find((e) => e.id === mineIs.id), r = at.down.rusher;
            if (qb && Math.hypot(r.x - qb.x, r.y - qb.y) > 3) from.current = r.x - qb.x;
            if (tipped.current !== at && lotFirstNeeds(phone(), "throw")) {
              tipped.current = at;
              lotFirstDid(phone(), "throw");
              setTip(true);
              later(() => setTip(false), LOT_TIP_MS);
            }
          }
          // The count: two lights over the ball. When both are out he may come (and the passer may run).
          const el = lights.current, d = game.now?.down;
          if (!el || !d) return;
          const left = d.sim.phase === "live" ? d.left : d.sim.phase === "pre" || d.sim.phase === "motion" ? d.o.count : 0;
          const on = Math.ceil((left / d.o.count) * 2);
          for (let i = 0; i < 2; i++) (el.children[i] as HTMLElement).style.opacity = i < on ? "1" : "0.15";
        }}
      />
      {buttons && stage === "play" && <LotThrows ref={throws} />}
      {stage !== "over" && (
        <ParkSettings solo={!drive} between={between} how={[buttons ? LOT_SAYS.tap : drive ? LOT_SAYS.throwAny : LOT_SAYS.throw, ...LOT_HOW]} sound={prefs.sound} onSound={(on) => setPrefs({ sound: on })} buzz={prefs.buzz} onBuzz={(on) => setPrefs({ buzz: on })} onLeave={onLeave} />
      )}
      {/* One line: what happened, low between the thumbs; what he is there to do, up under the score for two seconds and gone at the snap. */}
      {word && stage !== "over" && (
        <div className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center ${say || stage !== "play" ? "bottom-[24%]" : "top-11"}`}>
          <span className={`rounded px-3 py-1 ${say ? `font-display text-2xl leading-none ${say.good ? "bg-primary text-primary-foreground" : "bg-background/90 text-foreground"}` : "bg-background/85 text-[13px] font-semibold"}`}>{word}</span>
        </div>
      )}
      {wasSacked && why.current && stage !== "over" && (
        <div data-lot-why className="pointer-events-none absolute inset-x-0 bottom-[15%] z-20 flex justify-center px-3">
          <span className="rounded bg-background/90 px-3 py-1 text-[13px] font-semibold text-foreground">{why.current}</span>
        </div>
      )}
      {atLine && (
        <div data-lot-snap className="pointer-events-none absolute inset-x-0 bottom-[26%] z-20 flex flex-col items-center gap-1.5 px-3">
          <span className="animate-pulse rounded-2xl bg-primary px-5 py-2 font-display text-3xl leading-none text-primary-foreground shadow-lg">{LOT_SAYS.snap}</span>
          <span className="rounded bg-background/85 px-3 py-1 text-center text-[12px] font-semibold text-foreground">{LOT_SAYS.lights}</span>
        </div>
      )}
      {tip && passer && stage === "play" && (
        <div data-lot-throw className="pointer-events-none absolute inset-x-0 top-[88px] z-20 flex justify-center px-6">
          <span className="animate-in fade-in zoom-in-95 rounded-2xl bg-background/85 px-4 py-2 text-center text-sm font-semibold leading-snug shadow-lg duration-200">
            {buttons ? LOT_SAYS.tap : drive ? LOT_SAYS.throwAny : LOT_SAYS.throw}
            <span className={`mt-0.5 block ${small("text-[11px]")} font-normal text-muted-foreground`}>{LOT_SAYS.stick}</span>
          </span>
        </div>
      )}
      {/* The other phone's line (two people): one row under the hint's place, over the end card too. */}
      {drive?.note?.trim() && (
        <div data-lot-note className="pointer-events-none absolute inset-x-0 top-[5.25rem] z-30 flex justify-center px-3">
          <span className="max-w-full rounded-2xl border border-border bg-background/85 px-4 py-1.5 text-center text-[13px] font-bold leading-tight text-foreground">{drive.note.trim()}</span>
        </div>
      )}
      {/* (Not in the field's own bottom slot: the camera lifts the line clear of whatever is there, and a card this tall lifts it off the field.) */}
      {/* (The same card as after a game on the basketball courts, beside them: after-show.tsx waits, and a tap skips.) */}
      {last && <AfterShow ms={LOT_SEEN * 1000}>{endCard}</AfterShow>}
      {panel && !last && <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 ${stage === "over" ? "top-0" : ""}`}>{panel}</div>}
      {picking && solo && stage === "call" && <TwoPasser who={arm} onPick={(id) => id !== "me" && (keepPasser(id), setArm(id), setPicking(false))} />}
    </>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="pointer-events-auto mx-auto mb-[max(0.25rem,var(--safe-bottom,0px))] w-[min(760px,calc(97%-var(--side-l,0px)-var(--side-r,0px)))] rounded-2xl border border-border bg-background/90 p-2">{children}</div>;
}

