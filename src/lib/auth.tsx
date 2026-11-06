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
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { setMyTeamId } from "./my-team";
import { usernameToEmail } from "./account.functions";
import { LAUNCH_LIMITS, signInMessage, withTimeout, type AuthErrorLike } from "./auth-errors";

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
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isCommish, setIsCommish] = useState(false);
  const [isSiteAdmin, setIsSiteAdmin] = useState(false);
  const [isCreator, setIsCreator] = useState(false);

  const userIdRef = useRef<string | null>(null);
  const hydrate = useCallback(async (nextUser: User | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setProfile(null);
      setIsCommish(false);
      setIsSiteAdmin(false);
      setIsCreator(false);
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
      if (result.profile?.espn_team_id != null) setMyTeamId(result.profile.espn_team_id);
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

  useEffect(() => {
    let active = true;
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
      userIdRef.current = session?.user?.id ?? null;
      await hydrate(session?.user ?? null);
      if (active) setReady(true);
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const nextId = session?.user?.id ?? null;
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
  }, [hydrate]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    await hydrate(data.user ?? null);
  }, [hydrate]);

  const signIn = useCallback(async (username: string, password: string, remember = true) => {
    let error: AuthErrorLike = null;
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
    // Only blame the password when the server actually said it was wrong.
    if (error) throw new Error(signInMessage(error));
    if (typeof window !== "undefined") {
      window.localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
      window.localStorage.setItem(LAST_USER_KEY, remember ? username.trim() : "");
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setMyTeamId(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("bb-active-league");
    }
  }, []);

  const value = useMemo(
    () => ({ ready, user, profile, isCommish, isSiteAdmin, isCreator, refresh, signIn, signOut }),
    [ready, user, profile, isCommish, isSiteAdmin, isCreator, refresh, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
