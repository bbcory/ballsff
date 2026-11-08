import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { BrandSplash } from "@/components/brand-splash";
import { PublicWelcome } from "@/components/public-welcome";
import { Onboarding } from "@/components/onboarding";
import { StartHome } from "@/components/start/start-home";

export const Route = createFileRoute("/start")({
  head: () => ({
    meta: [
      { title: `Home — ${APP_NAME}` },
      { name: "description", content: "Your matchups, live games, picks and cards in one place." },
      { property: "og:title", content: `Home — ${APP_NAME}` },
      { property: "og:description", content: "Your leagues as a live race, the one thing that needs you, Ask the Big Baller and one tap into every section." },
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
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    // Never hold the splash longer than ~3s.
    const t = setTimeout(() => setTimedOut(true), 3000);
    return () => clearTimeout(t);
  }, []);

  // Lock page scrolling on the signed-in screen only — the signed-out welcome
  // page is longer and must keep scrolling (the start screen scrolls inside <main>).
  useEffect(() => {
    if (!user) return;
    document.documentElement.classList.add("start-screen-root");
    return () => document.documentElement.classList.remove("start-screen-root");
  }, [user]);

  if (!ready && !timedOut) return <BrandSplash />;
  if (!user) return <PublicWelcome />;

  return (
    <main className="h-[100dvh] overflow-y-auto overscroll-contain bg-background px-[18px] pb-[max(1.5rem,var(--safe-bottom))] pt-[calc(var(--safe-top,0px)+0.75rem)]">
      <Onboarding />
      <StartHome />
    </main>
  );
}
