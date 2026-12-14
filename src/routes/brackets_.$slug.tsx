import { useEffect, useMemo, useRef, useState } from "react";
import { BackButton } from "@/components/spot-link";
import { ShareButton } from "@/components/chat/share-button";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Lock, Sparkles, Trophy, Users, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { BracketBoard } from "@/components/brackets/bracket-board";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { bracketGames, championPick, cleanPicks, pickableCount, type BracketResults, type BracketStructure, type PickemStructure } from "@/lib/brackets";
import { bracketEventQuery, getBracketEntryPicks, saveBracketEntry } from "@/lib/brackets.functions";

export const Route = createFileRoute("/brackets_/$slug")({
  head: () => ({
    meta: [
      { title: "Bracket Challenge — BB Sports" },
      { name: "description", content: "Fill out your bracket before the first game. Picks lock at tip-off; every right pick scores." },
      { property: "og:title", content: "Bracket Challenge — BB Sports" },
      { property: "og:description", content: "Fill out your bracket before the first game and climb the leaderboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BracketEventPage,
});

function useCountdown(to: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  if (!to) return null;
  const ms = Date.parse(to) - now;
  if (ms <= 0) return null;
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function BracketEventPage() {
  const { slug } = Route.useParams();
  const { user, ready, profile } = useAuth();
  const [scope, setScope] = useState<"all" | "leagues">("all");
  const q = useQuery({ ...bracketEventQuery(slug, scope), enabled: ready && !!user });
  const qc = useQueryClient();
  const [tab, setTab] = useState<"mine" | "board">("mine");
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [tiebreak, setTiebreak] = useState<string>("");
  const [name, setName] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [peek, setPeek] = useState<{ name: string; picks: Record<string, string> } | null>(null);
  const loaded = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const d = q.data;
  useEffect(() => {
    if (!d || loaded.current) return;
    loaded.current = true;
    setPicks((d.mine?.picks ?? {}) as Record<string, string>);
    setTiebreak(d.mine?.tiebreak != null ? String(d.mine.tiebreak) : "");
    setName(d.mine?.name || profile?.display_name || profile?.username || "");
    if (d.locked) setTab("board");
  }, [d, profile]);

  const countdown = useCountdown(d?.event.lockAt ?? null);
  const ev = d?.event;
  const isPickem = ev?.kind === "pickem";
  const editable = !!d && (isPickem ? ev?.status !== "final" : !d.locked);
  const results = (ev?.results ?? null) as BracketResults | null;
  const march = ev?.sport === "ncaam" || ev?.sport === "ncaaw";

  const save = (next: Record<string, string>, tb: string, nm: string) => {
    if (timer.current) clearTimeout(timer.current);
    setSaveState("saving");
    timer.current = setTimeout(async () => {
      try {
        await saveBracketEntry({ data: { slug, picks: next, tiebreak: tb ? Math.max(0, Math.min(400, Number(tb) || 0)) : null, name: nm } });
        setSaveState("saved");
        void qc.invalidateQueries({ queryKey: ["brackets", "list"] });
      } catch (e) {
        setSaveState("error");
        toast.error(e instanceof Error ? e.message : "Couldn't save.");
      }
    }, 900);
  };
  const pick = (key: string, code: string) => {
    if (!ev || ev.kind !== "bracket") return;
    const next = cleanPicks(ev.structure as BracketStructure, { ...picks, [key]: code });
    setPicks(next);
    save(next, tiebreak, name);
  };
  const pickGame = (id: string, code: string) => {
    const next = { ...picks, [id]: code };
    setPicks(next);
    save(next, tiebreak, name);
  };
  const chalk = () => {
    if (!ev || ev.kind !== "bracket") return;
    const st = ev.structure as BracketStructure;
    let next = { ...picks };
    for (let pass = 0; pass < 8; pass++) for (const g of bracketGames(st, next)) if (!g.bye && !g.pick && g.a && g.b) next[g.key] = (g.a.seed ?? 99) <= (g.b.seed ?? 99) ? g.a.code : g.b.code;
    next = cleanPicks(st, next);
    setPicks(next);
    save(next, tiebreak, name);
  };

  const progress = useMemo(() => {
    if (!ev) return { made: 0, total: 0 };
    if (ev.kind === "pickem") { const st = ev.structure as PickemStructure; return { made: st.games.filter((g) => picks[g.id]).length, total: st.games.length }; }
    const st = ev.structure as BracketStructure;
    return { made: bracketGames(st, picks).filter((g) => !g.bye && g.pick).length, total: pickableCount(st) };
  }, [ev, picks]);

  if (ready && !user) return <Shell><p className="panel mt-6 px-4 py-10 text-center text-sm text-muted-foreground">Sign in to fill out a bracket.</p></Shell>;
  if (q.isLoading || !ready) return <Shell><p className="mt-10 text-center text-sm text-muted-foreground">Loading the bracket…</p></Shell>;
  if (!d || !ev) return <Shell><p className="panel mt-6 px-4 py-10 text-center text-sm text-muted-foreground">This bracket isn't available.</p></Shell>;

  const champ = ev.kind === "bracket" ? championPick(ev.structure as BracketStructure, picks) : null;
  const champTeam = champ ? (ev.structure as BracketStructure).regions.flatMap((r) => r.slots).find((t) => t?.code === champ) : null;

  return (
    <Shell>
      <section className={`relative mt-3 overflow-hidden rounded-2xl border ${march ? "border-primary/60" : "border-border"} bg-surface px-4 py-4`}>
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_100%_0%,var(--color-primary)_0%,transparent_60%)] opacity-15" />
        <p className="relative text-[11px] font-extrabold uppercase tracking-[0.25em] text-primary">{march ? "The event" : isPickem ? "Pick'em" : "Bracket challenge"} · {ev.season}</p>
        <h1 className="relative mt-1 font-display text-[38px] uppercase leading-[0.92]">{ev.name}</h1>
        <div className="relative mt-3 flex flex-wrap items-center gap-2 text-[12px]">
          {ev.status === "final" ? <Chip icon={<Trophy className="h-3.5 w-3.5" />}>Final</Chip>
            : d.locked && !isPickem ? <Chip icon={<Lock className="h-3.5 w-3.5" />}>Locked · games under way</Chip>
            : countdown ? <Chip icon={<Clock className="h-3.5 w-3.5" />} hot>{isPickem ? `First kickoff in ${countdown}` : `Locks in ${countdown}`}</Chip> : null}
          <Chip icon={<Users className="h-3.5 w-3.5" />}>{ev.entries.toLocaleString("en-US")} {isPickem ? "players" : "brackets"}</Chip>
          {d.mine?.rank && <Chip icon={<Sparkles className="h-3.5 w-3.5" />} hot>You're #{d.mine.rank}</Chip>}
          {d.mine && progress.made > 0 && (
            <ShareButton
              size="sm"
              label="Send"
              className="ml-auto inline-flex h-7 items-center gap-1 rounded-full border border-border bg-surface-1 px-2.5 text-[11px] font-semibold"
              share={() => ({
                kind: "bracket",
                path: `/brackets/${slug}`,
                kicker: `${isPickem ? "Pick'em" : "Bracket challenge"} · ${ev.season}`,
                title: ev.name,
                subtitle: champTeam ? `Champion pick: ${champTeam.name}` : `${progress.made}/${progress.total} picks made`,
                image: champTeam?.logo ?? null,
                badge: d.mine?.rank ? `#${d.mine.rank}` : d.locked ? "Locked" : "Open",
                stats: d.locked && d.mine
                  ? [
                      { label: "Points", value: String(d.mine.score) },
                      { label: "Right", value: `${d.mine.correct}/${d.mine.decided}` },
                      { label: "Possible", value: String(d.mine.maxPossible) },
                    ]
                  : [{ label: "Picks", value: `${progress.made}/${progress.total}` }],
              })}
            />
          )}
        </div>
        {d.mine && d.locked && (
          <p className="relative mt-2 text-[12px] text-muted-foreground">{d.mine.score} points · {d.mine.correct}/{d.mine.decided} right{d.mine.decided ? ` (${Math.round((d.mine.correct / d.mine.decided) * 100)}%)` : ""} · {d.mine.maxPossible} still possible</p>
        )}
      </section>

      <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
        {(["mine", "board"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-md py-1.5 text-[12px] font-semibold ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {t === "mine" ? (isPickem ? "My picks" : "My bracket") : "Leaderboard"}
          </button>
        ))}
      </div>

      {tab === "mine" && (
        <div className="mt-3 space-y-3">
          {editable && (
            <div className="flex items-center gap-2 text-[12px]">
              <span className="num font-bold">{progress.made}/{progress.total}</span>
              <span className="text-muted-foreground">picks</span>
              <span className="ml-auto text-muted-foreground">{saveState === "saving" ? "Saving…" : saveState === "saved" ? <span className="inline-flex items-center gap-1 text-success"><Check className="h-3.5 w-3.5" />Saved</span> : saveState === "error" ? "Not saved" : ""}</span>
              {!isPickem && <Button size="sm" variant="outline" onClick={chalk}><Wand2 className="mr-1 h-3.5 w-3.5" />Fill favorites</Button>}
            </div>
          )}
          {ev.kind === "bracket" ? (
            <BracketBoard structure={ev.structure as BracketStructure} picks={picks} onPick={pick} results={results} editable={editable} />
          ) : (
            <PickemList structure={ev.structure as PickemStructure} picks={picks} onPick={pickGame} results={results} />
          )}
          {ev.kind === "bracket" && (
            <div className="panel space-y-2 p-3">
              <p className="text-[12px] font-bold">Your champion: <span className="text-primary">{champTeam?.name ?? "not picked yet"}</span></p>
              <label className="block text-[11px] text-muted-foreground">Tiebreaker: total points in the final
                <Input inputMode="numeric" value={tiebreak} disabled={!editable} onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 3); setTiebreak(v); save(picks, v, name); }} className="mt-1 h-9" placeholder="e.g. 145" />
              </label>
              <label className="block text-[11px] text-muted-foreground">Bracket name
                <Input value={name} disabled={!editable} maxLength={40} onChange={(e) => { setName(e.target.value); save(picks, tiebreak, e.target.value); }} className="mt-1 h-9" />
              </label>
              <p className="text-[10px] leading-snug text-muted-foreground">Every right pick scores, and later rounds are worth more ({(ev.structure as BracketStructure).points.join(" / ")}). Ties go to the better hit rate, then the closest tiebreaker.</p>
            </div>
          )}
        </div>
      )}

      {tab === "board" && (
        <div className="mt-3 space-y-2">
          <div className="flex gap-1.5">
            {(["all", "leagues"] as const).map((s) => (
              <button key={s} type="button" onClick={() => setScope(s)} className={`rounded-full px-3 py-1 text-[12px] font-semibold ${scope === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{s === "all" ? "Everyone" : "My leagues"}</button>
            ))}
          </div>
          {!d.locked && !isPickem && <p className="panel px-3 py-3 text-[12px] text-muted-foreground">The leaderboard starts when picks lock. {scope === "leagues" ? "Here's who from your leagues is in so far:" : ""}</p>}
          {peek && ev.kind === "bracket" && (
            <div className="panel p-3">
              <div className="mb-2 flex items-center"><p className="flex-1 text-[13px] font-bold">{peek.name}'s bracket</p><button type="button" onClick={() => setPeek(null)} className="text-[12px] font-semibold text-primary">Close</button></div>
              <BracketBoard structure={ev.structure as BracketStructure} picks={peek.picks} results={results} editable={false} />
            </div>
          )}
          <div className="divide-y divide-border rounded-xl border border-border bg-surface">
            {d.board.length === 0 && <p className="px-3 py-6 text-center text-[12px] text-muted-foreground">Nobody here yet.</p>}
            {d.board.map((r: { user_id: string; name: string; score?: number; correct?: number; decided?: number; rank?: number | null; complete?: boolean }) => (
              <button key={r.user_id} type="button" disabled={!d.locked || isPickem}
                onClick={async () => { const p = await getBracketEntryPicks({ data: { slug, userId: r.user_id } }).catch(() => null); if (p) setPeek({ name: p.name || "Bracket", picks: (p.picks ?? {}) as Record<string, string> }); }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left ${r.user_id === user?.id ? "bg-primary/10" : ""}`}>
                <span className="num w-7 text-[12px] font-bold text-muted-foreground">{r.rank ?? "–"}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{r.name || "Bracket"}</span>
                {r.score !== undefined ? <span className="num text-[13px] font-bold">{r.score}</span> : <span className="text-[11px] text-muted-foreground">{r.complete ? "Done" : "In progress"}</span>}
                {r.decided ? <span className="num w-10 text-right text-[11px] text-muted-foreground">{Math.round(((r.correct ?? 0) / r.decided) * 100)}%</span> : null}
              </button>
            ))}
          </div>
        </div>
      )}
    </Shell>
  );
}

function PickemList({ structure, picks, onPick, results }: { structure: PickemStructure; picks: Record<string, string>; onPick: (id: string, code: string) => void; results: BracketResults | null }) {
  const now = Date.now();
  return (
    <div className="space-y-2">
      {structure.games.map((g) => {
        const started = Date.parse(g.date) <= now;
        const winner = results?.games?.[g.id] ?? null;
        return (
          <div key={g.id} className="panel overflow-hidden">
            <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-[11px]">
              <span className="min-w-0 flex-1 truncate font-bold">{g.name}</span>
              <span className="text-muted-foreground">{started ? (winner ? "Final" : "Locked") : new Date(g.date).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
            </div>
            <div className="grid grid-cols-2">
              {[g.away, g.home].map((t, i) => {
                const mine = picks[g.id] === t.code;
                const right = winner && mine && winner === t.code;
                const wrong = winner && mine && winner !== t.code;
                return (
                  <button key={t.code} type="button" disabled={started} onClick={() => onPick(g.id, t.code)}
                    className={`flex items-center gap-2 px-3 py-2.5 text-left disabled:cursor-default ${i === 1 ? "border-l border-border" : ""} ${right ? "bg-success/15" : wrong ? "bg-destructive/10" : mine ? "bg-primary/15" : ""}`}>
                    {t.logo ? <img decoding="async" src={t.logo} alt="" className="h-6 w-6 object-contain" loading="lazy" /> : null}
                    <span className={`min-w-0 flex-1 truncate text-[13px] ${mine ? "font-bold" : ""} ${wrong ? "line-through" : ""}`}>{t.name}</span>
                    {winner === t.code && <Trophy className="h-3.5 w-3.5 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Chip({ icon, children, hot }: { icon: React.ReactNode; children: React.ReactNode; hot?: boolean }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${hot ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{icon}{children}</span>;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-[100dvh] bg-background px-3 pb-[max(2rem,var(--safe-bottom))] pt-[max(0.75rem,var(--safe-top))]">
      <header className="flex items-center gap-2">
        <BackButton fallback="/brackets" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground" />
        <p className="text-[13px] font-semibold text-muted-foreground">Brackets</p>
      </header>
      {children}
    </main>
  );
}
