import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Coins, MessageCircle, Sun, Trophy } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { railVisible, useDesktop } from "@/lib/desktop";
import { BrandLogo } from "@/components/brand-logo";
import { WorldToggle } from "@/components/live/world-toggle";
import { ChatTabBadge } from "@/components/chat/chat-tab-badge";

/** Width of the rail; the page shifts right by the same amount (desk:pl-60). */
export const RAIL_PAD = "desk:pl-60";

/** True when this path gets the left rail on a computer. The rail itself only appears
 *  under the `desk:` variant (CSS), so it never flashes and never reaches phones/the app. */
export function useRailShown(): boolean {
  const { user } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  return railVisible(path, Boolean(user));
}

/**
 * Computer-only left rail: brand, the section switcher stacked vertically, and a few
 * shortcuts. Hidden unless the `desk:` variant matches (wide screen + mouse, not the
 * native app), so phones, touch tablets and the App Store app never see it.
 */
export function DesktopRail() {
  const shown = useRailShown();
  const { user } = useAuth();
  // The links (and their badge/dot queries) mount only on a computer, so phones and
  // the app never run a second copy of them behind the hidden rail.
  const desktop = useDesktop();
  if (!shown) return null;
  const row = "desk-hover flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[13px] font-semibold text-muted-foreground transition-colors";
  const active = { className: "bg-primary/15 text-primary" };
  return (
    <aside
      aria-label="BB Sports sections"
      className="fixed inset-y-0 left-0 z-30 hidden w-60 desk:flex flex-col border-r border-border bg-background/95 px-3 pb-4 pt-4 backdrop-blur-md"
    >
      <Link to="/start" className="mb-5 flex items-center gap-2.5 px-2">
        <BrandLogo className="h-9 w-9" />
        <span className="font-display text-xl uppercase leading-none tracking-tight">
          BB <span className="text-primary">Sports</span>
        </span>
      </Link>
      <RailLabel>Sections</RailLabel>
      {desktop ? <WorldToggle vertical /> : null}
      {desktop && user ? (
        <>
          <RailLabel className="mt-5">You</RailLabel>
          <nav aria-label="Shortcuts" className="flex flex-col gap-0.5">
            <Link to="/today" className={row} activeProps={active}><Sun className="h-[18px] w-[18px] shrink-0" />My Day</Link>
            <Link to="/matchups" className={row} activeProps={active}><Trophy className="h-[18px] w-[18px] shrink-0" />Matchups</Link>
            <Link to="/chat" className={`relative ${row}`} activeProps={active}>
              <MessageCircle className="h-[18px] w-[18px] shrink-0" />Chats
              <span className="relative ml-auto mr-3"><ChatTabBadge /></span>
            </Link>
            <Link to="/points" className={row} activeProps={active}><Coins className="h-[18px] w-[18px] shrink-0" />BB Points</Link>
          </nav>
        </>
      ) : null}
      <div className="mt-auto px-3 text-[11px] text-muted-foreground/70">bbsports.app</div>
    </aside>
  );
}

function RailLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70 ${className}`}>{children}</p>;
}
