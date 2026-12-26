/**
 * Park with friends: make a game and get a code, or type a friend's code; see who is in; the one who made it picks the
 * computer team and starts. Up to three friends on one squad against the computer; the computer plays any empty spot.
 * Only where the arcade look is on. How the phones share one game: docs/park-online.md.
 *
 * `makeWire` is how the phones reach each other: the app's realtime service in the app, a stand-in on test pages.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "@/components/gameday/parts";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { setParkCourt } from "@/lib/park/court";
import type { ParkSetup } from "@/lib/park/game/game";
import { PARK_TEAMS, parkTeam, testSquad } from "@/lib/park/game/teams";
import { squadKit, type SquadCopy } from "@/lib/park/net/park-kit";
import { ParkPhone } from "@/lib/park/net/phone";
import { cleanCode, newCode, ParkRoom, ROOM, type Go, type Member, type RoomState } from "@/lib/park/net/room";
import type { Wire } from "@/lib/park/net/types";
import { ParkWords } from "@/lib/park/net/words";
import { CALLS, IN, MOVES } from "@/lib/rebuild/nba/play/sim";

export type ParkWire = Wire & { close: () => void };

const US: CourtKit = { c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "Your squad" };
const newSeed = () => Math.floor(Math.random() * 1e6);
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const BIG = "block min-h-14 w-full rounded-2xl px-5 text-[17px] font-bold";
const PRIMARY = `${BIG} bg-primary text-primary-foreground disabled:opacity-50`;
const PLAIN = `${BIG} border border-border bg-surface`;

export function ParkFriends({ onClose, makeWire, name }: { onClose: () => void; makeWire: () => ParkWire; name: string }) {
  const me = useMemo<Member>(() => ({ id: newId(), name: name.trim() || "Player" }), [name]);
  const wire = useRef<ParkWire | null>(null);
  if (!wire.current) wire.current = makeWire();
  useEffect(
    () => () => {
      wire.current?.close();
      wire.current = null;
    },
    [],
  );
  const [step, setStep] = useState<"door" | "join" | "room">("door");
  const [typed, setTyped] = useState("");
  const [room, setRoom] = useState<ParkRoom | null>(null);
  const [st, setSt] = useState<RoomState | null>(null);
  /** The game this phone has already played (so a finished game doesn't start again by itself). */
  const [played, setPlayed] = useState(-1);

  const open = (code: string, make: boolean) => {
    const r = new ParkRoom({ wire: wire.current!, code, me, make, foe: PARK_TEAMS[0]!.id });
    setRoom(r);
    setSt(r.state());
    setPlayed(-1);
    setStep("room");
  };
  const leave = () => {
    room?.close();
    setRoom(null);
    setSt(null);
    setStep("door");
  };
  // The room talks once a second; the screen looks at it four times a second.
  useEffect(() => {
    if (!room) return;
    const id = window.setInterval(() => {
      room.tick(performance.now());
      const s = room.state();
      // The code was somebody's already: take another, without a word.
      if (s.at === "taken") {
        room.close();
        open(newCode(), true);
      } else setSt(s);
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);
  useEffect(() => () => room?.close(), [room]);

  if (room && st?.go && st.go.seed !== played && st.go.ids.includes(me.id))
    return (
      <FriendsGame
        key={st.go.seed}
        code={st.code}
        go={st.go}
        me={me}
        names={st.go.ids.map((id) => st.members.find((m) => m.id === id)?.name ?? "A player")}
        wire={wire.current!}
        onDone={() => {
          setPlayed(st.go!.seed);
          room.again();
          setSt(room.state());
        }}
      />
    );

  return (
    <Sheet title="Park: with friends" onClose={onClose}>
      {step === "door" && (
        <div className="grid gap-3">
          <p className="text-[15px] leading-snug">Up to three of you on one squad against the computer. One of you makes the game and tells the others the code.</p>
          <button type="button" className={PRIMARY} onClick={() => open(newCode(), true)}>
            Make a game
          </button>
          <button type="button" className={PLAIN} onClick={() => setStep("join")}>
            Join with a code
          </button>
        </div>
      )}

      {step === "join" && (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.length === ROOM.codeLength) open(typed, false);
          }}
        >
          <label htmlFor="park-code" className="text-[15px] leading-snug">
            Type the five letters your friend sees.
          </label>
          <input
            id="park-code"
            value={typed}
            onChange={(e) => setTyped(cleanCode(e.target.value))}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            placeholder="ABCDE"
            className="min-h-16 w-full rounded-2xl border border-border bg-surface px-4 text-center font-display text-4xl tracking-[0.35em] placeholder:text-muted-foreground/40"
          />
          <p className="text-[13px] text-muted-foreground">Codes never use the letters I or O.</p>
          <button type="submit" className={PRIMARY} disabled={typed.length !== ROOM.codeLength}>
            Join
          </button>
          <button type="button" className={PLAIN} onClick={() => setStep("door")}>
            Back
          </button>
        </form>
      )}

      {step === "room" && st && <Room st={st} me={me} onPick={(f) => (room?.pick(f), setSt(room!.state()))} onStart={() => (room?.start(newSeed()), setSt(room!.state()))} onLeave={leave} waited={played >= 0} />}
    </Sheet>
  );
}

const WHY: Partial<Record<RoomState["at"], string>> = {
  none: "No game with that code. Check the letters and try again.",
  full: "That game already has three players.",
  started: "That game has already started.",
};

function Room({ st, me, onPick, onStart, onLeave, waited }: { st: RoomState; me: Member; onPick: (foe: string) => void; onStart: () => void; onLeave: () => void; waited: boolean }) {
  if (st.at === "looking")
    return (
      <div className="grid gap-3">
        <p className="text-[15px]" role="status">
          {st.leader ? "Making your game…" : `Looking for game ${st.code}…`}
        </p>
        <button type="button" className={PLAIN} onClick={onLeave}>
          Back
        </button>
      </div>
    );
  if (st.at !== "in")
    return (
      <div className="grid gap-3">
        <p className="text-[15px] leading-snug" role="status">
          {st.at === "gone" ? `${st.by || "The one who made it"} left, so this game is closed.` : WHY[st.at]}
        </p>
        <button type="button" className={PRIMARY} onClick={onLeave}>
          Back
        </button>
      </div>
    );
  const foe = parkTeam(st.foe);
  const seats = Array.from({ length: ROOM.seats }, (_, k) => st.members[k] ?? null);
  return (
    <div className="grid gap-4">
      <div className="rounded-2xl border border-border bg-surface p-4 text-center">
        <p className="text-[13px] text-muted-foreground">{st.leader ? "Tell your friends this code" : "You're in game"}</p>
        <p className="mt-1 font-display text-5xl leading-none tracking-[0.3em]" aria-label={`Code ${st.code.split("").join(" ")}`}>
          {st.code}
        </p>
      </div>

      <ul className="grid gap-2" aria-label="Who's in">
        {seats.map((m, k) => (
          <li key={k} className="flex min-h-12 items-center justify-between rounded-2xl border border-border bg-surface px-4">
            <span className={m ? "text-[16px] font-bold" : "text-[15px] text-muted-foreground"}>
              {m ? m.name : "Computer"}
              {m?.id === me.id ? " (you)" : ""}
            </span>
            <span className="text-[13px] text-muted-foreground">{m ? (k === 0 ? "Made the game" : "In") : "Plays this spot if nobody joins"}</span>
          </li>
        ))}
      </ul>

      {st.leader ? (
        <>
          <div>
            <p className="mb-2 text-[13px] font-bold tracking-wide text-muted-foreground">WHO YOU PLAY</p>
            <div className="grid grid-cols-2 gap-2">
              {PARK_TEAMS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={t.id === st.foe}
                  onClick={() => onPick(t.id)}
                  className={`flex min-h-12 items-center gap-2 rounded-2xl border px-3 text-left text-[14px] font-bold leading-tight ${t.id === st.foe ? "border-primary bg-primary/15" : "border-border bg-surface"}`}
                >
                  <span className="inline-block h-3 w-3 shrink-0 rounded-full border border-border" style={{ background: t.c }} aria-hidden />
                  {t.level}. {t.name}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[14px] leading-snug text-muted-foreground">Beat them: {foe.weakness}</p>
          </div>
          <button type="button" className={PRIMARY} onClick={onStart}>
            {waited ? "Run it back" : st.members.length > 1 ? "Start the game" : "Start with the computer"}
          </button>
        </>
      ) : (
        <p className="rounded-2xl border border-border bg-surface p-4 text-[15px] leading-snug" role="status">
          Waiting for {st.by} to start. You play {foe.name}.
        </p>
      )}
      <button type="button" className={PLAIN} onClick={onLeave}>
        {st.leader ? "Close this game" : "Leave"}
      </button>
    </div>
  );
}

/** One game, played through the link. Every phone draws the same copy; one of them runs the game (phone.ts). */
function FriendsGame({ code, go, me, names, wire, onDone }: { code: string; go: Go; me: Member; names: string[]; wire: Wire; onDone: () => void }) {
  const seat = go.ids.indexOf(me.id);
  const foe = parkTeam(go.foe);
  const court = () => setParkCourt("cage", false, { name: foe.name, ab: foe.ab, c: foe.c, c2: foe.c2 });
  // The court is asked for as the game opens, so it is named before anything below is drawn.
  const phone = useMemo(() => {
    court();
    const seats = go.ids.map((_, k) => k);
    const setup: ParkSetup = { seed: go.seed, squad: testSquad(), seats, foe: go.foe };
    return new ParkPhone({ room: `${code}-${go.seed}`, seat, line: seats, kit: squadKit(setup, seat), wire, begin: true });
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
      shootDown: () => (mine().has || sim.loose() ? phone.press([IN.shootDown, 0, 0]) : call(CALLS.pick)),
      // The release says which step of the shot this phone was showing, so a good release counts as one on any line.
      shootUp: () => {
        const m = mine().me;
        phone.press([IN.shootUp, phone.role !== "host" && m?.shot && m.shot.rel < 0 ? Math.max(1, Math.round(m.shot.t)) : 0, 0]);
      },
      pass: (to = -1) => (mine().has ? phone.press([IN.pass, to, 0]) : call(CALLS.ball)),
      dribble: (kind, lr = 0) => (mine().has ? phone.press([IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr)]) : call(CALLS.cut)),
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
        if (m.side === 1) return { big: "BLOCK", top: "STEAL", low: sim.handler()?.man !== m.i ? "TAKE" : "", cards: false };
        return has ? { big: sim.park?.clear ? "SHOOT" : "TAKE IT BACK", top: "PASS", low: "MOVE", cards: false } : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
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
function FriendsHud({ phone, copy, seat, names, onDone }: { phone: ParkPhone; copy: SquadCopy; seat: number; names: string[]; onDone: () => void }) {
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
    <div role="status" className="pointer-events-none absolute inset-x-0 top-[calc(var(--safe-top,0px)+96px)] z-[81] flex justify-center px-3">
      <span className="rounded-full border border-border bg-background/90 px-4 py-1.5 text-center text-[13px] font-bold leading-snug">{line}</span>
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
          <button type="button" onClick={onDone} className="min-h-12 rounded-2xl bg-primary px-7 font-bold text-primary-foreground">
            Back to your friends
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      {say}
      {!line && !sim.park?.clear && sim.phase === "live" && (
        <div className="pointer-events-none absolute left-3 top-[66px] z-20 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-bold tracking-wide">
          {sim.offTeam === 0 ? "TAKE IT BACK PAST THE ARC" : "THEY HAVE TO TAKE IT BACK"}
        </div>
      )}
    </>
  );
}
