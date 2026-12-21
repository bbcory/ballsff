/**
 * Rebuild on the Games front page: the headline game. A lit field with a play
 * running on it, the title, and the fastest way in (your franchise if you have
 * one, a new one if you don't, or straight into a game).
 *
 * Shown to whoever can open Rebuild (everyone once the launch switch is on;
 * until then the site admin and beta testers, with a "Preview" chip).
 */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Play, Swords, Users } from "lucide-react";

import { useRebuildAccess } from "@/lib/rebuild-flag";
import type { SaveMeta } from "@/lib/rebuild/store";
import { sfx } from "./kit";

/** The newest franchise on this device, if any. Loaded lazily so Games home never waits on it. */
function useLatestSave(enabled: boolean): SaveMeta | null {
  const [save, setSave] = useState<SaveMeta | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let off = false;
    void import("@/lib/rebuild/store")
      .then((m) => m.listSaves())
      .then((list) => {
        if (off) return;
        const newest = list.filter((s): s is SaveMeta => s != null).sort((a, b) => b.updated - a.updated)[0];
        setSave(newest ?? null);
      })
      .catch(() => undefined);
    return () => {
      off = true;
    };
  }, [enabled]);
  return save;
}

function weekText(week: number): string {
  if (week <= 0) return "Offseason";
  if (week <= 18) return `Week ${week}`;
  return "Playoffs";
}

/** The play drawn on the field: routes that draw themselves and a ball that flies the deep one. */
export function FieldArt() {
  const routes = [
    "M 62 150 L 62 96 Q 62 70 96 62", // post
    "M 118 150 L 118 118 L 86 118", // in
    "M 238 150 L 238 76", // go
    "M 196 150 L 196 124 Q 196 110 232 108", // out
  ];
  return (
    <div className="g-rb-stage" aria-hidden>
      <div className="g-rb-field">
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} className="g-rb-yard" style={{ top: `${(i + 1) * 10}%` }} />
        ))}
        <i className="g-rb-mid" />
      </div>
      <svg className="g-rb-play" viewBox="0 0 300 190" preserveAspectRatio="xMidYMid slice">
        {/* defense */}
        {[
          [70, 92], [112, 100], [150, 84], [190, 100], [238, 58], [150, 48], [92, 44],
        ].map(([x, y], i) => (
          <g key={`x${i}`} className="g-rb-x" transform={`translate(${x} ${y})`}>
            <path d="M -5 -5 L 5 5 M 5 -5 L -5 5" />
          </g>
        ))}
        {/* routes */}
        {routes.map((d, i) => (
          <path key={d} d={d} className="g-rb-route" style={{ animationDelay: `${0.35 + i * 0.12}s` }} pathLength={1} />
        ))}
        {/* offense */}
        {[62, 118, 138, 150, 162, 196, 238].map((x, i) => (
          <circle key={`o${i}`} cx={x} cy={150} r={i >= 2 && i <= 4 ? 5.5 : 6} className="g-rb-o" />
        ))}
        <circle cx={150} cy={168} r={6} className="g-rb-o g-rb-qb" />
        {/* the throw */}
        <path id="g-rb-arc" d="M 150 166 Q 210 96 238 80" fill="none" stroke="none" />
        <ellipse rx="5" ry="3" className="g-rb-ball">
          <animateMotion dur="3.6s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.52;0.8;1" calcMode="linear" rotate="auto">
            <mpath href="#g-rb-arc" />
          </animateMotion>
        </ellipse>
      </svg>
      <div className="g-rb-lights" />
    </div>
  );
}

export function RebuildHero() {
  const { allowed, isPublic } = useRebuildAccess();
  const save = useLatestSave(allowed);
  if (!allowed) return null;
  return (
    <section className="g-rb g-rise relative overflow-hidden rounded-[1.5rem]">
      <FieldArt />
      <div className="relative z-10 flex min-h-[24.5rem] flex-col justify-end p-4">
        <span className="g-chip absolute left-3 top-3 !border-[color:var(--ga)] !bg-[color:var(--g-shade)]/80">{isPublic ? "New · NFL" : "Preview · not public yet"}</span>
        <h2 className="g-title g-rb-title g-chrome mt-2">Rebuild</h2>
        <p className="mt-1 max-w-[17rem] text-[13px] font-semibold leading-snug text-[color:var(--g-ink)]">
          Take over an NFL team. Trade, draft and manage the cap, then Jump In and play the games yourself.
        </p>
        <Link
          to={save ? "/rebuild/$slot" : "/rebuild"}
          {...(save ? { params: { slot: String(save.slot) }, search: { tab: "hub" as const } } : {})}
          onClick={() => sfx("lock")}
          className="g-btn g-btn-xl mt-3 w-full !justify-between px-4 !text-[clamp(1.2rem,6vw,1.7rem)]"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            {save ? (
              <span className="flex h-8 min-w-8 items-center justify-center rounded-lg px-1 font-display text-sm leading-none text-white" style={{ background: save.color, boxShadow: "inset 0 -2px 0 rgb(0 0 0 / 0.35)" }}>
                {save.teamAb}
              </span>
            ) : (
              <Play className="h-5 w-5" />
            )}
            <span className="min-w-0 text-left leading-none">
              <span className="block truncate">{save ? "Continue" : "Start your franchise"}</span>
              {save && <span className="mt-0.5 block truncate text-[11px] font-bold normal-case tracking-normal opacity-75">{save.teamName} · {save.record} · {weekText(save.week)}</span>}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0" />
        </Link>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Link to="/rebuild" search={{ do: "game" } as never} onClick={() => sfx("tap")} className="g-rb-alt">
            <Users className="h-4 w-4" />
            <span>Play a game</span>
          </Link>
          <Link to="/rebuild/online" search={{ do: "quick" } as never} onClick={() => sfx("tap")} className="g-rb-alt">
            <Swords className="h-4 w-4" />
            <span>Online 1v1</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
