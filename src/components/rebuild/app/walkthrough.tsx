/**
 * The first time anyone opens Rebuild: what it is, which sport, which team, then straight into
 * it. Three short screens; every one can be skipped. Replay from More.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft } from "lucide-react";
import { Stage, TeamObject, Word } from "./stage";
import { useApp } from "./use-app";
import { helloSkipped } from "@/lib/app-intro";
import { TeamPicker, varsOf } from "@/components/gameday/parts";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { SPORT_KEYS, SPORTS, type SportKey } from "@/lib/rebuild/app";
import { useCareerAccess } from "@/lib/career/access";

export type Finish = "franchise" | "look" | "play";

export function Walkthrough({ onDone }: { onDone: (how: Finish, sport: SportKey, team: number | undefined) => void }) {
  const [app, set] = useApp();
  const [arcade] = useState(arcadeOn);
  // The new look names Career too, to those who can open it.
  const access = useCareerAccess();
  const career = arcade && access.allowed;
  // Somebody who already chose "franchise" on the app's welcome starts at the sport.
  const [step, setStep] = useState(helloSkipped() ? 1 : 0);
  const [sport, setSport] = useState<SportKey>(app.sport);
  const [team, setTeam] = useState<number | undefined>(app.teams[app.sport]);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollTo({ top: 0 });
  }, [step]);
  useEffect(() => {
    // The page behind stays put.
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = was;
    };
  }, []);
  const t = team === undefined ? undefined : APP_TEAMS[sport][team];
  const info = SPORTS[sport];
  const finish = (how: Finish) => {
    set({ seen: true, sport, teams: { ...app.teams, ...(team === undefined ? {} : { [sport]: team }) } });
    onDone(how, sport, team);
  };

  return (
    <div className="rebuild fixed inset-0 z-[70] flex flex-col bg-background" style={varsOf(sport, team)} role="dialog" aria-modal="true" aria-label="Welcome to Gameday">
      <div className="flex h-14 shrink-0 items-center justify-between px-3 pt-[var(--safe-top)]" style={{ height: "calc(3.5rem + var(--safe-top, 0px))" }}>
        {step > 0 ? (
          <button type="button" aria-label="Back" onClick={() => setStep(step - 1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-2">
            <ArrowLeft className="h-4 w-4" />
          </button>
        ) : (
          <span className="h-10 w-10" />
        )}
        {step > 0 && (
          <span className="flex gap-1.5" aria-label={`Step ${step} of 2`}>
            {[1, 2].map((n) => (
              <i key={n} aria-hidden className={`h-1.5 w-8 rounded-full ${n <= step ? "bg-primary" : "bg-surface-3"}`} />
            ))}
          </span>
        )}
        <button type="button" onClick={() => finish("look")} className="h-10 px-2 text-sm font-semibold text-muted-foreground">
          Skip
        </button>
      </div>

      <div ref={top} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <div className="mx-auto max-w-md">
          {step === 0 && (
            <div className="flex min-h-[calc(100dvh-13rem)] flex-col justify-center">
              <Stage kind="franchise" className="!-mx-4 !px-4">
                <Word text="Gameday" build />
                <div className="rx-solo">
                  <img src="/gameday/trophy.webp" alt="" draggable={false} className="rx-obj" style={{ width: "min(19rem, 40dvh)", aspectRatio: 1 }} />
                </div>
              </Stage>
              <p className="mt-3 text-[19px] leading-snug">{career ? "Take over a real team, live one player's whole career, or grab a team and play the game yourself." : "Take over a real team and win it all, or grab a team and play the game yourself."}</p>
              <p className="mt-2.5 text-[15px] leading-snug text-muted-foreground">Rebuild is where you run a franchise: trades, contracts, the draft, the owner. Play Now is one game, against the computer or a real person.{career && " Career is one player, from high school to the Hall of Fame."}</p>
            </div>
          )}
          {step === 1 && (
            <>
              <h1 className="mt-2 font-display text-4xl leading-none">Pick your sport</h1>
              <p className="mt-2 text-sm text-muted-foreground">You can run teams in all four. This is just where you start.</p>
              <div className="mt-5 space-y-2.5">
                {SPORT_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      if (k !== sport) setTeam(app.teams[k]);
                      setSport(k);
                      setStep(2);
                    }}
                    data-on={sport === k ? "1" : undefined}
                    className="rx-tile h-[6.6rem] w-full items-center p-4"
                  >
                    <TeamObject sport={k} size={138} left style={{ right: -4, top: -16 }} />
                    <span className="max-w-[13rem]">
                      <span className="block font-display text-3xl leading-none">{SPORTS[k].name}</span>
                      <span className="mt-1 block text-[13px] text-muted-foreground">{SPORTS[k].pitch}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <h1 className="mt-2 font-display text-4xl leading-none">Who's your team?</h1>
              <p className="mt-2 text-sm text-muted-foreground">Gameday wears their colors. You can still take over anyone.</p>
              <div className="mt-5">
                <TeamPicker sport={sport} rated={false} value={team} onPick={setTeam} />
              </div>
            </>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-border/60 bg-background px-4 pb-[calc(0.75rem+var(--safe-bottom,0px))] pt-3">
        <div className="mx-auto max-w-md">
          {step === 0 && !arcade && (
            <button type="button" onClick={() => setStep(1)} className="rx-cta">
              Let's go
            </button>
          )}
          {/* (Two ways in, alike: whoever came for one game was walked into a franchise.) */}
          {step === 0 && arcade && (
            <div className="grid gap-2.5">
              <button type="button" onClick={() => finish("play")} className="rx-cta">
                Play a game
              </button>
              <button type="button" onClick={() => setStep(1)} className="rx-cta">
                Start a franchise
              </button>
            </div>
          )}
          {step === 1 && (
            <button type="button" onClick={() => setStep(2)} className="rx-cta">
              {info.name}
            </button>
          )}
          {step === 2 && (
            <>
              <button type="button" onClick={() => finish("franchise")} className="rx-cta">
                {t ? `Take over the ${t.nick}` : "Start a franchise"}
              </button>
              <button type="button" onClick={() => finish("look")} className="mt-1 h-11 w-full text-sm font-semibold text-muted-foreground">
                Look around first
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
