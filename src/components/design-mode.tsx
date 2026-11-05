import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DESIGN_CACHE_KEY, DESIGN_EVENT, DESIGN_SETTING_KEY, parseDesign, type DesignMode } from "@/lib/design";

function current(): DesignMode {
  if (typeof document === "undefined") return "premium";
  return parseDesign(document.documentElement.dataset["design"]);
}

/** Apply a design to the page now (no reload needed: it's all styling). */
export function applyDesign(mode: DesignMode) {
  if (typeof document === "undefined") return;
  if (document.documentElement.dataset["design"] !== mode) {
    document.documentElement.dataset["design"] = mode;
    window.dispatchEvent(new Event(DESIGN_EVENT));
  }
  try { localStorage.setItem(DESIGN_CACHE_KEY, mode); } catch { /* still applied */ }
}

/** The design in use right now, re-rendering when it changes. */
export function useDesignMode(): DesignMode {
  return useSyncExternalStore(
    (cb) => { window.addEventListener(DESIGN_EVENT, cb); return () => window.removeEventListener(DESIGN_EVENT, cb); },
    current,
    () => "premium",
  );
}

/**
 * Keeps every open copy of the app on the design the site admin picked:
 * checked on open, when the app comes back to the front, and every minute.
 */
export function DesignMode() {
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      const { data } = await supabase.from("site_settings").select("value").eq("key", DESIGN_SETTING_KEY).maybeSingle();
      if (alive) applyDesign(parseDesign(data?.value));
    };
    void check();
    const t = setInterval(() => void check(), 60_000);
    document.addEventListener("visibilitychange", check);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, []);
  return null;
}
