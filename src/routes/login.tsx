import { BrandLogo } from "@/components/brand-logo";
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { rememberedUsername, useAuth } from "@/lib/auth";
import { getEntryDefault } from "@/lib/entry-preference";
import { safeReturnPath } from "@/lib/growth";
import {
  DEMO_PASSWORD,
  DEMO_USERNAME,
  ensureDemoAccount,
  registerAccount,
  tidyUsername,
  usernameProblem,
  USERNAME_MAX,
  USERNAME_RULE,
} from "@/lib/account.functions";
import { resetPasswordWithCode } from "@/lib/recovery.functions";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { demo?: "1"; mode?: "signup" } => ({
    ...(search["demo"] === "1" || search["demo"] === 1 ? { demo: "1" as const } : {}),
    ...(search["mode"] === "signup" ? { mode: "signup" as const } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Sign in — BB Sports" },
      {
        name: "description",
        content: "Sign in or create your BB Sports account for fantasy leagues, friends and personalized sports alerts.",
      },
      { property: "og:title", content: "Sign in — BB Sports" },
      { property: "og:description", content: "Your leagues, friends and personalized sports alerts on BB Sports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { demo, mode: initialMode } = useSearch({ from: "/login" });
  const navigate = useNavigate();
  const { user, ready, signIn, refresh } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">(initialMode ?? "signin");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const createAccount = useServerFn(registerAccount);
  const seedDemo = useServerFn(ensureDemoAccount);
  const resetWithCode = useServerFn(resetPasswordWithCode);

  const openPreferredStart = () => {
    const back = safeReturnPath(sessionStorage.getItem("bb-after-login"));
    sessionStorage.removeItem("bb-after-login");
    if (back) {
      // Validated same-origin deep link, including invite code and sport scope.
      window.location.replace(back);
      return;
    }
    const pref = getEntryDefault();
    if (pref === "live") void navigate({ to: "/live", search: { sport: "nfl", date: undefined, tab: "scores" }, replace: true });
    else if (pref === "fantasy") void navigate({ to: "/", replace: true });
    else void navigate({ to: "/start", replace: true });
  };

  useEffect(() => {
    if (ready && user) openPreferredStart();
  }, [ready, user]);

  useEffect(() => {
    const last = rememberedUsername();
    if (last) setUsername(last);
  }, []);

  useEffect(() => {
    if (demo !== "1") return;
    setUsername(DEMO_USERNAME);
    setPassword(DEMO_PASSWORD);
    void seedDemo({});
  }, [demo, seedDemo]);

  const submit = async () => {
    if (!username.trim() || !password) return;
    if (mode === "signup") {
      const problem = usernameProblem(username);
      if (problem) {
        toast.error(problem);
        return;
      }
      if (password.length < 8) {
        toast.error("Password must be at least 8 characters.");
        return;
      }
      if (!acceptedTerms) {
        toast.error("Please accept the Terms and Privacy Policy.");
        return;
      }
    }
    if (mode === "reset") {
      if (!recoveryCode.trim()) return;
      if (password.length < 8) {
        toast.error("Use at least 8 characters for the new password.");
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === "reset") {
        await resetWithCode({ data: { username, code: recoveryCode, password } });
        setRecoveryCode("");
        toast.success("Password changed. Make a new recovery code in Password & security.");
      }
      if (mode === "signup") {
        await createAccount({
          data: {
            username: tidyUsername(username),
            password,
            displayName: displayName.trim() || tidyUsername(username),
            espnTeamId: null,
            acceptedTerms: true,
          },
        });
      }
      await signIn(username, password, remember);
      await refresh();
      if (mode !== "reset") toast.success(mode === "signup" ? "Account created" : "Welcome back");
      openPreferredStart();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background px-5 pt-[max(2rem,var(--safe-top))] pb-[max(1.5rem,var(--safe-bottom))]">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-20 w-20" />
          <h1 className="mt-4 text-2xl font-extrabold uppercase tracking-tight">BB Sports</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sports and Fantasy your way</p>
        </div>

        {demo === "1" && (
          <div className="mt-5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-foreground">
            Demo login filled in for you — just tap Sign in.
          </div>
        )}

        <div className="mt-6 space-y-3">
          <Button asChild variant="outline" className="w-full"><Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }}>Explore scores without an account</Link></Button>
          <Field label="Username">
            <Input
              value={username}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              maxLength={mode === "signup" ? USERNAME_MAX : 64}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
            />
          </Field>
          {mode === "signup" && (
            <p className="-mt-1 text-[11px] text-muted-foreground">{USERNAME_RULE}</p>
          )}

          {mode === "signup" && (
            <>
              <Field label="Display name">
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="User"
                />
              </Field>
            </>
          )}

          {mode === "reset" && (
            <>
              <p className="-mt-1 text-[11px] text-muted-foreground">
                Enter the recovery code you saved in Password &amp; security. No code? <Link to="/support" className="underline">Contact support</Link> and the site admin can reset it for you.
              </p>
              <Field label="Recovery code">
                <Input
                  value={recoveryCode}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  autoComplete="one-time-code"
                  maxLength={24}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder="ABCD-EFGH-JKLM-NPQR"
                  className="font-mono"
                />
              </Field>
            </>
          )}

          <Field label={mode === "reset" ? "New password" : "Password"}>
            <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void submit();
              }}
              placeholder="••••••••"
              className="pr-11"
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            </div>
          </Field>

          <label className="flex items-center gap-2.5 py-1 text-sm">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-5 w-5 rounded border-border bg-surface-2 accent-[hsl(var(--primary))]"
            />
            <span>Keep me signed in</span>
          </label>

          {mode === "signup" && (
            <label className="flex items-start gap-2.5 py-1 text-sm">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-border bg-surface-2 accent-[hsl(var(--primary))]"
              />
              <span className="text-[13px] leading-snug text-muted-foreground">
                I'm 13 or older and I accept the{" "}
                <Link to="/terms" className="underline text-foreground">
                  Terms
                </Link>{" "}
                and{" "}
                <Link to="/privacy" className="underline text-foreground">
                  Privacy Policy
                </Link>
                . No harassment, hate or explicit content in chat.
              </span>
            </label>
          )}


          <Button className="h-11 w-full" disabled={busy} onClick={() => void submit()}>
            {busy ? "One sec…" : mode === "signup" ? "Create account" : mode === "reset" ? "Set new password" : "Sign in"}
          </Button>

          {mode !== "signup" && (
            <button
              type="button"
              onClick={() => {
                setMode((m) => (m === "reset" ? "signin" : "reset"));
                setPassword("");
              }}
              className="w-full py-1 text-center text-xs text-muted-foreground underline"
            >
              {mode === "reset" ? "Back to sign in" : "Forgot password?"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMode((m) => (m === "signup" ? "signin" : "signup"))}
            className="w-full py-2 text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground"
          >
            {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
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
