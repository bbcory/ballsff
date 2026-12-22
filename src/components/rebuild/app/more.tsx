/** Rebuild's settings: your teams, the walkthrough again, your account, how saves work, and the site admin's tools. */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useApp } from "./use-app";
import { BetaTesters } from "../beta-testers";
import { LaunchCard } from "../start-screen";
import { RealismCheck } from "../nfl-door";
import { Sheet, TeamMark } from "../kit";
import { useAuth } from "@/lib/auth";
import { rememberHere } from "@/lib/growth";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { SPORT_KEYS, SPORTS, type SportKey } from "@/lib/rebuild/app";
import type { Team } from "@/lib/rebuild/types";

const ROW = "flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left active:bg-surface-2";

export function AppMore({ replay }: { replay: () => void }) {
  const { user, profile, isSiteAdmin } = useAuth();
  const [app, set] = useApp();
  const [pick, setPick] = useState<SportKey | null>(null);
  const [testers, setTesters] = useState(false);
  return (
    <div>
      <h1 className="font-display text-4xl leading-none">More</h1>

      <h2 className="mt-6 text-sm font-semibold">Your teams</h2>
      <ul className="mt-2 divide-y divide-border border border-border bg-surface">
        {SPORT_KEYS.map((k) => {
          const i = app.teams[k];
          const t = i === undefined ? undefined : APP_TEAMS[k][i];
          return (
            <li key={k}>
              <button type="button" onClick={() => setPick(k)} className={ROW}>
                {t ? <TeamMark team={t as unknown as Team} size={34} /> : <span className="h-[34px] w-[34px] shrink-0 border border-dashed border-border" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{t ? t.n : "No team picked"}</span>
                  <span className="block text-xs text-muted-foreground">{SPORTS[k].name}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-7 text-sm font-semibold">Getting around</h2>
      <ul className="mt-2 divide-y divide-border border border-border bg-surface">
        <li>
          <button type="button" onClick={replay} className={ROW}>
            <span className="min-w-0 flex-1 text-sm font-semibold">Watch the walkthrough again</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        </li>
        <li>
          <button type="button" onClick={() => set({ toured: false })} disabled={!app.toured} className={`${ROW} disabled:opacity-60`}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Show me around a franchise</span>
              <span className="block text-xs text-muted-foreground">{app.toured ? "The tabs get explained the next time you open one." : "On. Open any franchise to see it."}</span>
            </span>
          </button>
        </li>
      </ul>

      <h2 className="mt-7 text-sm font-semibold">Account and saves</h2>
      <div className="mt-2 border border-border bg-surface p-3 text-sm leading-snug">
        {user ? (
          <p>
            Signed in as <b>{profile?.display_name || profile?.username || "you"}</b>. Online games and leagues with friends use this account.
          </p>
        ) : (
          <p>
            <Link to="/login" onClick={rememberHere} className="font-semibold text-primary underline underline-offset-2">
              Sign in
            </Link>{" "}
            to play online or join a league with friends. Franchises don't need an account.
          </p>
        )}
        <p className="mt-2 text-muted-foreground">Franchises are kept on this phone only. Deleting the app or clearing its data deletes them, and they don't move to a new phone.</p>
      </div>

      {isSiteAdmin && (
        <>
          <h2 className="mt-7 text-sm font-semibold">Only you see this</h2>
          <LaunchCard />
          <button type="button" onClick={() => setTesters(true)} className={`${ROW} mt-2 border border-border bg-surface`}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Beta testers</span>
              <span className="block text-xs text-muted-foreground">Give people access to Rebuild, or take it away.</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
          <RealismCheck />
        </>
      )}

      {pick && (
        <Sheet title={`Your ${SPORTS[pick].name.toLowerCase()} team`} onClose={() => setPick(null)}>
          <div className="grid grid-cols-4 gap-2">
            {APP_TEAMS[pick]
              .map((x, i) => ({ x, i }))
              .sort((a, b) => a.x.n.localeCompare(b.x.n))
              .map(({ x, i }) => (
                <button
                  key={x.ab}
                  type="button"
                  aria-pressed={app.teams[pick] === i}
                  onClick={() => {
                    set({ teams: { ...app.teams, [pick]: i } });
                    setPick(null);
                  }}
                  className={`flex flex-col items-center gap-1.5 border px-1 pb-2 pt-2.5 ${app.teams[pick] === i ? "border-foreground bg-surface-2" : "border-border bg-surface"}`}
                >
                  <TeamMark team={x as unknown as Team} size={42} />
                  <span className="w-full truncate text-center text-[11px] font-semibold">{x.nick}</span>
                </button>
              ))}
          </div>
        </Sheet>
      )}
      {testers && (
        <div className="fixed inset-0 z-50 flex items-end bg-background/70" onClick={() => setTesters(false)}>
          <div className="max-h-[92dvh] w-full overflow-y-auto border-t border-border bg-background p-3 pb-[calc(0.75rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
            <BetaTesters onClose={() => setTesters(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
