import { useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { Ticket } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { StubsShell, StubsSplash } from "@/components/stubs/stubs-ui";

export const Route = createFileRoute("/stubs")({
  component: StubsLayout,
});

/** Stubs is its own section: own splash, own sign-in wall, then its screens. */
function StubsLayout() {
  const { ready, user } = useAuth();
  const [timedOut, setTimedOut] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 3000);
    return () => clearTimeout(t);
  }, []);

  if (!ready && !timedOut) return <StubsSplash />;
  if (!user) {
    return (
      <StubsShell title="Stubs" subtitle="Every game you've been to">
        <section className="mt-10 rounded-2xl border border-border bg-surface-1 p-6 text-center">
          <Ticket className="mx-auto h-10 w-10 -rotate-12 text-primary" />
          <h2 className="mt-3 font-display text-2xl uppercase">Sign in to see your stubs</h2>
          <p className="mt-1 text-sm text-muted-foreground">Your games are private and saved to your account.</p>
          <Button asChild className="mt-5 h-11 w-full">
            <Link to="/login" onClick={() => sessionStorage.setItem("bb-after-login", path)}>Sign in</Link>
          </Button>
        </section>
      </StubsShell>
    );
  }
  return <Outlet />;
}
