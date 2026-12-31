import { useOnePopup } from "@/components/use-one-popup";
import { lazy, Suspense, useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { cardIntroQuery } from "@/lib/cards-queries";

/**
 * Root-level gate for the Cards walkthrough. It decides whether the walkthrough
 * should show and only then downloads it — the walkthrough draws live cards and
 * packs (the whole card-art engine), which every screen used to pay for on first load.
 */
const CardsIntroDialog = lazy(() => import("./cards-intro").then((m) => ({ default: m.CardsIntro })));

export const CARDS_INTRO_LOCAL_KEY = "bb-cards-intro-seen-v3";
export const CARDS_INTRO_OPEN_EVENT = "bb:cards-intro";
const QUIET = [/^\/draft/, /^\/live\/[^/]+$/, /^\/login/, /^\/admin/, /^\/start/, /^\/unlock/, /^\/live-draft/, /^\/mock-room/];

export function CardsIntroGate() {
  const { user } = useAuth();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const [wanted, setWanted] = useState(false);
  const localSeen = typeof window !== "undefined" && (() => { try { return localStorage.getItem(CARDS_INTRO_LOCAL_KEY) === "1"; } catch { return false; } })();
  const intro = useQuery({ ...cardIntroQuery(), enabled: Boolean(user) && !localSeen });

  useEffect(() => {
    const on = () => setWanted(true);
    window.addEventListener(CARDS_INTRO_OPEN_EVENT, on);
    return () => window.removeEventListener(CARDS_INTRO_OPEN_EVENT, on);
  }, []);

  const auto = Boolean(user) && !QUIET.some((r) => r.test(path)) && !localSeen && intro.data && !intro.data.seen;
  const mine = useOnePopup("cards", Boolean(auto));
  if (!wanted && !(auto && mine)) return null;
  return (
    <Suspense fallback={null}>
      <CardsIntroDialog initiallyOpen={wanted} />
    </Suspense>
  );
}
