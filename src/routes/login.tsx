import { BrandLogo } from "@/components/brand-logo";
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Eye, EyeOff, KeyRound, Ticket } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { rememberedUsername, useAuth } from "@/lib/auth";
import { getEntryDefault } from "@/lib/entry-preference";
import { safeReturnPath } from "@/lib/growth";
import { inviteCodeFrom, isInstalledApp, isMobileBrowser, storeUrlForDevice } from "@/lib/app-links";
import {
  DEMO_PASSWORD,
  DEMO_USERNAME,
  checkUsername,
  ensureDemoAccount,
  registerAccount,
  tidyUsername,
  usernameProblem,
  USERNAME_MAX,
  USERNAME_RULE,
} from "@/lib/account.functions";
import { createRecoveryCode, resetPasswordWithCode } from "@/lib/recovery.functions";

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
  /** Someone arriving from a league invite link (the return path is /join). */
  const [invited, setInvited] = useState(false);
  /** Invite code from the link, shown to phone-browser visitors who'd rather use the app. */
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [onPhoneWeb, setOnPhoneWeb] = useState(false);
  /** Shown once right after sign-up; holds the redirect until they've saved it. */
  const [newCode, setNewCode] = useState<string | null>(null);
  const [holdRedirect, setHoldRedirect] = useState(false);
  const [nameCheck, setNameCheck] = useState<{ name: string; ok: boolean; problem: string | null } | null>(null);
  const checkName = useServerFn(checkUsername);
  const makeCode = useServerFn(createRecoveryCode);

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
    if (ready && user && !holdRedirect) openPreferredStart();
  }, [ready, user, holdRedirect]);

  useEffect(() => {
    const last = rememberedUsername();
    if (last) setUsername(last);
    // Invite links and brand-new installs start on Create account; people who've signed in before start on Sign in.
    const back = (() => { try { return sessionStorage.getItem("bb-after-login") ?? ""; } catch { return ""; } })();
    const fromInvite = back.startsWith("/join");
    setInvited(fromInvite);
    setInviteCode(fromInvite ? inviteCodeFrom(back) : null);
    setOnPhoneWeb(isMobileBrowser() && !isInstalledApp());
    if (!initialMode && demo !== "1" && (fromInvite || !last)) setMode("signup");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tell people a username is taken while they type, not after they tap Create.
  useEffect(() => {
    if (mode !== "signup") return;
    const name = tidyUsername(username);
    if (name.length < 4) { setNameCheck(null); return; }
    const t = setTimeout(() => {
      void checkName({ data: { username: name } }).then((r) => setNameCheck({ name, ok: r.ok, problem: r.problem })).catch(() => setNameCheck(null));
    }, 450);
    return () => clearTimeout(t);
  }, [username, mode, checkName]);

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
        setHoldRedirect(true);
        await createAccount({
          data: {
            username: tidyUsername(username),
            password,
            displayName: displayName.trim() || tidyUsername(username),
            espnTeamId: null,
            acceptedTerms: true,
            ref: (() => { try { return localStorage.getItem("bb-ref"); } catch { return null; } })(),
            src: (() => { try { return localStorage.getItem("bb-src"); } catch { return null; } })(),
          },
        });
      }
      await signIn(username, password, remember);
      await refresh();
      if (mode === "signup") {
        // Usernames have no email, so a recovery code is the only way back in after a forgotten password.
        try {
          const res = await makeCode({});
          setNewCode(res.code);
          setBusy(false);
          return;
        } catch {
          setHoldRedirect(false);
        }
      }
      if (mode !== "reset") toast.success(mode === "signup" ? "Account created" : "Welcome back");
      openPreferredStart();
    } catch (err) {
      setHoldRedirect(false);
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
    setBusy(false);
  };

  if (newCode) {
    return <SaveRecoveryCode code={newCode} username={tidyUsername(username)} onDone={() => { setNewCode(null); setHoldRedirect(false); toast.success("Account created"); openPreferredStart(); }} />;
  }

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

        {invited && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-[13px]">
            <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>You've been invited to a league. {mode === "signup" ? "Create your account and you'll go straight to it." : "Sign in and you'll go straight to it."}</span>
          </div>
        )}
        {invited && onPhoneWeb && (
          <div className="mt-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-[13px]">
            <p>Rather use the app? <a href={storeUrlForDevice()} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline-offset-2 hover:underline">Get BB Sports</a>, then open this link again{inviteCode ? <> or tap Join with a code and enter <span className="font-mono font-semibold">{inviteCode}</span></> : null}.</p>
          </div>
        )}

        <div className="mt-6 space-y-3">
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
            <p className={`-mt-1 text-[11px] ${nameCheck && nameCheck.name === tidyUsername(username) ? (nameCheck.ok ? "text-success" : "text-destructive") : "text-muted-foreground"}`}>
              {nameCheck && nameCheck.name === tidyUsername(username) ? (nameCheck.ok ? "✓ That username is available." : nameCheck.problem) : USERNAME_RULE}
            </p>
          )}

          {mode === "signup" && (
            <>
              <Field label="Display name">
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="What your league sees, e.g. Jordan R."
                />
              </Field>
            </>
          )}

          {mode === "reset" && (
            <>
              <p className="-mt-1 text-[11px] text-muted-foreground">
                Enter the recovery code you saved in Password &amp; security. No code? <Link to="/support" hash="locked-out" className="underline">Ask for a temporary password</Link> and the site admin will reset it for you.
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
          {mode !== "signin" && (
            <p className={`-mt-1 text-[11px] ${password.length >= 8 ? "text-success" : "text-muted-foreground"}`}>{password.length >= 8 ? "✓ " : ""}At least 8 characters.</p>
          )}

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
          <Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }} className="block w-full py-1 text-center text-xs text-muted-foreground underline">
            Just looking? Explore scores without an account
          </Link>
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

/** One screen after sign-up: the recovery code, shown once. */
function SaveRecoveryCode({ code, username, onDone }: { code: string; username: string; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = `BB Sports recovery code for ${username}: ${code}`;
  const copy = () => {
    void navigator.clipboard?.writeText(code);
    setCopied(true);
    setSaved(true);
  };
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: "BB Sports recovery code", text }); setSaved(true); return; } catch { /* cancelled */ }
    }
    copy();
  };
  return (
    <div className="flex min-h-screen flex-col bg-background px-5 pt-[max(2rem,var(--safe-top))] pb-[max(1.5rem,var(--safe-bottom))]">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary"><KeyRound className="h-7 w-7" /></span>
        <h1 className="mt-4 text-center font-display text-2xl uppercase">Save your recovery code</h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Your account doesn't use an email, so this code is how you get back in if you forget your password. We only show it once.
        </p>
        <p className="mt-5 select-all rounded-xl border border-border bg-surface-2 px-4 py-4 text-center font-mono text-xl font-bold tracking-widest">{code}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-11" onClick={copy}>{copied ? <Check /> : <Copy />}{copied ? "Copied" : "Copy"}</Button>
          <Button variant="outline" className="h-11" onClick={() => void share()}>Save / share</Button>
        </div>
        <p className="mt-3 text-center text-[12px] text-muted-foreground">Put it in your notes or password manager. You can make a new one any time in Password &amp; security.</p>
        <label className="mt-4 flex items-center gap-2.5 text-sm">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-5 w-5 rounded border-border accent-[hsl(var(--primary))]" />
          I saved my code
        </label>
        <Button className="mt-4 h-11 w-full" disabled={!saved} onClick={onDone}>Continue</Button>
      </div>
    </div>
  );
}
