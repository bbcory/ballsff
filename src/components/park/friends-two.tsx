/**
 * Park online: football's TWO ON TWO with a friend on two phones, the first version (lib/park/net/two-mates.ts has the game and says
 * who runs what): the two friends are the two receivers, the computer's quarterback throws. This is what stands round the practice's
 * picture: how far it still is, which try, the friend not heard, and the end of the drive. Only with the arcade on. Today it is opened
 * by the test page alone (scripts/park/friends.tsx, ?two=1): the way in at the Lot is not built.
 */
import { useEffect, useMemo, useState } from "react";
import { AirPracticeScreen, type OneHooks } from "@/components/rebuild/gameday/air-practice";
import { kitFor } from "@/components/rebuild/gameday/draw";
import { setParkField } from "@/lib/park/field";
import { footballCrew } from "@/lib/park/football/brain/men";
import { lineupOf } from "@/lib/park/football/down";
import { LotGame } from "@/lib/park/football/lot/game";
import { DRIVE } from "@/lib/park/football/two/drive";
import { TWO } from "@/lib/park/net/one-two";
import { MateDrive, type MatesView } from "@/lib/park/net/two-mates";
import type { Wire } from "@/lib/park/net/types";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { ALL_PLAYS } from "@/lib/rebuild/play/design";

const US = { name: "Your five", nick: "You", ab: "YOU", c: "#1d5fd0", c2: "#f4f5f7" };
/** Both phones must line up the very same men, or they would not play the same down: the Lot's own, never a phone's own player. */
const TEAM = "night", SEED = 7;
const ENDS = { touchdown: "Touchdown", stopped: "Stopped", picked: "Picked off" } as const;

export function TwoMates({ seat, wire, channel, onLeave, onGame }: { /** 0: the one who made the game; his phone runs the downs. 1: the friend. */ seat: 0 | 1; wire: Wire; channel: string; onLeave: () => void; /** Test pages: the game as it is made. */ onGame?: (g: MateDrive) => void }) {
  useMemo(() => setParkField("lot"), []);
  useEffect(() => () => setParkField(null), []);
  const lot = useMemo(() => new LotGame(TEAM, SEED), []);
  const [off, def] = useMemo(() => {
    const [thrower, snapper, a, b] = lot.mates as [typeof lot.me, typeof lot.me, typeof lot.me, typeof lot.me];
    return [lineupOf([thrower, snapper, lot.me, a, b]), lineupOf(footballCrew(lot.team, 5))];
  }, [lot]);
  const game = useMemo(() => new MateDrive(seat, wire, channel, { off, def, play: ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))! }), [seat, wire, channel, off, def]);
  const [view, setView] = useState<MatesView>(() => game.view());
  const [flying, setFlying] = useState(false);
  useEffect(() => {
    // (Until the screen has shown him the field, below: his friend's phone waits for that.)
    game.dark = true;
    onGame?.(game);
    // (Picture pages on this PC look at the game through this.)
    if (import.meta.env.DEV) (window as unknown as { __mates?: MateDrive }).__mates = game;
    wire.join(channel, (m) => game.hear(m));
    const t = setInterval(() => {
      game.tick();
      const v = game.view();
      setView((was) => (JSON.stringify(was) === JSON.stringify(v) ? was : v));
    }, TWO.every);
    // (Put away: nothing is said or heard, so the other phone shows that it waits; back: it goes on where it stood.)
    const seen = () => void (game.away = document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", seen);
    return () => {
      // (Leaving the game, by Done or any other way out of this screen: the friend is told, and plays on with the computer.)
      game.bye();
      clearInterval(t);
      document.removeEventListener("visibilitychange", seen);
      // (The line is left a moment later: the goodbye has to get out first.)
      setTimeout(() => {
        try {
          wire.leave(channel);
        } catch {
          /* the room, and its line, may be gone already */
        }
      }, 800);
    };
  }, [game, wire, channel, onGame]);
  // (Both phones line up the game's own men and play, whatever the screen hands over: they have to be the same on both.)
  const hooks = useMemo<OneHooks>(() => ({ next: () => null, makes: () => game.makes(), wants: (s) => game.wants(s), ended: (s) => game.ended(s), sees: (s) => ((game.dark = false), setFlying(s.flying)) }), [game]);
  if (!arcadeOn()) return null;
  const them = { name: "The Lot", nick: "Lot", ab: "LOT", c: lot.team.c, c2: lot.team.c2 }, d = view.drive, gone = Math.max(0, Math.min(1, 1 - d.toGo / DRIVE.toGo));
  return (
    <AirPracticeScreen
      off={off}
      def={def}
      kit={kitFor(US, them)}
      onClose={onLeave}
      start="covered"
      one={hooks}
      done={!!d.over}
      top={
        <div className="pointer-events-none absolute inset-0 z-30 select-none">
          {!d.over && (
            <div role="status" aria-label={`${d.toGo} yards to go, try ${d.down} of ${DRIVE.downs}`} className={`absolute left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] flex -translate-x-1/2 items-center gap-3 rounded-full bg-background/75 px-4 py-2 transition-opacity duration-150 ${flying ? "opacity-0" : ""}`}>
              <span className="min-w-[2ch] text-right font-display text-2xl leading-none text-foreground">{d.toGo}</span>
              <span className="text-[12px] font-bold text-foreground/80">yards</span>
              <span className="relative block h-2 w-20 overflow-hidden rounded-full bg-foreground/20">
                <span className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-500" style={{ width: `${gone * 100}%` }} />
              </span>
              <span className="flex items-center gap-1.5">
                {Array.from({ length: DRIVE.downs }, (_, i) => (
                  <span key={i} className={`block h-3 w-3 rounded-full ${i < d.down - 1 ? "bg-foreground/25" : i === d.down - 1 ? "bg-foreground ring-2 ring-foreground/40" : "border-2 border-foreground/60"}`} />
                ))}
              </span>
            </div>
          )}
          <button type="button" aria-label="Leave" onClick={onLeave} className="pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-10 h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
            Done
          </button>
          {view.alone && !d.over && !flying && (
            <div className="absolute inset-x-0 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.25rem)] flex justify-center">
              <span role="status" className="rounded-full bg-background/75 px-3 py-1 text-[12px] font-bold text-foreground/80">
                The computer plays your friend's receiver.
              </span>
            </div>
          )}
          {view.waiting && !d.over && (
            <div className="absolute inset-x-0 top-1/3 flex flex-col items-center gap-2">
              <span role="status" className="rounded-xl bg-background/85 px-5 py-3 font-display text-2xl text-foreground">
                Waiting for your friend
              </span>
              {view.never && (
                <div className="pointer-events-auto flex w-full max-w-xs flex-col gap-2 px-4">
                  <button type="button" onClick={() => game.carryOn()} className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground">
                    Play with a computer teammate
                  </button>
                  <button type="button" onClick={onLeave} className="min-h-12 rounded-2xl border border-border bg-background/90 px-5 font-semibold text-foreground">
                    Leave
                  </button>
                </div>
              )}
            </div>
          )}
          {d.over && (
            <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/65 animate-in fade-in duration-200">
              <p role="status" className={`font-display text-7xl leading-none ${d.over === "touchdown" ? "text-primary" : "text-foreground"}`}>
                {ENDS[d.over]}
              </p>
              {d.over !== "touchdown" && <p className="text-sm font-semibold text-foreground/80">{d.toGo} yards short</p>}
              <button type="button" autoFocus onClick={() => game.again()} className="h-14 min-w-56 rounded-2xl bg-primary px-8 font-display text-2xl text-primary-foreground active:scale-95">
                Again
              </button>
            </div>
          )}
        </div>
      }
    />
  );
}
