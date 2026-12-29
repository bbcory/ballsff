import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { setMyTeamId } from "./my-team";
import { usernameToEmail } from "./account.functions";
import { LAUNCH_LIMITS, signInMessage, signInProblem, withTimeout, type AuthErrorLike } from "./auth-errors";
import { browserStorage, clearBackup, loginIsDead, readBackup, retryDelay, signOutEverywhereOrLocal, writeBackup } from "./session-keeper";
import { clearTyped } from "./typed";
import { packProfile, unpackProfile, PROFILE_CACHE_KEY } from "./profile-cache";
import { speedOn } from "./speed-switches";

export type Profile = {
  user_id: string;
  username: string;
  display_name: string;
  espn_team_id: number | null;
  avatar_path: string | null;
  bio: string | null;
  favorite_nfl_team: string | null;
  location: string | null;
  username_changed_at: string | null;
  created_at: string | null;
  banner_path: string | null;
  profile_accent: string;
  profile_background: string;
  display_density: string;
  favorite_teams: Record<string, string>;
  preferred_sports: string[];
  featured_players: Array<{ sport: string; id: string; name: string; team?: string; headshot?: string }>;
  social_visibility: "public" | "friends" | "private";
  leagues_visibility: "public" | "friends" | "private";
  activity_visibility: "public" | "friends" | "private";
};

type AuthValue = {
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  isCommish: boolean;
  /** Site-wide admin (platform owner). Distinct from any league commissioner. */
  isSiteAdmin: boolean;
  /** Has the creator role (read from the account's own role rows). */
  isCreator: boolean;
  /** Let into features still being tested (Rebuild) by the site admin. The site admin always counts. */
  isBeta: boolean;
  /** Signed in, but the server isn't answering; the login is being restored in the background. */
  reconnecting: boolean;
  refresh: () => Promise<void>;
  signIn: (username: string, password: string, remember?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

const REMEMBER_KEY = "bb-remember";
const LAST_USER_KEY = "bb-last-username";

export function rememberedUsername() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(LAST_USER_KEY) ?? "";
}

// Sessions are never dropped on launch: a stored login always restores.
// "Remember me" only controls whether the username is prefilled next time.

/** For the admin speed readout (components/app-worker.tsx): when the saved login was back and the splash could go. */
function markAuthReady() {
  try { if (!performance.getEntriesByName("bb:auth-ready").length) performance.mark("bb:auth-ready"); } catch { /* ignore */ }
}

async function loadProfile(userId: string) {
  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase
      .from("profiles")
      .select("user_id, username, display_name, espn_team_id, avatar_path, bio, favorite_nfl_team, location, username_changed_at, created_at, banner_path, profile_accent, profile_background, display_density, favorite_teams, preferred_sports, featured_players, social_visibility, leagues_visibility, activity_visibility")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
  ]);
  return {
    profile: (profile as Profile | null) ?? null,
    isCommish: (roles ?? []).some((r) => r.role === "commish"),
    isSiteAdmin: (roles ?? []).some((r) => r.role === "admin"),
    isCreator: (roles ?? []).some((r) => r.role === "creator"),
    // Compared as text: the generated role list doesn't know "beta" until the migration that adds it has run.
    isBeta: (roles ?? []).some((r) => (r.role as string) === "beta" || r.role === "admin"),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isCommish, setIsCommish] = useState(false);
  const [isSiteAdmin, setIsSiteAdmin] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const [isBeta, setIsBeta] = useState(false);

  const userIdRef = useRef<string | null>(null);
  const qc = useQueryClient();
  const [reconnecting, setReconnecting] = useState(false);
  /** Set by our own signOut, so a deliberate sign-out is never "restored". */
  const signingOutRef = useRef(false);
  const restoringRef = useRef(false);

  const keep = useCallback((session: Session | null) => {
    if (session?.access_token && session.refresh_token && session.user) writeBackup(browserStorage(), session);
  }, []);
  const hydrate = useCallback(async (nextUser: User | null, sameSession = false) => {
    // sameSession: the launch already showed this account from its saved copy; keep the same user
    // object so nothing that depends on it restarts when the server confirms it.
    setUser((u) => (sameSession && u && nextUser && u.id === nextUser.id ? u : nextUser));
    if (!nextUser) {
      try { browserStorage()?.removeItem(PROFILE_CACHE_KEY); } catch { /* fine */ }
      setProfile(null);
      setIsCommish(false);
      setIsSiteAdmin(false);
      setIsCreator(false);
      setIsBeta(false);
      return;
    }
    // A stalled backend must not hold the splash: cap the read, show the app
    // signed in, and keep retrying the profile in the background.
    const apply = (result: Awaited<ReturnType<typeof loadProfile>>) => {
      if (userIdRef.current !== nextUser.id) return;
      setProfile(result.profile);
      setIsCommish(result.isCommish);
      setIsSiteAdmin(result.isSiteAdmin);
      setIsCreator(result.isCreator);
      setIsBeta(result.isBeta);
      if (result.profile?.espn_team_id != null) setMyTeamId(result.profile.espn_team_id);
      // Kept for the next launch (profile-cache.ts): lets the app open before these reads come back.
      if (result.profile) {
        try { browserStorage()?.setItem(PROFILE_CACHE_KEY, packProfile(nextUser.id, result.profile, { isCommish: result.isCommish, isSiteAdmin: result.isSiteAdmin, isCreator: result.isCreator, isBeta: result.isBeta })); } catch { /* storage full or off */ }
      }
    };
    try {
      apply(await withTimeout(loadProfile(nextUser.id), LAUNCH_LIMITS.profileMs, "profile"));
    } catch {
      void (async () => {
        for (let attempt = 1; attempt <= 6; attempt++) {
          await new Promise((r) => setTimeout(r, 5_000 * attempt));
          if (userIdRef.current !== nextUser.id) return;
          try {
            apply(await withTimeout(loadProfile(nextUser.id), 15_000, "profile"));
            return;
          } catch {
            /* backend still slow: try again */
          }
        }
      })();
    }
  }, []);

  /**
   * The session went missing without a Sign out (usually the server was down
   * while the login renewed). Stay signed in with the saved copy and keep
   * retrying until the server answers. Drop it only if the server says the
   * login itself is finished.
   */
  const restore = useCallback(async () => {
    if (restoringRef.current) return;
    const backup = readBackup(browserStorage());
    if (!backup) return;
    restoringRef.current = true;
    setReconnecting(true);
    userIdRef.current = backup.user.id;
    setUser((u) => (u?.id === backup.user.id ? u : (backup.user as unknown as User)));
    try {
      for (let attempt = 0; ; attempt++) {
        if (signingOutRef.current) return;
        let error: AuthErrorLike = null;
        let session: Session | null = null;
        try {
          const res = await withTimeout(supabase.auth.setSession({ access_token: backup.access_token, refresh_token: backup.refresh_token }), 12_000, "restore");
          session = res.data.session;
          if (res.error) error = { name: res.error.name, status: res.error.status, code: res.error.code, message: res.error.message };
        } catch (e) {
          error = e as Error;
        }
        if (session) {
          keep(session);
          userIdRef.current = session.user.id;
          setReconnecting(false);
          await hydrate(session.user);
          void qc.invalidateQueries();
          return;
        }
        if (loginIsDead(error)) {
          clearBackup(browserStorage());
          setReconnecting(false);
          userIdRef.current = null;
          await hydrate(null);
          return;
        }
        // Server not answering yet: wait, and try sooner if the phone comes back online.
        await new Promise<void>((resolve) => {
          const done = () => { clearTimeout(t); window.removeEventListener("online", done); resolve(); };
          const t = setTimeout(done, retryDelay(attempt));
          window.addEventListener("online", done);
        });
      }
    } finally {
      restoringRef.current = false;
    }
  }, [hydrate, keep, qc]);

  useEffect(() => {
    let active = true;
    // Fast launch (`fastSignIn` speed switch): the login saved on this phone plus the saved profile
    // for the same account are enough to draw the app, so show it now. Everything below still runs
    // and confirms it with the server: a login the server has ended signs out exactly as before, and
    // the profile and roles are replaced by the fresh read. Requests made meanwhile carry the real
    // token (the auth library renews it itself before any request leaves).
    let shownFromPhone: string | null = null;
    if (speedOn("fastSignIn")) {
      const backup = readBackup(browserStorage());
      let raw: string | null = null;
      try { raw = browserStorage()?.getItem(PROFILE_CACHE_KEY) ?? null; } catch { raw = null; }
      const saved = backup ? unpackProfile<Profile>(raw, backup.user.id) : null;
      if (backup && saved) {
        shownFromPhone = backup.user.id;
        userIdRef.current = backup.user.id;
        setUser(backup.user as unknown as User);
        setProfile(saved.profile);
        setIsCommish(saved.roles.isCommish);
        setIsSiteAdmin(saved.roles.isSiteAdmin);
        setIsCreator(saved.roles.isCreator);
        setIsBeta(saved.roles.isBeta);
        setReady(true);
        markAuthReady();
      }
    }
    void (async () => {
      // A slow backend or flaky phone network can make the first restore fail
      // even though a valid login is stored. Retry instead of showing the
      // signed-out screen; supabase keeps the stored session on network errors.
      let session = null as Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"];
      // Each attempt is capped so a stalled backend can't hold the splash; a
      // login that restores late still arrives through onAuthStateChange below.
      for (let attempt = 0; attempt < LAUNCH_LIMITS.sessionAttempts; attempt++) {
        let error: unknown = null;
        try {
          const res = await withTimeout(supabase.auth.getSession(), LAUNCH_LIMITS.sessionMs, "session");
          session = res.data.session;
          error = res.error;
        } catch (e) {
          error = e;
        }
        if (session || !error) break;
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        if (!active) return;
      }
      if (!active) return;
      if (session) keep(session);
      else if (readBackup(browserStorage())) {
        // A login is saved but couldn't be restored (server down): open the app
        // signed in and keep restoring in the background.
        void restore();
        if (active) { setReady(true); markAuthReady(); }
        return;
      }
      userIdRef.current = session?.user?.id ?? null;
      await hydrate(session?.user ?? null, Boolean(session?.user && session.user.id === shownFromPhone));
      if (active) { setReady(true); markAuthReady(); }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) keep(session);
      const nextId = session?.user?.id ?? null;
      // Dropped without a Sign out: keep the person signed in and restore.
      if (event === "SIGNED_OUT" && !signingOutRef.current && readBackup(browserStorage())) {
        void restore();
        return;
      }
      if (event === "SIGNED_OUT") clearTyped();
      // Token refreshes are ignored only when they don't change who is signed in;
      // a late successful refresh must restore a login the launch missed.
      if ((event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") && nextId === userIdRef.current) return;
      if (event === "INITIAL_SESSION" && !nextId) return;
      userIdRef.current = nextId;
      void hydrate(session?.user ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrate, keep, restore]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    await hydrate(data.user ?? null);
  }, [hydrate]);

  const signIn = useCallback(async (username: string, password: string, remember = true) => {
    let error: AuthErrorLike = null;
    // A server that isn't answering gets a few more tries before we give up;
    // a wrong password or a rate limit is reported straight away.
    for (let attempt = 0; attempt < 3; attempt++) {
      error = null;
      try {
        const res = await withTimeout(
          supabase.auth.signInWithPassword({ email: usernameToEmail(username), password }),
          LAUNCH_LIMITS.signInMs,
          "sign-in",
        );
        if (res.error) error = { name: res.error.name, status: res.error.status, code: res.error.code, message: res.error.message };
      } catch (e) {
        error = e as Error;
      }
      if (!error || signInProblem(error) !== "unreachable") break;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 3_000 * (attempt + 1)));
    }
    // Only blame the password when the server actually said it was wrong.
    if (error) throw new Error(signInMessage(error));
    if (typeof window !== "undefined") {
      window.localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
      window.localStorage.setItem(LAST_USER_KEY, remember ? username.trim() : "");
    }
  }, []);

  const signOut = useCallback(async () => {
    signingOutRef.current = true;
    setReconnecting(false);
    try {
      await signOutEverywhereOrLocal(supabase.auth, browserStorage());
      clearTyped();
      userIdRef.current = null;
      await hydrate(null);
    } finally {
      signingOutRef.current = false;
    }
    setMyTeamId(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("bb-active-league");
    }
  }, [hydrate]);

  const value = useMemo(
    () => ({ ready, user, profile, isCommish, isSiteAdmin, isCreator, isBeta, reconnecting, refresh, signIn, signOut }),
    [ready, user, profile, isCommish, isSiteAdmin, isCreator, isBeta, reconnecting, refresh, signIn, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {reconnecting && (
        <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,var(--safe-top))] z-[200] flex justify-center px-3">
          <p className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-surface-2/95 py-1 pl-3 pr-1 text-[12px] font-medium text-foreground shadow-lg backdrop-blur">
            <span aria-hidden className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-warning" />
            <span>Can't reach BB Sports. Reconnecting…</span>
            {/* Always a way out: never trap someone in a login that won't come back. */}
            <button
              type="button"
              className="min-h-8 shrink-0 rounded-full bg-primary px-3 text-[12px] font-bold text-primary-foreground"
              onClick={() => { void signOut().finally(() => { window.location.assign("/login"); }); }}
            >
              Sign in again
            </button>
          </p>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
