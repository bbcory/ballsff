/**
 * The first time anyone opens Rebuild: what it is, which sport, which team, how he wants to play,
 * then straight into it. Four short screens; every one can be skipped. Replay from More.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Gamepad2, Briefcase, Layers } from "lucide-react";
import { Surface, Wordmark } from "./art";
import { useApp } from "./use-app";
import { teamVars } from "../ui";
import { TeamMark } from "../kit";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { SPORT_KEYS, SPORTS, type SportKey, type Style } from "@/lib/rebuild/app";
import type { Team } from "@/lib/rebuild/types";

export type Finish = "franchise" | "jump" | "look";

const STYLES: { k: Style; Icon: typeof Briefcase; t: string; x: string }[] = [
  { k: "office", Icon: Briefcase, t: "Run the team", x: "Trades, contracts, the draft. The games play themselves, and you can step in when it matters." },
  { k: "field", Icon: Gamepad2, t: "Play the games", x: "Gameday puts you on the field: against the computer, someone online, or ranked." },
  { k: "both", Icon: Layers, t: "Both", x: "Build the team, then go win with it." },
];

export function Walkthrough({ onDone }: { onDone: (how: Finish, sport: SportKey, team: number | undefined) => void }) {
  const [app, set] = useApp();
  const [step, setStep] = useState(0);
  const [sport, setSport] = useState<SportKey>(app.sport);
  const [team, setTeam] = useState<number | undefined>(app.teams[app.sport]);
  const [style, setStyle] = useState<Style>(app.style);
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
    set({ seen: true, sport, style, teams: { ...app.teams, ...(team === undefined ? {} : { [sport]: team }) } });
    onDone(how, sport, team);
  };
  const teams = APP_TEAMS[sport].map((x, i) => ({ x, i })).sort((a, b) => a.x.n.localeCompare(b.x.n));
  // Playing the games yourself only exists where Gameday does.
  const canPlay = info.jump;

  return (
    <div className="rebuild fixed inset-0 z-[70] flex flex-col bg-background" style={teamVars(t as Team | undefined)} role="dialog" aria-modal="true" aria-label="Welcome to Rebuild">
      <div className="flex h-14 shrink-0 items-center justify-between px-3 pt-[var(--safe-top)]" style={{ height: "calc(3.5rem + var(--safe-top, 0px))" }}>
        {step > 0 ? (
          <button type="button" aria-label="Back" onClick={() => setStep(step - 1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-2">
            <ArrowLeft className="h-4 w-4" />
          </button>
        ) : (
          <span className="h-10 w-10" />
        )}
        {step > 0 && (
          <span className="flex gap-1.5" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map((n) => (
              <i key={n} aria-hidden className={`h-1.5 w-8 ${n <= step ? "bg-[var(--tm-ink)]" : "bg-surface-3"}`} />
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
              <Wordmark build />
              <p className="mt-6 text-[19px] leading-snug">Take over a real team. Fix what's broken. Win it all, then do it again next year.</p>
              <p className="mt-3 text-[15px] leading-snug text-muted-foreground">You make the trades, sign the players, run the draft and answer to the owner. In football and basketball you can play the games yourself too.</p>
            </div>
          )}
          {step === 1 && (
            <>
              <h1 className="mt-2 font-display text-4xl leading-none">Pick your sport</h1>
              <p className="mt-2 text-sm text-muted-foreground">You can run teams in all four. This is just where you start.</p>
              <div className="mt-5 space-y-2">
                {SPORT_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      if (k !== sport) setTeam(app.teams[k]);
                      setSport(k);
                      if (!SPORTS[k].jump && style === "field") setStyle("both");
                      setStep(2);
                    }}
                    className={`ra-tile flex h-24 w-full items-end p-3 text-left ${sport === k ? "border-foreground/60" : ""}`}
                  >
                    <Surface sport={k} className="ra-surface" />
                    <span className="relative">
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
              <p className="mt-2 text-sm text-muted-foreground">Rebuild wears their colors. You can still take over anyone.</p>
              <div className="mt-5 grid grid-cols-4 gap-2">
                {teams.map(({ x, i }) => (
                  <button key={x.ab} type="button" aria-pressed={team === i} onClick={() => setTeam(i)} className={`relative flex flex-col items-center gap-1.5 border px-1 pb-2 pt-2.5 ${team === i ? "border-[var(--tm-ink)] bg-surface-2" : "border-border bg-surface"}`}>
                    <TeamMark team={x as unknown as Team} size={44} />
                    <span className="w-full truncate text-center text-[11px] font-semibold">{x.nick}</span>
                    {team === i && <Check className="absolute right-1 top-1 h-3.5 w-3.5" aria-hidden />}
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h1 className="mt-2 font-display text-4xl leading-none">How do you want to play?</h1>
              <div className="mt-5 space-y-2">
                {STYLES.filter((x) => canPlay || x.k !== "field").map(({ k, Icon, t: name, x }) => (
                  <button key={k} type="button" aria-pressed={style === k} onClick={() => setStyle(k)} className={`flex w-full items-start gap-3 border p-4 text-left ${style === k ? "border-[var(--tm-ink)] bg-surface-2" : "border-border bg-surface"}`}>
                    <Icon className="mt-0.5 h-6 w-6 shrink-0 text-[var(--tm-ink)]" aria-hidden />
                    <span>
                      <span className="block font-display text-2xl leading-none">{name}</span>
                      <span className="mt-1.5 block text-sm leading-snug text-muted-foreground">{x}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[13px] leading-snug text-muted-foreground">Franchises save by themselves on this phone. Leagues with friends and online games need a BB Sports account.</p>
            </>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-border bg-background px-4 pb-[calc(0.75rem+var(--safe-bottom,0px))] pt-3">
        <div className="mx-auto max-w-md">
          {step === 0 && (
            <button type="button" onClick={() => setStep(1)} className="ra-cta">
              Let's go
            </button>
          )}
          {step === 1 && (
            <button type="button" onClick={() => setStep(2)} className="ra-cta">
              {info.name}
            </button>
          )}
          {step === 2 && (
            <button type="button" onClick={() => setStep(3)} className="ra-cta">
              {t ? t.n : "I don't have a team"}
            </button>
          )}
          {step === 3 && (
            <>
              <button type="button" onClick={() => finish(style === "field" ? "jump" : "franchise")} className="ra-cta">
                {style === "field" ? "Play a game" : t ? `Take over the ${t.nick}` : "Start a franchise"}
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
