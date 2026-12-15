/**
 * Decides when the season reveal plays (Dec 14, 2026). Mounted in root-late.tsx; tiny on purpose:
 * the show itself (season-reveal.tsx) loads only when there is something to show.
 *
 * For each of your football leagues not yet seen this season, it asks getSeasonReveal at most once
 * every 5 minutes; the server answers null until the regular season is final and the bracket is
 * seeded, so the first launch after that plays it. Seen is saved on the device when it closes.
 * openSeasonRevealPreview(leagueId) (Race to the 1.01 screen) replays it for members once it's final
 * and lets the site admin preview it any time; an admin preview is never saved as seen.
 */
import { lazy, Suspense, useEffect, useState, Component, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { myLeaguesQuery } from "@/lib/engine-queries";
import { getSeasonReveal } from "@/lib/season-reveal.functions";
import type { RevealData } from "@/lib/season-reveal";

const SeasonReveal = lazy(() => import("./season-reveal"));

export const SEASON_REVEAL_PREVIEW = "bb:season-reveal-preview";
const CHECK_EVERY_MS = 5 * 60_000;
const seenKey = (leagueId: string, season: number) => `bb-season-reveal:${leagueId}:${season}`;
const checkKey = (leagueId: string) => `bb-season-reveal-check:${leagueId}`;
/** The team's own season recap (Wrapped), opened once when its season is over. */
const recapKey = (leagueId: string, season: number) => `bb-season-recap:${leagueId}:${season}`;
const RETRY_MS = 45_000;

export function openSeasonRevealPreview(leagueId: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(SEASON_REVEAL_PREVIEW, { detail: { leagueId } }));
}

const store = {
  get(k: string) { try { return window.localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } },
};

/** Screens the show never covers: drafts, sign-in, live games rooms. */
const QUIET = /^\/(draft|mock|auth|sign|login|reset|onboarding|games\/room)/;

class Quiet extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { this.props.onFail(); }
  override render() { return this.state.failed ? null : this.props.children; }
}

export function SeasonRevealGate() {
  const { user } = useAuth();
  const path = useLocation({ select: (l) => l.pathname });
  const leagues = useQuery({ ...myLeaguesQuery, enabled: Boolean(user) });
  const [show, setShow] = useState<RevealData | null>(null);
  const navigate = useNavigate();
  const openRecap = (leagueId: string, season: number) => {
    store.set(recapKey(leagueId, season), "1");
    void navigate({ to: "/wrapped/$leagueId", params: { leagueId } });
  };
  // Check again when the app comes back to the front (it can sit open across midnight).
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => { if (document.visibilityState === "visible") setTick((t) => t + 1); };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  // Admin preview.
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<{ leagueId?: string }>).detail?.leagueId;
      if (!id) return;
      // The server only honours preview for the site admin; everyone else gets it once it's final.
      getSeasonReveal({ data: { leagueId: id, preview: true } })
        .then((d) => { if (d && !("pending" in d)) setShow(d); else toast("The reveal unlocks once the regular season is final and the playoffs are seeded."); })
        .catch(() => toast.error("Couldn't load the reveal. Try again in a moment."));
    };
    window.addEventListener(SEASON_REVEAL_PREVIEW, on);
    return () => window.removeEventListener(SEASON_REVEAL_PREVIEW, on);
  }, []);

  // The real thing: one league at a time, oldest check first.
  const list = (leagues.data as { leagues?: { id: string; sport?: string; season?: number | null; isPlayoff?: boolean }[] } | undefined)?.leagues ?? [];
  // "id@season" pairs: football leagues only (Playoff Leagues have no regular season).
  const ids = list.filter((l) => (l.sport ?? "nfl") === "nfl" && !l.isPlayoff).map((l) => `${l.id}@${l.season ?? ""}`).slice(0, 6).join(",");
  useEffect(() => {
    if (!user || !ids || show) return;
    let stop = false;
    let retry = 0;
    (async () => {
      let pending = false;
      for (const pair of ids.split(",")) {
        if (stop) return;
        const [id, season] = pair.split("@") as [string, string];
        // Done with this league for the season: reveal watched and recap opened (or not due yet, see below).
        if (season && store.get(seenKey(id, Number(season))) && store.get(recapKey(id, Number(season)))) continue;
        const last = Number(store.get(checkKey(id)) ?? 0);
        if (Date.now() - last < CHECK_EVERY_MS && !store.get(`${checkKey(id)}:pending`)) continue;
        store.set(checkKey(id), String(Date.now()));
        const d = await getSeasonReveal({ data: { leagueId: id } }).catch(() => null);
        if (stop) return;
        if (d && "pending" in d) { pending = true; store.set(`${checkKey(id)}:pending`, "1"); continue; }
        try { window.localStorage.removeItem(`${checkKey(id)}:pending`); } catch { /* private mode */ }
        if (!d) continue;
        if (!store.get(seenKey(id, d.season))) { setShow(d); return; }
        // Reveal already watched: a team knocked out later in the playoffs gets its recap now.
        if (d.recap && !store.get(recapKey(id, d.season)) && !QUIET.test(window.location.pathname)) { openRecap(id, d.season); return; }
      }
      // The season just ended and the league isn't ready yet (bracket seeding, race numbers adding up):
      // look again shortly, so the reveal starts within a minute of midnight.
      if (pending && !stop) retry = window.setTimeout(() => setTick((t) => t + 1), RETRY_MS);
    })();
    return () => { stop = true; window.clearTimeout(retry); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, ids, show, tick]);

  if (!show || (QUIET.test(path) && !show.preview)) return null;
  const close = () => {
    const [leagueId] = show.key.split(":");
    if (!show.preview) store.set(seenKey(leagueId!, show.season), "1");
    setShow(null);
    // Teams that are out go straight on to their season recap (once; it can be rewatched any time).
    if (show.recap && !show.preview && !store.get(recapKey(leagueId!, show.season))) openRecap(leagueId!, show.season);
  };
  const recap = show.recap ? () => { const [leagueId] = show.key.split(":"); store.set(seenKey(leagueId!, show.season), "1"); setShow(null); openRecap(leagueId!, show.season); } : null;
  return (
    <Quiet onFail={close}>
      <Suspense fallback={null}><SeasonReveal data={show} onDone={close} onRecap={recap} /></Suspense>
    </Quiet>
  );
}
