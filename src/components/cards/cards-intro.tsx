/**
 * The Cards walkthrough. Shows once for everyone (again for anyone who saw the
 * old one before Cards 2.0), and can be reopened with openCardsIntro(). It ends
 * on today's actions: open the free pack now, claim the free Player Card.
 */
import { useEffect, useState } from "react";
import { AUTO_OPEN_KEY } from "./card-views";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Gift, Sparkles, X, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { cardIntroQuery } from "@/lib/cards-queries";
import { markCardIntroSeen } from "@/lib/cards.functions";
import { CARD_PRICE, MOMENT_COPIES, type CardTier } from "@/lib/cards";
import { BOUGHT_PACKS_PER_DAY, FINISHES, FINISH_LABEL, FINISH_ODDS, type CardSetInfo, type Finish, type SetDesign } from "@/lib/packs";
import type { CardArtSpec, SetCardArtSpec } from "@/lib/card-art";
import { PlayerCardArt } from "./card-art-view";
import { MultiplierArt, PackArt, SetCardArt } from "./set-card-art";

const LOCAL_KEY = "bb-cards-intro-seen-v3";
const OPEN_EVENT = "bb:cards-intro";
/** Packs tab opens today's free pack right away when this is set. */
export { AUTO_OPEN_KEY };
/** Never interrupt drafts, live games, sign-in or admin screens. */
const QUIET = [/^\/draft/, /^\/live\/[^/]+$/, /^\/login/, /^\/admin/, /^\/start/, /^\/unlock/, /^\/live-draft/, /^\/mock-room/];

/** Open the walkthrough from anywhere (Locker, Shop). */
export function openCardsIntro() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OPEN_EVENT));
}

const FALLBACK_SET = { name: "Genesis", number: 1, color: "#ff7a1a", design: "pinstripe" as SetDesign, tagline: "Where it starts." };

function samplePlayer(tier: CardTier, i = 0): CardArtSpec {
  return {
    sport: i === 1 ? "nba" : "nfl", name: ["Your Player", "Any Player", "Your Pick"][i % 3]!, position: ["WR", "SF", "QB"][i % 3]!, team: "BB",
    jersey: ["11", "23", "9"][i % 3]!, tier, progress: 0.6, xp: 0, mint: [27, 4, 112][i % 3]!, minted: [340, 980, 512][i % 3]!, season: "2026",
    games: 0, bestScore: 0, moments: [], teamColor: ["#fb4f14", "#552583", "#006778"][i % 3],
  };
}

function sampleSet(set: { name: string; number: number; color: string; design: SetDesign }, finish: Finish, i = 0): SetCardArtSpec {
  return {
    design: set.design, setName: set.name, setNumber: set.number, setColor: set.color, sport: "nba", name: ["Big Night", "Your Guy", "Clutch Game", "Career High"][i % 4]!,
    position: "G", team: "BB", opponent: "OPP", jersey: ["7", "3", "11", "0"][i % 4]!, teamColor: ["#1d428a", "#ce1141", "#007a33", "#5a2d81"][i % 4],
    gameDate: "2026-11-05", finalScore: "W 118-110 vs OPP", statLine: { pts: 41, reb: 8, ast: 9, fg3m: 6 }, bbScore: 94.2, finish,
    serial: finish === "moment" ? 7 : finish === "goldfoil" ? 12 : finish === "ice" ? 88 : finish === "super" ? 3 : null, printRun: finish === "moment" ? 10 : finish === "goldfoil" ? 50 : finish === "ice" ? 250 : finish === "super" ? 10 : null, stamps: finish === "base" ? [] : ["pts40"],
  };
}

function Steps({
  set,
  freeLeft,
  freeCard,
  onOpenPack,
  onFreeCard,
  onDone,
}: {
  set: { name: string; number: number; color: string; design: SetDesign; tagline: string } | null;
  freeLeft: number;
  freeCard: boolean;
  onOpenPack: () => void;
  onFreeCard: () => void;
  onDone: () => void;
}) {
  const [step, setStep] = useState(0);
  const s = set ?? FALLBACK_SET;
  const packSet: CardSetInfo = { id: "intro", number: s.number, name: s.name, design: s.design, color: s.color, tagline: s.tagline, startsOn: "", endsOn: "", approved: true, legacy: false };
  const packReady = Boolean(set) && freeLeft > 0;

  const pages = [
    {
      kicker: "New in BB Sports",
      title: "Packs are here",
      body: (
        <>
          <div className="relative mx-auto mb-4 flex h-56 w-full max-w-[300px] items-center justify-center">
            <div aria-hidden className="absolute inset-0 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${s.color}66, transparent 70%)` }} />
            <div className="absolute left-0 top-8 w-[84px] -rotate-12"><SetCardArt spec={sampleSet(s, "holo", 1)} width={84} interactive={false} /></div>
            <div className="absolute right-0 top-8 w-[84px] rotate-12"><SetCardArt spec={sampleSet(s, "goldfoil", 2)} width={84} interactive={false} /></div>
            <div className="relative z-10 w-[118px] animate-[packFloat_3.4s_ease-in-out_infinite]">
              <PackArt spec={{ design: packSet.design, setName: packSet.name, setNumber: packSet.number, setColor: packSet.color, tagline: packSet.tagline, sport: "nba" }} width={118} interactive={false} />
            </div>
          </div>
          <p>Open a <strong className="text-foreground">free pack every day</strong>. Each one has <strong className="text-foreground">3 Set Cards</strong> from real games and a <strong className="text-foreground">Multiplier Card</strong> — and they level up your Player Cards.</p>
        </>
      ),
    },
    {
      kicker: "How it works",
      title: "Collect. Level up. Repeat.",
      body: (
        <div className="space-y-3 text-left">
          <div className="flex items-center gap-3">
            <div className="w-14 shrink-0"><PlayerCardArt spec={samplePlayer("gold", 1)} width={56} interactive={false} /></div>
            <p><strong className="text-foreground">Player Card</strong> — yours forever with your mint number. Earns BB Points from every game he plays, and earns more as it levels up from Bronze (1x) to Eclipse (5x). Your first two are free.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-14 shrink-0"><SetCardArt spec={sampleSet(s, "moment", 0)} width={56} interactive={false} /></div>
            <p><strong className="text-foreground">Set Cards</strong> — real games from packs. Every one you own of a player adds XP to his Player Card. More cards and more sets multiply it.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-14 shrink-0"><MultiplierArt spec={{ sport: "nba", stat: "blk", finish: "holo", strength: 1.5, setColor: s.color }} width={56} interactive={false} /></div>
            <p><strong className="text-foreground">Multipliers</strong> — put one on a Player Card. His next game, that stat (blocks, assists, rushing yards…) earns bonus XP.</p>
          </div>
        </div>
      ),
    },
    {
      kicker: "Rarer is better",
      title: "Eleven finishes",
      body: (
        <>
          <div className="mx-auto mb-3 grid max-w-[320px] grid-cols-4 gap-1.5">
            {(["base", "holo", "ice", "glass", "nebula", "goldfoil", "molten", "black"] as const).filter((f) => FINISHES.includes(f)).map((f, i) => (
              <div key={f} className="text-center">
                <SetCardArt spec={sampleSet(s, f, i)} width={70} interactive={false} />
                <p className="mt-1 text-[10px] font-bold uppercase">{FINISH_LABEL[f]}</p>
                <p className="text-[9px] text-muted-foreground">{(FINISH_ODDS[f] * 100).toFixed(FINISH_ODDS[f] >= 0.05 ? 0 : FINISH_ODDS[f] >= 0.001 ? 1 : 2)}%</p>
              </div>
            ))}
          </div>
          <p>The finish is the rarity: it's the foil the card is printed with, and it moves when you tilt. Etch (250), Stained Glass (150), Nebula (99), Gold (50), Molten (25) and Apex (10) are numbered, and a Black 1/1 is the only copy of that game ever. Inserts like City Lights, Boom, Milestone, Rookie, Duo and Holiday are special designs that can come in any finish. Moments — the biggest games of the night — have {MOMENT_COPIES * 2}: {MOMENT_COPIES} to claim and {MOMENT_COPIES} hidden in packs. Odds are published and the same for everyone, and a new set with its own design drops every two weeks.</p>
        </>
      ),
    },
    {
      kicker: "Today",
      title: packReady ? "Your free pack is ready" : "Get started",
      body: (
        <div className="space-y-3 text-left">
          <div className="rounded-2xl border p-3" style={{ borderColor: `${s.color}88`, background: `linear-gradient(135deg, ${s.color}33, transparent 75%)` }}>
            <p className="flex items-center gap-1.5 font-semibold text-foreground"><Gift className="h-4 w-4" style={{ color: s.color }} /> Daily free pack</p>
            <p className="mt-0.5 text-[13px]">{packReady ? `Today's ${s.name} pack is waiting. Open it now — a new free one every day.` : set ? "You've opened today's free pack. A new one is ready tomorrow." : "Packs open as soon as the first set goes live."}</p>
            <p className="mt-1 text-[11px]">Pick an NBA, NFL Offense or NFL Defense pack. Up to {BOUGHT_PACKS_PER_DAY} more a day with BB Points — Defense packs cost 75 less.</p>
          </div>
          {freeCard && (
            <div className="rounded-2xl border border-primary/60 bg-primary/10 p-3">
              <p className="flex items-center gap-1.5 font-semibold text-foreground"><Sparkles className="h-4 w-4 text-primary" /> Your first two Player Cards are free</p>
              <p className="mt-0.5 text-[13px]">Pick any NFL or NBA player. Every Set Card you pull of him levels it up. After that they're {CARD_PRICE.nfl} (NFL) or {CARD_PRICE.nba} (NBA) BB Points.</p>
            </div>
          )}
          <p className="flex items-start gap-1.5 text-[11px]"><Zap className="mt-0.5 h-3.5 w-3.5 shrink-0" /> BB Points are earned in the app, can't be bought and have no cash value. Cards can be traded with other collectors — never for money or BB Points.</p>
        </div>
      ),
    },
  ];
  const last = step === pages.length - 1;
  const page = pages[step]!;
  return (
    <div className="flex flex-col">
      <div className="mb-3 flex justify-center gap-1.5" aria-hidden>
        {pages.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-primary" : "w-1.5 bg-muted"}`} />)}
      </div>
      <p className="text-center text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: s.color }}>{page.kicker}</p>
      <h2 className="text-center font-display text-3xl uppercase leading-none">{page.title}</h2>
      <div className="mt-3 min-h-[240px] text-center text-[14px] leading-relaxed text-muted-foreground">{page.body}</div>
      {last ? (
        <div className="mt-4 grid gap-2">
          {packReady && <Button type="button" className="h-12 text-base" onClick={onOpenPack}><Gift className="h-5 w-5" /> Open my free pack</Button>}
          {freeCard && <Button type="button" variant={packReady ? "secondary" : "default"} className="h-11" onClick={onFreeCard}><Sparkles className="h-4 w-4" /> Claim my free Player Card</Button>}
          {!packReady && !freeCard && <Button type="button" className="h-11" onClick={onOpenPack}>Go to packs</Button>}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="w-12 shrink-0" aria-label="Back" onClick={() => setStep(step - 1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button type="button" variant="ghost" className="flex-1" onClick={onDone}>Later</Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          {step > 0 && (
            <Button type="button" variant="secondary" className="w-12 shrink-0" aria-label="Back" onClick={() => setStep(step - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" className="flex-1" onClick={() => setStep(step + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
        </div>
      )}
      {!last && packReady && (
        <button type="button" onClick={onOpenPack} className="mt-2 text-center text-[12px] font-semibold text-primary">Skip — open my free pack</button>
      )}
    </div>
  );
}

/** One-time walkthrough of Cards; reopenable with openCardsIntro(). */
export function CardsIntro({ initiallyOpen = false }: { initiallyOpen?: boolean } = {}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const quiet = QUIET.some((r) => r.test(path));
  const [manual, setManual] = useState(initiallyOpen);
  const [dismissed, setDismissed] = useState(false);
  const localSeen = typeof window !== "undefined" && (() => { try { return localStorage.getItem(LOCAL_KEY) === "1"; } catch { return false; } })();
  const intro = useQuery({ ...cardIntroQuery(), enabled: Boolean(user) && (!localSeen || manual) });

  useEffect(() => {
    const on = () => setManual(true);
    window.addEventListener(OPEN_EVENT, on);
    return () => window.removeEventListener(OPEN_EVENT, on);
  }, []);

  const auto = Boolean(user) && !quiet && !localSeen && !dismissed && intro.data && !intro.data.seen;
  if (!manual && !auto) return null;

  const close = () => {
    setManual(false);
    setDismissed(true);
    try { localStorage.setItem(LOCAL_KEY, "1"); } catch { /* private mode */ }
    if (user) void markCardIntroSeen().then(() => qc.invalidateQueries({ queryKey: ["cards", "intro"] })).catch(() => null);
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-background/80 px-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Cards">
      <div className="relative max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-border bg-surface-1 p-5 shadow-2xl">
        <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-2">
          <X className="h-4 w-4" />
        </button>
        <Steps
          set={intro.data?.pack.set ? { ...intro.data.pack.set, design: intro.data.pack.set.design as SetDesign } : null}
          freeLeft={intro.data?.pack.freeLeft ?? 0}
          freeCard={user ? (intro.data?.freeAvailable ?? false) : true}
          onDone={close}
          onOpenPack={() => {
            close();
            try { sessionStorage.setItem(AUTO_OPEN_KEY, "1"); } catch { /* private mode */ }
            void navigate({ to: "/cards", search: { view: "packs", u: undefined } });
          }}
          onFreeCard={() => {
            close();
            void navigate({ to: "/cards", search: { view: "players", u: undefined } });
          }}
        />
      </div>
    </div>
  );
}
