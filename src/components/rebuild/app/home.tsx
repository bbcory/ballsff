/** Rebuild's front page: the franchise you were in, the other ones, the four sports, and the way over to Gameday. */
import { useEffect, useState, type CSSProperties } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Users } from "lucide-react";
import { Stage, TeamObject, Word } from "./stage";
import { useApp } from "./use-app";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { listEverySave, SPORT_KEYS, SPORTS, type AnySave, type SportKey } from "@/lib/rebuild/app";

export type Go = (to: { at: "home" | "franchise" | "gameday" | "more"; sport?: SportKey; begin?: boolean }) => void;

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
  const teamIn = (k: SportKey) => {
    const i = app.teams[k];
    return i === undefined ? undefined : APP_TEAMS[k][i];
  };
  const open = (s: AnySave) => void navigate({ to: "/rebuild/$slot", params: { slot: s.slot }, search: { tab: "hub" } });
  const show = last ? { sport: last.sport, ab: last.ab, c: last.c } : fav ? { sport: app.sport, ab: fav.ab, c: fav.c } : null;

  const gameday = (
    <section key="gameday" className="mt-8">
      <button type="button" onClick={() => go({ at: "gameday" })} className="rx-tile h-[15.5rem] w-full flex-col justify-end p-4 active:brightness-110" style={{ "--rx-a": teamIn("nfl")?.c ?? "var(--primary)" } as CSSProperties}>
        <TeamObject sport="nfl" ab={teamIn("nfl")?.ab} size={178} style={{ right: 96, top: -12 }} />
        <TeamObject sport="nba" ab={teamIn("nba")?.ab} size={146} style={{ right: -14, top: 8 }} />
        <span className="font-display text-[2.3rem] leading-none">Gameday</span>
        <span className="mt-1.5 flex items-end justify-between gap-3">
          <span className="text-[14px] leading-snug text-muted-foreground">Play the games yourself, against the computer or a real person. Ranked, with a new season every month.</span>
          <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />
        </span>
      </button>
    </section>
  );
  const sports = (
    <section key="sports">
      <h2 className="rx-h">Run a team</h2>
      <div className="grid grid-cols-2 gap-2.5">
        {SPORT_KEYS.map((k) => {
          const n = saves?.filter((s) => s.sport === k).length ?? 0;
          const t = teamIn(k);
          return (
            <button key={k} type="button" onClick={() => go({ at: "franchise", sport: k })} className="rx-tile h-44 flex-col justify-end p-3.5 active:brightness-110" style={(t ? { "--rx-a": t.c } : {}) as CSSProperties}>
              <TeamObject sport={k} ab={t?.ab} size={138} style={{ right: -20, top: -16 }} />
              <span className="font-display text-[1.7rem] leading-none">{SPORTS[k].name}</span>
              <span className="mt-1 min-h-[2.1em] text-[12px] leading-tight text-muted-foreground">{n ? `${n} franchise${n === 1 ? "" : "s"}` : SPORTS[k].pitch}</span>
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => go({ at: "franchise", sport: "nba" })} className="rx-panel rx-row mt-2.5">
        <Users className="h-5 w-5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Run a league with friends</span>
          <span className="block text-[13px] text-muted-foreground">Basketball. Everyone takes a team in the same league.</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </section>
  );

  return (
    <div>
      <Stage kind="franchise" a={show?.c}>
        <h1>
          <Word text="Rebuild" build={build} />
        </h1>
        {/* Your team, with the thing it's all for behind it. */}
        <div className="rx-solo h-[15.5rem]">
          <img src="/gameday/trophy.webp" alt="" draggable={false} className="rx-obj absolute" style={show ? { width: 218, height: 218, left: "50%", top: 4, marginLeft: -4 } : { width: 248, height: 248 }} />
          {show && <TeamObject key={`${show.sport}${show.ab}`} sport={show.sport} ab={show.ab} className="rx-solo-front" size={248} style={{ marginLeft: -112, marginTop: 6 }} />}
        </div>
        <div className="relative pt-1 text-center">
          {saves === null ? (
            <div className="mx-auto h-24 w-64" />
          ) : last ? (
            <>
              <p className="font-display text-[2.5rem] leading-[0.92]">{last.name}</p>
              <p className="mt-1.5 text-[15px] font-semibold text-muted-foreground">
                <span className="font-display text-xl tracking-wide text-foreground">{last.record}</span>
                <span className="ml-2.5">{last.when}</span>
              </p>
            </>
          ) : (
            <>
              <p className="mx-auto max-w-[21rem] font-display text-[2.3rem] leading-[0.95]">{fav ? `The ${fav.nick} need a general manager` : "Somebody needs a general manager"}</p>
              <p className="mt-1.5 text-[15px] text-muted-foreground">Fix what's broken. Win it all.</p>
            </>
          )}
        </div>
      </Stage>
      <button type="button" disabled={saves === null} onClick={() => (last ? open(last) : go({ at: "franchise", sport: app.sport, begin: true }))} className="rx-cta mt-4">
        {last ? "Continue" : fav ? "Take the job" : "Start a franchise"}
      </button>

      {rest.length > 0 && (
        <ul className="rx-panel rx-rows mt-3">
          {rest.map((s) => (
            <li key={s.slot}>
              <button type="button" onClick={() => open(s)} className="rx-row">
                <TeamObject sport={s.sport} ab={s.ab} small size={48} className="-my-1 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{s.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">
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
      {app.style === "field" ? [gameday, sports] : [sports, gameday]}
    </div>
  );
}
