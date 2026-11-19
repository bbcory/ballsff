/**
 * Dynasty startup mock for basketball, hockey and baseball. Same mock room and AI
 * managers as football; the board is the sport's dynasty rankings and the lineup is
 * a league of that sport you belong to (or the sport's default lineup).
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { ClockPicker, RoundsStepper } from "@/components/league/clock-picker";
import { LoadingLine } from "@/components/loading";
import { useActiveLeague } from "@/lib/active-league";
import { getDailyMockBoard, type DailyMockSport } from "@/lib/mock-board.functions";
import { newMockSession, type MockSpeed } from "@/lib/mock-session";
import { newMockId, saveMock } from "@/lib/mock-store";
import { cn } from "@/lib/utils";

export const DAILY_MOCK_SPORTS: { key: DailyMockSport; label: string }[] = [
  { key: "nba", label: "Basketball" },
  { key: "nhl", label: "Hockey" },
  { key: "mlb", label: "Baseball" },
];

const chip = (on: boolean) =>
  cn("h-9 shrink-0 rounded-full border px-3 text-xs font-semibold", on ? "border-dynasty bg-dynasty/15 text-dynasty" : "border-border bg-surface-2 text-muted-foreground");

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
      <span className="min-w-0 flex-1 basis-32">
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
      </span>
      <span className="max-w-full shrink-0">{children}</span>
    </div>
  );
}

export function DailyMockForm({ sport }: { sport: DailyMockSport }) {
  const navigate = useNavigate();
  const { leagues, activeLeagueId } = useActiveLeague();
  const mine = useMemo(() => leagues.filter((l) => l.sport === sport), [leagues, sport]);
  const defaultSource = mine.find((l) => l.id === activeLeagueId && l.isDynasty)?.id ?? mine.find((l) => l.isDynasty)?.id ?? mine[0]?.id ?? "custom";
  const [source, setSource] = useState<string | null>(null);
  const src = source ?? defaultSource;
  const leagueId = src === "custom" ? null : src;
  const [teams, setTeams] = useState(12);
  const [rounds, setRounds] = useState<number | null>(null);
  const [mySlot, setMySlot] = useState<number | null>(null);
  const [clock, setClock] = useState(0);
  const [speed, setSpeed] = useState<MockSpeed>("fast");
  const [starting, setStarting] = useState(false);
  useEffect(() => { setSource(null); setRounds(null); setMySlot(null); }, [sport]);
  useEffect(() => { setRounds(null); setMySlot(null); }, [leagueId]);

  const q = useQuery({
    queryKey: ["daily-mock-board", sport, leagueId ?? ""],
    queryFn: () => getDailyMockBoard({ data: { sport, leagueId } }),
    staleTime: 5 * 60_000,
  });
  const league = q.data?.league ?? null;
  const teamCount = league && league.teamCount >= 2 ? league.teamCount : teams;
  const minRounds = q.data ? q.data.slots.filter((s) => s.slot !== "IR" && s.slot !== "IL").reduce((n, s) => n + s.count, 0) : 10;
  const roundCount = Math.max(minRounds, rounds ?? minRounds);
  const myDefault = league?.myTeamId ? Math.max(1, league.teams.findIndex((t) => t.id === league.myTeamId) + 1) : 1;
  const slot = Math.min(teamCount, mySlot ?? myDefault);
  const label = DAILY_MOCK_SPORTS.find((s) => s.key === sport)?.label ?? "";
  const lineup = q.data ? q.data.slots.filter((s) => s.slot !== "IR" && s.slot !== "IL" && s.count > 0).map((s) => (s.count > 1 ? `${s.count} ${s.slot}` : s.slot)).join(", ") : "";

  const start = () => {
    if (!q.data) return;
    setStarting(true);
    try {
      const session = newMockSession({
        id: newMockId(),
        mode: "dynasty",
        title: league ? league.name : `${teamCount}-team ${label.toLowerCase()} dynasty`,
        leagueId: league?.id ?? null,
        teamCount,
        rounds: roundCount,
        slots: q.data.slots,
        mySlot: slot,
        secondsPerPick: clock,
        speed,
        superflex: false,
        sameAsDraftRoom: false,
        board: q.data.board,
        ...(league && league.teams.length === teamCount ? { leagueTeams: league.teams } : {}),
        now: new Date().toISOString(),
        sport,
        eligibility: q.data.eligibility,
        ages: q.data.ages,
      });
      saveMock(session);
      void navigate({ to: "/mock-room", search: { id: session.id } });
    } catch (e) {
      toast.error((e as Error).message || "Couldn't start the mock.");
      setStarting(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {mine.map((l) => (
          <button key={l.id} type="button" className={chip(src === l.id)} onClick={() => setSource(l.id)}>{l.isDynasty ? "👑 " : ""}{l.name}</button>
        ))}
        <button type="button" className={chip(src === "custom")} onClick={() => setSource("custom")}>Custom</button>
      </div>
      {q.isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading the board…</LoadingLine>}
      {q.error && <p className="text-sm text-destructive">{(q.error as Error).message}</p>}
      {q.data && (
        <p className="rounded-lg bg-surface-2/70 px-3 py-2 text-[11px] text-muted-foreground">
          {label} dynasty rankings{league ? ` with ${league.name}'s lineup` : " with the standard lineup"} · {q.data.board.length} players. Lineup: {lineup}.
        </p>
      )}
      {q.data && q.data.board.length === 0 && <p className="text-sm text-muted-foreground">{label} dynasty rankings aren't ready yet. Try again once the player feed has run.</p>}
      {!league && (
        <Row label="Teams">
          <div className="flex flex-wrap gap-1.5">{[8, 10, 12, 14].map((n) => <button key={n} type="button" className={chip(teams === n)} onClick={() => setTeams(n)}>{n}</button>)}</div>
        </Row>
      )}
      <Row label="Rounds" hint={`At least ${minRounds}: one per starter and bench spot.`}>
        <RoundsStepper min={minRounds} max={40} value={roundCount} onChange={setRounds} />
      </Row>
      <div className="space-y-1.5">
        <p className="text-sm">Your pick</p>
        <div className="grid grid-cols-6 gap-1.5">
          {Array.from({ length: teamCount }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" className={cn(chip(slot === n), "px-0")} onClick={() => setMySlot(n)}>{n}</button>
          ))}
        </div>
        {league?.myTeamId && <p className="text-[11px] text-muted-foreground">Starts on your team's spot in {league.name}'s draft order.</p>}
      </div>
      <div className="space-y-1.5">
        <Row label="Your pick clock">
          <div className="flex gap-1.5">
            <button type="button" className={chip(clock === 0)} onClick={() => setClock(0)}>No clock</button>
            <button type="button" className={chip(clock > 0)} onClick={() => setClock((c) => c || 90)}>Timed</button>
          </div>
        </Row>
        {clock > 0 && <ClockPicker value={clock} presets={[30, 60, 90, 120, 180, 300, 600]} max={3600} onChange={setClock} />}
      </div>
      <Row label="AI pick speed">
        <div className="flex gap-1.5">
          {(["normal", "fast", "instant"] as MockSpeed[]).map((s) => <button key={s} type="button" className={chip(speed === s)} onClick={() => setSpeed(s)}>{s === "normal" ? "Normal" : s === "fast" ? "Fast" : "Instant"}</button>)}
        </div>
      </Row>
      <p className="text-[11px] text-muted-foreground">
        AI managers each draft one way: win now (proven players in their prime), balanced (by the board) or youth movement ({q.data ? `${q.data.ages.young} and under` : "young players"}). They fill every lineup spot your league starts.
      </p>
      <button type="button" disabled={!q.data || q.data.board.length === 0 || starting} onClick={start} className="h-12 w-full rounded-xl bg-dynasty text-sm font-black uppercase tracking-wide text-background disabled:opacity-50">
        {starting ? "Opening the room…" : `Start mock · ${teamCount} teams · ${roundCount} rounds`}
      </button>
    </>
  );
}
