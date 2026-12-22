/** Rebuild's front page: the franchise you were in, the other ones, the four sports, and the games you can jump into. */
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Gamepad2, Users } from "lucide-react";
import { Surface, Wordmark } from "./art";
import { useApp } from "./use-app";
import { teamVars } from "../ui";
import { TeamMark } from "../kit";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { listEverySave, SPORT_KEYS, SPORTS, type AnySave, type SportKey } from "@/lib/rebuild/app";
import type { Team } from "@/lib/rebuild/types";

export type Go = (to: { at: "home" | "franchise" | "jump" | "more"; sport?: SportKey; begin?: boolean }) => void;

let built = false;

export function AppHome({ go }: { go: Go }) {
  const [app] = useApp();
  const navigate = useNavigate();
  const [saves, setSaves] = useState<AnySave[] | null>(null);
  // The letters are set down once a visit, not every time you come back to the page.
  const [build] = useState(() => !built);
  useEffect(() => {
    built = true;
    void listEverySave().then(setSaves);
  }, []);
  const last = saves?.[0];
  const rest = saves?.slice(1) ?? [];
  const mine = app.teams[app.sport];
  const fav = mine === undefined ? undefined : APP_TEAMS[app.sport][mine];
  const open = (s: AnySave) => void navigate({ to: "/rebuild/$slot", params: { slot: s.slot }, search: { tab: "hub" } });

  const jump = (
    <section key="jump" className="mt-8">
      <h2 className="font-display text-2xl leading-none">Jump In</h2>
      <p className="mt-1 text-[13px] text-muted-foreground">Play the games yourself. No franchise needed.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {SPORT_KEYS.filter((k) => SPORTS[k].jump).map((k) => (
          <button key={k} type="button" onClick={() => go({ at: "jump", sport: k })} className="ra-tile flex h-28 flex-col justify-end p-3 text-left">
            <Surface sport={k} className="ra-surface" />
            <Gamepad2 className="relative mb-auto h-5 w-5 text-[var(--tm-ink)]" aria-hidden />
            <span className="relative font-display text-2xl leading-none">{SPORTS[k].name}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => go({ at: "franchise", sport: "nba" })} className="mt-2 flex w-full items-center gap-3 border border-border bg-surface p-3 text-left">
        <Users className="h-5 w-5 shrink-0 text-[var(--tm-ink)]" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Run a league with friends</span>
          <span className="block text-xs text-muted-foreground">Basketball. Everyone takes a team in the same league.</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </section>
  );
  const sports = (
    <section key="sports" className="mt-8">
      <h2 className="font-display text-2xl leading-none">Run a team</h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {SPORT_KEYS.map((k) => {
          const n = saves?.filter((s) => s.sport === k).length ?? 0;
          return (
            <button key={k} type="button" onClick={() => go({ at: "franchise", sport: k })} className="ra-tile flex h-36 flex-col justify-end p-3 text-left">
              <Surface sport={k} className="ra-surface" />
              <span className="relative font-display text-[1.7rem] leading-none">{SPORTS[k].name}</span>
              <span className="relative mt-1 text-[12px] leading-tight text-muted-foreground">{n ? `${n} franchise${n === 1 ? "" : "s"}` : SPORTS[k].pitch}</span>
            </button>
          );
        })}
      </div>
    </section>
  );

  return (
    <div style={teamVars((last ? { c: last.c, c2: last.c2 } : fav) as Team | undefined)}>
      <Wordmark build={build} className="mb-5 mt-2" />

      {saves === null ? (
        <div className="h-52 animate-pulse bg-surface" />
      ) : last ? (
        <button type="button" onClick={() => open(last)} className="ra-now" aria-label={`Continue with the ${last.name}`}>
          <Surface sport={last.sport} className="ra-now-surface" />
          <span className="relative flex items-start justify-between gap-3">
            <span className="text-[13px] font-semibold opacity-80">{SPORTS[last.sport].name}</span>
            <span className="text-[13px] font-semibold opacity-80">{last.when}</span>
          </span>
          <span className="relative mt-auto block">
            <span className="block font-display text-[2.6rem] leading-[0.92]">{last.name}</span>
            <span className="mt-1 block font-display text-3xl leading-none opacity-85">{last.record}</span>
          </span>
          <span className="ra-now-go relative">
            Continue <ChevronRight className="h-5 w-5" aria-hidden />
          </span>
        </button>
      ) : (
        <button type="button" onClick={() => go({ at: "franchise", sport: app.sport, begin: true })} className="ra-now">
          <Surface sport={app.sport} className="ra-now-surface" />
          <span className="relative text-[13px] font-semibold opacity-80">{SPORTS[app.sport].name}</span>
          <span className="relative mt-auto block font-display text-[2.6rem] leading-[0.92]">{fav ? `The ${fav.nick} need a general manager` : "Somebody needs a general manager"}</span>
          <span className="ra-now-go relative">
            {fav ? "Take the job" : "Start a franchise"} <ChevronRight className="h-5 w-5" aria-hidden />
          </span>
        </button>
      )}

      {rest.length > 0 && (
        <ul className="mt-2 divide-y divide-border border border-border bg-surface">
          {rest.map((s) => (
            <li key={s.slot}>
              <button type="button" onClick={() => open(s)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-surface-2">
                <TeamMark team={{ ab: s.ab, c: s.c, c2: s.c2 } as unknown as Team} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{s.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {SPORTS[s.sport].name}, {s.when}
                  </span>
                </span>
                <span className="font-display text-xl leading-none">{s.record}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* What he said he came for goes first. */}
      {app.style === "field" ? [jump, sports] : [sports, jump]}
    </div>
  );
}
