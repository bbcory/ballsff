/** Rebuild's settings: your teams, the walkthrough again, your account, how saves work, and the site admin's tools. */
import { useState, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useApp } from "./use-app";
import { ArcadeSwitch } from "@/components/admin/arcade-switch";
import { BetaTesters } from "../beta-testers";
import { LaunchCard } from "./launch-card";
import { RealismCheck } from "../nfl-door";
import { Toggle } from "../kit";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { hardWordsOn, setHardWords, watchHardWords } from "@/lib/rebuild/words";
import { Sheet, TeamPicker } from "@/components/gameday/parts";
import { TeamObject } from "./stage";
import { useAuth } from "@/lib/auth";
import { replayCareer } from "@/components/career/intro";
import { replayKickCards } from "@/lib/rebuild/play/kick-prefs";
import { rememberHere } from "@/lib/growth";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { SPORT_KEYS, SPORTS, type SportKey } from "@/lib/rebuild/app";

const ROW = "rx-row";

export function Settings({ replay }: { replay: () => void }) {
  const { user, profile, isSiteAdmin } = useAuth();
  const [app, set] = useApp();
  const [pick, setPick] = useState<SportKey | null>(null);
  const [testers, setTesters] = useState(false);
  const hardWords = useSyncExternalStore(watchHardWords, hardWordsOn, () => true);
  const [again, setAgain] = useState(false);
  return (
    <div>
      <h2 className="rx-h !mb-2">Your teams</h2>
      <ul className="rx-panel rx-rows mt-2">
        {SPORT_KEYS.map((k) => {
          const i = app.teams[k];
          const t = i === undefined ? undefined : APP_TEAMS[k][i];
          return (
            <li key={k}>
              <button type="button" onClick={() => setPick(k)} className={ROW}>
                <TeamObject sport={k} ab={t?.ab} small size={50} className="-my-1.5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{t ? t.n : "No team picked"}</span>
                  <span className="block text-[13px] text-muted-foreground">{SPORTS[k].name}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className="rx-h !mb-2">Getting around</h2>
      <ul className="rx-panel rx-rows mt-2">
        <li>
          <button type="button" onClick={replay} className={ROW}>
            <span className="min-w-0 flex-1 text-[15px] font-semibold">Watch the walkthrough again</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        </li>
        <li>
          <button type="button" onClick={() => (set({ toured: false }), replayCareer(), replayKickCards(), setAgain(true))} className={ROW}>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Show me again</span>
              <span className="block text-[13px] text-muted-foreground">{again || !app.toured ? "On. Open a franchise or a career to see it." : "The pointers in your franchise and career."}</span>
            </span>
          </button>
        </li>
      </ul>

      {arcadeOn() && (
        <div className="rx-panel mt-2 px-4">
          <Toggle on={hardWords} onChange={setHardWords} label="Explain hard words" note={'A small "?" beside contract and rules words.'} />
        </div>
      )}

      <h2 className="rx-h !mb-2">Account and saves</h2>
      <div className="rx-panel mt-2 p-4 text-[15px] leading-snug">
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

      <ArcadeSwitch className="mt-4" />

      {isSiteAdmin && (
        <>
          <h2 className="rx-h !mb-2">Only you see this</h2>
          <LaunchCard />
          <button type="button" onClick={() => setTesters(true)} className={`${ROW} rx-panel mt-2`}>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Beta testers</span>
              <span className="block text-[13px] text-muted-foreground">Give people Gameday and the new version to try, or take it away.</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
          <RealismCheck />
        </>
      )}

      {pick && (
        <Sheet title={`Your ${SPORTS[pick].name.toLowerCase()} team`} onClose={() => setPick(null)}>
          <TeamPicker
            sport={pick}
            rated={false}
            value={app.teams[pick]}
            onPick={(i) => {
              set({ teams: { ...app.teams, [pick]: i } });
              setPick(null);
            }}
          />
        </Sheet>
      )}
      {testers && (
        <div className="fixed inset-0 z-50 flex items-end bg-background/70" onClick={() => setTesters(false)}>
          <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border-t border-border bg-background p-4 pb-[calc(0.75rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
            <BetaTesters onClose={() => setTesters(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
