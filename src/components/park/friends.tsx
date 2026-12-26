/**
 * Park with friends: make a game and get a code, or type a friend's code; see who is in; the one who made it picks the
 * computer team and starts. Up to three friends on one squad against the computer; the computer plays any empty spot.
 * Only where the arcade look is on. How the phones share one game: docs/park-online.md.
 *
 * `makeWire` is how the phones reach each other: the app's realtime service in the app, a stand-in on test pages.
 */
import { useEffect, useMemo, useState } from "react";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { setParkCourt } from "@/lib/park/court";
import type { ParkSetup } from "@/lib/park/game/game";
import { parkTeam, testSquad } from "@/lib/park/game/teams";
import { squadKit, type SquadCopy } from "@/lib/park/net/park-kit";
import { ParkPhone } from "@/lib/park/net/phone";
import type { Go, Member } from "@/lib/park/net/room";
import type { Wire } from "@/lib/park/net/types";
import { ParkWords } from "@/lib/park/net/words";
import { useParkClothes } from "./clothes/in-game";
import { TEAM_OUTFITS } from "./clothes/team-outfits";
import { dressGame, outfitText, readOutfit } from "./clothes/wear";
import { SQUAD_NOW } from "./clothes/park-outfits";
import { RoomLook } from "./menu/room-look";
import { useParkRoom, type ParkWire } from "./use-room";
import { CALLS, IN, MOVES } from "@/lib/rebuild/nba/play/sim";

export type { ParkWire } from "./use-room";

const US: CourtKit = {
  c: "#1d4ed8",
  c2: "#f8fafc",
  ab: "YOU",
  city: "Home court",
  name: "Your squad",
};

const OUTFIT = outfitText(SQUAD_NOW["you"]!);

export function ParkFriends({
  onClose,
  makeWire,
  name,
}: {
  onClose: () => void;
  makeWire: () => ParkWire;
  name: string;
}) {
  // (Until closets exist everybody wears the stand-in outfit; the room carries it so friends see each other dressed.)
  // The clothes come down while the friends gather, for every size a player is drawn at in the game.
  useParkClothes();
  const room = useParkRoom({ makeWire, name, outfit: OUTFIT });
  if (room.game) return <FriendsGame key={room.game.go.seed} {...room.game} onDone={room.done} />;
  return <RoomLook room={room} onClose={onClose} />;
}

/** One game, played through the link. Every phone draws the same copy; one of them runs the game (phone.ts). */
function FriendsGame({
  code,
  go,
  me,
  names,
  outfits,
  wire,
  onDone,
}: {
  code: string;
  go: Go;
  me: Member;
  names: string[];
  outfits: (string | undefined)[];
  wire: Wire;
  onDone: () => void;
}) {
  const seat = go.ids.indexOf(me.id);
  const foe = parkTeam(go.foe);
  // Who wears what, decided once as the game opens: each friend in what his phone said he has on, a spot the computer
  // plays in the stand-in's own clothes, the other team in theirs. (Late or missing clothes mean a uniform all game.)
  const [worn] = useState(() => {
    const ours = testSquad().map(
      (p, k) => [p.id, readOutfit(outfits[k]) ?? SQUAD_NOW[p.id]] as const,
    );
    const theirs = foe.players.map((p, i) => [p.id, TEAM_OUTFITS[foe.id]?.[i]] as const);
    const d = dressGame({ ...Object.fromEntries(ours), ...Object.fromEntries(theirs) });
    d.on();
    return d;
  });
  useEffect(() => {
    worn.on();
    return () => worn.off();
  }, [worn]);
  const court = () =>
    setParkCourt("cage", false, { name: foe.name, ab: foe.ab, c: foe.c, c2: foe.c2 });
  // The court is asked for as the game opens, so it is named before anything below is drawn.
  const phone = useMemo(() => {
    court();
    const seats = go.ids.map((_, k) => k);
    const setup: ParkSetup = { seed: go.seed, squad: testSquad(), seats, foe: go.foe };
    return new ParkPhone({
      room: `${code}-${go.seed}`,
      seat,
      line: seats,
      kit: squadKit(setup, seat),
      wire,
      begin: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, go.seed]);
  useEffect(() => {
    court();
    // The app going to the background: say so at once, so the others don't wait for the silence.
    const seen = () => (document.visibilityState === "hidden" ? phone.away() : phone.back());
    const bye = () => phone.away();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("pagehide", bye);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("pagehide", bye);
      phone.close();
      setParkCourt(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);

  const shown = useMemo<OnlineGame>(() => {
    const copy = phone.copy as SquadCopy;
    const sim = copy.sim;
    const mine = () => {
      const m = copy.man();
      return { me: m, has: !!m && sim.ball.state === "held" && sim.ball.holder === m.i };
    };
    const call = (what: number) => phone.press([IN.call, what, 0]);
    const pad: Pad = {
      stick: (dx, dy) => phone.stick(dx, dy),
      // Off the ball the big button sends him to set a screen; with it (or a loose ball) it shoots (or jumps).
      shootDown: () =>
        mine().has || sim.loose() ? phone.press([IN.shootDown, 0, 0]) : call(CALLS.pick),
      // The release says which step of the shot this phone was showing, so a good release counts as one on any line.
      shootUp: () => {
        const m = mine().me;
        phone.press([
          IN.shootUp,
          phone.role !== "host" && m?.shot && m.shot.rel < 0
            ? Math.max(1, Math.round(m.shot.t))
            : 0,
          0,
        ]);
      },
      pass: (to = -1) => (mine().has ? phone.press([IN.pass, to, 0]) : call(CALLS.ball)),
      dribble: (kind, lr = 0) =>
        mine().has
          ? phone.press([IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr)])
          : call(CALLS.cut),
      callPlay: () => undefined,
      contest: () => phone.press([IN.contest, 0, 0]),
      steal: () => phone.press([IN.steal, 0, 0]),
      swap: () => phone.press([IN.swap, 0, 0]),
      take: () => undefined,
      callCover: () => undefined,
    };
    return {
      sim,
      team: 0,
      pad,
      kits: [US, { c: foe.c, c2: foe.c2, ab: foe.ab, city: foe.name, name: foe.name }],
      note: `${foe.name} · first to ${sim.park?.rules.to ?? 21}`,
      final: () => sim.final(),
      career: () => {
        const { me: m, has } = mine();
        if (!m) return null;
        if (m.side === 1)
          return {
            big: "BLOCK",
            top: "STEAL",
            low: sim.handler()?.man !== m.i ? "TAKE" : "",
            cards: false,
          };
        return has
          ? {
              big: copy.checking ? "CHECK" : sim.park?.clear ? "SHOOT" : "TAKE IT BACK",
              top: "PASS",
              low: "MOVE",
              cards: false,
            }
          : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
      },
      // The game can't be paused for one of three: every drawn frame moves the link on.
      frame: () => phone.tick(performance.now()),
      over: <FriendsHud phone={phone} copy={copy} seat={seat} names={names} onDone={onDone} />,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);
  return <NbaPractice key={go.seed} onClose={onDone} online={shown} />;
}

/** The one line about the line, who has to take it back, and the way out when it is over. */
function FriendsHud({
  phone,
  copy,
  seat,
  names,
  onDone,
}: {
  phone: ParkPhone;
  copy: SquadCopy;
  seat: number;
  names: string[];
  onDone: () => void;
}) {
  const words = useMemo(() => new ParkWords(seat, names), [seat, names]);
  const [line, setLine] = useState("");
  const [over, setOver] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      // A page in the background draws no frames: keep the link alive from here too.
      if (document.visibilityState === "hidden") phone.tick(performance.now());
      const s = phone.state();
      setLine(words.say(s, performance.now()));
      setOver(s.over);
      tick((v) => v + 1);
    }, 150);
    return () => window.clearInterval(id);
  }, [phone, words]);
  const sim = copy.sim;
  const say = line ? (
    <div
      role="status"
      className="pointer-events-none absolute inset-x-0 top-[calc(var(--safe-top,0px)+96px)] z-[81] flex justify-center px-3"
    >
      <span className="rounded-full border border-border bg-background/90 px-4 py-1.5 text-center text-[13px] font-bold leading-snug">
        {line}
      </span>
    </div>
  ) : null;
  if (over) {
    const s = phone.state().score;
    return (
      <>
        {say}
        <div className="absolute inset-x-0 bottom-[calc(var(--safe-bottom,0px)+14px)] z-[80] flex flex-col items-center gap-2">
          <span className="rounded-full border border-border bg-background/90 px-4 py-1.5 text-[15px] font-bold">
            {s[0] > s[1] ? "You won" : "They won"} {s[0]}-{s[1]}
          </span>
          <button
            type="button"
            onClick={onDone}
            className="min-h-12 rounded-2xl bg-primary px-7 font-bold text-primary-foreground"
          >
            Back to your friends
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      {say}
      {!line && !sim.park?.clear && !copy.checking && sim.phase === "live" && (
        <div className="pointer-events-none absolute left-3 top-[66px] z-20 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-bold tracking-wide">
          {sim.offTeam === 0 ? "TAKE IT BACK PAST THE ARC" : "THEY HAVE TO TAKE IT BACK"}
        </div>
      )}
    </>
  );
}
