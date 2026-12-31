import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** With the new look OFF these read as they do live (next-10/11 had changed them for everybody). Each pair: the file, what the OFF side must say. */
const LIVE: [string, string][] = [
  ["components/rebuild/offseason.tsx", ': "To keep the starters"'],
  ["components/rebuild/offseason.tsx", ': "A year, at their ask"'],
  ["components/rebuild/offseason.tsx", '"Franchise tag" : "Franchise")'],
  ["components/rebuild/offseason.tsx", '"Transition tag" : "Transition")'],
  ["components/rebuild/offseason.tsx", ': "Option"}'],
  ["components/rebuild/app/frame.tsx", ': "spots open"}'],
  ["components/rebuild/app/frame.tsx", ': "Kept"}'],
  ["components/rebuild/nba/nba-office.tsx", ": <NbLink onClick"],
  ["components/rebuild/nba/nba-door.tsx", 'arcadeOn() && zoneOf(chosen.payroll, lv) === "apron2"'],
  ["components/rebuild/nba/nba-offseason.tsx", 'arcadeOn() ? "Job security " : ""'],
  ["components/rebuild/nba/nba-offseason.tsx", 'arcadeOn() ? `${p.n} becomes a free agent. ` : ""'],
  ["components/rebuild/nba/nba-friends.tsx", ': "Go ahead"'],
  ["components/rebuild/nba/nba-live.tsx", 'arcadeOn() ? "nb-court " : ""'],
  ["components/rebuild/app/home.tsx", '"rx-card-duel rx-duel-small" : "rx-card-duel"'],
  ["routes/shop.tsx", "!arcadeOn() || await askConfirm"],
  ["lib/dynasty-queries.ts", "if (!arcadeOn()) return d;"],
  ["styles.css", ".rx-card-duel .rx-obj { width: min(66cqw, 78cqh); aspect-ratio: 1; margin: 0 -4.5cqw; }"],
  ["lib/rebuild/app.ts", '"Aprons, egos and an 82-game grind"'],
];

describe("with the new look off, the screens read as live's", () => {
  it.each(LIVE)("%s: %s", (file, text) => {
    expect(readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")).toContain(text);
  });
});
