/**
 * Rebuild as its own app: what it remembers about you on this device (which sport, your teams, how
 * you like to play, whether you've had the walkthrough) and every franchise on the phone, whatever
 * the sport. Nothing here touches the saves themselves.
 */
import { arcadeOn } from "./arcade";
import { APP_TEAMS, type SportKey } from "./app-teams";

export type { SportKey } from "./app-teams";
export const SPORT_KEYS: SportKey[] = ["nfl", "nba", "mlb", "nhl"];

export interface SportInfo {
  k: SportKey;
  /** What people call it, and the league. */
  name: string;
  league: string;
  /** What running a team here is about, in one line. */
  pitch: string;
  /** Can you play the games yourself (Jump In)? */
  jump: boolean;
}
export const SPORTS: Record<SportKey, SportInfo> = {
  nfl: { k: "nfl", name: "Football", league: "NFL", pitch: "17 games, 53 men, one cap", jump: true },
  nba: { k: "nba", name: "Basketball", league: "NBA", /* (With the new look: words a newcomer knows.) */ get pitch() { return arcadeOn() ? "Salary limits, big egos and 82 games" : "Aprons, egos and an 82-game grind"; }, jump: true },
  mlb: { k: "mlb", name: "Baseball", league: "MLB", pitch: "A deep farm and 162 games", jump: false },
  nhl: { k: "nhl", name: "Hockey", league: "NHL", pitch: "Four lines and a hard cap", jump: false },
};

/** How someone wants to play, from the walkthrough: it decides what the front page puts first. */
export type Style = "office" | "field" | "both";
export interface AppPrefs {
  /** Finished or skipped the walkthrough. */
  seen: boolean;
  /** Been shown around a franchise. */
  toured: boolean;
  sport: SportKey;
  style: Style;
  teams: Partial<Record<SportKey, number>>;
}
const KEY = "bb-rebuild-app";
export const NEW_PREFS: AppPrefs = { seen: false, toured: false, sport: "nfl", style: "both", teams: {} };

export function readPrefs(raw: string | null): AppPrefs {
  try {
    const v = JSON.parse(raw ?? "{}") as Partial<AppPrefs>;
    const teams: AppPrefs["teams"] = {};
    for (const k of SPORT_KEYS) {
      const t = v.teams?.[k];
      if (typeof t === "number" && APP_TEAMS[k][t]) teams[k] = t;
    }
    return {
      seen: v.seen === true,
      toured: v.toured === true,
      sport: SPORT_KEYS.includes(v.sport as SportKey) ? (v.sport as SportKey) : "nfl",
      style: v.style === "office" || v.style === "field" ? v.style : "both",
      teams,
    };
  } catch {
    return { ...NEW_PREFS };
  }
}
export function loadPrefs(): AppPrefs {
  try {
    return readPrefs(localStorage.getItem(KEY));
  } catch {
    // Private mode: nothing sticks, so don't walk him through it every single time.
    return { ...NEW_PREFS, seen: true, toured: true };
  }
}
export function savePrefs(p: AppPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode */
  }
}

// ---------------------------------------------------------------- every franchise on the phone

export interface AnySave {
  sport: SportKey;
  /** The slot text in the address (/rebuild/<slot>). */
  slot: string;
  name: string;
  ab: string;
  c: string;
  c2: string;
  record: string;
  when: string;
  updated: number;
}
/** Where each sport keeps its saves in the shared device store, and what its address looks like. */
export const SLOTS: Record<SportKey, { base: number; n: number; param: (i: number) => string }> = {
  nfl: { base: 0, n: 3, param: (i) => String(i) },
  nba: { base: 100, n: 3, param: (i) => `n${i}` },
  mlb: { base: 200, n: 3, param: (i) => `m${i}` },
  nhl: { base: 300, n: 3, param: (i) => `h${i}` },
};
/** Read an address back into a save. Anything it doesn't know is football, as it always was. */
export function readSlot(param: string): { k: SportKey; i: number } | { k: "friends"; code: string } {
  const f = /^f-([A-Za-z0-9]{4,8})$/.exec(param);
  if (f) return { k: "friends", code: f[1]!.toUpperCase() };
  for (const k of SPORT_KEYS) for (let i = 0; i < SLOTS[k].n; i++) if (SLOTS[k].param(i) === param) return { k, i };
  return { k: "nfl", i: 0 };
}
const SEASON_OVER = 23;

/** One line for where a save was left. Each sport's note about itself has its own shape. */
export function whenOf(sport: SportKey, m: Record<string, unknown>): string {
  const season = Number(m["season"]);
  // Hockey names its season itself ("2026-27 · Dec 22").
  if (sport === "nhl" && typeof m["when"] === "string") return m["when"];
  if (typeof m["when"] === "string") return `${season} · ${m["when"]}`;
  if (sport === "nba") {
    const yr = `${season - 1}-${String(season % 100).padStart(2, "0")}`;
    const at = m["phase"] === "off" ? "Offseason" : m["phase"] === "po" ? "Playoffs" : m["phase"] === "playin" ? "Play-in" : "Regular season";
    return `${yr} · ${at}`;
  }
  const week = Number(m["week"]);
  if (Number.isFinite(week)) return week <= 0 ? `${season} offseason` : week >= SEASON_OVER ? `${season} season over` : week <= 18 ? `${season} · Week ${week}` : `${season} · Playoffs`;
  return String(season);
}

/** Every franchise on this device, the last one played first. */
export function listEverySave(): Promise<AnySave[]> {
  if (typeof indexedDB === "undefined") return Promise.resolve([]);
  return new Promise((resolve) => {
    const req = indexedDB.open("bb-rebuild", 1);
    // Same shape as the sports' own stores make, whoever gets here first.
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("saves")) db.createObjectStore("saves");
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
    };
    req.onerror = () => resolve([]);
    req.onsuccess = () => {
      const db = req.result;
      const out: AnySave[] = [];
      try {
        const tx = db.transaction("meta", "readonly");
        const store = tx.objectStore("meta");
        for (const sport of SPORT_KEYS)
          for (let i = 0; i < SLOTS[sport].n; i++) {
            const get = store.get(SLOTS[sport].base + i);
            get.onsuccess = () => {
              const m = get.result as Record<string, unknown> | undefined;
              if (!m || !m["teamAb"]) return;
              const ab = String(m["teamAb"]);
              const team = APP_TEAMS[sport].find((t) => t.ab === ab);
              out.push({ sport, slot: SLOTS[sport].param(i), name: String(m["teamName"] ?? team?.n ?? ab), ab, c: String(m["color"] ?? team?.c ?? "#444444"), c2: String(m["color2"] ?? team?.c2 ?? "#f4f4f4"), record: String(m["record"] ?? ""), when: whenOf(sport, m), updated: Number(m["updated"] ?? 0) });
            };
          }
        tx.oncomplete = () => {
          db.close();
          resolve(out.sort((a, b) => b.updated - a.updated));
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          resolve([]);
        };
      } catch {
        db.close();
        resolve([]);
      }
    };
  });
}
