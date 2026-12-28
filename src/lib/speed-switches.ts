/**
 * Speed switches (Dec 14, 2026 speed pass). Each risky speed change sits behind one of these so
 * it can be tried by the site admin first, turned on for everyone, or rolled back, without a
 * new build. Saved in site_settings `speed_switches` (speed-switches.functions.ts).
 *
 * A switch has to be known at the very start of a launch, before sign-in is back, so the phone
 * keeps the last answer it was given (localStorage) and uses it on the NEXT launch. Changing a
 * switch therefore takes effect the launch after a phone has heard about it.
 * Pure rules here; storage access is guarded so this is safe on the server.
 */
export type SpeedMode = "off" | "admin" | "everyone";

export const SPEED_SWITCHES = {
  keepScreens: {
    title: "Speed: keep saved screens after a Publish",
    blurb: "Saved copies of screens survive a Publish, so returning users open to their screens at once instead of loading. Off = copies are thrown away on every Publish, as before.",
  },
  fastSignIn: {
    title: "Speed: open from the saved sign-in",
    blurb: "Shows the app straight away from the profile saved on the phone and checks it with the server in the background. Off = the splash waits for the server, as before.",
  },
  lateStartup: {
    title: "Speed: start pop-ups and watchers after the first screen",
    blurb: "Gift box, launch, what's new, draft, finale and bracket checks wait until the first screen has painted, and ask the server in one request instead of ten. Off = they all start at launch, as before.",
  },
  appCache: {
    title: "Speed: keep app code on the phone (app worker)",
    blurb: "The app worker keeps code files on the device (websites and Android; the iPhone app does not run it). Pages are always fetched fresh. Off = the worker only carries notifications, as before.",
  },
  warmTabs: {
    title: "Speed: load the other tabs' data ahead of time",
    blurb: "Once the screen you are on has finished loading, quietly fetches the data for the other bottom tabs (Home, Scores, My Team, Trades, Players), so the first tap on each shows at once. Skipped on very slow connections and when the phone asks to save data. Off = a tab's data loads when you tap it, as before.",
  },
  quickSaves: {
    title: "Speed: saves show at once (add player, chat)",
    blurb: "An added player and a sent chat message show as done the moment you tap, then confirm with the server. If the server says no, the change is put back with a message. Off = the screen waits for the server first, as before.",
  },
  fastLive: {
    title: "Speed: faster live updates during games",
    blurb: "While games are on, fantasy points and matchup totals reach the screen sooner after the stats change (about 2 to 3 seconds sooner), and only the players who scored redraw. Scores and plays already arrive within a second or two. Off = the earlier timings.",
  },
} as const;

export type SpeedSwitch = keyof typeof SPEED_SWITCHES;
export const SPEED_SWITCH_NAMES = Object.keys(SPEED_SWITCHES) as SpeedSwitch[];
export type SpeedModes = Record<SpeedSwitch, SpeedMode>;

/**
 * On for everyone unless Site Admin says otherwise (Dec 28, 2026, Cory: "if the speed switch is better keep it on for everyone").
 * They started admin-only on Dec 14 and ran on his account for two weeks first. A switch saved in Site Admin still wins,
 * so any one of them can be turned back to admin-only or off there without a new build.
 */
export const DEFAULT_MODES: SpeedModes = { keepScreens: "everyone", fastSignIn: "everyone", lateStartup: "everyone", appCache: "everyone", warmTabs: "everyone", quickSaves: "everyone", fastLive: "everyone" };

const isMode = (v: unknown): v is SpeedMode => v === "off" || v === "admin" || v === "everyone";

/** A saved value read back safely: unknown names dropped, missing ones defaulted. */
export function cleanModes(raw: unknown): SpeedModes {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out = { ...DEFAULT_MODES };
  for (const name of SPEED_SWITCH_NAMES) if (isMode(src[name])) out[name] = src[name] as SpeedMode;
  return out;
}

export function switchOn(mode: SpeedMode, isAdmin: boolean): boolean {
  return mode === "everyone" || (mode === "admin" && isAdmin);
}

export const SPEED_DEVICE_KEY = "bb-speed-switches";
type DeviceCopy = { modes: SpeedModes; admin: boolean };

export function parseDeviceCopy(raw: string | null): DeviceCopy | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { modes?: unknown; admin?: unknown };
    return { modes: cleanModes(v.modes), admin: v.admin === true };
  } catch {
    return null;
  }
}

let memo: DeviceCopy | null | undefined;
function deviceCopy(): DeviceCopy | null {
  if (typeof window === "undefined") return null;
  if (memo !== undefined) return memo;
  try { memo = parseDeviceCopy(window.localStorage.getItem(SPEED_DEVICE_KEY)); } catch { memo = null; }
  return memo;
}

/**
 * Is this switch on for this phone, as of the last answer it heard? A phone that has never heard
 * (first launch after this shipped) gets the old behavior. The answer is fixed for the whole
 * launch, so a screen never changes behavior halfway through.
 */
export function speedOn(name: SpeedSwitch): boolean {
  const copy = deviceCopy();
  return copy ? switchOn(copy.modes[name], copy.admin) : false;
}

/** Remember the server's answer for the next launch. */
export function rememberSpeedSwitches(modes: SpeedModes, admin: boolean) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(SPEED_DEVICE_KEY, JSON.stringify({ modes, admin })); } catch { /* ignore */ }
}
