/**
 * Park online: football's ONE ON ONE with a friend on two phones, the smallest version (lib/park/net/one-two.ts has the game and
 * says who runs what). This is what stands round the practice's picture: who catches and who covers, the four lights of the half,
 * both scores, the swap at half time and the end. Only with the arcade on. Today it is opened by the test page alone
 * (scripts/park/friends.tsx, ?one=1): the way in at the Lot is not built.
 */
import { useEffect, useMemo, useState } from "react";
import { AirPracticeScreen, type OneHooks } from "@/components/rebuild/gameday/air-practice";
import { kitFor } from "@/components/rebuild/gameday/draw";
import { setParkField } from "@/lib/park/field";
import { footballCrew } from "@/lib/park/football/brain/men";
import { lineupOf } from "@/lib/park/football/down";
import { LotGame } from "@/lib/park/football/lot/game";
import { lights, type Light } from "@/lib/park/football/one/go";
import { OwnLead, ownLeadOn } from "@/lib/park/net/own-lead";
import { aheadAir, type AirCopy } from "@/lib/park/net/own-lead-games";
import { TWO, TwoDuel, type TwoView } from "@/lib/park/net/one-two";
import type { Wire } from "@/lib/park/net/types";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { ALL_PLAYS } from "@/lib/rebuild/play/design";

const US = { name: "Your five", nick: "You", ab: "YOU", c: "#1d5fd0", c2: "#f4f5f7" };
/** What the gear says: each side has its own half. */
const ONE_FRIEND_HOW = ["Your left thumb runs you. When you catch, get away from your friend; when you cover, stay with them.", "Four balls a side, then you swap."] as const;
/** Both phones must line up the very same men, or they would not play the same ball: the Lot's own, never a phone's own player. */
const TEAM = "night", SEED = 7;
const LIGHT: Record<Light, string> = {
  next: "border-2 border-foreground/40 bg-transparent",
  none: "bg-foreground/25",
  catch: "bg-foreground",
  over: "bg-primary",
  td: "bg-primary ring-2 ring-primary/50 ring-offset-2 ring-offset-background",
};

export function TwoOne({ seat, wire, channel, onLeave, onDuel }: { /** 0: the one who made the game, the receiver first. 1: the friend. */ seat: 0 | 1; wire: Wire; channel: string; onLeave: () => void; /** Test pages: the game as it is made. */ onDuel?: (d: TwoDuel) => void }) {
  useMemo(() => setParkField("lot", false, true), []);
  useEffect(() => () => setParkField(null), []);
  const game = useMemo(() => new LotGame(TEAM, SEED), []);
  const [off, def] = useMemo(() => {
    const [thrower, snapper, a, b] = game.mates as [typeof game.me, typeof game.me, typeof game.me, typeof game.me];
    return [lineupOf([thrower, snapper, game.me, a, b]), lineupOf(footballCrew(game.team, 5))];
  }, [game]);
  const duel = useMemo(() => new TwoDuel(seat, wire, channel, { off, def, play: ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))! }), [seat, wire, channel, off, def]);
  const [view, setView] = useState<TwoView>(() => duel.view());
  useEffect(() => {
    onDuel?.(duel);
    wire.join(channel, (m) => duel.hear(m));
    const t = setInterval(() => {
      duel.tick();
      const v = duel.view();
      setView((was) => (JSON.stringify(was) === JSON.stringify(v) ? was : v));
    }, TWO.every);
    return () => {
      clearInterval(t);
      wire.leave(channel);
    };
  }, [duel, wire, channel, onDuel]);
  const [lead] = useState(() => new OwnLead());
  const hooks = useMemo<OneHooks>(() => ({ next: () => duel.next(), make: (o) => duel.make(o), wants: (s) => duel.wants(s), ended: (s) => duel.ended(s), ahead: (s, t, dt) => (ownLeadOn() ? aheadAir(lead, s as AirCopy, t, dt) : null) }), [duel, lead]);
  if (!arcadeOn()) return null;
  const them = { name: "The Lot", nick: "Lot", ab: "LOT", c: game.team.c, c2: game.team.c2 };
  return <AirPracticeScreen live off={off} def={def} kit={kitFor(US, them)} onClose={onLeave} start="covered" one={hooks} done={view.over} top={<TwoOver view={view} onLeave={onLeave} />} gear={{ solo: false, how: ONE_FRIEND_HOW }} />;
}

/** Over the picture. Only the buttons take a touch. */
function TwoOver({ view, onLeave }: { view: TwoView; onLeave: () => void }) {
  const [you, friend] = view.score, half = view.catches ? view.goes[0] : view.goes[1];
  const word = view.over ? null : view.gone ? "Your friend has gone" : view.waiting ? "Waiting for your friend" : view.swap ? (view.catches ? "Swap. You catch now." : "Swap. You cover now.") : null;
  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none">
      {!view.over && (
        <>
          <div className="absolute left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] flex -translate-x-1/2 items-center gap-3 rounded-full bg-background/70 px-4 py-2">
            <span className="text-[12px] font-bold text-foreground">{view.catches ? "YOU CATCH" : "YOU COVER"}</span>
            <div className="flex items-center gap-2" aria-label={`Ball ${Math.min(half.balls.length + 1, 4)} of 4`}>
              {lights(half).map((l, i) => (
                <span key={i} className={`block h-3.5 w-3.5 rounded-full ${LIGHT[l]}`} />
              ))}
            </div>
            <span className="text-[13px] font-bold text-foreground" aria-label={`You ${you}, your friend ${friend}`}>
              You {you} · Friend {friend}
            </span>
          </div>
          <button type="button" aria-label="Leave" onClick={onLeave} className="pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
            Done
          </button>
        </>
      )}
      {word && (
        <div className="absolute inset-x-0 top-1/3 flex flex-col items-center gap-3">
          <span className="rounded-xl bg-background/85 px-5 py-3 font-display text-2xl text-foreground">{word}</span>
          {view.gone && (
            <button type="button" onClick={onLeave} className="pointer-events-auto h-12 rounded-xl bg-primary px-6 text-[15px] font-bold text-primary-foreground">
              Leave
            </button>
          )}
        </div>
      )}
      {view.over && (
        <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/80">
          <div className="font-display text-4xl text-foreground">{you > friend ? "You win" : you < friend ? "Your friend wins" : "Tie"}</div>
          <div className="text-lg font-bold text-foreground">
            You {you} · Friend {friend}
          </div>
          <button type="button" onClick={onLeave} className="h-12 rounded-xl bg-primary px-6 text-[15px] font-bold text-primary-foreground">
            Done
          </button>
        </div>
      )}
    </div>
  );
}
