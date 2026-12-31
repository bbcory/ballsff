/**
 * The late part of the app shell (Dec 14, 2026 speed pass, Phase 2).
 *
 * Everything here used to be imported by routes/__root.tsx and so was part of the code every launch
 * had to download and run before the first screen: pop-ups, watchers and prompts that only CHECK
 * whether they have something to show, and hosts that sit closed until something opens them. It is
 * now one separate file that loads after the first screen (RootLate in __root.tsx decides when).
 *
 * Rules for this file:
 *  - A component that draws cards, packs or boxes must not be imported here directly. Put a tiny
 *    check here (see GiftBoxGate, ShareGate) and load the real thing when the check says yes.
 *  - Each component keeps its own behavior. Nothing here changes what a pop-up does, only when
 *    its code arrives.
 *  - If a host is opened by a window event, add the event name to lib/late-events.ts so a request
 *    fired before this file loads is replayed.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { introRunning, useIntro } from "@/lib/app-intro";
import { ActivityTracker } from "@/lib/activity";
import { giftBoxQuery } from "@/lib/gift-box-query";
import { releaseLateEvents } from "@/lib/late-events";
import { joinSwitches, takeSwitchLine } from "@/lib/switches";
import { SHARE_EVENT } from "@/components/chat/share-button";
import { WhatsNewPopup } from "@/components/whats-new/whats-new-popup";
import { CardsIntroGate } from "@/components/cards/cards-intro-gate";
import { GetAppBanner } from "@/components/get-app-banner";
import { WarmScreens } from "@/components/warm-screens";
import { AdminFindHost } from "@/components/admin/admin-find";
import { CelebrationHost } from "@/components/celebration";
import { SeasonFinalePrompt } from "@/components/finale/finale-banner";
import { SeasonRevealGate } from "@/components/season-reveal/season-reveal-gate";
import { BracketPrompt } from "@/components/brackets/brackets-promo";
import { DraftJoinWatcher } from "@/components/draft/draft-join-watcher";
import { DraftNightPrompt } from "@/components/draft-night/draft-prompts";
import { LaunchPopup } from "@/components/launch/launch-popup";
import { RebuildLaunchPopup } from "@/components/launch/rebuild-launch";
import { NotificationBanner } from "@/components/notifications/notification-banner";
import { SpeedSwitchSync } from "@/components/speed-switch-sync";
import { useLaunchState } from "@/components/launch-state";

const GiftBoxPopup = lazy(() => import("@/components/cards/gift-box-popup").then((m) => ({ default: m.GiftBoxPopup })));
const ShareHost = lazy(() => import("@/components/chat/share-sheet").then((m) => ({ default: m.ShareHost })));

/** Runs its callback once, after everything rendered before it in the same boundary has mounted. */
function Then({ run }: { run: () => void }) {
  useEffect(run, [run]);
  return null;
}

/**
 * Loads `children` the first time one of `events` fires, then hands the event to it. Until then
 * nothing but a listener exists.
 */
function OnEvent({ events, children }: { events: readonly string[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const waiting = useRef<Array<{ type: string; detail: unknown }>>([]);
  useEffect(() => {
    if (open) return;
    const on = (e: Event) => { waiting.current.push({ type: e.type, detail: (e as CustomEvent).detail }); setOpen(true); };
    for (const name of events) window.addEventListener(name, on);
    return () => { for (const name of events) window.removeEventListener(name, on); };
  }, [open, events]);
  const replay = useRef(() => {
    const list = waiting.current;
    waiting.current = [];
    for (const e of list) window.dispatchEvent(new CustomEvent(e.type, { detail: e.detail }));
  }).current;
  if (!open) return null;
  return <Suspense fallback={null}>{children}<Then run={replay} /></Suspense>;
}

const SHARE_EVENTS = [SHARE_EVENT] as const;

/** The gift-box pop-up draws a 3D box; its code loads only when a gift is actually waiting. */
function GiftBoxGate() {
  const { user } = useAuth();
  const q = useQuery(giftBoxQuery(user?.id ?? null));
  if (!q.data?.box || !q.data?.set) return null;
  return <Suspense fallback={null}><GiftBoxPopup /></Suspense>;
}

export default function RootLateParts() {
  // One request fetches the answers the checks below would each ask for (launch-state.tsx).
  // Everything mounts together once it is back, so held open-requests are replayed exactly once.
  const seeded = useLaunchState();
  return seeded ? <Parts /> : null;
}

function Parts() {
  // Parents' effects run after their children's: every listener below is in place by now.
  useEffect(() => { releaseLateEvents(); }, []);
  // (New look: the two sports' Sound and Vibration became one; said once to whoever had something off.)
  useEffect(() => {
    joinSwitches();
    const t = window.setTimeout(() => {
      const line = takeSwitchLine();
      if (line) void import("sonner").then(({ toast }) => toast(line, { duration: 9000 }));
    }, 2500);
    return () => window.clearTimeout(t);
  }, []);
  // Pop-ups wait until the first-time welcome is over.
  const quiet = introRunning(useIntro());
  return (
    <>
      <SpeedSwitchSync />
      <ActivityTracker />
      <DraftJoinWatcher />
      {!quiet && <DraftNightPrompt />}
      {!quiet && <GiftBoxGate />}
      {!quiet && <LaunchPopup />}
      {!quiet && <RebuildLaunchPopup />}
      {!quiet && <NotificationBanner />}
      <WarmScreens />
      <CelebrationHost />
      <OnEvent events={SHARE_EVENTS}><ShareHost /></OnEvent>
      <AdminFindHost />
      {!quiet && <SeasonFinalePrompt />}
      {!quiet && <SeasonRevealGate />}
      {!quiet && <BracketPrompt />}
      {!quiet && <GetAppBanner />}
      {!quiet && <WhatsNewPopup />}
      {!quiet && <CardsIntroGate />}
    </>
  );
}
