import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BarChart3, ChevronDown, FlaskConical, HeartPulse, Radio, Shield, Sparkles, Ticket, Trophy } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { clearEntryDefault, getEntryDefault, setEntryDefault, type EntryDestination } from "@/lib/entry-preference";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { BrandSplash } from "@/components/brand-splash";
import { PublicWelcome } from "@/components/public-welcome";

export const Route = createFileRoute("/start")({
  head: () => ({
    meta: [
      { title: `Choose Your Start — ${APP_NAME}` },
      { name: "description", content: "Choose whether BB Sports opens in fantasy or live scores." },
      { property: "og:title", content: `Choose Your Start — ${APP_NAME}` },
      { property: "og:description", content: "Start in your fantasy league or jump straight into live scores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:image", content: "https://bbsports.app/media/bb-sports-stadium.jpg" },
      { name: "twitter:image", content: "https://bbsports.app/media/bb-sports-stadium.jpg" },
    ],
  }),
  component: StartPage,
});

function StartPage() {
  const { ready, user } = useAuth();
  const navigate = useNavigate();
  const [defaultPick, setDefaultPick] = useState<EntryDestination>("choose");
  const [stubsInfoOpen, setStubsInfoOpen] = useState(false);
  const [labInfoOpen, setLabInfoOpen] = useState(false);
  const [statusInfoOpen, setStatusInfoOpen] = useState(false);

  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    setDefaultPick(getEntryDefault());
    // Never hold the splash longer than ~3s.
    const t = setTimeout(() => setTimedOut(true), 3000);
    return () => clearTimeout(t);
  }, []);

  // Hide the page scrollbar while this screen is shown (scroll still works).
  useEffect(() => {
    document.documentElement.classList.add("start-screen-root");
    return () => document.documentElement.classList.remove("start-screen-root");
  }, []);

  useEffect(() => {
    if (timedOut && !ready) return;
  }, [timedOut, ready, navigate]);

  useEffect(() => {
    if (ready && !user) return;
  }, [ready, user, navigate]);

  const saveDefault = (dest: EntryDestination) => {
    setDefaultPick(dest);
    if (dest === "choose") clearEntryDefault();
    else setEntryDefault(dest);
  };

  const open = (dest: "fantasy" | "live") => {
    if (defaultPick === dest) setEntryDefault(dest);
    if (dest === "live") void navigate({ to: "/live", search: { sport: "nfl", date: undefined, tab: "scores" }, replace: true });
    else void navigate({ to: "/", replace: true });
  };

  if (!ready && !timedOut) {
    return <BrandSplash />;
  }
  if (!user) return <PublicWelcome />;

  return (
    <main className="min-h-[100dvh] bg-background px-5 pb-[max(2rem,var(--safe-bottom))] pt-[max(2rem,var(--safe-top))]">
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col justify-center">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-2 shadow-[var(--shadow-glow)]">
            <Shield className="h-7 w-7 text-primary" />
          </span>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">Welcome back</p>
          <h1 className="mt-1 text-3xl font-extrabold uppercase tracking-tight">Where do you want to start?</h1>
        </div>

        <div className="grid gap-3">
          <ChoiceCard
            icon={Trophy}
            title="Fantasy"
            kicker="Your league room"
            bullets={["Matchups, lineup, waivers", "Trade grades and league news", "Draft recap and team profile"]}
            checked={defaultPick === "fantasy"}
            onCheck={() => saveDefault(defaultPick === "fantasy" ? "choose" : "fantasy")}
            onOpen={() => open("fantasy")}
          />
          <ChoiceCard
            icon={Radio}
            title="Live scores"
            kicker="Every sport board"
            bullets={["Fast scores and play feeds", "Favorites, alerts and box scores", "Live moments and achievements"]}
            checked={defaultPick === "live"}
            onCheck={() => saveDefault(defaultPick === "live" ? "choose" : "live")}
            onOpen={() => open("live")}
          />
        </div>

        {/* Lab, Status and Stubs are add-ons, so they get small tags, not big cards. */}
        <div className="mt-4 flex items-center justify-center gap-3">
          <div className="flex items-stretch overflow-hidden rounded-lg border border-lab/50 bg-lab/10 text-lab transition-transform active:scale-95">
              <button type="button" onClick={() => void navigate({ to: "/lab" })} className="flex items-center gap-1.5 px-3 py-1.5">
                <FlaskConical className="h-3.5 w-3.5" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Lab</span>
              </button>
              <button type="button" aria-label={labInfoOpen ? "Hide what Lab is" : "What is Lab?"} aria-expanded={labInfoOpen} onClick={() => { setLabInfoOpen((v) => !v); setStubsInfoOpen(false); setStatusInfoOpen(false); }} className="flex items-center border-l border-lab/50 px-2 py-1.5">
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${labInfoOpen ? "rotate-180" : ""}`} />
              </button>
            </div>
          <div className="flex items-stretch overflow-hidden rounded-lg border border-destructive/50 bg-destructive/10 text-destructive transition-transform active:scale-95">
              <button type="button" onClick={() => void navigate({ to: "/status", search: { sport: "nfl", group: "status", player: undefined } })} className="flex items-center gap-1.5 px-3 py-1.5">
                <HeartPulse className="h-3.5 w-3.5" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Status</span>
              </button>
              <button type="button" aria-label={statusInfoOpen ? "Hide what Status is" : "What is Status?"} aria-expanded={statusInfoOpen} onClick={() => { setStatusInfoOpen((v) => !v); setLabInfoOpen(false); setStubsInfoOpen(false); }} className="flex items-center border-l border-destructive/50 px-2 py-1.5">
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${statusInfoOpen ? "rotate-180" : ""}`} />
              </button>
            </div>
          <div className="flex items-stretch overflow-hidden rounded-lg border border-primary/50 bg-primary/10 text-primary transition-transform active:scale-95">
              <button type="button" onClick={() => void navigate({ to: "/stubs" })} className="flex items-center gap-1.5 px-3 py-1.5">
                <Ticket className="h-3.5 w-3.5" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Stubs</span>
              </button>
              <button type="button" aria-label={stubsInfoOpen ? "Hide what Stubs is" : "What is Stubs?"} aria-expanded={stubsInfoOpen} onClick={() => { setStubsInfoOpen((v) => !v); setLabInfoOpen(false); setStatusInfoOpen(false); }} className="flex items-center border-l border-primary/50 px-2 py-1.5">
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${stubsInfoOpen ? "rotate-180" : ""}`} />
              </button>
            </div>
        </div>
        {labInfoOpen && (
          <p className="mx-auto mt-2 max-w-xs rounded-lg border border-lab/30 bg-surface-2 px-3 py-2 text-center text-[11px] leading-snug text-muted-foreground">
            Fantasy advice for any team — trade checks, start/sit, pickups and rankings, including Sleeper and ESPN leagues.
          </p>
        )}
        {statusInfoOpen && (
          <p className="mx-auto mt-2 max-w-xs rounded-lg border border-destructive/30 bg-surface-2 px-3 py-2 text-center text-[11px] leading-snug text-muted-foreground">
            The live injury report for every sport — who's out, questionable or back, with injury details and a body view.
          </p>
        )}
        {stubsInfoOpen && (
          <p className="mx-auto mt-2 max-w-xs rounded-lg border border-border bg-surface-2 px-3 py-2 text-center text-[11px] leading-snug text-muted-foreground">
            Your own log of every game you've been to — the score, the stadium and how it turned out.
          </p>
        )}

        {defaultPick !== "choose" && (
          <p className="mt-3 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-center text-[11px] text-primary">
            Set as default is on for {defaultPick === "live" ? "Live scores" : "Fantasy"}.
          </p>
        )}

        <Button variant="ghost" className="mt-4 h-10" onClick={() => saveDefault("choose")}>
          Ask me each time
        </Button>
      </div>
    </main>
  );
}

function ChoiceCard({
  icon: Icon,
  title,
  kicker,
  bullets,
  checked,
  onCheck,
  onOpen,
}: {
  icon: typeof Trophy;
  title: string;
  kicker: string;
  bullets: string[];
  checked: boolean;
  onCheck: () => void;
  onOpen: () => void;
}) {
  return (
    <section className="panel overflow-hidden p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2">
          <Icon className="h-5 w-5 text-primary" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{kicker}</p>
          <h2 className="text-2xl uppercase leading-none">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onCheck}
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-2 text-[10px] font-semibold uppercase tracking-wide ${
            checked ? "border-primary/50 bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"
          }`}
        >
          <Sparkles className="h-3 w-3" />
          Set default
        </button>
      </div>
      <div className="mt-3 grid gap-1.5">
        {bullets.map((b) => (
          <p key={b} className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <BarChart3 className="h-3.5 w-3.5 text-primary" /> {b}
          </p>
        ))}
      </div>
      <Button className="mt-4 h-11 w-full" onClick={onOpen}>
        Open {title}
      </Button>
    </section>
  );
}