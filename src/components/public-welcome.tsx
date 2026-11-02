import brandLogo from "@/assets/bb-sports-logo.jpeg.asset.json";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowLeftRight, BarChart3, FlaskConical, Radio, Trophy, Share2, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
const stadium = "/media/bb-sports-stadium.jpg";

export function PublicWelcome() {
  return <main className="min-h-[100dvh] bg-background">
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 pt-[max(1rem,var(--safe-top))]">
      <Link to="/" className="flex items-center gap-2 font-display text-2xl"><img src={brandLogo.url} width="36" height="36" alt="" /> BB SPORTS</Link>
      <Button variant="ghost" asChild><Link to="/login">Sign in <ArrowRight /></Link></Button>
    </header>
    <section className="relative isolate flex min-h-[420px] items-end overflow-hidden sm:min-h-[520px]">
      <img src={stadium} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/media/bb-sports-stadium.jpg"; }} width={1200} height={630} alt="Football action under stadium lights" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-background/60" />
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:py-12">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-lab"><FlaskConical className="h-4 w-4" /> Fantasy intelligence · Free to explore</p>
        <h1 className="text-6xl leading-none sm:text-8xl">BB Sports</h1>
        <p className="mt-3 max-w-lg text-lg text-foreground">A better trade starts in the Lab.</p>
        <p className="mt-2 max-w-lg text-sm text-foreground/90">Compare the players you give and get, weigh the rest of the season, and see the evidence behind the deal.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg" className="bg-lab text-lab-foreground hover:bg-lab/90"><Link to="/explore" search={{ mode: "trade" }}><ArrowLeftRight /> Analyze a trade <ArrowRight /></Link></Button>
          <Button asChild size="lg" variant="secondary"><Link to="/explore" search={{ mode: "start" }}><FlaskConical /> Start / Sit</Link></Button>
        </div>
        <p className="mt-3 text-xs text-foreground/80">No account needed · Football · Five scoring presets</p>
      </div>
    </section>
    <section className="mx-auto max-w-6xl px-5 py-7">
      <p className="text-xs font-bold uppercase text-lab">Inside the Fantasy Lab</p>
      <h2 className="mt-1 text-3xl">More than a trade verdict</h2>
      <div className="mt-3 grid gap-x-8 sm:grid-cols-2">
      {[{ icon: ArrowLeftRight, title: "Trade calculator & analyzer", text: "Multi-player packages, received-value balance, remaining-season outlook and projected playoff points. Try the public preview now." }, { icon: FlaskConical, title: "Start / Sit intelligence", text: "Compare weekly outlooks with workload, matchup and availability evidence—not just a higher projection." }, { icon: TrendingUp, title: "Rankings, risers & waiver research", text: "Open the full Lab for player rankings, usage movement, waiver candidates and buy-low research." }, { icon: BarChart3, title: "Player intel & interactive graphs", text: "Explore player trends, matchup context and detailed charts in the full Lab, with your league's scoring when selected." }].map(({ icon: Icon, title, text }) => <div key={title} className="border-b border-border py-4"><Icon className="mb-2 h-5 w-5 text-lab" /><h3 className="text-2xl">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{text}</p></div>)}
      </div>
      <Button asChild variant="link" className="mt-3 px-0 text-lab"><Link to="/explore" search={{ mode: "trade" }}>Try the trade analyzer <ArrowRight /></Link></Button>
    </section>
    <section className="border-y border-border bg-surface"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6"><div><h2 className="text-3xl">Your team. Your scoring. Your Lab.</h2><p className="max-w-lg text-sm text-muted-foreground">Create a free account for the full Lab and league-aware analysis. Custom scoring—including TE premium—stays yours.</p></div><Button asChild><Link to="/login" search={{ mode: "signup" }} onClick={() => sessionStorage.setItem("bb-after-login", "/lab")}>Unlock the full Lab <ArrowRight /></Link></Button></div></section>
    <section className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 py-5"><p className="mr-auto flex items-center gap-2 text-sm text-muted-foreground"><Trophy className="h-4 w-4" /> Fantasy leagues and the whole live game, too.</p><Button asChild variant="outline"><Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }}><Radio /> Live scores</Link></Button></section>
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-6 pb-[max(1.5rem,var(--safe-bottom))]"><Button variant="ghost" onClick={async () => { try { if (navigator.share) await navigator.share({ title: "BB Sports", url: "https://bbsports.app" }); else { await navigator.clipboard.writeText("https://bbsports.app"); toast.success("Link copied"); } } catch (e) { if (!(e instanceof Error && e.name === "AbortError")) toast.error("Couldn't share. Try again."); } }}><Share2 /> Share BB Sports</Button><div className="flex gap-4 text-xs text-muted-foreground"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/support">Support</Link></div></footer>
  </main>;
}