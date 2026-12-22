import { BrandLogo } from "@/components/brand-logo";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { liveCountsQuery } from "@/lib/sports-scores-queries";
import { useDesignMode } from "@/components/design-mode";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BarChart3, ChevronDown, FlaskConical, Gamepad2, Hammer, HeartPulse, Layers, Radio, Sparkles, Ticket, Trophy } from "lucide-react";
import { packBadgeQuery } from "@/lib/packs-queries";

import { APP_NAME } from "@/lib/app-config";
import { clearEntryDefault, getEntryDefault, setEntryDefault, type EntryDestination } from "@/lib/entry-preference";
import { useAuth } from "@/lib/auth";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { Button } from "@/components/ui/button";
import { BrandSplash } from "@/components/brand-splash";
import { PublicWelcome } from "@/components/public-welcome";
import { Onboarding } from "@/components/onboarding";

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

type SectionKey = "cards" | "lab" | "status" | "stubs" | "games" | "rebuild";

const SECTION_TAGS: Array<{ key: SectionKey; label: string; icon: typeof Trophy; go: object; tone: string; panel: string; dot: string; blurb: string; points?: string[] }> = [
  {
    key: "cards", label: "Cards", icon: Layers, go: { to: "/cards", search: { view: "packs", u: undefined } },
    tone: "border-cards/50 bg-cards/10 text-cards", panel: "border-cards/30", dot: "bg-cards",
    blurb: "Collect NFL and NBA players and level them up from real games.",
    points: ["A free pack every day: NBA, NFL Offense or NFL Defense — 3 Set Cards + a Multiplier", "Your first Player Card is free", "A new set with its own design every two weeks"],
  },
  {
    key: "lab", label: "Lab", icon: FlaskConical, go: { to: "/lab" },
    tone: "border-lab/50 bg-lab/10 text-lab", panel: "border-lab/30", dot: "bg-lab",
    blurb: "Fantasy advice for any team — trade checks, start/sit, pickups and rankings, including Sleeper and ESPN leagues.",
  },
  {
    key: "status", label: "Status", icon: HeartPulse, go: { to: "/status", search: { sport: "nfl", group: "status", player: undefined } },
    tone: "border-destructive/50 bg-destructive/10 text-destructive", panel: "border-destructive/30", dot: "bg-destructive",
    blurb: "The live injury report for every sport — who's out, questionable or back, with injury details and a body view.",
  },
  {
    key: "stubs", label: "Stubs", icon: Ticket, go: { to: "/stubs" },
    tone: "border-primary/50 bg-primary/10 text-primary", panel: "border-border", dot: "bg-primary",
    blurb: "Your own log of every game you've been to — the score, the stadium and how it turned out.",
  },
  {
    key: "games", label: "Games", icon: Gamepad2, go: { to: "/games" },
    tone: "border-games/50 bg-games/10 text-games", panel: "border-games/30", dot: "bg-games",
    blurb: "Sports games built on every player since the early 2000s: draft an unbeaten season, build a player from spun skills, and daily ball-knowledge puzzles.",
    points: ["82-0, 17-0, 162-0 and more: spin a team and season, draft, play the year and the playoffs", "Build-a-Player and 1v1 against friends", "NBA, NFL, MLB, NHL, WNBA and college — daily Mystery Player, Grid and more pay BB Points"],
  },
];

/** Takes the Games tag's place for whoever can open it (everyone after launch); the daily games are in Levels then. */
const REBUILD_TAG: (typeof SECTION_TAGS)[number] = {
  key: "rebuild", label: "Rebuild", icon: Hammer, go: { to: "/rebuild" },
  tone: "border-primary/50 bg-primary/10 text-primary", panel: "border-primary/30", dot: "bg-primary",
  blurb: "Take over a real team in football, basketball, baseball or hockey and run it season after season. Or play the games yourself in Gameday.",
  points: ["Franchise: trades, contracts, the draft and the owner to answer to", "Gameday: play the computer or a real person, casual or ranked, in football and basketball", "The daily games moved to Levels: tap your BB Points at the top"],
};

function StartPage() {
  const { ready, user, profile } = useAuth();
  // Accounts made in the last day get a welcome, not a "welcome back".
  const isNew = Boolean(profile?.created_at && Date.now() - new Date(profile.created_at).getTime() < 86_400_000);
  const navigate = useNavigate();
  const [defaultPick, setDefaultPick] = useState<EntryDestination>("choose");
  const [info, setInfo] = useState<SectionKey | null>(null);
  const badge = useQuery({ ...packBadgeQuery(), enabled: Boolean(user) });
  const packReady = Boolean(badge.data?.ready);

  const tags = useRebuildAccess().allowed ? SECTION_TAGS.map((x) => (x.key === "games" ? REBUILD_TAG : x)) : SECTION_TAGS;

  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    setDefaultPick(getEntryDefault());
    // Never hold the splash longer than ~3s.
    const t = setTimeout(() => setTimedOut(true), 3000);
    return () => clearTimeout(t);
  }, []);

  // Lock page scrolling on the signed-in choice screen only — the signed-out
  // welcome page is longer and must keep scrolling.
  useEffect(() => {
    if (!user) return;
    document.documentElement.classList.add("start-screen-root");
    return () => document.documentElement.classList.remove("start-screen-root");
  }, [user]);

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
    // A fixed screen: no scrolling. Everything fits, and the section info opens as an overlay above the tags.
    <main className="h-[100dvh] overflow-hidden overscroll-none bg-background px-5 pb-[max(1rem,var(--safe-bottom))] pt-[calc(var(--safe-top,0px)+0.75rem)]">
      <Onboarding />
      <div className="mx-auto flex h-full max-w-md flex-col desk:max-w-3xl desk:pt-[8vh]">
        {/* Compact header so the four section tags and their dropdowns fit on one screen. */}
        <div className="mb-3 flex items-center justify-center gap-3 text-center">
          <BrandLogo className="h-11 w-11" />
          <div className="text-left">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">{isNew ? "Welcome to BB Sports" : "Welcome back"}</p>
            <h1 className="text-2xl desk:text-3xl font-extrabold uppercase leading-none tracking-tight">Where to start?</h1>
          </div>
        </div>

        <div className="grid gap-3 desk:grid-cols-2 desk:gap-4">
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
            live={<LiveNow onOpen={() => open("live")} />}
          />
        </div>

        {/* Cards, Lab, Status, Stubs and Games: equal tags, each with a dropdown that says what it is (Games spans the last row). */}
        <div className="relative mt-4">
        {info && <button type="button" aria-label="Close" onClick={() => setInfo(null)} className="fixed inset-0 z-10 cursor-default" />}
        <div className="relative z-20 grid grid-cols-2 gap-2 desk:grid-cols-5">
          {tags.map((t) => (
            <div key={t.key} className={`flex items-stretch overflow-hidden rounded-lg border transition-transform active:scale-95 ${t.key === "games" || t.key === "rebuild" ? "col-span-2 desk:col-span-1" : ""} ${t.tone}`}>
              <button type="button" onClick={() => void navigate(t.go as never)} className="flex min-w-0 flex-1 items-center justify-center gap-1.5 py-2">
                <t.icon className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[11px] font-bold uppercase tracking-[0.18em]">{t.label}</span>
                {t.key === "cards" && packReady && <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-cards" />}
              </button>
              <button type="button" aria-label={info === t.key ? `Hide what ${t.label} is` : `What is ${t.label}?`} aria-expanded={info === t.key} onClick={() => setInfo((v) => (v === t.key ? null : t.key))} className="flex w-9 shrink-0 items-center justify-center border-l" style={{ borderLeftColor: "inherit" }}>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${info === t.key ? "rotate-180" : ""}`} />
              </button>
            </div>
          ))}
        </div>
        {info && (() => {
          const t = tags.find((x) => x.key === info)!;
          return (
            <div className={`absolute inset-x-0 bottom-full z-20 mb-2 max-h-[45dvh] overflow-y-auto rounded-lg border bg-surface-2 px-3 py-2.5 text-[12px] leading-snug text-muted-foreground shadow-2xl ${t.panel}`}>
              <p>{t.blurb}</p>
              {t.points && (
                <ul className="mt-1.5 space-y-1">
                  {t.points.map((p) => <li key={p} className="flex gap-1.5"><span className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${t.dot}`} />{p}</li>)}
                </ul>
              )}
            </div>
          );
        })()}
        </div>

        {defaultPick !== "choose" && (
          <p className="mt-3 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-center text-[11px] text-primary">
            Set as default is on for {defaultPick === "live" ? "Live scores" : "Fantasy"}.
          </p>
        )}

        <Button variant="ghost" className="mt-auto h-10 shrink-0" onClick={() => saveDefault("choose")}>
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
  live,
}: {
  live?: ReactNode;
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
      {live}
      {/* Shorter phones drop the bullet lines so the start screen never needs to scroll. */}
      <div className="mt-3 grid gap-1.5 [@media(max-height:740px)]:hidden">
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

/** Premium design only: how many games are live right now, one tap into Scores. */
function LiveNow({ onOpen }: { onOpen: () => void }) {
  const design = useDesignMode();
  const counts: Record<string, number> | undefined = useQuery({ ...liveCountsQuery, enabled: design === "premium" }).data;
  if (design !== "premium" || !counts) return null;
  const total = Object.values(counts).reduce((a, n) => a + n, 0);
  if (!total) return null;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([sport, n]) => `${sport.toUpperCase()} ${n}`).join(" · ");
  return (
    <button type="button" onClick={onOpen} className="mt-3 flex w-full items-center gap-2 rounded-xl border border-border bg-background/40 px-3 py-2 text-left">
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-destructive" />
      <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-destructive">{total} live</span>
      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{top}</span>
    </button>
  );
}
