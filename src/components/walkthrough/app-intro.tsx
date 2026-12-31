/**
 * The first time the app is opened: "What do you want to do first?", then it takes him there, then one
 * line on getting back. Only what this person may open is listed.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Gamepad2, Layers, Radio, Trophy, UserRound, Users } from "lucide-react";
import { Guide } from "@/components/rebuild/app/guide";
import { BrandLogo } from "@/components/brand-logo";
import { APP_NAME } from "@/lib/app-config";
import { setIntro, skipHello, type Intro } from "@/lib/app-intro";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { startsSeen } from "@/components/rebuild/start/plan";
import { useAuth } from "@/lib/auth";
import { useCareerAccess } from "@/lib/career/access";
import { listCareers } from "@/lib/career/store";
import { listEverySave } from "@/lib/rebuild/app";
import { useRebuildAccess } from "@/lib/rebuild-flag";

type Pick = "franchise" | "career" | "game" | "live" | "fantasy" | "cards";

export default function AppIntro({ at }: { at: Intro }) {
  return at === "tip" ? <Tip /> : <Ask />;
}

function Ask() {
  const { user, ready } = useAuth();
  const gameday = useRebuildAccess();
  const career = useCareerAccess();
  const navigate = useNavigate();
  // Never for somebody who has been here: an account older than today, or a game saved on this phone.
  const known = !!user && !(Date.now() - Date.parse(user.created_at) < 86_400_000);
  const [saved, setSaved] = useState<boolean | null>(null);
  useEffect(() => {
    void Promise.all([listEverySave(), listCareers("nfl"), listCareers("nba")])
      .then(([a, b, c]) => a.length > 0 || [...b, ...c].some(Boolean), () => false)
      .then(setSaved);
  }, []);
  const been = ready && (known || saved === true);
  useEffect(() => {
    if (been) setIntro("done");
  }, [been]);
  if (!ready || been || saved === null || gameday.loading || career.loading) return null;

  const rows: { k: Pick; t: string; x: string; icon: typeof Trophy; show: boolean; account?: boolean }[] = [
    { k: "franchise", t: "Run a franchise", x: "Take over a real team.", icon: Trophy, show: gameday.allowed },
    { k: "career", t: "Start a career", x: "One player, high school to the Hall of Fame.", icon: UserRound, show: career.allowed },
    { k: "game", t: "Play one game", x: "Pick two teams and play.", icon: Gamepad2, show: gameday.allowed },
    { k: "live", t: "Live scores", x: "Every sport, play by play.", icon: Radio, show: true },
    { k: "fantasy", t: "Fantasy league", x: "Start one, join one, or bring yours.", icon: Users, show: true, account: true },
    { k: "cards", t: "Player cards", x: "A free pack every day.", icon: Layers, show: true, account: true },
  ];

  const go = (k: Pick) => {
    setIntro("tip");
    if (k === "franchise") skipHello();
    // Signed out, the front page's own guard would bounce a move inside the app to sign-in: load the page instead.
    if (!user) {
      if (k === "fantasy" || k === "cards") {
        try {
          if (k === "cards") sessionStorage.setItem("bb-after-login", "/cards?view=packs");
        } catch {
          /* private mode */
        }
        window.location.assign("/login?mode=signup");
      } else window.location.assign(k === "live" ? "/live?sport=nfl&tab=scores" : `/rebuild?at=${k === "game" ? "gameday" : k}`);
      return;
    }
    if (k === "live") void navigate({ to: "/live", search: { sport: "nfl", date: undefined, tab: "scores" } });
    else if (k === "cards") void navigate({ to: "/cards", search: { view: "packs", u: undefined } });
    else if (k !== "fantasy") void navigate({ to: "/rebuild", search: { at: k === "game" ? "gameday" : k } });
    // A fantasy league from here: the welcome steps on this screen are next.
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Welcome" className="fixed inset-0 z-[145] overflow-y-auto bg-background">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-5 pb-[max(1rem,var(--safe-bottom))] pt-[calc(var(--safe-top,0px)+0.75rem)]">
        <div className="flex items-center justify-between">
          <BrandLogo className="h-9 w-9" />
          <button type="button" onClick={() => setIntro("done")} className="h-11 px-2 text-sm font-semibold text-muted-foreground">
            Skip
          </button>
        </div>
        <h1 className="mt-3 font-display text-[2.4rem] uppercase leading-[0.95]">Welcome to {APP_NAME}.</h1>
        <p className="mt-2 text-[17px]">What do you want to do first?</p>
        <ul className="mt-4 grid gap-2.5">
          {rows
            .filter((r) => r.show)
            .map((r) => (
              <li key={r.k}>
                <button type="button" onClick={() => go(r.k)} className="panel flex w-full items-center gap-3.5 p-3.5 text-left active:bg-surface-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <r.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[21px] uppercase leading-none">{r.t}</span>
                    <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">
                      {r.x}
                      {r.account && !user ? " Needs a free account." : ""}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

/** The way back to everything else, wherever this screen keeps it. */
const BACK = 'header [aria-label="Back to BB Sports"], header [aria-label="Home"], header [aria-label="Section home"], header [aria-label="Gameday home"]';
function clearOne(): Element | null {
  if (document.querySelector('.ps-guide:not([data-tip]), [role="dialog"][aria-modal="true"]')) return null;
  return (
    [...document.querySelectorAll(BACK)].find((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return false;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && (el.contains(hit) || !!hit.closest("[data-tip]"));
    }) ?? null
  );
}
/** New look: he came to play a game and hasn't yet. The line about getting around comes after it. */
const gameFirst = () => arcadeOn() && startsSeen() === 0 && window.location.pathname === "/rebuild" && window.location.search.includes("at=gameday");
const TIP = [{ say: "Tap here for the rest of the app.", at: clearOne }];
const TIP_SCORES = [{ say: "The menu is up here.", at: clearOne }];

function Tip() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setOn(!gameFirst() && !!clearOne()), 700);
    return () => clearInterval(t);
  }, []);
  return on ? <Guide tip steps={window.location.pathname.startsWith("/live") ? TIP_SCORES : TIP} end="Got it" onDone={() => setIntro("done")} /> : null;
}
