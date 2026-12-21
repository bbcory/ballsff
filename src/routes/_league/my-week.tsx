import type { ReactNode } from "react";
import { rememberHere } from "@/lib/growth";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Coins, Layers, Share2, Shield, Ticket, Trophy } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { myWeekQuery, type MyWeek } from "@/lib/my-week.functions";
import { FINISH_LABEL } from "@/lib/my-week";
import { SPORT_LONG_NAMES, type SportKey } from "@/lib/sports-config";
import { PageHeader } from "@/components/league/page-header";
import { LevelBadge } from "@/components/points/level-badge";
import { LoadingLine } from "@/components/loading";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_league/my-week")({
  head: () => ({
    meta: [
      { title: `My Week | ${APP_NAME}` },
      { name: "description", content: "Your week across every league and sport: fantasy results, your teams, BB Points, cards and games you went to." },
    ],
  }),
  component: MyWeekPage,
});

function MyWeekPage() {
  const { user } = useAuth();
  const q = useQuery({ ...myWeekQuery, enabled: Boolean(user) });
  if (!user) {
    return (
      <>
        <PageHeader title="My Week" />
        <p className="panel p-6 text-center text-sm text-muted-foreground"><Link to="/login" onClick={rememberHere} className="font-semibold text-primary">Sign in</Link> to see your week.</p>
      </>
    );
  }
  if (!q.data) {
    return (
      <>
        <PageHeader title="My Week" />
        {q.isError ? (
          <p className="panel p-6 text-center text-sm text-muted-foreground">Couldn't load your week. Pull down to try again.</p>
        ) : (
          <LoadingLine className="panel p-6 text-center text-sm text-muted-foreground">Putting your week together…</LoadingLine>
        )}
      </>
    );
  }
  return <Week w={q.data} />;
}

function Week({ w }: { w: MyWeek }) {
  const wins = w.fantasy.filter((f) => f.result === "W").length;
  const losses = w.fantasy.filter((f) => f.result === "L").length;
  return (
    <>
      <PageHeader title="My Week" description={`${w.window.label}${w.fantasyWeek ? ` · NFL Week ${w.fantasyWeek}` : ""}`} />

      {/* Hero */}
      <section className="panel relative mb-3 overflow-hidden p-4">
        <span aria-hidden className="pointer-events-none absolute -left-12 -top-12 h-40 w-40 rounded-full bg-primary/15 blur-3xl" />
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Your week</p>
        <p className="mt-1 font-display text-[26px] leading-[1.05] tracking-wide">{w.headline}</p>
        <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
          <Stat label="Fantasy" value={w.fantasy.length ? `${wins}–${losses}` : "—"} />
          <Stat label="BB Points" value={w.points.earned ? w.points.earned.toLocaleString() : "0"} />
          <Stat label="Packs" value={String(w.cards.packs)} />
        </div>
        <ShareWeek w={w} />
      </section>

      {/* Fantasy */}
      <Section icon={<Trophy className="h-3.5 w-3.5" />} title="Fantasy" empty={w.fantasy.length === 0 ? "No season-long matchups last week." : null}>
        {w.fantasy.map((f) => <FantasyCard key={f.leagueId} f={f} />)}
      </Section>

      {/* Real teams */}
      <Section icon={<Shield className="h-3.5 w-3.5" />} title="Your teams" empty={w.teams.length === 0 ? "None of your favorite teams finished a game last week." : null} action={<Link to="/profile-sports" className="text-[10px] font-semibold uppercase text-primary">Edit teams</Link>}>
        <div className="panel divide-y divide-border/60 p-0">
          {w.teams.map((t) => (
            <div key={`${t.sport}:${t.code}`} className="flex items-center gap-3 px-3 py-2.5">
              <div className="w-14 shrink-0">
                <p className="font-display text-lg leading-none">{t.code}</p>
                <p className="text-[9px] font-semibold uppercase text-muted-foreground">{SPORT_LONG_NAMES[t.sport as SportKey] ?? t.sport}</p>
              </div>
              <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                {t.games.map((g) => (
                  <Link key={g.externalId} to="/live/$gameId" params={{ gameId: g.externalId }} search={{ sport: t.sport, date: g.gameDate, ...(g.competition ? { competition: g.competition } : {}) } as never} className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums", g.result === "W" ? "bg-success/15 text-success" : g.result === "L" ? "bg-destructive/12 text-destructive" : "bg-muted text-muted-foreground")}>
                    {g.result} {g.us}–{g.them} {g.home ? "vs" : "@"} {g.opponent}
                  </Link>
                ))}
              </div>
              <p className="shrink-0 font-display text-lg tabular-nums">{t.wins}–{t.losses}{t.ties ? `–${t.ties}` : ""}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* BB Points */}
      <Section icon={<Coins className="h-3.5 w-3.5" />} title="BB Points" action={<Link to="/points" className="text-[10px] font-semibold uppercase text-primary">BB Points</Link>}>
        <div className="panel p-3">
          <div className="flex items-center gap-3">
            <LevelBadge level={w.level.level} size="md" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Level {w.level.level}{w.level.tier ? ` · ${w.level.tier}` : ""}</p>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(w.level.progress * 100)}%` }} /></span>
            </div>
            <div className="text-right">
              <p className="font-display text-2xl leading-none tabular-nums text-primary">+{w.points.earned.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">earned</p>
            </div>
          </div>
          {w.points.buckets.length ? (
            <div className="mt-3 space-y-1.5">
              {w.points.buckets.map((b) => (
                <div key={b.bucket} className="flex items-center gap-2 text-[12px]">
                  <span className="w-28 shrink-0 text-muted-foreground">{b.label}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary/70" style={{ width: `${Math.max(4, Math.round((b.amount / Math.max(1, w.points.earned)) * 100))}%` }} /></span>
                  <span className="w-14 shrink-0 text-right font-semibold tabular-nums">{b.amount.toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : <p className="mt-2 text-[12px] text-muted-foreground">No points earned last week.</p>}
          <div className="mt-3 flex gap-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
            <span><b className="text-foreground">{w.challengesDone}</b> challenges done</span>
            {w.points.spent ? <span><b className="text-foreground">{w.points.spent.toLocaleString()}</b> spent</span> : null}
            <span>Best streak <b className="text-foreground">{w.bestStreak}</b></span>
          </div>
        </div>
      </Section>

      {/* Cards */}
      <Section icon={<Layers className="h-3.5 w-3.5" />} title="Cards" empty={w.cards.packs === 0 ? "No packs opened last week." : null} action={<Link to="/cards" search={{ view: "binder", u: undefined }} className="text-[10px] font-semibold uppercase text-primary">Cards</Link>}>
        <div className="panel p-3">
          {w.cards.bestCard ? (
            <div className="mb-3 rounded-xl border border-primary/30 bg-primary/8 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Best pull · {FINISH_LABEL[w.cards.bestCard.finish] ?? w.cards.bestCard.finish}{w.cards.bestCard.serial && w.cards.bestCard.printRun ? ` · ${w.cards.bestCard.serial}/${w.cards.bestCard.printRun}` : ""}</p>
              <p className="mt-0.5 truncate text-base font-bold">{w.cards.bestCard.name}</p>
              {w.cards.bestCard.headline ? <p className="truncate text-[12px] text-muted-foreground">{w.cards.bestCard.headline}</p> : null}
            </div>
          ) : null}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <Stat label="Packs" value={String(w.cards.packs)} />
            <Stat label="Cards" value={String(w.cards.cards)} />
            <Stat label="New" value={String(w.cards.newCards)} />
          </div>
          {w.cards.finishes.length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {w.cards.finishes.map((f) => <span key={f.finish} className="rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold">{f.label} ×{f.count}</span>)}
            </div>
          ) : null}
        </div>
      </Section>

      {/* Stubs */}
      {w.stubs.length ? (
        <Section icon={<Ticket className="h-3.5 w-3.5" />} title="In person">
          <div className="panel divide-y divide-border/60 p-0">
            {w.stubs.map((s) => (
              <Link key={s.id} to="/stubs/$id" params={{ id: s.id }} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm active:bg-surface-2">
                <span className="truncate font-semibold">{s.title}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">{new Date(`${s.date}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" })}</span>
              </Link>
            ))}
          </div>
        </Section>
      ) : null}
    </>
  );
}

function FantasyCard({ f }: { f: MyWeek["fantasy"][number] }) {
  const { switchLeague } = useActiveLeague();
  const beat = f.us - f.projected;
  return (
    <Link to="/recap" onClick={() => switchLeague(f.leagueId)} className="panel block p-3 active:opacity-85">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        <span className="truncate">{f.league}</span>
        <span>{f.record}{f.seed ? ` · ${ordinal(f.seed)} of ${f.teams}` : ""}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-lg", f.result === "W" ? "bg-success/15 text-success" : f.result === "L" ? "bg-destructive/12 text-destructive" : "bg-muted text-muted-foreground")}>{f.result}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2"><span className="truncate text-sm font-bold">{f.teamName}</span><span className="font-display text-xl tabular-nums">{f.us.toFixed(1)}</span></p>
          <p className="flex items-baseline justify-between gap-2 text-muted-foreground"><span className="truncate text-[13px]">{f.opponent}</span><span className="font-display text-xl tabular-nums">{f.them.toFixed(1)}</span></p>
        </div>
      </div>
      <div className="mt-2 space-y-0.5 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
        <p>{beat >= 0 ? "Beat" : "Missed"} your projection by <b className="text-foreground">{Math.abs(beat).toFixed(1)}</b> ({f.projected.toFixed(1)} projected)</p>
        {f.top ? <p>Top starter: <b className="text-foreground">{f.top.name}</b> · {f.top.points.toFixed(1)}</p> : null}
        {f.benchMiss ? <p>Left on the bench: <b className="text-foreground">{f.benchMiss.bench}</b> ({f.benchMiss.benchPoints.toFixed(1)}) over {f.benchMiss.starter} ({f.benchMiss.starterPoints.toFixed(1)})</p> : null}
      </div>
    </Link>
  );
}

function Section({ icon, title, action, empty, children }: { icon: ReactNode; title: string; action?: ReactNode; empty?: string | null; children?: ReactNode }) {
  return (
    <section className="mb-4">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{icon}{title}</h2>
        {action}
      </div>
      {empty ? <p className="panel p-4 text-center text-[13px] text-muted-foreground">{empty}</p> : <div className="space-y-1.5">{children}</div>}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-2/60 px-2 py-1.5">
      <p className="font-display text-xl leading-none tabular-nums">{value}</p>
      <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][(n % 100 >= 11 && n % 100 <= 13) ? 0 : n % 10 <= 3 ? n % 10 : 0]}`;

/* ------------------------------------------------------------- share card */

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  let t = text;
  while (t.length > 3 && ctx.measureText(t).width > max) t = t.slice(0, -2);
  return t === text ? t : `${t}…`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number) {
  const words = text.split(" ");
  const out: string[] = [];
  let cur = "";
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > max && cur) { out.push(cur); cur = word; } else cur = next;
  }
  if (cur) out.push(cur);
  return out.slice(0, lines);
}

/** Fixed colors so the saved image looks the same in every theme. */
async function drawWeek(w: MyWeek) {
  await document.fonts?.ready;
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0b1530"); g.addColorStop(1, "#050a18");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#3b82f6"; ctx.fillRect(0, 0, W, 14);
  ctx.fillStyle = "#93c5fd"; ctx.font = "700 34px system-ui, sans-serif";
  ctx.fillText(`MY WEEK · ${w.window.label.toUpperCase()}`, 80, 120);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 64px system-ui, sans-serif";
  let y = 210;
  for (const line of wrap(ctx, w.headline, W - 160, 3)) { ctx.fillText(line, 80, y); y += 76; }
  y += 30;
  const rows: Array<{ label: string; main: string; sub: string }> = [];
  for (const f of w.fantasy.slice(0, 3)) rows.push({ label: f.league, main: `${f.result === "W" ? "Won" : f.result === "L" ? "Lost" : "Tied"} ${f.us.toFixed(1)}–${f.them.toFixed(1)}`, sub: `vs ${f.opponent}${f.record ? ` · ${f.record}` : ""}` });
  if (w.teams.length) rows.push({ label: "Your teams", main: w.teams.slice(0, 3).map((t) => `${t.code} ${t.wins}–${t.losses}`).join("   "), sub: `${w.teams.reduce((s, t) => s + t.games.length, 0)} games` });
  if (w.points.earned) rows.push({ label: "BB Points", main: `+${w.points.earned.toLocaleString("en-US")}`, sub: `Level ${w.level.level}${w.level.tier ? ` · ${w.level.tier}` : ""}` });
  if (w.cards.bestCard) rows.push({ label: `Best pull · ${FINISH_LABEL[w.cards.bestCard.finish] ?? ""}`, main: w.cards.bestCard.name, sub: w.cards.bestCard.headline || `${w.cards.packs} packs opened` });
  const rowH = Math.min(170, (H - y - 130) / Math.max(rows.length, 1));
  for (const r of rows.slice(0, 6)) {
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.beginPath(); ctx.roundRect(60, y, W - 120, rowH - 18, 24); ctx.fill();
    ctx.fillStyle = "#60a5fa"; ctx.font = "800 26px system-ui, sans-serif";
    ctx.fillText(fit(ctx, r.label.toUpperCase(), W - 200), 100, y + 44);
    ctx.fillStyle = "#ffffff"; ctx.font = "800 44px system-ui, sans-serif";
    ctx.fillText(fit(ctx, r.main, W - 200), 100, y + 96);
    ctx.fillStyle = "#cbd5e1"; ctx.font = "500 28px system-ui, sans-serif";
    ctx.fillText(fit(ctx, r.sub, W - 200), 100, y + 134);
    y += rowH;
  }
  ctx.fillStyle = "#64748b"; ctx.font = "600 30px system-ui, sans-serif";
  ctx.fillText("bbsports.app", 80, H - 60);
  return new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
}

function ShareWeek({ w }: { w: MyWeek }) {
  const share = async () => {
    const blob = await drawWeek(w).catch(() => null);
    if (!blob) { toast.error("Couldn't make the card."); return; }
    const { shareImage } = await import("@/lib/story-card");
    await shareImage(blob, `my-week-${w.window.start}.png`, "My week");
  };
  return (
    <button type="button" onClick={() => void share()} className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-md border border-primary/40 text-sm font-semibold text-primary active:bg-primary/10">
      <Share2 className="h-4 w-4" /> Save my week
    </button>
  );
}
