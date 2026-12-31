/**
 * Football's Park page: the way into five on five at the Lot, from Gameday's football page (behind the same arcade switch as basketball's,
 * components/park/play.tsx). It reads what the phone remembers, opens a game against the team he taps, and takes him back here after it.
 */
import { readyTapes } from "@/components/rebuild/gameday/audio/play";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "@/components/gameday/parts";
import { useParkClothes } from "@/components/park/clothes/in-game";
import type { Me } from "@/components/park/menu/closet";
import { FOOTBALL_FIRST, FOOTBALL_RULES, footballNext } from "@/components/park/menu/football-side";
import { ParkSide } from "@/components/park/menu/park-side";
import { FootFriendsDoor } from "@/components/park/foot-friends-door";
import { useYou, YouCard } from "@/components/park/you";
import { heroLook } from "@/lib/career/hero-look";
import { lastLotTeam, lotRecord, phone } from "@/lib/park/football/lot/kept";
import { keptTwo } from "@/lib/park/football/two/kept";
import { thisWeek, weekLine } from "@/lib/park/football/two/week";
import { MOST } from "@/lib/park/football/one/go";
import { bestOne } from "@/lib/park/football/one/kept";
import { gameBack, gameStart } from "@/components/rebuild/start";
import { parkStart } from "@/components/rebuild/start/plain";
import { goldPrize } from "@/lib/park/gold-gloves";
import { FOOTBALL_TEAMS, footballTeam } from "@/lib/park/football/teams";
import { lotYou, type LotYou } from "@/lib/park/football/you";
import { footFriendsOn } from "@/lib/park/net/foot-on";
import { twoFriendsOn } from "@/lib/park/net/two-on";
import { twoOn } from "@/lib/park/football/two/on";
import { townOn } from "@/lib/park/town";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { billOf } from "@/components/park/menu/bill";
import { lastScore } from "@/lib/park/last-score";
import { today } from "@/lib/park/today";
import { invited } from "@/lib/park/net/invite";

const game = () => import("./game");
const LotFootball = lazy(() => game().then((m) => ({ default: m.LotFootball })));
/** The City, walked (town-screen.tsx): the same one as from basketball's Park. Nothing of it is fetched before he opens it. */
const TownScreen = lazy(() => import("@/components/park/town-screen").then((m) => ({ default: m.TownScreen })));
const Closet = lazy(() => import("@/components/park/menu/closet").then((m) => ({ default: m.Closet })));
/** (Not "corner": new readers thought of the corner of the field. And they asked how four throws make 22.) */
const ONE_IS = `Shake one defender and catch four throws. Up to ${MOST.ball} points each.`;
const TWO_IS = "Get away from your man and he throws it to you. Four tries to get it all the way.";
const closetMan = (p: LotYou): Me => ({ id: p.id, ht: p.ht, wt: p.wt, num: p.j, ...(p.look ? { look: { skin: p.look.skin, hair: p.look.hair, hero: heroLook(p.look) } as NonNullable<Me["look"]> } : {}) });

export function FootballPark({ onClose }: { onClose: () => void }) {
  const [on, setOn] = useState<{ team: string; seed: number; me: LotYou; practice?: boolean; two?: boolean } | null>(null);
  const [closet, setCloset] = useState<Me | null>(null);
  const [town, setTown] = useState(false);
  const [friend, setFriend] = useState<LotYou | null>(null);
  /** (With the friend: TWO ON TWO together, and not against each other.) */
  const [mates, setMates] = useState(false);
  const { picks, you, choose, sure } = useYou("nfl");
  const done = useCallback(() => gameBack(() => setOn(null)), []);
  useParkClothes();
  // (While he chooses, the game's own code is fetched ahead.)
  useEffect(() => void game().catch(() => undefined), []);
  // (The recordings, before a game is opened.)
  useEffect(() => void (arcadeOn() && readyTapes()), []);
  // (And the Lot and the men's paint are made ahead on the stage the game will take: park/warm.ts. Stopped at his tap.)
  const ahead = useRef<() => void>(() => undefined);
  useEffect(() => {
    let gone = false;
    void import("@/components/park/warm").then((m) => !gone && (ahead.current = m.lotAhead()));
    return () => ((gone = true), ahead.current());
  }, []);
  /** Who he is, read as something opens: one tap, one opening. */
  const opens = useRef(false);
  const as = (then: (me: LotYou) => void) => {
    if (opens.current) return;
    opens.current = true;
    ahead.current();
    void sure()
      .then(lotYou)
      .then(then)
      .finally(() => (opens.current = false));
  };
  // (Opened from a friend's invitation: straight to that room. Park online's, with the door below.)
  useEffect(() => {
    const i = invited();
    if (i?.game === "foot" && i.two ? twoOn() && twoFriendsOn() : footFriendsOn() && i?.game === "foot") as((me) => (setMates(!!i?.two), setFriend(me)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // (Read again every time he comes back from a game.)
  const [record, last] = useMemo(() => (on ? [{}, undefined] : [lotRecord(phone()), lastLotTeam(phone())]), [on]);
  if (on)
    return (
      <Suspense fallback={null}>
        <LotFootball team={on.team} seed={on.seed} me={on.me} practice={on.practice} two={on.two} onLeave={done} />
      </Suspense>
    );
  if (town)
    return (
      <Suspense fallback={null}>
        <TownScreen onBack={() => setTown(false)} />
      </Suspense>
    );
  if (friend)
    return (
      <Suspense fallback={null}>
        <FootFriendsDoor me={friend} two={mates} onClose={() => (setFriend(null), setMates(false))} />
      </Suspense>
    );
  if (closet)
    return (
      <Suspense fallback={null}>
        <Closet me={closet} onClose={() => setCloset(null)} />
      </Suspense>
    );
  const best = on ? 0 : bestOne();
  // (Off: null, and the card is about his own best.)
  const man = on ? null : today();
  const two = on ? { row: 0, best: 0 } : keptTwo();
  // (This week's team, where it is switched on: the card says who and what it takes.)
  const week = on ? null : thisWeek();
  // (Four throws over one man. Today's man and the gold gloves are here still.)
  const prize = goldPrize(), warm = man && !man.beaten ? `Beat ${man.man.n}${man.man.n.endsWith("s") ? "'" : "'s"} ${man.num} points. Today only.` : `Four throws${best ? `. Your best: ${best}${prize && best < prize.at ? `, ${prize.name.toLowerCase()} at ${prize.at}` : ""}` : ""}`;
  const next = footballNext(last ?? "", record);
  const team = footballTeam(next.id);
  const seed = () => Math.floor(Math.random() * 1e6);
  const open = (next: { team: string; practice?: boolean; two?: boolean }) => {
    const t = footballTeam(next.team);
    const info = !next.practice
      ? parkStart("nfl", t, { head: "Five on five", line: t.weakness, tips: ["lot"] })
      : next.two
        ? parkStart("nfl", week ? week.team : { ...t, name: "Two of theirs" }, { head: "Two on two", me: "You two", line: "Four tries to get it all the way", tips: ["catch"] })
        : parkStart("nfl", { ...t, ab: "D", name: man && !man.beaten ? man.man.n : "One defender" }, { head: "One on one", me: "You", line: "Four throws, up to " + MOST.ball + " points each", tips: ["catch"] });
    // (The tap reads who he is; the scene is there at once, whatever that takes.)
    const me = new Promise<LotYou>((ok) => as(ok));
    gameStart(info, () => void me.then((me) => setOn({ ...next, me, seed: seed() })));
  };
  const play = (id: string) => open({ team: id });
  return (
    <Sheet title="Park" onClose={onClose}>
      <ParkSide
        next={{ why: next.why, name: team.name, c: team.c, line: team.weakness, bill: billOf(lastScore(phone(), "football", next.id)), button: next.why === "Last time you played" ? "Play again" : "Play", onPlay: () => play(next.id) }}
        first={Object.keys(record).length ? null : FOOTBALL_FIRST}
        who={<YouCard slim sport="nfl" picks={picks} you={you} onPick={choose} onCloset={() => as((me) => setCloset(closetMan(me)))} />}
        // (TWO ON TWO is the mode, with a real quarterback; ONE ON ONE with the man who only throws is the warm-up for it. Cory, Dec 26.)
        // (Its switch off: ONE ON ONE's own card, and no door to the other. lib/park/football/two/on.ts.)
        feature={twoOn() ? {
          name: "Two on two",
          line: week ? weekLine(week) : TWO_IS,
          short: TWO_IS,
          tap: two.row ? "Keep going" : "Beat it",
          ...(two.row ? { best: two.row, under: "In a row" } : { best: two.best, under: "Best in a row" }),
          unit: (two.row || two.best) === 1 ? "touchdown" : "touchdowns",
          onOpen: () => open({ team: "night", practice: true, two: true }),
        } : {
          name: "One on one",
          line: ONE_IS,
          unit: "points",
          ...(man && !man.beaten
            ? { best: man.num, under: man.man.n, tap: `Beat his ${man.num}`, face: `/park/men/${man.man.id}.webp`, short: `Four throws over one defender. ${man.man.n} is only here today.` }
            : { best, prize: goldPrize(), short: man ? `You beat ${man.man.n}. Tomorrow it's somebody else.` : ONE_IS }),
          onOpen: () => open({ team: "night", practice: true }),
        }}
        doors={[
          ...(townOn(arcadeOn()) ? [{ name: "The City", line: "Walk Banner Bay: courts, field, shops, your place", onOpen: () => setTown(true) }] : []),
          ...(twoOn() ? [{ name: "Warm up: one on one", line: warm, onOpen: () => open({ team: "night", practice: true }) }] : []),
          // (Park online's: TWO ON TWO with a friend, both receivers. Behind its own switch, off: lib/park/net/two-on.ts.)
          ...(twoOn() && twoFriendsOn() ? [{ name: "Same team with a friend", line: "Two on two, two phones", onOpen: () => as((me) => (setMates(true), setFriend(me))) }] : []),
          // (Park online's: two phones, one person a side. Behind its own switch, off until the lead turns it: lib/park/net/foot-on.ts.)
          ...(footFriendsOn() ? [{ name: "Against a friend", line: "One on each side, two phones", onOpen: () => as((me) => setFriend(me)) }] : []),
        ]}
        teams={FOOTBALL_TEAMS}
        record={record}
        onPlay={play}
        rules={FOOTBALL_RULES}
      />
    </Sheet>
  );
}
