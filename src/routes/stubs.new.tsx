import { useEffect, useMemo, useState } from "react";
import { useKept } from "@/lib/typed";
import { useAuth } from "@/lib/auth";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, MapPin, PencilLine, Search } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { SPORTS, easternDayKey, isEventSport, isSportKey } from "@/lib/sports-config";
import { EVENT_COMPETITIONS } from "@/lib/event-sports-types";
import { DEFAULT_SOCCER_COMPETITION, SOCCER_COMPETITIONS } from "@/lib/soccer-competitions";
import { CFB_DIVISIONS } from "@/lib/college-divisions";
import { createStub, findStubGames } from "@/lib/stubs.functions";
import type { StubSide } from "@/lib/stubs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SportGlyph } from "@/components/live/sport-glyph";
import { StageChip, stageOptions, StubsShell, TeamMark, stubsQuery } from "@/components/stubs/stubs-ui";
import { sportPrefsQuery } from "@/lib/sports-scores-queries";
import { MatchupFinder } from "@/components/stubs/matchup-finder";

export const Route = createFileRoute("/stubs/new")({
  // `sport`/`date`/`game` arrive from a game page's "Were you there?" link and pre-select that game.
  validateSearch: (s: Record<string, unknown>): { here?: "1" | undefined; sport?: string | undefined; date?: string | undefined; game?: string | undefined; competition?: string | undefined } => ({
    ...(s["here"] === "1" ? { here: "1" as const } : {}),
    ...(isSportKey(s["sport"]) ? { sport: s["sport"] as string } : {}),
    ...(typeof s["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s["date"]) ? { date: s["date"] } : {}),
    ...(typeof s["game"] === "string" && /^[\w-]{1,40}$/.test(s["game"]) ? { game: s["game"] } : {}),
    ...(typeof s["competition"] === "string" && s["competition"].length <= 40 ? { competition: s["competition"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: `Log a Game — Stubs | ${APP_NAME}` },
      { name: "description", content: "Add a game you attended to your Stubs log." },
      { property: "og:title", content: `Log a Game | ${APP_NAME}` },
      { property: "og:description", content: "Pick the game, say who you were there for, save it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LogGame,
});

type Found = Awaited<ReturnType<typeof findStubGames>>["games"][number];

const BLANK = { m: { away: "", home: "", venue: "", awayScore: "", homeScore: "", stage: "" }, side: "neutral" as StubSide, seat: "", note: "" };

function LogGame() {
  const { here, sport: presetSport, date: presetDate, game: presetGame, competition: presetCompetition } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  // What's typed is kept on this phone until the stub is saved. Where you were (sport, date, how you're finding it) too, unless a link or a check-in set it.
  const linked = Boolean(here || presetSport || presetDate || presetGame);
  const blankAt = { sport: presetSport ?? "nfl", date: presetDate ?? (here ? easternDayKey() : ""), mode: (here || presetGame || (presetSport && isEventSport(presetSport)) ? "date" : "matchup") as "matchup" | "date" | "manual", manual: false };
  const [at, setAt] = useKept(user?.id, linked ? null : "stub-at", blankAt);
  const { sport, date, mode, manual } = at;
  const setSport = (sport: string) => setAt((a) => ({ ...a, sport }));
  const setDate = (date: string) => setAt((a) => ({ ...a, date }));
  const setMode = (mode: "matchup" | "date" | "manual") => setAt((a) => ({ ...a, mode }));
  const setManual = (manual: boolean) => setAt((a) => ({ ...a, manual }));
  const [typed, setTyped] = useKept(user?.id, linked ? `stub:${[presetSport, presetDate, presetGame, here && easternDayKey()].filter(Boolean).join(":")}` : "stub", BLANK); // (A game opened from a link has a box of its own.)
  const { m, side, seat, note } = typed;
  const setM = (m: typeof BLANK.m) => setTyped((t) => ({ ...t, m }));
  const setSide = (side: StubSide) => setTyped((t) => ({ ...t, side }));
  const setSeat = (seat: string) => setTyped((t) => ({ ...t, seat }));
  const setNote = (note: string) => setTyped((t) => ({ ...t, note }));
  const [competition, setCompetition] = useState(presetSport === "soccer" && presetCompetition ? presetCompetition : DEFAULT_SOCCER_COMPETITION);
  const [division, setDivision] = useState(presetSport === "ncaaf" ? presetCompetition ?? "" : "");
  const [series, setSeries] = useState(presetSport && isEventSport(presetSport) ? presetCompetition ?? "" : "");
  const [picked, setPicked] = useState<Found | null>(null);
  const [teamFilter, setTeamFilter] = useState("");
  const [saving, setSaving] = useState(false);

  const prefs = useQuery({ ...sportPrefsQuery });
  const mine = useQuery(stubsQuery());
  // Check-ins start on the sport you log most, when you haven't picked one.
  const [sportTouched, setSportTouched] = useState(Boolean(presetSport));
  useEffect(() => {
    if (!here || sportTouched) return;
    const counts = new Map<string, number>();
    for (const st of mine.data?.stubs ?? []) counts.set(st.sport, (counts.get(st.sport) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (top && isSportKey(top) && top !== sport) setSport(top);
  }, [here, sportTouched, mine.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const eventSport = isEventSport(sport);
  const scope = sport === "soccer" ? competition : sport === "ncaaf" ? division : eventSport ? series : "";
  const canSearch = isSportKey(sport) && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const games = useQuery({
    queryKey: ["stub-find", sport, scope, date],
    queryFn: () => findStubGames({ data: { sport, date, competition: scope } }),
    enabled: canSearch && mode === "date",
    staleTime: 5 * 60_000,
  });
  // Coming from a game page: pick that game as soon as the day's list arrives (once).
  const [presetUsed, setPresetUsed] = useState(false);
  useEffect(() => {
    if (!presetGame || presetUsed) return;
    const hit = (games.data?.games ?? []).find((g) => g.externalId === presetGame);
    if (hit) {
      setPicked(hit);
      setPresetUsed(true);
    }
  }, [presetGame, presetUsed, games.data]);
  const list = useMemo(() => {
    const q = teamFilter.trim().toLowerCase();
    const all = games.data?.games ?? [];
    const shown = q ? all.filter((g) => `${g.home.name} ${g.away.name} ${g.home.code} ${g.away.code}`.toLowerCase().includes(q)) : all;
    // Check-ins: live games first, then your favorite teams, then upcoming.
    const favs = new Set(((prefs.data?.favorites?.[sport] ?? []) as string[]));
    const rank = (g: (typeof shown)[number]) => (g.status === "in" ? 0 : 2) + (favs.has(g.home.code) || favs.has(g.away.code) ? 0 : 1) + (g.status === "post" ? 2 : 0);
    return here ? [...shown].sort((a, b) => rank(a) - rank(b)) : shown;
  }, [games.data, teamFilter, here, prefs.data, sport]);
  const suggested = here && !teamFilter && list[0] && list[0].status !== "post" ? list[0].externalId : null;

  const chooseSport = (k: string) => {
    setSportTouched(true);
    setSport(k);
    setPicked(null);
    setManual(k === "other" || mode === "manual");
    // Races, tournaments and Grands Prix are found by date (no team matchups).
    if (isEventSport(k) && mode === "matchup") setMode("date");
  };

  const ready = picked ? true : manual && m.home.trim() && m.away.trim() && date;

  const homeName = picked?.home.name ?? m.home.trim();
  const awayName = picked?.away.name ?? m.away.trim();

  const save = async () => {
    if (!ready || saving) return;
    setSaving(true);
    try {
      const num = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.min(999, Number.parseInt(v, 10) || 0)));
      const payload = picked
        ? {
            sport, competition: picked.competition, game_id: picked.externalId,
            home_team: picked.home.name, away_team: picked.away.name,
            home_code: picked.home.code, away_code: picked.away.code,
            home_logo: picked.home.logo, away_logo: picked.away.logo,
            home_color: picked.home.color, away_color: picked.away.color,
            home_score: picked.status === "pre" ? null : picked.home.score,
            away_score: picked.status === "pre" ? null : picked.away.score,
            status: picked.status, game_date: picked.gameDate || date, venue: picked.venue,
            leaders: picked.leaders.slice(0, 6),
            stage: picked.stage ?? "",
          }
        : {
            sport, competition: "", game_id: null,
            home_team: m.home.trim(), away_team: m.away.trim(),
            home_score: num(m.homeScore), away_score: num(m.awayScore),
            status: num(m.homeScore) != null && num(m.awayScore) != null ? "post" : "pre",
            game_date: date, venue: m.venue.trim(), stage: m.stage,
          };
      const res = await createStub({ data: { ...payload, side, seat: seat.trim() || null, note: note.trim() || null } });
      setTyped(BLANK);
      setAt(blankAt);
      await qc.invalidateQueries({ queryKey: ["stubs"] });
      const capNote: Record<string, string> = {
        daily_cap: "Coins are limited to one game a day.",
        weekly_cap: "You've hit this week's coin limit.",
        repeat: "This game already paid out coins.",
        old: "Older games don't earn coins.",
      };
      toast.success(
        res.coins > 0 ? `Stub saved · +${res.coins} coins` : "Stub saved",
        res.coins > 0 ? (res.badges.length ? { description: "New badge unlocked!" } : undefined) : capNote[res.rewardReason] ? { description: capNote[res.rewardReason] } : undefined,
      );
      void navigate({ to: "/stubs/$id", params: { id: res.id }, replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save that game.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <StubsShell title={here ? "I'm here now" : "Log a game"} subtitle="Add it to your stubs" back>
      {!here && (
        <div className="mb-3 flex gap-1.5">
          {[["Today", 0], ["Yesterday", -1]].map(([label, off]) => {
            const key = easternDayKey(new Date(), Number(off));
            return (
              <button key={String(label)} type="button" onClick={() => { setMode("date"); setManual(false); setDate(key); setPicked(null); }}
                className={`h-8 rounded-full border px-3 text-[11px] font-semibold ${mode === "date" && date === key ? "border-primary bg-primary/12 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}>
                {label}'s games
              </button>
            );
          })}
        </div>
      )}
      {here && (
        <p className="mb-3 rounded-lg border border-primary/30 bg-primary/8 px-3 py-2 text-[12px] text-muted-foreground">
          <span className="font-semibold text-foreground">Quick check-in.</span> Today's games are listed with live games and your favorite teams first. Tap yours, then save. Checking in on game day earns the I'm Here badge.
        </p>
      )}
      <Step n={1} title="Sport">
        <div className="grid grid-cols-5 gap-1.5">
          {[...SPORTS.map((s) => ({ key: s.key as string, label: s.label as string })), { key: "other", label: "Other" }].map((s) => (
            <button key={s.key} type="button" onClick={() => chooseSport(s.key)}
              className={`flex h-14 flex-col items-center justify-center gap-1 rounded-lg border text-[9px] font-bold uppercase ${sport === s.key ? "border-primary bg-primary/12 text-primary" : "border-border bg-surface-2/70 text-muted-foreground"}`}>
              {isSportKey(s.key) ? <SportGlyph sport={s.key} className="h-5 w-5" /> : <PencilLine className="h-4 w-4" />}
              {s.label}
            </button>
          ))}
        </div>
        {sport === "ncaaf" && (
          <select value={division} onChange={(e) => { setDivision(e.target.value); setPicked(null); }}
            className="mt-2 h-10 w-full rounded-md border border-border bg-surface-2 px-2 text-sm">
            {CFB_DIVISIONS.map((d) => <option key={d.id} value={d.id}>{d.label} · {d.long}</option>)}
          </select>
        )}
        {isEventSport(sport) && EVENT_COMPETITIONS[sport as "nascar"].length > 1 && (
          <select value={series} onChange={(e) => { setSeries(e.target.value); setPicked(null); }}
            className="mt-2 h-10 w-full rounded-md border border-border bg-surface-2 px-2 text-sm">
            {EVENT_COMPETITIONS[sport as "nascar"].map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        )}
        {sport === "soccer" && (
          <select value={competition} onChange={(e) => { setCompetition(e.target.value); setPicked(null); }}
            className="mt-2 h-10 w-full rounded-md border border-border bg-surface-2 px-2 text-sm">
            {SOCCER_COMPETITIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        )}
      </Step>

      <Step n={2} title="Find it by">
        {sport !== "other" && (
          <div className={`mb-2 grid ${isEventSport(sport) ? "grid-cols-2" : "grid-cols-3"} gap-1 rounded-lg bg-surface-2/70 p-1`}>
            {(isEventSport(sport) ? (["date", "manual"] as const) : (["matchup", "date", "manual"] as const)).map((k) => (
              <button key={k} type="button" onClick={() => { setMode(k); setManual(k === "manual"); setPicked(null); }}
                className={`h-8 rounded-md text-[10px] font-bold uppercase ${mode === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                {k === "matchup" ? (sport === "ufc" ? "Fighters" : "Teams") : k === "date" ? "Date" : "Type it in"}
              </button>
            ))}
          </div>
        )}
        {(mode !== "matchup" || sport === "other") && (
          <Input type="date" value={date} max={easternDayKey(new Date(), 30)} min="1950-01-01" onChange={(e) => { setDate(e.target.value); setPicked(null); }} className="h-11" />
        )}
        {mode === "matchup" && sport !== "other" && (
          <p className="text-[10px] text-muted-foreground">Search {sport === "ufc" ? "a fighter and their opponent" : "the teams that played"} — every meeting since 2018 shows up, newest first.</p>
        )}
      </Step>

      <Step n={3} title="Game">
        {manual ? (
          <div className="grid gap-2">
            <div className="grid grid-cols-[1fr_4.5rem] gap-2"><Input placeholder="Away team" value={m.away} onChange={(e) => setM({ ...m, away: e.target.value })} maxLength={80} /><Input placeholder="Score" inputMode="numeric" value={m.awayScore} onChange={(e) => setM({ ...m, awayScore: e.target.value.replace(/\D/g, "") })} /></div>
            <div className="grid grid-cols-[1fr_4.5rem] gap-2"><Input placeholder="Home team" value={m.home} onChange={(e) => setM({ ...m, home: e.target.value })} maxLength={80} /><Input placeholder="Score" inputMode="numeric" value={m.homeScore} onChange={(e) => setM({ ...m, homeScore: e.target.value.replace(/\D/g, "") })} /></div>
            <Input placeholder="Stadium (optional)" value={m.venue} onChange={(e) => setM({ ...m, venue: e.target.value })} maxLength={160} />
            <div className="grid grid-cols-3 gap-1.5">
              {stageOptions(sport).map((o) => (
                <button key={o || "reg"} type="button" onClick={() => setM({ ...m, stage: o })}
                  className={`h-9 rounded-lg border text-[11px] font-bold ${m.stage === o ? "border-primary bg-primary/12 text-primary" : "border-border bg-surface-2/70 text-muted-foreground"}`}>
                  {o || (sport === "ufc" ? "Regular fight" : "Regular season")}
                </button>
              ))}
            </div>
          </div>
        ) : mode === "matchup" && isSportKey(sport) ? (
          <MatchupFinder sport={sport} competition={scope} picked={picked} onPick={setPicked} />
        ) : !canSearch ? (
          <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">Pick a date to see that day's games.</p>
        ) : games.isLoading ? (
          <div className="space-y-1.5">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-surface-2/60" />)}</div>
        ) : (
          <>
            {(games.data?.games.length ?? 0) > 4 && (
              <div className="relative mb-2"><Search className="absolute left-2.5 top-3 h-4 w-4 text-muted-foreground" /><Input placeholder="Filter by team" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} className="h-10 pl-8" /></div>
            )}
            {list.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                No games found that day.
                <button type="button" onClick={() => { setMode("manual"); setManual(true); }} className="ml-1 font-bold text-primary">Type it in</button>
              </div>
            ) : (
              <div className="max-h-80 space-y-1.5 overflow-y-auto">
                {list.map((g) => {
                  const on = picked?.externalId === g.externalId;
                  return (
                    <button key={g.externalId} type="button" onClick={() => setPicked(on ? null : g)}
                      className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left ${on ? "border-primary bg-primary/10" : "border-border bg-surface-2/60"}`}>
                      {eventSport ? <SportGlyph sport={sport as "nascar"} className="h-6 w-6 shrink-0 text-primary" /> : <TeamMark logo={g.away.logo} code={g.away.code} name={g.away.name} color={g.away.color} size={26} />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{eventSport ? g.home.name : <>{g.away.name} <span className="text-muted-foreground">@</span> {g.home.name}</>}</p>
                        {g.stage ? <StageChip stage={g.stage} className="mb-0.5" /> : null}
                        <p className="truncate text-[10px] text-muted-foreground">
                          {eventSport
                            ? [g.away.name, g.status === "in" ? "Live" : g.status === "post" ? (g.leaders[0] ? `${g.leaders[0].label}: ${g.leaders[0].player}` : "Final") : g.statusDetail].filter(Boolean).join(" · ")
                            : g.status === "pre" ? g.statusDetail : `${g.away.score}-${g.home.score} · ${g.status === "in" ? "Live" : "Final"}`}
                          {g.venue ? ` · ${g.venue.split(" · ")[0]}` : ""}
                        </p>
                      </div>
                      {eventSport ? null : <TeamMark logo={g.home.logo} code={g.home.code} name={g.home.name} color={g.home.color} size={26} />}
                      {!on && suggested === g.externalId && <span className="shrink-0 rounded bg-primary/15 px-1 text-[9px] font-bold uppercase text-primary">Likely</span>}
                      {on && <Check className="h-4 w-4 shrink-0 text-primary" />}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </Step>

      {!eventSport && <Step n={4} title="Who were you there for?">
        <div className="grid grid-cols-3 gap-1.5">
          {([["away", awayName || "Away"], ["home", homeName || "Home"], ["neutral", "Just there"]] as const).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setSide(k)}
              className={`h-12 truncate rounded-lg border px-2 text-xs font-bold ${side === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2/70 text-muted-foreground"}`}>
              {label}
            </button>
          ))}
        </div>
      </Step>}

      <Step n={eventSport ? 4 : 5} title="Extras (optional)">
        <div className="grid gap-2">
          <div className="relative"><MapPin className="absolute left-2.5 top-3 h-4 w-4 text-muted-foreground" /><Input placeholder="Seat — section / row / seat" value={seat} onChange={(e) => setSeat(e.target.value)} maxLength={80} className="h-10 pl-8" /></div>
          <textarea placeholder="A note about the day" value={note} onChange={(e) => setNote(e.target.value.slice(0, 280))} rows={3}
            className="w-full resize-none rounded-md border border-border bg-surface-2 p-2.5 text-sm outline-none focus:border-primary/60" />
          <p className="text-right text-[10px] text-muted-foreground">{note.length}/280</p>
        </div>
      </Step>

      <div className="sticky bottom-0 -mx-3 border-t border-border bg-background/95 px-3 pb-[max(0.75rem,var(--safe-bottom))] pt-3 backdrop-blur">
        <Button className="h-12 w-full text-sm" disabled={!ready || saving} onClick={() => void save()}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save stub"}
        </Button>
      </div>
    </StubsShell>
  );
}

function Step({ n, title, action, children }: { n: number; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-3 rounded-xl border border-border bg-surface-1 p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 font-display text-[11px] text-primary">{n}</span>
        <h2 className="flex-1 text-[11px] font-bold uppercase tracking-wider">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
