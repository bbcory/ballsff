export type EntryDestination = "choose" | "fantasy" | "live";

const ENTRY_DEFAULT_KEY = "bb-entry-default";

export function getEntryDefault(): EntryDestination {
  if (typeof window === "undefined") return "choose";
  const value = window.localStorage.getItem(ENTRY_DEFAULT_KEY);
  return value === "fantasy" || value === "live" ? value : "choose";
}

export function setEntryDefault(value: Exclude<EntryDestination, "choose">) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ENTRY_DEFAULT_KEY, value);
}

export function clearEntryDefault() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ENTRY_DEFAULT_KEY);
}

/** Session marker: lives for one app launch, so the chooser shows once per open. */
const LAUNCH_ASKED_KEY = "bb-entry-asked";

/**
 * True when this launch still owes the user the chooser: no pinned default and
 * it hasn't been shown yet this session. Pure check — use markLaunchAsked()
 * once the redirect is under way.
 */
export function launchNeedsChooser(): boolean {
  if (typeof window === "undefined") return false;
  if (window.sessionStorage.getItem(LAUNCH_ASKED_KEY) === "1") return false;
  return getEntryDefault() === "choose";
}

export function markLaunchAsked() {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(LAUNCH_ASKED_KEY, "1");
}

/**
 * True the first time the app is opened in this session when the user has not
 * pinned a default start screen. Marks the launch as handled.
 */
export function shouldAskOnLaunch(): boolean {
  if (!launchNeedsChooser()) return false;
  markLaunchAsked();
  return true;
}