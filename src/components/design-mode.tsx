import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  DESIGN_CACHE_KEY, DESIGN_EVENT, DESIGN_SETTING_KEY, DESIGN_USER_KEY,
  parseDesign, parseMyDesign, resolveDesign, type DesignMode,
} from "@/lib/design";

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* still applied */ }
}

function current(): DesignMode {
  if (typeof document === "undefined") return "premium";
  return parseDesign(document.documentElement.dataset["design"]);
}

/** Put the right design on the page now (no reload needed: it's all styling). */
function apply() {
  if (typeof document === "undefined") return;
  const mode = resolveDesign(read(DESIGN_USER_KEY), read(DESIGN_CACHE_KEY));
  if (document.documentElement.dataset["design"] !== mode) {
    document.documentElement.dataset["design"] = mode;
  }
  window.dispatchEvent(new Event(DESIGN_EVENT));
}

/** Record the site default (from Site Admin or the server) and re-apply. */
export function setSiteDesign(mode: DesignMode) {
  write(DESIGN_CACHE_KEY, mode);
  apply();
}

/** This person's own pick; null goes back to the site default. */
export function setMyDesign(mode: DesignMode | null) {
  write(DESIGN_USER_KEY, mode);
  apply();
}

/** The design in use right now, re-rendering when it changes. */
export function useDesignMode(): DesignMode {
  return useSyncExternalStore(subscribe, current, () => "premium");
}

/** The site default and this person's own pick (null = following the default). */
export function useDesignChoice(): { site: DesignMode; mine: DesignMode | null } {
  const site = useSyncExternalStore(subscribe, () => parseDesign(read(DESIGN_CACHE_KEY)), () => "premium" as DesignMode);
  const mine = useSyncExternalStore(subscribe, () => parseMyDesign(read(DESIGN_USER_KEY)), () => null);
  return { site, mine };
}

function subscribe(cb: () => void) {
  window.addEventListener(DESIGN_EVENT, cb);
  return () => window.removeEventListener(DESIGN_EVENT, cb);
}

/**
 * Keeps every open copy of the app on the site default (for people who
 * haven't picked their own look): checked on open, on return, and every minute.
 */
export function DesignMode() {
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      const { data } = await supabase.from("site_settings").select("value").eq("key", DESIGN_SETTING_KEY).maybeSingle();
      if (alive) setSiteDesign(parseDesign(data?.value));
    };
    void check();
    const t = setInterval(() => void check(), 60_000);
    document.addEventListener("visibilitychange", check);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, []);
  return null;
}
