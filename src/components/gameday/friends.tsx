/** Gameday, Friends: make a game for someone you know, or join theirs with a code. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useApp } from "@/components/rebuild/app/use-app";
import { listOpponents } from "@/lib/games-duel.functions";
import { gamedayPeek } from "@/lib/gameday/gameday.functions";
import type { RankedSport } from "@/lib/gameday/ranked";
import { SPORTS } from "@/lib/rebuild/app";
import { Duel, Sheet, SportSwitch, TeamPicker, teamOf } from "./parts";

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

/** Your team against the one nobody has picked yet. */
function FriendsStage({ sport, team }: { sport: RankedSport; team: number | undefined }) {
  return <Duel sport={sport} me={{ team, who: teamOf(sport, team)?.nick ?? "You" }} foe={{ team: null, who: "Them" }} />;
}

export function FriendsTab({ sport, setSport, signedIn, canMake, code, onMake, onJoin, onSignIn, busy, error }: { sport: RankedSport; setSport: (s: RankedSport) => void; signedIn: boolean; canMake: boolean; /** From an invite link. */ code?: string | undefined; onMake: (team: number, invite?: string) => void; onJoin: (code: string, team: number) => void; onSignIn: () => void; busy: boolean; error: string | null }) {
  const [app, setApp] = useApp();
  const [typed, setTyped] = useState(code ?? "");
  const [ask, setAsk] = useState<{ sport: RankedSport; title: string; go: (team: number) => void } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const people = useQuery({ queryKey: ["games", "opponents"], queryFn: () => listOpponents(), enabled: signedIn && canMake, staleTime: 60_000 });
  const withTeam = (k: RankedSport, title: string, go: (team: number) => void) => {
    const t = app.teams[k];
    if (t !== undefined) go(t);
    else setAsk({ sport: k, title, go });
  };
  const join = async () => {
    setErr(null);
    try {
      const r = await gamedayPeek({ data: { code: typed } });
      // Always ask on an invite: it's their game, and you may never have picked a team in this sport.
      if (r.yours) return onJoin(typed, app.teams[r.sport] ?? 0);
      setAsk({ sport: r.sport, title: `${r.host}'s ${SPORTS[r.sport].name.toLowerCase()} game: your team`, go: (t) => onJoin(typed, t) });
    } catch (e) {
      setErr(msg(e));
    }
  };
  if (!signedIn)
    return (
      <section>
        <FriendsStage sport={sport} team={app.teams[sport]} />
        <h1 className="mt-4 font-display text-[2.6rem] leading-[0.92]">{code ? "Someone wants to play you" : "Play someone you know"}</h1>
        <p className="mt-2 text-[15px] leading-snug text-muted-foreground">Head to head on both phones at once. Sign in to {code ? "join their game" : "send an invite or type a code"}.</p>
        <button type="button" onClick={onSignIn} className="rx-cta mt-4">
          Sign in to play
        </button>
      </section>
    );
  const shown = err ?? error;
  return (
    <>
      <FriendsStage sport={sport} team={app.teams[sport]} />
      <h1 className="mt-4 font-display text-[2.6rem] leading-[0.92]">{code ? "Someone wants to play you" : "Play someone you know"}</h1>
      <p className="mt-2 text-[15px] leading-snug text-muted-foreground">These games never touch your rank.</p>
      {shown && (
        <p role="alert" className="rx-note mt-3" data-tone="bad">
          {shown}
        </p>
      )}

      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          void join();
        }}
      >
        <label htmlFor="gmd-code" className="text-[15px] font-semibold">
          Join with their code
        </label>
        <div className="mt-2 flex gap-2">
          <input id="gmd-code" value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))} placeholder="CODE" autoCapitalize="characters" autoComplete="off" className="h-[3.6rem] min-w-0 flex-1 rounded-[1.05rem] border border-border bg-background/70 px-4 shadow-[inset_0_2px_6px_rgb(0_0_0/.5)] font-display text-3xl tracking-[0.15em] placeholder:text-muted-foreground/50" />
          <button type="submit" disabled={busy || typed.length < 4} className={`${code ? "rx-cta" : "rx-alt !min-h-[3.6rem] !rounded-[1.05rem] font-display !text-[1.4rem] !font-normal"} !w-28`}>
            Join
          </button>
        </div>
      </form>

      {canMake && (
        <section className="mt-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl leading-none">Or start one</h2>
            <SportSwitch sport={sport} onPick={setSport} />
          </div>
          <button type="button" disabled={busy} onClick={() => withTeam(sport, "Your team", (t) => onMake(t))} className="rx-cta mt-3">
            Get a code
          </button>
          <h3 className="mt-6 text-[15px] font-semibold">Friends and league mates</h3>
          {people.isLoading ? (
            <div className="mt-2 h-28 animate-pulse rounded-2xl bg-surface" />
          ) : (people.data ?? []).length === 0 ? (
            <p className="mt-1 text-[15px] leading-snug text-muted-foreground">Nobody to list yet. People you follow who follow you back show up here, and everyone in your leagues.</p>
          ) : (
            <ul className="rx-panel rx-rows mt-2">
              {(people.data ?? []).map((o) => (
                <li key={o.id} className="flex h-16 items-center gap-3 px-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{o.name}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{o.via}</span>
                  </span>
                  <button type="button" disabled={busy} onClick={() => withTeam(sport, "Your team", (t) => onMake(t, o.id))} className="rx-alt rx-alt-sm shrink-0">
                    Invite
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {!canMake && <p className="mt-6 text-[13px] text-muted-foreground">Starting your own game isn't open to everyone yet. Joining a friend's is.</p>}

      {ask && (
        <Sheet title={ask.title} onClose={() => setAsk(null)}>
          <TeamPicker
            sport={ask.sport}
            value={app.teams[ask.sport]}
            onPick={(i) => {
              if (app.teams[ask.sport] === undefined) setApp({ teams: { ...app.teams, [ask.sport]: i } });
              setAsk(null);
              ask.go(i);
            }}
          />
        </Sheet>
      )}
    </>
  );
}
