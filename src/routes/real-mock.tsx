import { useAskBeforeLeaving } from "@/lib/leave-guard";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackButton } from "@/components/spot-link";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw, Search, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { realMockQuery } from "@/lib/growth.functions";
import { MOCK_LABEL, MOCK_SPORTS, advance, draftOrder, gradePicks, rng, type MockPick, type MockSport, type Prospect } from "@/lib/real-mock";

export const Route = createFileRoute("/real-mock")({
  validateSearch: (s: Record<string, unknown>): { sport: MockSport } => ({ sport: (MOCK_SPORTS as string[]).includes(String(s["sport"])) ? (s["sport"] as MockSport) : "nfl" }),
  head: () => ({
    meta: [
      { title: "Mock the real draft — BB Sports" },
      { name: "description", content: "Run a mock of the upcoming NFL, NBA, NHL or MLB draft: order from the standings, the real prospect board, you make your team's picks." },
      { property: "og:title", content: "Mock the real draft — BB Sports" },
      { property: "og:description", content: "Run a mock of the upcoming draft and grade your picks." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RealMockPage,
});

const ROUND_OPTIONS: Record<MockSport, number[]> = { nfl: [1, 2, 3, 7], nba: [1, 2], nhl: [1, 2, 3], mlb: [1, 2, 3] };

function RealMockPage() {
  const { sport } = Route.useSearch();
  const navigate = useNavigate({ from: "/real-mock" });
  const { user, ready } = useAuth();
  const q = useQuery({ ...realMockQuery(sport), enabled: ready && !!user });
  const [team, setTeam] = useState<string>("");
  const [rounds, setRounds] = useState(1);
  const [started, setStarted] = useState(false);
  const [picks, setPicks] = useState<MockPick[]>([]);
  const [term, setTerm] = useState("");
  const [pos, setPos] = useState("All");
  const seed = useRef(Date.now());
  const rand = useRef(rng(seed.current));

  useEffect(() => { setStarted(false); setPicks([]); setTeam(""); setRounds(1); }, [sport]);
  useAskBeforeLeaving(picks.some((p) => p.byUser), "Your mock draft isn't kept.");
  const d = q.data;
  const slots = useMemo(() => (d ? draftOrder(d.teams, rounds) : []), [d, rounds]);
  const firstRound = useMemo(() => (d ? draftOrder(d.teams, 1) : []), [d]);
  const userTeams = useMemo(() => new Set(team ? [team] : []), [team]);
  const board: Prospect[] = d?.prospects ?? [];
  const done = started && picks.length >= Math.min(slots.length, board.length);
  const onClock = started && !done ? slots[picks.length] ?? null : null;
  const myTurn = !!onClock && userTeams.has(onClock.team.code);

  // CPU picks roll in one at a time until it's your turn.
  useEffect(() => {
    if (!started || done || myTurn || !d) return;
    const t = setTimeout(() => {
      setPicks((cur) => {
        const next = advance(sport, slots, board, cur, userTeams, rand.current);
        return next.length > cur.length ? next.slice(0, cur.length + 1) : cur;
      });
    }, 160);
    return () => clearTimeout(t);
  }, [started, done, myTurn, picks.length, d, sport, slots, board, userTeams]);

  const taken = new Set(picks.map((p) => p.prospect.id));
  const positions = ["All", ...[...new Set(board.map((p) => p.position).filter(Boolean))].sort()];
  const available = board.filter((p) => !taken.has(p.id) && (pos === "All" || p.position === pos) && (!term || `${p.name} ${p.school}`.toLowerCase().includes(term.toLowerCase())));
  const mine = picks.filter((p) => p.byUser);
  const grade = gradePicks(mine);

  const draft = (p: Prospect) => {
    if (!onClock || !myTurn) return;
    setPicks((cur) => [...cur, { ...onClock, prospect: p, byUser: true }]);
    setTerm("");
  };
  const restart = () => { seed.current = Date.now(); rand.current = rng(seed.current); setPicks([]); setStarted(false); };
  const share = async () => {
    try {
      const { shareFinaleCard } = await import("@/lib/finale-card");
      const t = d?.teams.find((x) => x.code === team);
      await shareFinaleCard({ kicker: `${d?.year} ${MOCK_LABEL[sport]} mock`, title: t?.name ?? "My mock", big: grade.grade, bigLabel: "Draft grade", lines: mine.map((p) => `${p.round}.${p.pick} (#${p.overall}) ${p.prospect.name}, ${p.prospect.position}`) }, `mock-${sport}.png`);
    } catch { toast.error("Couldn't make that image."); }
  };

  return (
    <main className="min-h-[100dvh] bg-background px-3 pb-[max(2rem,var(--safe-bottom))] pt-[max(0.75rem,var(--safe-top))]">
      <header className="flex items-center gap-2">
        <BackButton fallback="/live" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground" />
        <h1 className="font-display text-[30px] uppercase leading-none">Mock the draft</h1>
      </header>
      <div className="mt-3 flex gap-1.5">
        {MOCK_SPORTS.map((s) => (
          <button key={s} type="button" onClick={() => void navigate({ search: { sport: s } })} className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{s.toUpperCase()}</button>
        ))}
      </div>

      {!user && ready && <p className="panel mt-6 px-4 py-8 text-center text-sm text-muted-foreground">Sign in to run a mock.</p>}
      {user && q.isLoading && <p className="mt-8 text-center text-sm text-muted-foreground">Loading the draft board…</p>}
      {d && board.length < 10 && (
        <p className="panel mt-4 px-4 py-6 text-center text-sm text-muted-foreground">The {d.year} {MOCK_LABEL[sport]} board isn't out yet. It shows up here as soon as prospects are ranked.</p>
      )}

      {d && board.length >= 10 && !started && (
        <section className="panel mt-4 space-y-3 p-3">
          <p className="text-[13px] font-bold">{d.year} {MOCK_LABEL[sport]}</p>
          <p className="text-[12px] text-muted-foreground">The order comes from today's standings (worst record picks first). Pick a team to draft for, or let the CPU run the whole thing.</p>
          <label className="block text-[11px] text-muted-foreground">Your team
            <select value={team} onChange={(e) => setTeam(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface-2 px-2 text-sm">
              <option value="">Just watch the CPU draft</option>
              {firstRound.map((s) => <option key={s.team.code} value={s.team.code}>#{s.pick} · {s.team.name}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-2 text-[12px]">
            <span className="text-muted-foreground">Rounds</span>
            {ROUND_OPTIONS[sport].map((r) => <button key={r} type="button" onClick={() => setRounds(r)} className={`rounded-full px-3 py-1 font-semibold ${rounds === r ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{r}</button>)}
          </div>
          <Button className="h-11 w-full" onClick={() => setStarted(true)}>Start the draft</Button>
        </section>
      )}

      {started && d && (
        <>
          <section className={`mt-4 rounded-xl border px-3 py-2.5 ${myTurn ? "border-primary bg-primary/10" : "border-border bg-surface"}`}>
            {done ? (
              <div className="flex items-center gap-2">
                <p className="flex-1 text-[14px] font-bold">Draft complete{team ? ` · your grade: ${grade.grade}` : ""}</p>
                {team && <Button size="sm" variant="outline" onClick={() => void share()}><Share2 className="mr-1 h-3.5 w-3.5" />Share</Button>}
                <Button size="sm" variant="outline" onClick={restart}><RotateCcw className="mr-1 h-3.5 w-3.5" />Again</Button>
              </div>
            ) : onClock ? (
              <div className="flex items-center gap-2">
                {onClock.team.logo ? <img loading="lazy" decoding="async" src={onClock.team.logo} alt="" className="h-8 w-8 object-contain" /> : null}
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary">{myTurn ? "You're on the clock" : "On the clock"}</p>
                  <p className="truncate text-[14px] font-bold">Round {onClock.round}, pick {onClock.pick} (#{onClock.overall}) · {onClock.team.name}</p>
                </div>
              </div>
            ) : null}
          </section>

          {myTurn && (
            <section className="mt-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1"><Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search prospects" className="h-9 pl-8" /></div>
              </div>
              <div className="mt-2 flex gap-1.5 overflow-x-auto no-scrollbar">
                {positions.map((p) => <button key={p} type="button" onClick={() => setPos(p)} className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${pos === p ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{p}</button>)}
              </div>
              <div className="mt-2 max-h-[46vh] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface">
                {available.slice(0, 60).map((p) => (
                  <button key={p.id} type="button" onClick={() => draft(p)} className="flex w-full items-center gap-2 px-3 py-2 text-left active:bg-surface-2">
                    <span className="num w-7 text-[12px] font-bold text-muted-foreground">{p.rank}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold">{p.name}</span><span className="block truncate text-[11px] text-muted-foreground">{p.position}{p.school ? ` · ${p.school}` : ""}</span></span>
                    <span className="rounded bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">Draft</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
            {[...picks].reverse().map((p) => (
              <div key={p.overall} className={`flex items-center gap-2 px-3 py-2 ${p.byUser ? "bg-primary/10" : ""}`}>
                <span className="num w-10 text-[11px] font-bold text-muted-foreground">{p.round}.{p.pick}</span>
                {p.team.logo ? <img loading="lazy" decoding="async" src={p.team.logo} alt="" className="h-5 w-5 object-contain" /> : null}
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold">{p.prospect.name}</span><span className="block truncate text-[11px] text-muted-foreground">{p.prospect.position}{p.prospect.school ? ` · ${p.prospect.school}` : ""} · board #{p.prospect.rank}</span></span>
                <span className="text-[11px] text-muted-foreground">{p.team.code}</span>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
