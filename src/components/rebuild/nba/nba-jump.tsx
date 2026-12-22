/**
 * Rebuild — Jump In for basketball: your team, a full game against the computer, online head to head, and the
 * practice court. Nothing here needs a franchise. The Rebuild app shows this in its Jump In tab.
 */
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Dumbbell, Play, Settings2, Swords } from "lucide-react";
import { Sheet } from "../kit";
import { useApp } from "../app/use-app";
import { NbBadge } from "./nba-ui";
import { HoopSettings, LEVELS, useHoopPrefs } from "./gameday/prefs";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { loadNbaPack } from "@/lib/rebuild/nba/store";

const Court = lazy(() => import("./gameday/practice").then((m) => ({ default: m.NbaPractice })));

const HOW: [string, string][] = [
  ["Shoot", "Hold SHOOT and let go when the ring closes on the circle at your feet. Close to the rim it's a lay-up or a dunk."],
  ["Pass", "PASS goes where the stick points, or tap the man you want. You become whoever catches it."],
  ["Beat your man", "MOVE is a dribble move the way the stick points. Go against the way he's leaning. Mash it and you lose the ball."],
  ["Defense", "Stay in front with the stick. CONTEST a shot at the top of his jump. STEAL when the ball is loose: mid-move or just caught."],
  ["Calls", "The cards on the left run a play for you, or change your defense."],
];

export function NbaJump({ team }: { team?: number | undefined }) {
  const navigate = useNavigate();
  const [app, setApp] = useApp();
  const [prefs, setPrefs] = useHoopPrefs();
  const [pack, setPack] = useState<NbaPack | null>(null);
  const [sheet, setSheet] = useState<"team" | "foe" | "settings" | "how" | null>(null);
  const [open, setOpen] = useState<{ mode: "game"; foe: number } | { mode: "practice" } | null>(null);
  useEffect(() => {
    let on = true;
    loadNbaPack().then((p) => on && setPack(p)).catch(() => undefined);
    return () => void (on = false);
  }, []);

  /** Best first, by the eight men who play. */
  const teams = useMemo(() => {
    if (!pack) return [];
    return pack.teams
      .map((t, i) => {
        const ps = pack.players.filter((p) => p.t === i && p.r !== "tw").sort((a, b) => b.mpg - a.mpg).slice(0, 8);
        const ovr = Math.round(ps.reduce((s, p, k) => s + p.ovr * (8 - k * 0.6), 0) / ps.reduce((s, _, k) => s + 8 - k * 0.6, 0));
        return { i, t, ovr, top: [...ps].sort((a, b) => b.ovr - a.ovr).slice(0, 3) };
      })
      .sort((a, b) => b.ovr - a.ovr);
  }, [pack]);
  const mine = teams.find((x) => x.i === team);
  const pick = (i: number) => {
    setApp({ teams: { ...app.teams, nba: i } });
    setSheet(null);
  };

  if (open)
    return (
      <Suspense fallback={<div className="fixed inset-0 z-[1000] bg-background" />}>
        {open.mode === "game" ? <Court open="game" team={team ?? 0} foe={open.foe} onClose={() => setOpen(null)} /> : <Court team={team ?? 0} onClose={() => setOpen(null)} />}
      </Suspense>
    );

  const row = "mt-3 flex w-full items-center gap-3 border border-border bg-surface p-3 text-left active:bg-surface-2 disabled:opacity-50";
  const icon = "flex h-11 w-11 shrink-0 items-center justify-center bg-surface-2";
  const need = (then: () => void) => (mine ? then() : setSheet("team"));
  return (
    <>
      <section className="border border-border bg-surface p-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setSheet("team")} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            {mine ? <NbBadge team={mine.t} size={52} /> : <span className="h-[52px] w-[52px] shrink-0 rounded-full border border-dashed border-border" />}
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold text-muted-foreground">Your team · tap to change</span>
              <span className="block truncate font-display text-2xl leading-none">{mine ? mine.t.n : pack ? "Pick your team" : "Loading…"}</span>
              {mine && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{mine.top.map((p) => `${p.n.split(" ").slice(1).join(" ")} ${p.ovr}`).join(" · ")}</span>}
            </span>
          </button>
          <button type="button" aria-label="Settings" onClick={() => setSheet("settings")} className="flex h-11 w-11 shrink-0 items-center justify-center border border-border bg-surface-2">
            <Settings2 className="h-5 w-5" />
          </button>
        </div>
      </section>

      <button type="button" disabled={!pack} onClick={() => need(() => setSheet("foe"))} className="mt-3 flex w-full items-center gap-3 bg-primary p-3 text-left text-primary-foreground disabled:opacity-50">
        <Play className="h-6 w-6 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-2xl leading-tight">Play a game</span>
          <span className="block text-xs opacity-80">
            Four {prefs.quarter}-minute quarters against the computer · {LEVELS.find((l) => l.v === prefs.level)?.label}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0" />
      </button>
      <button type="button" onClick={() => void navigate({ to: "/rebuild/online", search: { sport: "nba" } })} className={row}>
        <span className={icon}>
          <Swords className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl leading-tight">Play online</span>
          <span className="block text-xs text-muted-foreground">Head to head, both phones at once. Ranked, or a friend with a code.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </button>
      <button type="button" disabled={!pack} onClick={() => need(() => setOpen({ mode: "practice" }))} className={row}>
        <span className={icon}>
          <Dumbbell className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl leading-tight">Practice court</span>
          <span className="block text-xs text-muted-foreground">Shoot around, or run five on five at one end. Nothing counts.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </button>
      <button type="button" onClick={() => setSheet("how")} className="mt-3 flex w-full items-center justify-between border border-border bg-surface px-3 py-3 text-left text-sm font-semibold">
        How to play <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </button>

      {sheet && <Sheet onClose={() => setSheet(null)} title={sheet === "team" ? "Pick your team" : sheet === "foe" ? "Who are you playing?" : sheet === "how" ? "How to play" : "Settings"}>
        {(sheet === "team" || sheet === "foe") && (
          <>
            {sheet === "foe" && (
              <div className="mb-3 flex items-center gap-1.5">
                {([3, 4, 5] as const).map((q) => (
                  <button key={q} type="button" onClick={() => setPrefs({ quarter: q })} className={`h-10 flex-1 text-xs font-semibold ${prefs.quarter === q ? "bg-foreground text-background" : "border border-border bg-surface-2"}`}>
                    {q}-minute quarters
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              {teams
                .filter((x) => sheet === "team" || x.i !== team)
                .map((x) => (
                  <button key={x.i} type="button" onClick={() => (sheet === "team" ? pick(x.i) : (setSheet(null), setOpen({ mode: "game", foe: x.i })))} className={`flex items-center gap-2 border p-2 text-left ${x.i === team ? "border-foreground" : "border-border"} bg-surface`}>
                    <NbBadge team={x.t} size={32} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{x.t.n}</span>
                    <span className="font-display text-lg leading-none text-muted-foreground">{x.ovr}</span>
                  </button>
                ))}
            </div>
          </>
        )}
        {sheet === "settings" && <HoopSettings prefs={prefs} update={setPrefs} />}
        {sheet === "how" && (
          <div className="space-y-3">
            {HOW.map(([t, x]) => (
              <div key={t}>
                <div className="font-display text-lg leading-tight">{t}</div>
                <p className="text-sm text-muted-foreground">{x}</p>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">Hold the phone sideways. A back swipe pauses; Leave game is the way out.</p>
          </div>
        )}
      </Sheet>}
    </>
  );
}
