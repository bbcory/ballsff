import { useEffect, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { cardIntroQuery } from "@/lib/cards-queries";
import { markCardIntroSeen } from "@/lib/cards.functions";
import { CARD_PRICE, CARD_TIERS, MOMENT_COPIES, TIER_LABEL, type CardTier } from "@/lib/cards";
import type { CardArtSpec } from "@/lib/card-art";
import { MomentArt, PlayerCardArt } from "./card-art-view";
import { SetCardArt } from "./set-card-art";
import { BOUGHT_PACKS_PER_DAY, type Finish } from "@/lib/packs";
import type { SetCardArtSpec } from "@/lib/card-art";

function sampleSet(finish: Finish): SetCardArtSpec {
  return {
    design: finish === "moment" ? "halo" : finish === "gold" ? "circuit" : "pinstripe", setName: finish === "moment" ? "Halo" : finish === "gold" ? "Circuit" : "Genesis",
    setNumber: finish === "moment" ? 5 : finish === "gold" ? 3 : 1, setColor: finish === "moment" ? "#7dd3fc" : finish === "gold" ? "#22d3ee" : "#ff7a1a",
    sport: "nba", name: "Your Player", position: "G", team: "BB", opponent: "OPP", jersey: "7", gameDate: "2026-11-05", finalScore: "W 118-110",
    statLine: { pts: 41, reb: 8, ast: 9 }, bbScore: 94.2, finish, serial: finish === "moment" ? 7 : finish === "gold" ? 12 : null,
    printRun: finish === "moment" ? 10 : finish === "gold" ? 50 : null, stamps: finish === "standard" ? [] : ["pts40"],
  };
}

const LOCAL_KEY = "bb-cards-intro-seen";
const OPEN_EVENT = "bb:cards-intro";
/** Never interrupt drafts, live games, sign-in or admin screens. */
const QUIET = [/^\/draft/, /^\/live\/[^/]+$/, /^\/login/, /^\/admin/, /^\/start/, /^\/unlock/, /^\/live-draft/];

/** Open the walkthrough from anywhere (Locker, Shop). */
export function openCardsIntro() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OPEN_EVENT));
}

function sample(tier: CardTier, i = 0): CardArtSpec {
  const names = ["Your Player", "Any Player", "Your Pick"];
  return {
    sport: i === 1 ? "nba" : "nfl", name: names[i % 3]!, position: ["WR", "SF", "QB"][i % 3]!, team: "BB", jersey: ["11", "23", "9"][i % 3]!,
    tier, progress: 0.6, xp: 0, mint: [27, 4, 112][i % 3]!, minted: [340, 980, 512][i % 3]!, season: "2026", games: 0, bestScore: 0, moments: [],
  };
}

function Steps({ onDone, onFree }: { onDone: () => void; onFree: () => void }) {
  const [step, setStep] = useState(0);
  const pages = [
    {
      title: "Player Cards are here",
      body: (
        <>
          <div className="relative mx-auto mb-4 flex h-44 w-full max-w-[280px] items-end justify-center">
            <div className="absolute left-2 top-4 w-24 -rotate-6"><PlayerCardArt spec={sample("gold", 0)} width={96} interactive={false} /></div>
            <div className="absolute right-2 top-4 w-24 rotate-6"><PlayerCardArt spec={sample("diamond", 2)} width={96} interactive={false} /></div>
            <div className="relative z-10 w-28"><PlayerCardArt spec={sample("goat", 1)} width={112} interactive={false} /></div>
          </div>
          <p>Collect any NFL or NBA player. Your card levels up from that player's real games — for good.</p>
        </>
      ),
    },
    {
      title: "It levels up from real games",
      body: (
        <ul className="space-y-2 text-left">
          <li><strong className="text-foreground">Every game counts.</strong> Each game he plays after you get the card adds XP equal to his BB Score.</li>
          <li><strong className="text-foreground">Boosts:</strong> playoff game ×2, primetime ×1.25, in your fantasy lineup ×1.25, milestone game +100.</li>
          <li><strong className="text-foreground">Get in early.</strong> XP starts the day you collect him — and Set Cards you already own count right away.</li>
        </ul>
      ),
    },
    {
      title: "8 tiers, each one better",
      body: (
        <>
          <div className="mx-auto mb-3 grid max-w-[300px] grid-cols-4 gap-1.5">
            {CARD_TIERS.map((t) => (
              <div key={t} className="text-center">
                <PlayerCardArt spec={{ ...sample(t), name: "Player", jersey: "" }} width={64} interactive={false} />
                <p className="mt-0.5 text-[9px] font-bold uppercase">{TIER_LABEL[t]}</p>
              </div>
            ))}
          </div>
          <p>Base to GOAT. Higher tiers get rarer metals and finishes, and the top tiers move. A star reaches Gold in about a season. GOAT takes years.</p>
        </>
      ),
    },
    {
      title: "Open packs every day",
      body: (
        <>
          <div className="relative mx-auto mb-3 flex h-40 w-full max-w-[260px] items-end justify-center">
            <div className="absolute left-4 top-3 w-20 -rotate-6"><SetCardArt spec={sampleSet("foil")} width={80} interactive={false} /></div>
            <div className="absolute right-4 top-3 w-20 rotate-6"><SetCardArt spec={sampleSet("gold")} width={80} interactive={false} /></div>
            <div className="relative z-10 w-24"><SetCardArt spec={sampleSet("moment")} width={96} interactive={false} /></div>
          </div>
          <ul className="space-y-2 text-left">
            <li><strong className="text-foreground">1 free pack a day,</strong> plus up to {BOUGHT_PACKS_PER_DAY} more for BB Points. Odds are shown before you open.</li>
            <li><strong className="text-foreground">3 Set Cards + 1 Multiplier.</strong> Set Cards are real games — Standard, Foil, Gold or Moment.</li>
            <li><strong className="text-foreground">They level up his Player Card.</strong> More cards and more sets multiply it.</li>
          </ul>
        </>
      ),
    },
    {
      title: "A new set every two weeks",
      body: (
        <ul className="space-y-2 text-left">
          <li><strong className="text-foreground">Every set has its own design</strong> and retires for good when it ends.</li>
          <li><strong className="text-foreground">Multiplier Cards</strong> boost one stat for a player's next game — put a Blocks card on your best shot-blocker.</li>
          <li><strong className="text-foreground">Your mint number</strong> on a Player Card never changes. #1 is the first person ever to own that player.</li>
        </ul>
      ),
    },
    {
      title: "Moment Cards: 10 copies",
      body: (
        <>
          <MomentArt
            className="mx-auto mb-3"
            width={280}
            interactive={false}
            spec={{ sport: "nba", name: "Big Night", position: "PG", team: "BB", opponent: "OPP", gameDate: "2026-11-05", finalScore: "W 121-114", rarity: "historic", bbScore: 98.1, milestone: "Triple-double", headline: "", statLine: { pts: 44, reb: 12, ast: 11, stl: 3, fg3m: 7 }, copyNo: 1, copies: MOMENT_COPIES }}
          />
          <p>When a player has one of the biggest games of the night, a Moment Card drops: {MOMENT_COPIES} copies to claim for 24 hours and 5 hidden in packs. Own his card and you'll hear about it an hour before claiming opens.</p>
        </>
      ),
    },
    {
      title: "Your first card is free",
      body: (
        <p>
          Pick any player — it's on us. After that, cards are {CARD_PRICE.nfl} BB Points for NFL and {CARD_PRICE.nba} for NBA.
          BB Points are earned in the app, can't be bought and have no cash value. Cards can't be traded.
        </p>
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
      <h2 className="text-center font-display text-3xl uppercase leading-none">{page.title}</h2>
      <div className="mt-3 min-h-[220px] text-center text-[14px] leading-relaxed text-muted-foreground">{page.body}</div>
      <div className="mt-4 flex gap-2">
        {step > 0 && (
          <Button type="button" variant="secondary" className="w-12 shrink-0" aria-label="Back" onClick={() => setStep(step - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}
        {last ? (
          <Button type="button" className="flex-1" onClick={onFree}>Pick my free card</Button>
        ) : (
          <Button type="button" className="flex-1" onClick={() => setStep(step + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
        )}
      </div>
      {last && <Button type="button" variant="ghost" className="mt-1" onClick={onDone}>Later</Button>}
    </div>
  );
}

/** One-time walkthrough of Player Cards; reopenable with openCardsIntro(). */
export function CardsIntro() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const quiet = QUIET.some((r) => r.test(path));
  const [manual, setManual] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const localSeen = typeof window !== "undefined" && (() => { try { return localStorage.getItem(LOCAL_KEY) === "1"; } catch { return false; } })();
  const intro = useQuery({ ...cardIntroQuery(), enabled: Boolean(user) && !localSeen });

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
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-background/80 px-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Player Cards">
      <div className="relative max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-border bg-surface-1 p-5 shadow-2xl">
        <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-2">
          <X className="h-4 w-4" />
        </button>
        <Steps
          onDone={close}
          onFree={() => {
            close();
            void navigate({ to: "/shop", search: { section: "cards" } as never });
          }}
        />
      </div>
    </div>
  );
}
