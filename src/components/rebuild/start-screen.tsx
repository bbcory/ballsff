/**
 * Rebuild — the front door. It started as a franchise sim only; now there are
 * three things to do, so this screen is where you set yourself up once (your
 * team, who you play on defense, your controls) and then pick how to play:
 * online head to head, the practice field, or a franchise save. Online and
 * practice need no save.
 */
import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, ChevronRight, Dumbbell, Settings2, Swords, Users } from "lucide-react";

import { BetaTesters } from "@/components/rebuild/beta-testers";
import { HowToPlay } from "@/components/rebuild/gameday/how-to-play";
import { JumpInPractice } from "@/components/rebuild/gameday/practice";
import { JumpSettings, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { TeamGrid } from "@/components/rebuild/gameday/team-grid";
import { TeamMark } from "@/components/rebuild/kit";
import { useAuth } from "@/lib/auth";
import { jumpLobby } from "@/lib/jump-online.functions";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, teamOverall } from "@/lib/rebuild/season";

const DEF_CHOICES: [role: string, label: string, note: string][] = [
  ["S1", "Safety", "Sit deep, read the throw, go make the play on the ball."],
  ["DL3", "Edge", "Rush the passer: beat the tackle and get to the quarterback."],
  ["LB1", "Linebacker", "In the middle of everything: stop the run, cover the short stuff."],
  ["CB1", "Corner", "Lock up their top receiver, one on one."],
];
const TAP_WORD = { off: "pull to throw only", screens: "tap to throw on screens", on: "tap to throw always" } as const;

type After = "quick" | "invite" | "practice" | null;

export function StartScreen({ pack, children }: { pack: RebuildPack | null; children: ReactNode }) {
  const navigate = useNavigate();
  const { user, isSiteAdmin } = useAuth();
  const [prefs, setPrefs] = useJumpPrefs();
  const [sheet, setSheet] = useState<"team" | "controls" | "testers" | null>(null);
  /** What you were trying to do when we had to ask for a team first. */
  const [after, setAfter] = useState<After>(null);
  const [practice, setPractice] = useState(false);
  /** The how-to-play cards: by themselves the first time, and from the button after. */
  const [guide, setGuide] = useState(false);
  const showGuide = guide || !prefs.guide;
  const closeGuide = () => (setGuide(false), setPrefs({ guide: true }));
  const lobbyFn = useServerFn(jumpLobby);
  const lobby = useQuery({ queryKey: ["jump-lobby"], queryFn: () => lobbyFn(), enabled: !!user, staleTime: 30_000 });
  const base = useMemo(() => (pack ? newSave(pack, 0, 0, 1) : null), [pack]);
  // The practice field with no franchise behind it: your team as it is in the league today.
  const field = useMemo(() => (practice && pack && prefs.team != null ? newSave(pack, prefs.team, 0, 7) : null), [practice, pack, prefs.team]);
  const mine = base && prefs.team != null ? base.teams[prefs.team] : undefined;
  const d = lobby.data;

  const run = (what: Exclude<After, null>) => {
    if (prefs.team == null) {
      setAfter(what);
      setSheet("team");
    } else if (what === "practice") setPractice(true);
    else void navigate({ to: "/rebuild/online", search: { do: what } });
  };

  if (field) return <JumpInPractice save={field} onClose={() => setPractice(false)} />;

  const def = DEF_CHOICES.find((c) => c[0] === prefs.defRole) ?? DEF_CHOICES[0];
  const label = "text-[10px] font-bold uppercase tracking-widest text-muted-foreground";
  return (
    <>
      {/* Your setup: once, and every mode uses it. */}
      <section className="rounded-2xl border border-border bg-surface p-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => (setAfter(null), setSheet("team"))} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            {mine ? <TeamMark team={mine} size={46} /> : <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground"><Users className="h-5 w-5" /></span>}
            <span className="min-w-0">
              <span className={`block ${label}`}>Your team</span>
              <span className="block truncate font-display text-xl leading-tight">{mine ? mine.n : "Pick your team"}</span>
              <span className="block text-xs text-muted-foreground">{mine && base && prefs.team != null ? `${teamOverall(base, prefs.team).ovr} overall · tap to change` : "Used online and on the practice field"}</span>
            </span>
          </button>
          <button type="button" aria-label="Controls" onClick={() => setSheet("controls")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2">
            <Settings2 className="h-5 w-5" />
          </button>
        </div>
        <div className={`mt-3 ${label}`}>On defense you play</div>
        <div className="mt-1 grid grid-cols-4 gap-1.5">
          {DEF_CHOICES.map(([role, name]) => (
            <button key={role} type="button" onClick={() => setPrefs({ defRole: role })} className={`h-9 rounded-lg text-xs font-semibold ${prefs.defRole === role ? "bg-primary text-primary-foreground" : "border border-border bg-surface-2"}`}>
              {name}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
          {def?.[2]} You can still switch player any down. Controls: {TAP_WORD[prefs.tap]}, sound {prefs.sound ? "on" : "off"}, vibration {prefs.buzz ? "on" : "off"}.
        </p>
      </section>

      {/* Online */}
      <section className="mt-3 rounded-2xl border border-primary/50 bg-primary/10 p-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Swords className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-display text-xl leading-tight">Play online</div>
            <div className="text-xs text-muted-foreground">Head to head, both phones at once. Three drives each.</div>
          </div>
          {d && (
            <div className="shrink-0 text-right">
              <div className="font-display text-xl leading-none tabular-nums">{d.me.rating}</div>
              <div className="text-[10px] text-muted-foreground">
                {d.me.wins}-{d.me.losses} ranked
              </div>
            </div>
          )}
        </div>
        {d?.current ? (
          <button type="button" onClick={() => void navigate({ to: "/rebuild/online", search: {} })} className="mt-3 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
            {d.current.status === "active" ? "Back to your match" : "Back to your room"}
          </button>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" disabled={!d?.admin || !d.ready} onClick={() => run("quick")} className="h-11 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40">
              Play now · ranked
            </button>
            <button type="button" disabled={!d?.admin || !d.ready} onClick={() => run("invite")} className="h-11 rounded-xl border border-border bg-surface text-sm font-semibold disabled:opacity-40">
              Invite a friend
            </button>
          </div>
        )}
        <button type="button" onClick={() => void navigate({ to: "/rebuild/online", search: {} })} className="mt-2 flex w-full items-center justify-center gap-1 text-xs font-semibold text-muted-foreground">
          Join with a code · ladder <ChevronRight className="h-3.5 w-3.5" />
        </button>
        {d && !d.ready && <p className="mt-1 text-center text-[11px] text-muted-foreground">Online isn't set up yet (Publish in Lovable).</p>}
      </section>

      {/* Practice */}
      <button type="button" onClick={() => run("practice")} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-left active:bg-surface-2">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2">
          <Dumbbell className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl leading-tight">Practice field</span>
          <span className="block text-xs text-muted-foreground">Run any play on offense or defense against the computer. Nothing counts.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </button>

      <button type="button" onClick={() => setGuide(true)} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-left active:bg-surface-2">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2">
          <BookOpen className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">How to play</span>
          <span className="block text-xs text-muted-foreground">Throwing, running, defense and kicks in six short cards.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </button>

      {/* Who else can get in: the site admin's call, one person at a time. */}
      {isSiteAdmin && (
        <button type="button" onClick={() => setSheet("testers")} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-dashed border-border p-3 text-left active:bg-surface">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2">
            <Users className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Beta testers</span>
            <span className="block text-xs text-muted-foreground">Give people access to Rebuild, or take it away. Only you see this.</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
        </button>
      )}

      {/* Franchise */}
      <div className={`mb-1.5 mt-4 ${label}`}>Franchise · run a team year after year</div>
      {children}

      {showGuide && !sheet && <HowToPlay onClose={closeGuide} onPractice={() => (closeGuide(), run("practice"))} />}
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end bg-background/70" onClick={() => setSheet(null)}>
          <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background p-3 pb-[calc(0.75rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
            {sheet === "team" && base ? (
              <>
                <div className="font-display text-xl">Pick your team</div>
                <p className="mb-2 text-xs text-muted-foreground">Real rosters and ratings, best first. Change it any time.</p>
                <TeamGrid
                  base={base}
                  value={prefs.team}
                  onPick={(team) => {
                    setPrefs({ team });
                    setSheet(null);
                    const next = after;
                    setAfter(null);
                    if (next === "practice") setPractice(true);
                    else if (next) void navigate({ to: "/rebuild/online", search: { do: next } });
                  }}
                />
              </>
            ) : sheet === "testers" ? (
              <BetaTesters onClose={() => setSheet(null)} />
            ) : sheet === "controls" ? (
              <JumpSettings prefs={prefs} update={setPrefs} onClose={() => setSheet(null)} />
            ) : (
              <div className="py-10 text-center text-sm text-muted-foreground">Loading teams…</div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
