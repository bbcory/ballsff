/**
 * Launch pop-ups (pure, tested in tests/launches.test.ts). A launch is a big
 * release announced once to everyone: a pop-up with a short showcase and,
 * optionally, a free gift box each person claims once. The site admin picks
 * which launch is up and switches it live (site_settings `launch_popup`).
 * Content lives in code (the showcase screens are components); the switch and
 * the box size live in settings. Claims are pack_boxes rows tagged with the
 * launch id, unique per person (0247), so a box can only be claimed once.
 *
 * To add a launch: add it to LAUNCH_IDS / LAUNCHES and give it a showcase in
 * components/launch/launch-showcase.tsx.
 */
export const LAUNCH_IDS = ["cards3"] as const;
export type LaunchId = (typeof LAUNCH_IDS)[number];

export interface LaunchDef {
  id: LaunchId;
  /** What's being launched, e.g. "Cards 3.0". */
  name: string;
  /** Where the pop-up shows: only in Cards, or on any screen. */
  where: "cards" | "app";
  /** Packs in the free box when the admin hasn't changed it. 0 = no box. */
  defaultBox: number;
  /** Note printed with the box (shows in the box opening and the admin list). */
  note: string;
}

export const LAUNCHES: Record<LaunchId, LaunchDef> = {
  cards3: { id: "cards3", name: "Cards 3.0", where: "cards", defaultBox: 5, note: "Cards 3.0 launch gift" },
};

export interface LaunchSettings {
  /** The launch the pop-up is for (null = none set up). */
  id: LaunchId | null;
  /** Members see it. Off = only the site admin, for previewing. */
  live: boolean;
  /** Packs in the free box, 0–30 (0 = no box, just the announcement). */
  boxSize: number;
  /** When it last went live (ISO), for the admin screen. */
  liveSince: string | null;
}

export const DEFAULT_LAUNCH: LaunchSettings = { id: "cards3", live: false, boxSize: LAUNCHES.cards3.defaultBox, liveSince: null };

export function isLaunchId(v: unknown): v is LaunchId {
  return typeof v === "string" && (LAUNCH_IDS as readonly string[]).includes(v);
}

/** Settings from site_settings, with anything missing or out of range set back to the default. */
export function normalizeLaunch(raw: unknown): LaunchSettings {
  const v = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const id = v["id"] === null ? null : isLaunchId(v["id"]) ? v["id"] : DEFAULT_LAUNCH.id;
  const n = Math.round(Number(v["boxSize"]));
  const boxSize = Number.isFinite(n) ? Math.min(30, Math.max(0, n)) : id ? LAUNCHES[id].defaultBox : 0;
  return {
    id,
    live: typeof v["live"] === "boolean" ? v["live"] : false,
    boxSize,
    liveSince: typeof v["liveSince"] === "string" ? v["liveSince"] : null,
  };
}

/** Screens a pop-up never interrupts: drafts, sign-in and the start chooser. */
const QUIET = /^\/(draft|mock-room|dynasty-mock|mock-draft|login|onboarding|reset-password|start)/;

/** Can the pop-up show on this screen? */
export function launchShowsOn(def: Pick<LaunchDef, "where">, pathname: string): boolean {
  if (QUIET.test(pathname)) return false;
  return def.where === "app" ? true : pathname === "/cards" || pathname.startsWith("/cards/");
}

/** Device key that remembers "Later" was tapped, so the pop-up doesn't come back on every visit. */
export function laterKey(id: LaunchId): string {
  return `bb_launch_later:${id}`;
}
