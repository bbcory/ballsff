/** Cover art for each game's tile on the Games home: drawn with CSS, one look per game. */
import { ArrowDown, ArrowUp, Swords } from "lucide-react";

import { GAME_INFO, SPORT_GAMES, type GameKey, type GameSport } from "@/lib/games/sports";
import { sportSurface } from "./kit";

/** Skill tags floating around the blueprint on the Build-a-Player cover. */
const BUILDER_TAGS: Record<string, string[]> = {
  hoops: ["SCO", "3PT", "AST", "REB", "STL", "BLK"],
  football: ["ARM", "ACC", "LEGS", "VIS", "HNDS", "SPD"],
  hockey: ["SNP", "PLAY", "SHOT", "TWO", "BLK", "HIT"],
  baseball: ["AVG", "EYE", "PWR", "SPD", "K/9", "CTL"],
};

export function GameCover({ game, sport }: { game: GameKey; sport: GameSport }) {
  const cfg = SPORT_GAMES[sport];
  switch (game) {
    case "perfect":
      return (
        <div className={`relative h-full w-full overflow-hidden rounded-[inherit] ${sportSurface(sport)}`}>
          <div className="g-jumbotron absolute left-1/2 top-3 flex h-[58%] w-[70%] -translate-x-1/2 items-center justify-center">
            <span className="g-title text-[2.6rem] g-chrome">{cfg.perfectName}</span>
          </div>
          <div className="absolute inset-x-3 bottom-2 flex justify-between">
            {cfg.slots.slice(0, 6).map((s) => (
              <span key={s.key} className="rounded bg-[color:var(--g-shade)]/45 px-1 font-display text-[11px] text-[color:var(--g-ink)]/85">{s.label}</span>
            ))}
          </div>
        </div>
      );
    case "builder":
      return (
        <div className="g-blueprint relative flex h-full w-full items-center justify-center overflow-hidden rounded-[inherit]">
          <svg viewBox="0 0 60 90" className="h-[78%] opacity-80" aria-hidden>
            <circle cx="30" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M30 22 L30 55 M14 34 L46 34 M30 55 L18 84 M30 55 L42 84" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </svg>
          {(BUILDER_TAGS[SPORT_GAMES[sport].family] ?? BUILDER_TAGS["hoops"]!).map((k, i) => (
            <span key={k} className="absolute rounded-md border border-[color:var(--g-ink)]/30 bg-[color:var(--g-shade)]/30 px-1 font-display text-[11px] text-[color:var(--g-ink)]/85" style={{ left: i % 2 ? "70%" : "8%", top: `${12 + Math.floor(i / 2) * 28}%` }}>
              {k}
            </span>
          ))}
        </div>
      );
    case "duel":
      return (
        <div className="relative flex h-full w-full overflow-hidden rounded-[inherit]">
          <div className="h-full flex-1 bg-gradient-to-br from-[color:var(--g-bad)] to-[color:var(--g-shade)]/60" />
          <div className="h-full flex-1 bg-gradient-to-bl from-[color:var(--gb)] to-[color:var(--g-shade)]/60" />
          <span className="absolute inset-0 flex items-center justify-center">
            <Swords className="h-12 w-12 text-[color:var(--g-ink)] drop-shadow" />
          </span>
        </div>
      );
    case "mystery":
      return (
        <div className="g-case relative flex h-full w-full flex-col justify-center gap-2 overflow-hidden rounded-[inherit] px-4">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.3em] opacity-70">Classified</span>
          <span className="g-redact h-5 w-[80%]" />
          <span className="g-redact h-3 w-[55%]" />
          <span className="absolute right-3 top-3 rotate-[-8deg] rounded border-2 border-current px-1.5 font-display text-lg opacity-70">?</span>
        </div>
      );
    case "grid":
      return (
        <div className="grid h-full w-full grid-cols-3 gap-1 rounded-[inherit] bg-[color:var(--g-shade)]/30 p-2">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={`g-glass ${[0, 4, 5, 7].includes(i) ? "!bg-[color:var(--ga)]/50" : ""}`} />
          ))}
        </div>
      );
    case "path":
      return (
        <div className="g-transit relative flex h-full w-full items-center overflow-hidden rounded-[inherit] px-3">
          <div className="absolute inset-x-5 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r from-[color:var(--ga)] to-[color:var(--gb)]" />
          <div className="relative flex w-full justify-between">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-5 w-5 rounded-full border-4 border-[color:var(--g-bg)] bg-[color:var(--g-ink)]" />
            ))}
          </div>
        </div>
      );
    case "chain":
      return (
        <div className="g-whiteboard relative h-full w-full overflow-hidden">
          <svg viewBox="0 0 120 70" className="absolute inset-0 h-full w-full" aria-hidden>
            <path d="M18 50 Q 40 10 60 35 T 102 20" stroke="currentColor" strokeWidth="2.5" fill="none" strokeDasharray="5 4" />
            {[[18, 50], [60, 35], [102, 20]].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="8" fill="currentColor" opacity="0.85" />
            ))}
          </svg>
        </div>
      );
    case "higher":
      return (
        <div className="relative flex h-full w-full overflow-hidden rounded-[inherit]">
          <div className="flex flex-1 items-center justify-center bg-[color:var(--ga)]/35">
            <ArrowUp className="h-10 w-10 text-[color:var(--g-ink)]" />
          </div>
          <div className="flex flex-1 items-center justify-center bg-[color:var(--gb)]/35">
            <ArrowDown className="h-10 w-10 text-[color:var(--g-ink)]" />
          </div>
        </div>
      );
    case "match":
      return (
        <div className="flex h-full w-full items-end justify-center gap-1.5 rounded-[inherit] bg-[color:var(--g-shade)]/25 px-3 pb-2">
          {[60, 85, 45, 70, 35, 55].map((h, i) => (
            <span key={i} className="g-podium w-[13%]" style={{ height: `${h}%` }} />
          ))}
        </div>
      );
    case "rank":
      return (
        <div className="flex h-full w-full flex-col justify-center gap-1 rounded-[inherit] bg-[color:var(--g-shade)]/25 px-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className="g-ladder-rung flex h-[15%] items-center px-2 font-display text-[13px]">{n}</span>
          ))}
        </div>
      );
  }
}

export function gameTitle(game: GameKey, sport: GameSport): string {
  if (game === "perfect") return SPORT_GAMES[sport].perfectName;
  if (game === "builder") return SPORT_GAMES[sport].builders[0]?.label ?? GAME_INFO.builder.name;
  return GAME_INFO[game].name;
}
