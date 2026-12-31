/**
 * Career — the ride to the game and his seat (arcade look): between choosing how to play and the game itself, a couple of seconds that say where he is
 * going and where he sits when he gets there. A tap goes on at once. Pictures only: it changes nothing about the game.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCw } from "lucide-react";
import type { GameAsk } from "@/lib/career/contract";
import type { RideAnswer, RideFrom, RideMessage } from "@/lib/career/tale/ride";

/** How long it takes if he doesn't tap. */
const LONG = 2800;
/** How much longer at most, if his seat is all but there. */
const MORE = 1500;

/** Who it says it is from. (Every name comes from the career; the message itself carries none.) */
const FROM: Record<RideFrom, string> = { parent: "Home", friend: "Your friend", rival: "Your rival", coach: "Coach", team: "Team chat" };

/** Somebody on the bench, from the front: a head over his shoulders. */
function Sitting({ shirt, ink, num, cap = false }: { shirt: string; ink?: string; num?: string; cap?: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
      <span className="relative h-4 w-4 rounded-full" style={{ background: shirt }}>
        {cap && <span className="absolute -left-1 top-1 h-1 w-6 rounded-full bg-foreground" />}
      </span>
      <span className="grid h-8 w-full place-items-center rounded-t-xl text-[15px] font-black" style={{ background: shirt, color: ink, boxShadow: num ? "0 0 0 2px var(--muted-foreground)" : undefined }}>
        {num ?? ""}
      </span>
    </span>
  );
}

export function Ride({ ask, message, onAnswer, nearly, rest = false, onDone }: { ask: GameAsk; /** What comes on the phone on the way; then the ride waits for him. */ message?: RideMessage | undefined; onAnswer?: ((a: RideAnswer) => void) | undefined; /** His seat is all but there: then the ride goes on for it, a moment at most. */ nearly?: () => boolean; /** He has read his message and put the phone away: only the rest of the way. */ rest?: boolean; onDone: () => void }) {
  const [said, setSaid] = useState<RideAnswer | null>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const went = useRef(false);
  const go = () => {
    if (went.current) return;
    went.current = true;
    done.current();
  };
  useEffect(() => {
    if (message) return;
    const end = performance.now() + (rest ? 0 : LONG) + MORE;
    const on = () => (nearly?.() && performance.now() < end ? void (t = window.setTimeout(on, 60)) : go());
    let t = window.setTimeout(on, rest ? 0 : LONG);
    return () => window.clearTimeout(t);
  }, []);
  /** Held upright: the game turns itself, and he should know before it does. */
  const upright = window.innerHeight > window.innerWidth;
  const { starter, share } = ask.role;
  // The bench, from the coach's end: a starter sits beside him, a deep man down at the far end.
  const SEATS = 7;
  const seat = starter ? 0 : Math.min(SEATS - 1, 1 + Math.round((1 - Math.max(0, Math.min(1, share))) * (SEATS - 2)));
  const where = ask.home ? `Bus to your home ${ask.sport === "nfl" ? "field" : ask.level === "hs" ? "gym" : "arena"}` : `At ${ask.level === "college" ? "" : "the "}${ask.them.name}`;
  /** The team's bus, from the side. */
  const bus = (
    <>
      <span className="absolute inset-x-0 bottom-3 top-0 rounded-2xl" style={{ background: ask.us.c, boxShadow: "0 0 0 2px var(--muted-foreground)" }} />
      <span className="absolute left-3 right-10 top-3 flex justify-between">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-6 w-6 rounded-md bg-background/85" />
        ))}
      </span>
      <span className="absolute right-2 top-3 h-9 w-6 rounded-md bg-background/85" />
      <span className="absolute bottom-0 left-6 h-7 w-7 rounded-full border-4 border-muted-foreground bg-background" />
      <span className="absolute bottom-0 right-6 h-7 w-7 rounded-full border-4 border-muted-foreground bg-background" />
    </>
  );
  // (People on a bench: the first of them is the coach. Bare boxes said nothing to anybody.)
  const seats = (
    <span className="flex w-full flex-col" aria-hidden>
      <span className="flex w-full items-end justify-center gap-1.5">
        <Sitting shirt="var(--muted-foreground)" cap />
        {Array.from({ length: SEATS }, (_, i) =>
          i === seat ? (
            <span key={i} className="flex flex-1" style={{ animation: "cr-ride-seat 0.45s 0.9s cubic-bezier(.2,1.4,.4,1) both" }}>
              <Sitting shirt={ask.us.c} ink={ask.us.c2} num={ask.player.num} />
            </span>
          ) : (
            <Sitting key={i} shirt="color-mix(in oklab, var(--muted-foreground) 38%, var(--background))" />
          ),
        )}
      </span>
      <span className="block h-1.5 w-full rounded-full bg-muted-foreground" />
      <span className="flex justify-between px-14">
        <span className="h-3 w-1.5 bg-muted-foreground" />
        <span className="h-3 w-1.5 bg-muted-foreground" />
      </span>
      <span className="mt-1 block w-[12.5%] text-center text-[12px] font-semibold leading-none text-muted-foreground">Coach</span>
    </span>
  );
  const spot = starter ? "Your spot: next to coach. You're starting." : share >= 0.2 ? "Your spot: on the bench. You're first in." : "Your spot: the end of the bench. Be ready.";
  // With a message: the bus he sits in, his phone, and two answers. Nothing moves him on; "Go in" does, answered or not.
  if (message)
    return createPortal(
      <div className="rebuild gmd cr-shell !justify-start gap-4 overflow-y-auto" role="group" aria-label={`${where}. A message on your phone.`}>
        <style>{`
          @keyframes cr-ride-road { to { background-position-x: -96px } }
          @keyframes cr-ride-bob { to { transform: translateY(1.5px) } }
          @keyframes cr-ride-in { from { transform: translateY(8px); opacity: 0 } to { transform: none; opacity: 1 } }
          @media (prefers-reduced-motion: reduce) { .cr-ride * { animation: none !important } }
        `}</style>
        <div className="cr-ride flex w-full max-w-sm flex-col gap-3 landscape:max-w-xl landscape:gap-2">
          <span className="text-center font-display text-[1.75rem] leading-none landscape:text-[1.3rem]">{where}</span>
          <span className="block w-full shrink-0 landscape:hidden" aria-hidden>
            <span className="relative mx-auto block h-20 w-44" style={{ animation: "cr-ride-bob .5s ease-in-out infinite alternate" }}>
              {bus}
            </span>
            <span className="mt-1 block h-1.5 w-full" style={{ background: "repeating-linear-gradient(90deg, var(--muted-foreground) 0 48px, transparent 48px 96px)", animation: "cr-ride-road 0.45s linear infinite" }} />
          </span>
          <div className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-3 landscape:gap-1 landscape:p-2" aria-live="polite">
            <span className="text-[13px] font-bold text-muted-foreground">{FROM[message.from]}</span>
            {message.t.map((t, i) => (
              <span key={t} className="self-start rounded-2xl rounded-bl-md bg-muted px-3 py-2 text-[15px] leading-snug landscape:py-1" style={{ animation: `cr-ride-in .25s ${0.2 + i * 0.6}s ease-out both` }}>
                {t}
              </span>
            ))}
            {said && <span className="self-end rounded-2xl rounded-br-md bg-primary px-3 py-2 text-[15px] leading-snug landscape:py-1 text-primary-foreground">{said.t}</span>}
            {said?.back && (
              <span className="self-start rounded-2xl rounded-bl-md bg-muted px-3 py-2 text-[15px] leading-snug landscape:py-1" style={{ animation: "cr-ride-in .25s .5s ease-out both" }}>
                {said.back}
              </span>
            )}
          </div>
          {!said && (
            <div className="flex w-full flex-col gap-2 landscape:flex-row">
              {message.answers.map((a) => (
                <button key={a.id} type="button" onClick={() => (setSaid(a), onAnswer?.(a))} className="!mt-0 min-h-12 w-full !max-w-none rounded-2xl border-2 border-border bg-surface px-4 text-[15px] font-bold active:scale-[0.98]">
                  {a.t}
                </button>
              ))}
            </div>
          )}
          {/* (Sideways there is no room for the seats: the line says where he sits.) */}
          <span className="flex w-full landscape:hidden">{seats}</span>
          <span className={`text-center text-[15px] font-semibold ${said ? "landscape:hidden" : ""}`}>{spot}</span>
          {upright && <span className="flex items-center justify-center gap-2 text-[14px] text-muted-foreground"><RotateCw className="h-4 w-4" aria-hidden />The game is played sideways. Turn your phone.</span>}
          <button type="button" onClick={go} className={`!mt-0 min-h-12 !max-w-none shrink-0 rounded-2xl px-6 text-[16px] font-bold ${said ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {said ? "Go in" : "Put the phone away"}
          </button>
        </div>
      </div>,
      document.body,
    );
  return createPortal(
    <button type="button" onClick={go} className="rebuild gmd cr-shell !justify-center gap-6 overflow-hidden" aria-label={`${where}. ${starter ? "You're starting." : "You're on the bench."} Go to the game`} style={{ "--cr-c": ask.us.c } as React.CSSProperties}>
      <style>{`
        @keyframes cr-ride-in { from { transform: translateX(-70vw) } 45% { transform: translateX(0) } to { transform: translateX(8px) } }
        @keyframes cr-ride-road { to { background-position-x: -96px } }
        @keyframes cr-ride-seat { from { transform: scale(1.6); opacity: 0 } to { transform: scale(1); opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .cr-ride * { animation: none !important } }
      `}</style>
      <span className="cr-ride flex w-full max-w-sm flex-col items-center gap-6">
        <span className="font-display text-[2rem] leading-none">{where}</span>
        <span className="block w-full" aria-hidden>
          <span className="relative mx-auto block h-20 w-44" style={{ animation: "cr-ride-in 2.4s ease-out both" }}>
            {bus}
          </span>
          <span className="mt-1 block h-1.5 w-full" style={{ background: "repeating-linear-gradient(90deg, var(--muted-foreground) 0 48px, transparent 48px 96px)", animation: "cr-ride-road 0.45s linear infinite" }} />
        </span>
        {seats}
        <span className="text-[18px] font-semibold">{spot}</span>
        {upright && <span className="flex items-center justify-center gap-2 text-[14px] text-muted-foreground"><RotateCw className="h-4 w-4" aria-hidden />The game is played sideways. Turn your phone.</span>}
        <span className="text-[13px] text-muted-foreground">Tap to go</span>
      </span>
    </button>,
    document.body,
  );
}
