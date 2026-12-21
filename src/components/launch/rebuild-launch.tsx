/**
 * The Rebuild launch pop-up (mounted in __root). When the site admin switches
 * Rebuild live (the launch card on the Rebuild front door), every signed-in
 * member sees this once per device: four short screens and a button into the
 * game. It is its own pop-up, separate from the Cards launch (launch-popup.tsx),
 * because that one's settings also carry the Cards 3.0 gift rules and can't be
 * pointed at something else. Never shows inside Cards, Rebuild itself or the
 * quiet screens (drafts, sign-in). The admin can preview it while Rebuild is
 * still hidden.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { ArrowLeftRight, ClipboardList, DollarSign, GraduationCap, Swords, Trophy, Users, X } from "lucide-react";

import { FieldArt } from "@/components/games/rebuild-hero";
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
  // Never in the middle of a game (a daily, a duel, a room): only on the Games front page.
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

/** Three play cards fanned out, each with its routes drawn. */
function PlayCards() {
  const cards: [string, string, string[]][] = [
    ["Slants", "Pass", ["M 14 62 L 14 44 L 34 26", "M 66 62 L 66 44 L 46 26", "M 40 66 L 40 56"]],
    ["Mesh", "Pass", ["M 14 62 L 14 50 Q 40 40 66 44", "M 66 62 L 66 52 Q 40 46 14 40", "M 40 66 L 40 22"]],
    ["Inside", "Run", ["M 40 70 L 40 30", "M 26 62 L 22 50", "M 54 62 L 58 50"]],
  ];
  return (
    <div className="g-rl-cards" aria-hidden>
      {cards.map(([name, kind, paths], i) => (
        <div key={name} className="g-rl-card" style={{ ["--i" as string]: i - 1 }}>
          <svg viewBox="0 0 80 80">
            <line x1="6" y1="62" x2="74" y2="62" className="g-rl-los" />
            {paths.map((d) => (
              <path key={d} d={d} className="g-rl-route" />
            ))}
            {[14, 30, 40, 50, 66].map((x) => (
              <circle key={x} cx={x} cy={62} r={3.4} className="g-rl-o" />
            ))}
          </svg>
          <b>{name}</b>
          <span>{kind}</span>
        </div>
      ))}
    </div>
  );
}

function FrontOffice() {
  const items = [
    [ArrowLeftRight, "Trades"],
    [GraduationCap, "The draft"],
    [DollarSign, "The cap"],
    [Users, "Free agency"],
    [ClipboardList, "Depth chart"],
    [Trophy, "Playoffs"],
  ] as const;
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
    <div className="g-rl-vs" aria-hidden>
      <div className="g-rl-side g-rl-you">
        <b>You</b>
        <span>3 drives</span>
      </div>
      <div className="g-rl-mark">
        <Swords className="h-9 w-9" />
      </div>
      <div className="g-rl-side g-rl-them">
        <b>Them</b>
        <span>3 drives</span>
      </div>
    </div>
  );
}

const SCREENS = [
  { kicker: "New in Games", title: "Rebuild", body: "Take over a real NFL team. Run the front office, then play the games yourself.", art: "field" },
  { kicker: "Jump In", title: "You play the snaps", body: "Call the play. Pull back to throw, steer the runner. On defense, take a player and go make the stop.", art: "cards" },
  { kicker: "Franchise", title: "Build it your way", body: "Real rosters, real ratings and this season's real results. Three saves, kept on your phone, season after season.", art: "office" },
  { kicker: "Online 1v1", title: "Head to head", body: "Both phones at once, three drives each. Play ranked or send a friend your code.", art: "vs" },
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
  const show = forced || auto;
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
    <div className="games-arcade g-rl fixed inset-0 z-[118] flex flex-col animate-in fade-in duration-300" role="dialog" aria-modal="true" aria-label="Rebuild is here" data-no-pull data-no-tab-swipe>
      <div className="relative flex-1 overflow-hidden">
        {s.art === "field" ? <FieldArt /> : <div className="g-rl-art" key={s.art}>{s.art === "cards" ? <PlayCards /> : s.art === "office" ? <FrontOffice /> : <Versus />}</div>}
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
            {last ? "Play Rebuild" : "Next"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
