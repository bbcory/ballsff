/**
 * Cards → Home (Cards 3.0 section preview). What's waiting for you today in one
 * screen: the free pack, a live Moment drop, your Showcase, and the things that
 * need you (trade offers, your rank). Reads the same queries the other Cards
 * screens use; it adds no data of its own.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ChevronRight, Gem, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import type { PackArtSpec } from "@/lib/card-art";
import { tierIndex } from "@/lib/cards";
import { dropsQuery, myLockerQuery } from "@/lib/cards-queries";
import { tradeBadgeQuery } from "@/lib/card-trades-queries";
import { packBadgeQuery } from "@/lib/packs-queries";
import { PlayerCardArt, specFromCard, specFromMoment, useReducedMotion } from "./card-art-view";
import { PackArt } from "./set-card-art";
import { LaunchClaimBanner } from "@/components/launch/launch-popup";
import { binderRankingsQuery } from "./binder-rankings";
import { favoriteIdentities } from "@/lib/team-identity";
import { useActiveLeague } from "@/lib/active-league";
import { startLanesQuery } from "@/lib/start-home.functions";
import { laneIsLive, sortLanes } from "@/lib/start-home";
import type { LaptopInfo } from "./room/room-textures";
import { myPointsQuery } from "@/components/points-pill";
import { AUTO_OPEN_KEY, openCardsIntro } from "./cards-intro";
import { cardRoomTestOn } from "@/lib/cards3";
import { LAB_SETS, labSpec } from "./look-extras";
import { CardRoomLazy, roomSupported } from "./room/room-lazy";
import type { RoomData, Station } from "./room/room-hub";
import type { RoomAction } from "./room/room-view";

const ROOM_KEY = "bb-cards-room";
type CardView = "packs" | "locker" | "drops" | "rankings" | "binder" | "trades";
const STATION_VIEW: Record<Exclude<Station, "laptop" | "teams">, CardView> = { table: "packs", case: "locker", shelf: "packs", moments: "drops", tv: "rankings", binder: "binder" };

/** The room fills the screen from where it starts down to the tab bar. */
function RoomFrame({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(520);
  useEffect(() => {
    const fit = () => { const el = ref.current; if (!el) return; const top = el.getBoundingClientRect().top + window.scrollY; const safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-bottom")) || 0; setH(Math.max(420, Math.round(window.innerHeight - top - 60 - safe - 6))); };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return <div ref={ref} className="relative overflow-hidden bg-[#07080c]" style={{ height: h }} data-no-pull data-no-tab-swipe>{children}</div>;
}

export function CardsHome() {
  const { user, profile, isSiteAdmin } = useAuth();
  const on = Boolean(user);
  const badge = useQuery({ ...packBadgeQuery(), enabled: on });
  const locker = useQuery({ ...myLockerQuery(), enabled: on });
  const trades = useQuery({ ...tradeBadgeQuery(), enabled: on });
  const drops = useQuery(dropsQuery());
  const ranks = useQuery({ ...binderRankingsQuery(), enabled: on });
  const points = useQuery({ ...myPointsQuery(), enabled: on });
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { switchLeague } = useActiveLeague();
  // The Card Room is a site-admin test (Look Lab → "Card Room (testing)"); everyone else gets this screen.
  const [roomTest, setRoomTest] = useState(false);
  const [mode, setMode] = useState<"room" | "list" | null>(null);
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(ROOM_KEY); } catch { saved = null; }
    const testing = isSiteAdmin && cardRoomTestOn() && roomSupported();
    setRoomTest(testing);
    setMode(testing && saved !== "list" ? "room" : "list");
  }, [isSiteAdmin]);
  const pickMode = (m: "room" | "list") => { setMode(m); try { localStorage.setItem(ROOM_KEY, m); } catch { /* ok */ } };
  const ready0 = Boolean(badge.data) && Boolean(locker.data) && Boolean(drops.data);
  // The laptop on the desk: your closest fantasy matchup, or live scores when you're in no league.
  const lanes = useQuery(startLanesQuery(on && mode === "room"));
  const topLane = useMemo(() => sortLanes(lanes.data?.lanes ?? [])[0] ?? null, [lanes.data]);
  const laptop = useMemo<LaptopInfo>(() => {
    const l = topLane;
    if (l) return { kind: "team", league: l.leagueName, week: l.week, mine: { name: l.mine.name, score: l.mine.actual }, them: { name: l.them.name, score: l.them.actual }, chance: l.chance, live: laneIsLive(l), top: l.top ? `${l.top.name} ${l.top.points.toFixed(1)}` : null };
    const games = [...(lanes.data?.live ?? []), ...(lanes.data?.upNext ?? [])].slice(0, 4);
    return { kind: "scores", games: games.map((g) => ({ away: g.away, home: g.home, awayScore: g.awayScore, homeScore: g.homeScore, detail: g.detail || g.status })) };
  }, [topLane, lanes.data]);
  const roomData = useMemo<RoomData | null>(() => {
    const set = badge.data?.set;
    if (!set || !ready0) return null;
    const cards = locker.data?.cards ?? [];
    const pinned = (locker.data?.settings.showcase ?? []).map((id) => cards.find((c) => c.id === id)).filter((c): c is (typeof cards)[number] => Boolean(c));
    const best = (pinned.length ? pinned : [...cards].sort((a, b) => tierIndex(b.tier) - tierIndex(a.tier) || b.xp - a.xp)).slice(0, 3);
    const live = drops.data?.live ?? [], past = drops.data?.past ?? [];
    const idx = Math.max(0, LAB_SETS.findIndex((x) => x.design === set.design));
    const myRank = (ranks.data?.ranks ?? []).find((r) => r.userId === user?.id) ?? null;
    return {
      set: { design: set.design, name: set.name, number: set.number, color: set.color },
      shelf: LAB_SETS.map((x) => ({ ...x })),
      packReady: Boolean(badge.data?.ready),
      trades: trades.data?.incoming ?? 0,
      liveDrops: live.length,
      showcase: best.map((c) => specFromCard(c)),
      moments: [...live.map((d) => ({ spec: specFromMoment(d, null), live: true })), ...past.map((d) => ({ spec: specFromMoment(d, null), live: false }))].slice(0, 3),
      rankings: (ranks.data?.ranks ?? []).slice(0, 5).map((r) => ({ rank: r.rank, name: r.displayName || r.username, value: r.value })),
      me: {
        name: profile?.display_name || profile?.username || "You",
        level: points.data?.level.level ?? 1,
        points: points.data?.balance ?? 0,
        streak: points.data?.streak ?? 0,
        rank: myRank?.rank ?? null,
        binderValue: myRank?.value ?? null,
        cards: cards.length,
      },
      teams: favoriteIdentities(profile?.favorite_teams, profile?.favorite_nfl_team),
      binder: { specs: Array.from({ length: 9 }, (_, i) => ({ ...labSpec(idx, i, "base"), setName: set.name, setNumber: set.number, setColor: set.color, design: set.design })), owned: [true, true, false, true, true, true, false, true, true] },
      laptop,
    };
  }, [ready0, points.data, ranks.data, profile, laptop]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) {
    return (
      <div className="rounded-2xl border border-border bg-surface-2 p-5 text-center">
        <p className="font-display text-2xl uppercase">Collect players</p>
        <p className="mt-1 text-sm text-muted-foreground">A free pack every day. Cards level up from real games.</p>
        <Button asChild className="mt-3"><Link to="/login">Sign in</Link></Button>
      </div>
    );
  }

  if (mode === null) return <div className="min-h-[60vh]" />;
  if (mode === "room") {
    const incoming0 = trades.data?.incoming ?? 0;
    const live0 = drops.data?.live.length ?? 0;
    const free = Boolean(badge.data?.ready);
    const go = (v: CardView) => void navigate({ to: "/cards", search: { view: v, u: undefined } });
    const action = (s: Station): RoomAction => {
      const openTeam = () => { if (topLane) { switchLeague(topLane.leagueId); void navigate({ to: "/matchups" }); } else void navigate({ to: "/live", search: { sport: "nfl", tab: "scores", date: undefined } }); };
      const teamLabel = topLane ? "Open my matchup" : "Live scores";
      if (s === "laptop") return { sub: topLane ? `${topLane.leagueName} · Week ${topLane.week}: ${topLane.mine.actual.toFixed(1)} – ${topLane.them.actual.toFixed(1)}` : "No fantasy team yet, so it's on live scores.", primary: teamLabel, onPrimary: openTeam, extra: [{ label: "How cards work", onClick: openCardsIntro }] };
      if (s === "teams") return { sub: profile?.favorite_teams && Object.keys(profile.favorite_teams).length ? "Your teams decorate the room: posters, pennants, jerseys." : "Pick your favorite teams and the room puts them on the walls.", primary: "Pick your teams", onPrimary: () => void navigate({ to: "/profile-sports" }) };
      const v = STATION_VIEW[s];
      switch (s) {
        case "table": return { sub: free ? "Today's free pack is on the table." : "Today's free pack is opened. More in the store.", primary: free ? "Rip today's pack" : "Go to packs", onPrimary: () => { if (free) { try { sessionStorage.setItem(AUTO_OPEN_KEY, "1"); } catch { /* private mode */ } } go(v); } };
        case "case": return { sub: "Your best Player Cards, on display.", primary: "Open your collection", onPrimary: () => go(v) };
        case "shelf": return { sub: "Packs and boxes from the store.", primary: "Shop packs & boxes", onPrimary: () => go(v) };
        case "moments": return { sub: live0 ? `${live0} Moment${live0 === 1 ? " is" : "s are"} open to claim.` : "The latest Moment drops, framed.", primary: live0 ? "Claim the live Moment" : "See Moment drops", onPrimary: () => go(v) };
        case "tv": return { sub: "The best binders in the app, live.", primary: "Full rankings", onPrimary: () => go(v) };
        case "binder": return { sub: incoming0 ? `Your binder, and ${incoming0} trade offer${incoming0 === 1 ? "" : "s"} in the mailbox.` : "Your binder and your trades.", primary: "Open your binder", onPrimary: () => go(v), extra: [{ label: incoming0 ? `Trades · ${incoming0} waiting` : "Trades", onClick: () => go("trades") }, { label: topLane ? "My fantasy team" : "Live scores", onClick: openTeam }] };
      }
    };
    return (
      <div className="-mx-3 [html[data-design=premium]_&]:-mx-4">
        <div className="mb-2 flex items-start justify-between gap-2 px-3">
          <div className="min-w-0 flex-1"><LaunchClaimBanner /></div>
          <button type="button" onClick={() => pickMode("list")} className="h-8 shrink-0 rounded-full border border-border bg-surface-2/80 px-3 text-[11px] font-bold uppercase tracking-wide">List view</button>
        </div>
        <RoomFrame>
          {roomData ? <CardRoomLazy data={roomData} action={action} reduced={reduced} roomKey={`${user.id}:${badge.data?.set?.design ?? ""}:${badge.data?.set?.number ?? 0}`} onFail={() => pickMode("list")} /> : <div className="absolute inset-0 flex items-center justify-center"><span className="bb-pulse text-[12px] font-bold uppercase tracking-[0.25em] text-white/60">Walking in…</span></div>}
        </RoomFrame>
      </div>
    );
  }

  const set = badge.data?.set ?? null;
  const ready = Boolean(badge.data?.ready);
  const pack: PackArtSpec | null = set ? { design: set.design, setName: set.name, setNumber: set.number, setColor: set.color, tagline: set.tagline, sport: "nfl", kind: "nfl_off" } : null;
  const live = drops.data?.live ?? [];
  const cards = locker.data?.cards ?? [];
  const pinned = (locker.data?.settings.showcase ?? []).map((id) => cards.find((c) => c.id === id)).filter((c): c is (typeof cards)[number] => Boolean(c));
  const shelf = (pinned.length ? pinned : [...cards].sort((a, b) => tierIndex(b.tier) - tierIndex(a.tier) || b.xp - a.xp)).slice(0, 3);
  const incoming = trades.data?.incoming ?? 0;
  const color = set?.color ?? "var(--primary)";

  return (
    <div className="space-y-3">
      {mode === "list" && roomTest && (
        <button type="button" onClick={() => pickMode("room")} className="flex w-full items-center justify-between rounded-2xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-left">
          <span><span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Admin test</span><span className="block font-display text-xl uppercase leading-none">Walk into the Card Room</span></span>
          <ChevronRight className="h-4 w-4 text-primary" />
        </button>
      )}
      <LaunchClaimBanner />
      {/* Today's pack, on the table. */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-surface-1">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(70% 80% at 50% 0%, color-mix(in oklab, ${color} 26%, transparent), transparent 70%)` }} />
        <div className="relative flex items-center gap-3 p-3">
          <div className="w-[104px] shrink-0 -rotate-6">
            {pack ? <PackArt spec={pack} width={104} interactive={false} /> : <div className="aspect-[10/16] w-full rounded-lg bg-surface-2" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color }}>{set ? `Set ${String(set.number).padStart(2, "0")} · ${set.name}` : "Packs"}</p>
            <p className="font-display text-3xl uppercase leading-none">{set ? (ready ? "Free pack ready" : "Free pack opened") : "No set is live"}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">{set ? (ready ? "Three Set Cards and a Multiplier, on the house." : "Come back tomorrow for the next one. More packs are in the store.") : "Packs return with the next set."}</p>
            <Button asChild className="mt-2.5 w-full"><Link to="/cards" search={{ view: "packs", u: undefined }} onClick={() => { if (ready) { try { sessionStorage.setItem(AUTO_OPEN_KEY, "1"); } catch { /* private mode */ } } }}>{ready ? "Rip today's pack" : "Go to packs"}</Link></Button>
          </div>
        </div>
      </section>

      {live.length > 0 && (
        <Link to="/cards" search={{ view: "drops", u: undefined }} className="flex items-center gap-3 rounded-2xl border border-primary/50 bg-primary/10 p-3">
          <Gem className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Moment drop · live</span>
            <span className="block font-display text-xl uppercase leading-none">{live.length === 1 ? "A Moment is open to claim" : `${live.length} Moments are open to claim`}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      )}

      <section className="rounded-2xl border border-border bg-surface-1 p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{pinned.length ? "Your Showcase" : "Your best cards"}</h2>
          <Link to="/cards" search={{ view: "locker", u: undefined }} className="flex items-center text-[11px] font-semibold uppercase tracking-wide text-primary">Collection <ChevronRight className="h-3.5 w-3.5" /></Link>
        </div>
        {shelf.length ? (
          <div className="mt-2 grid grid-cols-3 gap-2.5">
            {shelf.map((c) => (
              <Link key={c.id} to="/cards" search={{ view: "locker", u: undefined }} className="block">
                <PlayerCardArt spec={specFromCard(c)} width={120} interactive={false} />
                <p className="mt-1 truncate text-center text-[11px] font-semibold">{c.name}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-2 rounded-xl bg-surface-2 p-3 text-center">
            <p className="text-sm text-muted-foreground">No Player Cards yet. Your first one is free.</p>
            <Button asChild variant="secondary" className="mt-2"><Link to="/cards" search={{ view: "players", u: undefined }}>Pick a player</Link></Button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Link to="/cards" search={{ view: "trades", u: undefined }} className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface-1 p-3">
          <ArrowLeftRight className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block font-display text-xl uppercase leading-none">{incoming > 0 ? `${incoming} offer${incoming === 1 ? "" : "s"}` : "Trades"}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{incoming > 0 ? "Waiting on you" : "Trade Set Cards and Moments"}</span>
          </span>
        </Link>
        <Link to="/cards" search={{ view: "rankings", u: undefined }} className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface-1 p-3">
          <Trophy className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block font-display text-xl uppercase leading-none">Rankings</span>
            <span className="block truncate text-[11px] text-muted-foreground">Best binders in the app</span>
          </span>
        </Link>
      </div>
    </div>
  );
}
