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