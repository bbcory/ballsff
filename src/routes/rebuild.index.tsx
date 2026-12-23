import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { APP_NAME } from "@/lib/app-config";
import type { At, Go } from "@/components/rebuild/app/home";
import { RebuildHub } from "@/components/rebuild/app/hub";
import { useApp } from "@/components/rebuild/app/use-app";
import { Walkthrough } from "@/components/rebuild/app/walkthrough";
import { RebuildShell } from "@/components/rebuild/kit";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { SPORT_KEYS, type SportKey } from "@/lib/rebuild/app";

interface Search {
  at?: At | undefined;
  sport?: SportKey | undefined;
  /** Straight into starting a franchise with your team. */
  begin?: boolean | undefined;
  /** The page for playing a friend is open. */
  friend?: boolean | undefined;
}
const ATS: At[] = ["home", "franchise", "gameday", "ranked", "you"];

/** Where a link means, including the ones from before the tabs were one set (notifications keep them for good). */
function placeOf(s: Record<string, unknown>): { at?: At; friend?: true } {
  if (s["at"] === "gameday" && s["g"] === "ranked") return { at: "ranked" };
  if (s["at"] === "gameday" && s["g"] === "you") return { at: "you" };
  if (s["at"] === "gameday" && s["g"] === "friends") return { at: "gameday", friend: true };
  if (s["at"] === "jump" || s["do"] === "game") return { at: "gameday" };
  if (s["at"] === "more") return { at: "you" };
  return ATS.includes(s["at"] as At) && s["at"] !== "home" ? { at: s["at"] as At } : {};
}

/** Rebuild is an app inside the app: its own bar, its own tabs, all four sports. */
export const Route = createFileRoute("/rebuild/")({
  head: () => ({
    meta: [
      { title: `Rebuild | ${APP_NAME}` },
      { name: "description", content: "Take over a real team in football, basketball, baseball or hockey. Trade, sign, draft and win it all." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...placeOf(s),
    ...(SPORT_KEYS.includes(s["sport"] as SportKey) ? { sport: s["sport"] as SportKey } : {}),
    ...(s["begin"] === true || s["begin"] === 1 ? { begin: true } : {}),
    ...(s["friend"] === true || s["friend"] === 1 ? { friend: true } : {}),
  }),
  component: RebuildApp,
});

function RebuildApp() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { allowed } = useRebuildAccess();
  const [app, setApp] = useApp();
  const [replay, setReplay] = useState(false);
  // Storage is only readable once we're on the phone; until then nothing pops up.
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  const at: At = search.at ?? "home";
  const sport = search.sport ?? app.sport;
  const go: Go = (to) => {
    if (to.sport && to.sport !== app.sport) setApp({ sport: to.sport });
    const same = to.at === at;
    // Changing the sport on a tab isn't a new place, so Back doesn't walk through every one you looked at.
    void navigate({ to: "/rebuild", search: { ...(to.at === "home" ? {} : { at: to.at }), ...(to.sport ? { sport: to.sport } : {}), ...(to.begin ? { begin: true } : {}) }, replace: same && !to.begin });
    if (!same) window.scrollTo({ top: 0 });
  };
  // Loading, or not open to them yet.
  if (!allowed) return <RebuildShell title="Rebuild">{null}</RebuildShell>;
  // Someone who came for a game isn't walked through running a franchise.
  const welcome = here && at !== "gameday" && at !== "ranked" && (replay || !app.seen);
  return (
    <>
      <RebuildHub
        at={at}
        sport={sport}
        begin={!!search.begin}
        friend={!!search.friend}
        go={go}
        setFriend={(on) => void navigate({ to: "/rebuild", search: { at: "gameday", sport, ...(on ? { friend: true } : {}) }, replace: !on })}
        replay={() => setReplay(true)}
      />
      {welcome && (
        <Walkthrough
          onDone={(how, k) => {
            setReplay(false);
            if (how === "franchise") go({ at: "franchise", sport: k, begin: true });
            else if (how === "jump") go({ at: "gameday", sport: k });
            else go({ at: "home" });
          }}
        />
      )}
    </>
  );
}
