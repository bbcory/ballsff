/**
 * Gameday, once you've started something: looking for someone, a friend's waiting room, the game itself
 * and how it came out. Takes the whole screen. The server decides results (lib/gameday); this keeps
 * telling it we're still here and what the score is.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Share2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RulesEditor } from "@/components/rebuild/gameday/rules-editor";
import { listOpponents } from "@/lib/games-duel.functions";
import { gamedayBeat, gamedayFind, gamedayGet, gamedayInvite, gamedayLeave, gamedayReport, gamedaySettings } from "@/lib/gameday/gameday.functions";
import type { RoomView } from "@/lib/gameday/core.server";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { POINTS_PER, rankOf, type RankedSport } from "@/lib/gameday/ranked";
import { SPORTS } from "@/lib/rebuild/app";
import { Pennant } from "./pennant";
import { PointsBar, Side, teamOf } from "./parts";

const BallMatch = lazy(() => import("./match-nfl").then((m) => ({ default: m.BallMatch })));
const HoopMatch = lazy(() => import("./match-nba").then((m) => ({ default: m.HoopMatch })));

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

/** Messages phone to phone, on a channel named for the match. Nothing sent on it is stored. */
export interface Wire {
  send: (type: string, payload: unknown) => void;
  on: (fn: (type: string, payload: unknown) => void) => void;
  close: () => void;
}
function openWire(id: string): Wire {
  let hear: (type: string, payload: unknown) => void = () => undefined;
  const ch = supabase
    .channel(`gameday-live-${id}`, { config: { broadcast: { self: false } } })
    .on("broadcast", { event: "m" }, (m) => {
      const p = m["payload"] as { t?: string; d?: unknown };
      if (typeof p?.t === "string") hear(p.t, p.d);
    })
    .subscribe();
  return {
    send: (type, payload) => void ch.send({ type: "broadcast", event: "m", payload: { t: type, d: payload } }),
    on: (fn) => (hear = fn),
    close: () => void supabase.removeChannel(ch),
  };
}

function Full({ children, label }: { children: React.ReactNode; label: string }) {
  // The page behind can't scroll while this is up.
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => void (document.body.style.overflow = was);
  }, []);
  return createPortal(
    <div className="rebuild gmd gmd-full" role="dialog" aria-modal="true" aria-label={label} data-no-swipe-back data-no-pull>
      {children}
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- looking for someone

export function Search({ sport, mode, team, onRoom, onStop }: { sport: RankedSport; mode: "casual" | "ranked"; team: number; onRoom: (r: RoomView) => void; onStop: (error?: string) => void }) {
  const [secs, setSecs] = useState(0);
  const [face, setFace] = useState(() => (team + 7) % APP_TEAMS[sport].length);
  const [mine, setMine] = useState<RoomView | null>(null);
  const cb = useRef({ onRoom, onStop });
  cb.current = { onRoom, onStop };
  useEffect(() => {
    let on = true;
    let id: string | null = null;
    let miss = 0;
    let timer = 0;
    const ask = async () => {
      try {
        const r = await gamedayFind({ data: { sport, mode, team } });
        miss = 0;
        id = r.id;
        if (!on) return void (r.status === "lobby" && gamedayLeave({ data: { id: r.id } }).catch(() => undefined));
        if (r.status === "active") {
          on = false;
          return cb.current.onRoom(r);
        }
        setMine(r);
      } catch (e) {
        if (!on) return;
        // A dropped request is nothing; three in a row, or a refusal at the start, is worth saying.
        if (++miss >= 3 || !id) {
          on = false;
          return cb.current.onStop(msg(e));
        }
      }
      timer = window.setTimeout(() => void ask(), 2500);
    };
    void ask();
    const t0 = Date.now();
    const tick = window.setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(tick);
      if (on && id) void gamedayLeave({ data: { id } }).catch(() => undefined);
      on = false;
    };
  }, [sport, mode, team]);
  // Other teams going past until there's a real one.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setFace((f) => (f + 5) % APP_TEAMS[sport].length), 420);
    return () => window.clearInterval(t);
  }, [sport]);
  const rank = mine?.ranks[0].rank ?? null;
  return (
    <Full label="Looking for an opponent">
      <div className="gmd-face gmd-face-full">
        <Side sport={sport} team={face} top spin />
        <Side sport={sport} team={team} line="You" rank={mode === "ranked" ? rank : null} />
      </div>
      <div className="gmd-dock">
        <div className="flex items-baseline justify-between">
          <p role="status" className="font-display text-3xl leading-none">
            {mode === "ranked" ? "Finding someone near your rank" : "Finding a game"}
          </p>
          <span className="font-display text-3xl leading-none tabular-nums text-primary">{`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`}</span>
        </div>
        <p className="mt-2 min-h-[2.6rem] text-[15px] leading-snug">{secs < 12 ? "Keep this screen open." : mode === "ranked" && secs < 45 ? "Nobody close yet. Looking a little wider." : secs < 90 ? "Taking anyone now. Keep this screen open." : "It's quiet right now. You can keep waiting, or stop and play the computer."}</p>
        <button type="button" onClick={() => onStop()} className="gmd-alt mt-3">
          Stop looking
        </button>
      </div>
    </Full>
  );
}

// ---------------------------------------------------------------- a friend's waiting room

function Lobby({ room, setRoom, onLeave }: { room: RoomView; setRoom: (r: RoomView) => void; onLeave: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const people = useQuery({ queryKey: ["games", "opponents"], queryFn: () => listOpponents(), staleTime: 60_000 });
  const link = `${window.location.origin}/rebuild/online?code=${room.code}`;
  const change = async (data: { rules?: Record<string, unknown>; quarter?: number }) => {
    const before = room;
    setBusy(true);
    setErr(null);
    setRoom({ ...room, ...(data as unknown as Partial<RoomView>) });
    try {
      setRoom(await gamedaySettings({ data: { id: room.id, ...data } }));
    } catch (e) {
      setErr(msg(e));
      setRoom(before);
    }
    setBusy(false);
  };
  const share = async () => {
    const text = `Play me in ${SPORTS[room.sport].name.toLowerCase()} on BB Sports. Code ${room.code}`;
    if (navigator.share) return void navigator.share({ title: "Gameday", text, url: link }).catch(() => undefined);
    await navigator.clipboard?.writeText(link).catch(() => undefined);
    setCopied(true);
  };
  return (
    <Full label="Waiting for your friend">
      <div className="mx-auto w-full max-w-xl flex-1 overflow-y-auto px-4 pb-[calc(1.5rem+var(--safe-bottom,0px))] pt-[calc(1rem+var(--safe-top,0px))]">
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-display text-[2.6rem] leading-[0.92]">Send them this code</h1>
          <button type="button" aria-label="Close this game" onClick={onLeave} className="flex h-11 w-11 shrink-0 items-center justify-center bg-surface-2">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 bg-foreground py-3 text-center font-display text-[5rem] leading-none tracking-[0.12em] text-background">{room.code}</div>
        <button type="button" onClick={() => void share()} className="gmd-cta mt-3">
          <Share2 className="mr-2 h-5 w-5" aria-hidden />
          {copied ? "Link copied" : "Share the link"}
        </button>
        <p role="status" className="mt-3 text-[15px] leading-snug">
          The game starts on both phones as soon as they join. You're the {teamOf(room.sport, room.teams[0])?.nick}.
        </p>

        {(people.data ?? []).length > 0 && (
          <>
            <h2 className="mt-7 text-[15px] font-semibold">Invite them in the app</h2>
            <ul className="mt-2 max-h-64 divide-y divide-border overflow-y-auto border-y border-border">
              {(people.data ?? []).map((o) => {
                const s = sent[o.id];
                return (
                  <li key={o.id} className="flex h-14 items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{o.name}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">{s && s !== "Sent" && s !== "Sending" ? s : o.via}</span>
                    </span>
                    <button
                      type="button"
                      disabled={s === "Sent" || s === "Sending"}
                      onClick={() => {
                        setSent((x) => ({ ...x, [o.id]: "Sending" }));
                        gamedayInvite({ data: { id: room.id, user: o.id } }).then(
                          () => setSent((x) => ({ ...x, [o.id]: "Sent" })),
                          (e: unknown) => setSent((x) => ({ ...x, [o.id]: msg(e) })),
                        );
                      }}
                      className="h-10 shrink-0 bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-50"
                    >
                      {s === "Sent" || s === "Sending" ? s : "Invite"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <h2 className="mt-7 text-[15px] font-semibold">Game settings</h2>
        {err && (
          <p role="alert" className="mt-2 border-l-4 border-destructive bg-surface p-3 text-[15px]">
            {err}
          </p>
        )}
        {room.sport === "nfl" ? (
          <RulesEditor rules={room.rules} busy={busy} onChange={(r) => void change({ rules: r as unknown as Record<string, unknown> })} />
        ) : (
          <div role="group" aria-label="Quarter length" className="mt-2 grid grid-cols-3 gap-1.5">
            {[3, 4, 5].map((q) => (
              <button key={q} type="button" disabled={busy} aria-pressed={q === room.quarter} onClick={() => void change({ quarter: q })} className={`h-11 text-sm font-semibold ${q === room.quarter ? "bg-foreground text-background" : "bg-surface-2"}`}>
                {q}-minute quarters
              </button>
            ))}
          </div>
        )}
      </div>
    </Full>
  );
}

// ---------------------------------------------------------------- a room, start to finish

export function Room({ room: first, resumed = false, onDone, onAgain }: { room: RoomView; /** Came back to a game already going: no introductions. */ resumed?: boolean; onDone: () => void; onAgain: (r: RoomView) => void }) {
  const qc = useQueryClient();
  const [room, setRoom] = useState(first);
  // The game keeps the room it started with; what the server says after that only matters once it's over.
  const [game, setGame] = useState<RoomView | null>(first.status === "active" ? first : null);
  const [intro, setIntro] = useState(!resumed);
  const [stage, setStage] = useState<"on" | "after">(first.status === "active" || first.status === "lobby" ? "on" : "after");
  const [asking, setAsking] = useState(false);
  const score = useRef<[number, number]>([0, 0]);
  const finished = useRef(false);
  const id = first.id;
  const [wire, setWire] = useState<Wire | null>(null);
  const playing = !!game && stage === "on";
  useEffect(() => {
    if (!playing) return;
    const w = openWire(id);
    setWire(w);
    return () => {
      setWire(null);
      w.close();
    };
  }, [playing, id]);

  const refresh = useCallback(async () => {
    try {
      const r = await gamedayGet({ data: { id } });
      setRoom(r);
      return r;
    } catch {
      return null;
    }
  }, [id]);
  // Waiting for a friend, then waiting for the result.
  const waiting = room.status === "lobby" || (stage === "after" && room.status === "active");
  useEffect(() => {
    if (!waiting) return;
    const t = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(t);
  }, [waiting, refresh]);
  useEffect(() => {
    if (!game && room.status === "active") setGame(room);
  }, [game, room]);

  // Still here, every few seconds, for as long as there's a game.
  useEffect(() => {
    if (!game || stage !== "on") return;
    const beat = () =>
      gamedayBeat({ data: { id, score: score.current } }).then(
        (r) => {
          // It ended somewhere else (they quit, or it was called off). A game this phone finished stays up until it's closed.
          if (r.status !== "active" && !finished.current) void refresh().then(() => setStage("after"));
        },
        () => undefined,
      );
    void beat();
    const t = window.setInterval(() => void beat(), 7000);
    const back = () => document.visibilityState === "visible" && void beat();
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [game, stage, id, refresh]);
  useEffect(() => {
    if (!intro || !game) return;
    const t = window.setTimeout(() => setIntro(false), 3400);
    return () => window.clearTimeout(t);
  }, [intro, game]);
  useEffect(() => {
    if (stage === "after") void qc.invalidateQueries({ queryKey: ["gameday"] });
  }, [stage, room.status, qc]);

  const over = useCallback(
    (s: [number, number], left: boolean, dispute: boolean) => {
      finished.current = true;
      score.current = s;
      const send = (tries: number) => {
        gamedayReport({ data: { id, score: s, left, dispute } }).then(setRoom, () => tries && window.setTimeout(() => send(tries - 1), 2000));
      };
      send(5);
      // Nobody left to play: straight to the result.
      if (left) setStage("after");
    },
    [id],
  );
  const close = useCallback(() => (finished.current ? setStage("after") : setAsking(true)), []);
  const say = useCallback((s: [number, number]) => void (score.current = s), []);
  const quit = async () => {
    setAsking(false);
    finished.current = true;
    setStage("after");
    const r = await gamedayLeave({ data: { id, score: score.current } }).catch(() => null);
    if (r) setRoom(r);
    else onDone();
  };

  if (room.status === "lobby" && !game) return <Lobby room={room} setRoom={setRoom} onLeave={() => void gamedayLeave({ data: { id } }).catch(() => undefined).then(onDone)} />;
  if (stage === "after" || !game) return <After room={room} onDone={onDone} onAgain={() => onAgain(room)} />;
  if (intro || !wire) return <Intro room={game} />;
  const Match = room.sport === "nba" ? HoopMatch : BallMatch;
  return (
    <>
      <Suspense fallback={<Intro room={game} />}>
        <Match room={game} wire={wire} onScore={say} onOver={over} onClose={close} />
      </Suspense>
      {asking && <LeaveAsk ranked={game.mode === "ranked"} onStay={() => setAsking(false)} onLeave={() => void quit()} />}
    </>
  );
}

function Intro({ room }: { room: RoomView }) {
  const me = room.seat;
  const them = (1 - me) as 0 | 1;
  const line = (i: 0 | 1) => {
    const r = room.ranks[i];
    return room.mode !== "ranked" || !r ? undefined : r.rank ? r.rank.name : `Placement game ${r.games + 1}`;
  };
  return (
    <Full label="The matchup">
      <div className="gmd-face gmd-face-full gmd-face-in">
        <Side sport={room.sport} team={room.teams[them]} top line={<>{room.names[them] ?? "Player"}{line(them) ? `, ${line(them)}` : ""}</>} />
        <Side sport={room.sport} team={room.teams[me]} line={<>You{line(me) ? `, ${line(me)}` : ""}</>} />
      </div>
    </Full>
  );
}

/** Over the game, turned the same way the game is. */
function LeaveAsk({ ranked, onStay, onLeave }: { ranked: boolean; onStay: () => void; onLeave: () => void }) {
  const [w, h] = [window.innerWidth, window.innerHeight];
  const turn: CSSProperties = h > w ? { top: 0, left: 0, width: h, height: w, transformOrigin: "top left", transform: `translateX(${w}px) rotate(90deg)` } : { inset: 0 };
  return createPortal(
    <div className="rebuild gmd fixed z-[1200] flex items-center justify-center" style={{ ...turn, background: "color-mix(in oklch, var(--background) 78%, transparent)" }} role="alertdialog" aria-modal="true" aria-label="Leave the game?">
      <div className="w-[22rem] bg-surface p-5">
        <h2 className="font-display text-3xl leading-none">Leave the game?</h2>
        <p className="mt-2 text-[15px] leading-snug">{ranked ? "It counts as a loss, whatever the score is." : "It ends for both of you, and they get the win."}</p>
        <button type="button" onClick={onStay} className="gmd-cta mt-4">
          Keep playing
        </button>
        <button type="button" onClick={onLeave} className="gmd-alt mt-2">
          {ranked ? "Leave and take the loss" : "Leave"}
        </button>
      </div>
    </div>,
    document.body,
  );
}

function After({ room, onDone, onAgain }: { room: RoomView; onDone: () => void; onAgain: () => void }) {
  const me = room.seat;
  const them = (1 - me) as 0 | 1;
  const r = room.result;
  const mv = r?.me;
  const foe = room.names[them] ?? "Player";
  const score = room.score ? [room.score[me], room.score[them]] : null;
  const settling = room.status === "active";
  const off = room.status === "expired" || r?.why === "void";
  const word = settling ? "That's the game" : off ? "No result" : r?.winner === null ? "It's a tie" : r?.winner === me ? "You won" : "You lost";
  const note = settling
    ? `Checking the score with ${foe}'s phone.`
    : room.status === "expired"
      ? "The game was called off before it got going. Nothing counts."
      : r?.why === "void"
        ? "The two phones didn't agree on how it ended, so nothing counts."
        : r?.why === "forfeit"
          ? r.winner === me
            ? `${foe} left, so the win is yours.`
            : room.mode === "ranked" ? "You left, so it counts as a loss." : "You left."
          : "";
  const now = mv ? rankOf(mv.to) : null;
  const gain = mv ? Math.abs(mv.to - mv.from) * POINTS_PER : 0;
  return (
    <Full label={word}>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col overflow-y-auto px-4 pb-[calc(1.25rem+var(--safe-bottom,0px))] pt-[calc(2.5rem+var(--safe-top,0px))]">
        <h1 role="status" className="font-display text-[clamp(3.4rem,19vw,6rem)] leading-[0.86]" data-won={r?.winner === me ? "1" : undefined}>
          {word}
        </h1>
        {score && !off && (
          <div className="gmd-face mt-4 shrink-0">
            <Side sport={room.sport} team={room.teams[them]} top line={foe} big={score[1]} />
            <Side sport={room.sport} team={room.teams[me]} line="You" big={score[0]} />
          </div>
        )}
        {note && <p className="mt-3 text-[17px] leading-snug">{note}</p>}

        {settling && <div className="mt-6 h-2 w-full overflow-hidden bg-surface-2"><i className="gmd-wait block h-full w-1/3 bg-primary" /></div>}

        {mv && now && (
          <section className="mt-4 bg-surface p-4" data-tier={mv.left ? "none" : now.tier}>
            {mv.left > 0 ? (
              <>
                <h2 className="font-display text-2xl leading-none">
                  {mv.left} more placement {mv.left === 1 ? "game" : "games"}
                </h2>
                <p className="mt-1 text-[15px]">Then you get your {SPORTS[room.sport].name.toLowerCase()} rank.</p>
              </>
            ) : (
              <div className="flex items-center gap-4">
                <Pennant rank={now} size={66} className={`shrink-0 ${mv.just || (r?.me?.up ?? false) ? "gmd-pop" : ""}`} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl leading-none">{mv.just ? `You're ${now.name}` : r?.me?.up ? `Up to ${now.name}` : r?.me?.down ? `Down to ${now.name}` : now.name}</h2>
                  <div className="mt-2">
                    <PointsBar rating={mv.to} from={mv.just ? undefined : mv.from} />
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold tabular-nums">
                    {mv.just ? `${now.points} points to start` : `${mv.to >= mv.from ? "+" : "-"}${gain} points`}
                  </p>
                </div>
              </div>
            )}
          </section>
        )}
        {!!r?.paid && <p className="mt-3 text-[15px] font-semibold">+{r.paid} BB Points</p>}

        <div className="mt-auto grid gap-2 pt-8">
          {!settling && (
            <button type="button" onClick={onAgain} className="gmd-cta">
              {room.mode === "friend" ? "New game with a friend" : room.mode === "ranked" ? "Find another ranked game" : "Find another game"}
            </button>
          )}
          <button type="button" onClick={onDone} className="gmd-alt">
            Done
          </button>
        </div>
      </div>
    </Full>
  );
}
