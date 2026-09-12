import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Shield } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { espnLeagueQuery } from "@/lib/espn-queries";
import {
  DEMO_PASSWORD,
  DEMO_USERNAME,
  ensureDemoAccount,
  registerAccount,
} from "@/lib/account.functions";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { demo?: "1" } =>
    search["demo"] === "1" || search["demo"] === 1 ? { demo: "1" } : {},
  head: () => ({
    meta: [
      { title: "Sign in — Balls League" },
      {
        name: "description",
        content: "Sign in to the private Balls League fantasy football companion app.",
      },
      { property: "og:title", content: "Sign in — Balls League" },
      { property: "og:description", content: "Private league access for Balls League members." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { demo } = useSearch({ from: "/login" });
  const navigate = useNavigate();
  const { user, ready, signIn, refresh } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [teamId, setTeamId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: espn } = useQuery(espnLeagueQuery);
  const createAccount = useServerFn(registerAccount);
  const seedDemo = useServerFn(ensureDemoAccount);

  useEffect(() => {
    if (ready && user) void navigate({ to: "/", replace: true });
  }, [ready, user, navigate]);

  useEffect(() => {
    if (demo !== "1") return;
    setUsername(DEMO_USERNAME);
    setPassword(DEMO_PASSWORD);
    void seedDemo({});
  }, [demo, seedDemo]);

  const submit = async () => {
    if (!username.trim() || !password) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        await createAccount({
          data: {
            username: username.trim(),
            password,
            displayName: displayName.trim() || username.trim(),
            espnTeamId: teamId,
          },
        });
      }
      await signIn(username, password);
      await refresh();
      toast.success(mode === "signup" ? "Account created" : "Welcome back");
      void navigate({ to: "/", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-2">
            <Shield className="h-7 w-7 text-primary" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold uppercase tracking-tight">Balls League</h1>
          <p className="mt-1 text-sm text-muted-foreground">Private league. Members only.</p>
        </div>

        {demo === "1" && (
          <div className="mt-5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-foreground">
            Demo login filled in for you — just tap Sign in.
          </div>
        )}

        <div className="mt-6 space-y-3">
          <Field label="Username">
            <Input
              value={username}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              onChange={(e) => setUsername(e.target.value)}
              placeholder="corybuckees"
            />
          </Field>

          {mode === "signup" && (
            <>
              <Field label="Display name">
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Cory"
                />
              </Field>
              <Field label="Your team">
                <select
                  value={teamId ?? ""}
                  onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : null)}
                  className="h-11 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm"
                >
                  <option value="">Pick your team…</option>
                  {(espn?.teams ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}

          <Field label="Password">
            <Input
              type="password"
              value={password}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void submit();
              }}
              placeholder="••••••••"
            />
          </Field>

          <Button className="h-11 w-full" disabled={busy} onClick={() => void submit()}>
            {busy ? "One sec…" : mode === "signup" ? "Create account" : "Sign in"}
          </Button>

          <button
            type="button"
            onClick={() => setMode((m) => (m === "signin" ? "signup" : "signin"))}
            className="w-full py-2 text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground"
          >
            {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </div>
      </div>

      <p className="mt-6 text-center text-[11px] text-muted-foreground">
        <Link to="/privacy" className="underline">
          Privacy
        </Link>
        {" · "}
        <Link to="/terms" className="underline">
          Terms
        </Link>
        {" · "}
        <Link to="/support" className="underline">
          Support
        </Link>
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}
