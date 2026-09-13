import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { setMyTeamId } from "./my-team";
import { usernameToEmail } from "./account.functions";

export type Profile = {
  user_id: string;
  username: string;
  display_name: string;
  espn_team_id: number | null;
};

type AuthValue = {
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  isCommish: boolean;
  /** Site-wide admin (platform owner). Distinct from any league commissioner. */
  isSiteAdmin: boolean;
  refresh: () => Promise<void>;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

async function loadProfile(userId: string) {
  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase
      .from("profiles")
      .select("user_id, username, display_name, espn_team_id")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
  ]);
  return {
    profile: (profile as Profile | null) ?? null,
    isCommish: (roles ?? []).some((r) => r.role === "commish"),
    isSiteAdmin: (roles ?? []).some((r) => r.role === "admin"),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isCommish, setIsCommish] = useState(false);
  const [isSiteAdmin, setIsSiteAdmin] = useState(false);

  const hydrate = useCallback(async (nextUser: User | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setProfile(null);
      setIsCommish(false);
      setIsSiteAdmin(false);
      return;
    }
    const result = await loadProfile(nextUser.id);
    setProfile(result.profile);
    setIsCommish(result.isCommish);
    setIsSiteAdmin(result.isSiteAdmin);
    if (result.profile?.espn_team_id != null) setMyTeamId(result.profile.espn_team_id);
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      await hydrate(data.session?.user ?? null);
      if (active) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") return;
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

  const signIn = useCallback(async (username: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    });
    if (error) throw new Error("Wrong username or password.");
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setMyTeamId(null);
  }, []);

  const value = useMemo(
    () => ({ ready, user, profile, isCommish, isSiteAdmin, refresh, signIn, signOut }),
    [ready, user, profile, isCommish, isSiteAdmin, refresh, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
