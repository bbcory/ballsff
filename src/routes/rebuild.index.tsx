import { invited, INVITE_SHUT_OUT } from "@/lib/park/net/invite";
import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { APP_NAME } from "@/lib/app-config";
import type { At, Go } from "@/components/rebuild/app/home";
import { decideWeek } from "@/components/rebuild/app/tour";
import { RebuildHub } from "@/components/rebuild/app/hub";
import { useApp } from "@/components/rebuild/app/use-app";
import { Walkthrough } from "@/components/rebuild/app/walkthrough";
import { RebuildShell } from "@/components/rebuild/kit";
import { useCareerAccess } from "@/lib/career/access";
import { DoorsWaiting } from "@/components/rebuild/app/home";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { SPORT_KEYS, type SportKey } from "@/lib/rebuild/app";

interface Search {
  at?: At | undefined;
  sport?: SportKey | undefined;
  /** Straight into starting a franchise with your team. */
  begin?: boolean | undefined;
  /** The page for playing a friend is open. */
  friend?: boolean | undefined;
  /** Your rank and the standings are open. */
  rank?: boolean | undefined;
}
const ATS: At[] = ["home", "franchise", "career", "gameday", "you"];

/** Where a link means, including the ones from before the tabs were one set (notifications keep them for good). */
function placeOf(s: Record<string, unknown>): { at?: At; friend?: true; rank?: true } {
  if (s["at"] === "ranked" || (s["at"] === "gameday" && s["g"] === "ranked")) return { at: "gameday", rank: true };
  if (s["at"] === "gameday" && s["g"] === "you") return { at: "you" };
  if (s["at"] === "gameday" && s["g"] === "friends") return { at: "gameday", friend: true };
  if (s["at"] === "jump" || s["do"] === "game") return { at: "gameday" };
  if (s["at"] === "more") return { at: "you" };
  return ATS.includes(s["at"] as At) && s["at"] !== "home" ? { at: s["at"] as At } : {};
}

/** Gameday is an app inside the app, in three parts: Rebuild (franchises), Career (one player) and Play Now. The address stays /rebuild. */
export const Route = createFileRoute("/rebuild/")({
  head: () => ({
    meta: [
      { title: `Gameday | ${APP_NAME}` },
      { name: "description", content: "Run a real team, play the games yourself, and climb the ranks in football, basketball, baseball and hockey." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...placeOf(s),
    ...(SPORT_KEYS.includes(s["sport"] as SportKey) ? { sport: s["sport"] as SportKey } : {}),
    ...(s["begin"] === true || s["begin"] === 1 ? { begin: true } : {}),
    ...(s["friend"] === true || s["friend"] === 1 ? { friend: true } : {}),
    ...(s["rank"] === true || s["rank"] === 1 ? { rank: true } : {}),
  }),
  component: RebuildApp,
});

function RebuildApp() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { allowed, loading } = useRebuildAccess();
  const [came, setCame] = useState(false);
  useEffect(() => setCame(!!invited()), []);
  const [app, setApp] = useApp();
  const [replay, setReplay] = useState(false);
  // Storage is only readable once we're on the phone; until then nothing pops up.
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  useEffect(() => void decideWeek(), []);
  const career = useCareerAccess();
  // Career is still being built: for everyone but the site admin the tab isn't there, and neither is a link to it.
  const at: At = search.at === "career" && !career.allowed ? "home" : (search.at ?? "home");
  const sport = search.sport ?? app.sport;
  const go: Go = (to) => {
    if (to.sport && to.sport !== app.sport) setApp({ sport: to.sport });
    const same = to.at === at;
    // Changing the sport on a tab isn't a new place, so Back doesn't walk through every one you looked at.
    void navigate({ to: "/rebuild", search: { ...(to.at === "home" ? {} : to.at === "ranked" ? { at: "gameday" as const, rank: true } : { at: to.at }), ...(to.sport ? { sport: to.sport } : {}), ...(to.begin ? { begin: true } : {}) }, replace: same && !to.begin });
    if (!same) window.scrollTo({ top: 0 });
  };
  // Loading, or not open to them yet. (Park online's: somebody who came by a friend's invitation reads why, instead of an empty page.)
  if (!allowed) return <RebuildShell title="Gameday" waiting={came ? undefined : <DoorsWaiting />}>{came && !loading ? <p role="status" className="px-5 py-10 text-center text-sm text-muted-foreground">{INVITE_SHUT_OUT}</p> : null}</RebuildShell>;
  // Someone who came for a game isn't walked through running a franchise.
  const welcome = here && at !== "gameday" && at !== "career" && (replay || !app.seen);
  return (
    <>
      <RebuildHub
        at={at}
        sport={sport}
        begin={!!search.begin}
        friend={!!search.friend}
        rank={!!search.rank}
        career={career.allowed}
        go={go}
        setFriend={(on) => void navigate({ to: "/rebuild", search: { at: "gameday", sport, ...(on ? { friend: true } : {}) }, replace: !on })}
        setRank={(on) => void navigate({ to: "/rebuild", search: { at: "gameday", sport, ...(on ? { rank: true } : {}) }, replace: !on })}
        replay={() => setReplay(true)}
      />
      {welcome && (
        <Walkthrough
          onDone={(how, k) => {
            setReplay(false);
            if (how === "franchise") go({ at: "franchise", sport: k, begin: true });
            else go(how === "play" ? { at: "gameday", sport: k } : { at: "home" });
          }}
        />
      )}
    </>
  );
}
