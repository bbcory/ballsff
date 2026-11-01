import { Link } from "@tanstack/react-router";
import { ArrowRight, FlaskConical, Radio, Trophy, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InstallApp } from "./install-app";
const stadium = "https://bbsports.app/media/bb-sports-stadium.jpg";

export function PublicWelcome() {
  return <main className="min-h-[100dvh] bg-background">
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 pt-[max(1rem,var(--safe-top))]">
      <Link to="/" className="flex items-center gap-2 font-display text-2xl"><img src="/icon.png" width="36" height="36" alt="" /> BB SPORTS</Link>
      <Button variant="ghost" asChild><Link to="/login">Sign in <ArrowRight /></Link></Button>
    </header>
    <section className="relative isolate flex min-h-[420px] items-end overflow-hidden sm:min-h-[520px]">
      <img src={stadium} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/media/bb-sports-stadium.jpg"; }} width={1200} height={630} alt="Football action under stadium lights" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-background/60" />
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:py-12">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-lab"><Radio className="h-4 w-4" /> Every game. Your perspective.</p>
        <h1 className="text-6xl leading-none sm:text-8xl">BB Sports</h1>
        <p className="mt-3 max-w-lg text-lg text-foreground">Follow the action. Find your edge. Build your league.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }}><Radio /> Live scores</Link></Button>
          <Button asChild size="lg" variant="secondary"><Link to="/explore"><FlaskConical /> Try the Lab</Link></Button>
        </div>
      </div>
    </section>
    <section className="mx-auto grid max-w-6xl gap-0 px-5 py-7 sm:grid-cols-3 sm:gap-8">
      {[{ icon: Radio, title: "The whole game", text: "Scores, play-by-play, box scores and sport-specific analytics." }, { icon: FlaskConical, title: "A better decision", text: "Trade checks and Start/Sit with real player context and clear evidence." }, { icon: Trophy, title: "Your league, your rules", text: "Custom scoring, dynasty, multi-team trades, draft reveals and league history." }].map(({ icon: Icon, title, text }) => <div key={title} className="border-b border-border py-4 sm:border-b-0"><Icon className="mb-2 h-5 w-5 text-primary" /><h2 className="text-2xl">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{text}</p></div>)}
    </section>
    <section className="border-y border-border bg-surface"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6"><div><h2 className="text-3xl">Make it yours</h2><p className="text-sm text-muted-foreground">Create an account for leagues, friends and personalized alerts.</p></div><Button asChild><Link to="/login" search={{ mode: "signup" }}>Create account <ArrowRight /></Link></Button></div></section>
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-6 pb-[max(1.5rem,var(--safe-bottom))]"><InstallApp /><Button variant="ghost" onClick={async () => { try { if (navigator.share) await navigator.share({ title: "BB Sports", url: "https://bbsports.app" }); else { await navigator.clipboard.writeText("https://bbsports.app"); toast.success("Link copied"); } } catch (e) { if (!(e instanceof Error && e.name === "AbortError")) toast.error("Couldn't share. Try again."); } }}><Share2 /> Share BB Sports</Button><div className="flex gap-4 text-xs text-muted-foreground"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/support">Support</Link></div></footer>
  </main>;
}