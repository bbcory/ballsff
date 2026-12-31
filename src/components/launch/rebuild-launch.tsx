/**
 * The Rebuild launch pop-up (mounted in __root). When the site admin switches
 * Rebuild live (the launch card on the Rebuild front door), every signed-in
 * member sees this once per device: five short screens and a button into the
 * game. It is its own pop-up, separate from the Cards launch (launch-popup.tsx),
 * because that one's settings also carry the Cards 3.0 gift rules and can't be
 * pointed at something else. Never shows inside Cards, Rebuild itself or the
 * quiet screens (drafts, sign-in). The admin can preview it while Rebuild is
 * still hidden.
 */
import { useOnePopup } from "@/components/use-one-popup";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { ArrowLeftRight, CalendarCheck, ClipboardList, DollarSign, Flame, GraduationCap, Infinity as Endless, MessageCircleQuestion, Swords, Trophy, Users, X } from "lucide-react";

import { FieldArt } from "./field-art";
import { TeamObject } from "@/components/rebuild/app/stage";
import { RankMark } from "@/components/gameday/rank-mark";
import { rankOf, TIERS } from "@/lib/gameday/ranked";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { launchShowsOn } from "@/lib/launches";
import { useQuery } from "@tanstack/react-query";
import { REBUILD_LOCAL_OPEN, rebuildPublicQuery } from "@/lib/rebuild-flag";

const OPEN = "bb-rebuild-launch-open";
const SEEN = "bb_launch_seen:rebuild";

/** Open the pop-up from anywhere (the admin's preview button). */
export function openRebuildLaunch() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(OPEN));
}

/** Where it stays out of the way: Cards has its own launch pop-up, inside Rebuild you've already found it, and a game in progress is never interrupted. */
export function rebuildLaunchShowsOn(pathname: string): boolean {
  if (/^\/(cards|rebuild)(\/|$)/.test(pathname)) return false;
  // Never in the middle of a game (a daily, a duel, a room).
  if (/^\/games\/./.test(pathname)) return false;
  return launchShowsOn({ where: "app" }, pathname);
}

function seen(): boolean {
  try {
    return window.localStorage.getItem(SEEN) === "1";
  } catch {
    return false;
  }
}

const OFFICE = [
  [ArrowLeftRight, "Trades"],
  [GraduationCap, "The draft"],
  [DollarSign, "The cap"],
  [Users, "Free agency"],
  [ClipboardList, "Depth chart"],
  [Trophy, "Playoffs"],
] as const;
/** The daily games, as they're split up in Levels. */
const DAILIES = [
  [CalendarCheck, "Today's games"],
  [Endless, "Unlimited"],
  [Swords, "1v1"],
  [MessageCircleQuestion, "Trivia night"],
  [Flame, "Streaks"],
  [Trophy, "Leaderboards"],
] as const;
function Tiles({ items }: { items: typeof OFFICE | typeof DAILIES }) {
  return (
    <div className="g-rl-office" aria-hidden>
      {items.map(([Icon, label], i) => (
        <div key={label} className="g-rl-tile" style={{ animationDelay: `${0.08 * i}s` }}>
          <Icon className="h-6 w-6" />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

function Versus() {
  return (
    <div className="relative h-[min(92vw,24rem)] w-full max-w-[26rem]" aria-hidden>
      <TeamObject sport="nfl" className="g-rl-obj absolute left-[-9%] top-[6%] w-[68%]" />
      <TeamObject sport="nba" className="g-rl-obj absolute bottom-0 right-[-4%] w-[58%]" style={{ animationDelay: ".12s" }} />
    </div>
  );
}

/** The six ranks, lowest to highest. */
function Ranks() {
  return (
    <div className="g-rl-ranks" aria-hidden>
      {TIERS.map((t, i) => (
        <div key={t.key} style={{ animationDelay: `${0.09 * i}s`, marginLeft: `${i * 7}%` }}>
          <RankMark rank={rankOf(t.key === "elite" ? t.min : t.key === "bronze" ? 920 : t.min + 110)} size={64} />
          <span>{t.label}</span>
        </div>
      ))}
    </div>
  );
}

const SCREENS = [
  { kicker: "New in BB Sports", title: "Gameday", body: "Run a real team for years, or pick one and play the game yourself. It has its own place in the app.", art: "field" },
  { kicker: "Rebuild", title: "Build it your way", body: "Football, basketball, baseball and hockey, with real rosters. You make the trades, sign the players, run the draft and answer to the owner.", art: "office" },
  { kicker: "Play Now", title: "Play the games yourself", body: "Football and basketball, against the computer or a real person with both phones live at once.", art: "vs" },
  { kicker: "Ranked", title: "Climb the ranks", body: "Six ranks in each sport and a new season every month. First place takes the champion title.", art: "ranks" },
  { kicker: "Where things went", title: "Your daily games moved", body: "Gameday has their spot in the tabs. Tap your BB Points at the top of any screen, then Games.", art: "dailies" },
] as const;

export function RebuildLaunchPopup() {
  const { user } = useAuth();
  // Only signed-in members get the pop-up, so only they ask whether Rebuild is live.
  const flag = useQuery({ ...rebuildPublicQuery, enabled: Boolean(user) });
  const isPublic = (flag.data ?? false) || REBUILD_LOCAL_OPEN;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [forced, setForced] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [at, setAt] = useState(0);

  // What this device remembers is read after mount (the server render has no storage).
  useEffect(() => setHidden(seen()), []);
  useEffect(() => {
    const on = () => (setAt(0), setForced(true));
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);

  const auto = Boolean(user) && isPublic && !hidden && rebuildLaunchShowsOn(pathname);
  const mine = useOnePopup("gameday", auto);
  const show = forced || (auto && mine);
  useEffect(() => {
    if (show) haptic("success");
  }, [show]);
  if (!show || typeof document === "undefined") return null;

  const close = () => {
    // A preview (Rebuild still hidden) is not remembered, so the real launch still shows to the admin once.
    if (isPublic) {
      setHidden(true);
      try {
        window.localStorage.setItem(SEEN, "1");
      } catch {
        /* private mode */
      }
    }
    setForced(false);
  };
  const play = () => {
    close();
    void navigate({ to: "/rebuild" });
  };
  const s = SCREENS[at] ?? SCREENS[0];
  const last = at === SCREENS.length - 1;

  return createPortal(
    <div className="games-arcade g-rl fixed inset-0 z-[118] flex flex-col animate-in fade-in duration-300" role="dialog" aria-modal="true" aria-label="Gameday is here" data-no-pull data-no-tab-swipe>
      <div className="relative flex-1 overflow-hidden">
        {s.art === "field" ? <FieldArt /> : <div className="g-rl-art" key={s.art}>{s.art === "dailies" ? <Tiles items={DAILIES} /> : s.art === "office" ? <Tiles items={OFFICE} /> : s.art === "ranks" ? <Ranks /> : <Versus />}</div>}
        <button type="button" aria-label="Close" onClick={close} className="absolute right-3 top-[calc(0.75rem+var(--safe-top,0px))] z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white">
          <X className="h-5 w-5" />
        </button>
        {!isPublic && <span className="g-chip absolute left-3 top-[calc(0.9rem+var(--safe-top,0px))] z-20">Preview · members can&apos;t see this yet</span>}
      </div>
      <div className="relative z-10 px-5 pb-[calc(1.1rem+var(--safe-bottom,0px))] pt-2" key={at}>
        <div className="g-label g-rise">{s.kicker}</div>
        <h2 className={`g-title g-chrome g-rise ${at === 0 ? "g-rb-title" : "text-[2.7rem] leading-[0.9]"}`}>{s.title}</h2>
        <p className="g-rise mt-2 min-h-[3.9rem] max-w-[22rem] text-[15px] font-semibold leading-snug text-[color:var(--g-ink)]">{s.body}</p>
        <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
          {SCREENS.map((x, i) => (
            <i key={x.art} className={`h-1.5 rounded-full transition-all ${i === at ? "w-6 bg-[color:var(--ga)]" : "w-1.5 bg-white/25"}`} />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={() => (at === 0 ? close() : setAt(at - 1))} className="g-btn g-btn-ghost px-5">
            {at === 0 ? "Later" : "Back"}
          </button>
          <button type="button" onClick={() => (last ? play() : setAt(at + 1))} className="g-btn g-btn-xl">
            {last ? "Open Gameday" : "Next"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
