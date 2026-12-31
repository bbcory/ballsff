/**
 * TWO ON TWO at the Lot (BB Players/FREE-FOOTBALL.md, Cory's words at its end): one drive with a real quarterback, he is one of the two receivers. What stands round the picture: how
 * far it still is and how many tries are left, what his first drive says (two-words.tsx), and at the end what came of it (menu/two-end.tsx). There is no menu between the tries: they
 * line up again and on it goes. The down is the engine's (rebuild/play/two-on-two.ts), the drive lib/park/football/two/drive.ts, the picture the practice's screen's.
 */
import { startUp } from "@/lib/rebuild/start-load";
import { gameNext } from "@/components/rebuild/start";
import { useAskLeave } from "./ask-leave";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { many } from "@/lib/many";
import { noPick, pickNow, pickOver, TWO_DANCES, twoDancesOn, type Picking } from "@/lib/park/football/two/dances";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { User } from "lucide-react";
import { footballTeam } from "@/lib/park/football/teams";
import { pairOf, type Pair } from "@/lib/park/football/two/pairs";
import { isNewTo, taught, throwWord } from "@/lib/park/football/two/sides";
import { DRIVE, driveAfter, newDrive, twoOnTwo, type Drive } from "@/lib/park/football/two/drive";
import { passerOf, type PasserId } from "@/lib/park/football/lot-looks";
import { countTwo, keptTwo } from "@/lib/park/football/two/kept";
import { countWeek, weekWord } from "@/lib/park/football/two/week";
import { YouCover } from "@/lib/rebuild/play/you-cover";
import { YouThrow } from "@/lib/rebuild/play/you-throw";
import { triedFor, triesLeft, TWO_SAYS, twoWord } from "@/lib/park/football/two/words";
import { firstWord, isFirst, nothingDone } from "@/lib/park/football/one/first";
import { bestOne } from "@/lib/park/football/one/kept";
import { AirPracticeScreen, type OneHooks } from "@/components/rebuild/gameday/air-practice";
import type { TwoOnTwo as Down } from "@/lib/rebuild/play/two-on-two";
import { GameScreen } from "@/components/rebuild/gameday/sideways";
import { TwoPasser } from "./two-passer";
import { TwoEnd } from "@/components/park/menu/two-end";
import { FirstWords, pushTo, standAt, type Word } from "./first-words";
import { TwoWords, type TwoWordsHandle } from "./two-words";

type Screen = Parameters<typeof AirPracticeScreen>[0];
/** How to play, in the gear's sheet (settings.tsx): catching, and throwing. */
export const TWO_HOW = {
  catches: ["Your left thumb runs you. Get away from your man and he throws it to you.", "JUMP for a high ball, DIVE for one out of reach. Get it all the way before your tries run out."],
  throws: ["A gold ring means your man is open. Tap the button on his side to throw, hold it for a high ball.", "Four tries to get it all the way."],
} as const;
/** What a try has brought stands so long (milliseconds). */
const TRIED = 1300;

/** The same test as where the word is said (gameday/air-practice.tsx): calm feel has none, nor does a ball for his mate, one thrown away, one he kept, or one he covers and never touched. */
const whySaid = (x: unknown): boolean => {
  const s = x as { feel?: string; carry?: unknown; end?: { kind: string } | null; wr?: unknown; me?: unknown; thrownAway?: boolean; kept?: boolean };
  if ((s.feel ?? "A") === "A" || s.kept || s.carry || !s.end) return false;
  if (x instanceof YouCover) return s.end.kind === "knocked" || s.end.kind === "picked";
  return s.wr === s.me && !s.thrownAway;
};

/** Something to choose comes before the field: the scene that stands in front opens on it. */
function Here() {
  useEffect(startUp, []);
  return null;
}
export function TwoOnTwo({ off, def, kit, who, onWho, youThrow = false, pairs = false, canMe = false, onCover, row = 0, onRow, onLeave }: { /** He throws himself (rebuild/play/you-throw.ts). Said once, as it opens. */ youThrow?: boolean; /** He catches against the pairs (pairs.ts): each says from where, and in how many tries. */ pairs?: boolean; /** His touchdowns in a row, as those who stand against him go by them; and that they have changed: `now` false as a drive ends (get them ready), true as he goes on (they come). */ row?: number; onRow?: (row: number, now: boolean) => void; off: Screen["off"]; def: Screen["def"]; kit: Screen["kit"]; /** Who throws for him; null: he has never chosen, and is asked first. */ who: PasserId | "me" | null; onWho: (id: PasserId | "me") => void; /** He can choose to throw it himself; and the door to covering. */ canMe?: boolean; onCover?: (() => void) | undefined; onLeave: () => void }) {
  const [askLeave, asking] = useAskLeave(onLeave);
  /** He is choosing again, after a drive. */
  const [choosing, setChoosing] = useState(false);
  const [drive, setDrive] = useState<Drive>(() => newDrive(null, keptTwo().row, pairs));
  /** The drive is over, and he stands again: his row before it and after it. */
  const [closed, setClosed] = useState<{ row: number; was: number; best: number } | null>(null);
  /** A ball is in the air: nothing at the top, that is where it is seen. */
  const [flying, setFlying] = useState(false);
  const [tried, setTried] = useState<{ id: number; text: string } | null>(null);
  /** ONE ON ONE's three words for the ball that comes to him: only for somebody who doesn't know them from there. */
  const [ball, setBall] = useState<Word | null>(null);
  /** He throws and has not played a drive of it yet. */
  const [learns] = useState(() => ({ on: youThrow && isNewTo("throw") }));

  const spot = useRef<HTMLDivElement | null>(null), push = useRef<HTMLDivElement | null>(null), words = useRef<TwoWordsHandle>(null);
  const at = useRef<{ drive: Drive; told: unknown }>({ drive, told: null });
  const [first] = useState(() => ({ on: !keptTwo().played, told: {}, ball: isFirst(bestOne()) ? nothingDone() : { cut: true, run: true, jump: true, take: true } }));
  /** This down on the clock: since he stands there, and since the snap. (Its own clock: a pause doesn't count.) */
  const clock = useRef<{ of: unknown; now: number; last: number; since: number; pre: boolean }>({ of: null, now: 0, last: 0, since: 0, pre: true });
  useEffect(() => {
    if (!tried) return;
    const t = setTimeout(() => setTried(null), TRIED);
    return () => clearTimeout(t);
  }, [tried]);
  /** Who throws for him: each has his own way (rebuild/play/two-on-two.ts ARMS). */
  const passer = passerOf(who === "me" ? null : who);
  const throwsNow = useRef<PasserId>(passer.id);
  throwsNow.current = passer.id;
  const hooks = useMemo<OneHooks>(
    () => ({
      next: () => null,
      makes: (o, feel) => {
        const d = at.current.drive;
        if (d.over || stands.current !== wanted.current) return null;
        const s = twoOnTwo(o, d, feel, youThrow ? "throw" : "catch");
        s.arm = throwsNow.current;
        // (Before the very first snap there is a sentence to read.)
        if (first.on && d.n === 0 && d.down === 1) s.breath = TWO_SAYS.breath;
        return s;
      },
      sees: (seen, project) => {
        // (Who throws, as long as he still has the ball: he may have been chosen just now.)
        if ((seen as unknown as Down).gone0) (seen as unknown as Down).arm = throwsNow.current;
        const s = seen as unknown as Down, d = at.current.drive, c = clock.current, t = performance.now() / 1000;
        c.now += Math.min(0.1, Math.max(0, t - c.last));
        c.last = t;
        const pre = s.phase === "pre";
        if (c.of !== s || c.pre !== pre) (c.of = s), (c.pre = pre), (c.since = c.now);
        setFlying(s.flying);
        const mine = s.wr === s.me, over = !!d.over, he = (seen as unknown) instanceof YouThrow ? (seen as unknown as YouThrow) : null, word = first.on && !over && !youThrow ? twoWord({ pre, t: c.now - c.since, seesMe: s.seesMe, thrown: !s.gone0 }, d.down, first.told, c.now) : null;
        const due = first.on && !over && (mine || (!s.carry && !s.flying)) ? firstWord(s, first.ball) : null;
        const own = learns.on && !over ? throwWord({ pre, canThrow: (s as unknown as YouThrow).canThrow, rushing: !!(s as unknown as YouThrow).rushTells }) : null;
        setBall(own ?? due);
        const aim = s.free.ball?.aim;
        if (due === "run" && aim) {
          const [x, y, , front] = project(aim.x, aim.y, 0.03);
          if (front) standAt(spot.current, x, y);
          pushTo(push.current, aim.x - s.me.x, aim.y - s.me.y);
        }
        const busy = s.flying || !!s.carry || !!s.end || over;
        // (Who has just walked in: their names over them until the first snap, and what they do.)
        const pair = d.from !== undefined && pre && d.down === 1 ? pairOf(stands.current) : null;
        const them = pair ? { men: [s.cb1, s.cb2].map((m, i) => ({ x: m.x, y: m.y, n: menOf(pair)[i]! })), does: pair.does } : null;
        words.current?.frame({ them, me: s.me, passer: s.qb, way: s.ways.you[1] ?? null, you: !busy && (first.on || pre), open: s.seesMe && !busy && !he, word, rusher: he && he.gone0 ? he.rushMan : null }, project);
      },
      dances: () => pickNow(picking.current),
      ended: (seen) => {
        const s = seen as unknown as Down, a = at.current;
        if (a.told !== s) {
          const d = driveAfter(a.drive, s);
          if (d) {
            // (Where a word over the field says why it isn't his (catch-hits.ts), no plate lies on top of it.)
            if (!d.over) setTried(whySaid(s) ? null : { id: performance.now(), text: triedFor(a.drive.toGo, d.toGo, !!s.carry) });
            (a.told = s), (a.drive = d), setDrive(d);
          }
        }
        // (A touchdown: he is asked how he celebrates, once, before the end is shown.)
        const p = picking.current, t = performance.now() / 1000;
        if (a.told === s && a.drive.over === "touchdown" && p.since === null && !closing.current && twoDancesOn()) (p.since = t), setAsks(true);
        if (a.told === s && a.drive.over && s.ready && !closing.current && pickOver(p, t)) {
          setAsks(false);
          closing.current = true;
          if (learns.on) (learns.on = false), taught("throw");
          const was = keptTwo(), now = countTwo(a.drive.over === "touchdown"), wk = countWeek(a.drive.over === "touchdown");
          setWeek(wk ? weekWord(wk) : null);
          first.on = false;
          words.current?.frame(null, project0);
          rows.current?.((wanted.current = now.row), false);
          setClosed({ row: now.row, was: was.row, best: was.best });
        }
      },
    }),
    [first, youThrow, learns],
  );
  const closing = useRef(false);
  /** This week's team, where it is switched on: what the drive did to them, for the end's word. Null: nothing of it. */
  const [week, setWeek] = useState<string | null>(null);
  /** A touchdown: the five celebrations stand there, and the drive's end waits for his pick (lib/park/football/two/dances.ts). */
  const picking = useRef<Picking>(noPick());
  const [asks, setAsks] = useState(false);
  const dance = (move: string) => {
    const p = picking.current;
    if (p.since === null || p.move) return;
    [p.move, p.at] = [move, performance.now() / 1000];
    setAsks(false);
  };
  const rows = useRef(onRow);
  rows.current = onRow;
  /** The next down waits until those are there who belong to it. */
  const stands = useRef(row), wanted = useRef(row);
  stands.current = row;
  const again = useCallback(() => {
    rows.current?.(wanted.current, true);
    at.current.drive = newDrive(at.current.drive, 0, at.current.drive.from !== undefined);
    setDrive(at.current.drive);
    setTried(null);
    closing.current = false;
    picking.current = noPick();
    setAsks(false);
    setClosed(null);
  }, []);
  const tries = drive.tries ?? DRIVE.downs, left = tries - drive.down + 1;
  const pick = (id: PasserId | "me") => {
    // (Changing between throwing and catching starts the screen anew: those who belong to the next drive come first.)
    if ((id === "me") !== youThrow) rows.current?.(wanted.current, true);
    const go = () => (onWho(id), setChoosing(false));
    if (who) go();
    else gameNext(null, go);
  };
  if (!who)
    return (
      <GameScreen>
        <Here />
        <TwoPasser who={null} onPick={pick} me={canMe} onCover={onCover} />
        <button type="button" onClick={onLeave} className="absolute right-[max(0.75rem,var(--side-r,0px))] top-[max(0.75rem,var(--safe-top,0px))] z-50 h-11 rounded-xl bg-surface px-4 text-[13px] font-bold text-foreground">
          Done
        </button>
      </GameScreen>
    );
  return (
    <AirPracticeScreen
      off={off}
      def={def}
      kit={kit}
      onClose={onLeave}
      start="covered"
      gear={{ solo: true, how: youThrow ? TWO_HOW.throws : TWO_HOW.catches }}
      one={hooks}
      done={!!closed}
      board={[drive.tds, drive.n + (closed ? 1 : 0) - drive.tds]}
      top={
        <>
        {/* (Under the cover of a field that is still loading: nothing is said before he can see it.) */}
        {!closed && <div className="pointer-events-none absolute inset-0 select-none overflow-hidden"><TwoWords ref={words} /></div>}
        <div className="pointer-events-none absolute inset-0 z-30 select-none overflow-hidden">
          {!closed && <FirstWords word={ball} spot={spot} push={push} />}
          {!closed && (
            <div className="absolute left-1/2 top-[max(0.75rem,var(--safe-top,0px))] flex -translate-x-1/2 flex-col items-center gap-1.5">
              <div role="status" aria-label={`${many(drive.toGo, "yard")} to go, ${triesLeft(drive.down, tries)}`} className={`flex h-11 items-center gap-2.5 whitespace-nowrap rounded-full bg-background/85 px-4 transition-opacity duration-150 ${flying ? "opacity-0" : ""}`}>
                <span key={drive.toGo} className="min-w-[1.6ch] text-right font-display text-[26px] leading-none tabular-nums text-foreground animate-in zoom-in-125 duration-200">{drive.toGo}</span>
                <span className="text-[13px] font-bold leading-none text-foreground/85">{drive.toGo === 1 ? "yard" : "yards"} to go</span>
                <i className="h-5 w-px bg-foreground/30" aria-hidden />
                <span className="flex items-center gap-1.5" aria-hidden>
                  {Array.from({ length: tries }, (_, i) => (
                    <i key={i} className={`block h-3 w-3 rounded-full ${i < left ? "bg-foreground" : "border-2 border-foreground/35"}`} />
                  ))}
                </span>
                <span className={`text-[13px] font-bold leading-none ${left === 1 ? "text-warning" : "text-foreground/85"}`}>{triesLeft(drive.down, tries)}</span>
              </div>
              {tried && !drive.over && <span key={tried.id} role="status" className="rounded-xl bg-background/85 px-3.5 py-1.5 font-display text-2xl leading-none text-foreground animate-in fade-in zoom-in-90 duration-150">{tried.text}</span>}
            </div>
          )}
          {asking}
          {!closed && !arcadeOn() && (
            <button type="button" aria-label="Leave" onClick={askLeave} className="pointer-events-auto absolute right-[max(0.75rem,var(--side-r,0px))] top-[max(0.75rem,var(--safe-top,0px))] z-10 h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
              Done
            </button>
          )}
          {asks && !closed && (
            <div role="group" aria-label="Celebrate" className="pointer-events-auto absolute bottom-[max(1rem,var(--safe-bottom,0px))] left-1/2 flex -translate-x-1/2 gap-2 animate-in fade-in slide-in-from-bottom-2 duration-150">
              {TWO_DANCES.map(([word, move]) => (
                <button key={move} type="button" onClick={() => dance(move)} className="h-12 whitespace-nowrap rounded-xl bg-background/85 px-4 font-display text-lg leading-none text-foreground active:scale-95">
                  {word}
                </button>
              ))}
            </div>
          )}
          {closed && drive.over && <TwoEnd over={drive.over} short={drive.toGo} tries={drive.down} row={closed.row} was={closed.was} best={closed.best} week={week} next={pairs ? nextLine(closed.row) : undefined} onAgain={again} onLeave={onLeave} />}
          {closed && !choosing && (
            <button type="button" onClick={() => setChoosing(true)} className="pointer-events-auto absolute bottom-[max(0.75rem,var(--safe-bottom,0px))] left-[max(0.75rem,var(--side-l,0px))] z-10 flex h-11 items-center gap-2 rounded-xl bg-background/85 pl-1 pr-3 text-[13px] font-bold text-foreground">
              {who === "me" ? <User className="ml-1.5 h-6 w-6 text-warning" aria-hidden /> : <img src={`/park/qb/${who}.webp`} alt="" width={36} height={36} className="h-9 w-9 rounded-lg" />}
              {who === "me" ? "You" : passer.n}. Change
            </button>
          )}
          {closed && choosing && <TwoPasser who={who} onPick={pick} me={canMe} onCover={onCover} />}
        </div>
        </>
      }
    />
  );
}
const project0 = () => [0, 0, 0, false] as const;
/** The two of a pair by name (teams.ts), the one on him first. */
const menOf = (p: Pair): string[] => p.men.map((id) => footballTeam(p.team).men.find((m) => m.id === id)!.n);
const nextLine = (row: number): string => `Next: ${menOf(pairOf(row)).join(" & ")}. ${pairOf(row).does}.`;
