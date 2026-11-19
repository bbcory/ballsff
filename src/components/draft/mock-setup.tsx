/**
 * Mock draft setup + saved mocks. Used by /mock-draft (redraft first) and
 * /dynasty-mock (dynasty first). Starting a mock fetches the board, saves a
 * session on this device and opens the full-screen mock room.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { PLAYOFF_ROSTER } from "@/lib/playoff-league";
import { useQuery } from "@tanstack/react-query";
import { Play, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { ClockPicker, RoundsStepper } from "@/components/league/clock-picker";
import { LoadingLine } from "@/components/loading";
import { askConfirm } from "@/components/confirm-host";
import { useActiveLeague } from "@/lib/active-league";
import { minDraftRounds, type SlotDef } from "@/lib/league-settings";
import { getMockRoomBoard, type MockMode } from "@/lib/mock-board.functions";
import { isComplete, newMockSession, progressLabel, type MockSession, type MockSpeed } from "@/lib/mock-session";
import { deleteMock, listMocks, newMockId, saveMock } from "@/lib/mock-store";
import { cn } from "@/lib/utils";
import { DAILY_MOCK_SPORTS, DailyMockForm } from "./daily-mock-form";
import type { DailyMockSport } from "@/lib/mock-board.functions";

const chip = (on: boolean) =>
  cn("h-9 shrink-0 rounded-full border px-3 text-xs font-semibold", on ? "border-dynasty bg-dynasty/15 text-dynasty" : "border-border bg-surface-2 text-muted-foreground");

function customSlots(o: { superflex: boolean; bench: number; kdef: boolean; wr: number }): SlotDef[] {
  return [
    { slot: "QB", count: 1 },
    { slot: "RB", count: 2 },
    { slot: "WR", count: o.wr },
    { slot: "TE", count: 1 },
    { slot: "FLEX", count: o.wr === 2 ? 2 : 1 },
    ...(o.superflex ? [{ slot: "SUPERFLEX", count: 1 }] : []),
    ...(o.kdef ? [{ slot: "K", count: 1 }, { slot: "DEF", count: 1 }] : []),
    { slot: "BN", count: o.bench },
  ];
}

function timeAgo(iso: string | null) {
  if (!iso) return "unknown";
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return hrs < 48 ? `${hrs} hr${hrs === 1 ? "" : "s"} ago` : `${Math.round(hrs / 24)} days ago`;
}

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

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="border-b border-border bg-gradient-to-r from-dynasty/10 to-transparent px-4 py-3">
        <h2 className="font-display text-base font-black uppercase tracking-wide">{title}</h2>
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      <div className="space-y-3 px-4 py-3">{children}</div>
    </section>
  );
}

const PLAYOFF_SLOTS = [
  { slot: "QB", count: PLAYOFF_ROSTER.QB }, { slot: "RB", count: PLAYOFF_ROSTER.RB }, { slot: "WR", count: PLAYOFF_ROSTER.WR }, { slot: "TE", count: PLAYOFF_ROSTER.TE },
  { slot: "FLEX", count: PLAYOFF_ROSTER.FLEX }, { slot: "K", count: PLAYOFF_ROSTER.K }, { slot: "DEF", count: PLAYOFF_ROSTER.DEF }, { slot: "BN", count: PLAYOFF_ROSTER.BENCH },
];

export function MockSetup({ defaultMode }: { defaultMode: MockMode }) {
  const navigate = useNavigate();
  const { leagues, activeLeagueId } = useActiveLeague();
  const football = useMemo(() => leagues.filter((l) => (l.sport ?? "nfl") === "nfl"), [leagues]);

  // Saved mocks (device only, read after mount).
  const [saved, setSaved] = useState<MockSession[]>([]);
  useEffect(() => setSaved(listMocks()), []);

  const [mode, setMode] = useState<MockMode>(defaultMode);
  // Dynasty mocks also run for basketball, hockey and baseball (their own board and lineups).
  const activeSport = leagues.find((l) => l.id === activeLeagueId)?.sport ?? "nfl";
  const [sportPick, setSportPick] = useState<"nfl" | DailyMockSport | null>(null);
  const sport = sportPick ?? (DAILY_MOCK_SPORTS.some((s) => s.key === activeSport) && defaultMode === "dynasty" ? (activeSport as DailyMockSport) : "nfl");
  const dailySport = mode === "dynasty" && sport !== "nfl" ? sport : null;
  const defaultSource = useMemo(() => {
    const prefer = (l: (typeof football)[number]) => (mode === "dynasty" ? !!l.isDynasty : !l.isDynasty);
    return football.find((l) => l.id === activeLeagueId && prefer(l))?.id ?? football.find(prefer)?.id ?? football.find((l) => l.id === activeLeagueId)?.id ?? "custom";
  }, [football, activeLeagueId, mode]);
  const [source, setSource] = useState<string | null>(null);
  const src = source ?? defaultSource;
  const leagueId = src === "custom" ? null : src;

  // Playoffs: a redraft mock from the 14 NFL playoff teams (the Playoff League draft).
  const [playoff, setPlayoff] = useState(false);
  const [teams, setTeams] = useState(12);
  const [superflex, setSuperflex] = useState(defaultMode === "dynasty");
  const [scoring, setScoring] = useState<"ppr" | "half_ppr" | "standard">("ppr");
  const [tePremium, setTePremium] = useState(0);
  const [bench, setBench] = useState(defaultMode === "dynasty" ? 10 : 6);
  const [kdef, setKdef] = useState(defaultMode !== "dynasty");
  const [rounds, setRounds] = useState<number | null>(null);
  const [mySlot, setMySlot] = useState<number | null>(null);
  const [clock, setClock] = useState(0);
  const [speed, setSpeed] = useState<MockSpeed>("fast");
  const [starting, setStarting] = useState(false);

  const custom = useMemo(() => (playoff ? PLAYOFF_SLOTS : customSlots({ superflex, bench, kdef, wr: 2 })), [superflex, bench, kdef, playoff]);
  const q = useQuery({
    queryKey: ["mock-room-board", mode, playoff, leagueId ?? "", leagueId && !playoff ? "" : JSON.stringify([teams, custom, scoring, tePremium])],
    queryFn: () => getMockRoomBoard({ data: { leagueId: playoff ? null : leagueId, mode, teamCount: teams, slots: custom, scoring, tePremium, playoff } }),
    staleTime: 5 * 60_000,
    enabled: !dailySport,
  });
  const league = q.data?.league ?? null;
  const slots = league ? league.slots : custom;
  const teamCount = league ? league.teamCount : teams;
  const minRounds = minDraftRounds(slots);
  const roundCount = Math.max(minRounds, rounds ?? league?.rounds ?? minRounds);
  const myDefault = league?.myTeamId ? Math.max(1, league.teams.findIndex((t) => t.id === league.myTeamId) + 1) : 1;
  const slot = Math.min(teamCount, mySlot ?? myDefault);

  useEffect(() => { setRounds(null); setMySlot(null); }, [leagueId, mode]);

  const start = () => {
    if (!q.data) return;
    setStarting(true);
    try {
      const title = league ? league.name : playoff ? `${teamCount}-team playoff draft` : `${teamCount}-team ${superflex ? "superflex " : ""}${mode === "dynasty" ? "dynasty" : "redraft"}`;
      const session = newMockSession({
        id: newMockId(),
        mode,
        title,
        leagueId: league?.id ?? null,
        teamCount,
        rounds: roundCount,
        slots,
        mySlot: slot,
        secondsPerPick: clock,
        speed,
        superflex: q.data.superflex,
        sameAsDraftRoom: q.data.sameAsDraftRoom,
        board: q.data.board,
        ...(league && league.teams.length === teamCount ? { leagueTeams: league.teams } : {}),
        now: new Date().toISOString(),
      });
      saveMock(session);
      void navigate({ to: "/mock-room", search: { id: session.id } });
    } catch (e) {
      toast.error((e as Error).message || "Couldn't start the mock.");
      setStarting(false);
    }
  };

  const remove = async (m: MockSession) => {
    if (!(await askConfirm({ title: "Delete this mock?", description: m.title, confirmLabel: "Delete", destructive: true }))) return;
    deleteMock(m.id);
    setSaved(listMocks());
  };

  const inProgress = saved.filter((m) => !isComplete(m));
  const finished = saved.filter((m) => isComplete(m));

  return (
    <>
      <PageHeader eyebrow="Draft prep" title={mode === "dynasty" ? "Dynasty Mock Draft" : "Mock Draft"} description="Practice in the same draft room you'll use on draft day." />
      <div className="space-y-4">
        {saved.length > 0 && (
          <Card title="Your mocks" hint="Saved on this phone. Leave any time and pick up right where you were.">
            <ul className="space-y-2">
              {[...inProgress, ...finished].map((m) => (
                <li key={m.id} className="flex items-center gap-2 rounded-xl border border-border bg-surface-2/60 p-2.5">
                  <Link to="/mock-room" search={{ id: m.id }} className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", isComplete(m) ? "bg-surface-2 text-muted-foreground" : "bg-dynasty text-background")}>
                      <Play className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{m.title}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{m.mode === "dynasty" ? `${DAILY_MOCK_SPORTS.find((s) => s.key === m.sport)?.label ?? ""} Dynasty`.trim() : "Redraft"} · pick {m.mySlot} · {progressLabel(m)}</span>
                    </span>
                  </Link>
                  <button type="button" onClick={() => void remove(m)} aria-label="Delete mock" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card title="New mock" hint="Pick a league to copy its scoring, lineup and size, or set your own.">
          <Row label="Type">
            <div className="flex gap-1.5">
              <button type="button" className={chip(mode === "redraft" && !playoff)} onClick={() => { setMode("redraft"); setPlayoff(false); setSource(null); }}>Redraft</button>
              <button type="button" className={chip(mode === "dynasty")} onClick={() => { setMode("dynasty"); setPlayoff(false); setSource(null); }}>Dynasty</button>
              <button type="button" className={chip(playoff)} onClick={() => { setMode("redraft"); setPlayoff(true); setSource("custom"); setTeams((n) => Math.min(10, Math.max(4, n > 10 ? 8 : n))); }}>Playoffs</button>
            </div>
          </Row>
          {mode === "dynasty" && (
            <Row label="Sport">
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className={chip(sport === "nfl")} onClick={() => setSportPick("nfl")}>Football</button>
                {DAILY_MOCK_SPORTS.map((s) => <button key={s.key} type="button" className={chip(sport === s.key)} onClick={() => setSportPick(s.key)}>{s.label}</button>)}
              </div>
            </Row>
          )}
          {dailySport ? <DailyMockForm sport={dailySport} /> : <>
          {!playoff && <div className="flex flex-wrap gap-1.5">
            {football.map((l) => (
              <button key={l.id} type="button" className={chip(src === l.id)} onClick={() => setSource(l.id)}>{l.isDynasty ? "👑 " : ""}{l.name}</button>
            ))}
            <button type="button" className={chip(src === "custom")} onClick={() => setSource("custom")}>Custom</button>
          </div>}
          {playoff && <p className="text-[11px] text-muted-foreground">Only players on the 14 NFL playoff teams (the current picture until Week 18 is final), ranked by how many playoff games their team should play. QB, 2 RB, 2 WR, TE, FLEX, K, DEF and 5 bench, like a Playoff League.</p>}
          {q.isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading the board…</LoadingLine>}
          {q.error && <p className="text-sm text-destructive">{(q.error as Error).message}</p>}
          {q.data && (
            <p className="rounded-lg bg-surface-2/70 px-3 py-2 text-[11px] text-muted-foreground">
              {playoff ? "Playoff rankings" : q.data.sameAsDraftRoom ? `Same board as ${league?.name}'s draft room` : league ? `${mode === "dynasty" ? "Dynasty" : "Redraft"} rankings with ${league.name}'s scoring and lineup` : `${mode === "dynasty" ? "Dynasty" : "Redraft"} rankings for this setup`}
              {` · ${q.data.superflex ? "superflex" : "1QB"} · ${q.data.board.length} players`}
              {mode === "dynasty" ? `. Trade values updated ${timeAgo(q.data.valuesUpdatedAt)}.` : "."}
            </p>
          )}

          {!league && (
            <>
              <Row label="Teams">
                <div className="flex flex-wrap gap-1.5">{(playoff ? [4, 6, 8, 10] : [8, 10, 12, 14]).map((n) => <button key={n} type="button" className={chip(teams === n)} onClick={() => setTeams(n)}>{n}</button>)}</div>
              </Row>
              {!playoff && <>
              <Row label="QB format">
                <div className="flex gap-1.5">
                  <button type="button" className={chip(!superflex)} onClick={() => setSuperflex(false)}>1QB</button>
                  <button type="button" className={chip(superflex)} onClick={() => setSuperflex(true)}>Superflex</button>
                </div>
              </Row>
              <Row label="Scoring">
                <div className="flex flex-wrap gap-1.5">
                  {([["ppr", "PPR"], ["half_ppr", "Half"], ["standard", "Std"]] as const).map(([v, l]) => <button key={v} type="button" className={chip(scoring === v)} onClick={() => setScoring(v)}>{l}</button>)}
                </div>
              </Row>
              <Row label="TE premium">
                <div className="flex gap-1.5">{[0, 0.5, 1].map((n) => <button key={n} type="button" className={chip(tePremium === n)} onClick={() => setTePremium(n)}>{n ? `+${n}` : "Off"}</button>)}</div>
              </Row>
              <Row label="Kickers & defenses">
                <div className="flex gap-1.5">
                  <button type="button" className={chip(kdef)} onClick={() => setKdef(true)}>On</button>
                  <button type="button" className={chip(!kdef)} onClick={() => setKdef(false)}>Off</button>
                </div>
              </Row>
              <Row label="Bench spots"><RoundsStepper min={3} max={20} value={bench} onChange={setBench} /></Row>
              </>}
              {playoff && (
                <Row label="Scoring">
                  <div className="flex flex-wrap gap-1.5">
                    {([["ppr", "PPR"], ["half_ppr", "Half"], ["standard", "Std"]] as const).map(([v, l]) => <button key={v} type="button" className={chip(scoring === v)} onClick={() => setScoring(v)}>{l}</button>)}
                  </div>
                </Row>
              )}
            </>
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
            <p className="text-[11px] text-muted-foreground">{clock ? "When it runs out, your top queued player (or the best available) is drafted for you. It restarts if you leave and come back." : "Take as long as you want on each pick."}</p>
          </div>
          <Row label="AI pick speed">
            <div className="flex gap-1.5">
              {(["normal", "fast", "instant"] as MockSpeed[]).map((s) => <button key={s} type="button" className={chip(speed === s)} onClick={() => setSpeed(s)}>{s === "normal" ? "Normal" : s === "fast" ? "Fast" : "Instant"}</button>)}
            </div>
          </Row>
          {mode === "dynasty" && <p className="text-[11px] text-muted-foreground">AI managers each draft one way: win now (proven players in their prime), balanced (by the board) or youth movement (24 and under).</p>}
          <button type="button" disabled={!q.data || q.data.board.length === 0 || starting} onClick={start} className="h-12 w-full rounded-xl bg-dynasty text-sm font-black uppercase tracking-wide text-background disabled:opacity-50">
            {starting ? "Opening the room…" : `Start mock · ${teamCount} teams · ${roundCount} rounds`}
          </button>
          </>}
        </Card>

        <div className="flex justify-center gap-4 text-xs font-semibold">
          <Link to={mode === "dynasty" ? "/dynasty-rankings" : "/rankings"} search={(mode === "dynasty" && dailySport ? { sport: dailySport } : {}) as never} className="text-dynasty">{mode === "dynasty" ? "Dynasty rankings" : "Rankings"}</Link>
          <Link to="/live-draft" className="text-dynasty">Mock live with friends</Link>
        </div>
      </div>
    </>
  );
}
