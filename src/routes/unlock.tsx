import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Lock, Shield } from "lucide-react";

import { unlockLeague } from "@/lib/league.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/unlock")({
  head: () => ({
    meta: [
      { title: "Enter the League — Private League HQ" },
      {
        name: "description",
        content: "Private fantasy football league companion. Members only — enter the league password to continue.",
      },
      { property: "og:title", content: "Enter the League — Private League HQ" },
      { property: "og:description", content: "Members-only fantasy football league companion." },
    ],
  }),
  component: UnlockPage,
});

function UnlockPage() {
  const router = useRouter();
  const unlock = useServerFn(unlockLeague);
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(false);
    try {
      const result = await unlock({ data: { password } });
      if (result.ok) {
        await router.invalidate();
        await router.navigate({ to: "/" });
      } else {
        setError(true);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="hero-surface flex min-h-screen items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-2 shadow-[var(--shadow-glow)]">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-3xl font-extrabold uppercase tracking-tight">League HQ</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Private league companion. Rosters, picks, rankings and trades.
          </p>
        </div>

        <form onSubmit={onSubmit} className="panel space-y-4 p-6">
          <div className="space-y-2">
            <label htmlFor="password" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              League password
            </label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 bg-surface-2"
            />
          </div>
          {error && <p className="text-sm text-destructive">That password isn't right. Try again.</p>}
          <Button type="submit" disabled={pending || !password} className="h-11 w-full font-semibold">
            <Lock className="mr-2 h-4 w-4" />
            {pending ? "Checking…" : "Enter the league"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Commissioners use the commissioner password for edit access.
          </p>
        </form>
      </div>
    </main>
  );
}
