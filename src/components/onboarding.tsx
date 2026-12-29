/**
 * Three-screen welcome for a new account, shown once on the start screen:
 * pick the sports you follow, star your teams, then join or import a league.
 * Everything saves through the same functions the settings screens use, so
 * skipping is always safe.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, Crown, FlaskConical, Layers, Search, Sparkles, Ticket, Upload, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LoadingMark } from "@/components/loading";
import { useAuth } from "@/lib/auth";
import { intro, introRunning, setIntro, useIntro } from "@/lib/app-intro";
import { haptic } from "@/lib/haptics";
import { DEFAULT_SPORT_ORDER, SPORTS, type SportKey } from "@/lib/sports-config";
import { sportPrefsQuery, standingsQuery } from "@/lib/sports-scores-queries";
import { saveSportPrefs } from "@/lib/sports-scores.functions";
import { SportGlyph } from "@/components/live/sport-glyph";
import { cn } from "@/lib/utils";
import { useBallerOn } from "@/components/baller/use-baller-on";

const KEY = "bb-onboarded";
const TEAM_SPORTS: SportKey[] = ["nfl", "nba", "mlb", "nhl", "wnba", "ncaaf", "ncaam", "ncaaw", "soccer"];

function seen(userId: string) {
  try { return localStorage.getItem(`${KEY}:${userId}`) === "1"; } catch { return true; }
}
function markSeen(userId: string) {
  try { localStorage.setItem(`${KEY}:${userId}`, "1"); } catch { /* fine */ }
}

/** Mount on the start screen; renders nothing unless this account is new here. */
export function Onboarding() {
  // Shown in both designs: every new account gets the welcome steps.
  const { user, profile } = useAuth();
  const prefs = useQuery({ ...sportPrefsQuery, enabled: Boolean(user) });
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!user || !prefs.isSuccess) return;
    // New here: nothing picked yet and we haven't shown this on this device.
    const fresh = prefs.data.order.length === 0 && Object.values(prefs.data.favorites).every((v) => v.length === 0);
    const createdRecently = profile?.created_at ? Date.now() - new Date(profile.created_at).getTime() < 7 * 86_400_000 : false;
    if (fresh && createdRecently && !seen(user.id)) {
      setOpen(true);
      // A new account on a phone that knew the app: it is asked what it wants first, too.
      if (intro() === "old") setIntro("new");
    }
  }, [user, profile, prefs.isSuccess, prefs.data]);
  const welcoming = introRunning(useIntro());
  if (!open || !user || welcoming) return null;
  return <OnboardingFlow onDone={() => { markSeen(user.id); setOpen(false); }} />;
}

function OnboardingFlow({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const ballerOn = useBallerOn();
  const [step, setStep] = useState(0);
  const [sports, setSports] = useState<SportKey[]>(["nfl", "nba"]);
  const [teams, setTeams] = useState<Record<string, string[]>>({});
  const [teamSport, setTeamSport] = useState<SportKey>("nfl");
  const save = useMutation({
    // Picks lead, the rest follow in the default order, so the Scores strip keeps every sport.
    mutationFn: () => saveSportPrefs({ data: { order: [...sports, ...DEFAULT_SPORT_ORDER.filter((k) => !sports.includes(k))], favorites: teams } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["sport-prefs"] }),
  });
  const teamSports = useMemo(() => TEAM_SPORTS.filter((s) => sports.includes(s)), [sports]);
  useEffect(() => { if (!teamSports.includes(teamSport)) setTeamSport(teamSports[0] ?? "nfl"); }, [teamSports, teamSport]);
  const standings = useQuery({ ...standingsQuery(teamSport), enabled: step === 1 });
  const allTeams = useMemo(() => {
    const rows = standings.data?.groups.flatMap((g) => g.teams) ?? [];
    return [...new Map(rows.map((t) => [t.code, t])).values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [standings.data]);
  const picked = teams[teamSport] ?? [];
  const [teamSearch, setTeamSearch] = useState("");
  useEffect(() => setTeamSearch(""), [teamSport]);
  const bigList = allTeams.length > 40;
  const shownTeams = useMemo(() => {
    const n = teamSearch.trim().toLowerCase();
    const base = n ? allTeams.filter((t) => t.name.toLowerCase().includes(n) || t.code.toLowerCase().startsWith(n)) : allTeams;
    // Long college lists: your picks first, then the search results.
    return bigList ? [...base.filter((t) => picked.includes(t.code)), ...base.filter((t) => !picked.includes(t.code))].slice(0, n ? 60 : 45) : base;
  }, [allTeams, teamSearch, bigList, picked]);
  const toggleSport = (k: SportKey) => { haptic("light"); setSports((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k])); };
  const toggleTeam = (code: string) => { haptic("light"); setTeams((t) => ({ ...t, [teamSport]: picked.includes(code) ? picked.filter((c) => c !== code) : [...picked, code].slice(0, 20) })); };
  const next = async () => {
    haptic("medium");
    if (step < 2) { setStep(step + 1); return; }
    try { await save.mutateAsync(); } catch { /* skip is fine */ }
    onDone();
  };
  const finishEarly = async () => { try { if (sports.length || Object.keys(teams).length) await save.mutateAsync(); } catch { /* fine */ } onDone(); };

  return (
    <div className="bb-onboard fixed inset-0 z-[140] flex flex-col bg-background" role="dialog" aria-modal="true" aria-label="Welcome">
      <div aria-hidden className="bb-splash-glow pointer-events-none absolute left-1/2 top-[-120px] h-[520px] w-[520px] -translate-x-1/2 rounded-full" />
      <header className="relative flex items-center justify-between px-5 pt-[max(1rem,var(--safe-top))]">
        <div className="flex items-center gap-2.5"><LoadingMark size={34} className="[animation:none]" /><span className="font-display text-[20px] uppercase tracking-[0.08em]">BB <span className="bb-metal-text">Sports</span></span></div>
        <button type="button" onClick={() => void finishEarly()} className="text-[13px] font-semibold text-muted-foreground">Skip</button>
      </header>
      <div className="relative mx-5 mt-4 flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-surface-2")} />)}</div>

      <main className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-7">
        {step === 0 && (
          <div key="s0" className="bb-page" data-page-anim="cross">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-primary">Step 1 of 3</p>
            <h1 className="mt-2 font-display text-[40px] uppercase leading-[0.92]">What do you follow?</h1>
            <p className="mt-2 text-[14px] text-muted-foreground">Picks the order of your Scores tabs. Change it anytime in settings.</p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {SPORTS.map((s) => {
                const on = sports.includes(s.key as SportKey);
                return (
                  <button key={s.key} type="button" onClick={() => toggleSport(s.key as SportKey)} aria-pressed={on}
                    className={cn("flex h-16 items-center gap-3 rounded-2xl border px-4 text-left transition-colors", on ? "border-primary/60 bg-primary/12" : "border-border bg-surface-2/60")}>
                    <SportGlyph sport={s.key} className={cn("h-6 w-6", on ? "text-primary" : "text-muted-foreground")} />
                    <span className="font-display text-[22px] uppercase">{s.label}</span>
                    {on ? <Check className="ml-auto h-5 w-5 text-primary" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {step === 1 && (
          <div key="s1" className="bb-page" data-page-anim="forward">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-primary">Step 2 of 3</p>
            <h1 className="mt-2 font-display text-[40px] uppercase leading-[0.92]">Pick your teams</h1>
            <p className="mt-2 text-[14px] text-muted-foreground">Their games lead your scoreboard and you can get alerts for them.</p>
            {teamSports.length > 1 ? (
              <div className="mt-5 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                {teamSports.map((s) => <button key={s} type="button" onClick={() => setTeamSport(s)} className={cn("h-9 shrink-0 rounded-full border px-4 text-[12px] font-bold uppercase", teamSport === s ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-surface-2/60 text-muted-foreground")}>{SPORTS.find((x) => x.key === s)?.label}{(teams[s]?.length ?? 0) > 0 ? ` · ${teams[s]!.length}` : ""}</button>)}
              </div>
            ) : null}
            {standings.isPending ? <div className="mt-6 grid grid-cols-3 gap-2">{Array.from({ length: 9 }, (_, i) => <div key={i} className="h-[72px] animate-pulse rounded-2xl" />)}</div> : null}
            {bigList && (
              <input value={teamSearch} onChange={(e) => setTeamSearch(e.target.value)} placeholder="Search schools" aria-label="Search teams"
                className="mt-4 h-10 w-full rounded-xl border border-border bg-surface-2/60 px-3 text-sm" />
            )}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {shownTeams.map((t) => {
                const on = picked.includes(t.code);
                return (
                  <button key={t.code} type="button" onClick={() => toggleTeam(t.code)} aria-pressed={on}
                    className={cn("flex h-[72px] flex-col items-center justify-center gap-1 rounded-2xl border transition-colors", on ? "border-primary/60 bg-primary/12" : "border-border bg-surface-2/60")}>
                    {t.logo ? <img decoding="async" src={t.logo} alt="" loading="lazy" className="h-7 w-7 object-contain" /> : null}
                    <span className={cn("max-w-full truncate px-1 text-[11px] font-bold", bigList ? "" : "uppercase", on ? "text-primary" : "text-foreground")}>{bigList ? t.name : t.code}</span>
                  </button>
                );
              })}
            </div>
            {!standings.isPending && allTeams.length === 0 ? <p className="mt-6 text-sm text-muted-foreground">Teams load once this sport's standings are in. You can star them later from any scoreboard.</p> : null}
          </div>
        )}
        {step === 2 && (
          <div key="s2" className="bb-page" data-page-anim="forward">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-primary">Step 3 of 3</p>
            <h1 className="mt-2 font-display text-[40px] uppercase leading-[0.92]">Bring your league</h1>
            <p className="mt-2 text-[14px] text-muted-foreground">Fantasy is where the app earns its keep. Pick one, or do it later from the Fantasy tab.</p>
            <div className="mt-6 space-y-2.5">
              {[
                { to: "/leagues", icon: Users, title: "Create a league", sub: "Redraft, dynasty, keeper, Knockout, best ball" },
                { to: "/join", icon: Search, title: "Join with a code", sub: "Your commissioner sent you an invite code" },
                { to: "/lab/leagues", icon: Upload, title: "Link your ESPN or Sleeper team", sub: "Lab advice for the team you already have" },
              ].map((o) => (
                <Link key={o.to} to={o.to} search={{} as never} onClick={() => void finishEarly()} className="panel flex items-center gap-3.5 p-4 active:bg-surface-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary"><o.icon className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1"><span className="block font-display text-[21px] uppercase leading-none">{o.title}</span><span className="mt-1 block text-[12.5px] text-muted-foreground">{o.sub}</span></span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
            <p className="mt-6 text-[11px] font-extrabold uppercase tracking-[0.22em] text-muted-foreground">Also waiting for you</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[
                ballerOn
                  ? { to: "/baller", icon: Sparkles, title: "Big Baller", sub: "Ask who to start — it knows your team" }
                  : { to: "/lab", icon: FlaskConical, title: "The Lab", sub: "Trade grades, start/sit and breakouts" },
                { to: "/cards", icon: Layers, title: "Cards", sub: "A free Player Card and a free pack daily" },
                { to: "/points", icon: Crown, title: "BB Points", sub: "Daily challenges and 100 levels" },
                { to: "/stubs", icon: Ticket, title: "Stubs", sub: "Log the games you go to" },
              ].map((o) => (
                <Link key={o.to} to={o.to} search={{} as never} onClick={() => void finishEarly()} className="panel flex flex-col gap-1 p-3 active:bg-surface-2">
                  <o.icon className="h-4 w-4 text-primary" />
                  <span className="font-display text-[17px] uppercase leading-none">{o.title}</span>
                  <span className="text-[11.5px] leading-snug text-muted-foreground">{o.sub}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>
      <footer className="relative px-5 pb-[max(1.25rem,var(--safe-bottom))] pt-2">
        <Button type="button" className="h-13 w-full rounded-xl text-[15px] font-bold" style={{ height: 52 }} disabled={save.isPending || (step === 0 && sports.length === 0)} onClick={() => void next()}>
          {step === 2 ? "I'm set" : "Continue"}<ArrowRight className="h-4 w-4" />
        </Button>
      </footer>
    </div>
  );
}
