import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ArrowRight, BarChart3, ChevronRight, Crown, FlaskConical, HeartPulse, Layers, Radio, Share2, Sparkles, Ticket, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand-logo";
import { liveCountsQuery } from "@/lib/sports-scores-queries";
import { useBallerOn } from "@/components/baller/use-baller-on";

const stadium = "/media/bb-sports-stadium.jpg";

/** What BB Sports is, one line each, with where to go. Signed-out front door. */
const FEATURES = [
  { icon: Radio, title: "Live scores", text: "Every major sport. Fast scores, play-by-play, box scores and a BB Score for every player.", to: "live" as const, cta: "Open scores", free: true },
  { icon: Trophy, title: "Fantasy leagues", text: "Football, basketball, hockey, baseball and college. Redraft, dynasty, keeper and Knockout, with live win odds, waivers, trades and full league history.", to: "signup" as const, cta: "Start a league", free: false },
  { icon: Sparkles, title: "Ask the Big Baller", text: "An AI fantasy helper that knows your roster, your league's scoring and your matchup. Ask who to start or pick up and get the call with the reasons.", to: "signup" as const, cta: "Ask a question", free: false },
  { icon: FlaskConical, title: "The Lab", text: "Trade grades, start/sit, breakouts and waiver research — scored for your league.", to: "trade" as const, cta: "Try a trade", free: true },
  { icon: HeartPulse, title: "Status", text: "The injury report for every sport, with recovery timelines and a 3D body view.", to: "status" as const, cta: "See injuries", free: true },
  { icon: Layers, title: "Player Cards", text: "Collect players. Cards level up from their real games, plus 5-copy Moment Cards.", to: "signup" as const, cta: "Get a free card", free: false },
  { icon: Ticket, title: "Stubs", text: "Log every game, race and tournament you go to and build your stadium passport.", to: "signup" as const, cta: "Start logging", free: false },
  { icon: Crown, title: "BB Points and levels", text: "Earn points for playing, following games, daily challenges and free Live Picks. Climb 100 levels and spend points on packs and profile gear.", to: "signup" as const, cta: "Start earning", free: false },
];

function FeatureLink({ to, children, className }: { to: (typeof FEATURES)[number]["to"]; children: ReactNode; className: string }) {
  if (to === "live") return <Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }} className={className}>{children}</Link>;
  if (to === "trade") return <Link to="/explore" search={{ mode: "trade" }} className={className}>{children}</Link>;
  if (to === "status") return <Link to="/status" search={{ sport: "nfl", group: "status", player: undefined }} className={className}>{children}</Link>;
  return <Link to="/login" search={{ mode: "signup" }} className={className}>{children}</Link>;
}

function LiveNow() {
  const counts: Record<string, number> | undefined = useQuery(liveCountsQuery).data;
  const total = counts ? Object.values(counts).reduce((a, n) => a + n, 0) : 0;
  if (!counts || !total) return null;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s, n]) => `${s.toUpperCase()} ${n}`).join(" · ");
  return (
    <Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }} className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-background/70 px-3 py-1.5 backdrop-blur">
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-destructive" />
      <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-destructive">{total} live now</span>
      <span className="truncate text-xs font-semibold text-muted-foreground">{top}</span>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

export function PublicWelcome() {
  const ballerOn = useBallerOn();
  return <main className="min-h-[100dvh] bg-background">
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 pt-[max(1rem,var(--safe-top))]">
      <Link to="/" className="flex items-center gap-2.5 font-display text-2xl tracking-wide"><BrandLogo className="h-9 w-9" /> BB SPORTS</Link>
      <Button variant="ghost" asChild><Link to="/login">Sign in <ArrowRight /></Link></Button>
    </header>

    <section className="relative isolate overflow-hidden">
      <img decoding="async" src={stadium} width={1200} height={630} alt="Football under stadium lights" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-background/50 via-background/80 to-background" />
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-16 sm:pb-12 sm:pt-28">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Scores · Fantasy · The Lab · Cards</p>
        <h1 className="mt-2 text-6xl leading-[0.9] sm:text-8xl">Every game.<br />Your league.<br />The edge.</h1>
        <p className="mt-4 max-w-md text-base text-muted-foreground">Live scores for every major sport, fantasy leagues built for serious players, an AI helper that knows your team, and the research to win — in one app. Free.</p>
        <div className="mt-6 grid max-w-md grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Button asChild size="lg" className="h-12"><Link to="/login" search={{ mode: "signup" }}>Create free account <ArrowRight /></Link></Button>
          <Button asChild size="lg" variant="secondary" className="h-12"><Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }}><Radio /> Open live scores</Link></Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Scores, Status and the trade analyzer work without an account.</p>
        <LiveNow />
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">What's inside</p>
      <h2 className="mt-1 text-3xl sm:text-4xl">One app, the whole game</h2>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.filter((f) => ballerOn || f.title !== "Ask the Big Baller").map((f) => (
          <FeatureLink key={f.title} to={f.to} className="panel flex flex-col gap-2 p-4 transition-colors active:bg-surface-2">
            <span className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-2 text-primary"><f.icon className="h-5 w-5" /></span>
              {f.free && <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">No account</span>}
            </span>
            <span className="font-display text-2xl leading-none">{f.title}</span>
            <span className="text-sm text-muted-foreground">{f.text}</span>
            <span className="mt-auto flex items-center gap-1 pt-1 text-sm font-semibold text-primary">{f.cta}<ChevronRight className="h-4 w-4" /></span>
          </FeatureLink>
        ))}
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-5 pb-8">
      <div className="panel grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <h2 className="text-3xl">Bring your league</h2>
          <ul className="mt-2 grid gap-1.5 text-sm text-muted-foreground">
            <li className="flex items-center gap-2"><BarChart3 className="h-4 w-4 shrink-0 text-primary" />Import your ESPN league's history — every season, trade and champion — or get Lab advice for your Sleeper or ESPN team</li>
            <li className="flex items-center gap-2"><ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" />Advice uses your league's scoring, TE premium included</li>
            <li className="flex items-center gap-2"><Trophy className="h-4 w-4 shrink-0 text-primary" />Power rankings, playoff odds and weekly awards, updated every Tuesday</li>
          </ul>
        </div>
        <Button asChild size="lg" className="h-12"><Link to="/login" search={{ mode: "signup" }}>Get started free <ArrowRight /></Link></Button>
      </div>
    </section>

    <footer className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 border-t border-border px-5 py-6 pb-[max(1.5rem,var(--safe-bottom))]">
      <Button variant="ghost" onClick={async () => { try { if (navigator.share) await navigator.share({ title: "BB Sports", url: "https://bbsports.app" }); else { await navigator.clipboard.writeText("https://bbsports.app"); toast.success("Link copied"); } } catch (e) { if (!(e instanceof Error && e.name === "AbortError")) toast.error("Couldn't share. Try again."); } }}><Share2 /> Share BB Sports</Button>
      <div className="flex gap-4 text-xs text-muted-foreground"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/support">Support</Link></div>
    </footer>
  </main>;
}
